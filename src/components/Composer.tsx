import { useRef, useEffect, useState, useCallback, type KeyboardEvent } from 'react';
import { ArrowUp, Square, Mic, MicOff, Loader2 } from 'lucide-react';
import type { ResponseMode } from '../types.ts';

interface ComposerProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  mode: ResponseMode;
  onModeChange: (mode: ResponseMode) => void;
  isStreaming: boolean;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  autoFocus?: boolean;
  variant?: 'hero' | 'docked';
}

function joinTranscript(base: string, spoken: string): string {
  const b = base.trimEnd();
  const s = spoken.trim();
  if (!b) return s;
  if (!s) return b;
  return `${b} ${s}`;
}

function downsampleToInt16Base64(input: Float32Array, inputSampleRate: number): string {
  const targetRate = 16000;
  const ratio = inputSampleRate / targetRate;
  const outLength = Math.max(1, Math.floor(input.length / ratio));
  const pcm16 = new Int16Array(outLength);

  for (let i = 0; i < outLength; i++) {
    const srcIdx = i * ratio;
    const idx0 = Math.floor(srcIdx);
    const idx1 = Math.min(input.length - 1, idx0 + 1);
    const frac = srcIdx - idx0;
    const sample = input[idx0] * (1 - frac) + input[idx1] * frac;
    const clamped = Math.max(-1, Math.min(1, sample));
    pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }

  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function encodeWav16kHz(chunks: Float32Array[], inputSampleRate: number): string {
  let totalLength = 0;
  for (const c of chunks) totalLength += c.length;
  if (totalLength === 0) return '';

  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const targetRate = 16000;
  const ratio = inputSampleRate / targetRate;
  const outLength = Math.max(1, Math.floor(totalLength / ratio));
  const buffer = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(buffer);

  const writeStr = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + outLength * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, outLength * 2, true);

  let peak = 0;
  for (let i = 0; i < merged.length; i++) {
    const a = Math.abs(merged[i]);
    if (a > peak) peak = a;
  }
  const gain = peak > 0.008 && peak < 0.5 ? Math.min(4, 0.75 / peak) : 1;

  for (let i = 0; i < outLength; i++) {
    const srcIdx = i * ratio;
    const idx0 = Math.floor(srcIdx);
    const idx1 = Math.min(merged.length - 1, idx0 + 1);
    const frac = srcIdx - idx0;
    const sample = (merged[idx0] * (1 - frac) + merged[idx1] * frac) * gain;
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

const MODES: Array<{ id: ResponseMode; label: string; title: string }> = [
  { id: 'fast', label: 'Fast', title: 'Lowest latency for quick facts and everyday questions' },
  { id: 'verified', label: 'Verified', title: 'Balanced reasoning with live web search citations' },
  { id: 'deep', label: 'Deep', title: 'Thorough multi-step reasoning with live web search' },
];

function CornerWeb({
  position,
  lit,
  active,
}: {
  position: 'bottom-right' | 'top-right';
  lit: boolean;
  active: boolean;
}) {
  const strokeColor = lit
    ? 'rgba(245, 190, 107, 0.72)'
    : active
      ? 'rgba(232, 163, 61, 0.42)'
      : 'rgba(214, 222, 234, 0.19)';
  const dewColor = lit ? '#FFD98E' : active ? '#E8A33D' : '#CBD5E1';
  const dewOpacity = lit ? 0.95 : active ? 0.65 : 0.35;

  const transformClass =
    position === 'top-right' ? 'top-0 right-0 scale-x-[-1]' : 'bottom-0 right-0 rotate-180';

  const sizeClass = position === 'top-right' ? 'h-16 w-20' : 'h-24 w-28';

  return (
    <svg
      viewBox="0 0 112 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`pointer-events-none absolute ${transformClass} ${sizeClass} transition-all duration-300`}
      aria-hidden="true"
    >
      {/* Radial anchor spokes from corner origin (0, 0) */}
      <g stroke={strokeColor} strokeWidth="0.9" strokeLinecap="round">
        <line x1="0" y1="0" x2="108" y2="14" />
        <line x1="0" y1="0" x2="96" y2="42" />
        <line x1="0" y1="0" x2="74" y2="70" />
        <line x1="0" y1="0" x2="42" y2="88" />
        <line x1="0" y1="0" x2="12" y2="94" />
      </g>

      {/* Concentric catenary spider-web silk curves */}
      <g stroke={strokeColor} strokeWidth="0.95" fill="none">
        <path d="M 24 3 Q 20 6 21 9 Q 17 11 16 15.4 Q 12 16 9 19.4 Q 5.5 18.5 2.6 20.7" />
        <path d="M 48 6 Q 40 12 42 18.5 Q 34 22 32.5 31 Q 24 32 18.5 38.7 Q 11.5 37 5.3 41.4" />
        <path d="M 73 9.5 Q 61 18 65 28.5 Q 52 34 50 47.5 Q 37 49 28.5 60 Q 17.5 58 8.2 64" />
        <path d="M 99 13 Q 83 25 88 38.5 Q 71 46 68 64.5 Q 50 66 38.6 81 Q 24 78 11 86.5" />
      </g>

      {/* Subtle golden/silver dewdrops along web junctions */}
      <g fill={dewColor} opacity={dewOpacity}>
        <circle cx="42" cy="18.5" r={lit ? '1.6' : '1.15'} />
        <circle cx="50" cy="47.5" r={lit ? '1.7' : '1.2'} />
        <circle cx="68" cy="64.5" r={lit ? '1.5' : '1.1'} />
        <circle cx="28.5" cy="60" r={lit ? '1.45' : '1.05'} />
      </g>
    </svg>
  );
}

const LEVEL_BAR_WEIGHTS = [0.55, 0.9, 1.0, 0.85, 0.5];

export function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  mode,
  onModeChange,
  isStreaming,
  inputRef,
  autoFocus = false,
  variant = 'docked',
}: ComposerProps) {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const ref = inputRef ?? internalRef;
  const [isTyping, setIsTyping] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [pendingJobs, setPendingJobs] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [voiceLevel, setVoiceLevel] = useState(0);

  const typingTimerRef = useRef<number | null>(null);
  const latestValueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const mountedRef = useRef(true);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
  const zeroGainRef = useRef<GainNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const wsActiveRef = useRef(false);

  const baseTextRef = useRef('');
  const committedTextRef = useRef('');
  const interimTextRef = useRef('');
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const chunkStartMsRef = useRef(0);
  const chunkHasSpeechRef = useRef(false);
  const lastSpeechMsRef = useRef(0);
  const inputSampleRateRef = useRef(48000);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const lastLevelUpdateMsRef = useRef(0);
  const listeningRef = useRef(false);

  latestValueRef.current = value;
  onChangeRef.current = onChange;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxH = variant === 'hero' ? 160 : 180;
    el.style.height = `${Math.min(el.scrollHeight, maxH)}px`;
  }, [value, ref, variant]);

  const triggerTypingGlow = useCallback(() => {
    setIsTyping(true);
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = window.setTimeout(() => {
      setIsTyping(false);
      typingTimerRef.current = null;
    }, 700);
  }, []);

  const renderLiveTranscript = useCallback(() => {
    const spoken = `${committedTextRef.current} ${interimTextRef.current}`.trim();
    const combined = joinTranscript(baseTextRef.current, spoken);
    latestValueRef.current = combined;
    onChangeRef.current(combined);
    if (spoken.length > 0) {
      triggerTypingGlow();
    }
  }, [triggerTypingGlow]);

  const enqueueFallbackTranscription = useCallback(
    (chunks: Float32Array[], sampleRate: number) => {
      if (chunks.length === 0) return;

      let totalSamples = 0;
      for (const c of chunks) totalSamples += c.length;
      if (totalSamples / Math.max(1, sampleRate) < 0.2) return;

      const audioBase64 = encodeWav16kHz(chunks, sampleRate);
      if (!audioBase64) return;

      setPendingJobs((n) => n + 1);
      setMicError(null);

      queueRef.current = queueRef.current
        .then(async () => {
          try {
            const res = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64, mimeType: 'audio/wav' }),
            });
            const data = (await res.json()) as { text?: string; error?: string };
            if (!res.ok) {
              throw new Error(data.error || 'Could not transcribe audio.');
            }
            const spoken = (data.text ?? '').trim();
            if (spoken && mountedRef.current) {
              const next = joinTranscript(latestValueRef.current, spoken);
              latestValueRef.current = next;
              onChangeRef.current(next);
              triggerTypingGlow();
            }
          } catch (err) {
            if (mountedRef.current) {
              setMicError(err instanceof Error ? err.message : 'Transcription failed.');
            }
          } finally {
            if (mountedRef.current) {
              setPendingJobs((n) => Math.max(0, n - 1));
            }
          }
        })
        .catch(() => {
          if (mountedRef.current) {
            setPendingJobs((n) => Math.max(0, n - 1));
          }
        });
    },
    [triggerTypingGlow]
  );

  const teardownAudio = useCallback(() => {
    if (processorNodeRef.current) {
      processorNodeRef.current.onaudioprocess = null;
      try {
        processorNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorNodeRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      sourceNodeRef.current = null;
    }
    if (zeroGainRef.current) {
      try {
        zeroGainRef.current.disconnect();
      } catch {
        // Ignore
      }
      zeroGainRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const closeLiveWs = useCallback((graceful: boolean) => {
    const ws = wsRef.current;
    wsActiveRef.current = false;
    if (!ws) return;

    if (graceful && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ type: 'stop' }));
      } catch {
        // Ignore send error
      }
      wsRef.current = null;
      window.setTimeout(() => {
        try {
          if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
            ws.close();
          }
        } catch {
          // Ignore
        }
      }, 450);
    } else {
      wsRef.current = null;
      try {
        ws.close();
      } catch {
        // Ignore
      }
    }
  }, []);

  const stopMic = useCallback(
    (flushRemaining: boolean) => {
      if (!listeningRef.current) {
        teardownAudio();
        closeLiveWs(false);
        return;
      }
      listeningRef.current = false;

      const wasWsLive = wsActiveRef.current;
      const remainingChunks = pcmChunksRef.current;
      const sampleRate = inputSampleRateRef.current;
      pcmChunksRef.current = [];
      chunkHasSpeechRef.current = false;

      teardownAudio();
      closeLiveWs(flushRemaining && wasWsLive);

      // Commit any lingering interim text immediately on stop
      if (interimTextRef.current.trim()) {
        committedTextRef.current = `${committedTextRef.current} ${interimTextRef.current}`.trim();
        interimTextRef.current = '';
        renderLiveTranscript();
      }

      if (mountedRef.current) {
        setIsListening(false);
        setVoiceLevel(0);
      }

      if (!wasWsLive && flushRemaining && remainingChunks.length > 0) {
        enqueueFallbackTranscription(remainingChunks, sampleRate);
      }
    },
    [closeLiveWs, enqueueFallbackTranscription, renderLiveTranscript, teardownAudio]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
      stopMic(false);
    };
  }, [stopMic]);

  const openLiveWebSocket = useCallback(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/transcribe`;
    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      wsActiveRef.current = false;
      return;
    }

    wsRef.current = ws;
    wsActiveRef.current = true;

    ws.onmessage = (event) => {
      if (!mountedRef.current) return;
      try {
        const msg = JSON.parse(String(event.data)) as {
          type?: string;
          text?: string;
          message?: string;
        };
        if (msg.type === 'interim' && typeof msg.text === 'string') {
          interimTextRef.current = msg.text;
          renderLiveTranscript();
        } else if (msg.type === 'final' && typeof msg.text === 'string') {
          const piece = msg.text.trim();
          if (piece) {
            committedTextRef.current = `${committedTextRef.current} ${piece}`.trim();
          }
          interimTextRef.current = '';
          renderLiveTranscript();
        } else if (msg.type === 'error') {
          // Drop back to fast chunked HTTP transcription seamlessly
          wsActiveRef.current = false;
          try {
            ws.close();
          } catch {
            // Ignore
          }
          if (wsRef.current === ws) wsRef.current = null;
        }
      } catch {
        // Ignore non-JSON frame
      }
    };

    ws.onerror = () => {
      wsActiveRef.current = false;
      if (wsRef.current === ws) wsRef.current = null;
    };

    ws.onclose = () => {
      if (wsRef.current === ws) {
        wsRef.current = null;
        wsActiveRef.current = false;
      }
    };
  }, [renderLiveTranscript]);

  const startMic = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone is not available in this browser.');
      return;
    }

    setMicError(null);
    baseTextRef.current = latestValueRef.current.trimEnd();
    committedTextRef.current = '';
    interimTextRef.current = '';

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        stream.getTracks().forEach((t) => t.stop());
        setMicError('Audio capture is not supported here.');
        return;
      }

      // Start the instant real-time WebSocket stream immediately
      openLiveWebSocket();

      const audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const source = audioCtx.createMediaStreamSource(stream);
      // 2048 frames (~42ms at 48kHz) delivers near-instant streaming words!
      const processor = audioCtx.createScriptProcessor(2048, 1, 1);
      const zeroGain = audioCtx.createGain();
      zeroGain.gain.value = 0;

      inputSampleRateRef.current = audioCtx.sampleRate;
      pcmChunksRef.current = [];
      chunkStartMsRef.current = Date.now();
      chunkHasSpeechRef.current = false;
      lastSpeechMsRef.current = 0;

      let wsAccum: Float32Array[] = [];
      let wsAccumSamples = 0;
      const wsSendThreshold = Math.round(audioCtx.sampleRate * 0.08); // ~80ms per frame

      processor.onaudioprocess = (event: AudioProcessingEvent) => {
        if (!listeningRef.current) return;
        const inputData = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(inputData.length);
        let sumSq = 0;
        for (let i = 0; i < inputData.length; i++) {
          const s = inputData[i];
          copy[i] = s;
          sumSq += s * s;
        }
        const rms = Math.sqrt(sumSq / inputData.length);

        const now = Date.now();
        if (now - lastLevelUpdateMsRef.current > 60) {
          lastLevelUpdateMsRef.current = now;
          const level = Math.min(1, Math.max(0, (rms - 0.004) / 0.14));
          if (mountedRef.current) setVoiceLevel(level);
        }

        // Primary path: ultra-fast real-time WebSocket streaming (gemini-3.5-transcribe-live)
        const ws = wsRef.current;
        if (wsActiveRef.current && ws && ws.readyState === WebSocket.OPEN) {
          wsAccum.push(copy);
          wsAccumSamples += copy.length;
          if (wsAccumSamples >= wsSendThreshold) {
            const merged = new Float32Array(wsAccumSamples);
            let off = 0;
            for (const c of wsAccum) {
              merged.set(c, off);
              off += c.length;
            }
            wsAccum = [];
            wsAccumSamples = 0;
            const audioB64 = downsampleToInt16Base64(merged, inputSampleRateRef.current);
            try {
              ws.send(JSON.stringify({ audio: audioB64 }));
            } catch {
              // Fall through to HTTP fallback if socket closed mid-write
            }
          }
          return;
        }

        // While WS is still connecting, buffer silently for ~0.5s before using HTTP fallback
        if (wsActiveRef.current && ws && ws.readyState === WebSocket.CONNECTING) {
          wsAccum.push(copy);
          wsAccumSamples += copy.length;
          if (wsAccumSamples < audioCtx.sampleRate * 1.5) {
            return;
          }
        }

        // Fast HTTP fallback path (snappy 450ms pause flush, 2.6s continuous flush)
        pcmChunksRef.current.push(copy);
        if (rms > 0.011) {
          chunkHasSpeechRef.current = true;
          lastSpeechMsRef.current = now;
        }
        const chunkAgeMs = now - chunkStartMsRef.current;
        const silenceMs = lastSpeechMsRef.current > 0 ? now - lastSpeechMsRef.current : 0;

        const pauseFlush =
          chunkHasSpeechRef.current && chunkAgeMs > 450 && silenceMs >= 450;
        const maxChunkFlush = chunkHasSpeechRef.current && chunkAgeMs >= 2600;

        if (pauseFlush || maxChunkFlush) {
          const batch = pcmChunksRef.current;
          pcmChunksRef.current = [];
          chunkStartMsRef.current = now;
          chunkHasSpeechRef.current = false;
          lastSpeechMsRef.current = 0;
          enqueueFallbackTranscription(batch, inputSampleRateRef.current);
        }
      };

      source.connect(processor);
      processor.connect(zeroGain);
      zeroGain.connect(audioCtx.destination);

      mediaStreamRef.current = stream;
      audioCtxRef.current = audioCtx;
      sourceNodeRef.current = source;
      processorNodeRef.current = processor;
      zeroGainRef.current = zeroGain;
      listeningRef.current = true;

      if (mountedRef.current) {
        setIsListening(true);
      }
    } catch (err) {
      closeLiveWs(false);
      teardownAudio();
      listeningRef.current = false;
      if (mountedRef.current) {
        setIsListening(false);
        const name = (err as { name?: string })?.name ?? '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setMicError('Mic blocked — allow Microphone in your browser permissions.');
        } else if (name === 'NotFoundError') {
          setMicError('No microphone detected.');
        } else {
          setMicError('Could not start microphone.');
        }
      }
    }
  }, [closeLiveWs, enqueueFallbackTranscription, openLiveWebSocket, teardownAudio]);

  const toggleMic = () => {
    if (isListening) {
      stopMic(true);
    } else {
      void startMic();
    }
  };

  const handleChange = (next: string) => {
    onChange(next);
    if (isListening) {
      // If user edits manually while mic is live, keep their edit as the new base
      baseTextRef.current = next.trimEnd();
      committedTextRef.current = '';
      interimTextRef.current = '';
    }
    if (next.length > 0) {
      triggerTypingGlow();
    } else {
      setIsTyping(false);
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
    }
  };

  const handleSubmitClick = () => {
    if (isListening) {
      stopMic(false);
    }
    setIsTyping(false);
    onSubmit();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && value.trim()) {
        handleSubmitClick();
      }
    }
  };

  const isTranscribing = pendingJobs > 0;
  const canSend = value.trim().length > 0 && !isStreaming;
  const hasText = value.trim().length > 0;
  const warmState = isFocused || hasText || isListening;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border bg-[#10121B]/92 backdrop-blur-md transition-all duration-300 ${
        isListening
          ? 'border-[#FF3B5C]/80 shadow-[0_0_26px_-3px_rgba(255,59,92,0.48),0_20px_70px_-25px_rgba(0,0,0,0.85)]'
          : isTyping
            ? 'border-[#F5BE6B]/85 shadow-[0_0_26px_-3px_rgba(245,190,107,0.58),0_0_58px_-12px_rgba(232,163,61,0.42),inset_0_0_24px_-10px_rgba(245,190,107,0.3)]'
            : warmState
              ? 'border-[#E8A33D]/55 shadow-[0_0_22px_-6px_rgba(232,163,61,0.34),0_20px_70px_-25px_rgba(0,0,0,0.85)]'
              : variant === 'hero'
                ? 'border-white/18 shadow-[0_20px_70px_-25px_rgba(0,0,0,0.85)]'
                : 'border-white/14'
      }`}
    >
      {/* Golden or crimson inner radial sheen */}
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
          isTyping ? 'opacity-100' : warmState ? 'opacity-45' : 'opacity-0'
        }`}
        style={{
          background: isListening
            ? 'radial-gradient(ellipse at 85% 50%, rgba(255, 59, 92, 0.14) 0%, rgba(16, 18, 27, 0) 68%)'
            : 'radial-gradient(ellipse at 50% 0%, rgba(245, 190, 107, 0.16) 0%, rgba(232, 163, 61, 0.05) 48%, rgba(16, 18, 27, 0) 78%)',
        }}
        aria-hidden="true"
      />

      {/* Animated golden silk edge shimmer sliding across top while typing */}
      {isTyping && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] overflow-hidden"
          aria-hidden="true"
        >
          <div className="silk-edge-glide h-full w-2/5 bg-gradient-to-r from-transparent via-[#FFE099] to-transparent" />
        </div>
      )}

      {/* Corner spider-web artwork inside the search bar */}
      <CornerWeb position="top-right" lit={isTyping || isListening} active={warmState} />
      <CornerWeb position="bottom-right" lit={isTyping || isListening} active={warmState} />

      <div className="relative z-10 flex items-stretch">
        {/* Left column: textarea + mode segmented bar */}
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div className="px-4 pt-3.5 pb-1.5">
            <textarea
              ref={ref}
              rows={1}
              value={value}
              onChange={(e) => handleChange(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              onKeyDown={handleKeyDown}
              autoFocus={autoFocus}
              placeholder={isListening ? 'Listening… speak now' : 'Ask anything spidey'}
              aria-label="Ask anything spidey"
              className="silk-scroll silk-text-glow max-h-[180px] min-h-[28px] w-full resize-none bg-transparent text-[0.96875rem] leading-relaxed caret-[#F5BE6B] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 px-3 pt-1 pb-2.5">
            {/* Functional mode segmented control */}
            <div
              className="flex items-center gap-0.5 rounded-lg bg-[#0A0C12]/90 p-0.5"
              role="group"
              aria-label="Response mode"
            >
              {MODES.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    title={m.title}
                    onClick={() => onModeChange(m.id)}
                    className={`cursor-pointer whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D] ${
                      active
                        ? 'bg-[#1D212E] text-[#F5BE6B]'
                        : 'text-[#8D97A8] hover:text-[#E8ECF2]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {isListening && (
              <span className="inline-flex items-center gap-2 text-xs font-medium text-[#FF8599]">
                <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
                  {LEVEL_BAR_WEIGHTS.map((w, idx) => {
                    const pct = Math.max(22, Math.min(100, Math.round(voiceLevel * w * 100 + 20)));
                    return (
                      <span
                        key={idx}
                        className="w-[3px] rounded-full bg-[#FF3B5C] transition-all duration-75"
                        style={{ height: `${pct}%` }}
                      />
                    );
                  })}
                </span>
                <span>Listening…</span>
              </span>
            )}

            {isTranscribing && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5BE6B]">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Writing…</span>
              </span>
            )}

            {micError && !isTranscribing && (
              <button
                type="button"
                onClick={() => setMicError(null)}
                className="cursor-pointer truncate text-left text-xs text-rose-300 hover:text-rose-200"
                title="Click to dismiss"
              >
                {micError}
              </button>
            )}
          </div>
        </div>

        {/* Right column: Mic toggle directly ON TOP of Send / Stop button */}
        <div className="flex shrink-0 flex-col items-center justify-end gap-2 py-2.5 pr-3 pl-1">
          <button
            type="button"
            onClick={toggleMic}
            aria-pressed={isListening}
            aria-label={isListening ? 'Disable microphone' : 'Enable microphone'}
            title={
              isListening
                ? 'Mic enabled — click to disable'
                : 'Enable mic (instant live voice typing)'
            }
            className={`relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B5C] ${
              isListening
                ? 'border-[#FF3B5C] bg-[#FF2D55] text-white shadow-[0_0_18px_-2px_rgba(255,45,85,0.85)] hover:bg-[#FF3B5C]'
                : isTranscribing
                  ? 'border-[#F5BE6B]/55 bg-[#1B1810] text-[#F5BE6B]'
                  : 'border-white/14 bg-[#161925]/95 text-[#A3AEBF] hover:border-[#E8A33D]/60 hover:bg-[#1D2130] hover:text-[#F5BE6B]'
            }`}
          >
            {isListening && (
              <span
                className="pointer-events-none absolute -inset-0.5 motion-safe:animate-ping rounded-xl border border-[#FF3B5C]/60"
                aria-hidden="true"
              />
            )}
            {isListening ? (
              <Mic className="h-4 w-4" strokeWidth={2.2} />
            ) : isTranscribing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MicOff className="h-4 w-4" strokeWidth={2} />
            )}
          </button>

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/18 bg-[#1B1F2C] text-[#F8FAFC] transition-colors hover:border-[#E8A33D]/60 hover:text-[#F5BE6B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8A33D]"
              aria-label="Stop response"
              title="Stop"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmitClick}
              disabled={!canSend}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5BE6B] ${
                canSend
                  ? isTyping
                    ? 'cursor-pointer bg-[#F5BE6B] text-[#090A0F] shadow-[0_0_16px_-2px_rgba(245,190,107,0.75)] hover:bg-[#FFD98E]'
                    : 'cursor-pointer bg-[#E8A33D] text-[#090A0F] hover:bg-[#F5BE6B]'
                  : 'cursor-not-allowed bg-white/8 text-[#636C7E]'
              }`}
              aria-label="Send question"
              title="Send (Enter)"
            >
              <ArrowUp className="h-4.5 w-4.5" strokeWidth={2.3} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
