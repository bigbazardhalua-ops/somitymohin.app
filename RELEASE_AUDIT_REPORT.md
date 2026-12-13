# Friends Somity (`com.somitymohin.app`) — v1.7.0 Release Audit Report

- **Version:** `1.7.0` (`versionCode 10`)
- **v1.7.0 Upgrades (Private-Repo 1-Click Auto-Release + In-App Updater):**
  1. **Private-Repo 2-Mode Workflow (`testing` vs `public`):** `testing` builds a private test APK without touching Live GAS or alerting users; `public` auto-deploys Live GAS, uploads the signed `.apk` to Google Drive (`APK_Releases`, keeping latest 3) via `ci_publish_apk` (authenticated with private `GAS_SCRIPT_ID`), and activates In-App Update automatically.
  2. **In-App Direct APK Downloader & Installer (`MainActivity.java` + `core/app-updater.js`):** Downloads `.apk` inside the app with live `0% -> 100%` progress bar, verifies ZIP/PK magic bytes, handles Android 8+ `REQUEST_INSTALL_PACKAGES` permission & auto-resumes installer via `FileProvider`, plus browser fallback.
  3. **Mandatory Force-Update Lock (`FS.Updater`):** Enforces full-screen unclosable update screen for `mandatory` or `< min_version` releases, with safe online/HTTPS guards and Super Admin (`01820906716`) emergency bypass.
- **Security Leaks:** **0** | **Strict JS Token+Bracket Issues:** **0**
- **Verified Counts:** 41 JS/MJS/GS, 8 Java, 118 GAS functions, 54/54 API actions, 8/8 Sync ops, 13/13 FriendsBridge methods.
