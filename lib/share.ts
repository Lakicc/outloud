import { sanitizeTask } from "./data";
import { newId } from "./id";
import type { Task } from "./types";

export { shareText } from "./format";

/**
 * Sharing a list without a server: the list is compressed into the link's #fragment,
 * which browsers never send over the network. Whoever opens the link gets a copy.
 */

/** Past this many characters of fragment, some chat apps and servers start cutting links. */
export const LINK_SOFT_LIMIT = 6000;
const MAX_UNPACKED_BYTES = 512 * 1024;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  void writer.write(bytes as BufferSource).catch(() => {});
  void writer.close().catch(() => {});
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = stream.readable.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_UNPACKED_BYTES) {
      await reader.cancel();
      throw new Error("too large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/** Turns tasks into a short string for a link. Only what is worth sharing is kept. */
export async function encodeShare(tasks: Task[]): Promise<string> {
  const slim = tasks.map((t) => ({
    title: t.title,
    due: t.due,
    hasTime: t.hasTime,
    priority: t.priority,
    tags: t.tags,
    ...(t.notes ? { notes: t.notes } : {}),
    ...(t.repeat ? { repeat: t.repeat } : {}),
    ...(t.subtasks?.length ? { subtasks: t.subtasks.map((s) => ({ title: s.title, done: s.done })) } : {}),
  }));
  const packed = await pipe(new TextEncoder().encode(JSON.stringify(slim)), new CompressionStream("gzip"));
  return toBase64Url(packed);
}

/** Reads a string made by `encodeShare`. Returns null for anything that is not a shared list. */
export async function decodeShare(payload: string): Promise<Task[] | null> {
  try {
    const raw = await pipe(fromBase64Url(payload), new DecompressionStream("gzip"));
    const data: unknown = JSON.parse(new TextDecoder().decode(raw));
    if (!Array.isArray(data)) return null;
    const now = Date.now();
    const tasks = data
      .slice(0, 200)
      .map((item, i) => {
        const entry = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
        // Shared lists carry no ids or completion: every task arrives as new and open.
        return sanitizeTask({ ...entry, id: newId(), done: false, createdAt: now - i });
      })
      .filter((t): t is Task => t !== null);
    return tasks.length ? tasks : null;
  } catch {
    return null;
  }
}

export function shareUrl(origin: string, payload: string): string {
  return `${origin}/share#d=${payload}`;
}

/** The payload from a link's fragment ("#d=..."), or null. */
export function payloadFromHash(hash: string): string | null {
  const match = hash.match(/^#?d=([A-Za-z0-9_-]+)$/);
  return match ? match[1] : null;
}
