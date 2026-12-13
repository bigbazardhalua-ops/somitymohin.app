(function(global) {
  'use strict';
  global.FSCharts = {
    renderNeoDonut: function(percent, labelText, subText) {
      var pct = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
      var r = 62;
      var c = 2 * Math.PI * r;
      var dash = (pct / 100) * c;
      var gap = c - dash;
      var progressCircle = pct > 0
        ? ('<circle cx="88" cy="88" r="' + r + '" fill="none" stroke="url(#fsRingCoral)" stroke-width="22" stroke-linecap="round" ' +
           'stroke-dasharray="' + dash.toFixed(1) + ' ' + gap.toFixed(1) + '" transform="rotate(-90 88 88)"/>')
        : '';
      return (
        '<div class="neo-donut-shell">' +
          '<svg class="neo-donut-svg" viewBox="0 0 176 176">' +
            '<defs>' +
              '<linearGradient id="fsRingCoral" x1="0%" y1="0%" x2="100%" y2="100%">' +
                '<stop offset="0%" stop-color="#FF9A44"/>' +
                '<stop offset="100%" stop-color="#FA5238"/>' +
              '</linearGradient>' +
            '</defs>' +
            '<circle cx="88" cy="88" r="' + r + '" fill="none" class="neo-donut-track" stroke-width="22"/>' +
            progressCircle +
          '</svg>' +
          '<div class="neo-donut-center">' +
            '<div class="neo-donut-pct">' + (global.FS ? FS.toBn(pct) : pct) + '%</div>' +
            '<div class="neo-donut-lbl">' + (labelText || 'আদায়') + '</div>' +
            '<div class="neo-donut-sub">' + (subText || '') + '</div>' +
          '</div>' +
        '</div>'
      );
    },
    renderBarChart: function(items) {
      if (!items || !items.length) return '<div class="muted-center">কোনো ডেটা নেই</div>';
      var maxVal = Math.max.apply(null, items.map(function(x) { return Number(x.value) || 0; })) || 1;
      return '<div class="neo-bars">' + items.map(function(it) {
        var h = Math.max(8, Math.round(((Number(it.value) || 0) / maxVal) * 100));
        return '<div class="neo-bar-col">' +
          '<div class="neo-bar-track"><div class="neo-bar-fill" style="height:' + h + '%"></div></div>' +
          '<div class="neo-bar-lbl">' + it.label + '</div>' +
        '</div>';
      }).join('') + '</div>';
    }
  };
})(window);
