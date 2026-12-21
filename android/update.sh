#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
sdk=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-/opt/android-sdk}}
export PATH="$sdk/build-tools/35.0.0:$PATH"
lib="$sdk/platforms/android-35/android.jar"
version=$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' AndroidManifest.xml)
code=$(sed -n 's/.*android:versionCode="\([0-9]*\)".*/\1/p' AndroidManifest.xml)
if [[ ! "$version" =~ ^[0-9]{4}\.[0-9]{2}\.[0-9]{2}\.[1-9][0-9]*$ || "${version##*.}" != "$code" ]]; then
  echo "Expected YYYY.MM.DD.versionCode in AndroidManifest.xml" >&2
  exit 1
fi
umask 077
mkdir -p build
d=$(mktemp -d build/run.XXXXXX)
trap 'rm -rf "$d"' EXIT
aapt2 compile --dir res -o "$d/res.zip"
aapt2 link -I "$lib" --manifest AndroidManifest.xml -A assets -o "$d/app.apk" "$d/res.zip"
javac --release 17 -encoding UTF-8 -classpath "$lib" -d "$d" *.java
d8 --release --min-api 26 --lib "$lib" --output "$d" "$d"/ru/lfk/local/*.class
(cd "$d"; zip -q app.apk classes.dex)
zipalign 4 "$d/app.apk" "$d/aligned.apk"
if [[ ! -e build/key.p12 && ! -e build/password ]]; then
 openssl rand -hex 24 > build/password
 keytool -genkeypair -keystore build/key.p12 -storepass:file build/password -alias lfk -keyalg RSA -validity 12000 -dname CN=LFK
fi
apksigner sign --ks build/key.p12 --ks-pass file:build/password --out "$d/lfk.apk" "$d/aligned.apk"
apksigner verify --verbose "$d/lfk.apk"
zipalign -c 4 "$d/lfk.apk"
mv "$d/lfk.apk" build/lfk.apk
asset="build/shavasana-$version.apk"
cp build/lfk.apk "$asset"
printf 'Tag: v%s\nTitle: Shavasana for Android v%s\nAsset: android/%s\n' "$version" "$version" "$asset"
