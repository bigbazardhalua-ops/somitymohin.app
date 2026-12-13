(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  var activeChannel = 'general';
  var replyTarget = null; // { msg_id, sender_name, text }
  var searchText = '';

  function formatTimeBn(ts) {
    if (!ts) return '';
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    var h = d.getHours();
    var m = String(d.getMinutes()).padStart(2, '0');
    var ampm = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 || 12;
    return FS.formatDateBn(ts) + ', ' + FS.toBn(h12 + ':' + m) + ' ' + ampm;
  }

  function parsePoll(raw) {
    if (!raw) return null;
    try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; }
  }

  FS.Chat = {
    setChannel: function(ch) {
      activeChannel = ch || 'general';
      replyTarget = null;
    },

    getUnreadCount: function(userId, somityId, state) {
      if (!userId || !somityId || !state) return 0;
      var lastSeen = Number(FS.Store.getTenant(userId, somityId, 'last_chat_seen_ts', 0));
      var msgs = state.chat || [];
      if (lastSeen === 0) return 0;
      return msgs.filter(function(m) {
        return Number(m.created_at || 0) > lastSeen && m.sender_id !== userId;
      }).length;
    },

    markSeen: function(userId, somityId, state) {
      if (!userId || !somityId || !state) return;
      var maxTs = (state.chat || []).reduce(function(acc, m) {
        return Math.max(acc, Number(m.created_at || 0));
      }, Date.now());
      FS.Store.setTenant(userId, somityId, 'last_chat_seen_ts', maxTs);
    },

    render: function(container, state) {
      var session = FS.Auth.getSession();
      var uid = session && session.user ? session.user.user_id : '';
      var isAdmin = ['owner', 'admin'].indexOf(state.role) !== -1;
      var isCommittee = ['owner', 'admin', 'cashier'].indexOf(state.role) !== -1;
      var activeMemsCount = (state.members || []).filter(function(m) { return m.status === 'active'; }).length || 1;

      if (activeChannel === 'admin_room' && !isCommittee) activeChannel = 'general';

      // Mark chat seen whenever user is viewing the Chat tab
      FS.Chat.markSeen(uid, FS.App.activeSomityId, state);
      if (FS.App && typeof FS.App.updateUnreadBadge === 'function') FS.App.updateUnreadBadge();

      var allMsgs = (state.chat || []).slice().sort(function(a, b) {
        return Number(a.created_at || 0) - Number(b.created_at || 0);
      });
      var msgMap = {};
      allMsgs.forEach(function(m) { msgMap[m.msg_id] = m; });

      var filtered = allMsgs.filter(function(m) {
        if (activeChannel === 'polls') {
          if (!m.poll_json) return false;
        } else {
          if (m.channel !== activeChannel) return false;
        }
        if (searchText) {
          var q = searchText.toLowerCase();
          return String(m.text || '').toLowerCase().indexOf(q) !== -1 ||
                 String(m.sender_name || '').toLowerCase().indexOf(q) !== -1;
        }
        return true;
      });

      var pinnedInChannel = filtered.filter(function(m) { return m.is_pinned === 'yes'; }).slice(-1)[0];
      var canWrite = activeChannel === 'general' ||
                     (activeChannel === 'announcements' && isAdmin) ||
                     (activeChannel === 'admin_room' && isCommittee);

      var tabs = [
        ['general', 'গ্রুপ চ্যাট'],
        ['announcements', 'নোটিশ বোর্ড'],
        ['polls', 'পোল / ভোট']
      ];
      if (isCommittee) tabs.push(['admin_room', 'কমিটি রুম']);

      var soundOn = FS.getChatSound();

      var listHtml = filtered.length ? filtered.map(function(m) {
        var mine = m.sender_id === uid;
        var isNotice = m.channel === 'announcements';
        var isReceiptCard = String(m.text || '').indexOf('[রসিদ]') === 0;
        var poll = parsePoll(m.poll_json);

        var replyHtml = '';
        if (m.reply_to && msgMap[m.reply_to]) {
          var orig = msgMap[m.reply_to];
          replyHtml = '<div class="chat-reply-quote">' +
            '<strong>' + FS.esc(orig.sender_name) + '</strong>: ' +
            FS.esc(String(orig.text || '').slice(0, 90)) +
          '</div>';
        }

        var pollHtml = '';
        if (poll && Array.isArray(poll.options)) {
          var votes = poll.votes || {};
          var totalVotes = Object.keys(votes).length;
          var myVoteIdx = votes.hasOwnProperty(uid) ? Number(votes[uid]) : -1;
          pollHtml = '<div style="margin-top:8px;">' +
            poll.options.map(function(opt, idx) {
              var cnt = Object.keys(votes).filter(function(u) { return Number(votes[u]) === idx; }).length;
              var pct = totalVotes > 0 ? Math.round((cnt / totalVotes) * 100) : 0;
              var votedMe = myVoteIdx === idx;
              return '<button type="button" class="poll-opt-btn ' + (votedMe ? 'voted' : '') + '" data-vote-msg="' + FS.esc(m.msg_id) + '" data-vote-opt="' + idx + '">' +
                '<span class="poll-opt-fill" style="width:' + pct + '%;"></span>' +
                '<span class="poll-opt-inner">' +
                  '<span>' + (votedMe ? '✓ ' : '') + FS.esc(opt) + '</span>' +
                  '<span>' + FS.toBn(cnt) + ' (' + FS.toBn(pct) + '%)</span>' +
                '</span>' +
              '</button>';
            }).join('') +
            '<div class="muted" style="margin-top:6px;text-align:right;">মোট ভোট: ' + FS.toBn(totalVotes) + ' / ' + FS.toBn(activeMemsCount) + ' জন সদস্য</div>' +
          '</div>';
        }

        var bodyHtml = isReceiptCard
          ? '<div class="chat-receipt-card">' +
              '<div style="font-weight:700;color:#059669;margin-bottom:3px;">' + FSIcons.svg('receipt', 14) + ' শেয়ারকৃত ডিজিটাল রসিদ</div>' +
              '<div>' + FS.esc(String(m.text || '').replace('[রসিদ]', '').trim()) + '</div>' +
            '</div>'
          : '<div style="white-space:pre-wrap;word-break:break-word;">' + FS.esc(m.text) + '</div>';

        return '<div class="chat-bubble ' + (mine ? 'mine' : '') + (isNotice ? ' notice' : '') + '">' +
          '<div class="chat-meta row-between">' +
            '<span>' + FS.esc(m.sender_name) + (m.is_pinned === 'yes' ? ' • পিন্ড' : '') + '</span>' +
            '<span>' + formatTimeBn(m.created_at) + '</span>' +
          '</div>' +
          replyHtml +
          bodyHtml +
          pollHtml +
          '<div class="chat-bubble-actions">' +
            (canWrite ? '<button type="button" class="chat-act-link" data-reply-id="' + FS.esc(m.msg_id) + '">রিপ্লাই</button>' : '') +
            (isAdmin ? '<button type="button" class="chat-act-link" data-pin-id="' + FS.esc(m.msg_id) + '" data-pin-next="' + (m.is_pinned === 'yes' ? '0' : '1') + '">' + (m.is_pinned === 'yes' ? 'আনপিন' : 'পিন করুন') + '</button>' : '') +
          '</div>' +
        '</div>';
      }).join('') : '<div class="muted-center">এই চ্যানেলে এখনো কোনো বার্তা নেই। প্রথম বার্তা পাঠিয়ে আলোচনা শুরু করুন!</div>';

      var pinnedStripHtml = pinnedInChannel ? (
        '<div class="chat-pinned-strip">' +
          '<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
            '<strong style="color:var(--accent);">পিন্ড: </strong>' + FS.esc(String(pinnedInChannel.text || '').slice(0, 95)) +
          '</div>' +
          '<span class="badge badge-coral">নোটিশ</span>' +
        '</div>'
      ) : '';

      var replyBarHtml = replyTarget ? (
        '<div class="chat-reply-bar">' +
          '<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
            '<strong>' + FS.esc(replyTarget.sender_name) + '</strong>-এর উত্তরে: ' + FS.esc(String(replyTarget.text || '').slice(0, 55)) +
          '</div>' +
          '<button type="button" id="btn-cancel-reply" class="btn btn-sm" style="padding:3px 9px;">✕</button>' +
        '</div>'
      ) : '';

      var composerHtml = '';
      if (activeChannel === 'polls') {
        composerHtml = isAdmin
          ? '<button id="btn-new-poll" class="btn btn-coral" style="width:100%;margin-top:12px;">' + FSIcons.svg('poll', 16) + ' নতুন পোল / ভোট তৈরি করুন</button>'
          : '<div class="neo-inset muted-center" style="margin-top:10px;">নতুন ভোট শুধু প্রতিষ্ঠাতা বা এডমিন চালু করতে পারবেন। উপরের যেকোনো অপশনে ট্যাপ করে ভোট দিন।</div>';
      } else if (canWrite) {
        composerHtml = replyBarHtml +
          '<div class="chat-composer">' +
            (activeChannel === 'general'
              ? '<button type="button" id="btn-share-rcpt-pick" class="btn btn-icon" title="রসিদ শেয়ার করুন">' + FSIcons.svg('receipt', 18) + '</button>'
              : '') +
            '<input id="chat-input" class="neo-input" placeholder="' +
              (activeChannel === 'announcements' ? 'অফিশিয়াল নোটিশ লিখুন (অটো-পিন হবে)...' :
               activeChannel === 'admin_room' ? 'শুধু কমিটির জন্য গোপন বার্তা...' : 'সমিতি গ্রুপে বার্তা লিখুন...') +
            '" />' +
            '<button type="button" id="btn-chat-send" class="btn btn-coral">' + FSIcons.svg('send', 16) + '</button>' +
          '</div>';
      } else {
        composerHtml = '<div class="neo-inset muted-center" style="margin-top:10px;">অফিশিয়াল নোটিশ বোর্ডে শুধু প্রতিষ্ঠাতা ও এডমিন পোস্ট করতে পারবেন।</div>';
      }

      container.innerHTML =
        '<div class="seg-tabs">' +
          tabs.map(function(t) {
            return '<button class="seg-tab ' + (activeChannel === t[0] ? 'active' : '') + '" data-ch="' + t[0] + '">' + t[1] + '</button>';
          }).join('') +
        '</div>' +
        '<div class="row-between" style="margin-bottom:10px;gap:8px;">' +
          '<input id="chat-search" class="neo-input" value="' + FS.esc(searchText) + '" placeholder="বার্তা বা প্রেরকের নাম খুঁজুন..." style="padding:8px 12px;font-size:12.5px;" />' +
          '<button id="btn-chat-sound" class="btn btn-sm" style="white-space:nowrap;">' +
            FSIcons.svg('bell', 14) + ' ' + (soundOn ? 'সাউন্ড অন' : 'মিউট') +
          '</button>' +
        '</div>' +
        '<div class="neo-card" style="padding:13px;">' +
          pinnedStripHtml +
          '<div class="chat-list" id="chat-scroll">' + listHtml + '</div>' +
          composerHtml +
        '</div>';

      var scrollEl = document.getElementById('chat-scroll');
      if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;

      // Bindings
      container.querySelectorAll('[data-ch]').forEach(function(b) {
        b.onclick = function() {
          activeChannel = b.getAttribute('data-ch');
          replyTarget = null;
          FS.Chat.render(container, state);
        };
      });

      document.getElementById('chat-search').oninput = function(e) {
        searchText = e.target.value;
        FS.Chat.render(container, state);
      };

      document.getElementById('btn-chat-sound').onclick = function() {
        var next = !FS.getChatSound();
        FS.setChatSound(next);
        if (next) FS.playChime();
        FS.UI.toast(next ? 'চ্যাট নোটিফিকেশন সাউন্ড চালু' : 'চ্যাট সাউন্ড মিউট করা হয়েছে');
        FS.Chat.render(container, state);
      };

      if (document.getElementById('btn-cancel-reply')) {
        document.getElementById('btn-cancel-reply').onclick = function() {
          replyTarget = null;
          FS.Chat.render(container, state);
        };
      }

      container.querySelectorAll('[data-reply-id]').forEach(function(btn) {
        btn.onclick = function() {
          var m = msgMap[btn.getAttribute('data-reply-id')];
          if (!m) return;
          replyTarget = { msg_id: m.msg_id, sender_name: m.sender_name, text: m.text };
          FS.Chat.render(container, state);
          var inp = document.getElementById('chat-input');
          if (inp) inp.focus();
        };
      });

      container.querySelectorAll('[data-pin-id]').forEach(function(btn) {
        btn.onclick = async function() {
          var mid = btn.getAttribute('data-pin-id');
          var nextPin = btn.getAttribute('data-pin-next') === '1';
          await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_pin', { msg_id: mid, is_pinned: nextPin });
          FS.UI.toast(nextPin ? 'বার্তা পিন করা হয়েছে ✓' : 'পিন সরানো হয়েছে');
          FS.App.refreshActive(false);
        };
      });

      container.querySelectorAll('[data-vote-msg]').forEach(function(btn) {
        btn.onclick = async function() {
          await FS.Sync.enqueue(FS.App.activeSomityId, 'poll_vote', {
            msg_id: btn.getAttribute('data-vote-msg'),
            option_index: Number(btn.getAttribute('data-vote-opt'))
          });
          FS.UI.toast('আপনার ভোট গৃহীত হয়েছে ✓');
          FS.App.refreshActive(false);
        };
      });

      var sendBtn = document.getElementById('btn-chat-send');
      var chatInput = document.getElementById('chat-input');
      async function doSend() {
        if (!chatInput) return;
        var txt = chatInput.value.trim();
        if (!txt) return;
        chatInput.value = '';
        var rId = replyTarget ? replyTarget.msg_id : '';
        replyTarget = null;
        await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_send', {
          channel: activeChannel,
          text: txt,
          reply_to: rId,
          is_pinned: activeChannel === 'announcements'
        });
        FS.App.refreshActive(false);
      }
      if (sendBtn) sendBtn.onclick = doSend;
      if (chatInput) {
        chatInput.onkeydown = function(e) {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); }
        };
      }

      if (document.getElementById('btn-share-rcpt-pick')) {
        document.getElementById('btn-share-rcpt-pick').onclick = function() {
          openShareReceiptPicker(state);
        };
      }

      if (document.getElementById('btn-new-poll')) {
        document.getElementById('btn-new-poll').onclick = openCreatePollModal;
      }
    }
  };

  function openShareReceiptPicker(state) {
    var memMap = {};
    (state.members || []).forEach(function(m) { memMap[m.member_id] = m; });
    var txs = (state.ledger || []).filter(function(t) { return String(t.is_voided) !== 'yes'; })
      .sort(function(a, b) { return Number(b.created_at) - Number(a.created_at); }).slice(0, 12);

    FS.UI.openModal('সাম্প্রতিক রসিদ চ্যাটে শেয়ার করুন',
      txs.length === 0
        ? '<div class="muted-center">শেয়ার করার মতো কোনো লেনদেন এখনো নেই।</div>'
        : txs.map(function(tx) {
            var m = memMap[tx.member_id] || { name: 'সমিতি অফিস', member_no: '-' };
            return '<div class="neo-inset row-between" style="margin-bottom:8px;">' +
              '<div><strong>' + FS.esc(m.name) + '</strong> • ' + FS.taka(tx.amount) +
              '<div class="muted">' + FS.esc(FS.TX_TYPE_LABELS[tx.type] || tx.type) + ' • ' + FS.formatDateBn(tx.created_at) + '</div></div>' +
              '<button class="btn btn-sm btn-gold" data-pick-tx="' + FS.esc(tx.tx_id) + '">শেয়ার</button>' +
            '</div>';
          }).join(''),
      function(root) {
        root.querySelectorAll('[data-pick-tx]').forEach(function(b) {
          b.onclick = async function() {
            var tx = txs.find(function(x) { return x.tx_id === b.getAttribute('data-pick-tx'); });
            if (!tx) return;
            var m = memMap[tx.member_id] || { name: 'সমিতি অফিস', member_no: '-' };
            var txt = '[রসিদ] ' + m.name + ' (#' + m.member_no + ') • ' + (FS.TX_TYPE_LABELS[tx.type] || tx.type) + ': ' + FS.taka(tx.amount) + ' (' + (FS.WALLET_LABELS[tx.account_type] || tx.account_type) + ') • নং: ' + tx.tx_id;
            await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_send', { channel: 'general', text: txt });
            FS.UI.closeModal();
            FS.UI.toast('রসিদ চ্যাটে শেয়ার হয়েছে ✓');
            FS.App.refreshActive(false);
          };
        });
      }
    );
  }

  function openCreatePollModal() {
    FS.UI.openModal('নতুন পোল / ভোট তৈরি করুন',
      '<label class="field-lbl">ভোটের বিষয় / প্রস্তাবনা *</label>' +
      '<input id="pl-q" class="neo-input" placeholder="যেমন: আগামী মাস থেকে কিস্তি ১,০০০ টাকা করা হোক?" />' +
      '<label class="field-lbl">অপশন ১ *</label><input id="pl-o1" class="neo-input" value="হ্যাঁ, একমত" />' +
      '<label class="field-lbl">অপশন ২ *</label><input id="pl-o2" class="neo-input" value="না, আগেরটাই থাকুক" />' +
      '<label class="field-lbl">অপশন ৩ (ঐচ্ছিক)</label><input id="pl-o3" class="neo-input" placeholder="যেমন: মিটিংয়ে আলোচনা করে ঠিক করা হোক" />' +
      '<label class="field-lbl">অপশন ৪ (ঐচ্ছিক)</label><input id="pl-o4" class="neo-input" placeholder="ঐচ্ছিক অপশন" />' +
      '<button id="btn-pl-save" class="btn btn-coral" style="width:100%;margin-top:14px;">ভোট চালু করুন</button>',
      function() {
        document.getElementById('btn-pl-save').onclick = async function() {
          var q = document.getElementById('pl-q').value.trim();
          if (q.length < 3) return FS.UI.toast('ভোটের বিষয় লিখুন');
          var opts = ['pl-o1', 'pl-o2', 'pl-o3', 'pl-o4'].map(function(id) {
            return document.getElementById(id).value.trim();
          }).filter(Boolean);
          if (opts.length < 2) return FS.UI.toast('কমপক্ষে ২টি অপশন দিন');
          await FS.Sync.enqueue(FS.App.activeSomityId, 'chat_send', {
            channel: 'general',
            text: 'ভোট: ' + q,
            poll: { options: opts, votes: {} },
            is_pinned: true
          });
          FS.UI.closeModal();
          FS.UI.toast('নতুন ভোট চালু হয়েছে ✓');
          FS.App.refreshActive(false);
        };
      }
    );
  }
})(window);
