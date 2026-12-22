#!/bin/bash
set -eu
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
cp android/assets/* tests/ui.js "$d/"
echo '<script src="ui.js"></script>' >> "$d/index.html"
timeout 20 /opt/google/chrome/chrome --headless --disable-gpu --no-first-run --disable-background-networking --user-data-dir="$d/profile" --window-size=360,700 --dump-dom "file://$d/index.html" > "$d/dom"
tail -c 800 "$d/dom"
grep -q TEST_SUCCESS "$d/dom"
cp tests/{mock,sound}.js "$d/"
sed 's|<script src="app.js"|<script src="mock.js"></script><script src="app.js"|' android/assets/index.html > "$d/sound.html"
echo '<script src="sound.js"></script>' >> "$d/sound.html"
timeout 20 /opt/google/chrome/chrome --headless --disable-gpu --no-first-run --disable-background-networking --user-data-dir="$d/sound-profile" --window-size=390,850 --dump-dom "file://$d/sound.html" > "$d/sound-dom"
tail -c 600 "$d/sound-dom"
grep -q SOUND_SUCCESS "$d/sound-dom"
