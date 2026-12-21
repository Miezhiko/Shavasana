#!/bin/bash
set -eu
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
cp android/assets/* tests/ui.js "$d/"
echo '<script src="ui.js"></script>' >> "$d/index.html"
timeout 20 /opt/google/chrome/chrome --headless --disable-gpu --no-first-run --disable-background-networking --user-data-dir="$d/profile" --window-size=390,850 --dump-dom "file://$d/index.html" > "$d/dom"
tail -c 800 "$d/dom"
grep -q TEST_SUCCESS "$d/dom"
