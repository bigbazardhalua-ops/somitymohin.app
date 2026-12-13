# ফ্রেন্ডস সমবায় সমিতি (`com.somitymohin.app`) — v1.0.0 Production Release

একটি সম্পূর্ণ **Clean-Room, Zero-API, Multi-Tenant** পাবলিক সমবায় সমিতি ও গ্রুপ চ্যাট অ্যাপ (Android Hybrid APK + Google Apps Script + Neo-Glass / Dark Glass UI)।

---

## মূল বৈশিষ্ট্যসমূহ

- **পাবলিক মাল্টি-সমিতি লঞ্চার:** ১ অ্যাকাউন্টেই একাধিক সমিতি তৈরি, ইনভাইট কোড (`FS-XXXX`) দিয়ে যোগদান ও কুইক সুইচ।
- **ডায়নামিক ব্র্যান্ডিং:** প্রতি সমিতির নিজস্ব নাম, লোগো/আইকন, অফিশিয়াল সিল ও স্বাক্ষর।
- **সদস্য, RBAC ও শ্যাডো অটো-লিংক:** ৫টি রোল (`Owner > Admin > Cashier > Officer > Member`), অফলাইন সদস্য যোগ (পরে সাইনআপ করলেই হিসাব অটো লিংক), নমিনি/এরিয়া, ডিজিটাল পাসবই, সফট-ডিলিট, ৬-ডিজিট Forgot PIN ও Owner হস্তান্তর।
- **ভার্সনড নীতিমালা ইঞ্জিন:** প্রিসেট টেমপ্লেট, ভার্শন হিস্ট্রি ও সদস্যদের ডিজিটাল সম্মতি লগ।
- **হিসাব ও ৪-ওয়ালেট ডাবল-এন্ট্রি:** Cash, bKash, Nagad, Bank ওয়ালেট, অটো ডাবল-এন্ট্রি মিল, মাসিক Paid/Due ম্যাট্রিক্স, আজকের আদায় ও খেলাপি লিস্ট, অগ্রিম কিস্তি, ঋণ/EMI, ক্যালেন্ডার পঞ্জিকা, বছর শেষে শেয়ার লভ্যাংশ বণ্টন, Audit & Undo।
- **টগল মডিউল:** টান সমিতি (স্বচ্ছ ডিজিটাল ড্র + হ্যাশ), DPS/FDR, Officer হ্যান্ডওভার ও অফিস আয়-ব্যয়।
- **রসিদ ও ফ্রি নোটিফিকেশন:** ডায়নামিক সিল-স্বাক্ষরসহ ইনস্ট্যান্ট PNG রসিদ, ৪-শিট Excel, PDF প্রিন্ট, ১-ট্যাপ ফ্রি SMS/WhatsApp।
- **সমিতি চ্যাট ও ভোটিং:** গ্রুপ চ্যাট, অফিশিয়াল নোটিশ বোর্ড, কমিটি রুম (`admin_room`), রিপ্লাই-কোট, পিন, রসিদ শেয়ার ও লাইভ পোল/ভোটিং।
- **Zero-API নোটিফিকেশন ও অটো ব্যাকআপ:** কোনো থার্ড-পার্টি পুশ API ছাড়াই ৫০ms `CacheService` ব্যাচ পিং (`WorkManager`, নাইট-স্লিপসহ), ১০০% অফলাইন `AlarmManager` কিস্তি অ্যালার্ম, `onPause` অটো-সিঙ্ক ও ৭-দিন রোটেটিং Google Drive JSON ব্যাকআপ + সেফ রিস্টোর।

---

## দ্রুত ডিপ্লয় ও APK বিল্ড গাইড (৩ ধাপ)

### ধাপ ১: Google Apps Script ব্যাকএন্ড চালু করুন (সম্পূর্ণ ফ্রি)
1. পাবলিক অ্যাপের জন্য একটি **নতুন Google অ্যাকাউন্টে** [script.google.com](https://script.google.com) খুলে **New Project** তৈরি করুন।
2. এই ZIP-এর `gas/` ফোল্ডারের ৪টি ফাইল (`Code.gs`, `TenantManager.gs`, `LedgerChatService.gs`, `BackupService.gs`) যোগ করুন এবং Project Settings-এ `Show "appsscript.json" manifest file` অন করে `gas/appsscript.json` বসান।
3. `Code.gs` থেকে **`setupMasterDatabase`** ফাংশনটি সিলেক্ট করে **Run** করুন (একবার পারমিশন দিন)। এটি অটোমেটিক `Friends_Somity_Master_DB` শিট ও `Friends_Somity_Cloud_Root` ড্রাইভ ফোল্ডার তৈরি করে নিরাপদে `ScriptProperties`-এ সেভ করবে।
4. **Deploy → New deployment → Web app** (`Execute as: Me`, `Who has access: Anyone`) দিয়ে **Web App URL** কপি করুন।

### ধাপ ২: GitHub Actions দিয়ে প্রোডাকশন APK বিল্ড করুন
1. একটি **নতুন Private GitHub Repository** খুলে এই ZIP-এর সব ফাইল আপলোড/পুশ করুন।
2. *(রিলিজ সাইন্ড APK-এর জন্য ঐচ্ছিক)* একটি নতুন Android Keystore (`.jks`) বানিয়ে Base64 করে রিপোর `Settings → Secrets and variables → Actions`-এ ৪টি সিক্রেট দিন:
   - `KEYSTORE_B64`
   - `KEYSTORE_PASS`
   - `KEY_ALIAS`
   - `KEY_PASS`
   *(সিক্রেট না দিলেও অটোমেটিক Debug APK বিল্ড হবে।)*
3. **Actions** ট্যাবে `Build Friends Somity v1.0.0 APK` সফল হলে **Artifacts → `Friends-Somity-v1.0.0-APK`** ডাউনলোড করে ফোনে ইনস্টল করুন।

### ধাপ ৩: অ্যাপ চালু ও সার্ভার লিংক
- অ্যাপ ওপেন করে **"সার্ভার"** বাটনে আপনার GAS Web App URL বসিয়ে **"সংযোগ টেস্ট"** করে সেভ করুন (URL ছাড়াও সম্পূর্ণ অফলাইন লোকাল মোডে সব ফিচার টেস্ট করা যাবে)।
- এরপর **"নতুন অ্যাকাউন্ট"** খুলে ১ মিনিটেই নিজের সমিতি চালু করুন এবং সেটিংস থেকে **Battery Unrestricted** চালু করে দিন যাতে ব্যাকগ্রাউন্ড নোটিফিকেশন নির্বিঘ্নে কাজ করে।
