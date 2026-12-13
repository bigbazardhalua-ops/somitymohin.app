(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var adminBypassed = false;
  var activeDownloadUrl = '';

  function hasValidHttpsUrl(url) {
    return typeof url === 'string' && url.trim().indexOf('https://') === 0;
  }

  function formatSizeMb(bytes) {
    var b = Number(bytes || 0);
    if (!b || b <= 0) return '';
    return FS.toBn((b / (1024 * 1024)).toFixed(1)) + ' MB';
  }

  function startNativeOrBrowserDownload(apk) {
    activeDownloadUrl = String((apk && apk.download_url) || '').trim();
    if (!hasValidHttpsUrl(activeDownloadUrl)) {
      return FS.UI.toast('বৈধ আপডেট ডাউনলোড লিংক পাওয়া যায়নি');
    }
    var progWrap = document.getElementById('upd-prog-wrap');
    var progFill = document.getElementById('upd-prog-fill');
    var progTxt = document.getElementById('upd-prog-txt');
    var dlBtn = document.getElementById('btn-upd-start');
    var fbBtn = document.getElementById('btn-upd-browser');

    if (global.FriendsBridge && typeof global.FriendsBridge.downloadAndInstallApk === 'function') {
      if (progWrap) progWrap.classList.remove('hidden');
      if (progFill) progFill.style.width = '4%';
      if (progTxt) progTxt.textContent = 'ডাউনলোড শুরু হচ্ছে...';
      if (dlBtn) { dlBtn.disabled = true; dlBtn.textContent = 'ডাউনলোড হচ্ছে...'; }
      if (fbBtn) fbBtn.classList.add('hidden');
      global.FriendsBridge.downloadAndInstallApk(activeDownloadUrl, String(apk.latest_version || 'latest'));
    } else if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') {
      global.FriendsBridge.openExternalUrl(activeDownloadUrl);
    } else {
      global.open(activeDownloadUrl, '_blank');
    }
  }

  global.onApkDownloadProgress = function(percent, status, dlKb, totKb) {
    var pct = Math.max(0, Math.min(100, Number(percent || 0)));
    var st = String(status || '');
    var progWrap = document.getElementById('upd-prog-wrap');
    var progFill = document.getElementById('upd-prog-fill');
    var progTxt = document.getElementById('upd-prog-txt');
    var dlBtn = document.getElementById('btn-upd-start');
    var fbBtn = document.getElementById('btn-upd-browser');

    if (progWrap) progWrap.classList.remove('hidden');
    if (progFill) progFill.style.width = pct + '%';

    if (st.indexOf('error:') === 0) {
      var errMsg = st.slice(6) || 'ডাউনলোড ব্যর্থ';
      if (progTxt) progTxt.innerHTML = '<span style="color:var(--accent);">ত্রুটি: ' + FS.esc(errMsg) + '</span>';
      if (dlBtn) { dlBtn.disabled = false; dlBtn.textContent = 'আবার চেষ্টা করুন'; }
      if (fbBtn) fbBtn.classList.remove('hidden');
      return;
    }

    if (st === 'need_permission') {
      if (progTxt) progTxt.textContent = 'অনুগ্রহ করে "Install unknown apps" চালু করে ব্যাক করুন — ইনস্টলার অটো খুলবে ✓';
      if (dlBtn) { dlBtn.disabled = false; dlBtn.textContent = 'ইনস্টল চালিয়ে যান'; }
      return;
    }

    if (st === 'installing' || st === 'ready') {
      if (progTxt) progTxt.textContent = 'ডাউনলোড ১০০% সম্পন্ন — Android ইনস্টলার খোলা হচ্ছে ✓';
      if (dlBtn) { dlBtn.disabled = false; dlBtn.textContent = 'আবার ইনস্টল করুন'; }
      return;
    }

    var kbStr = Number(totKb) > 0
      ? (' (' + FS.toBn(Math.round(Number(dlKb) / 102.4) / 10) + ' / ' + FS.toBn(Math.round(Number(totKb) / 102.4) / 10) + ' MB)')
      : (Number(dlKb) > 0 ? (' (' + FS.toBn(dlKb) + ' KB)') : '');
    if (progTxt) progTxt.textContent = 'আপডেট ডাউনলোড হচ্ছে: ' + FS.toBn(pct) + '%' + kbStr;
  };

  FS.Updater = {
    isUpdateAvailable: function(apkCfg) {
      var apk = apkCfg || (FS.Auth ? (FS.Auth.getAppConfig().apk_update || {}) : {});
      if (!apk || !apk.latest_version) return false;
      return FS.compareVersions(apk.latest_version, FS.APP_VERSION) > 0;
    },

    isMandatory: function(apkCfg) {
      var apk = apkCfg || (FS.Auth ? (FS.Auth.getAppConfig().apk_update || {}) : {});
      if (!FS.Updater.isUpdateAvailable(apk)) return false;
      if (!hasValidHttpsUrl(apk.download_url)) return false;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
      if (apk.update_mode === 'mandatory') return true;
      if (apk.min_version && FS.compareVersions(FS.APP_VERSION, apk.min_version) < 0) return true;
      return false;
    },

    checkAndEnforce: function(apkCfg) {
      var apk = apkCfg || (FS.Auth ? (FS.Auth.getAppConfig().apk_update || {}) : {});
      var existing = document.getElementById('fs-force-update-overlay');
      if (!FS.Updater.isMandatory(apk) || adminBypassed) {
        if (existing) existing.remove();
        return false;
      }
      if (existing) return true;

      var isSuper = FS.Auth && FS.Auth.isAppAdmin();
      var sizeTxt = formatSizeMb(apk.size_bytes);
      var div = document.createElement('div');
      div.id = 'fs-force-update-overlay';
      div.className = 'force-update-overlay';
      div.innerHTML =
        '<div class="neo-card force-update-card">' +
          '<img src="./icon-192.png" width="64" height="64" style="border-radius:18px;box-shadow:var(--shadow-out-sm);" alt="" />' +
          '<div style="margin-top:10px;"><span class="badge badge-coral">জরুরি আপডেট (Mandatory)</span></div>' +
          '<h2 style="margin:8px 0 4px;font-size:19px;">নতুন ভার্সন v' + FS.esc(apk.latest_version) + '</h2>' +
          '<div class="muted">আপনার বর্তমান ভার্সন v' + FS.esc(FS.APP_VERSION) + (sizeTxt ? (' • সাইজ: ' + sizeTxt) : '') + '</div>' +
          '<div class="neo-inset" style="margin:12px 0;text-align:left;font-size:12.5px;">' +
            '<strong>এই আপডেটে নতুন যা থাকছে:</strong>' +
            '<div style="margin-top:4px;white-space:pre-wrap;">' + FS.esc(apk.changelog || 'গুরুত্বপূর্ণ নিরাপত্তা ও নতুন ফিচার যুক্ত করা হয়েছে। অ্যাপ চালু রাখতে এখনই আপডেট করুন।') + '</div>' +
          '</div>' +
          '<div id="upd-prog-wrap" class="hidden" style="margin-bottom:12px;">' +
            '<div class="neo-prog-track"><div id="upd-prog-fill" class="neo-prog-fill" style="width:0%;"></div></div>' +
            '<div id="upd-prog-txt" class="muted" style="margin-top:6px;font-weight:700;">প্রস্তুত হচ্ছে...</div>' +
          '</div>' +
          '<button id="btn-upd-start" class="btn btn-coral" style="width:100%;">এখনই আপডেট ও ইনস্টল করুন</button>' +
          '<button id="btn-upd-browser" class="btn btn-sm btn-blue hidden" style="width:100%;margin-top:8px;">ব্রাউজারে ডাউনলোড করুন</button>' +
          (isSuper ? '<button id="btn-upd-sa-bypass" class="btn btn-sm" style="width:100%;margin-top:10px;">অ্যাডমিন বাইপাস (কন্ট্রোল সেন্টারে যান)</button>' : '') +
        '</div>';
      document.body.appendChild(div);

      document.getElementById('btn-upd-start').onclick = function() { startNativeOrBrowserDownload(apk); };
      document.getElementById('btn-upd-browser').onclick = function() {
        if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(apk.download_url);
        else global.open(apk.download_url, '_blank');
      };
      if (document.getElementById('btn-upd-sa-bypass')) {
        document.getElementById('btn-upd-sa-bypass').onclick = function() {
          adminBypassed = true;
          div.remove();
          if (FS.App) FS.App.openAppAdmin();
        };
      }
      return true;
    },

    openOptionalUpdateModal: function(apkCfg) {
      var apk = apkCfg || (FS.Auth ? (FS.Auth.getAppConfig().apk_update || {}) : {});
      if (!FS.Updater.isUpdateAvailable(apk)) {
        return FS.UI.toast('আপনার অ্যাপটি ইতিমধ্যেই সর্বশেষ ভার্সন (v' + FS.APP_VERSION + ') ✓');
      }
      var sizeTxt = formatSizeMb(apk.size_bytes);

      FS.UI.openModal('নতুন অ্যাপ আপডেট — v' + apk.latest_version,
        '<div class="neo-inset" style="margin-bottom:10px;font-size:12.5px;">' +
          '<div class="row-between"><span>বর্তমান ভার্সন:</span><strong>v' + FS.esc(FS.APP_VERSION) + '</strong></div>' +
          '<div class="row-between" style="margin-top:3px;"><span>নতুন ভার্সন:</span><strong style="color:var(--accent-green);">v' + FS.esc(apk.latest_version) + (sizeTxt ? (' (' + sizeTxt + ')') : '') + '</strong></div>' +
        '</div>' +
        '<div class="neo-inset" style="margin-bottom:12px;font-size:12.5px;white-space:pre-wrap;">' +
          FS.esc(apk.changelog || 'নতুন ফিচার, দ্রুতগতি ও নিরাপত্তা আপডেট যুক্ত হয়েছে। আপনার কোনো ডেটা বা লগইন মুছবে না।') +
        '</div>' +
        '<div id="upd-prog-wrap" class="hidden" style="margin-bottom:12px;">' +
          '<div class="neo-prog-track"><div id="upd-prog-fill" class="neo-prog-fill" style="width:0%;"></div></div>' +
          '<div id="upd-prog-txt" class="muted" style="margin-top:6px;font-weight:700;">প্রস্তুত হচ্ছে...</div>' +
        '</div>' +
        '<button id="btn-upd-start" class="btn btn-coral" style="width:100%;">অ্যাপের ভেতরেই ডাউনলোড ও ইনস্টল করুন</button>' +
        '<button id="btn-upd-browser" class="btn btn-sm btn-blue" style="width:100%;margin-top:8px;">ব্রাউজার দিয়ে ডাউনলোড করুন</button>',
        function() {
          document.getElementById('btn-upd-start').onclick = function() { startNativeOrBrowserDownload(apk); };
          document.getElementById('btn-upd-browser').onclick = function() {
            if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') global.FriendsBridge.openExternalUrl(apk.download_url);
            else global.open(apk.download_url, '_blank');
          };
        }
      );
    },

    resetBypassForTest: function() { adminBypassed = false; }
  };
})(window);
