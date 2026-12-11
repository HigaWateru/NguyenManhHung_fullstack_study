export interface TrackDto {
  id: string;
  slug: string;
  title: string;
  description: string;
  courseCount: number;
  orderIndex: number;
}

export interface CourseSummaryDto {
  id: string;
  trackSlug: string;
  slug: string;
  category?: 'ROLE' | 'LANGUAGE' | 'COMPANY' | 'TRACK' | string;
  title: string;
  level: string;
  summary: string;
  targetRole?: string | null;
  primaryLanguage?: string | null;
  targetCompany?: string | null;
  estimatedHours?: number;
  linkedQuestionBankId?: string | null;
  tags: string[];
  lessonCount: number;
  orderIndex: number;
}

export interface LessonSummaryDto {
  id: string;
  slug: string;
  moduleTitle: string;
  title: string;
  durationMinutes: number;
  videoStatus: 'COMING_SOON' | 'READY' | string;
  labEnvironment: 'node-ts' | 'java-gradle' | string;
  orderIndex: number;
}

export interface CourseDetailDto {
  id: string;
  trackSlug: string;
  slug: string;
  category?: 'ROLE' | 'LANGUAGE' | 'COMPANY' | 'TRACK' | string;
  title: string;
  level: string;
  summary: string;
  targetRole?: string | null;
  primaryLanguage?: string | null;
  targetCompany?: string | null;
  estimatedHours?: number;
  linkedQuestionBankId?: string | null;
  tags: string[];
  lessons: LessonSummaryDto[];
}

export interface QuizQuestionDto {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonDetailDto {
  id: string;
  courseSlug: string;
  moduleTitle: string;
  slug: string;
  title: string;
  durationMinutes: number;
  videoStatus: 'COMING_SOON' | 'READY' | string;
  videoUrl: string | null;
  sourcePath: string;
  readingMarkdown: string;
  labEnvironment: 'node-ts' | 'java-gradle' | string;
  labChecklist: string[];
  starterFiles: Record<string, string>;
  quizzes: QuizQuestionDto[];
}

export interface KnowledgeSyncResponse {
  source: string;
  syncedDocuments: number;
  importedTitles: string[];
  syncedAt: string;
}

export interface SandboxSessionDto {
  sandboxId: string;
  lessonSlug: string;
  environment: string;
  status: string;
  workingDirectory: string;
  files: Record<string, string>;
  createdAt: string;
}

export interface TerminalCommandResponse {
  command: string;
  output: string;
  exitCode: number;
  cwd: string;
  executedAt: string;
}

export interface TestCaseResultDto {
  name: string;
  passed: boolean;
  message: string;
}

export interface SubmissionResultDto {
  submissionId: string;
  sandboxId: string;
  lessonSlug: string;
  allPassed: boolean;
  score: number;
  testResults: TestCaseResultDto[];
  terminalSummary: string;
  submittedAt: string;
}

export interface StudyNoteDto {
  id: string;
  lessonSlug: string;
  content: string;
  createdAt: string;
}

export interface FlashcardDto {
  id: string;
  lessonSlug: string;
  frontQuestion: string;
  backAnswer: string;
  nextReviewDate: string;
  intervalDays: number;
}

