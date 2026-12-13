(function(global) {
  'use strict';
  function escXml(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  global.FSExcel = {
    exportWorkbook: function(filename, sheets) {
      var xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<?mso-application progid="Excel.Sheet"?>\n' +
        '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" ' +
        'xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">\n' +
        '<Styles><Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#1E3A5F" ss:Pattern="Solid"/></Style></Styles>\n';

      sheets.forEach(function(sh) {
        xml += '<Worksheet ss:Name="' + escXml(sh.name || 'Sheet1').slice(0, 30) + '"><Table>\n';
        (sh.rows || []).forEach(function(row, idx) {
          xml += '<Row>';
          row.forEach(function(cell) {
            var isNum = typeof cell === 'number' && isFinite(cell);
            var st = idx === 0 ? ' ss:StyleID="hdr"' : '';
            xml += '<Cell' + st + '><Data ss:Type="' + (isNum ? 'Number' : 'String') + '">' + escXml(cell) + '</Data></Cell>';
          });
          xml += '</Row>\n';
        });
        xml += '</Table></Worksheet>\n';
      });
      xml += '</Workbook>';

      if (global.FriendsBridge && typeof global.FriendsBridge.saveTextFile === 'function') {
        global.FriendsBridge.saveTextFile(filename, xml, 'application/vnd.ms-excel');
        return true;
      }
      var blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(function() { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      return true;
    }
  };
})(window);
