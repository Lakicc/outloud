import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEVICE_TTL_MS, type Device } from "./core";

type Data = Record<string, Device>;

const file = () => process.env.PUSH_STORE_PATH || path.join(process.cwd(), ".data", "push.json");

export const deviceId = (endpoint: string) => createHash("sha256").update(endpoint).digest("hex").slice(0, 32);

async function read(): Promise<Data> {
  try {
    const parsed: unknown = JSON.parse(await readFile(/*turbopackIgnore: true*/ file(), "utf8"));
    return parsed && typeof parsed === "object" ? (parsed as Data) : {};
  } catch {
    return {};
  }
}

async function write(data: Data) {
  const target = file();
  await mkdir(/*turbopackIgnore: true*/ path.dirname(target), { recursive: true });
  const temp = `${target}.${process.pid}.tmp`;
  await writeFile(/*turbopackIgnore: true*/ temp, JSON.stringify(data));
  await rename(/*turbopackIgnore: true*/ temp, /*turbopackIgnore: true*/ target);
}

// Requests in one process take turns, so two writes can't overwrite each other.
let queue: Promise<unknown> = Promise.resolve();

/** Reads the store, lets `change` edit it, and saves the result. */
export function updateStore<T>(change: (data: Data) => T | Promise<T>, now: number): Promise<T> {
  const run = queue.then(async () => {
    const data = await read();
    for (const [id, device] of Object.entries(data)) {
      if (now - device.updatedAt > DEVICE_TTL_MS) delete data[id];
    }
    const result = await change(data);
    await write(data);
    return result;
  });
  queue = run.catch(() => {});
  return run;
}
