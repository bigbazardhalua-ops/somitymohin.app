(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  function getLocalDB() {
    return FS.Store.getGlobal('local_cloud_db', {
      users: [],
      somities: {},
      join_requests: [],
      pin_resets: []
    });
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
      saveLocalDB(db);
      return {
        ok: true,
        user: { user_id: u.user_id, phone: u.phone, name: u.name },
        session_token: FS.uuid('TOK'),
        linked_somities: linked,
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
      saveLocalDB(db);
      return {
        ok: true,
        user: { user_id: found.user_id, phone: found.phone, name: found.name },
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
        somities: listLocalSomities(db, uid)
      };
    }
    if (action === 'logout') return { ok: true };

    if (action === 'change_pin') {
      if (curUser.pin_hash !== String(body.old_pin_hash || body.old_pin || '')) {
        return { ok: false, error: 'বর্তমান PIN সঠিক নয়' };
      }
      curUser.pin_hash = String(body.new_pin_hash || body.new_pin || '');
      saveLocalDB(db);
      return { ok: true, message: 'PIN সফলভাবে পরিবর্তন হয়েছে' };
    }

    if (action === 'somity_create') {
      var name = String(body.name || '').trim();
      if (name.length < 2) return { ok: false, error: 'সমিতির নাম কমপক্ষে ২ অক্ষরের দিন' };
      var sid = 'SM_' + Math.random().toString(36).slice(2, 8).toUpperCase();
      var code = 'FS-' + Math.floor(1000 + Math.random() * 9000);
      var settings = {
        somity_id: sid,
        name: name,
        invite_code: code,
        somity_type: body.somity_type || 'monthly_savings',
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
      db.somities[sid] = {
        settings: settings,
        policies: [{ version: 1, rules_json: JSON.stringify({ installment: settings.installment_amount, due_day: settings.due_day, fine: settings.late_fine, max_loan_multiplier: settings.max_loan_multiplier }), clauses_bn: JSON.stringify(clauses), updated_by: curUser.name, updated_at: now }],
        policy_acks: [{ ack_id: FS.uuid('ACK'), member_id: 'M_001', user_id: uid, policy_version: 1, acked_at: now }],
        accounts_summary: [{ account_type: 'cash', balance: 0 }, { account_type: 'bkash', balance: 0 }, { account_type: 'nagad', balance: 0 }, { account_type: 'bank', balance: 0 }],
        members: [{ member_id: 'M_001', user_id: uid, phone: curUser.phone, name: curUser.name, member_no: '001', shares: 1, role: 'owner', status: 'active', area: 'মূল শাখা', nominee_json: '{}', photo_url: '', joined_at: now, updated_at: now }],
        ledger: [], loans: [], schemes: [],
        chat: [{ msg_id: FS.uuid('MSG'), client_uuid: 'init_' + sid, channel: 'announcements', sender_id: uid, sender_name: curUser.name, text: 'স্বাগতম! "' + name + '" সফলভাবে চালু হয়েছে। ইনভাইট কোড: ' + code, reply_to: '', poll_json: '', is_pinned: 'yes', created_at: now, updated_at: now }],
        audit: [{ audit_id: FS.uuid('AUD'), actor_id: uid, actor_name: curUser.name, action: 'SOMITY_CREATE', target_id: sid, detail_json: JSON.stringify({ invite_code: code }), created_at: now }]
      };
      saveLocalDB(db);
      return { ok: true, somity: settings, somities: listLocalSomities(db, uid) };
    }

    if (action === 'somity_join_code') {
      var cUp = String(body.invite_code || '').trim().toUpperCase();
      var targetSid = Object.keys(db.somities).find(function(k) { return db.somities[k].settings.invite_code === cUp; });
      if (!targetSid) return { ok: false, error: 'ভুল ইনভাইট কোড! কোডটি যাচাই করুন' };
      var already = (db.somities[targetSid].members || []).some(function(m) { return m.user_id === uid && m.status === 'active'; });
      if (already) return { ok: false, error: 'আপনি ইতিমধ্যেই এই সমিতির সক্রিয় সদস্য' };
      var dup = db.join_requests.some(function(r) { return r.somity_id === targetSid && r.user_id === uid && r.status === 'pending'; });
      if (dup) return { ok: false, error: 'আপনার আবেদন ইতিমধ্যেই পেন্ডিং আছে' };
      db.join_requests.push({ req_id: FS.uuid('REQ'), somity_id: targetSid, user_id: uid, phone: curUser.phone, name: curUser.name, note: String(body.note || '').trim(), status: 'pending', created_at: now });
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
    var myMem = (sObj.members || []).find(function(m) { return m.user_id === uid && m.status === 'active'; });
    if (!myMem) return { ok: false, error: 'আপনি এই সমিতির সক্রিয় সদস্য নন' };
    var isOwner = myMem.role === 'owner';
    var isAdmin = isOwner || myMem.role === 'admin';

    if (action === 'somity_update_settings') {
      if (!isAdmin) return { ok: false, error: 'সেটিংস বদলানোর অনুমতি শুধু Owner/Admin-এর' };
      var patch = body.settings || {};
      ['name', 'somity_type', 'installment_amount', 'due_day', 'late_fine', 'max_loan_multiplier', 'icon_data_url', 'seal_data_url', 'signature_data_url', 'modules'].forEach(function(k) {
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
      var matchU = db.users.find(function(x) { return x.phone === mPhone; });
      var no2 = String(sObj.members.length + 1).padStart(3, '0');
      var mRole = ['member', 'officer', 'cashier', 'admin'].indexOf(body.role) !== -1 ? body.role : 'member';
      if (mRole === 'admin' && !isOwner) mRole = 'member';
      var mem = {
        member_id: 'M_' + no2,
        user_id: matchU ? matchU.user_id : '',
        phone: mPhone,
        name: mName,
        member_no: no2,
        shares: Math.max(1, Number(body.shares || 1)),
        role: mRole,
        status: 'active',
        area: String(body.area || 'সাধারণ').trim(),
        nominee_json: JSON.stringify(body.nominee || {}),
        photo_url: String(body.photo_url || ''),
        joined_at: now,
        updated_at: now
      };
      sObj.members.push(mem);
      pushLocalAudit(sObj, curUser, 'MEMBER_ADD_SHADOW', mem.member_id, { name: mName, phone: mPhone, auto_linked: !!matchU });
      saveLocalDB(db);
      return { ok: true, member_id: mem.member_id, auto_linked: !!matchU };
    }

    if (action === 'member_update') {
      if (!isAdmin) return { ok: false, error: 'সদস্য আপডেট করার অনুমতি নেই' };
      var tm = (sObj.members || []).find(function(m) { return m.member_id === body.member_id; });
      if (!tm) return { ok: false, error: 'সদস্য পাওয়া যায়নি' };
      if (tm.role === 'owner' && body.status && body.status !== 'active') {
        return { ok: false, error: 'প্রতিষ্ঠাতা (Owner)-কে বাদ দেওয়া যাবে না। আগে Owner হস্তান্তর করুন।' };
      }
      if (body.name) tm.name = String(body.name).trim();
      if (body.shares !== undefined) tm.shares = Math.max(1, Number(body.shares));
      if (body.area !== undefined) tm.area = String(body.area).trim();
      if (body.nominee !== undefined) tm.nominee_json = JSON.stringify(body.nominee);
      if (body.photo_url !== undefined) tm.photo_url = String(body.photo_url);
      if (body.role && isOwner && tm.role !== 'owner' && ['member', 'officer', 'cashier', 'admin'].indexOf(body.role) !== -1) {
        tm.role = body.role;
      }
      if (body.status && ['active', 'suspended', 'left'].indexOf(body.status) !== -1 && tm.role !== 'owner') {
        tm.status = body.status;
      }
      tm.updated_at = now;
      pushLocalAudit(sObj, curUser, 'MEMBER_UPDATE', tm.member_id, { role: tm.role, status: tm.status, shares: tm.shares });
      saveLocalDB(db);
      return { ok: true };
    }

    if (action === 'member_transfer_owner') {
      if (!isOwner) return { ok: false, error: 'শুধু বর্তমান প্রতিষ্ঠাতা (Owner) দায়িত্ব হস্তান্তর করতে পারবেন' };
      var nextOwner = (sObj.members || []).find(function(m) { return m.member_id === body.target_member_id; });
      if (!nextOwner || nextOwner.status !== 'active' || !nextOwner.user_id) {
        return { ok: false, error: 'নতুন প্রতিষ্ঠাতা হিসেবে শুধু অ্যাপে যুক্ত সক্রিয় সদস্যকে নির্বাচন করা যাবে' };
      }
      nextOwner.role = 'owner';
      nextOwner.updated_at = now;
      myMem.role = 'admin';
      myMem.updated_at = now;
      pushLocalAudit(sObj, curUser, 'OWNER_TRANSFER', nextOwner.member_id, { new_owner: nextOwner.name });
      saveLocalDB(db);
      return { ok: true, message: 'প্রতিষ্ঠাতার দায়িত্ব "' + nextOwner.name + '"-এর কাছে হস্তান্তর হয়েছে' };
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

    if (action === 'sync_pull') {
      var pReqs = db.join_requests.filter(function(r) { return r.somity_id === targetSomityId && r.status === 'pending'; });
      return {
        ok: true, server_ts: now, role: myMem.role,
        settings: sObj.settings, policies: sObj.policies, policy_acks: sObj.policy_acks,
        accounts_summary: sObj.accounts_summary || [],
        members: sObj.members, ledger: sObj.ledger, loans: sObj.loans,
        schemes: sObj.schemes,
        chat: (['owner', 'admin', 'cashier'].indexOf(myMem.role) !== -1)
          ? sObj.chat
          : (sObj.chat || []).filter(function(cm) { return cm.channel !== 'admin_room'; }),
        audit: sObj.audit,
        join_requests: isAdmin ? pReqs : [],
        is_delta: false
      };
    }

    if (action === 'sync_push') {
      var ops = Array.isArray(body.ops) ? body.ops : [];
      var applied = [];
      var isStaff = ['owner', 'admin', 'cashier', 'officer'].indexOf(myMem.role) !== -1;
      var isCashierPlus = ['owner', 'admin', 'cashier'].indexOf(myMem.role) !== -1;
      var ledgerTouched = false;

      ops.forEach(function(op, idx) {
        var uuid = String(op.client_uuid || '');
        var kind = String(op.kind || '');
        var p = op.payload || {};

        if (kind === 'ledger_add') {
          if (!isStaff) return;
          var amt = Number(p.amount || 0);
          if (amt <= 0) { applied.push(uuid); return; }
          if (!sObj.ledger.some(function(x) { return x.client_uuid === uuid; })) {
            var acc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(p.account_type) !== -1 ? p.account_type : 'cash';
            sObj.ledger.push({
              tx_id: FS.uuid('TX') + '_' + idx,
              client_uuid: uuid,
              member_id: String(p.member_id || ''),
              type: String(p.type || 'installment'),
              amount: amt,
              account_type: acc,
              period: String(p.period || FS.curPeriod()),
              is_advance: p.is_advance ? 'yes' : 'no',
              note: String(p.note || '').slice(0, 200),
              collected_by: String(p.collected_by || curUser.name),
              is_voided: 'no',
              created_by: uid,
              created_at: now + idx,
              updated_at: now + idx
            });
            ledgerTouched = true;
          }
          applied.push(uuid);
        } else if (kind === 'ledger_void') {
          if (!isAdmin) return;
          var targetTx = sObj.ledger.find(function(x) { return x.tx_id === p.tx_id; });
          if (targetTx && String(targetTx.is_voided) !== 'yes') {
            targetTx.is_voided = 'yes';
            targetTx.updated_at = now;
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
              var shCnt = Math.max(1, Number(m.shares || 1));
              var divUuid = uuid + '_' + m.member_id;
              if (!sObj.ledger.some(function(x) { return x.client_uuid === divUuid; })) {
                sObj.ledger.push({
                  tx_id: FS.uuid('DIV') + '_' + mIdx,
                  client_uuid: divUuid,
                  member_id: m.member_id,
                  type: 'dividend',
                  amount: perShare * shCnt,
                  account_type: 'cash',
                  period: String(p.period || FS.curPeriod()),
                  is_advance: 'no',
                  note: 'বার্ষিক শেয়ার লভ্যাংশ (' + FS.toBn(shCnt) + ' শেয়ার)',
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
          if (ch === 'announcements' && !isAdmin) return;
          if (ch === 'admin_room' && !isCashierPlus) return;
          if (!sObj.chat.some(function(x) { return x.client_uuid === uuid; })) {
            sObj.chat.push({
              msg_id: FS.uuid('MSG') + '_' + idx,
              client_uuid: uuid,
              channel: ch,
              sender_id: uid,
              sender_name: curUser.name,
              text: String(p.text || '').slice(0, 1200),
              reply_to: String(p.reply_to || ''),
              poll_json: p.poll ? JSON.stringify(p.poll) : '',
              is_pinned: p.is_pinned ? 'yes' : 'no',
              created_at: now + idx,
              updated_at: now + idx
            });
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
          if (['installment', 'deposit', 'fine', 'office_income', 'loan_repay'].indexOf(tx.type) !== -1) w[a] += v;
          else if (['withdraw', 'office_expense', 'loan_disburse'].indexOf(tx.type) !== -1) w[a] -= v;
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
      if (!isAdmin) return { ok: false, error: 'ব্যাকআপ তৈরির অনুমতি শুধু Owner/Admin-এর' };
      var prefix = String(body.prefix || 'backup_');
      var list = FS.Store.getTenant(uid, targetSomityId, 'local_backups', []);
      var stamp = new Date(now).toISOString().replace(/[-:T]/g, '').slice(0, 14);
      var fname = prefix + stamp + '.json';
      var snap = {
        file_id: FS.uuid('BK'),
        name: fname,
        somity_id: targetSomityId,
        created_at: now,
        size: JSON.stringify(sObj).length,
        data: JSON.parse(JSON.stringify(sObj))
      };
      list.unshift(snap);
      // 7-day rotation for automatic backups while preserving safety snapshots
      var autoOnly = list.filter(function(b) { return b.name.indexOf('backup_') === 0; }).slice(0, 7);
      var safetyOnly = list.filter(function(b) { return b.name.indexOf('backup_') !== 0; }).slice(0, 5);
      var merged = autoOnly.concat(safetyOnly).sort(function(a, b) { return b.created_at - a.created_at; });
      FS.Store.setTenant(uid, targetSomityId, 'local_backups', merged);
      return { ok: true, file_id: snap.file_id, file_name: snap.name, created_at: now };
    }

    if (action === 'backup_list') {
      if (!isAdmin) return { ok: false, error: 'ব্যাকআপ তালিকা দেখার অনুমতি নেই' };
      var list2 = FS.Store.getTenant(uid, targetSomityId, 'local_backups', []);
      return {
        ok: true,
        backups: list2.map(function(b) {
          return { file_id: b.file_id, name: b.name, size: b.size || 0, created_at: b.created_at };
        })
      };
    }

    if (action === 'backup_restore') {
      if (!isOwner) return { ok: false, error: 'শুধু প্রতিষ্ঠাতা (Owner) ব্যাকআপ রিস্টোর করতে পারবেন' };
      // Mandatory Pre-Restore Safety Snapshot
      var curList = FS.Store.getTenant(uid, targetSomityId, 'local_backups', []);
      curList.unshift({
        file_id: FS.uuid('SAFE'),
        name: 'pre_restore_safety_' + new Date(now).toISOString().slice(0, 10) + '.json',
        somity_id: targetSomityId,
        created_at: now,
        size: JSON.stringify(sObj).length,
        data: JSON.parse(JSON.stringify(sObj))
      });
      FS.Store.setTenant(uid, targetSomityId, 'local_backups', curList.slice(0, 12));

      var restored = null;
      if (body.file_id) {
        var foundBk = curList.find(function(b) { return b.file_id === body.file_id; });
        if (foundBk) restored = foundBk.data;
      } else if (body.snapshot_json) {
        var rawSnap = typeof body.snapshot_json === 'string' ? JSON.parse(body.snapshot_json) : body.snapshot_json;
        if (rawSnap && rawSnap.settings && Array.isArray(rawSnap.members)) {
          restored = rawSnap;
        }
      }
      if (!restored) return { ok: false, error: 'রিস্টোর ফাইল বা ফরম্যাট সঠিক নয়' };
      db.somities[targetSomityId] = restored;
      pushLocalAudit(db.somities[targetSomityId], curUser, 'CLOUD_RESTORE', targetSomityId, { source: body.file_id || 'local_upload' });
      saveLocalDB(db);
      return { ok: true, message: 'ব্যাকআপ সফলভাবে রিস্টোর হয়েছে (আগের অবস্থার সেফটি কপি সংরক্ষিত আছে)' };
    }

    return { ok: false, error: 'অজানা অ্যাকশন: ' + action };
  }

  FS.Api = {
    isCloudMode: function() { return !!FS.getApiUrl(); },
    testCloudUrl: async function(testUrl) {
      var u = String(testUrl || '').trim();
      if (!u) return { ok: false, error: 'URL দিন' };
      try {
        var sep = u.indexOf('?') === -1 ? '?' : '&';
        var res = await fetch(u + sep + 'a=health', { method: 'GET' });
        return await res.json();
      } catch (e) {
        return { ok: false, error: 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি' };
      }
    },
    call: async function(action, payload) {
      var session = FS.Auth ? FS.Auth.getSession() : null;
      var body = Object.assign({ action: action }, payload || {});
      if (session && session.user) {
        body.user_id = session.user.user_id;
        body.session_token = session.session_token;
      }
      var url = FS.getApiUrl();
      if (!url) {
        return localDispatch(action, body);
      }
      try {
        var res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(body)
        });
        return await res.json();
      } catch (err) {
        return { ok: false, offline: true, error: 'ইন্টারনেট সংযোগ নেই (অফলাইন মোড)' };
      }
    }
  };
})(window);
