import type * as monaco from 'monaco-editor';

type MonacoApi = typeof monaco;

interface SnippetEntry {
  label: string;
  insertText: string;
  detail: string;
  documentation?: string;
  kind: 'keyword' | 'snippet' | 'class' | 'interface' | 'method' | 'function' | 'property' | 'variable';
  isSnippet?: boolean;
}

function mapKind(m: MonacoApi, kind: SnippetEntry['kind']): monaco.languages.CompletionItemKind {
  const K = m.languages.CompletionItemKind;
  switch (kind) {
    case 'keyword':
      return K.Keyword;
    case 'snippet':
      return K.Snippet;
    case 'class':
      return K.Class;
    case 'interface':
      return K.Interface;
    case 'method':
      return K.Method;
    case 'function':
      return K.Function;
    case 'property':
      return K.Property;
    case 'variable':
      return K.Variable;
  }
}

function toCompletionItem(
  m: MonacoApi,
  entry: SnippetEntry,
  range: monaco.IRange
): monaco.languages.CompletionItem {
  return {
    label: entry.label,
    kind: mapKind(m, entry.kind),
    insertText: entry.insertText,
    insertTextRules: entry.isSnippet
      ? m.languages.CompletionItemInsertTextRule.InsertAsSnippet
      : undefined,
    detail: entry.detail,
    documentation: entry.documentation,
    range,
  };
}

const JAVA_DOT_RECEIVERS: Record<string, SnippetEntry[]> = {
  'System.out': [
    { label: 'println', insertText: 'println(${1:value});', detail: 'PrintStream.println', kind: 'method', isSnippet: true },
    { label: 'print', insertText: 'print(${1:value});', detail: 'PrintStream.print', kind: 'method', isSnippet: true },
    { label: 'printf', insertText: 'printf("${1:%s}%n", ${2:arg});', detail: 'PrintStream.printf', kind: 'method', isSnippet: true },
  ],
  System: [
    { label: 'out.println', insertText: 'out.println(${1:msg});', detail: 'Ghi dòng ra stdout', kind: 'method', isSnippet: true },
    { label: 'currentTimeMillis', insertText: 'currentTimeMillis()', detail: 'Thời gian hiện tại (ms)', kind: 'method', isSnippet: true },
    { label: 'nanoTime', insertText: 'nanoTime()', detail: 'Độ phân giải nanosecond', kind: 'method', isSnippet: true },
    { label: 'getenv', insertText: 'getenv("${1:ENV_KEY}")', detail: 'Đọc biến môi trường', kind: 'method', isSnippet: true },
  ],
  Collectors: [
    { label: 'toList', insertText: 'toList()', detail: 'Gom stream thành List', kind: 'method' },
    { label: 'toSet', insertText: 'toSet()', detail: 'Gom stream thành Set', kind: 'method' },
    { label: 'groupingBy', insertText: 'groupingBy(${1:Item::getKey})', detail: 'Nhóm phần tử thành Map', kind: 'method', isSnippet: true },
    { label: 'joining', insertText: 'joining("${1:, }")', detail: 'Nối chuỗi từ Stream', kind: 'method', isSnippet: true },
    { label: 'toMap', insertText: 'toMap(${1:keyMapper}, ${2:valMapper})', detail: 'Chuyển Stream sang Map', kind: 'method', isSnippet: true },
  ],
  Optional: [
    { label: 'of', insertText: 'of(${1:value})', detail: 'Bọc giá trị khác null', kind: 'method', isSnippet: true },
    { label: 'ofNullable', insertText: 'ofNullable(${1:value})', detail: 'Bọc giá trị có thể null', kind: 'method', isSnippet: true },
    { label: 'empty', insertText: 'empty()', detail: 'Trả về Optional rỗng', kind: 'method' },
  ],
  Executors: [
    { label: 'newVirtualThreadPerTaskExecutor', insertText: 'newVirtualThreadPerTaskExecutor()', detail: 'Java 21 Virtual Threads (Project Loom)', kind: 'method' },
    { label: 'newFixedThreadPool', insertText: 'newFixedThreadPool(${1:8})', detail: 'Pool thread cố định', kind: 'method', isSnippet: true },
    { label: 'newCachedThreadPool', insertText: 'newCachedThreadPool()', detail: 'Pool tự mở rộng', kind: 'method' },
  ],
  Collections: [
    { label: 'emptyList', insertText: 'emptyList()', detail: 'Immutable empty List', kind: 'method' },
    { label: 'emptyMap', insertText: 'emptyMap()', detail: 'Immutable empty Map', kind: 'method' },
    { label: 'unmodifiableList', insertText: 'unmodifiableList(${1:list})', detail: 'Chỉ đọc', kind: 'method', isSnippet: true },
    { label: 'sort', insertText: 'sort(${1:list})', detail: 'Sắp xếp danh sách', kind: 'method', isSnippet: true },
  ],
  Arrays: [
    { label: 'asList', insertText: 'asList(${1:items})', detail: 'Tạo List fixed-size', kind: 'method', isSnippet: true },
    { label: 'stream', insertText: 'stream(${1:array})', detail: 'Mở Stream từ mảng', kind: 'method', isSnippet: true },
    { label: 'copyOf', insertText: 'copyOf(${1:array}, ${2:len})', detail: 'Sao chép mảng', kind: 'method', isSnippet: true },
  ],
  UUID: [
    { label: 'randomUUID', insertText: 'randomUUID()', detail: 'Sinh UUID v4 ngẫu nhiên', kind: 'method' },
    { label: 'fromString', insertText: 'fromString(${1:str})', detail: 'Parse chuỗi sang UUID', kind: 'method', isSnippet: true },
  ],
  Instant: [
    { label: 'now', insertText: 'now()', detail: 'Mốc thời gian UTC hiện tại', kind: 'method' },
    { label: 'parse', insertText: 'parse("${1:2026-12-14T00:00:00Z}")', detail: 'Parse ISO-8601 Instant', kind: 'method', isSnippet: true },
  ],
  Duration: [
    { label: 'ofSeconds', insertText: 'ofSeconds(${1:5})', detail: 'Khoảng thời gian theo giây', kind: 'method', isSnippet: true },
    { label: 'ofMillis', insertText: 'ofMillis(${1:500})', detail: 'Khoảng thời gian theo ms', kind: 'method', isSnippet: true },
    { label: 'ofMinutes', insertText: 'ofMinutes(${1:10})', detail: 'Khoảng thời gian theo phút', kind: 'method', isSnippet: true },
  ],
  CompletableFuture: [
    { label: 'supplyAsync', insertText: 'supplyAsync(() -> ${1:result})', detail: 'Chạy tác vụ bất đồng bộ trả giá trị', kind: 'method', isSnippet: true },
    { label: 'runAsync', insertText: 'runAsync(() -> {\n    ${1:// task}\n})', detail: 'Chạy Runnable bất đồng bộ', kind: 'method', isSnippet: true },
    { label: 'allOf', insertText: 'allOf(${1:f1}, ${2:f2})', detail: 'Đợi tất cả CompletableFuture', kind: 'method', isSnippet: true },
  ],
  List: [
    { label: 'of', insertText: 'of(${1:items})', detail: 'Immutable List (Java 9+)', kind: 'method', isSnippet: true },
    { label: 'copyOf', insertText: 'copyOf(${1:col})', detail: 'Sao chép bất biến', kind: 'method', isSnippet: true },
  ],
  Map: [
    { label: 'of', insertText: 'of("${1:key}", ${2:value})', detail: 'Immutable Map (Java 9+)', kind: 'method', isSnippet: true },
    { label: 'ofEntries', insertText: 'ofEntries(Map.entry("${1:k}", ${2:v}))', detail: 'Immutable Map nhiều entry', kind: 'method', isSnippet: true },
  ],
  Set: [
    { label: 'of', insertText: 'of(${1:items})', detail: 'Immutable Set', kind: 'method', isSnippet: true },
  ],
  lock: [
    { label: 'readLock().lock()', insertText: 'readLock().lock();', detail: 'Mở khóa đọc chia sẻ', kind: 'method' },
    { label: 'readLock().unlock()', insertText: 'readLock().unlock();', detail: 'Đóng khóa đọc trong finally', kind: 'method' },
    { label: 'writeLock().lock()', insertText: 'writeLock().lock();', detail: 'Mở khóa ghi độc quyền', kind: 'method' },
    { label: 'writeLock().unlock()', insertText: 'writeLock().unlock();', detail: 'Đóng khóa ghi trong finally', kind: 'method' },
  ],
  rwLock: [
    { label: 'readLock().lock()', insertText: 'readLock().lock();', detail: 'Mở khóa đọc chia sẻ', kind: 'method' },
    { label: 'readLock().unlock()', insertText: 'readLock().unlock();', detail: 'Đóng khóa đọc trong finally', kind: 'method' },
    { label: 'writeLock().lock()', insertText: 'writeLock().lock();', detail: 'Mở khóa ghi độc quyền', kind: 'method' },
    { label: 'writeLock().unlock()', insertText: 'writeLock().unlock();', detail: 'Đóng khóa ghi trong finally', kind: 'method' },
  ],
};

const JAVA_INSTANCE_METHODS: SnippetEntry[] = [
  { label: 'stream', insertText: 'stream()', detail: 'Tạo Stream từ Collection', kind: 'method' },
  { label: 'filter', insertText: 'filter(${1:item} -> ${2:condition})', detail: 'Stream.filter', kind: 'method', isSnippet: true },
  { label: 'map', insertText: 'map(${1:item} -> ${2:transformed})', detail: 'Stream / Optional map', kind: 'method', isSnippet: true },
  { label: 'collect', insertText: 'collect(${1:Collectors.toList()})', detail: 'Stream.collect', kind: 'method', isSnippet: true },
  { label: 'toList', insertText: 'toList()', detail: 'Java 16+ Stream.toList()', kind: 'method' },
  { label: 'forEach', insertText: 'forEach(${1:item} -> ${2:action})', detail: 'Duyệt qua từng phần tử', kind: 'method', isSnippet: true },
  { label: 'findFirst', insertText: 'findFirst()', detail: 'Lấy phần tử đầu (Optional)', kind: 'method' },
  { label: 'orElse', insertText: 'orElse(${1:defaultValue})', detail: 'Optional.orElse', kind: 'method', isSnippet: true },
  { label: 'orElseThrow', insertText: 'orElseThrow(() -> new ${1:IllegalStateException}("${2:Not found}"))', detail: 'Optional.orElseThrow', kind: 'method', isSnippet: true },
  { label: 'isPresent', insertText: 'isPresent()', detail: 'Kiểm tra Optional có giá trị', kind: 'method' },
  { label: 'isEmpty', insertText: 'isEmpty()', detail: 'Kiểm tra rỗng', kind: 'method' },
  { label: 'put', insertText: 'put(${1:key}, ${2:value})', detail: 'Map.put', kind: 'method', isSnippet: true },
  { label: 'get', insertText: 'get(${1:key})', detail: 'Map / List get', kind: 'method', isSnippet: true },
  { label: 'getOrDefault', insertText: 'getOrDefault(${1:key}, ${2:defaultValue})', detail: 'Map.getOrDefault', kind: 'method', isSnippet: true },
  { label: 'computeIfAbsent', insertText: 'computeIfAbsent(${1:key}, k -> ${2:value})', detail: 'Atomic compute trên Map', kind: 'method', isSnippet: true },
  { label: 'containsKey', insertText: 'containsKey(${1:key})', detail: 'Map.containsKey', kind: 'method', isSnippet: true },
  { label: 'entrySet', insertText: 'entrySet()', detail: 'Trả về Set<Map.Entry>', kind: 'method' },
  { label: 'size', insertText: 'size()', detail: 'Số lượng phần tử', kind: 'method' },
  { label: 'add', insertText: 'add(${1:item})', detail: 'Collection.add', kind: 'method', isSnippet: true },
  { label: 'remove', insertText: 'remove(${1:item})', detail: 'Collection / Map remove', kind: 'method', isSnippet: true },
  { label: 'equals', insertText: 'equals(${1:other})', detail: 'So sánh giá trị đối tượng', kind: 'method', isSnippet: true },
  { label: 'length', insertText: 'length()', detail: 'Độ dài chuỗi String', kind: 'method' },
  { label: 'substring', insertText: 'substring(${1:0}, ${2:end})', detail: 'Cắt chuỗi con', kind: 'method', isSnippet: true },
  { label: 'trim', insertText: 'trim()', detail: 'Xóa khoảng trắng hai đầu', kind: 'method' },
  { label: 'isBlank', insertText: 'isBlank()', detail: 'Kiểm tra chuỗi rỗng/khoảng trắng', kind: 'method' },
  { label: 'split', insertText: 'split("${1:,}")', detail: 'Tách chuỗi theo regex', kind: 'method', isSnippet: true },
  { label: 'toLowerCase', insertText: 'toLowerCase()', detail: 'Chuyển chữ thường', kind: 'method' },
  { label: 'toUpperCase', insertText: 'toUpperCase()', detail: 'Chuyển chữ hoa', kind: 'method' },
  { label: 'startsWith', insertText: 'startsWith("${1:prefix}")', detail: 'Kiểm tra tiền tố', kind: 'method', isSnippet: true },
  { label: 'contains', insertText: 'contains(${1:item})', detail: 'Kiểm tra tồn tại', kind: 'method', isSnippet: true },
];

const JAVA_ANNOTATIONS: SnippetEntry[] = [
  { label: '@RestController', insertText: '@RestController', detail: 'Spring MVC REST Controller', kind: 'interface' },
  { label: '@Controller', insertText: '@Controller', detail: 'Spring MVC Controller', kind: 'interface' },
  { label: '@RequestMapping', insertText: '@RequestMapping("${1:/api/v1/resource}")', detail: 'Ánh xạ route gốc Controller', kind: 'interface', isSnippet: true },
  { label: '@GetMapping', insertText: '@GetMapping("${1:/path}")', detail: 'Endpoint HTTP GET', kind: 'interface', isSnippet: true },
  { label: '@PostMapping', insertText: '@PostMapping("${1:/path}")', detail: 'Endpoint HTTP POST', kind: 'interface', isSnippet: true },
  { label: '@PutMapping', insertText: '@PutMapping("${1:/path}")', detail: 'Endpoint HTTP PUT', kind: 'interface', isSnippet: true },
  { label: '@PatchMapping', insertText: '@PatchMapping("${1:/path}")', detail: 'Endpoint HTTP PATCH', kind: 'interface', isSnippet: true },
  { label: '@DeleteMapping', insertText: '@DeleteMapping("${1:/path}")', detail: 'Endpoint HTTP DELETE', kind: 'interface', isSnippet: true },
  { label: '@PathVariable', insertText: '@PathVariable("${1:id}")', detail: 'Trích xuất path parameter', kind: 'interface', isSnippet: true },
  { label: '@RequestParam', insertText: '@RequestParam("${1:param}")', detail: 'Trích xuất query parameter', kind: 'interface', isSnippet: true },
  { label: '@RequestBody', insertText: '@RequestBody ', detail: 'Đọc JSON request body', kind: 'interface' },
  { label: '@RequestHeader', insertText: '@RequestHeader("${1:X-User-Id}")', detail: 'Đọc HTTP Header', kind: 'interface', isSnippet: true },
  { label: '@Valid', insertText: '@Valid ', detail: 'Kích hoạt Bean Validation', kind: 'interface' },
  { label: '@Service', insertText: '@Service', detail: 'Spring Service Bean', kind: 'interface' },
  { label: '@Repository', insertText: '@Repository', detail: 'Spring Data Repository Bean', kind: 'interface' },
  { label: '@Component', insertText: '@Component', detail: 'Spring Managed Component', kind: 'interface' },
  { label: '@Configuration', insertText: '@Configuration', detail: 'Spring Configuration Class', kind: 'interface' },
  { label: '@Bean', insertText: '@Bean', detail: 'Khai báo Spring Bean method', kind: 'interface' },
  { label: '@Value', insertText: '@Value("\\${${1:app.property}}")', detail: 'Inject cấu hình từ properties/YAML', kind: 'interface', isSnippet: true },
  { label: '@Autowired', insertText: '@Autowired', detail: 'Dependency Injection', kind: 'interface' },
  { label: '@Transactional', insertText: '@Transactional', detail: 'Quản lý Transaction ACID', kind: 'interface' },
  { label: '@Async', insertText: '@Async', detail: 'Thực thi method bất đồng bộ', kind: 'interface' },
  { label: '@Scheduled', insertText: '@Scheduled(fixedDelay = ${1:60000})', detail: 'Tác vụ lập lịch định kỳ', kind: 'interface', isSnippet: true },
  { label: '@Cacheable', insertText: '@Cacheable("${1:cacheName}")', detail: 'Lưu cache kết quả', kind: 'interface', isSnippet: true },
  { label: '@PreAuthorize', insertText: '@PreAuthorize("hasRole(\'${1:ADMIN}\')")', detail: 'Spring Security RBAC guard', kind: 'interface', isSnippet: true },
  { label: '@Entity', insertText: '@Entity', detail: 'JPA Entity ánh xạ bảng DB', kind: 'interface' },
  { label: '@Table', insertText: '@Table(name = "${1:table_name}")', detail: 'Chỉ định bảng PostgreSQL', kind: 'interface', isSnippet: true },
  { label: '@Id', insertText: '@Id', detail: 'Khóa chính Entity', kind: 'interface' },
  { label: '@GeneratedValue', insertText: '@GeneratedValue(strategy = GenerationType.UUID)', detail: 'Tự động sinh ID', kind: 'interface' },
  { label: '@Column', insertText: '@Column(name = "${1:col_name}", nullable = false)', detail: 'Ánh xạ cột JPA', kind: 'interface', isSnippet: true },
  { label: '@OneToMany', insertText: '@OneToMany(mappedBy = "${1:parent}", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)', detail: 'Quan hệ 1-N (LAZY)', kind: 'interface', isSnippet: true },
  { label: '@ManyToOne', insertText: '@ManyToOne(fetch = FetchType.LAZY)', detail: 'Quan hệ N-1 (LAZY)', kind: 'interface' },
  { label: '@OneToOne', insertText: '@OneToOne(fetch = FetchType.LAZY)', detail: 'Quan hệ 1-1', kind: 'interface' },
  { label: '@ManyToMany', insertText: '@ManyToMany(fetch = FetchType.LAZY)', detail: 'Quan hệ N-N', kind: 'interface' },
  { label: '@JoinColumn', insertText: '@JoinColumn(name = "${1:foreign_id}")', detail: 'Cột khóa ngoại', kind: 'interface', isSnippet: true },
  { label: '@BatchSize', insertText: '@BatchSize(size = 20)', detail: 'Hibernate batch fetching chống N+1', kind: 'interface' },
  { label: '@DynamicUpdate', insertText: '@DynamicUpdate', detail: 'Chỉ UPDATE các cột thay đổi', kind: 'interface' },
  { label: '@Version', insertText: '@Version', detail: 'Optimistic Locking JPA', kind: 'interface' },
  { label: '@Query', insertText: '@Query("${1:SELECT e FROM Entity e LEFT JOIN FETCH e.items}")', detail: 'JPQL / Native query tùy chỉnh', kind: 'interface', isSnippet: true },
  { label: '@EntityGraph', insertText: '@EntityGraph(attributePaths = { "${1:items}" })', detail: 'Nạp quan hệ chống N+1', kind: 'interface', isSnippet: true },
  { label: '@FeignClient', insertText: '@FeignClient(name = "${1:SERVICE-NAME}", fallbackFactory = ${2:FallbackFactory}.class)', detail: 'Spring Cloud OpenFeign client', kind: 'interface', isSnippet: true },
  { label: '@CircuitBreaker', insertText: '@CircuitBreaker(name = "${1:backend}", fallbackMethod = "${2:fallback}")', detail: 'Resilience4j Circuit Breaker', kind: 'interface', isSnippet: true },
  { label: '@Retry', insertText: '@Retry(name = "${1:backend}")', detail: 'Resilience4j Retry', kind: 'interface', isSnippet: true },
  { label: '@TimeLimiter', insertText: '@TimeLimiter(name = "${1:backend}")', detail: 'Resilience4j Timeout guard', kind: 'interface', isSnippet: true },
  { label: '@Bulkhead', insertText: '@Bulkhead(name = "${1:backend}")', detail: 'Resilience4j Bulkhead isolation', kind: 'interface', isSnippet: true },
  { label: '@RefreshScope', insertText: '@RefreshScope', detail: 'Nạp lại cấu hình qua /actuator/refresh', kind: 'interface' },
  { label: '@EnableEurekaServer', insertText: '@EnableEurekaServer', detail: 'Kích hoạt Eureka Discovery Server', kind: 'interface' },
  { label: '@EnableFeignClients', insertText: '@EnableFeignClients', detail: 'Quét các @FeignClient', kind: 'interface' },
  { label: '@SpringBootApplication', insertText: '@SpringBootApplication', detail: 'Điểm khởi chạy Spring Boot', kind: 'interface' },
  { label: '@Override', insertText: '@Override', detail: 'Ghi đè phương thức lớp cha', kind: 'interface' },
  { label: '@Test', insertText: '@Test', detail: 'JUnit 5 test case', kind: 'interface' },
  { label: '@BeforeEach', insertText: '@BeforeEach', detail: 'Setup chạy trước mỗi test', kind: 'interface' },
];

const JAVA_GENERAL_ITEMS: SnippetEntry[] = [
  // Keywords
  ...['public', 'private', 'protected', 'class', 'interface', 'record', 'enum', 'extends', 'implements', 'static', 'final', 'void', 'return', 'import', 'package', 'new', 'try', 'catch', 'finally', 'throw', 'throws', 'if', 'else', 'for', 'while', 'switch', 'case', 'default', 'var', 'boolean', 'int', 'long', 'double', 'true', 'false', 'null'].map((kw) => ({
    label: kw,
    insertText: kw === 'return' ? 'return ${1};' : kw,
    detail: 'Java keyword',
    kind: 'keyword' as const,
    isSnippet: kw === 'return',
  })),
  // Standard Types & Enterprise Classes
  { label: 'String', insertText: 'String', detail: 'java.lang.String', kind: 'class' },
  { label: 'List', insertText: 'List<${1:String}>', detail: 'java.util.List', kind: 'interface', isSnippet: true },
  { label: 'ArrayList', insertText: 'ArrayList<>()', detail: 'java.util.ArrayList', kind: 'class' },
  { label: 'Map', insertText: 'Map<${1:String}, ${2:Object}>', detail: 'java.util.Map', kind: 'interface', isSnippet: true },
  { label: 'HashMap', insertText: 'HashMap<>()', detail: 'java.util.HashMap', kind: 'class' },
  { label: 'ConcurrentHashMap', insertText: 'ConcurrentHashMap<>()', detail: 'Thread-safe ConcurrentHashMap', kind: 'class' },
  { label: 'Set', insertText: 'Set<${1:String}>', detail: 'java.util.Set', kind: 'interface', isSnippet: true },
  { label: 'Optional', insertText: 'Optional<${1:T}>', detail: 'java.util.Optional', kind: 'class', isSnippet: true },
  { label: 'Stream', insertText: 'Stream<${1:T}>', detail: 'java.util.stream.Stream', kind: 'interface', isSnippet: true },
  { label: 'CompletableFuture', insertText: 'CompletableFuture<${1:T}>', detail: 'Async Future', kind: 'class', isSnippet: true },
  { label: 'ReentrantLock', insertText: 'ReentrantLock', detail: 'Mutual exclusion lock', kind: 'class' },
  { label: 'ReentrantReadWriteLock', insertText: 'ReentrantReadWriteLock', detail: 'Read/Write Lock', kind: 'class' },
  { label: 'AtomicInteger', insertText: 'AtomicInteger', detail: 'Lock-free atomic int', kind: 'class' },
  { label: 'AtomicLong', insertText: 'AtomicLong', detail: 'Lock-free atomic long', kind: 'class' },
  { label: 'ExecutorService', insertText: 'ExecutorService', detail: 'Thread pool executor', kind: 'interface' },
  { label: 'BigDecimal', insertText: 'BigDecimal', detail: 'Độ chính xác tài chính/tiền tệ', kind: 'class' },
  { label: 'ResponseEntity', insertText: 'ResponseEntity<${1:Object}>', detail: 'Spring HTTP response wrapper', kind: 'class', isSnippet: true },
  { label: 'ProblemDetail', insertText: 'ProblemDetail', detail: 'RFC 7807 error payload (Spring 6)', kind: 'class' },
  { label: 'Page', insertText: 'Page<${1:T}>', detail: 'Spring Data paginated result', kind: 'interface', isSnippet: true },
  { label: 'Pageable', insertText: 'Pageable', detail: 'Spring Data pagination param', kind: 'interface' },
  { label: 'FallbackFactory', insertText: 'FallbackFactory<${1:Client}>', detail: 'OpenFeign + Resilience4j fallback', kind: 'interface', isSnippet: true },
  { label: 'HttpClient', insertText: 'HttpClient', detail: 'java.net.http.HttpClient', kind: 'class' },
  // Snippets
  { label: 'psvm', insertText: 'public static void main(String[] args) {\n    ${1:// code}\n}', detail: 'Java main entrypoint', kind: 'snippet', isSnippet: true },
  { label: 'sout', insertText: 'System.out.println(${1});', detail: 'In ra stdout', kind: 'snippet', isSnippet: true },
  { label: 'soutf', insertText: 'System.out.printf("${1:%s}%n", ${2:arg});', detail: 'In định dạng stdout', kind: 'snippet', isSnippet: true },
  { label: 'fori', insertText: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n    ${3}\n}', detail: 'Vòng lặp for chỉ mục', kind: 'snippet', isSnippet: true },
  { label: 'foreach', insertText: 'for (${1:var} ${2:item} : ${3:collection}) {\n    ${4}\n}', detail: 'Enhanced for loop', kind: 'snippet', isSnippet: true },
  { label: 'tryc', insertText: 'try {\n    ${1}\n} catch (${2:Exception} ex) {\n    ${3:throw new RuntimeException(ex);}\n}', detail: 'Khối try-catch', kind: 'snippet', isSnippet: true },
  { label: 'tryf', insertText: 'try {\n    ${1}\n} finally {\n    ${2}\n}', detail: 'Khối try-finally', kind: 'snippet', isSnippet: true },
  { label: 'trylock', insertText: '${1:lock}.writeLock().lock();\ntry {\n    ${2}\n} finally {\n    ${1:lock}.writeLock().unlock();\n}', detail: 'Safe Lock try-finally pattern', kind: 'snippet', isSnippet: true },
  { label: 'record', insertText: 'public record ${1:RecordName}(${2:String id}) {}', detail: 'Java 21 immutable record', kind: 'snippet', isSnippet: true },
  { label: 'class', insertText: 'public class ${1:ClassName} {\n    ${2}\n}', detail: 'Khai báo Java class', kind: 'snippet', isSnippet: true },
  { label: 'interface', insertText: 'public interface ${1:InterfaceName} {\n    ${2}\n}', detail: 'Khai báo Java interface', kind: 'snippet', isSnippet: true },
  { label: 'LEFT JOIN FETCH', insertText: 'LEFT JOIN FETCH ${1:e.items}', detail: 'JPQL eager fetch chống N+1', kind: 'snippet', isSnippet: true },
];

const SQL_ITEMS: SnippetEntry[] = [
  ...['SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT JOIN', 'INNER JOIN', 'RIGHT JOIN', 'ON', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'OFFSET', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'CREATE TABLE', 'CREATE INDEX', 'IF NOT EXISTS', 'BEGIN', 'COMMIT', 'ROLLBACK', 'FOR UPDATE', 'FOR SHARE', 'SKIP LOCKED', 'NOWAIT', 'EXPLAIN ANALYZE', 'RETURNING', 'ON CONFLICT', 'DO NOTHING', 'DO UPDATE', 'DISTINCT', 'AS', 'AND', 'OR', 'NOT', 'IN', 'EXISTS', 'BETWEEN', 'LIKE', 'ILIKE', 'IS NULL', 'IS NOT NULL', 'ASC', 'DESC'].map((kw) => ({
    label: kw,
    insertText: kw,
    detail: 'PostgreSQL keyword',
    kind: 'keyword' as const,
  })),
  ...['UUID', 'BIGINT', 'INTEGER', 'VARCHAR', 'TEXT', 'TIMESTAMPTZ', 'TIMESTAMP', 'JSONB', 'BOOLEAN', 'NUMERIC', 'VECTOR'].map((dt) => ({
    label: dt,
    insertText: dt,
    detail: 'PostgreSQL type',
    kind: 'class' as const,
  })),
  { label: 'COALESCE', insertText: 'COALESCE(${1:col}, ${2:fallback})', detail: 'Trả về giá trị đầu tiên khác NULL', kind: 'function', isSnippet: true },
  { label: 'NULLIF', insertText: 'NULLIF(${1:val1}, ${2:val2})', detail: 'Tránh chia cho 0', kind: 'function', isSnippet: true },
  { label: 'NOW()', insertText: 'NOW()', detail: 'Timestamp giao dịch hiện tại', kind: 'function' },
  { label: 'COUNT(*)', insertText: 'COUNT(*)', detail: 'Đếm số bản ghi', kind: 'function' },
  { label: 'ROW_NUMBER() OVER', insertText: 'ROW_NUMBER() OVER (PARTITION BY ${1:col} ORDER BY ${2:created_at} DESC)', detail: 'Window function đánh số dòng', kind: 'function', isSnippet: true },
  { label: 'DATE_TRUNC', insertText: "DATE_TRUNC('${1:day}', ${2:created_at})", detail: 'Cắt mốc thời gian', kind: 'function', isSnippet: true },
  { label: 'SELECT ... FROM ... WHERE', insertText: 'SELECT ${1:*}\nFROM ${2:schema.table}\nWHERE ${3:condition}\nLIMIT ${4:20};', detail: 'Mẫu truy vấn SELECT', kind: 'snippet', isSnippet: true },
  { label: 'BEGIN ... FOR UPDATE ... COMMIT', insertText: 'BEGIN;\nSELECT ${1:id, balance} FROM ${2:wallet.accounts} WHERE ${3:id = 101} FOR UPDATE;\nUPDATE ${2:wallet.accounts} SET ${4:balance = balance - 50000} WHERE ${3:id = 101};\nCOMMIT;', detail: 'Pessimistic Row Lock Transaction', kind: 'snippet', isSnippet: true },
  { label: 'CREATE INDEX IF NOT EXISTS', insertText: 'CREATE INDEX IF NOT EXISTS ${1:idx_table_col}\n    ON ${2:schema.table} (${3:col1, col2 DESC});', detail: 'Tạo Composite B-Tree Index', kind: 'snippet', isSnippet: true },
  { label: 'EXPLAIN (ANALYZE, BUFFERS)', insertText: 'EXPLAIN (ANALYZE, BUFFERS)\n${1:SELECT * FROM ...}', detail: 'Phân tích Index Scan vs Seq Scan', kind: 'snippet', isSnippet: true },
  { label: 'INSERT ... ON CONFLICT', insertText: 'INSERT INTO ${1:table} (${2:id, name})\nVALUES (${3:gen_random_uuid()}, \'${4:val}\')\nON CONFLICT (${5:id}) DO NOTHING;', detail: 'Idempotent Upsert / Seed SQL', kind: 'snippet', isSnippet: true },
];

const DOCKERFILE_ITEMS: SnippetEntry[] = [
  { label: 'FROM', insertText: 'FROM ${1:eclipse-temurin:21-jdk-alpine} AS ${2:builder}', detail: 'Base image / Multi-stage', kind: 'keyword', isSnippet: true },
  { label: 'WORKDIR', insertText: 'WORKDIR ${1:/workspace}', detail: 'Thiết lập thư mục làm việc', kind: 'keyword', isSnippet: true },
  { label: 'COPY', insertText: 'COPY ${1:src} ${2:./}', detail: 'Sao chép tệp vào image', kind: 'keyword', isSnippet: true },
  { label: 'COPY --from=builder', insertText: 'COPY --from=${1:builder} ${2:/workspace/build/libs/*.jar} ${3:app.jar}', detail: 'Copy artifact từ stage builder', kind: 'snippet', isSnippet: true },
  { label: 'RUN', insertText: 'RUN ${1:adduser -D appuser}', detail: 'Chạy lệnh tạo image layer', kind: 'keyword', isSnippet: true },
  { label: 'ENV', insertText: 'ENV ${1:JAVA_OPTS}="${2:-XX:+UseZGC}"', detail: 'Biến môi trường runtime', kind: 'keyword', isSnippet: true },
  { label: 'ARG', insertText: 'ARG ${1:VERSION}=${2:1.0.0}', detail: 'Build-time argument', kind: 'keyword', isSnippet: true },
  { label: 'EXPOSE', insertText: 'EXPOSE ${1:8080}', detail: 'Cổng dịch vụ container', kind: 'keyword', isSnippet: true },
  { label: 'USER', insertText: 'USER ${1:appuser}', detail: 'Bảo mật non-root user', kind: 'keyword', isSnippet: true },
  { label: 'HEALTHCHECK', insertText: 'HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \\\n  CMD curl -f http://localhost:${1:8080}/actuator/health || exit 1', detail: 'Kiểm tra sức khỏe container', kind: 'snippet', isSnippet: true },
  { label: 'ENTRYPOINT', insertText: 'ENTRYPOINT ["java", "-jar", "${1:app.jar}"]', detail: 'Lệnh khởi chạy chính (exec form)', kind: 'keyword', isSnippet: true },
  { label: 'CMD', insertText: 'CMD ["${1:npm}", "${2:start}"]', detail: 'Tham số mặc định', kind: 'keyword', isSnippet: true },
  { label: 'LABEL', insertText: 'LABEL org.opencontainers.image.title="${1:service}"', detail: 'Metadata OCI image', kind: 'keyword', isSnippet: true },
  {
    label: 'multistage-java',
    insertText:
      'FROM eclipse-temurin:21-jdk-alpine AS builder\nWORKDIR /workspace\nCOPY build.gradle.kts settings.gradle.kts gradlew ./\nCOPY src ./src\nRUN ./gradlew bootJar --no-daemon\n\nFROM eclipse-temurin:21-jre-alpine\nWORKDIR /app\nRUN adduser -D appuser\nUSER appuser\nCOPY --from=builder /workspace/build/libs/*.jar app.jar\nEXPOSE 8080\nENTRYPOINT ["java", "-jar", "app.jar"]',
    detail: 'Multi-stage Java 21 + Non-root chuẩn Production',
    kind: 'snippet',
    isSnippet: true,
  },
];

const YAML_ITEMS: SnippetEntry[] = [
  { label: 'name', insertText: 'name: ${1:CI Pipeline}', detail: 'Tên workflow hoặc step', kind: 'property', isSnippet: true },
  { label: 'on', insertText: 'on:\n  push:\n    branches: [ ${1:main} ]\n  pull_request:\n    branches: [ ${1:main} ]', detail: 'GitHub Actions triggers', kind: 'snippet', isSnippet: true },
  { label: 'permissions', insertText: 'permissions:\n  contents: read\n  id-token: write', detail: 'Least-privilege OIDC permissions', kind: 'snippet', isSnippet: true },
  { label: 'jobs', insertText: 'jobs:\n  ${1:build-and-test}:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: ${2:echo "ok"}', detail: 'Khối job CI/CD', kind: 'snippet', isSnippet: true },
  { label: 'runs-on', insertText: 'runs-on: ubuntu-latest', detail: 'Runner GitHub Actions', kind: 'property' },
  { label: 'needs', insertText: 'needs: [ ${1:build-and-test} ]', detail: 'Chờ job phụ thuộc hoàn tất', kind: 'property', isSnippet: true },
  { label: 'strategy', insertText: 'strategy:\n  matrix:\n    ${1:java}: [ "21" ]', detail: 'Matrix build', kind: 'snippet', isSnippet: true },
  { label: 'steps', insertText: 'steps:\n  - uses: actions/checkout@v4\n  - name: ${1:Run tests}\n    run: ${2:./gradlew test}', detail: 'Các bước thực thi trong job', kind: 'snippet', isSnippet: true },
  { label: 'uses: actions/checkout@v4', insertText: '- uses: actions/checkout@v4', detail: 'Checkout mã nguồn repo', kind: 'snippet' },
  { label: 'uses: actions/setup-java@v4', insertText: '- uses: actions/setup-java@v4\n  with:\n    distribution: temurin\n    java-version: "21"\n    cache: gradle', detail: 'Cài JDK 21 kèm Gradle cache', kind: 'snippet' },
  { label: 'uses: actions/setup-node@v4', insertText: '- uses: actions/setup-node@v4\n  with:\n    node-version: "20"\n    cache: npm', detail: 'Cài Node.js 20 kèm npm cache', kind: 'snippet' },
  { label: 'services', insertText: 'services:\n  ${1:app}:\n    image: ${2:image:tag}\n    ports:\n      - "${3:8080:8080}"', detail: 'Docker Compose services block', kind: 'snippet', isSnippet: true },
  { label: 'healthcheck', insertText: 'healthcheck:\n  test: ["CMD-SHELL", "${1:pg_isready -U postgres}"]\n  interval: 10s\n  timeout: 5s\n  retries: 5', detail: 'Compose healthcheck', kind: 'snippet', isSnippet: true },
  { label: 'depends_on', insertText: 'depends_on:\n  ${1:postgres}:\n    condition: service_healthy', detail: 'Chờ dependency healthy', kind: 'snippet', isSnippet: true },
  ...['image', 'build', 'ports', 'environment', 'volumes', 'networks', 'restart', 'deploy', 'with', 'env', 'run'].map((prop) => ({
    label: prop,
    insertText: `${prop}: `,
    detail: 'YAML property key',
    kind: 'property' as const,
  })),
];

const NGINX_ITEMS: SnippetEntry[] = [
  { label: 'server', insertText: 'server {\n    listen ${1:80};\n    server_name ${2:localhost};\n\n    location / {\n        proxy_pass http://${3:127.0.0.1:8080};\n    }\n}', detail: 'Nginx virtual host block', kind: 'snippet', isSnippet: true },
  { label: 'location', insertText: 'location ${1:/api/} {\n    proxy_pass http://${2:127.0.0.1:8080};\n    proxy_set_header Host \\$host;\n    proxy_set_header X-Real-IP \\$remote_addr;\n    proxy_set_header X-Forwarded-For \\$proxy_add_x_forwarded_for;\n}', detail: 'Reverse proxy location block', kind: 'snippet', isSnippet: true },
  { label: 'upstream', insertText: 'upstream ${1:backend_pool} {\n    server ${2:127.0.0.1:8080};\n}', detail: 'Load-balanced upstream', kind: 'snippet', isSnippet: true },
  { label: 'listen', insertText: 'listen ${1:80};', detail: 'Nginx listen port', kind: 'keyword', isSnippet: true },
  { label: 'server_name', insertText: 'server_name ${1:example.com};', detail: 'Virtual host domain', kind: 'keyword', isSnippet: true },
  { label: 'proxy_pass', insertText: 'proxy_pass http://${1:127.0.0.1:8080};', detail: 'Chuyển tiếp request upstream', kind: 'keyword', isSnippet: true },
  { label: 'proxy_http_version', insertText: 'proxy_http_version 1.1;', detail: 'Hỗ trợ keepalive & WebSocket', kind: 'keyword' },
  { label: 'proxy_set_header', insertText: 'proxy_set_header ${1:Host} ${2:\\$host};', detail: 'Chuyển tiếp header gốc', kind: 'keyword', isSnippet: true },
  { label: 'try_files', insertText: 'try_files \\$uri \\$uri/ /index.html;', detail: 'SPA routing fallback', kind: 'keyword' },
  { label: 'client_max_body_size', insertText: 'client_max_body_size ${1:10M};', detail: 'Giới hạn upload body', kind: 'keyword', isSnippet: true },
  { label: 'gzip', insertText: 'gzip on;', detail: 'Bật nén phản hồi HTTP', kind: 'keyword' },
  { label: 'add_header', insertText: 'add_header ${1:X-Frame-Options} "${2:DENY}" always;', detail: 'Thêm security response header', kind: 'keyword', isSnippet: true },
];

const GRADLE_ITEMS: SnippetEntry[] = [
  { label: 'plugins', insertText: 'plugins {\n    java\n    id("org.springframework.boot") version "${1:3.3.5}"\n}', detail: 'Gradle plugins block', kind: 'snippet', isSnippet: true },
  { label: 'dependencies', insertText: 'dependencies {\n    ${1}\n}', detail: 'Gradle dependencies block', kind: 'snippet', isSnippet: true },
  { label: 'implementation', insertText: 'implementation("${1:org.springframework.boot:spring-boot-starter-web}")', detail: 'Compile + Runtime dependency', kind: 'function', isSnippet: true },
  { label: 'testImplementation', insertText: 'testImplementation("${1:org.springframework.boot:spring-boot-starter-test}")', detail: 'Test dependency', kind: 'function', isSnippet: true },
  { label: 'runtimeOnly', insertText: 'runtimeOnly("${1:org.postgresql:postgresql}")', detail: 'Runtime-only dependency', kind: 'function', isSnippet: true },
  { label: 'compileOnly', insertText: 'compileOnly("${1:org.projectlombok:lombok}")', detail: 'Compile-only dependency', kind: 'function', isSnippet: true },
  { label: 'tasks.named', insertText: 'tasks.named<Test>("test") {\n    useJUnitPlatform()\n}', detail: 'Cấu hình task Gradle', kind: 'snippet', isSnippet: true },
  { label: 'java', insertText: 'java {\n    toolchain {\n        languageVersion.set(JavaLanguageVersion.of(21))\n    }\n}', detail: 'Java 21 Toolchain config', kind: 'snippet', isSnippet: true },
];

export function registerCustomCompletionProviders(m: MonacoApi): void {
  // 1. Java 21 / Spring Boot / JPA / Resilience4j
  m.languages.registerCompletionItemProvider('java', {
    triggerCharacters: ['.', '@'],
    provideCompletionItems(model, position) {
      const lineContent = model.getLineContent(position.lineNumber);
      const beforeCursor = lineContent.slice(0, position.column - 1);
      const word = model.getWordUntilPosition(position);

      // @ Annotation completion (ensure single @ by including '@' in replace range)
      const atMatch = beforeCursor.match(/@([A-Za-z0-9_]*)$/);
      if (atMatch) {
        const atCol = position.column - atMatch[0].length;
        const annRange: monaco.IRange = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: atCol,
          endColumn: position.column,
        };
        return {
          suggestions: JAVA_ANNOTATIONS.map((entry) => toCompletionItem(m, entry, annRange)),
        };
      }

      // Dot member completion (<expr>.<prefix>)
      const dotMatch = beforeCursor.match(/([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)?)\.([A-Za-z0-9_]*)$/);
      const defaultRange: monaco.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      if (dotMatch) {
        const receiverChain = dotMatch[1];
        const tailReceiver = receiverChain.split('.').pop() || receiverChain;
        const specific = JAVA_DOT_RECEIVERS[receiverChain] || JAVA_DOT_RECEIVERS[tailReceiver];
        const items = specific && specific.length > 0 ? specific : JAVA_INSTANCE_METHODS;
        return {
          suggestions: items.map((entry) => toCompletionItem(m, entry, defaultRange)),
        };
      }

      return {
        suggestions: [
          ...JAVA_GENERAL_ITEMS.map((entry) => toCompletionItem(m, entry, defaultRange)),
          ...JAVA_ANNOTATIONS.map((entry) => toCompletionItem(m, entry, defaultRange)),
        ],
      };
    },
  });

  // 2. PostgreSQL SQL
  m.languages.registerCompletionItemProvider('sql', {
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range: monaco.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      return {
        suggestions: SQL_ITEMS.map((entry) => toCompletionItem(m, entry, range)),
      };
    },
  });

  // 3. Dockerfile
  m.languages.registerCompletionItemProvider('dockerfile', {
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range: monaco.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      return {
        suggestions: DOCKERFILE_ITEMS.map((entry) => toCompletionItem(m, entry, range)),
      };
    },
  });

  // 4. YAML (GitHub Actions + Docker Compose)
  m.languages.registerCompletionItemProvider('yaml', {
    triggerCharacters: [':', ' '],
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range: monaco.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      return {
        suggestions: YAML_ITEMS.map((entry) => toCompletionItem(m, entry, range)),
      };
    },
  });

  // 5. Nginx Configuration
  m.languages.registerCompletionItemProvider('nginx', {
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range: monaco.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      return {
        suggestions: NGINX_ITEMS.map((entry) => toCompletionItem(m, entry, range)),
      };
    },
  });

  // 6. Gradle Kotlin DSL
  m.languages.registerCompletionItemProvider('kotlin', {
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range: monaco.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      return {
        suggestions: GRADLE_ITEMS.map((entry) => toCompletionItem(m, entry, range)),
      };
    },
  });
}
