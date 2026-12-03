/**
 * A random id. `crypto.randomUUID` only exists on HTTPS and localhost, so opening the app
 * over a home network (http://192.168.x.x) needs the fallback.
 */
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
