# Fogser Browser Mobile (Pure `tao` + `wry`)

Android & iOS mobile apps powered by **pure `tao 0.31` + `wry 0.50` + `rust-embed 8`** — **tanpa Tauri** dan **tanpa Capacitor**.

- **Android (`platforms/android/`)**: Gradle + Kotlin `MainActivity : WryActivity()` dengan `tao::android_binding!` + `wry::android_binding!` + `wry::android_setup`, di-compile lewat `cargo-ndk` menjadi `libfogser_mobile.so` (`arm64-v8a`) lalu dibungkus APK.
- **iOS (`platforms/ios/`)**: XcodeGen + Swift host (`AppDelegate.swift` memanggil `start_app()`) yang me-link `libfogser_mobile.a` (`aarch64-apple-ios`) lalu dibungkus IPA unsigned.
- **Desktop (`/rust/`)**: Tetap pure `tao` + `wry` dengan AdBlock (`adblock-rust`) dan installer Windows NSIS.

Build otomatis dijalankan lewat GitHub Actions: `.github/workflows/build-mobile.yml`.
