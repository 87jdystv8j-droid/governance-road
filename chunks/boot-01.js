
/* FIX3J early: B16 北京时间 / B17 存档真压缩(透明层) / B18 加载看门狗
   注入位置: BUILD_CONFIG 之后、内部构建存储隔离之前。
   内部隔离层捕获的 rawGet/rawSet 即本层, test_ 前缀键同样透明压缩。 */
(function () {
  'use strict';
  if (window.__FIX3J_EARLY__) return; window.__FIX3J_EARLY__ = true;

  /* ---------- B16 北京时间 ---------- */
  window.__fmtBeijing = function (iso) {
    var t = Date.parse(iso); if (!isFinite(t)) return String(iso || '');
    var d = new Date(t + 8 * 3600 * 1000);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) +
      ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ' 北京时间';
  };

  /* ---------- B17 LZ77 真压缩 ----------
     格式: 'F3JZ1:' + 15bit/字打包的字节流。
     token: tag<128 字面串(tag+1 字节); tag>=128 匹配 len=tag-128+4,
     后跟 2 字节小端 offset-1。 */
  var PREFIX = 'F3JZ1:';
  function lzCompressBytes(src) {
    var n = src.length, out = [];
    var head = new Int32Array(65536).fill(-1);
    var prev = new Int32Array(Math.max(n, 1)).fill(-1);
    function hash(i) { return ((src[i] << 10) ^ (src[i + 1] << 5) ^ src[i + 2]) & 65535; }
    var litStart = 0, i = 0;
    function flushLit(end) {
      var s = litStart;
      while (s < end) {
        var run = Math.min(128, end - s);
        out.push(run - 1);
        for (var k = 0; k < run; k++) out.push(src[s + k]);
        s += run;
      }
    }
    while (i < n) {
      var bestLen = 0, bestOff = 0;
      if (i + 2 < n) {
        var cand = head[hash(i)], tries = 0;
        while (cand >= 0 && i - cand <= 65535 && tries < 32) {
          var len = 0, maxLen = Math.min(131, n - i);
          while (len < maxLen && src[cand + len] === src[i + len]) len++;
          if (len > bestLen) { bestLen = len; bestOff = i - cand; if (len >= 131) break; }
          cand = prev[cand]; tries++;
        }
      }
      if (bestLen >= 4) {
        flushLit(i);
        out.push(128 + (bestLen - 4), (bestOff - 1) & 255, ((bestOff - 1) >> 8) & 255);
        var endI = i + bestLen;
        for (; i < endI; i++) {
          if (i + 2 < n) { var h = hash(i); prev[i] = head[h]; head[h] = i; }
        }
        litStart = i;
      } else {
        if (i + 2 < n) { var h2 = hash(i); prev[i] = head[h2]; head[h2] = i; }
        i++;
      }
    }
    flushLit(n);
    return new Uint8Array(out);
  }
  function lzDecompressBytes(src, origLen) {
    var out = new Uint8Array(origLen), op = 0, i = 0;
    while (i < src.length) {
      var tag = src[i++];
      if (tag < 128) {
        var run = tag + 1;
        for (var k = 0; k < run; k++) out[op++] = src[i++];
      } else {
        var len = tag - 128 + 4;
        var off = (src[i] | (src[i + 1] << 8)) + 1; i += 2;
        var s = op - off;
        for (var j = 0; j < len; j++) out[op++] = out[s + j];
      }
    }
    return out;
  }
  function packBytes(bytes) {
    var chars = [], acc = 0, bits = 0;
    for (var i = 0; i < bytes.length; i++) {
      acc = (acc << 8) | bytes[i]; bits += 8;
      while (bits >= 15) { bits -= 15; chars.push(String.fromCharCode(0x1000 + ((acc >> bits) & 32767))); }
      acc &= (1 << bits) - 1;
    }
    if (bits > 0) chars.push(String.fromCharCode(0x1000 + ((acc << (15 - bits)) & 32767)));
    return chars.join('');
  }
  function unpackBytes(str, byteLen) {
    var out = new Uint8Array(byteLen), op = 0, acc = 0, bits = 0;
    for (var i = 0; i < str.length && op < byteLen; i++) {
      acc = (acc << 15) | (str.charCodeAt(i) - 0x1000); bits += 15;
      while (bits >= 8 && op < byteLen) { bits -= 8; out[op++] = (acc >> bits) & 255; }
      acc &= (1 << bits) - 1;
    }
    return out;
  }
  var enc = new TextEncoder(), dec = new TextDecoder();
  function compressStr(str) {
    var bytes = enc.encode(str);
    var comp = lzCompressBytes(bytes);
    /* 头: 原始字节数.压缩字节数. */
    return PREFIX + bytes.length + '.' + comp.length + '.' + packBytes(comp);
  }
  function decompressStr(str) {
    var rest = str.slice(PREFIX.length);
    var d1 = rest.indexOf('.'), d2 = rest.indexOf('.', d1 + 1);
    var origLen = Number(rest.slice(0, d1)), compLen = Number(rest.slice(d1 + 1, d2));
    var comp = unpackBytes(rest.slice(d2 + 1), compLen);
    return dec.decode(lzDecompressBytes(comp, origLen));
  }
  window.__F3J_Z = { compress: compressStr, decompress: decompressStr, prefix: PREFIX,
    isCompressed: function (v) { return typeof v === 'string' && v.indexOf(PREFIX) === 0; } };

  /* ---------- 透明存储层 ----------
     只压存档键; getItem 透明解压, 导出/导入/旧档读取全部拿到明文 JSON。
     写入: 先明文落盘保证不丢, 空闲时异步压缩替换(值未变才替换);
     页面隐藏/关闭前同步 flush。首次压缩前原档备份独立键, 校验失败回退。 */
  var rawGet = Storage.prototype.getItem, rawSet = Storage.prototype.setItem;
  function isSaveKey(k) {
    return typeof k === 'string' &&
      /(^|_)fy_v2_save(_|$)/.test(k) && k.slice(-5) !== '_meta' ||
      /(^|_)fy_pending_newgame/.test(k) || /(^|_)fy_draft/.test(k);
  }
  var pending = {}; /* key -> plaintext awaiting idle compression */
  var idleScheduled = false;
  window.__F3J_SAVE_STATS__ = { writes: 0, compressed: 0, plainBytes: 0, storedChars: 0,
    lastCompressMs: 0, failures: 0, backups: 0 };
  function backupKey(k) {
    var h = 2166136261;
    for (var i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (k.indexOf('test_') === 0 ? 'test_fy_f3jbak_' : 'fy_f3jbak_') + (h >>> 0).toString(36);
  }
  function compressKey(k) {
    var plain = pending[k]; if (plain == null) return;
    delete pending[k];
    try {
      var cur = rawGet.call(window.localStorage, k);
      if (cur !== plain) return; /* 已被更新的写入取代 */
      if (plain.length < 20000) return; /* 小档不压, 避免无谓开销 */
      var t0 = performance.now();
      var packed = compressStr(plain);
      /* 读回校验: 解压必须逐字一致才替换 */
      if (decompressStr(packed) !== plain) throw new Error('verify mismatch');
      var bk = backupKey(k);
      if (plain.length < 800000 && !rawGet.call(window.localStorage, bk)) {
        rawSet.call(window.localStorage, bk, plain);
        window.__F3J_SAVE_STATS__.backups++;
      }
      rawSet.call(window.localStorage, k, packed);
      var st = window.__F3J_SAVE_STATS__;
      st.compressed++; st.plainBytes = enc.encode(plain).length;
      st.storedChars = packed.length;
      st.lastCompressMs = Math.round((performance.now() - t0) * 10) / 10;
      window.__F3J_LAST_COMPRESS__ = { key: k, plainChars: plain.length,
        plainBytes: st.plainBytes, storedChars: packed.length, ms: st.lastCompressMs };
    } catch (e) {
      window.__F3J_SAVE_STATS__.failures++;
      /* 回退: 明文仍在原键(替换前失败)或从备份恢复 */
      try {
        var now = rawGet.call(window.localStorage, k);
        if (!now || window.__F3J_Z.isCompressed(now)) {
          var bak = rawGet.call(window.localStorage, backupKey(k));
          if (bak) rawSet.call(window.localStorage, k, bak);
        }
      } catch (e2) {}
      window.__F3J_COMPRESS_FAIL__ = String(e && e.message || e);
      if (typeof window.toast==='function') setTimeout(function () {
        window.toast('存档压缩失败,已保留原档未改动。');
      }, 300);
    }
  }
  function scheduleIdle() {
    if (idleScheduled) return; idleScheduled = true;
    var run = function () {
      idleScheduled = false;
      Object.keys(pending).forEach(compressKey);
    };
    if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 2500 });
    else setTimeout(run, 600);
  }
  window.__F3J_FLUSH_COMPRESS__ = function () {
    Object.keys(pending).forEach(compressKey);
    return window.__F3J_LAST_COMPRESS__ || null;
  };
  Storage.prototype.getItem = function (k) {
    var v = rawGet.call(this, k);
    if (v && window.__F3J_Z.isCompressed(v)) {
      try { return decompressStr(v); }
      catch (e) {
        var bak = rawGet.call(this, backupKey(k));
        if (bak) return bak;
        throw e;
      }
    }
    return v;
  };
  function stripCaches(v) {
    if (typeof v !== 'string' || v.indexOf('__regCache') < 0) return v;
    try {
      var o = JSON.parse(v), changed = false;
      Object.keys(o).forEach(function (key) {
        if (/^__.*[Cc]ache$/.test(key) || key === '__regCache') { delete o[key]; changed = true; }
      });
      return changed ? JSON.stringify(o) : v;
    } catch (e) { return v; }
  }
  Storage.prototype.setItem = function (k, v) {
    if (isSaveKey(k)) { v = stripCaches(v);
      if (Object.keys(pending).length) window.__F3J_FLUSH_COMPRESS__(); }
    rawSet.call(this, k, v);
    if (this === window.localStorage && isSaveKey(k) &&
        typeof v === 'string' && v.length >= 20000 &&
        !window.__F3J_Z.isCompressed(v)) {
      pending[k] = v;
      window.__F3J_SAVE_STATS__.writes++;
      scheduleIdle();
    }
  };
  window.addEventListener('beforeunload', function () { window.__F3J_FLUSH_COMPRESS__(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) window.__F3J_FLUSH_COMPRESS__();
  });

  /* ---------- B18 加载看门狗 ----------
     冷加载/刷新后若 boot 未完成: 可见状态+手动重试+存档未受影响,
     自动重试最多2次(退避), 不许纯白屏。 */
  var bootDone = false;
  window.__F3J_BOOT_OK__ = function () {
    bootDone = true;
    var el = document.getElementById('f3jWatchdog');
    if (el) el.remove();
    try { sessionStorage.removeItem('f3j_retry'); } catch (e) {}
  };
  function appVisible() {
    var bl = document.getElementById('bootLoader');
    if (!bl) return true;
    if (bl.style.display === 'none' || bl.classList.contains('hidden')) return true;
    var g = document.getElementById('game'), s = document.getElementById('setup'),
        a = document.getElementById('authHost');
    function vis(e) { return e && !e.classList.contains('hidden') &&
      e.offsetParent !== null && e.innerHTML.trim().length > 0; }
    return vis(g) || vis(s) || (a && a.innerHTML.trim().length > 0);
  }
  function showWatchdog(n) {
    if (document.getElementById('f3jWatchdog') || !document.body) return;
    var d = document.createElement('div');
    d.id = 'f3jWatchdog';
    d.setAttribute('role', 'alert');
    d.style.cssText = 'position:fixed;inset:auto 16px 24px 16px;z-index:99999;background:#FFFDF8;' +
      'border:1px solid #E7E0D4;border-radius:14px;padding:14px 16px;box-shadow:0 8px 30px rgba(47,42,51,.18);' +
      'font:15px/1.6 sans-serif;color:#2F2A33;text-align:center';
    d.innerHTML = '<div style="font-weight:400">正在重连（第 ' + n + ' 次）…</div>' +
      '<div style="color:#8A827B;font-size:13.5px;margin:4px 0 10px">网络或服务器响应较慢，你的存档未受影响。</div>' +
      '<button id="f3jRetryBtn" style="min-height:44px;padding:0 22px;border:0;border-radius:10px;' +
      'background:#6D5BD6;color:#fff;font-size:15px;font-weight:400">手动重试</button>';
    document.body.appendChild(d);
    document.getElementById('f3jRetryBtn').onclick = function () { retryNow(); };
  }
  function retryNow() {
    var n = 0;
    try { n = Number(sessionStorage.getItem('f3j_retry') || 0) + 1;
      sessionStorage.setItem('f3j_retry', String(n)); } catch (e) {}
    var u = new URL(location.href);
    u.searchParams.set('r', String(Date.now()));
    location.replace(u.toString());
  }
  var started = Date.now();
  var wdTimer = setInterval(function () {
    if (bootDone || appVisible()) { window.__F3J_BOOT_OK__(); clearInterval(wdTimer); return; }
    var elapsed = Date.now() - started;
    var n = 0;
    try { n = Number(sessionStorage.getItem('f3j_retry') || 0); } catch (e) {}
    if (elapsed > 6000) showWatchdog(n + 1);
    if (elapsed > 15000 && n < 2) { clearInterval(wdTimer); retryNow(); }
    if (elapsed > 60000) clearInterval(wdTimer);
  }, 1000);
})();


;
/* ===== 内部构建逻辑（同源BUILD_CONFIG.internal门控，正式模式不执行） ===== */
(function () {
  'use strict';
  if (!window.BUILD_CONFIG || !window.BUILD_CONFIG.internal) return;
  var EXPIRES_ISO = window.BUILD_CONFIG.expiresAt;
  var EXPIRES_AT = Date.parse(EXPIRES_ISO);
  window.__TEST_INTERNAL__ = true;
  window.__TEST_EXPIRES_ISO__ = EXPIRES_ISO;
  window.__TEST_EXPIRES_AT__ = EXPIRES_AT;
  window.__TEST_REDEEM_FETCH_COUNT__ = 0;
  window.__TEST_BUILD_ID__ = window.BUILD_CONFIG.buildId;
  window.__TEST_PW_HASH__ = window.BUILD_CONFIG.pwHash;
  window.__TEST_PW_DATE__ = window.BUILD_CONFIG.pwDate;
  window.__TEST_EXPIRED__ = !isFinite(EXPIRES_AT) || Date.now() >= EXPIRES_AT;
  window.__TEST_LOCK__ = window.__TEST_EXPIRED__ ? 'closed' : null;

  /* 到期锁入口不清档：继续进存档摘要页，继续按钮置灰（LATE层），
     心跳服务端校验+工作流删test/兜底。改本机时钟绕客户端层靠心跳Date头纠正。 */

  /* ---- 存储隔离：全部键加 test_ 前缀，不读不写正式版键 ---- */
  var rawGet = Storage.prototype.getItem, rawSet = Storage.prototype.setItem,
      rawRemove = Storage.prototype.removeItem, rawKey = Storage.prototype.key;
  var rawLengthDesc = Object.getOwnPropertyDescriptor(Storage.prototype, 'length');
  var LS = window.localStorage;
  function rawLength() {
    try { return rawLengthDesc && rawLengthDesc.get ? rawLengthDesc.get.call(LS) : LS.length; }
    catch (e) { return 0; }
  }
  function rawKeys() {
    var ks = [];
    try { for (var i = 0; i < rawLength(); i++) { var k = rawKey.call(LS, i); if (k) ks.push(k); } } catch (e) {}
    return ks;
  }
  /* 持久化申请：请浏览器承诺不自动清理本站数据（无痕/内置浏览器通常拒绝，
     LATE层据此明示警告，不再静默丢档）。存档本体仍写 localStorage。 */
  window.__TEST_STORAGE_PERSISTED__ = null;
  try {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().then(function (ok) {
        window.__TEST_STORAGE_PERSISTED__ = !!ok;
      }).catch(function () { window.__TEST_STORAGE_PERSISTED__ = false; });
      if (navigator.storage.persisted) navigator.storage.persisted().then(function (ok) {
        if (window.__TEST_STORAGE_PERSISTED__ == null) window.__TEST_STORAGE_PERSISTED__ = !!ok;
      }).catch(function () {});
    }
  } catch (e) {}
  /* 原始入口同样强制 test_ 前缀：任何调用方都碰不到正式版键 */
  function rawPrefixed(k) { k = String(k); return k.indexOf('test_') === 0 ? k : 'test_' + k; }
  window.__TEST_RAW_LS__ = {
    get: function (k) { return rawGet.call(LS, rawPrefixed(k)); },
    set: function (k, v) { rawSet.call(LS, rawPrefixed(k), v); },
    remove: function (k) { rawRemove.call(LS, rawPrefixed(k)); },
    keys: function () { return rawKeys().filter(function (k) { return k.indexOf('test_') === 0; }); }
  };

  /* FIX3C P0 旧存档识别迁移：每次启动扫描正式命名空间（卡密构建）存档键，
     不再一次性 flag。旧逻辑根因：迁移只跑一次且整段 try 静默吞错——
     复制大存档遇配额/键序问题失败后 flag 已写或 session 账号与存档 key
     不对齐，内部构建便直进入仕登记且无任何提示，像存档消失。
     现：存档键优先逐键复制（单键失败记录不中断），session 对齐存档账号；
     已有内部档与旧档并存不静默覆盖，给显式提示可查看/导出/迁移覆盖；
     损坏档同样显式提示归档查看/导出，严禁静默消失。正式键只读不写。 */
  var migratedSave = false, copied = 0;
  var oldSaveInfo = { found: false, state: 'none', formalKey: '', user: '',
    summary: null, copied: 0, errors: [] };
  function saveSummary(raw, metaRaw) {
    try {
      var o = JSON.parse(raw);
      if (!o || !o.player || !o.player.name) return null;
      var pos = o.player.position || {};
      var meta = null;
      try { meta = metaRaw ? JSON.parse(metaRaw) : null; } catch (e) {}
      return { name: o.player.name, sex: o.player.sex || '', age: o.player.age || '',
        edu: o.player.edu || '', school: o.player.school || '', major: o.player.major || '',
        unit: [pos.province, pos.city, pos.county, pos.org, pos.sec].filter(Boolean).join('·'),
        appointed: !!pos.org, /* FIX3E F1 未就任=草稿态，不得顶替正式档 */
        title: pos.title || o.player.rank || '',
        gameDate: (o.year || '') + '-' + (o.month || '') + '-' + (o.day || ''),
        savedAt: meta && meta.at ? meta.at : null };
    } catch (e) { return null; }
  }
  /* 存档隔离（群测口径）：内部构建绝不读、绝不写正式版任何键，
     不再扫描/迁移/复制正式存档与缓存。测试者从零开档，
     正式存档与卡密记忆在本机原样不动；已有 test_ 存档照常读。 */
  oldSaveInfo.state = 'none';
  window.__TEST_OLD_SAVE__ = oldSaveInfo;
  /* 测试命名空间内不保留卡密记忆/已用卡/归属，免卡密不留痕 */
  ['test_fy_cardmem_v1', 'test_fy_cardmem_remember_v1', 'test_fy_used_codes_v1', 'test_fy_code_owner_v1']
    .forEach(function (k) { try { rawRemove.call(LS, k); } catch (e) {} });

  /* 内部账号：免卡密、无到期。优先沿用复制来的 session/存档账号名，保证存档 key 对齐 */
  try {
    var users = {};
    try { users = JSON.parse(rawGet.call(LS, 'test_fy_users_v1') || '{}') || {}; } catch (e) { users = {}; }
    var sess = null;
    try { sess = JSON.parse(rawGet.call(LS, 'test_fy_session_v1') || 'null'); } catch (e) {}
    var user = (sess && sess.u && users[sess.u]) ? sess.u : null;
    if (!user) {
      var saveKeys = rawKeys().filter(function (k) {
        return k.indexOf('test_fy_v2_save_') === 0 && k.indexOf('test_fy_v2_save_prev_') !== 0 && k.slice(-5) !== '_meta';
      });
      if (saveKeys.length) user = saveKeys[0].slice('test_fy_v2_save_'.length);
    }
    if (!user) { var names = Object.keys(users); user = names.length ? names[0] : 'player1'; }
    if (!users[user]) users[user] = { nick: '内部测试', since: Date.now() };
    users[user].expireAt = 4102444800000; /* 2100-01-01，内部版无到期显示 */
    users[user].days = 36500;
    users[user].test1H = false;
    users[user].internal = true;
    rawSet.call(LS, 'test_fy_users_v1', JSON.stringify(users));
    rawSet.call(LS, 'test_fy_session_v1', JSON.stringify({ u: user, at: Date.now() }));
    window.__TEST_INTERNAL_USER__ = user;
  } catch (e) {}

  /* FIX3D P0 关标签丢档修复：
     1) 孤儿存档收养：当前账号无档但 test_ 命名空间有其他账号有效存档时，
        对齐 session/users 到该存档账号（按 meta 时间取最新），不再直进入仕登记
        静默看不见档。已有当前档绝不覆盖，其他档仅登记供提示导出。
     2) 旧构建存档识别：存档 internalBuild 与当前构建号不同即登记，
        LATE层明示「检测到旧构建存档，未自动迁移」+导出JSON+手动迁移，
        严禁静默。存档键本身不含构建号/口令/日期，跨构建同键可读。
     3) 与口令解耦：以上在口令校验前完成，口令未验证摘要照常展示（继续置灰）。 */
  window.__TEST_ORPHAN_ADOPTED__ = null;
  window.__TEST_OLD_BUILD_SAVES__ = [];
  window.__TEST_SAVE_KEYS__ = [];
  try {
    var testSaveKeys = rawKeys().filter(function (k) {
      return k.indexOf('test_fy_v2_save_') === 0 && k.indexOf('test_fy_v2_save_prev_') !== 0 && k.slice(-5) !== '_meta';
    });
    window.__TEST_SAVE_KEYS__ = testSaveKeys.slice();
    var curUser = window.__TEST_INTERNAL_USER__ || 'player1';
    var infos = testSaveKeys.map(function (k) {
      var raw = rawGet.call(LS, k);
      var sum = saveSummary(raw, rawGet.call(LS, k + '_meta'));
      var build = '';
      try { build = (JSON.parse(raw || '{}') || {}).internalBuild || ''; } catch (e) {}
      return { key: k, user: k.slice('test_fy_v2_save_'.length), raw: raw,
        summary: sum, build: build,
        at: sum && sum.savedAt ? sum.savedAt : 0 };
    }).filter(function (x) { return !!(x.summary && x.summary.appointed); }); /* FIX3E F1 草稿态不收养为正式档 */
    infos.sort(function (a, b) { return b.at - a.at; });
    var curInfo = infos.filter(function (x) { return x.user === curUser; })[0] || null;
    if (!curInfo && infos.length) {
      var adopt = infos[0];
      var users2 = {};
      try { users2 = JSON.parse(rawGet.call(LS, 'test_fy_users_v1') || '{}') || {}; } catch (e) {}
      if (!users2[adopt.user]) users2[adopt.user] = { nick: '内部测试', since: Date.now() };
      users2[adopt.user].expireAt = 4102444800000;
      users2[adopt.user].days = 36500;
      users2[adopt.user].test1H = false;
      users2[adopt.user].internal = true;
      rawSet.call(LS, 'test_fy_users_v1', JSON.stringify(users2));
      rawSet.call(LS, 'test_fy_session_v1',
        JSON.stringify({ u: adopt.user, at: Date.now() }));
      window.__TEST_INTERNAL_USER__ = adopt.user;
      window.__TEST_ORPHAN_ADOPTED__ = { user: adopt.user, key: adopt.key,
        summary: adopt.summary, fromUser: curUser };
      curInfo = adopt;
    }
    window.__TEST_OLD_BUILD_SAVES__ = infos.filter(function (x) {
      return x.build && x.build !== window.__TEST_BUILD_ID__;
    }).map(function (x) {
      return { key: x.key, user: x.user, build: x.build, summary: x.summary,
        isCurrent: !!curInfo && x.key === curInfo.key };
    });
  } catch (e) {
    window.__TEST_ORPHAN_ERROR__ = String(e && e.message || e);
  }

  try {
    var _pwRec = JSON.parse(rawGet.call(LS, 'test___internal_pw') || 'null');
    window.__TEST_PW_OK__ = !!(_pwRec && _pwRec.hash === window.__TEST_PW_HASH__ && _pwRec.date === window.__TEST_PW_DATE__ && _pwRec.buildId === window.__TEST_BUILD_ID__); /* FIX3E F8 免输绑构建号：换构建必须重验一次，旧记录无buildId同样失效 */
  } catch (e) { window.__TEST_PW_OK__ = false; }
  if (!window.__TEST_LOCK__ && !window.__TEST_PW_OK__) window.__TEST_LOCK__ = 'password';

  /* 命名空间补丁：游戏内一切 localStorage 读写自动落 test_ 前缀 */
  function prefixed(k) { k = String(k); return k.indexOf('test_') === 0 ? k : 'test_' + k; }
  Storage.prototype.getItem = function (k) {
    var v = rawGet.call(this, prefixed(k));
    /* 内部档 internal 标记只存原始值：游戏读档时剥离，避免本体误判拒绝；
       正式版无此注入层，读到 internal 标记直接拒绝（双保险） */
    try {
      if (v && String(k).indexOf('fy_v2_save') === 0 && String(k).indexOf('_meta') < 0 &&
          v.indexOf('"internal":true') >= 0) {
        var _o = JSON.parse(v);
        if (_o && _o.internal) { delete _o.internal; delete _o.internalBuild; return JSON.stringify(_o); }
      }
    } catch (e) {}
    return v;
  };
  Storage.prototype.setItem = function (k, v) {
    var isSave = String(k).indexOf('fy_v2_save') === 0 && String(k).indexOf('_meta') < 0;
    try {
      if (isSave && typeof v === 'string') {
        var _o = JSON.parse(v);
        if (_o && _o.player) {
          _o.internal = true;
          _o.internalBuild = window.__TEST_BUILD_ID__; /* 每次存档刷新构建标记，旧档提示随之消解 */
          v = JSON.stringify(_o);
        }
      }
    } catch (e) {}
    var r = rawSet.call(this, prefixed(k), v);
    /* FIX3D P0 存档写后读回校验：写不进/被截断必须当场暴露，
       抛错让游戏 save() 走既有配额失败提示，不再假装存上关标签才发现丢档 */
    if (isSave) {
      var back = null;
      try { back = rawGet.call(this, prefixed(k)); } catch (e) {}
      window.__TEST_SAVE_WRITE_OK__ = (back === v);
      window.__TEST_SAVE_WRITE_AT__ = Date.now();
      if (back !== v) {
        var err;
        try { err = new DOMException('存档写入后读回不一致，浏览器未持久保存', 'QuotaExceededError'); }
        catch (e2) { err = new Error('存档写入后读回不一致'); err.name = 'QuotaExceededError'; }
        throw err;
      }
    }
    return r;
  };
  Storage.prototype.removeItem = function (k) { return rawRemove.call(this, prefixed(k)); };
  Storage.prototype.clear = function () {
    var self = this;
    rawKeys().forEach(function (k) { if (k.indexOf('test_') === 0) rawRemove.call(self, k); });
  };
  /* FIX3D P0 key/length 虚拟命名空间：此前只补丁 get/set/remove，
     游戏兜底扫描 localStorage.key(i) 看到的是原始 test_ 键名，
     indexOf('fy_v2_save_')!==0 全部跳过——主读档一旦对不齐账号，
     兜底救援扫不到内部档，直进入仕登记静默像丢档。
     现 key/length 只呈现 test_ 键并剥前缀，正式键对游戏不可见。 */
  function virtualKeys(self) {
    var ks = [];
    try {
      var n = rawLengthDesc && rawLengthDesc.get ? rawLengthDesc.get.call(self) : 0;
      for (var i = 0; i < n; i++) {
        var k = rawKey.call(self, i);
        if (k && k.indexOf('test_') === 0) ks.push(k.slice(5));
      }
    } catch (e) {}
    return ks;
  }
  Storage.prototype.key = function (i) {
    var ks = virtualKeys(this);
    return (i >= 0 && i < ks.length) ? ks[i] : null;
  };
  try {
    Object.defineProperty(Storage.prototype, 'length', {
      configurable: true,
      get: function () { return virtualKeys(this).length; }
    });
  } catch (e) {}

  /* 兑换接口硬阻断：内部版永不调用 Supabase redeem，不消耗任何卡 */
  if (window.fetch) {
    var rawFetch = window.fetch;
    window.fetch = function (input, init) {
      var url = String((input && input.url) || input || '');
      if (url.indexOf('/rest/v1/rpc/redeem') >= 0 || url.indexOf('supabase.co') >= 0) {
        window.__TEST_REDEEM_FETCH_COUNT__++;
        return Promise.reject(new Error('内部测试版免卡密：已阻断兑换请求'));
      }
      return rawFetch.apply(this, arguments);
    };
  }
})();

;
/* FIX3C 党委简称按实际区划生成：区->区委 县->县委 县级市->市委 旗->旗委 州->州委 盟->盟委 */
window.__partyShortOf = function (area, scope) {
  var pos = (window.G && G.player && G.player.position) || {};
  var a = String(area || (scope === 'province' ? pos.province : scope === 'city' ? pos.city : pos.county) || '');
  if (/自治区$/.test(a)) return '自治区党委';
  if (/自治州$/.test(a)) return '州委';
  if (/地区$/.test(a)) return '地委';
  if (/盟$/.test(a)) return '盟委';
  if (/自治县$|县$/.test(a)) return '县委';
  if (/自治旗$|旗$/.test(a)) return '旗委';
  if (/区$/.test(a)) return '区委';
  if (/市$/.test(a)) return '市委';
  if (/省$/.test(a)) return '省委';
  return scope === 'province' ? '省委' : scope === 'city' ? '市委' : '县委';
};
window.__countyWordOf = function (area) {
  var pos = (window.G && G.player && G.player.position) || {};
  var a = String(area || pos.county || '');
  if (/自治县$|县$/.test(a)) return '县';
  if (/自治旗$|旗$/.test(a)) return '旗';
  if (/市$/.test(a)) return '市';
  return '区';
};
window.__archivePlaceOf = function (area, scope) {
  return window.__partyShortOf(area, scope) + '组织部干部档案室';
};

;

/* 加载看门狗（最早执行）：真实阶段推进 + 超时提示。
   进度口径：0-70% = 文件下载/脚本解析的字节检查点（解析到哪报到哪），
   70-100% = 初始化真实步骤（查激活/读存档/渲染）。不跑假进度。 */
(function () {
  var start = Date.now(), done = false, snoozeUntil = 0, shown = 0;
  /* B51 自动重试: sessionStorage计数,最多3次,期间显示第N次,全部失败才手动按钮 */
  var retryN = 0; try { retryN = Number(sessionStorage.getItem('boot_retry_n') || 0); } catch (e) {}
  function autoRetry(why) {
    if (done || retryN >= 3) return false;
    retryN++; try { sessionStorage.setItem('boot_retry_n', String(retryN)); } catch (e) {}
    var box = document.getElementById('bootRetry'), txt = document.getElementById('bootRetryTxt');
    if (box && txt) { txt.innerHTML = '正在重新加载（第 ' + retryN + ' 次）· 存档未受影响' +
      (why ? '<br>' + why : ''); box.style.display = 'block'; }
    var rb = document.getElementById('bootReload'), wb = document.getElementById('bootWait');
    if (rb) rb.style.display = 'none'; if (wb) wb.style.display = 'none';
    setTimeout(function () { location.replace(location.pathname + '?v=' + Date.now() + (location.hash || '')); }, 1200);
    return true;
  }
  window.__bootAutoRetry = autoRetry;
  var lastPct = 3, lastText = '正在下载游戏文件…', firstError = '';
  function applyStage() {
    var bar = document.getElementById('bootBar'), pct = document.getElementById('bootPct'),
        tip = document.getElementById('bootTip');
    if (bar) bar.style.width = Math.min(100, lastPct) + '%';
    if (pct) { var _p = Math.min(100, lastPct), _el = (Date.now() - start) / 1000;
      var _eta = _p > 3 && _p < 100 ? Math.max(1, Math.round(_el * (100 - _p) / _p)) : 0;
      pct.textContent = '正在加载 ' + Math.round(_p) + '%' + (_eta ? ' · 预计还需约 ' + _eta + ' 秒' : ''); } /* NETP0 */
    if (tip && lastText) tip.textContent = lastText;
  }
  window.__bootWatch = { start: start,
    finish: function () { done = true; },
    stage: function (p, text) {
      p = Math.max(p, lastPct);
      (window.__bootStages = window.__bootStages || []).push([p, text || '', Date.now() - start]);
      lastPct = p; if (text) lastText = text;
      applyStage();
      if (p >= 100) done = true;
    } };
  function show(level) {
    var box = document.getElementById('bootRetry'), txt = document.getElementById('bootRetryTxt');
    if (!box || !txt) return;
    txt.innerHTML = level >= 2
      ? '已经等了 30 秒还没打开。建议换个网络，或换浏览器（夸克 / QQ浏览器）打开同一链接；也可以继续等待。' +
        '<br><b>不要清除浏览器数据</b>——存档和卡密绑定都在本机浏览器里，清了卡密会显示已被使用。'
      : '网络较慢，正在继续加载…可以先等一等，也可以关闭这个标签页重新打开，或换个网络再试。' +
        '<br><b>不要清除浏览器数据</b>——存档和卡密绑定都在本机浏览器里。';
    box.style.display = 'block';
    shown = level;
  }
  /* 后续任一脚本报错/语法错误：2.5秒内未完成就把错误与重试亮出来，不让玩家对着进度条猜 */
  window.addEventListener('error', function (e) {
    if (done || firstError) return;
    firstError = String((e && e.message) || '脚本加载出错').slice(0, 100);
    setTimeout(function () {
      if (done || !document.getElementById('bootLoader')) return;
      if (autoRetry('加载时脚本出错（' + firstError + '）')) return;
      var box = document.getElementById('bootRetry'), txt = document.getElementById('bootRetryTxt');
      if (box && txt) {
        txt.innerHTML = '加载时脚本出错（' + firstError + '）。点「重新加载」带新版本号打开，绕开旧缓存；' +
          '也可以关闭这个标签页重新打开，或换浏览器（夸克 / QQ浏览器）。' +
          '<br><b>不要清除浏览器数据</b>——存档和卡密绑定都在本机浏览器里，清了卡密会显示已被使用。';
        box.style.display = 'block'; shown = 2;
      }
    }, 2500);
  }, true);
  var timer = setInterval(function () {
    if (done) { clearInterval(timer); return; }
    if (!document.getElementById('bootLoader')) return;
    applyStage();
    var sec = (Date.now() - start) / 1000;
    if (Date.now() < snoozeUntil) return;
    if (sec >= 15 && shown < 2 && autoRetry('')) { shown = 2; return; }
    if (sec >= 8 && shown < 1) { show(1); }
    if (sec >= 8 && shown >= 1 && shown < 2) {
      var t8 = document.getElementById('bootRetryTxt');
      if (t8) t8.innerHTML = '仍在加载 · 已用 ' + Math.floor(sec) + ' 秒，预计还需约 ' + Math.max(5, Math.round(sec * 0.5)) + ' 秒（网络慢会更久）。存档与卡密均未受影响，可点「重新加载」，或继续等待。' /* NETP0 */ +
        '<br><b>不要清除浏览器数据</b>——存档和卡密绑定都在本机浏览器里。';
    }
  }, 500);
  document.addEventListener('click', function (e) {
    if (!e.target) return;
    if (e.target.id === 'bootReload') {
      /* 带新版本号重新加载，绕开旧缓存；不动本机存档与卡密绑定 */
      location.replace(location.pathname + '?v=' + Date.now() + (location.hash || ''));
    } else if (e.target.id === 'bootWait') {
      var box = document.getElementById('bootRetry');
      if (box) box.style.display = 'none';
      snoozeUntil = Date.now() + 15000;
    }
  });
  window.__bootWatch.stage(3, '正在下载游戏文件…');
})();

;

/* 统一线性 SVG 图标库：22×22 / fill none / stroke currentColor / 1.8 / round。
   替换底栏、更多、卡片标题的单字方块图标；头像/车图/地图素材不动。 */
(function(){
  var P={
    task:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
    gov:'<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2M3 13h18"/>',
    org:'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M16 5.4a3.2 3.2 0 0 1 0 5.9M17.8 15.3c1.6.7 2.5 2.3 2.8 4.7"/>',
    life:'<circle cx="12" cy="8" r="3.6"/><path d="M5 20.5c.8-3.8 3.6-5.8 7-5.8s6.2 2 7 5.8"/>',
    market:'<path d="M4 16.5 5.6 9.8A2 2 0 0 1 7.5 8.2h9a2 2 0 0 1 1.9 1.6L20 16.5M3.5 16.5h17v3h-2.2M3.5 19.5h2.2"/><circle cx="7.5" cy="19.5" r="1.6"/><circle cx="16.5" cy="19.5" r="1.6"/>',
    rank:'<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
    chron:'<path d="M4 12h4l2.5-6 4 12L17 12h3"/>',
    more:'<rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="1.6"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><rect x="13" y="13" width="7" height="7" rx="1.6"/>',
    home:'<path d="m4 11 8-7 8 7M6.5 9.5V20h11V9.5M10 20v-5h4v5"/>',
    globe:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5s1.2-6.2 3.6-8.5Z"/>',
    map:'<path d="m9 4-5 2v14l5-2 6 2 5-2V4l-5 2-6-2ZM9 4v14M15 6v14"/>',
    pin:'<path d="M12 21s-6.5-5.4-6.5-10.4A6.5 6.5 0 0 1 12 4a6.5 6.5 0 0 1 6.5 6.6C18.5 15.6 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2.3"/>',
    msg:'<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4Z"/>',
    file:'<path d="M7 3h7l4 4v14H7Z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
    shield:'<path d="M12 3.5 5 6v5.5c0 4.4 2.9 7.4 7 9 4.1-1.6 7-4.6 7-9V6Z"/><path d="m9 11.8 2.2 2.2 3.8-4"/>',
    repeat:'<path d="M17 3.5 20.5 7 17 10.5M20.5 7H8a4 4 0 0 0-4 4M7 20.5 3.5 17 7 13.5M3.5 17H16a4 4 0 0 0 4-4"/>',
    trend:'<path d="m4 17 5.5-5.5 3.5 3.5L19.5 8M15 8h4.5v4.5"/>',
    folder:'<path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2.5h8A1.5 1.5 0 0 1 20.5 9.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5Z"/>',
    clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    compass:'<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>',
    book:'<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.7A1.7 1.7 0 0 0 5 19.7Z"/><path d="M5 18.5V4.5M19 18H6.7"/>',
    spark:'<path d="M12 4v4M12 16v4M4 12h4M16 12h4M6.3 6.3l2.8 2.8M14.9 14.9l2.8 2.8M17.7 6.3l-2.8 2.8M9.1 14.9l-2.8 2.8"/>',
    list:'<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="5" cy="6" r="1" fill="currentColor"/><circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="5" cy="18" r="1" fill="currentColor"/>',
    cart:'<path d="M3.5 5h2.2l2 11h10.4l1.9-8H7"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="16.5" cy="19.5" r="1.4"/>',
    gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2.1 2.1M15.9 15.9 18 18M18 6l-2.1 2.1M8.1 15.9 6 18"/>',
    wallet:'<rect x="3.5" y="6" width="17" height="13" rx="2"/><path d="M3.5 10h17M16.5 15h.01"/>',
    heart:'<path d="M12 20.3S4.5 15.6 4.5 10A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 7.5 3c0 5.6-7.5 10.3-7.5 10.3Z"/>',
    alert:'<path d="M12 4 3.5 19.5h17Z"/><path d="M12 10v4.5M12 17.2h.01"/>',
    check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    calendar:'<rect x="4" y="5.5" width="16" height="15" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    building:'<rect x="5.5" y="4" width="13" height="16.5"/><path d="M9.5 8h2M13.5 8h2M9.5 12h2M13.5 12h2M10.5 20.5v-3.5h3v3.5"/>',
    scale:'<path d="M12 4v16M7 20h10M12 6 6 8l6-2 6 2M6 8l-2.5 5.5a3.4 3.4 0 0 0 5 0L6 8ZM18 8l-2.5 5.5a3.4 3.4 0 0 0 5 0L18 8Z"/>'
  };
  window.ICON=function(name,size){
    var d=P[name]||P.more;
    return '<svg class="icn" width="'+(size||22)+'" height="'+(size||22)+'" viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
  };
  var NAV={task:'task',gov:'gov',org:'org',life:'life',news:'chron',market:'market',rank:'rank',chron:'chron',more:'more',
    home:'home',site:'globe',web:'globe',faction:'org',provrank:'map',city:'map',county:'pin',people:'org',social:'msg',
    appoint:'file',discipline:'shield',transfer:'repeat',project:'trend',archive:'folder',second:'clock',
    nation:'globe',map:'map',plan:'building',tutor:'book',updates:'spark',car:'market'};
  var CHAR={'政':'gov','构':'org','生':'life','市':'market','榜':'rank','动':'chron','更':'more','任':'task',
    '免':'file','纪':'shield','调':'repeat','商':'trend','档':'folder','借':'clock','图':'map','规':'compass',
    '册':'book','新':'spark','车':'market','门':'more','账':'list','购':'cart','痕':'list','家':'home','网':'globe',
    '派':'org','省':'map','县':'pin','人':'life','往':'msg','务':'task','法':'scale','财':'wallet','心':'heart',
    '警':'alert','历':'calendar','建':'building','学':'book','医':'heart','住':'home','公':'shield','组':'org',
    '民':'org','发':'trend','资':'map','设':'gear','讯':'msg','闻':'chron','绩':'rank','考':'task','核':'check'};
  function enhance(root){
    (root||document).querySelectorAll('.tabbar a[data-maintab] i, .moreGrid button[data-nav] i').forEach(function(el){
      if(el.dataset.icn)return;
      var host=el.closest('[data-maintab],[data-nav]');
      var key=host&&(host.dataset.maintab||host.dataset.nav);
      el.innerHTML=window.ICON(NAV[key]||'more',22); el.dataset.icn='1';
    });
    (root||document).querySelectorAll('.ch .ic').forEach(function(el){
      if(el.dataset.icn)return;
      var t=(el.textContent||'').trim();
      if(t.length===1){ el.innerHTML=window.ICON(CHAR[t]||'spark',19); el.dataset.icn='1'; }
    });
  }
  window.__enhanceIcons=enhance;
  document.addEventListener('DOMContentLoaded',function(){
    enhance(document);
    var t=null;
    new MutationObserver(function(){ clearTimeout(t); t=setTimeout(function(){enhance(document);},60); })
      .observe(document.body,{childList:true,subtree:true});
  });
})();

;
window.__bootWatch&&__bootWatch.stage(9,'正在下载并解析游戏文件 0.3/3.8 MB…');
;
window.JOBPOOL_CONFIG={retainedPosts:160,systems:19,ladder:['科员','副科级','正科级','副处级','正处级','副厅级','正厅级','副部级','正部级']};
(function(){var n=0;var t=setInterval(function(){var e=document.getElementById('showJobCount');
var e2=document.getElementById('showEntryCount');var done=true;
if(e&&window.JOBPOOL_CONFIG.retainedPosts){e.textContent=window.JOBPOOL_CONFIG.retainedPosts;}else done=false;
if(e2&&window.ENTRYJOBS){e2.textContent=window.ENTRYJOBS.entryCount();}else if(e2)done=false;
if(done||++n>60)clearInterval(t);},250);})();
;
/* B56-1231 首屏优先: 解析完成前先出存档摘要卡(上次成功启动写入),点继续排队自动进入 */
(function(){try{var raw=localStorage.getItem('boot_summary_v1');if(!raw)return;var d=JSON.parse(raw);
var box=document.getElementById('bootSummary');if(!box||!d||!d.name)return;
box.innerHTML='<div style="font-size:15px;color:#4a3421">'+d.name+' · '+(d.title||'')+'</div>'+
'<div style="font-size:12.5px;color:#8a7f8f;margin:4px 0 10px">职级 '+(d.levelName||'')+' · '+(d.date||'')+' · 数据构建中,点继续后自动进入</div>'+
'<button id="bootContinue" style="width:100%;min-height:44px;border:0;border-radius:9px;background:#6c5ce7;color:#fff;font-size:15px">继续</button>';
box.style.display='block';
document.getElementById('bootContinue').onclick=function(){try{sessionStorage.setItem('boot_auto_continue','1')}catch(e){}
this.textContent='正在进入…';this.disabled=true;};
}catch(e){}})();
window.__lazyImg=function(key){var el=document.querySelector('script[data-lazy="'+key+'"]');
if(el&&!el.__done){el.__done=1;(0,eval)(el.textContent);}return window[key];};
['__CAR_IMG','__LUX_IMG'].forEach(function(k){var v;Object.defineProperty(window,k,{configurable:true,
get:function(){if(v===undefined){delete window[k];v=window.__lazyImg(k);}return v;},
set:function(x){v=x;}});});

;
(()=>{var K="__CAR_IMG",U="chunks/lazy-car_img.js";window.__lazyChunks=window.__lazyChunks||{};window.__lazyChunks[K]=U;var v;Object.defineProperty(window,K,{configurable:true,get:function(){if(v!==undefined)return v;if(window.__userGesture&&window.__loadChunk)window.__loadChunk(U).then(function(){try{window.dispatchEvent(new Event('lazyimg'))}catch(e){}});return {};},set:function(x){v=x;}});})();
window.__bootWatch&&__bootWatch.stage(18,'正在下载并解析游戏文件 0.8/3.8 MB…');
;
window.__bootWatch&&__bootWatch.stage(26,'正在下载并解析游戏文件…');
;
/* ============================================================
   仕途 · 全国行政区称呼（对所有省市县通用）
   省一层：省委 / 省政府 / 省人大 / 省政协
   地市：市委（州委/盟委/地委）/ 市政府（州政府/行署）/ 人大 / 政协
   区县：县委（区委/旗委）/ 县政府（区政府/旗政府）/ 人大 / 政协
   称谓与层级标签由区划模块字段推导，本文件不写死
   ============================================================ */
(function () {
  'use strict';
  const ADM = window.ADM || {};
  window.ADM = ADM;


  /* ============================================================
     香港 / 澳门特别行政区（SAR）专属职务体系
     与内地不同：行政长官、政务司司长、立法会主席…
     ============================================================ */
  ADM.isSAR = function (area) {
    const s = String(area || '');
    return /特别行政区$/.test(s) || s === '香港' || s === '澳门';
  };

  /* 行政长官（相当于省委书记+省长合一） */
  ADM.sarChief = function (area) {
    const s = String(area || '');
    return /澳门/.test(s) ? '澳门特别行政区行政长官' : '香港特别行政区行政长官';
  };

  /* 三司：政务司 / 财政司 / 律政司 */
  ADM.sarSecretaries = function (area) {
    const s = String(area || '');
    const pre = /澳门/.test(s) ? '澳门特别行政区' : '香港特别行政区';
    if (/澳门/.test(s)) {
      return ['行政法务司司长', '经济财政司司长', '保安司司长', '社会文化司司长', '运输工务司司长'];
    }
    return ['政务司司长', '财政司司长', '律政司司长'];
  };

  /* 行政区类型判定（覆盖全国所有命名） */
  ADM.kindOf = function (area) {
    const s = String(area || '');
    if (/自治区$|自治州$/.test(s)) return 'autonomous';
    if (/特别行政区$/.test(s)) return 'sar';
    if (/新区$|开发区$|高新区$|经济区$|管理区$|园区$|试验区$|示范区$/.test(s)) return 'zone';
    if (/旗$|自治旗$/.test(s)) return 'banner';       /* 内蒙古旗县 */
    if (/林区$|特区$/.test(s)) return 'forest';        /* 神农架林区、六枝特区 */
    if (/县$|自治县$/.test(s)) return 'county';
    if (/区$/.test(s)) return 'district';
    if (/市$/.test(s)) return 'city';
    if (/省$/.test(s)) return 'province';
    return 'district';
  };

  /* 一级称呼字：省 / 市 / 县 / 区 / 旗 */
  ADM.char = function (area) {
    const k = ADM.kindOf(area);
    if (k === 'province') return '省';
    if (k === 'autonomous' && /自治区$/.test(area)) return '自治区';
    if (k === 'sar') return '区';
    if (k === 'banner') return '旗';
    if (k === 'forest') return '区';
    if (k === 'zone') return '区';
    if (k === 'county') return '县';
    if (k === 'city') return '市';
    if (k === 'district') return '区';
    return '区';
  };

  /* 党委前缀：省委 / 市委 / 县委 / 区委 / 旗委 */
  ADM.prefix = function (area) {
    const k = ADM.kindOf(area);
    if (k === 'autonomous' && /自治区$/.test(area)) return '自治区党委';
    return ADM.char(area) + '委';
  };

  /* 政府前缀：省政府 / 市政府 / 县政府 / 区政府 / 旗政府 */
  ADM.gov = function (area) {
    const k = ADM.kindOf(area);
    if (k === 'autonomous' && /自治区$/.test(area)) return '自治区人民政府';
    return ADM.char(area) + '政府';
  };

  /* 人大：省人大 / 市人大 / 县人大 / 区人大 */
  /* ---- 人大 / 政协 / 纪委 / 法院 / 检察院 / 工会（SAR 用不同名称） ---- */
  ADM.npc = function (area) {
    if (ADM.isSAR(area)) return '立法会';
    return ADM.char(area) + '人大';
  };
  ADM.cppcc = function (area) {
    if (ADM.isSAR(area)) return /澳门/.test(area) ? '行政会' : '行政会议';
    return ADM.char(area) + '政协';
  };
  ADM.cdi = function (area) {
    if (ADM.isSAR(area)) return '廉政公署';
    return ADM.char(area) + '纪委监委';
  };
  ADM.court = function (area) {
    if (ADM.isSAR(area)) return '终审法院';
    return ADM.char(area) + '人民法院';
  };
  ADM.proc = function (area) {
    if (ADM.isSAR(area)) return '律政司';
    return ADM.char(area) + '人民检察院';
  };
  ADM.union_ = function (area) {
    if (ADM.isSAR(area)) return /澳门/.test(area) ? '澳门工会联合总会' : '香港工会联合会';
    return ADM.char(area) + '总工会';
  };

  /* 一把手：省委书记 / 市委书记 / 县委书记 / 区委书记 / 旗委书记 */
  ADM.topTitle = function (area) {
    const k = ADM.kindOf(area);
    if (k === 'sar' || ADM.isSAR(area)) return ADM.sarChief(area);
    if (k === 'autonomous' && /自治区$/.test(area)) {
      return area + '党委书记';
    }
    return ADM.char(area) + '委书记';
  };
  /* 政府正职：省长 / 市长 / 县长 / 区长 / 旗长 */
  ADM.headTitle = function (area) {
    const k = ADM.kindOf(area);
    if (k === 'sar' || ADM.isSAR(area)) return /澳门/.test(area) ? '行政法务司司长' : '政务司司长';
    if (k === 'banner') return '旗长';
    const c = ADM.char(area);
    return c === '省' ? '省长' : c + '长';
  };
  ADM.viceTop = function (area) {
    if (ADM.isSAR(area)) return ADM.sarChief(area).replace('行政长官', '政务司司长');
    return ADM.topTitle(area).replace('书记', '副书记').replace('委副书记', '委副书记');
  };
  ADM.govHead = function (area) {
    const k = ADM.kindOf(area);
    const c = ADM.char(area);
    const gov = k === 'province' ? '省人民政府' : c === '市' ? '市人民政府' : c === '县' ? '县人民政府' : c === '旗' ? '旗人民政府' : '区人民政府';
    return gov + ADM.headTitle(area) + '、党组书记';
  };
  /* 常务：常务副省长 / 常务副市长 / 常务副县长 / 常务副区长 */
  ADM.execHead = function (area) {
    if (ADM.isSAR(area)) return /澳门/.test(area) ? '经济财政司司长' : '财政司司长';
    const c = ADM.char(area);
    return c === '省' ? '常务副省长' : '常务副' + ADM.headTitle(area);
  };
  ADM.deputy = function (area) {
    if (ADM.isSAR(area)) return /澳门/.test(area) ? '保安司司长' : '律政司司长';
    const c = ADM.char(area);
    return c === '省' ? '副省长' : '副' + ADM.headTitle(area);
  };

  /* 常委班子名：省委常委 / 市委常委 / 县委常委 / 区委常委 */
  ADM.standing = function (area) {
    if (ADM.isSAR(area)) return '行政会议成员';
    const k = ADM.kindOf(area);
    if (k === 'autonomous' && /自治区$/.test(area)) return '自治区党委常委';
    return ADM.char(area) + '委常委';
  };

  /* 徽标：由区划模块 adminLevel 字段推导（适配层加载后以 code 为准） */
  ADM.badge = function (area) {
    return window.DIVADAPT ? DIVADAPT.derive(area).badge : '';
  };

  /* 域名前缀：去掉行政级别后缀 */
  ADM.urlName = function (area) {
    let s = String(area || '').trim();
    /* 1. 剥离层级后缀 */
    const SUF = /(特别行政区|自治区|自治州|自治县|自治旗|林区|特区|新区|开发区|高新区|经济区|管理区|园区|试验区|示范区|省|市|县|旗|区)$/;
    let guard = 0;
    while (SUF.test(s) && guard++ < 4) s = s.replace(SUF, '');
    /* 2. 去民族名（放在剥后缀之后，避免"自治旗"先被吃掉） */
    s = s.replace(/(蒙古族|回族|维吾尔族?|壮族|藏族|苗族|彝族|侗族|布依族|白族|傣族|景颇族|傈僳族|哈尼族|朝鲜族|土家族?|羌族|土族|撒拉族|仡佬族|瑶族|黎族|畲族|水族|纳西族|拉祜族|佤族|东乡族|保安族|裕固族|锡伯族|塔吉克族|乌孜别克族|俄罗斯族|鄂温克族|达斡尔族|鄂伦春族|赫哲族|门巴族|珞巴族|基诺族|布朗族|阿昌族|普米族|怒族|德昂族|独龙族|高山族|满族|毛南族|京族|塔塔尔族|柯尔克孜族)/g, '');
    /* 3. 去掉残留"自治" */
    s = s.replace(/自治$/, '');
    /* 4. 带上级地名的取末段：武汉市新洲 → 新洲 */
    if (/^[\u4e00-\u9fa5]{2,}(市|省).+/.test(s)) s = s.split(/市|省/).pop();
    /* 5. 兜底：剥空了就用原名前两个字（鄂温克族自治旗 → 鄂温克） */
    if (!s) {
      s = String(area || '').replace(/自治[县旗区州]$|特别行政区$/, '').replace(/族/g, '');
      s = s.replace(/[省市区县旗]$/, '');
      if (!s) s = String(area || 'gov').slice(0, 2);
    }
    return s || 'gov';
  };

  /* 英文后缀 */
  ADM.enSuffix = function (area) {
    const k = ADM.kindOf(area);
    if (k === 'province') return ' Province';
    if (k === 'autonomous') return /自治区$/.test(area) ? ' Autonomous Region' : ' Prefecture';
    if (k === 'sar') return ' SAR';
    if (k === 'city') return ' Municipality';
    if (k === 'county') return ' County';
    if (k === 'banner') return ' Banner';
    return ' District';
  };

  /* 常委 10 席职务 */
  ADM.standingPosts = function (area) {
    /* ---- 港澳特别行政区 ---- */
    if (ADM.isSAR(area)) {
      const isMacau = /澳门/.test(area);
      const pre = isMacau ? '澳门特别行政区' : '香港特别行政区';
      const secs = ADM.sarSecretaries(area);
      const base = [
        pre + '行政长官',
        '政务司司长',
        '财政司司长',
        '律政司司长',
        '保安局局长',
        '教育局局长',
        '民政事务局局长',
        '房屋局局长',
        '运输及物流局局长',
        '发展局局长',
        '卫生署署长',
        '警务处处长',
      ];
      if (isMacau) {
        return [
          pre + '行政长官',
          '行政法务司司长',
          '经济财政司司长',
          '保安司司长',
          '社会文化司司长',
          '运输工务司司长',
          '警察总局局长',
          '司法警察局局长',
          '行政公职局局长',
          '财政局副局长',
          '卫生局局长',
          '教育及青年发展局局长',
          '市政署管理委员会主席',
        ];
      }
      return base;
    }
    const k = ADM.kindOf(area);
    const isAR = k === 'autonomous' && /自治区$/.test(area);
    const c = ADM.char(area);
    const partyName = isAR ? '自治区党委' : c + '委';
    return [
      isAR ? '自治区党委书记' : c + '委书记',
      ADM.govHead(area),
      partyName + '常委、专职副书记',
      partyName + '常委、' + ADM.execHead(area),
      partyName + '常委、' + c + '纪委书记',
      partyName + '常委、组织部部长',
      partyName + '常委、宣传部部长',
      partyName + '常委、统战部部长',
      partyName + '常委、政法委书记',
      partyName + '常委、办公室主任',
    ];
  };

  /* 四套班子分组名 */
  ADM.groups = function (area) {
    const k = ADM.kindOf(area);
    if (k === 'autonomous' && /自治区$/.test(area)) {
      return ['自治区党委领导', '自治区政府领导', '自治区人大领导', '自治区政协领导'];
    }
    const c = ADM.char(area);
    return [c + '委领导', c + '政府领导', c + '人大领导', c + '政协领导'];
  };

  /* 机构名（按层级生成） */
  ADM.orgsFor = function (area) {
    /* ===== 港澳特别行政区：层级为 司/局/署/处 ===== */
    if (ADM.isSAR(area)) {
      const isMacau = /澳门/.test(area);
      if (isMacau) {
        return {
          party: ['行政长官办公室', '行政法务司', '经济财政司', '保安司', '社会文化司', '运输工务司',
                  '行政公职局', '法务局', '身份证明局'],
          gov: ['行政法务司司长办公室', '经济及科技发展局', '财政局', '旅游局', '劳工事务局',
                '社会保障基金', '教育及青年发展局', '卫生局', '文化局', '体育局',
                '土地工务局', '公共建设局', '交通事务局', '海事及水务局', '环境保护局',
                '市政署', '司法警察局', '治安警察局', '消防局', '惩教管理局'],
          npc: ['立法会', '立法会辅助部门', '立法会第一常设委员会', '立法会第二常设委员会', '立法会第三常设委员会'],
          cppcc: ['行政会', '行政会秘书处', '行政会发言人办公室'],
          cdi: ['廉政公署', '审计署', '廉政公署反贪局', '廉政公署行政申诉局'],
          court: ['终审法院', '中级法院', '初级法院', '行政法院'],
          union: ['澳门工会联合总会', '澳门妇女联合总会', '澳门街坊会联合总会', '澳门中华总商会'],
          town: ['堂区', '市政署管理委员会', '市政咨询委员会'],
        };
      }
      return {
        party: ['行政长官办公室', '政务司司长办公室', '财政司司长办公室', '律政司司长办公室',
                '中央政策组', '行政署', '效率促进办公室'],
        gov: ['政务司司长办公室', '财政司司长办公室', '公务员事务局', '政制及内地事务局',
              '教育局', '环境及生态局', '食物及卫生局', '民政及青年事务局',
              '劳工及福利局', '保安局', '商务及经济发展局', '发展局',
              '房屋局', '创新科技及工业局', '运输及物流局', '文化体育及旅游局',
              '税务局', '海关', '入境事务处', '政府统计处'],
        npc: ['立法会', '立法会秘书处', '立法会内务委员会', '立法会财务委员会',
              '立法会法案委员会', '立法会事务委员会'],
        cppcc: ['行政会议', '行政会议秘书处', '行政会议成员办事处'],
        cdi: ['廉政公署', '审计署', '廉政公署执行处', '廉政公署防止贪污处',
              '廉政公署社区关系处', '申诉专员公署'],
        court: ['终审法院', '高等法院', '区域法院', '裁判法院', '土地审裁处'],
        union: ['香港工会联合会', '香港中华总商会', '香港总商会', '香港工业总会',
                '香港社会服务联会', '香港妇女联合会'],
        town: ['区议会', '区议会秘书处', '地区服务及关爱队伍', '分区委员会'],
      };
    }

    const c = ADM.char(area);
    const party = c + '委';
    const gov = c + '政府';
    const court = c + '人民法院';
    const proc = c + '人民检察院';
    const npc = c + '人大常委会';
    const cppcc = c + '政协';
    const cdi = c + '纪委监委';
    /* 省一层机构按省直模板：厅/委员会，不复用区县局名 */
    const isProv = ADM.kindOf(area) === 'province' || (ADM.kindOf(area) === 'autonomous' && /自治区$/.test(area));
    const isZXS = ['北京市', '天津市', '上海市', '重庆市'].includes(area); /* 直辖市：市级机构为委员会/局混编 */
    const P = isProv ? '省' : '';
    const govOrgs = isZXS
      ? [gov + '办公厅', '市发展和改革委员会', '市教育委员会', '市科学技术委员会', '市经济和信息化局', '市公安局',
         '市民政局', '市司法局', '市财政局', '市人力资源和社会保障局', '市规划和自然资源委员会', '市生态环境局',
         '市住房和城乡建设委员会', '市交通委员会', '市水务局', '市农业农村局', '市商务局', '市文化和旅游局',
         '市卫生健康委员会', '市退役军人事务局', '市应急管理局', '市审计局', '市市场监督管理局',
         '市统计局', '市医疗保障局', '市园林绿化局', '市政务服务管理局', '市国有资产监督管理委员会',
         '市机关事务管理局']
      : isProv
      ? [gov + '办公厅', '省发展和改革委员会', '省教育厅', '省科学技术厅', '省工业和信息化厅', '省公安厅',
         '省民政厅', '省司法厅', '省财政厅', '省人力资源和社会保障厅', '省自然资源厅', '省生态环境厅',
         '省住房和城乡建设厅', '省交通运输厅', '省水利厅', '省农业农村厅', '省商务厅', '省文化和旅游厅',
         '省卫生健康委员会', '省退役军人事务厅', '省应急管理厅', '省审计厅', '省市场监督管理局',
         '省统计局', '省医疗保障局', '省林业局', '省政务服务管理局', '省投资促进局',
         '省国有资产监督管理委员会', '省机关事务管理局']
      : [gov + '办公室', c + '发展和改革委员会', c + '教育局', c + '科学技术局', c + '工业和信息化局', c + '公安局', c + '民政局', /* B40 机构名带层级前缀(市市场监督管理局) */
         '司法局', '财政局', '人力资源和社会保障局', '自然资源和规划局', '生态环境局',
         '住房和城乡建设局', '交通运输局', '水利局', '农业农村局', '商务局', '文化和旅游局', '卫生健康委员会',
         '退役军人事务局', '应急管理局', '审计局', '市场监督管理局', '统计局', '医疗保障局',
         '城市管理局', '林业局', '政务服务管理局', '投资促进局'];
    if (!isProv && !isZXS) { for (let _i = 0; _i < govOrgs.length; _i++) { const _n = govOrgs[_i];
      if (_n && (_n.indexOf('市场监督管理局') === 0 || (_n.indexOf(c) !== 0 && _n.indexOf(gov) !== 0))) govOrgs[_i] = c + _n; /* 市场的市不是层级前缀 */ } } /* B40 */
    return {
      party: [party + (isProv || isZXS ? '办公厅' : '办公室'), party + '组织部', party + '宣传部', party + '统一战线工作部', party + '政法委员会',
              party + '政策研究室', party + '全面深化改革委员会办公室', party + '网络安全和信息化委员会办公室',
              party + '机构编制委员会办公室', party + '直属机关工作委员会', party + '巡察工作领导小组办公室'],
      gov: govOrgs,
      npc: [npc + '办公室', '财政经济工作委员会', '监察和司法工作委员会', '教育科学文化卫生工作委员会'],
      cppcc: [cppcc + '办公室', '提案委员会', '经济委员会', '教科文卫体委员会', '文史和学习委员会', '社会和法制委员会'],
      cdi: [cdi + '办公室', '案件监督管理室', '第一纪检监察室', '第二纪检监察室', '审查调查室', '案件审理室'],
      court: [court, proc],
      union: [c + '总工会', '团' + c + '委', c + '妇女联合会', c + '工商联', c + '残联', c + '红十字会'],
      town: ['街道党工委', '街道办事处', '乡镇党委', '乡镇人民政府', '街道人大工委', '街道纪工委'],
    };
  };

  /* 全国省市县统计（用于展示"全覆盖"） */
  ADM.stats = function () {
    const CA = window.CHINA_AREAS || [];
    let prov = CA.length, city = 0, district = 0;
    CA.forEach(([p, cities]) => {
      (cities || []).forEach(([c, ds]) => {
        city++;
        district += (ds || []).length;
      });
    });
    return { prov, city, district };
  };
})();

;
window.__bootWatch&&__bootWatch.stage(22,'正在下载并解析游戏文件 1.1/3.8 MB…');
;
/* 真实行政区划（中国）—— 全局挂到 window.__GEO，避免与页面脚本作用域冲突 */
(function () {
  const G = {};

  G.PROVINCES = [
    { k: 'BJ', n: '北京市', type: '直辖市' },
    { k: 'TJ', n: '天津市', type: '直辖市' },
    { k: 'HE', n: '河北省', type: '省' },
    { k: 'SX', n: '山西省', type: '省' },
    { k: 'NM', n: '内蒙古自治区', type: '自治区' },
    { k: 'LN', n: '辽宁省', type: '省' },
    { k: 'JL', n: '吉林省', type: '省' },
    { k: 'HL', n: '黑龙江省', type: '省' },
    { k: 'SH', n: '上海市', type: '直辖市' },
    { k: 'JS', n: '江苏省', type: '省' },
    { k: 'ZJ', n: '浙江省', type: '省' },
    { k: 'AH', n: '安徽省', type: '省' },
    { k: 'FJ', n: '福建省', type: '省' },
    { k: 'JX', n: '江西省', type: '省' },
    { k: 'SD', n: '山东省', type: '省' },
    { k: 'HA', n: '河南省', type: '省' },
    { k: 'HB', n: '湖北省', type: '省' },
    { k: 'HN', n: '湖南省', type: '省' },
    { k: 'GD', n: '广东省', type: '省' },
    { k: 'GX', n: '广西壮族自治区', type: '自治区' },
    { k: 'HI', n: '海南省', type: '省' },
    { k: 'CQ', n: '重庆市', type: '直辖市' },
    { k: 'SC', n: '四川省', type: '省' },
    { k: 'GZ', n: '贵州省', type: '省' },
    { k: 'YN', n: '云南省', type: '省' },
    { k: 'XZ', n: '西藏自治区', type: '自治区' },
    { k: 'SN', n: '陕西省', type: '省' },
    { k: 'GS', n: '甘肃省', type: '省' },
    { k: 'QH', n: '青海省', type: '省' },
    { k: 'NX', n: '宁夏回族自治区', type: '自治区' },
    { k: 'XJ', n: '新疆维吾尔自治区', type: '自治区' },
    { k: 'TW', n: '台湾省', type: '省' },
    { k: 'HK', n: '香港特别行政区', type: '特别行政区' },
    { k: 'MO', n: '澳门特别行政区', type: '特别行政区' },
  ];

  G.CITIES = {
    BJ: ['北京市'],
    TJ: ['天津市'],
    HE: ['石家庄市','唐山市','秦皇岛市','邯郸市','邢台市','保定市','张家口市','承德市','沧州市','廊坊市','衡水市'],
    SX: ['太原市','大同市','阳泉市','长治市','晋城市','朔州市','晋中市','运城市','忻州市','临汾市','吕梁市'],
    NM: ['呼和浩特市','包头市','乌海市','赤峰市','通辽市','鄂尔多斯市','呼伦贝尔市','巴彦淖尔市','乌兰察布市','兴安盟','锡林郭勒盟','阿拉善盟'],
    LN: ['沈阳市','大连市','鞍山市','抚顺市','本溪市','丹东市','锦州市','营口市','阜新市','辽阳市','盘锦市','铁岭市','朝阳市','葫芦岛市'],
    JL: ['长春市','吉林市','四平市','辽源市','通化市','白山市','松原市','白城市','延边朝鲜族自治州'],
    HL: ['哈尔滨市','齐齐哈尔市','鸡西市','鹤岗市','双鸭山市','大庆市','伊春市','佳木斯市','七台河市','牡丹江市','黑河市','绥化市','大兴安岭地区'],
    SH: ['上海市'],
    JS: ['南京市','无锡市','徐州市','常州市','苏州市','南通市','连云港市','淮安市','盐城市','扬州市','镇江市','泰州市','宿迁市'],
    ZJ: ['杭州市','宁波市','温州市','嘉兴市','湖州市','绍兴市','金华市','衢州市','舟山市','台州市','丽水市'],
    AH: ['合肥市','芜湖市','蚌埠市','淮南市','马鞍山市','淮北市','铜陵市','安庆市','黄山市','滁州市','阜阳市','宿州市','六安市','亳州市','池州市','宣城市'],
    FJ: ['福州市','厦门市','莆田市','三明市','泉州市','漳州市','南平市','龙岩市','宁德市'],
    JX: ['南昌市','景德镇市','萍乡市','九江市','新余市','鹰潭市','赣州市','吉安市','宜春市','抚州市','上饶市'],
    SD: ['济南市','青岛市','淄博市','枣庄市','东营市','烟台市','潍坊市','济宁市','泰安市','威海市','日照市','临沂市','德州市','聊城市','滨州市','菏泽市'],
    HA: ['郑州市','开封市','洛阳市','平顶山市','安阳市','鹤壁市','新乡市','焦作市','濮阳市','许昌市','漯河市','三门峡市','南阳市','商丘市','信阳市','周口市','驻马店市','济源市'],
    HB: ['武汉市','黄石市','十堰市','宜昌市','襄阳市','鄂州市','荆门市','孝感市','荆州市','黄冈市','咸宁市','随州市','恩施土家族苗族自治州','仙桃市','潜江市','天门市','神农架林区'],
    HN: ['长沙市','株洲市','湘潭市','衡阳市','邵阳市','岳阳市','常德市','张家界市','益阳市','郴州市','永州市','怀化市','娄底市','湘西土家族苗族自治州'],
    GD: ['广州市','韶关市','深圳市','珠海市','汕头市','佛山市','江门市','湛江市','茂名市','肇庆市','惠州市','梅州市','汕尾市','河源市','阳江市','清远市','东莞市','中山市','潮州市','揭阳市','云浮市'],
    GX: ['南宁市','柳州市','桂林市','梧州市','北海市','防城港市','钦州市','贵港市','玉林市','百色市','贺州市','河池市','来宾市','崇左市'],
    HI: ['海口市','三亚市','三沙市','儋州市'], /* 其余为省直管单位，见区划模块直管标记 */
    CQ: ['重庆市'],
    SC: ['成都市','自贡市','攀枝花市','泸州市','德阳市','绵阳市','广元市','遂宁市','内江市','乐山市','南充市','眉山市','宜宾市','广安市','达州市','雅安市','巴中市','资阳市','阿坝藏族羌族自治州','甘孜藏族自治州','凉山彝族自治州'],
    GZ: ['贵阳市','六盘水市','遵义市','安顺市','毕节市','铜仁市','黔西南布依族苗族自治州','黔东南苗族侗族自治州','黔南布依族苗族自治州'],
    YN: ['昆明市','曲靖市','玉溪市','保山市','昭通市','丽江市','普洱市','临沧市','楚雄彝族自治州','红河哈尼族彝族自治州','文山壮族苗族自治州','西双版纳傣族自治州','大理白族自治州','德宏傣族景颇族自治州','怒江傈僳族自治州','迪庆藏族自治州'],
    XZ: ['拉萨市','日喀则市','昌都市','林芝市','山南市','那曲市','阿里地区'],
    SN: ['西安市','铜川市','宝鸡市','咸阳市','渭南市','延安市','汉中市','榆林市','安康市','商洛市' /* 杨凌为示范区、杨陵区属咸阳，非地级 */],
    GS: ['兰州市','嘉峪关市','金昌市','白银市','天水市','武威市','张掖市','平凉市','酒泉市','庆阳市','定西市','陇南市','临夏回族自治州','甘南藏族自治州'],
    QH: ['西宁市','海东市','海北藏族自治州','黄南藏族自治州','海南藏族自治州','果洛藏族自治州','玉树藏族自治州','海西蒙古族藏族自治州'],
    NX: ['银川市','石嘴山市','吴忠市','固原市','中卫市'],
    XJ: ['乌鲁木齐市','克拉玛依市','吐鲁番市','哈密市','昌吉回族自治州','博尔塔拉蒙古自治州','巴音郭楞蒙古自治州','阿克苏地区','克孜勒苏柯尔克孜自治州','喀什地区','和田地区','伊犁哈萨克自治州','塔城地区','阿勒泰地区','石河子市','阿拉尔市','图木舒克市','五家渠市','北屯市','铁门关市','双河市','可克达拉市','昆玉市','胡杨河市','新星市','白杨市'],
    TW: ['台北市','新北市','桃园市','台中市','台南市','高雄市','基隆市','新竹市','嘉义市','新竹县','苗栗县','彰化县','南投县','云林县','嘉义县','屏东县','宜兰县','花莲县','台东县','澎湖县','金门县','连江县'],
    HK: ['香港特别行政区'],
    MO: ['澳门特别行政区'],
  };

  window.__GEO = G;
})();

;

/* DIVISION-MODULE-START
 * division-module.js — 全国行政区划唯一数据源与术语推导（可移植，零依赖）
 * 区划数据基准：2024年12月（民政部《2024年中华人民共和国县以上行政区划代码》，截至2024年底）
 * 取数：民政部国家地名信息库现行代码（hi8.com 接口转录，2026-11-16取数，与2024版逐条核对，
 *       本模块已回滚2025年后变动：两江新区/岑岭县/草湖市不入表，江北区/渝北区保留）
 * 计数：省级34 / 地级333 / 县级2846，与民政部2024年统计公报逐项一致
 *       （市辖区977 县1301 县级市397 自治县117 旗49 自治旗3 特区1 林区1）
 * 署名：数据来源民政部，转录接口 https://hi8.com/t/xingzheng-quhua
 * 行格式：code|name|level|typeIdx|parentCode|adminIdx|cadreIdx
 *   adminLevel=区划层级（省级/地级/县级/乡镇级），cadreLevel=干部级别（正部级…科员，-1=null不套内地体系）
 *   两字段构建时按 LEVEL_CONFIG（type+上级type）生成逐条落表，运行时标签只读字段，
 *   禁止业务代码 if 判断省市名称、禁止硬编码层级词（扫描见 scan_hardcode.js，
 *   白名单仅本模块标记区内与区划数据字段值）。
 * 显示拆分：govLabel 只 adminLevel（政府网站/面包屑/层级标签）；cadreLabel 只 cadreLevel
 *   （组织架构/人物卡/任职体系）；combinedLabel=「县级（副厅级）」括号内 cadreLevel 字段驱动。
 * 乡镇级38712个未入表：界面须显示 TOWNSHIP_NOTE「乡镇级暂未细化」，驻地占位走 makeTownshipPlaceholder。
 */
(function (global) {
'use strict';
var TYPES = ["省", "自治区", "直辖市", "特别行政区", "地级市", "副省级市", "自治州", "盟", "地区", "市辖区", "县", "县级市", "自治县", "旗", "自治旗", "林区", "特区", "兵团师市"];
var ADMIN_LEVELS = ["省级", "地级", "县级", "乡镇级"];
var CADRE_LEVELS = ["正部级", "副部级", "正厅级", "副厅级", "正处级", "副处级", "正科级", "副科级", "科员"];
var LEVEL_CONFIG = [{"type": "省", "parentType": "*", "adminLevel": "省级", "cadreLevel": "正部级", "note": "省委书记、省长正部级"}, {"type": "自治区", "parentType": "*", "adminLevel": "省级", "cadreLevel": "正部级", "note": "自治区党委书记、主席正部级"}, {"type": "直辖市", "parentType": "*", "adminLevel": "省级", "cadreLevel": "正部级", "note": "市委书记、市长正部级"}, {"type": "特别行政区", "parentType": "*", "adminLevel": "省级", "cadreLevel": null, "note": "不套内地干部级别体系"}, {"type": "地级市", "parentType": "*", "adminLevel": "地级", "cadreLevel": "正厅级", "note": "市委书记、市长正厅级"}, {"type": "副省级市", "parentType": "*", "adminLevel": "地级", "cadreLevel": "副部级", "note": "区划为地级建制，市委书记、市长副部级"}, {"type": "自治州", "parentType": "*", "adminLevel": "地级", "cadreLevel": "正厅级", "note": "标签走州级分支，州委书记、州长正厅级"}, {"type": "盟", "parentType": "*", "adminLevel": "地级", "cadreLevel": "正厅级", "note": "标签走州级分支，盟委书记、盟长正厅级"}, {"type": "地区", "parentType": "*", "adminLevel": "地级", "cadreLevel": "正厅级", "note": "标签走州级分支，地委书记、行署专员正厅级"}, {"type": "市辖区", "parentType": "直辖市", "adminLevel": "地级", "cadreLevel": "正厅级", "note": "三档之一：直辖市辖区按地级管理，区委书记、区长正厅级"}, {"type": "市辖区", "parentType": "副省级市", "adminLevel": "县级", "cadreLevel": "副厅级", "note": "三档之二：副省级市辖区区划县级，区委书记、区长副厅级"}, {"type": "市辖区", "parentType": "*", "adminLevel": "县级", "cadreLevel": "正处级", "note": "三档之三：地级市（及自治州盟地区）辖区县级，区委书记、区长正处级"}, {"type": "县", "parentType": "*", "adminLevel": "县级", "cadreLevel": "正处级", "note": "含重庆下辖县、省直管县"}, {"type": "县级市", "parentType": "*", "adminLevel": "县级", "cadreLevel": "正处级", "note": "含省直管县级市；济源等个别书记副厅高配属个人高配，不改区划字段"}, {"type": "自治县", "parentType": "*", "adminLevel": "县级", "cadreLevel": "正处级", "note": ""}, {"type": "旗", "parentType": "*", "adminLevel": "县级", "cadreLevel": "正处级", "note": ""}, {"type": "自治旗", "parentType": "*", "adminLevel": "县级", "cadreLevel": "正处级", "note": ""}, {"type": "林区", "parentType": "*", "adminLevel": "县级", "cadreLevel": "正处级", "note": "神农架林区省直管，仍正处级"}, {"type": "特区", "parentType": "*", "adminLevel": "县级", "cadreLevel": "正处级", "note": "六枝特区隶属六盘水市"}, {"type": "兵团师市", "parentType": "*", "adminLevel": "县级", "cadreLevel": "正厅级", "note": "师市合一：政府为自治区直辖县级市建制（adminLevel县级），师为正厅级建制，市委书记/市长由师党委书记/师长兼任按正厅级配备；标签单独分支不套普通县级市"}, {"type": "乡", "parentType": "*", "adminLevel": "乡镇级", "cadreLevel": "正科级", "note": "乡镇级未入表，配置与函数支持，驻地占位记录带此字段"}, {"type": "镇", "parentType": "*", "adminLevel": "乡镇级", "cadreLevel": "正科级", "note": "乡镇级未入表，配置与函数支持，驻地占位记录带此字段"}, {"type": "街道", "parentType": "*", "adminLevel": "乡镇级", "cadreLevel": "正科级", "note": "乡镇级未入表，配置与函数支持，驻地占位记录带此字段"}, {"type": "苏木", "parentType": "*", "adminLevel": "乡镇级", "cadreLevel": "正科级", "note": "乡镇级未入表，配置与函数支持，驻地占位记录带此字段"}];
var DATA_EXCEPTIONS = {"710000": {"cadreLevel": null, "note": "台湾省数据暂未覆盖，不套内地干部级别体系"}};
var DATA_BASIS = '区划数据基准：2024年12月';
var COUNTS = { provincial: 34, prefecture: 333, county: 2846 };
var TOWNSHIP_NOTE = '乡镇级暂未细化';
var RAW = "110000|北京市|1|2||0|0\n110101|东城区|3|9|110000|1|2\n110102|西城区|3|9|110000|1|2\n110105|朝阳区|3|9|110000|1|2\n110106|丰台区|3|9|110000|1|2\n110107|石景山区|3|9|110000|1|2\n110108|海淀区|3|9|110000|1|2\n110109|门头沟区|3|9|110000|1|2\n110111|房山区|3|9|110000|1|2\n110112|通州区|3|9|110000|1|2\n110113|顺义区|3|9|110000|1|2\n110114|昌平区|3|9|110000|1|2\n110115|大兴区|3|9|110000|1|2\n110116|怀柔区|3|9|110000|1|2\n110117|平谷区|3|9|110000|1|2\n110118|密云区|3|9|110000|1|2\n110119|延庆区|3|9|110000|1|2\n120000|天津市|1|2||0|0\n120101|和平区|3|9|120000|1|2\n120102|河东区|3|9|120000|1|2\n120103|河西区|3|9|120000|1|2\n120104|南开区|3|9|120000|1|2\n120105|河北区|3|9|120000|1|2\n120106|红桥区|3|9|120000|1|2\n120110|东丽区|3|9|120000|1|2\n120111|西青区|3|9|120000|1|2\n120112|津南区|3|9|120000|1|2\n120113|北辰区|3|9|120000|1|2\n120114|武清区|3|9|120000|1|2\n120115|宝坻区|3|9|120000|1|2\n120116|滨海新区|3|9|120000|1|2\n120117|宁河区|3|9|120000|1|2\n120118|静海区|3|9|120000|1|2\n120119|蓟州区|3|9|120000|1|2\n130000|河北省|1|0||0|0\n130100|石家庄市|2|4|130000|1|2\n130102|长安区|3|9|130100|2|4\n130104|桥西区|3|9|130100|2|4\n130105|新华区|3|9|130100|2|4\n130107|井陉矿区|3|9|130100|2|4\n130108|裕华区|3|9|130100|2|4\n130109|藁城区|3|9|130100|2|4\n130110|鹿泉区|3|9|130100|2|4\n130111|栾城区|3|9|130100|2|4\n130121|井陉县|3|10|130100|2|4\n130123|正定县|3|10|130100|2|4\n130125|行唐县|3|10|130100|2|4\n130126|灵寿县|3|10|130100|2|4\n130127|高邑县|3|10|130100|2|4\n130128|深泽县|3|10|130100|2|4\n130129|赞皇县|3|10|130100|2|4\n130130|无极县|3|10|130100|2|4\n130131|平山县|3|10|130100|2|4\n130132|元氏县|3|10|130100|2|4\n130133|赵县|3|10|130100|2|4\n130181|辛集市|3|11|130100|2|4\n130183|晋州市|3|11|130100|2|4\n130184|新乐市|3|11|130100|2|4\n130200|唐山市|2|4|130000|1|2\n130202|路南区|3|9|130200|2|4\n130203|路北区|3|9|130200|2|4\n130204|古冶区|3|9|130200|2|4\n130205|开平区|3|9|130200|2|4\n130207|丰南区|3|9|130200|2|4\n130208|丰润区|3|9|130200|2|4\n130209|曹妃甸区|3|9|130200|2|4\n130224|滦南县|3|10|130200|2|4\n130225|乐亭县|3|10|130200|2|4\n130227|迁西县|3|10|130200|2|4\n130229|玉田县|3|10|130200|2|4\n130281|遵化市|3|11|130200|2|4\n130283|迁安市|3|11|130200|2|4\n130284|滦州市|3|11|130200|2|4\n130300|秦皇岛市|2|4|130000|1|2\n130302|海港区|3|9|130300|2|4\n130303|山海关区|3|9|130300|2|4\n130304|北戴河区|3|9|130300|2|4\n130306|抚宁区|3|9|130300|2|4\n130321|青龙满族自治县|3|12|130300|2|4\n130322|昌黎县|3|10|130300|2|4\n130324|卢龙县|3|10|130300|2|4\n130400|邯郸市|2|4|130000|1|2\n130402|邯山区|3|9|130400|2|4\n130403|丛台区|3|9|130400|2|4\n130404|复兴区|3|9|130400|2|4\n130406|峰峰矿区|3|9|130400|2|4\n130407|肥乡区|3|9|130400|2|4\n130408|永年区|3|9|130400|2|4\n130423|临漳县|3|10|130400|2|4\n130424|成安县|3|10|130400|2|4\n130425|大名县|3|10|130400|2|4\n130426|涉县|3|10|130400|2|4\n130427|磁县|3|10|130400|2|4\n130430|邱县|3|10|130400|2|4\n130431|鸡泽县|3|10|130400|2|4\n130432|广平县|3|10|130400|2|4\n130433|馆陶县|3|10|130400|2|4\n130434|魏县|3|10|130400|2|4\n130435|曲周县|3|10|130400|2|4\n130481|武安市|3|11|130400|2|4\n130500|邢台市|2|4|130000|1|2\n130502|襄都区|3|9|130500|2|4\n130503|信都区|3|9|130500|2|4\n130505|任泽区|3|9|130500|2|4\n130506|南和区|3|9|130500|2|4\n130522|临城县|3|10|130500|2|4\n130523|内丘县|3|10|130500|2|4\n130524|柏乡县|3|10|130500|2|4\n130525|隆尧县|3|10|130500|2|4\n130528|宁晋县|3|10|130500|2|4\n130529|巨鹿县|3|10|130500|2|4\n130530|新河县|3|10|130500|2|4\n130531|广宗县|3|10|130500|2|4\n130532|平乡县|3|10|130500|2|4\n130533|威县|3|10|130500|2|4\n130534|清河县|3|10|130500|2|4\n130535|临西县|3|10|130500|2|4\n130581|南宫市|3|11|130500|2|4\n130582|沙河市|3|11|130500|2|4\n130600|保定市|2|4|130000|1|2\n130602|竞秀区|3|9|130600|2|4\n130606|莲池区|3|9|130600|2|4\n130607|满城区|3|9|130600|2|4\n130608|清苑区|3|9|130600|2|4\n130609|徐水区|3|9|130600|2|4\n130623|涞水县|3|10|130600|2|4\n130624|阜平县|3|10|130600|2|4\n130626|定兴县|3|10|130600|2|4\n130627|唐县|3|10|130600|2|4\n130628|高阳县|3|10|130600|2|4\n130629|容城县|3|10|130600|2|4\n130630|涞源县|3|10|130600|2|4\n130631|望都县|3|10|130600|2|4\n130632|安新县|3|10|130600|2|4\n130633|易县|3|10|130600|2|4\n130634|曲阳县|3|10|130600|2|4\n130635|蠡县|3|10|130600|2|4\n130636|顺平县|3|10|130600|2|4\n130637|博野县|3|10|130600|2|4\n130638|雄县|3|10|130600|2|4\n130681|涿州市|3|11|130600|2|4\n130682|定州市|3|11|130600|2|4\n130683|安国市|3|11|130600|2|4\n130684|高碑店市|3|11|130600|2|4\n130700|张家口市|2|4|130000|1|2\n130702|桥东区|3|9|130700|2|4\n130703|桥西区|3|9|130700|2|4\n130705|宣化区|3|9|130700|2|4\n130706|下花园区|3|9|130700|2|4\n130708|万全区|3|9|130700|2|4\n130709|崇礼区|3|9|130700|2|4\n130722|张北县|3|10|130700|2|4\n130723|康保县|3|10|130700|2|4\n130724|沽源县|3|10|130700|2|4\n130725|尚义县|3|10|130700|2|4\n130726|蔚县|3|10|130700|2|4\n130727|阳原县|3|10|130700|2|4\n130728|怀安县|3|10|130700|2|4\n130730|怀来县|3|10|130700|2|4\n130731|涿鹿县|3|10|130700|2|4\n130732|赤城县|3|10|130700|2|4\n130800|承德市|2|4|130000|1|2\n130802|双桥区|3|9|130800|2|4\n130803|双滦区|3|9|130800|2|4\n130804|鹰手营子矿区|3|9|130800|2|4\n130821|承德县|3|10|130800|2|4\n130822|兴隆县|3|10|130800|2|4\n130824|滦平县|3|10|130800|2|4\n130825|隆化县|3|10|130800|2|4\n130826|丰宁满族自治县|3|12|130800|2|4\n130827|宽城满族自治县|3|12|130800|2|4\n130828|围场满族蒙古族自治县|3|12|130800|2|4\n130881|平泉市|3|11|130800|2|4\n130900|沧州市|2|4|130000|1|2\n130902|新华区|3|9|130900|2|4\n130903|运河区|3|9|130900|2|4\n130921|沧县|3|10|130900|2|4\n130922|青县|3|10|130900|2|4\n130923|东光县|3|10|130900|2|4\n130924|海兴县|3|10|130900|2|4\n130925|盐山县|3|10|130900|2|4\n130926|肃宁县|3|10|130900|2|4\n130927|南皮县|3|10|130900|2|4\n130928|吴桥县|3|10|130900|2|4\n130929|献县|3|10|130900|2|4\n130930|孟村回族自治县|3|12|130900|2|4\n130981|泊头市|3|11|130900|2|4\n130982|任丘市|3|11|130900|2|4\n130983|黄骅市|3|11|130900|2|4\n130984|河间市|3|11|130900|2|4\n131000|廊坊市|2|4|130000|1|2\n131002|安次区|3|9|131000|2|4\n131003|广阳区|3|9|131000|2|4\n131022|固安县|3|10|131000|2|4\n131023|永清县|3|10|131000|2|4\n131024|香河县|3|10|131000|2|4\n131025|大城县|3|10|131000|2|4\n131026|文安县|3|10|131000|2|4\n131028|大厂回族自治县|3|12|131000|2|4\n131081|霸州市|3|11|131000|2|4\n131082|三河市|3|11|131000|2|4\n131100|衡水市|2|4|130000|1|2\n131102|桃城区|3|9|131100|2|4\n131103|冀州区|3|9|131100|2|4\n131121|枣强县|3|10|131100|2|4\n131122|武邑县|3|10|131100|2|4\n131123|武强县|3|10|131100|2|4\n131124|饶阳县|3|10|131100|2|4\n131125|安平县|3|10|131100|2|4\n131126|故城县|3|10|131100|2|4\n131127|景县|3|10|131100|2|4\n131128|阜城县|3|10|131100|2|4\n131182|深州市|3|11|131100|2|4\n140000|山西省|1|0||0|0\n140100|太原市|2|4|140000|1|2\n140105|小店区|3|9|140100|2|4\n140106|迎泽区|3|9|140100|2|4\n140107|杏花岭区|3|9|140100|2|4\n140108|尖草坪区|3|9|140100|2|4\n140109|万柏林区|3|9|140100|2|4\n140110|晋源区|3|9|140100|2|4\n140121|清徐县|3|10|140100|2|4\n140122|阳曲县|3|10|140100|2|4\n140123|娄烦县|3|10|140100|2|4\n140181|古交市|3|11|140100|2|4\n140200|大同市|2|4|140000|1|2\n140212|新荣区|3|9|140200|2|4\n140213|平城区|3|9|140200|2|4\n140214|云冈区|3|9|140200|2|4\n140215|云州区|3|9|140200|2|4\n140221|阳高县|3|10|140200|2|4\n140222|天镇县|3|10|140200|2|4\n140223|广灵县|3|10|140200|2|4\n140224|灵丘县|3|10|140200|2|4\n140225|浑源县|3|10|140200|2|4\n140226|左云县|3|10|140200|2|4\n140300|阳泉市|2|4|140000|1|2\n140302|城区|3|9|140300|2|4\n140303|矿区|3|9|140300|2|4\n140311|郊区|3|9|140300|2|4\n140321|平定县|3|10|140300|2|4\n140322|盂县|3|10|140300|2|4\n140400|长治市|2|4|140000|1|2\n140403|潞州区|3|9|140400|2|4\n140404|上党区|3|9|140400|2|4\n140405|屯留区|3|9|140400|2|4\n140406|潞城区|3|9|140400|2|4\n140423|襄垣县|3|10|140400|2|4\n140425|平顺县|3|10|140400|2|4\n140426|黎城县|3|10|140400|2|4\n140427|壶关县|3|10|140400|2|4\n140428|长子县|3|10|140400|2|4\n140429|武乡县|3|10|140400|2|4\n140430|沁县|3|10|140400|2|4\n140431|沁源县|3|10|140400|2|4\n140500|晋城市|2|4|140000|1|2\n140502|城区|3|9|140500|2|4\n140521|沁水县|3|10|140500|2|4\n140522|阳城县|3|10|140500|2|4\n140524|陵川县|3|10|140500|2|4\n140525|泽州县|3|10|140500|2|4\n140581|高平市|3|11|140500|2|4\n140600|朔州市|2|4|140000|1|2\n140602|朔城区|3|9|140600|2|4\n140603|平鲁区|3|9|140600|2|4\n140621|山阴县|3|10|140600|2|4\n140622|应县|3|10|140600|2|4\n140623|右玉县|3|10|140600|2|4\n140681|怀仁市|3|11|140600|2|4\n140700|晋中市|2|4|140000|1|2\n140702|榆次区|3|9|140700|2|4\n140703|太谷区|3|9|140700|2|4\n140721|榆社县|3|10|140700|2|4\n140722|左权县|3|10|140700|2|4\n140723|和顺县|3|10|140700|2|4\n140724|昔阳县|3|10|140700|2|4\n140725|寿阳县|3|10|140700|2|4\n140727|祁县|3|10|140700|2|4\n140728|平遥县|3|10|140700|2|4\n140729|灵石县|3|10|140700|2|4\n140781|介休市|3|11|140700|2|4\n140800|运城市|2|4|140000|1|2\n140802|盐湖区|3|9|140800|2|4\n140821|临猗县|3|10|140800|2|4\n140822|万荣县|3|10|140800|2|4\n140823|闻喜县|3|10|140800|2|4\n140824|稷山县|3|10|140800|2|4\n140825|新绛县|3|10|140800|2|4\n140826|绛县|3|10|140800|2|4\n140827|垣曲县|3|10|140800|2|4\n140828|夏县|3|10|140800|2|4\n140829|平陆县|3|10|140800|2|4\n140830|芮城县|3|10|140800|2|4\n140881|永济市|3|11|140800|2|4\n140882|河津市|3|11|140800|2|4\n140900|忻州市|2|4|140000|1|2\n140902|忻府区|3|9|140900|2|4\n140921|定襄县|3|10|140900|2|4\n140922|五台县|3|10|140900|2|4\n140923|代县|3|10|140900|2|4\n140924|繁峙县|3|10|140900|2|4\n140925|宁武县|3|10|140900|2|4\n140926|静乐县|3|10|140900|2|4\n140927|神池县|3|10|140900|2|4\n140928|五寨县|3|10|140900|2|4\n140929|岢岚县|3|10|140900|2|4\n140930|河曲县|3|10|140900|2|4\n140931|保德县|3|10|140900|2|4\n140932|偏关县|3|10|140900|2|4\n140981|原平市|3|11|140900|2|4\n141000|临汾市|2|4|140000|1|2\n141002|尧都区|3|9|141000|2|4\n141021|曲沃县|3|10|141000|2|4\n141022|翼城县|3|10|141000|2|4\n141023|襄汾县|3|10|141000|2|4\n141024|洪洞县|3|10|141000|2|4\n141025|古县|3|10|141000|2|4\n141026|安泽县|3|10|141000|2|4\n141027|浮山县|3|10|141000|2|4\n141028|吉县|3|10|141000|2|4\n141029|乡宁县|3|10|141000|2|4\n141030|大宁县|3|10|141000|2|4\n141031|隰县|3|10|141000|2|4\n141032|永和县|3|10|141000|2|4\n141033|蒲县|3|10|141000|2|4\n141034|汾西县|3|10|141000|2|4\n141081|侯马市|3|11|141000|2|4\n141082|霍州市|3|11|141000|2|4\n141100|吕梁市|2|4|140000|1|2\n141102|离石区|3|9|141100|2|4\n141121|文水县|3|10|141100|2|4\n141122|交城县|3|10|141100|2|4\n141123|兴县|3|10|141100|2|4\n141124|临县|3|10|141100|2|4\n141125|柳林县|3|10|141100|2|4\n141126|石楼县|3|10|141100|2|4\n141127|岚县|3|10|141100|2|4\n141128|方山县|3|10|141100|2|4\n141129|中阳县|3|10|141100|2|4\n141130|交口县|3|10|141100|2|4\n141181|孝义市|3|11|141100|2|4\n141182|汾阳市|3|11|141100|2|4\n150000|内蒙古自治区|1|1||0|0\n150100|呼和浩特市|2|4|150000|1|2\n150102|新城区|3|9|150100|2|4\n150103|回民区|3|9|150100|2|4\n150104|玉泉区|3|9|150100|2|4\n150105|赛罕区|3|9|150100|2|4\n150121|土默特左旗|3|13|150100|2|4\n150122|托克托县|3|10|150100|2|4\n150123|和林格尔县|3|10|150100|2|4\n150124|清水河县|3|10|150100|2|4\n150125|武川县|3|10|150100|2|4\n150200|包头市|2|4|150000|1|2\n150202|东河区|3|9|150200|2|4\n150203|昆都仑区|3|9|150200|2|4\n150204|青山区|3|9|150200|2|4\n150205|石拐区|3|9|150200|2|4\n150206|白云鄂博矿区|3|9|150200|2|4\n150207|九原区|3|9|150200|2|4\n150221|土默特右旗|3|13|150200|2|4\n150222|固阳县|3|10|150200|2|4\n150223|达尔罕茂明安联合旗|3|13|150200|2|4\n150300|乌海市|2|4|150000|1|2\n150302|海勃湾区|3|9|150300|2|4\n150303|海南区|3|9|150300|2|4\n150304|乌达区|3|9|150300|2|4\n150400|赤峰市|2|4|150000|1|2\n150402|红山区|3|9|150400|2|4\n150403|元宝山区|3|9|150400|2|4\n150404|松山区|3|9|150400|2|4\n150421|阿鲁科尔沁旗|3|13|150400|2|4\n150422|巴林左旗|3|13|150400|2|4\n150423|巴林右旗|3|13|150400|2|4\n150424|林西县|3|10|150400|2|4\n150425|克什克腾旗|3|13|150400|2|4\n150426|翁牛特旗|3|13|150400|2|4\n150428|喀喇沁旗|3|13|150400|2|4\n150429|宁城县|3|10|150400|2|4\n150430|敖汉旗|3|13|150400|2|4\n150500|通辽市|2|4|150000|1|2\n150502|科尔沁区|3|9|150500|2|4\n150521|科尔沁左翼中旗|3|13|150500|2|4\n150522|科尔沁左翼后旗|3|13|150500|2|4\n150523|开鲁县|3|10|150500|2|4\n150524|库伦旗|3|13|150500|2|4\n150525|奈曼旗|3|13|150500|2|4\n150526|扎鲁特旗|3|13|150500|2|4\n150581|霍林郭勒市|3|11|150500|2|4\n150600|鄂尔多斯市|2|4|150000|1|2\n150602|东胜区|3|9|150600|2|4\n150603|康巴什区|3|9|150600|2|4\n150621|达拉特旗|3|13|150600|2|4\n150622|准格尔旗|3|13|150600|2|4\n150623|鄂托克前旗|3|13|150600|2|4\n150624|鄂托克旗|3|13|150600|2|4\n150625|杭锦旗|3|13|150600|2|4\n150626|乌审旗|3|13|150600|2|4\n150627|伊金霍洛旗|3|13|150600|2|4\n150700|呼伦贝尔市|2|4|150000|1|2\n150702|海拉尔区|3|9|150700|2|4\n150703|扎赉诺尔区|3|9|150700|2|4\n150721|阿荣旗|3|13|150700|2|4\n150722|莫力达瓦达斡尔族自治旗|3|14|150700|2|4\n150723|鄂伦春自治旗|3|14|150700|2|4\n150724|鄂温克族自治旗|3|14|150700|2|4\n150725|陈巴尔虎旗|3|13|150700|2|4\n150726|新巴尔虎左旗|3|13|150700|2|4\n150727|新巴尔虎右旗|3|13|150700|2|4\n150781|满洲里市|3|11|150700|2|4\n150782|牙克石市|3|11|150700|2|4\n150783|扎兰屯市|3|11|150700|2|4\n150784|额尔古纳市|3|11|150700|2|4\n150785|根河市|3|11|150700|2|4\n150800|巴彦淖尔市|2|4|150000|1|2\n150802|临河区|3|9|150800|2|4\n150821|五原县|3|10|150800|2|4\n150822|磴口县|3|10|150800|2|4\n150823|乌拉特前旗|3|13|150800|2|4\n150824|乌拉特中旗|3|13|150800|2|4\n150825|乌拉特后旗|3|13|150800|2|4\n150826|杭锦后旗|3|13|150800|2|4\n150900|乌兰察布市|2|4|150000|1|2\n150902|集宁区|3|9|150900|2|4\n150921|卓资县|3|10|150900|2|4\n150922|化德县|3|10|150900|2|4\n150923|商都县|3|10|150900|2|4\n150924|兴和县|3|10|150900|2|4\n150925|凉城县|3|10|150900|2|4\n150926|察哈尔右翼前旗|3|13|150900|2|4\n150927|察哈尔右翼中旗|3|13|150900|2|4\n150928|察哈尔右翼后旗|3|13|150900|2|4\n150929|四子王旗|3|13|150900|2|4\n150981|丰镇市|3|11|150900|2|4\n152200|兴安盟|2|7|150000|1|2\n152201|乌兰浩特市|3|11|152200|2|4\n152202|阿尔山市|3|11|152200|2|4\n152221|科尔沁右翼前旗|3|13|152200|2|4\n152222|科尔沁右翼中旗|3|13|152200|2|4\n152223|扎赉特旗|3|13|152200|2|4\n152224|突泉县|3|10|152200|2|4\n152500|锡林郭勒盟|2|7|150000|1|2\n152501|二连浩特市|3|11|152500|2|4\n152502|锡林浩特市|3|11|152500|2|4\n152522|阿巴嘎旗|3|13|152500|2|4\n152523|苏尼特左旗|3|13|152500|2|4\n152524|苏尼特右旗|3|13|152500|2|4\n152525|东乌珠穆沁旗|3|13|152500|2|4\n152526|西乌珠穆沁旗|3|13|152500|2|4\n152527|太仆寺旗|3|13|152500|2|4\n152528|镶黄旗|3|13|152500|2|4\n152529|正镶白旗|3|13|152500|2|4\n152530|正蓝旗|3|13|152500|2|4\n152531|多伦县|3|10|152500|2|4\n152900|阿拉善盟|2|7|150000|1|2\n152921|阿拉善左旗|3|13|152900|2|4\n152922|阿拉善右旗|3|13|152900|2|4\n152923|额济纳旗|3|13|152900|2|4\n210000|辽宁省|1|0||0|0\n210100|沈阳市|2|5|210000|1|1\n210102|和平区|3|9|210100|2|3\n210103|沈河区|3|9|210100|2|3\n210104|大东区|3|9|210100|2|3\n210105|皇姑区|3|9|210100|2|3\n210106|铁西区|3|9|210100|2|3\n210111|苏家屯区|3|9|210100|2|3\n210112|浑南区|3|9|210100|2|3\n210113|沈北新区|3|9|210100|2|3\n210114|于洪区|3|9|210100|2|3\n210115|辽中区|3|9|210100|2|3\n210123|康平县|3|10|210100|2|4\n210124|法库县|3|10|210100|2|4\n210181|新民市|3|11|210100|2|4\n210200|大连市|2|5|210000|1|1\n210202|中山区|3|9|210200|2|3\n210203|西岗区|3|9|210200|2|3\n210204|沙河口区|3|9|210200|2|3\n210211|甘井子区|3|9|210200|2|3\n210212|旅顺口区|3|9|210200|2|3\n210213|金州区|3|9|210200|2|3\n210214|普兰店区|3|9|210200|2|3\n210224|长海县|3|10|210200|2|4\n210281|瓦房店市|3|11|210200|2|4\n210283|庄河市|3|11|210200|2|4\n210300|鞍山市|2|4|210000|1|2\n210302|铁东区|3|9|210300|2|4\n210303|铁西区|3|9|210300|2|4\n210304|立山区|3|9|210300|2|4\n210311|千山区|3|9|210300|2|4\n210321|台安县|3|10|210300|2|4\n210323|岫岩满族自治县|3|12|210300|2|4\n210381|海城市|3|11|210300|2|4\n210400|抚顺市|2|4|210000|1|2\n210402|新抚区|3|9|210400|2|4\n210403|东洲区|3|9|210400|2|4\n210404|望花区|3|9|210400|2|4\n210411|顺城区|3|9|210400|2|4\n210421|抚顺县|3|10|210400|2|4\n210422|新宾满族自治县|3|12|210400|2|4\n210423|清原满族自治县|3|12|210400|2|4\n210500|本溪市|2|4|210000|1|2\n210502|平山区|3|9|210500|2|4\n210503|溪湖区|3|9|210500|2|4\n210504|明山区|3|9|210500|2|4\n210505|南芬区|3|9|210500|2|4\n210521|本溪满族自治县|3|12|210500|2|4\n210522|桓仁满族自治县|3|12|210500|2|4\n210600|丹东市|2|4|210000|1|2\n210602|元宝区|3|9|210600|2|4\n210603|振兴区|3|9|210600|2|4\n210604|振安区|3|9|210600|2|4\n210624|宽甸满族自治县|3|12|210600|2|4\n210681|东港市|3|11|210600|2|4\n210682|凤城市|3|11|210600|2|4\n210700|锦州市|2|4|210000|1|2\n210702|古塔区|3|9|210700|2|4\n210703|凌河区|3|9|210700|2|4\n210711|太和区|3|9|210700|2|4\n210726|黑山县|3|10|210700|2|4\n210727|义县|3|10|210700|2|4\n210781|凌海市|3|11|210700|2|4\n210782|北镇市|3|11|210700|2|4\n210800|营口市|2|4|210000|1|2\n210802|站前区|3|9|210800|2|4\n210803|西市区|3|9|210800|2|4\n210804|鲅鱼圈区|3|9|210800|2|4\n210811|老边区|3|9|210800|2|4\n210881|盖州市|3|11|210800|2|4\n210882|大石桥市|3|11|210800|2|4\n210900|阜新市|2|4|210000|1|2\n210902|海州区|3|9|210900|2|4\n210903|新邱区|3|9|210900|2|4\n210904|太平区|3|9|210900|2|4\n210905|清河门区|3|9|210900|2|4\n210911|细河区|3|9|210900|2|4\n210921|阜新蒙古族自治县|3|12|210900|2|4\n210922|彰武县|3|10|210900|2|4\n211000|辽阳市|2|4|210000|1|2\n211002|白塔区|3|9|211000|2|4\n211003|文圣区|3|9|211000|2|4\n211004|宏伟区|3|9|211000|2|4\n211005|弓长岭区|3|9|211000|2|4\n211011|太子河区|3|9|211000|2|4\n211021|辽阳县|3|10|211000|2|4\n211081|灯塔市|3|11|211000|2|4\n211100|盘锦市|2|4|210000|1|2\n211102|双台子区|3|9|211100|2|4\n211103|兴隆台区|3|9|211100|2|4\n211104|大洼区|3|9|211100|2|4\n211122|盘山县|3|10|211100|2|4\n211200|铁岭市|2|4|210000|1|2\n211202|银州区|3|9|211200|2|4\n211204|清河区|3|9|211200|2|4\n211221|铁岭县|3|10|211200|2|4\n211223|西丰县|3|10|211200|2|4\n211224|昌图县|3|10|211200|2|4\n211281|调兵山市|3|11|211200|2|4\n211282|开原市|3|11|211200|2|4\n211300|朝阳市|2|4|210000|1|2\n211302|双塔区|3|9|211300|2|4\n211303|龙城区|3|9|211300|2|4\n211321|朝阳县|3|10|211300|2|4\n211322|建平县|3|10|211300|2|4\n211324|喀喇沁左翼蒙古族自治县|3|12|211300|2|4\n211381|北票市|3|11|211300|2|4\n211382|凌源市|3|11|211300|2|4\n211400|葫芦岛市|2|4|210000|1|2\n211402|连山区|3|9|211400|2|4\n211403|龙港区|3|9|211400|2|4\n211404|南票区|3|9|211400|2|4\n211421|绥中县|3|10|211400|2|4\n211422|建昌县|3|10|211400|2|4\n211481|兴城市|3|11|211400|2|4\n220000|吉林省|1|0||0|0\n220100|长春市|2|5|220000|1|1\n220102|南关区|3|9|220100|2|3\n220103|宽城区|3|9|220100|2|3\n220104|朝阳区|3|9|220100|2|3\n220105|二道区|3|9|220100|2|3\n220106|绿园区|3|9|220100|2|3\n220112|双阳区|3|9|220100|2|3\n220113|九台区|3|9|220100|2|3\n220122|农安县|3|10|220100|2|4\n220182|榆树市|3|11|220100|2|4\n220183|德惠市|3|11|220100|2|4\n220184|公主岭市|3|11|220100|2|4\n220200|吉林市|2|4|220000|1|2\n220202|昌邑区|3|9|220200|2|4\n220203|龙潭区|3|9|220200|2|4\n220204|船营区|3|9|220200|2|4\n220211|丰满区|3|9|220200|2|4\n220221|永吉县|3|10|220200|2|4\n220281|蛟河市|3|11|220200|2|4\n220282|桦甸市|3|11|220200|2|4\n220283|舒兰市|3|11|220200|2|4\n220284|磐石市|3|11|220200|2|4\n220300|四平市|2|4|220000|1|2\n220302|铁西区|3|9|220300|2|4\n220303|铁东区|3|9|220300|2|4\n220322|梨树县|3|10|220300|2|4\n220323|伊通满族自治县|3|12|220300|2|4\n220382|双辽市|3|11|220300|2|4\n220400|辽源市|2|4|220000|1|2\n220402|龙山区|3|9|220400|2|4\n220403|西安区|3|9|220400|2|4\n220421|东丰县|3|10|220400|2|4\n220422|东辽县|3|10|220400|2|4\n220500|通化市|2|4|220000|1|2\n220502|东昌区|3|9|220500|2|4\n220503|二道江区|3|9|220500|2|4\n220521|通化县|3|10|220500|2|4\n220523|辉南县|3|10|220500|2|4\n220524|柳河县|3|10|220500|2|4\n220581|梅河口市|3|11|220500|2|4\n220582|集安市|3|11|220500|2|4\n220600|白山市|2|4|220000|1|2\n220602|浑江区|3|9|220600|2|4\n220605|江源区|3|9|220600|2|4\n220621|抚松县|3|10|220600|2|4\n220622|靖宇县|3|10|220600|2|4\n220623|长白朝鲜族自治县|3|12|220600|2|4\n220681|临江市|3|11|220600|2|4\n220700|松原市|2|4|220000|1|2\n220702|宁江区|3|9|220700|2|4\n220721|前郭尔罗斯蒙古族自治县|3|12|220700|2|4\n220722|长岭县|3|10|220700|2|4\n220723|乾安县|3|10|220700|2|4\n220781|扶余市|3|11|220700|2|4\n220800|白城市|2|4|220000|1|2\n220802|洮北区|3|9|220800|2|4\n220821|镇赉县|3|10|220800|2|4\n220822|通榆县|3|10|220800|2|4\n220881|洮南市|3|11|220800|2|4\n220882|大安市|3|11|220800|2|4\n222400|延边朝鲜族自治州|2|6|220000|1|2\n222401|延吉市|3|11|222400|2|4\n222402|图们市|3|11|222400|2|4\n222403|敦化市|3|11|222400|2|4\n222404|珲春市|3|11|222400|2|4\n222405|龙井市|3|11|222400|2|4\n222406|和龙市|3|11|222400|2|4\n222424|汪清县|3|10|222400|2|4\n222426|安图县|3|10|222400|2|4\n230000|黑龙江省|1|0||0|0\n230100|哈尔滨市|2|5|230000|1|1\n230102|道里区|3|9|230100|2|3\n230103|南岗区|3|9|230100|2|3\n230104|道外区|3|9|230100|2|3\n230108|平房区|3|9|230100|2|3\n230109|松北区|3|9|230100|2|3\n230110|香坊区|3|9|230100|2|3\n230111|呼兰区|3|9|230100|2|3\n230112|阿城区|3|9|230100|2|3\n230113|双城区|3|9|230100|2|3\n230123|依兰县|3|10|230100|2|4\n230124|方正县|3|10|230100|2|4\n230125|宾县|3|10|230100|2|4\n230126|巴彦县|3|10|230100|2|4\n230127|木兰县|3|10|230100|2|4\n230128|通河县|3|10|230100|2|4\n230129|延寿县|3|10|230100|2|4\n230183|尚志市|3|11|230100|2|4\n230184|五常市|3|11|230100|2|4\n230200|齐齐哈尔市|2|4|230000|1|2\n230202|龙沙区|3|9|230200|2|4\n230203|建华区|3|9|230200|2|4\n230204|铁锋区|3|9|230200|2|4\n230205|昂昂溪区|3|9|230200|2|4\n230206|富拉尔基区|3|9|230200|2|4\n230207|碾子山区|3|9|230200|2|4\n230208|梅里斯达斡尔族区|3|9|230200|2|4\n230221|龙江县|3|10|230200|2|4\n230223|依安县|3|10|230200|2|4\n230224|泰来县|3|10|230200|2|4\n230225|甘南县|3|10|230200|2|4\n230227|富裕县|3|10|230200|2|4\n230229|克山县|3|10|230200|2|4\n230230|克东县|3|10|230200|2|4\n230231|拜泉县|3|10|230200|2|4\n230281|讷河市|3|11|230200|2|4\n230300|鸡西市|2|4|230000|1|2\n230302|鸡冠区|3|9|230300|2|4\n230303|恒山区|3|9|230300|2|4\n230304|滴道区|3|9|230300|2|4\n230305|梨树区|3|9|230300|2|4\n230306|城子河区|3|9|230300|2|4\n230307|麻山区|3|9|230300|2|4\n230321|鸡东县|3|10|230300|2|4\n230381|虎林市|3|11|230300|2|4\n230382|密山市|3|11|230300|2|4\n230400|鹤岗市|2|4|230000|1|2\n230402|向阳区|3|9|230400|2|4\n230403|工农区|3|9|230400|2|4\n230404|南山区|3|9|230400|2|4\n230405|兴安区|3|9|230400|2|4\n230406|东山区|3|9|230400|2|4\n230407|兴山区|3|9|230400|2|4\n230421|萝北县|3|10|230400|2|4\n230422|绥滨县|3|10|230400|2|4\n230500|双鸭山市|2|4|230000|1|2\n230502|尖山区|3|9|230500|2|4\n230503|岭东区|3|9|230500|2|4\n230505|四方台区|3|9|230500|2|4\n230506|宝山区|3|9|230500|2|4\n230521|集贤县|3|10|230500|2|4\n230522|友谊县|3|10|230500|2|4\n230523|宝清县|3|10|230500|2|4\n230524|饶河县|3|10|230500|2|4\n230600|大庆市|2|4|230000|1|2\n230602|萨尔图区|3|9|230600|2|4\n230603|龙凤区|3|9|230600|2|4\n230604|让胡路区|3|9|230600|2|4\n230605|红岗区|3|9|230600|2|4\n230606|大同区|3|9|230600|2|4\n230621|肇州县|3|10|230600|2|4\n230622|肇源县|3|10|230600|2|4\n230623|林甸县|3|10|230600|2|4\n230624|杜尔伯特蒙古族自治县|3|12|230600|2|4\n230700|伊春市|2|4|230000|1|2\n230717|伊美区|3|9|230700|2|4\n230718|乌翠区|3|9|230700|2|4\n230719|友好区|3|9|230700|2|4\n230722|嘉荫县|3|10|230700|2|4\n230723|汤旺县|3|10|230700|2|4\n230724|丰林县|3|10|230700|2|4\n230725|大箐山县|3|10|230700|2|4\n230726|南岔县|3|10|230700|2|4\n230751|金林区|3|9|230700|2|4\n230781|铁力市|3|11|230700|2|4\n230800|佳木斯市|2|4|230000|1|2\n230803|向阳区|3|9|230800|2|4\n230804|前进区|3|9|230800|2|4\n230805|东风区|3|9|230800|2|4\n230811|郊区|3|9|230800|2|4\n230822|桦南县|3|10|230800|2|4\n230826|桦川县|3|10|230800|2|4\n230828|汤原县|3|10|230800|2|4\n230881|同江市|3|11|230800|2|4\n230882|富锦市|3|11|230800|2|4\n230883|抚远市|3|11|230800|2|4\n230900|七台河市|2|4|230000|1|2\n230902|新兴区|3|9|230900|2|4\n230903|桃山区|3|9|230900|2|4\n230904|茄子河区|3|9|230900|2|4\n230921|勃利县|3|10|230900|2|4\n231000|牡丹江市|2|4|230000|1|2\n231002|东安区|3|9|231000|2|4\n231003|阳明区|3|9|231000|2|4\n231004|爱民区|3|9|231000|2|4\n231005|西安区|3|9|231000|2|4\n231025|林口县|3|10|231000|2|4\n231081|绥芬河市|3|11|231000|2|4\n231083|海林市|3|11|231000|2|4\n231084|宁安市|3|11|231000|2|4\n231085|穆棱市|3|11|231000|2|4\n231086|东宁市|3|11|231000|2|4\n231100|黑河市|2|4|230000|1|2\n231102|爱辉区|3|9|231100|2|4\n231123|逊克县|3|10|231100|2|4\n231124|孙吴县|3|10|231100|2|4\n231181|北安市|3|11|231100|2|4\n231182|五大连池市|3|11|231100|2|4\n231183|嫩江市|3|11|231100|2|4\n231200|绥化市|2|4|230000|1|2\n231202|北林区|3|9|231200|2|4\n231221|望奎县|3|10|231200|2|4\n231222|兰西县|3|10|231200|2|4\n231223|青冈县|3|10|231200|2|4\n231224|庆安县|3|10|231200|2|4\n231225|明水县|3|10|231200|2|4\n231226|绥棱县|3|10|231200|2|4\n231281|安达市|3|11|231200|2|4\n231282|肇东市|3|11|231200|2|4\n231283|海伦市|3|11|231200|2|4\n232700|大兴安岭地区|2|8|230000|1|2\n232701|漠河市|3|11|232700|2|4\n232721|呼玛县|3|10|232700|2|4\n232722|塔河县|3|10|232700|2|4\n310000|上海市|1|2||0|0\n310101|黄浦区|3|9|310000|1|2\n310104|徐汇区|3|9|310000|1|2\n310105|长宁区|3|9|310000|1|2\n310106|静安区|3|9|310000|1|2\n310107|普陀区|3|9|310000|1|2\n310109|虹口区|3|9|310000|1|2\n310110|杨浦区|3|9|310000|1|2\n310112|闵行区|3|9|310000|1|2\n310113|宝山区|3|9|310000|1|2\n310114|嘉定区|3|9|310000|1|2\n310115|浦东新区|3|9|310000|1|2\n310116|金山区|3|9|310000|1|2\n310117|松江区|3|9|310000|1|2\n310118|青浦区|3|9|310000|1|2\n310120|奉贤区|3|9|310000|1|2\n310151|崇明区|3|9|310000|1|2\n320000|江苏省|1|0||0|0\n320100|南京市|2|5|320000|1|1\n320102|玄武区|3|9|320100|2|3\n320104|秦淮区|3|9|320100|2|3\n320105|建邺区|3|9|320100|2|3\n320106|鼓楼区|3|9|320100|2|3\n320111|浦口区|3|9|320100|2|3\n320113|栖霞区|3|9|320100|2|3\n320114|雨花台区|3|9|320100|2|3\n320115|江宁区|3|9|320100|2|3\n320116|六合区|3|9|320100|2|3\n320117|溧水区|3|9|320100|2|3\n320118|高淳区|3|9|320100|2|3\n320200|无锡市|2|4|320000|1|2\n320205|锡山区|3|9|320200|2|4\n320206|惠山区|3|9|320200|2|4\n320211|滨湖区|3|9|320200|2|4\n320213|梁溪区|3|9|320200|2|4\n320214|新吴区|3|9|320200|2|4\n320281|江阴市|3|11|320200|2|4\n320282|宜兴市|3|11|320200|2|4\n320300|徐州市|2|4|320000|1|2\n320302|鼓楼区|3|9|320300|2|4\n320303|云龙区|3|9|320300|2|4\n320305|贾汪区|3|9|320300|2|4\n320311|泉山区|3|9|320300|2|4\n320312|铜山区|3|9|320300|2|4\n320321|丰县|3|10|320300|2|4\n320322|沛县|3|10|320300|2|4\n320324|睢宁县|3|10|320300|2|4\n320381|新沂市|3|11|320300|2|4\n320382|邳州市|3|11|320300|2|4\n320400|常州市|2|4|320000|1|2\n320402|天宁区|3|9|320400|2|4\n320404|钟楼区|3|9|320400|2|4\n320411|新北区|3|9|320400|2|4\n320412|武进区|3|9|320400|2|4\n320413|金坛区|3|9|320400|2|4\n320481|溧阳市|3|11|320400|2|4\n320500|苏州市|2|4|320000|1|2\n320505|虎丘区|3|9|320500|2|4\n320506|吴中区|3|9|320500|2|4\n320507|相城区|3|9|320500|2|4\n320508|姑苏区|3|9|320500|2|4\n320509|吴江区|3|9|320500|2|4\n320581|常熟市|3|11|320500|2|4\n320582|张家港市|3|11|320500|2|4\n320583|昆山市|3|11|320500|2|4\n320585|太仓市|3|11|320500|2|4\n320600|南通市|2|4|320000|1|2\n320612|通州区|3|9|320600|2|4\n320613|崇川区|3|9|320600|2|4\n320614|海门区|3|9|320600|2|4\n320623|如东县|3|10|320600|2|4\n320681|启东市|3|11|320600|2|4\n320682|如皋市|3|11|320600|2|4\n320685|海安市|3|11|320600|2|4\n320700|连云港市|2|4|320000|1|2\n320703|连云区|3|9|320700|2|4\n320706|海州区|3|9|320700|2|4\n320707|赣榆区|3|9|320700|2|4\n320722|东海县|3|10|320700|2|4\n320723|灌云县|3|10|320700|2|4\n320724|灌南县|3|10|320700|2|4\n320800|淮安市|2|4|320000|1|2\n320803|淮安区|3|9|320800|2|4\n320804|淮阴区|3|9|320800|2|4\n320812|清江浦区|3|9|320800|2|4\n320813|洪泽区|3|9|320800|2|4\n320826|涟水县|3|10|320800|2|4\n320830|盱眙县|3|10|320800|2|4\n320831|金湖县|3|10|320800|2|4\n320900|盐城市|2|4|320000|1|2\n320902|亭湖区|3|9|320900|2|4\n320903|盐都区|3|9|320900|2|4\n320904|大丰区|3|9|320900|2|4\n320921|响水县|3|10|320900|2|4\n320922|滨海县|3|10|320900|2|4\n320923|阜宁县|3|10|320900|2|4\n320924|射阳县|3|10|320900|2|4\n320925|建湖县|3|10|320900|2|4\n320981|东台市|3|11|320900|2|4\n321000|扬州市|2|4|320000|1|2\n321002|广陵区|3|9|321000|2|4\n321003|邗江区|3|9|321000|2|4\n321012|江都区|3|9|321000|2|4\n321023|宝应县|3|10|321000|2|4\n321081|仪征市|3|11|321000|2|4\n321084|高邮市|3|11|321000|2|4\n321100|镇江市|2|4|320000|1|2\n321102|京口区|3|9|321100|2|4\n321111|润州区|3|9|321100|2|4\n321112|丹徒区|3|9|321100|2|4\n321181|丹阳市|3|11|321100|2|4\n321182|扬中市|3|11|321100|2|4\n321183|句容市|3|11|321100|2|4\n321200|泰州市|2|4|320000|1|2\n321202|海陵区|3|9|321200|2|4\n321203|高港区|3|9|321200|2|4\n321204|姜堰区|3|9|321200|2|4\n321281|兴化市|3|11|321200|2|4\n321282|靖江市|3|11|321200|2|4\n321283|泰兴市|3|11|321200|2|4\n321300|宿迁市|2|4|320000|1|2\n321302|宿城区|3|9|321300|2|4\n321311|宿豫区|3|9|321300|2|4\n321322|沭阳县|3|10|321300|2|4\n321323|泗阳县|3|10|321300|2|4\n321324|泗洪县|3|10|321300|2|4\n330000|浙江省|1|0||0|0\n330100|杭州市|2|5|330000|1|1\n330102|上城区|3|9|330100|2|3\n330105|拱墅区|3|9|330100|2|3\n330106|西湖区|3|9|330100|2|3\n330108|滨江区|3|9|330100|2|3\n330109|萧山区|3|9|330100|2|3\n330110|余杭区|3|9|330100|2|3\n330111|富阳区|3|9|330100|2|3\n330112|临安区|3|9|330100|2|3\n330113|临平区|3|9|330100|2|3\n330114|钱塘区|3|9|330100|2|3\n330122|桐庐县|3|10|330100|2|4\n330127|淳安县|3|10|330100|2|4\n330182|建德市|3|11|330100|2|4\n330200|宁波市|2|5|330000|1|1\n330203|海曙区|3|9|330200|2|3\n330205|江北区|3|9|330200|2|3\n330206|北仑区|3|9|330200|2|3\n330211|镇海区|3|9|330200|2|3\n330212|鄞州区|3|9|330200|2|3\n330213|奉化区|3|9|330200|2|3\n330225|象山县|3|10|330200|2|4\n330226|宁海县|3|10|330200|2|4\n330281|余姚市|3|11|330200|2|4\n330282|慈溪市|3|11|330200|2|4\n330300|温州市|2|4|330000|1|2\n330302|鹿城区|3|9|330300|2|4\n330303|龙湾区|3|9|330300|2|4\n330304|瓯海区|3|9|330300|2|4\n330305|洞头区|3|9|330300|2|4\n330324|永嘉县|3|10|330300|2|4\n330326|平阳县|3|10|330300|2|4\n330327|苍南县|3|10|330300|2|4\n330328|文成县|3|10|330300|2|4\n330329|泰顺县|3|10|330300|2|4\n330381|瑞安市|3|11|330300|2|4\n330382|乐清市|3|11|330300|2|4\n330383|龙港市|3|11|330300|2|4\n330400|嘉兴市|2|4|330000|1|2\n330402|南湖区|3|9|330400|2|4\n330411|秀洲区|3|9|330400|2|4\n330421|嘉善县|3|10|330400|2|4\n330424|海盐县|3|10|330400|2|4\n330481|海宁市|3|11|330400|2|4\n330482|平湖市|3|11|330400|2|4\n330483|桐乡市|3|11|330400|2|4\n330500|湖州市|2|4|330000|1|2\n330502|吴兴区|3|9|330500|2|4\n330503|南浔区|3|9|330500|2|4\n330521|德清县|3|10|330500|2|4\n330522|长兴县|3|10|330500|2|4\n330523|安吉县|3|10|330500|2|4\n330600|绍兴市|2|4|330000|1|2\n330602|越城区|3|9|330600|2|4\n330603|柯桥区|3|9|330600|2|4\n330604|上虞区|3|9|330600|2|4\n330624|新昌县|3|10|330600|2|4\n330681|诸暨市|3|11|330600|2|4\n330683|嵊州市|3|11|330600|2|4\n330700|金华市|2|4|330000|1|2\n330702|婺城区|3|9|330700|2|4\n330703|金东区|3|9|330700|2|4\n330723|武义县|3|10|330700|2|4\n330726|浦江县|3|10|330700|2|4\n330727|磐安县|3|10|330700|2|4\n330781|兰溪市|3|11|330700|2|4\n330782|义乌市|3|11|330700|2|4\n330783|东阳市|3|11|330700|2|4\n330784|永康市|3|11|330700|2|4\n330800|衢州市|2|4|330000|1|2\n330802|柯城区|3|9|330800|2|4\n330803|衢江区|3|9|330800|2|4\n330822|常山县|3|10|330800|2|4\n330824|开化县|3|10|330800|2|4\n330825|龙游县|3|10|330800|2|4\n330881|江山市|3|11|330800|2|4\n330900|舟山市|2|4|330000|1|2\n330902|定海区|3|9|330900|2|4\n330903|普陀区|3|9|330900|2|4\n330921|岱山县|3|10|330900|2|4\n330922|嵊泗县|3|10|330900|2|4\n331000|台州市|2|4|330000|1|2\n331002|椒江区|3|9|331000|2|4\n331003|黄岩区|3|9|331000|2|4\n331004|路桥区|3|9|331000|2|4\n331022|三门县|3|10|331000|2|4\n331023|天台县|3|10|331000|2|4\n331024|仙居县|3|10|331000|2|4\n331081|温岭市|3|11|331000|2|4\n331082|临海市|3|11|331000|2|4\n331083|玉环市|3|11|331000|2|4\n331100|丽水市|2|4|330000|1|2\n331102|莲都区|3|9|331100|2|4\n331121|青田县|3|10|331100|2|4\n331122|缙云县|3|10|331100|2|4\n331123|遂昌县|3|10|331100|2|4\n331124|松阳县|3|10|331100|2|4\n331125|云和县|3|10|331100|2|4\n331126|庆元县|3|10|331100|2|4\n331127|景宁畲族自治县|3|12|331100|2|4\n331181|龙泉市|3|11|331100|2|4\n340000|安徽省|1|0||0|0\n340100|合肥市|2|4|340000|1|2\n340102|瑶海区|3|9|340100|2|4\n340103|庐阳区|3|9|340100|2|4\n340104|蜀山区|3|9|340100|2|4\n340111|包河区|3|9|340100|2|4\n340121|长丰县|3|10|340100|2|4\n340122|肥东县|3|10|340100|2|4\n340123|肥西县|3|10|340100|2|4\n340124|庐江县|3|10|340100|2|4\n340181|巢湖市|3|11|340100|2|4\n340200|芜湖市|2|4|340000|1|2\n340202|镜湖区|3|9|340200|2|4\n340207|鸠江区|3|9|340200|2|4\n340209|弋江区|3|9|340200|2|4\n340210|湾沚区|3|9|340200|2|4\n340212|繁昌区|3|9|340200|2|4\n340223|南陵县|3|10|340200|2|4\n340281|无为市|3|11|340200|2|4\n340300|蚌埠市|2|4|340000|1|2\n340302|龙子湖区|3|9|340300|2|4\n340303|蚌山区|3|9|340300|2|4\n340304|禹会区|3|9|340300|2|4\n340311|淮上区|3|9|340300|2|4\n340321|怀远县|3|10|340300|2|4\n340322|五河县|3|10|340300|2|4\n340323|固镇县|3|10|340300|2|4\n340400|淮南市|2|4|340000|1|2\n340402|大通区|3|9|340400|2|4\n340403|田家庵区|3|9|340400|2|4\n340404|谢家集区|3|9|340400|2|4\n340405|八公山区|3|9|340400|2|4\n340406|潘集区|3|9|340400|2|4\n340421|凤台县|3|10|340400|2|4\n340422|寿县|3|10|340400|2|4\n340500|马鞍山市|2|4|340000|1|2\n340503|花山区|3|9|340500|2|4\n340504|雨山区|3|9|340500|2|4\n340506|博望区|3|9|340500|2|4\n340521|当涂县|3|10|340500|2|4\n340522|含山县|3|10|340500|2|4\n340523|和县|3|10|340500|2|4\n340600|淮北市|2|4|340000|1|2\n340602|杜集区|3|9|340600|2|4\n340603|相山区|3|9|340600|2|4\n340604|烈山区|3|9|340600|2|4\n340621|濉溪县|3|10|340600|2|4\n340700|铜陵市|2|4|340000|1|2\n340705|铜官区|3|9|340700|2|4\n340706|义安区|3|9|340700|2|4\n340711|郊区|3|9|340700|2|4\n340722|枞阳县|3|10|340700|2|4\n340800|安庆市|2|4|340000|1|2\n340802|迎江区|3|9|340800|2|4\n340803|大观区|3|9|340800|2|4\n340811|宜秀区|3|9|340800|2|4\n340822|怀宁县|3|10|340800|2|4\n340825|太湖县|3|10|340800|2|4\n340826|宿松县|3|10|340800|2|4\n340827|望江县|3|10|340800|2|4\n340828|岳西县|3|10|340800|2|4\n340881|桐城市|3|11|340800|2|4\n340882|潜山市|3|11|340800|2|4\n341000|黄山市|2|4|340000|1|2\n341002|屯溪区|3|9|341000|2|4\n341003|黄山区|3|9|341000|2|4\n341004|徽州区|3|9|341000|2|4\n341021|歙县|3|10|341000|2|4\n341022|休宁县|3|10|341000|2|4\n341023|黟县|3|10|341000|2|4\n341024|祁门县|3|10|341000|2|4\n341100|滁州市|2|4|340000|1|2\n341102|琅琊区|3|9|341100|2|4\n341103|南谯区|3|9|341100|2|4\n341122|来安县|3|10|341100|2|4\n341124|全椒县|3|10|341100|2|4\n341125|定远县|3|10|341100|2|4\n341126|凤阳县|3|10|341100|2|4\n341181|天长市|3|11|341100|2|4\n341182|明光市|3|11|341100|2|4\n341200|阜阳市|2|4|340000|1|2\n341202|颍州区|3|9|341200|2|4\n341203|颍东区|3|9|341200|2|4\n341204|颍泉区|3|9|341200|2|4\n341221|临泉县|3|10|341200|2|4\n341222|太和县|3|10|341200|2|4\n341225|阜南县|3|10|341200|2|4\n341226|颍上县|3|10|341200|2|4\n341282|界首市|3|11|341200|2|4\n341300|宿州市|2|4|340000|1|2\n341302|埇桥区|3|9|341300|2|4\n341321|砀山县|3|10|341300|2|4\n341322|萧县|3|10|341300|2|4\n341323|灵璧县|3|10|341300|2|4\n341324|泗县|3|10|341300|2|4\n341500|六安市|2|4|340000|1|2\n341502|金安区|3|9|341500|2|4\n341503|裕安区|3|9|341500|2|4\n341504|叶集区|3|9|341500|2|4\n341522|霍邱县|3|10|341500|2|4\n341523|舒城县|3|10|341500|2|4\n341524|金寨县|3|10|341500|2|4\n341525|霍山县|3|10|341500|2|4\n341600|亳州市|2|4|340000|1|2\n341602|谯城区|3|9|341600|2|4\n341621|涡阳县|3|10|341600|2|4\n341622|蒙城县|3|10|341600|2|4\n341623|利辛县|3|10|341600|2|4\n341700|池州市|2|4|340000|1|2\n341702|贵池区|3|9|341700|2|4\n341721|东至县|3|10|341700|2|4\n341722|石台县|3|10|341700|2|4\n341723|青阳县|3|10|341700|2|4\n341800|宣城市|2|4|340000|1|2\n341802|宣州区|3|9|341800|2|4\n341821|郎溪县|3|10|341800|2|4\n341823|泾县|3|10|341800|2|4\n341824|绩溪县|3|10|341800|2|4\n341825|旌德县|3|10|341800|2|4\n341881|宁国市|3|11|341800|2|4\n341882|广德市|3|11|341800|2|4\n350000|福建省|1|0||0|0\n350100|福州市|2|4|350000|1|2\n350102|鼓楼区|3|9|350100|2|4\n350103|台江区|3|9|350100|2|4\n350104|仓山区|3|9|350100|2|4\n350105|马尾区|3|9|350100|2|4\n350111|晋安区|3|9|350100|2|4\n350112|长乐区|3|9|350100|2|4\n350121|闽侯县|3|10|350100|2|4\n350122|连江县|3|10|350100|2|4\n350123|罗源县|3|10|350100|2|4\n350124|闽清县|3|10|350100|2|4\n350125|永泰县|3|10|350100|2|4\n350128|平潭县|3|10|350100|2|4\n350181|福清市|3|11|350100|2|4\n350200|厦门市|2|5|350000|1|1\n350203|思明区|3|9|350200|2|3\n350205|海沧区|3|9|350200|2|3\n350206|湖里区|3|9|350200|2|3\n350211|集美区|3|9|350200|2|3\n350212|同安区|3|9|350200|2|3\n350213|翔安区|3|9|350200|2|3\n350300|莆田市|2|4|350000|1|2\n350302|城厢区|3|9|350300|2|4\n350303|涵江区|3|9|350300|2|4\n350304|荔城区|3|9|350300|2|4\n350305|秀屿区|3|9|350300|2|4\n350322|仙游县|3|10|350300|2|4\n350400|三明市|2|4|350000|1|2\n350404|三元区|3|9|350400|2|4\n350405|沙县区|3|9|350400|2|4\n350421|明溪县|3|10|350400|2|4\n350423|清流县|3|10|350400|2|4\n350424|宁化县|3|10|350400|2|4\n350425|大田县|3|10|350400|2|4\n350426|尤溪县|3|10|350400|2|4\n350428|将乐县|3|10|350400|2|4\n350429|泰宁县|3|10|350400|2|4\n350430|建宁县|3|10|350400|2|4\n350481|永安市|3|11|350400|2|4\n350500|泉州市|2|4|350000|1|2\n350502|鲤城区|3|9|350500|2|4\n350503|丰泽区|3|9|350500|2|4\n350504|洛江区|3|9|350500|2|4\n350505|泉港区|3|9|350500|2|4\n350521|惠安县|3|10|350500|2|4\n350524|安溪县|3|10|350500|2|4\n350525|永春县|3|10|350500|2|4\n350526|德化县|3|10|350500|2|4\n350527|金门县|3|10|350500|2|4\n350581|石狮市|3|11|350500|2|4\n350582|晋江市|3|11|350500|2|4\n350583|南安市|3|11|350500|2|4\n350600|漳州市|2|4|350000|1|2\n350602|芗城区|3|9|350600|2|4\n350603|龙文区|3|9|350600|2|4\n350604|龙海区|3|9|350600|2|4\n350605|长泰区|3|9|350600|2|4\n350622|云霄县|3|10|350600|2|4\n350623|漳浦县|3|10|350600|2|4\n350624|诏安县|3|10|350600|2|4\n350626|东山县|3|10|350600|2|4\n350627|南靖县|3|10|350600|2|4\n350628|平和县|3|10|350600|2|4\n350629|华安县|3|10|350600|2|4\n350700|南平市|2|4|350000|1|2\n350702|延平区|3|9|350700|2|4\n350703|建阳区|3|9|350700|2|4\n350721|顺昌县|3|10|350700|2|4\n350722|浦城县|3|10|350700|2|4\n350723|光泽县|3|10|350700|2|4\n350724|松溪县|3|10|350700|2|4\n350725|政和县|3|10|350700|2|4\n350781|邵武市|3|11|350700|2|4\n350782|武夷山市|3|11|350700|2|4\n350783|建瓯市|3|11|350700|2|4\n350800|龙岩市|2|4|350000|1|2\n350802|新罗区|3|9|350800|2|4\n350803|永定区|3|9|350800|2|4\n350821|长汀县|3|10|350800|2|4\n350823|上杭县|3|10|350800|2|4\n350824|武平县|3|10|350800|2|4\n350825|连城县|3|10|350800|2|4\n350881|漳平市|3|11|350800|2|4\n350900|宁德市|2|4|350000|1|2\n350902|蕉城区|3|9|350900|2|4\n350921|霞浦县|3|10|350900|2|4\n350922|古田县|3|10|350900|2|4\n350923|屏南县|3|10|350900|2|4\n350924|寿宁县|3|10|350900|2|4\n350925|周宁县|3|10|350900|2|4\n350926|柘荣县|3|10|350900|2|4\n350981|福安市|3|11|350900|2|4\n350982|福鼎市|3|11|350900|2|4\n360000|江西省|1|0||0|0\n360100|南昌市|2|4|360000|1|2\n360102|东湖区|3|9|360100|2|4\n360103|西湖区|3|9|360100|2|4\n360104|青云谱区|3|9|360100|2|4\n360111|青山湖区|3|9|360100|2|4\n360112|新建区|3|9|360100|2|4\n360113|红谷滩区|3|9|360100|2|4\n360121|南昌县|3|10|360100|2|4\n360123|安义县|3|10|360100|2|4\n360124|进贤县|3|10|360100|2|4\n360200|景德镇市|2|4|360000|1|2\n360202|昌江区|3|9|360200|2|4\n360203|珠山区|3|9|360200|2|4\n360222|浮梁县|3|10|360200|2|4\n360281|乐平市|3|11|360200|2|4\n360300|萍乡市|2|4|360000|1|2\n360302|安源区|3|9|360300|2|4\n360313|湘东区|3|9|360300|2|4\n360321|莲花县|3|10|360300|2|4\n360322|上栗县|3|10|360300|2|4\n360323|芦溪县|3|10|360300|2|4\n360400|九江市|2|4|360000|1|2\n360402|濂溪区|3|9|360400|2|4\n360403|浔阳区|3|9|360400|2|4\n360404|柴桑区|3|9|360400|2|4\n360423|武宁县|3|10|360400|2|4\n360424|修水县|3|10|360400|2|4\n360425|永修县|3|10|360400|2|4\n360426|德安县|3|10|360400|2|4\n360428|都昌县|3|10|360400|2|4\n360429|湖口县|3|10|360400|2|4\n360430|彭泽县|3|10|360400|2|4\n360481|瑞昌市|3|11|360400|2|4\n360482|共青城市|3|11|360400|2|4\n360483|庐山市|3|11|360400|2|4\n360500|新余市|2|4|360000|1|2\n360502|渝水区|3|9|360500|2|4\n360521|分宜县|3|10|360500|2|4\n360600|鹰潭市|2|4|360000|1|2\n360602|月湖区|3|9|360600|2|4\n360603|余江区|3|9|360600|2|4\n360681|贵溪市|3|11|360600|2|4\n360700|赣州市|2|4|360000|1|2\n360702|章贡区|3|9|360700|2|4\n360703|南康区|3|9|360700|2|4\n360704|赣县区|3|9|360700|2|4\n360722|信丰县|3|10|360700|2|4\n360723|大余县|3|10|360700|2|4\n360724|上犹县|3|10|360700|2|4\n360725|崇义县|3|10|360700|2|4\n360726|安远县|3|10|360700|2|4\n360728|定南县|3|10|360700|2|4\n360729|全南县|3|10|360700|2|4\n360730|宁都县|3|10|360700|2|4\n360731|于都县|3|10|360700|2|4\n360732|兴国县|3|10|360700|2|4\n360733|会昌县|3|10|360700|2|4\n360734|寻乌县|3|10|360700|2|4\n360735|石城县|3|10|360700|2|4\n360781|瑞金市|3|11|360700|2|4\n360783|龙南市|3|11|360700|2|4\n360800|吉安市|2|4|360000|1|2\n360802|吉州区|3|9|360800|2|4\n360803|青原区|3|9|360800|2|4\n360821|吉安县|3|10|360800|2|4\n360822|吉水县|3|10|360800|2|4\n360823|峡江县|3|10|360800|2|4\n360824|新干县|3|10|360800|2|4\n360825|永丰县|3|10|360800|2|4\n360826|泰和县|3|10|360800|2|4\n360827|遂川县|3|10|360800|2|4\n360828|万安县|3|10|360800|2|4\n360829|安福县|3|10|360800|2|4\n360830|永新县|3|10|360800|2|4\n360881|井冈山市|3|11|360800|2|4\n360900|宜春市|2|4|360000|1|2\n360902|袁州区|3|9|360900|2|4\n360921|奉新县|3|10|360900|2|4\n360922|万载县|3|10|360900|2|4\n360923|上高县|3|10|360900|2|4\n360924|宜丰县|3|10|360900|2|4\n360925|靖安县|3|10|360900|2|4\n360926|铜鼓县|3|10|360900|2|4\n360981|丰城市|3|11|360900|2|4\n360982|樟树市|3|11|360900|2|4\n360983|高安市|3|11|360900|2|4\n361000|抚州市|2|4|360000|1|2\n361002|临川区|3|9|361000|2|4\n361003|东乡区|3|9|361000|2|4\n361021|南城县|3|10|361000|2|4\n361022|黎川县|3|10|361000|2|4\n361023|南丰县|3|10|361000|2|4\n361024|崇仁县|3|10|361000|2|4\n361025|乐安县|3|10|361000|2|4\n361026|宜黄县|3|10|361000|2|4\n361027|金溪县|3|10|361000|2|4\n361028|资溪县|3|10|361000|2|4\n361030|广昌县|3|10|361000|2|4\n361100|上饶市|2|4|360000|1|2\n361102|信州区|3|9|361100|2|4\n361103|广丰区|3|9|361100|2|4\n361104|广信区|3|9|361100|2|4\n361123|玉山县|3|10|361100|2|4\n361124|铅山县|3|10|361100|2|4\n361125|横峰县|3|10|361100|2|4\n361126|弋阳县|3|10|361100|2|4\n361127|余干县|3|10|361100|2|4\n361128|鄱阳县|3|10|361100|2|4\n361129|万年县|3|10|361100|2|4\n361130|婺源县|3|10|361100|2|4\n361181|德兴市|3|11|361100|2|4\n370000|山东省|1|0||0|0\n370100|济南市|2|5|370000|1|1\n370102|历下区|3|9|370100|2|3\n370103|市中区|3|9|370100|2|3\n370104|槐荫区|3|9|370100|2|3\n370105|天桥区|3|9|370100|2|3\n370112|历城区|3|9|370100|2|3\n370113|长清区|3|9|370100|2|3\n370114|章丘区|3|9|370100|2|3\n370115|济阳区|3|9|370100|2|3\n370116|莱芜区|3|9|370100|2|3\n370117|钢城区|3|9|370100|2|3\n370124|平阴县|3|10|370100|2|4\n370126|商河县|3|10|370100|2|4\n370200|青岛市|2|5|370000|1|1\n370202|市南区|3|9|370200|2|3\n370203|市北区|3|9|370200|2|3\n370211|黄岛区|3|9|370200|2|3\n370212|崂山区|3|9|370200|2|3\n370213|李沧区|3|9|370200|2|3\n370214|城阳区|3|9|370200|2|3\n370215|即墨区|3|9|370200|2|3\n370281|胶州市|3|11|370200|2|4\n370283|平度市|3|11|370200|2|4\n370285|莱西市|3|11|370200|2|4\n370300|淄博市|2|4|370000|1|2\n370302|淄川区|3|9|370300|2|4\n370303|张店区|3|9|370300|2|4\n370304|博山区|3|9|370300|2|4\n370305|临淄区|3|9|370300|2|4\n370306|周村区|3|9|370300|2|4\n370321|桓台县|3|10|370300|2|4\n370322|高青县|3|10|370300|2|4\n370323|沂源县|3|10|370300|2|4\n370400|枣庄市|2|4|370000|1|2\n370402|市中区|3|9|370400|2|4\n370403|薛城区|3|9|370400|2|4\n370404|峄城区|3|9|370400|2|4\n370405|台儿庄区|3|9|370400|2|4\n370406|山亭区|3|9|370400|2|4\n370481|滕州市|3|11|370400|2|4\n370500|东营市|2|4|370000|1|2\n370502|东营区|3|9|370500|2|4\n370503|河口区|3|9|370500|2|4\n370505|垦利区|3|9|370500|2|4\n370522|利津县|3|10|370500|2|4\n370523|广饶县|3|10|370500|2|4\n370600|烟台市|2|4|370000|1|2\n370602|芝罘区|3|9|370600|2|4\n370611|福山区|3|9|370600|2|4\n370612|牟平区|3|9|370600|2|4\n370613|莱山区|3|9|370600|2|4\n370614|蓬莱区|3|9|370600|2|4\n370681|龙口市|3|11|370600|2|4\n370682|莱阳市|3|11|370600|2|4\n370683|莱州市|3|11|370600|2|4\n370685|招远市|3|11|370600|2|4\n370686|栖霞市|3|11|370600|2|4\n370687|海阳市|3|11|370600|2|4\n370700|潍坊市|2|4|370000|1|2\n370702|潍城区|3|9|370700|2|4\n370703|寒亭区|3|9|370700|2|4\n370704|坊子区|3|9|370700|2|4\n370705|奎文区|3|9|370700|2|4\n370724|临朐县|3|10|370700|2|4\n370725|昌乐县|3|10|370700|2|4\n370781|青州市|3|11|370700|2|4\n370782|诸城市|3|11|370700|2|4\n370783|寿光市|3|11|370700|2|4\n370784|安丘市|3|11|370700|2|4\n370785|高密市|3|11|370700|2|4\n370786|昌邑市|3|11|370700|2|4\n370800|济宁市|2|4|370000|1|2\n370811|任城区|3|9|370800|2|4\n370812|兖州区|3|9|370800|2|4\n370826|微山县|3|10|370800|2|4\n370827|鱼台县|3|10|370800|2|4\n370828|金乡县|3|10|370800|2|4\n370829|嘉祥县|3|10|370800|2|4\n370830|汶上县|3|10|370800|2|4\n370831|泗水县|3|10|370800|2|4\n370832|梁山县|3|10|370800|2|4\n370881|曲阜市|3|11|370800|2|4\n370883|邹城市|3|11|370800|2|4\n370900|泰安市|2|4|370000|1|2\n370902|泰山区|3|9|370900|2|4\n370911|岱岳区|3|9|370900|2|4\n370921|宁阳县|3|10|370900|2|4\n370923|东平县|3|10|370900|2|4\n370982|新泰市|3|11|370900|2|4\n370983|肥城市|3|11|370900|2|4\n371000|威海市|2|4|370000|1|2\n371002|环翠区|3|9|371000|2|4\n371003|文登区|3|9|371000|2|4\n371082|荣成市|3|11|371000|2|4\n371083|乳山市|3|11|371000|2|4\n371100|日照市|2|4|370000|1|2\n371102|东港区|3|9|371100|2|4\n371103|岚山区|3|9|371100|2|4\n371121|五莲县|3|10|371100|2|4\n371122|莒县|3|10|371100|2|4\n371300|临沂市|2|4|370000|1|2\n371302|兰山区|3|9|371300|2|4\n371311|罗庄区|3|9|371300|2|4\n371312|河东区|3|9|371300|2|4\n371321|沂南县|3|10|371300|2|4\n371322|郯城县|3|10|371300|2|4\n371323|沂水县|3|10|371300|2|4\n371324|兰陵县|3|10|371300|2|4\n371325|费县|3|10|371300|2|4\n371326|平邑县|3|10|371300|2|4\n371327|莒南县|3|10|371300|2|4\n371328|蒙阴县|3|10|371300|2|4\n371329|临沭县|3|10|371300|2|4\n371400|德州市|2|4|370000|1|2\n371402|德城区|3|9|371400|2|4\n371403|陵城区|3|9|371400|2|4\n371422|宁津县|3|10|371400|2|4\n371423|庆云县|3|10|371400|2|4\n371424|临邑县|3|10|371400|2|4\n371425|齐河县|3|10|371400|2|4\n371426|平原县|3|10|371400|2|4\n371427|夏津县|3|10|371400|2|4\n371428|武城县|3|10|371400|2|4\n371481|乐陵市|3|11|371400|2|4\n371482|禹城市|3|11|371400|2|4\n371500|聊城市|2|4|370000|1|2\n371502|东昌府区|3|9|371500|2|4\n371503|茌平区|3|9|371500|2|4\n371521|阳谷县|3|10|371500|2|4\n371522|莘县|3|10|371500|2|4\n371524|东阿县|3|10|371500|2|4\n371525|冠县|3|10|371500|2|4\n371526|高唐县|3|10|371500|2|4\n371581|临清市|3|11|371500|2|4\n371600|滨州市|2|4|370000|1|2\n371602|滨城区|3|9|371600|2|4\n371603|沾化区|3|9|371600|2|4\n371621|惠民县|3|10|371600|2|4\n371622|阳信县|3|10|371600|2|4\n371623|无棣县|3|10|371600|2|4\n371625|博兴县|3|10|371600|2|4\n371681|邹平市|3|11|371600|2|4\n371700|菏泽市|2|4|370000|1|2\n371702|牡丹区|3|9|371700|2|4\n371703|定陶区|3|9|371700|2|4\n371721|曹县|3|10|371700|2|4\n371722|单县|3|10|371700|2|4\n371723|成武县|3|10|371700|2|4\n371724|巨野县|3|10|371700|2|4\n371725|郓城县|3|10|371700|2|4\n371726|鄄城县|3|10|371700|2|4\n371728|东明县|3|10|371700|2|4\n410000|河南省|1|0||0|0\n410100|郑州市|2|4|410000|1|2\n410102|中原区|3|9|410100|2|4\n410103|二七区|3|9|410100|2|4\n410104|管城回族区|3|9|410100|2|4\n410105|金水区|3|9|410100|2|4\n410106|上街区|3|9|410100|2|4\n410108|惠济区|3|9|410100|2|4\n410122|中牟县|3|10|410100|2|4\n410181|巩义市|3|11|410100|2|4\n410182|荥阳市|3|11|410100|2|4\n410183|新密市|3|11|410100|2|4\n410184|新郑市|3|11|410100|2|4\n410185|登封市|3|11|410100|2|4\n410200|开封市|2|4|410000|1|2\n410202|龙亭区|3|9|410200|2|4\n410203|顺河回族区|3|9|410200|2|4\n410204|鼓楼区|3|9|410200|2|4\n410205|禹王台区|3|9|410200|2|4\n410212|祥符区|3|9|410200|2|4\n410221|杞县|3|10|410200|2|4\n410222|通许县|3|10|410200|2|4\n410223|尉氏县|3|10|410200|2|4\n410225|兰考县|3|10|410200|2|4\n410300|洛阳市|2|4|410000|1|2\n410302|老城区|3|9|410300|2|4\n410303|西工区|3|9|410300|2|4\n410304|瀍河回族区|3|9|410300|2|4\n410305|涧西区|3|9|410300|2|4\n410307|偃师区|3|9|410300|2|4\n410308|孟津区|3|9|410300|2|4\n410311|洛龙区|3|9|410300|2|4\n410323|新安县|3|10|410300|2|4\n410324|栾川县|3|10|410300|2|4\n410325|嵩县|3|10|410300|2|4\n410326|汝阳县|3|10|410300|2|4\n410327|宜阳县|3|10|410300|2|4\n410328|洛宁县|3|10|410300|2|4\n410329|伊川县|3|10|410300|2|4\n410400|平顶山市|2|4|410000|1|2\n410402|新华区|3|9|410400|2|4\n410403|卫东区|3|9|410400|2|4\n410404|石龙区|3|9|410400|2|4\n410411|湛河区|3|9|410400|2|4\n410421|宝丰县|3|10|410400|2|4\n410422|叶县|3|10|410400|2|4\n410423|鲁山县|3|10|410400|2|4\n410425|郏县|3|10|410400|2|4\n410481|舞钢市|3|11|410400|2|4\n410482|汝州市|3|11|410400|2|4\n410500|安阳市|2|4|410000|1|2\n410502|文峰区|3|9|410500|2|4\n410503|北关区|3|9|410500|2|4\n410505|殷都区|3|9|410500|2|4\n410506|龙安区|3|9|410500|2|4\n410522|安阳县|3|10|410500|2|4\n410523|汤阴县|3|10|410500|2|4\n410526|滑县|3|10|410500|2|4\n410527|内黄县|3|10|410500|2|4\n410581|林州市|3|11|410500|2|4\n410600|鹤壁市|2|4|410000|1|2\n410602|鹤山区|3|9|410600|2|4\n410603|山城区|3|9|410600|2|4\n410611|淇滨区|3|9|410600|2|4\n410621|浚县|3|10|410600|2|4\n410622|淇县|3|10|410600|2|4\n410700|新乡市|2|4|410000|1|2\n410702|红旗区|3|9|410700|2|4\n410703|卫滨区|3|9|410700|2|4\n410704|凤泉区|3|9|410700|2|4\n410711|牧野区|3|9|410700|2|4\n410721|新乡县|3|10|410700|2|4\n410724|获嘉县|3|10|410700|2|4\n410725|原阳县|3|10|410700|2|4\n410726|延津县|3|10|410700|2|4\n410727|封丘县|3|10|410700|2|4\n410781|卫辉市|3|11|410700|2|4\n410782|辉县市|3|11|410700|2|4\n410783|长垣市|3|11|410700|2|4\n410800|焦作市|2|4|410000|1|2\n410802|解放区|3|9|410800|2|4\n410803|中站区|3|9|410800|2|4\n410804|马村区|3|9|410800|2|4\n410811|山阳区|3|9|410800|2|4\n410821|修武县|3|10|410800|2|4\n410822|博爱县|3|10|410800|2|4\n410823|武陟县|3|10|410800|2|4\n410825|温县|3|10|410800|2|4\n410882|沁阳市|3|11|410800|2|4\n410883|孟州市|3|11|410800|2|4\n410900|濮阳市|2|4|410000|1|2\n410902|华龙区|3|9|410900|2|4\n410922|清丰县|3|10|410900|2|4\n410923|南乐县|3|10|410900|2|4\n410926|范县|3|10|410900|2|4\n410927|台前县|3|10|410900|2|4\n410928|濮阳县|3|10|410900|2|4\n411000|许昌市|2|4|410000|1|2\n411002|魏都区|3|9|411000|2|4\n411003|建安区|3|9|411000|2|4\n411024|鄢陵县|3|10|411000|2|4\n411025|襄城县|3|10|411000|2|4\n411081|禹州市|3|11|411000|2|4\n411082|长葛市|3|11|411000|2|4\n411100|漯河市|2|4|410000|1|2\n411102|源汇区|3|9|411100|2|4\n411103|郾城区|3|9|411100|2|4\n411104|召陵区|3|9|411100|2|4\n411121|舞阳县|3|10|411100|2|4\n411122|临颍县|3|10|411100|2|4\n411200|三门峡市|2|4|410000|1|2\n411202|湖滨区|3|9|411200|2|4\n411203|陕州区|3|9|411200|2|4\n411221|渑池县|3|10|411200|2|4\n411224|卢氏县|3|10|411200|2|4\n411281|义马市|3|11|411200|2|4\n411282|灵宝市|3|11|411200|2|4\n411300|南阳市|2|4|410000|1|2\n411302|宛城区|3|9|411300|2|4\n411303|卧龙区|3|9|411300|2|4\n411321|南召县|3|10|411300|2|4\n411322|方城县|3|10|411300|2|4\n411323|西峡县|3|10|411300|2|4\n411324|镇平县|3|10|411300|2|4\n411325|内乡县|3|10|411300|2|4\n411326|淅川县|3|10|411300|2|4\n411327|社旗县|3|10|411300|2|4\n411328|唐河县|3|10|411300|2|4\n411329|新野县|3|10|411300|2|4\n411330|桐柏县|3|10|411300|2|4\n411381|邓州市|3|11|411300|2|4\n411400|商丘市|2|4|410000|1|2\n411402|梁园区|3|9|411400|2|4\n411403|睢阳区|3|9|411400|2|4\n411421|民权县|3|10|411400|2|4\n411422|睢县|3|10|411400|2|4\n411423|宁陵县|3|10|411400|2|4\n411424|柘城县|3|10|411400|2|4\n411425|虞城县|3|10|411400|2|4\n411426|夏邑县|3|10|411400|2|4\n411481|永城市|3|11|411400|2|4\n411500|信阳市|2|4|410000|1|2\n411502|浉河区|3|9|411500|2|4\n411503|平桥区|3|9|411500|2|4\n411521|罗山县|3|10|411500|2|4\n411522|光山县|3|10|411500|2|4\n411523|新县|3|10|411500|2|4\n411524|商城县|3|10|411500|2|4\n411525|固始县|3|10|411500|2|4\n411526|潢川县|3|10|411500|2|4\n411527|淮滨县|3|10|411500|2|4\n411528|息县|3|10|411500|2|4\n411600|周口市|2|4|410000|1|2\n411602|川汇区|3|9|411600|2|4\n411603|淮阳区|3|9|411600|2|4\n411621|扶沟县|3|10|411600|2|4\n411622|西华县|3|10|411600|2|4\n411623|商水县|3|10|411600|2|4\n411624|沈丘县|3|10|411600|2|4\n411625|郸城县|3|10|411600|2|4\n411627|太康县|3|10|411600|2|4\n411628|鹿邑县|3|10|411600|2|4\n411681|项城市|3|11|411600|2|4\n411700|驻马店市|2|4|410000|1|2\n411702|驿城区|3|9|411700|2|4\n411721|西平县|3|10|411700|2|4\n411722|上蔡县|3|10|411700|2|4\n411723|平舆县|3|10|411700|2|4\n411724|正阳县|3|10|411700|2|4\n411725|确山县|3|10|411700|2|4\n411726|泌阳县|3|10|411700|2|4\n411727|汝南县|3|10|411700|2|4\n411728|遂平县|3|10|411700|2|4\n411729|新蔡县|3|10|411700|2|4\n419001|济源市|3|11|410000|2|4\n420000|湖北省|1|0||0|0\n420100|武汉市|2|5|420000|1|1\n420102|江岸区|3|9|420100|2|3\n420103|江汉区|3|9|420100|2|3\n420104|硚口区|3|9|420100|2|3\n420105|汉阳区|3|9|420100|2|3\n420106|武昌区|3|9|420100|2|3\n420107|青山区|3|9|420100|2|3\n420111|洪山区|3|9|420100|2|3\n420112|东西湖区|3|9|420100|2|3\n420113|汉南区|3|9|420100|2|3\n420114|蔡甸区|3|9|420100|2|3\n420115|江夏区|3|9|420100|2|3\n420116|黄陂区|3|9|420100|2|3\n420117|新洲区|3|9|420100|2|3\n420200|黄石市|2|4|420000|1|2\n420202|黄石港区|3|9|420200|2|4\n420203|西塞山区|3|9|420200|2|4\n420204|下陆区|3|9|420200|2|4\n420205|铁山区|3|9|420200|2|4\n420222|阳新县|3|10|420200|2|4\n420281|大冶市|3|11|420200|2|4\n420300|十堰市|2|4|420000|1|2\n420302|茅箭区|3|9|420300|2|4\n420303|张湾区|3|9|420300|2|4\n420304|郧阳区|3|9|420300|2|4\n420322|郧西县|3|10|420300|2|4\n420323|竹山县|3|10|420300|2|4\n420324|竹溪县|3|10|420300|2|4\n420325|房县|3|10|420300|2|4\n420381|丹江口市|3|11|420300|2|4\n420500|宜昌市|2|4|420000|1|2\n420502|西陵区|3|9|420500|2|4\n420503|伍家岗区|3|9|420500|2|4\n420504|点军区|3|9|420500|2|4\n420505|猇亭区|3|9|420500|2|4\n420506|夷陵区|3|9|420500|2|4\n420525|远安县|3|10|420500|2|4\n420526|兴山县|3|10|420500|2|4\n420527|秭归县|3|10|420500|2|4\n420528|长阳土家族自治县|3|12|420500|2|4\n420529|五峰土家族自治县|3|12|420500|2|4\n420581|宜都市|3|11|420500|2|4\n420582|当阳市|3|11|420500|2|4\n420583|枝江市|3|11|420500|2|4\n420600|襄阳市|2|4|420000|1|2\n420602|襄城区|3|9|420600|2|4\n420606|樊城区|3|9|420600|2|4\n420607|襄州区|3|9|420600|2|4\n420624|南漳县|3|10|420600|2|4\n420625|谷城县|3|10|420600|2|4\n420626|保康县|3|10|420600|2|4\n420682|老河口市|3|11|420600|2|4\n420683|枣阳市|3|11|420600|2|4\n420684|宜城市|3|11|420600|2|4\n420700|鄂州市|2|4|420000|1|2\n420702|梁子湖区|3|9|420700|2|4\n420703|华容区|3|9|420700|2|4\n420704|鄂城区|3|9|420700|2|4\n420800|荆门市|2|4|420000|1|2\n420802|东宝区|3|9|420800|2|4\n420804|掇刀区|3|9|420800|2|4\n420822|沙洋县|3|10|420800|2|4\n420881|钟祥市|3|11|420800|2|4\n420882|京山市|3|11|420800|2|4\n420900|孝感市|2|4|420000|1|2\n420902|孝南区|3|9|420900|2|4\n420921|孝昌县|3|10|420900|2|4\n420922|大悟县|3|10|420900|2|4\n420923|云梦县|3|10|420900|2|4\n420981|应城市|3|11|420900|2|4\n420982|安陆市|3|11|420900|2|4\n420984|汉川市|3|11|420900|2|4\n421000|荆州市|2|4|420000|1|2\n421002|沙市区|3|9|421000|2|4\n421003|荆州区|3|9|421000|2|4\n421022|公安县|3|10|421000|2|4\n421024|江陵县|3|10|421000|2|4\n421081|石首市|3|11|421000|2|4\n421083|洪湖市|3|11|421000|2|4\n421087|松滋市|3|11|421000|2|4\n421088|监利市|3|11|421000|2|4\n421100|黄冈市|2|4|420000|1|2\n421102|黄州区|3|9|421100|2|4\n421121|团风县|3|10|421100|2|4\n421122|红安县|3|10|421100|2|4\n421123|罗田县|3|10|421100|2|4\n421124|英山县|3|10|421100|2|4\n421125|浠水县|3|10|421100|2|4\n421126|蕲春县|3|10|421100|2|4\n421127|黄梅县|3|10|421100|2|4\n421181|麻城市|3|11|421100|2|4\n421182|武穴市|3|11|421100|2|4\n421200|咸宁市|2|4|420000|1|2\n421202|咸安区|3|9|421200|2|4\n421221|嘉鱼县|3|10|421200|2|4\n421222|通城县|3|10|421200|2|4\n421223|崇阳县|3|10|421200|2|4\n421224|通山县|3|10|421200|2|4\n421281|赤壁市|3|11|421200|2|4\n421300|随州市|2|4|420000|1|2\n421303|曾都区|3|9|421300|2|4\n421321|随县|3|10|421300|2|4\n421381|广水市|3|11|421300|2|4\n422800|恩施土家族苗族自治州|2|6|420000|1|2\n422801|恩施市|3|11|422800|2|4\n422802|利川市|3|11|422800|2|4\n422822|建始县|3|10|422800|2|4\n422823|巴东县|3|10|422800|2|4\n422825|宣恩县|3|10|422800|2|4\n422826|咸丰县|3|10|422800|2|4\n422827|来凤县|3|10|422800|2|4\n422828|鹤峰县|3|10|422800|2|4\n429004|仙桃市|3|11|420000|2|4\n429005|潜江市|3|11|420000|2|4\n429006|天门市|3|11|420000|2|4\n429021|神农架林区|3|15|420000|2|4\n430000|湖南省|1|0||0|0\n430100|长沙市|2|4|430000|1|2\n430102|芙蓉区|3|9|430100|2|4\n430103|天心区|3|9|430100|2|4\n430104|岳麓区|3|9|430100|2|4\n430105|开福区|3|9|430100|2|4\n430111|雨花区|3|9|430100|2|4\n430112|望城区|3|9|430100|2|4\n430121|长沙县|3|10|430100|2|4\n430181|浏阳市|3|11|430100|2|4\n430182|宁乡市|3|11|430100|2|4\n430200|株洲市|2|4|430000|1|2\n430202|荷塘区|3|9|430200|2|4\n430203|芦淞区|3|9|430200|2|4\n430204|石峰区|3|9|430200|2|4\n430211|天元区|3|9|430200|2|4\n430212|渌口区|3|9|430200|2|4\n430223|攸县|3|10|430200|2|4\n430224|茶陵县|3|10|430200|2|4\n430225|炎陵县|3|10|430200|2|4\n430281|醴陵市|3|11|430200|2|4\n430300|湘潭市|2|4|430000|1|2\n430302|雨湖区|3|9|430300|2|4\n430304|岳塘区|3|9|430300|2|4\n430321|湘潭县|3|10|430300|2|4\n430381|湘乡市|3|11|430300|2|4\n430382|韶山市|3|11|430300|2|4\n430400|衡阳市|2|4|430000|1|2\n430405|珠晖区|3|9|430400|2|4\n430406|雁峰区|3|9|430400|2|4\n430407|石鼓区|3|9|430400|2|4\n430408|蒸湘区|3|9|430400|2|4\n430412|南岳区|3|9|430400|2|4\n430421|衡阳县|3|10|430400|2|4\n430422|衡南县|3|10|430400|2|4\n430423|衡山县|3|10|430400|2|4\n430424|衡东县|3|10|430400|2|4\n430426|祁东县|3|10|430400|2|4\n430481|耒阳市|3|11|430400|2|4\n430482|常宁市|3|11|430400|2|4\n430500|邵阳市|2|4|430000|1|2\n430502|双清区|3|9|430500|2|4\n430503|大祥区|3|9|430500|2|4\n430511|北塔区|3|9|430500|2|4\n430522|新邵县|3|10|430500|2|4\n430523|邵阳县|3|10|430500|2|4\n430524|隆回县|3|10|430500|2|4\n430525|洞口县|3|10|430500|2|4\n430527|绥宁县|3|10|430500|2|4\n430528|新宁县|3|10|430500|2|4\n430529|城步苗族自治县|3|12|430500|2|4\n430581|武冈市|3|11|430500|2|4\n430582|邵东市|3|11|430500|2|4\n430600|岳阳市|2|4|430000|1|2\n430602|岳阳楼区|3|9|430600|2|4\n430603|云溪区|3|9|430600|2|4\n430611|君山区|3|9|430600|2|4\n430621|岳阳县|3|10|430600|2|4\n430623|华容县|3|10|430600|2|4\n430624|湘阴县|3|10|430600|2|4\n430626|平江县|3|10|430600|2|4\n430681|汨罗市|3|11|430600|2|4\n430682|临湘市|3|11|430600|2|4\n430700|常德市|2|4|430000|1|2\n430702|武陵区|3|9|430700|2|4\n430703|鼎城区|3|9|430700|2|4\n430721|安乡县|3|10|430700|2|4\n430722|汉寿县|3|10|430700|2|4\n430723|澧县|3|10|430700|2|4\n430724|临澧县|3|10|430700|2|4\n430725|桃源县|3|10|430700|2|4\n430726|石门县|3|10|430700|2|4\n430781|津市市|3|11|430700|2|4\n430800|张家界市|2|4|430000|1|2\n430802|永定区|3|9|430800|2|4\n430811|武陵源区|3|9|430800|2|4\n430821|慈利县|3|10|430800|2|4\n430822|桑植县|3|10|430800|2|4\n430900|益阳市|2|4|430000|1|2\n430902|资阳区|3|9|430900|2|4\n430903|赫山区|3|9|430900|2|4\n430921|南县|3|10|430900|2|4\n430922|桃江县|3|10|430900|2|4\n430923|安化县|3|10|430900|2|4\n430981|沅江市|3|11|430900|2|4\n431000|郴州市|2|4|430000|1|2\n431002|北湖区|3|9|431000|2|4\n431003|苏仙区|3|9|431000|2|4\n431021|桂阳县|3|10|431000|2|4\n431022|宜章县|3|10|431000|2|4\n431023|永兴县|3|10|431000|2|4\n431024|嘉禾县|3|10|431000|2|4\n431025|临武县|3|10|431000|2|4\n431026|汝城县|3|10|431000|2|4\n431027|桂东县|3|10|431000|2|4\n431028|安仁县|3|10|431000|2|4\n431081|资兴市|3|11|431000|2|4\n431100|永州市|2|4|430000|1|2\n431102|零陵区|3|9|431100|2|4\n431103|冷水滩区|3|9|431100|2|4\n431122|东安县|3|10|431100|2|4\n431123|双牌县|3|10|431100|2|4\n431124|道县|3|10|431100|2|4\n431125|江永县|3|10|431100|2|4\n431126|宁远县|3|10|431100|2|4\n431127|蓝山县|3|10|431100|2|4\n431128|新田县|3|10|431100|2|4\n431129|江华瑶族自治县|3|12|431100|2|4\n431181|祁阳市|3|11|431100|2|4\n431200|怀化市|2|4|430000|1|2\n431202|鹤城区|3|9|431200|2|4\n431221|中方县|3|10|431200|2|4\n431222|沅陵县|3|10|431200|2|4\n431223|辰溪县|3|10|431200|2|4\n431224|溆浦县|3|10|431200|2|4\n431225|会同县|3|10|431200|2|4\n431226|麻阳苗族自治县|3|12|431200|2|4\n431227|新晃侗族自治县|3|12|431200|2|4\n431228|芷江侗族自治县|3|12|431200|2|4\n431229|靖州苗族侗族自治县|3|12|431200|2|4\n431230|通道侗族自治县|3|12|431200|2|4\n431281|洪江市|3|11|431200|2|4\n431300|娄底市|2|4|430000|1|2\n431302|娄星区|3|9|431300|2|4\n431321|双峰县|3|10|431300|2|4\n431322|新化县|3|10|431300|2|4\n431381|冷水江市|3|11|431300|2|4\n431382|涟源市|3|11|431300|2|4\n433100|湘西土家族苗族自治州|2|6|430000|1|2\n433101|吉首市|3|11|433100|2|4\n433122|泸溪县|3|10|433100|2|4\n433123|凤凰县|3|10|433100|2|4\n433124|花垣县|3|10|433100|2|4\n433125|保靖县|3|10|433100|2|4\n433126|古丈县|3|10|433100|2|4\n433127|永顺县|3|10|433100|2|4\n433130|龙山县|3|10|433100|2|4\n440000|广东省|1|0||0|0\n440100|广州市|2|5|440000|1|1\n440103|荔湾区|3|9|440100|2|3\n440104|越秀区|3|9|440100|2|3\n440105|海珠区|3|9|440100|2|3\n440106|天河区|3|9|440100|2|3\n440111|白云区|3|9|440100|2|3\n440112|黄埔区|3|9|440100|2|3\n440113|番禺区|3|9|440100|2|3\n440114|花都区|3|9|440100|2|3\n440115|南沙区|3|9|440100|2|3\n440117|从化区|3|9|440100|2|3\n440118|增城区|3|9|440100|2|3\n440200|韶关市|2|4|440000|1|2\n440203|武江区|3|9|440200|2|4\n440204|浈江区|3|9|440200|2|4\n440205|曲江区|3|9|440200|2|4\n440222|始兴县|3|10|440200|2|4\n440224|仁化县|3|10|440200|2|4\n440229|翁源县|3|10|440200|2|4\n440232|乳源瑶族自治县|3|12|440200|2|4\n440233|新丰县|3|10|440200|2|4\n440281|乐昌市|3|11|440200|2|4\n440282|南雄市|3|11|440200|2|4\n440300|深圳市|2|5|440000|1|1\n440303|罗湖区|3|9|440300|2|3\n440304|福田区|3|9|440300|2|3\n440305|南山区|3|9|440300|2|3\n440306|宝安区|3|9|440300|2|3\n440307|龙岗区|3|9|440300|2|3\n440308|盐田区|3|9|440300|2|3\n440309|龙华区|3|9|440300|2|3\n440310|坪山区|3|9|440300|2|3\n440311|光明区|3|9|440300|2|3\n440400|珠海市|2|4|440000|1|2\n440402|香洲区|3|9|440400|2|4\n440403|斗门区|3|9|440400|2|4\n440404|金湾区|3|9|440400|2|4\n440500|汕头市|2|4|440000|1|2\n440507|龙湖区|3|9|440500|2|4\n440511|金平区|3|9|440500|2|4\n440512|濠江区|3|9|440500|2|4\n440513|潮阳区|3|9|440500|2|4\n440514|潮南区|3|9|440500|2|4\n440515|澄海区|3|9|440500|2|4\n440523|南澳县|3|10|440500|2|4\n440600|佛山市|2|4|440000|1|2\n440604|禅城区|3|9|440600|2|4\n440605|南海区|3|9|440600|2|4\n440606|顺德区|3|9|440600|2|4\n440607|三水区|3|9|440600|2|4\n440608|高明区|3|9|440600|2|4\n440700|江门市|2|4|440000|1|2\n440703|蓬江区|3|9|440700|2|4\n440704|江海区|3|9|440700|2|4\n440705|新会区|3|9|440700|2|4\n440781|台山市|3|11|440700|2|4\n440783|开平市|3|11|440700|2|4\n440784|鹤山市|3|11|440700|2|4\n440785|恩平市|3|11|440700|2|4\n440800|湛江市|2|4|440000|1|2\n440802|赤坎区|3|9|440800|2|4\n440803|霞山区|3|9|440800|2|4\n440804|坡头区|3|9|440800|2|4\n440811|麻章区|3|9|440800|2|4\n440823|遂溪县|3|10|440800|2|4\n440825|徐闻县|3|10|440800|2|4\n440881|廉江市|3|11|440800|2|4\n440882|雷州市|3|11|440800|2|4\n440883|吴川市|3|11|440800|2|4\n440900|茂名市|2|4|440000|1|2\n440902|茂南区|3|9|440900|2|4\n440904|电白区|3|9|440900|2|4\n440981|高州市|3|11|440900|2|4\n440982|化州市|3|11|440900|2|4\n440983|信宜市|3|11|440900|2|4\n441200|肇庆市|2|4|440000|1|2\n441202|端州区|3|9|441200|2|4\n441203|鼎湖区|3|9|441200|2|4\n441204|高要区|3|9|441200|2|4\n441223|广宁县|3|10|441200|2|4\n441224|怀集县|3|10|441200|2|4\n441225|封开县|3|10|441200|2|4\n441226|德庆县|3|10|441200|2|4\n441284|四会市|3|11|441200|2|4\n441300|惠州市|2|4|440000|1|2\n441302|惠城区|3|9|441300|2|4\n441303|惠阳区|3|9|441300|2|4\n441322|博罗县|3|10|441300|2|4\n441323|惠东县|3|10|441300|2|4\n441324|龙门县|3|10|441300|2|4\n441400|梅州市|2|4|440000|1|2\n441402|梅江区|3|9|441400|2|4\n441403|梅县区|3|9|441400|2|4\n441422|大埔县|3|10|441400|2|4\n441423|丰顺县|3|10|441400|2|4\n441424|五华县|3|10|441400|2|4\n441426|平远县|3|10|441400|2|4\n441427|蕉岭县|3|10|441400|2|4\n441481|兴宁市|3|11|441400|2|4\n441500|汕尾市|2|4|440000|1|2\n441502|城区|3|9|441500|2|4\n441521|海丰县|3|10|441500|2|4\n441523|陆河县|3|10|441500|2|4\n441581|陆丰市|3|11|441500|2|4\n441600|河源市|2|4|440000|1|2\n441602|源城区|3|9|441600|2|4\n441621|紫金县|3|10|441600|2|4\n441622|龙川县|3|10|441600|2|4\n441623|连平县|3|10|441600|2|4\n441624|和平县|3|10|441600|2|4\n441625|东源县|3|10|441600|2|4\n441700|阳江市|2|4|440000|1|2\n441702|江城区|3|9|441700|2|4\n441704|阳东区|3|9|441700|2|4\n441721|阳西县|3|10|441700|2|4\n441781|阳春市|3|11|441700|2|4\n441800|清远市|2|4|440000|1|2\n441802|清城区|3|9|441800|2|4\n441803|清新区|3|9|441800|2|4\n441821|佛冈县|3|10|441800|2|4\n441823|阳山县|3|10|441800|2|4\n441825|连山壮族瑶族自治县|3|12|441800|2|4\n441826|连南瑶族自治县|3|12|441800|2|4\n441881|英德市|3|11|441800|2|4\n441882|连州市|3|11|441800|2|4\n441900|东莞市|2|4|440000|1|2\n442000|中山市|2|4|440000|1|2\n445100|潮州市|2|4|440000|1|2\n445102|湘桥区|3|9|445100|2|4\n445103|潮安区|3|9|445100|2|4\n445122|饶平县|3|10|445100|2|4\n445200|揭阳市|2|4|440000|1|2\n445202|榕城区|3|9|445200|2|4\n445203|揭东区|3|9|445200|2|4\n445222|揭西县|3|10|445200|2|4\n445224|惠来县|3|10|445200|2|4\n445281|普宁市|3|11|445200|2|4\n445300|云浮市|2|4|440000|1|2\n445302|云城区|3|9|445300|2|4\n445303|云安区|3|9|445300|2|4\n445321|新兴县|3|10|445300|2|4\n445322|郁南县|3|10|445300|2|4\n445381|罗定市|3|11|445300|2|4\n450000|广西壮族自治区|1|1||0|0\n450100|南宁市|2|4|450000|1|2\n450102|兴宁区|3|9|450100|2|4\n450103|青秀区|3|9|450100|2|4\n450105|江南区|3|9|450100|2|4\n450107|西乡塘区|3|9|450100|2|4\n450108|良庆区|3|9|450100|2|4\n450109|邕宁区|3|9|450100|2|4\n450110|武鸣区|3|9|450100|2|4\n450123|隆安县|3|10|450100|2|4\n450124|马山县|3|10|450100|2|4\n450125|上林县|3|10|450100|2|4\n450126|宾阳县|3|10|450100|2|4\n450181|横州市|3|11|450100|2|4\n450200|柳州市|2|4|450000|1|2\n450202|城中区|3|9|450200|2|4\n450203|鱼峰区|3|9|450200|2|4\n450204|柳南区|3|9|450200|2|4\n450205|柳北区|3|9|450200|2|4\n450206|柳江区|3|9|450200|2|4\n450222|柳城县|3|10|450200|2|4\n450223|鹿寨县|3|10|450200|2|4\n450224|融安县|3|10|450200|2|4\n450225|融水苗族自治县|3|12|450200|2|4\n450226|三江侗族自治县|3|12|450200|2|4\n450300|桂林市|2|4|450000|1|2\n450302|秀峰区|3|9|450300|2|4\n450303|叠彩区|3|9|450300|2|4\n450304|象山区|3|9|450300|2|4\n450305|七星区|3|9|450300|2|4\n450311|雁山区|3|9|450300|2|4\n450312|临桂区|3|9|450300|2|4\n450321|阳朔县|3|10|450300|2|4\n450323|灵川县|3|10|450300|2|4\n450324|全州县|3|10|450300|2|4\n450325|兴安县|3|10|450300|2|4\n450326|永福县|3|10|450300|2|4\n450327|灌阳县|3|10|450300|2|4\n450328|龙胜各族自治县|3|12|450300|2|4\n450329|资源县|3|10|450300|2|4\n450330|平乐县|3|10|450300|2|4\n450332|恭城瑶族自治县|3|12|450300|2|4\n450381|荔浦市|3|11|450300|2|4\n450400|梧州市|2|4|450000|1|2\n450403|万秀区|3|9|450400|2|4\n450405|长洲区|3|9|450400|2|4\n450406|龙圩区|3|9|450400|2|4\n450421|苍梧县|3|10|450400|2|4\n450422|藤县|3|10|450400|2|4\n450423|蒙山县|3|10|450400|2|4\n450481|岑溪市|3|11|450400|2|4\n450500|北海市|2|4|450000|1|2\n450502|海城区|3|9|450500|2|4\n450503|银海区|3|9|450500|2|4\n450512|铁山港区|3|9|450500|2|4\n450521|合浦县|3|10|450500|2|4\n450600|防城港市|2|4|450000|1|2\n450602|港口区|3|9|450600|2|4\n450603|防城区|3|9|450600|2|4\n450621|上思县|3|10|450600|2|4\n450681|东兴市|3|11|450600|2|4\n450700|钦州市|2|4|450000|1|2\n450702|钦南区|3|9|450700|2|4\n450703|钦北区|3|9|450700|2|4\n450721|灵山县|3|10|450700|2|4\n450722|浦北县|3|10|450700|2|4\n450800|贵港市|2|4|450000|1|2\n450802|港北区|3|9|450800|2|4\n450803|港南区|3|9|450800|2|4\n450804|覃塘区|3|9|450800|2|4\n450821|平南县|3|10|450800|2|4\n450881|桂平市|3|11|450800|2|4\n450900|玉林市|2|4|450000|1|2\n450902|玉州区|3|9|450900|2|4\n450903|福绵区|3|9|450900|2|4\n450921|容县|3|10|450900|2|4\n450922|陆川县|3|10|450900|2|4\n450923|博白县|3|10|450900|2|4\n450924|兴业县|3|10|450900|2|4\n450981|北流市|3|11|450900|2|4\n451000|百色市|2|4|450000|1|2\n451002|右江区|3|9|451000|2|4\n451003|田阳区|3|9|451000|2|4\n451022|田东县|3|10|451000|2|4\n451024|德保县|3|10|451000|2|4\n451026|那坡县|3|10|451000|2|4\n451027|凌云县|3|10|451000|2|4\n451028|乐业县|3|10|451000|2|4\n451029|田林县|3|10|451000|2|4\n451030|西林县|3|10|451000|2|4\n451031|隆林各族自治县|3|12|451000|2|4\n451081|靖西市|3|11|451000|2|4\n451082|平果市|3|11|451000|2|4\n451100|贺州市|2|4|450000|1|2\n451102|八步区|3|9|451100|2|4\n451103|平桂区|3|9|451100|2|4\n451121|昭平县|3|10|451100|2|4\n451122|钟山县|3|10|451100|2|4\n451123|富川瑶族自治县|3|12|451100|2|4\n451200|河池市|2|4|450000|1|2\n451202|金城江区|3|9|451200|2|4\n451203|宜州区|3|9|451200|2|4\n451221|南丹县|3|10|451200|2|4\n451222|天峨县|3|10|451200|2|4\n451223|凤山县|3|10|451200|2|4\n451224|东兰县|3|10|451200|2|4\n451225|罗城仫佬族自治县|3|12|451200|2|4\n451226|环江毛南族自治县|3|12|451200|2|4\n451227|巴马瑶族自治县|3|12|451200|2|4\n451228|都安瑶族自治县|3|12|451200|2|4\n451229|大化瑶族自治县|3|12|451200|2|4\n451300|来宾市|2|4|450000|1|2\n451302|兴宾区|3|9|451300|2|4\n451321|忻城县|3|10|451300|2|4\n451322|象州县|3|10|451300|2|4\n451323|武宣县|3|10|451300|2|4\n451324|金秀瑶族自治县|3|12|451300|2|4\n451381|合山市|3|11|451300|2|4\n451400|崇左市|2|4|450000|1|2\n451402|江州区|3|9|451400|2|4\n451421|扶绥县|3|10|451400|2|4\n451422|宁明县|3|10|451400|2|4\n451423|龙州县|3|10|451400|2|4\n451424|大新县|3|10|451400|2|4\n451425|天等县|3|10|451400|2|4\n451481|凭祥市|3|11|451400|2|4\n460000|海南省|1|0||0|0\n460100|海口市|2|4|460000|1|2\n460105|秀英区|3|9|460100|2|4\n460106|龙华区|3|9|460100|2|4\n460107|琼山区|3|9|460100|2|4\n460108|美兰区|3|9|460100|2|4\n460200|三亚市|2|4|460000|1|2\n460202|海棠区|3|9|460200|2|4\n460203|吉阳区|3|9|460200|2|4\n460204|天涯区|3|9|460200|2|4\n460205|崖州区|3|9|460200|2|4\n460300|三沙市|2|4|460000|1|2\n460302|西沙区|3|9|460300|2|4\n460303|南沙区|3|9|460300|2|4\n460400|儋州市|2|4|460000|1|2\n469001|五指山市|3|11|460000|2|4\n469002|琼海市|3|11|460000|2|4\n469005|文昌市|3|11|460000|2|4\n469006|万宁市|3|11|460000|2|4\n469007|东方市|3|11|460000|2|4\n469021|定安县|3|10|460000|2|4\n469022|屯昌县|3|10|460000|2|4\n469023|澄迈县|3|10|460000|2|4\n469024|临高县|3|10|460000|2|4\n469025|白沙黎族自治县|3|12|460000|2|4\n469026|昌江黎族自治县|3|12|460000|2|4\n469027|乐东黎族自治县|3|12|460000|2|4\n469028|陵水黎族自治县|3|12|460000|2|4\n469029|保亭黎族苗族自治县|3|12|460000|2|4\n469030|琼中黎族苗族自治县|3|12|460000|2|4\n500000|重庆市|1|2||0|0\n500101|万州区|3|9|500000|1|2\n500102|涪陵区|3|9|500000|1|2\n500103|渝中区|3|9|500000|1|2\n500104|大渡口区|3|9|500000|1|2\n500105|江北区|3|9|500000|1|2\n500106|沙坪坝区|3|9|500000|1|2\n500107|九龙坡区|3|9|500000|1|2\n500108|南岸区|3|9|500000|1|2\n500109|北碚区|3|9|500000|1|2\n500110|綦江区|3|9|500000|1|2\n500111|大足区|3|9|500000|1|2\n500112|渝北区|3|9|500000|1|2\n500113|巴南区|3|9|500000|1|2\n500114|黔江区|3|9|500000|1|2\n500115|长寿区|3|9|500000|1|2\n500116|江津区|3|9|500000|1|2\n500117|合川区|3|9|500000|1|2\n500118|永川区|3|9|500000|1|2\n500119|南川区|3|9|500000|1|2\n500120|璧山区|3|9|500000|1|2\n500151|铜梁区|3|9|500000|1|2\n500152|潼南区|3|9|500000|1|2\n500153|荣昌区|3|9|500000|1|2\n500154|开州区|3|9|500000|1|2\n500155|梁平区|3|9|500000|1|2\n500156|武隆区|3|9|500000|1|2\n500229|城口县|3|10|500000|2|4\n500230|丰都县|3|10|500000|2|4\n500231|垫江县|3|10|500000|2|4\n500233|忠县|3|10|500000|2|4\n500235|云阳县|3|10|500000|2|4\n500236|奉节县|3|10|500000|2|4\n500237|巫山县|3|10|500000|2|4\n500238|巫溪县|3|10|500000|2|4\n500240|石柱土家族自治县|3|12|500000|2|4\n500241|秀山土家族苗族自治县|3|12|500000|2|4\n500242|酉阳土家族苗族自治县|3|12|500000|2|4\n500243|彭水苗族土家族自治县|3|12|500000|2|4\n510000|四川省|1|0||0|0\n510100|成都市|2|5|510000|1|1\n510104|锦江区|3|9|510100|2|3\n510105|青羊区|3|9|510100|2|3\n510106|金牛区|3|9|510100|2|3\n510107|武侯区|3|9|510100|2|3\n510108|成华区|3|9|510100|2|3\n510112|龙泉驿区|3|9|510100|2|3\n510113|青白江区|3|9|510100|2|3\n510114|新都区|3|9|510100|2|3\n510115|温江区|3|9|510100|2|3\n510116|双流区|3|9|510100|2|3\n510117|郫都区|3|9|510100|2|3\n510118|新津区|3|9|510100|2|3\n510121|金堂县|3|10|510100|2|4\n510129|大邑县|3|10|510100|2|4\n510131|蒲江县|3|10|510100|2|4\n510181|都江堰市|3|11|510100|2|4\n510182|彭州市|3|11|510100|2|4\n510183|邛崃市|3|11|510100|2|4\n510184|崇州市|3|11|510100|2|4\n510185|简阳市|3|11|510100|2|4\n510300|自贡市|2|4|510000|1|2\n510302|自流井区|3|9|510300|2|4\n510303|贡井区|3|9|510300|2|4\n510304|大安区|3|9|510300|2|4\n510311|沿滩区|3|9|510300|2|4\n510321|荣县|3|10|510300|2|4\n510322|富顺县|3|10|510300|2|4\n510400|攀枝花市|2|4|510000|1|2\n510402|东区|3|9|510400|2|4\n510403|西区|3|9|510400|2|4\n510411|仁和区|3|9|510400|2|4\n510421|米易县|3|10|510400|2|4\n510422|盐边县|3|10|510400|2|4\n510500|泸州市|2|4|510000|1|2\n510502|江阳区|3|9|510500|2|4\n510503|纳溪区|3|9|510500|2|4\n510504|龙马潭区|3|9|510500|2|4\n510521|泸县|3|10|510500|2|4\n510522|合江县|3|10|510500|2|4\n510524|叙永县|3|10|510500|2|4\n510525|古蔺县|3|10|510500|2|4\n510600|德阳市|2|4|510000|1|2\n510603|旌阳区|3|9|510600|2|4\n510604|罗江区|3|9|510600|2|4\n510623|中江县|3|10|510600|2|4\n510681|广汉市|3|11|510600|2|4\n510682|什邡市|3|11|510600|2|4\n510683|绵竹市|3|11|510600|2|4\n510700|绵阳市|2|4|510000|1|2\n510703|涪城区|3|9|510700|2|4\n510704|游仙区|3|9|510700|2|4\n510705|安州区|3|9|510700|2|4\n510722|三台县|3|10|510700|2|4\n510723|盐亭县|3|10|510700|2|4\n510725|梓潼县|3|10|510700|2|4\n510726|北川羌族自治县|3|12|510700|2|4\n510727|平武县|3|10|510700|2|4\n510781|江油市|3|11|510700|2|4\n510800|广元市|2|4|510000|1|2\n510802|利州区|3|9|510800|2|4\n510811|昭化区|3|9|510800|2|4\n510812|朝天区|3|9|510800|2|4\n510821|旺苍县|3|10|510800|2|4\n510822|青川县|3|10|510800|2|4\n510823|剑阁县|3|10|510800|2|4\n510824|苍溪县|3|10|510800|2|4\n510900|遂宁市|2|4|510000|1|2\n510903|船山区|3|9|510900|2|4\n510904|安居区|3|9|510900|2|4\n510921|蓬溪县|3|10|510900|2|4\n510923|大英县|3|10|510900|2|4\n510981|射洪市|3|11|510900|2|4\n511000|内江市|2|4|510000|1|2\n511002|市中区|3|9|511000|2|4\n511011|东兴区|3|9|511000|2|4\n511024|威远县|3|10|511000|2|4\n511025|资中县|3|10|511000|2|4\n511083|隆昌市|3|11|511000|2|4\n511100|乐山市|2|4|510000|1|2\n511102|市中区|3|9|511100|2|4\n511111|沙湾区|3|9|511100|2|4\n511112|五通桥区|3|9|511100|2|4\n511113|金口河区|3|9|511100|2|4\n511123|犍为县|3|10|511100|2|4\n511124|井研县|3|10|511100|2|4\n511126|夹江县|3|10|511100|2|4\n511129|沐川县|3|10|511100|2|4\n511132|峨边彝族自治县|3|12|511100|2|4\n511133|马边彝族自治县|3|12|511100|2|4\n511181|峨眉山市|3|11|511100|2|4\n511300|南充市|2|4|510000|1|2\n511302|顺庆区|3|9|511300|2|4\n511303|高坪区|3|9|511300|2|4\n511304|嘉陵区|3|9|511300|2|4\n511321|南部县|3|10|511300|2|4\n511322|营山县|3|10|511300|2|4\n511323|蓬安县|3|10|511300|2|4\n511324|仪陇县|3|10|511300|2|4\n511325|西充县|3|10|511300|2|4\n511381|阆中市|3|11|511300|2|4\n511400|眉山市|2|4|510000|1|2\n511402|东坡区|3|9|511400|2|4\n511403|彭山区|3|9|511400|2|4\n511421|仁寿县|3|10|511400|2|4\n511423|洪雅县|3|10|511400|2|4\n511424|丹棱县|3|10|511400|2|4\n511425|青神县|3|10|511400|2|4\n511500|宜宾市|2|4|510000|1|2\n511502|翠屏区|3|9|511500|2|4\n511503|南溪区|3|9|511500|2|4\n511504|叙州区|3|9|511500|2|4\n511523|江安县|3|10|511500|2|4\n511524|长宁县|3|10|511500|2|4\n511525|高县|3|10|511500|2|4\n511526|珙县|3|10|511500|2|4\n511527|筠连县|3|10|511500|2|4\n511528|兴文县|3|10|511500|2|4\n511529|屏山县|3|10|511500|2|4\n511600|广安市|2|4|510000|1|2\n511602|广安区|3|9|511600|2|4\n511603|前锋区|3|9|511600|2|4\n511621|岳池县|3|10|511600|2|4\n511622|武胜县|3|10|511600|2|4\n511623|邻水县|3|10|511600|2|4\n511681|华蓥市|3|11|511600|2|4\n511700|达州市|2|4|510000|1|2\n511702|通川区|3|9|511700|2|4\n511703|达川区|3|9|511700|2|4\n511722|宣汉县|3|10|511700|2|4\n511723|开江县|3|10|511700|2|4\n511724|大竹县|3|10|511700|2|4\n511725|渠县|3|10|511700|2|4\n511781|万源市|3|11|511700|2|4\n511800|雅安市|2|4|510000|1|2\n511802|雨城区|3|9|511800|2|4\n511803|名山区|3|9|511800|2|4\n511822|荥经县|3|10|511800|2|4\n511823|汉源县|3|10|511800|2|4\n511824|石棉县|3|10|511800|2|4\n511825|天全县|3|10|511800|2|4\n511826|芦山县|3|10|511800|2|4\n511827|宝兴县|3|10|511800|2|4\n511900|巴中市|2|4|510000|1|2\n511902|巴州区|3|9|511900|2|4\n511903|恩阳区|3|9|511900|2|4\n511921|通江县|3|10|511900|2|4\n511922|南江县|3|10|511900|2|4\n511923|平昌县|3|10|511900|2|4\n512000|资阳市|2|4|510000|1|2\n512002|雁江区|3|9|512000|2|4\n512021|安岳县|3|10|512000|2|4\n512022|乐至县|3|10|512000|2|4\n513200|阿坝藏族羌族自治州|2|6|510000|1|2\n513201|马尔康市|3|11|513200|2|4\n513221|汶川县|3|10|513200|2|4\n513222|理县|3|10|513200|2|4\n513223|茂县|3|10|513200|2|4\n513224|松潘县|3|10|513200|2|4\n513225|九寨沟县|3|10|513200|2|4\n513226|金川县|3|10|513200|2|4\n513227|小金县|3|10|513200|2|4\n513228|黑水县|3|10|513200|2|4\n513230|壤塘县|3|10|513200|2|4\n513231|阿坝县|3|10|513200|2|4\n513232|若尔盖县|3|10|513200|2|4\n513233|红原县|3|10|513200|2|4\n513300|甘孜藏族自治州|2|6|510000|1|2\n513301|康定市|3|11|513300|2|4\n513322|泸定县|3|10|513300|2|4\n513323|丹巴县|3|10|513300|2|4\n513324|九龙县|3|10|513300|2|4\n513325|雅江县|3|10|513300|2|4\n513326|道孚县|3|10|513300|2|4\n513327|炉霍县|3|10|513300|2|4\n513328|甘孜县|3|10|513300|2|4\n513329|新龙县|3|10|513300|2|4\n513330|德格县|3|10|513300|2|4\n513331|白玉县|3|10|513300|2|4\n513332|石渠县|3|10|513300|2|4\n513333|色达县|3|10|513300|2|4\n513334|理塘县|3|10|513300|2|4\n513335|巴塘县|3|10|513300|2|4\n513336|乡城县|3|10|513300|2|4\n513337|稻城县|3|10|513300|2|4\n513338|得荣县|3|10|513300|2|4\n513400|凉山彝族自治州|2|6|510000|1|2\n513401|西昌市|3|11|513400|2|4\n513402|会理市|3|11|513400|2|4\n513422|木里藏族自治县|3|12|513400|2|4\n513423|盐源县|3|10|513400|2|4\n513424|德昌县|3|10|513400|2|4\n513426|会东县|3|10|513400|2|4\n513427|宁南县|3|10|513400|2|4\n513428|普格县|3|10|513400|2|4\n513429|布拖县|3|10|513400|2|4\n513430|金阳县|3|10|513400|2|4\n513431|昭觉县|3|10|513400|2|4\n513432|喜德县|3|10|513400|2|4\n513433|冕宁县|3|10|513400|2|4\n513434|越西县|3|10|513400|2|4\n513435|甘洛县|3|10|513400|2|4\n513436|美姑县|3|10|513400|2|4\n513437|雷波县|3|10|513400|2|4\n520000|贵州省|1|0||0|0\n520100|贵阳市|2|4|520000|1|2\n520102|南明区|3|9|520100|2|4\n520103|云岩区|3|9|520100|2|4\n520111|花溪区|3|9|520100|2|4\n520112|乌当区|3|9|520100|2|4\n520113|白云区|3|9|520100|2|4\n520115|观山湖区|3|9|520100|2|4\n520121|开阳县|3|10|520100|2|4\n520122|息烽县|3|10|520100|2|4\n520123|修文县|3|10|520100|2|4\n520181|清镇市|3|11|520100|2|4\n520200|六盘水市|2|4|520000|1|2\n520201|钟山区|3|9|520200|2|4\n520203|六枝特区|3|16|520200|2|4\n520204|水城区|3|9|520200|2|4\n520281|盘州市|3|11|520200|2|4\n520300|遵义市|2|4|520000|1|2\n520302|红花岗区|3|9|520300|2|4\n520303|汇川区|3|9|520300|2|4\n520304|播州区|3|9|520300|2|4\n520322|桐梓县|3|10|520300|2|4\n520323|绥阳县|3|10|520300|2|4\n520324|正安县|3|10|520300|2|4\n520325|道真仡佬族苗族自治县|3|12|520300|2|4\n520326|务川仡佬族苗族自治县|3|12|520300|2|4\n520327|凤冈县|3|10|520300|2|4\n520328|湄潭县|3|10|520300|2|4\n520329|余庆县|3|10|520300|2|4\n520330|习水县|3|10|520300|2|4\n520381|赤水市|3|11|520300|2|4\n520382|仁怀市|3|11|520300|2|4\n520400|安顺市|2|4|520000|1|2\n520402|西秀区|3|9|520400|2|4\n520403|平坝区|3|9|520400|2|4\n520422|普定县|3|10|520400|2|4\n520423|镇宁布依族苗族自治县|3|12|520400|2|4\n520424|关岭布依族苗族自治县|3|12|520400|2|4\n520425|紫云苗族布依族自治县|3|12|520400|2|4\n520500|毕节市|2|4|520000|1|2\n520502|七星关区|3|9|520500|2|4\n520521|大方县|3|10|520500|2|4\n520523|金沙县|3|10|520500|2|4\n520524|织金县|3|10|520500|2|4\n520525|纳雍县|3|10|520500|2|4\n520526|威宁彝族回族苗族自治县|3|12|520500|2|4\n520527|赫章县|3|10|520500|2|4\n520581|黔西市|3|11|520500|2|4\n520600|铜仁市|2|4|520000|1|2\n520602|碧江区|3|9|520600|2|4\n520603|万山区|3|9|520600|2|4\n520621|江口县|3|10|520600|2|4\n520622|玉屏侗族自治县|3|12|520600|2|4\n520623|石阡县|3|10|520600|2|4\n520624|思南县|3|10|520600|2|4\n520625|印江土家族苗族自治县|3|12|520600|2|4\n520626|德江县|3|10|520600|2|4\n520627|沿河土家族自治县|3|12|520600|2|4\n520628|松桃苗族自治县|3|12|520600|2|4\n522300|黔西南布依族苗族自治州|2|6|520000|1|2\n522301|兴义市|3|11|522300|2|4\n522302|兴仁市|3|11|522300|2|4\n522323|普安县|3|10|522300|2|4\n522324|晴隆县|3|10|522300|2|4\n522325|贞丰县|3|10|522300|2|4\n522326|望谟县|3|10|522300|2|4\n522327|册亨县|3|10|522300|2|4\n522328|安龙县|3|10|522300|2|4\n522600|黔东南苗族侗族自治州|2|6|520000|1|2\n522601|凯里市|3|11|522600|2|4\n522622|黄平县|3|10|522600|2|4\n522623|施秉县|3|10|522600|2|4\n522624|三穗县|3|10|522600|2|4\n522625|镇远县|3|10|522600|2|4\n522626|岑巩县|3|10|522600|2|4\n522627|天柱县|3|10|522600|2|4\n522628|锦屏县|3|10|522600|2|4\n522629|剑河县|3|10|522600|2|4\n522630|台江县|3|10|522600|2|4\n522631|黎平县|3|10|522600|2|4\n522632|榕江县|3|10|522600|2|4\n522633|从江县|3|10|522600|2|4\n522634|雷山县|3|10|522600|2|4\n522635|麻江县|3|10|522600|2|4\n522636|丹寨县|3|10|522600|2|4\n522700|黔南布依族苗族自治州|2|6|520000|1|2\n522701|都匀市|3|11|522700|2|4\n522702|福泉市|3|11|522700|2|4\n522722|荔波县|3|10|522700|2|4\n522723|贵定县|3|10|522700|2|4\n522725|瓮安县|3|10|522700|2|4\n522726|独山县|3|10|522700|2|4\n522727|平塘县|3|10|522700|2|4\n522728|罗甸县|3|10|522700|2|4\n522729|长顺县|3|10|522700|2|4\n522730|龙里县|3|10|522700|2|4\n522731|惠水县|3|10|522700|2|4\n522732|三都水族自治县|3|12|522700|2|4\n530000|云南省|1|0||0|0\n530100|昆明市|2|4|530000|1|2\n530102|五华区|3|9|530100|2|4\n530103|盘龙区|3|9|530100|2|4\n530111|官渡区|3|9|530100|2|4\n530112|西山区|3|9|530100|2|4\n530113|东川区|3|9|530100|2|4\n530114|呈贡区|3|9|530100|2|4\n530115|晋宁区|3|9|530100|2|4\n530124|富民县|3|10|530100|2|4\n530125|宜良县|3|10|530100|2|4\n530126|石林彝族自治县|3|12|530100|2|4\n530127|嵩明县|3|10|530100|2|4\n530128|禄劝彝族苗族自治县|3|12|530100|2|4\n530129|寻甸回族彝族自治县|3|12|530100|2|4\n530181|安宁市|3|11|530100|2|4\n530300|曲靖市|2|4|530000|1|2\n530302|麒麟区|3|9|530300|2|4\n530303|沾益区|3|9|530300|2|4\n530304|马龙区|3|9|530300|2|4\n530322|陆良县|3|10|530300|2|4\n530323|师宗县|3|10|530300|2|4\n530324|罗平县|3|10|530300|2|4\n530325|富源县|3|10|530300|2|4\n530326|会泽县|3|10|530300|2|4\n530381|宣威市|3|11|530300|2|4\n530400|玉溪市|2|4|530000|1|2\n530402|红塔区|3|9|530400|2|4\n530403|江川区|3|9|530400|2|4\n530423|通海县|3|10|530400|2|4\n530424|华宁县|3|10|530400|2|4\n530425|易门县|3|10|530400|2|4\n530426|峨山彝族自治县|3|12|530400|2|4\n530427|新平彝族傣族自治县|3|12|530400|2|4\n530428|元江哈尼族彝族傣族自治县|3|12|530400|2|4\n530481|澄江市|3|11|530400|2|4\n530500|保山市|2|4|530000|1|2\n530502|隆阳区|3|9|530500|2|4\n530521|施甸县|3|10|530500|2|4\n530523|龙陵县|3|10|530500|2|4\n530524|昌宁县|3|10|530500|2|4\n530581|腾冲市|3|11|530500|2|4\n530600|昭通市|2|4|530000|1|2\n530602|昭阳区|3|9|530600|2|4\n530621|鲁甸县|3|10|530600|2|4\n530622|巧家县|3|10|530600|2|4\n530623|盐津县|3|10|530600|2|4\n530624|大关县|3|10|530600|2|4\n530625|永善县|3|10|530600|2|4\n530626|绥江县|3|10|530600|2|4\n530627|镇雄县|3|10|530600|2|4\n530628|彝良县|3|10|530600|2|4\n530629|威信县|3|10|530600|2|4\n530681|水富市|3|11|530600|2|4\n530700|丽江市|2|4|530000|1|2\n530702|古城区|3|9|530700|2|4\n530721|玉龙纳西族自治县|3|12|530700|2|4\n530722|永胜县|3|10|530700|2|4\n530723|华坪县|3|10|530700|2|4\n530724|宁蒗彝族自治县|3|12|530700|2|4\n530800|普洱市|2|4|530000|1|2\n530802|思茅区|3|9|530800|2|4\n530821|宁洱哈尼族彝族自治县|3|12|530800|2|4\n530822|墨江哈尼族自治县|3|12|530800|2|4\n530823|景东彝族自治县|3|12|530800|2|4\n530824|景谷傣族彝族自治县|3|12|530800|2|4\n530825|镇沅彝族哈尼族拉祜族自治县|3|12|530800|2|4\n530826|江城哈尼族彝族自治县|3|12|530800|2|4\n530827|孟连傣族拉祜族佤族自治县|3|12|530800|2|4\n530828|澜沧拉祜族自治县|3|12|530800|2|4\n530829|西盟佤族自治县|3|12|530800|2|4\n530900|临沧市|2|4|530000|1|2\n530902|临翔区|3|9|530900|2|4\n530921|凤庆县|3|10|530900|2|4\n530922|云县|3|10|530900|2|4\n530923|永德县|3|10|530900|2|4\n530924|镇康县|3|10|530900|2|4\n530925|双江拉祜族佤族布朗族傣族自治县|3|12|530900|2|4\n530926|耿马傣族佤族自治县|3|12|530900|2|4\n530927|沧源佤族自治县|3|12|530900|2|4\n532300|楚雄彝族自治州|2|6|530000|1|2\n532301|楚雄市|3|11|532300|2|4\n532302|禄丰市|3|11|532300|2|4\n532322|双柏县|3|10|532300|2|4\n532323|牟定县|3|10|532300|2|4\n532324|南华县|3|10|532300|2|4\n532325|姚安县|3|10|532300|2|4\n532326|大姚县|3|10|532300|2|4\n532327|永仁县|3|10|532300|2|4\n532328|元谋县|3|10|532300|2|4\n532329|武定县|3|10|532300|2|4\n532500|红河哈尼族彝族自治州|2|6|530000|1|2\n532501|个旧市|3|11|532500|2|4\n532502|开远市|3|11|532500|2|4\n532503|蒙自市|3|11|532500|2|4\n532504|弥勒市|3|11|532500|2|4\n532523|屏边苗族自治县|3|12|532500|2|4\n532524|建水县|3|10|532500|2|4\n532525|石屏县|3|10|532500|2|4\n532527|泸西县|3|10|532500|2|4\n532528|元阳县|3|10|532500|2|4\n532529|红河县|3|10|532500|2|4\n532530|金平苗族瑶族傣族自治县|3|12|532500|2|4\n532531|绿春县|3|10|532500|2|4\n532532|河口瑶族自治县|3|12|532500|2|4\n532600|文山壮族苗族自治州|2|6|530000|1|2\n532601|文山市|3|11|532600|2|4\n532622|砚山县|3|10|532600|2|4\n532623|西畴县|3|10|532600|2|4\n532624|麻栗坡县|3|10|532600|2|4\n532625|马关县|3|10|532600|2|4\n532626|丘北县|3|10|532600|2|4\n532627|广南县|3|10|532600|2|4\n532628|富宁县|3|10|532600|2|4\n532800|西双版纳傣族自治州|2|6|530000|1|2\n532801|景洪市|3|11|532800|2|4\n532822|勐海县|3|10|532800|2|4\n532823|勐腊县|3|10|532800|2|4\n532900|大理白族自治州|2|6|530000|1|2\n532901|大理市|3|11|532900|2|4\n532922|漾濞彝族自治县|3|12|532900|2|4\n532923|祥云县|3|10|532900|2|4\n532924|宾川县|3|10|532900|2|4\n532925|弥渡县|3|10|532900|2|4\n532926|南涧彝族自治县|3|12|532900|2|4\n532927|巍山彝族回族自治县|3|12|532900|2|4\n532928|永平县|3|10|532900|2|4\n532929|云龙县|3|10|532900|2|4\n532930|洱源县|3|10|532900|2|4\n532931|剑川县|3|10|532900|2|4\n532932|鹤庆县|3|10|532900|2|4\n533100|德宏傣族景颇族自治州|2|6|530000|1|2\n533102|瑞丽市|3|11|533100|2|4\n533103|芒市|3|11|533100|2|4\n533122|梁河县|3|10|533100|2|4\n533123|盈江县|3|10|533100|2|4\n533124|陇川县|3|10|533100|2|4\n533300|怒江傈僳族自治州|2|6|530000|1|2\n533301|泸水市|3|11|533300|2|4\n533323|福贡县|3|10|533300|2|4\n533324|贡山独龙族怒族自治县|3|12|533300|2|4\n533325|兰坪白族普米族自治县|3|12|533300|2|4\n533400|迪庆藏族自治州|2|6|530000|1|2\n533401|香格里拉市|3|11|533400|2|4\n533422|德钦县|3|10|533400|2|4\n533423|维西傈僳族自治县|3|12|533400|2|4\n540000|西藏自治区|1|1||0|0\n540100|拉萨市|2|4|540000|1|2\n540102|城关区|3|9|540100|2|4\n540103|堆龙德庆区|3|9|540100|2|4\n540104|达孜区|3|9|540100|2|4\n540121|林周县|3|10|540100|2|4\n540122|当雄县|3|10|540100|2|4\n540123|尼木县|3|10|540100|2|4\n540124|曲水县|3|10|540100|2|4\n540127|墨竹工卡县|3|10|540100|2|4\n540200|日喀则市|2|4|540000|1|2\n540202|桑珠孜区|3|9|540200|2|4\n540221|南木林县|3|10|540200|2|4\n540222|江孜县|3|10|540200|2|4\n540223|定日县|3|10|540200|2|4\n540224|萨迦县|3|10|540200|2|4\n540225|拉孜县|3|10|540200|2|4\n540226|昂仁县|3|10|540200|2|4\n540227|谢通门县|3|10|540200|2|4\n540228|白朗县|3|10|540200|2|4\n540229|仁布县|3|10|540200|2|4\n540230|康马县|3|10|540200|2|4\n540231|定结县|3|10|540200|2|4\n540232|仲巴县|3|10|540200|2|4\n540233|亚东县|3|10|540200|2|4\n540234|吉隆县|3|10|540200|2|4\n540235|聂拉木县|3|10|540200|2|4\n540236|萨嘎县|3|10|540200|2|4\n540237|岗巴县|3|10|540200|2|4\n540300|昌都市|2|4|540000|1|2\n540302|卡若区|3|9|540300|2|4\n540321|江达县|3|10|540300|2|4\n540322|贡觉县|3|10|540300|2|4\n540323|类乌齐县|3|10|540300|2|4\n540324|丁青县|3|10|540300|2|4\n540325|察雅县|3|10|540300|2|4\n540326|八宿县|3|10|540300|2|4\n540327|左贡县|3|10|540300|2|4\n540328|芒康县|3|10|540300|2|4\n540329|洛隆县|3|10|540300|2|4\n540330|边坝县|3|10|540300|2|4\n540400|林芝市|2|4|540000|1|2\n540402|巴宜区|3|9|540400|2|4\n540421|工布江达县|3|10|540400|2|4\n540423|墨脱县|3|10|540400|2|4\n540424|波密县|3|10|540400|2|4\n540425|察隅县|3|10|540400|2|4\n540426|朗县|3|10|540400|2|4\n540481|米林市|3|11|540400|2|4\n540500|山南市|2|4|540000|1|2\n540502|乃东区|3|9|540500|2|4\n540521|扎囊县|3|10|540500|2|4\n540522|贡嘎县|3|10|540500|2|4\n540523|桑日县|3|10|540500|2|4\n540524|琼结县|3|10|540500|2|4\n540525|曲松县|3|10|540500|2|4\n540526|措美县|3|10|540500|2|4\n540527|洛扎县|3|10|540500|2|4\n540528|加查县|3|10|540500|2|4\n540529|隆子县|3|10|540500|2|4\n540531|浪卡子县|3|10|540500|2|4\n540581|错那市|3|11|540500|2|4\n540600|那曲市|2|4|540000|1|2\n540602|色尼区|3|9|540600|2|4\n540621|嘉黎县|3|10|540600|2|4\n540622|比如县|3|10|540600|2|4\n540623|聂荣县|3|10|540600|2|4\n540624|安多县|3|10|540600|2|4\n540625|申扎县|3|10|540600|2|4\n540626|索县|3|10|540600|2|4\n540627|班戈县|3|10|540600|2|4\n540628|巴青县|3|10|540600|2|4\n540629|尼玛县|3|10|540600|2|4\n540630|双湖县|3|10|540600|2|4\n542500|阿里地区|2|8|540000|1|2\n542521|普兰县|3|10|542500|2|4\n542522|札达县|3|10|542500|2|4\n542523|噶尔县|3|10|542500|2|4\n542524|日土县|3|10|542500|2|4\n542525|革吉县|3|10|542500|2|4\n542526|改则县|3|10|542500|2|4\n542527|措勤县|3|10|542500|2|4\n610000|陕西省|1|0||0|0\n610100|西安市|2|5|610000|1|1\n610102|新城区|3|9|610100|2|3\n610103|碑林区|3|9|610100|2|3\n610104|莲湖区|3|9|610100|2|3\n610111|灞桥区|3|9|610100|2|3\n610112|未央区|3|9|610100|2|3\n610113|雁塔区|3|9|610100|2|3\n610114|阎良区|3|9|610100|2|3\n610115|临潼区|3|9|610100|2|3\n610116|长安区|3|9|610100|2|3\n610117|高陵区|3|9|610100|2|3\n610118|鄠邑区|3|9|610100|2|3\n610122|蓝田县|3|10|610100|2|4\n610124|周至县|3|10|610100|2|4\n610200|铜川市|2|4|610000|1|2\n610202|王益区|3|9|610200|2|4\n610203|印台区|3|9|610200|2|4\n610204|耀州区|3|9|610200|2|4\n610222|宜君县|3|10|610200|2|4\n610300|宝鸡市|2|4|610000|1|2\n610302|渭滨区|3|9|610300|2|4\n610303|金台区|3|9|610300|2|4\n610304|陈仓区|3|9|610300|2|4\n610305|凤翔区|3|9|610300|2|4\n610323|岐山县|3|10|610300|2|4\n610324|扶风县|3|10|610300|2|4\n610326|眉县|3|10|610300|2|4\n610327|陇县|3|10|610300|2|4\n610328|千阳县|3|10|610300|2|4\n610329|麟游县|3|10|610300|2|4\n610330|凤县|3|10|610300|2|4\n610331|太白县|3|10|610300|2|4\n610400|咸阳市|2|4|610000|1|2\n610402|秦都区|3|9|610400|2|4\n610403|杨陵区|3|9|610400|2|4\n610404|渭城区|3|9|610400|2|4\n610422|三原县|3|10|610400|2|4\n610423|泾阳县|3|10|610400|2|4\n610424|乾县|3|10|610400|2|4\n610425|礼泉县|3|10|610400|2|4\n610426|永寿县|3|10|610400|2|4\n610428|长武县|3|10|610400|2|4\n610429|旬邑县|3|10|610400|2|4\n610430|淳化县|3|10|610400|2|4\n610431|武功县|3|10|610400|2|4\n610481|兴平市|3|11|610400|2|4\n610482|彬州市|3|11|610400|2|4\n610500|渭南市|2|4|610000|1|2\n610502|临渭区|3|9|610500|2|4\n610503|华州区|3|9|610500|2|4\n610522|潼关县|3|10|610500|2|4\n610523|大荔县|3|10|610500|2|4\n610524|合阳县|3|10|610500|2|4\n610525|澄城县|3|10|610500|2|4\n610526|蒲城县|3|10|610500|2|4\n610527|白水县|3|10|610500|2|4\n610528|富平县|3|10|610500|2|4\n610581|韩城市|3|11|610500|2|4\n610582|华阴市|3|11|610500|2|4\n610600|延安市|2|4|610000|1|2\n610602|宝塔区|3|9|610600|2|4\n610603|安塞区|3|9|610600|2|4\n610621|延长县|3|10|610600|2|4\n610622|延川县|3|10|610600|2|4\n610625|志丹县|3|10|610600|2|4\n610626|吴起县|3|10|610600|2|4\n610627|甘泉县|3|10|610600|2|4\n610628|富县|3|10|610600|2|4\n610629|洛川县|3|10|610600|2|4\n610630|宜川县|3|10|610600|2|4\n610631|黄龙县|3|10|610600|2|4\n610632|黄陵县|3|10|610600|2|4\n610681|子长市|3|11|610600|2|4\n610700|汉中市|2|4|610000|1|2\n610702|汉台区|3|9|610700|2|4\n610703|南郑区|3|9|610700|2|4\n610722|城固县|3|10|610700|2|4\n610723|洋县|3|10|610700|2|4\n610724|西乡县|3|10|610700|2|4\n610725|勉县|3|10|610700|2|4\n610726|宁强县|3|10|610700|2|4\n610727|略阳县|3|10|610700|2|4\n610728|镇巴县|3|10|610700|2|4\n610729|留坝县|3|10|610700|2|4\n610730|佛坪县|3|10|610700|2|4\n610800|榆林市|2|4|610000|1|2\n610802|榆阳区|3|9|610800|2|4\n610803|横山区|3|9|610800|2|4\n610822|府谷县|3|10|610800|2|4\n610824|靖边县|3|10|610800|2|4\n610825|定边县|3|10|610800|2|4\n610826|绥德县|3|10|610800|2|4\n610827|米脂县|3|10|610800|2|4\n610828|佳县|3|10|610800|2|4\n610829|吴堡县|3|10|610800|2|4\n610830|清涧县|3|10|610800|2|4\n610831|子洲县|3|10|610800|2|4\n610881|神木市|3|11|610800|2|4\n610900|安康市|2|4|610000|1|2\n610902|汉滨区|3|9|610900|2|4\n610921|汉阴县|3|10|610900|2|4\n610922|石泉县|3|10|610900|2|4\n610923|宁陕县|3|10|610900|2|4\n610924|紫阳县|3|10|610900|2|4\n610925|岚皋县|3|10|610900|2|4\n610926|平利县|3|10|610900|2|4\n610927|镇坪县|3|10|610900|2|4\n610929|白河县|3|10|610900|2|4\n610981|旬阳市|3|11|610900|2|4\n611000|商洛市|2|4|610000|1|2\n611002|商州区|3|9|611000|2|4\n611021|洛南县|3|10|611000|2|4\n611022|丹凤县|3|10|611000|2|4\n611023|商南县|3|10|611000|2|4\n611024|山阳县|3|10|611000|2|4\n611025|镇安县|3|10|611000|2|4\n611026|柞水县|3|10|611000|2|4\n620000|甘肃省|1|0||0|0\n620100|兰州市|2|4|620000|1|2\n620102|城关区|3|9|620100|2|4\n620103|七里河区|3|9|620100|2|4\n620104|西固区|3|9|620100|2|4\n620105|安宁区|3|9|620100|2|4\n620111|红古区|3|9|620100|2|4\n620121|永登县|3|10|620100|2|4\n620122|皋兰县|3|10|620100|2|4\n620123|榆中县|3|10|620100|2|4\n620200|嘉峪关市|2|4|620000|1|2\n620300|金昌市|2|4|620000|1|2\n620302|金川区|3|9|620300|2|4\n620321|永昌县|3|10|620300|2|4\n620400|白银市|2|4|620000|1|2\n620402|白银区|3|9|620400|2|4\n620403|平川区|3|9|620400|2|4\n620421|靖远县|3|10|620400|2|4\n620422|会宁县|3|10|620400|2|4\n620423|景泰县|3|10|620400|2|4\n620500|天水市|2|4|620000|1|2\n620502|秦州区|3|9|620500|2|4\n620503|麦积区|3|9|620500|2|4\n620521|清水县|3|10|620500|2|4\n620522|秦安县|3|10|620500|2|4\n620523|甘谷县|3|10|620500|2|4\n620524|武山县|3|10|620500|2|4\n620525|张家川回族自治县|3|12|620500|2|4\n620600|武威市|2|4|620000|1|2\n620602|凉州区|3|9|620600|2|4\n620621|民勤县|3|10|620600|2|4\n620622|古浪县|3|10|620600|2|4\n620623|天祝藏族自治县|3|12|620600|2|4\n620700|张掖市|2|4|620000|1|2\n620702|甘州区|3|9|620700|2|4\n620721|肃南裕固族自治县|3|12|620700|2|4\n620722|民乐县|3|10|620700|2|4\n620723|临泽县|3|10|620700|2|4\n620724|高台县|3|10|620700|2|4\n620725|山丹县|3|10|620700|2|4\n620800|平凉市|2|4|620000|1|2\n620802|崆峒区|3|9|620800|2|4\n620821|泾川县|3|10|620800|2|4\n620822|灵台县|3|10|620800|2|4\n620823|崇信县|3|10|620800|2|4\n620825|庄浪县|3|10|620800|2|4\n620826|静宁县|3|10|620800|2|4\n620881|华亭市|3|11|620800|2|4\n620900|酒泉市|2|4|620000|1|2\n620902|肃州区|3|9|620900|2|4\n620921|金塔县|3|10|620900|2|4\n620922|瓜州县|3|10|620900|2|4\n620923|肃北蒙古族自治县|3|12|620900|2|4\n620924|阿克塞哈萨克族自治县|3|12|620900|2|4\n620981|玉门市|3|11|620900|2|4\n620982|敦煌市|3|11|620900|2|4\n621000|庆阳市|2|4|620000|1|2\n621002|西峰区|3|9|621000|2|4\n621021|庆城县|3|10|621000|2|4\n621022|环县|3|10|621000|2|4\n621023|华池县|3|10|621000|2|4\n621024|合水县|3|10|621000|2|4\n621025|正宁县|3|10|621000|2|4\n621026|宁县|3|10|621000|2|4\n621027|镇原县|3|10|621000|2|4\n621100|定西市|2|4|620000|1|2\n621102|安定区|3|9|621100|2|4\n621121|通渭县|3|10|621100|2|4\n621122|陇西县|3|10|621100|2|4\n621123|渭源县|3|10|621100|2|4\n621124|临洮县|3|10|621100|2|4\n621125|漳县|3|10|621100|2|4\n621126|岷县|3|10|621100|2|4\n621200|陇南市|2|4|620000|1|2\n621202|武都区|3|9|621200|2|4\n621221|成县|3|10|621200|2|4\n621222|文县|3|10|621200|2|4\n621223|宕昌县|3|10|621200|2|4\n621224|康县|3|10|621200|2|4\n621225|西和县|3|10|621200|2|4\n621226|礼县|3|10|621200|2|4\n621227|徽县|3|10|621200|2|4\n621228|两当县|3|10|621200|2|4\n622900|临夏回族自治州|2|6|620000|1|2\n622901|临夏市|3|11|622900|2|4\n622921|临夏县|3|10|622900|2|4\n622922|康乐县|3|10|622900|2|4\n622923|永靖县|3|10|622900|2|4\n622924|广河县|3|10|622900|2|4\n622925|和政县|3|10|622900|2|4\n622926|东乡族自治县|3|12|622900|2|4\n622927|积石山保安族东乡族撒拉族自治县|3|12|622900|2|4\n623000|甘南藏族自治州|2|6|620000|1|2\n623001|合作市|3|11|623000|2|4\n623021|临潭县|3|10|623000|2|4\n623022|卓尼县|3|10|623000|2|4\n623023|舟曲县|3|10|623000|2|4\n623024|迭部县|3|10|623000|2|4\n623025|玛曲县|3|10|623000|2|4\n623026|碌曲县|3|10|623000|2|4\n623027|夏河县|3|10|623000|2|4\n630000|青海省|1|0||0|0\n630100|西宁市|2|4|630000|1|2\n630102|城东区|3|9|630100|2|4\n630103|城中区|3|9|630100|2|4\n630104|城西区|3|9|630100|2|4\n630105|城北区|3|9|630100|2|4\n630106|湟中区|3|9|630100|2|4\n630121|大通回族土族自治县|3|12|630100|2|4\n630123|湟源县|3|10|630100|2|4\n630200|海东市|2|4|630000|1|2\n630202|乐都区|3|9|630200|2|4\n630203|平安区|3|9|630200|2|4\n630222|民和回族土族自治县|3|12|630200|2|4\n630223|互助土族自治县|3|12|630200|2|4\n630224|化隆回族自治县|3|12|630200|2|4\n630225|循化撒拉族自治县|3|12|630200|2|4\n632200|海北藏族自治州|2|6|630000|1|2\n632221|门源回族自治县|3|12|632200|2|4\n632222|祁连县|3|10|632200|2|4\n632223|海晏县|3|10|632200|2|4\n632224|刚察县|3|10|632200|2|4\n632300|黄南藏族自治州|2|6|630000|1|2\n632301|同仁市|3|11|632300|2|4\n632322|尖扎县|3|10|632300|2|4\n632323|泽库县|3|10|632300|2|4\n632324|河南蒙古族自治县|3|12|632300|2|4\n632500|海南藏族自治州|2|6|630000|1|2\n632521|共和县|3|10|632500|2|4\n632522|同德县|3|10|632500|2|4\n632523|贵德县|3|10|632500|2|4\n632524|兴海县|3|10|632500|2|4\n632525|贵南县|3|10|632500|2|4\n632600|果洛藏族自治州|2|6|630000|1|2\n632621|玛沁县|3|10|632600|2|4\n632622|班玛县|3|10|632600|2|4\n632623|甘德县|3|10|632600|2|4\n632624|达日县|3|10|632600|2|4\n632625|久治县|3|10|632600|2|4\n632626|玛多县|3|10|632600|2|4\n632700|玉树藏族自治州|2|6|630000|1|2\n632701|玉树市|3|11|632700|2|4\n632722|杂多县|3|10|632700|2|4\n632723|称多县|3|10|632700|2|4\n632724|治多县|3|10|632700|2|4\n632725|囊谦县|3|10|632700|2|4\n632726|曲麻莱县|3|10|632700|2|4\n632800|海西蒙古族藏族自治州|2|6|630000|1|2\n632801|格尔木市|3|11|632800|2|4\n632802|德令哈市|3|11|632800|2|4\n632803|茫崖市|3|11|632800|2|4\n632821|乌兰县|3|10|632800|2|4\n632822|都兰县|3|10|632800|2|4\n632823|天峻县|3|10|632800|2|4\n640000|宁夏回族自治区|1|1||0|0\n640100|银川市|2|4|640000|1|2\n640104|兴庆区|3|9|640100|2|4\n640105|西夏区|3|9|640100|2|4\n640106|金凤区|3|9|640100|2|4\n640121|永宁县|3|10|640100|2|4\n640122|贺兰县|3|10|640100|2|4\n640181|灵武市|3|11|640100|2|4\n640200|石嘴山市|2|4|640000|1|2\n640202|大武口区|3|9|640200|2|4\n640205|惠农区|3|9|640200|2|4\n640221|平罗县|3|10|640200|2|4\n640300|吴忠市|2|4|640000|1|2\n640302|利通区|3|9|640300|2|4\n640303|红寺堡区|3|9|640300|2|4\n640323|盐池县|3|10|640300|2|4\n640324|同心县|3|10|640300|2|4\n640381|青铜峡市|3|11|640300|2|4\n640400|固原市|2|4|640000|1|2\n640402|原州区|3|9|640400|2|4\n640422|西吉县|3|10|640400|2|4\n640423|隆德县|3|10|640400|2|4\n640424|泾源县|3|10|640400|2|4\n640425|彭阳县|3|10|640400|2|4\n640500|中卫市|2|4|640000|1|2\n640502|沙坡头区|3|9|640500|2|4\n640521|中宁县|3|10|640500|2|4\n640522|海原县|3|10|640500|2|4\n650000|新疆维吾尔自治区|1|1||0|0\n650100|乌鲁木齐市|2|4|650000|1|2\n650102|天山区|3|9|650100|2|4\n650103|沙依巴克区|3|9|650100|2|4\n650104|新市区|3|9|650100|2|4\n650105|水磨沟区|3|9|650100|2|4\n650106|头屯河区|3|9|650100|2|4\n650107|达坂城区|3|9|650100|2|4\n650109|米东区|3|9|650100|2|4\n650121|乌鲁木齐县|3|10|650100|2|4\n650200|克拉玛依市|2|4|650000|1|2\n650202|独山子区|3|9|650200|2|4\n650203|克拉玛依区|3|9|650200|2|4\n650204|白碱滩区|3|9|650200|2|4\n650205|乌尔禾区|3|9|650200|2|4\n650400|吐鲁番市|2|4|650000|1|2\n650402|高昌区|3|9|650400|2|4\n650421|鄯善县|3|10|650400|2|4\n650422|托克逊县|3|10|650400|2|4\n650500|哈密市|2|4|650000|1|2\n650502|伊州区|3|9|650500|2|4\n650521|巴里坤哈萨克自治县|3|12|650500|2|4\n650522|伊吾县|3|10|650500|2|4\n652300|昌吉回族自治州|2|6|650000|1|2\n652301|昌吉市|3|11|652300|2|4\n652302|阜康市|3|11|652300|2|4\n652323|呼图壁县|3|10|652300|2|4\n652324|玛纳斯县|3|10|652300|2|4\n652325|奇台县|3|10|652300|2|4\n652327|吉木萨尔县|3|10|652300|2|4\n652328|木垒哈萨克自治县|3|12|652300|2|4\n652700|博尔塔拉蒙古自治州|2|6|650000|1|2\n652701|博乐市|3|11|652700|2|4\n652702|阿拉山口市|3|11|652700|2|4\n652722|精河县|3|10|652700|2|4\n652723|温泉县|3|10|652700|2|4\n652800|巴音郭楞蒙古自治州|2|6|650000|1|2\n652801|库尔勒市|3|11|652800|2|4\n652822|轮台县|3|10|652800|2|4\n652823|尉犁县|3|10|652800|2|4\n652824|若羌县|3|10|652800|2|4\n652825|且末县|3|10|652800|2|4\n652826|焉耆回族自治县|3|12|652800|2|4\n652827|和静县|3|10|652800|2|4\n652828|和硕县|3|10|652800|2|4\n652829|博湖县|3|10|652800|2|4\n652900|阿克苏地区|2|8|650000|1|2\n652901|阿克苏市|3|11|652900|2|4\n652902|库车市|3|11|652900|2|4\n652922|温宿县|3|10|652900|2|4\n652924|沙雅县|3|10|652900|2|4\n652925|新和县|3|10|652900|2|4\n652926|拜城县|3|10|652900|2|4\n652927|乌什县|3|10|652900|2|4\n652928|阿瓦提县|3|10|652900|2|4\n652929|柯坪县|3|10|652900|2|4\n653000|克孜勒苏柯尔克孜自治州|2|6|650000|1|2\n653001|阿图什市|3|11|653000|2|4\n653022|阿克陶县|3|10|653000|2|4\n653023|阿合奇县|3|10|653000|2|4\n653024|乌恰县|3|10|653000|2|4\n653100|喀什地区|2|8|650000|1|2\n653101|喀什市|3|11|653100|2|4\n653121|疏附县|3|10|653100|2|4\n653122|疏勒县|3|10|653100|2|4\n653123|英吉沙县|3|10|653100|2|4\n653124|泽普县|3|10|653100|2|4\n653125|莎车县|3|10|653100|2|4\n653126|叶城县|3|10|653100|2|4\n653127|麦盖提县|3|10|653100|2|4\n653128|岳普湖县|3|10|653100|2|4\n653129|伽师县|3|10|653100|2|4\n653130|巴楚县|3|10|653100|2|4\n653131|塔什库尔干塔吉克自治县|3|12|653100|2|4\n653200|和田地区|2|8|650000|1|2\n653201|和田市|3|11|653200|2|4\n653221|和田县|3|10|653200|2|4\n653222|墨玉县|3|10|653200|2|4\n653223|皮山县|3|10|653200|2|4\n653224|洛浦县|3|10|653200|2|4\n653225|策勒县|3|10|653200|2|4\n653226|于田县|3|10|653200|2|4\n653227|民丰县|3|10|653200|2|4\n653228|和康县|3|10|653200|2|4\n653229|和安县|3|10|653200|2|4\n654000|伊犁哈萨克自治州|2|6|650000|1|2\n654002|伊宁市|3|11|654000|2|4\n654003|奎屯市|3|11|654000|2|4\n654004|霍尔果斯市|3|11|654000|2|4\n654021|伊宁县|3|10|654000|2|4\n654022|察布查尔锡伯自治县|3|12|654000|2|4\n654023|霍城县|3|10|654000|2|4\n654024|巩留县|3|10|654000|2|4\n654025|新源县|3|10|654000|2|4\n654026|昭苏县|3|10|654000|2|4\n654027|特克斯县|3|10|654000|2|4\n654028|尼勒克县|3|10|654000|2|4\n654200|塔城地区|2|8|650000|1|2\n654201|塔城市|3|11|654200|2|4\n654202|乌苏市|3|11|654200|2|4\n654203|沙湾市|3|11|654200|2|4\n654221|额敏县|3|10|654200|2|4\n654224|托里县|3|10|654200|2|4\n654225|裕民县|3|10|654200|2|4\n654226|和布克赛尔蒙古自治县|3|12|654200|2|4\n654300|阿勒泰地区|2|8|650000|1|2\n654301|阿勒泰市|3|11|654300|2|4\n654321|布尔津县|3|10|654300|2|4\n654322|富蕴县|3|10|654300|2|4\n654323|福海县|3|10|654300|2|4\n654324|哈巴河县|3|10|654300|2|4\n654325|青河县|3|10|654300|2|4\n654326|吉木乃县|3|10|654300|2|4\n659001|石河子市|3|17|650000|2|2\n659002|阿拉尔市|3|17|650000|2|2\n659003|图木舒克市|3|17|650000|2|2\n659004|五家渠市|3|17|650000|2|2\n659005|北屯市|3|17|650000|2|2\n659006|铁门关市|3|17|650000|2|2\n659007|双河市|3|17|650000|2|2\n659008|可克达拉市|3|17|650000|2|2\n659009|昆玉市|3|17|650000|2|2\n659010|胡杨河市|3|17|650000|2|2\n659011|新星市|3|17|650000|2|2\n659012|白杨市|3|17|650000|2|2\n710000|台湾省|1|0||0|-1\n810000|香港特别行政区|1|3||0|-1\n820000|澳门特别行政区|1|3||0|-1";
var NOTES = {
 '710000':'台湾省：数据暂未覆盖，不生成内地党委政府班子与公务员职级',
 '810000':'香港特别行政区：不套用内地班子与公务员职级体系',
 '820000':'澳门特别行政区：不套用内地班子与公务员职级体系',
 '429021':'神农架林区：省直管县级行政区，干部级别正处级',
 '520203':'六枝特区：县级特区，隶属六盘水市',
 '419001':'济源市：省直管县级市；市委书记个别副厅高配属个人高配，区划 cadreLevel 仍正处级'
};
var ETHNIC = /(蒙古族|回族|藏族|维吾尔族|苗族|彝族|壮族|布依族|朝鲜族|满族|侗族|瑶族|白族|土家族|哈尼族|哈萨克族|傣族|黎族|傈僳族|佤族|畲族|高山族|拉祜族|水族|东乡族|纳西族|景颇族|柯尔克孜族|土族|达斡尔族|仫佬族|羌族|布朗族|撒拉族|毛南族|仡佬族|锡伯族|阿昌族|普米族|塔吉克族|怒族|乌孜别克族|俄罗斯族|鄂温克族|德昂族|保安族|裕固族|京族|塔塔尔族|独龙族|鄂伦春族|赫哲族|门巴族|珞巴族|基诺族|各族)+/g;
function shortNameOf(name, type) {
  var s = name;
  if (type === '自治区') return s.replace(ETHNIC,'').replace(/自治区$/,'');
  if (type === '特别行政区') return s.replace(/特别行政区$/,'');
  if (type === '自治州') return s.replace(ETHNIC,'').replace(/自治州$/,'');
  if (type === '自治县' || type === '自治旗') { var t=s.replace(ETHNIC,'').replace(/自治(县|旗)$/,'');
    return t || s.replace(/自治(县|旗)$/,'').replace(/族$/,''); }
  return s.replace(/(省|市|盟|地区|区|县|旗|林区|特区)$/,'');
}
var byCode = {}, list = [];
RAW.split('\n').forEach(function (line) {
  var p = line.split('|');
  var rec = { code:p[0], name:p[1], level:+p[2], type:TYPES[+p[3]], parentCode:p[4]||null,
              adminLevel:ADMIN_LEVELS[+p[5]], cadreLevel:(+p[6]>=0 ? CADRE_LEVELS[+p[6]] : null) };
  rec.shortName = shortNameOf(rec.name, rec.type);
  list.push(rec); byCode[rec.code] = rec;
});
list.forEach(function (r) {
  var par = r.parentCode ? byCode[r.parentCode] : null;
  r.isDirectAdmin = !!(r.level === 3 && par && par.level === 1 && par.type !== '直辖市');
  r.note = NOTES[r.code] || (r.type === '兵团师市' ? '新疆生产建设兵团师市合一：政府为自治区直辖县级市建制，师为正厅级建制，不套普通县级市'
    : r.type === '副省级市' ? '副省级市：区划地级建制，市领导副部级；下辖区县级（副厅级）、下辖县县级（正处级）'
    : r.isDirectAdmin ? '省（自治区）直管县级行政区' : '');
});
function get(code){ return byCode[code] || null; }
var _kidsMap = null;
function children(code){
  if (!_kidsMap) { _kidsMap = {}; list.forEach(function(r){
    (_kidsMap[r.parentCode] = _kidsMap[r.parentCode] || []).push(r); }); }
  return _kidsMap[code] || [];
}
function chain(code){ var out=[], r=get(code); while(r){ out.unshift(r); r=r.parentCode?byCode[r.parentCode]:null; } return out; }
/* govLabel：只读 adminLevel 字段（政府网站/面包屑/层级标签）。
 * 地级建制的市类显示「市级」、自治州盟地区独立「州级」分支、直辖市辖区 adminLevel=地级
 * 显示「区级（地级）」（括号内为 adminLevel 字段值）、兵团师市单独分支「县级（师市合一）」，
 * 其余直接显示 adminLevel 字段值（省级/县级/乡镇级）。不读 cadreLevel、不判断省市名称。 */
function govLabel(code) {
  var r = get(code); if (!r) return '';
  if (r.type === '兵团师市') return r.adminLevel + '（师市合一）';
  if (r.type === '自治州' || r.type === '盟' || r.type === '地区') return '州级';
  if (r.type === '市辖区' && r.adminLevel === '地级') return r.adminLevel; 
  if (r.adminLevel === '地级') return '市级';
  return r.adminLevel;
}
/* cadreLabel：只读 cadreLevel 字段（组织架构/人物卡/任职体系）；null（港澳台）返回空串 */
function cadreLabel(code){ var r=get(code); return r && r.cadreLevel ? r.cadreLevel : ''; }
/* combinedLabel：合并提示「县级（副厅级）」，括号内 cadreLevel 字段驱动；
 * 基底为 govLabel 去括号部分（直辖辖区→区级（正厅级），兵团师市→县级（正厅级）） */
function combinedLabel(code){ var r=get(code); if(!r) return '';
  var base = govLabel(code).replace(/（[^）]*）$/,'');
  return r.cadreLevel ? base + '（' + r.cadreLevel + '）' : govLabel(code); }
/* levelLabel 已废弃：旧口径把区划层级与干部口径合成一词（副省级辖区曾返回合成口径文案）。
 * 现为 govLabel 兼容别名，合并代码应按场景改用 govLabel/cadreLabel/combinedLabel。 */
function levelLabel(code){ return govLabel(code); }
function typeLabel(code){ var r=get(code); if(!r) return '';
  if (r.isDirectAdmin && r.type==='县级市') return '省直管县级市';
  if (r.isDirectAdmin && r.type==='县') return '省直管县';
  if (r.isDirectAdmin && r.type==='自治县') return '省直管自治县';
  if (r.isDirectAdmin && r.type==='林区') return '省直管林区';
  return r.type; }
/* 乡镇驻地占位记录：乡镇级未入表，占位带 adminLevel/cadreLevel 字段，界面标注 TOWNSHIP_NOTE */
function makeTownshipPlaceholder(name, parentCode, type){
  var t = type || '镇';
  if (['乡','镇','街道','苏木'].indexOf(t) < 0) t = '镇';
  return { code:null, name:name, shortName:name, level:4, type:t, parentCode:parentCode||null,
           adminLevel:'乡镇级', cadreLevel:'正科级', isDirectAdmin:false, isPlaceholder:true,
           note:TOWNSHIP_NOTE + '：驻地占位，不对应具体乡镇区划代码' };
}
/* 政府网站站名：港澳台返回 null（不生成内地政府网站班子），调用方显示 note */
function siteTitle(code){ var r=get(code); if(!r) return null;
  if (r.code==='710000'||r.code==='810000'||r.code==='820000') return null;
  if (r.type==='盟' || r.type==='地区') return r.name + '行政公署';
  return r.name + '人民政府'; }
function breadcrumb(code){ return chain(code).map(function(r){ return r.name; }).join(' / '); }
function urlPath(code){ return '/gov/' + chain(code).map(function(r){ return r.code; }).join('/') + '/'; }
function organName(code, dept){ var r=get(code); return r ? r.name + dept : dept; }
/* 主要领导称谓 {party:党委书记称谓, gov:政府主要领导称谓}；港澳台 null 不生成班子。
 * 称谓随 type 推导：省长/主席/市长/州长/盟长/行署专员/县长/区长/旗长/林区区长/特区区长，
 * 兵团师市市长（师长）；不得统一写市长。 */
function leaderTitles(code){ var r=get(code); if(!r) return null;
  if (r.code==='710000'||r.code==='810000'||r.code==='820000') return null;
  var s=r.shortName;
  switch(r.type){
    case '省': return {party:s+'省委书记', gov:s+'省省长'};
    case '自治区': return {party:s+'自治区党委书记', gov:s+'自治区主席'};
    case '直辖市': return {party:s+'市委书记', gov:s+'市市长'};
    case '地级市': case '副省级市': case '县级市': return {party:s+'市委书记', gov:s+'市市长'};
    case '自治州': return {party:s+'州委书记', gov:s+'州州长'};
    case '盟': return {party:s+'盟委书记', gov:s+'盟盟长'};
    case '地区': return {party:s+'地委书记', gov:s+'地区行署专员'};
    case '市辖区': return {party:s+'区委书记', gov:s+'区区长'};
    case '县': return {party:s+'县委书记', gov:s+'县县长'};
    case '自治县': return {party:s+'县委书记', gov:s+'县县长'};
    case '旗': case '自治旗': return {party:s+'旗委书记', gov:s+'旗旗长'};
    case '林区': return {party:s+'林区党委书记', gov:s+'林区区长'};
    case '特区': return {party:s+'特区党委书记', gov:s+'特区区长'};
    case '兵团师市': return {party:s+'市党委书记', gov:s+'市市长（师长）'};
    default: return null;
  } }
/* 班子层级词（组织架构分组标题用）：govLabel + 班子，字段驱动 */
function teamLabel(code){ var r=get(code); if(!r) return '';
  if (r.code==='710000') return '数据暂未覆盖';
  if (r.type==='特别行政区') return '特别行政区';
  return govLabel(code) + '班子'; }
global.DIVISION = { list:list, byCode:byCode, get:get, children:children, chain:chain,
  govLabel:govLabel, cadreLabel:cadreLabel, combinedLabel:combinedLabel, levelLabel:levelLabel,
  typeLabel:typeLabel, siteTitle:siteTitle, breadcrumb:breadcrumb,
  urlPath:urlPath, organName:organName, leaderTitles:leaderTitles, teamLabel:teamLabel,
  makeTownshipPlaceholder:makeTownshipPlaceholder,
  TYPES:TYPES, ADMIN_LEVELS:ADMIN_LEVELS, CADRE_LEVELS:CADRE_LEVELS,
  LEVEL_CONFIG:LEVEL_CONFIG, DATA_EXCEPTIONS:DATA_EXCEPTIONS,
  DATA_BASIS:DATA_BASIS, COUNTS:COUNTS, TOWNSHIP_NOTE:TOWNSHIP_NOTE,
  SOURCE:'民政部2024年县以上行政区划代码（截至2024年底）' };
if (typeof module !== 'undefined' && module.exports) module.exports = global.DIVISION;
})(typeof window !== 'undefined' ? window : globalThis);
/* DIVISION-MODULE-END */


;
