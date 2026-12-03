# Outloud

Speak a task, and it lands on your list with a date, priority and tags. Outloud is a voice-to-task web app built as a portfolio project. Tasks live in the browser, and a small optional server adds background reminders.

**[Try it live](https://outloud-six.vercel.app)** or go straight to [the app](https://outloud-six.vercel.app/app). The live copy runs without background reminders.

![Outloud: dictating two tasks, then correcting one by voice](docs/demo.gif)

*Dictating two tasks in one sentence, adding a third, then fixing its time with "no, make it 6".*

![Outloud landing page: the headline above a laptop and a phone showing the app](docs/landing.png)

*The [landing page](https://outloud-six.vercel.app).*

## Features

**Capture**
- **Voice input** through the Web Speech API (Chrome, Edge, Safari). In browsers without it (Firefox), Outloud falls back to an in-browser Whisper model (`whisper-tiny.en` via transformers.js, in a Web Worker). The model downloads once and is cached. Add `?engine=whisper` to force it.
- **Review before saving.** Voice results show as "Heard: …" for a moment with Cancel and Edit before they are committed.
- **On-device parsing.** `chrono-node` plus a rule set pulls out dates, times, priority, `#tags` and repeat rules ("every Monday", "on the 1st"). Ambiguous times such as "at 6" get a "Meant 6 PM?" chip.
- **Several tasks from one sentence.** "Meeting tomorrow at 6 am and buy groceries tonight at 4pm" becomes two tasks (toggle in the menu).
- **Descriptions.** "Buy a new car, the car name is Mercedes-Benz" becomes the task *Buy a new car* with the description *The car name is Mercedes-Benz*.
- **Checklists.** "Buy groceries: milk, eggs and bread" becomes one task with three ticks. Say "and" or type commas between items.
- **Spoken corrections.** Right after adding a task, "no, make it 6", "actually Friday", "push it back an hour" or "cancel that" change that task instead of adding a new one. Each correction has an Undo.

**Manage**
- **Today card.** Overdue and due-today counts, progress, and what is up next, with an All / Today switch for the list.
- **Open a task** to see its description, checklist and details, then edit it (title, description, date, time, repeat, tags, priority). `Ctrl/Cmd + Enter` saves.
- **Snooze** by 1 hour, until tonight (8 PM) or tomorrow (9 AM), from a task or straight from a reminder.
- **Share or print.** Copy a list as a link, as text with checkboxes, or print it. The link carries the list in its `#fragment` (compressed), so nothing is uploaded; opening it shows the list with an "Add to my Outloud" button.
- **Recurring tasks.** Completing one creates the next occurrence; undo restores both.
- **Tag filters, undo** for delete, complete and clear, and a "you're all clear" state.
- **Command bar** on `Ctrl/Cmd + K`; shortcuts `M` (mic), `N` or `/` (new task).
- **Reminders and PWA.** Optional notifications at the due time (9:00 for all-day tasks), installable with an offline shell. On their own, reminders fire while Outloud is open.
- **Background reminders (optional).** With the push server configured (below), a device is notified even when Outloud is closed.
- **Backup.** Export to JSON and import with Merge or Replace.
- **Dark mode.** The app starts light; switch to dark from the menu. The landing page stays light.

## Stack

Next.js (App Router), React, TypeScript, Tailwind CSS v4, Framer Motion, chrono-node, transformers.js, web-push, Vitest. Phone app: Expo, React Native, Reanimated.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm test` | Run unit tests (parser, corrections, recurrence, backup, reminders, sharing, push) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |

Set `NEXT_PUBLIC_SITE_URL` to your deployed URL so link previews (Open Graph image) resolve correctly.

## Phone app (Expo)

`mobile/` is a native version for iPhone and Android, built with Expo (SDK 58) and Expo Router. It reads sentences with the same code as the web app (`lib/`), so parsing and spoken corrections behave the same.

- Task list with Today view, swipe to snooze or delete, task screen with description, checklist, date, time and priority.
- Reminders are scheduled on the phone, so they arrive with the app closed and need no server.
- Backup import and export use the web app's file format.
- Voice depends on how the app runs. In **Expo Go**, the mic button opens the keyboard and its dictation key writes your words live; say "that's it" to add. In a **development or store build**, the app listens with the phone's own speech engine (`expo-speech-recognition`).

```bash
npm install                # shared parser dependencies
cd mobile
npm install
npx expo login             # the same free account you use in Expo Go
npx expo start             # scan the QR code with the phone (same Wi-Fi)
```

### The real app on an iPhone, for free

Apple's paid developer account isn't needed to try it on your own phone. GitHub builds the app and [Sideloadly](https://sideloadly.io) installs it with a free Apple ID.

1. Run the **iPhone app** workflow ([ios-app.yml](.github/workflows/ios-app.yml)): from the Actions tab, or by pushing to the `ios-build` branch. When it finishes, download the `Outloud-ipa` artifact and unzip it.
2. Install Sideloadly on Windows or macOS. On Windows it needs iTunes and iCloud from Apple's website, not the Microsoft Store versions.
3. Connect the iPhone by cable, drop `Outloud.ipa` into Sideloadly and sign in with your Apple ID.
4. On the iPhone, turn on **Developer Mode** (Settings → Privacy & Security) and trust your profile (Settings → General → VPN & Device Management).

A free signature lasts 7 days; install again to renew it.

Other routes to a build with its own mic are [EAS Build](https://docs.expo.dev/develop/development-builds/introduction/) (for iPhone, with a paid Apple Developer account) or a local Android Studio / Xcode setup. None of these has been tried on a device yet, so treat the native voice path as untested.

## Background reminders (optional)

Without a server a browser can't wake a closed page, so this part needs one. It is off unless configured.

1. Generate keys: `npx web-push generate-vapid-keys`.
2. Copy `.env.example` to `.env.local` and fill it in: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` and a long random `CRON_SECRET`.
3. Call the sender on a schedule (every minute or five) with the secret:

   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" https://your-domain/api/push/send
   ```

   Any scheduler works (cron, a GitHub Actions `schedule`, cron-job.org).
4. Open the menu and turn on **Background reminders**. The browser asks for notification permission.

How it works: when a device opts in, it sends its subscription and its upcoming reminders to `/api/push/sync` and re-sends them when tasks change. The scheduled call to `/api/push/send` delivers whatever has come due through the browser's push service, encrypted and signed with your VAPID key. The service worker skips the notification when Outloud is already on screen.

Notes:
- Reminders are stored in a JSON file (`PUSH_STORE_PATH`, default `.data/push.json`). That suits a VPS, Docker volume or home server. Serverless hosts like Vercel have no persistent disk, so swap `lib/push/store.ts` for a database or key-value store there.
- The server only contacts the real push services (Google, Mozilla, Apple, Windows); any other subscription endpoint is rejected.
- It holds up to 200 devices (`PUSH_MAX_DEVICES`), each with at most 100 reminders, so the file can't grow without end. There are no accounts, so on a public deployment someone could still fill the free places; devices already on the list keep working. A device that hasn't synced for 60 days is dropped.
- This is per device. It does not sync tasks between a phone and a laptop; that would need accounts and a database.
- On iPhone, web push works only after you add Outloud to the Home Screen.

## Deploying

The app is a standard Next.js project, so any Node host works (Vercel, Fly.io, Railway, a VPS). Set `NEXT_PUBLIC_SITE_URL` to the final URL. Add the push variables above only if you want background reminders. `npm run build` followed by `npm start` runs it anywhere Node 22 does.

## Project structure

```
app/                 Routes: / (landing), /app (task app), /share (open a shared list), api/push, icons, manifest, OG image
components/app/      Task screen: TaskApp.tsx wires up the composer, previews, list, dialogs and menu
components/landing/  Hero, nav, demo window, sections
hooks/               Voice (useVoice picks useSpeech or useWhisper), capture and review, task actions, reminders, backup, shortcuts
lib/                 parse.ts, correct.ts, recur.ts, task-ops.ts, schedule.ts, tasks-store.ts, data.ts (backup), reminders.ts, share.ts, push/ (server)
public/sw.js         Service worker (registered in production only)
mobile/              Expo phone app; shares lib/ (parser, corrections, task rules)
tests/               Vitest suites
```

## Privacy

Tasks are stored in your browser's local storage and never uploaded. Share links hold the list in the URL fragment, which browsers don't send to any server. If you turn on background reminders, the server receives, for each upcoming reminder, its task title, due text and time, plus this device's push subscription; turning it off deletes them. With the Web Speech API in Chrome and Edge, audio is processed by the browser vendor's speech service. The Whisper fallback runs entirely on your device.

## License

[MIT](LICENSE)
