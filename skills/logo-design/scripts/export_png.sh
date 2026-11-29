#!/bin/bash
# Export every SVG under a folder to PNG with headless Google Chrome.
# Usage: export_png.sh LOGO_DIR [ICON_PX=1024] [SCALE=2]
#   files named icon_* -> ICON_PX square; others -> SCALE x their viewBox size.
#   SVGs without a background rect export with a transparent background.
set -e
DIR=$(cd "$1" && pwd); ICON=${2:-1024}; SCALE=${3:-2}
CHROME=$(command -v google-chrome || command -v chromium || command -v chromium-browser)
[ -n "$CHROME" ] || { echo "no Chrome/Chromium found" >&2; exit 1; }
TMP=$(mktemp -d)
find "$DIR" -name '*.svg' | while read -r f; do
  read -r W H < <(sed -nE 's/.*viewBox="[-0-9.]+ [-0-9.]+ ([0-9.]+) ([0-9.]+)".*/\1 \2/p' "$f" | head -1)
  case "$(basename "$f")" in icon_*) S=$(python3 -c "print($ICON/$W)");; *) S=$SCALE;; esac
  PW=$(python3 -c "print(round($W*$S))"); PH=$(python3 -c "print(round($H*$S))")
  echo "<html><body style='margin:0;background:transparent'><img src='file://$f' style='display:block;width:${PW}px;height:${PH}px'></body></html>" > "$TMP/p.html"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --default-background-color=00000000 \
    --allow-file-access-from-files --screenshot="${f%.svg}.png" --window-size="$PW,$PH" "file://$TMP/p.html" 2>/dev/null
done
rm -rf "$TMP"
