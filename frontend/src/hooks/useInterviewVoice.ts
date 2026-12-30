import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from '../services/apiClient';
import type { InterviewerPersonaId, InterviewLanguageCode } from '../types/api';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export type SttEngineChoice = 'WHISPER_VAD' | 'BROWSER_FALLBACK';

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext || w.webkitAudioContext || null;
}

export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' (đoạn mã hiển thị trên màn hình) ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[#*_>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface UseInterviewVoiceOptions {
  language: InterviewLanguageCode;
  persona: InterviewerPersonaId;
  initialAutoSpeak?: boolean;
}

export function useInterviewVoice({
  language,
  persona,
  initialAutoSpeak = true,
}: UseInterviewVoiceOptions) {
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const mediaRecorderSupported =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);
  const browserSttSupported = typeof window !== 'undefined' && getSpeechRecognitionCtor() !== null;
  const sttSupported = mediaRecorderSupported || browserSttSupported;

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>('');
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(initialAutoSpeak);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const [sttEngine, setSttEngine] = useState<SttEngineChoice>(
    mediaRecorderSupported ? 'WHISPER_VAD' : 'BROWSER_FALLBACK'
  );
  const [vadAutoStop, setVadAutoStop] = useState<boolean>(true);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [lastSttEngine, setLastSttEngine] = useState<string | null>(null);
  const [lastSttLatencyMs, setLastSttLatencyMs] = useState<number | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const finalCallbackRef = useRef<((finalChunk: string) => void) | null>(null);
  const onCompleteRef = useRef<((accumulatedText: string) => void) | null>(null);
  const accumulatedRef = useRef<string>('');

  useEffect(() => {
    if (!ttsSupported) return;
    const synth = window.speechSynthesis;
    const refreshVoices = () => setVoices(synth.getVoices());
    refreshVoices();
    synth.addEventListener('voiceschanged', refreshVoices);
    return () => synth.removeEventListener('voiceschanged', refreshVoices);
  }, [ttsSupported]);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingMessageId(null);
  }, [ttsSupported]);

  const releaseMediaResources = useCallback(() => {
    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const pickBestVoice = useCallback((): SpeechSynthesisVoice | null => {
    if (selectedVoiceUri) {
      const explicit = voices.find((v) => v.voiceURI === selectedVoiceUri);
      if (explicit) return explicit;
    }
    const targetPrefix = language === 'en' ? 'en' : 'vi';
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (matching.length > 0) {
      const maleHints = ['nam', 'male', 'david', 'mark', 'daniel', 'george', 'hoang'];
      const femaleHints = ['nu', 'female', 'an', 'linh', 'mai', 'zira', 'samantha', 'hoaimy'];
      const hints = persona === 'TECH_LEAD_MALE' ? maleHints : femaleHints;
      const hinted = matching.find((v) =>
        hints.some((h) => v.name.toLowerCase().includes(h))
      );
      return hinted || matching[0];
    }
    return voices[0] || null;
  }, [language, persona, selectedVoiceUri, voices]);

  const speakWithBrowser = useCallback(
    (cleaned: string, messageId?: string) => {
      if (!ttsSupported) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = language === 'en' ? 'en-US' : 'vi-VN';
      const chosen = pickBestVoice();
      if (chosen) utterance.voice = chosen;
      utterance.rate = Math.min(1.35, Math.max(0.8, speechRate));
      utterance.pitch = persona === 'TECH_LEAD_MALE' ? 0.92 : 1.06;

      utterance.onstart = () => {
        setIsSpeaking(true);
        setSpeakingMessageId(messageId || null);
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };

      setIsSpeaking(true);
      setSpeakingMessageId(messageId || null);
      window.speechSynthesis.speak(utterance);
    },
    [language, persona, pickBestVoice, speechRate, ttsSupported]
  );

  const speak = useCallback(
    async (text: string, messageId?: string) => {
      const cleaned = cleanTextForSpeech(text);
      if (!cleaned) return;
      stopSpeaking();
      setVoiceError(null);

      // Prefer local Piper TTS (audio/wav) from backend, fallback smoothly to Web Speech API
      try {
        const audioBlob = await apiClient.synthesizeRecruiterVoice(cleaned, persona, language);
        if (audioBlob && audioBlob.size > 0) {
          const url = URL.createObjectURL(audioBlob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          audio.playbackRate = speechRate;
          audioRef.current = audio;
          audio.onended = () => stopSpeaking();
          audio.onerror = () => {
            stopSpeaking();
            speakWithBrowser(cleaned, messageId);
          };
          setIsSpeaking(true);
          setSpeakingMessageId(messageId || null);
          await audio.play();
          return;
        }
      } catch {
        // Fallback to browser SpeechSynthesis
      }

      speakWithBrowser(cleaned, messageId);
    },
    [language, persona, speakWithBrowser, speechRate, stopSpeaking]
  );

  const stopListening = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
      return;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    releaseMediaResources();
    setIsListening(false);
    setInterimTranscript('');
  }, [releaseMediaResources]);

  const startBrowserStt = useCallback(
    (
      onFinalChunk: (chunk: string) => void,
      onComplete?: (fullAccumulated: string) => void
    ) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setVoiceError(
          'Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói. Hãy bật Docker Faster-Whisper hoặc dùng Chrome/Edge.'
        );
        return;
      }
      accumulatedRef.current = '';
      finalCallbackRef.current = onFinalChunk;
      onCompleteRef.current = onComplete || null;

      const rec = new Ctor();
      rec.lang = language === 'en' ? 'en-US' : 'vi-VN';
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            const trimmed = text.trim();
            if (trimmed) {
              accumulatedRef.current = `${accumulatedRef.current} ${trimmed}`.trim();
              finalCallbackRef.current?.(trimmed);
            }
          } else {
            interim += text;
          }
        }
        setInterimTranscript(interim.trim());
      };

      rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError('Bạn chưa cấp quyền sử dụng micro trên trình duyệt.');
        } else if (event.error === 'no-speech') {
          setVoiceError('Chưa nghe thấy giọng nói. Hãy thử nói gần micro hơn.');
        } else if (event.error !== 'aborted') {
          setVoiceError('Không thể thu âm lúc này. Bạn có thể thử lại hoặc chuyển sang đánh máy.');
        }
      };

      rec.onend = () => {
        const finalText = accumulatedRef.current.trim();
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript('');
        if (finalText) {
          setLastSttEngine('browser-speech');
          setLastSttLatencyMs(null);
          onCompleteRef.current?.(finalText);
        }
      };

      recognitionRef.current = rec;
      setIsListening(true);
      try {
        rec.start();
      } catch {
        setIsListening(false);
        setVoiceError('Không thể khởi động micro. Vui lòng thử lại.');
      }
    },
    [language]
  );

  const startWhisperVadRecording = useCallback(
    async (
      onFinalChunk: (chunk: string) => void,
      onComplete?: (fullAccumulated: string) => void
    ) => {
      if (!mediaRecorderSupported) {
        startBrowserStt(onFinalChunk, onComplete);
        return;
      }

      finalCallbackRef.current = onFinalChunk;
      onCompleteRef.current = onComplete || null;
      chunksRef.current = [];

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        setVoiceError('Không thể truy cập micro. Vui lòng kiểm tra quyền sử dụng micro trên trình duyệt.');
        return;
      }

      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blobType = mimeType || 'audio/webm';
        const audioBlob = new Blob(chunksRef.current, { type: blobType });
        chunksRef.current = [];
        recorderRef.current = null;
        releaseMediaResources();
        setIsListening(false);
        setInterimTranscript('');

        if (audioBlob.size < 800) {
          setVoiceError('Đoạn ghi âm quá ngắn. Hãy nói lại rõ hơn một chút.');
          return;
        }

        setIsTranscribing(true);
        void apiClient.transcribeCandidateVoice(audioBlob, language).then((res) => {
          setIsTranscribing(false);
          if (!res) {
            setVoiceError(
              'Faster-Whisper cục bộ chưa bật. Hãy chạy scripts/init-local-ai.ps1 hoặc chuyển sang nguồn nhận diện Trình duyệt.'
            );
            return;
          }
          const cleaned = res.text.trim();
          if (!cleaned) {
            setVoiceError('Không nhận diện được lời nói trong đoạn vừa thu. Hãy thử nói lại gần micro hơn.');
            return;
          }
          setLastSttEngine(res.engine);
          setLastSttLatencyMs(res.latencyMs);
          finalCallbackRef.current?.(cleaned);
          onCompleteRef.current?.(cleaned);
        });
      };

      // Web Audio RMS VAD + live mic meter (~12fps)
      const AudioCtx = getAudioContextCtor();
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          const data = new Uint8Array(analyser.fftSize);
          let spokeOnce = false;
          let silenceMs = 0;

          vadTimerRef.current = window.setInterval(() => {
            analyser.getByteTimeDomainData(data);
            let sumSquares = 0;
            for (let i = 0; i < data.length; i += 1) {
              const centered = (data[i] - 128) / 128;
              sumSquares += centered * centered;
            }
            const rms = Math.sqrt(sumSquares / data.length);
            const normalized = Math.min(100, Math.round(rms * 380));
            setMicLevel(normalized);

            if (normalized >= 10) {
              spokeOnce = true;
              silenceMs = 0;
            } else if (spokeOnce && vadAutoStop) {
              silenceMs += 85;
              if (silenceMs >= 1800 && recorder.state === 'recording') {
                recorder.stop();
              }
            }
          }, 85);
        } catch {
          // Continue recording without VAD auto-stop
        }
      }

      recorder.start(250);
      setIsListening(true);
      setInterimTranscript('Đang thu âm bằng MediaRecorder (tự dừng sau khoảng lặng)...');
    },
    [language, mediaRecorderSupported, releaseMediaResources, startBrowserStt, vadAutoStop]
  );

  const startListening = useCallback(
    (
      onFinalChunk: (chunk: string) => void,
      onComplete?: (fullAccumulated: string) => void
    ) => {
      setVoiceError(null);
      stopSpeaking();
      if (sttEngine === 'WHISPER_VAD' && mediaRecorderSupported) {
        void startWhisperVadRecording(onFinalChunk, onComplete);
      } else {
        startBrowserStt(onFinalChunk, onComplete);
      }
    },
    [mediaRecorderSupported, startBrowserStt, startWhisperVadRecording, stopSpeaking, sttEngine]
  );

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      releaseMediaResources();
    };
  }, [releaseMediaResources, stopSpeaking]);

  return {
    ttsSupported,
    sttSupported,
    mediaRecorderSupported,
    browserSttSupported,
    sttEngine,
    setSttEngine,
    vadAutoStop,
    setVadAutoStop,
    micLevel,
    isTranscribing,
    lastSttEngine,
    lastSttLatencyMs,
    voices,
    selectedVoiceUri,
    setSelectedVoiceUri,
    speechRate,
    setSpeechRate,
    autoSpeak,
    setAutoSpeak,
    isSpeaking,
    speakingMessageId,
    isListening,
    interimTranscript,
    voiceError,
    setVoiceError,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
  };
}
