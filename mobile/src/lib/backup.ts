import { backupFileName, createBackup, parseBackup } from "@shared/data";
import type { Task } from "@shared/types";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/** Backups use the same file format as the web app, so a list can move between the two. */

export async function exportBackup(tasks: Task[]) {
  const file = new File(Paths.cache, backupFileName());
  file.create({ overwrite: true });
  file.write(JSON.stringify(createBackup(tasks), null, 2));
  await Sharing.shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json" });
}

/** Lets the person choose a backup file. Returns null when they back out. */
export async function pickBackup() {
  const picked = await DocumentPicker.getDocumentAsync({ type: "application/json", copyToCacheDirectory: true });
  if (picked.canceled) return null;
  return parseBackup(await new File(picked.assets[0].uri).text());
}
