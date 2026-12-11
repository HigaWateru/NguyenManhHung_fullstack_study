export type AuthRole = 'ROLE_LEARNER' | 'ROLE_RECRUITER' | 'ROLE_ADMIN';

export type AuthProviderKind = 'LOCAL' | 'GOOGLE' | 'GITHUB';

export type AuthSessionMode = 'LIVE_JWT' | 'LOCAL_DEMO' | 'GUEST';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  headline?: string | null;
  bio?: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  roles: AuthRole[];
  providers: AuthProviderKind[];
  companyName?: string | null;
}

export interface UpdateProfileRequest {
  fullName: string;
  avatarUrl?: string | null;
  headline?: string | null;
  bio?: string | null;
  companyName?: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface JwtClaims {
  sub: string;
  email: string;
  fullName: string;
  roles: AuthRole[];
  jti: string;
  iat: number;
  exp: number;
  iss: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresInSeconds: number;
  user: AuthUser;
}

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  role: 'ROLE_LEARNER' | 'ROLE_RECRUITER';
  companyName?: string;
}

export interface ProblemDetailError {
  type?: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
}
