# Friends Somity (`com.somitymohin.app`) — v2.0.5 Release Audit Report

- **Version:** `2.0.5` (`versionCode 18`)
- **Includes All Step 1 (`v2.0.4`) Speed & Cache Fixes + Step 2 (`v2.0.5`) Role-Targeted Voice & Status Bar Notifications:**
  1. **Role-Targeted Server Ring-Buffer Ping (`gas/Code.gs`, `TenantManager.gs`, `PaymentRequestService.gs`, `BackupService.gs`, `SheetTemplateService.gs`, `FinanceGovService.gs`):** Isolated `aping_app_admin` (somity approval, quota, handover, restore) and `aping_som_<id>` (installment/loan payment req, join req, bank req, loan event) 10-slot queues with zero raw PII and zero duplicate helper code.
  2. **Offline Bangla Voice + Status Bar (`VoiceNotifier.java`, `BootSyncWorker.java`, `SomityApplication.java`, `MainActivity.java`):** Dedicated `CH_ADMIN_REQ` channel with direct deep-links (`app_admin` / somity `home`), `TextToSpeech` (`bn-BD`), silent/DND safety, atomic non-overlapping lock, persisted 60-ID deduplication (`seen_admin_event_ids_v1`), and Bengali Voice On/Off toggle in Account settings (`launcher/index.js`).
  3. **Strict Quiet Hours (12:00 AM – 05:59 AM) + 06:05 AM Morning Digest (`AlarmScheduler.java`, `AlarmReceiver.java`, `BootSyncWorker.java`):** Suppresses all notifications & voice overnight while keeping unseen events queued; triggers an automatic 06:05 AM digest delivering a grouped InboxStyle status bar list + 1 single consolidated Bengali voice summary.
- **Zero-Duplicate Verification:** 0 duplicate GAS functions (141 unique), 0 duplicate JS module functions, 0 duplicate CSS selectors, 0 missing helpers.
- **Verified Counts:** 44 JS/MJS/GS, 9 Java (9 classes), 60/60 API actions, 8/8 Sync ops, 17/17 FriendsBridge methods, 97/97 static test assertions, 0 leaks, 0 client PII, 0 syntax errors.
