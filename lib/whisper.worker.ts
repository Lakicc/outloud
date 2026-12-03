/**
 * Runs Whisper (tiny, English) in the browser through transformers.js.
 * Used when the browser has no built-in speech recognition, such as Firefox.
 * The model (about 40 MB) downloads on first use and is cached by the browser.
 */
import { env, pipeline } from "@huggingface/transformers";

env.allowLocalModels = false;

type Transcriber = (
  audio: Float32Array,
  options?: Record<string, unknown>,
) => Promise<{ text: string } | { text: string }[]>;

type CreatePipeline = (task: string, model: string, options: object) => Promise<unknown>;

const post = (message: unknown) => (self as unknown as { postMessage(m: unknown): void }).postMessage(message);

let transcriber: Promise<Transcriber> | null = null;

function load(): Promise<Transcriber> {
  transcriber ??= (pipeline as unknown as CreatePipeline)("automatic-speech-recognition", "Xenova/whisper-tiny.en", {
    progress_callback: (p: { status?: string; progress?: number }) => {
      if (p.status === "progress" && typeof p.progress === "number") {
        post({ type: "progress", progress: Math.round(p.progress) });
      }
    },
  }).then((t) => t as Transcriber);

  // Let a failed download be retried next time.
  transcriber.catch(() => {
    transcriber = null;
  });
  return transcriber;
}

self.addEventListener("message", async (event: MessageEvent) => {
  const message = event.data as { type: "load" } | { type: "transcribe"; id: number; audio: Float32Array };
  try {
    if (message.type === "load") {
      await load();
      post({ type: "ready" });
    } else if (message.type === "transcribe") {
      const run = await load();
      post({ type: "ready" });
      const output = await run(message.audio, { chunk_length_s: 30 });
      const text = Array.isArray(output) ? output.map((o) => o.text).join(" ") : output.text;
      post({ type: "result", id: message.id, text: text.trim() });
    }
  } catch (error) {
    post({ type: "error", message: error instanceof Error ? error.message : String(error) });
  }
});
