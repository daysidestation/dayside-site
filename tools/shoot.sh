#!/bin/zsh
# Usage: zsh tools/shoot.sh <label>. Serves dist/ and screenshots key pages at phone and desktop widths.
set -e
LABEL=${1:-now}; OUT=/tmp/dayside-shots/$LABEL; mkdir -p $OUT
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
cd "$(dirname $0)/../dist"
python3 -m http.server 8765 >/dev/null 2>&1 & SRV=$!; trap "kill $SRV" EXIT; sleep 1
for page in "" hardware/ privacy.html tos.html; do
  name=${page:-home}; name=${name%/}; name=${name%.html}
  "$CH" --headless=new --hide-scrollbars --virtual-time-budget=4000 --window-size=1440,3000 --screenshot=$OUT/$name-1440.png "http://localhost:8765/$page" 2>/dev/null
  # phones: an iframe, because headless windows will not go under ~500px
  print "<body style=margin:0><iframe src='http://localhost:8765/$page' style='width:390px;height:3000px;border:0'></iframe>" > /tmp/dayside-shots/frame.html
  "$CH" --headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=5000 --window-size=420,3000 --screenshot=$OUT/$name-390.png file:///tmp/dayside-shots/frame.html 2>/dev/null
done
ls $OUT
