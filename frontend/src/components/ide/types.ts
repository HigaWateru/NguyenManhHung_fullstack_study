export interface TerminalLogLine {
  id: string;
  type: 'prompt' | 'output' | 'error' | 'system' | 'success';
  text: string;
}

export type TerminalTabKind = 'pty' | 'judge0' | 'stdin' | 'ports';

export interface LabCheckRule {
  label: string;
  test: (allCode: string) => boolean;
}

export const LAB_CHECK_RULES: Record<string, LabCheckRule[]> = {
  'spring-boot-microservices': [
    {
      label: 'Khai báo @FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ...)',
      test: (code) =>
        code.includes('@FeignClient') &&
        code.includes('PROGRESS-SERVICE') &&
        code.includes('fallbackFactory'),
    },
    {
      label: 'Định nghĩa endpoint @PostMapping lưu tiến độ bài thực hành',
      test: (code) => code.includes('@PostMapping') && code.includes('recordSubmissionProgress'),
    },
    {
      label: 'Cài đặt FallbackFactory<ProgressServiceClient> chống lỗi Cascading Failure',
      test: (code) => code.includes('FallbackFactory<ProgressServiceClient>'),
    },
  ],
  'react-core': [
    {
      label: 'Khai báo hàm Generic useFetch<T>(url: string)',
      test: (code) => code.includes('useFetch<T>'),
    },
    {
      label: 'Kiểm tra bộ nhớ đệm apiCache[url] trước khi gọi fetch',
      test: (code) => code.includes('apiCache[url]'),
    },
    {
      label: 'Khởi tạo AbortController và gọi abortController.abort() khi cleanup',
      test: (code) =>
        code.includes('new AbortController()') && code.includes('abortController.abort()'),
    },
  ],
  'spring-data-jpa-hibernate': [
    {
      label: 'Sử dụng @DynamicUpdate và FetchType.LAZY trên quan hệ @OneToMany',
      test: (code) => code.includes('@DynamicUpdate') && code.includes('FetchType.LAZY'),
    },
    {
      label: 'Gắn @BatchSize(size = 20) để gom nhóm câu lệnh SELECT con',
      test: (code) => code.includes('@BatchSize'),
    },
    {
      label: 'Sử dụng LEFT JOIN FETCH trong @Query của Repository',
      test: (code) => code.includes('JOIN FETCH'),
    },
  ],
};
