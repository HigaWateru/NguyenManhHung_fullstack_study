import { useCallback, useState } from 'react';
import {
  LAB_CHECK_RULES,
  type TerminalLogLine,
  type TerminalTabKind,
} from '../components/ide/types';
import {
  simulateJudge0Run,
  type CourseStepNode,
  type Judge0RunReport,
  type QuestionBankPack,
} from '../data/demoData';
import { apiClient } from '../services/apiClient';
import type { LessonDetailDto, SandboxSessionDto, SubmissionResultDto } from '../types/api';

export interface IdeRunContext {
  lessonSlug: string;
  activeStep?: CourseStepNode;
  activeChecks: string[];
  isStudyView: boolean;
  onAutoCompleteStep?: (stepKey: string) => void;
}

export function useIdeWorkspace() {
  const [sandbox, setSandbox] = useState<SandboxSessionDto | null>(null);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState<string>('');
  const [saveIndicator, setSaveIndicator] = useState<string>('Đã đồng bộ');
  const [passStates, setPassStates] = useState<Array<boolean | null>>([]);
  const [currentScore, setCurrentScore] = useState<number | null>(null);
  const [judge0LanguageId, setJudge0LanguageId] = useState<number>(91);
  const [customStdin, setCustomStdin] = useState<string>('');
  const [lastJudge0Report, setLastJudge0Report] = useState<Judge0RunReport | null>(null);
  const [submission, setSubmission] = useState<SubmissionResultDto | null>(null);
  const [terminalTab, setTerminalTab] = useState<TerminalTabKind>('pty');
  const [terminalLogs, setTerminalLogs] = useState<TerminalLogLine[]>([]);

  const appendTerminal = useCallback((type: TerminalLogLine['type'], text: string) => {
    setTerminalLogs((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, type, text }]);
  }, []);

  const initializeForLesson = useCallback(
    async (
      loadedLesson: LessonDetailDto,
      overrides?: {
        starterFilesOverride?: Record<string, string>;
        judge0LangIdOverride?: number;
        checklistOverride?: string[];
      }
    ) => {
      const effectiveStarterFiles = overrides?.starterFilesOverride || loadedLesson.starterFiles;
      const effectiveLangId =
        overrides?.judge0LangIdOverride ?? (loadedLesson.labEnvironment === 'node-ts' ? 94 : 91);
      const rules = LAB_CHECK_RULES[loadedLesson.slug];
      const checkLen =
        overrides?.checklistOverride?.length ?? rules?.length ?? loadedLesson.labChecklist.length;

      setSubmission(null);
      setCurrentScore(null);
      setLastJudge0Report(null);
      setPassStates(Array.from({ length: checkLen }, () => null));
      setSaveIndicator('Đã đồng bộ');
      setJudge0LanguageId(effectiveLangId);

      const sbx = await apiClient.createSandbox(
        loadedLesson.slug,
        loadedLesson.labEnvironment,
        effectiveStarterFiles
      );
      setSandbox(sbx);
      setFiles(sbx.files);
      const firstFile = Object.keys(sbx.files)[0] || 'Main.java';
      setActiveFile(firstFile);

      const defaultTestCmd =
        loadedLesson.labEnvironment === 'node-ts' ? 'npm test' : './gradlew test';
      setTerminalLogs([
        {
          id: 'init-1',
          type: 'system',
          text: `Kết nối Sandbox [${loadedLesson.slug}] (${
            loadedLesson.labEnvironment === 'node-ts'
              ? 'TypeScript 5.6 / Judge0 CE'
              : 'Java 21 / Judge0 CE'
          }).`,
        },
        {
          id: 'init-2',
          type: 'system',
          text: `Thư mục: ${sbx.workingDirectory} | Nhấn "Chạy Judge0" hoặc gõ "${defaultTestCmd}".`,
        },
      ]);
    },
    []
  );

  const loadQuestionPack = useCallback((pack: QuestionBankPack) => {
    setFiles(pack.starterFiles);
    const firstFile = Object.keys(pack.starterFiles)[0] || 'Main.java';
    setActiveFile(firstFile);
    setJudge0LanguageId(pack.judge0LanguageId);
    setLastJudge0Report(null);
    setSaveIndicator('Đã đồng bộ');
    setTerminalLogs([
      {
        id: `pack-${Date.now()}`,
        type: 'system',
        text: `Đã nạp đề "${pack.title}" (${pack.languageLabel}) vào Web IDE + Judge0 Sandbox.`,
      },
    ]);
  }, []);

  const updateActiveFileContent = useCallback(
    (nextCode: string) => {
      if (!activeFile) return;
      setFiles((prev) => ({
        ...prev,
        [activeFile]: nextCode,
      }));
      setSaveIndicator('Chưa lưu');
    },
    [activeFile]
  );

  const createFile = useCallback(
    (fileName: string) => {
      const trimmed = fileName.trim();
      if (!trimmed) return;
      setFiles((prev) => ({ ...prev, [trimmed]: `// File bổ sung: ${trimmed}\n` }));
      setActiveFile(trimmed);
      setSaveIndicator('Chưa lưu');
      appendTerminal('system', `[Workspace] Đã tạo file mới: ${trimmed}`);
    },
    [appendTerminal]
  );

  const saveCurrentFile = useCallback(async () => {
    if (!sandbox || !activeFile) return;
    const updated = await apiClient.saveSandboxFile(
      sandbox.sandboxId,
      activeFile,
      files[activeFile] || '',
      files
    );
    setFiles(updated);
    setSaveIndicator('Đã lưu (200 OK)');
    appendTerminal('system', `[PUT /sandboxes/${sandbox.sandboxId}/files] Đã lưu ${activeFile}`);
  }, [sandbox, activeFile, files, appendTerminal]);

  const runJudge0Execution = useCallback(
    (context: IdeRunContext): Judge0RunReport => {
      setTerminalTab('pty');
      appendTerminal('prompt', `$ judge0 submit ${activeFile} --lang="${judge0LanguageId}"`);

      const report = simulateJudge0Run(files, activeFile, judge0LanguageId, customStdin);
      setLastJudge0Report(report);

      if (report.statusId === 3) {
        appendTerminal('success', report.stdout);
      } else if (report.statusId === 6) {
        appendTerminal('error', `Compilation Error:\n${report.compileOutput}`);
      } else {
        appendTerminal('error', `${report.statusLabel}:\n${report.stdout}`);
      }

      const allCode = Object.values(files).join('\n');
      const customRules = LAB_CHECK_RULES[context.lessonSlug];
      const hasCustomExerciseOverride =
        context.activeStep?.kind === 'EXERCISE' &&
        Boolean(
          context.activeStep.exerciseItem?.checklist ||
            context.activeStep.exerciseItem?.starterFilesOverride ||
            context.activeStep.lessonItem.starterFilesOverride
        );

      if (hasCustomExerciseOverride && context.activeChecks.length > 0) {
        const ok = report.statusId === 3 && allCode.trim().length >= 30;
        const nextStates = context.activeChecks.map(() => ok);
        setPassStates(nextStates);
        const passedCount = nextStates.filter(Boolean).length;
        const score = Math.round((passedCount * 100) / context.activeChecks.length);
        setCurrentScore(score);

        setSubmission({
          submissionId: `sub-${Date.now()}`,
          sandboxId: sandbox?.sandboxId || 'local-sbx',
          lessonSlug: context.lessonSlug,
          allPassed: ok,
          score,
          testResults: context.activeChecks.map((label, idx) => ({
            name: label,
            passed: Boolean(nextStates[idx]),
            message: nextStates[idx]
              ? 'Đạt tiêu chí kiểm thử Judge0.'
              : 'Chưa hoàn thiện hoặc biên dịch chưa thành công.',
          })),
          terminalSummary: '',
          submittedAt: new Date().toISOString(),
        });

        if (context.isStudyView && ok && context.activeStep) {
          context.onAutoCompleteStep?.(context.activeStep.stepKey);
        }
      } else if (customRules && customRules.length > 0) {
        const nextStates = customRules.map((r) => r.test(allCode));
        setPassStates(nextStates);
        const passedCount = nextStates.filter(Boolean).length;
        const score = Math.round((passedCount * 100) / customRules.length);
        setCurrentScore(score);

        setSubmission({
          submissionId: `sub-${Date.now()}`,
          sandboxId: sandbox?.sandboxId || 'local-sbx',
          lessonSlug: context.lessonSlug,
          allPassed: passedCount === customRules.length && report.statusId === 3,
          score,
          testResults: customRules.map((c, idx) => ({
            name: c.label,
            passed: Boolean(nextStates[idx]),
            message: nextStates[idx]
              ? 'Đạt tiêu chí kiểm thử tự động.'
              : 'Chưa phát hiện cấu trúc yêu cầu trong mã nguồn hiện tại.',
          })),
          terminalSummary: '',
          submittedAt: new Date().toISOString(),
        });

        if (
          context.isStudyView &&
          report.statusId === 3 &&
          passedCount === customRules.length &&
          context.activeStep
        ) {
          context.onAutoCompleteStep?.(context.activeStep.stepKey);
        }
      }

      return report;
    },
    [activeFile, judge0LanguageId, files, customStdin, sandbox, appendTerminal]
  );

  const executeTerminalCommand = useCallback(
    async (
      rawCmd: string,
      context: IdeRunContext & { labEnvironment: string }
    ) => {
      if (!sandbox) return;
      const cmd = rawCmd.trim();
      if (!cmd) return;
      setTerminalTab('pty');

      if (cmd === 'clear') {
        setTerminalLogs([]);
        return;
      }
      if (
        cmd === 'run' ||
        cmd.includes('gradlew') ||
        cmd.includes('npm test') ||
        cmd === 'test'
      ) {
        runJudge0Execution(context);
        return;
      }

      appendTerminal('prompt', `${sandbox.workingDirectory} $ ${cmd}`);

      if (cmd === 'curl eureka') {
        appendTerminal(
          'success',
          [
            'GET http://localhost:8761/eureka/apps -> 200 OK',
            '  AUTH-SERVICE      [UP] (:8086)',
            '  CONTENT-SERVICE   [UP] (:8081)',
            '  SANDBOX-SERVICE   [UP] (:8082)',
            '  PROGRESS-SERVICE  [UP] (:8083)',
            '  MEDIA-SERVICE     [UP] (:8084)',
          ].join('\n')
        );
        return;
      }

      const res = await apiClient.runTerminalCommand(
        sandbox.sandboxId,
        cmd,
        context.lessonSlug,
        context.labEnvironment,
        files
      );
      if (res.output) {
        appendTerminal(res.exitCode === 0 ? 'output' : 'error', res.output);
      }
    },
    [sandbox, files, appendTerminal, runJudge0Execution]
  );

  return {
    sandbox,
    files,
    activeFile,
    setActiveFile,
    saveIndicator,
    passStates,
    currentScore,
    judge0LanguageId,
    setJudge0LanguageId,
    customStdin,
    setCustomStdin,
    lastJudge0Report,
    submission,
    terminalTab,
    setTerminalTab,
    terminalLogs,
    initializeForLesson,
    loadQuestionPack,
    updateActiveFileContent,
    createFile,
    saveCurrentFile,
    runJudge0Execution,
    executeTerminalCommand,
  };
}
