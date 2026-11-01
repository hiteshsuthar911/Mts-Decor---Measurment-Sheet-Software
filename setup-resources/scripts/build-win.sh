#!/bin/bash
# ─────────────────────────────────────────────────────────────
# MTS Decor — Windows Installer Build Script
# Usage: bash setup-resources/scripts/build-win.sh
# ─────────────────────────────────────────────────────────────

set -e

echo "========================================"
echo "  MTS Decor — Windows Build"
echo "========================================"

# Step 1: Clean previous dist
echo "🧹 Cleaning dist-electron..."
rm -rf dist-electron

# Step 2: Build frontend
echo "⚡ Building React/Vite frontend..."
npm run build

# Step 3: Build Electron Windows installer
echo "🪟 Building Windows .exe installer..."
npx electron-builder --win --x64

echo ""
echo "✅ BUILD COMPLETE!"
echo "📁 Output: dist-electron/"
ls -lh dist-electron/*.exe dist-electron/*.zip 2>/dev/null || true

