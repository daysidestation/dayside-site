#!/bin/zsh
# Renders tools/social/og.html to assets/social/og.png at 1200x630. Run `npm run tokens` first.
cd "$(dirname $0)/../.."
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --allow-file-access-from-files \
  --force-device-scale-factor=1 --window-size=1200,630 --virtual-time-budget=3000 \
  --screenshot="$PWD/assets/social/og.png" "file://$PWD/tools/social/og.html" 2>/dev/null
ls -la assets/social/og.png
