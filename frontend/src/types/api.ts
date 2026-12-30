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
  visibility?: 'CORE' | 'COMPANY_PUBLIC' | 'COMPANY_PRIVATE' | string;
  title: string;
  level: string;
  summary: string;
  targetRole?: string | null;
  primaryLanguage?: string | null;
  targetCompany?: string | null;
  estimatedHours?: number;
  linkedQuestionBankId?: string | null;
  tags: string[];
  outcomes?: string[];
  lessons?: LessonSummaryDto[];
  lessonCount: number;
  orderIndex: number;
}

export interface ExerciseVerificationRuleDto {
  label: string;
  type: 'CONTAINS_ALL' | 'REGEX' | 'LINUX_LINT' | 'STDOUT_CONTAINS' | string;
  pattern: string;
  command?: string | null;
}

export interface LessonExerciseDto {
  id: string;
  lessonSlug: string;
  sortOrder: number;
  title: string;
  summary: string;
  executionMode: 'JUDGE0_EXECUTION' | 'DEVOPS_PTY_SANDBOX' | string;
  judge0LanguageId: number;
  languageLabel: string;
  durationMinutes: number;
  checklist: string[];
  starterFiles: Record<string, string>;
  verificationRules?: ExerciseVerificationRuleDto[];
  linuxCommands?: string[];
  sampleStdin?: string;
  expectedOutput?: string;
}

export interface LessonSummaryDto {
  id: string;
  slug: string;
  moduleTitle: string;
  title: string;
  durationMinutes: number;
  videoStatus: 'COMING_SOON' | 'READY' | string;
  labEnvironment: 'node-ts' | 'java-gradle' | 'linux-devops' | string;
  orderIndex: number;
  exercises?: LessonExerciseDto[];
}

export interface CourseDetailDto {
  id: string;
  trackSlug: string;
  slug: string;
  category?: 'ROLE' | 'LANGUAGE' | 'COMPANY' | 'TRACK' | string;
  visibility?: 'CORE' | 'COMPANY_PUBLIC' | 'COMPANY_PRIVATE' | string;
  title: string;
  level: string;
  summary: string;
  targetRole?: string | null;
  primaryLanguage?: string | null;
  targetCompany?: string | null;
  estimatedHours?: number;
  linkedQuestionBankId?: string | null;
  tags: string[];
  outcomes?: string[];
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
  labEnvironment: 'node-ts' | 'java-gradle' | 'linux-devops' | string;
  labChecklist: string[];
  starterFiles: Record<string, string>;
  quizzes: QuizQuestionDto[];
  exercises?: LessonExerciseDto[];
}

export type KnowledgeSearchMode = 'hybrid' | 'fulltext' | 'semantic';

export interface KnowledgeSearchHitDto {
  chunkId: string;
  lessonSlug: string;
  courseSlug: string;
  lessonTitle: string;
  sectionHeading: string;
  sourcePath: string;
  snippet: string;
  score: number;
  fullTextScore: number;
  semanticScore: number;
  matchType: string;
}

export interface KnowledgeSearchResponseDto {
  query: string;
  mode: string;
  engine: string;
  totalChunksIndexed: number;
  hits: KnowledgeSearchHitDto[];
}

export interface KnowledgeSyncResponse {
  source: string;
  triggerSource?: string;
  commitSha?: string | null;
  syncedDocuments: number;
  addedCount?: number;
  updatedCount?: number;
  unchangedCount?: number;
  skippedAdminManagedCount?: number;
  indexedChunks?: number;
  importedTitles: string[];
  syncedAt: string;
}

export interface SandboxSessionDto {
  sandboxId: string;
  lessonSlug: string;
  exerciseId?: string | null;
  environment: string;
  executionMode?: 'JUDGE0_EXECUTION' | 'DEVOPS_PTY_SANDBOX' | string;
  status: string;
  workingDirectory: string;
  files: Record<string, string>;
  createdAt: string;
}

export interface Judge0RunResponseDto {
  executionId: string;
  engineMode: 'JUDGE0_LIVE' | 'JUDGE0_FALLBACK' | 'LINUX_TERMINAL' | string;
  languageId: number;
  statusId: number;
  statusLabel: string;
  timeMs: number;
  memoryKb: number;
  stdout: string;
  stderr: string;
  compileOutput: string;
  passedCases: number;
  totalCases: number;
  submission: SubmissionResultDto | null;
  executedAt: string;
}

export interface TerminalCommandResponse {
  command: string;
  output: string;
  exitCode: number;
  cwd: string;
  engineMode?: string | null;
  updatedFiles?: Record<string, string> | null;
  submission?: SubmissionResultDto | null;
  judge0Report?: Judge0RunResponseDto | null;
  executedAt: string;
}

export interface SandboxExecutionHistoryDto {
  executionId: string;
  sandboxId: string;
  exerciseId?: string | null;
  engineMode: string;
  languageId: number;
  statusId: number;
  statusLabel: string;
  timeMs: number;
  memoryKb: number;
  passedCases: number;
  totalCases: number;
  stdout: string;
  stderr: string;
  compileOutput: string;
  executedAt: string;
}

export interface SandboxRuntimeStatusDto {
  judge0Reachable: boolean;
  judge0BaseUrl: string;
  linuxTerminalMode: string;
  supportedEngines: string[];
  localJdk21Available?: boolean;
  sysboxPtyAvailable?: boolean;
  sysboxRuntime?: string;
  idleTimeoutMinutes?: number;
  activeSessionsCount?: number;
}

export interface BatchTestCaseInputDto {
  name: string;
  stdin: string;
  expectedOutput: string;
}

export interface Judge0BatchCaseResultDto {
  name: string;
  statusId: number;
  statusLabel: string;
  passed: boolean;
  stdout: string;
  expectedOutput: string;
  stderr: string;
  timeMs: number;
}

export interface Judge0BatchRunResponseDto {
  executionId: string;
  engineMode: string;
  languageId: number;
  passedCases: number;
  totalCases: number;
  score: number;
  cases: Judge0BatchCaseResultDto[];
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
  updatedAt?: string;
}

export interface FlashcardDto {
  id: string;
  lessonSlug: string;
  frontQuestion: string;
  backAnswer: string;
  nextReviewDate: string;
  intervalDays: number;
  easinessFactor?: number;
  repetitions?: number;
  lastReviewedAt?: string | null;
}

export interface LessonProgressDto {
  lessonSlug: string;
  status: string;
  score: number;
  quizScore?: number | null;
  updatedAt: string;
}

export interface SkillRadarTrackDto {
  slug: string;
  label: string;
  mastery: number;
  completedLessons: number;
  totalLessons: number;
  averageScore: number;
  lessonSlug: string;
}

export interface SkillRadarSummaryDto {
  completedLessons: number;
  totalLessons: number;
  passedExercisesCount: number;
  dueFlashcardsCount: number;
  totalFlashcardsCount: number;
  tracks: SkillRadarTrackDto[];
}

