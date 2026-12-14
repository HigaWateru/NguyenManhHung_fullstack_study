import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import cssWorker from 'monaco-editor/languages/features/css/css.worker.js?worker';
import htmlWorker from 'monaco-editor/languages/features/html/html.worker.js?worker';
import jsonWorker from 'monaco-editor/languages/features/json/json.worker.js?worker';
import tsWorker from 'monaco-editor/languages/features/typescript/ts.worker.js?worker';
import { registerCustomCompletionProviders } from './monacoProviders';

export const MINERAL_DARK_THEME = 'mineral-dark';

let initialized = false;

const REACT_AMBIENT_TYPES = `
declare module 'react' {
  export type ReactNode = string | number | boolean | null | undefined | Record<string, unknown>;
  export interface RefObject<T> {
    readonly current: T | null;
  }
  export interface MutableRefObject<T> {
    current: T;
  }
  export type SetStateAction<S> = S | ((prevState: S) => S);
  export type Dispatch<A> = (value: A) => void;
  export type DependencyList = ReadonlyArray<unknown>;
  export type EffectCallback = () => void | (() => void);
  export type FC<P = Record<string, unknown>> = (props: P) => ReactNode;
  export interface ChangeEvent<T = HTMLElement> {
    target: T & { value: string };
    currentTarget: T & { value: string };
  }
  export interface FormEvent<T = HTMLElement> {
    preventDefault(): void;
    currentTarget: T;
  }
  export interface KeyboardEvent<T = HTMLElement> {
    key: string;
    code: string;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
    preventDefault(): void;
    currentTarget: T;
  }
  export interface MouseEvent<T = HTMLElement> {
    clientX: number;
    clientY: number;
    preventDefault(): void;
    currentTarget: T;
  }
  export function useState<S>(initialState: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
  export function useEffect(effect: EffectCallback, deps?: DependencyList): void;
  export function useMemo<T>(factory: () => T, deps: DependencyList | undefined): T;
  export function useCallback<T extends (...args: never[]) => unknown>(callback: T, deps: DependencyList): T;
  export function useRef<T>(initialValue: T): MutableRefObject<T>;
  export function useRef<T>(initialValue: T | null): RefObject<T>;
  export function useTransition(): [boolean, (callback: () => void) => void];
  export function useContext<T>(context: { _currentValue: T }): T;
  export function useReducer<S, A>(reducer: (state: S, action: A) => S, initialState: S): [S, Dispatch<A>];
  export function memo<P>(component: FC<P>): FC<P>;
  const React: {
    useState: typeof useState;
    useEffect: typeof useEffect;
    useMemo: typeof useMemo;
    useCallback: typeof useCallback;
    useRef: typeof useRef;
    useTransition: typeof useTransition;
    memo: typeof memo;
  };
  export default React;
}
`;

function registerNginxLanguage(): void {
  const alreadyRegistered = monaco.languages.getLanguages().some((lang) => lang.id === 'nginx');
  if (alreadyRegistered) return;

  monaco.languages.register({ id: 'nginx', extensions: ['.conf'] });
  monaco.languages.setMonarchTokensProvider('nginx', {
    tokenizer: {
      root: [
        [/#.*$/, 'comment'],
        [/"([^"\\]|\\.)*"/, 'string'],
        [/'([^'\\]|\\.)*'/, 'string'],
        [/\b(server|location|upstream|http|events|if|listen|server_name|proxy_pass|proxy_set_header|proxy_http_version|try_files|root|index|return|rewrite|gzip|add_header|client_max_body_size|ssl_certificate|ssl_certificate_key|keepalive_timeout)\b/, 'keyword'],
        [/\$[a-zA-Z_][a-zA-Z0-9_]*/, 'variable'],
        [/\b\d+[kKmMgGsS]?\b/, 'number'],
        [/[{}();]/, 'delimiter'],
      ],
    },
  });
}

export function initMonacoEnvironment(): void {
  if (initialized) return;
  initialized = true;

  // Bind local Vite 5 Web Workers (no external CDN calls)
  (self as unknown as { MonacoEnvironment: monaco.Environment }).MonacoEnvironment = {
    getWorker(_moduleId: string, label: string) {
      if (label === 'json') {
        return new jsonWorker();
      }
      if (label === 'css' || label === 'scss' || label === 'less') {
        return new cssWorker();
      }
      if (label === 'html' || label === 'handlebars' || label === 'razor') {
        return new htmlWorker();
      }
      if (label === 'typescript' || label === 'javascript') {
        return new tsWorker();
      }
      return new editorWorker();
    },
  };

  loader.config({ monaco });

  monaco.editor.defineTheme(MINERAL_DARK_THEME, {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6a9955', fontStyle: 'italic' },
      { token: 'string', foreground: 'ce9178' },
      { token: 'keyword', foreground: '569cd6', fontStyle: 'bold' },
      { token: 'number', foreground: 'b5cea8' },
      { token: 'type', foreground: '4ec9b0' },
      { token: 'annotation', foreground: 'dcdcaa' },
    ],
    colors: {
      'editor.background': '#131722',
      'editor.foreground': '#d4d4d4',
      'editorLineNumber.foreground': '#64748b',
      'editorLineNumber.activeForeground': '#e2e8f0',
      'editor.lineHighlightBackground': '#1b2029',
      'editor.selectionBackground': '#2563eb55',
      'editorCursor.foreground': '#ffffff',
      'editorSuggestWidget.background': '#141821',
      'editorSuggestWidget.border': '#334155',
      'editorSuggestWidget.foreground': '#e2e8f0',
      'editorSuggestWidget.selectedBackground': '#2563eb44',
      'editorSuggestWidget.highlightForeground': '#93c5fd',
      'editorHoverWidget.background': '#141821',
      'editorHoverWidget.border': '#334155',
    },
  });

  const sharedTsOptions: monaco.typescript.CompilerOptions = {
    target: monaco.typescript.ScriptTarget.ES2020,
    module: monaco.typescript.ModuleKind.ESNext,
    moduleResolution: monaco.typescript.ModuleResolutionKind.NodeJs,
    jsx: monaco.typescript.JsxEmit.ReactJSX,
    allowNonTsExtensions: true,
    allowJs: true,
    esModuleInterop: true,
    strict: true,
    noEmit: true,
  };

  monaco.typescript.typescriptDefaults.setCompilerOptions(sharedTsOptions);
  monaco.typescript.javascriptDefaults.setCompilerOptions({
    ...sharedTsOptions,
    checkJs: false,
  });

  const diagOptions: monaco.typescript.DiagnosticsOptions = {
    noSemanticValidation: false,
    noSyntaxValidation: false,
    // Ignore missing external module errors in standalone single-file exercises
    diagnosticCodesToIgnore: [2307],
  };
  monaco.typescript.typescriptDefaults.setDiagnosticsOptions(diagOptions);
  monaco.typescript.javascriptDefaults.setDiagnosticsOptions(diagOptions);

  monaco.typescript.typescriptDefaults.addExtraLib(
    REACT_AMBIENT_TYPES,
    'file:///node_modules/@types/react/index.d.ts'
  );
  monaco.typescript.javascriptDefaults.addExtraLib(
    REACT_AMBIENT_TYPES,
    'file:///node_modules/@types/react/index.d.ts'
  );

  registerNginxLanguage();
  registerCustomCompletionProviders(monaco);
}

export function resolveMonacoLanguage(activeFile: string, judge0LanguageId?: number): string {
  const lower = (activeFile || '').toLowerCase();
  const baseName = lower.split('/').pop() || lower;
  if (baseName === 'dockerfile' || lower.endsWith('/dockerfile')) return 'dockerfile';
  if (lower.endsWith('.yml') || lower.endsWith('.yaml')) return 'yaml';
  if (lower.endsWith('.conf')) return 'nginx';
  if (lower.endsWith('.sql')) return 'sql';
  if (lower.endsWith('.gradle.kts') || lower.endsWith('.gradle')) return 'kotlin';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.md')) return 'markdown';
  if (lower.endsWith('.java')) return 'java';
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx')) return 'javascript';

  if (judge0LanguageId === 94 || judge0LanguageId === 74) return 'typescript';
  if (judge0LanguageId === 93 || judge0LanguageId === 63) return 'javascript';
  if (judge0LanguageId === 82) return 'sql';
  if (judge0LanguageId === 46) return 'dockerfile';
  return 'java';
}

export function getMonacoLanguageLabel(monacoLang: string, activeFile: string): string {
  const lower = (activeFile || '').toLowerCase();
  if (lower.endsWith('.gradle.kts') || lower.endsWith('.gradle')) return 'Gradle Kotlin DSL';
  switch (monacoLang) {
    case 'java':
      return 'Java 21';
    case 'typescript':
      return 'TypeScript';
    case 'javascript':
      return 'JavaScript';
    case 'sql':
      return 'PostgreSQL SQL';
    case 'dockerfile':
      return 'Dockerfile';
    case 'yaml':
      return 'YAML';
    case 'nginx':
      return 'Nginx Conf';
    case 'kotlin':
      return 'Gradle Kotlin DSL';
    case 'json':
      return 'JSON';
    case 'markdown':
      return 'Markdown';
    default:
      return 'Plain Text';
  }
}
