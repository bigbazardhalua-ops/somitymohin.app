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
