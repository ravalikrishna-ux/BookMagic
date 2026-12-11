"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type WhisperEngineStatus =
  | "idle"
  | "loading"
  | "ready"
  | "recording"
  | "transcribing"
  | "fallback_speech"
  | "error";

export interface UseLocalWhisperResult {
  status: WhisperEngineStatus;
  downloadProgress: number;
  device: "webgpu" | "wasm" | "browser" | null;
  isRecording: boolean;
  elapsedSec: number;
  waveform: number[];
  error: string | null;
  preload: () => void;
  startRecording: (onTranscript: (text: string) => void) => Promise<void>;
  stopRecording: () => void;
}

const MAX_RECORD_SECONDS = 90;
const TARGET_SAMPLE_RATE = 16000;

function resampleTo16kMono(
  input: Float32Array,
  sourceRate: number
): Float32Array {
  if (sourceRate === TARGET_SAMPLE_RATE) return input;
  const ratio = sourceRate / TARGET_SAMPLE_RATE;
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const result = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const srcIdx = i * ratio;
    const low = Math.floor(srcIdx);
    const high = Math.min(low + 1, input.length - 1);
    const weight = srcIdx - low;
    result[i] = input[low] * (1 - weight) + input[high] * weight;
  }
  return result;
}

function concatFloat32(chunks: Float32Array[]): Float32Array {
  const total = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

export function useLocalWhisper(): UseLocalWhisperResult {
  const [status, setStatus] = useState<WhisperEngineStatus>("idle");
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [device, setDevice] = useState<"webgpu" | "wasm" | "browser" | null>(
    null
  );
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [waveform, setWaveform] = useState<number[]>(() =>
    Array.from({ length: 16 }, () => 0.12)
  );
  const [error, setError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const callbackMapRef = useRef<Map<string, (text: string) => void>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const timerRef = useRef<number | null>(null);
  const activeCallbackRef = useRef<((text: string) => void) | null>(null);
  const fallbackRecRef = useRef<{
    stop: () => void;
  } | null>(null);

  const ensureWorker = useCallback((): Worker | null => {
    if (typeof window === "undefined" || typeof Worker === "undefined") {
      return null;
    }
    if (workerRef.current) return workerRef.current;

    try {
      const worker = new Worker(
        new URL("../workers/whisper.worker.ts", import.meta.url),
        { type: "module" }
      );
      worker.onmessage = (event: MessageEvent) => {
        const msg = event.data;
        if (msg.type === "progress") {
          setDownloadProgress(msg.progress);
          setStatus((prev) => (prev === "recording" ? prev : "loading"));
        } else if (msg.type === "status") {
          if (msg.device) setDevice(msg.device);
          if (msg.status === "ready") {
            setDownloadProgress(100);
            setStatus((prev) => (prev === "recording" ? prev : "ready"));
          } else if (msg.status === "loading") {
            setStatus((prev) => (prev === "recording" ? prev : "loading"));
          } else if (msg.status === "transcribing") {
            setStatus("transcribing");
          }
        } else if (msg.type === "result") {
          if (msg.device) setDevice(msg.device);
          const cb = callbackMapRef.current.get(msg.requestId);
          if (cb) {
            callbackMapRef.current.delete(msg.requestId);
            cb(msg.text || "");
          }
          setStatus("ready");
        } else if (msg.type === "error") {
          setError(msg.message || "Local Whisper unavailable.");
          setStatus("error");
        }
      };
      worker.onerror = () => {
        setError("Local Whisper worker could not start on this browser.");
        setStatus("error");
      };
      workerRef.current = worker;
      return worker;
    } catch {
      return null;
    }
  }, []);

  const preload = useCallback(() => {
    const worker = ensureWorker();
    if (!worker) return;
    setStatus((prev) => (prev === "idle" ? "loading" : prev));
    worker.postMessage({ type: "preload" });
  }, [ensureWorker]);

  const cleanupAudio = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
    setWaveform(Array.from({ length: 16 }, () => 0.12));
  }, []);

  const stopRecording = useCallback(() => {
    if (fallbackRecRef.current) {
      try {
        fallbackRecRef.current.stop();
      } catch {
        // ignore
      }
      fallbackRecRef.current = null;
      cleanupAudio();
      return;
    }

    if (!isRecording) return;
    const sampleRate = audioCtxRef.current?.sampleRate || 48000;
    const chunks = pcmChunksRef.current;
    pcmChunksRef.current = [];
    const cb = activeCallbackRef.current;
    activeCallbackRef.current = null;

    cleanupAudio();

    if (!chunks.length || !cb) {
      setStatus((prev) => (prev === "recording" ? "ready" : prev));
      return;
    }

    const merged = concatFloat32(chunks);
    // Require at least ~0.25s of audio
    if (merged.length < sampleRate * 0.25) {
      setError("Hold a little longer to capture your voice memory.");
      setStatus("ready");
      return;
    }

    const resampled = resampleTo16kMono(merged, sampleRate);
    const worker = ensureWorker();
    if (!worker) {
      setError("Local speech engine unavailable in this browser.");
      setStatus("error");
      return;
    }

    const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    callbackMapRef.current.set(requestId, cb);
    setStatus("transcribing");
    worker.postMessage(
      { type: "transcribe", audio: resampled, requestId },
      [resampled.buffer]
    );
  }, [cleanupAudio, ensureWorker, isRecording]);

  const startRecording = useCallback(
    async (onTranscript: (text: string) => void) => {
      setError(null);
      activeCallbackRef.current = onTranscript;
      setElapsedSec(0);

      // If worker previously errored, attempt browser SpeechRecognition fallback
      if (status === "error") {
        const w = window as unknown as {
          SpeechRecognition?: new () => {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: (e: {
              results: ArrayLike<ArrayLike<{ transcript: string }>>;
            }) => void;
            onerror: () => void;
            onend: () => void;
            start: () => void;
            stop: () => void;
          };
          webkitSpeechRecognition?: new () => {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: (e: {
              results: ArrayLike<ArrayLike<{ transcript: string }>>;
            }) => void;
            onerror: () => void;
            onend: () => void;
            start: () => void;
            stop: () => void;
          };
        };
        const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
        if (SpeechRec) {
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.interimResults = false;
          rec.lang = "en-US";
          let collected = "";
          rec.onresult = (e) => {
            for (let i = 0; i < e.results.length; i++) {
              collected += ` ${e.results[i][0]?.transcript || ""}`;
            }
          };
          rec.onend = () => {
            if (collected.trim()) onTranscript(collected.trim());
            setStatus("fallback_speech");
            setIsRecording(false);
          };
          rec.onerror = () => {
            setError("Microphone unavailable. Use Mad-Libs or type directly.");
            setIsRecording(false);
          };
          fallbackRecRef.current = rec;
          setDevice("browser");
          setIsRecording(true);
          setStatus("recording");
          rec.start();
          return;
        }
      }

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setError(
          "Microphone access isn't supported here. You can type or use Mad-Libs instead."
        );
        return;
      }

      try {
        // Warm up worker in parallel with mic start
        ensureWorker();

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
        streamRef.current = stream;

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const audioCtx = new AudioCtx();
        audioCtxRef.current = audioCtx;

        const source = audioCtx.createMediaStreamSource(stream);
        const processor = audioCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;
        pcmChunksRef.current = [];

        processor.onaudioprocess = (e) => {
          const channel = e.inputBuffer.getChannelData(0);
          const copy = new Float32Array(channel.length);
          copy.set(channel);
          pcmChunksRef.current.push(copy);

          // Compute RMS amplitude for live waveform
          let sumSq = 0;
          for (let i = 0; i < channel.length; i += 4) {
            sumSq += channel[i] * channel[i];
          }
          const rms = Math.sqrt(sumSq / (channel.length / 4));
          const normalized = Math.min(1, Math.max(0.1, rms * 6.5));
          setWaveform((prev) => [...prev.slice(1), normalized]);
        };

        source.connect(processor);
        processor.connect(audioCtx.destination);

        setIsRecording(true);
        setStatus("recording");

        const startedAt = Date.now();
        timerRef.current = window.setInterval(() => {
          const secs = Math.floor((Date.now() - startedAt) / 1000);
          setElapsedSec(secs);
          if (secs >= MAX_RECORD_SECONDS) {
            stopRecording();
          }
        }, 250);
      } catch (err) {
        cleanupAudio();
        setError(
          err instanceof Error && err.name === "NotAllowedError"
            ? "Microphone permission was denied. Switch to Mad-Libs or allow mic access."
            : "Could not access microphone. Try Mad-Libs or typing your memory."
        );
      }
    },
    [cleanupAudio, ensureWorker, status, stopRecording]
  );

  useEffect(() => {
    return () => {
      cleanupAudio();
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, [cleanupAudio]);

  return {
    status,
    downloadProgress,
    device,
    isRecording,
    elapsedSec,
    waveform,
    error,
    preload,
    startRecording,
    stopRecording,
  };
}
