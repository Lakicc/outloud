import { focusSummary, GROUP_ORDER, GROUP_TITLES, greeting, groupOf, sortTasks, type Group } from "@shared/format";
import type { Task } from "@shared/types";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Composer, composerLayout, type ComposerHandle } from "@/components/Composer";
import { FocusCard } from "@/components/FocusCard";
import {
  BellIcon,
  CalendarIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  DotsIcon,
  DownloadIcon,
  HashIcon,
  ListIcon,
  MicIcon,
  MoonIcon,
  PlusIcon,
  SearchIcon,
  ShareIcon,
  TrashIcon,
  UploadIcon,
} from "@/components/Icons";
import { Menu } from "@/components/Menu";
import { SearchPalette, type PaletteAction } from "@/components/SearchPalette";
import { rowLayout, TaskRow } from "@/components/TaskRow";
import { ToastBar } from "@/components/ToastBar";
import { IconButton, LogoMark, Segmented, T } from "@/components/ui";
import { Wash } from "@/components/Wash";
import { clearCompleted, exportList, importList, shareList, toggleReminders } from "@/lib/list-actions";
import { useNow } from "@/lib/now";
import { setPref, usePrefs } from "@/lib/prefs";
import { useTasks, useTasksReady } from "@/lib/tasks";
import { useColors } from "@/lib/theme";

const open = (id: string) => router.push({ pathname: "/task/[id]", params: { id } });

export default function Home() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const tasks = useTasks();
  const ready = useTasksReady();
  const prefs = usePrefs();
  const now = useNow();
  const composer = useRef<ComposerHandle>(null);
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const [showDone, setShowDone] = useState(false);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const closeSearch = useCallback(() => setSearch(false), []);

  /** Something search asked the composer to do, run once the search box has gone. */
  const [asked, setAsked] = useState<"focus" | "speak" | null>(null);
  useEffect(() => {
    if (!asked) return;
    scroll.current?.scrollTo({ y: 0, animated: true });
    const id = setTimeout(() => {
      composer.current?.[asked]();
      setAsked(null);
    }, 80);
    return () => clearTimeout(id);
  }, [asked, scroll]);

  /** Ids of tasks that were just added, in order; their titles write themselves in. */
  const [fresh, setFresh] = useState<string[]>([]);
  const freshTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(freshTimer.current), []);
  const onAdded = useCallback((ids: string[]) => {
    setFresh(ids);
    clearTimeout(freshTimer.current);
    freshTimer.current = setTimeout(() => setFresh([]), 3000);
  }, []);

  // A task added this instant must not look overdue against a stale clock.
  const clock = useMemo(() => Math.max(now, ...tasks.map((t) => t.createdAt)), [now, tasks]);

  const allTags = useMemo(() => [...new Set(tasks.flatMap((t) => t.tags))], [tasks]);
  // A filter whose tag is gone no longer applies.
  const tag = filterTag && allTags.includes(filterTag) ? filterTag : null;
  const visible = useMemo(() => (tag ? tasks.filter((t) => t.tags.includes(tag)) : tasks), [tasks, tag]);

  const grouped = useMemo(() => {
    const map: Record<Group, Task[]> = { overdue: [], today: [], upcoming: [], someday: [], done: [] };
    for (const t of visible) map[groupOf(t, clock)].push(t);
    for (const g of GROUP_ORDER) map[g].sort(sortTasks);
    return map;
  }, [visible, clock]);

  const focus = useMemo(() => focusSummary(tasks, clock), [tasks, clock]);
  const todayOnly = prefs.view === "today" && !tag;
  const later = grouped.upcoming.length + grouped.someday.length;
  const allClear = ready && tasks.length > 0 && grouped.overdue.length + grouped.today.length === 0 && !tag;
  const hasDone = tasks.some((t) => t.done);

  const toggleTag = useCallback((next: string) => setFilterTag((current) => (current === next ? null : next)), []);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });
  // Keeps the clock and the buttons readable once the list scrolls under them.
  const scrim = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, scrollY.get() / 60)) }));
  const scrimHeight = insets.top + 62;

  const actions: PaletteAction[] = [
    { id: "new", label: "New task", icon: PlusIcon, run: () => setAsked("focus") },
    { id: "voice", label: "Start voice input", icon: MicIcon, run: () => setAsked("speak") },
    { id: "theme", label: "Toggle light / dark theme", icon: MoonIcon, run: () => setPref("theme", c.dark ? "light" : "dark") },
    { id: "reminders", label: prefs.reminders ? "Turn reminders off" : "Turn reminders on", icon: BellIcon, run: () => void toggleReminders() },
    {
      id: "multi",
      label: prefs.multi ? "Turn off splitting into several tasks" : "Split one sentence into several tasks",
      icon: ListIcon,
      run: () => setPref("multi", !prefs.multi),
    },
    { id: "share", label: "Share a list", icon: ShareIcon, run: shareList },
    {
      id: "today",
      label: prefs.view === "today" ? "Show all tasks" : "Show only today",
      icon: CalendarIcon,
      run: () => setPref("view", prefs.view === "today" ? "all" : "today"),
    },
    { id: "export", label: "Export backup (JSON)", icon: DownloadIcon, run: exportList },
    { id: "import", label: "Import backup", icon: UploadIcon, run: () => void importList() },
    ...(hasDone
      ? [
          { id: "completed", label: showDone ? "Hide completed" : "Show completed", icon: CheckIcon, run: () => setShowDone((s) => !s) },
          { id: "clear-done", label: "Clear completed", icon: TrashIcon, run: clearCompleted },
        ]
      : []),
    ...(tag ? [{ id: "clear-filter", label: `Clear filter #${tag}`, icon: CloseIcon, run: () => setFilterTag(null) }] : []),
    ...allTags.slice(0, 6).map((name) => ({ id: `tag-${name}`, label: `Filter by #${name}`, icon: HashIcon, run: () => setFilterTag(name) })),
  ];

  const date = new Date(now).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.surface }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Animated.ScrollView
        ref={scroll}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <Wash />
        <View
          style={[styles.column, { paddingTop: Math.max(insets.top + 56, Math.min(height * 0.18, 176)), paddingBottom: insets.bottom + 120 }]}
        >
          <Animated.View entering={FadeInDown.duration(800)} style={styles.hero}>
            <View style={styles.wordmark} accessibilityRole="header">
              <LogoMark size={33} />
              <T size={40} weight="semibold" style={styles.name}>
                Outloud
              </T>
            </View>
            <T size={15} color={c.inkSoft} style={styles.date}>
              {date}
            </T>
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(800).delay(100)} layout={composerLayout} style={{ marginTop: 44 }}>
            <Composer ref={composer} now={clock} onAdded={onAdded} />
          </Animated.View>

          <Animated.View layout={composerLayout}>
            <LinearGradient
              colors={["rgba(120,110,200,0)", "rgba(120,110,200,0.28)", "rgba(120,110,200,0.28)", "rgba(120,110,200,0)"]}
              locations={[0, 0.2, 0.8, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.hairline}
            />
          </Animated.View>

          <Animated.View layout={composerLayout} style={[styles.section, !ready && { opacity: 0 }]}>
            <View style={styles.greetingRow}>
              <T size={24} weight="semibold" numberOfLines={1} style={styles.greeting}>
                {greeting(now)}
              </T>
              {tasks.length > 0 && (
                <Segmented
                  variant="pill"
                  value={prefs.view}
                  onChange={(view) => setPref("view", view)}
                  options={[
                    { value: "all", label: "All" },
                    { value: "today", label: "Today" },
                  ]}
                />
              )}
            </View>

            {tag && (
              <Animated.View entering={FadeIn} exiting={FadeOut.duration(150)} layout={rowLayout} style={styles.filter}>
                <Pressable
                  onPress={() => setFilterTag(null)}
                  accessibilityRole="button"
                  accessibilityLabel={`Clear filter #${tag}`}
                  style={[styles.filterChip, { backgroundColor: c.brandTint }]}
                >
                  <T size={13} weight="medium" color={c.brandInk}>
                    #{tag}
                  </T>
                  <CloseIcon size={14} color={c.brandInk} />
                </Pressable>
                <T size={13} color={c.muted}>
                  {visible.length} of {tasks.length} tasks
                </T>
              </Animated.View>
            )}

            {allClear && (
              <Animated.View entering={FadeInDown.duration(500)} exiting={FadeOut.duration(150)} layout={rowLayout} style={styles.clear}>
                <View style={[styles.clearTick, { backgroundColor: c.brandTint }]}>
                  <CheckIcon size={14} color={c.brandInk} />
                </View>
                <T size={15} color={c.muted} style={{ flexShrink: 1 }}>
                  You’re all clear for today.
                  {todayOnly && later > 0 ? (
                    <T size={15} weight="medium" color={c.brandInk} onPress={() => setPref("view", "all")} accessibilityRole="button">
                      {" "}
                      {later} more later
                    </T>
                  ) : null}
                </T>
              </Animated.View>
            )}

            {!tag && focus.overdue + focus.today > 0 && (
              <View style={{ paddingTop: 16 }}>
                <FocusCard focus={focus} now={clock} onOpen={open} />
              </View>
            )}

            <View style={{ marginTop: 16 }}>
              {GROUP_ORDER.map((group) => {
                if (todayOnly && (group === "upcoming" || group === "someday")) return null;
                const items = grouped[group];
                if (items.length === 0) return null;
                const isDone = group === "done";
                return (
                  <Animated.View key={group} layout={rowLayout} entering={FadeInDown.duration(400)} exiting={FadeOut.duration(150)} style={styles.group}>
                    <View style={styles.groupHeader}>
                      {isDone ? (
                        <Pressable
                          onPress={() => setShowDone((s) => !s)}
                          accessibilityRole="button"
                          accessibilityState={{ expanded: showDone }}
                          hitSlop={10}
                          style={styles.doneToggle}
                        >
                          <T weight="medium" color={c.muted}>
                            {GROUP_TITLES[group]} · {items.length}
                          </T>
                          <View style={showDone && styles.flipped}>
                            <ChevronIcon size={16} color={c.muted} />
                          </View>
                        </Pressable>
                      ) : (
                        <T weight="medium" color={c.muted} accessibilityRole="header">
                          {GROUP_TITLES[group]}
                        </T>
                      )}
                      {isDone && showDone && (
                        <Pressable onPress={clearCompleted} accessibilityRole="button" hitSlop={10}>
                          <T size={13} color={c.muted}>
                            Clear
                          </T>
                        </Pressable>
                      )}
                    </View>
                    {(!isDone || showDone) && (
                      <View style={{ marginTop: 4 }}>
                        {items.map((task) => (
                          <TaskRow
                            key={task.id}
                            task={task}
                            now={clock}
                            activeTag={tag}
                            onTag={toggleTag}
                            writeIn={fresh.indexOf(task.id)}
                            onOpen={() => open(task.id)}
                          />
                        ))}
                      </View>
                    )}
                  </Animated.View>
                );
              })}
            </View>
          </Animated.View>
        </View>
      </Animated.ScrollView>

      <Animated.View pointerEvents="none" style={[styles.scrim, { height: scrimHeight }, scrim]}>
        <LinearGradient
          colors={[c.surface, c.surface, c.dark ? "rgba(15,16,20,0)" : "rgba(244,245,249,0)"]}
          locations={[0, (insets.top + 40) / scrimHeight, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <View style={[styles.topBar, { top: insets.top + 6 }]}>
        <IconButton
          icon={SearchIcon}
          label="Search and commands"
          onPress={() => {
            Keyboard.dismiss();
            setMenu(false);
            setSearch(true);
          }}
        />
        <IconButton
          icon={DotsIcon}
          label="Menu"
          active={menu}
          onPress={() => {
            Keyboard.dismiss();
            setMenu((shown) => !shown);
          }}
        />
      </View>

      <View pointerEvents="box-none" style={[styles.toast, { bottom: Math.max(insets.bottom, 12) + 12 }]}>
        <ToastBar />
      </View>

      {menu && <Menu hasDone={hasDone} onClose={closeMenu} />}
      {search && <SearchPalette tasks={tasks} actions={actions} onPickTask={(task) => open(task.id)} onClose={closeSearch} />}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  column: { width: "100%", maxWidth: 580, alignSelf: "center", paddingHorizontal: 24 },
  hero: { alignItems: "center" },
  wordmark: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { letterSpacing: -1.2, lineHeight: 48 },
  date: { marginTop: 10 },
  hairline: { height: 1, marginTop: 8 },
  section: { marginTop: 28 },
  greetingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  greeting: { flexShrink: 1, letterSpacing: -0.5 },
  filter: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 16 },
  filterChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
  clear: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 16 },
  clearTick: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  group: { paddingBottom: 24 },
  groupHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 2 },
  doneToggle: { flexDirection: "row", alignItems: "center", gap: 4 },
  flipped: { transform: [{ rotate: "180deg" }] },
  scrim: { position: "absolute", left: 0, right: 0, top: 0 },
  topBar: { position: "absolute", right: 16, flexDirection: "row", gap: 4 },
  toast: { position: "absolute", left: 16, right: 16 },
});
