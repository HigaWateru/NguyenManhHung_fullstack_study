export type RecruiterSectionId =
  | 'dashboard'
  | 'company-hiring'
  | 'banks'
  | 'invites'
  | 'candidates'
  | 'forum';

export type TargetLevel = 'Fresher' | 'Junior' | 'Middle' | 'Senior';

export type HiringProfileApprovalStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED';

export interface RecruiterCompanyProfile {
  id: string;
  name: string;
  domain: string;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  techStack: string[];
  headline: string;
  cultureSummary: string;
}

export interface RecruiterHiringProfile {
  id: string;
  positionTitle: string;
  targetLevel: TargetLevel;
  minPassScore: number;
  weights: {
    fundamentals: number;
    systemDesign: number;
    coding: number;
    problemSolving: number;
    communication: number;
  };
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  approvalStatus: HiringProfileApprovalStatus;
  submittedAt: string;
  reviewedReason?: string;
}

export type BankVisibility = 'PRIVATE_INVITE' | 'PUBLIC_CHALLENGE';

export interface RecruiterQuestionItem {
  id: string;
  title: string;
  topic: string;
  difficulty: TargetLevel;
  prompt: string;
  expectedKeyPoints: string[];
  hiddenTestCases: string[];
  judge0LanguageLabel: string;
}

export interface RecruiterQuestionBank {
  id: string;
  title: string;
  description: string;
  visibility: BankVisibility;
  targetRole: string;
  targetLevel: TargetLevel;
  durationMinutes: number;
  status: 'PUBLISHED' | 'DRAFT';
  questions: RecruiterQuestionItem[];
  updatedAt: string;
}

export type InviteStatus = 'ACTIVE' | 'COMPLETED' | 'EXPIRED' | 'REVOKED';

export interface RecruiterInviteRecord {
  id: string;
  token: string;
  bankId: string;
  bankTitle: string;
  candidateName: string;
  candidateEmail: string;
  expiresAt: string;
  maxAttempts: number;
  attemptsUsed: number;
  status: InviteStatus;
  createdAt: string;
}

export type CandidateStage = 'NEW' | 'SHORTLISTED' | 'INTERVIEW_NEXT' | 'REJECTED';

export interface RecruiterCandidateReport {
  id: string;
  candidateName: string;
  candidateEmail: string;
  bankId: string;
  bankTitle: string;
  inviteToken?: string;
  submittedAt: string;
  overallScore: number;
  rubric: {
    fundamentals: number;
    systemDesign: number;
    coding: number;
    problemSolving: number;
    communication: number;
  };
  judge0Summary: {
    passedTests: number;
    totalTests: number;
    languageLabel: string;
    runtimeMs: number;
    memoryKb: number;
  };
  codeSnapshot: string;
  integritySignals: {
    tabSwitchCount: number;
    largePasteCount: number;
    note: string;
  };
  transcriptExcerpt: Array<{
    speaker: 'AI' | 'CANDIDATE';
    content: string;
  }>;
  stage: CandidateStage;
  hrNote: string;
}
