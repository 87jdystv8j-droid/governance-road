/* ============================================================
   仕途 · 登录 / 注册 / 激活码 / 存档
   纯前端实现：账号存 localStorage，存档自动同步
   ============================================================ */
(function () {
  'use strict';

  const LS_USERS = 'fy_users_v1';
  const LS_SESSION = 'fy_session_v1';
  const SAVE_PREFIX = 'fy_cloud_';

  /* ---------- 激活码：Supabase 一码一用（前端不存卡密明文） ---------- */
  const SUPABASE_REDEEM_URL = 'https://jnjgdsijzpvzzbebsvoe.supabase.co/rest/v1/rpc/redeem';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_sYXXPMi-LhT9wG3baCs68Q_MrZVpFPR';
  const LS_DEVICE = 'fy_device_id_v1';
  const LS_USEDCODES = 'fy_used_codes_v1'; /* 只存已兑换卡密的哈希，防同设备重复叠加 */

  function deviceId() {
    try {
      let id = localStorage.getItem(LS_DEVICE);
      if (!id) {
        id = (window.crypto && crypto.randomUUID)
          ? crypto.randomUUID()
          : ('dev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12));
        localStorage.setItem(LS_DEVICE, id);
        /* 写后读回校验：存不住就返回空，兑换前探针会拦下，绝不先绑服务端再丢本地 */
        if (localStorage.getItem(LS_DEVICE) !== id) return '';
      }
      return id;
    } catch (e) { return ''; }
  }
  /* QQ/微信等内置浏览器检测：内置浏览器返回/重开后 localStorage 可能丢失，
     卡密在服务端已绑定设备、本地却没存住，再输会被判他人已用（真实烧卡事故）。 */
  function inAppBrowser(ua) {
    const s = String(ua || (window.navigator && navigator.userAgent) || '');
    return /MicroMessenger/i.test(s) || /(^|[^A-Za-z])QQ\/\d/.test(s) ||
      /Qzone\//i.test(s) || /AlipayClient/i.test(s) || /DingTalk/i.test(s) ||
      /Weibo/i.test(s) || /ToutiaoMicroApp/i.test(s);
  }
  /* 兑换前落盘探针：localStorage 写读删全通且设备ID可持久化才允许调服务端 */
  function storageProbe() {
    try {
      const k = 'fy_probe_v1';
      localStorage.setItem(k, '1');
      const ok = localStorage.getItem(k) === '1';
      localStorage.removeItem(k);
      return ok && !!deviceId();
    } catch (e) { return false; }
  }

  function codeHash(c) {
    const str = 'fy-code|' + String(c || '').trim().toUpperCase();
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'h' + (h >>> 0).toString(36);
  }

  /* 调 Supabase redeem：ok 才返回天数；used / not_found 原样带回；网络或服务端异常抛错 */
  function redeemCode(c) {
    /* LOCALFIRST-1231: 离线不发请求, 卡密未消耗; 超时同理, 不静默失败 */
    if (typeof navigator !== 'undefined' && navigator.onLine === false)
      return Promise.reject(new Error('网络原因，卡密未消耗'));
    var _ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var _tm = _ctl ? setTimeout(function () { try { _ctl.abort(); } catch (e) {} }, 8000) : null;
    return fetch(SUPABASE_REDEEM_URL, {
      signal: _ctl ? _ctl.signal : undefined,
      method: 'POST',
      headers: {
        'apikey': SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_code: c, p_device: deviceId() }),
    }).then(function (r) {
      return r.text().then(function (t) {
        let data = null;
        try { data = t ? JSON.parse(t) : null; } catch (e) { data = null; }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return Array.isArray(data) ? (data[0] || null) : data;
      });
    }).then(function (v) { if (_tm) clearTimeout(_tm); return v; },
            function (e) { if (_tm) clearTimeout(_tm); throw e; });
  }

  const A = {};
  window.AUTH = A;
  A.inAppBrowser = inAppBrowser;
  A.storageProbe = storageProbe;
  A.deviceId = deviceId;

  /* ---------- 存储 ---------- */
  function rd(k, def) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; }
  }
  function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

  A.users = function () { return rd(LS_USERS, {}); };
  A.usedCodes = function () { return rd(LS_USEDCODES, []); };

  /* 1小时测试卡：服务端 days=0 或卡号 FY-1H- 前缀，按兑换时刻+1小时到期 */
  A.isTest1H = function (code, days) {
    return Number(days) === 0 || /^FY-1H-/.test(String(code || '').trim().toUpperCase());
  };
  A.test1HExpire = function (now, existingExpireAt) {
    /* 已有更长时长（季卡/年卡/永久）绝不被1小时卡缩短 */
    return Math.max(existingExpireAt || 0, now + 3600000);
  };
  A.statusText = function (acc) {
    if (!acc || !acc.expireAt) return '—';
    if ((acc.days || 0) >= 36500) return '永久有效';
    const ms = acc.expireAt - Date.now();
    if (ms <= 0) return '已到期（' + fmtDate(acc.expireAt) + '），请输入新卡密续期';
    if (acc.test1H)
      return '1小时测试卡 · 剩余约' + Math.max(1, Math.ceil(ms / 60000)) + '分钟（有效期至 ' + fmtFull(acc.expireAt) + '）';
    if (ms <= 3600000)
      return '剩余约' + Math.max(1, Math.ceil(ms / 60000)) + '分钟（有效期至 ' + fmtFull(acc.expireAt) + '）';
    return '有效期至 ' + fmtDate(acc.expireAt) + '（剩余 ' + Math.ceil(ms / 86400000) + ' 天）';
  };
  A.current = function () {
    const s = rd(LS_SESSION, null);
    if (!s) return null;
    const u = A.users()[s.u];
    if (!u) return null;
    return { user: s.u, nick: u.nick, since: u.since, expireAt: u.expireAt || 0,
      days: u.days || 0, test1H: !!u.test1H,
      permanent: !!u.permanent || (u.days || 0) >= 36500 };
  };

  /* 本地有效激活扫描: 老玩家本地卡与账号体系并存, 账号可选迁移不强制。
     判定顺序: 存档主人 > 会话用户 > player1 > 其他本地用户(到期晚者优先),
     再看卡密记忆到期时间。永久卡永不过期; 命中后修复会话指向有效用户,
     避免未绑卡账号镜像(expireAt=0)或会话被清时误报到期。 */
  A.localValid = function (hintUser) {
    const now = Date.now();
    const users = A.users();
    const sess = rd(LS_SESSION, null);
    const order = [];
    [hintUser, sess && sess.u, 'player1'].forEach(function (u) {
      if (u && users[u] && order.indexOf(u) < 0) order.push(u);
    });
    Object.keys(users).sort(function (a, b) {
      return (users[b].expireAt || 0) - (users[a].expireAt || 0);
    }).forEach(function (u) { if (order.indexOf(u) < 0) order.push(u); });
    let dirty = false;
    for (let i = 0; i < order.length; i++) {
      const u = order[i], acc = users[u] || {};
      const perm = !!acc.permanent || (acc.days || 0) >= 36500;
      if (perm) {
        if (!acc.permanent || !acc.expireAt || acc.expireAt <= now) {
          acc.permanent = true;
          acc.expireAt = Math.max(acc.expireAt || 0, now + 36500 * 86400000);
          users[u] = acc; dirty = true;
        }
      }
      if (perm || (acc.expireAt && acc.expireAt > now)) {
        if (dirty) wr(LS_USERS, users);
        if (!sess || sess.u !== u) wr(LS_SESSION, { u: u, at: now });
        return { user: u, expireAt: acc.expireAt || 0, days: acc.days || 0,
          permanent: perm };
      }
    }
    /* 本地用户记录缺失/到期时间为0时, 卡密记忆的到期时间作兜底证据:
       未到期则修复存档主人(或 player1)的本地记录, 直接继续不拦。 */
    try {
      const cm = window.__CARDMEM && __CARDMEM.load();
      if (cm && cm.expireAt && cm.expireAt > now) {
        const u = (hintUser && users[hintUser]) ? hintUser
          : (users.player1 ? 'player1' : (hintUser || 'player1'));
        const acc = users[u] || { nick: u, since: now, days: 0 };
        acc.expireAt = Math.max(acc.expireAt || 0, cm.expireAt);
        if (cm.expireAt - now > 30000 * 86400000) {
          acc.permanent = true; acc.days = Math.max(acc.days || 0, 36500);
        }
        users[u] = acc;
        wr(LS_USERS, users);
        wr(LS_SESSION, { u: u, at: now });
        return { user: u, expireAt: acc.expireAt, days: acc.days || 0,
          permanent: !!acc.permanent };
      }
    } catch (e) {}
    return null;
  };

  /* 本地有效激活扫描: 老玩家本地卡与账号体系并存, 账号可选迁移不强制。
     判定顺序: 存档主人 > 会话用户 > player1 > 其他本地用户(到期晚者优先),
     再看卡密记忆到期时间。永久卡永不过期; 命中后修复会话指向有效用户,
     避免未绑卡账号镜像(expireAt=0)或会话被清时误报到期。 */
  A.localValid = function (hintUser) {
    const now = Date.now();
    const users = A.users();
    const sess = rd(LS_SESSION, null);
    const order = [];
    [hintUser, sess && sess.u, 'player1'].forEach(function (u) {
      if (u && users[u] && order.indexOf(u) < 0) order.push(u);
    });
    Object.keys(users).sort(function (a, b) {
      return (users[b].expireAt || 0) - (users[a].expireAt || 0);
    }).forEach(function (u) { if (order.indexOf(u) < 0) order.push(u); });
    let dirty = false;
    for (let i = 0; i < order.length; i++) {
      const u = order[i], acc = users[u] || {};
      const perm = !!acc.permanent || (acc.days || 0) >= 36500;
      if (perm) {
        if (!acc.permanent || !acc.expireAt || acc.expireAt <= now) {
          acc.permanent = true;
          acc.expireAt = Math.max(acc.expireAt || 0, now + 36500 * 86400000);
          users[u] = acc; dirty = true;
        }
      }
      if (perm || (acc.expireAt && acc.expireAt > now)) {
        if (dirty) wr(LS_USERS, users);
        if (!sess || sess.u !== u) wr(LS_SESSION, { u: u, at: now });
        return { user: u, expireAt: acc.expireAt || 0, days: acc.days || 0,
          permanent: perm };
      }
    }
    /* 本地用户记录缺失/到期时间为0时, 卡密记忆的到期时间作兜底证据:
       未到期则修复存档主人(或 player1)的本地记录, 直接继续不拦。 */
    try {
      const cm = window.__CARDMEM && __CARDMEM.load();
      if (cm && cm.expireAt && cm.expireAt > now) {
        const u = (hintUser && users[hintUser]) ? hintUser
          : (users.player1 ? 'player1' : (hintUser || 'player1'));
        const acc = users[u] || { nick: u, since: now, days: 0 };
        acc.expireAt = Math.max(acc.expireAt || 0, cm.expireAt);
        if (cm.expireAt - now > 30000 * 86400000) {
          acc.permanent = true; acc.days = Math.max(acc.days || 0, 36500);
        }
        users[u] = acc;
        wr(LS_USERS, users);
        wr(LS_SESSION, { u: u, at: now });
        return { user: u, expireAt: acc.expireAt, days: acc.days || 0,
          permanent: !!acc.permanent };
      }
    } catch (e) {}
    return null;
  };

  /* ---------- 密码哈希（简单不可逆，够本地用） ---------- */
  function hash(pw, salt) {
    let h = 2166136261;
    const s = 'fy|' + salt + '|' + pw + '|' + salt;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    let h2 = 5381;
    for (let i = s.length - 1; i >= 0; i--) { h2 = ((h2 << 5) + h2) + s.charCodeAt(i); h2 |= 0; }
    return (h >>> 0).toString(36) + (h2 >>> 0).toString(36);
  }
  function mkSalt() { return Math.random().toString(36).slice(2, 10); }

  /* ---------- 校验 ---------- */
  A.checkUser = function (u) {
    if (!u) return '请输入账号';
    if (!/^[a-zA-Z0-9_]{4,20}$/.test(u)) return '账号需 4~20 位字母、数字或下划线';
    return '';
  };
  A.checkPass = function (p) {
    if (!p) return '请输入密码';
    if (p.length < 6) return '密码至少 6 位';
    return '';
  };

  /* ---------- 激活码归属（码 → 账号名，持久化） ---------- */
  const LS_CODE_OWNER = 'fy_code_owner_v1';
  A.codeOwner = function () { return rd(LS_CODE_OWNER, {}); };
  A.ownerOfCode = function (code) {
    const m = A.codeOwner();
    return m[codeHash(code)] || null;
  };
  A.bindCode = function (code, user) {
    const m = A.codeOwner();
    m[codeHash(code)] = user;
    const ok1 = wr(LS_CODE_OWNER, m);
    /* 同时写进「已用」列表（卡密哈希，防同设备重复叠加） */
    const used = A.usedCodes();
    const h = codeHash(code);
    let ok2 = true;
    if (used.indexOf(h) < 0) { used.push(h); ok2 = wr(LS_USEDCODES, used); }
    return ok1 && ok2 && A.usedCodes().indexOf(h) >= 0;
  };
  /* 兑换成功后同步落盘并读回校验：激活状态+设备ID+卡密哈希全存住才进游戏 */
  function persistActivation(u, all, code, now) {
    const okUsers = wr(LS_USERS, all);
    const okBind = A.bindCode(code, u);
    const okSession = wr(LS_SESSION, { u: u, at: now, sig: codeHash(u+'|'+now+'|'+deviceId()) });
    const sess = rd(LS_SESSION, null);
    const back = A.users()[u];
    return okUsers && okBind && okSession && !!deviceId() &&
      !!(sess && sess.u === u && back && back.expireAt);
  }
  const PERSIST_FAIL_MSG = '激活已在服务端绑定，但本地保存失败！请不要清除数据、不要换浏览器，' +
    '立即截图联系群主处理（说明激活时间与浏览器）。';

  /* ---------- 注册 ---------- */
    /* 注册（异步：优先云端验证激活码，云端不可用时拒绝进入）
     返回 Promise<{ ok, msg, cloud }> */
  A.register = function (u, p, nick, code) {
    const e1 = A.checkUser(u); if (e1) return Promise.resolve({ ok: false, msg: e1 });
    const e2 = A.checkPass(p); if (e2) return Promise.resolve({ ok: false, msg: e2 });
    const c = String(code || '').trim().toUpperCase();
    if (!c) return Promise.resolve({ ok: false, msg: '请输入卡密' });

    /* 格式校验与无效区分：FY- 前缀多段才调服务端 */
    if (!/^(FY|QY)(-[A-Z0-9]{2,}){2,}$/.test(c))
      return Promise.resolve({ ok: false, msg: '卡密格式不正确：应为 FY/QY-XXXX-XXXX-XXXX 形式（FY/QY-开头、多段），请核对后重输。' });
    const users = A.users();
    const existing = users[u] || null;
    /* 本机已兑换过这张卡：仍调服务端校验状态（停用/销毁要能拦下），
       但时长以本地首次兑换 expireAt 为准，不叠加、不续期 */
    const knownLocal = !!(existing && A.usedCodes().indexOf(codeHash(c)) >= 0);
    if (knownLocal && existing.expireAt && Date.now() > existing.expireAt) {
      return Promise.resolve({ ok: false, msg: '卡密已到期，请更换有效卡密。' + (existing.test1H
        ? '这张1小时测试卡已过期，恢复/重输不会重新计时。'
        : '同设备重输不会恢复时长。') });
    }
    /* LOCALFIRST-1231 本地优先: 本机已兑换且未到期, 直接恢复不调网
       (supabase 连不上绝不阻塞已激活玩家; 新卡才走网络校验) */
    if (knownLocal && existing.expireAt && Date.now() <= existing.expireAt) {
      const allL = A.users();
      if (!persistActivation(u, allL, c, Date.now()))
        return Promise.resolve({ ok: false, msg: PERSIST_FAIL_MSG });
      return Promise.resolve({ ok: true, restored: true, localFirst: true,
        msg: '本机激活有效，已直接进入（未联网校验，时长以首次兑换到期时间为准）。' });
    }
    /* 兑换前探针：本地存不住就绝不调服务端绑定，避免烧卡 */
    if (!storageProbe()) {
      return Promise.resolve({ ok: false, msg: '当前浏览器无法保存激活状态（可能是QQ/微信内置浏览器或隐私模式），' +
        '为避免卡密被绑定后本地丢失，已阻止兑换、卡密未消耗。请点右上角「…」在浏览器打开（夸克/Safari/Chrome）再输卡密。' });
    }

    return redeemCode(c).then(function (r) {
      if (!r || r.ok !== true) {
        const reason = r && (r.error || r.reason || r.status || r.code);
        if (reason === 'used') return { ok: false, msg: '卡密不可用，请联系管理员（群主）。' +
          '若这张卡刚在其他浏览器/设备激活，请换回首次兑换的浏览器打开，不要清除浏览器数据、不要在QQ/微信内置浏览器里重输；' +
          '仍不可用请联系群主。输入内容已保留，可改输新卡。' };
        if (reason === 'not_found') return { ok: false, msg: '卡密无效：格式无误但服务器查无此卡，请核对是否输错（注意 0/O、1/I、大小写），或联系群主确认。' };
        return { ok: false, msg: (r && r.msg) || '卡密无效：请核对后重试，或联系群主确认。' };
      }
      if (knownLocal) {
        /* 服务端校验通过（同设备幂等）：恢复原 expireAt，不叠加不续期，
           1小时卡不因服务器再返回 days=0 重新计时 */
        const allK = A.users();
        const accK = allK[u];
        if (!accK || !accK.expireAt || Date.now() > accK.expireAt)
          return { ok: false, msg: '卡密已到期，请更换有效卡密。' };
        if (!persistActivation(u, allK, c, Date.now()))
          return { ok: false, msg: PERSIST_FAIL_MSG };
        return { ok: true, restored: true,
          msg: '卡密校验通过，时长已恢复（以首次兑换到期时间为准，未叠加、未续期）。' };
      }
      const days = Number(r.days);
      const test1H = A.isTest1H(c, days);
      if (!isFinite(days) || days < 0 || (days === 0 && !test1H))
        return { ok: false, msg: '激活失败，请稍后再试' };
      const now = Date.now();
      const all = A.users();
      if (all[u]) {
        if (test1H) {
          /* 1小时测试卡：到期=兑换时刻+1小时；已有更长时长不缩短、不叠加 */
          const before = all[u].expireAt || 0;
          all[u].expireAt = A.test1HExpire(now, before);
          if (all[u].expireAt <= now + 3600000) all[u].test1H = true;
          if (!persistActivation(u, all, c, now)) return { ok: false, msg: PERSIST_FAIL_MSG };
          return { ok: true, msg: before > now + 3600000
            ? '1小时测试卡已兑换：你已有更长时长，未被缩短（测试卡不叠加）。'
            : '1小时测试卡已激活：剩余约60分钟，到期后需输入新卡密。' };
        }
        /* 续期：时长叠加，永久卡不被短卡覆盖 */
        const base = Math.max(now, all[u].expireAt || 0);
        all[u].expireAt = base + days * 86400000;
        all[u].days = Math.max(all[u].days || 0, days);
        all[u].test1H = false;
        if (!persistActivation(u, all, c, now)) return { ok: false, msg: PERSIST_FAIL_MSG };
        return { ok: true, msg: '续卡成功（激活状态已保存到本机）' };
      }
      const salt = mkSalt();
      all[u] = {
        nick: (nick || u).slice(0, 12),
        salt: salt,
        pw: hash(p, salt),
        since: now,
        codeHash: codeHash(c),
        activatedAt: now,
        expireAt: test1H ? now + 3600000 : now + days * 86400000,
        days: days,
        test1H: test1H,
      };
      if (!persistActivation(u, all, c, now)) return { ok: false, msg: PERSIST_FAIL_MSG };
      /* 进游戏前校验本地激活记录真实存在（刷新/返回后靠它保持激活，不要求重输） */
      if (!A.current()) return { ok: false, msg: PERSIST_FAIL_MSG };
      return { ok: true, msg: test1H
        ? '1小时测试卡已激活：剩余约60分钟，到期后需输入新卡密。'
        : '激活成功，状态已保存到本机，开始你的仕途吧' };
    }).catch(function () {
      return { ok: false, msg: '网络原因，卡密未消耗。请稍后在同一浏览器重试，不要换浏览器反复输入，已填内容保留。' };
    });
  };

  /* ---------- 登录 ---------- */
  A.login = function (u, p) {
    const e1 = A.checkUser(u); if (e1) return { ok: false, msg: e1 };
    const users = A.users();
    const acc = users[u];
    if (!acc) return { ok: false, msg: '尚未激活，请先注册' };
    if (acc.pw !== hash(p, acc.salt)) return { ok: false, msg: '密码不对' };
    /* 检查有效期 */
    if (!acc.permanent && (acc.days || 0) < 36500 &&
        acc.expireAt && Date.now() > acc.expireAt) {
      return { ok: false, msg: '时长已到期（' + fmtDate(acc.expireAt) + '），请联系群主续期' };
    }
    wr(LS_SESSION, { u: u, at: Date.now() });
    return { ok: true, msg: '欢迎回来，' + acc.nick };
  };

  function fmtFull(ts) {
    const d = new Date(ts);
    const p = n => ('0' + n).slice(-2);
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  /* 剩余天数（带半天精度） */
  function remainExact(expireAt) {
    if (!expireAt) return null;
    const ms = expireAt - Date.now();
    if (ms <= 0) return 0;
    return Math.ceil(ms / 86400000);
  }

  function fmtDate(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  A.fmtDate = fmtDate;

  A.remainDays = function (u) {
    const acc = A.users()[u];
    if (!acc || !acc.expireAt) return null;
    const ms = acc.expireAt - Date.now();
    return ms > 0 ? Math.ceil(ms / 86400000) : 0;
  };

  A.logout = function () { try { deviceId(); localStorage.removeItem(LS_SESSION); /* 只退会话，保留 device id/账号/已用卡，重新输同卡可恢复 */ } catch (e) {} };

  /* ---------- 存档 ---------- */
  /* 存档 key 必须与 fy-game.js 一致：fy_v2_save_<账号> */
  A.saveKey = function (u) { return 'fy_v2_save_' + (u || (A.current() || {}).user || 'guest'); };
  A.loadSave = function (u) { return rd(A.saveKey(u), null); };
  A.writeSave = function (u, obj) { return wr(A.saveKey(u), obj); };
  A.clearSave = function (u) { try { localStorage.removeItem(A.saveKey(u)); } catch (e) {} };

  /* 导出 / 导入 */
  A.exportSave = function (u) {
    const s = A.loadSave(u);
    if (!s) return null;
    return JSON.stringify({ v: 1, user: u, at: new Date().toISOString(), data: s }, null, 2);
  };
  /* 找回导入前的自动备份 */
  A.restoreBackup = function (u) {
    const bk = localStorage.getItem('fy_backup_before_import_' + u);
    if (!bk) return { ok: false, msg: '没有备份' };
    const r = A.importSave(u, bk);
    if (r.ok) location.reload();
    return r;
  };
  A.importSave = function (u, text) {
    try {
      const o = JSON.parse(text);
      if (!o || !o.data) return { ok: false, msg: '文件格式不对' };
      if (o.internal || (o.data && o.data.internal))
        return { ok: false, msg: '该存档来自内部测试构建，不能导入正式版。现有正式存档未被清除或覆盖。' };
      A.writeSave(u, o.data);
      return { ok: true, msg: '存档已导入' };
    } catch (e) {
      return { ok: false, msg: '文件解析失败' };
    }
  };

  /* ============================================================
     渲染：进入确认页（显示激活时间、剩余时长）
     ============================================================ */
  A.renderEnter = function (u) {
    const acc = A.users()[u];
    if (!acc) return '<div class="authWrap"><div class="authCard"><p>请先输入卡密</p></div></div>';
    const perm = (acc.days||0) >= 36500;
    const left = remainExact(acc.expireAt);
    const isExpired = !perm && left === 0;
    return `<div class="authWrap"><div class="authCard" style="max-width:340px;text-align:center;padding:28px 24px">
      <img class="authLogo" src="${LOGO}" alt="logo" style="width:88px;height:88px;border-radius:50%;object-fit:cover">
      <h1 style="margin:12px 0 4px;font-size:20px;letter-spacing:6px">仕途</h1>
      <p style="color:#8a6a33;font-size:12.5px;margin:0 0 18px">时长已到账</p>
      <div style="background:#eef7f0;border:1px solid #b8d9c4;border-radius:12px;padding:14px;margin:0 0 18px">
        <div style="font-size:17px;font-weight:400;color:#3f7d5c">${A.statusText(acc)}</div>
        ${perm || acc.test1H ? '' : `<div style="font-size:12.5px;color:#6b5f52;margin-top:4px">剩余 ${left} 天</div>`}
      </div>
      <button class="btn primary wide" id="btnEnter" ${isExpired ? 'disabled' : ''}>${isExpired ? '已到期，请输入新卡密续期' : '进 入 游 戏'}</button>
      <div style="margin-top:12px;font-size:11px"><a href="#" id="btnBackLogin" style="color:#8a6a33;text-decoration:none">输入新卡密续期</a></div>
    </div></div>`;
  };

  /* 绑定进入页 */
  A.bindEnter = function (u, onOK) {
    const be = document.getElementById('btnEnter');
    if (be) be.onclick = function () {
      if (be.disabled) return;
      onOK(u);
    };
    const bb = document.getElementById('btnBackLogin');
    if (bb) bb.onclick = function (e) {
      e.preventDefault();
      if (window.renderAuth) {
        const host = document.getElementById('authHost');
        if (host) { host.innerHTML = window.renderAuth('login'); host.style.display = 'block'; }
        if (window.bindAuth) window.bindAuth(function () { onOK(); });
      }
    };
    const bx = document.getElementById('btnEnterExport');
    if (bx) bx.onclick = function (e) {
      e.preventDefault();
      if (window.__exportSave) window.__exportSave();
      else alert('暂无可备份的存档');
    };
  };

  /* ============================================================
     渲染：登录页
     ============================================================ */
  const LOGO = 'data:image/jpeg;base64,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';

  /* ============================================================
     F09 账号云存档（前端候选，契约见 f09/DESIGN.md）
     - 自建账号 RPC：acct_register/login/token_login/logout/recover/
       bind_card/save_put/save_get/status，全部返回 {ok,...}。
     - API 基址：window.__ACCT_API__ > BUILD_CONFIG.acctApi > 生产
       Supabase origin；请求 POST <基址>/rest/v1/rpc/<rpc名>
       （基址已以 /rest/v1/rpc 结尾则直接拼 rpc 名）。
       本地验证把基址指向 mock，如 http://127.0.0.1:8787。
     - 内部构建（BUILD_CONFIG.internal）默认关闭账号接口，
       绝不连生产；只有显式配置非生产 acctApi（如本地 mock）
       才启用。令牌只存本机（记住登录=localStorage，否则
       sessionStorage），密码绝不落盘。
     - 本地镜像 fy_users_v1/fy_session_v1 与旧逻辑共用，
       存档 key 仍 fy_v2_save_<username>，旧 player1 档首次
       登录迁移改名（原档移保留槽备份，不静默删除）。
     ============================================================ */
  const LS_ACCT_TOKEN = 'fy_acct_token_v1';
  const LS_ACCT_SYNC = 'fy_acct_sync_v1';
  const ACCT_PROD_BASE = 'https://jnjgdsijzpvzzbebsvoe.supabase.co';
  let _acctRpcPrefix = null; /* 成功过的 RPC 前缀缓存（mock 路径兼容） */
  let _acctUploadTimer = null;
  let _acctBootDone = false;
  let _acctState = { user: '', expireAt: 0, permanent: false, cloudAt: 0,
    lastSyncAt: 0, lastError: '', uploading: false };

  function acctApiBase() {
    let b = '';
    try { b = window.__ACCT_API__ || (window.BUILD_CONFIG && BUILD_CONFIG.acctApi) || ''; } catch (e) {}
    b = String(b || '').trim().replace(/\/+$/, '');
    const internal = !!(window.BUILD_CONFIG && BUILD_CONFIG.internal);
    if (!b) return internal ? '' : ACCT_PROD_BASE;
    if (b === 'prod') return ACCT_PROD_BASE; /* F09_PROD_ADAPTER 显式启用生产(冒烟后) */
    if (internal && /supabase\.co/i.test(b)) return '';
    return b;
  }
  function acctEnabled() { return !!acctApiBase(); }
  /* 卡号格式：生产 FY- 多段；本地 mock 预置 TEST- 测试卡仅在非生产
     基址放行，生产基址仍只认 FY-（TEST 卡到生产也会被服务器拒）。 */
  function acctCardFormatOk(c) {
    const s = String(c || '').trim().toUpperCase();
    if (/^(FY|QY)(-[A-Z0-9]{2,}){2,}$/.test(s)) return true;
    const base = acctApiBase();
    return !!base && !/supabase\.co/i.test(base) && /^TEST(-[A-Z0-9]{2,}){2,}$/.test(s);
  }
  function acctRpcUrls(name) {
    const base = acctApiBase();
    if (!base) return [];
    if (_acctRpcPrefix) return [_acctRpcPrefix + '/' + name];
    const roots = [];
    if (/\/rest\/v1\/rpc$/.test(base)) roots.push(base);
    else {
      roots.push(base + '/rest/v1/rpc');
      /* mock 路径兼容：契约路径 404 时才依次试 /rpc/<name>、/<name>；
         404 表示路由不存在、请求未被处理，变异类 RPC 不会重复执行。 */
      if (!/supabase\.co/i.test(base)) { roots.push(base + '/rpc'); roots.push(base); }
    }
    return roots.map(function (r) { return r + '/' + name; });
  }
  function acctRpc(name, params, opts) {
    opts = opts || {};
    /* F09_PROD_ADAPTER: 生产签名翻译层(mock/契约名不变) */
    if (/supabase\.co/i.test(acctApiBase())) {
      const P = params || {};
      if (name === 'acct_recover') return Promise.resolve({ ok: false, error: 'recover_unavailable',
        msg: '恢复码找回暂未开通，请联系群主处理（账号和云存档不受影响）。' });
      const map = { acct_token_login: 'acct_me', acct_status: 'acct_me',
        acct_save_put: 'acct_save_cloud', acct_save_get: 'acct_load_cloud' };
      let body = P;
      if (name === 'acct_register' || name === 'acct_login')
        body = { p_username: P.p_user, p_password: P.p_pass, p_device_id: P.p_device || '' };
      else if (name === 'acct_save_put')
        body = { p_token: P.p_token, p_payload: { save: P.p_save, client_at: P.p_client_at || null } };
      else if (map[name]) body = { p_token: P.p_token };
      const origName = name; name = map[name] || name;
      return acctRpcRaw(name, body, opts).then(function (r) {
        if (r && r.ok) {
          if (r.username && !r.user) r.user = r.username;
          if ('card_expires_at' in r) r.expire_at = r.card_expires_at;
          if (origName === 'acct_save_put') r.server_at = r.updated_at;
          if (origName === 'acct_save_get') {
            r.server_at = r.updated_at;
            if (r.payload && typeof r.payload === 'object' && typeof r.payload.save === 'string') r.save = r.payload.save;
            else if (!r.payload) { r.ok = false; r.error = 'no_save'; }
          }
        }
        return r;
      });
    }
    return acctRpcRaw(name, params, opts);
  }
  function acctRpcRaw(name, params, opts) {
    opts = opts || {};
    const urls = acctRpcUrls(name);
    if (!urls.length) return Promise.resolve({ ok: false, error: 'disabled',
      msg: '内部构建未连接账号接口' });
    const tryOne = function (i) {
      return fetch(urls[i], {
        method: 'POST',
        headers: { 'apikey': SUPABASE_PUBLISHABLE_KEY,
          'Authorization': 'Bearer ' + SUPABASE_PUBLISHABLE_KEY,
          'Content-Type': 'application/json' },
        body: JSON.stringify(params || {}),
        keepalive: !!opts.keepalive,
      }).then(function (r) {
        return r.text().then(function (t) {
          let data = null;
          try { data = t ? JSON.parse(t) : null; } catch (e) {}
          if (r.status === 404 && i + 1 < urls.length) return tryOne(i + 1);
          if (!r.ok) {
            const err = (data && (data.error || data.message)) || ('HTTP ' + r.status);
            return { ok: false, error: String(err), httpStatus: r.status };
          }
          _acctRpcPrefix = urls[i].slice(0, urls[i].length - name.length - 1);
          let d = Array.isArray(data) ? (data[0] || null) : data;
          if (d && typeof d === 'object' && d.ok === undefined &&
              d.data && typeof d.data === 'object') d = d.data;
          return d || { ok: false, error: 'bad_response' };
        });
      });
    };
    return tryOne(0).catch(function (e) {
      return { ok: false, error: 'network',
        msg: '网络原因，卡密未消耗，存档未受影响。请检查网络后重试。' };
    });
  }
  const ACCT_ERR = {
    bad_input: '输入不合规：用户名 4~20 位字母/数字/下划线，密码至少 6 位。',
    user_taken: '这个用户名已被注册，换一个或直接登录。',
    bad_credentials: '用户名或密码不对（或恢复码不对），请核对后重试。',
    locked: '失败次数过多，账号已临时锁定，请稍后再试。',
    rate_limited: '操作太频繁，请稍后再试。',
    bad_token: '登录已失效，请重新登录。',
    expired: '账号时长已到期，绑定新卡密续费后可继续（云存档保留不删）。',
    card_not_found: '卡密无效：服务器查无此卡，请核对是否输错（注意 0/O、1/I）。',
    card_bound_other: '这张卡已绑定其他账号，不能再绑到本账号。',
    code_used: '这张卡已激活过。老玩家请点「老卡迁移」把剩余时长转到账号；如已绑他人账号则不能迁移。', /* BINDFIX */
    card_already_used: '这张卡已激活过。老玩家请点「老卡迁移」把剩余时长转到账号。',
    migrate_unavailable: '老卡迁移服务暂未开通，请联系群主处理（账号和云存档不受影响）。',
    card_used_other_device: '这张卡已在其他设备/账号使用过，无法迁移；如是本人旧卡请联系群主。',
    save_too_big: '存档超过云端 2MB 上限，未能上传（本地存档不受影响）。',
    conflict: '云端已有更新的存档，需要你选择保留哪一份。',
    no_save: '云端暂无存档。',
    disabled: '内部构建未连接账号接口。',
    network: '网络原因，卡密未消耗，存档未受影响。请检查网络后重试。',
  };
  function acctErrMsg(r, fallback) {
    if (!r) return fallback || '操作失败，请重试。';
    if (r.msg) return r.msg;
    return ACCT_ERR[r.error] || fallback || ('操作失败（' + (r.error || '未知') + '），请重试。');
  }
  function acctParseTime(v) {
    if (v == null || v === '') return 0;
    if (typeof v === 'number') return v > 1e12 ? v : (v > 1e9 ? v * 1000 : 0);
    const t = Date.parse(String(v));
    return isFinite(t) ? t : 0;
  }
  function acctFmtDT(ms) {
    if (!ms) return '—';
    const d = new Date(ms), p = function (n) { return ('0' + n).slice(-2); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function acctEsc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;')
      .replace(/</g, '&lt;').replace(/"/g, '&quot;');
  }
  /* ---------- 令牌与本地镜像 ---------- */
  function acctTokenRec() {
    try {
      const a = rd(LS_ACCT_TOKEN, null);
      if (a && a.token) return a;
    } catch (e) {}
    try {
      const s = sessionStorage.getItem(LS_ACCT_TOKEN);
      const b = s ? JSON.parse(s) : null;
      if (b && b.token) return b;
    } catch (e) {}
    return null;
  }
  function acctToken() { const r = acctTokenRec(); return r ? r.token : ''; }
  function acctSetToken(user, token, remember) {
    acctClearToken();
    const rec = { token: token, user: user, at: Date.now(), remember: !!remember };
    try {
      if (remember) localStorage.setItem(LS_ACCT_TOKEN, JSON.stringify(rec));
      else sessionStorage.setItem(LS_ACCT_TOKEN, JSON.stringify(rec));
    } catch (e) {}
    _acctState.user = user;
  }
  function acctClearToken() {
    try { localStorage.removeItem(LS_ACCT_TOKEN); } catch (e) {}
    try { sessionStorage.removeItem(LS_ACCT_TOKEN); } catch (e) {}
  }
  const LS_OFFLINE_ENVELOPE='fy_offline_envelope_v1';
  function acctHash(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)}
  function acctEnvelopeWrite(user,expireAt,serverSig,serverAt){const rec=acctTokenRec();if(!rec)return;const env={v:2,user:user,expireAt:expireAt||0,verifiedAt:serverAt||Date.now(),device:deviceId(),tokenHash:acctHash(rec.token)};if(serverSig)env.serverSig=String(serverSig);try{localStorage.setItem(LS_OFFLINE_ENVELOPE,JSON.stringify(env))}catch(e){}}
  function acctEnvelopeState(rec){try{const raw=localStorage.getItem(LS_OFFLINE_ENVELOPE);if(!raw)return 'none';const env=JSON.parse(raw);if(!env||!rec)return 'invalid';const ok=!env.sig&&env.user===rec.user&&env.device===deviceId()&&env.tokenHash===acctHash(rec.token)&&env.expireAt>Date.now()&&Date.now()-env.verifiedAt<=7*86400000;return ok?'valid':'invalid'}catch(e){return 'invalid'}}
  function acctEnvelopeValid(rec){return acctEnvelopeState(rec)==='valid'}
  function acctEnvelopeDetail(rec){try{const raw=localStorage.getItem(LS_OFFLINE_ENVELOPE);if(!raw)return 'none';const env=JSON.parse(raw);if(!env||!rec||env.sig||env.tokenHash!==acctHash(rec.token))return 'tampered';if(env.user!==rec.user||env.device!==deviceId())return 'stale';return (env.expireAt>Date.now()&&Date.now()-env.verifiedAt<=7*86400000)?'valid':'stale'}catch(e){return 'tampered'}}
  function acctOfflineLegacyAllow(rec){if(acctEnvelopeState(rec)!=='none')return false;try{const k='fy_offline_prompt_at';const last=+localStorage.getItem(k)||0;if(Date.now()-last>7*86400000){localStorage.setItem(k,String(Date.now()));const d=document.createElement('div');d.id='fyOfflinePrompt';d.textContent='请联网完成一次验证';d.style.cssText='position:fixed;top:0;left:0;right:0;z-index:99999;background:#7a2e2e;color:#fff;text-align:center;padding:8px;font-size:14px';(document.body||document.documentElement).appendChild(d)}}catch(e){}return true}
  /* 服务器 expire_at/permanent -> 本地镜像，旧 boot/设置/到期逻辑共用 */
  function acctMirror(user, resp) {
    resp = resp || {};
    const all = A.users();
    const prev = all[user] || {};
    const permanent = !!resp.permanent || !!prev.permanent ||
      (prev.days || 0) >= 36500;
    let expireAt = acctParseTime(resp.expire_at != null ? resp.expire_at : resp.expireAt);
    if (permanent) expireAt = Math.max(expireAt || 0, prev.expireAt || 0,
      Date.now() + 36500 * 86400000);
    all[user] = Object.assign({}, prev, {
      nick: prev.nick || user, since: prev.since || Date.now(),
      expireAt: Math.max(expireAt || 0, prev.expireAt || 0),
      days: permanent ? 36500 : (prev.days || 0),
      test1H: false, acct: true, permanent: permanent,
    });
    wr(LS_USERS, all);
    wr(LS_SESSION, { u: user, at: Date.now() });
    _acctState.user = user;
    _acctState.expireAt = all[user].expireAt;
    _acctState.permanent = permanent;
    const cloudAt = acctParseTime(resp.save_updated_at || resp.server_at);
    if (cloudAt) _acctState.cloudAt = cloudAt;
    acctEnvelopeWrite(user, all[user].expireAt, resp.offline_sig||resp.offlineSig||resp.server_sig, acctParseTime(resp.server_at||resp.verified_at));
    return all[user];
  }
  function acctIsExpired(user) {
    if (A.localValid && A.localValid(user)) return false;
    const acc = A.users()[user];
    if (!acc) return true;
    if (acc.permanent || (acc.days || 0) >= 36500) return false;
    return !acc.expireAt || Date.now() > acc.expireAt;
  }
  function acctWatermark(user) {
    const s = 'fy-acct|' + (user || _acctState.user || '');
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'WM-' + (h >>> 0).toString(36).toUpperCase();
  }
  /* ---------- 旧 player1 存档迁移改名 ---------- */
  function acctMigratePlayer1(user) {
    const out = { migrated: false, reason: '' };
    if (!user || user === 'player1') return out;
    try {
      const oldKey = 'fy_v2_save_player1', newKey = 'fy_v2_save_' + user;
      const oldRaw = localStorage.getItem(oldKey);
      if (!oldRaw) return out;
      if (localStorage.getItem(newKey)) { out.reason = 'target_exists'; return out; }
      localStorage.setItem(newKey, oldRaw);
      const oldMeta = localStorage.getItem(oldKey + '_meta');
      if (oldMeta) localStorage.setItem(newKey + '_meta', oldMeta);
      /* 原档移保留槽备份后删除 player1 键（改名不静默丢档） */
      const bk = 'fy_v2_save_prev_' + Date.now();
      localStorage.setItem(bk, oldRaw);
      if (oldMeta) localStorage.setItem(bk + '_meta', oldMeta);
      localStorage.removeItem(oldKey);
      localStorage.removeItem(oldKey + '_meta');
      out.migrated = true; out.backupKey = bk;
    } catch (e) { out.reason = String(e && e.message || e); }
    return out;
  }
  /* ---------- 本地/云端存档比较与同步 ---------- */
  function acctLocalRaw(user) {
    try { return localStorage.getItem('fy_v2_save_' + user); } catch (e) { return null; }
  }
  function acctLocalMetaAt(user) {
    try {
      const m = JSON.parse(localStorage.getItem('fy_v2_save_' + user + '_meta') || 'null');
      return (m && m.at) || 0;
    } catch (e) { return 0; }
  }
  function acctHash(raw) {
    const s = String(raw || '');
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return s.length + ':' + (h >>> 0).toString(36);
  }
  function acctSyncBase(user) {
    const all = rd(LS_ACCT_SYNC, {});
    return all[user] || null;
  }
  function acctSetSyncBase(user, cloudAt, raw) {
    const all = rd(LS_ACCT_SYNC, {});
    all[user] = { cloudAt: cloudAt || 0, hash: acctHash(raw), at: Date.now() };
    wr(LS_ACCT_SYNC, all);
    if (cloudAt) _acctState.cloudAt = cloudAt;
    _acctState.lastSyncAt = Date.now();
  }
  function acctWriteLocalSave(user, raw, atMs) {
    const key = 'fy_v2_save_' + user;
    localStorage.setItem(key, raw);
    let meta = {};
    try { meta = JSON.parse(localStorage.getItem(key + '_meta') || '{}') || {}; } catch (e) {}
    meta.at = atMs || Date.now();
    meta.tabId = window.__tabId || meta.tabId;
    meta.seq = (window.__knownSaveSeq || meta.seq || 0) + 1;
    window.__knownSaveSeq = meta.seq;
    try {
      const o = JSON.parse(raw);
      if (o && o.player) { meta.name = o.player.name; meta.rank = o.player.rank; }
      meta.year = o.year; meta.month = o.month; meta.day = o.day;
    } catch (e) {}
    localStorage.setItem(key + '_meta', JSON.stringify(meta));
  }
  function acctSaveSummary(raw) {
    try {
      const o = JSON.parse(raw);
      const p = (o && o.player) || {};
      const pos = p.position || {};
      return { name: p.name || '—', title: pos.title || p.rank || '科员',
        date: (o.year || '—') + '年' + (o.month || '—') + '月' };
    } catch (e) { return { name: '—', title: '—', date: '—' }; }
  }
  /* 冲突弹窗二选一：返回 Promise<'cloud'|'local'>，不选不覆盖任何一边 */
  function acctConflictDialog(user, localRaw, localAt, cloudRaw, cloudAt) {
    return new Promise(function (resolve) {
      const ls = acctSaveSummary(localRaw), cs = acctSaveSummary(cloudRaw);
      const wrap = document.createElement('div');
      wrap.id = 'acctConflict';
      /* boot 期冲突：先关加载层并停看门狗，否则 bootLoader(z99999) 盖住
         弹窗不可点、看门狗还会自动重载打断选择 */
      try { if (window.__boot) window.__boot.done(); } catch (e) {}
      wrap.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(21,14,24,.72);' +
        'display:flex;align-items:center;justify-content:center;padding:20px';
      wrap.innerHTML =
        '<div style="background:#FFFDF8;border-radius:16px;max-width:360px;width:100%;' +
        'padding:20px 18px;color:#2F2A33;font-size:15px;line-height:1.7">' +
        '<div style="font-size:17px;margin-bottom:6px">发现两份不同的存档</div>' +
        '<p style="margin:0 0 12px;color:#6B5F52">本机和云端各有一份进度，无法自动判断保留哪份。' +
        '请选择一份，另一份将被覆盖（选择前两边都不会被改动）。</p>' +
        '<div style="border:1px solid #E7E0D4;border-radius:12px;padding:10px 12px;margin-bottom:8px">' +
        '<b>云端存档</b> · ' + acctEsc(cs.name) + '（' + acctEsc(cs.title) + '）<br>' +
        '游戏时间 ' + acctEsc(cs.date) + ' · 保存于 ' + acctFmtDT(cloudAt) + '</div>' +
        '<div style="border:1px solid #E7E0D4;border-radius:12px;padding:10px 12px;margin-bottom:14px">' +
        '<b>本机存档</b> · ' + acctEsc(ls.name) + '（' + acctEsc(ls.title) + '）<br>' +
        '游戏时间 ' + acctEsc(ls.date) + ' · 保存于 ' + acctFmtDT(localAt) + '</div>' +
        '<button type="button" id="acctConflictCloud" style="width:100%;min-height:48px;border:0;' +
        'border-radius:12px;background:#6D5BD6;color:#fff;font:inherit;margin-bottom:8px">用云端存档（覆盖本机）</button>' +
        '<button type="button" id="acctConflictLocal" style="width:100%;min-height:48px;' +
        'border:1.5px solid #D8D0FF;border-radius:12px;background:#fff;color:#6D5BD6;font:inherit">' +
        '用本机存档（覆盖云端）</button></div>';
      document.body.appendChild(wrap);
      wrap.querySelector('#acctConflictCloud').onclick = function () {
        wrap.remove(); resolve('cloud');
      };
      wrap.querySelector('#acctConflictLocal').onclick = function () {
        wrap.remove(); resolve('local');
      };
    });
  }
  function acctGzipB64(raw){if(!window.CompressionStream)return Promise.resolve(null);try{var cs=new CompressionStream('gzip');var w=cs.writable.getWriter();w.write(new TextEncoder().encode(raw));w.close();return new Response(cs.readable).arrayBuffer().then(function(buf){var b=new Uint8Array(buf),bin='';for(var i=0;i<b.length;i+=8192)bin+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return 'gz1:'+btoa(bin)}).catch(function(){return null})}catch(e){return Promise.resolve(null)}}
  function acctGunzip(s){if(!s||s.indexOf('gz1:')!==0||!window.DecompressionStream)return Promise.resolve(s);try{var bin=atob(s.slice(4)),b=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);var ds=new DecompressionStream('gzip');var w=ds.writable.getWriter();w.write(b);w.close();return new Response(ds.readable).text().catch(function(){return s})}catch(e){return Promise.resolve(s)}}
  function acctUploadNow(force, keepalive) {
    const rec = acctTokenRec();
    if (!rec || !acctEnabled()) return Promise.resolve({ ok: false, error: 'bad_token' });
    const user = rec.user;
    const raw = acctLocalRaw(user);
    if (!raw) return Promise.resolve({ ok: false, error: 'no_save', msg: '本机暂无存档可上传。' });
    if (raw.length > 2 * 1024 * 1024)
      return Promise.resolve({ ok: false, error: 'save_too_big', msg: ACCT_ERR.save_too_big });
    /* client_at = 本机存档所基于的云版本时间（取本地 meta 与已知云时间的
       较大者）：防抖 10 秒使 server_at 晚于本地 meta，若直接传 meta，
       下一次正常上传会被误判冲突；他设备上传了更新版时 server_at 大于
       本机已知云时间，仍正确返回 conflict。 */
    const _base = acctSyncBase(user);
    const localAt = Math.max(acctLocalMetaAt(user) || 0,
      _acctState.cloudAt || 0, (_base && _base.cloudAt) || 0) || Date.now();
    _acctState.uploading = true;
    return acctGzipB64(raw).then(function(payload){window.__ACCT_GZIP={before:new Blob([raw]).size,after:payload?payload.length:raw.length};if((payload||raw).length>1048576){_acctState.uploading=false;_acctState.lastError='存档压缩后仍超过1MB，已存本机，云同步稍后自动重试';if(typeof window.toast==='function')window.toast(_acctState.lastError);return{ok:false,error:'payload_too_large',msg:_acctState.lastError}}return acctRpc('acct_save_put', {
      p_token: rec.token, p_save: raw,
      p_client_at: new Date(localAt).toISOString(), p_force: !!force,
      p_save: payload||raw,
    }, { keepalive: keepalive });}).then(function (r) {
      _acctState.uploading = false;
      if (r && r.ok) {
        const serverAt = acctParseTime(r.server_at) || Date.now();
        acctSetSyncBase(user, serverAt, raw);
        _acctState.lastError = ''; _acctState.uploadFails = 0;
        return { ok: true, server_at: r.server_at, cloudAt: serverAt };
      }
      _acctState.uploadFails = (_acctState.uploadFails || 0) + 1;
      _acctState.lastError = '已存本机，云同步稍后自动重试（' + acctErrMsg(r) + '）';
      return r || { ok: false, error: 'network' };
    });
  }
  /* 存档写入后防抖 10 秒自动上传；切后台时立即 flush（keepalive） */
  function acctScheduleUpload() {
    if (!acctEnabled() || !acctToken()) return;
    if ((_acctState.uploadFails || 0) >= 3) return; /* 连续失败3次停自动重试，下次进游戏(重载)再试 */
    if (_acctUploadTimer) clearTimeout(_acctUploadTimer);
    _acctUploadTimer = setTimeout(function () {
      _acctUploadTimer = null;
      acctUploadNow(false).then(function (r) {
        if (r && !r.ok && r.error === 'conflict') acctSyncAfterLogin();
        else if (r && !r.ok && window.toast && r.error !== 'no_save')
          if (typeof window.toast === 'function') window.toast('已存本机，云同步稍后自动重试');
      });
    }, 10000);
    window.__ACCT_UPLOAD_SCHEDULED_AT__ = Date.now();
  }
  try {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden' && _acctUploadTimer) {
        clearTimeout(_acctUploadTimer); _acctUploadTimer = null;
        acctUploadNow(false, true);
      }
    });
  } catch (e) {}
  /* 登录后同步：新者胜（以同步基线判断哪边改过），两边都改过/无基线
     且内容不同 -> 冲突弹窗二选一。返回 {ok, action}。 */
  function acctSyncAfterLogin() {
    const rec = acctTokenRec();
    if (!rec || !acctEnabled()) return Promise.resolve({ ok: false, action: 'disabled' });
    const user = rec.user;
    acctMigratePlayer1(user);
    return acctRpc('acct_save_get', { p_token: rec.token }).then(function (r) {
      const localRaw = acctLocalRaw(user);
      const localAt = acctLocalMetaAt(user);
      if (!r || !r.ok) {
        if (r && r.error === 'no_save') {
          if (localRaw) return acctUploadNow(false).then(function (u) {
            return { ok: !!(u && u.ok), action: 'uploaded-local', resp: u };
          });
          return { ok: true, action: 'empty' };
        }
        if (r && r.error === 'expired') return { ok: false, action: 'expired', resp: r };
        return { ok: false, action: 'error', resp: r, msg: acctErrMsg(r) };
      }
      const cloudRaw0 = typeof r.save === 'string' ? r.save : JSON.stringify(r.save);
      return acctGunzip(cloudRaw0).then(function(cloudRaw){
      const cloudAt = acctParseTime(r.server_at);
      _acctState.cloudAt = cloudAt;
      if (!localRaw) {
        acctWriteLocalSave(user, cloudRaw, cloudAt);
        acctSetSyncBase(user, cloudAt, cloudRaw);
        return { ok: true, action: 'downloaded-cloud' };
      }
      if (acctHash(localRaw) === acctHash(cloudRaw)) {
        acctSetSyncBase(user, cloudAt, cloudRaw);
        return { ok: true, action: 'same' };
      }
      const base = acctSyncBase(user);
      const localChanged = !base || base.hash !== acctHash(localRaw);
      const cloudChanged = !base || (cloudAt && base.cloudAt && cloudAt !== base.cloudAt) ||
        (base && base.hash !== acctHash(cloudRaw));
      if (base && localChanged && !cloudChanged) {
        return acctUploadNow(false).then(function (u) {
          return { ok: !!(u && u.ok), action: 'uploaded-newer-local', resp: u };
        });
      }
      if (localAt && cloudAt && localAt > cloudAt) { return acctUploadNow(false).then(function(u){return {ok:!!(u&&u.ok),action:'local-newer-no-overwrite',resp:u}}); }
      if (base && cloudChanged && !localChanged) {
        acctWriteLocalSave(user, cloudRaw, cloudAt);
        acctSetSyncBase(user, cloudAt, cloudRaw);
        return { ok: true, action: 'downloaded-newer-cloud' };
      }
      try{var _ld=JSON.parse(localRaw),_cd=JSON.parse(cloudRaw);if((_ld.year*12+_ld.month)>(_cd.year*12+_cd.month)){return acctUploadNow(true).then(function(u){return{ok:!!(u&&u.ok),action:'local-game-date-newer',resp:u}});}}catch(e){}
      /* 两边都有且内容不同、无可信基线 -> 二选一，不静默覆盖 */
      return acctConflictDialog(user, localRaw, localAt, cloudRaw, cloudAt)
        .then(function (choice) {
          if (choice === 'cloud') {
            acctWriteLocalSave(user, cloudRaw, cloudAt);
            acctSetSyncBase(user, cloudAt, cloudRaw);
            return { ok: true, action: 'conflict-cloud' };
          }
          return acctUploadNow(true).then(function (u) {
            return { ok: !!(u && u.ok), action: 'conflict-local', resp: u };
          });
        });
      });
    });
  }
  /* ---------- 账号操作 ---------- */
  function acctBindCard(code, mode) { /* BINDFIX mode: bind新卡/migrate老卡/空自动 */
    const rec = acctTokenRec();
    const c = String(code || '').trim().toUpperCase();
    if (!rec) return Promise.resolve({ ok: false, error: 'bad_token',
      msg: '请先登录账号再绑卡。' });
    if (!c) return Promise.resolve({ ok: false, msg: '请输入卡密。' });
    if (!acctCardFormatOk(c))
      return Promise.resolve({ ok: false,
        msg: '卡密格式不正确：应为 FY/QY-XXXX-XXXX-XXXX 形式，请核对后重输。' });
    if (!storageProbe())
      return Promise.resolve({ ok: false,
        msg: '当前浏览器无法保存登录状态（可能是QQ/微信内置浏览器或隐私模式），' +
          '为避免卡密绑定后本地丢失，已阻止绑卡、卡密未消耗。请在夸克/Safari/Chrome 打开再操作。' });
    const doBind = function (fn) {
      return acctRpc(fn, { p_token: rec.token, p_code: c });
    };
    const first = mode === 'migrate' ? doBind('acct_migrate_card')
      : doBind('acct_bind_card');
    return first.then(function (r) {
        /* BINDFIX 已用卡自动转迁移,不再报code_used */
        if (r && !r.ok && mode !== 'migrate' &&
            (r.error === 'code_used' || r.error === 'card_already_used' ||
             r.error === 'card_used_other_device')) {
          return doBind('acct_migrate_card').then(function (m) {
            if (m && m.ok) return Object.assign({}, m, { migrated: true });
            if (m && (m.error === 'PGRST202' || m.httpStatus === 404))
              return { ok: false, error: 'migrate_unavailable' };
            return m;
          });
        }
        if (r && !r.ok && mode === 'migrate' &&
            (r.error === 'PGRST202' || r.httpStatus === 404))
          return { ok: false, error: 'migrate_unavailable' };
        return r;
      }).then(function (r) {
        if (r && r.ok) {
          acctMirror(rec.user, r);
          try {
            if (window.__CARDMEM && __CARDMEM.rememberOn())
              __CARDMEM.save(c, _acctState.expireAt);
          } catch (e) {}
          return Object.assign({}, r, { ok: true,
            msg: r.migrated
              ? '老卡迁移成功：剩余时长已转到你的账号，这张卡此后只绑本账号。'
              : '绑卡成功，时长已叠加到账号。' });
        }
        return Object.assign({}, r, { ok: false, msg: acctErrMsg(r) });
      });
  }
  function acctLogoutRemote() {
    const rec = acctTokenRec();
    const done = function () {
      acctClearToken();
      try { localStorage.removeItem(LS_SESSION); } catch (e) {}
      _acctState.user = '';
    };
    if (!rec || !acctEnabled()) { done(); return Promise.resolve({ ok: true }); }
    return acctRpc('acct_logout', { p_token: rec.token })
      .then(function (r) { done(); return r; })
      .catch(function () { done(); return { ok: true }; });
  }
  /* 启动时令牌自动登录 + 云同步；失败不挡本地流程（过期走续卡页，
     令牌失效清会话回登录页，网络异常保留本地镜像进游戏）。 */
  function acctBootSync() {
    if (_acctBootDone) return Promise.resolve(window.__TOKEN_GATE !== false);
    _acctBootDone = true;
    if (!acctEnabled()) return Promise.resolve(true);
    const rec = acctTokenRec();
    if (!rec) {
      try {
        const cur = A.current();
        const acc = cur && A.users()[cur.user];
        if (cur && acc && acc.acct) { localStorage.removeItem(LS_SESSION); window.__TOKEN_GATE=false; return Promise.resolve(false); }
      } catch (e) {}
      window.__TOKEN_GATE=true; return Promise.resolve(true);
    }
    /* 旧令牌容错: 服务端轮换/单会话使旧token被判bad_token时, 若本机封套
       tokenHash与当前token一致, 证明此token曾在本机通过服务端校验, 不清
       token/session并放行(7天内); 改token一位则hash不符= tampered, 清除拒绝。
       瞬时错误(HTTP5xx/429/PGRST/bad_response/network)先重试一次, 仍失败
       保留token/session, 不再因发版/抖动把全体玩家踢回登录。 */
    const detail = acctEnvelopeDetail(rec);
    const keepAllow = function () { window.__TOKEN_GATE=true; return true; };
    const keepRefuse = function () { window.__TOKEN_GATE=false; return false; };
    const clearRefuse = function () {
      acctClearToken();
      try { localStorage.removeItem(LS_SESSION); } catch (e) {}
      window.__TOKEN_GATE=false; return false;
    };
    const handle = function (r, retried) {
      if (r && r.ok) {
        const user = r.user || rec.user;
        const nt = r.token || r.new_token || r.newToken;
        if (nt && nt !== rec.token) acctSetToken(user, nt, !!rec.remember);
        acctMirror(user, r); acctMigratePlayer1(user);
        if (acctIsExpired(user)) return keepRefuse();
        window.__TOKEN_GATE=true;
        return acctSyncAfterLogin().then(function () { return true; }, function () { return true; });
      }
      const err = String((r && r.error) || '');
      const transient = !r || err === 'network' || err === 'bad_response' ||
        err === 'rate_limited' || err === 'disabled' || /^PGRST/.test(err) ||
        /^HTTP (429|5\d\d)$/.test(err) || ((r && r.httpStatus) || 0) >= 500 ||
        (r && r.httpStatus) === 429;
      if (transient && !retried) {
        return new Promise(function (res) { setTimeout(res, 800); })
          .then(function () { return acctRpc('acct_token_login', { p_token: rec.token, p_device: deviceId() }); })
          .then(function (r2) { return handle(r2, true); },
                function () { return handle({ ok: false, error: 'network' }, true); });
      }
      if (err === 'expired' || err === 'locked') return keepRefuse();
      if (detail === 'valid') return keepAllow();
      if (detail === 'none' && transient) { acctOfflineLegacyAllow(rec); return keepAllow(); }
      if (detail === 'stale') return keepRefuse();
      if (transient && detail !== 'tampered') return keepRefuse();
      return clearRefuse();
    };
    return acctRpc('acct_token_login', { p_token: rec.token, p_device: deviceId() })
      .then(function (r) { return handle(r, false); },
            function () { return handle({ ok: false, error: 'network' }, false); });
  }
  /* ---------- 激活页三入口 ---------- */
  function acctAuthBody(m) {
    const tab = function (mode, label) {
      return '<button type="button" data-authtab="' + mode + '"' +
        (m === mode ? ' class="on"' : '') + '>' + label + '</button>';
    };
    let body = '';
    if (m === 'register' || m === 'migrate') {
      body =
        (m === 'migrate'
          ? '<p class="authHint" style="text-align:left;margin:0 0 12px;line-height:1.8">' +
            '老玩家迁移：先注册账号，再填你原来激活用的那张卡。首次绑定会把卡的剩余时长' +
            '转到账号上（永久卡仍为永久），此后换手机只需登录账号，卡不能再绑给别人。' +
            '本机旧存档会一并迁到新账号名下。</p>'
          : '<p class="authHint" style="text-align:left;margin:0 0 12px;line-height:1.8">' +
            '注册账号后存档自动同步云端，换手机、清浏览器数据后登录账号即可恢复。' +
            '注册成功会给出恢复码（只显示一次），请务必保存。</p>') +
        '<label class="authField"><span>用户名（4~20 位字母/数字/下划线）</span>' +
        '<input id="auUser" type="text" autocomplete="username" maxlength="20" placeholder="例如 player2026"></label>' +
        '<label class="authField"><span>密码（至少 6 位）</span>' +
        '<input id="auPass" type="password" autocomplete="new-password" placeholder="设置登录密码"></label>' +
        '<label class="authField"><span>' + (m === 'migrate' ? '原来激活用的卡密' : '卡密') + '</span>' +
        '<input id="auCode" type="text" placeholder="FY-XXXX-XXXX-XXXX" maxlength="24" style="text-transform:uppercase"></label>' +
        '<div class="authErr" id="auErr"></div>' +
        '<button class="authBtn" id="auGo">' + (m === 'migrate' ? '注 册 并 迁 移' : '注 册 并 绑 卡') + '</button>' +
        '<p class="authHint">卡密私聊群主购买 · 季卡90天10元 / 年卡30元 / 永久50元</p>';
    } else if (m === 'recover') {
      body =
        '<p class="authHint" style="text-align:left;margin:0 0 12px;line-height:1.8">' +
        '用注册时保存的恢复码重置密码。重置后旧恢复码与旧登录令牌全部失效，' +
        '会给你一个新的恢复码（只显示一次）。</p>' +
        '<label class="authField"><span>用户名</span>' +
        '<input id="auUser" type="text" autocomplete="username" maxlength="20"></label>' +
        '<label class="authField"><span>恢复码</span>' +
        '<input id="auRecovery" type="text" placeholder="XXXX-XXXX-XXXX" maxlength="20" style="text-transform:uppercase"></label>' +
        '<label class="authField"><span>新密码（至少 6 位）</span>' +
        '<input id="auNewPass" type="password" autocomplete="new-password"></label>' +
        '<div class="authErr" id="auErr"></div>' +
        '<button class="authBtn" id="auGo">重 置 密 码</button>' +
        '<p class="authHint"><a href="#" id="auBackLogin" style="color:#8a6a33">返回登录</a></p>';
    } else {
      body =
        '<label class="authField"><span>用户名</span>' +
        '<input id="auUser" type="text" autocomplete="username" maxlength="20" placeholder="注册时的用户名"></label>' +
        '<label class="authField"><span>密码</span>' +
        '<input id="auPass" type="password" autocomplete="current-password" placeholder="登录密码"></label>' +
        '<label style="display:flex;align-items:center;gap:8px;min-height:44px;font-size:13.5px;color:#6b5f52">' +
        '<input id="auRemember" type="checkbox" checked style="width:20px;height:20px;accent-color:#6D5BD6">' +
        '记住登录（本机保存令牌 30 天，不保存密码）</label>' +
        '<div class="authErr" id="auErr"></div>' +
        '<button class="authBtn" id="auGo">登 录 并 开 始</button>' +
        '<button type="button" data-authtab="migrate" style="width:100%;min-height:52px;margin:10px 0 4px;border:2px solid #7a3540;border-radius:12px;background:#fff;color:#7a3540;font-size:17px;font-weight:700;cursor:pointer">老玩家迁移（原卡剩余时长转账号）</button>' + /* NETP0 首屏大按钮 */
        '<p class="authHint">还没有账号？点上方「注册」。<br>' +
        '<a href="#" id="auForgot" style="color:#8a6a33">忘记密码，用恢复码重置</a></p>';
    }
    return '<div class="authTabs" id="acctTabs">' + tab('login', '登录') +
      tab('register', '注册') + tab('migrate', '老玩家迁移') + '</div>' + body;
  }
  /* 恢复码展示：确认已保存后才继续 */
  function acctShowRecovery(host, code, onDone) {
    host.innerHTML =
      '<div class="authWrap"><div class="authCard" style="max-width:360px;padding:26px 22px">' +
      '<h1 style="margin:0 0 6px;font-size:20px;letter-spacing:4px;text-align:center">保存恢复码</h1>' +
      '<p style="font-size:13.5px;line-height:1.8;color:#6b5f52;margin:0 0 14px">' +
      '这是你账号的恢复码，<b>只显示这一次</b>。忘记密码时凭它重置；' +
      '请截图或抄下来妥善保存，不要发给任何人。</p>' +
      '<div id="acctRecoveryCode" style="font-size:20px;letter-spacing:2px;text-align:center;' +
      'background:#F6F3FF;border:1.5px dashed #6D5BD6;border-radius:12px;padding:14px 8px;' +
      'margin-bottom:12px;word-break:break-all">' + acctEsc(code) + '</div>' +
      '<button type="button" id="acctRecoveryCopy" class="authBtn" style="margin-bottom:12px">复制恢复码</button>' +
      '<label style="display:flex;align-items:center;gap:8px;min-height:44px;font-size:15px">' +
      '<input id="acctRecoveryConfirm" type="checkbox" style="width:20px;height:20px;accent-color:#6D5BD6">' +
      '我已保存恢复码</label>' +
      '<div class="authErr" id="auErr"></div>' +
      '<button type="button" id="acctRecoveryGo" class="authBtn" disabled ' +
      'style="opacity:.45">继 续</button></div></div>';
    host.style.display = 'block';
    const chk = document.getElementById('acctRecoveryConfirm');
    const go = document.getElementById('acctRecoveryGo');
    chk.onchange = function () {
      go.disabled = !chk.checked;
      go.style.opacity = chk.checked ? '' : '.45';
    };
    document.getElementById('acctRecoveryCopy').onclick = function () {
      const err = document.getElementById('auErr');
      const done = function () { if (err) { err.style.color = '#2E7D43'; err.textContent = '已复制，请粘贴保存到安全的地方。'; } };
      if (navigator.clipboard && navigator.clipboard.writeText)
        navigator.clipboard.writeText(code).then(done).catch(function () {
          if (err) err.textContent = '复制失败，请手动抄下恢复码。';
        });
      else if (err) err.textContent = '请手动抄下恢复码。';
    };
    go.onclick = function () { if (chk.checked && onDone) onDone(); };
  }
  /* 已登录但未绑卡/已过期：绑卡屏（绑卡前不进游戏，云存档保留） */
  function acctShowBindScreen(host, user, msg, onOK, prefillCode) {
    host.innerHTML =
      '<div class="authWrap"><div class="authCard" style="max-width:360px;padding:26px 22px">' +
      '<h1 style="margin:0 0 6px;font-size:20px;letter-spacing:4px;text-align:center">绑定卡密</h1>' +
      '<p style="font-size:13.5px;line-height:1.8;color:#6b5f52;margin:0 0 12px">' +
      '账号 <b>' + acctEsc(user) + '</b> 已登录。' + acctEsc(msg || '') +
      '绑定卡密后时长记在账号上，换设备登录即可继续，云存档不会丢失。</p>' +
      '<label class="authField"><span>卡密</span>' +
      '<input id="auCode" type="text" placeholder="FY-XXXX-XXXX-XXXX" maxlength="24" ' +
      'style="text-transform:uppercase" value="' + acctEsc(prefillCode || '') + '"></label>' +
      '<div class="authErr" id="auErr"></div>' +
      '<button type="button" id="acctBindGo" class="authBtn">新 卡 绑 定 并 开 始</button>' +
      '<button type="button" id="acctMigrateGo" class="authBtn" ' +
      'style="margin-top:10px;background:#fff;color:#6D5BD6;border:1.5px solid #6D5BD6">' +
      '老 卡 迁 移（已激活的卡）</button>' +
      '<p class="authHint">新买的卡点「新卡绑定」；以前激活用过的卡点「老卡迁移」，' +
      '剩余时长转到账号。填错也不怕：已用卡会自动转迁移。</p>' +
      '<p class="authHint">卡密私聊群主购买 · 季卡90天10元 / 年卡30元 / 永久50元<br>' +
      '<a href="#" id="acctBindLogout" style="color:#8a6a33">退出账号，换一个登录</a></p>' +
      '</div></div>';
    host.style.display = 'block';
    const btn = document.getElementById('acctBindGo');
    const migBtn = document.getElementById('acctMigrateGo');
    const err = document.getElementById('auErr');
    const runBind = function (mode, b, busyTxt, idleTxt) {
      const code = (document.getElementById('auCode') || {}).value || '';
      btn.disabled = true; if (migBtn) migBtn.disabled = true;
      b.textContent = busyTxt;
      acctBindCard(code, mode).then(function (r) {
        btn.disabled = false; if (migBtn) migBtn.disabled = false;
        b.textContent = idleTxt;
        if (!r || !r.ok) { if (err) err.textContent = acctErrMsg(r); return; }
        if (err) { err.style.color = '#2E7D43'; err.textContent = r.msg || '成功'; }
        if (onOK) onOK(r);
      });
    };
    btn.onclick = function () { runBind('bind', btn, '正在绑卡…', '新 卡 绑 定 并 开 始'); };
    if (migBtn) migBtn.onclick = function () {
      runBind('migrate', migBtn, '正在迁移…', '老 卡 迁 移（已激活的卡）');
    };
    document.getElementById('acctBindLogout').onclick = function (e) {
      e.preventDefault();
      acctLogoutRemote().then(function () {
        host.innerHTML = window.renderAuth('login');
        window.bindAuth(onOK);
      });
    };
  }

  /* ---------- 账号入口卡片(继续页/更多页/设置页共用) ---------- */
  function acctEntryHtml() {
    const rec = acctTokenRec();
    const wrap = 'margin:14px 0 0;padding:14px;border:1.5px solid #D8D0FF;' +
      'border-radius:14px;background:#F6F3FF;text-align:left';
    const btn = 'flex:1;min-height:46px;border-radius:12px;font:inherit;' +
      'font-size:15px;cursor:pointer;padding:0 4px;white-space:nowrap';
    if (rec && rec.user) {
      const user = rec.user;
      const acc = (A.users() || {})[user] || {};
      const perm = _acctState.permanent || acc.permanent || (acc.days || 0) >= 36500;
      const expAt = _acctState.expireAt || acc.expireAt || 0;
      const expTxt = perm ? '永久有效'
        : (expAt ? '有效期至 ' + fmtDate(expAt) : '未绑卡');
      const cloudTxt = _acctState.cloudAt
        ? '云存档 ' + acctFmtDT(_acctState.cloudAt) : '云存档尚未同步';
      return '<div class="acctEntry" style="' + wrap + '">' +
        '<div style="display:flex;align-items:center;gap:8px">' +
        '<b style="font-size:17px;color:#2F2A33">云账号已登录</b>' +
        '<span style="margin-left:auto;font-size:12.5px;color:#2E7D43">● 云同步开启</span></div>' +
        '<div style="font-size:13.5px;line-height:1.8;color:#4A4238;margin-top:6px">' +
        '账号 <b>' + acctEsc(user) + '</b> · ' + acctEsc(expTxt) + '<br>' +
        acctEsc(cloudTxt) + '，换手机登录账号即可恢复。</div>' +
        '<div style="display:flex;gap:8px;margin-top:10px">' +
        '<button type="button" data-acct-sync style="' + btn +
        ';border:0;background:#6D5BD6;color:#fff">立即同步云存档</button></div>' +
        '<div data-acct-msg style="font-size:12.5px;min-height:16px;margin-top:6px;color:#6b5f52"></div></div>';
    }
    return '<div class="acctEntry" style="' + wrap + '">' +
      '<div style="display:flex;align-items:center;gap:8px">' +
      '<b style="font-size:17px;color:#2F2A33">云账号</b>' +
      '<span style="margin-left:auto;font-size:12.5px;color:#8A6A33">未登录</span></div>' +
      '<p style="font-size:13.5px;line-height:1.75;color:#6b5f52;margin:6px 0 0">' +
      '登录或注册账号后存档自动同步云端，换手机、清浏览器数据后登录即可恢复。' +
      '老玩家选「老玩家迁移」绑原卡，剩余时长转到账号。不登录也能继续玩本机存档。</p>' +
      (acctEnabled() ? '' :
        '<p style="font-size:12.5px;line-height:1.7;color:#A5463E;margin:6px 0 0">' +
        '当前为内部构建，未连接生产账号接口，点按钮可看页面但不能真登录。</p>') +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
      '<button type="button" data-acct-entry="login" style="' + btn +
      ';border:0;background:#6D5BD6;color:#fff">登录账号</button>' +
      '<button type="button" data-acct-entry="register" style="' + btn +
      ';border:1.5px solid #6D5BD6;background:#fff;color:#6D5BD6">注册</button>' +
      '<button type="button" data-acct-entry="migrate" style="' + btn +
      ';border:1.5px solid #6D5BD6;background:#fff;color:#6D5BD6">老玩家迁移</button>' +
      '</div></div>';
  }
  function acctOpenEntry(mode) {
    const host = document.getElementById('authHost');
    if (!host || !window.renderAuth) return false;
    const mh = document.getElementById('modalHost');
    if (mh) mh.innerHTML = '';
    window.__acctEntryBack = true; /* 关闭账号页刷新回继续页/游戏, 不丢存档 */
    host.innerHTML = window.renderAuth(mode || 'login');
    host.style.display = 'block';
    window.scrollTo(0, 0);
    if (window.bindAuth) window.bindAuth(function () { location.reload(); });
    return true;
  }
  /* 全局委托: 继续页/更多页/设置页入口按钮统一处理 */
  if (!window.__acctEntryBound) {
    window.__acctEntryBound = true;
    document.addEventListener('click', function (e) {
      const t = e.target;
      const entry = t.closest && t.closest('[data-acct-entry]');
      if (entry) {
        e.preventDefault();
        acctOpenEntry(entry.getAttribute('data-acct-entry'));
        return;
      }
      const sync = t.closest && t.closest('[data-acct-sync]');
      if (sync && !sync.disabled) {
        e.preventDefault();
        const card = sync.closest('.acctEntry');
        const msg = card && card.querySelector('[data-acct-msg]');
        sync.disabled = true;
        if (msg) msg.textContent = '正在同步…';
        acctSyncAfterLogin().then(function (r) {
          if (r && r.ok && (r.action === 'downloaded-cloud' ||
              r.action === 'downloaded-newer-cloud' || r.action === 'conflict-cloud')) {
            if (msg) msg.textContent = '已用云端存档覆盖本机，正在刷新…';
            setTimeout(function () { location.reload(); }, 600);
            return null;
          }
          return acctUploadNow(false);
        }).then(function (u) {
          sync.disabled = false;
          if (!u) return;
          if (msg) msg.textContent = u.ok
            ? '同步成功，云存档时间 ' + acctFmtDT(_acctState.cloudAt)
            : '同步未成功：' + acctErrMsg(u) + '（本地存档不受影响）';
        }).catch(function () {
          sync.disabled = false;
          if (msg) msg.textContent = '同步未成功：网络异常（本地存档不受影响）。';
        });
      }
    });
  }
  /* ---------- 设置页账号区 ---------- */
  function acctBindSettings() {
    const host = document.getElementById('acctSettings');
    if (!host) return;
    const cur = A.current() || {};
    const rec = acctTokenRec();
    if (!rec) {
      host.innerHTML = acctEntryHtml();
      return;
    }
    const user = rec.user || cur.user || '';
    const expTxt = _acctState.permanent || (cur.days || 0) >= 36500
      ? '永久有效' : (cur.expireAt ? '有效期至 ' + fmtDate(cur.expireAt) : '未绑卡');
    host.innerHTML =
      '<div class="kv"><span>账号</span><span><b>' + acctEsc(user) + '</b> · ' +
        acctEsc(acctWatermark(user)) + '</span></div>' +
      '<div class="kv"><span>账号到期</span><span><b>' + acctEsc(expTxt) + '</b></span></div>' +
      '<div class="kv"><span>云存档时间</span><span id="acctCloudAt">' +
        (_acctState.cloudAt ? acctFmtDT(_acctState.cloudAt) : '尚未同步') + '</span></div>' +
      '<div style="display:flex;gap:8px;margin:10px 0 0">' +
      '<button class="btn sm ghost" id="acctSyncNow" style="flex:1;min-height:44px">立即同步</button>' +
      '<button class="btn sm ghost" id="acctRecoverEntry" style="flex:1;min-height:44px">恢复码重置密码</button>' +
      '<button class="btn sm ghost" id="acctLogoutBtn" style="flex:1;min-height:44px;color:#a5463e">退出登录</button></div>' +
      '<div id="acctSyncMsg" style="font-size:12.5px;min-height:16px;margin-top:6px;color:#6b5f52"></div>' +
      '<div id="acctRecoverBox" style="display:none;margin-top:8px">' +
      '<input id="acctRecCode" type="text" placeholder="恢复码 XXXX-XXXX-XXXX" maxlength="20" ' +
      'style="width:100%;box-sizing:border-box;padding:8px 11px;border:1px solid var(--line);' +
      'border-radius:8px;font:inherit;text-transform:uppercase;margin-bottom:8px">' +
      '<input id="acctRecNewPass" type="password" placeholder="新密码（至少 6 位）" ' +
      'style="width:100%;box-sizing:border-box;padding:8px 11px;border:1px solid var(--line);' +
      'border-radius:8px;font:inherit;margin-bottom:8px">' +
      '<button class="btn primary wide" id="acctRecGo">用恢复码重置密码</button>' +
      '<div id="acctRecMsg" style="font-size:12.5px;line-height:1.7;margin-top:8px"></div></div>' +
      '<p class="sm dim" style="margin:8px 0 0;line-height:1.7">下方输入新卡密即绑卡续费，时长叠加到账号；' +
      '存档写入后 10 秒自动上传云端，也可点「立即同步」。</p>';
    const msg = document.getElementById('acctSyncMsg');
    document.getElementById('acctSyncNow').onclick = function () {
      const btn = this; btn.disabled = true;
      if (msg) msg.textContent = '正在同步…';
      acctSyncAfterLogin().then(function (s) {
        if (s && s.ok && (s.action === 'downloaded-cloud' ||
            s.action === 'downloaded-newer-cloud' || s.action === 'conflict-cloud')) {
          if (msg) msg.textContent = '已用云端存档覆盖本机，正在刷新…';
          setTimeout(function () { location.reload(); }, 600);
          return;
        }
        return acctUploadNow(false).then(function (u) {
          btn.disabled = false;
          if (msg) msg.textContent = (u && u.ok)
            ? '同步成功，云存档时间 ' + acctFmtDT(_acctState.cloudAt)
            : '同步未成功：' + acctErrMsg(u) + '（本地存档不受影响）';
          const ca = document.getElementById('acctCloudAt');
          if (ca && _acctState.cloudAt) ca.textContent = acctFmtDT(_acctState.cloudAt);
        });
      }).catch(function () {
        btn.disabled = false;
        if (msg) msg.textContent = '同步未成功：网络异常（本地存档不受影响）。';
      });
    };
    document.getElementById('acctLogoutBtn').onclick = function () {
      acctLogoutRemote().then(function () { location.reload(); });
    };
    document.getElementById('acctRecoverEntry').onclick = function () {
      const box = document.getElementById('acctRecoverBox');
      box.style.display = box.style.display === 'none' ? 'block' : 'none';
    };
    document.getElementById('acctRecGo').onclick = function () {
      const btn = this;
      const code = (document.getElementById('acctRecCode') || {}).value || '';
      const np = (document.getElementById('acctRecNewPass') || {}).value || '';
      const rm = document.getElementById('acctRecMsg');
      const e2 = A.checkPass(np);
      if (e2) { rm.textContent = e2; return; }
      btn.disabled = true;
      acctRpc('acct_recover', { p_user: user, p_recovery: code.trim().toUpperCase(),
        p_new_pass: np, p_device: deviceId() }).then(function (r) {
        btn.disabled = false;
        if (!r || !r.ok) { rm.textContent = acctErrMsg(r); return; }
        if (r.token) acctSetToken(user, r.token, !!(acctTokenRec() || {}).remember);
        acctMirror(user, r);
        rm.innerHTML = '密码已重置，旧令牌已失效。新恢复码（只显示一次，请立即保存）：' +
          '<br><b id="acctNewRecovery" style="font-size:17px;letter-spacing:1px">' +
          acctEsc(r.recovery_code || '') + '</b>';
      });
    };
    /* 打开设置时刷新一次状态（到期/云存档时间以服务器为准） */
    acctRpc('acct_status', { p_token: rec.token }).then(function (r) {
      if (r && r.ok) {
        acctMirror(user, r);
        const ca = document.getElementById('acctCloudAt');
        if (ca && _acctState.cloudAt) ca.textContent = acctFmtDT(_acctState.cloudAt);
      }
    }).catch(function () {});
  }
  window.ACCT = {
    enabled: acctEnabled, apiBase: acctApiBase, rpc: acctRpc,
    hasToken: function () { return !!acctToken(); },
    tokenUser: function () { const r = acctTokenRec(); return r ? r.user : ''; },
    state: function () { return Object.assign({}, _acctState,
      { enabled: acctEnabled(), hasToken: !!acctToken(),
        user: (acctTokenRec() || {}).user || _acctState.user }); },
    bindCard: acctBindCard, logout: acctLogoutRemote,
    syncNow: acctSyncAfterLogin, uploadNow: acctUploadNow,
    scheduleUpload: acctScheduleUpload, bootSync: acctBootSync,
    bindSettings: acctBindSettings, migratePlayer1: acctMigratePlayer1,
    entryHtml: acctEntryHtml, openEntry: acctOpenEntry,
    watermark: acctWatermark, errMsg: acctErrMsg,
  };
  A.acct = window.ACCT;

  window.renderAuth = function (mode) {
    const m = ['login','register','migrate','recover'].indexOf(mode) >= 0 ? mode : 'login';
    return `
<div class="authWrap">
  <div id="coverScreen"><button id="coverEnter" type="button">进入仕途</button></div>
  <div class="authCard" id="authCard" data-acct-mode="${m}">
    <button class="authClose" id="authClose" type="button" aria-label="关闭">×</button>
    <div class="authHead">
      <img src="${LOGO}" alt="仕途" class="authLogo">
      <h1>仕途</h1>
      <p class="authSub">SHITU · Political Strategy Simulation</p>
    </div>



    <div class="authBody">
      ${window.AUTH && AUTH.inAppBrowser() ? `<div id="inAppWarn" style="border:2px solid #E45761;background:#fff3f3;color:#8f1d28;border-radius:12px;padding:11px 13px;margin-bottom:12px;font-size:15px;line-height:1.75">
        <b>⚠ 你正在QQ/微信内置浏览器里打开</b><br>
        请先点右上角「…」→「在浏览器打开」（夸克 / Safari / Chrome），再登录或绑卡。
        内置浏览器返回或重开后可能丢失登录状态。</div>` : ''}
      ${acctAuthBody(m)}
    </div>


    <p class="authTag">从县城科室的科员，一步步走到正部级</p>
    <div class="showStats">
      <div><b data-divcount="provincial">34</b><span><span data-divl="province"></span>区划</span></div>
      <div><b data-divcount="county">2846</b><span>个<span data-divl="county"></span>单位可选</span></div>
      <div><b id="showJobCount">160</b><span>任职岗位模板</span></div>
      <div><b id="showEntryCount">154</b><span>开局可选岗位</span></div>
      <div><b>19</b><span>大系统</span></div>
      <div><b>9</b><span>级晋升阶梯</span></div>
    </div>

    <div class="showSec">
      <div class="showTitle">晋升阶梯</div>
      <div class="ladder">
        <div class="step"><i></i><span>科员</span></div>
        <div class="step"><i></i><span>副科</span></div>
        <div class="step"><i></i><span>正科</span></div>
        <div class="step"><i></i><span>副处</span></div>
        <div class="step"><i></i><span>正处</span></div>
        <div class="step"><i></i><span>副厅</span></div>
        <div class="step"><i></i><span>正厅</span></div>
        <div class="step"><i></i><span>副部</span></div>
        <div class="step hot"><i></i><span>正部级</span></div>
      </div>
    </div>

    <div class="showSec">
      <div class="showTitle">里面有什么 · 左右滑动</div>
      <div class="showCards">
        <div class="showCard"><div class="ic">岗</div><h3>全国选岗</h3><p>行政区划覆盖 <span data-divcount="provincial"></span> 个<span data-divl="province"></span>区划、<span data-divcount="prefecture"></span> 个<span data-divl="prefecture"></span>、<span data-divcount="county"></span> 个<span data-divl="county"></span>单位可选（<span data-divbasis></span>，<span data-divl="township"></span>暂未细化）；专属剧情与事件按九条业务线和层级生成，不逐县定制。</p></div>
        <div class="showCard"><div class="ic">事</div><h3>随机事件</h3><p>信访、检查、领导交办、企业诉求、舆情，每月二选一，选错要担责。</p></div>
        <div class="showCard"><div class="ic">车</div><h3>公务用车</h3><p>19 款车型平台台账，采购审批、派车留痕，私用公车纪检找上门。</p></div>
        <div class="showCard"><div class="ic">网</div><h3>政府网站</h3><p>省、市、县三级政府网站，新闻、政务公开、政民互动留言全有。</p></div>
        <div class="showCard"><div class="ic">纪</div><h3>纪律审查</h3><p>跑官送礼好感+2~4但风险线索大增；风险攒过头，审查约谈双开一条龙。清廉实绩才是成长路线。</p></div>
        <div class="showCard"><div class="ic">图</div><h3>全国地图</h3><p>省份排行、区县数据、城市规划、招商引资，你的政绩会带动本省排名升降。</p></div>
        <div class="showCard"><div class="ic">人</div><h3>人物关系</h3><p>上级同事好感经营，结婚生子买房买车，人生系统一并过。</p></div>
        <div class="showCard"><div class="ic">榜</div><h3>政绩档案</h3><p>任免通知、大事记、排行榜，你的每一步都被记下来。</p></div>
      </div>
    </div>

    <details class="showMore">
      <summary>19 个系统全清单</summary>
      <ul class="showList">
        <li><b>政务</b>：首页 · 政府网站 · 组织架构 · 任免通知 · 纪律审查</li>
        <li><b>辖区</b>：省份排行 · 区县数据 · 全国地图 · 城市规划 · 招商引资</li>
        <li><b>人物</b>：干部背景 · 人物关系 · 人际往来 · 人生 · 市场</li>
        <li><b>记录</b>：政绩档案 · 排行榜 · 大事记 · 16 章教程</li>
      </ul>
    </details>

    <div class="authGuide">
      <div class="agTitle">新手怎么玩</div>
      <ol class="agList">
        <li><b>账号</b>：注册账号并绑卡（老玩家选「老玩家迁移」绑原卡），存档自动同步云端，换设备登录恢复</li>
        <li><b>开局</b>：选籍贯、学历、专业、姓名，系统把你分到某省某市某县的某个科室当科员</li>
        <li><b>晋升</b>：八项条件齐备（政治素质/年限/职级/经历/实绩/群众评价/廉洁/职数空缺）并走推荐考察公示宣誓流程；任务做完只形成履职记录，不自动提拔</li>
        <li><b>做任务</b>：任务按所在业务线生成（组织、公安、财政等各有专属办件），重要办件单独处理、常规事务可批量</li>
        <li><b>沟通与联系</b>：选具体对象和事项汇报协作，好感靠工作增进；送礼请托好感+2~4但风险线索大增</li>
        <li><b>别贪</b>：风险超 60 进审查、超 70 被约谈、超 80 双开游戏结束</li>
      </ol>
      <div class="agMore">进入游戏后点顶栏「教程」看完整 16 章机制说明</div>
    </div>

    <div class="authExpire" id="authExpire"></div>

    <div class="authFoot">
      本作纯属虚构，不涉及任何真实人物、机构或事件<br>
      <span class="qqCopy" data-copy-qq title="点击复制">玩家群 1124586331</span>
    </div>
  </div>
</div>`;
  };

  /* 绑定登录页事件（F09 三入口：登录/注册/老玩家迁移，另恢复码重置） */
  window.bindAuth = function (onOK) {
    const goTab = function (m) {
      const host = document.getElementById('authHost') || document.body;
      host.innerHTML = window.renderAuth(m);
      window.bindAuth(onOK);
    };
    const _ac = document.getElementById('authClose'), _cs = document.getElementById('coverScreen'),
      _ce = document.getElementById('coverEnter'), _card = document.getElementById('authCard');
    if (_ac && _cs && _card) _ac.onclick = function () {
      if (window.__acctEntryBack) { window.__acctEntryBack = false; location.reload(); return; }
      _card.style.display = 'none'; _cs.classList.add('on'); };
    if (_ce && _cs && _card) _ce.onclick = function () { _cs.classList.remove('on'); _card.style.display = ''; };
    document.querySelectorAll('[data-authtab]').forEach(function (b) {
      b.onclick = function () { goTab(b.getAttribute('data-authtab')); };
    });
    const forgot = document.getElementById('auForgot');
    if (forgot) forgot.onclick = function (e) { e.preventDefault(); goTab('recover'); };
    const backLogin = document.getElementById('auBackLogin');
    if (backLogin) backLogin.onclick = function (e) { e.preventDefault(); goTab('login'); };

    /* 填充到期信息 */
    (function () {
      const el = document.getElementById('authExpire');
      if (!el) return;
      const cur = A.current();
      if (!cur || !cur.expireAt) return;
      const left = A.remainDays(cur.user);
      if (left === 0) {
        el.style.color = '#b03a34';
        el.textContent = '时长已于 ' + fmtDate(cur.expireAt) + ' 到期，登录账号后绑新卡续费（云存档保留）';
      } else {
        el.textContent = A.statusText(cur);
      }
    })();

    const btn = document.getElementById('auGo');
    const err = document.getElementById('auErr');
    const mode = (_card && _card.getAttribute('data-acct-mode')) || 'login';
    if (!btn) return;
    const setErr = function (t) { if (err) { err.style.color = '#b03a34'; err.textContent = t || ''; } };
    const val = function (id) {
      const el = document.getElementById(id);
      return el ? String(el.value || '').trim() : '';
    };

    /* 登录/注册/迁移完成：迁移旧档 -> 过期先绑卡 -> 云同步 -> 进入确认页 */
    const finishEnter = function (user, prefillCode) {
      const host = document.getElementById('authHost');
      acctMigratePlayer1(user);
      const proceed = function () {
        acctSyncAfterLogin().then(function () {
          if (host) {
            host.innerHTML = A.renderEnter(user);
            host.style.display = 'block';
            A.bindEnter(user, function () { if (onOK) onOK({ ok: true, user: user }); });
            return;
          }
          if (onOK) onOK({ ok: true, user: user });
        }).catch(function () {
          if (onOK) onOK({ ok: true, user: user });
        });
      };
      if (acctIsExpired(user)) {
        if (host) {
          acctShowBindScreen(host, user,
            '当前账号尚未绑卡或时长已到期，绑卡前不能进游戏。',
            function () { proceed(); }, prefillCode);
          return;
        }
      }
      proceed();
    };

    const submit = function () {
      if (btn.disabled) return;
      const user = val('auUser');
      const pass = (document.getElementById('auPass') || {}).value || '';
      const code = val('auCode').toUpperCase();
      const e1 = A.checkUser(user);
      if (e1) { setErr(e1); return; }
      if (!acctEnabled()) {
        setErr('内部构建未连接账号接口（不连生产）；本地验证请配置 mock 地址。');
        return;
      }
      if (!storageProbe()) {
        setErr('当前浏览器无法保存登录状态（可能是QQ/微信内置浏览器或隐私模式），' +
          '已阻止操作、卡密未消耗。请点右上角「…」在浏览器打开（夸克/Safari/Chrome）再试。');
        return;
      }
      if ((mode === 'register' || mode === 'migrate')) {
        const e2 = A.checkPass(pass);
        if (e2) { setErr(e2); return; }
        if (!code) { setErr(mode === 'migrate' ? '请输入原来激活用的卡密。' : '请输入卡密。'); return; }
        if (!acctCardFormatOk(code)) {
          setErr('卡密格式不正确：应为 FY/QY-XXXX-XXXX-XXXX 形式，请核对后重输。');
          return;
        }
        if (AUTH.inAppBrowser() && !window.__inAppWarned) {
          const goOn = window.confirm('你正在QQ/微信内置浏览器里输卡密。\n\n' +
            '强烈建议先点右上角「…」在浏览器打开（夸克/Safari/Chrome）再操作。' +
            '内置浏览器返回或重开后可能丢失登录状态。\n\n确定仍要在内置浏览器里继续吗？');
          if (!goOn) { setErr('已取消：请在浏览器打开后再操作，卡密未消耗。'); return; }
          window.__inAppWarned = true;
        }
      }
      const oldText = btn.textContent;
      const busy = function (t) { btn.disabled = true; btn.textContent = t; setErr(''); };
      const idle = function () { btn.disabled = false; btn.textContent = oldText; };

      if (mode === 'login') {
        if (!pass) { setErr('请输入密码'); return; }
        busy('正在登录…');
        acctRpc('acct_login', { p_user: user, p_pass: pass, p_device: deviceId() })
          .then(function (r) {
            idle();
            if (!r || !r.ok) { setErr(acctErrMsg(r)); return; }
            const remember = !!(document.getElementById('auRemember') || {}).checked;
            acctSetToken(user, r.token, remember);
            acctMirror(user, r);
            finishEnter(user);
          }).catch(function () { idle(); setErr(ACCT_ERR.network); });
        return;
      }
      if (mode === 'recover') {
        const recovery = val('auRecovery').toUpperCase();
        const newPass = (document.getElementById('auNewPass') || {}).value || '';
        const e2 = A.checkPass(newPass);
        if (!recovery) { setErr('请输入恢复码。'); return; }
        if (e2) { setErr(e2); return; }
        busy('正在重置…');
        acctRpc('acct_recover', { p_user: user, p_recovery: recovery,
          p_new_pass: newPass, p_device: deviceId() }).then(function (r) {
          idle();
          if (!r || !r.ok) { setErr(acctErrMsg(r)); return; }
          acctSetToken(user, r.token, true);
          acctMirror(user, r);
          const host = document.getElementById('authHost');
          if (host && r.recovery_code) {
            acctShowRecovery(host, r.recovery_code, function () { finishEnter(user); });
          } else finishEnter(user);
        }).catch(function () { idle(); setErr(ACCT_ERR.network); });
        return;
      }
      /* register / migrate：注册 -> 恢复码确认 -> 绑卡（老卡自动迁移）-> 同步进游戏 */
      busy('正在注册…');
      acctRpc('acct_register', { p_user: user, p_pass: pass, p_device: deviceId() })
        .then(function (r) {
          idle();
          if (!r || !r.ok) { setErr(acctErrMsg(r)); return; }
          acctSetToken(user, r.token, true);
          acctMirror(user, r);
          const host = document.getElementById('authHost');
          const afterRecovery = function () {
            acctBindCard(code, mode === 'migrate' ? 'migrate' : 'bind').then(function (b) {
              if (!b || !b.ok) {
                /* 账号已建、恢复码已确认：留在绑卡屏重试，不重复注册 */
                if (host) acctShowBindScreen(host, user,
                  '账号已注册成功，但绑卡未成功：' + acctErrMsg(b) +
                  '请核对卡密后重试，或换一张卡绑定。',
                  function () { finishEnter(user); }, code);
                return;
              }
              finishEnter(user);
            });
          };
          if (host && r.recovery_code) acctShowRecovery(host, r.recovery_code, afterRecovery);
          else afterRecovery();
        }).catch(function () { idle(); setErr(ACCT_ERR.network); });
    };

    btn.onclick = submit;
    ['auUser', 'auPass', 'auCode', 'auRecovery', 'auNewPass'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.onkeydown = function (ev) { if (ev.key === 'Enter') submit(); };
    });
  };
})();

;
window.__bootWatch&&__bootWatch.stage(29,'正在下载并解析游戏文件 1.5/3.8 MB…');
;
/* ============================================================
   仕途 · 扩展：工资 / 家庭 / 车牌 / 跨区任职
   ============================================================ */
window.EX = window.EX || {};
var EX = window.EX;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const irnd = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------- 工资（每月发放，按职级真实水平） ---------- */
EX.SALARY = [
  { lv: 0, base: 4200,  name: '科员（一级科员）' },
  { lv: 1, base: 5600,  name: '副科级' },
  { lv: 2, base: 7200,  name: '正科级' },
  { lv: 3, base: 9600,  name: '副处级' },
  { lv: 4, base: 12800, name: '正处级' },
  { lv: 5, base: 16500, name: '副厅级' },
  { lv: 6, base: 21000, name: '正厅级' },
  { lv: 7, base: 26000, name: '副部级' },
  { lv: 8, base: 32000, name: '正部级' },
  { lv: 9, base: 38000, name: '省委书记' },
  { lv: 10, base: 42000, name: '副国级' },
  { lv: 11, base: 46000, name: '正国级' },
  { lv: 12, base: 46000, name: '正国级' },
]; /* B29 工资同源表 */
EX.salaryOf = lv => (EX.SALARY[Math.min(lv, EX.SALARY.length - 1)] || EX.SALARY[0]).base;

/* 年终奖：职级 × 绩效 */
EX.yearEndBonus = (g, p) => {
  const base = EX.salaryOf(p.level || 0);
  const perf = clamp((p.perf || 0) / 20, 0.5, 3);
  return Math.round(base * perf * 6);
};

/* ---------- 配偶 ---------- */
EX.SPOUSES = [
  { name: '学校教师',  tag: '教师',     bonus: { rep: 2, stable: 3 },      desc: '工作稳定，家庭和睦', salary: 6000 },
  { name: '医院医生',  tag: '医生',     bonus: { health: 3, rep: 1 },      desc: '作息不规律但收入不错', salary: 12000 },
  { name: '机关公务员', tag: '公务员',   bonus: { career: 1, rep: 3 },      desc: '同系统，办事方便', salary: 7500 },
  { name: '企业经理',  tag: '企业',     bonus: { wealth: 3, rep: 1 },      desc: '收入高，社交广', salary: 40000 },
  { name: '执业律师',  tag: '律师',     bonus: { rep: 2, wealth: 1 },      desc: '关键时刻能帮忙', salary: 35000 },
  { name: '自由职业者', tag: '自由职业', bonus: { freedom: 2 },             desc: '作息自由，互相支持', salary: 8000 },
  { name: '公安民警',  tag: '公安民警', bonus: { loyal: 3, stable: 2 },    desc: '纪律性强，理解你的工作', salary: 9000 },
  { name: '家族企业主管', tag: '企业',     bonus: { wealth: 5, risk: 2 },     desc: '家里有钱，但要小心闲话', salary: 60000 },
];

  EX.GEN_NAMES = ['陈', '林', '周', '苏', '郑', '许', '沈', '叶', '钟', '宋'];
  EX.GEN_GIVEN_F = ['雅静', '雨欣', '思琪', '小雅', '文清', '若兰', '语嫣', '静茹', '婉如', '清妍'];
  EX.GEN_GIVEN_M = ['子豪', '浩然', '宇航', '俊杰', '明轩', '天宇', '文博', '思远', '嘉树', '承泽'];
  EX.GEN_GIVEN = EX.GEN_GIVEN_F;
  EX.legalMarryAge = sex => sex === '女' ? 20 : 22;

  /* 候选年龄与玩家相称（±5岁左右）、不低于法定结婚年龄，性别与玩家匹配 */
  EX.makeCandidate = function (seed, player) {
    const r = (n) => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const sp = EX.SPOUSES[Math.floor(r(1) * EX.SPOUSES.length)];
    const candSex = player && player.sex === '女' ? '男' : '女';
    const given = candSex === '男' ? EX.GEN_GIVEN_M : EX.GEN_GIVEN_F;
    const name = EX.GEN_NAMES[Math.floor(r(2) * EX.GEN_NAMES.length)] + given[Math.floor(r(3) * given.length)];
    const pAge = player && player.age ? player.age : 26;
    const legal = EX.legalMarryAge(candSex);
    const _u = r(4);
    const _mag = _u < 0.8 ? Math.floor(r(41) * 4) : 4 + Math.floor(r(41) * 2);
    let age = pAge + (r(42) < 0.5 ? -_mag : _mag);
    if (age < legal) age = pAge + _mag;
    if (age > 65) age = pAge - _mag;
    age = Math.max(legal, Math.min(65, age));
    return {
      name, sex: candSex, role: sp.name, tag: sp.tag, desc: sp.desc, bonus: sp.bonus,
      salary: sp.salary, age, ageF: age,
      looks: 60 + Math.floor(r(5) * 40),
      temper: 50 + Math.floor(r(6) * 50),
    };
  };
  /* 所有开局路径与老存档：未婚且候选为空自动生成4名 */
  EX.ensureCandidates = function (g) {
    if (!g || !g.player || g.player.spouse) return g ? (g.candidates || []) : [];
    if (!Array.isArray(g.candidates)) g.candidates = [];
    /* 旧候选年龄与玩家严重不相称或未达法定年龄的，整批重生成 */
    const pAge = g.player.age || 26;
    const bad = g.candidates.some(c => c.age < EX.legalMarryAge(c.sex || (g.player.sex === '女' ? '男' : '女'))
      || Math.abs(c.age - pAge) > 5);
    if (bad) g.candidates = [];
    if (!g.candidates.length) {
      const base = (g.seed || 1) + (g.candRefreshCount || 0) * 7919 + (g.monthsWorked || 0) * 131;
      g.candidates = [0, 1, 2, 3].map(i => EX.makeCandidate(base + i * 137 + 17, g.player));
    }
    return g.candidates;
  };
  EX.refreshCandidates = function (g) {
    const p = g.player, abs = (g.year || 2024) * 12 + (g.month || 1);
    if (p.spouse) return { ok: false, msg: '已结婚，不再相亲' };
    if (g.candRefreshAbs && abs - g.candRefreshAbs < 1)
      return { ok: false, msg: '本月已换过一批，下个月再换（相亲也要给彼此了解时间）' };
    if ((p.ap || 0) < 1) return { ok: false, msg: '行动点不足：换一批相亲候选需1行动点' };
    p.ap -= 1;
    g.candRefreshAbs = abs;
    g.candRefreshCount = (g.candRefreshCount || 0) + 1;
    g.candidates = [];
    EX.ensureCandidates(g);
    return { ok: true, msg: '已换一批相亲候选（-1行动点，本月限换一次）' };
  };

  EX.marry = function (g, c) {
    const p = g.player;
    if (p.spouse) return { ok: false, msg: '已结婚，不能重复登记（旧档已婚不重复触发登记动画）' };
    const myLegal = EX.legalMarryAge(p.sex);
    const birthY = p.birthYear || ((g.year || 2024) - (p.age || 0));
    const birthM = p.birthMonth || 1;
    const reachAbs = (birthY + myLegal) * 12 + birthM;
    if ((g.year || 2024) * 12 + (g.month || 1) < reachAbs)
      return { ok: false, msg: '未达法定结婚年龄：' + (p.sex === '女' ? '女方须满20周岁' : '男方须满22周岁') +
        '，你' + (birthY + myLegal) + '年' + birthM + '月才满' + myLegal + '周岁，不能绕过' };
    if (c.age < EX.legalMarryAge(c.sex || (p.sex === '女' ? '男' : '女')))
      return { ok: false, msg: '对方未达法定结婚年龄，不能结婚' };
    c.marriedAt = (g.year || '') + '年' + (g.month || '') + '月';
    c.ageF = c.ageF != null ? c.ageF : c.age;
    p.spouse = c;
    p.family = { children: [], happiness: 80, marriedAt: c.marriedAt };
    p.netWorth += 30;   /* 双方家庭凑的结婚礼金 */
    if (c.bonus && c.bonus.rep) p.examPts += c.bonus.rep;
    p.history = p.history || [];
    p.history.push(c.marriedAt + ' · 结婚 · 与' + c.name + '（' + c.role + '，' + c.age + '岁）登记结婚');
    if (window.CAREER && CAREER.record) {
      try {
        CAREER.record({ fromTitle: '未婚', toTitle: '与' + c.name + '结婚', fromLevel: p.level || 0,
          toLevel: p.level || 0, mode: '结婚' }, '结婚',
          [['级别变化', '与职务级别无关'], ['岗位性质', '家庭生活'],
           ['职责变化', '组建家庭，配偶收入并入家庭净资产'],
           ['平台变化', '家庭成为生涯后盾'], ['安排原因', '双方自愿，达到法定结婚年龄后登记'],
           ['后续影响', '家庭和睦影响状态，子女与下一代在人生页延续']], '结婚纪念');
      } catch (e) {}
    }
    g.candidates = [];
    g.news = g.news || [];
    g.news.unshift({ t: `你和 ${c.name}（${c.role}）结婚了。`, date: `${(g.year || '') + '年' + (g.month || '') + '月'}` });
    if (g.news.length > 80) g.news.length = 80;
    if (!c.__romFinalize && !c.marriageAnimShown && window.LIFE_ANIM) {
      c.marriageAnimShown = true;
      LIFE_ANIM.marriage(g, c, null);
    }
    return { ok: true, spouse: c };
  };

EX.familyTick = function (g) {
  const p = g.player;
  if (!p.family) return;
  const bonus = p.spouse && p.spouse.bonus || {};
  /* 配偶收入计入家庭净资产 */
  if (p.spouse) p.netWorth += (p.spouse.salary || 0) / 10000 * 0.6;
  /* 家庭幸福度波动 */
  p.family.happiness = clamp(p.family.happiness + (Math.random() < 0.7 ? 1 : -1.5), 20, 100);
  if (p.family.happiness < 40 && Math.random() < 0.08) {
    g.news.unshift({ t: '家里最近有点意见，你太久没回家了。', date: '家庭' });
  }
};

EX.haveChild = function (g) {
  const p = g.player;
  if (!p.spouse) return { ok: false, msg: '还没结婚' };
  if (p.family.children.length >= 3) return { ok: false, msg: '孩子够多了，养不起了' };
  if (p.netWorth < 20) return { ok: false, msg: '钱不够（需 20 万）' };
  p.netWorth -= 20;
  const boy = Math.random() < 0.5;
  const name = (boy ? '子' : '小') + pick(['轩', '涵', '墨', '禾', '然']);
  p.family.children.push({ name, age: 0, boy });
  g.news.unshift({ t: `孩子出生了：${name}（${boy ? '男孩' : '女孩'}）。`, date: '家庭' });
  if (window.SCENE_ANIM) SCENE_ANIM.play(g, 'childBirth', { child: name + '（' + (boy ? '男孩' : '女孩') + '）' });
  return { ok: true, name };
};

/* ---------- 车牌：按职级的真实号段 ---------- */
/*
  真实规律：
  省委书记、省长等主要领导：湘A00001、00002、00003… 极少数极小号
  省委常委、副省级：00010 - 00099 段
  厅级：00100 - 00999
  处级：01000 - 09999 随机（但会更偏中段）
  科级及以下：10000 - 9xxxx 完全随机
  并且真实车牌不是连号的，大多数是随机分配的
*/
EX.MAKE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   /* 不含 I、O */

EX.genPlate = function (g, rankLevel, isLeader, usedSet) {
  const p = g.player;
  const pos = p.position || {};
  const prov = CAR.PLATE_SHORT[pos.province || '湖南省'] || '湘';
  /* 直辖市多位字母，其他地用城市字母 */
  const cityLetter = pos.city ? (CAR.plateLetter(pos.province, pos.city) || 'A') : 'A';
  const used = usedSet || new Set();
  let plate;
  let guard = 0;
  do {
    guard++;
    if (guard > 400) { plate = prov + cityLetter + String(irnd(10000, 99999)); break; }
    // 领导：小号段；其他人：随机
    if (isLeader && rankLevel >= 8) {
      plate = prov + cityLetter + String(irnd(1, 9)).padStart(5, '0');
    } else if (rankLevel >= 7) {
      plate = prov + cityLetter + String(irnd(10, 99)).padStart(5, '0');
    } else if (rankLevel >= 5) {
      plate = prov + cityLetter + String(irnd(100, 999)).padStart(5, '0');
    } else if (rankLevel >= 3) {
      plate = prov + cityLetter + String(irnd(1000, 9999));
    } else {
      /* 科级以下：完全是随机五位，还可能带字母（真实情况） */
      const useLetter = Math.random() < 0.55;
      if (useLetter) {
        const a = EX.MAKE_LETTERS[irnd(0, EX.MAKE_LETTERS.length - 1)];
        plate = prov + cityLetter + a + String(irnd(1000, 9999)).slice(0, 4);
      } else {
        plate = prov + cityLetter + String(irnd(10000, 99999));
      }
    }
  } while (used.has(plate));
  used.add(plate);
  return plate;
};

/* ---------- 跨省 / 跨市 / 跨系统职位 ---------- */
EX.LOC_LEVELS = [
  { key: 'same',   name: '本机关',       weight: 30 },
  { key: 'county', name: '本县区其他部门', weight: 22 },
  { key: 'city',   name: '本市其他区县',   weight: 20 },
  { key: 'provcity', name: '省内其他地市', weight: 16 },
  { key: 'otherprov', name: '外省交流任职', weight: 8 },
  { key: 'capital', name: '省直机关',     weight: 4 },
];

EX.pickLocKind = function (level) {
  /* 低职级只能本地；职级越高跨区机会越多 */
  const pool = EX.LOC_LEVELS.filter(l => {
    if (level <= 1) return ['same', 'county'].includes(l.key);
    if (level <= 3) return ['same', 'county', 'city'].includes(l.key);
    if (level <= 5) return ['same', 'county', 'city', 'provcity'].includes(l.key);
    return true;
  });
  const tot = pool.reduce((a, b) => a + b.weight, 0);
  let x = Math.random() * tot;
  for (const l of pool) { x -= l.weight; if (x <= 0) return l.key; }
  return 'same';
};

EX.randomProvinceOther = function (cur) {
  const list = FY.PROVINCES.map(p => p.n).filter(n => n !== cur);
  return list[irnd(0, list.length - 1)];
};
EX.randomCityOf = function (prov, exclude) {
  const cs = (FY.cityMap[prov] || [prov]).filter(c => c !== exclude);
  return cs.length ? cs[irnd(0, cs.length - 1)] : prov;
};
EX.randomAreaOf = function (prov, city, exclude) {
  const as = (FY.areaMap[prov + '|' + city] || [city]).filter(a => a !== exclude);
  return as.length ? as[irnd(0, as.length - 1)] : city;
};

;
/* ============================================================
   仕途 · 职位池大扩展：每级 16-24 个，含跨省/跨市/跨系统
   ============================================================ */
window.JOBS = window.JOBS || {};
var JOBS = window.JOBS;

/* 通用岗位模板：title 职务、org 单位类型、sec 科室、note 说明 */
JOBS.POOL = {
  1: [
    { t: '副科长',           org: '本机关',        sec: 'same',  note: '本机关内部提拔，最稳' },
    { t: '办公室副主任',     org: '本机关',        sec: '办公室', note: '从业务科室到综合部门' },
    { t: '主任科员',         org: '本机关',        sec: 'same',  note: '职级升了，实权不变' },
    { t: '乡镇副乡长',       org: '乡镇',          sec: '政府',  note: '下沉基层，往后升乡长更快' },
    { t: '街道办副主任',     org: '街道',          sec: '党政办', note: '城区基层，离家近' },
    { t: '县委办副主任',     org: '县委',          sec: '县委办', note: '进核心部门，靠近领导' },
    { t: '区政府办副主任',   org: '区政府',        sec: '综合科', note: '政府口综合部门' },
    { t: '纪委派驻纪检组副组长', org: '纪委',      sec: '纪检组', note: '监督口，得罪人但说得上话' },
    { t: '组织部干部科副科长', org: '组织部',      sec: '干部科', note: '管干部，最难进' },
    { t: '发改委副主任科员', org: '发改委',        sec: '综合科', note: '经济口，项目多' },
    { t: '财政局预算科副科长', org: '财政局',      sec: '预算科', note: '管钱，实权部门' },
    { t: '公安局副局长（副科）', org: '公安局',    sec: '治安大队', note: '政法口，人脉硬' },
    { t: '教育局副局长（副科）', org: '教育局',    sec: '基础教育科', note: '民生口，办事方便' },
    { t: '市局副主任科员',   org: '市局',          sec: '办公室', note: '上调一级机关' },
    { t: '团县委副书记',     org: '团县委',        sec: '办公室',  note: '年轻干部快车道' },
    { t: '市委党校学员科长', org: '党校',          sec: '教务',  note: '清闲，人脉广' },
    { t: '融媒体中心副主任', org: '融媒体',        sec: '内容',  note: '宣传口，抛头露面' },
    { t: '乡镇党委委员',     org: '乡镇',          sec: '党委',  note: '进班子，代价是基层' },
  ],
  2: [
    { t: '科长',             org: '本机关',        sec: 'same',  note: '内设科室一把手' },
    { t: '办公室主任',       org: '本机关',        sec: '办公室', note: '管全机关杂事，最累也最近' },
    { t: '乡镇长',           org: '乡镇',          sec: '政府',  note: '基层行政一把手' },
    { t: '街道办主任',       org: '街道',          sec: '政府',  note: '城区街道一把手' },
    { t: '乡镇党委书记',     org: '乡镇',          sec: '党委',  note: '基层党委一把手，晋升关键' },
    { t: '县委办主任',       org: '县委',          sec: '县委办', note: '核心部门正职' },
    { t: '区政府办主任',     org: '区政府',        sec: '办公室', note: '政府口核心' },
    { t: '发改局副局长',     org: '发改委',        sec: '综合科', note: '经济口实权' },
    { t: '财政局副局长',     org: '财政局',        sec: '预算科', note: '管钱' },
    { t: '公安局副局长（正科）', org: '公安局',    sec: '刑侦大队', note: '政法实权' },
    { t: '住建局副局长',     org: '住建局',        sec: '建管科', note: '工程项目多' },
    { t: '人社局局长',       org: '人社局',        sec: '办公室',  note: '民生部门一把手' },
    { t: '教育局局长',       org: '教育局',        sec: '办公室',  note: '民生重点' },
    { t: '纪委监委室主任',   org: '纪委',          sec: '审查',  note: '监督口一把手' },
    { t: '区委组织部副部长', org: '组织部',        sec: '干部科', note: '干部口，晋升加持' },
    { t: '市局科长',         org: '市局',          sec: 'same',  note: '上调到市局' },
    { t: '其他区县交流科长', org: '异地',          sec: 'same',  note: '换一个区县，重新积累' },
    { t: '开发区管委会招商局长', org: '开发区',    sec: '招商',  note: '经济第一线' },
  ],
  3: [
    { t: '副局长',           org: '本机关',        sec: 'same',  note: '本机关副职' },
    { t: '乡党委书记',       org: '乡镇',          sec: '党委',  note: '基层党委一把手' },
    { t: '街道党工委书记',   org: '街道',          sec: '党委',  note: '城区基层一把手' },
    { t: '县法院副院长',     org: '法院',          sec: '审判监督庭', note: '法检系统' },
    { t: '县检察院副检察长', org: '检察院',        sec: '政治部', note: '法检系统' },
    { t: '市局科长',         org: '市局',          sec: 'same',  note: '上调到市局当科长' },
    { t: '市委办副主任',     org: '市委',          sec: '综合科', note: '市委核心' },
    { t: '市政府办副主任',   org: '市政府',        sec: '综合科', note: '政府核心' },
    { t: '发改委副主任',     org: '发改委',        sec: '规划科', note: '经济口副职' },
    { t: '财政局副局长',     org: '财政局',        sec: '预算科', note: '管钱副职' },
    { t: '公安局副局长（副处）', org: '公安局',    sec: '指挥中心', note: '政法实权' },
    { t: '住建局局长',       org: '住建局',        sec: '办公室',  note: '局长，含金量高' },
    { t: '交通局局长',       org: '交通局',        sec: '办公室',  note: '工程项目多' },
    { t: '卫健委主任',       org: '卫健委',        sec: '办公室',  note: '民生口一把手' },
    { t: '开发区管委会副主任', org: '开发区',      sec: '办公室',  note: '经济第一线' },
    { t: '邻县副县长',       org: '异地',          sec: '政府',  note: '跨县当副职' },
    { t: '市辖区区委常委',   org: '异地市',        sec: '区委',  note: '进班子，跨市' },
    { t: '省厅副处长',       org: '省直',          sec: '综合处', note: '上调省厅' },
    { t: '新区管委会副主任', org: '新区',          sec: '办公室',  note: '新平台，机会多' },
    { t: '外省交流副处',     org: '外省',          sec: 'same',  note: '跨省交流，资历更硬' },
  ],
  4: [
    { t: '局长',             org: '本机关',        sec: 'same',  note: '本机关一把手' },
    { t: '区长',             org: '区县政府',      sec: '政府办', note: '一方行政一把手' },
    { t: '县长',             org: '区县政府',      sec: '政府办', note: '一方行政一把手' },
    { t: '县委书记',         org: '区县委',        sec: '办公室', note: '核心岗位，含权极重' },
    { t: '区委书记',         org: '区县委',        sec: '办公室', note: '核心岗位' },
    { t: '市局副局长',       org: '市局',          sec: 'same',  note: '上调一级当副职' },
    { t: '市发改局副局长',   org: '市局',          sec: '规划科', note: '市经济口' },
    { t: '市财政副局长',     org: '市局',          sec: '预算科', note: '市财政口' },
    { t: '市公安局副局长',   org: '市局',          sec: '指挥中心', note: '市政法口' },
    { t: '市中级人民法院副院长', org: '法院',      sec: '执行局', note: '法检系统' },
    { t: '市检察院副检察长', org: '检察院',        sec: '第二检察部', note: '法检系统' },
    { t: '市委副秘书长',     org: '市委',          sec: '综合科', note: '市委核心中层' },
    { t: '市政府副秘书长',   org: '市政府',        sec: '综合科', note: '政府核心中层' },
    { t: '开发区管委会主任', org: '开发区',        sec: '办公室',  note: '经济第一线一把手' },
    { t: '人大专委主任',     org: '人大',          sec: '办公室', note: '清闲但要人脉' },
    { t: '政协专委主任',     org: '政协',          sec: '办公室', note: '清闲，稳定过渡' },
    { t: '异地副县长',       org: '异地',          sec: '政府',  note: '换个县当副职' },
    { t: '异地区委常委',     org: '异地',          sec: '区委',  note: '异地进班子' },
    { t: '邻市市局局长',     org: '异地市',        sec: 'same',  note: '跨市去当局长' },
    { t: '外省县委常委',     org: '外省',          sec: '县委',  note: '跨省，资历更硬' },
    { t: '省厅处长',         org: '省直',          sec: '综合处', note: '省厅处长，视野大' },
  ],
  5: [
    { t: '副市长',           org: '市政府',        sec: '分管工作', note: '进市政府班子' },
    { t: '市局局长',         org: '市局',          sec: 'same',  note: '当市局一把手' },
    { t: '县委书记',         org: '县',            sec: '办公室', note: '实权县委书记' },
    { t: '区委书记',         org: '市辖区',        sec: '办公室', note: '实权区委书记' },
    { t: '市委秘书长',       org: '市委',          sec: '办公室', note: '市委核心，靠近一把手' },
    { t: '市政府秘书长',     org: '市政府',        sec: '办公室', note: '政府核心' },
    { t: '市发改委主任',     org: '市局',          sec: '办公室',  note: '市经济口一把手' },
    { t: '市财政局局长',     org: '市局',          sec: '办公室',  note: '管全市的钱' },
    { t: '市公安局长',       org: '市局',          sec: '指挥中心', note: '实权极重' },
    { t: '市委组织部长',     org: '市委',          sec: '干部科', note: '管干部，晋升加持' },
    { t: '市委宣传部长',     org: '市委',          sec: '宣传科', note: '宣传口一把手' },
    { t: '市委常委、市纪委书记', org: '市委',      sec: '审查',  note: '监督口一把手（常委、副厅级）' },
    { t: '开发区党工委书记', org: '开发区',        sec: '办公室',  note: '经济第一线' },
    { t: '省厅副厅长',       org: '省直',          sec: '综合处', note: '上调省厅当副职' },
    { t: '省发改委副主任',   org: '省直',          sec: '规划处', note: '省经济口' },
    { t: '异地副市长',       org: '异地市',        sec: '分管工作', note: '换一个市当副职' },
    { t: '异地市委常委',     org: '异地市',        sec: '市委',  note: '进班子，跨市' },
    { t: '外省副厅',         org: '外省',          sec: 'same',  note: '跨省交流，含金量高' },
    { t: '新区党工委书记',   org: '新区',          sec: '办公室',  note: '新平台，天花板高' },
    { t: '国企董事长（正厅级）', org: '国企',      sec: '办公室',  note: '体制内主要出口之一' },
  ],
  6: [
    { t: '市长',             org: '市政府',        sec: '政府办', note: '一方主官' },
    { t: '市委书记',         org: '市委',          sec: '办公室', note: '一方一把手，含权重' },
    { t: '省厅厅长',         org: '省直',          sec: '综合处', note: DIVL.province + '部门一把手' },
    { t: '省发改委主任',     org: '省直',          sec: '综合处', note: '省经济口一把手' },
    { t: '省财政厅长',       org: '省直',          sec: '综合处', note: '管全省的钱' },
    { t: '省公安厅长',       org: '省直',          sec: '综合处', note: '实权极重' },
    { t: '省委副秘书长',     org: '省委',          sec: '办公室', note: '省委核心中层' },
    { t: '省政府副秘书长',   org: '省政府',        sec: '办公室', note: '省政府核心中层' },
    { t: '省委组织副部长',   org: '省委',          sec: '干部处', note: '干部口' },
    { t: '市人大主任',       org: '人大',          sec: '办公室', note: '清闲，稳定' },
    { t: '市政协主席',       org: '政协',          sec: '办公室', note: '清闲，稳定' },
    { t: '省高院副院长',     org: '省直',          sec: '执行局', note: '法检系统' },
    { t: '省检察院副检察长', org: '省直',          sec: '第一检察部', note: '法检系统' },
    { t: '自治州州长',       org: '州政府',        sec: '政府办', note: '自治州行政一把手' },
    { t: '省会市委副书记',   org: '省会市委',      sec: '办公室', note: '省会核心职' },
    { t: '异地市长',         org: '异地市',        sec: '政府办', note: '跨市当市长' },
    { t: '异地市委书记',     org: '异地市',        sec: '办公室', note: '跨市当一把手' },
    { t: '外省厅长',         org: '外省',          sec: '综合处', note: '跨省任厅长' },
    { t: '国家级新区管委会主任', org: '新区',      sec: '办公室',  note: '平台极高' },
    { t: '省属国企董事长',   org: '国企',          sec: '办公室',  note: '体制内高薪出口' },
  ],
  7: [
    { t: '副省长',           org: '省政府',        sec: '分管工作', note: '进省政府班子' },
    { t: '省委常委·宣传部长', org: '省委',         sec: '宣传部', note: '进省委班子' },
    { t: '省委常委·组织部长', org: '省委',         sec: '组织部', note: '管干部，含权极重' },
    { t: '省委常委·政法委书记', org: '省委',       sec: '政法委', note: '政法系统' },
    { t: '省委常委·纪委书记', org: '省委',         sec: '纪委',  note: '监督口' },
    { t: '省委常委·常务副省长', org: '省委',       sec: '省政府', note: '常务口' },
    { t: '省委常委·秘书长',  org: '省委',          sec: '办公室', note: '省委大管家' },
    { t: '省会市委书记',     org: '省会市',        sec: '办公室', note: '重要城市一把手' },
    { t: '计划单列市市长',   org: '单列市',        sec: '政府办', note: '经济大市主官' },
    { t: '省委副书记（副部级）', org: '省委',      sec: '办公室', note: '省内二号人物' },
    { t: '省人大常委会副主任', org: '人大',        sec: '办公室', note: '转人大口' },
    { t: '省政协副主席',     org: '政协',          sec: '办公室', note: '转政协口' },
    { t: '异地副省长',       org: '异地省',        sec: '分管工作', note: '跨省任副省长' },
    { t: '异地省委常委',     org: '异地省',        sec: '省委',  note: '跨省进班子' },
    { t: '国家局副局长',     org: '部委',          sec: '', note: '进京，含金量高（副部级）' },
    { t: '直辖市委副书记',   org: '直辖市',        sec: '办公室', note: '进直辖市班子（副部级）' },
  ],
  8: [
    { t: '省长',             org: '省政府',        sec: '政府办', note: '省政府一把手' },
    { t: '省人大常委会主任', org: '人大',          sec: '办公室', note: '正部级，清闲' },
    { t: '省政协主席',       org: '政协',          sec: '办公室', note: '正部级，清闲' },
    { t: '异地省长',         org: '异地省',        sec: '政府办', note: '跨省当省长' },
    { t: '中央部委部长',     org: '部委',          sec: '', note: '进京任部长（正部级）' },
  ],
  9: [
    { t: '省委书记',         org: '省委',          sec: '办公室', note: '省内一把手 · 终局' },
    { t: '直辖市委书记',     org: '直辖市',        sec: '办公室', note: '直辖市一把手' },
    { t: '中央部委部长',     org: '部委',          sec: '综合司', note: '进京任部长' },
  ],
};

/* 单位类型展示名 */
JOBS.ORG_LABEL = {
  '本机关': '本机关', '乡镇': '街道乡镇', '街道': '街道', '县委': '县委', '区政府': '区政府',
  '纪委': '纪委监委', '组织部': '组织部', '发改委': '发改委', '财政局': '财政局',
  '公安局': '公安局', '教育局': '教育局', '市局': '上级市局', '团县委': '团县委',
  '党校': '党校', '融媒体': '融媒体中心', '法院': '人民法院', '检察院': '人民检察院',
  '市委': '市委', '市政府': '市政府', '区县政府': '区县人民政府', '区县委': '区县委',
  '异地': '异地交流', '开发区': '开发区', '新区': '新区', '省直': '省直机关',
  '异地市': '异地地市', '外省': '外省交流', '国企': '省属国企', '人大': '人大常委会',
  '政协': '政协', '县': '县', '市辖区': '市辖区', '州政府': '自治州政府',
  '省会市委': '省会市委', '单列市': '计划单列市', '异地省': '异地省份',
  '部委': '中央部委', '直辖市': '直辖市', '市政府': '市政府',
};

;
/* ============================================================
   仕途 · 职位池生成器：把 JOBS.POOL 模板渲染成可选岗位（含跨区）
   ============================================================ */
(function () {
  'use strict';

  function safeArr(a, d) { return (a && a.length) ? a : d; }

  /* 生成某职级的可选岗位 */
  window.buildJobPool = function (g, level) {
    /* 岗位模板合并：机构规格/职务/个人职级分开；高配/兼任/挂职是状态字段，不复制模板。
       level8/9 同为正部级岗位层（省长/省委书记），合并去重，不开放正国级。 */
    const normTitle = t => String(t || '').replace(/（高配）|（副部级）|（正部级）/g, '')
      .replace(/^省委常委·常务副省长$/, '常务副省长').replace(/^省委常委·/, '省委常委、').trim();
    window.__normJobTitle = normTitle;
    let pool = (JOBS.POOL[level] || []).concat((window.POSTSYS && POSTSYS.EXTRA_POOL[level]) || []);
    if (level === 8 || level === 9) pool = pool.concat(JOBS.POOL[9] || [], (window.POSTSYS && POSTSYS.EXTRA_POOL[8]) || []);
    if (level >= 10 && window.CENTRAL) return window.CENTRAL.pool(level);
    const seenNorm = new Set();
    pool = pool.filter(x => { const k = normTitle(x.t); if (seenNorm.has(k)) return false; seenNorm.add(k); return true; });
    const p = g.player;
    const pos = p.position || {};
    const curProv = pos.province || '湖南省';
    const curCity = pos.city || '长沙市';
    const curArea = pos.county || '芙蓉区';

    /* 不再随机抽取：全量候选交给选岗器做空缺+资格过滤，组织只提出 1-3 个去向 */
    const picked = pool.slice();

    const out = [];
    for (const j of picked) {
      let province = curProv, city = curCity, area = curArea;
      let orgName = j.org;
      let secName = j.sec === 'same' ? (pos.sec || '综合科') : j.sec;
      let label = JOBS.ORG_LABEL[j.org] || j.org;

      switch (j.org) {
        case '本机关':      break;
        case '乡镇':        orgName = area.endsWith('区') ? '驻地街道（乡镇级暂未细化）' : '驻地乡（乡镇级暂未细化）'; label = '街道乡镇'; break;
        case '街道':        orgName = '驻地街道（乡镇级暂未细化）'; label = '街道'; break;
        case '县委': case '区县委': orgName = area + '县委'; label = '县委'; break;
        case '区政府': case '区县政府':
                            orgName = area + '人民政府'; label = '区县人民政府';
                            if (j.t === '市长') { orgName = curCity + '人民政府'; label = '市人民政府'; }
                            else if (j.t === '区长' || j.t === '县长') { orgName = area + '人民政府'; }
                            else if (j.t === '副市长') { orgName = curCity + '人民政府'; label = '市人民政府'; }
                            else if (j.t === '市委书记') { orgName = curCity + '市委'; label = '市委'; }
                            else if (j.t === '副省长') { orgName = curProv + '人民政府'; label = '省人民政府'; }
                            else if (j.t === '省长') { orgName = curProv + '人民政府'; label = '省人民政府'; }
                            break;
        case '市政府':      orgName = curCity + '人民政府'; label = '市人民政府';
                            if (j.t === '副省长') { orgName = curProv + '人民政府'; label = '省人民政府'; }
                            if (j.t === '省长') { orgName = curProv + '人民政府'; label = '省人民政府'; }
                            break;
        case '市委':        orgName = curCity + '市委'; label = '市委';
                            if (j.t === '省委常委·宣传部长') { orgName = curProv + '省委·宣传部'; label = '省委'; }
                            if (j.t === '省委常委·组织部长') { orgName = curProv + '省委·组织部'; label = '省委'; }
                            if (j.t === '省委常委·政法委书记') { orgName = curProv + '省委·政法委'; label = '省委'; }
                            if (j.t === '省委常委·纪委书记') { orgName = curProv + '省委·纪委'; label = '省委'; }
                            if (j.t === '省委常委·常务副省长') { orgName = curProv + '省委'; label = '省委'; }
                            if (j.t === '省委常委·秘书长') { orgName = curProv + '省委·办公室'; label = '省委'; }
                            if (j.t === '省委副书记') { orgName = curProv + '省委'; label = '省委'; }
                            if (j.t === '市委书记') { orgName = curCity + '市委'; }
                            break;
        case '纪委':        orgName = area + '纪委监委'; label = '纪委监委'; break;
        case '组织部':      orgName = area + '委组织部'; label = '区委组织部'; break;
        case '发改委':      orgName = area + '发展和改革委员会'; label = '发改委'; break;
        case '财政局':      orgName = area + '财政局'; label = '财政局'; break;
        case '公安局':      orgName = area + '公安局'; label = '公安局'; break;
        case '教育局':      orgName = area + '教育局'; label = '教育局'; break;
        case '自然资源局':  orgName = area + '自然资源和规划局'; label = '自然资源和规划局'; break;
        case '民政局':      orgName = area + '民政局'; label = '民政局'; break;
        case '信访局':      orgName = area + '信访局'; label = '信访局'; break;
        case '人社局':      orgName = area + '人力资源和社会保障局'; label = '人社局'; break;
        case '人社局':      orgName = area + '人力资源和社会保障局'; label = '人社局'; break;
        case '住建局':      orgName = area + '住房和城乡建设局'; label = '住建局'; break;
        case '交通局':      orgName = area + '交通运输局'; label = '交通局'; break;
        case '卫健委':      orgName = area + '卫生健康委员会'; label = '卫健委'; break;
        case '市局':        orgName = curCity + '·' + (pos.org || '市局'); label = '上级市局';
                            if (j.t === '市局局长') { orgName = curCity + '·' + (pos.org || '市直部门'); }
                            if (j.t === '市公安局副局长' || j.t === '市公安局长') { orgName = curCity + '公安局'; label = '市公安局'; }
                            if (j.t === '市发改局副局长') { orgName = curCity + '发展和改革委员会'; label = '市发改委'; }
                            if (j.t === '市财政副局长') { orgName = curCity + '财政局'; label = '市财政局'; }
                            if (j.t === '市中级人民法院副院长') { orgName = curCity + '中级人民法院'; label = '市中级人民法院'; }
                            if (j.t === '市检察院副检察长') { orgName = curCity + '人民检察院'; label = '市检察院'; }
                            break;
        case '团县委':      orgName = '共青团' + area + '委'; label = '共青团'; break;
        case '党校':        orgName = area + '委党校'; label = '党校'; break;
        case '融媒体':      orgName = area + '融媒体中心'; label = '融媒体中心'; break;
        case '法院':        orgName = area + '人民法院'; label = '人民法院'; break;
        case '检察院':      orgName = area + '人民检察院'; label = '人民检察院'; break;
        case '异地': {
          const c2 = EX.randomCityOf(curProv, curCity);
          const a2 = EX.randomAreaOf(curProv, c2);
          area = a2; city = c2;
          orgName = a2 + '人民政府';
          label = '异地交流 · ' + c2;
          break;
        }
        case '异地市': {
          const c3 = EX.randomCityOf(curProv, curCity);
          city = c3;
          orgName = c3 + (j.t.indexOf('市委') >= 0 ? '市委' : '人民政府');
          label = '异地地市 · ' + c3;
          break;
        }
        case '外省': {
          const pv = EX.randomProvinceOther(curProv);
          const c4 = EX.randomCityOf(pv);
          const a4 = EX.randomAreaOf(pv, c4);
          province = pv; city = c4; area = a4;
          orgName = pv + '·' + (j.t.indexOf('副省长') >= 0 || j.t.indexOf('省长') >= 0 ? c4 : a4);
          label = '外省交流 · ' + pv;
          break;
        }
        case '异地省': {
          const pv2 = EX.randomProvinceOther(curProv);
          province = pv2; city = pv2; area = pv2;
          orgName = pv2;
          label = '异地省份 · ' + pv2;
          break;
        }
        case '省直': {
          province = curProv; city = curProv;
          if (j.t === '省厅厅长' || j.t === '省厅副厅长') { orgName = curProv + '·' + (pos.org || '省直部门'); }
          else if (j.t === '省发改委主任' || j.t === '省发改委副主任') { orgName = curProv + '发展和改革委员会'; }
          else if (j.t === '省财政厅长') { orgName = curProv + '财政厅'; }
          else if (j.t === '省公安厅长') { orgName = curProv + '公安厅'; }
          else if (j.t === '省高院副院长') { orgName = curProv + '高级人民法院'; }
          else if (j.t === '省检察院副检察长') { orgName = curProv + '人民检察院'; }
          else { orgName = curProv + '·省直机关'; }
          label = '省直机关';
          break;
        }
        case '省厅': {
          orgName = curProv + '财政厅'; label = '省财政厅';
          break;
        }
        case '省委': {
          orgName = curProv + '省委'; label = '省委';
          break;
        }
        case '省政府': {
          orgName = curProv + '人民政府'; label = '省人民政府';
          break;
        }
        case '省会市委': {
          const capital = safeArr(FY.cityMap[curProv], [curProv])[0];
          city = capital; area = capital;
          orgName = capital + '市委'; label = '省会市委';
          break;
        }
        case '单列市': {
          const big = ['深圳市', '厦门市', '宁波市', '青岛市', '大连市'];
          const found = big.find(x => (FY.cityMap[curProv] || []).includes(x));
          city = found || curCity; area = city;
          orgName = city + '人民政府'; label = '计划单列市';
          break;
        }
        case '开发区': case '新区': {
          orgName = area + (j.org === '新区' ? '新区管委会' : '经济开发区管委会');
          label = j.org === '新区' ? '新区' : '开发区';
          break;
        }
        case '国企': {
          orgName = curProv + '·省属国有企业'; label = '省属国企';
          break;
        }
        case '人大': {
          orgName = (j.t.indexOf('省') >= 0 ? curProv : area) + '人大常委会';
          label = '人大常委会';
          break;
        }
        case '政协': {
          orgName = (j.t.indexOf('省') >= 0 ? curProv : area) + '政协';
          label = '政协';
          break;
        }
        case '县': {
          orgName = area + '县委'; label = '县委';
          break;
        }
        case '市辖区': {
          const a5 = EX.randomAreaOf(curProv, curCity);
          area = a5;
          orgName = a5 + '区委'; label = '市辖区区委';
          break;
        }
        case '州政府': {
          const zhou = (FY.cityMap[curProv] || []).find(x => /自治州/.test(x));
          city = zhou || curCity; area = city;
          orgName = city + '人民政府'; label = '自治州政府';
          break;
        }
        case '部委': {
          /* 中央机关无省市区划前缀,任职机构为部委本身,内设司局不作任职机构(司长除外) */
          province = ''; city = ''; area = '';
          orgName = /中央纪委/.test(j.t) ? '中央纪委国家监委'
            : /中央组织部/.test(j.t) ? '中央组织部'
            : /国家发展和改革委员会/.test(j.t) ? '国家发展和改革委员会'
            : /国家局/.test(j.t) ? '国家局（部委管理）'
            : (j.t.match(/^(.+?部)/) || [])[1] || '中央部委';
          if (!/司长/.test(j.t)) secName = '';
          label = orgName;
          break;
        }
        case '直辖市': {
          province = '北京市'; city = '北京市'; area = '朝阳区';
          orgName = '北京市委'; label = '直辖市';
          break;
        }
        default: break;
      }

      const fullLoc = [province, city, area].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join('·');
      const isCentral = j.org === '部委';
      out.push({
        t: j.t, note: j.note, label,
        province, city, area,
        orgName,
        sec: secName,
        unit: isCentral ? orgName + (secName ? '·' + secName : '')
          : fullLoc + '·' + orgName + (secName && secName !== fullLoc ? '·' + secName : ''),
        level,
      });
    }
    return out;
  };
})();

;
/* ============================================================
   仕途 · 月度结算 / 终身大事 / 车库 三个面板的界面
   ============================================================ */
(function () {
  'use strict';
  const money = v => '¥' + Math.round(Math.abs(v)).toLocaleString('zh-CN');

  /* ---------------- 月度工资条 ---------------- */
  window.cardSalary = function (g) {
    const p = g.player;
    const lv = p.level || 0;
    const salary = EX.salaryOf(lv);
    const spouseInc = p.spouse ? Math.round((p.spouse.salary || 0) / 10000 * 10) / 10 : 0;
    const last = p.lastPay || null;
    const months = g.monthsWorked || 0;
    return `<div class="card">
      <div class="ch"><span class="ic orange">薪</span><h3>工资</h3>
        <span class="tail">${RANK.byIndex(lv).name}</span></div>
      <div style="display:flex;align-items:baseline;gap:8px">
        <b style="font-size:20px;color:var(--plum)">¥${salary.toLocaleString('zh-CN')}</b>
        <span class="sm dim">/ 月</span>
      </div>
      <div class="sm dim" style="margin-top:6px">
        发薪日：每月 5 日 · 已工作 ${months} 个月
        ${p.spouse ? `<br>配偶（${p.spouse.role}）收入 ¥${(p.spouse.salary / 1000).toFixed(0)}k/月` : ''}
      </div>
      ${last ? `<div style="margin-top:8px;border-top:1px dashed var(--line);padding-top:8px">
        <div class="sm dim">上次到账（${last.date}）</div>
        <div style="font-size:15px;color:#3f7d5c;font-weight:400">+${money(last.amount)}</div>
        ${last.bonus ? `<div class="sm" style="color:#8a6a33">含年终奖 ${money(last.bonus)}</div>` : ''}
      </div>` : '<div class="sm dim" style="margin-top:8px">下个月 5 日到账第一笔工资</div>'}
      <div class="kv" style="margin-top:8px"><span>家庭净资产</span><span><b>${p.netWorth.toFixed(1)} 万</b></span></div>
    </div>`;
  };

  /* ---------------- 终身大事 ---------------- */
  window.cardFamily = function (g) {
    const p = g.player;
    if (!p.spouse) {
      if (window.EX && EX.ensureCandidates) EX.ensureCandidates(g);
      if (!g.candidates) g.candidates = [];
      const mw = window.CONC ? CONC.marryWait(g)
        : { legal: p.sex === '女' ? 20 : 22, ok: true, waitMonths: 0, reachTxt: '' };
      const waitTxt = mw.waitMonths >= 12
        ? Math.floor(mw.waitMonths / 12) + '年' + (mw.waitMonths % 12 ? (mw.waitMonths % 12) + '个月' : '')
        : mw.waitMonths + '个月';
      return `<div class="card">
        <div class="ch"><span class="ic">家</span><h3>终身大事</h3>
          <span class="tail">相亲候选 · 法定结婚年龄${p.sex === '女' ? '女20周岁' : '男22周岁'}</span></div>
        ${mw.ok
          ? '<p class="sm dim" style="margin:0 0 10px">你已达到法定结婚年龄（' + mw.legal + '周岁）。组织部和家里都在张罗，候选年龄与你相称，选一个结婚对象，婚后配偶收入并入家庭。</p>'
          : '<div style="border:1px solid #e8cf8f;background:#fffaf0;border-radius:10px;padding:9px 11px;margin-bottom:10px">' +
            '<b>还没到法定结婚年龄</b><div class="sm" style="margin-top:3px">法定结婚年龄：男22周岁、女20周岁。你现在' + p.age +
            '岁，' + mw.reachTxt + '满' + mw.legal + '周岁，还差' + waitTxt +
            '。未达年龄不能登记结婚，也不能绕过；可以先认识候选，到龄后再处对象结婚。' +
            (p.age <= 20 ? '专科20岁入仕的男生要等到22岁，这是法律规定，不是游戏卡你。' : '') + '</div></div>'}
        ${g.candidates.length ? g.candidates.map((c, i) => `
          <div style="border:1px solid var(--line);border-radius:11px;padding:10px 12px;margin-bottom:8px;background:#fffdfa;${mw.ok ? '' : 'opacity:.65'}">
            <div style="display:flex;align-items:baseline;gap:8px">
              <b>${c.name}</b>
              <span class="tag">${c.role}</span>
              <span class="sm dim">${c.age} 岁</span>
              <span style="margin-left:auto;color:var(--plum)">${Math.round(c.looks)} 分</span>
            </div>
            <div class="sm" style="color:#7a5c1e;margin:3px 0 7px">${c.desc} · 月收入约 ¥${(c.salary / 1000).toFixed(0)}k</div>
            <button class="btn sm primary" data-marry="${i}" ${mw.ok ? '' : 'disabled'} style="min-height:44px">${mw.ok ? '处对象结婚' : '未达法定年龄（还差' + waitTxt + '）'}</button>
          </div>`).join('') : '<p class="sm dim">正在安排相亲候选…</p>'}
        <button class="btn sm ghost wide" data-candrefresh="1" style="min-height:44px">换一批候选（1行动点 · 每月限换一次）</button>
      </div>`;
    }
    const c = p.spouse;
    const fam = p.family || { children: [], happiness: 80 };
    return `<div class="card">
      <div class="ch"><span class="ic green">家</span><h3>家庭</h3></div>
      <div style="display:flex;align-items:center;gap:10px">
        <div style="width:44px;height:44px;border-radius:12px;background:linear-gradient(160deg,#fbe8ee,#e8e0f0);
          display:grid;place-items:center;font-size:20px"></div>
        <div class="grow">
          <div style="font-size:15px;font-weight:400;color:var(--plum)">${c.name}</div>
          <div class="sm dim">${c.role} · ${c.age} 岁 · 月收入 ¥${(c.salary / 1000).toFixed(0)}k${c.marriedAt ? ' · ' + c.marriedAt + '结婚' : ''}</div>
        </div>
      </div>
      <div class="rateRow" style="margin-top:10px"><span class="n">家庭和睦</span>
        <div class="prog"><i style="width:${fam.happiness}%;background:${fam.happiness > 60 ? '#4a8c5c' : '#c99a5b'}"></i></div>
        <span style="text-align:right">${Math.round(fam.happiness)}</span></div>
      <div class="kv" style="margin-top:8px"><span>子女</span><span>${fam.children.length ? fam.children.map(x => x.name + '（' + x.age + '岁）').join('、') : '暂无'}</span></div>
      ${fam.children.length < 3 ? `<button class="btn sm ghost wide" style="margin-top:8px" data-child="1">要个孩子（20 万）</button>` : ''}
    </div>`;
  };

  /* ---------------- 车库 ---------------- */
  window.cardGarage = function (g) {
    const p = g.player;
    if (!p.garage) p.garage = [];
    /* 只保留一辆（旧存档兼容） */
    if (p.garage.length > 1) p.garage = p.garage.slice(0, 1);
    const cur = p.garage[0];
    const m = cur ? CAR.modelById(cur.model) : null;
    return `<div class="card">
      <div class="ch"><span class="ic blue">车</span><h3>我的车</h3>
        <span class="tail">${cur ? '1 / 1 辆' : '暂无'}</span></div>
      ${(cur && m) ? `<div style="display:flex;align-items:center;gap:10px;border:1px solid var(--line);
          border-radius:10px;padding:8px 10px;background:#fffdfa">
          <div style="width:132px;height:84px;border-radius:8px;overflow:hidden;background:#eef2f6;flex:none">
            <img loading="lazy" decoding="async" src="${(window.__CAR_IMG && window.__CAR_IMG[m.id]) || ('cars/' + m.id + '.jpg')}" style="width:100%;height:100%;object-fit:contain;object-position:center" onerror="this.style.display='none'">
          </div>
          <div class="grow">
            <b style="font-size:13.5px">${m.t}</b>
            <div class="sm dim">${m.cls} · ${m.cc}</div>
            <div style="margin-top:4px">${CAR.plateSvg(cur.plate, (p.position||{}).province, false)}</div>
            <div class="sm dim" style="font-size:11px;margin-top:2px">个人限 1 辆 · 换车时原车按 55% 折价回收</div>
          </div>
        </div>` : '<p class="sm dim" style="margin:0">还没车。去「市场」买车，按职级分配车牌号。</p>'}
      <button class="btn sm ghost wide" style="margin-top:6px" data-navto="market">${cur ? '去市场换车 →' : '去市场看车 →'}</button>
    </div>`;
  };

})();

;
/* ============================================================
   仕途 · 人生大事：房子 / 纪委约谈 / 主政一方 / 退休结算
   ============================================================ */
const LF = {};
const _clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------------- 房子 ---------------- */
LF.HOUSES = [
  { key: 'h1', name: '单位老家属院',   price: 45,  need: 0, desc: '两室一厅，单位分的，离办公室走路 5 分钟', bonus: { commute: 2 } },
  { key: 'h2', name: '城东小区两居',   price: 120, need: 1, desc: '电梯房，有学区，通勤 20 分钟', bonus: { family: 3 } },
  { key: 'h3', name: '江景三居',       price: 280, need: 3, desc: '临江景观，孩子上学方便', bonus: { family: 5, face: 3 } },
  { key: 'h4', name: '市中心大平层',   price: 560, need: 4, desc: '180 平，地段极佳，社交门面', bonus: { face: 6, family: 4 } },
  { key: 'h5', name: '独栋别墅',       price: 1200, need: 5, desc: '带花园，安静，适合接待', bonus: { face: 8, family: 5 } },
];

LF.buyHouse = function (g, key) {
  const p = g && g.player;
  const h = LF.HOUSES.find(x => x.key === key);
  if (!h) return { ok: false, msg: '没有这个房' };
  if ((p.level || 0) < h.need) return { ok: false, msg: '职级不够，买卖不出去' };
  if (p.house === h.key) return { ok: false, msg: '已经住在这里了' };
  if (p.netWorthInspect !== undefined && h.price > p.netWorth * 3.2) {
    return { ok: false, msg: '房价与你的收入不匹配，容易被举报（净资产 ' + p.netWorth.toFixed(1) + ' 万）' };
  }
  if (p.netWorth < h.price) return { ok: false, msg: '钱不够，还差 ' + (h.price - p.netWorth).toFixed(1) + ' 万' };
  p.netWorth -= h.price;
  p.house = key;
  p.houseName = h.name;
  p.exposure = (p.exposure || 0) + (h.price > 300 ? 1 : 0);
  g.news.unshift({ t: `搬进了${h.name}（${h.price} 万）`, date: `${g.year}/${g.month}` });
  if (window.SCENE_ANIM) SCENE_ANIM.play(g, 'housewarming', { house: h.name });
  return { ok: true, house: h };
};

/* ---------------- 纪委约谈 ---------------- */
LF.disciplineRisk = function (g) {
  const p = g && g.player;
  let risk = 0;
  risk += Math.max(0, (60 - (p.attrs.clean || 60))) * 0.9;
  risk += (p.exposure || 0) * 6;
  risk += (p.cars || (p.garage || []).length) * 2;
  risk -= (p.level || 0) * 1.2;
  return _clamp(risk, 0, 100);
};

LF.maybeDiscipline = function (g) {
  const p = g && g.player;
  const risk = LF.disciplineRisk(g);
  if (Math.random() * 100 > risk * 0.22) return null;
  const q = _pick([
    { q: '你名下的车，购买资金从哪来的？',        good: '按规定登记，车款来自家庭储蓄和配偶收入', bad: '朋友借的，具体不方便说' },
    { q: '有群众反映你经常出入高档场所，怎么解释？', good: '都是公务接待，有审批单据',           bad: '个人社交，跟工作无关' },
    { q: '你和某企业老板关系密切，是否存在利益输送？', good: '没有不当往来，随时可以核查',     bad: '就是普通朋友吃个饭' },
    { q: '你配偶名下这笔大额转账说明一下。',        good: '配偶自己经营所得，完税凭证齐全',     bad: '家里亲戚给的，没凭证' },
  ]);
  return { id: ++g.seq, ...q, risk };
};

LF.answerDiscipline = function (g, good) {
  const p = g && g.player;
  if (good) {
    p.attrs.clean = _clamp((p.attrs.clean || 60) + 4, 0, 100);
    p.examPts += 3;
    g.news.unshift({ t: '纪委谈话：如实说明，未发现问题。', date: `${g.year}/${g.month}` });
    return { ok: true, msg: '如实说明通过，廉洁 +4，考察分 +3' };
  }
  p.attrs.clean = _clamp((p.attrs.clean || 60) - 10, 0, 100);
  p.perf = Math.max(0, (p.perf || 0) - 5);
  p.examPts = Math.max(0, p.examPts - 8);
  p.level = Math.max(0, (p.level || 0) - 1);
  p.exposure = Math.max(0, (p.exposure || 0) - 2);
  g.news.unshift({ t: '纪委谈话：交代问题，受到诫勉谈话处理。', date: `${g.year}/${g.month}` });
  return { ok: false, msg: '被诫勉谈话：廉洁 -10，考察分 -8，职级降一级' };
};

/* ---------------- 主政一方（正处及以上才有） ---------------- */
LF.GOV_ACTIONS = [
  { key: 'invest', name: '招商引资', cost: 2, desc: '跑企业、谈项目，涨 GDP', fx: g => { g.metrics.gdp = _clamp((g.metrics.gdp || 50) + 6, 0, 100); g.player.perf = (g.player.perf || 0) + 3; } },
  { key: 'stable', name: '排查风险隐患', cost: 2, desc: '维稳，涨稳定度', fx: g => { g.metrics.stable = _clamp((g.metrics.stable || 50) + 6, 0, 100); } },
  { key: 'people', name: '下基层走访', cost: 2, desc: '民生，涨群众满意度', fx: g => { g.metrics.livelihood = _clamp((g.metrics.livelihood || 50) + 5, 0, 100); g.player.examPts += 2; } },
  { key: 'env', name: '抓生态整改', cost: 2, desc: '生态指标', fx: g => { g.metrics.eco = _clamp((g.metrics.eco || 50) + 6, 0, 100); } },
  { key: 'biz', name: '优化营商环境', cost: 2, desc: '营商环境', fx: g => { g.metrics.biz = _clamp((g.metrics.biz || 50) + 6, 0, 100); } },
  { key: 'clean', name: '部署专项整治', cost: 2, desc: '治安指数 + 廉洁', fx: g => { g.metrics.order = _clamp((g.metrics.order || 50) + 5, 0, 100); g.player.attrs.clean = _clamp((g.player.attrs.clean || 60) + 3, 0, 100); } },
];

/* ---------------- 退休结算 ---------------- */
LF.canRetire = g => (g.player.age || 23) >= 60;

LF.retire = function (g) {
  const p = g && g.player;
  const lv = p.level || 0;
  const rankName = (window.RANK ? RANK.byIndex(lv).name : '科员');
  const years = (p.age || 23) - 23;
  const pension = Math.round(4200 * (1 + lv * 0.35));
  return {
    name: p.name, rankName, level: lv, years, pension,
    netWorth: p.netWorth, cars: (p.garage || []).length,
    children: (p.family && p.family.children.length) || 0,
    spouse: p.spouse ? p.spouse.name : null,
    score: Math.round(_clamp(lv * 10 + p.examPts * 0.2 + (p.netWorth / 40), 0, 100)),
  };
};

/* ---------------- 教程文案 ---------------- */
LF.TUTORIAL = [
  ['基本玩法', '每次「沟通与联系」选对象和事项花 1 行动点，行动点用完点「推进一月」。任务完成形成履职记录，不自动提拔；提拔须八项条件齐备、有职数空缺并走完整任职流程。'],
  ['升职', '任职年限 + 考察分 双达标后点「申请提拔」。通过后弹出职位选择器，每级 12-20 个岗位可选，含跨省跨市跨系统。'],
  ['工资', '按月到账，职级越高越多（科员 4200 → 省委书记 38000）。年终奖 = 月薪 × 绩效系数 × 6。'],
  ['买车', '去「市场」买车。车牌按职级分配：省委书记 00001 起，科员是随机五位甚至带字母。'],
  ['成家', '底栏「人生」页「感情与家庭」卡：相亲候选或组织架构单身干部都可认识→处对象→恋爱→求婚→登记（法定结婚年龄男22周岁、女20周岁，双方校验，未达年龄按钮禁用并显示还差多久；信任≥30解锁私人话题、感情≥40表白、恋爱满1个月+感情≥70+信任≥50求婚；候选可换一批，1行动点每月一次，不影响当前对象）。级别只影响接触范围，不决定恋爱资格；婚后自动任职回避核查，配偶收入并入家庭、开支每月结算。'],
  ['房子', '在「人生」页买房。价格超过收入太多会被纪检盯上。'],
  ['纪律', '廉洁低、车多房贵、身家太高，纪委可能找你谈话。如实说明还是狡辩，自己选。'],
  ['主政一方', '正处级及以上可以招商、维稳、走访、抓生态，会实打实改变指标。'],
  ['退休', '60 岁退休，按最终职级结算，走完一生。'],
];

;
/* ============================================================
   仕途 · 人生页扩展卡片：房子 / 主政一方 / 退休
   ============================================================ */
(function () {
  'use strict';
  const money = v => '¥' + Math.round(Math.abs(v)).toLocaleString('zh-CN');

  window.lifeHouse = function () {
    const g = window.G, p = g.player;
    const cur = LF.HOUSES.find(h => h.key === p.house);
    return `<div class="card">
      <div class="ch"><span class="ic orange">房</span><h3>住房</h3>
        <span class="tail">${cur ? cur.name : '住单位宿舍'}</span></div>
      <div class="kv"><span>家庭净资产</span><span><b>${(p.netWorth || 0).toFixed(1)} 万</b></span></div>
      <div class="kv"><span>廉洁</span><span>${Math.round(p.attrs.clean || 60)} / 100</span></div>
      <div class="kv"><span>关注度</span><span style="color:${(p.exposure || 0) > 3 ? '#a5463e' : '#5b3b6f'}">${p.exposure || 0}</span></div>
      ${LF.HOUSES.map(h => {
        const owned = p.house === h.key;
        const canLv = (p.level || 0) >= h.need;
        const afford = (p.netWorth || 0) >= h.price;
        return `<div style="border:1px solid ${owned ? '#7b5a96' : 'var(--line)'};background:${owned ? '#f4eefa' : '#fffdfa'};
          border-radius:10px;padding:9px 12px;margin-top:8px">
          <div style="display:flex;align-items:baseline;gap:8px">
            <b style="color:#5b3b6f">${h.name}</b>
            <span style="margin-left:auto;font-weight:400;color:var(--plum)">${h.price} 万</span>
          </div>
          <div class="sm" style="color:#7a5c1e;margin:3px 0 6px">${h.desc}</div>
          ${owned ? '<span class="tag">正在居住</span>' :
            !canLv ? `<span class="sm dim">职位还不够（需 ${RANK.byIndex(h.need).name}）</span>` :
            !afford ? `<span class="sm dim">钱不够，还差 ${(h.price - (p.netWorth || 0)).toFixed(1)} 万</span>` :
            `<button class="btn sm primary" data-house="${h.key}">买下</button>`}
        </div>`;
      }).join('')}
      <p class="sm dim" style="margin:8px 0 0">房价高出收入太多会被纪检盯上。车越多、房越贵，「关注度」越高。</p>
    </div>`;
  };

  window.lifeGovern = function () {
    const g = window.G, p = g.player;
    if ((p.level || 0) < 4) {
      return `<div class="card">
        <div class="ch"><span class="ic">政</span><h3>主政一方</h3><span class="tail">正处级解锁</span></div>
        <p class="sm dim" style="margin:0">到正处级（区长/县长/县委书记）才有真正主政的权力。现在你只负责一个科室。</p>
      </div>`;
    }
    return `<div class="card">
      <div class="ch"><span class="ic green">政</span><h3>主政一方</h3>
        <span class="tail">每项花 2 行动点</span></div>
      <div class="acts" style="display:flex;flex-wrap:wrap;gap:6px">
        ${LF.GOV_ACTIONS.map(a => `<button class="act" data-gov="${a.key}"
          ${(p.ap || 0) < a.cost ? 'disabled' : ''}
          style="flex:1 1 30%;border:1px solid var(--line);background:#fffdfa;border-radius:9px;
          padding:8px 6px;font-size:12.5px;cursor:pointer">
          ${a.name}<span class="sm dim" style="display:block;font-size:11px">${a.desc}</span></button>`).join('')}
      </div>
      <p class="sm dim" style="margin:8px 0 0">这些动作会实打实改变辖区指标，指标好、政绩才好看，提拔才有底气。</p>
    </div>`;
  };

  window.lifeRetire = function () {
    const g = window.G, p = g.player;
    const age = p.age || 23;
    const can = age >= 60;
    return `<div class="card">
      <div class="ch"><span class="ic">终</span><h3>退休</h3>
        <span class="tail">${age} / 60 岁</span></div>
      <div class="prog"><i style="width:${Math.min(100, age / 60 * 100)}%;background:linear-gradient(90deg,#9a79bd,#5b3b6f)"></i></div>
      <p class="sm dim" style="margin:8px 0">${can ? '已经到退休年龄，可以办理退休手续。' :
        '还有 ' + (60 - age) + ' 年退休。退休时按最终职级结算一生。'}</p>
      ${can ? '<button class="btn primary wide" data-retire="1">办理退休，看一生总结</button>' : ''}
    </div>`;
  };
})();

;
