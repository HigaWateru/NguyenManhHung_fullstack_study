import { useCallback, useEffect, useRef, useState } from 'react';
import { getInterviewLiveWebSocketUrl } from '../services/apiClient';
import type { InterviewerPersonaId, InterviewLanguageCode } from '../types/api';

export type GeminiLiveStatus = 'disconnected' | 'connecting' | 'ready' | 'error';

export interface GeminiLiveConnectOptions {
  sessionId?: string | null;
  language: InterviewLanguageCode;
  persona: InterviewerPersonaId;
  trackSlug: string;
  targetLevel: string;
  mode: string;
  initialQuestion?: string;
  onTurnComplete?: (userText: string, aiText: string) => void;
  onErrorFallback?: (message: string) => void;
}

const TARGET_INPUT_SAMPLE_RATE = 16000;
const PLAYBACK_SAMPLE_RATE = 24000;

function floatToInt16Base64(input: Float32Array, inputSampleRate: number): { base64: string; level: number } {
  let sumSq = 0;
  for (let i = 0; i < input.length; i += 1) {
    sumSq += input[i] * input[i];
  }
  const rms = Math.sqrt(sumSq / Math.max(1, input.length));
  const level = Math.min(100, Math.round(rms * 380));

  let pcm16: Int16Array;
  if (inputSampleRate === TARGET_INPUT_SAMPLE_RATE) {
    pcm16 = new Int16Array(input.length);
    for (let i = 0; i < input.length; i += 1) {
      const s = Math.max(-1, Math.min(1, input[i]));
      pcm16[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
    }
  } else {
    const ratio = inputSampleRate / TARGET_INPUT_SAMPLE_RATE;
    const outLength = Math.max(1, Math.round(input.length / ratio));
    pcm16 = new Int16Array(outLength);
    let offsetResult = 0;
    let offsetBuffer = 0;
    while (offsetResult < outLength) {
      const nextOffsetBuffer = Math.min(input.length, Math.round((offsetResult + 1) * ratio));
      let accum = 0;
      let count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer; i += 1) {
        accum += input[i];
        count += 1;
      }
      const avg = count > 0 ? accum / count : 0;
      const s = Math.max(-1, Math.min(1, avg));
      pcm16[offsetResult] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      offsetResult += 1;
      offsetBuffer = nextOffsetBuffer;
    }
  }

  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return { base64: btoa(binary), level };
}

function base64ToPcmFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer, 0, Math.floor(bytes.byteLength / 2));
  const out = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i += 1) {
    out[i] = int16[i] / 32768;
  }
  return out;
}

function parseSampleRate(mimeType: string): number {
  const match = /rate=(\d+)/i.exec(mimeType || '');
  if (!match) return PLAYBACK_SAMPLE_RATE;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed >= 8000 ? parsed : PLAYBACK_SAMPLE_RATE;
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext || w.webkitAudioContext || null;
}

export function useGeminiLiveInterview() {
  const [status, setStatus] = useState<GeminiLiveStatus>('disconnected');
  const [isMicStreaming, setIsMicStreaming] = useState<boolean>(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState<boolean>(false);
  const [handsFreeMode, setHandsFreeMode] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [activeVoiceName, setActiveVoiceName] = useState<string>('');
  const [activeModelName, setActiveModelName] = useState<string>('');
  const [liveUserCaption, setLiveUserCaption] = useState<string>('');
  const [liveAiCaption, setLiveAiCaption] = useState<string>('');
  const [liveError, setLiveError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const statusRef = useRef<GeminiLiveStatus>('disconnected');
  statusRef.current = status;

  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const isMicActiveRef = useRef<boolean>(false);

  const playbackCtxRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const scheduledSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const turnCompleteCbRef = useRef<((u: string, a: string) => void) | undefined>(undefined);
  const errorCbRef = useRef<((msg: string) => void) | undefined>(undefined);

  const clearPlayback = useCallback(() => {
    for (const node of scheduledSourcesRef.current) {
      try {
        node.onended = null;
        node.stop();
      } catch {
        // ignore already stopped node
      }
    }
    scheduledSourcesRef.current.clear();
    nextPlayTimeRef.current = 0;
    setIsAiSpeaking(false);
  }, []);

  const ensurePlaybackContext = useCallback((): AudioContext | null => {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;
    if (!playbackCtxRef.current || playbackCtxRef.current.state === 'closed') {
      playbackCtxRef.current = new Ctor();
      nextPlayTimeRef.current = 0;
    }
    if (playbackCtxRef.current.state === 'suspended') {
      void playbackCtxRef.current.resume().catch(() => {});
    }
    return playbackCtxRef.current;
  }, []);

  const enqueuePcmAudio = useCallback(
    (base64: string, mimeType: string) => {
      const ctx = ensurePlaybackContext();
      if (!ctx) return;
      const samples = base64ToPcmFloat32(base64);
      if (samples.length === 0) return;

      const sampleRate = parseSampleRate(mimeType);
      const buffer = ctx.createBuffer(1, samples.length, sampleRate);
      buffer.copyToChannel(samples, 0);

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);

      const now = ctx.currentTime;
      const startAt = Math.max(now + 0.03, nextPlayTimeRef.current);
      nextPlayTimeRef.current = startAt + buffer.duration;

      scheduledSourcesRef.current.add(src);
      setIsAiSpeaking(true);

      src.onended = () => {
        scheduledSourcesRef.current.delete(src);
        if (scheduledSourcesRef.current.size === 0) {
          setIsAiSpeaking(false);
        }
      };
      src.start(startAt);
    },
    [ensurePlaybackContext]
  );

  const releaseMicResources = useCallback(() => {
    isMicActiveRef.current = false;
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      void micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    setIsMicStreaming(false);
    setMicLevel(0);
  }, []);

  const stopMicStream = useCallback(
    (sendStreamEnd = true) => {
      const wasActive = isMicActiveRef.current;
      releaseMicResources();
      if (sendStreamEnd && wasActive && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify({ type: 'audio_end' }));
        } catch {
          // ignore
        }
      }
    },
    [releaseMicResources]
  );

  const startMicStream = useCallback(async () => {
    if (isMicActiveRef.current) return;
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || statusRef.current !== 'ready') {
      return;
    }
    const Ctor = getAudioContextCtor();
    if (!Ctor || !navigator.mediaDevices?.getUserMedia) {
      setLiveError('Trình duyệt hiện tại không hỗ trợ thu âm trực tiếp (Web Audio API).');
      return;
    }

    // Barge-in: stop AI audio immediately when user begins talking
    clearPlayback();
    setLiveError(null);

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch {
      setLiveError('Không thể truy cập micro. Hãy cấp quyền sử dụng micro trên trình duyệt.');
      return;
    }

    if (statusRef.current !== 'ready' || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    const ctx = new Ctor();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(4096, 1, 1);

    micStreamRef.current = stream;
    micCtxRef.current = ctx;
    sourceNodeRef.current = source;
    processorRef.current = processor;
    isMicActiveRef.current = true;
    setIsMicStreaming(true);

    processor.onaudioprocess = (ev: AudioProcessingEvent) => {
      if (!isMicActiveRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        return;
      }
      const input = ev.inputBuffer.getChannelData(0);
      const { base64, level } = floatToInt16Base64(input, ctx.sampleRate);
      setMicLevel(level);
      try {
        wsRef.current.send(JSON.stringify({ type: 'audio', data: base64 }));
      } catch {
        // ignore transient send errors
      }
    };

    source.connect(processor);
    processor.connect(ctx.destination);
  }, [clearPlayback]);

  const disconnect = useCallback(() => {
    stopMicStream(false);
    clearPlayback();
    setHandsFreeMode(false);
    setLiveUserCaption('');
    setLiveAiCaption('');
    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'stop' }));
        }
        ws.close();
      } catch {
        // ignore
      }
    }
    setStatus('disconnected');
  }, [clearPlayback, stopMicStream]);

  const connect = useCallback(
    (opts: GeminiLiveConnectOptions) => {
      disconnect();
      setLiveError(null);
      setStatus('connecting');
      turnCompleteCbRef.current = opts.onTurnComplete;
      errorCbRef.current = opts.onErrorFallback;

      // Unlock playback context on user gesture
      ensurePlaybackContext();

      const wsUrl = getInterviewLiveWebSocketUrl();
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        const msg = 'Không thể mở kết nối WebSocket tới Backend Gemini Live.';
        setLiveError(msg);
        setStatus('error');
        errorCbRef.current?.(msg);
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (wsRef.current !== ws) return;
        ws.send(
          JSON.stringify({
            type: 'start',
            sessionId: opts.sessionId || '',
            language: opts.language,
            persona: opts.persona,
            trackSlug: opts.trackSlug,
            targetLevel: opts.targetLevel,
            mode: opts.mode,
            initialQuestion: opts.initialQuestion || '',
          })
        );
      };

      ws.onmessage = (ev: MessageEvent) => {
        if (wsRef.current !== ws) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = String(msg.type || '');
        if (type === 'ready') {
          setActiveVoiceName(String(msg.voice || ''));
          setActiveModelName(String(msg.model || ''));
          setStatus('ready');
          setLiveError(null);
        } else if (type === 'audio') {
          enqueuePcmAudio(String(msg.data || ''), String(msg.mimeType || 'audio/pcm;rate=24000'));
        } else if (type === 'interrupted') {
          clearPlayback();
        } else if (type === 'user_transcript') {
          setLiveUserCaption(String(msg.fullText || ''));
        } else if (type === 'ai_transcript') {
          setLiveAiCaption(String(msg.fullText || ''));
        } else if (type === 'turn_complete') {
          const uText = String(msg.userText || '').trim();
          const aText = String(msg.aiText || '').trim();
          setLiveUserCaption('');
          setLiveAiCaption('');
          if (uText || aText) {
            turnCompleteCbRef.current?.(uText, aText);
          }
        } else if (type === 'error') {
          const errMsg = String(msg.message || 'Lỗi kết nối Gemini Live API.');
          setLiveError(errMsg);
          setStatus('error');
          stopMicStream(false);
          clearPlayback();
          errorCbRef.current?.(errMsg);
        }
      };

      ws.onerror = () => {
        if (wsRef.current !== ws) return;
        const msg = 'Không thể kết nối /ws/interviews/live. Hãy kiểm tra Backend :8080 đã khởi động lại sau bản cập nhật.';
        setLiveError(msg);
        setStatus('error');
        stopMicStream(false);
        clearPlayback();
        errorCbRef.current?.(msg);
      };

      ws.onclose = () => {
        if (wsRef.current !== ws) return;
        wsRef.current = null;
        stopMicStream(false);
        if (statusRef.current !== 'error') {
          setStatus('disconnected');
        }
      };
    },
    [clearPlayback, disconnect, enqueuePcmAudio, ensurePlaybackContext, stopMicStream]
  );

  const sendTextTurn = useCallback(
    (text: string): boolean => {
      const cleaned = text.trim();
      if (!cleaned || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || statusRef.current !== 'ready') {
        return false;
      }
      clearPlayback();
      wsRef.current.send(JSON.stringify({ type: 'text', text: cleaned }));
      return true;
    },
    [clearPlayback]
  );

  const toggleHandsFree = useCallback(async () => {
    if (handsFreeMode) {
      setHandsFreeMode(false);
      stopMicStream(true);
    } else {
      setHandsFreeMode(true);
      await startMicStream();
    }
  }, [handsFreeMode, startMicStream, stopMicStream]);

  useEffect(() => {
    return () => {
      disconnect();
      if (playbackCtxRef.current && playbackCtxRef.current.state !== 'closed') {
        void playbackCtxRef.current.close().catch(() => {});
        playbackCtxRef.current = null;
      }
    };
  }, [disconnect]);

  return {
    status,
    isMicStreaming,
    isAiSpeaking,
    handsFreeMode,
    micLevel,
    activeVoiceName,
    activeModelName,
    liveUserCaption,
    liveAiCaption,
    liveError,
    setLiveError,
    connect,
    disconnect,
    startMicStream,
    stopMicStream,
    toggleHandsFree,
    sendTextTurn,
    clearPlayback,
  };
}
