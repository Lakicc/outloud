import { correctionTarget, parseCorrection } from "@shared/correct";
import { dueLabel, timeLabel } from "@shared/format";
import { flipMeridiem } from "@shared/parse";
import { describeRepeat } from "@shared/recur";
import { stripEndPhrase, tidyTranscript } from "@shared/transcript";
import type { ParsedTask } from "@shared/types";
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef, type Ref } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  Keyframe,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import { capture, read } from "@/lib/capture";
import * as haptics from "@/lib/haptics";
import { setPref, usePrefs } from "@/lib/prefs";
import { useTasks } from "@/lib/tasks";
import { font, useColors } from "@/lib/theme";
import { useLiveVoice } from "@/lib/voice";
import { CalendarIcon, FlagIcon, HashIcon, ListIcon, MicIcon, NoteIcon, PlusIcon, RepeatIcon, type Icon } from "./Icons";
import { Button, EASE, T } from "./ui";
import { WrittenText } from "./WrittenText";

/** How long "Heard" stays up before a voice task is added. */
const REVIEW_MS = 2600;
/** With keyboard dictation, how long after "that's it" the task is added. */
const END_PHRASE_MS = 900;
export const composerLayout = LinearTransition.duration(300).easing(EASE.factory());

export interface ComposerHandle {
  focus: () => void;
  /** Starts voice input, as the mic button does. */
  speak: () => void;
}

/** The ring that pulses around the mic while it listens. */
const pulse = new Keyframe({
  0: { opacity: 0.45, transform: [{ scale: 1 }] },
  100: { opacity: 0, transform: [{ scale: 1.9 }] },
});

function chipsFor(task: ParsedTask, now: number) {
  const list: { key: string; label: string; icon: Icon; tone: "brand" | "flag" | "muted" }[] = [];
  const due = dueLabel(task, now);
  if (due) list.push({ key: "due", label: due, icon: CalendarIcon, tone: "brand" });
  if (task.repeat) list.push({ key: "repeat", label: describeRepeat(task.repeat), icon: RepeatIcon, tone: "brand" });
  if (task.priority !== "normal")
    list.push({ key: "priority", label: task.priority === "high" ? "High priority" : "Low priority", icon: FlagIcon, tone: "flag" });
  task.tags.forEach((tag) => list.push({ key: `tag-${tag}`, label: tag, icon: HashIcon, tone: "muted" }));
  if (task.checklist?.length) list.push({ key: "list", label: `${task.checklist.length} checklist items`, icon: ListIcon, tone: "brand" });
  if (task.notes) list.push({ key: "notes", label: task.notes, icon: NoteIcon, tone: "brand" });
  return list;
}

export function Composer({ now, onAdded, ref }: { now: number; onAdded: (ids: string[]) => void; ref?: Ref<ComposerHandle> }) {
  const c = useColors();
  const prefs = usePrefs();
  const tasks = useTasks();

  // The input is left uncontrolled: writing into it while iOS dictates would cut the dictation off.
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [seed, setSeed] = useState({ id: 0, text: "" });
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [flip, setFlip] = useState(false);
  const [review, setReview] = useState<string | null>(null);
  const ignoreUntil = useRef(0);

  const add = useCallback(
    (raw: string, flipped = false) => {
      const result = capture(raw, { flip: flipped });
      if (result.added.length) onAdded(result.added);
      return result.handled;
    },
    [onAdded],
  );

  const reviewing = prefs.reviewVoice;
  const voice = useLiveVoice(
    useCallback(
      (heard: string) => {
        if (reviewing) setReview(heard);
        else add(heard);
      },
      [reviewing, add],
    ),
  );

  const confirmReview = useCallback(() => {
    if (review === null) return;
    add(review, flip);
    setReview(null);
    setFlip(false);
  }, [review, flip, add]);

  useEffect(() => {
    if (review === null) return;
    const id = setTimeout(confirmReview, REVIEW_MS);
    return () => clearTimeout(id);
  }, [review, confirmReview]);

  /** Puts text in the box, ready to edit or add. */
  const fill = useCallback((next: string) => {
    setReview(null);
    setText(next);
    setSeed((s) => ({ id: s.id + 1, text: next }));
  }, []);

  const clear = useCallback(() => {
    input.current?.clear();
    setText("");
    setSeed((s) => (s.text ? { id: s.id + 1, text: "" } : s));
    setFlip(false);
  }, []);

  const submit = useCallback(() => {
    const cleaned = dictating ? stripEndPhrase(tidyTranscript(text)).text : text.trim();
    if (!cleaned || !add(cleaned, flip)) return;
    // Dictation can deliver the same words once more right after they are added.
    ignoreUntil.current = Date.now() + 600;
    if (dictating) input.current?.blur();
    setDictating(false);
    clear();
  }, [dictating, text, flip, add, clear]);

  // Hands-free with the keyboard's mic: finishing with "that's it" adds the task.
  useEffect(() => {
    if (!dictating) return;
    const end = stripEndPhrase(text);
    if (!end.ended || !end.text) return;
    const id = setTimeout(submit, END_PHRASE_MS);
    return () => clearTimeout(id);
  }, [text, dictating, submit]);

  const mic = () => {
    haptics.tap();
    voice.clearError();
    if (voice.listening) {
      voice.stop();
      return;
    }
    if (!voice.available) {
      setDictating(true);
      input.current?.focus();
      return;
    }
    // Tapping the mic for the next task keeps the one still waiting in review.
    confirmReview();
    input.current?.blur();
    void voice.start();
  };

  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus(), speak: mic }));

  const spoken = dictating || voice.listening || review !== null;
  const shown = voice.listening ? voice.interim : (review ?? text);
  const preview = useMemo(() => {
    const cleaned = (spoken ? stripEndPhrase(tidyTranscript(shown)).text : shown).trim();
    if (!cleaned) return null;
    const target = correctionTarget(tasks, now);
    if (target && parseCorrection(cleaned, target, now)) return { kind: "fix" as const, title: target.title };
    const parsed = read(cleaned, prefs.multi);
    return parsed.length ? { kind: "new" as const, parsed } : null;
  }, [shown, spoken, tasks, now, prefs.multi]);

  const many = preview?.kind === "new" && preview.parsed.length > 1 ? preview.parsed : null;
  const single = preview?.kind === "new" && preview.parsed.length === 1 ? preview.parsed[0] : null;
  const other = single?.ambiguousTime ? flipMeridiem(single).due : null;
  const chips = single ? chipsFor(flip ? flipMeridiem(single) : single, now) : [];
  const typed = text.trim().length > 0;
  const lit = focused || voice.listening;

  return (
    <Animated.View layout={composerLayout}>
      <View
        style={[
          styles.field,
          { backgroundColor: c.cardSoft, borderColor: lit ? c.brandSoft : c.edge },
          lit ? styles.fieldLit : styles.fieldRest,
        ]}
      >
        <Pressable
          onPress={typed ? submit : () => input.current?.focus()}
          accessibilityRole="button"
          accessibilityLabel={typed ? "Add task" : "Type a task"}
          hitSlop={8}
          style={[styles.plus, typed && { backgroundColor: c.brand }]}
        >
          <PlusIcon size={18} color={typed ? "#fff" : c.muted} />
        </Pressable>

        {voice.listening ? (
          // The newest words stay in view.
          <T
            size={16}
            numberOfLines={1}
            ellipsizeMode="head"
            color={voice.interim ? c.ink : c.muted}
            accessibilityLiveRegion="polite"
            style={styles.heard}
          >
            {voice.interim || "Listening… say “that’s it”"}
          </T>
        ) : (
          <TextInput
            key={seed.id}
            ref={input}
            defaultValue={seed.text}
            autoFocus={seed.text.length > 0}
            onChangeText={(next) => {
              if (Date.now() < ignoreUntil.current) {
                input.current?.clear();
                return;
              }
              setText(next);
              setReview(null);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              if (!text.trim()) setDictating(false);
            }}
            onSubmitEditing={submit}
            returnKeyType="done"
            placeholder={prefs.multi ? "Say or type your tasks" : "Add a task, or tap the mic"}
            placeholderTextColor={c.muted}
            accessibilityLabel="New task"
            style={[styles.input, { color: c.ink }]}
          />
        )}

        {voice.listening && (
          <Animated.View entering={ZoomIn.duration(250)} style={styles.bars}>
            {[0, 0.15, 0.3, 0.1, 0.25].map((delay, i) => (
              <Bar key={i} delay={delay * 1000} />
            ))}
          </Animated.View>
        )}

        <Pressable
          onPress={() => {
            haptics.tap();
            setPref("multi", !prefs.multi);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: prefs.multi }}
          accessibilityLabel="Split one sentence into multiple tasks"
          hitSlop={4}
          style={[styles.round, prefs.multi && { backgroundColor: c.brandTint }]}
        >
          <ListIcon size={16} color={prefs.multi ? c.brandInk : c.muted} />
        </Pressable>

        <Pressable
          onPress={mic}
          accessibilityRole="button"
          accessibilityLabel={voice.listening ? "Stop listening" : "Speak a task"}
          hitSlop={4}
          style={({ pressed }) => [styles.round, pressed && { transform: [{ scale: 0.92 }] }]}
        >
          {voice.listening && (
            <>
              <Pulse />
              <View style={[styles.micFill, { backgroundColor: c.brand }]} />
            </>
          )}
          {/* Lifted above the listening fill, which is positioned behind it. */}
          <View style={styles.micGlyph}>
            <MicIcon size={18} color={voice.listening ? "#fff" : c.inkDim} />
          </View>
        </Pressable>
      </View>

      {voice.listening && (
        <Animated.View entering={FadeIn} style={styles.cancel}>
          <Pressable onPress={voice.cancel} accessibilityRole="button" hitSlop={10}>
            <T size={13} weight="medium" color={c.muted}>
              Cancel
            </T>
          </Pressable>
        </Animated.View>
      )}

      {/* Review what was heard */}
      {!voice.listening && review !== null && (
        <Animated.View
          entering={FadeInDown.duration(300)}
          exiting={FadeOut.duration(150)}
          style={[styles.review, { backgroundColor: c.card, borderColor: c.edge }]}
        >
          <View style={styles.reviewBody}>
            <View style={styles.heardRow}>
              <MicIcon size={16} color={c.brand} />
              <T style={{ flex: 1 }}>
                <T color={c.muted}>Heard </T>“{review}”
              </T>
            </View>
            <View style={styles.reviewActions}>
              <Button label="Edit" onPress={() => fill(review)} style={styles.small} />
              <Button label="Cancel" onPress={() => setReview(null)} style={styles.small} />
              <Button label="Add now" kind="primary" onPress={confirmReview} style={styles.small} />
            </View>
          </View>
          <Countdown key={`${review}-${flip}`} />
        </Animated.View>
      )}

      {/* Live parse preview */}
      <Animated.View layout={composerLayout} style={styles.preview}>
        {preview?.kind === "fix" && (
          <Animated.View entering={FadeIn.duration(250)} style={styles.chips}>
            <View style={[styles.chip, { backgroundColor: c.cardFaint, borderColor: c.edge }]}>
              <T size={13} color={c.muted}>
                Changes{" "}
                <T size={13} weight="semibold">
                  {preview.title}
                </T>
              </T>
            </View>
          </Animated.View>
        )}

        {single && (chips.length > 0 || other != null) && (
          <View style={styles.chips}>
            {chips.map(({ key, label, icon: Glyph, tone }) => (
              <Animated.View
                key={key}
                entering={ZoomIn.duration(250)}
                style={[styles.chip, { backgroundColor: c.cardFaint, borderColor: c.edge }]}
              >
                <Glyph size={14} color={tone === "brand" ? c.brand : tone === "flag" ? c.high : c.muted} />
                <T size={13} weight="medium" numberOfLines={1} color={c.inkSoft} style={styles.chipText}>
                  {label}
                </T>
              </Animated.View>
            ))}
            {single.due != null && other != null && (
              <Pressable
                onPress={() => setFlip((f) => !f)}
                accessibilityRole="button"
                hitSlop={6}
                style={[styles.chip, { borderColor: c.brandSoft }]}
              >
                <T size={13} weight="medium" color={c.brandInk}>
                  {flip ? "Undo switch" : `Meant ${timeLabel(other)}?`}
                </T>
              </Pressable>
            )}
          </View>
        )}

        {many?.slice(0, 6).map((task, i) => (
          <Animated.View
            key={i}
            layout={composerLayout}
            entering={FadeInDown.duration(400)}
            exiting={FadeOut.duration(150)}
            style={[styles.card, { backgroundColor: c.cardFaint, borderColor: c.edge }]}
          >
            <Animated.View entering={ZoomIn.delay(80).duration(300)} style={[styles.number, { backgroundColor: c.brandTint }]}>
              <T size={12} weight="semibold" color={c.brandInk}>
                {i + 1}
              </T>
            </Animated.View>
            <View style={styles.cardTitle}>
              <WrittenText weight="medium" text={task.title} style={{ lineHeight: 20 }} />
            </View>
            {task.repeat && (
              <View style={{ marginTop: 5 }}>
                <RepeatIcon size={14} color={c.brand} />
              </View>
            )}
            <T color={c.muted} style={styles.cardDue}>
              {dueLabel(task, now) ?? "No date"}
              {task.ambiguousTime ? " (am or pm?)" : ""}
            </T>
          </Animated.View>
        ))}
        {many && many.length > 6 && (
          <T size={13} color={c.muted} style={styles.center}>
            and {many.length - 6} more
          </T>
        )}

        {!preview && voice.error && !voice.listening ? (
          <Animated.View entering={FadeIn}>
            <T size={13} color={c.alert} style={styles.center}>
              {voice.error}
            </T>
          </Animated.View>
        ) : null}
        {!preview && dictating && (
          <Animated.View entering={FadeIn}>
            <T size={13} color={c.muted} style={styles.center}>
              Tap the mic on your keyboard and talk. Say “that’s it” to add.
            </T>
          </Animated.View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

/** One bar of the "listening" animation. */
function Bar({ delay }: { delay: number }) {
  const c = useColors();
  const scale = useSharedValue(0.3);
  useEffect(() => {
    scale.set(withDelay(delay, withRepeat(withTiming(1, { duration: 450, easing: EASE }), -1, true)));
  }, [delay, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: scale.get() }] }));
  return <Animated.View style={[styles.bar, { backgroundColor: c.brand }, style]} />;
}

function Pulse() {
  const c = useColors();
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setBeat((n) => n + 1), 1600);
    return () => clearInterval(id);
  }, []);
  return <Animated.View key={beat} pointerEvents="none" entering={pulse.duration(1500)} style={[styles.micFill, styles.pulse, { backgroundColor: c.brand }]} />;
}

/** The thin bar that runs down while a voice task waits to be added. */
function Countdown() {
  const c = useColors();
  const left = useSharedValue(1);
  useEffect(() => {
    left.set(withTiming(0, { duration: REVIEW_MS, easing: (t) => t }));
  }, [left]);
  const style = useAnimatedStyle(() => ({ width: `${left.get() * 100}%` }));
  return <Animated.View style={[styles.countdown, { backgroundColor: c.brand }, style]} />;
}

const styles = StyleSheet.create({
  field: { height: 52, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 14, paddingRight: 8, borderRadius: 26, borderWidth: 1 },
  fieldRest: { boxShadow: "0px 12px 32px -12px rgba(60,70,140,0.22)" },
  fieldLit: { boxShadow: "0px 14px 36px -10px rgba(27,61,242,0.28)" },
  plus: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, minWidth: 0, outlineWidth: 0, height: 50, fontSize: 16, fontFamily: font.regular, paddingVertical: 0, paddingHorizontal: 2 },
  heard: { flex: 1, minWidth: 0, paddingHorizontal: 2 },
  bars: { flexDirection: "row", alignItems: "center", gap: 3, height: 20 },
  bar: { width: 3, height: 18, borderRadius: 2 },
  round: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  micFill: { position: "absolute", left: 0, top: 0, width: 36, height: 36, borderRadius: 18 },
  pulse: { opacity: 0 },
  micGlyph: { zIndex: 1 },
  cancel: { alignItems: "center", marginTop: 10 },
  review: { marginTop: 12, borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  reviewBody: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  heardRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  reviewActions: { flexDirection: "row", justifyContent: "flex-end", gap: 4 },
  small: { height: 32, paddingHorizontal: 14 },
  countdown: { height: 2 },
  preview: { minHeight: 44, paddingTop: 12, paddingHorizontal: 8, gap: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, borderWidth: 1, maxWidth: "100%" },
  chipText: { flexShrink: 1 },
  card: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 8, paddingLeft: 10, paddingRight: 16, borderRadius: 16, borderWidth: 1 },
  number: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 1 },
  cardTitle: { flex: 1, paddingTop: 2 },
  cardDue: { lineHeight: 20, paddingTop: 2, flexShrink: 1, maxWidth: "50%", textAlign: "right" },
  center: { textAlign: "center" },
});
