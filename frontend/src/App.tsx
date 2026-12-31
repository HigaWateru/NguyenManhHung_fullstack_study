import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react';
import './components/auth.css';
import { LAB_CHECK_RULES } from './components/ide/types';
import { StudioNavbar, type WorkspaceView } from './components/layout/StudioNavbar';
import { KnowledgeSearchModal } from './components/KnowledgeSearchModal';
import type { ReadingLevelFilter } from './components/LessonReadingView';
import type { ProfileSectionTab } from './components/ProfileSettingsView';
import { applyLocalCmsToStudyCourses } from './admin/services/cmsLocalStore';
import { useAuth } from './context/AuthContext';
import {
  INITIAL_INTERVIEW_HISTORY,
  INITIAL_QUESTION_BANKS,
  INITIAL_RECRUITER_CANDIDATES,
  SKILL_RADAR_STATS,
  STUDY_COURSES,
  flattenCourseSteps,
  matchesLearnerPreferences,
  type CourseStepKind,
  type CourseStepNode,
  type InterviewHistoryItem,
  type LearnerPreferences,
  type QuestionBankPack,
  type RecruiterCandidateRow,
  type SkillTrackStat,
  type StructuredScorecard,
  type StudyCourse,
  type TargetLevelKind,
} from './data/demoData';
import { useIdeWorkspace } from './hooks/useIdeWorkspace';
import { useSplitPaneResize } from './hooks/useSplitPaneResize';
import { useTheme } from './hooks/useTheme';
import { AuthPage } from './pages/AuthPage';
import { CoursesPage } from './pages/CoursesPage';
import { ForumPage } from './pages/ForumPage';
import { InterviewPage } from './pages/InterviewPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProgressPage } from './pages/ProgressPage';
import { QuestionBankPage } from './pages/QuestionBankPage';
import { StudyPage } from './pages/StudyPage';
import { apiClient, FALLBACK_LESSONS } from './services/apiClient';
import { authService } from './services/authService';
import './styles.css';
import type {
  CareerReadinessDto,
  FlashcardDto,
  LessonDetailDto,
  StudyNoteDto,
  TrackDto,
} from './types/api';

const AdminConsoleApp = lazy(() => import('./admin/AdminConsoleApp'));
const RecruiterPortalApp = lazy(() => import('./recruiter/RecruiterPortalApp'));

const DEFAULT_COMPLETED_STEPS = ['course-role-backend:rb-1:reading'];

function getOnboardingStorageKey(userId: string | undefined, mode: string | null): string {
  const scope = userId || (mode === 'GUEST' ? 'guest' : 'anonymous');
  return `fs_learner_onboarding_v1_${scope}`;
}

function readStoredPreferences(storageKey: string): LearnerPreferences | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LearnerPreferences>;
    if (
      parsed &&
      parsed.onboardingCompleted &&
      parsed.targetRole &&
      Array.isArray(parsed.preferredLanguages) &&
      parsed.preferredLanguages.length > 0 &&
      parsed.targetLevel
    ) {
      return parsed as LearnerPreferences;
    }
  } catch {
    // Ignore corrupted storage entry
  }
  return null;
}

export function App() {
  const {
    user,
    authMode,
    isInitializing,
    updateProfile,
    uploadAvatar,
    deleteAvatar,
    changePassword,
    setPassword,
    registerCompany,
    logout,
    openAuthPage,
  } = useAuth();

  const [activeView, setActiveView] = useState<WorkspaceView>('courses');
  const [kbSearchOpen, setKbSearchOpen] = useState<boolean>(false);
  const [profileSection, setProfileSection] = useState<ProfileSectionTab>('info');
  const [levelFilter, setLevelFilter] = useState<ReadingLevelFilter>('Tất cả');
  const [allowStaffInLearnerUi, setAllowStaffInLearnerUi] = useState<boolean>(false);
  const isAdminUser = Boolean(user?.roles?.includes('ROLE_ADMIN'));
  const isRecruiterUser = Boolean(user?.roles?.includes('ROLE_RECRUITER'));

  // Onboarding & Study Course Player state
  const [studyCourses, setStudyCourses] = useState<StudyCourse[]>(() =>
    applyLocalCmsToStudyCourses(STUDY_COURSES)
  );
  const [preferences, setPreferences] = useState<LearnerPreferences | null>(null);
  const [isLoadingPreferences, setIsLoadingPreferences] = useState<boolean>(false);
  const [isEditingOnboarding, setIsEditingOnboarding] = useState<boolean>(false);
  const [selectedCatalogCourseId, setSelectedCatalogCourseId] = useState<string | null>(null);
  const [activeCourse, setActiveCourse] = useState<StudyCourse>(() => {
    const initial = applyLocalCmsToStudyCourses(STUDY_COURSES);
    return initial[0] || STUDY_COURSES[0];
  });
  const [activeStepKey, setActiveStepKey] = useState<string>(() => {
    const initial = applyLocalCmsToStudyCourses(STUDY_COURSES);
    return flattenCourseSteps(initial[0] || STUDY_COURSES[0])[0]?.stepKey || '';
  });
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [completedCourseLessons, setCompletedCourseLessons] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('fs_completed_course_steps_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore invalid local storage state
    }
    return DEFAULT_COMPLETED_STEPS;
  });

  // Content Catalog & Active Lesson state
  const [tracks, setTracks] = useState<TrackDto[]>([]);
  const [selectedCourse] = useState<string>('2-backend');
  const [lesson, setLesson] = useState<LessonDetailDto>(
    FALLBACK_LESSONS['spring-boot-microservices']
  );
  const [backendLive, setBackendLive] = useState<boolean>(false);
  const [, startTransition] = useTransition();

  // Quiz, Notes, Video URL, Sync Banner state
  const [selectedQuizAnswers, setSelectedQuizAnswers] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<StudyNoteDto[]>([]);
  const [noteInput, setNoteInput] = useState<string>('');
  const [videoUrlInput, setVideoUrlInput] = useState<string>('');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  // Question Bank, AI Interview, Progress & Flashcards state
  const [questionBanks, setQuestionBanks] = useState<QuestionBankPack[]>(INITIAL_QUESTION_BANKS);
  const [activeBankPack, setActiveBankPack] = useState<QuestionBankPack | null>(null);
  const [recruiterCandidates, setRecruiterCandidates] = useState<RecruiterCandidateRow[]>(
    INITIAL_RECRUITER_CANDIDATES
  );
  const [flashcards, setFlashcards] = useState<FlashcardDto[]>([]);
  const [skillStats, setSkillStats] = useState<SkillTrackStat[]>(SKILL_RADAR_STATS);
  const [progressSummary, setProgressSummary] = useState<{
    passedExercisesCount: number;
    dueFlashcardsCount: number;
  }>({ passedExercisesCount: 4, dueFlashcardsCount: 0 });
  const [interviewHistory, setInterviewHistory] = useState<InterviewHistoryItem[]>(
    INITIAL_INTERVIEW_HISTORY
  );
  const [careerReadiness, setCareerReadiness] = useState<CareerReadinessDto | null>(null);

  // Reusable hooks for Theme, Split-Pane resizing & Web IDE Workspace
  const { theme, toggleTheme } = useTheme();
  const split = useSplitPaneResize();
  const ide = useIdeWorkspace();
  const { initializeForLesson } = ide;
  const studyCoursesRef = useRef<StudyCourse[]>(studyCourses);
  studyCoursesRef.current = studyCourses;

  const refreshProgressAndRadar = useCallback(async () => {
    const [fc, radar, readiness, history] = await Promise.all([
      apiClient.fetchFlashcards(),
      apiClient.fetchSkillRadar(),
      apiClient.fetchCareerReadiness(),
      apiClient.fetchInterviewHistory(),
    ]);
    setFlashcards(fc);
    if (radar && radar.tracks.length > 0) {
      setSkillStats(radar.tracks);
      setProgressSummary({
        passedExercisesCount: radar.passedExercisesCount,
        dueFlashcardsCount: radar.dueFlashcardsCount,
      });
    }
    if (readiness) {
      setCareerReadiness(readiness);
    }
    if (history && history.length > 0) {
      setInterviewHistory(
        history.map((h) => ({
          id: h.id,
          title: h.title,
          mode: `${h.mode} · ${h.communicationMode === 'VOICE' ? 'Giọng nói' : 'Đánh máy'}`,
          level: h.level as InterviewHistoryItem['level'],
          score: h.score,
          recommendation: h.recommendation as InterviewHistoryItem['recommendation'],
          dateLabel: h.dateLabel,
        }))
      );
    }
  }, []);

  const refreshCatalogAndCourses = useCallback(async () => {
    const [trackRes, courseRes] = await Promise.all([
      apiClient.fetchTracks(),
      apiClient.fetchStudyCourses(),
    ]);
    setTracks(trackRes.data);
    setBackendLive(trackRes.live || courseRes.live);
    setStudyCourses(courseRes.data);
    setActiveCourse((prev) => {
      const updated = courseRes.data.find((c) => c.id === prev.id || c.slug === prev.slug);
      return updated || prev;
    });
  }, []);

  useEffect(() => {
    void (async () => {
      await refreshCatalogAndCourses();
      await refreshProgressAndRadar();
    })();
  }, [user?.id, allowStaffInLearnerUi, refreshCatalogAndCourses, refreshProgressAndRadar]);

  const loadLesson = useCallback(
    async (
      lessonSlug: string,
      overrides?: {
        exerciseId?: string;
        executionMode?: string;
        starterFilesOverride?: Record<string, string>;
        judge0LangIdOverride?: number;
        checklistOverride?: string[];
        linuxCommandsOverride?: string[];
        sampleStdinOverride?: string;
        expectedOutputOverride?: string;
      }
    ) => {
      const loaded = await apiClient.fetchLessonDetail(lessonSlug);
      startTransition(() => {
        setLesson(loaded);
        setSelectedQuizAnswers({});
        setVideoUrlInput(loaded.videoUrl || '');
      });
      await initializeForLesson(loaded, overrides);
      const loadedNotes = await apiClient.fetchNotes(loaded.slug);
      setNotes(loadedNotes);
    },
    [initializeForLesson]
  );

  useEffect(() => {
    void (async () => {
      const detail = await apiClient.fetchCourseDetail(selectedCourse);
      const firstSlug =
        detail.lessons[0]?.slug ||
        (selectedCourse === '1-frontend' ? 'react-core' : 'spring-boot-microservices');
      await loadLesson(firstSlug);
    })();
  }, [selectedCourse, loadLesson]);

  useEffect(() => {
    function handleGlobalShortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setKbSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleGlobalShortcut);
    return () => window.removeEventListener('keydown', handleGlobalShortcut);
  }, []);

  useEffect(() => {
    if (!user) {
      setAllowStaffInLearnerUi(false);
    }
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    if (
      (!user && authMode !== 'GUEST') ||
      ((isAdminUser || isRecruiterUser) && !allowStaffInLearnerUi)
    ) {
      setPreferences(null);
      setIsLoadingPreferences(false);
      setIsEditingOnboarding(false);
      return;
    }

    const key = getOnboardingStorageKey(user?.id, authMode);
    const localSaved = readStoredPreferences(key);
    if (localSaved) {
      setPreferences(localSaved);
    }

    async function hydratePreferences() {
      let resolved = localSaved;
      if (authMode === 'LIVE_JWT' && user) {
        setIsLoadingPreferences(true);
        try {
          const remotePrefs = await authService.getPreferences();
          if (remotePrefs) {
            resolved = remotePrefs.onboardingCompleted ? remotePrefs : null;
            if (remotePrefs.onboardingCompleted) {
              localStorage.setItem(key, JSON.stringify(remotePrefs));
            }
          }
        } finally {
          if (!cancelled) {
            setIsLoadingPreferences(false);
          }
        }
      }

      if (cancelled) return;
      setPreferences(resolved);
      if (resolved) {
        const preferredCourse = studyCoursesRef.current.find(
          (c) => c.visibility === 'CORE' && matchesLearnerPreferences(c, resolved)
        );
        if (preferredCourse) {
          setActiveCourse(preferredCourse);
          const firstStep = flattenCourseSteps(preferredCourse)[0];
          if (firstStep) {
            setActiveStepKey(firstStep.stepKey);
          }
        }
      }
    }

    void hydratePreferences();
    return () => {
      cancelled = true;
    };
  }, [user, authMode]);

  const activeCourseSteps = useMemo(() => flattenCourseSteps(activeCourse), [activeCourse]);
  const activeStepIndex = useMemo(() => {
    const idx = activeCourseSteps.findIndex((s) => s.stepKey === activeStepKey);
    return idx >= 0 ? idx : 0;
  }, [activeCourseSteps, activeStepKey]);
  const activeStep = activeCourseSteps[activeStepIndex] || activeCourseSteps[0];

  const activeChecks = useMemo(() => {
    if (activeStep?.kind === 'EXERCISE' && activeStep.exerciseItem?.checklist) {
      return activeStep.exerciseItem.checklist;
    }
    const rules = LAB_CHECK_RULES[lesson.slug];
    return rules ? rules.map((r) => r.label) : lesson.labChecklist;
  }, [activeStep, lesson]);

  function markCourseStepCompleted(stepKey: string) {
    setCompletedCourseLessons((prev) => {
      if (prev.includes(stepKey)) return prev;
      const next = [...prev, stepKey];
      localStorage.setItem('fs_completed_course_steps_v2', JSON.stringify(next));
      return next;
    });
    void apiClient.updateLessonProgress(lesson.slug, 'COMPLETED', 100).then(() => {
      void refreshProgressAndRadar();
    });
  }

  function toggleCourseStepCompleted(stepKey: string) {
    const willComplete = !completedCourseLessons.includes(stepKey);
    setCompletedCourseLessons((prev) => {
      const next = prev.includes(stepKey) ? prev.filter((k) => k !== stepKey) : [...prev, stepKey];
      localStorage.setItem('fs_completed_course_steps_v2', JSON.stringify(next));
      return next;
    });
    void apiClient
      .updateLessonProgress(lesson.slug, willComplete ? 'COMPLETED' : 'IN_PROGRESS', willComplete ? 100 : 50)
      .then(() => {
        void refreshProgressAndRadar();
      });
  }

  function handleSelectCourseStep(course: StudyCourse, step: CourseStepNode) {
    setActiveCourse(course);
    setActiveStepKey(step.stepKey);
    setActiveView('study');
    const starterOverride =
      step.exerciseItem?.starterFilesOverride ?? step.lessonItem.starterFilesOverride;
    const langOverride = step.exerciseItem?.judge0LanguageId ?? step.lessonItem.judge0LanguageId;
    void loadLesson(step.lessonItem.lessonSlug, {
      exerciseId: step.exerciseItem?.id,
      executionMode: step.exerciseItem?.executionMode,
      starterFilesOverride: starterOverride,
      judge0LangIdOverride: langOverride,
      checklistOverride: step.exerciseItem?.checklist,
      linuxCommandsOverride: step.exerciseItem?.linuxCommands,
      sampleStdinOverride: step.exerciseItem?.sampleStdin,
      expectedOutputOverride: step.exerciseItem?.expectedOutput,
    });
  }

  function handleStartCourseLesson(
    course: StudyCourse,
    lessonIndex: number,
    initialKind: CourseStepKind = 'READING'
  ) {
    const safeIdx = Math.max(0, Math.min(lessonIndex, course.lessons.length - 1));
    const unit = course.lessons[safeIdx];
    const steps = flattenCourseSteps(course);
    const chosenStep =
      steps.find((s) => s.unitId === unit?.id && s.kind === initialKind) ||
      steps.find((s) => s.unitId === unit?.id) ||
      steps[0];
    if (chosenStep) {
      handleSelectCourseStep(course, chosenStep);
    }
  }

  async function handleSavePreferences(nextPrefs: LearnerPreferences) {
    const persisted = await authService.savePreferences(nextPrefs);
    const key = getOnboardingStorageKey(user?.id, authMode);
    localStorage.setItem(key, JSON.stringify(persisted));
    setPreferences(persisted);
    setIsEditingOnboarding(false);
    setSelectedCatalogCourseId(null);
    setActiveView('courses');

    const matchedCourse = studyCourses.find(
      (c) => c.visibility === 'CORE' && matchesLearnerPreferences(c, persisted)
    );
    if (matchedCourse) {
      setActiveCourse(matchedCourse);
      const firstStep = flattenCourseSteps(matchedCourse)[0];
      if (firstStep) {
        setActiveStepKey(firstStep.stepKey);
      }
    }
  }

  function handleStartQuestionPack(pack: QuestionBankPack) {
    setActiveBankPack(pack);
    ide.loadQuestionPack(pack);
    setActiveView('interview');
  }

  function handleOpenChallengeBank(bankId: string) {
    const matched = questionBanks.find((p) => p.id === bankId);
    if (matched) {
      handleStartQuestionPack(matched);
      return;
    }
    setActiveView('banks');
  }

  async function handleSyncKnowledgeBase() {
    setSyncMessage('Đang đồng bộ tài liệu từ Knowledge Base...');
    const res = await apiClient.syncKnowledgeBase();
    setSyncMessage(`Đã đồng bộ ${res.syncedDocuments} tài liệu từ Knowledge Base.`);
    setTimeout(() => setSyncMessage(null), 5000);
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteInput.trim()) return;
    const created = await apiClient.createNote(lesson.slug, noteInput.trim());
    setNotes((prev) => [created, ...prev]);
    setNoteInput('');
  }

  async function handleSaveVideoSource(e: React.FormEvent) {
    e.preventDefault();
    await apiClient.attachVideoUrl(lesson.slug, videoUrlInput.trim());
    setLesson((prev) => ({
      ...prev,
      videoUrl: videoUrlInput.trim() || null,
      videoStatus: videoUrlInput.trim() ? 'READY' : 'COMING_SOON',
    }));
  }

  function handleOpenKbFromOutside(lessonSlug: string) {
    for (const course of studyCourses) {
      const steps = flattenCourseSteps(course);
      const readingStep = steps.find(
        (s) => s.kind === 'READING' && s.lessonItem.lessonSlug === lessonSlug
      );
      if (readingStep) {
        handleSelectCourseStep(course, readingStep);
        return;
      }
    }
    void loadLesson(lessonSlug);
    setActiveView('study');
  }

  function handleRateFlashcard(cardId: string, rating: 'again' | 'hard' | 'good' | 'easy') {
    setFlashcards((prev) =>
      prev.map((fc) => {
        if (fc.id !== cardId) return fc;
        const nextInterval =
          rating === 'again'
            ? 1
            : rating === 'hard'
              ? Math.max(2, Math.round(fc.intervalDays * 1.2))
              : rating === 'good'
                ? Math.max(3, Math.round(fc.intervalDays * 2))
                : Math.max(5, Math.round(fc.intervalDays * 2.6));
        return { ...fc, intervalDays: nextInterval };
      })
    );
    void apiClient.rateFlashcard(cardId, rating).then((updated) => {
      if (updated) {
        setFlashcards((prev) => prev.map((fc) => (fc.id === cardId ? updated : fc)));
        void refreshProgressAndRadar();
      }
    });
  }

  function handleApplyToCompany(
    pack: QuestionBankPack,
    scorecard: StructuredScorecard,
    tabSwitches: number
  ) {
    const j0Passed = ide.lastJudge0Report?.passedCases ?? 4;
    const j0Total = ide.lastJudge0Report?.totalCases ?? 4;
    const newRow: RecruiterCandidateRow = {
      id: `cand-${Date.now()}`,
      fullName: user?.fullName || 'Ứng viên Demo',
      email: user?.email || 'ungvien.demo@fullstack.local',
      packId: pack.id,
      packTitle: pack.title,
      channel: pack.visibility,
      overallScore: scorecard.overallScore,
      judge0Passed: j0Passed,
      judge0Total: j0Total,
      tabSwitches,
      hrStage: 'Đã nộp',
      submittedAt: 'Vừa xong',
      summary: `Ứng tuyển từ ${pack.title}. Điểm AI ${scorecard.overallScore}/100 (${scorecard.recommendation}), Judge0 ${j0Passed}/${j0Total} test cases.`,
    };
    setRecruiterCandidates((prev) => [newRow, ...prev]);
  }

  function handleRecordInterviewHistory(entry: {
    title: string;
    mode: string;
    level: TargetLevelKind;
    score: number;
    recommendation: string;
  }) {
    const newItem: InterviewHistoryItem = {
      id: `hist-${Date.now()}`,
      title: entry.title,
      mode: entry.mode,
      level: entry.level,
      score: entry.score,
      recommendation: entry.recommendation,
      dateLabel: 'Hôm nay',
    };
    setInterviewHistory((prev) => [newItem, ...prev]);
  }

  const ideRunContext = {
    lessonSlug: lesson.slug,
    activeStep,
    activeChecks,
    isStudyView: activeView === 'study',
    onAutoCompleteStep: markCourseStepCompleted,
    onEnsureTerminalVisible: split.ensureTerminalVisible,
  };

  if (isInitializing || isLoadingPreferences) {
    return <div className="auth-loading-shell">Đang kiểm tra phiên đăng nhập...</div>;
  }

  if (!user && authMode !== 'GUEST') {
    return <AuthPage theme={theme} onToggleTheme={toggleTheme} />;
  }

  if (isAdminUser && !allowStaffInLearnerUi && user) {
    return (
      <Suspense fallback={<div className="auth-loading-shell">Đang tải Cổng Quản trị...</div>}>
        <AdminConsoleApp
          user={user}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSwitchToLearnerMode={() => setAllowStaffInLearnerUi(true)}
          onLogout={() => void logout()}
        />
      </Suspense>
    );
  }

  if (isRecruiterUser && !allowStaffInLearnerUi && user) {
    return (
      <Suspense fallback={<div className="auth-loading-shell">Đang tải Cổng Tuyển dụng...</div>}>
        <RecruiterPortalApp
          user={user}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSwitchToLearnerMode={() => setAllowStaffInLearnerUi(true)}
          onLogout={() => void logout()}
        />
      </Suspense>
    );
  }

  const needsFirstLoginOnboarding = !preferences || !preferences.onboardingCompleted;
  if (needsFirstLoginOnboarding || isEditingOnboarding) {
    return (
      <OnboardingPage
        userName={user?.fullName || 'Bạn'}
        initialPreferences={preferences}
        isEditMode={isEditingOnboarding && !needsFirstLoginOnboarding}
        theme={theme}
        onToggleTheme={toggleTheme}
        matchingCourseCount={(draft) =>
          studyCourses.filter(
            (c) => c.visibility === 'CORE' && matchesLearnerPreferences(c, draft)
          ).length
        }
        onComplete={(draft) => void handleSavePreferences(draft)}
        onCancel={isEditingOnboarding ? () => setIsEditingOnboarding(false) : undefined}
      />
    );
  }

  const isFullViewportWorkspace = activeView === 'study' || activeView === 'interview';

  return (
    <div
      className={isFullViewportWorkspace ? 'app-shell-workspace' : 'app-shell-scroll'}
      style={{ userSelect: split.isDragging ? 'none' : undefined }}
    >
      <StudioNavbar
        activeView={activeView}
        user={user}
        authMode={authMode}
        preferences={preferences}
        theme={theme}
        onToggleTheme={toggleTheme}
        onClickWordmark={() => {
          setSelectedCatalogCourseId(null);
          setActiveView('courses');
        }}
        onSelectView={setActiveView}
        onOpenKnowledgeSearch={() => setKbSearchOpen(true)}
        onOpenAuthPage={openAuthPage}
        onEditProfile={() => {
          setProfileSection('info');
          setActiveView('profile');
        }}
        onEditLearningGoals={() => setIsEditingOnboarding(true)}
        onOpenSecurity={() => {
          setProfileSection('security');
          setActiveView('profile');
        }}
        staffPortalShortcut={
          isAdminUser
            ? {
                label: 'Quay lại Cổng Quản trị',
                onOpen: () => setAllowStaffInLearnerUi(false),
              }
            : isRecruiterUser
              ? {
                  label: 'Quay lại Cổng Tuyển dụng',
                  onOpen: () => setAllowStaffInLearnerUi(false),
                }
              : undefined
        }
        onLogout={() => void logout()}
      />

      {syncMessage && (
        <div
          style={{
            background: '#172554',
            color: '#e0f2fe',
            padding: '0.45rem 1.25rem',
            fontSize: '0.8125rem',
            borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
          }}
        >
          {syncMessage}
        </div>
      )}

      {activeView === 'study' && activeStep ? (
        <StudyPage
          course={activeCourse}
          steps={activeCourseSteps}
          activeStepIndex={activeStepIndex}
          activeStep={activeStep}
          lesson={lesson}
          sandboxId={ide.sandbox?.sandboxId || null}
          completedStepKeys={completedCourseLessons}
          sidebarOpen={sidebarOpen}
          levelFilter={levelFilter}
          selectedQuizAnswers={selectedQuizAnswers}
          notes={notes}
          noteInput={noteInput}
          videoUrlInput={videoUrlInput}
          splitContainerRef={split.splitContainerRef}
          leftWidthPercent={split.leftWidthPercent}
          isDraggingCol={split.isDraggingCol}
          terminalHeightPx={split.terminalHeightPx}
          isDraggingRow={split.isDraggingRow}
          isTerminalExpanded={split.isTerminalExpanded}
          files={ide.files}
          activeFile={ide.activeFile}
          saveIndicator={ide.saveIndicator}
          judge0LanguageId={ide.judge0LanguageId}
          executionMode={ide.executionMode}
          isRunning={ide.isRunning}
          terminalTab={ide.terminalTab}
          terminalLogs={ide.terminalLogs}
          workingDirectory={ide.sandbox?.workingDirectory || '/workspace'}
          customStdin={ide.customStdin}
          expectedOutput={ide.expectedOutput}
          linuxQuickCommands={ide.linuxQuickCommands}
          commandHistory={ide.commandHistory}
          executionHistory={ide.executionHistory}
          runtimeStatus={ide.runtimeStatus}
          lastJudge0Report={ide.lastJudge0Report}
          lastBatchReport={ide.lastBatchReport}
          backendLive={backendLive}
          activeChecks={activeChecks}
          passStates={ide.passStates}
          currentScore={ide.currentScore}
          submission={ide.submission}
          onSelectStep={handleSelectCourseStep}
          onCloseSidebar={() => setSidebarOpen(false)}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          onBackToCatalog={(courseId) => {
            setSelectedCatalogCourseId(courseId);
            setActiveView('courses');
          }}
          onLevelFilterChange={setLevelFilter}
          onSelectQuizAnswer={(quizId, idx) =>
            setSelectedQuizAnswers((prev) => ({ ...prev, [quizId]: idx }))
          }
          onNoteInputChange={setNoteInput}
          onAddNote={handleAddNote}
          onVideoUrlInputChange={setVideoUrlInput}
          onSaveVideoSource={handleSaveVideoSource}
          onToggleCompleted={toggleCourseStepCompleted}
          onSyncKnowledgeBase={() => void handleSyncKnowledgeBase()}
          onStartDraggingCol={split.startDraggingCol}
          onStartDraggingRow={split.startDraggingRow}
          onToggleTerminalExpand={split.toggleTerminalExpanded}
          onSelectFile={ide.setActiveFile}
          onCreateFile={ide.createFile}
          onDeleteFile={(path) => void ide.deleteFile(path)}
          onChangeCode={ide.updateActiveFileContent}
          onSaveFile={() => void ide.saveCurrentFile()}
          onChangeLanguage={ide.setJudge0LanguageId}
          onRunTestsAndSubmit={() => {
            void ide.runJudge0Execution({
              ...ideRunContext,
              labEnvironment: lesson.labEnvironment,
            });
          }}
          onRunBatchTests={(cases) => {
            void ide.runBatchTests(cases, ideRunContext);
          }}
          onResetStarter={() => void ide.resetStarterFiles()}
          onChangeTerminalTab={ide.setTerminalTab}
          onChangeCustomStdin={ide.setCustomStdin}
          onExecuteCommand={(cmd) =>
            void ide.executeTerminalCommand(cmd, {
              ...ideRunContext,
              labEnvironment: lesson.labEnvironment,
            })
          }
          onPtyPayload={(res) => {
            void ide.applyExternalTerminalResult(res, ideRunContext);
          }}
          onFallbackPtyCommand={(cmd) =>
            apiClient.runTerminalCommand(
              ide.sandbox?.sandboxId || 'sbx-local-dev',
              cmd,
              lesson.slug,
              lesson.labEnvironment,
              ide.files,
              {
                exerciseId: activeStep?.exerciseItem?.id,
                checklist: activeChecks,
                verificationRules: activeStep?.exerciseItem?.verificationRules,
                languageId: ide.judge0LanguageId,
                activeFile: ide.activeFile,
                stdin: ide.customStdin,
                expectedOutput: activeStep?.exerciseItem?.expectedOutput ?? ide.expectedOutput,
              }
            )
          }
        />
      ) : activeView === 'interview' ? (
        <InterviewPage
          sandboxId={ide.sandbox?.sandboxId || null}
          tracks={tracks}
          activePack={activeBankPack}
          lessonSlug={lesson.slug}
          splitContainerRef={split.splitContainerRef}
          leftWidthPercent={split.leftWidthPercent}
          isDraggingCol={split.isDraggingCol}
          terminalHeightPx={split.terminalHeightPx}
          isDraggingRow={split.isDraggingRow}
          isTerminalExpanded={split.isTerminalExpanded}
          files={ide.files}
          activeFile={ide.activeFile}
          saveIndicator={ide.saveIndicator}
          judge0LanguageId={ide.judge0LanguageId}
          executionMode={ide.executionMode}
          isRunning={ide.isRunning}
          terminalTab={ide.terminalTab}
          terminalLogs={ide.terminalLogs}
          workingDirectory={ide.sandbox?.workingDirectory || '/workspace'}
          customStdin={ide.customStdin}
          expectedOutput={ide.expectedOutput}
          linuxQuickCommands={ide.linuxQuickCommands}
          commandHistory={ide.commandHistory}
          executionHistory={ide.executionHistory}
          runtimeStatus={ide.runtimeStatus}
          lastJudge0Report={ide.lastJudge0Report}
          lastBatchReport={ide.lastBatchReport}
          backendLive={backendLive}
          onStartDraggingCol={split.startDraggingCol}
          onStartDraggingRow={split.startDraggingRow}
          onToggleTerminalExpand={split.toggleTerminalExpanded}
          onClearActivePack={() => setActiveBankPack(null)}
          onRunJudge0={() => ide.runJudge0Execution(ideRunContext)}
          onOpenKbLesson={handleOpenKbFromOutside}
          onOpenCourses={() => setActiveView('courses')}
          onOpenChallengeBank={handleOpenChallengeBank}
          onAddFlashcards={(cards) => {
            setFlashcards((prev) => [...cards, ...prev]);
            void Promise.all(
              cards.map((c) => apiClient.createFlashcard(c.lessonSlug, c.frontQuestion, c.backAnswer))
            ).then(() => {
              void refreshProgressAndRadar();
            });
          }}
          onApplyToCompany={handleApplyToCompany}
          onRecordHistory={handleRecordInterviewHistory}
          onInterviewCompleted={() => void refreshProgressAndRadar()}
          onSelectFile={ide.setActiveFile}
          onCreateFile={ide.createFile}
          onDeleteFile={(path) => void ide.deleteFile(path)}
          onChangeCode={ide.updateActiveFileContent}
          onSaveFile={() => void ide.saveCurrentFile()}
          onChangeLanguage={ide.setJudge0LanguageId}
          onRunBatchTests={(cases) => {
            void ide.runBatchTests(cases, ideRunContext);
          }}
          onChangeTerminalTab={ide.setTerminalTab}
          onChangeCustomStdin={ide.setCustomStdin}
          onExecuteCommand={(cmd) =>
            void ide.executeTerminalCommand(cmd, {
              ...ideRunContext,
              labEnvironment: lesson.labEnvironment,
            })
          }
          onPtyPayload={(res) => {
            void ide.applyExternalTerminalResult(res, ideRunContext);
          }}
          onFallbackPtyCommand={(cmd) =>
            apiClient.runTerminalCommand(
              ide.sandbox?.sandboxId || 'sbx-local-dev',
              cmd,
              lesson.slug,
              lesson.labEnvironment,
              ide.files,
              {
                exerciseId: activeStep?.exerciseItem?.id,
                checklist: activeChecks,
                verificationRules: activeStep?.exerciseItem?.verificationRules,
                languageId: ide.judge0LanguageId,
                activeFile: ide.activeFile,
                stdin: ide.customStdin,
                expectedOutput: activeStep?.exerciseItem?.expectedOutput ?? ide.expectedOutput,
              }
            )
          }
        />
      ) : activeView === 'courses' ? (
        <CoursesPage
          courses={studyCourses}
          selectedCourseId={selectedCatalogCourseId}
          activeCourseId={activeCourse.id}
          completedCourseLessons={completedCourseLessons}
          preferences={preferences}
          onEditPreferences={() => setIsEditingOnboarding(true)}
          onSelectCourse={setSelectedCatalogCourseId}
          onStartLesson={handleStartCourseLesson}
        />
      ) : activeView === 'banks' ? (
        <QuestionBankPage
          packs={questionBanks}
          candidates={recruiterCandidates}
          onStartPack={handleStartQuestionPack}
          onUpdateCandidateStage={(candidateId, nextStage) => {
            setRecruiterCandidates((prev) =>
              prev.map((c) => (c.id === candidateId ? { ...c, hrStage: nextStage } : c))
            );
          }}
          onCreatePack={(created) => setQuestionBanks((prev) => [created, ...prev])}
        />
      ) : activeView === 'forum' ? (
        <ForumPage
          user={user}
          viewerRole={
            isAdminUser ? 'ADMIN' : isRecruiterUser ? 'RECRUITER' : 'LEARNER'
          }
        />
      ) : activeView === 'profile' && user ? (
        <ProfilePage
          user={user}
          preferences={preferences}
          initialSection={profileSection}
          onUpdateProfile={updateProfile}
          onUploadAvatar={uploadAvatar}
          onDeleteAvatar={deleteAvatar}
          onChangePassword={changePassword}
          onSetPassword={setPassword}
          onRegisterCompany={registerCompany}
          onEditLearningGoals={() => setIsEditingOnboarding(true)}
          onBack={() => setActiveView('courses')}
        />
      ) : (
        <ProgressPage
          skillStats={skillStats}
          flashcards={flashcards}
          interviewHistory={interviewHistory}
          careerReadiness={careerReadiness}
          passedExercisesCount={progressSummary.passedExercisesCount}
          dueFlashcardsCount={progressSummary.dueFlashcardsCount}
          onRateFlashcard={handleRateFlashcard}
          onOpenKbLesson={handleOpenKbFromOutside}
          onStartInterview={() => setActiveView('interview')}
          onOpenChallengeBank={handleOpenChallengeBank}
        />
      )}

      <KnowledgeSearchModal
        isOpen={kbSearchOpen}
        onClose={() => setKbSearchOpen(false)}
        onSelectLesson={handleOpenKbFromOutside}
      />
    </div>
  );
}
