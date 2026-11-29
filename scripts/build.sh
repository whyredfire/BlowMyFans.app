#!/bin/sh
# Builds an Apple silicon "Blow My Fans.app" into ./build, ad-hoc signed unless SIGN_IDENTITY names a
# certificate: releases use the self-signed "whyredfire.dev", or a Developer ID, e.g.
# SIGN_IDENTITY="Developer ID Application: Jane Doe (ABCDE12345)". Only a Developer ID lets the helper
# and the app verify each other; other signatures carry no team for them to check.
set -eu
cd "$(dirname "$0")/.."

HELPER_LABEL="dev.whyredfire.blowmyfans.helper"
APP="build/Blow My Fans.app"
ARCHS="--arch arm64"
BUILD="$(git rev-list --count HEAD)"
# Releases pass their version; other builds are named after the commit, e.g. 0.2.0-3-gabc1234-dirty.
VERSION="${VERSION:-$(git describe --tags --dirty --always --match 'v[0-9]*' | sed 's/^v//')}"
SPARKLE=".build/artifacts/sparkle/Sparkle/Sparkle.xcframework/macos-arm64_x86_64/Sparkle.framework"
IDENTITY="${SIGN_IDENTITY:--}"

swift build -c release $ARCHS
BIN="$(swift build -c release $ARCHS --show-bin-path)"

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$APP/Contents/Library/LaunchServices" "$APP/Contents/Frameworks"

cp Support/Info.plist "$APP/Contents/"
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion $BUILD" -c "Set :CFBundleShortVersionString $VERSION" "$APP/Contents/Info.plist"
cp "$BIN/BlowMyFans" "$APP/Contents/MacOS/"
cp "$BIN/BlowMyFansHelper" "$APP/Contents/Library/LaunchServices/$HELPER_LABEL"
cp "Support/$HELPER_LABEL.plist" Support/helper-tool.sh Support/AppIcon.icns "$APP/Contents/Resources/"
cp -R Support/Database Support/Localization/*.lproj "$APP/Contents/Resources/"
ditto "$SPARKLE" "$APP/Contents/Frameworks/Sparkle.framework"

FRAMEWORK="$APP/Contents/Frameworks/Sparkle.framework/Versions/B"
# Sparkle ships universal; keep only the Apple silicon half of each binary.
for binary in Sparkle Autoupdate Updater.app/Contents/MacOS/Updater \
    XPCServices/Downloader.xpc/Contents/MacOS/Downloader XPCServices/Installer.xpc/Contents/MacOS/Installer; do
    lipo "$FRAMEWORK/$binary" -thin arm64 -output "$FRAMEWORK/$binary"
done

# Sign inside-out: Sparkle's nested executables, the framework, the helper, then the app.
for item in XPCServices/Installer.xpc XPCServices/Downloader.xpc Autoupdate Updater.app; do
    codesign --force --options runtime --sign "$IDENTITY" "$FRAMEWORK/$item"
done
codesign --force --options runtime --sign "$IDENTITY" "$APP/Contents/Frameworks/Sparkle.framework"
codesign --force --options runtime --sign "$IDENTITY" --identifier "$HELPER_LABEL" \
    "$APP/Contents/Library/LaunchServices/$HELPER_LABEL"
case "$IDENTITY" in
    "Developer ID Application:"*) codesign --force --options runtime --sign "$IDENTITY" "$APP" ;;
    # The entitlement lets the app load Sparkle, which a signature without a team can't tie to it.
    *) codesign --force --options runtime --sign "$IDENTITY" --entitlements Support/BlowMyFans.entitlements "$APP" ;;
esac
codesign --verify --deep --strict "$APP"

echo "Built $APP $VERSION ($BUILD)"
