package com.study.fullstack.content;

import com.study.fullstack.content.model.ContentModels.CourseDetailDto;
import com.study.fullstack.content.model.ContentModels.CourseSummaryDto;
import com.study.fullstack.content.model.ContentModels.GitHubWebhookAckDto;
import com.study.fullstack.content.model.ContentModels.KnowledgeSearchResponse;
import com.study.fullstack.content.model.ContentModels.KnowledgeSyncRequest;
import com.study.fullstack.content.model.ContentModels.KnowledgeSyncResponse;
import com.study.fullstack.content.model.ContentModels.LessonDetailDto;
import com.study.fullstack.content.model.ContentModels.LessonExerciseDto;
import com.study.fullstack.content.service.ContentCatalogService;
import com.study.fullstack.content.service.DocxToMarkdownConverter;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ContentCatalogServiceTest {

    private ContentCatalogService catalogService;

    @BeforeEach
    void setUp() {
        catalogService = new ContentCatalogService(new DocxToMarkdownConverter());
        catalogService.initializeCatalog();
    }

    @Test
    void filtersCoursesByRoleLanguageCompanyAndExcludesPrivate() {
        List<CourseSummaryDto> roleCourses = catalogService.getCourses(null, "ROLE", null, null, null, null, null, false);
        List<CourseSummaryDto> languageCourses = catalogService.getCourses(null, "LANGUAGE", null, null, null, null, null, false);
        List<CourseSummaryDto> companyCourses = catalogService.getCourses(null, "COMPANY", null, null, null, null, null, false);

        assertThat(roleCourses).hasSize(12);
        assertThat(languageCourses).hasSize(4);
        assertThat(companyCourses).hasSize(2);
        assertThat(companyCourses)
                .extracting(CourseSummaryDto::slug)
                .doesNotContain("company-apexpay-securities", "company-novacommerce-fresher");
    }

    @Test
    void filtersCoursesByLevelAndRoleAndLanguage() {
        List<CourseSummaryDto> fresherBackend = catalogService.getCourses(
                null, "ROLE", "Backend Engineer", null, "Fresher", null, null, false
        );
        assertThat(fresherBackend)
                .extracting(CourseSummaryDto::slug)
                .containsExactly("role-backend-fresher");

        List<CourseSummaryDto> seniorCourses = catalogService.getCourses(
                null, null, null, null, "Senior", null, null, false
        );
        assertThat(seniorCourses)
                .extracting(CourseSummaryDto::slug)
                .contains("role-backend-senior", "role-frontend-senior", "role-fullstack-senior", "lang-java-spring");

        List<CourseSummaryDto> vietfin = catalogService.getCourses(null, null, null, null, null, "VietFin", null, false);
        assertThat(vietfin).hasSize(1);
        assertThat(vietfin.get(0).slug()).isEqualTo("company-vietfin-tech");

        List<CourseSummaryDto> tsCourses = catalogService.getCourses(null, null, null, "TypeScript", null, null, null, false);
        assertThat(tsCourses)
                .extracting(CourseSummaryDto::slug)
                .contains("role-frontend-react", "lang-typescript-react", "company-cloudscale-labs");
    }

    @Test
    void returnsCourseDetailWithLinkedQuestionBankMetadata() {
        CourseDetailDto detail = catalogService.getCourseBySlug("company-vietfin-tech");
        assertThat(detail.category()).isEqualTo("COMPANY");
        assertThat(detail.targetCompany()).isEqualTo("VietFin Tech");
        assertThat(detail.linkedQuestionBankId()).isEqualTo("bank-vietfin-java");
        assertThat(detail.estimatedHours()).isEqualTo(10);
        assertThat(detail.outcomes()).isNotEmpty();
    }

    @Test
    void seedsEnrichedJudge0AndLinuxTerminalExercisesAcrossLessons() {
        List<LessonExerciseDto> sbExercises = catalogService.getExercisesByLessonSlug("spring-boot-microservices");
        assertThat(sbExercises).hasSize(2);
        assertThat(sbExercises.get(0).executionMode()).isEqualTo("JUDGE0_EXECUTION");
        assertThat(sbExercises.get(0).linuxCommands()).contains("judge0 run");

        List<LessonExerciseDto> dockerExercises = catalogService.getExercisesByLessonSlug("docker-containerization");
        assertThat(dockerExercises).hasSize(2);
        assertThat(dockerExercises.get(0).executionMode()).isEqualTo("DEVOPS_PTY_SANDBOX");
        assertThat(dockerExercises.get(0).linuxCommands()).contains("hadolint Dockerfile", "verify");

        LessonDetailDto sqlLesson = catalogService.getLessonBySlug("transactions-isolation-locking");
        assertThat(sqlLesson.exercises()).isNotEmpty();
        assertThat(sqlLesson.exercises().get(0).judge0LanguageId()).isEqualTo(82);

        assertThat(catalogService.getExercisesByLessonSlug("vm-server-deployment")).hasSize(1);
        assertThat(catalogService.getExercisesByLessonSlug("ci-cd-aws-deployment")).hasSize(1);
        assertThat(catalogService.getExercisesByLessonSlug("ai-integration-foundation")).hasSize(1);
    }

    @Test
    void convertsDocxInterleavingTablesRunsAndCodeBlocks() throws Exception {
        byte[] docxBytes = createSampleDocxBytes();
        DocxToMarkdownConverter converter = new DocxToMarkdownConverter();
        String markdown = converter.convert(new ByteArrayInputStream(docxBytes), "Fallback Title");

        assertThat(markdown).contains("# PostgreSQL Locking Guide");
        assertThat(markdown).contains("## Strategy Comparison");
        assertThat(markdown).contains("**SELECT FOR UPDATE**");
        assertThat(markdown).contains("*high contention*");
        assertThat(markdown).contains("`wallets`");
        assertThat(markdown).contains("| Lock | Use Case |");
        assertThat(markdown).contains("## Summary");
        // Verify table appears BEFORE trailing Summary heading (interleaved order preserved)
        assertThat(markdown.indexOf("| Lock | Use Case |")).isLessThan(markdown.indexOf("## Summary"));
        assertThat(markdown).contains("```\nBEGIN;\nSELECT 1 FOR UPDATE;\n```");
    }

    @Test
    void performsIncrementalHashSyncRespectsAdminManagedAndSupportsDocxUpload() throws Exception {
        KnowledgeSyncResponse firstSync = catalogService.syncFromKnowledgeBase(
                new KnowledgeSyncRequest(null, "main", "Knowledge Base", false)
        );
        assertThat(firstSync.syncedDocuments()).isGreaterThan(0);
        // Second sync immediately after with unchanged files skips re-parsing
        assertThat(firstSync.unchangedCount()).isEqualTo(firstSync.syncedDocuments());
        assertThat(firstSync.updatedCount()).isZero();

        // Mark one document ADMIN_MANAGED -> skipped on forceReindex=false
        catalogService.setDocumentContentSourceForTest("spring-boot-microservices", "ADMIN_MANAGED");
        KnowledgeSyncResponse adminGuardedSync = catalogService.syncFromKnowledgeBase(
                new KnowledgeSyncRequest(null, "main", "Knowledge Base", false)
        );
        assertThat(adminGuardedSync.skippedAdminManagedCount()).isGreaterThanOrEqualTo(1);

        // Upload real .docx -> converts, indexes and becomes searchable
        byte[] docxBytes = createSampleDocxBytes();
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "postgres-locking-workshop.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                docxBytes
        );
        KnowledgeSyncResponse uploadRes = catalogService.uploadAndSyncDocx(file, "3-database");
        assertThat(uploadRes.triggerSource()).isEqualTo("DOCX_UPLOAD");
        assertThat(uploadRes.addedCount()).isEqualTo(1);
        assertThat(uploadRes.indexedChunks()).isGreaterThan(0);

        LessonDetailDto uploadedLesson = catalogService.getLessonBySlug("postgres-locking-workshop");
        assertThat(uploadedLesson.title()).isEqualTo("PostgreSQL Locking Guide");
    }

    @Test
    void verifiesGitHubWebhookSignatureAndRunsIncrementalSync() throws Exception {
        String secret = "kb-webhook-test-secret";
        catalogService.setGithubWebhookSecretForTest(secret);
        byte[] pingBody = "{\"zen\":\"Keep it simple\"}".getBytes(StandardCharsets.UTF_8);

        assertThatThrownBy(() -> catalogService.handleGitHubWebhook("ping", "sha256=bad", pingBody))
                .isInstanceOf(SecurityException.class);

        GitHubWebhookAckDto pingAck = catalogService.handleGitHubWebhook("ping", hmacSha256(secret, pingBody), pingBody);
        assertThat(pingAck.accepted()).isTrue();
        assertThat(pingAck.message()).isEqualTo("pong");

        byte[] pushBody = "{\"after\":\"abc123def456\",\"repository\":{\"html_url\":\"https://github.com/example/kb\"}}"
                .getBytes(StandardCharsets.UTF_8);
        GitHubWebhookAckDto pushAck = catalogService.handleGitHubWebhook("push", hmacSha256(secret, pushBody), pushBody);
        assertThat(pushAck.accepted()).isTrue();
        assertThat(pushAck.commitSha()).isEqualTo("abc123def456");
        assertThat(pushAck.syncResult()).isNotNull();
        assertThat(pushAck.syncResult().triggerSource()).isEqualTo("GITHUB_WEBHOOK");
    }

    @Test
    void searchesKnowledgeBaseAcrossFullTextSemanticAndHybridModes() {
        KnowledgeSearchResponse fullText = catalogService.searchKnowledgeBase("JOIN FETCH", "fulltext", null, 5);
        assertThat(fullText.hits()).isNotEmpty();
        assertThat(fullText.hits().get(0).lessonSlug()).isEqualTo("spring-data-jpa-hibernate");

        KnowledgeSearchResponse semantic = catalogService.searchKnowledgeBase(
                "tránh xung đột trừ tiền đồng thời", "semantic", null, 5
        );
        assertThat(semantic.hits()).isNotEmpty();
        assertThat(semantic.hits())
                .extracting(h -> h.lessonSlug())
                .contains("transactions-isolation-locking");

        KnowledgeSearchResponse hybrid = catalogService.searchKnowledgeBase(
                "lỗi truy vấn lặp hibernate", "hybrid", null, 5
        );
        assertThat(hybrid.hits()).isNotEmpty();
        assertThat(hybrid.totalChunksIndexed()).isGreaterThan(0);
        assertThat(hybrid.hits().get(0).score()).isGreaterThan(0.0);
    }

    private byte[] createSampleDocxBytes() throws Exception {
        try (XWPFDocument doc = new XWPFDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            XWPFParagraph h1 = doc.createParagraph();
            h1.setStyle("Heading1");
            h1.createRun().setText("PostgreSQL Locking Guide");

            XWPFParagraph h2 = doc.createParagraph();
            h2.setStyle("Heading2");
            h2.createRun().setText("Strategy Comparison");

            XWPFParagraph p = doc.createParagraph();
            XWPFRun r1 = p.createRun();
            r1.setBold(true);
            r1.setText("SELECT FOR UPDATE");
            XWPFRun r2 = p.createRun();
            r2.setText(" helps under ");
            XWPFRun r3 = p.createRun();
            r3.setItalic(true);
            r3.setText("high contention");
            XWPFRun r4 = p.createRun();
            r4.setText(" on table ");
            XWPFRun r5 = p.createRun();
            r5.setFontFamily("Consolas");
            r5.setText("wallets");

            XWPFParagraph code1 = doc.createParagraph();
            XWPFRun cr1 = code1.createRun();
            cr1.setFontFamily("Consolas");
            cr1.setText("BEGIN;");
            XWPFParagraph code2 = doc.createParagraph();
            XWPFRun cr2 = code2.createRun();
            cr2.setFontFamily("Consolas");
            cr2.setText("SELECT 1 FOR UPDATE;");

            XWPFTable table = doc.createTable(2, 2);
            table.getRow(0).getCell(0).setText("Lock");
            table.getRow(0).getCell(1).setText("Use Case");
            table.getRow(1).getCell(0).setText("FOR UPDATE");
            table.getRow(1).getCell(1).setText("Wallet transfer");

            XWPFParagraph summaryHeading = doc.createParagraph();
            summaryHeading.setStyle("Heading2");
            summaryHeading.createRun().setText("Summary");

            XWPFParagraph summaryText = doc.createParagraph();
            summaryText.createRun().setText("Always keep transactions short to avoid lock contention.");

            doc.write(out);
            return out.toByteArray();
        }
    }

    private String hmacSha256(String secret, byte[] payload) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] digest = mac.doFinal(payload);
        StringBuilder sb = new StringBuilder("sha256=");
        for (byte b : digest) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }
}
