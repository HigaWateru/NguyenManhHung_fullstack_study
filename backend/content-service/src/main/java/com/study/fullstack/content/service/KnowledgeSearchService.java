package com.study.fullstack.content.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.content.entity.KnowledgeChunkEntity;
import com.study.fullstack.content.model.ContentModels.KnowledgeSearchHitDto;
import com.study.fullstack.content.model.ContentModels.KnowledgeSearchResponse;
import com.study.fullstack.content.repository.KnowledgeChunkJpaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.Normalizer;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Dịch vụ lập chỉ mục H2/H3 & tìm kiếm lai (Hybrid Full-Text + Semantic Vector Search) cho FR-06.
 * - Trên PostgreSQL có pgvector: ưu tiên chạy native `tsvector` + `pgvector` cosine (`<=>`).
 * - Trên H2 / unit test / fallback: chạy tìm kiếm Full-text không dấu + Cosine Similarity 128 chiều cục bộ.
 */
@Service
public class KnowledgeSearchService {

    private static final Logger log = LoggerFactory.getLogger(KnowledgeSearchService.class);
    private static final int VECTOR_DIM = 128;
    private static final int MAX_CHUNK_CHARS = 1200;
    private static final Pattern HEADING_PATTERN = Pattern.compile("^(#{2,3})\\s+(.+)$");
    private static final Pattern TOKEN_PATTERN = Pattern.compile("[a-z0-9_+#]+");

    private static final Map<String, List<String>> CONCEPT_SYNONYMS = buildConceptSynonyms();

    private final KnowledgeChunkJpaRepository chunkRepository;
    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;
    private final ObjectMapper objectMapper;

    private final Map<String, List<IndexedChunk>> memoryIndex = new ConcurrentHashMap<>();
    private volatile Boolean postgresNativeSearchReady;

    public KnowledgeSearchService() {
        this(null, null, null, new ObjectMapper());
    }

    @Autowired
    public KnowledgeSearchService(
            @Autowired(required = false) KnowledgeChunkJpaRepository chunkRepository,
            @Autowired(required = false) JdbcTemplate jdbcTemplate,
            @Autowired(required = false) DataSource dataSource,
            ObjectMapper objectMapper
    ) {
        this.chunkRepository = chunkRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.dataSource = dataSource;
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    @Transactional
    public int indexLesson(
            String lessonSlug,
            String courseSlug,
            String lessonTitle,
            String sourcePath,
            String markdown,
            boolean forceReindex
    ) {
        List<RawChunk> rawChunks = chunkLessonMarkdown(lessonTitle, markdown);
        List<IndexedChunk> existing = memoryIndex.getOrDefault(lessonSlug, List.of());
        Map<String, IndexedChunk> existingByHash = new HashMap<>();
        for (IndexedChunk ex : existing) {
            existingByHash.put(ex.contentHash(), ex);
        }

        List<IndexedChunk> nextChunks = new ArrayList<>(rawChunks.size());
        Instant now = Instant.now();
        boolean anyChanged = existing.size() != rawChunks.size() || forceReindex;

        for (int i = 0; i < rawChunks.size(); i++) {
            RawChunk rc = rawChunks.get(i);
            String hash = sha256Hex(rc.sectionHeading() + "\n" + rc.content());
            IndexedChunk reused = !forceReindex ? existingByHash.get(hash) : null;
            float[] vector;
            if (reused != null && reused.chunkIndex() == i && Objects.equals(reused.courseSlug(), courseSlug)) {
                vector = reused.embedding();
            } else {
                anyChanged = true;
                vector = embedText(lessonTitle + " " + rc.sectionHeading() + " " + rc.content());
            }
            nextChunks.add(new IndexedChunk(
                    lessonSlug + "::" + i,
                    lessonSlug,
                    courseSlug,
                    lessonTitle,
                    rc.sectionHeading(),
                    sourcePath,
                    i,
                    rc.content(),
                    hash,
                    vector,
                    normalizeText(lessonTitle + " " + rc.sectionHeading() + " " + rc.content()),
                    normalizeText(lessonTitle + " " + rc.sectionHeading()),
                    now
            ));
        }

        memoryIndex.put(lessonSlug, nextChunks);

        if (anyChanged && chunkRepository != null) {
            chunkRepository.deleteByLessonSlug(lessonSlug);
            List<KnowledgeChunkEntity> entities = new ArrayList<>(nextChunks.size());
            for (IndexedChunk ic : nextChunks) {
                KnowledgeChunkEntity entity = new KnowledgeChunkEntity();
                entity.setId(ic.chunkId());
                entity.setLessonSlug(ic.lessonSlug());
                entity.setCourseSlug(ic.courseSlug());
                entity.setLessonTitle(ic.lessonTitle());
                entity.setSectionHeading(ic.sectionHeading());
                entity.setSourcePath(ic.sourcePath());
                entity.setChunkIndex(ic.chunkIndex());
                entity.setContent(ic.content());
                entity.setContentHash(ic.contentHash());
                entity.setEmbeddingJson(serializeVector(ic.embedding()));
                entity.setUpdatedAt(ic.updatedAt());
                entities.add(entity);
            }
            chunkRepository.saveAll(entities);

            if (isPostgresNativeReady()) {
                syncPgVectorColumns(nextChunks);
            }
        }

        return nextChunks.size();
    }

    public int getTotalChunkCount() {
        return memoryIndex.values().stream().mapToInt(List::size).sum();
    }

    public KnowledgeSearchResponse search(String rawQuery, String rawMode, String trackSlug, int requestedLimit) {
        String query = rawQuery == null ? "" : rawQuery.trim();
        String mode = normalizeMode(rawMode);
        int limit = Math.max(1, Math.min(30, requestedLimit <= 0 ? 10 : requestedLimit));
        String filterCourse = (trackSlug == null || trackSlug.isBlank() || "ALL".equalsIgnoreCase(trackSlug))
                ? null
                : trackSlug.trim().toLowerCase(Locale.ROOT);

        if (query.isEmpty()) {
            return new KnowledgeSearchResponse(
                    "",
                    mode,
                    isPostgresNativeReady() ? "POSTGRES_TSVECTOR_PGVECTOR" : "H2_HYBRID_VECTOR",
                    getTotalChunkCount(),
                    List.of()
            );
        }

        float[] queryVector = embedText(query);

        if (isPostgresNativeReady()) {
            try {
                List<KnowledgeSearchHitDto> pgHits = searchPostgresNative(query, queryVector, mode, filterCourse, limit);
                return new KnowledgeSearchResponse(
                        query,
                        mode,
                        "POSTGRES_TSVECTOR_PGVECTOR",
                        getTotalChunkCount(),
                        pgHits
                );
            } catch (Exception ex) {
                log.warn("Native PostgreSQL tsvector/pgvector search failed ({}), falling back to H2 hybrid scorer.", ex.getMessage());
            }
        }

        List<KnowledgeSearchHitDto> hits = searchInMemoryHybrid(query, queryVector, mode, filterCourse, limit);
        return new KnowledgeSearchResponse(
                query,
                mode,
                "H2_HYBRID_VECTOR",
                getTotalChunkCount(),
                hits
        );
    }

    private List<KnowledgeSearchHitDto> searchPostgresNative(
            String query,
            float[] queryVector,
            String mode,
            String filterCourse,
            int limit
    ) {
        String vectorLiteral = toPgVectorLiteral(queryVector);
        String sql = """
                SELECT id, lesson_slug, course_slug, lesson_title, section_heading, source_path, content,
                       COALESCE(ts_rank_cd(search_tsv, plainto_tsquery('simple', ?)), 0) AS ft_score,
                       COALESCE(1 - (embedding <=> CAST(? AS vector)), 0) AS sem_score
                FROM content.kb_chunks
                WHERE (? IS NULL OR LOWER(course_slug) = ?)
                  AND embedding IS NOT NULL
                ORDER BY (
                    CASE
                        WHEN ? = 'fulltext' THEN COALESCE(ts_rank_cd(search_tsv, plainto_tsquery('simple', ?)), 0)
                        WHEN ? = 'semantic' THEN COALESCE(1 - (embedding <=> CAST(? AS vector)), 0)
                        ELSE (COALESCE(ts_rank_cd(search_tsv, plainto_tsquery('simple', ?)), 0) * 0.55)
                           + (GREATEST(0, COALESCE(1 - (embedding <=> CAST(? AS vector)), 0)) * 0.45)
                    END
                ) DESC
                LIMIT ?
                """;

        List<KnowledgeSearchHitDto> results = jdbcTemplate.query(
                sql,
                (rs, rowNum) -> {
                    double ft = Math.min(1.0, rs.getDouble("ft_score"));
                    double sem = Math.max(0.0, Math.min(1.0, rs.getDouble("sem_score")));
                    double combined = combineScore(mode, ft, sem);
                    String content = rs.getString("content");
                    return new KnowledgeSearchHitDto(
                            rs.getString("id"),
                            rs.getString("lesson_slug"),
                            rs.getString("course_slug"),
                            rs.getString("lesson_title"),
                            rs.getString("section_heading"),
                            rs.getString("source_path"),
                            buildSnippet(content, query),
                            round3(combined),
                            round3(ft),
                            round3(sem),
                            mode.toUpperCase(Locale.ROOT)
                    );
                },
                query, vectorLiteral,
                filterCourse, filterCourse,
                mode, query,
                mode, vectorLiteral,
                query, vectorLiteral,
                limit
        );

        return results.stream().filter(hit -> hit.score() > 0.01).toList();
    }

    private List<KnowledgeSearchHitDto> searchInMemoryHybrid(
            String query,
            float[] queryVector,
            String mode,
            String filterCourse,
            int limit
    ) {
        String normalizedQuery = normalizeText(query);
        Set<String> queryTerms = tokenize(normalizedQuery);
        if (queryTerms.isEmpty()) {
            return List.of();
        }

        List<KnowledgeSearchHitDto> candidates = new ArrayList<>();
        for (List<IndexedChunk> chunkList : memoryIndex.values()) {
            for (IndexedChunk chunk : chunkList) {
                if (filterCourse != null && !filterCourse.equalsIgnoreCase(chunk.courseSlug())) {
                    continue;
                }
                double ftScore = computeLexicalScore(normalizedQuery, queryTerms, chunk);
                double semScore = Math.max(0.0, cosineSimilarity(queryVector, chunk.embedding()));
                double combined = combineScore(mode, ftScore, semScore);

                boolean keep = switch (mode) {
                    case "fulltext" -> ftScore > 0.05;
                    case "semantic" -> semScore > 0.08;
                    default -> ftScore > 0.05 || semScore > 0.14;
                };
                if (!keep) {
                    continue;
                }

                String matchType = (ftScore > 0.05 && semScore > 0.14)
                        ? "HYBRID"
                        : (ftScore > semScore ? "FULLTEXT" : "SEMANTIC");
                candidates.add(new KnowledgeSearchHitDto(
                        chunk.chunkId(),
                        chunk.lessonSlug(),
                        chunk.courseSlug(),
                        chunk.lessonTitle(),
                        chunk.sectionHeading(),
                        chunk.sourcePath(),
                        buildSnippet(chunk.content(), query),
                        round3(combined),
                        round3(ftScore),
                        round3(semScore),
                        matchType
                ));
            }
        }

        candidates.sort(Comparator.comparingDouble(KnowledgeSearchHitDto::score).reversed());
        return candidates.size() > limit ? candidates.subList(0, limit) : candidates;
    }

    private double computeLexicalScore(String normalizedQuery, Set<String> queryTerms, IndexedChunk chunk) {
        int matched = 0;
        int headingMatched = 0;
        for (String term : queryTerms) {
            if (term.length() < 2) {
                continue;
            }
            if (chunk.normalizedText().contains(term)) {
                matched++;
            }
            if (chunk.normalizedHeading().contains(term)) {
                headingMatched++;
            }
        }
        double denom = Math.max(1.0, queryTerms.stream().filter(t -> t.length() >= 2).count());
        double coverage = matched / denom;
        double headingBoost = (headingMatched / denom) * 0.25;
        double exactPhraseBoost = normalizedQuery.length() >= 3 && chunk.normalizedText().contains(normalizedQuery)
                ? 0.30
                : 0.0;
        return Math.min(1.0, coverage * 0.70 + headingBoost + exactPhraseBoost);
    }

    private double combineScore(String mode, double ftScore, double semScore) {
        return switch (mode) {
            case "fulltext" -> ftScore;
            case "semantic" -> semScore;
            default -> (ftScore * 0.55) + (semScore * 0.45);
        };
    }

    private void syncPgVectorColumns(List<IndexedChunk> chunks) {
        if (jdbcTemplate == null || chunks.isEmpty()) {
            return;
        }
        try {
            for (IndexedChunk ic : chunks) {
                jdbcTemplate.update(
                        "UPDATE content.kb_chunks SET embedding = CAST(? AS vector) WHERE id = ?",
                        toPgVectorLiteral(ic.embedding()),
                        ic.chunkId()
                );
            }
        } catch (Exception ex) {
            log.warn("Could not populate pgvector column ({}). Disabling native pgvector path for this session.", ex.getMessage());
            postgresNativeSearchReady = false;
        }
    }

    private boolean isPostgresNativeReady() {
        Boolean cached = postgresNativeSearchReady;
        if (cached != null) {
            return cached;
        }
        if (dataSource == null || jdbcTemplate == null) {
            postgresNativeSearchReady = false;
            return false;
        }
        try (var conn = dataSource.getConnection()) {
            String product = conn.getMetaData().getDatabaseProductName();
            if (product == null || !product.toLowerCase(Locale.ROOT).contains("postgresql")) {
                postgresNativeSearchReady = false;
                return false;
            }
            Integer count = jdbcTemplate.queryForObject(
                    """
                    SELECT COUNT(*) FROM information_schema.columns
                    WHERE table_schema = 'content' AND table_name = 'kb_chunks'
                      AND column_name IN ('embedding', 'search_tsv')
                    """,
                    Integer.class
            );
            boolean ready = count != null && count >= 2;
            postgresNativeSearchReady = ready;
            return ready;
        } catch (Exception ex) {
            postgresNativeSearchReady = false;
            return false;
        }
    }

    public List<RawChunk> chunkLessonMarkdown(String lessonTitle, String markdown) {
        if (markdown == null || markdown.isBlank()) {
            return List.of(new RawChunk(lessonTitle != null ? lessonTitle : "Tổng quan", ""));
        }
        List<RawChunk> result = new ArrayList<>();
        String currentHeading = lessonTitle != null && !lessonTitle.isBlank() ? lessonTitle : "Tổng quan";
        StringBuilder buffer = new StringBuilder();

        for (String line : markdown.split("\\R")) {
            Matcher matcher = HEADING_PATTERN.matcher(line.trim());
            if (matcher.matches()) {
                flushRawChunk(result, currentHeading, buffer);
                currentHeading = matcher.group(2).trim();
                continue;
            }
            buffer.append(line).append("\n");
            if (buffer.length() >= MAX_CHUNK_CHARS && line.isBlank()) {
                flushRawChunk(result, currentHeading, buffer);
            }
        }
        flushRawChunk(result, currentHeading, buffer);

        if (result.isEmpty()) {
            result.add(new RawChunk(currentHeading, markdown.trim()));
        }
        return result;
    }

    private void flushRawChunk(List<RawChunk> out, String heading, StringBuilder buffer) {
        String content = buffer.toString().trim();
        buffer.setLength(0);
        if (content.length() < 12) {
            return;
        }
        out.add(new RawChunk(heading, content));
    }

    public float[] embedText(String text) {
        float[] vec = new float[VECTOR_DIM];
        String normalized = normalizeText(text);
        if (normalized.isEmpty()) {
            return vec;
        }

        Set<String> tokens = tokenize(normalized);
        Set<String> expanded = new HashSet<>(tokens);
        for (Map.Entry<String, List<String>> entry : CONCEPT_SYNONYMS.entrySet()) {
            String concept = entry.getKey();
            boolean hit = normalized.contains(concept)
                    || entry.getValue().stream().anyMatch(normalized::contains);
            if (hit) {
                expanded.add(concept);
                for (String syn : entry.getValue()) {
                    expanded.addAll(tokenize(syn));
                }
            }
        }

        for (String tok : expanded) {
            if (tok.length() < 2) {
                continue;
            }
            double weight = tokens.contains(tok) ? 1.6 : 1.0;
            addHashedFeature(vec, "tok:" + tok, weight);
            if (tok.length() >= 4) {
                for (int i = 0; i <= tok.length() - 3; i++) {
                    addHashedFeature(vec, "g3:" + tok.substring(i, i + 3), 0.28);
                }
            }
        }

        // L2 normalize
        double normSq = 0.0;
        for (float v : vec) {
            normSq += v * v;
        }
        if (normSq > 0.0) {
            float invNorm = (float) (1.0 / Math.sqrt(normSq));
            for (int i = 0; i < vec.length; i++) {
                vec[i] *= invNorm;
            }
        }
        return vec;
    }

    private void addHashedFeature(float[] vec, String feature, double weight) {
        int h = feature.hashCode();
        int idx = Math.floorMod(h, VECTOR_DIM);
        int sign = ((h >>> 1) & 1) == 0 ? 1 : -1;
        vec[idx] += (float) (sign * weight);
    }

    private double cosineSimilarity(float[] a, float[] b) {
        int len = Math.min(a.length, b.length);
        double dot = 0.0;
        for (int i = 0; i < len; i++) {
            dot += a[i] * b[i];
        }
        return dot;
    }

    private String buildSnippet(String content, String query) {
        if (content == null || content.isBlank()) {
            return "";
        }
        String compact = content.replaceAll("```[\\s\\S]*?```", " [code] ")
                .replaceAll("\\s+", " ")
                .trim();
        if (compact.length() <= 220) {
            return compact;
        }
        String lowerCompact = normalizeText(compact);
        String lowerQuery = normalizeText(query);
        int pos = lowerCompact.indexOf(lowerQuery);
        if (pos < 0) {
            for (String term : tokenize(lowerQuery)) {
                if (term.length() >= 3) {
                    int idx = lowerCompact.indexOf(term);
                    if (idx >= 0) {
                        pos = idx;
                        break;
                    }
                }
            }
        }
        int start = Math.max(0, (pos < 0 ? 0 : pos) - 70);
        int end = Math.min(compact.length(), start + 220);
        String slice = compact.substring(start, end).trim();
        return (start > 0 ? "... " : "") + slice + (end < compact.length() ? " ..." : "");
    }

    private String normalizeMode(String rawMode) {
        if (rawMode == null || rawMode.isBlank()) {
            return "hybrid";
        }
        String lower = rawMode.trim().toLowerCase(Locale.ROOT);
        if ("fulltext".equals(lower) || "semantic".equals(lower)) {
            return lower;
        }
        return "hybrid";
    }

    private Set<String> tokenize(String normalizedText) {
        Set<String> tokens = new LinkedHashSet<>();
        Matcher matcher = TOKEN_PATTERN.matcher(normalizedText);
        while (matcher.find()) {
            tokens.add(matcher.group());
        }
        return tokens;
    }

    static String normalizeText(String input) {
        if (input == null) {
            return "";
        }
        String lowered = input.toLowerCase(Locale.ROOT)
                .replace('đ', 'd')
                .replace('Đ', 'd');
        String decomposed = Normalizer.normalize(lowered, Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replaceAll("\\s+", " ")
                .trim();
    }

    public static String sha256Hex(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(bytes);
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    public static String sha256Hex(String text) {
        return sha256Hex((text == null ? "" : text).getBytes(StandardCharsets.UTF_8));
    }

    private String serializeVector(float[] vector) {
        try {
            return objectMapper.writeValueAsString(vector);
        } catch (Exception ex) {
            return "[]";
        }
    }

    private String toPgVectorLiteral(float[] vector) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < vector.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(String.format(Locale.ROOT, "%.5f", vector[i]));
        }
        return sb.append(']').toString();
    }

    private double round3(double val) {
        return Math.round(val * 1000.0) / 1000.0;
    }

    private static Map<String, List<String>> buildConceptSynonyms() {
        Map<String, List<String>> map = new LinkedHashMap<>();
        map.put("jpa_n_plus_1", List.of("n+1", "truy van lap", "lazy", "eager", "batchsize", "join fetch", "hibernate", "jpa"));
        map.put("tx_locking", List.of("for update", "race condition", "xung dot", "khoa", "rut tien", "tru tien", "dong thoi", "transaction", "acid", "mvcc", "isolation", "deadlock", "pessimistic", "optimistic", "version"));
        map.put("sql_index", List.of("index", "chi muc", "b-tree", "composite", "explain", "analyze", "cham", "toi uu", "query plan", "seq scan"));
        map.put("auth_jwt", List.of("jwt", "rs256", "jwks", "oauth2", "xac thuc", "dang nhap", "refresh token", "rbac", "phan quyen", "bao mat"));
        map.put("react_hooks", List.of("react", "fiber", "useeffect", "usefetch", "abortcontroller", "memo", "re-render", "hook", "transition", "concurrency"));
        map.put("typescript_types", List.of("typescript", "generics", "utility types", "omit", "partial", "interface", "type guard", "event loop", "microtask"));
        map.put("microservices", List.of("microservice", "eureka", "openfeign", "feign", "gateway", "config server", "resilience4j", "circuit breaker", "ngat mach", "saga", "outbox"));
        map.put("message_broker", List.of("kafka", "rabbitmq", "hang doi", "queue", "partition", "consumer", "idempotent", "dlq", "dead letter"));
        map.put("devops_docker", List.of("docker", "dockerfile", "container", "multi-stage", "sysbox", "nginx", "ci/cd", "cicd", "github actions", "hadolint", "actionlint", "aws", "trien khai"));
        map.put("ai_rag", List.of("ai", "llm", "rag", "pgvector", "vector", "embedding", "prompt injection", "tool calling", "spring ai", "mcp", "langfuse"));
        return map;
    }

    public record RawChunk(String sectionHeading, String content) {}

    private record IndexedChunk(
            String chunkId,
            String lessonSlug,
            String courseSlug,
            String lessonTitle,
            String sectionHeading,
            String sourcePath,
            int chunkIndex,
            String content,
            String contentHash,
            float[] embedding,
            String normalizedText,
            String normalizedHeading,
            Instant updatedAt
    ) {}
}
