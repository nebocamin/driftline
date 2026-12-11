# Driftline

Account-free messaging over Reticulum and LXMF. Driftline runs on Android, finds nearby contacts over Wi-Fi, and shows clear delivery states without network jargon. An optional TCP hub and LXMF propagation node extend the route beyond the local network.

> vibe-coded entirely with big pickle llm

## Download

Install the latest Android build: [driftline-v1.3.3.apk](https://github.com/nebocamin/driftline/releases/download/v1.3.3/driftline-v1.3.3.apk). Android may ask you to allow installation from unknown sources.

## Features

- Local-first identity, contacts, and message history stored in SQLite
- Direct Reticulum/LXMF messaging over Wi-Fi, with optional hub and propagation routing
- If direct delivery fails, for example because the contact is offline, the message is handed to the propagation node so the contact can fetch it later
- Clear states: `Sent`, `Delivered`, and `Not sent — tap to retry`
- Long-press a message to copy its text
- QR and address-based contact sharing, plus long-press actions to rename, share, or delete contacts
- New-message notifications
- Erase-all-local-data control
- No account, no phone number, no analytics, no required central service

## Screenshots

Screenshots use fictional demo data.

| Conversations | Chat |
| --- | --- |
| ![Conversations](store/screenshots/1-conversations.png) | ![Chat](store/screenshots/2-chat.png) |

| Network route | Welcome |
| --- | --- |
| ![Network settings](store/screenshots/3-settings.png) | ![Welcome](store/screenshots/4-welcome.png) |

| Splash |
| --- |
| ![Splash](store/screenshots/5-splash.png) |

## How it works

- `src/` — Expo/React Native UI written in TypeScript
- `src/data/` — SQLite-backed repository and local settings
- `src/domain/` — validation, formatting, QR encoding, and network defaults
- `src/transport/` — transport events and bridge to the native module
- `modules/driftline-rns/` — Expo module with RNS/LXMF running through Chaquopy
- `site/` — privacy, terms, and support pages

Messages stay on the device unless they are sent to a contact address the user added. The Wi-Fi route is active by default. TCP hub and propagation node are optional and configurable in Settings; the bundled defaults are public Reticulum infrastructure only, with no private server included.

## Run locally

Requirements: Node.js 24+, npm, Android SDK, and a JDK supported by your SDK setup.

```bash
npm install
npx expo prebuild --platform android
npm run android
```

To build the debug APK directly:

```bash
cd android
./gradlew :app:assembleDebug --no-daemon
```

The debug build expects Metro on port 8081. For a physical device:

```bash
adb reverse tcp:8081 tcp:8081
```

## Checks

```bash
npm run typecheck
npm test
python3 -m py_compile modules/driftline-rns/android/src/main/python/driftline_rns.py
```

## Privacy

There is no sign-up and no account to delete. Identity, contacts, messages, and preferences are stored locally and can be removed from Settings. See [`site/privacy.html`](site/privacy.html) for the full policy.

## Support

Questions and bug reports go through [GitHub Issues](https://github.com/nebocamin/driftline/issues).

## License

[MIT](LICENSE)
