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

export type InterviewCommunicationMode = 'TYPING' | 'VOICE';
export type InterviewLanguageCode = 'vi' | 'en';
export type InterviewerPersonaId = 'RECRUITER_FEMALE' | 'TECH_LEAD_MALE';
export type InterviewPhaseId =
  | 'GREETING_INTRO'
  | 'CAREER_GOALS'
  | 'CORE_TECHNICAL'
  | 'LIVE_CODING_DESIGN'
  | 'CANDIDATE_QA'
  | 'WRAP_UP_SCORECARD';

export interface InterviewMessageDto {
  id: string;
  turnOrder: number;
  role: 'assistant' | 'user' | 'tool';
  phase: InterviewPhaseId;
  inputChannel: string;
  content: string;
  citationSlug?: string | null;
  citationLabel?: string | null;
  createdAt: string;
}

export interface InterviewSessionDto {
  sessionId: string;
  title: string;
  trackSlug: string;
  targetRole: string;
  targetLevel: string;
  mode: string;
  communicationMode: InterviewCommunicationMode;
  interviewLanguage: InterviewLanguageCode;
  interviewerPersona: InterviewerPersonaId;
  programmingLanguage: string;
  currentPhase: InterviewPhaseId;
  difficultyLevel: number;
  toolStepsUsed: number;
  maxToolSteps: number;
  tokensUsed: number;
  tokenBudget: number;
  tabSwitchCount: number;
  bankId?: string | null;
  bankVisibility?: string | null;
  status: string;
  overallScore?: number | null;
  recommendation?: string | null;
  startedAt: string;
  finishedAt?: string | null;
  messages: InterviewMessageDto[];
  scorecard?: InterviewScorecardDto | null;
}

export interface InterviewSandboxToolReportDto {
  statusLabel: string;
  passedCases: number;
  totalCases: number;
  timeMs: number;
  memoryKb: number;
  stdout: string;
  stderr: string;
}

export interface InterviewTurnResponseDto {
  sessionId: string;
  currentPhase: InterviewPhaseId;
  difficultyLevel: number;
  toolStepsUsed: number;
  tokensUsed: number;
  providerUsed: string;
  assistantMessage: InterviewMessageDto;
  judge0Report?: InterviewSandboxToolReportDto | null;
}

export interface InterviewHistorySummaryDto {
  id: string;
  title: string;
  mode: string;
  communicationMode: string;
  level: string;
  score: number;
  recommendation: string;
  estimatedLevel: string;
  dateLabel: string;
  status: string;
}

export interface LevelGapDto {
  skillArea: string;
  actualScore: number;
  targetScore: number;
  currentBand: string;
  recommendation: string;
  lessonSlug: string;
}

export interface ArchetypeFitDto {
  id: string;
  name: string;
  fitScore: number;
  tier: string;
  reason: string;
}

export interface CompanyFitDto {
  profileId: string;
  companyName: string;
  positionTitle: string;
  targetLevel: string;
  fitScore: number;
  tier: string;
  matchedStack: string;
  linkedChallengeBankId?: string | null;
  reason: string;
}

export interface CareerFitAssessmentDto {
  estimatedLevel: string;
  levelConfidence: number;
  targetLevel: string;
  targetComparison: string;
  companyFitHidden: boolean;
  privacyNote: string;
  levelGaps: LevelGapDto[];
  archetypeFits: ArchetypeFitDto[];
  companyFits: CompanyFitDto[];
  aiExplanation: string;
}

export interface QuestionAnalysisDto {
  turnNumber: number;
  phase: string;
  questionPrompt: string;
  candidateSummary: string;
  score: number;
  maxScore: number;
  strength: string;
  improvement: string;
}

export interface InterviewScorecardDto {
  sessionId: string;
  overallScore: number;
  recommendation: string;
  rubric: Array<{ name: string; score: number; maxScore: number; comment: string }>;
  knowledgeGaps: Array<{ topic: string; advice: string; lessonSlug: string }>;
  weakFlashcards: FlashcardDto[];
  questionAnalyses?: QuestionAnalysisDto[];
  careerFit: CareerFitAssessmentDto;
  completedAt: string;
}

export interface CareerReadinessDto {
  estimatedLevel: string;
  levelConfidence: number;
  weightedScore: number;
  evaluatedSessions: number;
  targetComparison: string;
  levelGaps: LevelGapDto[];
  archetypeFits: ArchetypeFitDto[];
  companyFits: CompanyFitDto[];
  aiExplanation: string;
  updatedAt: string;
}

export interface VoiceSttResponseDto {
  text: string;
  engine: string;
  language: string;
  latencyMs: number;
}

export interface LocalAiStatusDto {
  activeProvider: string;
  geminiConfigured: boolean;
  geminiChatModel: string;
  geminiEmbeddingModel: string;
  whisperReady: boolean;
  whisperModel: string;
  piperReady: boolean;
}

