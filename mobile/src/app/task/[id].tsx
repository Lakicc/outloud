import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Dialog } from "@/components/Dialog";
import { TaskDetail } from "@/components/TaskDetail";
import { TaskEditor } from "@/components/TaskEditor";
import { Button, T } from "@/components/ui";
import { remove } from "@/lib/actions";
import { useTasks, useTasksReady } from "@/lib/tasks";
import { useColors } from "@/lib/theme";

const close = () => {
  if (router.canGoBack()) router.back();
  else router.replace("/");
};

export default function TaskScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ready = useTasksReady();
  const task = useTasks().find((t) => t.id === id);
  const [editing, setEditing] = useState(false);

  // Closing the editor goes back to the task, like a back button.
  const dismiss = () => (editing ? setEditing(false) : close());

  return (
    <View style={{ flex: 1 }}>
      <Dialog label={editing ? "Edit task" : "Task"} onClose={dismiss}>
        <Animated.View key={editing ? "edit" : "view"} entering={FadeIn.duration(250)}>
          {!task ? (
            <View style={{ gap: 16, alignItems: "center" }}>
              <T size={15} color={c.muted}>
                {ready ? "This task is no longer on the list." : ""}
              </T>
              <Button label="Close" onPress={close} />
            </View>
          ) : editing ? (
            <TaskEditor
              task={task}
              onClose={() => setEditing(false)}
              onDelete={() => {
                remove(task);
                close();
              }}
            />
          ) : (
            <TaskDetail task={task} onClose={close} onEdit={() => setEditing(true)} />
          )}
        </Animated.View>
      </Dialog>
    </View>
  );
}
