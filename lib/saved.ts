/**
 * The app used to be called Murmur. What was saved under that name is still read
 * until something is saved under the new one.
 */
export const oldKey = (key: string) => key.replace(/^outloud\./, "murmur.");

export function readSaved(storage: Pick<Storage, "getItem">, key: string): string | null {
  return storage.getItem(key) ?? storage.getItem(oldKey(key));
}
