export type ForumCategory =
  | 'ALL'
  | 'QA'
  | 'INTERVIEW'
  | 'KNOWLEDGE'
  | 'SYSTEM_DESIGN'
  | 'CAREER'
  | 'SAVED';

export type ForumPostCategory = Exclude<ForumCategory, 'ALL' | 'SAVED'>;

export type ForumAuthorRole = 'LEARNER' | 'RECRUITER' | 'ADMIN';

export interface ForumComment {
  id: string;
  parentId?: string | null;
  authorName: string;
  authorEmail: string;
  authorRole: ForumAuthorRole;
  companyLabel?: string | null;
  anonymous?: boolean;
  content: string;
  createdAt: string;
  likedBy: string[];
  hidden?: boolean;
}

export interface ForumPost {
  id: string;
  category: ForumPostCategory;
  title: string;
  content: string;
  codeSnippet?: string | null;
  codeLanguage?: string | null;
  tags: string[];
  authorName: string;
  authorEmail: string;
  authorRole: ForumAuthorRole;
  companyLabel?: string | null;
  anonymous?: boolean;
  createdAt: string;
  pinned?: boolean;
  hidden?: boolean;
  likedBy: string[];
  bookmarkedBy: string[];
  comments: ForumComment[];
}

export const FORUM_STORAGE_KEY = 'fs_community_forum_demo_v1';

export const FORUM_CATEGORY_OPTIONS: Array<{
  id: ForumCategory;
  label: string;
}> = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'QA', label: 'Hỏi đáp kỹ thuật' },
  { id: 'INTERVIEW', label: 'Kinh nghiệm phỏng vấn' },
  { id: 'KNOWLEDGE', label: 'Chia sẻ kiến thức' },
  { id: 'SYSTEM_DESIGN', label: 'Thiết kế hệ thống' },
  { id: 'CAREER', label: 'Góc nghề nghiệp' },
  { id: 'SAVED', label: 'Đã lưu' },
];

export const FORUM_POST_CATEGORIES: Array<{
  id: ForumPostCategory;
  label: string;
}> = [
  { id: 'QA', label: 'Hỏi đáp kỹ thuật' },
  { id: 'INTERVIEW', label: 'Kinh nghiệm phỏng vấn' },
  { id: 'KNOWLEDGE', label: 'Chia sẻ kiến thức' },
  { id: 'SYSTEM_DESIGN', label: 'Thiết kế hệ thống' },
  { id: 'CAREER', label: 'Góc nghề nghiệp' },
];

export const CODE_LANGUAGE_OPTIONS = [
  'java',
  'typescript',
  'sql',
  'yaml',
  'bash',
] as const;

export function getCategoryLabel(category: ForumPostCategory): string {
  switch (category) {
    case 'QA':
      return 'Hỏi đáp kỹ thuật';
    case 'INTERVIEW':
      return 'Kinh nghiệm phỏng vấn';
    case 'KNOWLEDGE':
      return 'Chia sẻ kiến thức';
    case 'SYSTEM_DESIGN':
      return 'Thiết kế hệ thống';
    case 'CAREER':
      return 'Góc nghề nghiệp';
  }
}

export function getAuthorRoleLabel(role: ForumAuthorRole): string {
  switch (role) {
    case 'ADMIN':
      return 'Quản trị viên';
    case 'RECRUITER':
      return 'Nhà tuyển dụng';
    case 'LEARNER':
      return 'Người học';
  }
}

export function formatForumTime(iso: string): string {
  const timestamp = new Date(iso).getTime();
  if (Number.isNaN(timestamp)) return 'Vừa xong';
  const diffMinutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (diffMinutes < 1) return 'Vừa xong';
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} ngày trước`;
  return new Date(iso).toLocaleDateString('vi-VN');
}

export function extractTrendingTags(posts: ForumPost[], limit = 8): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();
  for (const post of posts) {
    if (post.hidden) continue;
    for (const rawTag of post.tags) {
      const normalized = rawTag.trim().toLowerCase().replace(/^#+/, '');
      if (!normalized) continue;
      counts.set(normalized, (counts.get(normalized) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, limit);
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

export const INITIAL_FORUM_POSTS: ForumPost[] = [
  {
    id: 'post-gw-jwt-rs256',
    category: 'SYSTEM_DESIGN',
    title: 'Chia sẻ luồng xác thực JWT RS256 qua API Gateway và bẫy Header giả mạo',
    content:
      'Mình vừa hoàn thiện luồng Auth theo mô hình Microservices trong đồ án: API Gateway xác thực JWT RS256 bằng JWKS công khai, strip toàn bộ header X-User-* và X-Company-* từ client bên ngoài rồi mới bơm danh tính sạch xuống các service phía sau. Nếu ai đang tách dịch vụ mà vẫn tin trực tiếp header từ client thì rất dễ dính lỗi leo thang quyền.',
    codeLanguage: 'java',
    codeSnippet: `ServerHttpRequest sanitized = exchange.getRequest().mutate()
    .headers(h -> {
        h.remove("X-User-Id");
        h.remove("X-User-Roles");
        h.remove("X-Company-Id");
    })
    .build();`,
    tags: ['system-design', 'jwt', 'spring-cloud'],
    authorName: 'Lê Quốc Quản',
    authorEmail: 'admin@fullstack.local',
    authorRole: 'ADMIN',
    createdAt: hoursAgo(2),
    pinned: true,
    likedBy: ['learner@fullstack.local', 'hr@vietfin.vn', 'fresh.learner@fullstack.local'],
    bookmarkedBy: ['learner@fullstack.local'],
    comments: [
      {
        id: 'cmt-gw-1',
        parentId: null,
        authorName: 'Nguyễn Minh Anh',
        authorEmail: 'learner@fullstack.local',
        authorRole: 'LEARNER',
        content: 'Cảm ơn anh, phần strip header này rất hay bị quên khi mới làm Gateway. Cho em hỏi cache JWKS nên để TTL bao lâu là hợp lý ạ?',
        createdAt: hoursAgo(1.5),
        likedBy: ['admin@fullstack.local'],
      },
      {
        id: 'cmt-gw-2',
        parentId: 'cmt-gw-1',
        authorName: 'Lê Quốc Quản',
        authorEmail: 'admin@fullstack.local',
        authorRole: 'ADMIN',
        content: 'Thường để 5 đến 15 phút và tự fetch lại ngay khi gặp keyId (kid) lạ để lúc xoay vòng khóa RSA không bị gián đoạn request.',
        createdAt: hoursAgo(1.1),
        likedBy: ['learner@fullstack.local', 'hr@vietfin.vn'],
      },
    ],
  },
  {
    id: 'post-jpa-n-plus-1',
    category: 'QA',
    title: 'Kết hợp LEFT JOIN FETCH với Pageable trong Hibernate có thực sự nguy hiểm?',
    content:
      'Mình đang tối ưu danh sách khóa học có quan hệ @OneToMany sang bài học. Khi thêm JOIN FETCH kèm Pageable thì Hibernate bắn warning HHH90003004 (firstResult/maxResults specified with collection fetch). Mọi người thường xử lý theo hướng query ID phân trang trước rồi mới fetch collection, hay dùng @BatchSize(size = 20)?',
    codeLanguage: 'java',
    codeSnippet: `@Query("""
    SELECT DISTINCT c FROM CourseEntity c
    LEFT JOIN FETCH c.lessons
    WHERE c.publishStatus = 'PUBLISHED'
""")
List<CourseEntity> findPublishedWithLessons();`,
    tags: ['spring-jpa', 'hibernate', 'backend'],
    authorName: 'Nguyễn Minh Anh',
    authorEmail: 'learner@fullstack.local',
    authorRole: 'LEARNER',
    createdAt: hoursAgo(5),
    likedBy: ['admin@fullstack.local', 'fresh.learner@fullstack.local'],
    bookmarkedBy: [],
    comments: [
      {
        id: 'cmt-jpa-1',
        parentId: null,
        authorName: 'Phạm Gia Huy',
        authorEmail: 'fresh.learner@fullstack.local',
        authorRole: 'LEARNER',
        content: 'Bên mình tách 2 bước: bước 1 phân trang chỉ lấy danh sách courseId, bước 2 query WHERE c.id IN :ids kèm JOIN FETCH. Không bao giờ lo OOM trên RAM.',
        createdAt: hoursAgo(4.2),
        likedBy: ['learner@fullstack.local'],
      },
      {
        id: 'cmt-jpa-2',
        parentId: 'cmt-jpa-1',
        authorName: 'Nguyễn Minh Anh',
        authorEmail: 'learner@fullstack.local',
        authorRole: 'LEARNER',
        content: 'Cách đó sạch thật, kết hợp thêm open-in-view=false là bắt được hết lỗi lazy sớm từ dev.',
        createdAt: hoursAgo(3.8),
        likedBy: ['fresh.learner@fullstack.local'],
      },
    ],
  },
  {
    id: 'post-sql-for-update',
    category: 'KNOWLEDGE',
    title: 'Tránh race condition trừ tiền ví điện tử bằng SELECT ... FOR UPDATE',
    content:
      'Một bài kinh điển khi phỏng vấn Backend: nếu 2 request rút tiền cùng lúc đọc balance = 100.000 rồi mới trừ thì cả 2 đều pass điều kiện. Cách xử lý gọn ở tầng PostgreSQL là mở transaction rõ ràng và khóa dòng ví bằng FOR UPDATE trước khi kiểm tra số dư.',
    codeLanguage: 'sql',
    codeSnippet: `BEGIN;

SELECT balance
FROM wallets
WHERE id = 1
FOR UPDATE;

UPDATE wallets
SET balance = balance - 50000
WHERE id = 1 AND balance >= 50000;

COMMIT;`,
    tags: ['postgresql', 'concurrency', 'sql'],
    authorName: 'Phạm Gia Huy',
    authorEmail: 'fresh.learner@fullstack.local',
    authorRole: 'LEARNER',
    createdAt: hoursAgo(11),
    likedBy: ['learner@fullstack.local', 'hr@vietfin.vn', 'admin@fullstack.local'],
    bookmarkedBy: ['learner@fullstack.local'],
    comments: [
      {
        id: 'cmt-sql-1',
        parentId: null,
        authorName: 'Trần Thu Hà',
        authorEmail: 'hr@vietfin.vn',
        authorRole: 'RECRUITER',
        companyLabel: 'VietFin Tech',
        content: 'Với team thanh toán, ứng viên trả lời được cả Pessimistic Lock (FOR UPDATE) lẫn Optimistic Lock (@Version) và biết khi nào chọn cái nào luôn là điểm cộng lớn.',
        createdAt: hoursAgo(9.5),
        likedBy: ['fresh.learner@fullstack.local', 'learner@fullstack.local'],
      },
    ],
  },
  {
    id: 'post-react-abort',
    category: 'KNOWLEDGE',
    title: 'Mẹo tránh Race Condition trong useEffect khi chuyển bài học nhanh',
    content:
      'Trong Course Player, nếu người học click liên tiếp từ Bài 1 sang Bài 2 mà mạng không đều, response của Bài 1 có thể về sau và ghi đè lên nội dung Bài 2. Luôn tạo AbortController trong useEffect và abort() ở cleanup function sẽ xử lý triệt để lỗi này.',
    codeLanguage: 'typescript',
    codeSnippet: `useEffect(() => {
  const controller = new AbortController();
  fetchLesson(slug, { signal: controller.signal })
    .then(setLesson)
    .catch((err) => {
      if (err.name !== 'AbortError') setError(err);
    });
  return () => controller.abort();
}, [slug]);`,
    tags: ['react', 'typescript', 'frontend'],
    authorName: 'Nguyễn Minh Anh',
    authorEmail: 'learner@fullstack.local',
    authorRole: 'LEARNER',
    createdAt: hoursAgo(19),
    likedBy: ['fresh.learner@fullstack.local'],
    bookmarkedBy: [],
    comments: [],
  },
  {
    id: 'post-interview-backend-middle',
    category: 'INTERVIEW',
    title: 'Tổng kết trải nghiệm ôn phỏng vấn Backend Middle sau 3 tuần luyện Lab',
    content:
      'Mình xin chia sẻ vài ý chung (không tiết lộ đề riêng của công ty nào) sau khi vừa qua vòng kỹ thuật: người phỏng vấn hỏi khá sâu về bản chất transaction isolation trong PostgreSQL, cách thiết kế idempotency key cho API thanh toán và cách xử lý circuit breaker khi service phụ bị chậm. Phần live coding chấm rất kỹ cách đặt tên biến và xử lý edge case null/empty.',
    tags: ['phong-van', 'backend', 'chia-se'],
    authorName: 'Ứng viên ẩn danh',
    authorEmail: 'learner@fullstack.local',
    authorRole: 'LEARNER',
    anonymous: true,
    createdAt: hoursAgo(29),
    likedBy: ['fresh.learner@fullstack.local', 'admin@fullstack.local', 'hr@vietfin.vn'],
    bookmarkedBy: ['fresh.learner@fullstack.local'],
    comments: [
      {
        id: 'cmt-iv-1',
        parentId: null,
        authorName: 'Phạm Gia Huy',
        authorEmail: 'fresh.learner@fullstack.local',
        authorRole: 'LEARNER',
        content: 'Cảm ơn bạn đã chia sẻ đúng trọng tâm. Phần idempotency key mình vẫn còn mơ hồ, bạn có dùng Redis hay unique constraint trong DB?',
        createdAt: hoursAgo(26),
        likedBy: [],
      },
      {
        id: 'cmt-iv-2',
        parentId: 'cmt-iv-1',
        authorName: 'Ứng viên ẩn danh',
        authorEmail: 'learner@fullstack.local',
        authorRole: 'LEARNER',
        anonymous: true,
        content: 'Mình chọn unique constraint trên bảng giao dịch trong DB làm nguồn sự thật cuối cùng, còn Redis chỉ dùng để chặn request trùng sớm ở lớp ngoài.',
        createdAt: hoursAgo(24.5),
        likedBy: ['fresh.learner@fullstack.local', 'admin@fullstack.local'],
      },
    ],
  },
  {
    id: 'post-career-recruiter-tips',
    category: 'CAREER',
    title: 'Nhà tuyển dụng nhìn gì ở CV và GitHub của kỹ sư Fullstack Junior/Middle?',
    content:
      'Góc nhìn từ người trực tiếp lọc hồ sơ: thay vì liệt kê thật nhiều tên framework, hãy mô tả rõ 1 đến 2 bài toán thực tế bạn tự giải quyết (ví dụ: giảm thời gian query từ 800ms xuống 40ms nhờ composite index, viết test cho Refresh Token Rotation). Một README gọn gàng kèm sơ đồ luồng luôn ghi điểm hơn repo rất nhiều file nhưng không rõ cách chạy.',
    tags: ['nghe-nghiep', 'cv', 'phong-van', 'fullstack'],
    authorName: 'Trần Thu Hà',
    authorEmail: 'hr@vietfin.vn',
    authorRole: 'RECRUITER',
    companyLabel: 'VietFin Tech',
    createdAt: hoursAgo(44),
    likedBy: ['learner@fullstack.local', 'fresh.learner@fullstack.local', 'admin@fullstack.local'],
    bookmarkedBy: ['learner@fullstack.local'],
    comments: [
      {
        id: 'cmt-cr-1',
        parentId: null,
        authorName: 'Nguyễn Minh Anh',
        authorEmail: 'learner@fullstack.local',
        authorRole: 'LEARNER',
        content: 'Rất hữu ích ạ! Em sẽ sửa lại phần mô tả dự án theo hướng số liệu và quyết định kỹ thuật cụ thể.',
        createdAt: hoursAgo(40),
        likedBy: ['hr@vietfin.vn'],
      },
    ],
  },
];

export function loadForumPosts(): ForumPost[] {
  try {
    const raw = localStorage.getItem(FORUM_STORAGE_KEY);
    if (!raw) return INITIAL_FORUM_POSTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length >= 0) {
      return parsed as ForumPost[];
    }
  } catch {
    // Ignore invalid local storage payload
  }
  return INITIAL_FORUM_POSTS;
}

export function saveForumPosts(posts: ForumPost[]): void {
  try {
    localStorage.setItem(FORUM_STORAGE_KEY, JSON.stringify(posts));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetForumPosts(): ForumPost[] {
  saveForumPosts(INITIAL_FORUM_POSTS);
  return INITIAL_FORUM_POSTS;
}
