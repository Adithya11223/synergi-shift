# SYNERGi Shift Desktop (v2.4.0)

Complete cross-platform continuity workspace built from the **SyncKit Android UI Kit / SYNERGi Shift** Stitch design system (**Frosted Azure & Mint iOS 26 Liquid Glass**).

## What's Included
- **Desktop App (Windows & macOS — 14 screens):** Connect & Pair (live SVG QR + 6-digit PIN), Phone Files (real two-way drag & drop transfer), Transfer Queue & History, Gallery, Photo Preview (EXIF + filmstrip + keyboard nav), Screen Mirror (with **auto-fit Dynamic Island live transfer pill**), Phone as PC Webcam (live phone camera stream + local `getUserMedia`), Instant Hotspot & App Cast, Super Clipboard (two-way + pin/clear), Synced Notes (photo picker + Markdown export), Live Notifications (inline quick reply + app filters), Network Diagnostics (live ping test + sparkline chart), Device & Continuity Settings, and **Versions & Downloads**.
- **Auto-Fit Dynamic Island Live Transfer Pill:** Automatically activates **only** on Dynamic Island–supported Android phones (`iQOO 13`, `Pixel 9 Pro`, `Galaxy S25 Ultra`, `OnePlus 13`, `Xiaomi 15`, `realme GT 7 Pro`, etc.) using exact camera-cutout dimensions — zero in-app settings clutter! Unsupported phones fall back to the standard notification progress bar.
- **Embedded Local LAN Companion Server** (port `47820`): Real two-way pairing, file uploads/downloads, live progress `%`, clipboard/notes/notification sync, and live camera/screen streaming straight from a phone browser.
- **Native Android Companion (`android/`):** Kotlin + Jetpack Compose app with `NotificationListenerService`, foreground continuity service, and `DynamicIslandOverlayService` (`SYSTEM_ALERT_WINDOW`).
- **Standalone Download Page:** `public/downloads.html` (`http://localhost:5173/downloads.html` in dev, `dist/downloads.html` in prod).

## Quick Start

```bash
npm install
npm run dev       # Web app on http://localhost:5173/
npm run server    # Live LAN companion server on port 47820
```

## Build Installers

```bash
npm run dist:win    # Windows Setup .exe + Portable .exe (auto-adds TCP 47820 firewall rule)
npm run dist:mac    # macOS .dmg installer
npm run dist:linux  # Linux AppImage
```

## Publish All Releases Automatically via GitHub Actions

Push this repo to GitHub and push a version tag (`v2.4.0`):

```bash
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
git tag v2.4.0 && git push origin v2.4.0
```

GitHub Actions will automatically build and attach to one **GitHub Release**:
- `SynergiShift-2.4.0-win-x64-nsis.exe` + `SynergiShift-2.4.0-win-x64-portable.exe` + `SHA256SUMS.txt` ([build-windows.yml](.github/workflows/build-windows.yml))
- `SynergiShift-2.4.0-mac-arm64.dmg` ([build-macos.yml](.github/workflows/build-macos.yml))
- `SynergiShift-android.apk` ([build-android.yml](.github/workflows/build-android.yml))

Then paste `<your-username>/<your-repo>` into the **Versions & Downloads** page (`downloads.html` or inside the app) to activate direct download links.
