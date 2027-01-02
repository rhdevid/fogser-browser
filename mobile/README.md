# Fogser Browser Mobile (Android & iOS) — v1.0.0

Capacitor wrapper that packages the exact production `../dist` build of Fogser Browser into native **Android (`.apk`)** and **iOS (`.app` / `.ipa`)** apps with built-in offline fallback (`offline.html`).

## Local Setup

1. Build the web app at the repository root:
   ```bash
   npm install
   npm run build
   ```
2. Install mobile dependencies inside `mobile/`:
   ```bash
   cd mobile
   npm install
   ```
3. Generate and sync native platforms:
   ```bash
   npx cap add android
   npx cap add ios
   npx cap sync
   ```
4. Open in Android Studio or Xcode:
   ```bash
   npx cap open android
   npx cap open ios
   ```

## Automated Builds (GitHub Actions)

`.github/workflows/build-mobile.yml` automatically builds:
- **Android APK (`fogser-browser-android-v1.0.0`)** on `ubuntu-latest`
- **iOS Unsigned Archive (`fogser-browser-ios-unsigned-v1.0.0`)** on `macos-latest`

For App Store / TestFlight distribution, sign the generated Xcode archive using your Apple Developer certificate and provisioning profile.
