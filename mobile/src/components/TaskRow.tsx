import { rightLabel, subtitleParts } from "@shared/format";
import { snoozeOptions } from "@shared/schedule";
import type { Task } from "@shared/types";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, {
  FadeInDown,
  FadeOutRight,
  Keyframe,
  LinearTransition,
  useAnimatedStyle,
  ZoomIn,
  type SharedValue,
} from "react-native-reanimated";
import { remove, snooze, toggle } from "@/lib/actions";
import * as haptics from "@/lib/haptics";
import { useColors } from "@/lib/theme";
import { CheckIcon, ClockIcon, ListIcon, NoteIcon, RepeatIcon, TrashIcon, type Icon } from "./Icons";
import { EASE, T } from "./ui";
import { WrittenText } from "./WrittenText";

/** How long the tick shows before the task moves to "Completed". */
const COMPLETE_DELAY = 1000;
export const rowLayout = LinearTransition.duration(450).easing(EASE.factory());

/** The ring that radiates out once when a task is ticked. */
const burst = new Keyframe({
  0: { opacity: 0.5, transform: [{ scale: 1 }] },
  100: { opacity: 0, transform: [{ scale: 1.7 }] },
});

function SwipeAction({
  icon: Glyph,
  label,
  color,
  background,
  onPress,
}: {
  icon: Icon;
  label: string;
  color: string;
  background: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.action, { backgroundColor: background }]}>
      <Glyph size={18} color={color} />
      <T size={12} weight="medium" color={color}>
        {label}
      </T>
    </Pressable>
  );
}

/** The buttons behind a row. Rows are see-through, so these stay hidden until a swipe. */
function Actions({ drag, children }: { drag: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.abs(drag.get()) / 48) }));
  return <Animated.View style={[styles.actions, style]}>{children}</Animated.View>;
}

export function TaskRow({
  task,
  now,
  onOpen,
  onTag,
  activeTag,
  writeIn,
}: {
  task: Task;
  now: number;
  onOpen: () => void;
  onTag: (tag: string) => void;
  activeTag: string | null;
  /** Position among just-added tasks, or -1. */
  writeIn: number;
}) {
  const c = useColors();
  const [pending, setPending] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const swipe = useRef<SwipeableMethods>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const checked = task.done || pending;
  const tile = task.priority === "high" ? c.tileHigh : task.priority === "low" ? c.tileLow : c.brandTint;
  const ring = task.priority === "high" ? c.high : task.priority === "low" ? c.faint : c.brandSoft;
  const parts = subtitleParts(task, now);
  const right = rightLabel(task, now);
  const ticked = task.subtasks?.filter((s) => s.done).length ?? 0;
  const bare = parts.length === 0 && task.tags.length === 0 && !task.repeat && !task.notes && !task.subtasks?.length;

  const press = () => {
    if (task.done) {
      toggle(task);
      return;
    }
    // Tapping again while the tick shows cancels it.
    if (pending) {
      clearTimeout(timer.current);
      setPending(false);
      return;
    }
    haptics.tap();
    setPending(true);
    timer.current = setTimeout(() => toggle(task), COMPLETE_DELAY);
  };

  return (
    <Animated.View
      layout={rowLayout}
      entering={FadeInDown.duration(500).delay(Math.max(0, writeIn) * 140)}
      exiting={FadeOutRight.duration(300)}
    >
      <ReanimatedSwipeable
        ref={swipe}
        overshootRight={false}
        renderRightActions={(_progress, drag) => (
          <Actions drag={drag}>
            {!task.done && (
              <SwipeAction
                icon={ClockIcon}
                label={snoozeOptions(now)[0].label}
                color={c.brandInk}
                background={c.brandTint}
                onPress={() => {
                  swipe.current?.close();
                  snooze(task, snoozeOptions(Date.now())[0].at);
                }}
              />
            )}
            <SwipeAction icon={TrashIcon} label="Delete" color={c.alert} background={c.tileHigh} onPress={() => remove(task)} />
          </Actions>
        )}
      >
        <View style={styles.row}>
          <Pressable
            onPress={press}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            accessibilityLabel={task.done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
            hitSlop={6}
            style={({ pressed }) => [styles.tileBox, pressed && { transform: [{ scale: 0.92 }] }]}
          >
            <View style={[styles.tile, { backgroundColor: tile }]}>
              {checked ? (
                <>
                  <Animated.View key="fill" entering={ZoomIn.duration(380).easing(EASE.factory())} style={[styles.fill, { backgroundColor: c.brand }]} />
                  <Animated.View key="tick" entering={ZoomIn.delay(150).duration(300)}>
                    <CheckIcon size={22} color="#fff" strokeWidth={2.6} />
                  </Animated.View>
                </>
              ) : (
                <View style={[styles.ring, { borderColor: ring, backgroundColor: c.cardFaint }]} />
              )}
            </View>
            {pending && <Animated.View pointerEvents="none" entering={burst.duration(800)} style={[styles.burst, { borderColor: c.brand }]} />}
          </Pressable>

          <Pressable
            onPress={onOpen}
            accessibilityRole="button"
            accessibilityLabel={`Open ${task.title}`}
            style={({ pressed }) => [styles.body, (pressed || checked) && { opacity: 0.6 }]}
          >
            <View style={styles.text}>
              {writeIn >= 0 ? (
                <WrittenText size={16} weight="semibold" numberOfLines={1} text={task.title} delay={150 + writeIn * 400} />
              ) : (
                <T size={16} weight="semibold" numberOfLines={1} color={checked ? c.muted : c.ink} style={checked && styles.struck}>
                  {task.title}
                </T>
              )}
              <View style={styles.meta}>
                {task.notes ? (
                  <View style={[styles.badge, { backgroundColor: c.brandTint }]}>
                    <NoteIcon size={12} color={c.brandInk} />
                  </View>
                ) : null}
                {task.subtasks?.length ? (
                  <View style={[styles.badge, { backgroundColor: c.hover }]}>
                    <ListIcon size={12} color={c.inkDim} />
                    <T size={12} weight="medium" color={c.inkDim}>
                      {ticked}/{task.subtasks.length}
                    </T>
                  </View>
                ) : null}
                {task.repeat ? (
                  <View style={styles.fixed}>
                    <RepeatIcon size={14} color={c.muted} />
                  </View>
                ) : null}
                <T size={14} numberOfLines={1} color={c.muted} style={styles.parts}>
                  {bare ? "Inbox" : parts.join(" · ")}
                </T>
                {task.tags.map((tag, i) => (
                  // Text rather than a button: it sits inside the row's own button.
                  <T
                    key={tag}
                    size={14}
                    onPress={() => onTag(tag)}
                    accessibilityLabel={`Filter by #${tag}`}
                    suppressHighlighting
                    numberOfLines={1}
                    color={activeTag === tag ? c.brandInk : c.muted}
                    style={[styles.tag, activeTag === tag && { backgroundColor: c.brandTint }]}
                  >
                    {parts.length > 0 || i > 0 ? "· " : ""}#{tag}
                  </T>
                ))}
              </View>
            </View>
            {right ? (
              <T size={20} color={checked ? c.faint : c.ink} style={styles.right}>
                {right}
              </T>
            ) : null}
          </Pressable>
        </View>
      </ReanimatedSwipeable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 12 },
  tileBox: { width: 44, height: 44 },
  tile: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  fill: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, borderRadius: 13 },
  burst: { position: "absolute", left: 0, top: 0, width: 44, height: 44, borderRadius: 13, borderWidth: 2, opacity: 0 },
  ring: { width: 20, height: 20, borderRadius: 10, borderWidth: 2 },
  body: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 2 },
  struck: { textDecorationLine: "line-through" },
  meta: { flexDirection: "row", alignItems: "center", gap: 6, overflow: "hidden" },
  fixed: { flexShrink: 0 },
  badge: { flexShrink: 0, flexDirection: "row", alignItems: "center", gap: 4, height: 18, paddingHorizontal: 6, borderRadius: 9 },
  parts: { flexShrink: 1 },
  tag: { flexShrink: 0, maxWidth: "50%", borderRadius: 6, paddingHorizontal: 2, overflow: "hidden" },
  right: { letterSpacing: -0.4, fontVariant: ["tabular-nums"] },
  actions: { flexDirection: "row", gap: 6, paddingLeft: 8, paddingVertical: 8 },
  action: { width: 68, borderRadius: 16, alignItems: "center", justifyContent: "center", gap: 3 },
});
