# Friends Somity (`com.somitymohin.app`) — v1.0.1 Pre-Drive Security & Bug-Fix Audit

- **Version:** `1.0.1` (`versionCode 2`)
- **Default Live GAS Gateway:** Pre-configured in `config.js` & `BootSyncWorker.java`
- **Security Leaks:** **0** (Checked legacy refs, OAuth refresh/access tokens, `.jks`, `.clasprc.json`, hardcoded Sheet IDs)
- **Strict Lexer & Balance Check:** 25 JS/MJS/GS + 8 Java + 8 CSS + 9 XML + 4 JSON — **100% PASS**
- **Parity:** 21/21 API actions, 9/9 Sync ops, 52 GAS functions (0 missing helpers), 11/11 FriendsBridge methods.
