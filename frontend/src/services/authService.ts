import type { LearnerPreferences } from '../data/demoData';
import type {
  AuthProviderKind,
  AuthRole,
  AuthTokenResponse,
  AuthUser,
  ChangePasswordRequest,
  CompanyRegistrationRequest,
  CompanyUpgradeResponse,
  JwtClaims,
  LoginRequest,
  ProblemDetailError,
  RegisterRequest,
  SetPasswordRequest,
  UpdateProfileRequest,
} from '../types/auth';

const USE_BACKEND_AUTH = import.meta.env.VITE_USE_BACKEND_AUTH === 'true';
export const IS_BACKEND_AUTH_ENABLED = USE_BACKEND_AUTH;

const GATEWAY_ORIGIN = (
  import.meta.env.VITE_API_GATEWAY_URL || 'http://localhost:8080'
).replace(/\/$/, '');
const DIRECT_AUTH_ORIGIN = (
  import.meta.env.VITE_AUTH_SERVICE_URL || 'http://localhost:8086'
).replace(/\/$/, '');
const JWT_TTL_SECONDS = 900;

let preferredOrigin: string | null = null;

export interface AuthResult extends AuthTokenResponse {
  mode: 'LIVE_JWT' | 'LOCAL_DEMO';
}

export class AuthApiError extends Error {
  status: number;
  title: string;

  constructor(problem: ProblemDetailError) {
    super(problem.detail);
    this.name = 'AuthApiError';
    this.status = problem.status;
    this.title = problem.title;
  }
}

// Store JWT Access Token exclusively in JavaScript memory to mitigate XSS theft.
let inMemoryAccessToken: string | null = null;
let demoSessionUser: AuthUser | null = null;
let refreshPromise: Promise<AuthResult> | null = null;

interface DemoAccountRecord {
  password: string;
  user: AuthUser;
}

function getProfileStorageKey(userId: string): string {
  return `fs_user_profile_v1_${userId}`;
}

function mergeStoredProfile(user: AuthUser): AuthUser {
  try {
    const raw = localStorage.getItem(getProfileStorageKey(user.id));
    if (!raw) return user;
    const saved = JSON.parse(raw) as Partial<UpdateProfileRequest>;
    return {
      ...user,
      fullName: saved.fullName?.trim() ? saved.fullName.trim() : user.fullName,
      avatarUrl: saved.avatarUrl !== undefined ? saved.avatarUrl : user.avatarUrl,
      headline: saved.headline !== undefined ? saved.headline : user.headline,
      bio: saved.bio !== undefined ? saved.bio : user.bio,
      companyName: saved.companyName !== undefined ? saved.companyName : user.companyName,
      githubUrl: saved.githubUrl !== undefined ? saved.githubUrl : user.githubUrl,
      linkedinUrl: saved.linkedinUrl !== undefined ? saved.linkedinUrl : user.linkedinUrl,
    };
  } catch {
    return user;
  }
}

const demoAccounts = new Map<string, DemoAccountRecord>([
  [
    'learner@fullstack.local',
    {
      password: 'Study@2026',
      user: {
        id: '11111111-1111-1111-1111-111111111101',
        email: 'learner@fullstack.local',
        fullName: 'Nguyễn Minh Anh',
        headline: 'Fullstack Developer (Java 21 & React)',
        bio: 'Đang ôn tập kiến trúc Spring Cloud Microservices, tối ưu JPA/PostgreSQL và React Fiber.',
        githubUrl: 'https://github.com/minhanh-dev',
        roles: ['ROLE_LEARNER'],
        providers: ['LOCAL'],
      },
    },
  ],
  [
    'fresh.learner@fullstack.local',
    {
      password: 'Study@2026',
      user: {
        id: '11111111-1111-1111-1111-111111111102',
        email: 'fresh.learner@fullstack.local',
        fullName: 'Phạm Gia Huy',
        headline: 'Junior Backend Developer',
        bio: 'Đặt mục tiêu nâng cao kỹ năng Spring Boot và hệ thống phân tán.',
        roles: ['ROLE_LEARNER'],
        providers: ['LOCAL'],
      },
    },
  ],
  [
    'hr@vietfin.vn',
    {
      password: 'Recruiter@2026',
      user: {
        id: '11111111-1111-1111-1111-111111111103',
        email: 'hr@vietfin.vn',
        fullName: 'Trần Thu Hà',
        headline: 'Technical Recruiter tại VietFin Tech',
        bio: 'Phụ trách tuyển dụng kỹ sư Java Backend và Fullstack cho khối thanh toán.',
        companyName: 'VietFin Tech',
        companyId: '22222222-2222-2222-2222-222222222201',
        companyDomain: 'vietfin.vn',
        companyVerificationStatus: 'VERIFIED',
        roles: ['ROLE_RECRUITER'],
        providers: ['LOCAL'],
      },
    },
  ],
  [
    'admin@fullstack.local',
    {
      password: 'Admin@2026',
      user: {
        id: '11111111-1111-1111-1111-111111111104',
        email: 'admin@fullstack.local',
        fullName: 'Lê Quốc Quản',
        headline: 'Platform Administrator',
        bio: 'Quản trị hệ thống học liệu Knowledge Base và kiểm duyệt doanh nghiệp.',
        roles: ['ROLE_ADMIN'],
        providers: ['LOCAL'],
      },
    },
  ],
]);

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null;
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(segment: string): string {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function decodeJwtClaims(token: string): JwtClaims | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payloadJson = fromBase64Url(parts[1]);
    return JSON.parse(payloadJson) as JwtClaims;
  } catch {
    return null;
  }
}

function createUniqueId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 12)}`;
}

function buildDisplayNameFromEmail(email: string): string {
  const localPart = email.split('@')[0] || 'Developer';
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function buildLocalDemoJwt(user: AuthUser): AuthResult {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = toBase64Url(
    JSON.stringify({
      alg: 'RS256',
      typ: 'JWT',
      kid: 'frontend-demo-jwks-1',
    })
  );
  const payload = toBase64Url(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      roles: user.roles,
      jti: createUniqueId('jti'),
      iat: nowSec,
      exp: nowSec + JWT_TTL_SECONDS,
      iss: 'fullstack-study-auth',
    } satisfies JwtClaims)
  );
  const token = `${header}.${payload}.frontend-demo-signature`;
  demoSessionUser = user;
  setAccessToken(token);

  return {
    accessToken: token,
    tokenType: 'Bearer',
    expiresInSeconds: JWT_TTL_SECONDS,
    user,
    mode: 'LOCAL_DEMO',
  };
}

function fallbackErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return 'Dữ liệu yêu cầu không hợp lệ.';
    case 401:
      return 'Email hoặc mật khẩu không chính xác, hoặc phiên đăng nhập đã hết hạn.';
    case 403:
      return 'Tài khoản chưa có quyền thực hiện thao tác này.';
    case 409:
      return 'Email này đã được đăng ký trước đó. Hãy đăng nhập hoặc dùng OAuth2.';
    case 423:
      return 'Tài khoản tạm khóa 15 phút do nhập sai mật khẩu quá 5 lần liên tiếp.';
    case 429:
      return 'Bạn gửi yêu cầu quá nhanh. Vui lòng chờ một lát rồi thử lại.';
    default:
      return `Máy chủ xác thực phản hồi lỗi HTTP ${status}.`;
  }
}

interface ExtendedProblemDetail extends ProblemDetailError {
  errors?: Record<string, string> | Array<{ defaultMessage?: string; message?: string }>;
}

function extractValidationDetail(body: Partial<ExtendedProblemDetail>): string | undefined {
  if (!body.errors) return body.detail;
  if (Array.isArray(body.errors)) {
    const first = body.errors.find((item) => item?.defaultMessage || item?.message);
    return first?.defaultMessage || first?.message || body.detail;
  }
  const values = Object.values(body.errors).filter(
    (value): value is string => typeof value === 'string' && value.trim().length > 0
  );
  return values.length > 0 ? values.join(' ') : body.detail;
}

async function parseProblemDetail(res: Response): Promise<AuthApiError> {
  try {
    const body = (await res.json()) as Partial<ExtendedProblemDetail>;
    return new AuthApiError({
      type: body.type,
      title: body.title || 'Yêu cầu xác thực thất bại',
      status: body.status || res.status,
      detail: extractValidationDetail(body) || fallbackErrorMessage(res.status),
      instance: body.instance,
    });
  } catch {
    return new AuthApiError({
      title: 'Yêu cầu xác thực thất bại',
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

async function fetchApiEndpoint(fullPath: string, init: RequestInit): Promise<Response> {
  const origins = getOrderedOrigins();
  let lastNetworkError: unknown = null;

  for (const origin of origins) {
    try {
      const response = await fetch(`${origin}${fullPath}`, {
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

  throw new AuthApiError({
    status: 503,
    title: 'Backend xác thực chưa sẵn sàng',
    detail:
      'Không thể kết nối tới API Gateway (8080) hoặc auth-service (8086). Hãy chạy script scripts/start-auth-dev.ps1 để khởi động auth-service.',
    instance: lastNetworkError instanceof Error ? lastNetworkError.message : undefined,
  });
}

async function fetchAuthEndpoint(path: string, init: RequestInit): Promise<Response> {
  return fetchApiEndpoint(`/api/v1/auth${path}`, init);
}

async function resolveReachableAuthOrigin(): Promise<string> {
  const origins = getOrderedOrigins();

  for (const origin of origins) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1800);
    try {
      const probe = await fetch(`${origin}/.well-known/jwks.json`, {
        method: 'GET',
        credentials: 'include',
        signal: controller.signal,
      });
      if (probe.ok) {
        preferredOrigin = origin;
        return origin;
      }
    } catch {
      if (preferredOrigin === origin) {
        preferredOrigin = null;
      }
    } finally {
      window.clearTimeout(timer);
    }
  }

  throw new AuthApiError({
    status: 503,
    title: 'Backend OAuth2 chưa sẵn sàng',
    detail:
      'Không thể kết nối tới API Gateway (8080) hoặc auth-service (8086) để khởi tạo luồng OAuth2.',
  });
}

export const authService = {
  async login(req: LoginRequest): Promise<AuthResult> {
    if (!USE_BACKEND_AUTH) {
      const normalizedEmail = req.email.trim().toLowerCase();
      const existing = demoAccounts.get(normalizedEmail);
      if (existing) {
        if (existing.password !== req.password) {
          throw new AuthApiError({
            status: 401,
            title: 'Thông tin đăng nhập không hợp lệ',
            detail: 'Email hoặc mật khẩu không chính xác.',
          });
        }
        return buildLocalDemoJwt(mergeStoredProfile(existing.user));
      }

      const roles: AuthRole[] = normalizedEmail.includes('recruiter')
        ? ['ROLE_RECRUITER']
        : ['ROLE_LEARNER'];
      return buildLocalDemoJwt(
        mergeStoredProfile({
          id: createUniqueId('usr'),
          email: normalizedEmail,
          fullName: buildDisplayNameFromEmail(normalizedEmail),
          roles,
          providers: ['LOCAL'],
        })
      );
    }

    const res = await fetchAuthEndpoint('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      throw await parseProblemDetail(res);
    }
    const data = (await res.json()) as AuthTokenResponse;
    demoSessionUser = null;
    setAccessToken(data.accessToken);
    return { ...data, mode: 'LIVE_JWT' };
  },

  async register(req: RegisterRequest): Promise<AuthResult> {
    if (!USE_BACKEND_AUTH) {
      const normalizedEmail = req.email.trim().toLowerCase();
      if (demoAccounts.has(normalizedEmail)) {
        throw new AuthApiError({
          status: 409,
          title: 'Email đã được đăng ký',
          detail: 'Email này đã được đăng ký trước đó. Hãy đăng nhập hoặc dùng OAuth2.',
        });
      }

      const fallbackDomain = normalizedEmail.includes('@')
        ? normalizedEmail.split('@')[1]
        : 'company.local';
      const resolvedDomain =
        req.role === 'ROLE_RECRUITER'
          ? req.companyDomain?.trim().toLowerCase() || fallbackDomain
          : null;
      const newUser: AuthUser = {
        id: createUniqueId('usr'),
        email: normalizedEmail,
        fullName: req.fullName.trim(),
        roles: [req.role],
        providers: ['LOCAL'],
        companyName: req.role === 'ROLE_RECRUITER' ? req.companyName?.trim() || null : null,
        companyId: req.role === 'ROLE_RECRUITER' ? createUniqueId('cmp') : null,
        companyDomain: resolvedDomain,
        companyVerificationStatus: req.role === 'ROLE_RECRUITER' ? 'PENDING' : null,
      };
      demoAccounts.set(normalizedEmail, { password: req.password, user: newUser });
      return buildLocalDemoJwt(newUser);
    }

    const res = await fetchAuthEndpoint('/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      throw await parseProblemDetail(res);
    }
    const data = (await res.json()) as AuthTokenResponse;
    demoSessionUser = null;
    setAccessToken(data.accessToken);
    return { ...data, mode: 'LIVE_JWT' };
  },

  async loginWithOAuth2(provider: 'google' | 'github'): Promise<AuthResult | void> {
    if (!USE_BACKEND_AUTH) {
      const providerKind: AuthProviderKind = provider === 'google' ? 'GOOGLE' : 'GITHUB';
      const email =
        provider === 'google' ? 'minhanh.google@fullstack.local' : 'minhanh.github@fullstack.local';
      const fullName = provider === 'google' ? 'Minh Anh (Google)' : 'Minh Anh (GitHub)';
      return buildLocalDemoJwt({
        id: createUniqueId('usr'),
        email,
        fullName,
        roles: ['ROLE_LEARNER'],
        providers: [providerKind],
      });
    }

    const origin = await resolveReachableAuthOrigin();
    window.location.assign(`${origin}/oauth2/authorization/${provider}`);
  },

  async exchangeOAuth2Code(code: string): Promise<AuthResult> {
    if (!USE_BACKEND_AUTH) {
      return buildLocalDemoJwt({
        id: createUniqueId('usr'),
        email: 'oauth2.demo@fullstack.local',
        fullName: 'Minh Anh (OAuth2)',
        roles: ['ROLE_LEARNER'],
        providers: ['GOOGLE'],
      });
    }

    const res = await fetchAuthEndpoint('/oauth2/exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    if (!res.ok) {
      throw await parseProblemDetail(res);
    }
    const data = (await res.json()) as AuthTokenResponse;
    demoSessionUser = null;
    setAccessToken(data.accessToken);
    return { ...data, mode: 'LIVE_JWT' };
  },

  async refreshAccessToken(): Promise<AuthResult> {
    if (refreshPromise) {
      return refreshPromise;
    }

    refreshPromise = (async () => {
      if (!USE_BACKEND_AUTH) {
        if (!demoSessionUser) {
          throw new AuthApiError({
            status: 401,
            title: 'Chưa có phiên demo',
            detail: 'Vui lòng đăng nhập để khởi tạo phiên demo.',
          });
        }
        return buildLocalDemoJwt(demoSessionUser);
      }

      const res = await fetchAuthEndpoint('/refresh', {
        method: 'POST',
      });
      if (!res.ok) {
        clearAccessToken();
        throw await parseProblemDetail(res);
      }
      const data = (await res.json()) as AuthTokenResponse;
      setAccessToken(data.accessToken);
      return { ...data, mode: 'LIVE_JWT' };
    })();

    try {
      return await refreshPromise;
    } finally {
      refreshPromise = null;
    }
  },

  async logout(): Promise<void> {
    const token = getAccessToken();
    demoSessionUser = null;
    clearAccessToken();

    if (!USE_BACKEND_AUTH) {
      return;
    }

    try {
      await fetchAuthEndpoint('/logout', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    } catch {
      // Token cleared in memory even if server unreachable
    }
  },

  async updateProfile(currentUser: AuthUser, req: UpdateProfileRequest): Promise<AuthUser> {
    const trimmedName = req.fullName.trim();
    if (trimmedName.length < 2) {
      throw new AuthApiError({
        status: 400,
        title: 'Họ và tên không hợp lệ',
        detail: 'Họ và tên phải có ít nhất 2 ký tự.',
      });
    }

    if (!USE_BACKEND_AUTH) {
      const updatedUser: AuthUser = {
        ...currentUser,
        fullName: trimmedName,
        avatarUrl: req.avatarUrl !== undefined ? req.avatarUrl : currentUser.avatarUrl,
        headline: req.headline?.trim() || null,
        bio: req.bio?.trim() || null,
        companyName: req.companyName?.trim() || null,
        githubUrl: req.githubUrl?.trim() || null,
        linkedinUrl: req.linkedinUrl?.trim() || null,
      };
      try {
        localStorage.setItem(
          getProfileStorageKey(currentUser.id),
          JSON.stringify({
            fullName: updatedUser.fullName,
            avatarUrl: updatedUser.avatarUrl ?? null,
            headline: updatedUser.headline ?? null,
            bio: updatedUser.bio ?? null,
            companyName: updatedUser.companyName ?? null,
            githubUrl: updatedUser.githubUrl ?? null,
            linkedinUrl: updatedUser.linkedinUrl ?? null,
          })
        );
      } catch {
        // Ignore quota errors on oversized avatar data URLs
      }
      const existing = demoAccounts.get(currentUser.email.toLowerCase());
      if (existing) {
        existing.user = updatedUser;
      }
      demoSessionUser = updatedUser;
      return updatedUser;
    }

    const token = getAccessToken();
    const res = await fetchApiEndpoint('/api/v1/users/me/profile', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      throw await parseProblemDetail(res);
    }
    return (await res.json()) as AuthUser;
  },

  async uploadAvatar(currentUser: AuthUser, file: File): Promise<AuthUser> {
    if (!USE_BACKEND_AUTH) {
      const previewUrl = URL.createObjectURL(file);
      const updatedUser: AuthUser = {
        ...currentUser,
        avatarUrl: previewUrl,
      };
      const existing = demoAccounts.get(currentUser.email.toLowerCase());
      if (existing) {
        existing.user = updatedUser;
      }
      demoSessionUser = updatedUser;
      return updatedUser;
    }

    const token = getAccessToken();
    const formData = new FormData();
    formData.append('file', file);

    let res = await fetchApiEndpoint('/api/v1/users/me/avatar', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });
    if (res.status === 401 && token) {
      try {
        const refreshed = await this.refreshAccessToken();
        res = await fetchApiEndpoint('/api/v1/users/me/avatar', {
          method: 'POST',
          headers: { Authorization: `Bearer ${refreshed.accessToken}` },
          body: formData,
        });
      } catch {
        // Ignore refresh error and fall through to parseProblemDetail
      }
    }
    if (!res.ok) {
      throw await parseProblemDetail(res);
    }
    return (await res.json()) as AuthUser;
  },

  async deleteAvatar(currentUser: AuthUser): Promise<AuthUser> {
    if (!USE_BACKEND_AUTH) {
      const updatedUser: AuthUser = {
        ...currentUser,
        avatarUrl: null,
      };
      const existing = demoAccounts.get(currentUser.email.toLowerCase());
      if (existing) {
        existing.user = updatedUser;
      }
      demoSessionUser = updatedUser;
      return updatedUser;
    }

    const token = getAccessToken();
    const res = await fetchApiEndpoint('/api/v1/users/me/avatar', {
      method: 'DELETE',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) {
      throw await parseProblemDetail(res);
    }
    return (await res.json()) as AuthUser;
  },

  async changePassword(currentUser: AuthUser, req: ChangePasswordRequest): Promise<void> {
    if (req.newPassword.length < 8) {
      throw new AuthApiError({
        status: 400,
        title: 'Mật khẩu mới chưa đạt chuẩn',
        detail: 'Mật khẩu mới phải có tối thiểu 8 ký tự.',
      });
    }

    if (!USE_BACKEND_AUTH) {
      const existing = demoAccounts.get(currentUser.email.toLowerCase());
      if (existing) {
        if (existing.password !== req.currentPassword) {
          throw new AuthApiError({
            status: 401,
            title: 'Mật khẩu hiện tại không đúng',
            detail: 'Mật khẩu hiện tại bạn nhập chưa khớp với tài khoản.',
          });
        }
        existing.password = req.newPassword;
      }
      return;
    }

    const token = getAccessToken();
    const res = await fetchApiEndpoint('/api/v1/users/me/password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      throw await parseProblemDetail(res);
    }
  },

  async setPassword(currentUser: AuthUser, req: SetPasswordRequest): Promise<AuthUser> {
    if (req.newPassword.length < 8) {
      throw new AuthApiError({
        status: 400,
        title: 'Mật khẩu mới chưa đạt chuẩn',
        detail: 'Mật khẩu mới phải có tối thiểu 8 ký tự.',
      });
    }

    if (!USE_BACKEND_AUTH) {
      if (currentUser.providers.includes('LOCAL')) {
        throw new AuthApiError({
          status: 409,
          title: 'Tài khoản đã có mật khẩu cục bộ',
          detail: 'Tài khoản này đã kích hoạt mật khẩu cục bộ. Hãy sử dụng chức năng Đổi mật khẩu.',
        });
      }
      const nextProviders: AuthProviderKind[] = [...currentUser.providers, 'LOCAL'];
      const updatedUser: AuthUser = {
        ...currentUser,
        providers: nextProviders,
      };
      const existing = demoAccounts.get(currentUser.email.toLowerCase());
      if (existing) {
        existing.password = req.newPassword;
        existing.user = updatedUser;
      } else {
        demoAccounts.set(currentUser.email.toLowerCase(), {
          password: req.newPassword,
          user: updatedUser,
        });
      }
      demoSessionUser = updatedUser;
      return updatedUser;
    }

    const token = getAccessToken();
    const res = await fetchAuthEndpoint('/password/set', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      throw await parseProblemDetail(res);
    }
    return (await res.json()) as AuthUser;
  },

  async registerCompany(
    currentUser: AuthUser,
    req: CompanyRegistrationRequest
  ): Promise<AuthResult> {
    const trimmedName = req.name.trim();
    const normalizedDomain = req.domain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '')
      .replace(/^www\./, '');

    if (trimmedName.length < 2) {
      throw new AuthApiError({
        status: 400,
        title: 'Thiếu tên doanh nghiệp',
        detail: 'Tên doanh nghiệp cần tối thiểu 2 ký tự.',
      });
    }
    if (normalizedDomain.length < 3 || !normalizedDomain.includes('.') || normalizedDomain.includes(' ')) {
      throw new AuthApiError({
        status: 400,
        title: 'Tên miền doanh nghiệp chưa hợp lệ',
        detail: 'Vui lòng nhập tên miền hợp lệ (ví dụ: vietfin.vn).',
      });
    }

    if (!USE_BACKEND_AUTH) {
      if (currentUser.companyVerificationStatus === 'VERIFIED') {
        throw new AuthApiError({
          status: 409,
          title: 'Doanh nghiệp đã được xác minh',
          detail: 'Hồ sơ doanh nghiệp đã được xác minh. Vui lòng liên hệ quản trị viên khi cần đổi tên miền.',
        });
      }
      const nextRoles: AuthRole[] = currentUser.roles.includes('ROLE_ADMIN')
        ? currentUser.roles
        : ['ROLE_RECRUITER'];
      const updatedUser: AuthUser = {
        ...currentUser,
        roles: nextRoles,
        companyId: currentUser.companyId || createUniqueId('cmp'),
        companyName: trimmedName,
        companyDomain: normalizedDomain,
        companyVerificationStatus: 'PENDING',
      };
      const existing = demoAccounts.get(currentUser.email.toLowerCase());
      if (existing) {
        existing.user = updatedUser;
      }
      demoSessionUser = updatedUser;
      return buildLocalDemoJwt(updatedUser);
    }

    const token = getAccessToken();
    const res = await fetchApiEndpoint('/api/v1/users/me/company', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        name: trimmedName,
        domain: normalizedDomain,
        logoUrl: req.logoUrl?.trim() || null,
      }),
    });
    if (!res.ok) {
      throw await parseProblemDetail(res);
    }
    const data = (await res.json()) as CompanyUpgradeResponse;
    demoSessionUser = null;
    setAccessToken(data.session.accessToken);
    return { ...data.session, mode: 'LIVE_JWT' };
  },

  async getPreferences(): Promise<LearnerPreferences | null> {
    if (!USE_BACKEND_AUTH || !getAccessToken()) {
      return null;
    }
    try {
      const token = getAccessToken();
      const res = await fetchApiEndpoint('/api/v1/users/me/preferences', {
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) {
        return null;
      }
      return (await res.json()) as LearnerPreferences;
    } catch {
      return null;
    }
  },

  async savePreferences(prefs: LearnerPreferences): Promise<LearnerPreferences> {
    if (!USE_BACKEND_AUTH || !getAccessToken()) {
      return prefs;
    }
    try {
      const token = getAccessToken();
      const res = await fetchApiEndpoint('/api/v1/users/me/preferences', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(prefs),
      });
      if (!res.ok) {
        return prefs;
      }
      return (await res.json()) as LearnerPreferences;
    } catch {
      return prefs;
    }
  },
};
