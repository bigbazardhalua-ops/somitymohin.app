(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  function defaultLocalAppConfig() {
    return {
      feature_flags: {
        allow_somity_create: true,
        require_somity_approval: false,
        enable_chat: true,
        enable_tan_somity: true,
        enable_dps_fdr: true,
        enable_officer_mode: true,
        enable_investments: true,
        maintenance_mode: false
      },
      broadcast_notice: '',
      apk_update: { latest_version: FS.APP_VERSION, min_version: '1.0.0', update_mode: 'optional', download_url: '', changelog: '' }
    };
  }

  function getLocalDB() {
    var db = FS.Store.getGlobal('local_cloud_db', {
      users: [],
      somities: {},
      join_requests: [],
      pin_resets: [],
      handovers: [],
      restore_requests: [],
      quota_requests: [],
      member_invites: [],
      crash_logs: [],
      phone_change_requests: [],
      admin_ping_rings: {},
      keep_warm_active: false,
      app_config: defaultLocalAppConfig()
    });
    if (!db.app_config) db.app_config = defaultLocalAppConfig();
    if (!Array.isArray(db.handovers)) db.handovers = [];
    if (!Array.isArray(db.restore_requests)) db.restore_requests = [];
    if (!Array.isArray(db.quota_requests)) db.quota_requests = [];
    if (!Array.isArray(db.member_invites)) db.member_invites = [];
    if (!Array.isArray(db.crash_logs)) db.crash_logs = [];
    if (!Array.isArray(db.phone_change_requests)) db.phone_change_requests = [];
    if (!db.admin_ping_rings || typeof db.admin_ping_rings !== 'object') db.admin_ping_rings = {};
    return db;
  }

  function isLocalAppAdmin(u) {
    var saPh = global.__FS_TEST_SA_PHONE__ || '';
    return !!(u && saPh && FS.normalizePhone(u.phone) === FS.normalizePhone(saPh));
  }

  function localPingKey(uid, isSuper) {
    return (isSuper ? 'pk_sa_' : 'pk_u_') + String(uid || '');
  }

  function computeLocalSomityQuota(db, u) {
    var uid = u ? u.user_id : '';
    var isSuper = isLocalAppAdmin(u);
    var owned = 0;
    Object.keys(db.somities || {}).forEach(function(sid) {
      var so = db.somities[sid];
      if (!so) return;
      var isOwn = so.owner_id === uid || (so.members || []).some(function(m) { return m.user_id === uid && m.role === 'owner'; });
      if (isOwn) owned++;
    });
    var approvedSlots = 0, pendingReq = null, lastRejected = null;
    (db.quota_requests || []).forEach(function(q) {
      if (q.user_id !== uid) return;
      if (q.status === 'approved') approvedSlots++;
      else if (q.status === 'pending') pendingReq = q;
      else if (q.status === 'rejected') lastRejected = q;
    });
    var allowed = isSuper ? 9999 : (1 + approvedSlots);
    return {
      owned: owned,
      allowed: allowed,
      remaining: Math.max(0, allowed - owned),
      can_create: isSuper || owned < allowed,
      pending_request: pendingReq,
      last_rejected: pendingReq ? null : lastRejected
    };
  }

  function resolveLocalPerms(mem) {
    var base = FS.getDefaultRolePerms(mem ? mem.role : 'member');
    if (!mem || mem.role === 'owner' || mem.role === 'auditor') return base;
    try {
      var custom = JSON.parse(mem.perms_json || '{}');
      Object.keys(base).forEach(function(k) {
        if (typeof custom[k] === 'boolean') base[k] = custom[k];
      });
    } catch (e) {}
    return base;
  }

  function saveLocalDB(db) {
    FS.Store.setGlobal('local_cloud_db', db);
  }

  function listLocalSomities(db, uid) {
    var out = [];
    Object.keys(db.somities).forEach(function(sid) {
      var s = db.somities[sid];
      var m = (s.members || []).find(function(x) { return x.user_id === uid && x.status === 'active'; });
      if (m) {
        out.push({
          somity_id: sid,
          name: s.settings.name,
          invite_code: s.settings.invite_code,
          icon_url: s.settings.icon_data_url || '',
          role: m.role,
          status: s.status || 'active',
          joined_at: m.joined_at
        });
      }
    });
    return out;
  }

  function pushLocalAudit(sObj, user, action, targetId, detail) {
    sObj.audit = sObj.audit || [];
    sObj.audit.push({
      audit_id: FS.uuid('AUD'),
      actor_id: user.user_id,
      actor_name: user.name,
      action: action,
      target_id: String(targetId || ''),
      detail_json: JSON.stringify(detail || {}),
      created_at: Date.now()
    });
  }

  function pushLocalAdminPing(db, channelKey, eventId, eventType, byUid, somityId, somityName) {
    if (!db.admin_ping_rings) db.admin_ping_rings = {};
    var arr = Array.isArray(db.admin_ping_rings[channelKey]) ? db.admin_ping_rings[channelKey] : [];
    var idStr = String(eventId || '');
    arr = arr.filter(function(x) { return x && x.id !== idStr; });
    arr.push({
      id: idStr,
      type: String(eventType || 'notice'),
      scope: channelKey === 'app_admin' ? 'app_admin' : (String(channelKey).indexOf('usr_') === 0 ? 'user_invite' : 'somity_admin'),
      ts: Date.now(),
      by_uid: String(byUid || ''),
      somity_id: String(somityId || ''),
      title: (somityName ? somityName + ' — ' : '') + eventType,
      body: 'নতুন রিকোয়েস্ট এসেছে',
      voice_bn: 'নতুন রিকোয়েস্ট এসেছে। অনুগ্রহ করে অ্যাপ দেখুন।'
    });
    if (arr.length > 10) arr = arr.slice(arr.length - 10);
    db.admin_ping_rings[channelKey] = arr;
  }

  function listLocalPendingInvites(db, uid) {
    return (db.member_invites || []).filter(function(x) {
      return x && x.target_user_id === uid && x.status === 'pending';
    }).slice().reverse();
  }

  function localDispatch(action, body) {
    var db = getLocalDB();
    var now = Date.now();
    var phone = FS.normalizePhone(body.phone);

    if (action === 'health') {
      return { ok: true, mode: 'local', configured: true, version: FS.APP_VERSION, ts: now };
    }

    if (action === 'register') {
      if (!phone || phone.length < 10) return { ok: false, error: 'সঠিক মোবাইল নম্বর দিন (১১ ডিজিট)' };
      if (!body.name || String(body.name).trim().length < 2) return { ok: false, error: 'আপনার পূর্ণ নাম দিন' };
      if (!body.pin || String(body.pin).trim().length < 4) return { ok: false, error: 'কমপক্ষে ৪ ডিজিটের PIN দিন' };
      if (db.users.some(function(u) { return u.phone === phone; })) {
        return { ok: false, error: 'এই নম্বরে ইতিমধ্যেই অ্যাকাউন্ট আছে, লগইন করুন' };
      }
      var u = {
        user_id: FS.uuid('U').toUpperCase(),
        phone: phone,
        name: String(body.name).trim(),
        pin_hash: String(body.pin_hash || body.pin),
        recovery: String(body.recovery_answer || '').trim().toLowerCase(),
        must_change_pin: false,
        prefs: {},
        last_active_at: now,
        created_at: now
      };
      db.users.push(u);
      var linked = 0;
      Object.keys(db.somities).forEach(function(sid) {
        (db.somities[sid].members || []).forEach(function(m) {
          if (m.phone === phone && !m.user_id) {
            m.user_id = u.user_id;
            m.updated_at = now;
            linked++;
          }
        });
      });
      var inviteJoin = null;
      var regCode = String(body.invite_code || '').trim().toUpperCase();
      if (regCode) {
        var foundSid = Object.keys(db.somities).find(function(k) { return db.somities[k].settings.invite_code === regCode; });
        if (!foundSid) {
          inviteJoin = { ok: false, error: 'ভুল ইনভাইট কোড! কোডটি যাচাই করুন' };
        } else {
          var targetSo = db.somities[foundSid];
          if ((targetSo.members || []).some(function(m) { return m.user_id === u.user_id && m.status === 'active'; })) {
            inviteJoin = { ok: true, somity_name: targetSo.settings.name, already_member: true, message: 'ইতিমধ্যেই অটো-লিংক হয়ে যুক্ত হয়েছেন' };
          } else {
            db.join_requests.push({
              req_id: FS.uuid('REQ'), somity_id: foundSid, user_id: u.user_id,
              phone: u.phone, name: u.name, note: 'নতুন রেজিস্ট্রেশনের সময় ইনভাইট কোড দিয়ে আবেদন',
              status: 'pending', created_at: now
            });
            inviteJoin = { ok: true, somity_name: targetSo.settings.name, message: 'আবেদন পাঠানো হয়েছে। এডমিন অ্যাপ্রুভ করলে যুক্ত হবেন।' };
          }
        }
      }
      saveLocalDB(db);
      return {
        ok: true,
        user: { user_id: u.user_id, phone: u.phone, name: u.name },
        is_app_admin: isLocalAppAdmin(u),
        ping_key: localPingKey(u.user_id, isLocalAppAdmin(u)),
        app_config: db.app_config,
        somity_quota: computeLocalSomityQuota(db, u),
        session_token: FS.uuid('TOK'),
        must_change_pin: false,
        user_prefs: u.prefs || {},
        linked_somities: linked,
        invite_join: inviteJoin,
        pending_invites: listLocalPendingInvites(db, u.user_id),
        somities: listLocalSomities(db, u.user_id)
      };
    }

    if (action === 'login') {
      var found = db.users.find(function(x) { return x.phone === phone; });
      if (!found) return { ok: false, error: 'এই নম্বরে কোনো অ্যাকাউন্ট পাওয়া যায়নি' };
      if (found.pin_hash !== String(body.pin_hash || body.pin || '')) {
        return { ok: false, error: 'ভুল PIN/পাসওয়ার্ড' };
      }
      Object.keys(db.somities).forEach(function(sid) {
        (db.somities[sid].members || []).forEach(function(m) {
          if (m.phone === phone && !m.user_id) { m.user_id = found.user_id; m.updated_at = now; }
        });
      });
      found.last_active_at = now;
      found.forced_logout = false;
      saveLocalDB(db);
      return {
        ok: true,
        user: { user_id: found.user_id, phone: found.phone, name: found.name },
        is_app_admin: isLocalAppAdmin(found),
        ping_key: localPingKey(found.user_id, isLocalAppAdmin(found)),
        must_change_pin: !!found.must_change_pin,
        user_prefs: found.prefs || {},
        app_config: db.app_config,
        somity_quota: computeLocalSomityQuota(db, found),
        pending_invites: listLocalPendingInvites(db, found.user_id),
        phone_change_status: (db.phone_change_requests || []).slice().reverse().find(function(p) { return p.user_id === found.user_id; }) || null,
        session_token: FS.uuid('TOK'),
        somities: listLocalSomities(db, found.user_id)
      };
    }

    if (action === 'reset_pin_confirm') {
      var u2 = db.users.find(function(x) { return x.phone === phone; });
      if (!u2) return { ok: false, error: 'অ্যাকাউন্ট পাওয়া যায়নি' };
      var ansOk = body.recovery_answer && u2.recovery && String(body.recovery_answer).trim().toLowerCase() === u2.recovery;
      var codeObj = db.pin_resets.find(function(r) { return r.phone === phone && r.code === String(body.reset_code || '') && !r.used && r.expires_at > now; });
      if (!ansOk && !codeObj) return { ok: false, error: 'রিকভারি উত্তর বা এডমিন রিসেট কোড মেলেনি' };
      if (codeObj) codeObj.used = true;
      u2.pin_hash = String(body.new_pin_hash || body.new_pin || '');
      u2.must_change_pin = false;
      saveLocalDB(db);
      return { ok: true, message: 'PIN সফলভাবে রিসেট হয়েছে। এখন লগইন করুন।' };
    }

    var uid = String(body.user_id || '');
    var curUser = db.users.find(function(x) { return x.user_id === uid; });
    if (!curUser) return { ok: false, error: 'সেশন পাওয়া যায়নি, আবার লগইন করুন', code: 'UNAUTH' };

    if (action === 'me') {
      return {
        ok: true,
        user: { user_id: curUser.user_id, phone: curUser.phone, name: curUser.name },
        is_app_admin: isLocalAppAdmin(curUser),
        ping_key: localPingKey(curUser.user_id, isLocalAppAdmin(curUser)),
        must_change_pin: !!curUser.must_change_pin,
        user_prefs: curUser.prefs || {},
        app_config: db.app_config,
        somity_quota: computeLocalSomityQuota(db, curUser),
        pending_invites: listLocalPendingInvites(db, uid),
        phone_change_status: (db.phone_change_requests || []).slice().reverse().find(function(p) { return p.user_id === uid; }) || null,
        somities: listLocalSomities(db, uid)
      };
    }
    if (action === 'logout') return { ok: true };

    if (action === 'user_prefs_save') {
      var patchP = (body && body.prefs && typeof body.prefs === 'object') ? body.prefs : {};
      if (!curUser.prefs || typeof curUser.prefs !== 'object') curUser.prefs = {};
      ['theme', 'ui_mode', 'ws_view', 'voice_notif_enabled', 'chat_sound', 'onboarding_seen_v1', 'chat_hidden_ids', 'chat_cleared_map'].forEach(function(k) {
        if (patchP[k] !== undefined) curUser.prefs[k] = patchP[k];
      });
      saveLocalDB(db);
      return { ok: true, user_prefs: curUser.prefs };
    }

    if (action === 'change_pin') {
      var oldHVal = String(body.old_pin_hash || body.old_pin || '');
      var newHVal = String(body.new_pin_hash || body.new_pin || '');
      if (curUser.pin_hash !== oldHVal) {
        return { ok: false, error: 'বর্তমান PIN সঠিক নয়' };
      }
      if ((body.new_pin && String(body.new_pin).trim() === String(body.old_pin || '').trim()) || newHVal === oldHVal) {
        return { ok: false, error: 'নতুন PIN অবশ্যই বর্তমান/অস্থায়ী PIN থেকে আলাদা হতে হবে' };
      }
      curUser.pin_hash = newHVal;
      curUser.must_change_pin = false;
      if (body.recovery_answer && String(body.recovery_answer).trim()) {
        curUser.recovery = String(body.recovery_answer).trim().toLowerCase();
      }
      saveLocalDB(db);
      return { ok: true, must_change_pin: false, message: 'PIN সফলভাবে পরিবর্তন হয়েছে ✓' };
    }

    if (action === 'member_invite_respond') {
      var invId = String(body.invite_id || '');
      var dec = String(body.decision || '');
      if (!invId || (dec !== 'accept' && dec !== 'decline')) return { ok: false, error: 'সঠিক সিদ্ধান্ত দিন' };
      var inv = (db.member_invites || []).find(function(x) { return x.invite_id === invId; });
      if (!inv) return { ok: false, error: 'আমন্ত্রণ পাওয়া যায়নি' };
      if (inv.target_user_id !== uid) return { ok: false, error: 'এই আমন্ত্রণটি আপনার অ্যাকাউন্টের জন্য নয়' };
      if (inv.status !== 'pending') return { ok: false, error: 'ইতিমধ্যেই প্রসেস করা হয়েছে' };
      inv.updated_at = now;
      if (dec === 'decline') {
        inv.status = 'declined';
        saveLocalDB(db);
        return { ok: true, status: 'declined', pending_invites: listLocalPendingInvites(db, uid), somities: listLocalSomities(db, uid), message: 'সমিতিতে যোগদানের আমন্ত্রণ বাতিল করা হয়েছে।' };
      }
      var tSo = db.somities[inv.somity_id];
      if (!tSo) return { ok: false, error: 'সমিতিটি আর সক্রিয় নেই' };
      var maxLimInv = Number((tSo.admin_meta && tSo.admin_meta.max_members) || 0);
      if (maxLimInv > 0 && (tSo.members || []).filter(function(m) { return m.status === 'active'; }).length >= maxLimInv) {
        return { ok: false, error: 'এই সমিতির সর্বোচ্চ সদস্য সীমা (' + maxLimInv + ' জন) পূর্ণ হয়েছে।' };
      }
      if (!(tSo.members || []).some(function(m) { return m.user_id === uid || m.phone === curUser.phone; })) {
        var nextMNo = String(tSo.members.length + 1).padStart(3, '0');
        tSo.members.push({
          member_id: 'M_' + nextMNo, user_id: uid, phone: curUser.phone, name: curUser.name,
          member_no: nextMNo, shares: inv.shares, role: inv.role || 'member', status: 'active',
          area: inv.area || 'সাধারণ', nominee_json: '{}', photo_url: '', perms_json: '{}', kyc_json: '{}',
          config_json: inv.config_json || '{}', joined_at: now, updated_at: now
        });
        pushLocalAudit(tSo, curUser, 'MEMBER_INVITE_ACCEPTED', 'M_' + nextMNo, { invite_id: invId });
      }
      inv.status = 'accepted';
      saveLocalDB(db);
      return {
        ok: true, status: 'accepted', somity_id: inv.somity_id, somity_name: tSo.settings.name,
        pending_invites: listLocalPendingInvites(db, uid), somities: listLocalSomities(db, uid),
        message: '"' + tSo.settings.name + '"-এ সফলভাবে যুক্ত হয়েছেন ✓'
      };
    }

    if (action === 'admin_overview') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন (Super Admin) এটি দেখতে পারবেন', code: 'FORBIDDEN' };
      var ONLINE_MS_L = 5 * 60 * 1000;
      var DAY_MS_L = 86400000;
      var onlineNowL = 0, dauL = 0, wauL = 0, mauL = 0;
      db.users.forEach(function(u) {
        var la = Number(u.last_active_at || 0);
        if (la > 0) {
          var df = now - la;
          if (df <= ONLINE_MS_L) onlineNowL++;
          if (df <= DAY_MS_L) dauL++;
          if (df <= 7 * DAY_MS_L) wauL++;
          if (df <= 30 * DAY_MS_L) mauL++;
        }
      });
      var sList = Object.keys(db.somities).map(function(k) {
        var so = db.somities[k];
        var owMem = (so.members || []).find(function(m) { return m.role === 'owner'; });
        var owUid = owMem ? owMem.user_id : (so.owner_id || '');
        var owUser = db.users.find(function(u) { return u.user_id === owUid; });
        var actMems = (so.members || []).filter(function(m) { return m.status === 'active'; });
        var linkedCntL = 0, onCntL = 0, somLaL = owUser ? Number(owUser.last_active_at || 0) : 0;
        actMems.forEach(function(m) {
          if (m.user_id) {
            linkedCntL++;
            var mu = db.users.find(function(x) { return x.user_id === m.user_id; });
            var mla = mu ? Number(mu.last_active_at || 0) : 0;
            if (mla > 0 && (now - mla <= ONLINE_MS_L)) onCntL++;
            if (mla > somLaL) somLaL = mla;
          }
        });
        var crTs = (so.audit && so.audit[0]) ? so.audit[0].created_at : now;
        var refTsL = somLaL || crTs;
        var inact30L = (now - refTsL) > (30 * DAY_MS_L);
        var mObjL = Object.assign({ somity_notice: '', suspend_reason: '', max_members: 0, expiry_date: '', last_backup_at: 0 }, so.admin_meta || {});
        return {
          somity_id: k,
          name: so.settings.name,
          invite_code: so.settings.invite_code,
          owner_id: owUid,
          owner_label: owMem ? (owMem.name + ' (' + owMem.phone + ')') : '-',
          owner_last_active_at: owUser ? Number(owUser.last_active_at || 0) : 0,
          owner_online: !!(owUser && owUser.last_active_at && (now - owUser.last_active_at <= ONLINE_MS_L)),
          member_count: actMems.length,
          app_linked_count: linkedCntL,
          online_count: onCntL,
          somity_last_active_at: somLaL,
          inactive_30d: inact30L,
          meta: mObjL,
          status: so.status || 'active',
          created_at: crTs
        };
      });
      return {
        ok: true,
        version: FS.APP_VERSION,
        server_health: { props_keys: 12, props_bytes: 2048, props_kb: 2.0, props_limit_kb: 500, keep_warm_active: !!db.keep_warm_active },
        stats: {
          total_users: db.users.length,
          total_somities: sList.length,
          active_somities: sList.filter(function(x) { return x.status === 'active'; }).length,
          pending_somities: sList.filter(function(x) { return x.status === 'pending'; }).length,
          suspended_somities: sList.filter(function(x) { return x.status === 'suspended'; }).length,
          pending_handovers: db.handovers.filter(function(h) { return h.status === 'pending'; }).length,
          pending_restores: db.restore_requests.filter(function(r) { return r.status === 'pending'; }).length,
          pending_quotas: db.quota_requests.filter(function(q) { return q.status === 'pending'; }).length,
        pending_phone_changes: db.phone_change_requests.filter(function(p) { return p.status === 'pending'; }).length,
        online_now: onlineNowL, dau: dauL, wau: wauL, mau: mauL,
        inactive_somities_30d: sList.filter(function(x) { return x.inactive_30d; }).length
        },
        app_config: db.app_config,
        somities: sList.slice(Math.max(0, Number((body && body.branch_offset) || 0)), Math.max(0, Number((body && body.branch_offset) || 0)) + Math.max(10, Math.min(100, Number((body && body.branch_limit) || 50)))),
        somities_paging: {
          offset: Math.max(0, Number((body && body.branch_offset) || 0)),
          limit: Math.max(10, Math.min(100, Number((body && body.branch_limit) || 50))),
          total: sList.length,
          has_more: (Math.max(0, Number((body && body.branch_offset) || 0)) + Math.max(10, Math.min(100, Number((body && body.branch_limit) || 50)))) < sList.length
        },
        handover_requests: db.handovers.slice().reverse(),
        restore_requests: db.restore_requests.slice().reverse(),
        quota_requests: db.quota_requests.slice().reverse(),
        phone_change_requests: db.phone_change_requests.slice().reverse(),
        crash_logs: db.crash_logs.slice().reverse().slice(0, 25)
      };
    }

    if (action === 'admin_update_config') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি পরিবর্তন করতে পারবেন', code: 'FORBIDDEN' };
      var patchCfg = body.app_config || {};
      if (patchCfg.feature_flags) db.app_config.feature_flags = Object.assign(db.app_config.feature_flags, patchCfg.feature_flags);
      if (patchCfg.broadcast_notice !== undefined) db.app_config.broadcast_notice = String(patchCfg.broadcast_notice || '').slice(0, 500);
      if (patchCfg.tutorial_video_url !== undefined) {
        var tvuL = String(patchCfg.tutorial_video_url || '').trim().slice(0, 400);
        if (tvuL && tvuL.indexOf('https://') !== 0 && tvuL.indexOf('http://') !== 0) return { ok: false, error: 'ভিডিও লিংক https:// দিয়ে শুরু হতে হবে' };
        db.app_config.tutorial_video_url = tvuL;
      }
      if (patchCfg.apk_update) db.app_config.apk_update = Object.assign(db.app_config.apk_update, patchCfg.apk_update);
      saveLocalDB(db);
      return { ok: true, app_config: db.app_config, message: 'গ্লোবাল অ্যাপ কনফিগারেশন সেভ হয়েছে ✓' };
    }

    if (action === 'admin_set_somity_status') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি পরিবর্তন করতে পারবেন', code: 'FORBIDDEN' };
      var ts = db.somities[body.somity_id];
      if (!ts) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
      ts.status = body.status || 'active';
      ts.admin_meta = ts.admin_meta || {};
      if (body.status === 'suspended' && body.suspend_reason !== undefined) ts.admin_meta.suspend_reason = String(body.suspend_reason || '').trim();
      else if (body.status === 'active') ts.admin_meta.suspend_reason = '';
      saveLocalDB(db);
      return { ok: true, somity_id: body.somity_id, status: ts.status, message: 'সমিতির স্ট্যাটাস আপডেট হয়েছে (' + ts.status + ')' };
    }

    if (action === 'admin_sheet_fixer') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      var fixCnt = 0;
      Object.keys(db.somities).forEach(function(k) {
        var so = db.somities[k];
        (so.members || []).forEach(function(m) {
          m.member_no = FS.padMemberNo(m.member_no);
          m.phone = FS.normalizePhone(m.phone);
          if (m.perms_json === undefined) m.perms_json = '{}';
        });
        (so.ledger || []).forEach(function(t) {
          t.period = FS.normalizePeriod(t.period);
        });
        fixCnt++;
      });
      saveLocalDB(db);
      var sfOff = Math.max(0, Number((body && body.offset) || 0));
      var sfLim = Math.max(1, Math.min(25, Number((body && body.limit) || 10)));
      var sfBatch = Math.max(0, Math.min(sfLim, fixCnt - sfOff));
      var sfNext = sfOff + sfBatch;
      var sfMore = sfNext < fixCnt;
      return {
        ok: true, offset: sfOff, next_offset: sfNext, total_somities: fixCnt, has_more: sfMore,
        pruned_ping_keys: 0, ping_storage_kb: 1, fixed_somities: sfBatch, fixed_ledger_periods: 0, fixed_member_nos: 0,
        message: sfMore ? ('ব্যাচ সম্পন্ন (' + sfNext + '/' + fixCnt + 'টি সমিতি)...') : ('লোকাল ডাটা ফরম্যাট ফিক্স সম্পন্ন (' + fixCnt + 'টি সমিতি)')
      };
    }

    if (action === 'client_error_report') {
      var items = Array.isArray(body.logs) ? body.logs.slice(0, 10) : [{ source: body.source || 'runtime', message: body.message || '', stack: body.stack || '', ts: now }];
      var savedN = 0;
      items.forEach(function(it) {
        if (!it || !it.message) return;
        db.crash_logs.push({
          log_id: FS.uuid('CL'), ts: Number(it.ts || now), user_id: uid,
          app_version: String(body.app_version || FS.APP_VERSION),
          source: String(it.source || 'runtime').slice(0, 50),
          message: String(it.message || '').replace(/01[3-9]\d{8}/g, '[PHONE]').slice(0, 260),
          stack: String(it.stack || '').replace(/01[3-9]\d{8}/g, '[PHONE]').slice(0, 360)
        });
        savedN++;
      });
      if (db.crash_logs.length > 500) db.crash_logs = db.crash_logs.slice(db.crash_logs.length - 500);
      saveLocalDB(db);
      return { ok: true, saved: savedN, message: savedN + 'টি এরর লগ সার্ভারে পাঠানো হয়েছে ✓' };
    }

    if (action === 'phone_change_request') {
      var curH = String(body.current_pin_hash || body.current_pin || '');
      if (curUser.pin_hash !== curH) return { ok: false, error: 'বর্তমান PIN সঠিক নয়' };
      var newPh = FS.normalizePhone(body.new_phone);
      if (!newPh || newPh.length < 10) return { ok: false, error: 'সঠিক নতুন মোবাইল নম্বর দিন (১১ ডিজিট)' };
      if (newPh === curUser.phone) return { ok: false, error: 'নতুন নম্বরটি বর্তমান নম্বরের চেয়ে আলাদা হতে হবে' };
      var phReason = String(body.reason || '').trim().slice(0, 220);
      if (phReason.length < 3) return { ok: false, error: 'নম্বর পরিবর্তনের সংক্ষিপ্ত কারণ লিখুন' };
      if (db.users.some(function(x) { return x.phone === newPh; })) {
        return { ok: false, error: 'এই নতুন নম্বরে ইতিমধ্যেই অন্য একটি অ্যাকাউন্ট নিবন্ধিত আছে' };
      }
      if (db.phone_change_requests.some(function(p) { return p.user_id === uid && p.status === 'pending'; })) {
        return { ok: false, error: 'আপনার একটি নম্বর পরিবর্তনের আবেদন ইতিমধ্যেই পেন্ডিং আছে।' };
      }
      var phReq = {
        req_id: FS.uuid('PHM'), user_id: uid, user_name: curUser.name,
        old_phone: curUser.phone, new_phone: newPh, reason: phReason,
        status: 'pending', admin_note: '', reviewed_by: '', created_at: now, updated_at: now
      };
      db.phone_change_requests.push(phReq);
      pushLocalAdminPing(db, 'app_admin', phReq.req_id, 'phone_change_req', uid, '', curUser.name);
      saveLocalDB(db);
      return { ok: true, req_id: phReq.req_id, status: 'pending', phone_change_status: phReq, message: 'মোবাইল নম্বর পরিবর্তনের আবেদন অ্যাপ অ্যাডমিনের কাছে পাঠানো হয়েছে ✓' };
    }

    if (action === 'admin_phone_change_review') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      var pr = db.phone_change_requests.find(function(x) { return x.req_id === body.req_id; });
      if (!pr) return { ok: false, error: 'আবেদন পাওয়া যায়নি' };
      if (pr.status !== 'pending') return { ok: false, error: 'ইতিমধ্যেই প্রসেস করা হয়েছে' };
      pr.reviewed_by = curUser.name;
      pr.updated_at = now;
      if (body.decision === 'reject') {
        pr.status = 'rejected';
        pr.admin_note = String(body.admin_note || 'অ্যাপ অ্যাডমিন বাতিল করেছেন');
        saveLocalDB(db);
        return { ok: true, status: 'rejected', message: 'নম্বর পরিবর্তনের আবেদন বাতিল করা হয়েছে।' };
      }
      var conflictU = db.users.find(function(x) { return x.phone === pr.new_phone && x.user_id !== pr.user_id; });
      if (conflictU) return { ok: false, error: 'নতুন নম্বরটি ইতিমধ্যেই অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে' };
      var tUser = db.users.find(function(x) { return x.user_id === pr.user_id; });
      if (!tUser) return { ok: false, error: 'মূল অ্যাকাউন্ট পাওয়া যায়নি' };
      tUser.phone = pr.new_phone;
      if (body.new_pin_hash) tUser.pin_hash = String(body.new_pin_hash);
      var migCnt = 0;
      Object.keys(db.somities).forEach(function(sid) {
        var so = db.somities[sid];
        var mm = (so.members || []).find(function(m) { return m.user_id === pr.user_id || m.phone === pr.old_phone; });
        if (mm) {
          mm.phone = pr.new_phone;
          mm.updated_at = now;
          pushLocalAudit(so, curUser, 'PHONE_MIGRATED', mm.member_id, { old_phone: pr.old_phone, new_phone: pr.new_phone });
          migCnt++;
        }
      });
      (db.join_requests || []).forEach(function(jr) { if (jr.user_id === pr.user_id || jr.phone === pr.old_phone) jr.phone = pr.new_phone; });
      (db.member_invites || []).forEach(function(iv) { if (iv.target_user_id === pr.user_id || iv.target_phone === pr.old_phone) iv.target_phone = pr.new_phone; });
      (db.pin_resets || []).forEach(function(prst) { if (prst.phone === pr.old_phone) prst.used = true; });
      pr.status = 'approved';
      pr.admin_note = String(body.admin_note || ('সফলভাবে ' + migCnt + 'টি সমিতিতে মাইগ্রেট হয়েছে'));
      saveLocalDB(db);
      return { ok: true, status: 'approved', migrated_somities: migCnt, message: pr.user_name + '-এর নম্বর ' + pr.new_phone + '-এ নিরাপদে মাইগ্রেট সম্পন্ন ✓' };
    }

    if (action === 'admin_toggle_keep_warm') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      db.keep_warm_active = body && body.enable !== undefined ? !!body.enable : !db.keep_warm_active;
      saveLocalDB(db);
      return { ok: true, keep_warm_active: db.keep_warm_active, message: db.keep_warm_active ? 'GAS Keep-Warm চালু হয়েছে ✓' : 'GAS Keep-Warm বন্ধ করা হয়েছে' };
    }

    if (action === 'admin_set_somity_meta') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      var smSo = db.somities[body.somity_id];
      if (!smSo) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
      smSo.admin_meta = Object.assign({ somity_notice: '', suspend_reason: '', max_members: 0, expiry_date: '', last_backup_at: 0 }, smSo.admin_meta || {});
      if (body.somity_notice !== undefined) smSo.admin_meta.somity_notice = String(body.somity_notice || '').trim().slice(0, 400);
      if (body.suspend_reason !== undefined) smSo.admin_meta.suspend_reason = String(body.suspend_reason || '').trim().slice(0, 300);
      if (body.max_members !== undefined) smSo.admin_meta.max_members = Math.max(0, Number(body.max_members || 0));
      if (body.expiry_date !== undefined) smSo.admin_meta.expiry_date = String(body.expiry_date || '').trim().slice(0, 20);
      saveLocalDB(db);
      return { ok: true, somity_id: body.somity_id, meta: smSo.admin_meta, message: 'সমিতির নোটিশ ও প্ল্যান লিমিট সেভ হয়েছে ✓' };
    }

    if (action === 'admin_somity_users') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      var suSo = db.somities[body.somity_id];
      if (!suSo) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
      var ONLINE_MS_U = 5 * 60 * 1000;
      var linkedC = 0, onC = 0;
      var suList = (suSo.members || []).filter(function(m) { return m.status === 'active'; }).map(function(m) {
        var mu = m.user_id ? db.users.find(function(x) { return x.user_id === m.user_id; }) : null;
        var la = mu ? Number(mu.last_active_at || 0) : 0;
        var isOn = la > 0 && (now - la <= ONLINE_MS_U);
        if (m.user_id) linkedC++;
        if (isOn) onC++;
        return { user_id: m.user_id || '', name: m.name, phone: m.phone, role: m.role, app_linked: !!m.user_id, last_active_at: la, is_online: isOn, joined_at: m.joined_at || 0 };
      }).sort(function(a, b) {
        if (a.role === 'owner' && b.role !== 'owner') return -1;
        if (b.role === 'owner' && a.role !== 'owner') return 1;
        if (a.is_online !== b.is_online) return a.is_online ? -1 : 1;
        return Number(b.last_active_at || 0) - Number(a.last_active_at || 0);
      });
      return { ok: true, somity_id: body.somity_id, somity_name: suSo.settings.name, total_members: suList.length, app_linked_count: linkedC, online_count: onC, users: suList };
    }

    if (action === 'admin_users_list') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      var uq = String((body && body.query) || '').trim().toLowerCase();
      var uf = String((body && body.filter) || 'all');
      var uOff = Math.max(0, Number((body && body.offset) || 0));
      var uLim = Math.max(10, Math.min(100, Number((body && body.limit) || 50)));
      var ONLINE_MS_UL = 5 * 60 * 1000;
      var ul = db.users.map(function(u) {
        var la = Number(u.last_active_at || 0);
        var isOn = la > 0 && (now - la <= ONLINE_MS_UL);
        var soms = [];
        Object.keys(db.somities).forEach(function(k) {
          var mm = (db.somities[k].members || []).find(function(m) { return m.user_id === u.user_id && m.status === 'active'; });
          if (mm) soms.push({ somity_id: k, somity_name: db.somities[k].settings.name, role: mm.role });
        });
        return {
          user_id: u.user_id, phone: u.phone, name: u.name, is_app_admin: isLocalAppAdmin(u),
          must_change_pin: !!u.must_change_pin, last_active_at: la, is_online: isOn,
          created_at: u.created_at || 0, somities: soms
        };
      }).filter(function(u) {
        if (uf === 'online' && !u.is_online) return false;
        if (uf === 'dau' && (!u.last_active_at || (now - u.last_active_at > 86400000))) return false;
        if (uf === 'inactive' && u.last_active_at && (now - u.last_active_at <= 30 * 86400000)) return false;
        if (uq && (u.name + ' ' + u.phone + ' ' + u.user_id).toLowerCase().indexOf(uq) === -1) return false;
        return true;
      }).sort(function(a, b) {
        if (a.is_online !== b.is_online) return a.is_online ? -1 : 1;
        return Number(b.last_active_at || 0) - Number(a.last_active_at || 0);
      });
      return { ok: true, total: ul.length, offset: uOff, has_more: (uOff + uLim) < ul.length, users: ul.slice(uOff, uOff + uLim) };
    }

    if (action === 'admin_user_force_logout') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      if (body.target_user_id === uid) return { ok: false, error: 'নিজের সেশন ফোর্স লগআউট করা যাবে না' };
      var fu = db.users.find(function(x) { return x.user_id === body.target_user_id; });
      if (!fu) return { ok: false, error: 'ইউজার পাওয়া যায়নি' };
      fu.forced_logout = true;
      saveLocalDB(db);
      return { ok: true, target_user_id: fu.user_id, message: fu.name + '-এর সেশন বাতিল (ফোর্স লগআউট) করা হয়েছে ✓' };
    }

    if (action === 'admin_user_temp_pin') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      if (body.target_user_id === uid) return { ok: false, error: 'নিজের PIN অ্যাকাউন্ট মেনু থেকে বদলান' };
      var tp = String(body.temp_pin || '').trim();
      if (tp.length < 4) return { ok: false, error: 'কমপক্ষে ৪ ডিজিটের PIN দিন' };
      var tu = db.users.find(function(x) { return x.user_id === body.target_user_id; });
      if (!tu) return { ok: false, error: 'ইউজার পাওয়া যায়নি' };
      tu.pin_hash = String(body.temp_pin_hash || tp);
      tu.must_change_pin = true;
      tu.forced_logout = true;
      saveLocalDB(db);
      return { ok: true, target_user_id: tu.user_id, target_name: tu.name, target_phone: tu.phone, message: tu.name + '-এর জন্য অস্থায়ী PIN সেট হয়েছে ✓' };
    }

    if (action === 'admin_crash_logs_clear') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      db.crash_logs = [];
      saveLocalDB(db);
      return { ok: true, message: 'সব ক্র্যাশ লগ পরিষ্কার করা হয়েছে ✓' };
    }

    if (action === 'admin_global_backup') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন এটি চালাতে পারবেন', code: 'FORBIDDEN' };
      return { ok: true, file_name: 'local_master_backup_' + FS.curPeriod() + '.json', message: 'মাস্টার ব্যাকআপ স্ন্যাপশট প্রস্তুত ✓' };
    }

    if (action === 'admin_handover_review') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন (Super Admin) এটি অনুমোদন করতে পারবেন', code: 'FORBIDDEN' };
      var req = db.handovers.find(function(h) { return h.req_id === body.req_id; });
      if (!req) return { ok: false, error: 'আবেদন পাওয়া যায়নি' };
      var dec = String(body.decision || 'approve');
      req.updated_at = now;
      req.reviewed_by = curUser.name;
      if (dec === 'reject') {
        req.status = 'rejected';
        req.copy_url = '';
        req.xlsx_url = '';
        req.admin_note = String(body.admin_note || 'অ্যাডমিন বাতিল করেছেন');
        saveLocalDB(db);
        return { ok: true, status: 'rejected', message: 'হ্যান্ডওভার আবেদন বাতিল করা হয়েছে।' };
      }
      if (dec === 'revoke') {
        req.status = 'revoked';
        req.copy_url = '';
        req.xlsx_url = '';
        req.admin_note = String(body.admin_note || 'লিংক বাতিল করা হয়েছে');
        saveLocalDB(db);
        return { ok: true, status: 'revoked', message: 'ডাউনলোড লিংক বাতিল (Revoke) করা হয়েছে।' };
      }
      req.status = 'approved';
      req.copy_url = 'local://standalone-sheet-copy/' + req.somity_id;
      req.xlsx_url = 'local://standalone-sheet-xlsx/' + req.somity_id;
      req.admin_note = String(body.admin_note || 'অনুমোদিত');
      saveLocalDB(db);
      return { ok: true, status: 'approved', copy_url: req.copy_url, xlsx_url: req.xlsx_url, message: 'স্ট্যান্ডঅ্যালোন শিট অনুমোদিত ও প্রস্তুত হয়েছে ✓' };
    }

    if (action === 'admin_restore_review') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন (Super Admin) রিস্টোর অনুমোদন করতে পারবেন', code: 'FORBIDDEN' };
      var rr = db.restore_requests.find(function(x) { return x.req_id === body.req_id; });
      if (!rr) return { ok: false, error: 'রিস্টোর আবেদন পাওয়া যায়নি' };
      if (rr.status !== 'pending') return { ok: false, error: 'ইতিমধ্যেই প্রসেস করা হয়েছে' };
      rr.reviewed_by = curUser.name;
      rr.updated_at = now;
      if (body.decision === 'reject') {
        rr.status = 'rejected';
        rr.admin_note = String(body.admin_note || 'অ্যাপ অ্যাডমিন বাতিল করেছেন');
        saveLocalDB(db);
        return { ok: true, status: 'rejected', message: 'রিস্টোর আবেদন বাতিল করা হয়েছে।' };
      }
      var tSom = db.somities[rr.somity_id];
      if (!tSom) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
      var curList = FS.Store.getGlobal('local_backups_' + rr.somity_id, []);
      var foundBk = curList.find(function(b) { return b.file_id === rr.file_id; });
      if (!foundBk || !foundBk.data) return { ok: false, error: 'ব্যাকআপ ফাইল পাওয়া যায়নি' };
      curList.unshift({
        file_id: FS.uuid('SAFE'),
        name: 'pre_restore_safety_' + new Date(now).toISOString().slice(0, 10) + '.json',
        slot_type: 'safety', slot_label: 'রিস্টোর পূর্ববর্তী সেফটি',
        somity_id: rr.somity_id, created_at: now,
        size: JSON.stringify(tSom).length, data: JSON.parse(JSON.stringify(tSom))
      });
      FS.Store.setGlobal('local_backups_' + rr.somity_id, curList.slice(0, 12));
      db.somities[rr.somity_id] = JSON.parse(JSON.stringify(foundBk.data));
      db.somities[rr.somity_id].settings = db.somities[rr.somity_id].settings || {};
      db.somities[rr.somity_id].settings.restore_epoch = now;
      pushLocalAudit(db.somities[rr.somity_id], curUser, 'CLOUD_RESTORE', rr.somity_id, { req_id: rr.req_id, file_id: rr.file_id });
      rr.status = 'approved';
      rr.admin_note = String(body.admin_note || 'অ্যাপ অ্যাডমিন কর্তৃক রিস্টোর সম্পন্ন');
      saveLocalDB(db);
      return { ok: true, status: 'approved', message: 'ব্যাকআপ সফলভাবে রিস্টোর হয়েছে (আগের অবস্থার সেফটি কপি সংরক্ষিত আছে) ✓' };
    }

    if (action === 'sheet_rebuild') {
      var srSom = db.somities[body.somity_id];
      if (!srSom) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
      var srMem = (srSom.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
      if (!isLocalAppAdmin(curUser) && (!srMem || srMem.role !== 'owner')) {
        return { ok: false, error: 'শুধু সমিতি অ্যাডমিন (Owner) বা Super Admin শিট রি-বিল্ড করতে পারবেন' };
      }
      var actCnt = (srSom.members || []).filter(function(m) { return m.status === 'active'; }).length;
      return { ok: true, mode: actCnt <= 100 ? 'full_per_member' : 'lite_summary', member_sheets: Math.min(actCnt, 100), message: '৫টি সারসংক্ষেপ ও ' + Math.min(actCnt, 100) + 'টি ব্যক্তিগত সদস্য শিট প্রস্তুত হয়েছে ✓' };
    }

    if (action === 'sheet_handover_request') {
      var hrSom = db.somities[body.somity_id];
      if (!hrSom) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
      var hrMem = (hrSom.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
      var isSa = isLocalAppAdmin(curUser);
      if (!isSa && (!hrMem || hrMem.role !== 'owner')) {
        return { ok: false, error: 'শুধু সমিতি অ্যাডমিন (Owner) শিট হ্যান্ডওভারের আবেদন করতে পারবেন' };
      }
      if (db.handovers.some(function(h) { return h.somity_id === body.somity_id && h.status === 'pending'; })) {
        return { ok: false, error: 'এই সমিতির একটি শিট হ্যান্ডওভার আবেদন ইতিমধ্যেই অ্যাডমিন অনুমোদনের অপেক্ষায় (Pending) আছে।' };
      }
      var newReq = {
        req_id: FS.uuid('HO'),
        somity_id: body.somity_id,
        somity_name: hrSom.settings.name,
        requester_id: uid,
        requester_name: curUser.name,
        requester_phone: curUser.phone,
        include_kyc: !!body.include_kyc,
        note: String(body.note || '').slice(0, 240),
        status: isSa ? 'approved' : 'pending',
        copy_url: isSa ? ('local://standalone-sheet-copy/' + body.somity_id) : '',
        xlsx_url: isSa ? ('local://standalone-sheet-xlsx/' + body.somity_id) : '',
        admin_note: isSa ? 'Super Admin সরাসরি অনুমোদিত' : '',
        reviewed_by: isSa ? curUser.name : '',
        created_at: now,
        updated_at: now
      };
      db.handovers.push(newReq);
      if (!isSa) pushLocalAdminPing(db, 'app_admin', newReq.req_id, 'handover_req', uid, newReq.somity_id, newReq.somity_name);
      saveLocalDB(db);
      return {
        ok: true,
        req_id: newReq.req_id,
        status: newReq.status,
        copy_url: newReq.copy_url,
        xlsx_url: newReq.xlsx_url,
        message: isSa ? 'স্ট্যান্ডঅ্যালোন শিট প্রস্তুত হয়েছে ✓' : 'আবেদন পাঠানো হয়েছে। অ্যাপ অ্যাডমিন অনুমোদন দিলেই ডাউনলোড বাটন চালু হবে।'
      };
    }

    if (action === 'sheet_handover_status') {
      var hsSom = db.somities[body.somity_id];
      if (!hsSom) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
      var hsMem = (hsSom.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
      if (!isLocalAppAdmin(curUser) && (!hsMem || ['owner', 'admin'].indexOf(hsMem.role) === -1)) {
        return { ok: false, error: 'অনুমতি নেই' };
      }
      var latestHo = null;
      for (var hi = db.handovers.length - 1; hi >= 0; hi--) {
        if (db.handovers[hi].somity_id === body.somity_id) {
          var h = db.handovers[hi];
          latestHo = Object.assign({}, h, {
            copy_url: h.status === 'approved' ? h.copy_url : '',
            xlsx_url: h.status === 'approved' ? h.xlsx_url : ''
          });
          break;
        }
      }
      return { ok: true, handover: latestHo };
    }

    if (action === 'somity_quota_request') {
      var qNow = computeLocalSomityQuota(db, curUser);
      if (qNow.can_create) return { ok: false, error: 'আপনার ইতিমধ্যেই নতুন সমিতি খোলার অনুমতি চালু আছে।', somity_quota: qNow };
      if (qNow.pending_request) return { ok: false, error: 'আপনার একটি আবেদন ইতিমধ্যেই পেন্ডিং আছে।', somity_quota: qNow };
      var rsn = String(body.reason || '').trim().slice(0, 240);
      if (rsn.length < 4) return { ok: false, error: 'নতুন সমিতি খোলার কারণ সংক্ষেপে লিখুন (কমপক্ষে ৪ অক্ষর)' };
      var qObj = {
        req_id: FS.uuid('QTA'), user_id: uid, phone: curUser.phone, name: curUser.name,
        owned_count: qNow.owned, reason: rsn, status: 'pending',
        admin_note: '', reviewed_by: '', created_at: now, updated_at: now
      };
      db.quota_requests.push(qObj);
      pushLocalAdminPing(db, 'app_admin', qObj.req_id, 'quota_req', uid, '', curUser.name);
      saveLocalDB(db);
      return { ok: true, req_id: qObj.req_id, status: 'pending', somity_quota: computeLocalSomityQuota(db, curUser), message: 'নতুন সমিতি খোলার আবেদন অ্যাপ অ্যাডমিনের কাছে পাঠানো হয়েছে ✓' };
    }

    if (action === 'admin_quota_review') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন (Super Admin) এটি অনুমোদন করতে পারবেন', code: 'FORBIDDEN' };
      var qr = db.quota_requests.find(function(x) { return x.req_id === body.req_id; });
      if (!qr) return { ok: false, error: 'আবেদন পাওয়া যায়নি' };
      if (qr.status !== 'pending') return { ok: false, error: 'ইতিমধ্যেই প্রসেস করা হয়েছে' };
      qr.reviewed_by = curUser.name;
      qr.updated_at = now;
      if (body.decision === 'reject') {
        qr.status = 'rejected';
        qr.admin_note = String(body.admin_note || 'অ্যাপ অ্যাডমিন বাতিল করেছেন — প্রয়োজনে পুনরায় আবেদন করুন');
        saveLocalDB(db);
        return { ok: true, status: 'rejected', message: 'সমিতি খোলার আবেদন বাতিল করা হয়েছে (ইউজার আবার আবেদন করতে পারবেন)।' };
      }
      qr.status = 'approved';
      qr.admin_note = String(body.admin_note || '+১ নতুন সমিতি খোলার অনুমতি দেওয়া হলো');
      saveLocalDB(db);
      return { ok: true, status: 'approved', message: qr.name + '-এর জন্য +১ নতুন সমিতি খোলার ট্যাব ওপেন করা হয়েছে ✓' };
    }

    if (action === 'somity_create') {
      var qChk = computeLocalSomityQuota(db, curUser);
      if (!qChk.can_create) {
        return {
          ok: false, code: 'QUOTA_LIMIT', somity_quota: qChk,
          error: 'আপনি ইতিমধ্যেই আপনার অনুমোদিত সীমা (' + qChk.allowed + 'টি সমিতি) পূর্ণ করেছেন। নতুন সমিতি খুলতে অ্যাপ অ্যাডমিনের অনুমতি নিন।'
        };
      }
      if (!isLocalAppAdmin(curUser) && db.app_config.feature_flags && db.app_config.feature_flags.allow_somity_create === false) return { ok: false, error: 'নতুন সমিতি তৈরি সাময়িকভাবে বন্ধ রাখা হয়েছে।' };
      var name = String(body.name || '').trim();
      if (name.length < 2) return { ok: false, error: 'সমিতির নাম কমপক্ষে ২ অক্ষরের দিন' };
      var sid = 'SM_' + Math.random().toString(36).slice(2, 8).toUpperCase();
      var code = 'FS-' + Math.floor(1000 + Math.random() * 9000);
      var settings = {
        somity_id: sid,
        name: name,
        invite_code: code,
        somity_type: body.somity_type || 'monthly_savings',
        start_month: FS.normalizePeriod(body.start_month || FS.curPeriod()),
        initial_deposit_per_share: Math.max(0, Number(body.initial_deposit_per_share || 0)),
        installment_amount: Math.max(10, Number(body.installment_amount || 500)),
        due_day: Math.max(1, Math.min(28, Number(body.due_day || 10))),
        late_fine: Math.max(0, Number(body.late_fine || 50)),
        max_loan_multiplier: Math.max(1, Number(body.max_loan_multiplier || 3)),
        icon_data_url: body.icon_data_url || '',
        seal_data_url: '',
        signature_data_url: '',
        modules: Object.assign({ tan_somity: false, dps_fdr: false, officer_mode: false, office_finance: true }, body.modules || {})
      };
      var clauses = Array.isArray(body.clauses_bn) && body.clauses_bn.length ? body.clauses_bn : [
        '১. প্রতি মাসের নির্ধারিত তারিখের মধ্যে নিয়মিত কিস্তি পরিশোধ করতে হবে।',
        '২. নির্ধারিত তারিখের পর কিস্তি দিলে নীতিমালা অনুযায়ী বিলম্ব জরিমানা প্রযোজ্য হবে।',
        '৩. সমিতির সকল সিদ্ধান্ত সংখ্যাগরিষ্ঠ সদস্যের ভোটে গৃহীত হবে।'
      ];
      var initSt = (!isLocalAppAdmin(curUser) && db.app_config.feature_flags && db.app_config.feature_flags.require_somity_approval) ? 'pending' : 'active';
      var ownerSh = (body.owner_shares !== undefined && body.owner_shares !== '' && Number(body.owner_shares) >= 0) ? Number(body.owner_shares) : 1;
      db.somities[sid] = {
        owner_id: uid,
        status: initSt,
        settings: settings,
        policies: [{ version: 1, rules_json: JSON.stringify({ installment: settings.installment_amount, due_day: settings.due_day, fine: settings.late_fine, max_loan_multiplier: settings.max_loan_multiplier }), clauses_bn: JSON.stringify(clauses), updated_by: curUser.name, updated_at: now }],
        policy_acks: [{ ack_id: FS.uuid('ACK'), member_id: 'M_001', user_id: uid, policy_version: 1, acked_at: now }],
        accounts_summary: [{ account_type: 'cash', balance: 0 }, { account_type: 'bkash', balance: 0 }, { account_type: 'nagad', balance: 0 }, { account_type: 'bank', balance: 0 }],
        members: [{ member_id: 'M_001', user_id: uid, phone: curUser.phone, name: curUser.name, member_no: '001', shares: ownerSh, role: 'owner', status: 'active', area: 'মূল শাখা', nominee_json: '{}', photo_url: '', joined_at: now, updated_at: now }],
        payment_channels: [], payment_requests: [], bank_requests: [],
        bank_accounts: [], bank_txns: [], assets: [], governance: [], loan_requests: [],
        ledger: [], loans: [], schemes: [],
        chat: [{ msg_id: FS.uuid('MSG'), client_uuid: 'init_' + sid, channel: 'announcements', sender_id: uid, sender_name: curUser.name, text: 'স্বাগতম! "' + name + '" সফলভাবে চালু হয়েছে।', reply_to: '', poll_json: '', is_pinned: 'yes', created_at: now, updated_at: now }],
        audit: [{ audit_id: FS.uuid('AUD'), actor_id: uid, actor_name: curUser.name, action: 'SOMITY_CREATE', target_id: sid, detail_json: JSON.stringify({ invite_code: code }), created_at: now }]
      };
      if (initSt === 'pending') pushLocalAdminPing(db, 'app_admin', 'SOM_' + sid, 'somity_approval', uid, sid, name);
      saveLocalDB(db);
      return { ok: true, somity: settings, somities: listLocalSomities(db, uid), somity_quota: computeLocalSomityQuota(db, curUser) };
    }

    if (action === 'somity_join_code') {
      var cUp = String(body.invite_code || '').trim().toUpperCase();
      var targetSid = Object.keys(db.somities).find(function(k) { return db.somities[k].settings.invite_code === cUp; });
      if (!targetSid) return { ok: false, error: 'ভুল ইনভাইট কোড! কোডটি যাচাই করুন' };
      var already = (db.somities[targetSid].members || []).some(function(m) { return m.user_id === uid && m.status === 'active'; });
      if (already) return { ok: false, error: 'আপনি ইতিমধ্যেই এই সমিতির সক্রিয় সদস্য' };
      var dup = db.join_requests.some(function(r) { return r.somity_id === targetSid && r.user_id === uid && r.status === 'pending'; });
      if (dup) return { ok: false, error: 'আপনার আবেদন ইতিমধ্যেই পেন্ডিং আছে' };
      var jReqId = FS.uuid('REQ');
      db.join_requests.push({ req_id: jReqId, somity_id: targetSid, user_id: uid, phone: curUser.phone, name: curUser.name, note: String(body.note || '').trim(), status: 'pending', created_at: now });
      pushLocalAdminPing(db, 'som_' + targetSid, jReqId, 'join_req', uid, targetSid, db.somities[targetSid].settings.name);
      saveLocalDB(db);
      return { ok: true, somity_name: db.somities[targetSid].settings.name, message: 'আবেদন পাঠানো হয়েছে। এডমিন অ্যাপ্রুভ করলে যুক্ত হবেন।' };
    }

    // Tenant-scoped actions
    var targetSomityId = body.somity_id;
    if (action === 'join_review' && !targetSomityId) {
      var jrLookup = db.join_requests.find(function(r) { return r.req_id === body.req_id; });
      if (jrLookup) targetSomityId = jrLookup.somity_id;
    }
    var sObj = db.somities[targetSomityId];
    if (!sObj) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
    if (sObj.status === 'suspended') return { ok: false, error: 'এই সমিতিটি সাময়িকভাবে স্থগিত করা হয়েছে।' };
    var myMem = (sObj.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
    var isBackupAction = ['backup_create', 'backup_list', 'backup_restore', 'backup_restore_request', 'backup_restore_status', 'member_transfer_owner'].indexOf(action) !== -1;
    if (!myMem && !(isBackupAction && isLocalAppAdmin(curUser))) {
      return { ok: false, error: 'আপনি এই সমিতির সক্রিয় সদস্য নন' };
    }
    var isOwner = !!(myMem && myMem.role === 'owner');
    var isAdmin = isOwner || !!(myMem && myMem.role === 'admin');

    if (action === 'somity_update_settings') {
      if (!isAdmin) return { ok: false, error: 'সেটিংস বদলানোর অনুমতি শুধু Owner/Admin-এর' };
      var patch = body.settings || {};
      ['name', 'somity_type', 'start_month', 'initial_deposit_per_share', 'installment_amount', 'due_day', 'late_fine', 'max_loan_multiplier', 'auto_decimal_shares', 'share_unit_value', 'opening_cash', 'maker_checker_limit', 'fine_policy', 'committee', 'locked_years', 'icon_data_url', 'seal_data_url', 'signature_data_url', 'modules'].forEach(function(k) {
        if (patch[k] !== undefined) sObj.settings[k] = patch[k];
      });
      pushLocalAudit(sObj, curUser, 'SETTINGS_UPDATE', targetSomityId, { keys: Object.keys(patch) });
      saveLocalDB(db);
      return { ok: true, settings: sObj.settings, somities: listLocalSomities(db, uid) };
    }

    if (action === 'join_review') {
      if (!isAdmin) return { ok: false, error: 'আবেদন রিভিউ করার অনুমতি নেই' };
      var jr = db.join_requests.find(function(r) { return r.req_id === body.req_id && r.somity_id === targetSomityId; });
      if (!jr) return { ok: false, error: 'আবেদন পাওয়া যায়নি' };
      jr.status = body.decision === 'approve' ? 'approved' : 'rejected';
      if (body.decision === 'approve') {
        var maxLimJr = Number((sObj.admin_meta && sObj.admin_meta.max_members) || 0);
        if (maxLimJr > 0 && (sObj.members || []).filter(function(m) { return m.status === 'active'; }).length >= maxLimJr) {
          return { ok: false, error: 'এই সমিতির সর্বোচ্চ সদস্য সীমা (' + maxLimJr + ' জন) পূর্ণ হয়েছে।' };
        }
        var existingShadow = (sObj.members || []).find(function(m) { return m.phone === jr.phone; });
        var memId;
        if (existingShadow) {
          existingShadow.user_id = jr.user_id;
          existingShadow.status = 'active';
          existingShadow.updated_at = now;
          memId = existingShadow.member_id;
        } else {
          var nextNo = String(sObj.members.length + 1).padStart(3, '0');
          memId = 'M_' + nextNo;
          sObj.members.push({
            member_id: memId, user_id: jr.user_id, phone: jr.phone, name: jr.name,
            member_no: nextNo, shares: 1, role: 'member', status: 'active',
            area: 'সাধারণ', nominee_json: '{}', photo_url: '', joined_at: now, updated_at: now
          });
        }
        pushLocalAudit(sObj, curUser, 'MEMBER_APPROVE', memId, { name: jr.name, phone: jr.phone });
      }
      saveLocalDB(db);
      return { ok: true };
    }

    if (action === 'member_add_shadow') {
      if (!isAdmin) return { ok: false, error: 'সদস্য যোগ করার অনুমতি শুধু Owner/Admin-এর' };
      var mPhone = FS.normalizePhone(body.phone);
      var mName = String(body.name || '').trim();
      if (!mName || mPhone.length < 10) return { ok: false, error: 'সদস্যের নাম ও সঠিক মোবাইল নম্বর দিন' };
      if ((sObj.members || []).some(function(m) { return m.phone === mPhone; })) {
        return { ok: false, error: 'এই মোবাইল নম্বরের সদস্য ইতিমধ্যেই যুক্ত আছেন' };
      }
      var maxLimL = Number((sObj.admin_meta && sObj.admin_meta.max_members) || 0);
      if (maxLimL > 0 && (sObj.members || []).filter(function(m) { return m.status === 'active'; }).length >= maxLimL) {
        return { ok: false, error: 'এই সমিতির সর্বোচ্চ সদস্য সীমা (' + maxLimL + ' জন) পূর্ণ হয়েছে।' };
      }
      var matchU = db.users.find(function(x) { return x.phone === mPhone; });
      var mRole = ['member', 'auditor', 'officer', 'cashier', 'admin'].indexOf(body.role) !== -1 ? body.role : 'member';
      if (mRole === 'admin' && !isOwner) mRole = 'member';
      var mShares = (body.shares !== undefined && body.shares !== '') ? Math.max(0, Number(body.shares)) : 1;
      var mArea = String(body.area || 'সাধারণ').trim();
      var mCfgStr = JSON.stringify(body.config || {});

      if (matchU) {
        if ((db.member_invites || []).some(function(x) { return x.somity_id === targetSomityId && x.target_user_id === matchU.user_id && x.status === 'pending'; })) {
          return { ok: false, error: 'এই ব্যবহারকারীর কাছে ইতিমধ্যেই যোগদানের আমন্ত্রণ পাঠানো আছে (অনুমোদনের অপেক্ষায়)।' };
        }
        var invObj = {
          invite_id: FS.uuid('INV'), somity_id: targetSomityId, somity_name: sObj.settings.name,
          target_user_id: matchU.user_id, target_phone: mPhone, target_name: mName,
          role: mRole, shares: mShares, area: mArea, invited_by_id: uid, invited_by_name: curUser.name,
          config_json: mCfgStr, status: 'pending', created_at: now, updated_at: now
        };
        db.member_invites.push(invObj);
        pushLocalAdminPing(db, 'usr_' + matchU.user_id, invObj.invite_id, 'somity_invite', uid, targetSomityId, sObj.settings.name);
        pushLocalAudit(sObj, curUser, 'MEMBER_INVITE_SENT', invObj.invite_id, { phone: mPhone, role: mRole });
        saveLocalDB(db);
        return { ok: true, invited: true, invite_id: invObj.invite_id, message: 'এই নম্বরে আগে থেকেই অ্যাকাউন্ট আছে — তাঁর কাছে যোগদানের আমন্ত্রণ পাঠানো হয়েছে। তিনি অনুমোদন করলে যুক্ত হবেন ✓' };
      }

      var linkedUserId = '';
      var tempPinSet = false;
      var initPinRaw = String(body.initial_pin || '').trim();
      if (initPinRaw) {
        if (initPinRaw.length < 4) return { ok: false, error: 'অস্থায়ী PIN কমপক্ষে ৪ ডিজিটের হতে হবে' };
        var createdU = {
          user_id: FS.uuid('U').toUpperCase(),
          phone: mPhone,
          name: mName,
          pin_hash: String(body.initial_pin_hash || initPinRaw),
          recovery: '',
          must_change_pin: true,
          created_at: now
        };
        db.users.push(createdU);
        linkedUserId = createdU.user_id;
        tempPinSet = true;
      }

      var no2 = String(sObj.members.length + 1).padStart(3, '0');
      var mem = {
        member_id: 'M_' + no2,
        user_id: linkedUserId,
        phone: mPhone,
        name: mName,
        member_no: no2,
        shares: mShares,
        role: mRole,
        status: 'active',
        area: mArea,
        nominee_json: JSON.stringify(body.nominee || {}),
        photo_url: String(body.photo_url || ''),
        perms_json: JSON.stringify(body.perms || {}),
        kyc_json: JSON.stringify(body.kyc || {}),
        config_json: mCfgStr,
        joined_at: now,
        updated_at: now
      };
      sObj.members.push(mem);
      if (body.config && Number(body.config.initial_onetime || 0) > 0) {
        sObj.ledger.push({
          tx_id: FS.uuid('TX_INIT'), client_uuid: 'INIT_' + mem.member_id + '_' + now,
          member_id: mem.member_id, type: 'onetime_capital', amount: Number(body.config.initial_onetime),
          account_type: 'cash', period: FS.curPeriod(), is_advance: 'no',
          note: 'প্রাথমিক এককালীন মূলধন জমা', collected_by: curUser.name, is_voided: 'no',
          created_by: uid, created_at: now, updated_at: now
        });
      }
      pushLocalAudit(sObj, curUser, 'MEMBER_ADD_SHADOW', mem.member_id, { name: mName, phone: mPhone, auto_linked: !!matchU });
      saveLocalDB(db);
      return { ok: true, member_id: mem.member_id, auto_linked: !!linkedUserId, temp_pin_set: tempPinSet };
    }

    if (action === 'member_update') {
      if (!isAdmin) return { ok: false, error: 'সদস্য আপডেট করার অনুমতি নেই' };
      var tm = (sObj.members || []).find(function(m) { return m.member_id === body.member_id; });
      if (!tm) return { ok: false, error: 'সদস্য পাওয়া যায়নি' };
      if (tm.role === 'owner' && body.status && body.status !== 'active') {
        return { ok: false, error: 'প্রতিষ্ঠাতা (Owner)-কে বাদ দেওয়া যাবে না। আগে Owner হস্তান্তর করুন।' };
      }
      if (body.name) tm.name = String(body.name).trim();
      if (body.shares !== undefined) tm.shares = Math.max(0, Number(body.shares));
      if (body.area !== undefined) tm.area = String(body.area).trim();
      if (body.nominee !== undefined) tm.nominee_json = JSON.stringify(body.nominee);
      if (body.photo_url !== undefined) tm.photo_url = String(body.photo_url);
      if (body.role && isOwner && tm.role !== 'owner' && ['member', 'auditor', 'officer', 'cashier', 'admin'].indexOf(body.role) !== -1) {
        tm.role = body.role;
      }
      if (body.perms !== undefined && isOwner && tm.role !== 'owner') {
        tm.perms_json = JSON.stringify(body.perms || {});
      }
      if (body.status && ['active', 'suspended', 'left'].indexOf(body.status) !== -1 && tm.role !== 'owner') {
        tm.status = body.status;
      }
      tm.updated_at = now;
      pushLocalAudit(sObj, curUser, 'MEMBER_UPDATE', tm.member_id, { role: tm.role, status: tm.status, shares: tm.shares });
      saveLocalDB(db);
      return { ok: true };
    }

    if (action === 'member_self_profile_save') {
      if (body.area !== undefined) myMem.area = String(body.area || '').trim().slice(0, 100) || 'সাধারণ';
      if (body.photo_url !== undefined) myMem.photo_url = String(body.photo_url || '').slice(0, 45000);
      myMem.updated_at = now;
      pushLocalAudit(sObj, curUser, 'MEMBER_SELF_PROFILE', myMem.member_id, { area: myMem.area });
      saveLocalDB(db);
      return { ok: true, area: myMem.area, message: 'আপনার প্রোফাইল (ছবি ও ঠিকানা) আপডেট হয়েছে ✓' };
    }

    if (action === 'member_transfer_owner') {
      if (!isOwner && !isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু বর্তমান প্রতিষ্ঠাতা (Owner) বা অ্যাপ অ্যাডমিন দায়িত্ব হস্তান্তর করতে পারবেন' };
      var nextOwner = (sObj.members || []).find(function(m) { return body.target_member_id ? (m.member_id === body.target_member_id) : (body.target_user_id && m.user_id === body.target_user_id); });
      if (!nextOwner || nextOwner.status !== 'active' || !nextOwner.user_id) {
        return { ok: false, error: 'নতুন প্রতিষ্ঠাতা হিসেবে শুধু অ্যাপে যুক্ত সক্রিয় সদস্যকে নির্বাচন করা যাবে' };
      }
      var curOwnerM = (sObj.members || []).find(function(m) { return m.role === 'owner'; });
      if (curOwnerM && curOwnerM.member_id === nextOwner.member_id) {
        return { ok: false, error: 'এই সদস্য ইতিমধ্যেই প্রতিষ্ঠাতা (Owner) আছেন' };
      }
      if (curOwnerM) { curOwnerM.role = 'admin'; curOwnerM.updated_at = now; }
      nextOwner.role = 'owner';
      nextOwner.updated_at = now;
      sObj.owner_id = nextOwner.user_id;
      pushLocalAudit(sObj, curUser, 'OWNER_TRANSFER', nextOwner.member_id, { new_owner: nextOwner.name });
      saveLocalDB(db);
      return { ok: true, message: 'প্রতিষ্ঠাতার দায়িত্ব "' + nextOwner.name + '"-এর কাছে হস্তান্তর হয়েছে ✓' };
    }

    if (action === 'issue_pin_reset') {
      if (!isAdmin) return { ok: false, error: 'রিসেট কোড তৈরির অনুমতি নেই' };
      var tPh = FS.normalizePhone(body.target_phone);
      var code6 = String(Math.floor(100000 + Math.random() * 900000));
      db.pin_resets.push({ phone: tPh, somity_id: targetSomityId, code: code6, expires_at: now + 3600000, used: false });
      saveLocalDB(db);
      return { ok: true, reset_code: code6, expires_in_min: 60 };
    }

    if (action === 'policy_update') {
      if (!isAdmin) return { ok: false, error: 'নীতিমালা পরিবর্তনের অনুমতি নেই' };
      var nextVer = (sObj.policies.length || 0) + 1;
      var rules = body.rules || {
        installment: sObj.settings.installment_amount,
        due_day: sObj.settings.due_day,
        fine: sObj.settings.late_fine,
        max_loan_multiplier: sObj.settings.max_loan_multiplier
      };
      if (rules.installment) sObj.settings.installment_amount = Number(rules.installment);
      if (rules.due_day) sObj.settings.due_day = Number(rules.due_day);
      if (rules.fine !== undefined) sObj.settings.late_fine = Number(rules.fine);
      if (rules.max_loan_multiplier) sObj.settings.max_loan_multiplier = Number(rules.max_loan_multiplier);

      sObj.policies.push({
        version: nextVer,
        rules_json: JSON.stringify(rules),
        clauses_bn: JSON.stringify(body.clauses_bn || []),
        updated_by: curUser.name,
        updated_at: now
      });
      sObj.chat.push({
        msg_id: FS.uuid('MSG'), client_uuid: 'pol_' + nextVer + '_' + now,
        channel: 'announcements', sender_id: uid, sender_name: curUser.name,
        text: 'নীতিমালা ভার্সন ' + FS.toBn(nextVer) + ' প্রকাশিত হয়েছে। অনুগ্রহ করে পড়ে "আমি একমত" বাটনে ট্যাপ করুন।',
        reply_to: '', poll_json: '', is_pinned: 'yes', created_at: now, updated_at: now
      });
      pushLocalAudit(sObj, curUser, 'POLICY_UPDATE', 'v' + nextVer, rules);
      saveLocalDB(db);
      return { ok: true, version: nextVer };
    }

    if (action === 'policy_ack') {
      var ver = Number(body.version || 1);
      var existsAck = (sObj.policy_acks || []).some(function(a) { return a.user_id === uid && Number(a.policy_version) === ver; });
      if (!existsAck) {
        sObj.policy_acks.push({ ack_id: FS.uuid('ACK'), member_id: myMem.member_id, user_id: uid, policy_version: ver, acked_at: now });
        saveLocalDB(db);
      }
      return { ok: true, already_acked: existsAck };
    }

    if (action === 'pay_channel_save') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'পেমেন্ট চ্যানেল সেভ করার অনুমতি নেই' };
      sObj.payment_channels = sObj.payment_channels || [];
      var chId = String(body.channel_id || FS.uuid('CH'));
      var chObj = {
        channel_id: chId,
        category: String(body.category || 'MOBILE').toUpperCase() === 'BANK' ? 'BANK' : 'MOBILE',
        title: String(body.title || '').trim(),
        account_no: String(body.account_no || '').trim(),
        account_type: String(body.account_type || 'Personal (Send Money)').trim(),
        holder_name: String(body.holder_name || '').trim(),
        branch: String(body.branch || '').trim(),
        routing_no: String(body.routing_no || '').trim(),
        status: String(body.status || 'active') === 'disabled' ? 'disabled' : 'active',
        updated_at: now
      };
      if (!chObj.title || !chObj.account_no) return { ok: false, error: 'চ্যানেলের নাম ও অ্যাকাউন্ট নম্বর দিন' };
      var idxCh = sObj.payment_channels.findIndex(function(x) { return x.channel_id === chId; });
      if (idxCh !== -1) sObj.payment_channels[idxCh] = chObj;
      else sObj.payment_channels.push(chObj);
      saveLocalDB(db);
      return { ok: true, channel_id: chId, message: 'পেমেন্ট চ্যানেল সেভ হয়েছে ✓' };
    }

    if (action === 'pay_channel_delete') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      sObj.payment_channels = (sObj.payment_channels || []).filter(function(x) { return x.channel_id !== body.channel_id; });
      saveLocalDB(db);
      return { ok: true, message: 'পেমেন্ট চ্যানেল মুছে ফেলা হয়েছে' };
    }

    if (action === 'pay_req_submit') {
      var prAmt = Number(body.amount || 0);
      if (prAmt <= 0) return { ok: false, error: 'সঠিক টাকার পরিমাণ দিন' };
      sObj.payment_requests = sObj.payment_requests || [];
      var pr = {
        req_id: FS.uuid('PR'),
        member_id: myMem.member_id,
        user_id: uid,
        member_name: myMem.name,
        member_no: FS.padMemberNo(myMem.member_no),
        amount: prAmt,
        method: ['cash', 'bkash', 'nagad', 'bank'].indexOf(body.method) !== -1 ? body.method : 'bkash',
        channel_id: String(body.channel_id || ''),
        trx_id: String(body.trx_id || '').trim().slice(0, 80),
        period: FS.normalizePeriod(body.period || FS.curPeriod()),
        tx_type: String(body.tx_type || 'installment'),
        screenshot_url: String(body.screenshot_url || '').slice(0, 44000),
        note: String(body.note || '').trim().slice(0, 220),
        status: 'pending',
        admin_note: '',
        reviewed_by: '',
        tx_id: '',
        created_at: now,
        updated_at: now
      };
      sObj.payment_requests.push(pr);
      pushLocalAdminPing(db, 'som_' + targetSomityId, pr.req_id, pr.tx_type === 'loan_repay' ? 'loan_pay_req' : 'pay_req', uid, targetSomityId, sObj.settings.name);
      saveLocalDB(db);
      return { ok: true, req_id: pr.req_id, status: 'pending', message: 'পেমেন্ট রিকোয়েস্ট পাঠানো হয়েছে। অ্যাডমিন অ্যাপ্রুভ করলেই আপনার হিসাবে যুক্ত হবে ✓' };
    }

    if (action === 'pay_req_cancel') {
      var prC = (sObj.payment_requests || []).find(function(x) { return x.req_id === body.req_id; });
      if (!prC) return { ok: false, error: 'পেমেন্ট রিকোয়েস্ট পাওয়া যায়নি' };
      if (prC.user_id !== uid) return { ok: false, error: 'আপনি শুধু নিজের পাঠানো রিকোয়েস্ট বাতিল করতে পারবেন' };
      if (prC.status !== 'pending') return { ok: false, error: 'শুধু পেন্ডিং রিকোয়েস্ট বাতিল করা যায়' };
      prC.status = 'cancelled';
      prC.admin_note = 'সদস্য নিজে বাতিল করেছেন';
      prC.updated_at = now;
      pushLocalAudit(sObj, curUser, 'PAY_REQ_CANCEL', prC.req_id, { amount: prC.amount });
      saveLocalDB(db);
      return { ok: true, status: 'cancelled', message: 'আপনার পেমেন্ট রিকোয়েস্ট বাতিল করা হয়েছে ✓' };
    }

    if (action === 'pay_req_review') {
      if (!resolveLocalPerms(myMem).can_collect) return { ok: false, error: 'পেমেন্ট অনুমোদনের অনুমতি নেই' };
      var prItem = (sObj.payment_requests || []).find(function(x) { return x.req_id === body.req_id; });
      if (!prItem) return { ok: false, error: 'রিকোয়েস্ট পাওয়া যায়নি' };
      if (prItem.status !== 'pending') return { ok: false, error: 'ইতিমধ্যেই প্রসেস হয়েছে' };
      if (prItem.user_id === uid && !isOwner && body.decision !== 'reject') return { ok: false, error: 'নিজের পেমেন্ট রিকোয়েস্ট নিজে অনুমোদন করা যাবে না।' };
      prItem.reviewed_by = curUser.name;
      prItem.updated_at = now;
      if (body.decision === 'reject') {
        prItem.status = 'rejected';
        prItem.admin_note = String(body.admin_note || 'যাচাইয়ে মেলেনি');
        saveLocalDB(db);
        return { ok: true, status: 'rejected', message: 'পেমেন্ট রিকোয়েস্ট বাতিল করা হয়েছে' };
      }
      var prUuid = 'PAYREQ_' + prItem.req_id;
      var newTxId = FS.uuid('TX');
      if (!sObj.ledger.some(function(x) { return x.client_uuid === prUuid; })) {
        sObj.ledger.push({
          tx_id: newTxId, client_uuid: prUuid, member_id: prItem.member_id,
          type: prItem.tx_type || 'installment', amount: Number(prItem.amount),
          account_type: prItem.method || 'bkash', period: FS.normalizePeriod(prItem.period || FS.curPeriod()),
          is_advance: 'no',
          note: 'সেল্ফ পে' + (prItem.trx_id ? (' TrxID: ' + prItem.trx_id) : '') + (prItem.note ? (' • ' + prItem.note) : ''),
          collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now
        });
      }
      prItem.status = 'approved';
      prItem.admin_note = String(body.admin_note || 'অনুমোদিত');
      prItem.tx_id = newTxId;
      pushLocalAudit(sObj, curUser, 'PAY_REQ_APPROVE', prItem.req_id, { member: prItem.member_name, amount: prItem.amount });
      saveLocalDB(db);
      return { ok: true, status: 'approved', tx_id: newTxId, message: 'পেমেন্ট অনুমোদিত ও লেজারে যুক্ত হয়েছে ✓' };
    }

    if (action === 'bank_req_submit') {
      var bName = String(body.bank_name || '').trim();
      if (bName.length < 2) return { ok: false, error: 'ব্যাংকের নাম লিখুন' };
      sObj.bank_requests = sObj.bank_requests || [];
      var br = {
        breq_id: FS.uuid('BR'), member_id: myMem.member_id, member_name: myMem.name,
        bank_name: bName, note: String(body.note || '').slice(0, 200),
        status: 'pending', admin_note: '', created_at: now, updated_at: now
      };
      sObj.bank_requests.push(br);
      pushLocalAdminPing(db, 'som_' + targetSomityId, br.breq_id, 'bank_req', uid, targetSomityId, sObj.settings.name);
      saveLocalDB(db);
      return { ok: true, breq_id: br.breq_id, message: 'সেম-ব্যাংক রিকোয়েস্ট পাঠানো হয়েছে ✓' };
    }

    if (action === 'bank_req_review') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var brItem = (sObj.bank_requests || []).find(function(x) { return x.breq_id === body.breq_id; });
      if (!brItem) return { ok: false, error: 'ব্যাংক রিকোয়েস্ট পাওয়া যায়নি' };
      brItem.status = body.status === 'rejected' ? 'rejected' : 'fulfilled';
      brItem.admin_note = String(body.admin_note || '');
      brItem.updated_at = now;
      saveLocalDB(db);
      return { ok: true, status: brItem.status, message: 'ব্যাংক রিকোয়েস্ট আপডেট হয়েছে ✓' };
    }

    if (action === 'member_rate_update') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      var rm = (sObj.members || []).find(function(m) { return m.member_id === body.member_id; });
      if (!rm) return { ok: false, error: 'সদস্য পাওয়া যায়নি' };
      var cfg = {};
      try { cfg = JSON.parse(rm.config_json || '{}'); } catch (e) {}
      if (!Array.isArray(cfg.rate_history)) cfg.rate_history = [];
      if (body.legacy_deposit !== undefined) cfg.legacy_deposit = Math.max(0, Number(body.legacy_deposit || 0));
      if (body.initial_onetime !== undefined) cfg.initial_onetime = Math.max(0, Number(body.initial_onetime || 0));
      if (body.start_month) cfg.start_month = FS.normalizePeriod(body.start_month);
      if (body.monthly_rate !== undefined && Number(body.monthly_rate) > 0) cfg.monthly_rate = Number(body.monthly_rate);
      if (body.add_rate_change && body.add_rate_change.from && Number(body.add_rate_change.rate) > 0) {
        var eff = FS.normalizePeriod(body.add_rate_change.from);
        cfg.rate_history = cfg.rate_history.filter(function(x) { return FS.normalizePeriod(x.from) !== eff; });
        cfg.rate_history.push({ id: FS.uuid('RC'), from: eff, rate: Number(body.add_rate_change.rate), shares: Math.max(1, Number(body.add_rate_change.shares || rm.shares || 1)), updated_at: now });
        cfg.rate_history.sort(function(a, b) { return String(a.from).localeCompare(String(b.from)); });
        cfg.monthly_rate = Number(body.add_rate_change.rate);
      }
      rm.config_json = JSON.stringify(cfg);
      rm.updated_at = now;
      pushLocalAudit(sObj, curUser, 'MEMBER_RATE_UPDATE', rm.member_id, cfg);
      saveLocalDB(db);
      return { ok: true, config: cfg, message: 'সদস্যের চাঁদার হার ও সাবেক জমা আপডেট হয়েছে ✓' };
    }

    if (action === 'member_kyc_save') {
      var km = (sObj.members || []).find(function(m) { return m.member_id === body.member_id; });
      if (!km) return { ok: false, error: 'সদস্য পাওয়া যায়নি' };
      if (!isAdmin && km.user_id !== uid) return { ok: false, error: 'অন্য সদস্যের KYC পরিবর্তনের অনুমতি নেই' };
      var k = body.kyc || {};
      var cleanK = {
        nid: String(k.nid || '').trim(),
        father_name: String(k.father_name || '').trim(),
        dob: String(k.dob || '').trim(),
        profession: String(k.profession || '').trim(),
        address: String(k.address || '').trim(),
        nominee_name: String(k.nominee_name || '').trim(),
        nominee_relation: String(k.nominee_relation || '').trim(),
        nominee_nid: String(k.nominee_nid || '').trim(),
        nominee_phone: FS.normalizePhone(k.nominee_phone || ''),
        nominee_percent: Math.max(0, Math.min(100, Number(k.nominee_percent === undefined ? 100 : k.nominee_percent))),
        verified: isAdmin ? !!k.verified : false,
        updated_at: now
      };
      km.nominee_json = JSON.stringify({ name: cleanK.nominee_name, relation: cleanK.nominee_relation, phone: cleanK.nominee_phone });
      km.kyc_json = JSON.stringify(cleanK);
      km.updated_at = now;
      saveLocalDB(db);
      return { ok: true, kyc: cleanK, message: 'সদস্যের KYC ও নমিনি তথ্য সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'bank_account_save') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var bn = String(body.bank_name || '').trim();
      if (bn.length < 2) return { ok: false, error: 'ব্যাংকের নাম দিন' };
      sObj.bank_accounts = sObj.bank_accounts || [];
      var bId = String(body.bank_id || FS.uuid('BNK'));
      var bObj = {
        bank_id: bId, bank_name: bn, branch: String(body.branch || '').trim(),
        acct_last4: String(body.acct_last4 || '').trim(),
        opening_balance: Math.max(0, Number(body.opening_balance || 0)),
        status: body.status === 'closed' ? 'closed' : 'active', created_at: now, updated_at: now
      };
      var bi = sObj.bank_accounts.findIndex(function(x) { return x.bank_id === bId; });
      if (bi !== -1) sObj.bank_accounts[bi] = bObj; else sObj.bank_accounts.push(bObj);
      saveLocalDB(db);
      return { ok: true, bank_id: bId, message: 'ব্যাংক অ্যাকাউন্ট সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'bank_txn_add') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var bAmt = Number(body.amount || 0);
      if (bAmt <= 0 || !body.bank_id) return { ok: false, error: 'ব্যাংক ও সঠিক টাকার পরিমাণ দিন' };
      var btType = String(body.tx_type || 'cash_to_bank');
      if (btType === 'bank_transfer' && (!body.to_bank_id || body.to_bank_id === body.bank_id)) return { ok: false, error: 'ভিন্ন গন্তব্য ব্যাংক বেছে নিন' };
      sObj.bank_txns = sObj.bank_txns || [];
      var btxId = FS.uuid('BTX');
      var txD = String(body.tx_date || new Date().toISOString().slice(0, 10));
      var perB = FS.normalizePeriod(txD.slice(0, 7));
      sObj.bank_txns.push({
        btx_id: btxId, bank_id: body.bank_id, to_bank_id: String(body.to_bank_id || ''),
        tx_type: btType, amount: bAmt, tx_date: txD, note: String(body.note || ''),
        ref_id: '', created_by: curUser.name, created_at: now
      });
      if (btType === 'cash_to_bank') {
        sObj.ledger.push({ tx_id: FS.uuid('TXB1'), client_uuid: 'B1_' + btxId, member_id: '', type: 'transfer_out', amount: bAmt, account_type: 'cash', period: perB, is_advance: 'no', note: 'ব্যাংকে জমা', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
        sObj.ledger.push({ tx_id: FS.uuid('TXB2'), client_uuid: 'B2_' + btxId, member_id: '', type: 'transfer_in', amount: bAmt, account_type: 'bank', period: perB, is_advance: 'no', note: 'ব্যাংকে জমা', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      } else if (btType === 'bank_to_cash') {
        sObj.ledger.push({ tx_id: FS.uuid('TXB1'), client_uuid: 'B1_' + btxId, member_id: '', type: 'transfer_out', amount: bAmt, account_type: 'bank', period: perB, is_advance: 'no', note: 'ব্যাংক থেকে উত্তোলন', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
        sObj.ledger.push({ tx_id: FS.uuid('TXB2'), client_uuid: 'B2_' + btxId, member_id: '', type: 'transfer_in', amount: bAmt, account_type: 'cash', period: perB, is_advance: 'no', note: 'ব্যাংক থেকে উত্তোলন', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      }
      saveLocalDB(db);
      return { ok: true, btx_id: btxId, message: 'ব্যাংক লেনদেন সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'asset_save') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var aKind = String(body.kind || 'investment');
      var aTitle = String(body.title || '').trim();
      var aPrin = Number(body.principal || 0);
      if (!aTitle || aPrin <= 0) return { ok: false, error: 'নাম ও সঠিক মূলধন দিন' };
      var mcLimA2 = Math.max(0, Number((sObj.settings && sObj.settings.maker_checker_limit) || 0));
      if (!body._mc_approved && !isOwner && mcLimA2 > 0 && aPrin >= mcLimA2) {
        sObj.governance = sObj.governance || [];
        var mcAstId = FS.uuid('MC');
        sObj.governance.push({
          gov_id: mcAstId, kind: 'maker_checker', ref_no: 'MC-' + String(now).slice(-5),
          title: 'বিনিয়োগ / FDR / জমি এন্ট্রি — ৳' + Math.round(aPrin),
          record_date: new Date(now).toISOString().slice(0, 10), status: 'pending',
          meta_json: JSON.stringify({ action_kind: 'asset_save', amount: Math.round(aPrin), account_type: body.source_account || 'cash', payload: body, maker_id: uid, maker_name: curUser.name, checker_id: '', checker_name: '', admin_note: '', executed_ref: '' }),
          created_by: curUser.name, created_at: now, updated_at: now
        });
        saveLocalDB(db);
        return { ok: true, pending_approval: true, gov_id: mcAstId, message: '২য় অনুমোদনের (Maker-Checker) জন্য পাঠানো হয়েছে ✓' };
      }
      sObj.assets = sObj.assets || [];
      sObj.bank_txns = sObj.bank_txns || [];
      var aId = FS.uuid('AST');
      var aDate = String(body.purchase_date || new Date().toISOString().slice(0, 10));
      var aPer = FS.normalizePeriod(aDate.slice(0, 7));
      var aMeta = Object.assign({ payments: [], sales: [] }, body.meta || {});
      var aPaid = aKind === 'land' ? Number(body.paid_amount || 0) : aPrin;
      var aActProf = Number(body.actual_profit || 0);
      sObj.assets.push({
        asset_id: aId, kind: aKind, sector: String(body.sector || aKind), title: aTitle,
        purchase_date: aDate, principal: aPrin, paid_amount: aPaid,
        expected_rate: Number(body.expected_rate || 0), actual_profit: aActProf,
        market_value: Number(body.market_value || aPrin), bank_id: String(body.bank_id || ''),
        maturity_date: String(body.maturity_date || ''), meta_json: JSON.stringify(aMeta),
        status: 'active', created_at: now, updated_at: now
      });
      if (aKind === 'bank_fdr') {
        if (body.bank_id) sObj.bank_txns.push({ btx_id: FS.uuid('BTX'), bank_id: body.bank_id, to_bank_id: '', tx_type: 'fdr_debit', amount: aPrin, tx_date: aDate, note: 'ব্যাংক FDR: ' + aTitle, ref_id: aId, created_by: curUser.name, created_at: now });
        sObj.ledger.push({ tx_id: FS.uuid('TXF'), client_uuid: 'FDR_' + aId, member_id: '', type: 'asset_invest', amount: aPrin, account_type: 'bank', period: aPer, is_advance: 'no', note: 'ব্যাংক FDR: ' + aTitle, collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
      } else if (aKind === 'investment') {
        var sAcc = body.source_account || 'cash';
        if (sAcc === 'bank' && body.bank_id) sObj.bank_txns.push({ btx_id: FS.uuid('BTX'), bank_id: body.bank_id, to_bank_id: '', tx_type: 'fdr_debit', amount: aPrin, tx_date: aDate, note: 'বিনিয়োগ: ' + aTitle, ref_id: aId, created_by: curUser.name, created_at: now });
        sObj.ledger.push({ tx_id: FS.uuid('TXI'), client_uuid: 'INV_' + aId, member_id: '', type: 'asset_invest', amount: aPrin, account_type: sAcc, period: aPer, is_advance: 'no', note: 'বিনিয়োগ: ' + aTitle, collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
        if (aActProf > 0) sObj.ledger.push({ tx_id: FS.uuid('TXP'), client_uuid: 'IPF_' + aId, member_id: '', type: 'invest_profit', amount: aActProf, account_type: sAcc, period: aPer, is_advance: 'no', note: 'বিনিয়োগ লাভ: ' + aTitle, collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
        else if (aActProf < 0) sObj.ledger.push({ tx_id: FS.uuid('TXL'), client_uuid: 'ILS_' + aId, member_id: '', type: 'invest_loss', amount: Math.abs(aActProf), account_type: sAcc, period: aPer, is_advance: 'no', note: 'বিনিয়োগ ক্ষতি: ' + aTitle, collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      }
      saveLocalDB(db);
      return { ok: true, asset_id: aId, message: 'সম্পদ/বিনিয়োগ সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'land_payment_add') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var lAst = (sObj.assets || []).find(function(x) { return x.asset_id === body.asset_id && x.kind === 'land'; });
      if (!lAst) return { ok: false, error: 'জমি পাওয়া যায়নি' };
      var ownA = Math.max(0, Number(body.own_amount || 0));
      var borA = Math.max(0, Number(body.borrow_amount || 0));
      if (ownA + borA <= 0) return { ok: false, error: 'টাকার অঙ্ক দিন' };
      var lMeta = {}; try { lMeta = JSON.parse(lAst.meta_json || '{}'); } catch (e) {}
      if (!Array.isArray(lMeta.payments)) lMeta.payments = [];
      var lpId = FS.uuid('LP');
      var lpD = String(body.pay_date || new Date().toISOString().slice(0, 10));
      lMeta.payments.push({ pay_id: lpId, pay_type: body.pay_type || 'বায়না', date: lpD, total: ownA + borA, own_amount: ownA, borrow_amount: borA, creditor: body.creditor || '', source: body.source_account || 'cash', note: body.note || '' });
      lAst.paid_amount = Number(lAst.paid_amount || 0) + ownA + borA;
      lAst.meta_json = JSON.stringify(lMeta);
      lAst.updated_at = now;
      if (ownA > 0) {
        var lSrc = body.source_account || 'cash';
        if (lSrc === 'bank' && body.bank_id) { sObj.bank_txns = sObj.bank_txns || []; sObj.bank_txns.push({ btx_id: FS.uuid('BTX'), bank_id: body.bank_id, to_bank_id: '', tx_type: 'land_debit', amount: ownA, tx_date: lpD, note: 'জমি ' + (body.pay_type || 'বায়না') + ': ' + lAst.title, ref_id: lpId, created_by: curUser.name, created_at: now }); }
        sObj.ledger.push({ tx_id: FS.uuid('TXLP'), client_uuid: 'LND_' + lpId, member_id: '', type: 'asset_invest', amount: ownA, account_type: lSrc, period: FS.normalizePeriod(lpD.slice(0, 7)), is_advance: 'no', note: 'জমি ' + (body.pay_type || 'বায়না') + ' (' + lAst.title + ')', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
      }
      if (borA > 0) {
        sObj.loans.push({
          loan_id: FS.uuid('LNLND'), client_uuid: 'LNLND_' + lpId, member_id: '', principal: borA,
          profit_rate: 0, emi_count: 1, paid_amount: 0, status: 'active', due_day: 10, disbursed_at: now, updated_at: now,
          meta_json: JSON.stringify({ direction: 'taken', party_type: 'external', party_name: body.creditor || ('জমি ধার: ' + lAst.title), source_account: 'land_direct', guarantors: [], principal_paid: 0, interest_paid: 0, emi_marks: [], note: 'স্প্লিট ফান্ডিং ধার' })
        });
      }
      saveLocalDB(db);
      return { ok: true, pay_id: lpId, paid_amount: lAst.paid_amount, message: 'জমির পেমেন্ট সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'asset_sell') {
      if (['owner', 'admin', 'cashier'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var sAst = (sObj.assets || []).find(function(x) { return x.asset_id === body.asset_id; });
      if (!sAst) return { ok: false, error: 'সম্পদ পাওয়া যায়নি' };
      var sp = Math.min(Number(sAst.paid_amount || sAst.principal || 0), Number(body.sold_principal || 0));
      var prc = Number(body.proceeds || 0);
      if (sp <= 0 || prc < 0) return { ok: false, error: 'সঠিক অঙ্ক দিন' };
      var pl = prc - sp;
      var sMeta = {}; try { sMeta = JSON.parse(sAst.meta_json || '{}'); } catch (e) {}
      if (!Array.isArray(sMeta.sales)) sMeta.sales = [];
      var slId = FS.uuid('SL');
      var slD = String(body.sale_date || new Date().toISOString().slice(0, 10));
      var fDest = (sAst.kind === 'bank_fdr' && (body.bank_id || sAst.bank_id)) ? 'bank' : (body.dest_account || 'cash');
      var fBnk = body.bank_id || sAst.bank_id || '';
      sMeta.sales.push({ sale_id: slId, date: slD, sold_principal: sp, proceeds: prc, profit_loss: pl, dest: fDest, bank_id: fBnk, note: body.note || '' });
      sAst.principal = Math.max(0, Number(sAst.principal || 0) - sp);
      sAst.paid_amount = Math.max(0, Number(sAst.paid_amount || 0) - sp);
      sAst.actual_profit = Number(sAst.actual_profit || 0) + pl;
      if (sAst.paid_amount <= 0) sAst.status = 'sold';
      sAst.meta_json = JSON.stringify(sMeta);
      sAst.updated_at = now;
      if (fDest === 'bank' && fBnk) { sObj.bank_txns = sObj.bank_txns || []; sObj.bank_txns.push({ btx_id: FS.uuid('BTX'), bank_id: fBnk, to_bank_id: '', tx_type: 'sale_credit', amount: prc, tx_date: slD, note: 'বিক্রয়/ভাঙানো: ' + sAst.title, ref_id: slId, created_by: curUser.name, created_at: now }); }
      var slPer = FS.normalizePeriod(slD.slice(0, 7));
      sObj.ledger.push({ tx_id: FS.uuid('TXR'), client_uuid: 'RET_' + slId, member_id: '', type: 'asset_return', amount: sp, account_type: fDest, period: slPer, is_advance: 'no', note: 'মূলধন ফেরত (' + sAst.title + ')', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
      if (pl > 0) sObj.ledger.push({ tx_id: FS.uuid('TXP'), client_uuid: 'SPF_' + slId, member_id: '', type: 'invest_profit', amount: pl, account_type: fDest, period: slPer, is_advance: 'no', note: 'সম্পদ বিক্রয় লাভ (' + sAst.title + ')', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      else if (pl < 0) sObj.ledger.push({ tx_id: FS.uuid('TXL'), client_uuid: 'SLS_' + slId, member_id: '', type: 'invest_loss', amount: Math.abs(pl), account_type: fDest, period: slPer, is_advance: 'no', note: 'সম্পদ বিক্রয় ক্ষতি (' + sAst.title + ')', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      saveLocalDB(db);
      return { ok: true, sale_id: slId, profit_loss: pl, message: 'সম্পদ বিক্রয়/ভাঙানো সম্পন্ন ✓' };
    }

    if (action === 'loan_req_submit') {
      if (!Array.isArray(sObj.loan_requests)) sObj.loan_requests = [];
      var lrAmt = Number(body.amount || 0);
      if (lrAmt <= 0) return { ok: false, error: 'ঋণের সঠিক পরিমাণ (৳) দিন' };
      var lrEmi = Math.max(1, Math.min(60, Number(body.emi_count || 10)));
      var lrPurp = String(body.purpose || '').trim().slice(0, 220);
      if (lrPurp.length < 3) return { ok: false, error: 'ঋণের কারণ সংক্ষেপে লিখুন' };
      if (sObj.loan_requests.some(function(x) { return x.member_id === myMem.member_id && (x.status === 'pending' || x.status === 'awaiting_guarantor'); })) {
        return { ok: false, error: 'আপনার একটি ঋণ আবেদন ইতিমধ্যেই প্রক্রিয়াধীন আছে।' };
      }
      var gMid = String(body.guarantor_member_id || '').trim();
      var gUid = '', gName = '', gSt = 'none', rqSt = 'pending';
      if (gMid) {
        if (gMid === myMem.member_id) return { ok: false, error: 'আপনি নিজেই নিজের জামিনদার হতে পারবেন না' };
        var gm = (sObj.members || []).find(function(m) { return m.member_id === gMid && m.status === 'active'; });
        if (!gm) return { ok: false, error: 'নির্বাচিত জামিনদার সক্রিয় সদস্য নন' };
        gUid = gm.user_id || '';
        gName = gm.name || '';
        gSt = gUid ? 'pending' : 'offline_named';
        rqSt = gUid ? 'awaiting_guarantor' : 'pending';
      }
      var lreq = {
        lreq_id: FS.uuid('LRQ'), member_id: myMem.member_id, user_id: uid, member_name: myMem.name,
        amount: lrAmt, emi_count: lrEmi, purpose: lrPurp,
        guarantor_member_id: gMid, guarantor_user_id: gUid, guarantor_name: gName,
        guarantor_status: gSt, status: rqSt, admin_note: '', reviewed_by: '', loan_id: '',
        created_at: now, updated_at: now
      };
      sObj.loan_requests.push(lreq);
      if (rqSt === 'awaiting_guarantor' && gUid) pushLocalAdminPing(db, 'usr_' + gUid, lreq.lreq_id, 'guarantor_req', uid, targetSomityId, sObj.settings.name);
      else pushLocalAdminPing(db, 'som_' + targetSomityId, lreq.lreq_id, 'loan_req', uid, targetSomityId, sObj.settings.name);
      saveLocalDB(db);
      return { ok: true, lreq_id: lreq.lreq_id, status: rqSt, message: rqSt === 'awaiting_guarantor' ? 'জামিনদারের কাছে সম্মতি অনুরোধ পাঠানো হয়েছে ✓' : 'ঋণ আবেদন অ্যাডমিনের কাছে পাঠানো হয়েছে ✓' };
    }

    if (action === 'loan_req_guarantor') {
      if (!Array.isArray(sObj.loan_requests)) sObj.loan_requests = [];
      var gr = sObj.loan_requests.find(function(x) { return x.lreq_id === body.lreq_id; });
      if (!gr) return { ok: false, error: 'ঋণ আবেদন পাওয়া যায়নি' };
      if (gr.guarantor_user_id !== uid) return { ok: false, error: 'আপনি এই আবেদনের মনোনীত জামিনদার নন' };
      if (gr.guarantor_status !== 'pending' || gr.status !== 'awaiting_guarantor') return { ok: false, error: 'ইতিমধ্যেই প্রসেস করা হয়েছে' };
      gr.updated_at = now;
      if (body.decision === 'decline') {
        gr.guarantor_status = 'declined'; gr.status = 'rejected'; gr.admin_note = 'জামিনদার সম্মতি দেননি'; gr.reviewed_by = curUser.name;
        saveLocalDB(db);
        return { ok: true, status: 'rejected', message: 'জামিনদারের অনুরোধ বাতিল করা হয়েছে।' };
      }
      gr.guarantor_status = 'accepted'; gr.status = 'pending';
      pushLocalAdminPing(db, 'som_' + targetSomityId, gr.lreq_id + '_G', 'loan_req', gr.user_id, targetSomityId, sObj.settings.name);
      saveLocalDB(db);
      return { ok: true, status: 'pending', message: 'জামিনদার সম্মতি দেওয়া হয়েছে ✓' };
    }

    if (action === 'loan_req_cancel') {
      var lrC = (sObj.loan_requests || []).find(function(x) { return x.lreq_id === body.lreq_id; });
      if (!lrC) return { ok: false, error: 'ঋণ আবেদন পাওয়া যায়নি' };
      if (lrC.user_id !== uid) return { ok: false, error: 'আপনি শুধু নিজের ঋণের আবেদন বাতিল করতে পারবেন' };
      if (lrC.status !== 'pending' && lrC.status !== 'awaiting_guarantor') return { ok: false, error: 'শুধু পেন্ডিং ঋণ আবেদন বাতিল করা যায়' };
      lrC.status = 'cancelled';
      lrC.admin_note = 'সদস্য নিজে বাতিল করেছেন';
      lrC.updated_at = now;
      pushLocalAudit(sObj, curUser, 'LOAN_REQ_CANCEL', lrC.lreq_id, { amount: lrC.amount });
      saveLocalDB(db);
      return { ok: true, status: 'cancelled', message: 'আপনার ঋণের আবেদন বাতিল করা হয়েছে ✓' };
    }

    if (action === 'loan_req_review') {
      if (!resolveLocalPerms(myMem).can_manage_loans) return { ok: false, error: 'ঋণ অনুমোদনের অনুমতি আপনার নেই' };
      if (!Array.isArray(sObj.loan_requests)) sObj.loan_requests = [];
      var lr = sObj.loan_requests.find(function(x) { return x.lreq_id === body.lreq_id; });
      if (!lr) return { ok: false, error: 'ঋণ আবেদন পাওয়া যায়নি' };
      if (lr.status !== 'pending' && lr.status !== 'awaiting_guarantor') return { ok: false, error: 'ইতিমধ্যেই প্রসেস করা হয়েছে' };
      if (lr.user_id === uid && !isOwner) return { ok: false, error: 'নিজের ঋণের আবেদন নিজে অনুমোদন করা যাবে না' };
      lr.updated_at = now;
      lr.reviewed_by = curUser.name;
      if (body.decision === 'reject') {
        lr.status = 'rejected'; lr.admin_note = String(body.admin_note || 'অ্যাডমিন কর্তৃক বাতিল');
        saveLocalDB(db);
        return { ok: true, status: 'rejected', message: 'ঋণের আবেদন বাতিল করা হয়েছে।' };
      }
      if (lr.status === 'awaiting_guarantor') return { ok: false, error: 'জামিনদার এখনো সম্মতি দেননি' };
      var disbR = localDispatch('loan_advanced_create', {
        user_id: uid, somity_id: targetSomityId, direction: 'given', party_type: 'member',
        member_id: lr.member_id, party_name: lr.member_name,
        principal: Number(body.principal || lr.amount),
        profit_rate: Number(body.profit_rate !== undefined ? body.profit_rate : 10),
        emi_count: Number(body.emi_count || lr.emi_count || 10),
        account_type: String(body.account_type || 'cash'),
        guarantors: lr.guarantor_member_id ? [lr.guarantor_member_id] : [],
        note: lr.purpose
      });
      if (!disbR || !disbR.ok) return disbR || { ok: false, error: 'ঋণ বিতরণে ব্যর্থ' };
      // Reload DB after nested dispatch saved it
      db = getLocalDB();
      sObj = db.somities[targetSomityId];
      var lrSaved = (sObj.loan_requests || []).find(function(x) { return x.lreq_id === body.lreq_id; });
      if (lrSaved) {
        lrSaved.status = 'approved'; lrSaved.loan_id = disbR.loan_id;
        lrSaved.admin_note = String(body.admin_note || 'অনুমোদিত ও বিতরণকৃত');
        lrSaved.reviewed_by = curUser.name; lrSaved.updated_at = now;
        saveLocalDB(db);
      }
      return { ok: true, status: 'approved', loan_id: disbR.loan_id, message: lr.member_name + '-এর ঋণ অনুমোদন ও বিতরণ সম্পন্ন ✓' };
    }

    if (action === 'loan_advanced_create') {
      if (!resolveLocalPerms(myMem).can_manage_loans) return { ok: false, error: 'ঋণ পরিচালনার অনুমতি নেই' };
      var lPrin = Number(body.principal || 0);
      if (lPrin <= 0) return { ok: false, error: 'সঠিক অঙ্ক দিন' };
      var lDir = body.direction === 'taken' ? 'taken' : 'given';
      var mcLimL2 = Math.max(0, Number((sObj.settings && sObj.settings.maker_checker_limit) || 0));
      if (!body._mc_approved && lDir === 'given' && !isOwner && mcLimL2 > 0 && lPrin >= mcLimL2) {
        sObj.governance = sObj.governance || [];
        var mcLoanId = FS.uuid('MC');
        sObj.governance.push({
          gov_id: mcLoanId, kind: 'maker_checker', ref_no: 'MC-' + String(now).slice(-5),
          title: 'বড় অঙ্কের ঋণ বিতরণ — ৳' + Math.round(lPrin),
          record_date: new Date(now).toISOString().slice(0, 10), status: 'pending',
          meta_json: JSON.stringify({ action_kind: 'loan_advanced_create', amount: Math.round(lPrin), account_type: body.account_type || 'cash', payload: body, maker_id: uid, maker_name: curUser.name, checker_id: '', checker_name: '', admin_note: '', executed_ref: '' }),
          created_by: curUser.name, created_at: now, updated_at: now
        });
        saveLocalDB(db);
        return { ok: true, pending_approval: true, gov_id: mcLoanId, message: '২য় অনুমোদনের (Maker-Checker) জন্য পাঠানো হয়েছে ✓' };
      }
      var lAcc = body.account_type || 'cash';
      var lnId = FS.uuid('LN');
      var lm = {
        direction: lDir, party_type: body.party_type || 'member', party_name: body.party_name || '',
        source_account: lAcc, guarantors: Array.isArray(body.guarantors) ? body.guarantors : [],
        principal_paid: 0, interest_paid: 0, due_date: body.due_date || '', emi_marks: [], note: body.note || ''
      };
      sObj.loans.push({
        loan_id: lnId, client_uuid: 'ADV_' + lnId, member_id: body.party_type === 'external' ? '' : String(body.member_id || ''),
        principal: lPrin, profit_rate: Number(body.profit_rate || 0), emi_count: Math.max(1, Number(body.emi_count || 10)),
        paid_amount: 0, status: 'active', due_day: Number(body.due_day || 10), disbursed_at: now, updated_at: now, meta_json: JSON.stringify(lm)
      });
      sObj.ledger.push({
        tx_id: FS.uuid('TXL'), client_uuid: 'TX_' + lnId, member_id: body.party_type === 'external' ? '' : String(body.member_id || ''),
        type: lDir === 'taken' ? 'loan_taken' : 'loan_disburse', amount: lPrin, account_type: lAcc,
        period: FS.curPeriod(), is_advance: 'no', note: (lDir === 'taken' ? 'সমিতি ঋণ গ্রহণ: ' : 'ঋণ প্রদান: ') + (body.party_name || body.member_id || ''),
        collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now
      });
      saveLocalDB(db);
      return { ok: true, loan_id: lnId, message: 'ঋণ রেকর্ড সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'loan_advanced_repay') {
      if (!resolveLocalPerms(myMem).can_collect) return { ok: false, error: 'অনুমতি নেই' };
      var tLn = (sObj.loans || []).find(function(x) { return x.loan_id === body.loan_id; });
      if (!tLn) return { ok: false, error: 'ঋণ পাওয়া যায়নি' };
      var pp = Math.max(0, Number(body.principal_amount || 0));
      var ip = Math.max(0, Number(body.interest_amount || 0));
      if (pp + ip <= 0) return { ok: false, error: 'আসল বা সুদ দিন' };
      var tlm = {}; try { tlm = JSON.parse(tLn.meta_json || '{}'); } catch (e) {}
      var tDir = tlm.direction === 'taken' ? 'taken' : 'given';
      tlm.principal_paid = Number(tlm.principal_paid || 0) + pp;
      tlm.interest_paid = Number(tlm.interest_paid || 0) + ip;
      if (!Array.isArray(tlm.emi_marks)) tlm.emi_marks = [];
      if (body.emi_index && tlm.emi_marks.indexOf(Number(body.emi_index)) === -1) tlm.emi_marks.push(Number(body.emi_index));
      tLn.paid_amount = Number(tLn.paid_amount || 0) + pp + ip;
      var totDueL = Number(tLn.principal || 0) * (1 + Number(tLn.profit_rate || 0) / 100);
      if (tlm.principal_paid >= Number(tLn.principal || 0) || tLn.paid_amount >= totDueL) tLn.status = 'closed';
      tLn.meta_json = JSON.stringify(tlm);
      tLn.updated_at = now;
      var rAcc = body.account_type || 'cash';
      if (tDir === 'given') {
        if (pp > 0) sObj.ledger.push({ tx_id: FS.uuid('TXLR'), client_uuid: 'LRP_' + now, member_id: tLn.member_id || '', type: 'loan_repay', amount: pp, account_type: rAcc, period: FS.curPeriod(), is_advance: 'no', note: 'ঋণের আসল ফেরত', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
        if (ip > 0) sObj.ledger.push({ tx_id: FS.uuid('TXLI'), client_uuid: 'LRI_' + now, member_id: tLn.member_id || '', type: 'office_income', amount: ip, account_type: rAcc, period: FS.curPeriod(), is_advance: 'no', note: 'ঋণের সুদ/মুনাফা আয়', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      } else {
        if (pp > 0) sObj.ledger.push({ tx_id: FS.uuid('TXLT'), client_uuid: 'LTP_' + now, member_id: '', type: 'loan_taken_repay', amount: pp, account_type: rAcc, period: FS.curPeriod(), is_advance: 'no', note: 'দেনা পরিশোধ', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
        if (ip > 0) sObj.ledger.push({ tx_id: FS.uuid('TXLE'), client_uuid: 'LTI_' + now, member_id: '', type: 'office_expense', amount: ip, account_type: rAcc, period: FS.curPeriod(), is_advance: 'no', note: 'গৃহীত ঋণের সুদ ব্যয়', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now + 1, updated_at: now + 1 });
      }
      saveLocalDB(db);
      return { ok: true, status: tLn.status, message: 'ঋণ পরিশোধ সম্পন্ন ✓' };
    }

    if (action === 'fine_waiver_add') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      sObj.governance = sObj.governance || [];
      var fwId = FS.uuid('FW');
      var fwPer = FS.normalizePeriod(body.period || FS.curPeriod());
      sObj.governance.push({ gov_id: fwId, kind: 'fine_waiver', ref_no: fwPer, title: body.member_name || body.member_id, record_date: new Date().toISOString().slice(0, 10), status: 'approved', meta_json: JSON.stringify({ member_id: body.member_id, member_name: body.member_name, period: fwPer, reason: body.reason }), created_by: curUser.name, created_at: now, updated_at: now });
      saveLocalDB(db);
      return { ok: true, gov_id: fwId, message: 'জরিমানা মওকুফ রেকর্ড হয়েছে ✓' };
    }

    if (action === 'meeting_save') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      sObj.governance = sObj.governance || [];
      var mtId = FS.uuid('MT');
      var mNo = String(body.meet_no || 'MT-01');
      var mSt = ['আসন্ন', 'খসড়া', 'অনুমোদিত', 'প্রত্যাখ্যাত'].indexOf(String(body.status || 'অনুমোদিত')) !== -1 ? String(body.status) : 'অনুমোদিত';
      var mDec = String(body.decision || '').trim();
      var mAg = String(body.agenda || '').trim();
      if (mSt !== 'আসন্ন' && !mDec) return { ok: false, error: 'সভার গৃহীত সিদ্ধান্ত লিখুন' };
      sObj.governance.push({
        gov_id: mtId, kind: 'meeting', ref_no: mNo, title: (body.meet_type || 'মাসিক') + ' সভা (' + mNo + ')',
        record_date: body.meet_date || new Date(now).toISOString().slice(0, 10), status: mSt,
        meta_json: JSON.stringify({
          meet_type: body.meet_type || 'মাসিক', meet_time: String(body.meet_time || ''), venue: String(body.venue || ''),
          agenda: mAg, attendance: Number(body.attendance || 0), proposer: body.proposer || '', decision: mDec,
          rsvps: {}, questions: []
        }),
        created_by: curUser.name, created_at: now, updated_at: now
      });
      saveLocalDB(db);
      return { ok: true, gov_id: mtId, message: mSt === 'আসন্ন' ? 'আগামী মিটিং শিডিউল প্রকাশিত হয়েছে ✓' : 'সভার রেজোলিউশন সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'meeting_rsvp') {
      var rSt = String(body.rsvp_status || '');
      var rRsn = String(body.reason || '').trim().slice(0, 260);
      if (rSt !== 'yes' && rSt !== 'no') return { ok: false, error: 'সঠিক অপশন দিন' };
      if (rSt === 'no' && rRsn.length < 2) return { ok: false, error: 'উপস্থিত থাকতে না পারার কারণ লিখুন' };
      var mRec = (sObj.governance || []).find(function(x) { return x.gov_id === body.gov_id && x.kind === 'meeting'; });
      if (!mRec) return { ok: false, error: 'মিটিং পাওয়া যায়নি' };
      var mMeta = FS.safeJson(mRec.meta_json, {});
      if (!mMeta.rsvps || typeof mMeta.rsvps !== 'object') mMeta.rsvps = {};
      mMeta.rsvps[uid] = { user_id: uid, name: curUser.name, status: rSt, reason: rSt === 'no' ? rRsn : '', updated_at: now };
      var yCnt = Object.keys(mMeta.rsvps).filter(function(k) { return mMeta.rsvps[k] && mMeta.rsvps[k].status === 'yes'; }).length;
      if (mRec.status === 'আসন্ন') mMeta.attendance = yCnt;
      mRec.meta_json = JSON.stringify(mMeta); mRec.updated_at = now;
      saveLocalDB(db);
      return { ok: true, gov_id: mRec.gov_id, rsvp_status: rSt, yes_count: yCnt, message: rSt === 'yes' ? 'উপস্থিতি সম্মতি সংরক্ষিত হয়েছে ✓' : 'অনুপস্থিতির কারণ সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'meeting_question_add') {
      var qRec = (sObj.governance || []).find(function(x) { return x.gov_id === body.gov_id && x.kind === 'meeting'; });
      if (!qRec) return { ok: false, error: 'মিটিং পাওয়া যায়নি' };
      var qMeta = FS.safeJson(qRec.meta_json, {});
      if (!Array.isArray(qMeta.questions)) qMeta.questions = [];
      if (body.q_id && body.answer !== undefined) {
        if (!isAdmin) return { ok: false, error: 'শুধু অ্যাডমিন উত্তর দিতে পারবেন' };
        var foundQ = qMeta.questions.find(function(x) { return x.q_id === body.q_id; });
        if (!foundQ) return { ok: false, error: 'প্রশ্ন পাওয়া যায়নি' };
        foundQ.answer = String(body.answer || '').trim().slice(0, 400);
        foundQ.answered_by = curUser.name; foundQ.answered_at = now;
        qRec.meta_json = JSON.stringify(qMeta); qRec.updated_at = now;
        saveLocalDB(db);
        return { ok: true, message: 'প্রশ্নের উত্তর সংরক্ষিত হয়েছে ✓' };
      }
      var qTxtL = String(body.question || '').trim().slice(0, 320);
      if (qTxtL.length < 3) return { ok: false, error: 'প্রশ্ন সংক্ষেপে লিখুন' };
      var newQid = FS.uuid('MQ');
      qMeta.questions.push({ q_id: newQid, user_id: uid, name: curUser.name, question: qTxtL, answer: '', answered_by: '', created_at: now });
      qRec.meta_json = JSON.stringify(qMeta); qRec.updated_at = now;
      saveLocalDB(db);
      return { ok: true, q_id: newQid, message: 'আপনার প্রশ্ন মিটিং তালিকায় যুক্ত হয়েছে ✓' };
    }

    if (action === 'share_transfer_save') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      var fm = (sObj.members || []).find(function(x) { return x.member_id === body.from_member_id; });
      if (!fm) return { ok: false, error: 'দাতা সদস্য পাওয়া যায়নি' };
      var tm2 = body.to_member_id ? (sObj.members || []).find(function(x) { return x.member_id === body.to_member_id; }) : null;
      var sqty = Number(body.share_qty || 0);
      var stSt = body.status || 'খসড়া';
      if (stSt === 'সম্পন্ন') {
        if (Number(fm.shares || 0) < sqty) return { ok: false, error: 'পর্যাপ্ত শেয়ার নেই' };
        fm.shares = Math.max(0, Number((Number(fm.shares || 0) - sqty).toFixed(4)));
        if (tm2) tm2.shares = Number((Number(tm2.shares || 0) + sqty).toFixed(4));
      }
      sObj.governance = sObj.governance || [];
      var stId = FS.uuid('ST');
      sObj.governance.push({ gov_id: stId, kind: 'share_transfer', ref_no: body.resolution_no || 'ST-01', title: fm.name + ' → ' + (tm2 ? tm2.name : (body.external_to_name || 'বহিরাগত')), record_date: body.transfer_date || new Date().toISOString().slice(0, 10), status: stSt, meta_json: JSON.stringify({ from_member_id: fm.member_id, from_name: fm.name, to_member_id: tm2 ? tm2.member_id : '', to_name: tm2 ? tm2.name : (body.external_to_name || 'বহিরাগত'), share_qty: sqty, share_value: Number(body.share_value || 0), total_value: Math.round(sqty * Number(body.share_value || 0)), note: body.note || '' }), created_by: curUser.name, created_at: now, updated_at: now });
      saveLocalDB(db);
      return { ok: true, gov_id: stId, message: 'শেয়ার হস্তান্তর রেকর্ড সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'committee_save') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      sObj.settings.committee = Array.isArray(body.committee) ? body.committee : [];
      if (body.opening_cash !== undefined) sObj.settings.opening_cash = Math.max(0, Number(body.opening_cash || 0));
      if (body.fine_policy) sObj.settings.fine_policy = body.fine_policy;
      saveLocalDB(db);
      return { ok: true, settings: sObj.settings, message: 'কমিটি ও আর্থিক নীতিমালা সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'exit_settlement_execute') {
      if (!isOwner) return { ok: false, error: 'শুধু প্রতিষ্ঠাতা (Owner) বিদায় নিষ্পত্তি করতে পারবেন' };
      var em = (sObj.members || []).find(function(x) { return x.member_id === body.member_id; });
      if (!em || em.role === 'owner') return { ok: false, error: 'বৈধ সদস্য নির্বাচন করুন' };
      var netP = Math.max(0, Math.round(Number(body.principal || 0) + Number(body.dividend || 0) - Number(body.loan_deduct || 0) - Number(body.fine_deduct || 0)));
      var nocNo = 'NOC-' + FS.padMemberNo(em.member_no) + '-' + String(now).slice(-4);
      em.status = 'left'; em.updated_at = now;
      if (netP > 0) {
        sObj.ledger.push({ tx_id: FS.uuid('TXEX'), client_uuid: 'EXIT_' + em.member_id + '_' + now, member_id: em.member_id, type: 'withdraw', amount: netP, account_type: body.account_type || 'cash', period: FS.curPeriod(), is_advance: 'no', note: nocNo + ' • চূড়ান্ত নিষ্পত্তি', collected_by: curUser.name, is_voided: 'no', created_by: uid, created_at: now, updated_at: now });
      }
      var nocObj = { noc_no: nocNo, member_id: em.member_id, member_name: em.name, member_no: FS.padMemberNo(em.member_no), principal: Number(body.principal || 0), dividend: Number(body.dividend || 0), loan_deduct: Number(body.loan_deduct || 0), fine_deduct: Number(body.fine_deduct || 0), net_payable: netP, account_type: body.account_type || 'cash', note: body.note || '', settled_by: curUser.name, settled_at: now };
      sObj.governance = sObj.governance || [];
      sObj.governance.push({ gov_id: FS.uuid('EX'), kind: 'exit_settlement', ref_no: nocNo, title: em.name + ' — চূড়ান্ত নিষ্পত্তি', record_date: new Date().toISOString().slice(0, 10), status: 'সম্পন্ন', meta_json: JSON.stringify(nocObj), created_by: curUser.name, created_at: now, updated_at: now });
      saveLocalDB(db);
      return { ok: true, noc: nocObj, message: 'বিদায় নিষ্পত্তি সম্পন্ন ও ডিজিটাল NOC প্রস্তুত ✓' };
    }

    if (action === 'maker_checker_submit') {
      var mcSubP = resolveLocalPerms(myMem);
      if (!mcSubP.can_collect && !mcSubP.can_manage_loans) return { ok: false, error: 'অনুমতি নেই' };
      var mcAmtS = Math.max(0, Number(body.amount || 0));
      if (mcAmtS <= 0) return { ok: false, error: 'সঠিক অঙ্ক দিন' };
      sObj.governance = sObj.governance || [];
      var mcGid = FS.uuid('MC');
      sObj.governance.push({
        gov_id: mcGid, kind: 'maker_checker', ref_no: 'MC-' + String(now).slice(-5),
        title: (body.action_kind || 'লেনদেন') + ' — ৳' + Math.round(mcAmtS),
        record_date: new Date(now).toISOString().slice(0, 10), status: 'pending',
        meta_json: JSON.stringify({ action_kind: body.action_kind || 'ledger_add', amount: Math.round(mcAmtS), account_type: body.account_type || 'cash', payload: body.payload || {}, maker_id: uid, maker_name: curUser.name, checker_id: '', checker_name: '', admin_note: '', executed_ref: '' }),
        created_by: curUser.name, created_at: now, updated_at: now
      });
      saveLocalDB(db);
      return { ok: true, pending_approval: true, gov_id: mcGid, message: '২য় অনুমোদনের জন্য পাঠানো হয়েছে ✓' };
    }

    if (action === 'maker_checker_review') {
      if (!isAdmin) return { ok: false, error: 'শুধু Owner বা Admin অনুমোদন করতে পারবেন' };
      var mcRec = (sObj.governance || []).find(function(x) { return x.gov_id === body.gov_id && x.kind === 'maker_checker'; });
      if (!mcRec) return { ok: false, error: 'অনুমোদন অনুরোধ পাওয়া যায়নি' };
      if (mcRec.status !== 'pending') return { ok: false, error: 'ইতিমধ্যেই প্রসেস করা হয়েছে' };
      var mcM = FS.safeJson(mcRec.meta_json, {});
      if (mcM.maker_id === uid) return { ok: false, error: 'নিজের পাঠানো এন্ট্রি নিজে অনুমোদন করা যাবে না' };
      mcM.checker_id = uid; mcM.checker_name = curUser.name; mcM.admin_note = String(body.admin_note || '');
      if (body.decision === 'reject') {
        mcRec.status = 'rejected'; mcRec.meta_json = JSON.stringify(mcM); mcRec.updated_at = now;
        saveLocalDB(db);
        return { ok: true, status: 'rejected', message: 'অনুরোধ বাতিল করা হয়েছে।' };
      }
      var mp = Object.assign({}, mcM.payload || {}, { user_id: uid, somity_id: targetSomityId, _mc_approved: true });
      var execRefL = '';
      if (mcM.action_kind === 'loan_advanced_create') {
        var lr2 = localDispatch('loan_advanced_create', mp);
        if (!lr2 || !lr2.ok) return lr2 || { ok: false, error: 'ঋণ বিতরণ ব্যর্থ' };
        execRefL = lr2.loan_id || '';
        db = getLocalDB(); sObj = db.somities[targetSomityId];
        mcRec = (sObj.governance || []).find(function(x) { return x.gov_id === body.gov_id; });
      } else if (mcM.action_kind === 'asset_save') {
        var ar2 = localDispatch('asset_save', mp);
        if (!ar2 || !ar2.ok) return ar2 || { ok: false, error: 'বিনিয়োগ সেভ ব্যর্থ' };
        execRefL = ar2.asset_id || '';
        db = getLocalDB(); sObj = db.somities[targetSomityId];
        mcRec = (sObj.governance || []).find(function(x) { return x.gov_id === body.gov_id; });
      } else {
        execRefL = FS.uuid('TX_MC');
        sObj.ledger.push({
          tx_id: execRefL, client_uuid: 'MC_' + body.gov_id, member_id: String(mp.member_id || ''),
          type: String(mp.type || 'office_expense'), amount: Math.max(0, Number(mp.amount || mcM.amount || 0)),
          account_type: ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(mp.account_type || 'cash')) !== -1 ? String(mp.account_type || 'cash') : 'cash',
          period: FS.normalizePeriod(mp.period || FS.curPeriod()), is_advance: 'no',
          note: '[২য় অনুমোদিত] ' + String(mp.note || ''), collected_by: mcM.maker_name || curUser.name,
          is_voided: 'no', created_by: uid, created_at: now, updated_at: now
        });
        if (mp.account_type === 'bank' && mp.bank_id) {
          sObj.bank_txns = sObj.bank_txns || [];
          var isOutMcL = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'invest_loss', 'asset_invest', 'welfare_out', 'dividend_cash'].indexOf(String(mp.type || 'office_expense')) !== -1;
          sObj.bank_txns.push({
            btx_id: FS.uuid('BTX'), bank_id: String(mp.bank_id), to_bank_id: '',
            tx_type: isOutMcL ? 'direct_withdraw' : 'direct_deposit',
            amount: Math.max(0, Number(mp.amount || mcM.amount || 0)),
            tx_date: new Date(now).toISOString().slice(0, 10),
            note: '[২য় অনুমোদিত] ' + String(mp.note || ''), ref_id: execRefL,
            created_by: curUser.name, created_at: now
          });
        }
      }
      mcM.executed_ref = execRefL;
      mcRec.status = 'approved'; mcRec.meta_json = JSON.stringify(mcM); mcRec.updated_at = now;
      saveLocalDB(db);
      return { ok: true, status: 'approved', executed_ref: execRefL, message: '২য় অনুমোদন সম্পন্ন ও লেনদেন যুক্ত হয়েছে ✓' };
    }

    if (action === 'doc_vault_save') {
      if (!isAdmin) return { ok: false, error: 'শুধু Owner বা Admin দলিল যুক্ত করতে পারবেন' };
      var dTitle = String(body.title || '').trim();
      if (dTitle.length < 2) return { ok: false, error: 'দলিলের শিরোনাম দিন' };
      var dUrl = String(body.doc_url || '').trim();
      if (dUrl && dUrl.indexOf('https://') !== 0 && dUrl.indexOf('http://') !== 0) {
        return { ok: false, error: 'ড্রাইভ বা PDF লিংক https:// দিয়ে শুরু হতে হবে' };
      }
      sObj.governance = sObj.governance || [];
      var dGid = FS.uuid('DOC');
      sObj.governance.push({
        gov_id: dGid, kind: 'doc_vault', ref_no: String(body.ref_no || ('DOC-' + String(now).slice(-4))),
        title: dTitle, record_date: String(body.doc_date || new Date(now).toISOString().slice(0, 10)),
        status: 'active',
        meta_json: JSON.stringify({
          category: String(body.category || 'জমির দলিল'), doc_url: dUrl,
          image_url: String(body.image_url || '').slice(0, 44000), note: String(body.note || ''),
          visibility: body.visibility === 'committee' ? 'committee' : 'members'
        }),
        created_by: curUser.name, created_at: now, updated_at: now
      });
      saveLocalDB(db);
      return { ok: true, gov_id: dGid, message: 'দলিল নিরাপদে ভল্টে সংরক্ষিত হয়েছে ✓' };
    }

    if (action === 'doc_vault_delete') {
      if (!isAdmin) return { ok: false, error: 'শুধু Owner বা Admin মুছতে পারবেন' };
      var dRec = (sObj.governance || []).find(function(x) { return x.gov_id === body.gov_id && x.kind === 'doc_vault'; });
      if (!dRec) return { ok: false, error: 'ডকুমেন্ট পাওয়া যায়নি' };
      dRec.status = 'deleted'; dRec.updated_at = now;
      saveLocalDB(db);
      return { ok: true, message: 'ডকুমেন্ট মুছে ফেলা হয়েছে ✓' };
    }

    if (action === 'fiscal_year_close') {
      if (!isOwner) return { ok: false, error: 'শুধু প্রতিষ্ঠাতা (Owner) অর্থবছর লক করতে পারবেন' };
      var fy = String(body.fiscal_year || '').replace(/[^0-9]/g, '').slice(0, 4);
      if (fy.length !== 4) return { ok: false, error: 'সঠিক ৪ ডিজিটের অর্থবছর দিন' };
      sObj.settings.locked_years = Array.isArray(sObj.settings.locked_years) ? sObj.settings.locked_years : [];
      var unlk = !!body.unlock;
      if (unlk) sObj.settings.locked_years = sObj.settings.locked_years.filter(function(y) { return y !== fy; });
      else if (sObj.settings.locked_years.indexOf(fy) === -1) sObj.settings.locked_years.push(fy);
      sObj.governance = sObj.governance || [];
      var archSum = null;
      if (!unlk) {
        var yrLed = (sObj.ledger || []).filter(function(tx) {
          return String(tx.is_voided) !== 'yes' && FS.normalizePeriod(tx.period).slice(0, 4) === fy;
        });
        var sIn = 0, wOut = 0, iTot = 0, eTot = 0, lOut = 0, lIn = 0;
        yrLed.forEach(function(tx) {
          var a = Number(tx.amount || 0);
          var t = String(tx.type || '');
          if (t === 'installment' || t === 'deposit' || t === 'onetime_capital' || t === 'dividend_reinvest') sIn += a;
          else if (t === 'withdraw') wOut += a;
          else if (t === 'fine' || t === 'office_income' || t === 'invest_profit' || t === 'welfare_in') iTot += a;
          else if (t === 'office_expense' || t === 'invest_loss' || t === 'dividend' || t === 'dividend_cash' || t === 'welfare_out') eTot += a;
          else if (t === 'loan_disburse') lOut += a;
          else if (t === 'loan_repay') lIn += a;
        });
        archSum = {
          fiscal_year: fy, entry_count: yrLed.length, savings_in: Math.round(sIn),
          withdraw_out: Math.round(wOut), income_total: Math.round(iTot), expense_total: Math.round(eTot),
          loan_disbursed: Math.round(lOut), loan_repaid: Math.round(lIn),
          closing_balance: Number(body.closing_balance || 0), archived_at: now
        };
      }
      sObj.governance.push({
        gov_id: FS.uuid('FY'), kind: 'fiscal_close', ref_no: fy,
        title: 'অর্থবছর ' + fy + (unlk ? ' আনলক' : ' ক্লোজ ও আর্কাইভ'),
        record_date: new Date(now).toISOString().slice(0, 10), status: unlk ? 'আনলক' : 'আর্কাইভড ও লকড',
        meta_json: JSON.stringify({ fiscal_year: fy, closing_balance: Number(body.closing_balance || 0), unlock: unlk, archive_summary: archSum, archive_file_id: unlk ? '' : ('LOCAL_ARCH_' + fy) }),
        created_by: curUser.name, created_at: now, updated_at: now
      });
      saveLocalDB(db);
      return { ok: true, locked_years: sObj.settings.locked_years, archive_summary: archSum, message: 'অর্থবছর ' + fy + (unlk ? ' আনলক হয়েছে' : ' ক্লোজ, আর্কাইভ ও লক হয়েছে ✓') };
    }

    if (action === 'ledger_edit_safe') {
      if (!isAdmin) return { ok: false, error: 'অনুমতি নেই' };
      var eTx = (sObj.ledger || []).find(function(x) { return x.tx_id === body.tx_id; });
      if (!eTx) return { ok: false, error: 'লেনদেন পাওয়া যায়নি' };
      var lYrs = (sObj.settings && Array.isArray(sObj.settings.locked_years)) ? sObj.settings.locked_years : [];
      var oPer = FS.normalizePeriod(eTx.period || '');
      var nPer = body.period ? FS.normalizePeriod(body.period) : oPer;
      if (lYrs.indexOf(oPer.slice(0, 4)) !== -1 || lYrs.indexOf(nPer.slice(0, 4)) !== -1) {
        return { ok: false, error: 'এই অর্থবছরটি লক করা আছে — কোনো পরিবর্তন করা যাবে না।' };
      }
      var nAmt = body.amount !== undefined ? Number(body.amount) : Number(eTx.amount);
      if (nAmt <= 0) return { ok: false, error: 'অঙ্ক শূন্যের বেশি হতে হবে' };
      var nAcc = body.account_type || eTx.account_type;
      var nVoid = body.is_voided !== undefined ? (body.is_voided ? 'yes' : 'no') : eTx.is_voided;
      // Negative balance guard simulation
      var simW = { cash: Math.max(0, Number(sObj.settings.opening_cash || 0)), bkash: 0, nagad: 0, bank: 0 };
      (sObj.ledger || []).forEach(function(tx) {
        var vFlag = tx.tx_id === eTx.tx_id ? nVoid : tx.is_voided;
        if (String(vFlag) === 'yes') return;
        var aKey = simW.hasOwnProperty(tx.tx_id === eTx.tx_id ? nAcc : tx.account_type) ? (tx.tx_id === eTx.tx_id ? nAcc : tx.account_type) : 'cash';
        var vNum = tx.tx_id === eTx.tx_id ? nAmt : Number(tx.amount || 0);
        if (['installment', 'deposit', 'onetime_capital', 'fine', 'office_income', 'loan_repay', 'loan_taken', 'transfer_in', 'asset_return', 'invest_profit', 'welfare_in'].indexOf(tx.type) !== -1) simW[aKey] += vNum;
        else if (['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss', 'welfare_out', 'dividend_cash'].indexOf(tx.type) !== -1) simW[aKey] -= vNum;
      });
      if (!body.force_allow_negative) {
        var negK = ['cash', 'bkash', 'nagad', 'bank'].filter(function(k) { return simW[k] < 0; });
        if (negK.length > 0) {
          return { ok: false, negative_guard: true, error: 'নেগেটিভ ব্যালেন্স গার্ড: ' + negK.join(', ') + ' ঋণাত্মক (' + simW[negK[0]] + ') হয়ে যাবে! পরিবর্তন বাতিল করা হয়েছে।' };
        }
      }
      eTx.amount = nAmt; eTx.account_type = nAcc; eTx.period = nPer;
      if (body.note !== undefined) eTx.note = String(body.note).slice(0, 200);
      eTx.is_voided = nVoid; eTx.updated_at = now;
      pushLocalAudit(sObj, curUser, 'LEDGER_EDIT_SAFE', eTx.tx_id, { amount: nAmt, account: nAcc, voided: nVoid, reason: body.reason || '' });
      saveLocalDB(db);
      return { ok: true, wallets: simW, message: 'এন্ট্রি নিরাপদে সংশোধন ও ব্যালেন্স যাচাই সম্পন্ন ✓' };
    }

    if (action === 'fraud_scan') {
      if (['owner', 'admin', 'auditor'].indexOf(myMem.role) === -1) return { ok: false, error: 'অনুমতি নেই' };
      var lList = sObj.ledger || [];
      var prList = sObj.payment_requests || [];
      var fAlerts = [];
      var vCnt = lList.filter(function(x) { return String(x.is_voided) === 'yes'; }).length;
      if (vCnt >= 3 && lList.length > 0 && (vCnt / lList.length) > 0.2) {
        fAlerts.push({ severity: 'high', code: 'HIGH_VOID_RATE', title: 'অস্বাভাবিক বেশি বাতিল (Void) এন্ট্রি', detail: vCnt + 'টি লেনদেন বাতিল করা হয়েছে।' });
      }
      var trxMap = {};
      prList.forEach(function(pr) {
        var t = String(pr.trx_id || '').trim().toUpperCase();
        if (t.length >= 4) {
          if (trxMap[t]) fAlerts.push({ severity: 'high', code: 'DUP_TRX_ID', title: 'ডুপ্লিকেট TrxID', detail: 'TrxID ' + t + ' একাধিকবার ব্যবহৃত হয়েছে।' });
          trxMap[t] = true;
        }
      });
      return { ok: true, scanned_tx: lList.length, scanned_payreqs: prList.length, alerts: fAlerts, clean: fAlerts.length === 0, scanned_at: now };
    }

    if (action === 'chat_pull') {
      var sinceC = Number(body.since_ts || 0);
      var safeSinceC = sinceC > 0 ? Math.max(0, sinceC - 3000) : 0;
      var filteredChat = (sObj.chat || []).filter(function(cm) {
        if (safeSinceC > 0 && Number(cm.updated_at || cm.created_at || 0) <= safeSinceC) return false;
        var chN = String(cm.channel || 'general');
        var isComm = ['owner', 'admin', 'cashier', 'auditor'].indexOf(myMem.role) !== -1 || resolveLocalPerms(myMem).can_view_audit;
        if (chN === 'admin_room' && !isComm) return false;
        if (chN.indexOf('dm::') === 0 || chN.indexOf('dm_') === 0) {
          var pts = chN.indexOf('dm::') === 0 ? chN.split('::') : [];
          var inP = pts.length === 3 ? (pts[1] === uid || pts[2] === uid) : (chN.indexOf(uid) !== -1);
          if (!inP && cm.sender_id !== uid) return false;
        }
        return true;
      });
      return { ok: true, server_ts: now, chat: filteredChat, is_delta: sinceC > 0 };
    }

    if (action === 'sync_pull') {
      var pReqs = db.join_requests.filter(function(r) { return r.somity_id === targetSomityId && r.status === 'pending'; });
      var mpL = resolveLocalPerms(myMem);
      var isCommL = ['owner', 'admin', 'cashier', 'auditor'].indexOf(myMem.role) !== -1 || mpL.can_view_audit;
      var isStaffViewL = ['owner', 'admin', 'cashier', 'officer', 'auditor'].indexOf(myMem.role) !== -1 || mpL.can_collect || mpL.can_manage_loans || mpL.can_view_audit;
      var canSeeAllKycL = ['owner', 'admin', 'auditor'].indexOf(myMem.role) !== -1 || mpL.can_approve_members || mpL.can_view_audit;

      var loanSumL = { active_count: 0, total_receivable: 0, total_payable: 0 };
      (sObj.loans || []).forEach(function(ln) {
        if (ln.status !== 'active') return;
        var lm = {}; try { lm = JSON.parse(ln.meta_json || '{}'); } catch (e) {}
        var totDue = Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100);
        var rem = Math.max(0, totDue - Number(ln.paid_amount || 0));
        if (lm.direction === 'taken') loanSumL.total_payable += rem;
        else { loanSumL.active_count++; loanSumL.total_receivable += rem; }
      });
      loanSumL.total_receivable = Math.round(loanSumL.total_receivable);
      loanSumL.total_payable = Math.round(loanSumL.total_payable);

      var curPerL = FS.curPeriod();
      var perPaidL = {};
      (sObj.ledger || []).forEach(function(tx) {
        if (String(tx.is_voided) === 'yes') return;
        if ((tx.type === 'installment' || tx.type === 'deposit') && tx.member_id && FS.normalizePeriod(tx.period) === curPerL) {
          perPaidL[tx.member_id] = (perPaidL[tx.member_id] || 0) + (Number(tx.amount) || 0);
        }
      });
      var instL = Number((sObj.settings || {}).installment_amount || 500);
      var pCntL = 0, uCntL = 0, shCntL = 0;
      (sObj.members || []).forEach(function(m) {
        if (m.status !== 'active') return;
        var sh = (m.shares !== undefined && m.shares !== '') ? Math.max(0, Number(m.shares)) : 1;
        if (sh === 0) return;
        shCntL++;
        var mc = {}; try { mc = JSON.parse(m.config_json || '{}'); } catch (e) {}
        var req = (mc.monthly_rate && Number(mc.monthly_rate) > 0) ? Number(mc.monthly_rate) : (sh * instL);
        if ((perPaidL[m.member_id] || 0) >= req) pCntL++;
        else uCntL++;
      });
      var pubPerStatsL = { period: curPerL, paid_count: pCntL, unpaid_count: uCntL, shareholder_count: shCntL };

      var safeMembers = canSeeAllKycL
        ? sObj.members
        : (sObj.members || []).map(function(m) {
            if (m.user_id === uid) return m;
            return Object.assign({}, m, { kyc_json: '{}', nominee_json: '{}', perms_json: '{}', config_json: '{}' });
          });
      var ORG_PUB_L = {
        office_income: true, office_expense: true,
        asset_invest: true, asset_return: true,
        invest_profit: true, invest_loss: true,
        loan_taken: true, loan_taken_repay: true,
        transfer_in: true, transfer_out: true,
        welfare_out: true
      };
      var safeLedger = isStaffViewL
        ? sObj.ledger
        : (sObj.ledger || []).map(function(tx) {
            if (ORG_PUB_L[tx.type] || tx.member_id === myMem.member_id) return tx;
            return Object.assign({}, tx, { member_id: '__OTHER_MEMBER__', note: '', collected_by: '', created_by: '' });
          });
      var safeLoans = (mpL.can_manage_loans || mpL.can_view_audit || mpL.can_collect)
        ? sObj.loans
        : (sObj.loans || []).filter(function(ln) { return ln.member_id === myMem.member_id; });

      return {
        ok: true, server_ts: now, role: myMem.role, my_perms: mpL, app_config: db.app_config,
        somity_meta: Object.assign({ somity_notice: '', suspend_reason: '', max_members: 0, expiry_date: '', last_backup_at: 0 }, sObj.admin_meta || {}),
        settings: sObj.settings, policies: sObj.policies, policy_acks: sObj.policy_acks,
        accounts_summary: sObj.accounts_summary || [],
        loan_summary: loanSumL,
        public_period_stats: pubPerStatsL,
        members: safeMembers, ledger: safeLedger, loans: safeLoans,
        schemes: sObj.schemes,
        chat: (sObj.chat || []).filter(function(cm) {
          var chN = String(cm.channel || 'general');
          if (chN === 'admin_room' && !isCommL) return false;
          if (chN.indexOf('dm::') === 0 || chN.indexOf('dm_') === 0) {
            var pts = chN.indexOf('dm::') === 0 ? chN.split('::') : [];
            var inP = pts.length === 3 ? (pts[1] === uid || pts[2] === uid) : (chN.indexOf(uid) !== -1);
            if (!inP && cm.sender_id !== uid) return false;
          }
          return true;
        }),
        audit: mpL.can_view_audit ? sObj.audit : [],
        payment_channels: sObj.payment_channels || [],
        payment_requests: mpL.can_collect
          ? (sObj.payment_requests || [])
          : (sObj.payment_requests || []).filter(function(pr) { return pr.user_id === uid; }),
        bank_requests: mpL.can_collect
          ? (sObj.bank_requests || [])
          : (sObj.bank_requests || []).filter(function(br) { return br.member_id === myMem.member_id; }),
        bank_accounts: isCommL ? (sObj.bank_accounts || []) : [],
        bank_txns: isCommL ? (sObj.bank_txns || []) : [],
        assets: sObj.assets || [],
        governance: isCommL ? (sObj.governance || []) : (sObj.governance || []).filter(function(g) {
          if (g.kind === 'meeting') return g.status !== 'খসড়া';
          if (g.kind === 'doc_vault' && g.status !== 'deleted') {
            var gm = FS.safeJson(g.meta_json, {});
            return gm.visibility !== 'committee';
          }
          return false;
        }),
        join_requests: mpL.can_approve_members ? pReqs : [],
        pending_invites: listLocalPendingInvites(db, uid),
        is_delta: (Number(body.since_ts || 0) > 0 && !(Number((sObj.settings || {}).restore_epoch || 0) > Number(body.restore_epoch || 0)))
      };
    }

    if (action === 'sync_push') {
      var ops = Array.isArray(body.ops) ? body.ops : [];
      var applied = [];
      var myP = resolveLocalPerms(myMem);
      var isStaff = !!myP.can_collect;
      var isCashierPlus = !!myP.can_manage_loans;
      var ledgerTouched = false;

      ops.forEach(function(op, idx) {
        var uuid = String(op.client_uuid || '');
        var kind = String(op.kind || '');
        var p = op.payload || {};

        if (kind === 'ledger_add') {
          if (!isStaff) return;
          var amt = Number(p.amount || 0);
          if (amt <= 0) { applied.push(uuid); return; }
          var lYrs = (sObj.settings && Array.isArray(sObj.settings.locked_years)) ? sObj.settings.locked_years : [];
          if (lYrs.indexOf(FS.normalizePeriod(p.period || FS.curPeriod()).slice(0, 4)) !== -1) { applied.push(uuid); return; }
          if (!sObj.ledger.some(function(x) { return x.client_uuid === uuid; })) {
            var acc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(p.account_type) !== -1 ? p.account_type : 'cash';
            var newTxIdL = FS.uuid('TX') + '_' + idx;
            var txTypeL = String(p.type || 'installment');
            var mcLimLocal = Math.max(0, Number((sObj.settings && sObj.settings.maker_checker_limit) || 0));
            if (!p._mc_approved && !isOwner && mcLimLocal > 0 && amt >= mcLimLocal && ['office_expense', 'withdraw', 'welfare_out'].indexOf(txTypeL) !== -1) {
              sObj.governance = sObj.governance || [];
              var mcIdL = FS.uuid('MC');
              sObj.governance.push({
                gov_id: mcIdL, kind: 'maker_checker', ref_no: 'MC-' + String(now).slice(-5),
                title: (FS.TX_TYPE_LABELS[txTypeL] || txTypeL) + ' — ৳' + Math.round(amt),
                record_date: new Date(now).toISOString().slice(0, 10), status: 'pending',
                meta_json: JSON.stringify({ action_kind: 'ledger_add', amount: Math.round(amt), account_type: acc, payload: p, maker_id: uid, maker_name: curUser.name, checker_id: '', checker_name: '', admin_note: '', executed_ref: '' }),
                created_by: curUser.name, created_at: now, updated_at: now
              });
              applied.push(uuid);
              return;
            }
            sObj.ledger.push({
              tx_id: newTxIdL,
              client_uuid: uuid,
              member_id: String(p.member_id || ''),
              type: txTypeL,
              amount: amt,
              account_type: acc,
              period: FS.normalizePeriod(p.period || FS.curPeriod()),
              is_advance: p.is_advance ? 'yes' : 'no',
              note: String(p.note || '').slice(0, 200),
              collected_by: String(p.collected_by || curUser.name),
              is_voided: 'no',
              created_by: uid,
              created_at: now,
              updated_at: now
            });
            if (acc === 'bank' && p.bank_id) {
              sObj.bank_txns = sObj.bank_txns || [];
              var isOutBkL = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'invest_loss', 'asset_invest'].indexOf(txTypeL) !== -1;
              sObj.bank_txns.push({
                btx_id: FS.uuid('BTX'),
                bank_id: String(p.bank_id),
                to_bank_id: '',
                tx_type: isOutBkL ? 'direct_withdraw' : 'direct_deposit',
                amount: amt,
                tx_date: new Date(now).toISOString().slice(0, 10),
                note: String(p.note || txTypeL).slice(0, 160),
                ref_id: newTxIdL,
                created_by: curUser.name,
                created_at: now
              });
            }
            ledgerTouched = true;
          }
          applied.push(uuid);
        } else if (kind === 'ledger_void') {
          if (!isAdmin) return;
          var targetTx = sObj.ledger.find(function(x) { return x.tx_id === p.tx_id; });
          if (targetTx && String(targetTx.is_voided) !== 'yes') {
            targetTx.is_voided = 'yes';
            targetTx.updated_at = now;
            var matchBtx = (sObj.bank_txns || []).find(function(bt) { return bt.ref_id === targetTx.tx_id; });
            if (matchBtx) {
              sObj.bank_txns.push({
                btx_id: FS.uuid('BTX'),
                bank_id: matchBtx.bank_id,
                to_bank_id: '',
                tx_type: matchBtx.tx_type === 'direct_deposit' ? 'direct_withdraw' : 'direct_deposit',
                amount: Number(matchBtx.amount || 0),
                tx_date: new Date(now).toISOString().slice(0, 10),
                note: 'বাতিল (Void): ' + targetTx.tx_id,
                ref_id: 'REV_' + targetTx.tx_id,
                created_by: curUser.name,
                created_at: now
              });
            }
            pushLocalAudit(sObj, curUser, 'LEDGER_VOID', p.tx_id, { reason: p.reason || '', amount: targetTx.amount });
            ledgerTouched = true;
          }
          applied.push(uuid);
        } else if (kind === 'loan_create') {
          if (!isCashierPlus) return;
          if (!sObj.loans.some(function(x) { return x.client_uuid === uuid; })) {
            sObj.loans.push({
              loan_id: FS.uuid('LN') + '_' + idx,
              client_uuid: uuid,
              member_id: String(p.member_id || ''),
              principal: Number(p.principal || 0),
              profit_rate: Number(p.profit_rate || 0),
              emi_count: Math.max(1, Number(p.emi_count || 12)),
              paid_amount: 0,
              status: 'active',
              due_day: Math.max(1, Math.min(28, Number(p.due_day || 10))),
              disbursed_at: now,
              updated_at: now
            });
            pushLocalAudit(sObj, curUser, 'LOAN_CREATE', p.member_id, { principal: Number(p.principal || 0) });
          }
          applied.push(uuid);
        } else if (kind === 'loan_repay') {
          if (!isStaff) return;
          var ln = sObj.loans.find(function(x) { return x.loan_id === p.loan_id; });
          if (ln) {
            ln.paid_amount = Number(ln.paid_amount || 0) + Number(p.amount || 0);
            var totDue = Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100);
            if (ln.paid_amount >= totDue) ln.status = 'closed';
            ln.updated_at = now;
          }
          applied.push(uuid);
        } else if (kind === 'dividend_distribute') {
          if (!isAdmin) return;
          var perShare = Number(p.per_share_amount || 0);
          if (perShare > 0) {
            var activeM = (sObj.members || []).filter(function(m) { return m.status === 'active'; });
            activeM.forEach(function(m, mIdx) {
              var shCnt = Math.max(0.0001, Number(m.shares || 1));
              var divUuid = uuid + '_' + m.member_id;
              if (m.shares !== undefined && m.shares !== '' && Number(m.shares) === 0) return;
              var mModesL = (p.member_modes && typeof p.member_modes === 'object') ? p.member_modes : {};
              var mModeL = String(mModesL[m.member_id] || p.mode || 'ledger');
              var divTypeL = mModeL === 'reinvest' ? 'dividend_reinvest' : (mModeL === 'cash' ? 'dividend_cash' : 'dividend');
              var divAccL = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(p.account_type || 'cash')) !== -1 ? String(p.account_type || 'cash') : 'cash';
              if (!sObj.ledger.some(function(x) { return x.client_uuid === divUuid; })) {
                sObj.ledger.push({
                  tx_id: FS.uuid('DIV') + '_' + mIdx,
                  client_uuid: divUuid,
                  member_id: m.member_id,
                  type: divTypeL,
                  amount: Math.round(perShare * shCnt),
                  account_type: divAccL,
                  period: FS.normalizePeriod(p.period || FS.curPeriod()),
                  is_advance: 'no',
                  note: mModeL === 'reinvest' ? 'লভ্যাংশ → মূলধনে যোগ' : (mModeL === 'cash' ? 'লভ্যাংশ নগদ উত্তোলন' : 'বার্ষিক শেয়ার লভ্যাংশ'),
                  collected_by: curUser.name,
                  is_voided: 'no',
                  created_by: uid,
                  created_at: now + mIdx,
                  updated_at: now + mIdx
                });
              }
            });
            pushLocalAudit(sObj, curUser, 'DIVIDEND_DISTRIBUTE', p.period || FS.curPeriod(), { per_share: perShare, members: activeM.length });
            ledgerTouched = true;
          }
          applied.push(uuid);
        } else if (kind === 'scheme_upsert') {
          if (!isStaff) return;
          sObj.schemes.push({
            item_id: String(p.item_id || (FS.uuid('SC') + '_' + idx)),
            kind: String(p.kind || 'dps'),
            title: String(p.title || ''),
            member_id: String(p.member_id || ''),
            amount: Number(p.amount || 0),
            meta_json: JSON.stringify(p.meta || {}),
            status: String(p.status || 'active'),
            created_at: now,
            updated_at: now
          });
          if (p.kind === 'officer_handover') {
            pushLocalAudit(sObj, curUser, 'OFFICER_HANDOVER', p.member_id || curUser.name, { amount: Number(p.amount || 0), title: p.title || '' });
          }
          applied.push(uuid);
        } else if (kind === 'chat_send') {
          var ch = String(p.channel || 'general');
          if (ch === 'announcements' && !myP.can_post_notice) return;
          if (ch === 'admin_room' && !myP.can_view_audit && !isCashierPlus) return;
          var dmTarget = '';
          if (ch.indexOf('dm::') === 0 || ch.indexOf('dm_') === 0) {
            var dp = ch.indexOf('dm::') === 0 ? ch.split('::') : [];
            if (dp.length !== 3 || !dp[1] || !dp[2] || dp[1] === dp[2]) { applied.push(uuid); return; }
            if (dp[1] !== uid && dp[2] !== uid) { applied.push(uuid); return; }
            dmTarget = dp[1] === uid ? dp[2] : dp[1];
            if (p.dm_to_id && p.dm_to_id === uid) { applied.push(uuid); return; }
          }
          if (!sObj.chat.some(function(x) { return x.client_uuid === uuid; })) {
            var cMeta = { reactions: {} };
            if (p.media_type && p.media_url) { cMeta.media_type = p.media_type; cMeta.media_url = String(p.media_url).slice(0, 44000); }
            if (dmTarget) { cMeta.dm_to_id = dmTarget; cMeta.dm_to_name = p.dm_to_name || ''; }
            if (p.encrypted) cMeta.encrypted = true;
            sObj.chat.push({
              msg_id: FS.uuid('MSG') + '_' + idx,
              client_uuid: uuid,
              channel: ch,
              sender_id: uid,
              sender_name: curUser.name,
              text: String(p.text || '').slice(0, 2400),
              reply_to: String(p.reply_to || ''),
              poll_json: p.poll ? JSON.stringify(p.poll) : '',
              is_pinned: p.is_pinned ? 'yes' : 'no',
              meta_json: JSON.stringify(cMeta),
              created_at: now + idx,
              updated_at: now + idx
            });
          }
          applied.push(uuid);
        } else if (kind === 'chat_react') {
          var rm = (sObj.chat || []).find(function(x) { return x.msg_id === p.msg_id; });
          if (rm) {
            var rMeta = {};
            try { rMeta = JSON.parse(rm.meta_json || '{}'); } catch (e) {}
            rMeta.reactions = rMeta.reactions || {};
            var emo = String(p.emoji || '👍').slice(0, 8);
            var arr = Array.isArray(rMeta.reactions[emo]) ? rMeta.reactions[emo] : [];
            var pos = arr.indexOf(uid);
            if (pos === -1) arr.push(uid); else arr.splice(pos, 1);
            if (arr.length) rMeta.reactions[emo] = arr; else delete rMeta.reactions[emo];
            rm.meta_json = JSON.stringify(rMeta);
            rm.updated_at = now;
          }
          applied.push(uuid);
        } else if (kind === 'chat_pin') {
          if (!isAdmin) return;
          var pm = (sObj.chat || []).find(function(x) { return x.msg_id === p.msg_id; });
          if (pm) {
            pm.is_pinned = p.is_pinned ? 'yes' : 'no';
            pm.updated_at = now;
          }
          applied.push(uuid);
        } else if (kind === 'chat_unsend') {
          var um = (sObj.chat || []).find(function(x) { return x.msg_id === p.msg_id; });
          if (um) {
            var isDmU = String(um.channel || '').indexOf('dm::') === 0 || String(um.channel || '').indexOf('dm_') === 0;
            if (um.sender_id === uid || (!isDmU && isAdmin)) {
              var uMetaL = FS.safeJson(um.meta_json, {});
              delete uMetaL.media_type; delete uMetaL.media_url;
              uMetaL.deleted_for_all = true;
              uMetaL.deleted_by = curUser.name;
              uMetaL.deleted_at = now;
              um.text = '';
              um.poll_json = '';
              um.is_pinned = 'no';
              um.meta_json = JSON.stringify(uMetaL);
              um.updated_at = now;
            }
          }
          applied.push(uuid);
        } else if (kind === 'chat_edit') {
          var em = (sObj.chat || []).find(function(x) { return x.msg_id === p.msg_id; });
          if (em && em.sender_id === uid) {
            var eMetaL = FS.safeJson(em.meta_json, {});
            var nxtTxt = String(p.text || '').trim().slice(0, 2400);
            if (!eMetaL.deleted_for_all && nxtTxt && (now - Number(em.created_at || 0)) <= 900000) {
              eMetaL.edited_at = now;
              if (p.encrypted !== undefined) eMetaL.encrypted = !!p.encrypted;
              em.text = nxtTxt;
              em.meta_json = JSON.stringify(eMetaL);
              em.updated_at = now;
            }
          }
          applied.push(uuid);
        } else if (kind === 'poll_vote') {
          var vm = (sObj.chat || []).find(function(x) { return x.msg_id === p.msg_id; });
          if (vm && vm.poll_json) {
            try {
              var pollObj = JSON.parse(vm.poll_json);
              pollObj.votes = pollObj.votes || {};
              pollObj.votes[uid] = Number(p.option_index || 0);
              vm.poll_json = JSON.stringify(pollObj);
              vm.updated_at = now;
            } catch (e) {}
          }
          applied.push(uuid);
        }
      });

      if (ledgerTouched) {
        var w = { cash: 0, bkash: 0, nagad: 0, bank: 0 };
        (sObj.ledger || []).forEach(function(tx) {
          if (String(tx.is_voided) === 'yes') return;
          var a = w.hasOwnProperty(tx.account_type) ? tx.account_type : 'cash';
          var v = Number(tx.amount || 0);
          if (['installment', 'deposit', 'onetime_capital', 'fine', 'office_income', 'loan_repay', 'loan_taken', 'transfer_in', 'asset_return', 'invest_profit', 'welfare_in'].indexOf(tx.type) !== -1) w[a] += v;
          else if (['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss', 'welfare_out', 'dividend_cash'].indexOf(tx.type) !== -1) w[a] -= v;
        });
        sObj.accounts_summary = [
          { account_type: 'cash', balance: w.cash, updated_at: now },
          { account_type: 'bkash', balance: w.bkash, updated_at: now },
          { account_type: 'nagad', balance: w.nagad, updated_at: now },
          { account_type: 'bank', balance: w.bank, updated_at: now }
        ];
      }

      saveLocalDB(db);
      return { ok: true, applied_uuids: applied, server_ts: now };
    }

    if (action === 'backup_create') {
      if (!isOwner && !isLocalAppAdmin(curUser)) return { ok: false, error: 'শুধু সমিতি অ্যাডমিন (Owner) বা অ্যাপ অ্যাডমিন ব্যাকআপ নিতে পারবেন' };
      var bkKey = 'local_backups_' + targetSomityId;
      var list = FS.Store.getGlobal(bkKey, []);
      var d0 = new Date(now);
      var ymd = d0.toISOString().slice(0, 10).replace(/-/g, '');
      var slotH = String(Math.floor(d0.getHours() / 6) * 6).padStart(2, '0');
      var fName = 'bk_h' + slotH + '_' + ymd + '.json';
      var item = {
        file_id: FS.uuid('BK'), name: fName,
        slot_type: 'today_6h', slot_label: 'আজকের ৬-ঘণ্টা ব্যাকআপ',
        somity_id: targetSomityId, created_at: now,
        size: JSON.stringify(sObj).length, data: JSON.parse(JSON.stringify(sObj))
      };
      var filteredL = list.filter(function(b) { return b.name !== fName; });
      filteredL.unshift(item);
      FS.Store.setGlobal(bkKey, filteredL.slice(0, 10));
      sObj.admin_meta = sObj.admin_meta || {}; sObj.admin_meta.last_backup_at = now; saveLocalDB(db);
      return { ok: true, file_id: item.file_id, file_name: item.name, slot_type: item.slot_type, created_at: now, message: 'স্মার্ট ব্যাকআপ সংরক্ষিত হয়েছে (' + item.name + ') ✓' };
    }

    if (action === 'backup_list') {
      if (!isOwner && !isLocalAppAdmin(curUser)) return { ok: false, error: 'অনুমতি নেই' };
      var list2 = FS.Store.getGlobal('local_backups_' + targetSomityId, []);
      return {
        ok: true,
        backups: list2.map(function(b) {
          return { file_id: b.file_id, name: b.name, slot_type: b.slot_type || 'today_6h', slot_label: b.slot_label || 'স্মার্ট ব্যাকআপ', size: b.size, created_at: b.created_at };
        })
      };
    }

    if (action === 'backup_restore_request') {
      var isSaBk = isLocalAppAdmin(curUser);
      if (!isSaBk && !isOwner) return { ok: false, error: 'শুধু সমিতি অ্যাডমিন (Owner) রিস্টোর আবেদন করতে পারবেন' };
      if (!body.file_id) return { ok: false, error: 'একটি ব্যাকআপ স্লট নির্বাচন করুন' };
      if (db.restore_requests.some(function(r) { return r.somity_id === targetSomityId && r.status === 'pending'; })) {
        return { ok: false, error: 'একটি রিস্টোর আবেদন ইতিমধ্যেই পেন্ডিং আছে।' };
      }
      var bListR = FS.Store.getGlobal('local_backups_' + targetSomityId, []);
      var fMeta = bListR.find(function(b) { return b.file_id === body.file_id; });
      var reqObj = {
        req_id: FS.uuid('BRQ'), somity_id: targetSomityId, somity_name: sObj.settings.name,
        requester_id: uid, requester_name: curUser.name, requester_phone: curUser.phone,
        file_id: body.file_id, file_name: fMeta ? fMeta.name : String(body.file_name || 'backup.json'),
        reason: String(body.reason || 'ডাটা পুনরুদ্ধার').slice(0, 240),
        status: 'pending', admin_note: '', reviewed_by: '', created_at: now, updated_at: now
      };
      db.restore_requests.push(reqObj);
      if (!isSaBk) pushLocalAdminPing(db, 'app_admin', reqObj.req_id, 'restore_req', uid, reqObj.somity_id, reqObj.somity_name);
      saveLocalDB(db);
      if (isSaBk) {
        return localDispatch('admin_restore_review', Object.assign({}, body, { req_id: reqObj.req_id, decision: 'approve', admin_note: 'Super Admin সরাসরি অনুমোদিত' }));
      }
      return { ok: true, req_id: reqObj.req_id, status: 'pending', message: 'রিস্টোর আবেদন অ্যাপ অ্যাডমিনের কাছে পাঠানো হয়েছে ✓' };
    }

    if (action === 'backup_restore_status') {
      if (!isOwner && !isLocalAppAdmin(curUser)) return { ok: false, error: 'অনুমতি নেই' };
      var latestRr = null;
      for (var ri = db.restore_requests.length - 1; ri >= 0; ri--) {
        if (db.restore_requests[ri].somity_id === targetSomityId) { latestRr = db.restore_requests[ri]; break; }
      }
      return { ok: true, restore_request: latestRr };
    }

    if (action === 'backup_restore') {
      if (!isLocalAppAdmin(curUser)) return { ok: false, error: 'সরাসরি রিস্টোর শুধু অ্যাপ অ্যাডমিন করতে পারবেন। সমিতি অ্যাডমিন রিস্টোর আবেদন পাঠান।', code: 'FORBIDDEN' };
      var bkKey3 = 'local_backups_' + targetSomityId;
      var curList3 = FS.Store.getGlobal(bkKey3, []);
      curList3.unshift({
        file_id: FS.uuid('SAFE'),
        name: 'pre_restore_safety_' + new Date(now).toISOString().slice(0, 10) + '.json',
        slot_type: 'safety', slot_label: 'রিস্টোর পূর্ববর্তী সেফটি',
        somity_id: targetSomityId, created_at: now,
        size: JSON.stringify(sObj).length, data: JSON.parse(JSON.stringify(sObj))
      });
      FS.Store.setGlobal(bkKey3, curList3.slice(0, 12));
      var restored = null;
      if (body.file_id) {
        var foundBk3 = curList3.find(function(b) { return b.file_id === body.file_id; });
        if (foundBk3) restored = foundBk3.data;
      } else if (body.snapshot_json) {
        var rawSnap = typeof body.snapshot_json === 'string' ? JSON.parse(body.snapshot_json) : body.snapshot_json;
        if (rawSnap && rawSnap.settings && Array.isArray(rawSnap.members)) restored = rawSnap;
      }
      if (!restored) return { ok: false, error: 'রিস্টোর ফাইল বা ফরম্যাট সঠিক নয়' };
      db.somities[targetSomityId] = JSON.parse(JSON.stringify(restored));
      db.somities[targetSomityId].settings = db.somities[targetSomityId].settings || {};
      db.somities[targetSomityId].settings.restore_epoch = now;
      pushLocalAudit(db.somities[targetSomityId], curUser, 'CLOUD_RESTORE', targetSomityId, { source: body.file_id || 'local_upload' });
      saveLocalDB(db);
      return { ok: true, message: 'ব্যাকআপ সফলভাবে রিস্টোর হয়েছে (আগের অবস্থার সেফটি কপি সংরক্ষিত আছে) ✓' };
    }

    return { ok: false, error: 'অজানা অ্যাকশন: ' + action };
  }


  FS._localDispatch = localDispatch;
  FS._localFastPing = function(ids, adminIds, wantAppAdmin, userUid, pk) {
    var db = getLocalDB();
    var pings = {};
    String(ids || '').split(',').forEach(function(id) {
      var sid = id.trim();
      var so = sid ? db.somities[sid] : null;
      if (so) {
        var maxTs = (so.chat || []).reduce(function(acc, m) {
          return Math.max(acc, Number(m.updated_at || m.created_at || 0));
        }, 0);
        pings[sid] = {
          ts: maxTs, type: 'chat', ch_type: 'chat',
          by_uid: '', target_uid: '',
          title: 'ফ্রেন্ডস সমবায় সমিতি', label: 'সমিতি চ্যাটে নতুন বার্তা এসেছে'
        };
      }
    });
    var adminEvents = [];
    var rings = db.admin_ping_rings || {};
    var cleanUid = String(userUid || '').trim();
    var cleanPk = String(pk || '').trim();
    if (wantAppAdmin && Array.isArray(rings.app_admin)) {
      if (cleanPk && cleanPk === localPingKey(cleanUid, true)) {
        adminEvents = adminEvents.concat(rings.app_admin);
      }
    }
    String(adminIds || '').split(',').forEach(function(aid) {
      var k = 'som_' + aid.trim();
      if (aid.trim() && Array.isArray(rings[k])) adminEvents = adminEvents.concat(rings[k]);
    });
    if (cleanUid && Array.isArray(rings['usr_' + cleanUid])) {
      if (cleanPk && (cleanPk === localPingKey(cleanUid, false) || (wantAppAdmin && cleanPk === localPingKey(cleanUid, true)))) {
        adminEvents = adminEvents.concat(rings['usr_' + cleanUid]);
      }
    }
    adminEvents.sort(function(a, b) { return (a.ts || 0) - (b.ts || 0); });
    return { ok: true, pings: pings, admin_events: adminEvents, server_ts: Date.now() };
  };
})(window);
