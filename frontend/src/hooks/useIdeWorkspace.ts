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
import type {
  BatchTestCaseInputDto,
  ExerciseVerificationRuleDto,
  Judge0BatchRunResponseDto,
  LessonDetailDto,
  SandboxExecutionHistoryDto,
  SandboxRuntimeStatusDto,
  SandboxSessionDto,
  SubmissionResultDto,
  TerminalCommandResponse,
} from '../types/api';
import { runLocalJsTsInWorker } from '../utils/localJsRunner';

export interface IdeRunContext {
  lessonSlug: string;
  activeStep?: CourseStepNode;
  activeChecks: string[];
  isStudyView: boolean;
  onAutoCompleteStep?: (stepKey: string) => void;
  onEnsureTerminalVisible?: () => void;
}

function isJsOrTsLanguage(langId: number): boolean {
  return langId === 93 || langId === 94 || langId === 63 || langId === 74;
}

export function useIdeWorkspace() {
  const [sandbox, setSandbox] = useState<SandboxSessionDto | null>(null);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [starterSnapshot, setStarterSnapshot] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState<string>('');
  const [saveIndicator, setSaveIndicator] = useState<string>('Đã đồng bộ');
  const [passStates, setPassStates] = useState<Array<boolean | null>>([]);
  const [currentScore, setCurrentScore] = useState<number | null>(null);
  const [judge0LanguageId, setJudge0LanguageId] = useState<number>(91);
  const [executionMode, setExecutionMode] = useState<'JUDGE0_EXECUTION' | 'DEVOPS_PTY_SANDBOX'>(
    'JUDGE0_EXECUTION'
  );
  const [customStdin, setCustomStdin] = useState<string>('');
  const [expectedOutput, setExpectedOutput] = useState<string>('');
  const [linuxQuickCommands, setLinuxQuickCommands] = useState<string[]>([]);
  const [lastJudge0Report, setLastJudge0Report] = useState<Judge0RunReport | null>(null);
  const [lastBatchReport, setLastBatchReport] = useState<Judge0BatchRunResponseDto | null>(null);
  const [submission, setSubmission] = useState<SubmissionResultDto | null>(null);
  const [executionHistory, setExecutionHistory] = useState<SandboxExecutionHistoryDto[]>([]);
  const [runtimeStatus, setRuntimeStatus] = useState<SandboxRuntimeStatusDto | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [terminalTab, setTerminalTab] = useState<TerminalTabKind>('pty');
  const [terminalLogs, setTerminalLogs] = useState<TerminalLogLine[]>([]);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);

  const appendTerminal = useCallback((type: TerminalLogLine['type'], text: string) => {
    setTerminalLogs((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, type, text }]);
  }, []);

  const printReportToTerminal = useCallback(
    (report: Judge0RunReport, sub: SubmissionResultDto | null) => {
      const engineTag = report.engineMode || 'JUDGE0';
      const header = `[${engineTag}] ${report.statusLabel} | Tests: ${report.passedCases}/${report.totalCases} | ${report.timeMs}ms | ${Math.round(report.memoryKb / 1024)}MB`;
      appendTerminal(report.statusId === 3 ? 'success' : 'error', header);

      if (report.compileOutput && report.compileOutput.trim()) {
        appendTerminal('error', `[COMPILE ERROR]\n${report.compileOutput.trim()}`);
      }
      if (report.stdout && report.stdout.trim()) {
        appendTerminal('output', `[STDOUT]\n${report.stdout.trim()}`);
      }
      if (report.stderr && report.stderr.trim()) {
        appendTerminal('error', `[STDERR]\n${report.stderr.trim()}`);
      }
      if (sub?.terminalSummary && sub.terminalSummary.trim()) {
        appendTerminal(sub.allPassed ? 'success' : 'output', sub.terminalSummary.trim());
      } else if (sub && sub.testResults.length > 0) {
        const lines = [
          ...sub.testResults.map(
            (tc) => `  ${tc.passed ? 'PASS' : 'FAIL'} ${tc.name} - ${tc.message}`
          ),
          `Score: ${sub.score}/100`,
        ];
        appendTerminal(sub.allPassed ? 'success' : 'error', lines.join('\n'));
      }
    },
    [appendTerminal]
  );

  const applySubmissionEvaluation = useCallback(
    (
      context: IdeRunContext,
      sub: SubmissionResultDto | null,
      report: Judge0RunReport | null
    ) => {
      if (report) {
        setLastJudge0Report(report);
      }
      if (!sub) return;

      setSubmission(sub);
      setCurrentScore(sub.score);
      if (sub.testResults && sub.testResults.length > 0) {
        setPassStates(sub.testResults.map((tr) => tr.passed));
      } else if (context.activeChecks.length > 0) {
        setPassStates(context.activeChecks.map(() => sub.allPassed));
      }

      if (context.isStudyView && sub.allPassed && context.activeStep) {
        context.onAutoCompleteStep?.(context.activeStep.stepKey);
      }
    },
    []
  );

  const initializeForLesson = useCallback(
    async (
      loadedLesson: LessonDetailDto,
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
      const firstDbEx = loadedLesson.exercises?.[0];
      const effectiveStarterFiles =
        overrides?.starterFilesOverride ||
        firstDbEx?.starterFiles ||
        loadedLesson.starterFiles;
      const resolvedExecMode =
        overrides?.executionMode === 'DEVOPS_PTY_SANDBOX' ||
        firstDbEx?.executionMode === 'DEVOPS_PTY_SANDBOX' ||
        loadedLesson.labEnvironment === 'linux-devops'
          ? 'DEVOPS_PTY_SANDBOX'
          : 'JUDGE0_EXECUTION';
      const effectiveLangId =
        overrides?.judge0LangIdOverride ??
        firstDbEx?.judge0LanguageId ??
        (loadedLesson.labEnvironment === 'node-ts'
          ? 94
          : loadedLesson.labEnvironment === 'linux-devops'
            ? 46
            : 91);

      const rules = LAB_CHECK_RULES[loadedLesson.slug];
      const checkLen =
        overrides?.checklistOverride?.length ??
        firstDbEx?.checklist?.length ??
        rules?.length ??
        loadedLesson.labChecklist.length;

      const resolvedCommands =
        overrides?.linuxCommandsOverride ||
        firstDbEx?.linuxCommands ||
        (resolvedExecMode === 'DEVOPS_PTY_SANDBOX'
          ? ['hadolint Dockerfile', 'nginx -t', 'actionlint .github/workflows/ci.yml', 'verify', 'ls -la']
          : ['judge0 run', effectiveLangId === 94 || effectiveLangId === 93 ? 'npm test' : './gradlew test', 'ls -la', 'git status']);

      setSubmission(null);
      setCurrentScore(null);
      setLastJudge0Report(null);
      setLastBatchReport(null);
      setPassStates(Array.from({ length: checkLen }, () => null));
      setSaveIndicator('Đã đồng bộ');
      setJudge0LanguageId(effectiveLangId);
      setExecutionMode(resolvedExecMode);
      setCustomStdin(overrides?.sampleStdinOverride ?? firstDbEx?.sampleStdin ?? '');
      setExpectedOutput(overrides?.expectedOutputOverride ?? firstDbEx?.expectedOutput ?? '');
      setLinuxQuickCommands(resolvedCommands);
      setStarterSnapshot({ ...effectiveStarterFiles });
      setFiles({ ...effectiveStarterFiles });
      const starterFirst = Object.keys(effectiveStarterFiles)[0] || 'Main.java';
      setActiveFile(starterFirst);
      setTerminalTab('pty');

      const [sbx, rtStatus] = await Promise.all([
        apiClient.createSandbox(
          loadedLesson.slug,
          loadedLesson.labEnvironment,
          effectiveStarterFiles,
          overrides?.exerciseId || firstDbEx?.id,
          resolvedExecMode
        ),
        apiClient.fetchSandboxRuntimeStatus(),
      ]);

      setRuntimeStatus(rtStatus);
      setSandbox(sbx);
      setFiles(sbx.files);
      const firstFile = Object.keys(sbx.files)[0] || 'Main.java';
      setActiveFile(firstFile);

      const history = await apiClient.fetchSandboxExecutions(sbx.sandboxId);
      setExecutionHistory(history);

      const primaryCmd =
        resolvedCommands[0] || (resolvedExecMode === 'DEVOPS_PTY_SANDBOX' ? 'verify' : 'judge0 run');
      setTerminalLogs([
        {
          id: 'init-1',
          type: 'system',
          text: `Đã khởi tạo Sandbox [${loadedLesson.slug}] (${
            resolvedExecMode === 'DEVOPS_PTY_SANDBOX'
              ? 'Linux DevOps Terminal + Linter'
              : rtStatus.judge0Reachable
                ? 'Judge0 CE Live + Linux Terminal'
                : 'Judge0 Evaluator + Linux Terminal'
          }).`,
        },
        {
          id: 'init-2',
          type: 'system',
          text: `Thư mục: ${sbx.workingDirectory} | Gõ "help" hoặc nhấn "${primaryCmd}" / "Chạy Judge0" để xem kết quả.`,
        },
      ]);
    },
    []
  );

  const loadQuestionPack = useCallback((pack: QuestionBankPack) => {
    const firstFile = Object.keys(pack.starterFiles)[0] || 'Main.java';
    const localSession: SandboxSessionDto = {
      sandboxId: `sbx-${pack.id}`,
      lessonSlug: pack.id,
      exerciseId: pack.id,
      environment: pack.judge0LanguageId === 94 || pack.judge0LanguageId === 93 ? 'node-ts' : 'java-gradle',
      executionMode: 'JUDGE0_EXECUTION',
      status: 'RUNNING',
      workingDirectory: `/workspace/${pack.id}`,
      files: { ...pack.starterFiles },
      createdAt: new Date().toISOString(),
    };
    setSandbox(localSession);
    setFiles({ ...pack.starterFiles });
    setStarterSnapshot({ ...pack.starterFiles });
    setActiveFile(firstFile);
    setJudge0LanguageId(pack.judge0LanguageId);
    setExecutionMode('JUDGE0_EXECUTION');
    setLastJudge0Report(null);
    setSubmission(null);
    setSaveIndicator('Đã đồng bộ');
    setLinuxQuickCommands(['judge0 run', 'ls -la', 'git status']);
    setTerminalTab('pty');
    setTerminalLogs([
      {
        id: `pack-${Date.now()}`,
        type: 'system',
        text: `Đã nạp đề "${pack.title}" (${pack.languageLabel}) vào Web IDE + Judge0 + Linux Terminal.`,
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
      appendTerminal('system', `[Workspace] Đã tạo tệp mới: ${trimmed}`);
    },
    [appendTerminal]
  );

  const deleteFile = useCallback(
    async (filePath: string) => {
      const keys = Object.keys(files);
      if (keys.length <= 1 || !files[filePath]) {
        appendTerminal('system', '[Workspace] Không thể xóa tệp cuối cùng trong workspace.');
        return;
      }
      const sbxId = sandbox?.sandboxId || 'sbx-local-dev';
      const updated = await apiClient.deleteSandboxFile(sbxId, filePath, files);
      setFiles(updated);
      if (activeFile === filePath) {
        const nextActive = Object.keys(updated)[0] || '';
        setActiveFile(nextActive);
      }
      setSaveIndicator('Đã đồng bộ');
      appendTerminal('system', `[DELETE /sandboxes/${sbxId}/files] Đã xóa ${filePath}`);
    },
    [files, activeFile, sandbox, appendTerminal]
  );

  const runBatchTests = useCallback(
    async (testCases: BatchTestCaseInputDto[], context: IdeRunContext) => {
      if (testCases.length === 0) return;
      context.onEnsureTerminalVisible?.();
      setIsRunning(true);
      const sbxId = sandbox?.sandboxId || 'sbx-local-dev';
      appendTerminal(
        'prompt',
        `learner@sandbox:${sandbox?.workingDirectory || `/workspace/${context.lessonSlug}`} $ judge0 batch --cases=${testCases.length}`
      );
      try {
        const res = await apiClient.runJudge0Batch(sbxId, {
          exerciseId: context.activeStep?.exerciseItem?.id,
          activeFile,
          languageId: judge0LanguageId,
          files,
          testCases,
        });
        if (!res) {
          appendTerminal('error', '[BATCH] Không kết nối được Backend để chạy Batch Test.');
          return;
        }
        setLastBatchReport(res);
        setCurrentScore(res.score);
        const lines = [
          `[${res.engineMode}] Batch ${res.passedCases}/${res.totalCases} test cases (Score: ${res.score}/100)`,
          ...res.cases.map(
            (tc) =>
              `  ${tc.passed ? 'PASS' : 'FAIL'} ${tc.name} (${tc.timeMs}ms) -> stdout: ${tc.stdout || '(empty)'}${tc.expectedOutput ? ` | expected: ${tc.expectedOutput}` : ''}`
          ),
        ];
        appendTerminal(res.passedCases === res.totalCases ? 'success' : 'error', lines.join('\n'));
        if (sandbox) {
          const refreshedHistory = await apiClient.fetchSandboxExecutions(sandbox.sandboxId);
          setExecutionHistory(refreshedHistory);
        }
      } finally {
        setIsRunning(false);
      }
    },
    [sandbox, activeFile, judge0LanguageId, files, appendTerminal]
  );

  const saveCurrentFile = useCallback(async () => {
    if (!activeFile) return;
    const sbxId = sandbox?.sandboxId || 'sbx-local-dev';
    const updated = await apiClient.saveSandboxFile(sbxId, activeFile, files[activeFile] || '', files);
    setFiles(updated);
    setSaveIndicator('Đã lưu (200 OK)');
    appendTerminal('system', `[PUT /sandboxes/${sbxId}/files] Đã lưu ${activeFile}`);
  }, [sandbox, activeFile, files, appendTerminal]);

  const resetStarterFiles = useCallback(async () => {
    if (Object.keys(starterSnapshot).length === 0) return;
    setFiles({ ...starterSnapshot });
    const firstFile = Object.keys(starterSnapshot)[0] || activeFile;
    setActiveFile(firstFile);
    setSaveIndicator('Đã khôi phục mẫu');
    appendTerminal('system', '[Workspace] Đã khôi phục mã nguồn mẫu ban đầu cho bài tập.');
  }, [starterSnapshot, activeFile, appendTerminal]);

  const runJudge0Execution = useCallback(
    async (
      context: IdeRunContext & {
        labEnvironment?: string;
        verificationRules?: ExerciseVerificationRuleDto[];
        expectedOutput?: string;
      }
    ): Promise<Judge0RunReport> => {
      context.onEnsureTerminalVisible?.();
      setTerminalTab('pty');
      const sbxId = sandbox?.sandboxId || 'sbx-local-dev';
      const workDir = sandbox?.workingDirectory || `/workspace/${context.lessonSlug}`;
      appendTerminal(
        'prompt',
        `learner@sandbox:${workDir} $ judge0 submit ${activeFile || 'Main'} --lang="${judge0LanguageId}"`
      );
      setIsRunning(true);

      try {
        const verificationRules =
          context.verificationRules || context.activeStep?.exerciseItem?.verificationRules;
        const targetExpected =
          context.expectedOutput ??
          context.activeStep?.exerciseItem?.expectedOutput ??
          expectedOutput;

        if (sandbox) {
          const liveRes = await apiClient.runJudge0Exercise(sandbox.sandboxId, {
            exerciseId: context.activeStep?.exerciseItem?.id,
            activeFile,
            languageId: judge0LanguageId,
            stdin: customStdin,
            files,
            checklist: context.activeChecks,
            verificationRules,
            expectedOutput: targetExpected,
          });

          if (liveRes) {
            let report: Judge0RunReport = {
              statusId: liveRes.statusId,
              statusLabel: liveRes.statusLabel,
              engineMode: liveRes.engineMode,
              timeMs: liveRes.timeMs,
              memoryKb: liveRes.memoryKb,
              stdout: liveRes.stdout,
              stderr: liveRes.stderr,
              compileOutput: liveRes.compileOutput,
              passedCases: liveRes.passedCases,
              totalCases: liveRes.totalCases,
            };

            if (
              liveRes.engineMode === 'JUDGE0_FALLBACK' &&
              isJsOrTsLanguage(judge0LanguageId)
            ) {
              const workerRes = await runLocalJsTsInWorker(files[activeFile] || '', activeFile);
              if (workerRes.executed) {
                if (workerRes.stderr) {
                  report = {
                    ...report,
                    statusId: 11,
                    statusLabel: 'Runtime Error',
                    engineMode: 'WEB_WORKER_JS',
                    timeMs: workerRes.timeMs,
                    stdout: workerRes.stdout || report.stdout,
                    stderr: workerRes.stderr,
                  };
                } else if (workerRes.stdout) {
                  report = {
                    ...report,
                    engineMode: 'WEB_WORKER_JS',
                    timeMs: workerRes.timeMs,
                    stdout: workerRes.stdout,
                  };
                }
              }
            }

            printReportToTerminal(report, liveRes.submission);
            applySubmissionEvaluation(context, liveRes.submission, report);
            const refreshedHistory = await apiClient.fetchSandboxExecutions(sandbox.sandboxId);
            setExecutionHistory(refreshedHistory);
            return report;
          }
        }

        // Offline / Local fallback
        let report = simulateJudge0Run(files, activeFile, judge0LanguageId, customStdin);
        if (isJsOrTsLanguage(judge0LanguageId)) {
          const workerRes = await runLocalJsTsInWorker(files[activeFile] || '', activeFile);
          if (workerRes.executed) {
            if (workerRes.stderr) {
              report = {
                ...report,
                statusId: 11,
                statusLabel: 'Runtime Error',
                engineMode: 'WEB_WORKER_JS',
                timeMs: workerRes.timeMs,
                stdout: workerRes.stdout,
                stderr: workerRes.stderr,
              };
            } else {
              report = {
                ...report,
                engineMode: 'WEB_WORKER_JS',
                timeMs: workerRes.timeMs,
                stdout: workerRes.stdout || report.stdout,
              };
            }
          }
        }

        const allCode = Object.values(files).join('\n');
        const customRules = LAB_CHECK_RULES[context.lessonSlug];
        const checkLabels =
          context.activeChecks.length > 0
            ? context.activeChecks
            : customRules?.map((r) => r.label) || ['Compilation & Runtime Check'];

        const nextStates = checkLabels.map((_label, idx) => {
          if (customRules && customRules[idx]) {
            return report.statusId === 3 && customRules[idx].test(allCode);
          }
          return report.statusId === 3 && allCode.trim().length >= 20;
        });
        const passedCount = nextStates.filter(Boolean).length;
        const allPassed = report.statusId === 3 && passedCount === checkLabels.length;
        const score = Math.round((passedCount * 100) / Math.max(1, checkLabels.length));

        report = {
          ...report,
          passedCases: passedCount,
          totalCases: checkLabels.length,
        };

        const testResults = checkLabels.map((name, idx) => ({
          name,
          passed: Boolean(nextStates[idx]),
          message: nextStates[idx]
            ? 'Đạt tiêu chí kiểm thử.'
            : 'Chưa hoàn thiện hoặc phát sinh lỗi khi thực thi.',
        }));
        const summaryLines = [
          ...testResults.map(
            (tc) => `  ${tc.passed ? 'PASS' : 'FAIL'} ${tc.name} - ${tc.message}`
          ),
          `BUILD ${allPassed ? 'SUCCESSFUL' : 'FAILED'} in ${report.timeMs}ms (Score: ${score}/100)`,
        ].join('\n');

        const offlineSub: SubmissionResultDto = {
          submissionId: `sub-${Date.now()}`,
          sandboxId: sbxId,
          lessonSlug: context.lessonSlug,
          allPassed,
          score,
          testResults,
          terminalSummary: summaryLines,
          submittedAt: new Date().toISOString(),
        };

        printReportToTerminal(report, offlineSub);
        applySubmissionEvaluation(context, offlineSub, report);
        return report;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Lỗi không xác định khi chạy Judge0.';
        appendTerminal('error', `[ERROR] ${message}`);
        return {
          statusId: 13,
          statusLabel: 'Internal Error',
          engineMode: 'LOCAL_ERROR',
          timeMs: 0,
          memoryKb: 0,
          stdout: '',
          stderr: message,
          compileOutput: '',
          passedCases: 0,
          totalCases: Math.max(1, context.activeChecks.length),
        };
      } finally {
        setIsRunning(false);
      }
    },
    [
      activeFile,
      judge0LanguageId,
      sandbox,
      customStdin,
      files,
      expectedOutput,
      appendTerminal,
      printReportToTerminal,
      applySubmissionEvaluation,
    ]
  );

  const executeTerminalCommand = useCallback(
    async (
      rawCmd: string,
      context: IdeRunContext & {
        labEnvironment: string;
        verificationRules?: ExerciseVerificationRuleDto[];
        expectedOutput?: string;
      }
    ) => {
      const cmd = rawCmd.trim();
      if (!cmd) return;

      context.onEnsureTerminalVisible?.();
      setCommandHistory((prev) => (prev[prev.length - 1] === cmd ? prev : [...prev, cmd]));
      setTerminalTab('pty');

      if (cmd === 'clear') {
        setTerminalLogs([]);
        return;
      }

      if (
        (cmd === 'run' || cmd === 'judge0' || cmd.startsWith('judge0 ')) &&
        executionMode !== 'DEVOPS_PTY_SANDBOX'
      ) {
        await runJudge0Execution(context);
        return;
      }

      const sbxId = sandbox?.sandboxId || 'sbx-local-dev';
      const workDir = sandbox?.workingDirectory || `/workspace/${context.lessonSlug}`;
      appendTerminal('prompt', `learner@sandbox:${workDir} $ ${cmd}`);
      setIsRunning(true);

      try {
        const res = await apiClient.runTerminalCommand(
          sbxId,
          cmd,
          context.lessonSlug,
          context.labEnvironment,
          files,
          {
            exerciseId: context.activeStep?.exerciseItem?.id,
            checklist: context.activeChecks,
            verificationRules:
              context.verificationRules || context.activeStep?.exerciseItem?.verificationRules,
            languageId: judge0LanguageId,
            activeFile,
            stdin: customStdin,
            expectedOutput:
              context.expectedOutput ??
              context.activeStep?.exerciseItem?.expectedOutput ??
              expectedOutput,
          }
        );

        if (res.updatedFiles && Object.keys(res.updatedFiles).length > 0) {
          setFiles(res.updatedFiles);
          if (!res.updatedFiles[activeFile]) {
            const firstRemaining = Object.keys(res.updatedFiles)[0] || '';
            setActiveFile(firstRemaining);
          }
        }

        if (res.output && res.output.trim()) {
          appendTerminal(res.exitCode === 0 ? 'output' : 'error', res.output);
        } else {
          appendTerminal('system', `[Done] Exit code: ${res.exitCode}`);
        }

        if (res.judge0Report || res.submission) {
          const report: Judge0RunReport | null = res.judge0Report
            ? {
                statusId: res.judge0Report.statusId,
                statusLabel: res.judge0Report.statusLabel,
                engineMode: res.judge0Report.engineMode,
                timeMs: res.judge0Report.timeMs,
                memoryKb: res.judge0Report.memoryKb,
                stdout: res.judge0Report.stdout,
                stderr: res.judge0Report.stderr,
                compileOutput: res.judge0Report.compileOutput,
                passedCases: res.judge0Report.passedCases,
                totalCases: res.judge0Report.totalCases,
              }
            : null;
          applySubmissionEvaluation(context, res.submission ?? null, report);
          if (sandbox) {
            const refreshedHistory = await apiClient.fetchSandboxExecutions(sandbox.sandboxId);
            setExecutionHistory(refreshedHistory);
          }
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Lỗi thực thi lệnh Terminal.';
        appendTerminal('error', `[TERMINAL ERROR] ${message}`);
      } finally {
        setIsRunning(false);
      }
    },
    [
      sandbox,
      executionMode,
      files,
      judge0LanguageId,
      activeFile,
      customStdin,
      expectedOutput,
      appendTerminal,
      applySubmissionEvaluation,
      runJudge0Execution,
    ]
  );

  const applyExternalTerminalResult = useCallback(
    async (res: TerminalCommandResponse, context: IdeRunContext) => {
      if (res.updatedFiles && Object.keys(res.updatedFiles).length > 0) {
        setFiles(res.updatedFiles);
        if (!res.updatedFiles[activeFile]) {
          const firstRemaining = Object.keys(res.updatedFiles)[0] || '';
          setActiveFile(firstRemaining);
        }
      }
      if (res.judge0Report || res.submission) {
        const report: Judge0RunReport | null = res.judge0Report
          ? {
              statusId: res.judge0Report.statusId,
              statusLabel: res.judge0Report.statusLabel,
              engineMode: res.judge0Report.engineMode,
              timeMs: res.judge0Report.timeMs,
              memoryKb: res.judge0Report.memoryKb,
              stdout: res.judge0Report.stdout,
              stderr: res.judge0Report.stderr,
              compileOutput: res.judge0Report.compileOutput,
              passedCases: res.judge0Report.passedCases,
              totalCases: res.judge0Report.totalCases,
            }
          : null;
        applySubmissionEvaluation(context, res.submission ?? null, report);
        if (sandbox) {
          const refreshedHistory = await apiClient.fetchSandboxExecutions(sandbox.sandboxId);
          setExecutionHistory(refreshedHistory);
        }
      }
    },
    [activeFile, applySubmissionEvaluation, sandbox]
  );

  const runExerciseOrVerify = useCallback(
    async (
      context: IdeRunContext & {
        labEnvironment?: string;
        verificationRules?: ExerciseVerificationRuleDto[];
        expectedOutput?: string;
      }
    ): Promise<Judge0RunReport> => {
      if (executionMode === 'DEVOPS_PTY_SANDBOX') {
        context.onEnsureTerminalVisible?.();
        setTerminalTab('pty');
        setIsRunning(true);
        const sbxId = sandbox?.sandboxId || 'sbx-local-dev';
        const workDir = sandbox?.workingDirectory || `/workspace/${context.lessonSlug}`;
        appendTerminal('prompt', `learner@sandbox:${workDir} $ verify`);
        try {
          const res = await apiClient.verifyDevOpsSandbox(sbxId, context.lessonSlug, files, {
            exerciseId: context.activeStep?.exerciseItem?.id,
            checklist: context.activeChecks,
            verificationRules:
              context.verificationRules || context.activeStep?.exerciseItem?.verificationRules,
          });
          if (res.output && res.output.trim()) {
            appendTerminal(res.exitCode === 0 ? 'success' : 'error', res.output);
          }
          await applyExternalTerminalResult(res, context);
          const passed = res.submission?.testResults.filter((t) => t.passed).length ?? 0;
          const total = res.submission?.testResults.length ?? Math.max(1, context.activeChecks.length);
          return {
            statusId: res.exitCode === 0 ? 3 : 4,
            statusLabel: res.exitCode === 0 ? 'Accepted' : 'Wrong Answer',
            engineMode: res.engineMode || 'LINUX_TERMINAL',
            timeMs: 65,
            memoryKb: 18432,
            stdout: res.output || 'Linux verification completed.',
            stderr: '',
            compileOutput: '',
            passedCases: passed,
            totalCases: total,
          };
        } finally {
          setIsRunning(false);
        }
      }
      return runJudge0Execution(context);
    },
    [
      executionMode,
      sandbox,
      files,
      appendTerminal,
      applyExternalTerminalResult,
      runJudge0Execution,
    ]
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
    executionMode,
    customStdin,
    setCustomStdin,
    expectedOutput,
    linuxQuickCommands,
    lastJudge0Report,
    lastBatchReport,
    submission,
    executionHistory,
    runtimeStatus,
    isRunning,
    terminalTab,
    setTerminalTab,
    terminalLogs,
    commandHistory,
    initializeForLesson,
    loadQuestionPack,
    updateActiveFileContent,
    createFile,
    deleteFile,
    saveCurrentFile,
    resetStarterFiles,
    runJudge0Execution: runExerciseOrVerify,
    runBatchTests,
    executeTerminalCommand,
    applyExternalTerminalResult,
  };
}
