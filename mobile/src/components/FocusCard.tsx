import { dueLabel, type Focus } from "@shared/format";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useColors } from "@/lib/theme";
import { ChevronIcon } from "./Icons";
import { rowLayout } from "./TaskRow";
import { EASE, T } from "./ui";

/** What matters right now: overdue and today's tasks, progress, and what is next. */
export function FocusCard({ focus, now, onOpen }: { focus: Focus; now: number; onOpen: (id: string) => void }) {
  const c = useColors();
  const total = focus.overdue + focus.today + focus.doneToday;
  const ratio = total === 0 ? 0 : focus.doneToday / total;
  const progress = useSharedValue(ratio);
  useEffect(() => {
    progress.set(withTiming(ratio, { duration: 600, easing: EASE }));
  }, [ratio, progress]);
  const bar = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  const next = focus.next;

  return (
    <Animated.View
      entering={FadeIn.duration(500)}
      exiting={FadeOut.duration(200)}
      layout={rowLayout}
      style={[styles.card, { backgroundColor: c.card, borderColor: c.edge }]}
    >
      <View style={styles.counts}>
        {focus.overdue > 0 && (
          <View style={[styles.count, { backgroundColor: c.tileHigh }]}>
            <T size={13} weight="medium" color={c.alert}>
              {focus.overdue} overdue
            </T>
          </View>
        )}
        {focus.today > 0 && (
          <View style={[styles.count, { backgroundColor: c.brandTint }]}>
            <T size={13} weight="medium" color={c.brandInk}>
              {focus.today} today
            </T>
          </View>
        )}
        {focus.doneToday > 0 && (
          <T size={13} color={c.muted} style={styles.done}>
            {focus.doneToday} of {total} done
          </T>
        )}
      </View>
      {focus.doneToday > 0 && (
        <View style={[styles.track, { backgroundColor: c.hover }]}>
          <Animated.View style={[styles.fill, { backgroundColor: c.brand }, bar]} />
        </View>
      )}
      {next && (
        <Pressable onPress={() => onOpen(next.id)} accessibilityRole="button" style={styles.next}>
          <View style={{ flex: 1 }}>
            <T size={12.5} weight="medium" color={c.muted}>
              Up next
            </T>
            <T size={16} weight="semibold" numberOfLines={1} style={{ marginTop: 2 }}>
              {next.title}
            </T>
          </View>
          <T size={14} color={c.muted}>
            {dueLabel(next, now)}
          </T>
          <View style={styles.chevron}>
            <ChevronIcon size={16} color={c.faint} />
          </View>
        </Pressable>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, borderWidth: 1, padding: 16, boxShadow: "0px 10px 28px -16px rgba(40,55,130,0.25)" },
  counts: { flexDirection: "row", alignItems: "center", gap: 10 },
  count: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
  done: { marginLeft: "auto", fontVariant: ["tabular-nums"] },
  track: { height: 4, borderRadius: 2, marginTop: 12, overflow: "hidden" },
  fill: { height: 4, borderRadius: 2 },
  next: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 },
  chevron: { transform: [{ rotate: "-90deg" }] },
});
