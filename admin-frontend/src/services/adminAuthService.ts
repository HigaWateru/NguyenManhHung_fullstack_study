import type {
  AuthTokenResponse,
  AuthUser,
  ProblemDetailError,
} from '../types/admin';

const USE_BACKEND_AUTH = import.meta.env.VITE_USE_BACKEND_AUTH !== 'false';
export const IS_BACKEND_AUTH_ENABLED = USE_BACKEND_AUTH;

const GATEWAY_ORIGIN = (
  import.meta.env.VITE_API_GATEWAY_URL || 'http://localhost:8080'
).replace(/\/$/, '');
const DIRECT_AUTH_ORIGIN = (
  import.meta.env.VITE_AUTH_SERVICE_URL || 'http://localhost:8086'
).replace(/\/$/, '');
export const LEARNER_APP_URL = (
  import.meta.env.VITE_LEARNER_APP_URL || 'http://localhost:5173'
).replace(/\/$/, '');

let preferredOrigin: string | null = null;
let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<AuthTokenResponse> | null = null;

export class AdminAuthError extends Error {
  status: number;
  title: string;

  constructor(problem: ProblemDetailError) {
    super(problem.detail);
    this.name = 'AdminAuthError';
    this.status = problem.status;
    this.title = problem.title;
  }
}

export function getAdminAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function clearAdminAccessToken(): void {
  inMemoryAccessToken = null;
}

function fallbackErrorMessage(status: number): string {
  switch (status) {
    case 401:
      return 'Phiên đăng nhập chưa có hoặc đã hết hạn. Vui lòng đăng nhập lại.';
    case 403:
      return 'Tài khoản của bạn không có quyền Quản trị viên (ROLE_ADMIN).';
    case 423:
      return 'Tài khoản đang bị tạm khóa do nhập sai mật khẩu quá số lần cho phép.';
    default:
      return `Máy chủ xác thực phản hồi lỗi HTTP ${status}.`;
  }
}

async function parseProblemDetail(res: Response): Promise<AdminAuthError> {
  try {
    const body = (await res.json()) as Partial<ProblemDetailError>;
    return new AdminAuthError({
      type: body.type,
      title: body.title || 'Xác thực Quản trị thất bại',
      status: body.status || res.status,
      detail: body.detail || fallbackErrorMessage(res.status),
      instance: body.instance,
    });
  } catch {
    return new AdminAuthError({
      title: 'Xác thực Quản trị thất bại',
      status: res.status,
      detail: fallbackErrorMessage(res.status),
    });
  }
}

function getOrderedOrigins(): string[] {
  const defaults =
    GATEWAY_ORIGIN === DIRECT_AUTH_ORIGIN
      ? [GATEWAY_ORIGIN]
      : [GATEWAY_ORIGIN, DIRECT_AUTH_ORIGIN];

  if (!preferredOrigin) {
    return defaults;
  }
  return [preferredOrigin, ...defaults.filter((origin) => origin !== preferredOrigin)];
}

async function fetchAuthEndpoint(path: string, init: RequestInit): Promise<Response> {
  const origins = getOrderedOrigins();
  let lastNetworkError: unknown = null;

  for (const origin of origins) {
    try {
      const response = await fetch(`${origin}/api/v1/auth${path}`, {
        ...init,
        credentials: 'include',
      });
      preferredOrigin = origin;
      return response;
    } catch (err) {
      if (preferredOrigin === origin) {
        preferredOrigin = null;
      }
      lastNetworkError = err;
    }
  }

  throw new AdminAuthError({
    status: 503,
    title: 'Backend xác thực chưa sẵn sàng',
    detail:
      lastNetworkError instanceof Error
        ? `Không kết nối được tới ${origins.join(' hoặc ')}. Hãy khởi chạy Backend :8080 hoặc :8086.`
        : 'Không kết nối được tới dịch vụ xác thực Backend.',
  });
}

const FALLBACK_ADMIN_USER: AuthUser = {
  id: '11111111-1111-1111-1111-111111111104',
  email: 'admin@fullstack.local',
  fullName: 'Lê Quốc Quản',
  headline: 'Platform Administrator',
  bio: 'Quản trị hệ thống học liệu Knowledge Base và kiểm duyệt doanh nghiệp.',
  roles: ['ROLE_ADMIN'],
  providers: ['LOCAL'],
};

export const adminAuthService = {
  async restoreSession(): Promise<AuthTokenResponse> {
    if (refreshPromise) {
      return refreshPromise;
    }

    refreshPromise = (async () => {
      if (!USE_BACKEND_AUTH) {
        return {
          accessToken: 'local-demo-admin-session',
          tokenType: 'Bearer',
          expiresInSeconds: 900,
          user: FALLBACK_ADMIN_USER,
        };
      }

      const res = await fetchAuthEndpoint('/refresh', {
        method: 'POST',
      });
      if (!res.ok) {
        clearAdminAccessToken();
        throw await parseProblemDetail(res);
      }
      const data = (await res.json()) as AuthTokenResponse;
      inMemoryAccessToken = data.accessToken;
      return data;
    })();

    try {
      return await refreshPromise;
    } finally {
      refreshPromise = null;
    }
  },

  async login(email: string, password: string, rememberMe = true): Promise<AuthTokenResponse> {
    if (!USE_BACKEND_AUTH) {
      if (email.trim().toLowerCase() === 'admin@fullstack.local' && password === 'Admin@2026') {
        return {
          accessToken: 'local-demo-admin-session',
          tokenType: 'Bearer',
          expiresInSeconds: 900,
          user: FALLBACK_ADMIN_USER,
        };
      }
      throw new AdminAuthError({
        status: 401,
        title: 'Sai thông tin đăng nhập',
        detail: 'Tài khoản demo Quản trị là admin@fullstack.local / Admin@2026.',
      });
    }

    const res = await fetchAuthEndpoint('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email.trim(),
        password,
        rememberMe,
      }),
    });

    if (!res.ok) {
      throw await parseProblemDetail(res);
    }

    const data = (await res.json()) as AuthTokenResponse;
    inMemoryAccessToken = data.accessToken;
    return data;
  },

  async logout(): Promise<void> {
    const token = getAdminAccessToken();
    clearAdminAccessToken();

    if (!USE_BACKEND_AUTH) {
      return;
    }

    try {
      await fetchAuthEndpoint('/logout', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    } catch {
      // Clear local session state even if network call fails
    }
  },
};
