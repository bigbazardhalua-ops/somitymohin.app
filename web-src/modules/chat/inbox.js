(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  function formatShortTimeBn(ts) {
    if (!ts) return '';
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    if (sameDay) {
      var h = d.getHours();
      var m = String(d.getMinutes()).padStart(2, '0');
      return FS.toBn((h % 12 || 12) + ':' + m) + (h >= 12 ? ' PM' : ' AM');
    }
    return FS.formatDateBn(ts);
  }

  function msgPreview(sid, m, displayFn) {
    if (!m) return '';
    var meta = FS.safeJson ? FS.safeJson(m.meta_json, {}) : {};
    if (meta.deleted_for_all) return '🚫 এই বার্তাটি মুছে ফেলা হয়েছে';
    var txt = displayFn(sid, m);
    if (txt) return txt;
    if (meta.media_type === 'image') return '📷 ছবি';
    if (meta.media_type === 'audio') return '🎤 ভয়েস মেসেজ';
    return 'মিডিয়া বার্তা';
  }

  function avatarCircleHtml(m, fallbackTitle) {
    if (m && m.photo_url) {
      return '<img class="chat-inbox-avatar" src="' + FS.esc(m.photo_url) + '" alt="" />';
    }
    var ch = String((m && m.name) || fallbackTitle || '?').trim().slice(0, 1);
    return '<div class="chat-inbox-avatar">' + FS.esc(ch) + '</div>';
  }

  function renderRecentThreads(container, state, headerHtml, allMsgs, rm, ctx) {
    var hiddenSet = FS._ChatActions ? FS._ChatActions.getHiddenSet() : {};
    var lastSeenAll = Number(FS.Store.getTenant(rm.uid, rm.sid, 'last_chat_seen_ts', 0));
    var memByUid = {};
    (state.members || []).forEach(function(m) { if (m.user_id) memByUid[m.user_id] = m; });

    var threadMap = {};
    var unreadMap = {};
    allMsgs.forEach(function(m) {
      if (!m || hiddenSet[m.msg_id]) return;
      var ch = String(m.channel || 'general');
      if (ch === 'admin_room' && !rm.isCommittee) return;
      var clearedTs = FS._ChatActions ? FS._ChatActions.getClearedTs(rm.uid, rm.sid, ch) : 0;
      if (clearedTs > 0 && Number(m.created_at || 0) <= clearedTs) return;
      threadMap[ch] = m;
      if (lastSeenAll > 0 && Number(m.created_at || 0) > lastSeenAll && m.sender_id !== rm.uid) {
        unreadMap[ch] = (unreadMap[ch] || 0) + 1;
      }
    });

    var threads = Object.keys(threadMap).map(function(ch) {
      var last = threadMap[ch];
      var title = ch === 'general' ? 'সমিতি গ্রুপ চ্যাট'
        : (ch === 'announcements' ? 'অফিশিয়াল নোটিশ বোর্ড'
        : (ch === 'admin_room' ? 'কমিটি রুম' : 'ব্যক্তিগত চ্যাট'));
      var dmPeer = null;
      var peerMem = null;
      if (ch.indexOf('dm::') === 0 || ch.indexOf('dm_') === 0) {
        var parts = ch.indexOf('dm::') === 0 ? ch.split('::') : [];
        var meta0 = FS.safeJson ? FS.safeJson(last.meta_json, {}) : {};
        var otherUid = parts.length === 3 ? (parts[1] === rm.uid ? parts[2] : parts[1]) : (last.sender_id === rm.uid ? (meta0.dm_to_id || '') : last.sender_id);
        if (!otherUid || otherUid === rm.uid) return null;
        peerMem = memByUid[otherUid];
        title = peerMem ? peerMem.name : (last.sender_id === rm.uid ? (meta0.dm_to_name || 'সদস্য') : last.sender_name);
        dmPeer = { user_id: otherUid, name: title, member_no: peerMem ? peerMem.member_no : '-' };
      }
      return { ch: ch, title: title, last: last, dmPeer: dmPeer, peerMem: peerMem, unread: unreadMap[ch] || 0 };
    }).filter(Boolean).sort(function(a, b) { return Number(b.last.created_at || 0) - Number(a.last.created_at || 0); });

    if (ctx.searchText) {
      var q = ctx.searchText.toLowerCase();
      threads = threads.filter(function(t) {
        return t.title.toLowerCase().indexOf(q) !== -1 || msgPreview(rm.sid, t.last, ctx.displayFn).toLowerCase().indexOf(q) !== -1;
      });
    }

    container.innerHTML = headerHtml +
      (threads.length === 0
        ? '<div class="neo-card muted-center">এখনো কোনো সাম্প্রতিক চ্যাট থ্রেড নেই।</div>'
        : threads.map(function(t) {
            var isDm = !!t.dmPeer;
            var prevTxt = msgPreview(rm.sid, t.last, ctx.displayFn);
            var prefix = t.last.sender_id === rm.uid ? 'আপনি: ' : (FS.esc(t.last.sender_name) + ': ');
            return '<div class="chat-inbox-item" data-open-thr="' + FS.esc(t.ch) + '">' +
              '<div class="row-gap" style="flex:1;min-width:0;">' +
                avatarCircleHtml(t.peerMem, t.title) +
                '<div style="flex:1;min-width:0;">' +
                  '<div class="row-gap" style="gap:5px;"><strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + FS.esc(t.title) + '</strong>' +
                    (isDm ? '<span class="badge badge-blue" style="font-size:10px;">🔒</span>' : '<span class="badge" style="font-size:10px;">রুম</span>') + '</div>' +
                  '<div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;font-size:12px;">' +
                    prefix + FS.esc(prevTxt.slice(0, 58)) +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div style="text-align:right;flex-shrink:0;">' +
                '<div class="muted" style="font-size:11px;">' + formatShortTimeBn(t.last.created_at) + '</div>' +
                (t.unread > 0 ? '<div style="margin-top:4px;"><span class="chat-unread-dot">' + FS.toBn(t.unread > 99 ? '99+' : t.unread) + '</span></div>' : '') +
              '</div>' +
            '</div>';
          }).join('')
      );

    ctx.bindCommonHeader(container, state, false);
    container.querySelectorAll('[data-open-thr]').forEach(function(el) {
      el.onclick = function() {
        var ch = el.getAttribute('data-open-thr');
        var found = threads.find(function(x) { return x.ch === ch; });
        if (found && found.dmPeer) {
          ctx.openDmPeer(found.dmPeer);
        } else {
          ctx.openRoomChannel(ch);
        }
      };
    });
  }

  function renderDmDirectory(container, state, headerHtml, allMsgs, rm, ctx) {
    var hiddenSet = FS._ChatActions ? FS._ChatActions.getHiddenSet() : {};
    var lastSeenAll = Number(FS.Store.getTenant(rm.uid, rm.sid, 'last_chat_seen_ts', 0));
    var peers = (state.members || []).filter(function(m) {
      return m.status === 'active' && m.user_id && m.user_id !== rm.uid;
    });
    if (ctx.searchText) {
      var q = ctx.searchText.toLowerCase();
      peers = peers.filter(function(m) {
        return String(m.name || '').toLowerCase().indexOf(q) !== -1 || String(m.phone || '').indexOf(q) !== -1;
      });
    }

    // Messenger-style Inbox: compute last message, preview, unread dot & sort by most recent conversation first!
    var enriched = peers.map(function(m) {
      var dmCh = ctx.makeDmChannel(rm.uid, m.user_id);
      var clearedTs = FS._ChatActions ? FS._ChatActions.getClearedTs(rm.uid, rm.sid, dmCh) : 0;
      var convMsgs = allMsgs.filter(function(x) {
        if (!x || x.channel !== dmCh || hiddenSet[x.msg_id]) return false;
        if (clearedTs > 0 && Number(x.created_at || 0) <= clearedTs) return false;
        return true;
      });
      var last = convMsgs.length ? convMsgs[convMsgs.length - 1] : null;
      var unread = lastSeenAll > 0
        ? convMsgs.filter(function(x) { return Number(x.created_at || 0) > lastSeenAll && x.sender_id !== rm.uid; }).length
        : 0;
      return {
        member: m,
        last: last,
        lastTs: last ? Number(last.created_at || 0) : 0,
        count: convMsgs.length,
        unread: unread
      };
    }).sort(function(a, b) {
      if (b.lastTs !== a.lastTs) return b.lastTs - a.lastTs;
      return String(a.member.name || '').localeCompare(String(b.member.name || ''));
    });

    container.innerHTML = headerHtml +
      '<div class="neo-card" style="padding:13px;">' +
        '<strong>ব্যক্তিগত ইনবক্স (১-টু-১) • ' + FS.toBn(enriched.length) + ' জন</strong>' +
        '<div class="muted" style="margin-bottom:10px;font-size:12px;">🔒 ১-টু-১ মেসেজ এনক্রিপ্টেড থাকে — শুধু দুজনই পড়তে পারবেন। নিজেকে নিজে মেসেজ দেওয়া যাবে না।</div>' +
        (enriched.length === 0
          ? '<div class="muted-center">অ্যাপে যুক্ত অন্য কোনো সক্রিয় সদস্য এখনো নেই।</div>'
          : enriched.map(function(item) {
              var m = item.member;
              var prev = item.last
                ? ((item.last.sender_id === rm.uid ? 'আপনি: ' : '') + msgPreview(rm.sid, item.last, ctx.displayFn))
                : (FS.ROLE_LABELS[m.role] || m.role) + ' • #' + FS.padMemberNo(m.member_no);
              return '<div class="chat-inbox-item" data-dm-uid="' + FS.esc(m.user_id) + '">' +
                '<div class="row-gap" style="flex:1;min-width:0;">' +
                  avatarCircleHtml(m, m.name) +
                  '<div style="flex:1;min-width:0;">' +
                    '<div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + FS.esc(m.name) + '</div>' +
                    '<div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;margin-top:2px;">' + FS.esc(prev.slice(0, 56)) + '</div>' +
                  '</div>' +
                '</div>' +
                '<div style="text-align:right;flex-shrink:0;">' +
                  '<div class="muted" style="font-size:11px;">' + (item.lastTs ? formatShortTimeBn(item.lastTs) : 'নতুন') + '</div>' +
                  (item.unread > 0
                    ? '<div style="margin-top:4px;"><span class="chat-unread-dot">' + FS.toBn(item.unread > 99 ? '99+' : item.unread) + '</span></div>'
                    : '<div style="margin-top:3px;"><span class="badge badge-blue" style="font-size:10px;">' + (item.count > 0 ? FS.toBn(item.count) : 'মেসেজ') + '</span></div>') +
                '</div>' +
              '</div>';
            }).join('')
        ) +
      '</div>';

    ctx.bindCommonHeader(container, state, false);
    container.querySelectorAll('[data-dm-uid]').forEach(function(el) {
      el.onclick = function() {
        var peer = peers.find(function(x) { return x.user_id === el.getAttribute('data-dm-uid'); });
        if (!peer || peer.user_id === rm.uid) return;
        ctx.openDmPeer({ user_id: peer.user_id, name: peer.name, member_no: peer.member_no });
      };
    });
  }

  FS._ChatInbox = {
    renderRecentThreads: renderRecentThreads,
    renderDmDirectory: renderDmDirectory,
    formatShortTimeBn: formatShortTimeBn
  };
})(window);
