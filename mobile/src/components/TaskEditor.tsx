import { keyToRepeat, parseTags, PRIORITIES, repeatOptions, repeatToKey, type RepeatKey } from "@shared/editing";
import type { Priority, Task } from "@shared/types";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { updateTask } from "@/lib/tasks";
import { font, useColors } from "@/lib/theme";
import { CheckIcon, ChevronIcon } from "./Icons";
import { Button, Segmented, T } from "./ui";
import { WhenFields, type When } from "./WhenFields";

const layout = LinearTransition.duration(260);

function Label({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <T size={13} weight="medium" color={c.muted}>
      {children}
    </T>
  );
}

function Input({ style, ...props }: TextInputProps) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      {...props}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      placeholderTextColor={c.muted}
      style={[styles.input, { color: c.ink, backgroundColor: c.surface, borderColor: focused ? c.brand : c.edge }, style]}
    />
  );
}

export function TaskEditor({ task, onClose, onDelete }: { task: Task; onClose: () => void; onDelete: () => void }) {
  const c = useColors();
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes ?? "");
  const [when, setWhen] = useState<When>({ due: task.due, hasTime: task.hasTime });
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [repeatKey, setRepeatKey] = useState<RepeatKey>(repeatToKey(task.repeat));
  const [tags, setTags] = useState(task.tags.map((t) => `#${t}`).join(" "));
  const [choosing, setChoosing] = useState(false);

  const canSave = title.trim().length > 0;
  const options = repeatOptions(task.repeat);

  const save = () => {
    if (!canSave) return;
    // A repeating task needs a date: fall back to today.
    let due = when.due;
    if (due == null && repeatKey !== "none") due = new Date().setHours(0, 0, 0, 0);
    updateTask(task.id, {
      title: title.trim(),
      notes: notes.trim() || undefined,
      due,
      hasTime: due != null && when.hasTime,
      priority,
      tags: parseTags(tags),
      repeat: due != null ? keyToRepeat(repeatKey, new Date(due), task.repeat) : null,
      // A changed time should be able to fire its own reminder.
      ...(due !== task.due ? { remindedFor: undefined } : {}),
    });
    onClose();
  };

  return (
    <View>
      <T size={20} weight="semibold" style={{ letterSpacing: -0.3 }}>
        Edit task
      </T>

      <View style={[styles.block, { marginTop: 18 }]}>
        <Label>Title</Label>
        <Input value={title} onChangeText={setTitle} accessibilityLabel="Title" returnKeyType="done" onSubmitEditing={save} />
      </View>

      <View style={styles.block}>
        <Label>Description</Label>
        <Input
          value={notes}
          onChangeText={setNotes}
          multiline
          placeholder="Add details, a link, a brand name…"
          accessibilityLabel="Description"
          style={styles.area}
        />
      </View>

      <View style={styles.block}>
        <WhenFields
          {...when}
          onChange={(next) => {
            setWhen(next);
            if (next.due == null) setRepeatKey("none");
          }}
        />
      </View>

      <Animated.View layout={layout} style={styles.block}>
        <Label>Repeat</Label>
        <Pressable
          onPress={() => setChoosing((open) => !open)}
          accessibilityRole="button"
          accessibilityState={{ expanded: choosing }}
          style={[styles.select, { backgroundColor: c.surface, borderColor: c.edge }]}
        >
          <T size={15}>{options.find((o) => o.value === repeatKey)?.label ?? "Never"}</T>
          <View style={choosing && styles.flipped}>
            <ChevronIcon size={16} color={c.muted} />
          </View>
        </Pressable>
        {choosing && (
          <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)} style={[styles.list, { backgroundColor: c.surface, borderColor: c.edge }]}>
            {options.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => {
                  setRepeatKey(option.value);
                  setChoosing(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: option.value === repeatKey }}
                style={({ pressed }) => [styles.option, pressed && { backgroundColor: c.hover }]}
              >
                <T size={15} color={option.value === repeatKey ? c.brandInk : c.ink}>
                  {option.label}
                </T>
                {option.value === repeatKey && <CheckIcon size={14} color={c.brandInk} />}
              </Pressable>
            ))}
          </Animated.View>
        )}
      </Animated.View>

      <Animated.View layout={layout} style={styles.block}>
        <Label>Tags</Label>
        <Input value={tags} onChangeText={setTags} placeholder="#work #home" autoCapitalize="none" autoCorrect={false} accessibilityLabel="Tags" />
      </Animated.View>

      <Animated.View layout={layout} style={styles.block}>
        <Label>Priority</Label>
        <Segmented value={priority} onChange={setPriority} options={PRIORITIES} />
      </Animated.View>

      <Animated.View layout={layout} style={styles.footer}>
        <Button label="Delete" kind="danger" onPress={onDelete} />
        <View style={styles.end}>
          <Button label="Cancel" onPress={onClose} />
          <Button label="Save" kind="primary" disabled={!canSave} onPress={save} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 16, gap: 6 },
  input: { outlineWidth: 0, minHeight: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, fontFamily: font.regular },
  area: { minHeight: 88, lineHeight: 22, textAlignVertical: "top" },
  select: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  flipped: { transform: [{ rotate: "180deg" }] },
  list: { borderRadius: 12, borderWidth: 1, padding: 4 },
  option: { height: 40, borderRadius: 8, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  footer: { marginTop: 26, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  end: { flexDirection: "row", alignItems: "center", gap: 6 },
});
