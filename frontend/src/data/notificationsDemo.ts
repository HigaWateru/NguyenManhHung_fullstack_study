import type { AuthUser } from '../types/auth';

export type NotificationPortalRole = 'LEARNER' | 'RECRUITER' | 'ADMIN';

export type NotificationCategory =
  | 'COMMENT_REPLY'
  | 'POST_REACTION'
  | 'STUDY_REMINDER'
  | 'LAB_RESULT'
  | 'SYSTEM';

export interface DemoNotification {
  id: string;
  category: NotificationCategory;
  actorName: string;
  actorInitials: string;
  actorTone: 'blue' | 'emerald' | 'amber' | 'rose' | 'indigo';
  actionText: string;
  highlightText: string;
  previewText?: string;
  createdAt: string;
  read: boolean;
  targetView: string;
}

export const NOTIFICATIONS_STORAGE_PREFIX = 'fs_notifications_demo_v1_';

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function buildSeedNotifications(role: NotificationPortalRole): DemoNotification[] {
  if (role === 'RECRUITER') {
    return [
      {
        id: 'notif-hr-1',
        category: 'LAB_RESULT',
        actorName: 'Nguyễn Minh Anh',
        actorInitials: 'MA',
        actorTone: 'emerald',
        actionText: 'đã hoàn thành bài sàng lọc riêng tư',
        highlightText: 'Backend Java & Spring Cloud (86/100 điểm)',
        previewText: 'Đã vượt qua 5/5 bộ kiểm thử ẩn trên Judge0 và hoàn tất phần System Design.',
        createdAt: minutesAgo(18),
        read: false,
        targetView: 'candidates',
      },
      {
        id: 'notif-hr-2',
        category: 'SYSTEM',
        actorName: 'Ban quản trị',
        actorInitials: 'QT',
        actorTone: 'blue',
        actionText: 'đã phê duyệt bộ tiêu chí tuyển dụng',
        highlightText: 'Senior Java Backend Engineer',
        previewText: 'Trọng số Rubric đã sẵn sàng áp dụng cho các đợt phỏng vấn mới.',
        createdAt: minutesAgo(65),
        read: false,
        targetView: 'company-hiring',
      },
      {
        id: 'notif-hr-3',
        category: 'COMMENT_REPLY',
        actorName: 'Phạm Gia Huy',
        actorInitials: 'GH',
        actorTone: 'indigo',
        actionText: 'đã phản hồi bình luận của bạn trong bài viết',
        highlightText: 'Tránh race condition trừ tiền ví điện tử',
        createdAt: minutesAgo(310),
        read: true,
        targetView: 'forum',
      },
      {
        id: 'notif-hr-4',
        category: 'STUDY_REMINDER',
        actorName: 'Quản lý mã mời',
        actorInitials: 'MM',
        actorTone: 'amber',
        actionText: 'có 2 mã mời riêng tư sắp hết hạn trong',
        highlightText: '24 giờ tới',
        previewText: 'Kiểm tra và gia hạn nếu ứng viên cần thêm thời gian hoàn thành.',
        createdAt: minutesAgo(1560),
        read: true,
        targetView: 'invites',
      },
      {
        id: 'notif-hr-5',
        category: 'POST_REACTION',
        actorName: 'Trần Minh Khôi và 4 người khác',
        actorInitials: 'MK',
        actorTone: 'rose',
        actionText: 'đã quan tâm đến ngân hàng đề công khai',
        highlightText: 'FinTech Payment Systems Challenge',
        createdAt: minutesAgo(2880),
        read: true,
        targetView: 'banks',
      },
    ];
  }

  if (role === 'ADMIN') {
    return [
      {
        id: 'notif-ad-1',
        category: 'SYSTEM',
        actorName: 'CloudVN Solutions',
        actorInitials: 'CV',
        actorTone: 'amber',
        actionText: 'vừa gửi hồ sơ xác minh doanh nghiệp và',
        highlightText: '2 bộ tiêu chí tuyển dụng chờ duyệt',
        previewText: 'Cần đối chiếu tên miền doanh nghiệp trước khi cấp quyền phát hành đề.',
        createdAt: minutesAgo(15),
        read: false,
        targetView: 'companies',
      },
      {
        id: 'notif-ad-2',
        category: 'COMMENT_REPLY',
        actorName: 'Diễn đàn cộng đồng',
        actorInitials: 'DĐ',
        actorTone: 'rose',
        actionText: 'ghi nhận thảo luận mới cần theo dõi kiểm duyệt tại bài',
        highlightText: 'Chia sẻ kinh nghiệm phỏng vấn Backend quý này',
        createdAt: minutesAgo(50),
        read: false,
        targetView: 'forum',
      },
      {
        id: 'notif-ad-3',
        category: 'SYSTEM',
        actorName: 'Đồng bộ tri thức',
        actorInitials: 'KB',
        actorTone: 'blue',
        actionText: 'đã hoàn tất quét cập nhật',
        highlightText: '15 tài liệu gốc từ Knowledge Base',
        previewText: 'Các bài học do Quản trị viên chỉnh sửa vẫn được giữ nguyên an toàn.',
        createdAt: minutesAgo(290),
        read: true,
        targetView: 'audit',
      },
      {
        id: 'notif-ad-4',
        category: 'LAB_RESULT',
        actorName: 'Giám sát tài khoản',
        actorInitials: 'TK',
        actorTone: 'emerald',
        actionText: 'có 5 tài khoản người học mới đăng ký trong',
        highlightText: '24 giờ gần nhất',
        createdAt: minutesAgo(1620),
        read: true,
        targetView: 'users',
      },
      {
        id: 'notif-ad-5',
        category: 'STUDY_REMINDER',
        actorName: 'Kho học liệu',
        actorInitials: 'KH',
        actorTone: 'indigo',
        actionText: 'còn 1 khóa ôn tập doanh nghiệp ở trạng thái bản nháp:',
        highlightText: 'Cloud & Distributed Systems Lab',
        createdAt: minutesAgo(3100),
        read: true,
        targetView: 'courses',
      },
    ];
  }

  return [
    {
      id: 'notif-lr-1',
      category: 'COMMENT_REPLY',
      actorName: 'Lê Quốc Quản',
      actorInitials: 'QQ',
      actorTone: 'indigo',
      actionText: 'đã trả lời bình luận của bạn trong bài viết',
      highlightText: 'Chia sẻ luồng xác thực JWT RS256 qua API Gateway',
      previewText: 'Thường để TTL 5 đến 15 phút và tự nạp lại ngay khi gặp keyId lạ.',
      createdAt: minutesAgo(12),
      read: false,
      targetView: 'forum',
    },
    {
      id: 'notif-lr-2',
      category: 'POST_REACTION',
      actorName: 'Phạm Gia Huy và 2 người khác',
      actorInitials: 'GH',
      actorTone: 'rose',
      actionText: 'đã thích bình luận của bạn trong',
      highlightText: 'Kết hợp LEFT JOIN FETCH với Pageable trong Hibernate',
      createdAt: minutesAgo(45),
      read: false,
      targetView: 'forum',
    },
    {
      id: 'notif-lr-3',
      category: 'STUDY_REMINDER',
      actorName: 'Nhắc ôn tập thẻ ghi nhớ',
      actorInitials: 'ÔN',
      actorTone: 'amber',
      actionText: 'bạn có 4 thẻ đến hạn ôn tập hôm nay ở chuyên đề',
      highlightText: 'Backend & SQL',
      previewText: 'Ôn đúng nhịp giúp ghi nhớ lâu hơn trước khi vào vòng phỏng vấn kỹ thuật.',
      createdAt: minutesAgo(120),
      read: false,
      targetView: 'progress',
    },
    {
      id: 'notif-lr-4',
      category: 'LAB_RESULT',
      actorName: 'Hệ thống chấm bài',
      actorInitials: 'J0',
      actorTone: 'emerald',
      actionText: 'chúc mừng bạn đạt 100/100 điểm bài thực hành',
      highlightText: 'Chống Race Condition bằng SELECT ... FOR UPDATE',
      previewText: 'Tất cả 3/3 tiêu chí kiểm thử SQL đã đạt trong 82ms.',
      createdAt: minutesAgo(300),
      read: true,
      targetView: 'study',
    },
    {
      id: 'notif-lr-5',
      category: 'COMMENT_REPLY',
      actorName: 'Trần Thu Hà',
      actorInitials: 'TH',
      actorTone: 'blue',
      actionText: 'đã bình luận trong bài viết bạn đã lưu',
      highlightText: 'Tránh race condition trừ tiền ví điện tử',
      createdAt: minutesAgo(540),
      read: true,
      targetView: 'forum',
    },
    {
      id: 'notif-lr-6',
      category: 'SYSTEM',
      actorName: 'VietFin Tech',
      actorInitials: 'VF',
      actorTone: 'blue',
      actionText: 'vừa công khai khóa ôn tập mới',
      highlightText: 'Luyện Phỏng vấn Backend FinTech Thực Chiến',
      createdAt: minutesAgo(1560),
      read: true,
      targetView: 'courses',
    },
    {
      id: 'notif-lr-7',
      category: 'SYSTEM',
      actorName: 'Ngân hàng đề thi',
      actorInitials: 'ĐỀ',
      actorTone: 'indigo',
      actionText: 'bạn có lời mời tham gia vòng sàng lọc',
      highlightText: 'Backend Java & Microservices',
      createdAt: minutesAgo(2880),
      read: true,
      targetView: 'banks',
    },
  ];
}

export function getNotificationStorageKey(user: AuthUser | null, role: NotificationPortalRole): string {
  const emailPart = (user?.email || 'guest').trim().toLowerCase().replace(/[^a-z0-9@._-]/g, '');
  return `${NOTIFICATIONS_STORAGE_PREFIX}${role.toLowerCase()}_${emailPart}`;
}

export function loadDemoNotifications(
  storageKey: string,
  role: NotificationPortalRole
): DemoNotification[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      const seeded = buildSeedNotifications(role);
      localStorage.setItem(storageKey, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed as DemoNotification[];
    }
  } catch {
    // Fallback to initial seed
  }
  return buildSeedNotifications(role);
}

export function saveDemoNotifications(storageKey: string, items: DemoNotification[]): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function resetDemoNotifications(
  storageKey: string,
  role: NotificationPortalRole
): DemoNotification[] {
  const seeded = buildSeedNotifications(role);
  saveDemoNotifications(storageKey, seeded);
  return seeded;
}

export function formatNotificationTime(iso: string): string {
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

export function isRecentNotification(item: DemoNotification): boolean {
  if (!item.read) return true;
  const ageHours = (Date.now() - new Date(item.createdAt).getTime()) / 3_600_000;
  return Number.isFinite(ageHours) && ageHours < 24;
}
