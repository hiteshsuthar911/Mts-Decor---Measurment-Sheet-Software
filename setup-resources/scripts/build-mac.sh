#!/bin/bash
# ─────────────────────────────────────────────────────────────
# MTS Decor — macOS DMG Build Script
# Usage: bash setup-resources/scripts/build-mac.sh
# ─────────────────────────────────────────────────────────────

set -e

echo "========================================"
echo "  MTS Decor — macOS Build"
echo "========================================"

rm -rf dist-electron

echo "⚡ Building React/Vite frontend..."
npm run build

echo "🍎 Building macOS .dmg..."
npx electron-builder --mac

echo ""
echo "✅ BUILD COMPLETE!"
ls -lh dist-electron/*.dmg 2>/dev/null || true

