# 📦 MTS Decor — Desktop Setup Resources

This folder contains everything needed to build, package, and distribute
the **MTS Decor MS PRO** desktop application for Windows (and future macOS/Tablet).

---

## 📁 Folder Structure

```
setup-resources/
├── assets/              ← Installer assets (icons, banners, splash screens)
│   ├── icon.ico         ← Windows .ico (256×256 + multi-size)
│   ├── icon.png         ← Source PNG (1024×1024)
│   ├── installer-banner.bmp  ← NSIS top banner (150×57 px)
│   └── installer-wizard.bmp  ← NSIS sidebar wizard (164×314 px)
│
├── scripts/             ← Build & release automation scripts
│   ├── build-win.sh     ← One-command Windows build script
│   ├── build-mac.sh     ← macOS DMG build script
│   └── release.sh       ← Version bump + tag + release helper
│
└── docs/                ← User-facing documentation
    ├── INSTALLATION.md  ← Step-by-step install guide (Windows)
    ├── FIRST_LAUNCH.md  ← License key activation guide
    └── CHANGELOG.md     ← Version history
```

---

## 🚀 How to Build Windows Installer (.exe)

### Prerequisites
- Node.js 18+
- `npm install` in project root
- Windows build icon at `build/icon.png` (already present)

### One-Command Build

```bash
# From project root:
npm run electron:build:win
```

Output will be in `dist-electron/`:
- `MTS Decor Setup x.x.x.exe` — NSIS one-click installer
- `MTS Decor-x.x.x-win.zip`  — Portable ZIP (no install needed)

---

## 📋 Current Build Status

| Platform   | Status      | Output File                        |
|------------|-------------|-------------------------------------|
| ✅ Windows | Built       | `MTS Decor Setup 1.0.0.exe` (123MB) |
| ✅ macOS   | Built       | `MTS Decor-1.0.0-arm64.dmg`        |
| 🔜 Linux   | Planned     | AppImage                           |
| 🔜 Tablet  | Planned     | Windows Store / Android APK        |

---

## 🔐 License Key System

See [`docs/FIRST_LAUNCH.md`](docs/FIRST_LAUNCH.md) for full details.

**Quick Summary:**
- First launch on a new device → Enter **License Key** + **Password**
- License Key is tied to your device (hardware fingerprint)
- Subsequent logins → **Password only** (key already activated)
- License keys are generated from the **MTS Admin Portal** (`license-portal/`)

---

## 📞 Support

- **Developer:** Hitesh Jagdish Suthar
- **App Version:** 1.0.0
- **App ID:** `com.mtsdecor.measurementsheet`

