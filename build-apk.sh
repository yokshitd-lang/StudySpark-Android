#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
SDK_DIR="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="$SDK_DIR/build-tools/35.0.0"
ANDROID_JAR="$SDK_DIR/platforms/android-34/android.jar"

BUILD_DIR="$PROJECT_DIR/build-offline"
OUT_APK="$PROJECT_DIR/StudySpark-v3.8-debug.apk"
KEYSTORE="$BUILD_DIR/debug.keystore"

if [ ! -f "$ANDROID_JAR" ]; then
  echo "ERROR: android.jar not found at $ANDROID_JAR" >&2
  exit 1
fi

rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex"

echo "1/6 Compiling Android resources with aapt2..."
"$BUILD_TOOLS/aapt2" compile --dir "$PROJECT_DIR/app/src/main/res" -o "$BUILD_DIR/res.zip"

echo "2/6 Linking manifest, resources, and web assets..."
"$BUILD_TOOLS/aapt2" link \
  -I "$ANDROID_JAR" \
  --manifest "$PROJECT_DIR/app/src/main/AndroidManifest.xml" \
  -A "$PROJECT_DIR/app/src/main/assets" \
  --java "$BUILD_DIR/gen" \
  --auto-add-overlay \
  -o "$BUILD_DIR/unsigned-unaligned.apk" \
  "$BUILD_DIR/res.zip"

echo "3/6 Compiling Java sources..."
find "$BUILD_DIR/gen" "$PROJECT_DIR/app/src/main/java" -name '*.java' > "$BUILD_DIR/sources.txt"
javac -cp "$ANDROID_JAR" -source 1.8 -target 1.8 -Xlint:-deprecation -d "$BUILD_DIR/classes" @"$BUILD_DIR/sources.txt"

echo "4/6 Converting bytecode to DEX with d8..."
find "$BUILD_DIR/classes" -name '*.class' > "$BUILD_DIR/classes.txt"
"$BUILD_TOOLS/d8" --lib "$ANDROID_JAR" --min-api 24 --output "$BUILD_DIR/dex" $(cat "$BUILD_DIR/classes.txt")

echo "5/6 Packaging and zip-aligning APK..."
cp "$BUILD_DIR/unsigned-unaligned.apk" "$BUILD_DIR/with-dex.apk"
(
  cd "$BUILD_DIR/dex"
  zip -q -u "$BUILD_DIR/with-dex.apk" classes*.dex
)
"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_DIR/with-dex.apk" "$BUILD_DIR/aligned.apk"

echo "6/6 Signing debug APK and verifying..."
keytool -genkeypair \
  -keystore "$KEYSTORE" \
  -storepass android \
  -keypass android \
  -alias androiddebugkey \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -dname "CN=Android Debug,O=StudySpark,C=IN" >/dev/null 2>&1

"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias androiddebugkey \
  --ks-pass pass:android \
  --key-pass pass:android \
  --out "$OUT_APK" \
  "$BUILD_DIR/aligned.apk"

"$BUILD_TOOLS/apksigner" verify --verbose "$OUT_APK"
ls -lh "$OUT_APK"
echo "SUCCESS: Built $OUT_APK"
