import { fullDate, groupOf, relativeDay, timeLabel } from "@shared/format";
import { newId } from "@shared/id";
import { describeRepeat } from "@shared/recur";
import { snoozeOptions } from "@shared/schedule";
import type { Priority, Subtask, Task } from "@shared/types";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { snooze, toggle } from "@/lib/actions";
import * as haptics from "@/lib/haptics";
import { useNow } from "@/lib/now";
import { updateTask } from "@/lib/tasks";
import { font, useColors } from "@/lib/theme";
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  FlagIcon,
  HashIcon,
  ListIcon,
  NoteIcon,
  PencilIcon,
  PlusIcon,
  RepeatIcon,
  type Icon,
} from "./Icons";
import { Button, EASE, Panel, T } from "./ui";

const layout = LinearTransition.duration(300);

const PRIORITY: Record<Priority, string> = { high: "High", normal: "Normal", low: "Low" };

function Row({ icon: Glyph, label, first, children }: { icon: Icon; label: string; first?: boolean; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.row, !first && { borderTopWidth: 1, borderTopColor: c.line }]}>
      <View style={[styles.rowIcon, { backgroundColor: c.hover }]}>
        <Glyph size={16} color={c.muted} />
      </View>
      <View style={{ flex: 1 }}>
        <T size={12.5} weight="medium" color={c.muted}>
          {label}
        </T>
        <View style={styles.rowValue}>{children}</View>
      </View>
    </View>
  );
}

function Checklist({ items, onChange }: { items: Subtask[]; onChange: (next: Subtask[]) => void }) {
  const c = useColors();
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const done = items.filter((i) => i.done).length;
  const ratio = items.length ? done / items.length : 0;
  const progress = useSharedValue(ratio);
  useEffect(() => {
    progress.set(withTiming(ratio, { duration: 500, easing: EASE }));
  }, [ratio, progress]);
  const bar = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  const add = () => {
    const title = draft.trim();
    if (!title) return;
    onChange([...items, { id: newId(), title, done: false }]);
    setDraft("");
  };

  return (
    <Animated.View layout={layout} style={{ marginTop: 12 }}>
      <Panel>
        <View style={styles.between}>
          <View style={styles.heading}>
            <ListIcon size={16} color={c.muted} />
            <T size={12.5} weight="medium" color={c.muted}>
              Checklist
            </T>
          </View>
          {items.length > 0 && (
            <T size={12.5} color={c.muted} style={styles.numbers}>
              {done} of {items.length}
            </T>
          )}
        </View>

        {items.length > 0 && (
          <View style={[styles.track, { backgroundColor: c.hover }]}>
            <Animated.View style={[styles.trackFill, { backgroundColor: c.brand }, bar]} />
          </View>
        )}

        {items.length > 0 && (
          <View style={{ marginTop: 8 }}>
            {items.map((item) => (
              <Animated.View key={item.id} layout={layout} entering={FadeIn} exiting={FadeOut.duration(150)} style={styles.item}>
                <Pressable
                  onPress={() => {
                    haptics.tap();
                    onChange(items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)));
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: item.done }}
                  accessibilityLabel={item.title}
                  style={styles.itemMain}
                >
                  <View style={[styles.box, { borderColor: item.done ? c.brand : c.faint, backgroundColor: item.done ? c.brand : "transparent" }]}>
                    {item.done && <CheckIcon size={12} color="#fff" strokeWidth={3.2} />}
                  </View>
                  <T size={15} color={item.done ? c.muted : c.ink} style={[{ flex: 1 }, item.done && styles.struck]}>
                    {item.title}
                  </T>
                </Pressable>
                <Pressable
                  onPress={() => onChange(items.filter((i) => i.id !== item.id))}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.title}`}
                  hitSlop={10}
                >
                  <CloseIcon size={14} color={c.faint} />
                </Pressable>
              </Animated.View>
            ))}
          </View>
        )}

        {adding || items.length > 0 ? (
          <Animated.View layout={layout} style={styles.addRow}>
            <PlusIcon size={16} color={c.muted} />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={add}
              onBlur={add}
              submitBehavior="submit"
              returnKeyType="done"
              autoFocus={adding && items.length === 0}
              placeholder="Add an item"
              placeholderTextColor={c.muted}
              accessibilityLabel="Add a checklist item"
              style={[styles.addInput, { color: c.ink }]}
            />
          </Animated.View>
        ) : (
          <Pressable onPress={() => setAdding(true)} accessibilityRole="button" hitSlop={8} style={{ marginTop: 8, alignSelf: "flex-start" }}>
            <T weight="medium" color={c.brandInk}>
              Add a checklist
            </T>
          </Pressable>
        )}
      </Panel>
    </Animated.View>
  );
}

/** Read-only view of one task, with the way into the editor. */
export function TaskDetail({ task, onClose, onEdit }: { task: Task; onClose: () => void; onEdit: () => void }) {
  const c = useColors();
  const now = useNow();
  const status = task.done ? "Completed" : groupOf(task, now) === "overdue" ? "Overdue" : null;
  const dot = task.priority === "high" ? c.high : task.priority === "low" ? c.faint : c.brand;

  return (
    <View>
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            toggle(task);
            onClose();
          }}
          accessibilityRole="button"
          accessibilityLabel={task.done ? "Mark as not done" : "Mark as done"}
          hitSlop={10}
          style={[styles.check, { borderColor: task.done ? c.brand : c.brandSoft, backgroundColor: task.done ? c.brand : "transparent" }]}
        >
          {task.done && <CheckIcon size={14} color="#fff" />}
        </Pressable>
        <View style={{ flex: 1 }}>
          <T size={22} weight="semibold" color={task.done ? c.muted : c.ink} style={[styles.title, task.done && styles.struck]}>
            {task.title}
          </T>
          {status && (
            <View style={[styles.status, { backgroundColor: status === "Overdue" ? c.tileHigh : c.brandTint }]}>
              <T size={12.5} weight="medium" color={status === "Overdue" ? c.alert : c.brandInk}>
                {status}
              </T>
            </View>
          )}
        </View>
      </View>

      <Panel style={{ marginTop: 20 }}>
        <View style={styles.heading}>
          <NoteIcon size={16} color={c.muted} />
          <T size={12.5} weight="medium" color={c.muted}>
            Description
          </T>
        </View>
        {task.notes ? (
          <T size={15} selectable style={styles.notes}>
            {task.notes}
          </T>
        ) : (
          <T color={c.muted} style={{ marginTop: 8 }}>
            No description yet.{" "}
            <T weight="medium" color={c.brandInk} onPress={onEdit} accessibilityRole="button">
              Add one
            </T>
          </T>
        )}
      </Panel>

      <Checklist items={task.subtasks ?? []} onChange={(next) => updateTask(task.id, { subtasks: next.length ? next : undefined })} />

      <Animated.View layout={layout} style={{ marginTop: 12 }}>
        <Row icon={CalendarIcon} label="Date" first>
          {task.due != null ? (
            <T size={15}>
              {fullDate(task.due)}
              <T size={15} color={c.muted}>
                {"  "}
                {relativeDay(task.due, now)}
              </T>
            </T>
          ) : (
            <T size={15} color={c.muted}>
              No date
            </T>
          )}
        </Row>
        <Row icon={ClockIcon} label="Time">
          {task.due != null && task.hasTime ? (
            <T size={15}>{timeLabel(task.due)}</T>
          ) : (
            <T size={15} color={c.muted}>
              {task.due != null ? "All day" : "No time"}
            </T>
          )}
        </Row>
        {task.repeat && (
          <Row icon={RepeatIcon} label="Repeats">
            <T size={15}>{describeRepeat(task.repeat)}</T>
          </Row>
        )}
        <Row icon={FlagIcon} label="Priority">
          <View style={[styles.dot, { backgroundColor: dot }]} />
          <T size={15}>{PRIORITY[task.priority]}</T>
        </Row>
        {task.tags.length > 0 && (
          <Row icon={HashIcon} label="Tags">
            {task.tags.map((tag) => (
              <View key={tag} style={[styles.tag, { backgroundColor: c.hover }]}>
                <T size={13} color={c.inkSoft}>
                  #{tag}
                </T>
              </View>
            ))}
          </Row>
        )}
      </Animated.View>

      {!task.done && (
        <Animated.View layout={layout} style={styles.snooze}>
          <View style={styles.snoozeLabel}>
            <ClockIcon size={14} color={c.muted} />
            <T size={12.5} weight="medium" color={c.muted}>
              Snooze until
            </T>
          </View>
          {snoozeOptions(now).map((option) => (
            <Button
              key={option.kind}
              label={option.label}
              kind="outline"
              onPress={() => {
                snooze(task, snoozeOptions(Date.now()).find((o) => o.kind === option.kind)?.at ?? option.at);
                onClose();
              }}
            />
          ))}
        </Animated.View>
      )}

      <Animated.View layout={layout} style={[styles.between, { marginTop: 24 }]}>
        <Button label="Close" onPress={onClose} />
        <Button label="Edit" icon={PencilIcon} kind="primary" onPress={onEdit} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: "center", justifyContent: "center", marginTop: 1 },
  title: { lineHeight: 28, letterSpacing: -0.4 },
  struck: { textDecorationLine: "line-through" },
  status: { alignSelf: "flex-start", marginTop: 8, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
  heading: { flexDirection: "row", alignItems: "center", gap: 8 },
  notes: { marginTop: 8, lineHeight: 23 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  numbers: { fontVariant: ["tabular-nums"] },
  track: { height: 4, borderRadius: 2, marginTop: 10, overflow: "hidden" },
  trackFill: { height: 4, borderRadius: 2 },
  item: { flexDirection: "row", alignItems: "center", gap: 12 },
  itemMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 9 },
  box: { width: 18, height: 18, borderRadius: 6, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  addRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 },
  addInput: { flex: 1, minWidth: 0, outlineWidth: 0, height: 36, fontSize: 15, fontFamily: font.regular, paddingVertical: 0 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 11 },
  rowIcon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  rowValue: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 2 },
  tag: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
  snooze: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 14 },
  snoozeLabel: { flexDirection: "row", alignItems: "center", gap: 6, marginRight: 4 },
});
