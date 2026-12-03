import type { Task } from "@shared/types";
import { useEffect, useState } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { font, useColors } from "@/lib/theme";
import { Dialog } from "./Dialog";
import { SearchIcon, type Icon } from "./Icons";
import { T } from "./ui";

export interface PaletteAction {
  id: string;
  label: string;
  icon: Icon;
  run: () => void;
}

/** Search the list, or run something on it. */
export function SearchPalette({
  tasks,
  actions,
  onPickTask,
  onClose,
}: {
  tasks: Task[];
  actions: PaletteAction[];
  onPickTask: (task: Task) => void;
  onClose: () => void;
}) {
  const c = useColors();
  const { height } = useWindowDimensions();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [onClose]);

  const q = query.trim().toLowerCase();
  const matchedActions = actions.filter((a) => !q || a.label.toLowerCase().includes(q));
  const matchedTasks = tasks
    .filter((t) => !q || t.title.toLowerCase().includes(q) || t.tags.some((tag) => tag.includes(q.replace(/^#/, ""))))
    .slice(0, q ? 8 : 4);

  const choose = (run: () => void) => {
    onClose();
    run();
  };

  // Searching puts the tasks first; browsing shows what can be done.
  const found = matchedTasks.map((task) => (
    <Row key={`t-${task.id}`} onPress={() => choose(() => onPickTask(task))}>
      <View style={styles.glyph}>
        <View style={[styles.circle, { borderColor: c.brandSoft }]} />
      </View>
      <T numberOfLines={1} color={task.done ? c.muted : c.ink} style={[styles.label, task.done && styles.struck]}>
        {task.title}
      </T>
      <T size={12.5} color={c.muted}>
        Open task
      </T>
    </Row>
  ));
  const commands = matchedActions.map((action) => (
    <Row key={`a-${action.id}`} onPress={() => choose(action.run)}>
      <View style={styles.glyph}>
        <action.icon size={18} color={c.muted} />
      </View>
      <T numberOfLines={1} style={styles.label}>
        {action.label}
      </T>
    </Row>
  ));

  return (
    <Dialog label="Search" onClose={onClose} align="top" scroll={false}>
      <View style={[styles.bar, { borderBottomColor: c.line }]}>
        <SearchIcon size={18} color={c.muted} />
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Search tasks or type a command"
          placeholderTextColor={c.muted}
          accessibilityLabel="Search tasks or type a command"
          returnKeyType="search"
          autoCorrect={false}
          onSubmitEditing={() => {
            const task = q ? matchedTasks[0] : undefined;
            if (task) choose(() => onPickTask(task));
            else if (matchedActions[0]) choose(matchedActions[0].run);
          }}
          style={[styles.input, { color: c.ink }]}
        />
      </View>
      <ScrollView style={{ maxHeight: height * 0.45, flexShrink: 1 }} contentContainerStyle={{ padding: 8 }} keyboardShouldPersistTaps="handled">
        {matchedActions.length + matchedTasks.length === 0 ? (
          <T color={c.muted} style={styles.none}>
            Nothing matches “{query}”.
          </T>
        ) : q ? (
          [found, commands]
        ) : (
          [commands, found]
        )}
      </ScrollView>
    </Dialog>
  );
}

function Row({ onPress, children }: { onPress: () => void; children: React.ReactNode }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.brandTint }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, borderBottomWidth: 1 },
  input: { flex: 1, minWidth: 0, outlineWidth: 0, height: 56, fontSize: 16, fontFamily: font.regular },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 12 },
  glyph: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  circle: { width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
  label: { flex: 1 },
  struck: { textDecorationLine: "line-through" },
  none: { textAlign: "center", paddingVertical: 32 },
});
