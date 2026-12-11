/// <reference lib="webworker" />

import { pipeline, env } from "@huggingface/transformers";

// Always fetch quantized ONNX weights from Hugging Face Hub and cache via Browser Cache API
env.allowLocalModels = false;
env.useBrowserCache = true;

type AsrPipeline = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text: string } | { text: string }[]>;

let transcriber: AsrPipeline | null = null;
let loadingPromise: Promise<AsrPipeline> | null = null;
let activeDevice: "webgpu" | "wasm" = "wasm";

const MODEL_ID = "onnx-community/whisper-tiny.en";

async function detectDevice(): Promise<"webgpu" | "wasm"> {
  try {
    const nav = self.navigator as Navigator & {
      gpu?: { requestAdapter: () => Promise<unknown | null> };
    };
    if (nav?.gpu) {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) return "webgpu";
    }
  } catch {
    // Fallback to WASM
  }
  return "wasm";
}

async function getTranscriber(): Promise<AsrPipeline> {
  if (transcriber) return transcriber;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const preferred = await detectDevice();
    activeDevice = preferred;

    const progress_callback = (info: {
      status?: string;
      progress?: number;
      file?: string;
    }) => {
      if (info.status === "progress" && typeof info.progress === "number") {
        self.postMessage({
          type: "progress",
          progress: Math.round(info.progress),
          file: info.file || "",
        });
      }
    };

    try {
      const pipe = await pipeline("automatic-speech-recognition", MODEL_ID, {
        device: preferred,
        dtype: preferred === "webgpu" ? "fp32" : "q8",
        progress_callback,
      });
      transcriber = pipe as unknown as AsrPipeline;
      return transcriber;
    } catch {
      // Retry on WASM q8 if WebGPU failed
      activeDevice = "wasm";
      const pipe = await pipeline("automatic-speech-recognition", MODEL_ID, {
        device: "wasm",
        dtype: "q8",
        progress_callback,
      });
      transcriber = pipe as unknown as AsrPipeline;
      return transcriber;
    }
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

self.addEventListener("message", async (event: MessageEvent) => {
  const data = event.data as
    | { type: "preload" }
    | { type: "transcribe"; audio: Float32Array; requestId: string };

  if (data.type === "preload") {
    try {
      self.postMessage({ type: "status", status: "loading" });
      await getTranscriber();
      self.postMessage({
        type: "status",
        status: "ready",
        device: activeDevice,
      });
    } catch (err) {
      self.postMessage({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not initialize local Whisper model.",
      });
    }
    return;
  }

  if (data.type === "transcribe") {
    const started = performance.now();
    try {
      self.postMessage({ type: "status", status: "transcribing" });
      const pipe = await getTranscriber();
      const output = await pipe(data.audio, {
        chunk_length_s: 30,
        stride_length_s: 5,
      });
      const text = Array.isArray(output)
        ? output.map((o) => o.text).join(" ").trim()
        : (output?.text || "").trim();

      self.postMessage({
        type: "result",
        requestId: data.requestId,
        text,
        device: activeDevice,
        durationMs: Math.round(performance.now() - started),
      });
      self.postMessage({
        type: "status",
        status: "ready",
        device: activeDevice,
      });
    } catch (err) {
      self.postMessage({
        type: "error",
        requestId: data.requestId,
        message:
          err instanceof Error ? err.message : "Local transcription failed.",
      });
    }
  }
});
