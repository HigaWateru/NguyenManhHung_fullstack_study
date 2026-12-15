import type {
  RecruiterCandidateReport,
  RecruiterCompanyProfile,
  RecruiterHiringProfile,
  RecruiterInviteRecord,
  RecruiterQuestionBank,
} from '../types/recruiter';

export const INITIAL_RECRUITER_COMPANY: RecruiterCompanyProfile = {
  id: 'comp-vietfin',
  name: 'VietFin Tech',
  domain: 'vietfin.vn',
  verificationStatus: 'VERIFIED',
  techStack: ['Java 21', 'Spring Boot 3', 'PostgreSQL', 'Redis', 'Kafka', 'React 18'],
  headline: 'Nền tảng hạ tầng thanh toán số & đối soát thời gian thực',
  cultureSummary:
    'Ưu tiên kỹ sư nắm chắc giao dịch ACID, xử lý đồng thời an toàn và viết code sạch dễ kiểm thử.',
};

export const INITIAL_RECRUITER_HIRING_PROFILES: RecruiterHiringProfile[] = [
  {
    id: 'hp-vietfin-backend-junior',
    positionTitle: 'Backend Java Core Payment',
    targetLevel: 'Junior',
    minPassScore: 70,
    weights: {
      fundamentals: 25,
      systemDesign: 20,
      coding: 30,
      problemSolving: 15,
      communication: 10,
    },
    mustHaveSkills: ['Java 21', 'Spring Boot 3', 'PostgreSQL Transaction', 'RESTful API'],
    niceToHaveSkills: ['Resilience4j', 'Kafka', 'Redis Lock'],
    approvalStatus: 'PENDING_REVIEW',
    submittedAt: '2026-12-14 09:20',
  },
  {
    id: 'hp-vietfin-fullstack-middle',
    positionTitle: 'Fullstack Merchant Portal Engineer',
    targetLevel: 'Middle',
    minPassScore: 76,
    weights: {
      fundamentals: 20,
      systemDesign: 25,
      coding: 25,
      problemSolving: 15,
      communication: 15,
    },
    mustHaveSkills: ['TypeScript', 'React 18', 'Java Spring Cloud', 'SQL Indexing'],
    niceToHaveSkills: ['Docker Multi-stage', 'OpenFeign'],
    approvalStatus: 'APPROVED',
    submittedAt: '2026-12-08 11:10',
    reviewedReason: 'Quản trị viên đã phê duyệt trọng số và kỹ năng cho vị trí tuyển dụng này.',
  },
];

export const INITIAL_RECRUITER_BANKS: RecruiterQuestionBank[] = [
  {
    id: 'bank-vietfin-private-core',
    title: 'VietFin Core Payment Backend Screening (Q4/2026)',
    description:
      'Bộ đề sàng lọc riêng tư dành cho ứng viên nộp hồ sơ vị trí Core Payment. Không xuất hiện trên danh mục công khai.',
    visibility: 'PRIVATE_INVITE',
    targetRole: 'Backend',
    targetLevel: 'Junior',
    durationMinutes: 45,
    status: 'PUBLISHED',
    updatedAt: '2026-12-12 10:15',
    questions: [
      {
        id: 'q-vf-1',
        title: 'Chống trừ tiền âm bằng Pessimistic Lock',
        topic: 'PostgreSQL Transaction & Locking',
        difficulty: 'Junior',
        judge0LanguageLabel: 'PostgreSQL / SQL',
        prompt:
          'Viết transaction PostgreSQL thực hiện chuyển khoản an toàn giữa 2 tài khoản ví, ngăn Race Condition khi có 2 request đồng thời.',
        expectedKeyPoints: [
          'Mở BEGIN ... COMMIT rõ ràng và khóa dòng theo thứ tự id tăng dần để tránh Deadlock',
          'Dùng SELECT ... FOR UPDATE trước khi kiểm tra số dư balance >= amount',
        ],
        hiddenTestCases: [
          'Kiểm tra rollback khi balance < amount',
          'Kiểm tra thứ tự khóa tránh deadlock giữa 2 giao dịch chéo',
        ],
      },
      {
        id: 'q-vf-2',
        title: 'Thiết kế Idempotency Key cho Webhook Thanh toán',
        topic: 'Distributed Systems & Spring Boot',
        difficulty: 'Middle',
        judge0LanguageLabel: 'Java 21 (Judge0)',
        prompt:
          'Triển khai cơ chế chống xử lý trùng lặp khi đối tác ngân hàng gửi lại webhook 2 lần trong vòng 500ms.',
        expectedKeyPoints: [
          'Unique constraint trên payment_events(idempotency_key) hoặc Redis SETNX TTL',
          'Trả về HTTP 200 idempotent response thay vì ghi nhận giao dịch lần 2',
        ],
        hiddenTestCases: [
          'Gửi 2 request cùng idempotencyKey chỉ trừ tiền 1 lần',
          'Xử lý trường hợp request trước đang IN_PROGRESS',
        ],
      },
    ],
  },
  {
    id: 'bank-vietfin-public-challenge',
    title: 'VietFin Public Challenge: Java Concurrency & Circuit Breaker',
    description:
      'Thử thách công khai giúp ứng viên làm quen bài toán thực tế tại VietFin trước khi ứng tuyển chính thức.',
    visibility: 'PUBLIC_CHALLENGE',
    targetRole: 'Backend',
    targetLevel: 'Middle',
    durationMinutes: 35,
    status: 'PUBLISHED',
    updatedAt: '2026-12-10 16:40',
    questions: [
      {
        id: 'q-vf-pub-1',
        title: 'Cấu hình OpenFeign Fallback khi dịch vụ đối soát quá tải',
        topic: 'Spring Cloud Resilience4j',
        difficulty: 'Middle',
        judge0LanguageLabel: 'Java 21 (Judge0)',
        prompt:
          'Hoàn thiện FallbackFactory trả về trạng thái PENDING_RECONCILE an toàn khi PROGRESS-SERVICE phản hồi chậm quá 2 giây.',
        expectedKeyPoints: [
          'Ghi log nguyên nhân từ cause thay vì nuốt exception im lặng',
          'Không retry tự động cho mutation request chưa có idempotency key',
        ],
        hiddenTestCases: [
          'Timeout exception kích hoạt FallbackFactory và trả về mã dự phòng',
        ],
      },
    ],
  },
];

export const INITIAL_RECRUITER_INVITES: RecruiterInviteRecord[] = [
  {
    id: 'inv-1',
    token: 'INV-VIETFIN-8821',
    bankId: 'bank-vietfin-private-core',
    bankTitle: 'VietFin Core Payment Backend Screening (Q4/2026)',
    candidateName: 'Nguyễn Minh Anh',
    candidateEmail: 'learner@fullstack.local',
    expiresAt: '2026-12-25',
    maxAttempts: 2,
    attemptsUsed: 1,
    status: 'COMPLETED',
    createdAt: '2026-12-10',
  },
  {
    id: 'inv-2',
    token: 'INV-VIETFIN-9045',
    bankId: 'bank-vietfin-private-core',
    bankTitle: 'VietFin Core Payment Backend Screening (Q4/2026)',
    candidateName: 'Phạm Gia Huy',
    candidateEmail: 'fresh.learner@fullstack.local',
    expiresAt: '2026-12-28',
    maxAttempts: 2,
    attemptsUsed: 1,
    status: 'ACTIVE',
    createdAt: '2026-12-12',
  },
  {
    id: 'inv-3',
    token: 'INV-VIETFIN-7712',
    bankId: 'bank-vietfin-private-core',
    bankTitle: 'VietFin Core Payment Backend Screening (Q4/2026)',
    candidateName: 'Trần Hoàng Bảo',
    candidateEmail: 'bao.tran.dev@gmail.com',
    expiresAt: '2026-12-30',
    maxAttempts: 1,
    attemptsUsed: 0,
    status: 'ACTIVE',
    createdAt: '2026-12-14',
  },
];

export const INITIAL_CANDIDATE_REPORTS: RecruiterCandidateReport[] = [
  {
    id: 'cand-1',
    candidateName: 'Nguyễn Minh Anh',
    candidateEmail: 'learner@fullstack.local',
    bankId: 'bank-vietfin-private-core',
    bankTitle: 'VietFin Core Payment Backend Screening (Q4/2026)',
    inviteToken: 'INV-VIETFIN-8821',
    submittedAt: '2026-12-12 20:14',
    overallScore: 86,
    rubric: {
      fundamentals: 88,
      systemDesign: 82,
      coding: 90,
      problemSolving: 85,
      communication: 84,
    },
    judge0Summary: {
      passedTests: 5,
      totalTests: 5,
      languageLabel: 'PostgreSQL / SQL + Java 21',
      runtimeMs: 92,
      memoryKb: 28400,
    },
    codeSnapshot: `BEGIN;
SELECT balance FROM wallets WHERE id = 1 FOR UPDATE;
UPDATE wallets SET balance = balance - 50000 WHERE id = 1 AND balance >= 50000;
UPDATE wallets SET balance = balance + 50000 WHERE id = 2;
COMMIT;`,
    integritySignals: {
      tabSwitchCount: 1,
      largePasteCount: 0,
      note: 'Tín hiệu tham khảo: 1 lần chuyển tab ngắn, không phát hiện dán khối mã lớn bất thường.',
    },
    transcriptExcerpt: [
      {
        speaker: 'AI',
        content:
          'Nếu hai giao dịch A chuyển B và B chuyển A chạy đồng thời, giải pháp SELECT ... FOR UPDATE của bạn có thể gặp rủi ro gì?',
      },
      {
        speaker: 'CANDIDATE',
        content:
          'Có thể xảy ra Deadlock vòng. Em sẽ khóa các bản ghi ví theo thứ tự wallet_id tăng dần trước khi UPDATE để phá vỡ chu trình chờ.',
      },
    ],
    stage: 'INTERVIEW_NEXT',
    hrNote: 'Nắm rất chắc lock ordering trong PostgreSQL. Đề xuất mời phỏng vấn vòng Tech Lead.',
  },
  {
    id: 'cand-2',
    candidateName: 'Phạm Gia Huy',
    candidateEmail: 'fresh.learner@fullstack.local',
    bankId: 'bank-vietfin-private-core',
    bankTitle: 'VietFin Core Payment Backend Screening (Q4/2026)',
    inviteToken: 'INV-VIETFIN-9045',
    submittedAt: '2026-12-13 15:40',
    overallScore: 71,
    rubric: {
      fundamentals: 74,
      systemDesign: 64,
      coding: 75,
      problemSolving: 70,
      communication: 72,
    },
    judge0Summary: {
      passedTests: 4,
      totalTests: 5,
      languageLabel: 'PostgreSQL / SQL + Java 21',
      runtimeMs: 118,
      memoryKb: 31200,
    },
    codeSnapshot: `BEGIN;
SELECT balance FROM wallets WHERE id = 1 FOR UPDATE;
UPDATE wallets SET balance = balance - 50000 WHERE id = 1;
COMMIT;`,
    integritySignals: {
      tabSwitchCount: 3,
      largePasteCount: 1,
      note: 'Tín hiệu tham khảo: 3 lần chuyển tab và 1 lần dán đoạn cấu hình nhỏ. Nên hỏi xác minh lại tư duy xử lý edge case ở vòng sau.',
    },
    transcriptExcerpt: [
      {
        speaker: 'AI',
        content: 'Nếu số dư tài khoản nguồn nhỏ hơn 50000 thì câu UPDATE hiện tại xử lý thế nào?',
      },
      {
        speaker: 'CANDIDATE',
        content:
          'Hiện tại em mới kiểm tra sơ bộ, cần bổ sung thêm điều kiện WHERE balance >= 50000 và rollback nếu số dòng cập nhật bằng 0.',
      },
    ],
    stage: 'SHORTLISTED',
    hrNote: 'Tiềm năng tốt ở mức Fresher, cần rèn thêm xử lý trường hợp biên.',
  },
  {
    id: 'cand-3',
    candidateName: 'Lê Hoàng Minh',
    candidateEmail: 'minh.le.backend@gmail.com',
    bankId: 'bank-vietfin-public-challenge',
    bankTitle: 'VietFin Public Challenge: Java Concurrency & Circuit Breaker',
    submittedAt: '2026-12-14 08:25',
    overallScore: 79,
    rubric: {
      fundamentals: 80,
      systemDesign: 78,
      coding: 82,
      problemSolving: 77,
      communication: 76,
    },
    judge0Summary: {
      passedTests: 4,
      totalTests: 4,
      languageLabel: 'Java 21 (Judge0)',
      runtimeMs: 145,
      memoryKb: 42100,
    },
    codeSnapshot: `@Component
public class ProgressFallbackFactory implements FallbackFactory<ProgressServiceClient> {
  @Override
  public ProgressServiceClient create(Throwable cause) {
    return slug -> Map.of("status", "PENDING_RECONCILE", "reason", cause.getClass().getSimpleName());
  }
}`,
    integritySignals: {
      tabSwitchCount: 0,
      largePasteCount: 0,
      note: 'Phiên làm bài liên tục trên Web IDE, không ghi nhận chuyển tab hay dán mã lớn.',
    },
    transcriptExcerpt: [
      {
        speaker: 'AI',
        content:
          'Tại sao bạn dùng FallbackFactory thay vì fallback class thông thường của Resilience4j?',
      },
      {
        speaker: 'CANDIDATE',
        content:
          'FallbackFactory cho phép truy cập đối tượng Throwable cause để phân biệt lỗi timeout với lỗi 4xx nghiệp vụ trước khi log.',
      },
    ],
    stage: 'NEW',
    hrNote: '',
  },
];
