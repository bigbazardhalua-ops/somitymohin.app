(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.UI = {
    toast: function(msg) {
      var root = document.getElementById('toast-root');
      if (!root) return;
      root.innerHTML = '<div class="toast-msg">' + FS.esc(msg) + '</div>';
      clearTimeout(FS.UI._t);
      FS.UI._t = setTimeout(function() { root.innerHTML = ''; }, 2600);
    },
    openModal: function(title, bodyHtml, onBind) {
      var root = document.getElementById('modal-root');
      root.innerHTML =
        '<div class="modal-backdrop" id="fs-modal-bg">' +
          '<div class="modal-sheet">' +
            '<div class="row-between" style="margin-bottom:12px;">' +
              '<h3 style="margin:0;font-size:17px;">' + FS.esc(title) + '</h3>' +
              '<button class="btn btn-sm" id="fs-modal-close">✕</button>' +
            '</div>' +
            '<div id="fs-modal-body">' + bodyHtml + '</div>' +
          '</div>' +
        '</div>';
      document.getElementById('fs-modal-close').onclick = FS.UI.closeModal;
      document.getElementById('fs-modal-bg').onclick = function(e) {
        if (e.target.id === 'fs-modal-bg') FS.UI.closeModal();
      };
      if (typeof onBind === 'function') onBind(document.getElementById('fs-modal-body'));
    },
    closeModal: function() {
      var root = document.getElementById('modal-root');
      if (root) root.innerHTML = '';
    },
    walletOptionsHtml: function(selected, order) {
      var sel = String(selected || 'cash');
      var keys = Array.isArray(order) && order.length ? order : ['cash', 'bkash', 'nagad', 'bank'];
      var labels = {
        cash: 'নগদ (Cash)',
        bkash: 'বিকাশ (bKash)',
        nagad: 'নগদ অ্যাপ (Nagad)',
        bank: 'ব্যাংক (Bank)'
      };
      return keys.map(function(k) {
        return '<option value="' + k + '"' + (sel === k ? ' selected' : '') + '>' + (labels[k] || k) + '</option>';
      }).join('');
    },
    confirmModal: function(title, message, confirmLabel, onConfirm, isDanger) {
      FS.UI.openModal(title || 'নিশ্চিত করুন',
        '<div class="neo-inset" style="margin-bottom:14px;font-size:13.5px;line-height:1.55;">' + FS.esc(message || 'আপনি কি নিশ্চিত?') + '</div>' +
        '<div class="grid-2">' +
          '<button id="fs-cfm-no" class="btn">বাতিল</button>' +
          '<button id="fs-cfm-yes" class="btn ' + (isDanger ? 'btn-danger' : 'btn-coral') + '">' + FS.esc(confirmLabel || 'নিশ্চিত করুন') + '</button>' +
        '</div>',
        function() {
          document.getElementById('fs-cfm-no').onclick = FS.UI.closeModal;
          document.getElementById('fs-cfm-yes').onclick = async function() {
            var b = document.getElementById('fs-cfm-yes');
            b.disabled = true;
            FS.UI.closeModal();
            if (typeof onConfirm === 'function') await onConfirm();
          };
        }
      );
    },
    loadImage: function(src) {
      return new Promise(function(resolve) {
        if (!src) return resolve(null);
        var img = new Image();
        img.onload = function() { resolve(img); };
        img.onerror = function() { resolve(null); };
        img.src = src;
      });
    },
    compressImageFile: function(file, maxSize) {
      return new Promise(function(resolve, reject) {
        var reader = new FileReader();
        reader.onload = function(ev) {
          var img = new Image();
          img.onload = function() {
            var dim = maxSize || 180;
            var w = img.width, h = img.height;
            if (w > h && w > dim) { h = Math.round(h * dim / w); w = dim; }
            else if (h > dim) { w = Math.round(w * dim / h); h = dim; }
            var c = document.createElement('canvas');
            c.width = w; c.height = h;
            c.getContext('2d').drawImage(img, 0, 0, w, h);
            resolve(c.toDataURL('image/jpeg', 0.68));
          };
          img.onerror = reject;
          img.src = ev.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    },
    sendFreeSms: function(phone, message) {
      var clean = String(phone || '').replace(/[^0-9+]/g, '');
      if (global.FriendsBridge && typeof global.FriendsBridge.openSms === 'function') {
        global.FriendsBridge.openSms(clean, message);
        return;
      }
      window.location.href = 'sms:' + clean + '?body=' + encodeURIComponent(message);
    },
    sendFreeWhatsApp: function(phone, message) {
      var digits = String(phone || '').replace(/[^0-9]/g, '');
      if (digits.length === 11 && digits.indexOf('01') === 0) digits = '88' + digits;
      var url = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(message);
      if (global.FriendsBridge && typeof global.FriendsBridge.openExternalUrl === 'function') {
        global.FriendsBridge.openExternalUrl(url);
        return;
      }
      window.open(url, '_blank');
    }
  };
})(window);
