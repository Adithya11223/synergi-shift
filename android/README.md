# SYNERGi Shift — Native Android Companion

Kotlin + Jetpack Compose companion app styled with the exact **Frosted Azure & Mint Liquid Glass** design tokens from Stitch, talking directly to the laptop's embedded LAN server (`electron/lan-server.cjs`, port `47820`).

## Included Capabilities
- **QR/PIN Pairing** with persisted session (`SessionStore.kt`)
- **Quick Share Photo & File Upload** straight to laptop `/api/file`
- **Background Notification Sync** (`SynergiNotificationListener.kt` — `NotificationListenerService`)
- **Foreground Continuity Service** (`SynergiForegroundService.kt`)
- **Two-way Clipboard & Synced Notes** (`/api/clipboard`, `/api/note`)

## Build the APK
Open `android/` in **Android Studio**, or build automatically via GitHub Actions:
- [.github/workflows/build-android.yml](file:///Users/adithya/Developer/Synergi%20shift/.github/workflows/build-android.yml)
