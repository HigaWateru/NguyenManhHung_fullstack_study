import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  generateAiFollowUp,
  generateStructuredScorecard,
  type InterviewModeKind,
  type Judge0RunReport,
  type QuestionBankPack,
  type StructuredScorecard,
  type TargetLevelKind,
} from '../data/demoData';
import { useInterviewVoice } from '../hooks/useInterviewVoice';
import { apiClient } from '../services/apiClient';
import type {
  CareerFitAssessmentDto,
  FlashcardDto,
  InterviewCommunicationMode,
  InterviewLanguageCode,
  InterviewPhaseId,
  InterviewerPersonaId,
  LocalAiStatusDto,
  QuestionAnalysisDto,
  TrackDto,
} from '../types/api';
import './interviewStudio.css';

interface ChatMessageItem {
  id: string;
  role: 'assistant' | 'user' | 'tool';
  phase?: InterviewPhaseId;
  content: string;
  citationSlug?: string | null;
  citationLabel?: string | null;
}

interface InterviewPanelProps {
  tracks: TrackDto[];
  activePack: QuestionBankPack | null;
  sandboxId?: string | null;
  files?: Record<string, string>;
  activeFile?: string;
  judge0LanguageId?: number;
  onClearActivePack: () => void;
  onRunJudge0: () => Promise<Judge0RunReport>;
  lastJudge0Report: Judge0RunReport | null;
  onOpenKbLesson: (lessonSlug: string) => void;
  onOpenCourses?: () => void;
  onOpenChallengeBank?: (bankId: string) => void;
  onChangeLanguage?: (languageId: number) => void;
  onAddFlashcards: (cards: FlashcardDto[]) => void;
  onApplyToCompany: (pack: QuestionBankPack, scorecard: StructuredScorecard, tabSwitches: number) => void;
  onRecordHistory: (entry: {
    title: string;
    mode: string;
    level: TargetLevelKind;
    score: number;
    recommendation: string;
  }) => void;
  onInterviewCompleted?: () => void;
}

const LEVEL_OPTIONS: TargetLevelKind[] = ['Fresher', 'Junior', 'Middle', 'Senior'];
const MODE_OPTIONS: Array<{ value: InterviewModeKind; label: string }> = [
  { value: 'MIXED_FULL_LOOP', label: 'Tổng hợp' },
  { value: 'THEORY_QA', label: 'Lý thuyết' },
  { value: 'LIVE_CODING', label: 'Live Coding' },
  { value: 'SYSTEM_DESIGN', label: 'System Design' },
  { value: 'BEHAVIORAL_AGILE', label: 'Behavioral' },
];

const PROG_LANGUAGE_OPTIONS: Array<{ value: string; label: string; judge0Id: number }> = [
  { value: 'java', label: 'Java 21', judge0Id: 91 },
  { value: 'typescript', label: 'TypeScript', judge0Id: 94 },
  { value: 'javascript', label: 'JavaScript', judge0Id: 93 },
  { value: 'sql', label: 'PostgreSQL SQL', judge0Id: 82 },
];

const FLOW_STEPS: Array<{ id: InterviewPhaseId; label: string; short: string }> = [
  { id: 'GREETING_INTRO', label: 'Giới thiệu bản thân', short: '1. Giới thiệu' },
  { id: 'CAREER_GOALS', label: 'Mục tiêu & động lực', short: '2. Mục tiêu' },
  { id: 'CORE_TECHNICAL', label: 'Chuyên môn & RAG', short: '3. Chuyên môn' },
  { id: 'LIVE_CODING_DESIGN', label: 'Thực hành & thiết kế', short: '4. Thực hành' },
  { id: 'CANDIDATE_QA', label: 'Hỏi đáp cuối buổi', short: '5. Hỏi đáp' },
];

function getPhaseLabel(phase?: InterviewPhaseId): string {
  switch (phase) {
    case 'GREETING_INTRO':
      return 'Giới thiệu';
    case 'CAREER_GOALS':
      return 'Mục tiêu';
    case 'CORE_TECHNICAL':
      return 'Chuyên môn';
    case 'LIVE_CODING_DESIGN':
      return 'Thực hành';
    case 'CANDIDATE_QA':
      return 'Hỏi đáp';
    case 'WRAP_UP_SCORECARD':
      return 'Tổng kết';
    default:
      return 'Phỏng vấn';
  }
}

function getPersonaMeta(persona: InterviewerPersonaId, lang: InterviewLanguageCode) {
  if (persona === 'TECH_LEAD_MALE') {
    return {
      initials: 'HN',
      name: lang === 'en' ? 'Hoang Nam' : 'Anh Hoàng Nam',
      title: 'Senior Tech Lead',
      isMale: true,
    };
  }
  return {
    initials: 'MC',
    name: lang === 'en' ? 'Minh Chau' : 'Chị Minh Châu',
    title: 'Technical Recruiter',
    isMale: false,
  };
}

function buildLocalGreeting(
  persona: InterviewerPersonaId,
  lang: InterviewLanguageCode,
  level: TargetLevelKind,
  trackTitle: string,
  mode: InterviewModeKind
): string {
  const p = getPersonaMeta(persona, lang);
  if (lang === 'en') {
    return `Hello! I am ${p.name} (${p.title}). Welcome to our ${level} interview for ${trackTitle}. We will go through a natural flow: self-introduction, career goals, core technical questions, practical problem solving, and your questions at the end. To begin, could you introduce yourself and briefly share your recent projects?`;
  }
  const practiceDesc =
    mode === 'LIVE_CODING'
      ? 'phần Live Coding trên Web IDE'
      : 'phần chuyên môn và tình huống thực tế';
  return `Chào bạn, mình là ${p.name} (${p.title}). Rất vui được trao đổi cùng bạn cho chuyên đề ${trackTitle} cấp độ ${level}. Buổi phỏng vấn hôm nay sẽ đi tự nhiên qua 5 bước: giới thiệu bản thân, mục tiêu nghề nghiệp, chuyên môn, ${practiceDesc}, và cuối cùng là phần bạn đặt câu hỏi ngược lại cho đội ngũ. Để bắt đầu thoải mái, bạn giới thiệu ngắn gọn về bản thân và dự án gần đây nhé.`;
}

function nextLocalPhase(current: InterviewPhaseId, turnInPhase: number): InterviewPhaseId {
  switch (current) {
    case 'GREETING_INTRO':
      return 'CAREER_GOALS';
    case 'CAREER_GOALS':
      return 'CORE_TECHNICAL';
    case 'CORE_TECHNICAL':
      return turnInPhase >= 2 ? 'LIVE_CODING_DESIGN' : 'CORE_TECHNICAL';
    case 'LIVE_CODING_DESIGN':
      return turnInPhase >= 2 ? 'CANDIDATE_QA' : 'LIVE_CODING_DESIGN';
    case 'CANDIDATE_QA':
      return turnInPhase >= 2 ? 'WRAP_UP_SCORECARD' : 'CANDIDATE_QA';
    default:
      return 'WRAP_UP_SCORECARD';
  }
}

function buildLocalCareerFit(
  overallScore: number,
  targetLevel: TargetLevelKind,
  isPrivateInvite: boolean,
  trackSlug: string
): CareerFitAssessmentDto {
  const estimatedLevel =
    overallScore >= 86 ? 'Senior' : overallScore >= 73 ? 'Middle' : overallScore >= 58 ? 'Junior' : 'Fresher';
  const order = ['Fresher', 'Junior', 'Middle', 'Senior'];
  const estIdx = order.indexOf(estimatedLevel);
  const tgtIdx = order.indexOf(targetLevel);
  const targetComparison =
    estIdx > tgtIdx ? 'Vượt mức' : estIdx === tgtIdx ? 'Đạt chuẩn' : tgtIdx - estIdx === 1 ? 'Cận chuẩn' : 'Cần bổ sung';
  const gapSlug =
    trackSlug === '1-frontend'
      ? 'react-core'
      : trackSlug === '3-database'
        ? 'transactions-isolation-locking'
        : 'spring-boot-microservices';
  const tier = (s: number) => (s >= 80 ? 'Strong Fit' : s >= 65 ? 'Potential Fit' : 'Need Preparation');
  const clamp = (v: number) => Math.max(35, Math.min(96, Math.round(v)));

  return {
    estimatedLevel,
    levelConfidence: Math.min(90, Math.max(58, 60 + Math.round(overallScore / 4))),
    targetLevel,
    targetComparison,
    companyFitHidden: isPrivateInvite,
    privacyNote: isPrivateInvite
      ? 'Phiên làm đề riêng tư: hệ thống đã ẩn gợi ý công ty khác và cô lập dữ liệu khỏi tập gợi ý chung.'
      : 'Đánh giá riêng tư chỉ hiển thị cho chính bạn, không công khai cho nhà tuyển dụng.',
    levelGaps: [
      {
        skillArea: 'Thực hành Code & Edge Cases',
        actualScore: clamp(overallScore),
        targetScore: tgtIdx >= 3 ? 85 : tgtIdx === 2 ? 75 : 62,
        currentBand: estimatedLevel,
        recommendation: 'Liệt kê rõ các trường hợp biên và độ phức tạp trước khi chạy Judge0.',
        lessonSlug: gapSlug,
      },
      {
        skillArea: 'Thiết kế hệ thống & Trade-off',
        actualScore: clamp(overallScore - 7),
        targetScore: tgtIdx >= 3 ? 85 : tgtIdx === 2 ? 75 : 62,
        currentBand: overallScore - 7 >= 73 ? 'Middle' : 'Junior',
        recommendation: 'Bổ sung cách đo SLA, Circuit Breaker và chiến lược rollback an toàn.',
        lessonSlug: 'microservices-master-guide',
      },
    ],
    archetypeFits: isPrivateInvite
      ? []
      : [
          {
            id: 'fintech',
            name: 'Fintech / High-Concurrency Product',
            fitScore: clamp(overallScore - 2),
            tier: tier(clamp(overallScore - 2)),
            reason: 'Chú trọng an toàn giao dịch, khóa dữ liệu và xử lý lỗi dây chuyền.',
          },
          {
            id: 'enterprise',
            name: 'Enterprise / Microservices',
            fitScore: clamp(overallScore + 2),
            tier: tier(clamp(overallScore + 2)),
            reason: 'Phù hợp mô hình kiến trúc phân tầng, bảo mật chuẩn và quy trình rõ ràng.',
          },
          {
            id: 'startup',
            name: 'Startup / Fullstack Agile',
            fitScore: clamp(overallScore + 4),
            tier: tier(clamp(overallScore + 4)),
            reason: 'Phát huy tốt khi chủ động triển khai end-to-end nhanh gọn.',
          },
          {
            id: 'outsourcing',
            name: 'Outsourcing / Fast Delivery',
            fitScore: clamp(overallScore + 1),
            tier: tier(clamp(overallScore + 1)),
            reason: 'Cần giao tiếp mạch lạc và tuân thủ chặt deadline.',
          },
        ],
    companyFits: isPrivateInvite
      ? []
      : [
          {
            profileId: 'hp-vietfin-be',
            companyName: 'VietFin Tech',
            positionTitle: 'Backend Java Microservices Engineer',
            targetLevel: 'Middle',
            fitScore: clamp(overallScore - 1),
            tier: tier(clamp(overallScore - 1)),
            matchedStack: 'java, spring, sql, microservices',
            linkedChallengeBankId: 'bank-vietfin-java',
            reason: 'Ưu tiên tính nhất quán giao dịch và khả năng chịu lỗi liên dịch vụ.',
          },
          {
            profileId: 'hp-fincore-ent',
            companyName: 'FinCore Enterprise',
            positionTitle: 'Fullstack Java & React Engineer',
            targetLevel: 'Middle',
            fitScore: clamp(overallScore + 3),
            tier: tier(clamp(overallScore + 3)),
            matchedStack: 'java, spring, typescript, react, sql',
            linkedChallengeBankId: 'bank-community-jpa',
            reason: 'Đề cao chuẩn bảo mật RS256 và code dễ bảo trì.',
          },
        ],
    aiExplanation: `Dựa trên điểm tổng ${overallScore}/100, trình độ ước lượng hiện tại là ${estimatedLevel} (${targetComparison} so với mục tiêu ${targetLevel}).`,
  };
}

export function InterviewPanel({
  tracks,
  activePack,
  sandboxId = null,
  files = {},
  activeFile = '',
  judge0LanguageId = 91,
  onClearActivePack,
  onRunJudge0,
  lastJudge0Report,
  onOpenKbLesson,
  onOpenCourses,
  onOpenChallengeBank,
  onChangeLanguage,
  onAddFlashcards,
  onApplyToCompany,
  onRecordHistory,
  onInterviewCompleted,
}: InterviewPanelProps) {
  const [stage, setStage] = useState<'setup' | 'active' | 'scorecard'>('setup');
  const [selectedTrack, setSelectedTrack] = useState<string>('2-backend');
  const [level, setLevel] = useState<TargetLevelKind>('Middle');
  const [mode, setMode] = useState<InterviewModeKind>('MIXED_FULL_LOOP');
  const [programmingLanguage, setProgrammingLanguage] = useState<string>('java');
  const [communicationMode, setCommunicationMode] = useState<InterviewCommunicationMode>('VOICE');
  const [interviewLanguage, setInterviewLanguage] = useState<InterviewLanguageCode>('vi');
  const [interviewerPersona, setInterviewerPersona] =
    useState<InterviewerPersonaId>('RECRUITER_FEMALE');
  const [autoSendAfterStop, setAutoSendAfterStop] = useState<boolean>(false);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [currentPhase, setCurrentPhase] = useState<InterviewPhaseId>('GREETING_INTRO');
  const [difficultyLevel, setDifficultyLevel] = useState<number>(3);
  const [toolStepsUsed, setToolStepsUsed] = useState<number>(0);

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [streamingText, setStreamingText] = useState<string>('');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(30 * 60);
  const [tabSwitches, setTabSwitches] = useState<number>(0);
  const [scorecard, setScorecard] = useState<StructuredScorecard | null>(null);
  const [questionAnalyses, setQuestionAnalyses] = useState<QuestionAnalysisDto[]>([]);
  const [careerFit, setCareerFit] = useState<CareerFitAssessmentDto | null>(null);
  const [flashcardsSynced, setFlashcardsSynced] = useState<boolean>(false);
  const [syncingFlashcards, setSyncingFlashcards] = useState<boolean>(false);
  const [appliedCompany, setAppliedCompany] = useState<boolean>(false);
  const [latestSessionJudge0, setLatestSessionJudge0] = useState<Judge0RunReport | null>(null);
  const [aiStatus, setAiStatus] = useState<LocalAiStatusDto | null>(null);

  useEffect(() => {
    let active = true;
    void apiClient.fetchLocalAiStatus().then((status) => {
      if (active && status) {
        setAiStatus(status);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const streamTimerRef = useRef<number | null>(null);
  const pendingAutoSubmitRef = useRef<string | null>(null);

  const voice = useInterviewVoice({
    language: interviewLanguage,
    persona: interviewerPersona,
    initialAutoSpeak: true,
  });

  const personaMeta = useMemo(
    () => getPersonaMeta(interviewerPersona, interviewLanguage),
    [interviewerPersona, interviewLanguage]
  );

  // Tự động mở phòng phỏng vấn khi người dùng chọn một bộ đề từ Ngân hàng đề
  useEffect(() => {
    if (!activePack) return;
    if (streamTimerRef.current) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    voice.stopSpeaking();
    voice.stopListening();
    setSelectedTrack(activePack.trackSlug);
    setLevel(activePack.targetLevel);
    setMode(activePack.mode);
    setRemainingSeconds(activePack.timeLimitMinutes * 60);
    setTabSwitches(0);
    setScorecard(null);
    setCareerFit(null);
    setFlashcardsSynced(false);
    setAppliedCompany(false);
    setLatestSessionJudge0(null);
    setIsStreaming(false);
    setStreamingText('');
    setCurrentPhase('CORE_TECHNICAL');
    setToolStepsUsed(0);

    const initMsg: ChatMessageItem = {
      id: `ai-pack-${Date.now()}`,
      role: 'assistant',
      phase: 'CORE_TECHNICAL',
      content: activePack.initialQuestion,
      citationSlug: activePack.lessonSlug,
      citationLabel: activePack.citationLabel,
    };
    setMessages([initMsg]);
    setStage('active');

    void apiClient
      .startInterviewSession({
        title: activePack.title,
        trackSlug: activePack.trackSlug,
        targetRole: activePack.title,
        targetLevel: activePack.targetLevel,
        mode: activePack.mode,
        communicationMode,
        interviewLanguage,
        interviewerPersona,
        programmingLanguage: activePack.languageLabel || 'java',
        sandboxId,
        bankId: activePack.id,
        bankVisibility: activePack.visibility,
        initialQuestion: activePack.initialQuestion,
        lessonSlug: activePack.lessonSlug,
        citationLabel: activePack.citationLabel,
      })
      .then((created) => {
        if (created) {
          setSessionId(created.sessionId);
          setDifficultyLevel(created.difficultyLevel);
        } else {
          setSessionId(null);
        }
      });

    if (communicationMode === 'VOICE' && voice.autoSpeak) {
      void voice.speak(initMsg.content, initMsg.id);
    }
  }, [activePack]);

  // Đồng hồ đếm ngược phiên phỏng vấn & đếm số lần chuyển tab ở Strict Mode
  useEffect(() => {
    if (stage !== 'active') return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    function handleVisibility() {
      if (document.hidden) {
        setTabSwitches((count) => count + 1);
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [stage]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) {
        window.clearInterval(streamTimerRef.current);
      }
    };
  }, []);

  const lastAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i];
    }
    return null;
  }, [messages]);

  function finishAssistantMessage(
    content: string,
    phase: InterviewPhaseId,
    citationSlug?: string | null,
    citationLabel?: string | null,
    msgId?: string
  ) {
    const finalMsg: ChatMessageItem = {
      id: msgId || `ai-${Date.now()}`,
      role: 'assistant',
      phase,
      content,
      citationSlug,
      citationLabel,
    };
    setMessages((prev) => [...prev, finalMsg]);
    if (communicationMode === 'VOICE' && voice.autoSpeak) {
      void voice.speak(content, finalMsg.id);
    }
  }

  function simulateStreamReply(
    fullReply: string,
    phase: InterviewPhaseId,
    citationSlug?: string | null,
    citationLabel?: string | null
  ) {
    if (streamTimerRef.current) {
      window.clearInterval(streamTimerRef.current);
    }
    setIsStreaming(true);
    setStreamingText('');
    const words = fullReply.split(' ');
    let cursor = 0;

    streamTimerRef.current = window.setInterval(() => {
      cursor += 3;
      if (cursor >= words.length) {
        if (streamTimerRef.current) {
          window.clearInterval(streamTimerRef.current);
          streamTimerRef.current = null;
        }
        setIsStreaming(false);
        setStreamingText('');
        finishAssistantMessage(fullReply, phase, citationSlug, citationLabel);
      } else {
        setStreamingText(words.slice(0, cursor).join(' '));
      }
    }, 30);
  }

  async function handleStartFreeInterview() {
    onClearActivePack();
    voice.stopSpeaking();
    voice.stopListening();

    const trackMeta = tracks.find((t) => t.slug === selectedTrack);
    const trackTitle = trackMeta?.title || selectedTrack;
    const selectedLangObj = PROG_LANGUAGE_OPTIONS.find((l) => l.value === programmingLanguage);
    if (selectedLangObj && onChangeLanguage) {
      onChangeLanguage(selectedLangObj.judge0Id);
    }

    setRemainingSeconds(30 * 60);
    setTabSwitches(0);
    setScorecard(null);
    setQuestionAnalyses([]);
    setCareerFit(null);
    setFlashcardsSynced(false);
    setAppliedCompany(false);
    setLatestSessionJudge0(null);
    setToolStepsUsed(0);
    setCurrentPhase('GREETING_INTRO');
    setDraft('');

    const created = await apiClient.startInterviewSession({
      title: `Phỏng vấn ${trackTitle} (${level})`,
      trackSlug: selectedTrack,
      targetRole: trackTitle,
      targetLevel: level,
      mode,
      communicationMode,
      interviewLanguage,
      interviewerPersona,
      programmingLanguage,
      sandboxId,
    });

    if (created && created.messages.length > 0) {
      setSessionId(created.sessionId);
      setCurrentPhase(created.currentPhase);
      setDifficultyLevel(created.difficultyLevel);
      const first = created.messages[0];
      const msgItem: ChatMessageItem = {
        id: first.id,
        role: 'assistant',
        phase: first.phase,
        content: first.content,
        citationSlug: first.citationSlug,
        citationLabel: first.citationLabel,
      };
      setMessages([msgItem]);
      setStage('active');
      if (communicationMode === 'VOICE' && voice.autoSpeak) {
        void voice.speak(msgItem.content, msgItem.id);
      }
      return;
    }

    setSessionId(null);
    const opener = buildLocalGreeting(interviewerPersona, interviewLanguage, level, trackTitle, mode);
    const fallbackSlug = selectedTrack === '1-frontend' ? 'react-core' : 'spring-boot-microservices';
    const msgItem: ChatMessageItem = {
      id: `ai-init-${Date.now()}`,
      role: 'assistant',
      phase: 'GREETING_INTRO',
      content: opener,
      citationSlug: fallbackSlug,
      citationLabel:
        fallbackSlug === 'react-core'
          ? '1-Frontend/React-Core.md'
          : '2-Backend/Spring-Boot-Microservices.md',
    };
    setMessages([msgItem]);
    setStage('active');
    if (communicationMode === 'VOICE' && voice.autoSpeak) {
      void voice.speak(msgItem.content, msgItem.id);
    }
  }

  async function submitAnswerText(rawText: string, channel: InterviewCommunicationMode) {
    const text = rawText.trim();
    if (!text || isStreaming) return;
    voice.stopListening();
    voice.stopSpeaking();
    setDraft('');

    const currentTurnInPhase =
      messages.filter((m) => m.role === 'user' && m.phase === currentPhase).length + 1;
    setMessages((prev) => [
      ...prev,
      { id: `usr-${Date.now()}`, role: 'user', phase: currentPhase, content: text },
    ]);

    if (sessionId) {
      setIsStreaming(true);
      setStreamingText('');
      let streamedBuf = '';
      const turn = await apiClient.sendInterviewMessageStream(
        sessionId,
        {
          content: text,
          inputChannel: channel,
          codeSnapshot: activeFile ? files[activeFile] || '' : '',
          tabSwitchCount: tabSwitches,
        },
        {
          onMeta: (meta) => {
            if (meta.currentPhase) setCurrentPhase(meta.currentPhase as InterviewPhaseId);
            if (typeof meta.difficultyLevel === 'number') setDifficultyLevel(meta.difficultyLevel);
          },
          onToken: (chunk) => {
            streamedBuf = streamedBuf ? `${streamedBuf} ${chunk}` : chunk;
            setStreamingText(streamedBuf);
          },
          onDone: (finalTurn) => {
            setCurrentPhase(finalTurn.currentPhase);
            setDifficultyLevel(finalTurn.difficultyLevel);
            setToolStepsUsed(finalTurn.toolStepsUsed);
          },
        }
      );
      setIsStreaming(false);
      setStreamingText('');
      if (turn) {
        finishAssistantMessage(
          turn.assistantMessage.content,
          turn.assistantMessage.phase,
          turn.assistantMessage.citationSlug,
          turn.assistantMessage.citationLabel,
          turn.assistantMessage.id
        );
        return;
      }
    }

    // Local graceful fallback (keeps natural 6-phase lifecycle intact offline)
    const nextPhase = nextLocalPhase(currentPhase, currentTurnInPhase);
    setCurrentPhase(nextPhase);
    let replyText: string;
    let citationSlug = selectedTrack === '1-frontend' ? 'react-core' : 'spring-boot-microservices';
    let citationLabel =
      citationSlug === 'react-core'
        ? '1-Frontend/React-Core.md'
        : '2-Backend/Spring-Boot-Microservices.md';

    if (nextPhase === 'CAREER_GOALS') {
      replyText =
        interviewLanguage === 'en'
          ? 'Thank you for introducing yourself! What are your career goals over the next 1-2 years and what excites you most about this role?'
          : 'Cảm ơn phần giới thiệu rõ ràng của bạn. Mục tiêu nghề nghiệp trong 1 đến 2 năm tới của bạn là gì và vì sao bạn chọn định hướng chuyên môn này?';
    } else if (nextPhase === 'CANDIDATE_QA') {
      replyText =
        interviewLanguage === 'en'
          ? 'Great discussion! Do you have any questions for me about our engineering culture, review process, or team roadmap?'
          : 'Rất cảm ơn chia sẻ của bạn! Trước khi kết thúc buổi phỏng vấn, bạn có câu hỏi nào dành cho mình về quy trình review code, sản phẩm hay văn hóa đội ngũ không?';
    } else if (nextPhase === 'WRAP_UP_SCORECARD') {
      replyText =
        interviewLanguage === 'en'
          ? 'Thank you for joining! Please click "Finish & Score" to view your Rubric Scorecard and private Level Fit report.'
          : 'Cảm ơn bạn đã tham gia trọn vẹn buổi phỏng vấn hôm nay! Bạn hãy bấm "Kết thúc và chấm điểm" để xem bảng điểm Rubric và đánh giá Level phù hợp.';
    } else {
      const followUp = generateAiFollowUp({
        trackSlug: selectedTrack,
        level,
        mode,
        turnCount: messages.filter((m) => m.role === 'user').length + 1,
        userAnswer: text,
        judge0Report: null,
      });
      replyText = followUp.reply;
      citationSlug = followUp.citationSlug;
      citationLabel = followUp.citationLabel;
    }

    simulateStreamReply(replyText, nextPhase, citationSlug, citationLabel);
  }

  function handleSendAnswer(e: React.FormEvent) {
    e.preventDefault();
    void submitAnswerText(draft, communicationMode);
  }

  async function handleAdvancePhase() {
    if (isStreaming) return;
    voice.stopSpeaking();
    if (sessionId) {
      const turn = await apiClient.advanceInterviewPhase(sessionId);
      if (turn) {
        setCurrentPhase(turn.currentPhase);
        setDifficultyLevel(turn.difficultyLevel);
        finishAssistantMessage(
          turn.assistantMessage.content,
          turn.assistantMessage.phase,
          turn.assistantMessage.citationSlug,
          turn.assistantMessage.citationLabel,
          turn.assistantMessage.id
        );
        return;
      }
    }
    const nextPhase = nextLocalPhase(currentPhase, 99);
    setCurrentPhase(nextPhase);
    const label = getPhaseLabel(nextPhase);
    simulateStreamReply(
      interviewLanguage === 'en'
        ? `Let us move to the next stage: ${label}. Share your thoughts whenever you are ready.`
        : `Chúng ta chuyển sang phần ${label} nhé. Bạn có thể bắt đầu chia sẻ khi đã sẵn sàng.`,
      nextPhase
    );
  }

  async function handleAskHint() {
    if (isStreaming) return;
    if (sessionId) {
      const turn = await apiClient.requestInterviewHint(sessionId);
      if (turn) {
        finishAssistantMessage(
          turn.assistantMessage.content,
          turn.assistantMessage.phase,
          turn.assistantMessage.citationSlug,
          turn.assistantMessage.citationLabel,
          turn.assistantMessage.id
        );
        return;
      }
    }
    simulateStreamReply(
      'Gợi ý: Hãy tách rõ 3 lớp xử lý gồm Timeout chặn request treo, Circuit Breaker tự ngắt khi tỷ lệ lỗi vượt ngưỡng và Fallback trả dữ liệu an toàn từ cache.',
      currentPhase,
      selectedTrack === '1-frontend' ? 'react-core' : 'spring-boot-microservices',
      selectedTrack === '1-frontend'
        ? '1-Frontend/React-Core.md'
        : '2-Backend/Spring-Boot-Microservices.md'
    );
  }

  async function handleAiReviewIdeCode() {
    if (isStreaming) return;
    const report = await onRunJudge0();
    setLatestSessionJudge0(report);

    setMessages((prev) => [
      ...prev,
      {
        id: `tool-${Date.now()}`,
        role: 'tool',
        phase: 'LIVE_CODING_DESIGN',
        content: `@Tool read_workspace_files + execute_code_with_judge0 -> ${report.statusLabel} (${report.passedCases}/${report.totalCases} tests, ${report.timeMs}ms, ${Math.round(report.memoryKb / 1024)}MB)`,
      },
    ]);

    if (sessionId) {
      const turn = await apiClient.reviewInterviewIdeCode(sessionId, {
        sandboxId,
        languageId: judge0LanguageId,
        activeFile,
        files,
      });
      if (turn) {
        setToolStepsUsed(turn.toolStepsUsed);
        setCurrentPhase(turn.currentPhase);
        finishAssistantMessage(
          turn.assistantMessage.content,
          turn.assistantMessage.phase,
          turn.assistantMessage.citationSlug,
          turn.assistantMessage.citationLabel,
          turn.assistantMessage.id
        );
        return;
      }
    }

    const followUp = generateAiFollowUp({
      trackSlug: selectedTrack,
      level,
      mode,
      turnCount: messages.filter((m) => m.role === 'user').length,
      userAnswer: '',
      judge0Report: report,
    });
    simulateStreamReply(
      followUp.reply,
      'LIVE_CODING_DESIGN',
      followUp.citationSlug,
      followUp.citationLabel
    );
  }

  async function handleFinishSession() {
    if (streamTimerRef.current) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    voice.stopListening();
    voice.stopSpeaking();
    setIsStreaming(false);
    setStreamingText('');

    const judge0Ref = latestSessionJudge0 ?? lastJudge0Report;
    if (sessionId) {
      const backendCard = await apiClient.finishInterviewSession(sessionId, {
        tabSwitchCount: tabSwitches,
        judge0PassedCases: judge0Ref?.passedCases,
        judge0TotalCases: judge0Ref?.totalCases,
        judge0TimeMs: judge0Ref?.timeMs,
        judge0MemoryKb: judge0Ref?.memoryKb,
        judge0StatusLabel: judge0Ref?.statusLabel,
      });
      if (backendCard) {
        setScorecard({
          overallScore: backendCard.overallScore,
          recommendation: backendCard.recommendation as StructuredScorecard['recommendation'],
          rubric: backendCard.rubric,
          knowledgeGaps: backendCard.knowledgeGaps.map((g) => ({
            ...g,
            sourcePath: g.lessonSlug,
          })),
          weakFlashcards: backendCard.weakFlashcards,
        });
        setQuestionAnalyses(backendCard.questionAnalyses || []);
        setCareerFit(backendCard.careerFit);
        setStage('scorecard');
        onRecordHistory({
          title: activePack ? activePack.title : `Phỏng vấn ${selectedTrack}`,
          mode: `${MODE_OPTIONS.find((m) => m.value === mode)?.label || mode} · ${
            communicationMode === 'VOICE' ? 'Giọng nói' : 'Đánh máy'
          }`,
          level,
          score: backendCard.overallScore,
          recommendation: backendCard.recommendation,
        });
        onInterviewCompleted?.();
        return;
      }
    }

    const generated = generateStructuredScorecard({
      turnCount: messages.filter((m) => m.role === 'user').length,
      judge0Report: judge0Ref,
      trackSlug: selectedTrack,
    });
    setScorecard(generated);
    setCareerFit(
      buildLocalCareerFit(
        generated.overallScore,
        level,
        activePack?.visibility === 'PRIVATE_INVITE',
        selectedTrack
      )
    );
    setStage('scorecard');
    onRecordHistory({
      title: activePack ? activePack.title : `Phỏng vấn ${selectedTrack}`,
      mode: `${MODE_OPTIONS.find((m) => m.value === mode)?.label || mode} · ${
        communicationMode === 'VOICE' ? 'Giọng nói' : 'Đánh máy'
      }`,
      level,
      score: generated.overallScore,
      recommendation: generated.recommendation,
    });
    onInterviewCompleted?.();
  }

  function handleToggleMic() {
    if (voice.isListening) {
      voice.stopListening();
      return;
    }
    pendingAutoSubmitRef.current = draft.trim();
    voice.startListening(
      (chunk) => {
        setDraft((prev) => {
          const next = `${prev} ${chunk}`.trim();
          pendingAutoSubmitRef.current = next;
          return next;
        });
      },
      (accumulated) => {
        if (autoSendAfterStop && accumulated.trim()) {
          const combined = (pendingAutoSubmitRef.current || accumulated).trim();
          pendingAutoSubmitRef.current = null;
          void submitAnswerText(combined, 'VOICE');
        }
      }
    );
  }

  const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const secs = String(remainingSeconds % 60).padStart(2, '0');
  const activeFlowIndex = Math.max(
    0,
    FLOW_STEPS.findIndex((step) => step.id === currentPhase)
  );

  if (stage === 'setup') {
    const langPrefix = interviewLanguage === 'en' ? 'en' : 'vi';
    const filteredVoices = voice.voices.filter((v) =>
      v.lang.toLowerCase().startsWith(langPrefix)
    );
    const voiceOptions = filteredVoices.length > 0 ? filteredVoices : voice.voices;

    return (
      <div className="panel-body-scroll">
        <div className="interview-setup">
          <h2 className="panel-heading">Phỏng vấn kỹ thuật với AI</h2>
          <p className="panel-lead">
            AI hội thoại và chấm điểm chạy bằng Google Gemini 2.5 Flash; giọng nói hỗ trợ Faster-Whisper STT & Piper TTS cục bộ (tự fallback trình duyệt nếu chưa bật Docker).
          </p>

          <div className="iv-status-strip" aria-label="Trạng thái dịch vụ AI và giọng nói">
            <span className={`iv-status-pill ${aiStatus?.geminiConfigured ? 'is-ready' : ''}`}>
              <span className="iv-status-dot" aria-hidden="true" />
              <span>
                {aiStatus?.geminiChatModel || 'gemini-2.5-flash'}:{' '}
                {aiStatus?.geminiConfigured ? 'Sẵn sàng' : 'Dự phòng RAG'}
              </span>
            </span>
            <span className={`iv-status-pill ${aiStatus?.whisperReady ? 'is-ready' : ''}`}>
              <span className="iv-status-dot" aria-hidden="true" />
              <span>
                Faster-Whisper STT: {aiStatus?.whisperReady ? 'Sẵn sàng' : 'Dự phòng trình duyệt'}
              </span>
            </span>
            <span className={`iv-status-pill ${aiStatus?.piperReady ? 'is-ready' : ''}`}>
              <span className="iv-status-dot" aria-hidden="true" />
              <span>
                Piper TTS: {aiStatus?.piperReady ? 'Sẵn sàng' : 'Dự phòng trình duyệt'}
              </span>
            </span>
          </div>

          <div className="form-group">
            <span className="field-label">Hình thức giao tiếp</span>
            <div className="iv-mode-grid" role="radiogroup" aria-label="Hình thức giao tiếp phỏng vấn">
              <button
                type="button"
                role="radio"
                aria-checked={communicationMode === 'TYPING'}
                className={`iv-mode-card ${communicationMode === 'TYPING' ? 'is-active' : ''}`}
                onClick={() => {
                  setCommunicationMode('TYPING');
                  voice.stopSpeaking();
                }}
              >
                <span className="iv-mode-card-head">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h8M6 16h12" />
                  </svg>
                  <span>Phỏng vấn đánh máy</span>
                </span>
                <span className="iv-mode-card-desc">
                  Trả lời qua khung chat có gợi ý, trích dẫn nguồn KB và kết hợp Live Coding IDE.
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={communicationMode === 'VOICE'}
                className={`iv-mode-card ${communicationMode === 'VOICE' ? 'is-active' : ''}`}
                onClick={() => setCommunicationMode('VOICE')}
              >
                <span className="iv-mode-card-head">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="22" />
                  </svg>
                  <span>Phỏng vấn bằng giọng nói</span>
                </span>
                <span className="iv-mode-card-desc">
                  Nhà tuyển dụng AI đọc câu hỏi bằng giọng nói, bạn trả lời qua micro trực tiếp.
                </span>
              </button>
            </div>
          </div>

          <div className="iv-voice-config-box">
            <span className="field-label">Người phỏng vấn & giọng nói</span>
            <div className="segmented-row" role="radiogroup" aria-label="Chọn người phỏng vấn">
              <button
                type="button"
                role="radio"
                aria-checked={interviewerPersona === 'RECRUITER_FEMALE'}
                className={`segmented-item ${interviewerPersona === 'RECRUITER_FEMALE' ? 'active' : ''}`}
                onClick={() => setInterviewerPersona('RECRUITER_FEMALE')}
              >
                Chị Minh Châu (HR Tech)
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={interviewerPersona === 'TECH_LEAD_MALE'}
                className={`segmented-item ${interviewerPersona === 'TECH_LEAD_MALE' ? 'active' : ''}`}
                onClick={() => setInterviewerPersona('TECH_LEAD_MALE')}
              >
                Anh Hoàng Nam (Tech Lead)
              </button>
            </div>

            <div className="iv-voice-config-row">
              <select
                className="studio-select"
                style={{ width: 'auto', minWidth: 140 }}
                aria-label="Ngôn ngữ phỏng vấn"
                value={interviewLanguage}
                onChange={(e) => setInterviewLanguage(e.target.value as InterviewLanguageCode)}
              >
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
              </select>

              {communicationMode === 'VOICE' && voice.ttsSupported && (
                <>
                  <select
                    className="studio-select"
                    style={{ width: 'auto', minWidth: 150 }}
                    aria-label="Tốc độ giọng nói"
                    value={voice.speechRate}
                    onChange={(e) => voice.setSpeechRate(Number(e.target.value))}
                  >
                    <option value={0.9}>Tốc độ 0.9x</option>
                    <option value={1}>Tốc độ 1.0x</option>
                    <option value={1.15}>Tốc độ 1.15x</option>
                    <option value={1.25}>Tốc độ 1.25x</option>
                  </select>

                  {voiceOptions.length > 0 && (
                    <select
                      className="studio-select"
                      style={{ flex: 1, minWidth: 180 }}
                      aria-label="Chọn giọng đọc trình duyệt"
                      value={voice.selectedVoiceUri}
                      onChange={(e) => voice.setSelectedVoiceUri(e.target.value)}
                    >
                      <option value="">Giọng tự động phù hợp</option>
                      {voiceOptions.slice(0, 12).map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    className="iv-chip-btn"
                    onClick={() => {
                      if (voice.isSpeaking) {
                        voice.stopSpeaking();
                        return;
                      }
                      const sample =
                        interviewLanguage === 'en'
                          ? `Hello, I am ${personaMeta.name}. Welcome to our interview today.`
                          : `Chào bạn, mình là ${personaMeta.name}. Rất vui được phỏng vấn bạn hôm nay.`;
                      void voice.speak(sample);
                    }}
                  >
                    {voice.isSpeaking ? 'Dừng nghe thử' : 'Nghe thử giọng'}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="ai-track-select" className="field-label">
              Chuyên đề Knowledge Base
            </label>
            <select
              id="ai-track-select"
              className="studio-select"
              value={selectedTrack}
              onChange={(e) => setSelectedTrack(e.target.value)}
            >
              {tracks.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <span className="field-label">Cấp độ mục tiêu</span>
            <div className="segmented-row" role="radiogroup" aria-label="Cấp độ phỏng vấn">
              {LEVEL_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={level === item}
                  className={`segmented-item ${level === item ? 'active' : ''}`}
                  onClick={() => setLevel(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <span className="field-label">Ngôn ngữ lập trình (Web IDE & Judge0)</span>
            <div className="segmented-row" role="radiogroup" aria-label="Ngôn ngữ lập trình phỏng vấn">
              {PROG_LANGUAGE_OPTIONS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={programmingLanguage === item.value}
                  className={`segmented-item ${programmingLanguage === item.value ? 'active' : ''}`}
                  onClick={() => {
                    setProgrammingLanguage(item.value);
                    onChangeLanguage?.(item.judge0Id);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <span className="field-label">Trọng tâm câu hỏi</span>
            <div className="segmented-row" role="radiogroup" aria-label="Trọng tâm phỏng vấn">
              {MODE_OPTIONS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={mode === item.value}
                  className={`segmented-item ${mode === item.value ? 'active' : ''}`}
                  onClick={() => setMode(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="iv-flow-preview" aria-label="Quy trình phỏng vấn tự nhiên">
            {FLOW_STEPS.map((step) => (
              <span key={step.id} className="iv-flow-chip">
                {step.short}
              </span>
            ))}
          </div>

          <button type="button" className="btn-primary-cobalt" onClick={() => void handleStartFreeInterview()}>
            {communicationMode === 'VOICE'
              ? 'Bắt đầu phỏng vấn bằng giọng nói'
              : 'Bắt đầu phỏng vấn đánh máy'}
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'scorecard' && scorecard) {
    const canOptInApply =
      activePack &&
      activePack.visibility === 'PUBLIC_CHALLENGE' &&
      scorecard.overallScore >= activePack.passingScore;

    return (
      <div className="panel-body-scroll">
        <div className="scorecard-view">
          <div className="scorecard-summary-row">
            <div>
              <h2 className="panel-heading">Bảng điểm Rubric</h2>
              <p className="panel-lead">
                {activePack ? activePack.title : `Chuyên đề ${selectedTrack}`} ({level})
              </p>
            </div>
            <div className="scorecard-total-block">
              <span className="scorecard-number">{scorecard.overallScore}/100</span>
              <span className="scorecard-rec">{scorecard.recommendation}</span>
            </div>
          </div>

          <div className="hairline-list">
            {scorecard.rubric.map((item) => (
              <div key={item.name} className="rubric-row">
                <div className="rubric-row-head">
                  <span>{item.name}</span>
                  <span className="tabular-val">
                    {item.score}/{item.maxScore}
                  </span>
                </div>
                <div className="rubric-bar-track">
                  <div
                    className="rubric-bar-fill"
                    style={{ width: `${(item.score / item.maxScore) * 100}%` }}
                  />
                </div>
                <p className="rubric-comment">{item.comment}</p>
              </div>
            ))}
          </div>

          {careerFit && (
            <section className="iv-fit-section" aria-label="Đánh giá Level và độ phù hợp công ty">
              <div className="iv-fit-header">
                <div>
                  <h3 className="subheading">Đánh giá Level thực tế & Phù hợp công ty</h3>
                  <p className="rubric-comment">{careerFit.aiExplanation}</p>
                </div>
                <div className="iv-fit-badges">
                  <span className="iv-fit-level-pill">
                    Ước lượng: {careerFit.estimatedLevel} ({careerFit.levelConfidence}%)
                  </span>
                  <span className="iv-chip-btn is-active">{careerFit.targetComparison}</span>
                </div>
              </div>

              <div className="iv-privacy-note">{careerFit.privacyNote}</div>

              {careerFit.levelGaps.length > 0 && (
                <div className="hairline-list">
                  {careerFit.levelGaps.map((gap) => (
                    <div key={gap.skillArea} className="gap-row">
                      <div>
                        <div className="gap-title">
                          {gap.skillArea} ({gap.actualScore}/{gap.targetScore} điểm mục tiêu)
                        </div>
                        <div className="gap-advice">{gap.recommendation}</div>
                      </div>
                      <button
                        type="button"
                        className="btn-text-action"
                        onClick={() => onOpenKbLesson(gap.lessonSlug)}
                      >
                        Ôn ngay
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {!careerFit.companyFitHidden && careerFit.archetypeFits.length > 0 && (
                <>
                  <h4 className="subheading">Phù hợp theo nhóm mô hình công ty</h4>
                  <div className="iv-fit-grid">
                    {careerFit.archetypeFits.map((arc) => (
                      <div key={arc.id} className="iv-fit-card">
                        <div className="iv-fit-card-top">
                          <span>{arc.name}</span>
                          <span
                            className={`iv-fit-score ${
                              arc.fitScore >= 80 ? '' : arc.fitScore >= 65 ? 'is-mid' : 'is-low'
                            }`}
                          >
                            {arc.fitScore}%
                          </span>
                        </div>
                        <span className="iv-fit-reason">{arc.tier} · {arc.reason}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {!careerFit.companyFitHidden && careerFit.companyFits.length > 0 && (
                <>
                  <h4 className="subheading">Gợi ý vị trí công khai phù hợp</h4>
                  <div className="iv-fit-grid">
                    {careerFit.companyFits.slice(0, 4).map((comp) => (
                      <div key={comp.profileId} className="iv-fit-card">
                        <div className="iv-fit-card-top">
                          <span>{comp.companyName}</span>
                          <span
                            className={`iv-fit-score ${
                              comp.fitScore >= 80 ? '' : comp.fitScore >= 65 ? 'is-mid' : 'is-low'
                            }`}
                          >
                            {comp.fitScore}%
                          </span>
                        </div>
                        <span className="iv-fit-reason">
                          {comp.positionTitle} ({comp.targetLevel}) · {comp.tier}
                        </span>
                        {comp.linkedChallengeBankId && onOpenChallengeBank && (
                          <button
                            type="button"
                            className="btn-text-action"
                            style={{ alignSelf: 'flex-start', paddingLeft: 0 }}
                            onClick={() => onOpenChallengeBank(comp.linkedChallengeBankId!)}
                          >
                            Làm thử đề công khai →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}

              {onOpenCourses && (
                <div>
                  <button type="button" className="btn-text-action" onClick={onOpenCourses}>
                    Xem các khóa ôn bù đắp lỗ hổng →
                  </button>
                </div>
              )}
            </section>
          )}

          {questionAnalyses.length > 0 && (
            <div className="section-block">
              <h3 className="subheading">Phân tích từng câu trả lời</h3>
              <div className="iv-qa-analysis-list">
                {questionAnalyses.map((qa) => (
                  <div key={qa.turnNumber} className="iv-qa-analysis-card">
                    <div className="iv-qa-analysis-head">
                      <span>Lượt {qa.turnNumber} · {getPhaseLabel(qa.phase as InterviewPhaseId)}</span>
                      <span className="tabular-val">{qa.score}/{qa.maxScore} điểm</span>
                    </div>
                    <div className="iv-qa-analysis-text"><strong>Câu hỏi:</strong> {qa.questionPrompt}</div>
                    <div className="iv-qa-analysis-text"><strong>Trả lời:</strong> {qa.candidateSummary}</div>
                    <div className="iv-qa-analysis-text"><strong>Điểm mạnh:</strong> {qa.strength}</div>
                    <div className="iv-qa-analysis-text"><strong>Cần cải thiện:</strong> {qa.improvement}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="section-block">
            <h3 className="subheading">Kiến thức cần ôn lại (Knowledge Gaps)</h3>
            <div className="hairline-list">
              {scorecard.knowledgeGaps.map((gap) => (
                <div key={gap.topic} className="gap-row">
                  <div>
                    <div className="gap-title">{gap.topic}</div>
                    <div className="gap-advice">{gap.advice}</div>
                  </div>
                  <button
                    type="button"
                    className="btn-text-action"
                    onClick={() => onOpenKbLesson(gap.lessonSlug)}
                  >
                    Mở bài KB
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="scorecard-actions">
            <button
              type="button"
              className="btn-secondary-surface"
              disabled={flashcardsSynced || syncingFlashcards}
              onClick={() => {
                setSyncingFlashcards(true);
                void (async () => {
                  try {
                    if (sessionId) {
                      await apiClient.syncInterviewFlashcards(sessionId);
                      onInterviewCompleted?.();
                    } else {
                      onAddFlashcards(scorecard.weakFlashcards);
                    }
                    setFlashcardsSynced(true);
                  } finally {
                    setSyncingFlashcards(false);
                  }
                })();
              }}
            >
              {flashcardsSynced
                ? 'Đã thêm thẻ vào SM-2 Flashcards'
                : syncingFlashcards
                  ? 'Đang lưu thẻ...'
                  : 'Thêm câu yếu vào Flashcards SM-2'}
            </button>

            {canOptInApply && (
              <button
                type="button"
                className="btn-primary-cobalt"
                disabled={appliedCompany}
                onClick={() => {
                  onApplyToCompany(activePack, scorecard, tabSwitches);
                  setAppliedCompany(true);
                }}
              >
                {appliedCompany
                  ? `Đã nộp kết quả cho ${activePack.organization}`
                  : `Nộp kết quả cho ${activePack.organization}`}
              </button>
            )}

            <button
              type="button"
              className="btn-text-action"
              onClick={() => {
                onClearActivePack();
                setStage('setup');
              }}
            >
              Tạo phiên phỏng vấn mới
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="interview-active-wrap">
      <div className="interview-context-bar">
        <div className="interview-context-title">
          {activePack ? activePack.title : `Phỏng vấn AI (${level})`}
        </div>
        <div className="interview-context-meta">
          <button
            type="button"
            className={`iv-chip-btn ${communicationMode === 'VOICE' ? 'is-active' : ''}`}
            onClick={() => {
              const next: InterviewCommunicationMode =
                communicationMode === 'VOICE' ? 'TYPING' : 'VOICE';
              setCommunicationMode(next);
              if (next === 'TYPING') {
                voice.stopSpeaking();
                voice.stopListening();
              }
            }}
          >
            {communicationMode === 'VOICE' ? 'Đang bật Giọng nói' : 'Chế độ Đánh máy'}
          </button>
          <span>Còn lại: {mins}:{secs}</span>
          <span>Độ khó: {difficultyLevel}/5</span>
          {activePack?.visibility === 'PRIVATE_INVITE' && (
            <span>Chuyển tab: {tabSwitches}</span>
          )}
        </div>
      </div>

      <div className="iv-phase-stepper" aria-label="Tiến trình buổi phỏng vấn">
        {FLOW_STEPS.map((step, idx) => (
          <span
            key={step.id}
            className={`iv-phase-step ${
              idx < activeFlowIndex ? 'is-done' : idx === activeFlowIndex ? 'is-current' : ''
            }`}
          >
            {idx < activeFlowIndex ? '✓ ' : ''}
            {step.short}
          </span>
        ))}
      </div>

      {communicationMode === 'VOICE' && (
        <div className="iv-voice-stage">
          <div className="iv-recruiter-info">
            <span
              className={`iv-recruiter-avatar ${personaMeta.isMale ? 'is-male' : ''} ${
                voice.isSpeaking ? 'is-speaking' : ''
              }`}
              aria-hidden="true"
            >
              {personaMeta.initials}
            </span>
            <div>
              <div className="iv-recruiter-name">
                {personaMeta.name} ({personaMeta.title})
              </div>
              <div
                className={`iv-recruiter-status ${
                  voice.isSpeaking ? 'is-speaking' : voice.isListening ? 'is-listening' : ''
                }`}
              >
                {(voice.isSpeaking || voice.isListening) && (
                  <span className="iv-wave-bars" aria-hidden="true">
                    <span className="iv-wave-bar" />
                    <span className="iv-wave-bar" />
                    <span className="iv-wave-bar" />
                  </span>
                )}
                <span>
                  {voice.isSpeaking
                    ? 'Nhà tuyển dụng đang nói...'
                    : voice.isListening
                      ? 'Đang lắng nghe bạn trả lời...'
                      : 'Sẵn sàng đối thoại bằng giọng nói'}
                </span>
              </div>
            </div>
          </div>

          <div className="iv-voice-controls">
            <button
              type="button"
              className="iv-chip-btn"
              disabled={!lastAssistantMessage}
              onClick={() => {
                if (voice.isSpeaking) {
                  voice.stopSpeaking();
                } else if (lastAssistantMessage) {
                  void voice.speak(lastAssistantMessage.content, lastAssistantMessage.id);
                }
              }}
            >
              {voice.isSpeaking ? 'Dừng đọc' : 'Nghe lại câu hỏi'}
            </button>
            <button
              type="button"
              className={`iv-chip-btn ${voice.autoSpeak ? 'is-active' : ''}`}
              onClick={() => voice.setAutoSpeak((v) => !v)}
            >
              {voice.autoSpeak ? 'Tự đọc: Bật' : 'Tự đọc: Tắt'}
            </button>
            <select
              className="studio-select"
              style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8125rem' }}
              aria-label="Tốc độ giọng nhà tuyển dụng"
              value={voice.speechRate}
              onChange={(e) => voice.setSpeechRate(Number(e.target.value))}
            >
              <option value={0.9}>0.9x</option>
              <option value={1}>1.0x</option>
              <option value={1.15}>1.15x</option>
              <option value={1.25}>1.25x</option>
            </select>
          </div>
        </div>
      )}

      <div className="interview-chat-scroll">
        {messages.map((msg) => (
          <div key={msg.id} className={`chat-turn chat-${msg.role}`}>
            <div className="iv-msg-meta-row">
              <div className="chat-role-label">
                {msg.role === 'assistant'
                  ? personaMeta.name
                  : msg.role === 'tool'
                    ? 'Sandbox & Judge0 Tool'
                    : 'Bạn'}
              </div>
              {msg.phase && <span className="iv-msg-phase-tag">{getPhaseLabel(msg.phase)}</span>}
            </div>
            <div className="chat-content">{msg.content}</div>
            <div className="iv-msg-actions">
              {msg.citationSlug && msg.citationLabel && (
                <button
                  type="button"
                  className="chat-citation-link"
                  onClick={() => onOpenKbLesson(msg.citationSlug!)}
                >
                  Nguồn KB: {msg.citationLabel}
                </button>
              )}
              {msg.role === 'assistant' && voice.ttsSupported && (
                <button
                  type="button"
                  className="btn-text-action"
                  onClick={() => {
                    if (voice.speakingMessageId === msg.id && voice.isSpeaking) {
                      voice.stopSpeaking();
                    } else {
                      void voice.speak(msg.content, msg.id);
                    }
                  }}
                >
                  {voice.speakingMessageId === msg.id && voice.isSpeaking ? 'Dừng đọc' : 'Nghe lại'}
                </button>
              )}
            </div>
          </div>
        ))}

        {isStreaming && (
          <div className="chat-turn chat-assistant">
            <div className="chat-role-label">{personaMeta.name}</div>
            <div className="chat-content">{streamingText || 'Đang lắng nghe và phân tích câu trả lời...'}</div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="interview-composer-area">
        <div className="interview-tool-bar">
          <button
            type="button"
            className="btn-text-action"
            disabled={isStreaming}
            onClick={() => void handleAskHint()}
          >
            Xin gợi ý
          </button>
          <button
            type="button"
            className="btn-text-action"
            disabled={isStreaming || currentPhase === 'WRAP_UP_SCORECARD'}
            onClick={() => void handleAdvancePhase()}
          >
            Chuyển bước tiếp
          </button>
          <button
            type="button"
            className="btn-secondary-surface"
            disabled={isStreaming || toolStepsUsed >= 5}
            onClick={() => void handleAiReviewIdeCode()}
          >
            Nhờ AI chấm code IDE ({toolStepsUsed}/5)
          </button>
          <button type="button" className="btn-danger-subtle" onClick={() => void handleFinishSession()}>
            Kết thúc và chấm điểm
          </button>
        </div>

        {voice.voiceError && <div className="iv-voice-error">{voice.voiceError}</div>}

        {communicationMode === 'VOICE' && (
          <>
            <div className="iv-mic-row">
              <button
                type="button"
                className={`iv-mic-btn ${voice.isListening ? 'is-recording' : ''}`}
                disabled={isStreaming || voice.isTranscribing}
                onClick={handleToggleMic}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" y1="19" x2="12" y2="22" />
                </svg>
                <span>
                  {voice.isTranscribing
                    ? 'Đang chuyển thành chữ...'
                    : voice.isListening
                      ? 'Dừng & Chuyển chữ'
                      : 'Bấm để nói'}
                </span>
              </button>

              <button
                type="button"
                className={`iv-chip-btn ${voice.sttEngine === 'WHISPER_VAD' ? 'is-active' : ''}`}
                onClick={() =>
                  voice.setSttEngine((curr) =>
                    curr === 'WHISPER_VAD' ? 'BROWSER_FALLBACK' : 'WHISPER_VAD'
                  )
                }
              >
                {voice.sttEngine === 'WHISPER_VAD' ? 'STT: Faster-Whisper' : 'STT: Trình duyệt'}
              </button>

              {voice.sttEngine === 'WHISPER_VAD' && (
                <button
                  type="button"
                  className={`iv-chip-btn ${voice.vadAutoStop ? 'is-active' : ''}`}
                  onClick={() => voice.setVadAutoStop((v) => !v)}
                >
                  {voice.vadAutoStop ? 'Tự dừng VAD: Bật' : 'Tự dừng VAD: Tắt'}
                </button>
              )}

              <button
                type="button"
                className={`iv-chip-btn ${autoSendAfterStop ? 'is-active' : ''}`}
                onClick={() => setAutoSendAfterStop((v) => !v)}
              >
                {autoSendAfterStop ? 'Tự gửi: Bật' : 'Tự gửi: Tắt'}
              </button>

              {voice.lastSttLatencyMs !== null && voice.lastSttEngine && (
                <span className="iv-msg-phase-tag">
                  {voice.lastSttEngine} · {voice.lastSttLatencyMs}ms
                </span>
              )}

              {!voice.sttSupported && (
                <span className="iv-msg-phase-tag">
                  Trình duyệt chưa hỗ trợ micro tự động; bạn vẫn nghe được giọng nhà tuyển dụng và gõ câu trả lời bên dưới.
                </span>
              )}
            </div>

            {voice.isListening && (
              <div className="iv-interim-box">
                <div className="iv-mic-meter-row">
                  <span>{voice.interimTranscript || 'Đang thu âm... Hãy nói câu trả lời của bạn.'}</span>
                  {voice.sttEngine === 'WHISPER_VAD' && (
                    <div className="iv-mic-meter-track" aria-hidden="true">
                      <div className="iv-mic-meter-fill" style={{ width: `${voice.micLevel}%` }} />
                    </div>
                  )}
                </div>
              </div>
            )}

            {voice.isTranscribing && (
              <div className="iv-interim-box">
                Đang chuyển giọng nói sang văn bản bằng Faster-Whisper cục bộ...
              </div>
            )}
          </>
        )}

        <form className="interview-input-form" onSubmit={handleSendAnswer}>
          <textarea
            className="interview-textarea"
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              communicationMode === 'VOICE'
                ? 'Nội dung bạn nói sẽ hiện ở đây (bạn có thể chỉnh sửa trước khi gửi)...'
                : 'Nhập câu trả lời hoặc giải thích kiến trúc của bạn...'
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendAnswer(e);
              }
            }}
          />
          <button
            type="submit"
            className="btn-primary-cobalt"
            disabled={!draft.trim() || isStreaming}
          >
            Gửi trả lời
          </button>
        </form>
      </div>
    </div>
  );
}
