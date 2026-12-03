import { useEffect, useState, type ReactNode } from "react";
import { AppState, BackHandler, Linking, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeOut, Keyframe } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { clearCompleted, exportList, importList, shareList, toggleReminders } from "@/lib/list-actions";
import { getPermission, type Permission } from "@/lib/notifications";
import { setPref, usePrefs, type ThemePref } from "@/lib/prefs";
import { useColors } from "@/lib/theme";
import { hasLiveVoice } from "@/lib/voice";
import { BellIcon, DownloadIcon, ShareIcon, TrashIcon, UploadIcon, type Icon } from "./Icons";
import { EASE, Segmented, Switch, T } from "./ui";

const drop = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: -6 }, { scale: 0.97 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: EASE },
});

function Setting({
  icon: Glyph,
  title,
  note,
  value,
  onChange,
  onNotePress,
}: {
  icon?: Icon;
  title: string;
  note: string;
  value: boolean;
  onChange: () => void;
  onNotePress?: () => void;
}) {
  const c = useColors();
  return (
    <View style={styles.setting}>
      {Glyph && (
        <View style={{ marginTop: 1 }}>
          <Glyph size={18} color={c.muted} />
        </View>
      )}
      <Pressable style={{ flex: 1 }} disabled={!onNotePress} onPress={onNotePress}>
        <T weight="medium">{title}</T>
        <T size={12.5} color={c.muted} style={styles.note}>
          {note}
        </T>
      </Pressable>
      <View style={styles.switch}>
        <Switch value={value} onChange={onChange} label={title} />
      </View>
    </View>
  );
}

function Action({ icon: Glyph, children, onPress, disabled }: { icon: Icon; children: ReactNode; onPress: () => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.action, pressed && { backgroundColor: c.hover }, disabled && { opacity: 0.4 }]}
    >
      <Glyph size={18} color={c.muted} />
      <T>{children}</T>
    </Pressable>
  );
}

/** The settings popover under the dots button. */
export function Menu({ hasDone, onClose }: { hasDone: boolean; onClose: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const prefs = usePrefs();
  const [permission, setPermission] = useState<Permission>("undetermined");

  useEffect(() => {
    const refresh = () => void getPermission().then(setPermission);
    refresh();
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => {
      app.remove();
      back.remove();
    };
  }, [onClose]);

  const blocked = prefs.reminders && permission === "denied";
  const reminderNote =
    permission === "unsupported"
      ? "Not supported in a browser."
      : permission === "denied"
        ? "Notifications are off. Tap here to open the phone's settings."
        : permission === "granted"
          ? "Notifies you when a task is due, even with the app closed."
          : "You'll be asked to allow notifications.";

  const run = (action: () => unknown) => () => {
    onClose();
    void action();
  };

  const top = insets.top + 50;

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close menu" style={StyleSheet.absoluteFill} />
      <Animated.View
        entering={drop.duration(300)}
        exiting={FadeOut.duration(150)}
        style={[styles.card, { top, maxHeight: height - top - insets.bottom - 12, backgroundColor: c.card, borderColor: c.edge }]}
      >
        <ScrollView contentContainerStyle={styles.content} bounces={false}>
          <Setting
            icon={BellIcon}
            title="Reminders"
            note={reminderNote}
            value={prefs.reminders}
            onChange={() => void toggleReminders().then(() => getPermission().then(setPermission))}
            onNotePress={blocked ? () => void Linking.openSettings() : undefined}
          />
          <Setting
            title="Split into several tasks"
            note="One sentence can add more than one."
            value={prefs.multi}
            onChange={() => setPref("multi", !prefs.multi)}
          />
          {hasLiveVoice && (
            <Setting
              title="Review voice first"
              note="Shows what was heard before adding."
              value={prefs.reviewVoice}
              onChange={() => setPref("reviewVoice", !prefs.reviewVoice)}
            />
          )}

          <View style={styles.appearance}>
            <T size={12.5} weight="medium" color={c.muted}>
              Appearance
            </T>
            <Segmented<ThemePref>
              value={prefs.theme}
              onChange={(theme) => setPref("theme", theme)}
              options={[
                { value: "system", label: "System" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: c.line }]} />

          <Action icon={ShareIcon} onPress={run(shareList)}>
            Share a list
          </Action>
          <Action icon={DownloadIcon} onPress={run(exportList)}>
            Export backup (JSON)
          </Action>
          <Action icon={UploadIcon} onPress={run(importList)}>
            Import backup
          </Action>
          <Action icon={TrashIcon} disabled={!hasDone} onPress={run(clearCompleted)}>
            Clear completed
          </Action>

          <T size={12} color={c.muted} style={styles.footer}>
            Tasks stay on this phone.
          </T>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: "absolute",
    right: 16,
    width: 300,
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden",
    transformOrigin: "top right",
    boxShadow: "0px 24px 60px -18px rgba(10,15,40,0.4)",
  },
  content: { padding: 8 },
  setting: { flexDirection: "row", gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
  note: { lineHeight: 17 },
  switch: { alignSelf: "center" },
  appearance: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4, gap: 6 },
  divider: { height: 1, marginVertical: 8 },
  action: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 12 },
  footer: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 8 },
});
