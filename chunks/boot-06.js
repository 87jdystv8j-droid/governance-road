/* ============================================================
   仕途 —— 逻辑与界面（按原站真实主界面结构）
   三栏：个人信息/能力/任期 | 核心数据/政务系统/指标/走动 | 最新动态/晋升条件
   ============================================================ */
(function () {
  'use strict';

  window.G = window.G || null;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const irnd = (a, b) => Math.floor(rnd(a, b + 1e-9));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const r1 = v => Math.round(v * 10) / 10;
  const fmt = v => v.toLocaleString('zh-CN');
  const money = v => (v >= 10000 ? (v / 10000).toFixed(1) + ' 万' : v.toFixed(1) + ' 万');

  const SAVE_BASE = 'fy_v2_save';
  const SAVE = (function () {
    try {
      const s = JSON.parse(localStorage.getItem('fy_session_v1') || 'null');
      return s && s.u ? SAVE_BASE + '_' + s.u : SAVE_BASE;
    } catch (e) { return SAVE_BASE; }
  })();
  let G = null;
  let PAGE = 'home';
  window.__navState = { getPage: () => PAGE, setPage: p => { PAGE = p; },
    renderGame: () => renderGame(), renderSetup: () => renderSetup(),
    renderPost: () => renderPost() };
  window.renderGame = function () { return renderGame(); };
  window.toast = function (t) { return toast(t); };

  /* ---------- 工具 ---------- */
  function toast(t) {
    const box = $('#toast');
    if ([...box.children].some(c => c.textContent === t)) return; /* 同文案去重单显 */
    box.innerHTML = ''; /* 单显: 新提示替换旧提示, 不叠两个 */
    const d = document.createElement('div');
    d.textContent = t;
    box.appendChild(d);
    setTimeout(() => { d.style.opacity = '0'; setTimeout(() => d.remove(), 350); }, 2200);
    while (box.children.length > 4) box.firstChild.remove();
  }
  function modal(title, body, buttons) {
    /* FIX3F 层叠审计：存档层 .rsWrap(z9999)/封面 .enCover(z9998) 打开时，
       普通 .modal(z90) 挂 body 层必被压住不可点（与原生 dialog top layer 同坑）。
       修法：modal 挂进当前最高层容器同一层叠上下文，不靠提高 z-index 硬盖。 */
    const rsWrap = document.querySelector('#rsWrap');
    const enCover = document.querySelector('.enCover.on');
    const host = rsWrap || enCover || $('#modalHost');
    if (host.id === 'modalHost') host.innerHTML = '';
    host.style.pointerEvents = 'auto';
    const w = document.createElement('div');
    w.className = 'modal';
    if (host !== document.getElementById('modalHost')) {
      w.style.position = 'absolute'; w.style.zIndex = '5';
    }
    const _pageScrollY = window.scrollY || 0;
    const closeW = () => { if (w.parentNode) w.parentNode.removeChild(w);
      window.scrollTo(0, _pageScrollY); };
    w.innerHTML = `<div class="box"><div class="hd"><h3>${title}</h3><button class="x" aria-label="返回">×</button></div>
      <div class="bd">${body}</div><div class="ft"></div></div>`;
    w.addEventListener('click', function (ev) { if (ev.target === w) closeW(); });
    const ft = w.querySelector('.ft');
    (buttons && buttons.length ? buttons : [{ n: '关闭' }]).forEach(b => {
      const el = document.createElement('button');
      el.className = 'btn ' + (b.c || '');
      el.textContent = b.n;
      el.onclick = () => { closeW(); if (b.fn) b.fn(); };
      ft.appendChild(el);
    });
    w.querySelector('.x').onclick = closeW;
    /* 单弹窗: 打开新弹窗先移除旧弹窗, 防双X双标题叠层 */
    host.querySelectorAll('.modal').forEach(function (m) { m.remove(); });
    host.appendChild(w);
    const _bd = w.querySelector('.bd'); if (_bd) _bd.scrollTop = 0;
    setTimeout(function () { if (window.__linkNames) window.__linkNames(w.querySelector('.bd')); }, 30);
  }

  window.modal = modal;
  /* 全站人名自动链接：已知干部姓名在正文里都可点开人物卡 */
  window.__linkNames = function (root) {
    const g = window.G; if (!g || !g.player) return;
    const titles = {};
    const add = (n, t) => { if (n && n.length >= 2 && n.length <= 5 && !titles[n]) titles[n] = t || ''; };
    try { const x = window.ORGX2 && ORGX2.build(g);
      if (x) x.cols.forEach(c => { c.seats.forEach(s2 => { if (s2) add(s2.name, s2.title); });
        (c.depts || []).forEach(d => { if (d.head) add(d.head.name, d.head.title || (d.name + '负责人'));
          (d.secs || []).forEach(sc => { if (sc.person) add(sc.person.name, sc.person.title); else if (sc.head) add(sc.head, d.name + '·' + sc.name); }); }); }); } catch (e) {}
    try { if (window.ROM) ROM.allNpcs(g).forEach(u => add(u.name, u.title)); } catch (e) {}
    try { if (window.PL) PL.roster(g).list.forEach(u => add(u.name, u.title)); } catch (e) {}
    try { Object.values(g.__gwCache || {}).forEach(d => (d.leaders || []).forEach(l => add(l.name, l.post))); } catch (e) {}
    add(g.player.name, (g.player.position || {}).title || g.player.rank || '');
    if (root && root.closest && root.closest('#modalHost') && window.__cardCurName) delete titles[window.__cardCurName];
    (g.candidates || []).forEach(c => add(c.name, c.role || ''));
    if (g.spouse) add(g.spouse.name, '配偶');
    try { if (window.RELMAP) RELMAP.roster(g).list.forEach(u => { if (u.rel === 'family') add(u.name, u.title || u.relation); }); } catch (e) {}
    const names = Object.keys(titles).sort((a, b) => b.length - a.length);
    if (!names.length) return;
    const re = new RegExp(names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
    const scope = root || document.getElementById('game');
    if (!scope) return;
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || node.nodeValue.trim().length < 2) return NodeFilter.FILTER_REJECT;
        const el = node.parentElement; if (!el) return NodeFilter.FILTER_REJECT;
        if (el.closest('button,a,input,select,textarea,script,style,.navs,.brand,.hd,' +
          '[data-cardname],[data-gwleader],[data-personid],[data-appname],[data-orgperson],[data-orgsecperson],[data-depthead],[data-relperson],[data-unmarried],[data-must],[data-fixperson]'))
          return NodeFilter.FILTER_REJECT;
        re.lastIndex = 0;
        return re.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const text = node.nodeValue; re.lastIndex = 0;
      if (!re.test(text)) return; re.lastIndex = 0;
      const frag = document.createDocumentFragment(); let last = 0, m;
      while ((m = re.exec(text))) {
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        const sp = document.createElement('span');
        sp.className = 'nameLink';
        sp.setAttribute('data-cardname', encodeURIComponent(m[0]));
        sp.setAttribute('data-cardtitle', encodeURIComponent(titles[m[0]] || ''));
        sp.textContent = m[0];
        frag.appendChild(sp);
        last = m.index + m[0].length;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
    if (window.__bindCardNames) window.__bindCardNames(g);
  };

  /* 统一职级名 */
  window.LVNAMES = {
    0: '科员', 1: '副科级', 2: '正科级', 3: '副处级', 4: '正处级',
    5: '副厅级', 6: '正厅级', 7: '副部级', 8: '正部级', 9: '正部级',
    10: '副国级', 11: '正国级', 12: '正国级', /* B52 */
  };
  function g_news() { return G.news || (G.news = []); }
  /* ================= 存档系统（优化版） ================= */
  const SAVE_META = '_meta';          /* 存档元信息 key 后缀 */
  let SAVE_ERR_SHOWN = false;         /* 错误只提示一次 */

  /* FIX3E F1 草稿与正式档分键：草稿 fy_entry_draft_v1 / 未就任待定 fy_pending_newgame_v1 /
     正式档 SAVE(fy_v2_save_<账号>) 三键严禁共用。写入前冲突检查：目标槽已有
     不同身份的已就任正式档时禁止静默覆盖，未确认替换的新局只落待定槽。 */
  window.__SAVE_KEYS__ = { main: SAVE, draft: 'fy_entry_draft_v1',
    pending: 'fy_pending_newgame_v1', prevPrefix: 'fy_v2_save_prev_' };
  window.__saveWriteLog = window.__saveWriteLog || [];
  const _saveIdent = function (o) {
    const p = (o && o.player) || {};
    return [p.saveId || '', p.name || '', p.birthYear || '', p.school || ''].join('|');
  };
  const _logWrite = function (key, json) {
    let h = 0; const str = String(json || '');
    for (let i = 0; i < str.length; i++) h = (Math.imul(h, 31) + str.charCodeAt(i)) | 0;
    window.__saveWriteLog.push({ key: key, at: new Date().toISOString(),
      bytes: str.length, hash: str.length + ':' + h });
    if (window.__saveWriteLog.length > 60) window.__saveWriteLog.shift();
  };
  window.__logSaveWrite = _logWrite;
  /* FIX3F 多标签写锁：meta 带 seq+tabId+at。写入前若存储 seq 大于本标签
     已知 seq 且 tabId 不同，说明另一标签已保存更新档，本标签降只读，
     禁止旧标签覆盖新档；刷新后 load() 同步 seq 恢复可写。 */
  window.__tabId = window.__tabId ||
    ('tab-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
  window.__knownSaveSeq = window.__knownSaveSeq || 0;
  window.__tabReadOnly = false;
  window.__checkTabLock = function () {
    try {
      const meta = JSON.parse(localStorage.getItem(SAVE + SAVE_META) || 'null');
      if (meta && meta.seq && meta.seq > window.__knownSaveSeq &&
          meta.tabId && meta.tabId !== window.__tabId) {
        if (!window.__tabReadOnly) {
          window.__tabReadOnly = true;
          setTimeout(function () {
            if (window.toast) toast('另一标签正在保存，本标签已降为只读，请刷新后再继续（不会覆盖新存档）。');
          }, 50);
        }
        return true;
      }
    } catch (e) {}
    return !!window.__tabReadOnly;
  };
  try {
    window.addEventListener('storage', function (e) {
      if (e && e.key === SAVE + SAVE_META) window.__checkTabLock();
    });
  } catch (e) {}
  /* FIX3F 存档体积：>3MB 一次性提示；>4MB/配额满先精简冗余日志再写。
     精简只截断可再生/历史日志数组，不动玩家/岗位/关系/履历关键字段。 */
  window.__expandSave = function (obj) {
    if (obj && obj.npcMeta) Object.keys(obj.npcMeta).forEach(function (pid) {
      if (typeof obj.npcMeta[pid] === 'string')
        obj.npcMeta[pid] = { identityId: obj.npcMeta[pid] };
    });
    return obj;
  };
  window.__saveBytesOf = function (json) {
    try { return new Blob([json]).size; } catch (e) { return String(json).length; }
  };
  window.__compactSave = function (aggressive) {
    const caps = aggressive
      ? { news: 30, messages: 30, notices: 30, chronicle: 60, appointLog: 40, vacancyLog: 40, events: 30, logs: 30, changeLog: 20, caseHandovers: 15 }
      : { news: 50, messages: 50, notices: 50, chronicle: 120, appointLog: 80, vacancyLog: 80, events: 50, logs: 50, changeLog: 40, caseHandovers: 30 };
    let trimmed = 0;
    Object.keys(caps).forEach(function (k) {
      if (Array.isArray(G[k]) && G[k].length > caps[k]) {
        trimmed += G[k].length - caps[k]; G[k] = G[k].slice(-caps[k]);
      }
    });
    const p = G.player || {};
    const pcaps = aggressive ? { history: 100, commLog: 30 } : { history: 250, commLog: 80 };
    Object.keys(pcaps).forEach(function (k) {
      if (Array.isArray(p[k]) && p[k].length > pcaps[k]) {
        trimmed += p[k].length - pcaps[k]; p[k] = p[k].slice(-pcaps[k]);
      }
    });
    if (p.carPlatform && Array.isArray(p.carPlatform.log) && p.carPlatform.log.length > 50) {
      trimmed += p.carPlatform.log.length - 50;
      p.carPlatform.log = p.carPlatform.log.slice(-50);
    }
    if (G.vac) {
      const vcaps = aggressive ? { msgs: 40, chronicle: 80 } : { msgs: 80, chronicle: 160 };
      Object.keys(vcaps).forEach(function (k) {
        if (Array.isArray(G.vac[k]) && G.vac[k].length > vcaps[k]) {
          trimmed += G.vac[k].length - vcaps[k]; G.vac[k] = G.vac[k].slice(0, vcaps[k]);
        }
      });
    }
    if (Array.isArray(p.riskLog) && p.riskLog.length > 40) p.riskLog = p.riskLog.slice(0, 40);
    if (Array.isArray(p.oldTies) && p.oldTies.length > 30) p.oldTies = p.oldTies.slice(0, 30);
    ['__gwCache', '__regCache', '__roster', '__orgX2', '__rankV'].forEach(function (k) {
      if (G[k]) { delete G[k]; trimmed++; }
    });
    window.__lastCompactTrimmed = trimmed;
    return trimmed;
  };
  window.__warnSaveSize = function (bytes) {
    if (bytes <= 3 * 1024 * 1024) return;
    const bucket = Math.floor(bytes / (1024 * 1024));
    const key = 'fy_save_size_warned_' + bucket;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, String(Date.now()));
    } catch (e) { if (window.__sizeWarnedBucket === bucket) return; }
    window.__sizeWarnedBucket = bucket;
    const mb = (bytes / 1048576).toFixed(1);
    const internal = !!(window.BUILD_CONFIG && BUILD_CONFIG.internal);
    setTimeout(function () {
      if (window.modal) window.modal('存档体积提醒',
        '<p style="margin:0;line-height:1.8">当前存档约 <b>' + mb + 'MB</b>，已超过 3MB 提醒阈值。' +
        (internal
          ? '内部构建不提供导出；系统会在超过 4MB 时自动精简历史日志，关键进度不受影响。'
          : '建议到「更多 → 系统 → 备份存档」导出一份备份；超过 4MB 时系统会自动精简历史日志，关键进度不受影响。') +
        '</p>', [{ n: '知道了', c: 'primary' }]);
      else if (window.toast) toast('存档约' + mb + 'MB，已超3MB提醒阈值。');
    }, 200);
  };
  /* FIX3F 保留槽恢复入口：更多→系统。恢复前二次确认，当前档先备份进新保留槽。 */
  window.__prevSaves = function () {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k.indexOf('fy_v2_save_prev_') !== 0 || k.slice(-5) === '_meta') continue;
        const raw = localStorage.getItem(k) || '';
        let name = '', date = '';
        try {
          const o = JSON.parse(raw);
          name = (o.player && o.player.name) || '';
          date = (o.year || '') + '-' + (o.month || '') + '-' + (o.day || '');
        } catch (e) {}
        out.push({ key: k, bytes: window.__saveBytesOf(raw), name: name, date: date,
          at: Number(k.replace('fy_v2_save_prev_', '')) || 0 });
      }
    } catch (e) {}
    return out.sort(function (a, b) { return b.at - a.at; });
  };
  window.__restorePrevSave = function () {
    const prevs = window.__prevSaves();
    if (!prevs.length) { if (window.toast) toast('保留槽里没有可恢复的存档。'); return; }
    const t = prevs[0];
    const when = t.at ? new Date(t.at).toLocaleString('zh-CN', { hour12: false }) : '';
    if (!window.modal) return;
    window.modal('恢复保留槽存档？',
      '<p style="margin:0;line-height:1.8">保留槽最新一份：<b>' + (t.name || '未命名') + '</b>' +
      (t.date ? ' · 游戏日期 ' + t.date : '') + ' · ' + Math.round(t.bytes / 1024) + 'KB' +
      (when ? '<br>备份时间 ' + when : '') +
      '<br>恢复会把当前正式档先备份进新的保留槽，再用保留槽存档替换正式槽，不会静默丢失任何一局。</p>',
      [{ n: '确认恢复', c: 'primary', fn: function () {
          try {
            const cur = localStorage.getItem(SAVE);
            if (cur) {
              const bk = 'fy_v2_save_prev_' + Date.now();
              localStorage.setItem(bk, cur);
              const bm = localStorage.getItem(SAVE + SAVE_META);
              if (bm) localStorage.setItem(bk + '_meta', bm);
            }
            const raw = localStorage.getItem(t.key);
            if (!raw) throw new Error('保留槽存档不存在');
            localStorage.setItem(SAVE, raw);
            const pm = localStorage.getItem(t.key + '_meta');
            if (pm) localStorage.setItem(SAVE + SAVE_META, pm);
            else localStorage.removeItem(SAVE + SAVE_META);
            if (window.toast) toast('已恢复保留槽存档，正在重新打开…');
            setTimeout(function () { location.reload(); }, 500);
          } catch (e) {
            if (window.toast) toast('恢复失败：' + e.message + '，当前存档未改动。');
          }
        } },
       { n: '取消' }]);
  };
  const __saveNow = function (silent) { /* PERFFIX 原同步落盘 */
    /* FIX3F 多标签写锁：旧标签只读，禁止覆盖另一标签的新档 */
    if (window.__checkTabLock && window.__checkTabLock()) return false;
    try {
      const _stringify = () => JSON.stringify(G, function (k, v) {
        if (k === 'npcMeta' && v && typeof v === 'object') {
          const out = {};
          Object.keys(v).forEach(function (pid) {
            const m = Object.assign({}, v[pid]);
            delete m.avatarSeed; delete m.avatarOrgId;
            delete m.personality; delete m.values; delete m.createdAbs;
            if (m.kin && !Object.keys(m.kin).length) delete m.kin;
            if (Array.isArray(m.moves) && !m.moves.length) delete m.moves;
            const ks = Object.keys(m);
            out[pid] = (ks.length === 1 && ks[0] === 'identityId') ? m.identityId : m;
          });
          return out;
        }
        if (k.indexOf('__') === 0 || k === 'romPool' || k === 'candidates') return undefined; /* 全部__缓存可重算不入档 */
        if (k === 'posts' && v && typeof v === 'object' && this && this.chronicle) {
          /* 默认在岗且无历史的岗位读档由VAC.ensure按底册重建,不入档 */
          const out = {};
          Object.keys(v).forEach(function (pid) {
            const post = v[pid];
            if (post && post.status === '在岗' && !(post.former && post.former.length)
                && !post.stage && !post.hostId) return;
            out[pid] = post;
          });
          return out;
        }
        /* B17 存档瘦身: vac.posts 可再生字段(qual/organ/spec/模板)不落盘, 读档 VAC.ensure 回填;
           holderSnap 只留年龄/级别/身份, former 只留最近3任。 */
        if (v && typeof v === 'object' && v.postId && v.kind && 'holderSnap' in v) {
          const c = Object.assign({}, v);
          delete c.qual; delete c.organ; delete c.spec; delete c.level; delete c.duty;
          delete c.scope; delete c.area; delete c.path; delete c.key;
          delete c.levelNum;
          /* LONGTASK1229 snap 无姓名时保留 holderName, 防重开丢名 */
          if (c.holderSnap && c.holderSnap.name) delete c.holderName;
          if (c.status === '在岗') delete c.status;
          if (Array.isArray(c.former) && !c.former.length) delete c.former;
          delete c.mainTemplate; delete c.concTemplate;
          ['vacReason','vacDate','hostId','hostName','hostTitle','stage'].forEach(function (f) {
            if (!c[f]) delete c[f]; });
          ['stageIdx','fillAfterWeek','retireWarnWeek'].forEach(function (f) {
            if (!c[f]) delete c[f]; });
          if (!c.concurrentSeat) delete c.concurrentSeat;
          if (c.quota === 1) delete c.quota;
          if (Array.isArray(c.former) && c.former.length > 3) c.former = c.former.slice(0, 3);
          if (c.holderSnap) c.holderSnap = { personId: c.holderSnap.personId, name: c.holderSnap.name,
            sex: c.holderSnap.sex, age: c.holderSnap.age, level: c.holderSnap.level,
            levelNum: c.holderSnap.levelNum, isPlayer: c.holderSnap.isPlayer };
          return c;
        }
        return v; });
      let json = _stringify();
      let bytes = window.__saveBytesOf(json);
      if (bytes > 300 * 1024) {
        window.__compactSave(false);
        json = _stringify(); bytes = window.__saveBytesOf(json);
        if (bytes > 300 * 1024) {
          window.__compactSave(true);
          json = _stringify(); bytes = window.__saveBytesOf(json);
        }
        window.__lastSaveCompacted = { at: Date.now(), bytes: bytes,
          trimmed: window.__lastCompactTrimmed || 0 };
      }
      window.__lastSaveBytes = bytes;
      window.__warnSaveSize(bytes);
      /* 冲突守卫：已有已就任正式档且身份不同、未经玩家确认替换 -> 不写正式槽 */
      try {
        const _existRaw = localStorage.getItem(SAVE);
        if (_existRaw && !window.__allowReplaceSave) {
          /* PERFFIX 身份缓存:raw长度+首尾片段未变则复用上次parse的身份字段 */
          const _fp = _existRaw.length + '|' + _existRaw.slice(0, 64) +
            '|' + _existRaw.slice(-64);
          let _exist;
          if (window.__saveIdCache && window.__saveIdCache.fp === _fp) {
            _exist = window.__saveIdCache.exist;
          } else {
            const _full = JSON.parse(_existRaw);
            _exist = _full && _full.player ? { player: {
              name: _full.player.name, saveId: _full.player.saveId,
              birthYear: _full.player.birthYear,
              position: _full.player.position } } : _full;
            window.__saveIdCache = { fp: _fp, exist: _exist };
          }
          const _existAppointed = !!(_exist && _exist.player && _exist.player.position &&
            _exist.player.position.org);
          const _samePerson = _existAppointed &&
            ((_exist.player.saveId && G.player.saveId &&
              _exist.player.saveId === G.player.saveId) ||
             (_exist.player.name === G.player.name &&
              String(_exist.player.birthYear || '') === String(G.player.birthYear || '')));
          if (_existAppointed && !_samePerson) {
            localStorage.setItem('fy_pending_newgame_v1', json);
            _logWrite('fy_pending_newgame_v1', json);
            window.__saveConflict = { existingName: _exist.player.name,
              incomingName: G.player.name, at: Date.now() };
            if (!window.__saveConflictShown) {
              window.__saveConflictShown = true;
              setTimeout(function () { if (window.toast)
                toast('已有正式存档「' + _exist.player.name + '」，新登记只存为草稿，未覆盖正式档。'); }, 100);
            }
            return false;
          }
        }
      } catch (e) { if (e && e.name === 'QuotaExceededError') throw e; }
      try {
        localStorage.setItem(SAVE, json);
      } catch (e1) {
        if (!e1 || e1.name !== 'QuotaExceededError') throw e1;
        /* 配额满自动瘦身重试: 先清旧保留槽腾空间, 强精简后重试, 不让玩家清浏览器数据 */
        try {
          const prevKeys = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.indexOf('fy_v2_save_prev_') === 0) prevKeys.push(k);
          }
          try { localStorage.removeItem('av60_assign_v2'); } catch (e3) {}
          prevKeys.sort().slice(0, Math.max(0, prevKeys.length - 2))
            .forEach(k => localStorage.removeItem(k));
        } catch (e2) {}
        window.__compactSave(true);
        json = _stringify(); bytes = window.__saveBytesOf(json);
        window.__lastSaveBytes = bytes;
        window.__lastSaveCompacted = { at: Date.now(), bytes: bytes,
          trimmed: window.__lastCompactTrimmed || 0, quotaRetry: true };
        localStorage.setItem(SAVE, json);
      }
      _logWrite(SAVE, json);
      window.__allowReplaceSave = false; /* FIX3E F1 替换授权一次性，用后失效 */
      /* 记录元信息：时间、大小、版本、写锁序列号 */
      try {
        const _seq = (window.__knownSaveSeq || 0) + 1;
        localStorage.setItem(SAVE + SAVE_META, JSON.stringify({
          at: Date.now(),
          size: bytes,
          seq: _seq, tabId: window.__tabId,
          year: G.year, month: G.month, day: G.day,
          name: G.player && G.player.name,
          rank: G.player && G.player.rank,
          ver: 2,
        }));
        window.__knownSaveSeq = _seq;
      } catch (e) {}
      if (!silent) window.__lastSaveAt = Date.now();
      if (window.ACCT && ACCT.scheduleUpload) ACCT.scheduleUpload(); /* F09 防抖10秒云上传 */
      return true;
    } catch (e) {
      /* 存储失败：配额满 / 隐私模式 */
      if (!SAVE_ERR_SHOWN) {
        SAVE_ERR_SHOWN = true;
        const msg = e.name === 'QuotaExceededError'
          ? '存档空间不足，系统已自动瘦身重试仍未成功。不要清理浏览器数据（会丢档），请先导出备份再联系群主。'
          : '存档失败：' + e.message;
        setTimeout(function () { if (window.toast) toast('⚠ ' + msg); }, 100);
        /* 弹出备份提示 */
        setTimeout(function () {
          if (window.modal) {
            window.modal('⚠ 存档失败',
              '<p style="color:#a5463e;font-weight:400">' + msg + '</p>' +
              '<p class="sm" style="margin-top:10px">建议立刻：</p>' +
              '<ol class="sm" style="padding-left:18px;line-height:1.8">' +
              '<li>点顶栏「备份」下载 json 文件</li>' +
              '<li>不要清理浏览器数据，会丢存档和激活记录</li>' +
              '<li>在新环境「导入」那个 json</li></ol>',
              [{ n: '我知道了', c: 'primary' }]);
          }
        }, 300);
      }
      return false;
    }
  };

  /* PERFFIX save 合并延迟:点击先绘制反馈,落盘让出一帧;切后台/关页同步flush */
  let __saveTimer = null, __saveSilent = false;
  const save = function (silent) {
    __saveSilent = __saveSilent && !!silent;
    if (__saveTimer) return true;
    __saveTimer = setTimeout(function () {
      __saveTimer = null; const sil = __saveSilent; __saveSilent = false;
      try { __saveNow(sil); } catch (e) {}
    }, 0);
    return true;
  };
  window.__flushSave = function () {
    if (!__saveTimer) return true;
    clearTimeout(__saveTimer); __saveTimer = null;
    const sil = __saveSilent; __saveSilent = false;
    try { return __saveNow(sil); } catch (e) { return false; }
  };
  try {
    window.addEventListener('pagehide', function () { window.__flushSave(); });
    window.addEventListener('beforeunload', function () { window.__flushSave(); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') window.__flushSave();
    });
  } catch (e) {}
  window.save = save; /* 全局暴露: 各模块window.save检查与QA存档验证依赖此赋值 */
  const load = function () {
    try {
      /* FIX3F 写锁同步：读档即对齐已知 seq，刷新后的标签恢复可写 */
      try {
        const _m = JSON.parse(localStorage.getItem(SAVE + SAVE_META) || 'null');
        if (_m && _m.seq) window.__knownSaveSeq = _m.seq;
        window.__tabReadOnly = false;
      } catch (e) {}
      const raw = localStorage.getItem(SAVE);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return null;
      if (window.__expandSave) window.__expandSave(obj);
      return obj;
    } catch (e) {
      const msg = '存档损坏，已跳过。' + (e.message || '');
      setTimeout(function () { if (window.toast) toast('⚠ ' + msg); }, 100);
      return null;
    }
  };

  const clearSave = function () {
    try {
      localStorage.removeItem(SAVE);
      localStorage.removeItem(SAVE + SAVE_META);
    } catch (e) {}
  };

  /* 读取存档元信息 */
  window.__saveMeta = function () {
    try {
      const raw = localStorage.getItem(SAVE + SAVE_META);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) { return null; }
  };

  /* 手动存档：带完整反馈 */
  window.__saveNow = function () {
    if (!G) return false;
    const ok = save();
    if (ok) {
      const t = new Date();
      const hh = String(t.getHours()).padStart(2, '0');
      const mm = String(t.getMinutes()).padStart(2, '0');
      const ss = String(t.getSeconds()).padStart(2, '0');
      window.__lastSaveTxt = '已存档·' + hh + ':' + mm;
      var _tag = document.getElementById('visSaveTag');
      if (_tag) _tag.textContent = window.__lastSaveTxt;
    }
    return ok;
  };

  /* 自动存档：每 60 秒 */
  let AUTOSAVE_TIMER = null;
  window.__startAutoSave = function () {
    if (AUTOSAVE_TIMER) return;
    AUTOSAVE_TIMER = setInterval(function () {
      if (window.__pendingSave) return;   /* 存档确认页未选择 → 不覆盖 */
      if (G && !G.ended) {
        const ok = save(true);
        if (ok) window.__lastSaveAt = Date.now();
      }
    }, 60000);
  };

  /* 关闭页面前保存 */
  window.addEventListener('beforeunload', function (e) {
    if (window.__pendingSave) return;   /* 确认页未选择 → 不覆盖 */
    if (G && !G.ended) save(true);
  });
  /* 切到后台时保存（手机切换 App） */
  document.addEventListener('visibilitychange', function () {
    if (window.__pendingSave) return;
    if (document.visibilityState === 'hidden' && G && !G.ended) save(true);
  });

  function seeded(str) {
    let h = 2166136261;
    for (let i = 0; i < String(str).length; i++) { h ^= String(str).charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  }

  /* ================= 状态 ================= */
  function newPlayer() {
    return {
      name: (window.RELMAP && RELMAP.randomName ? RELMAP.randomName('男') : pick(FY.SURNAMES) + pick(FY.GIVEN_M)),
      age: 23, sex: '男', nation: '汉族',
      edu: '本科', school: pick(FY.SCHOOLS), major: pick(FY.MAJORS),
      attrs: { ability: 52, exec: 50, exp: 20, bold: 48, clean: 70, loyal: 52, ambition: 55 },
      rank: '科员', rankId: '一级科员', stage: 0,
      birthYear: 2001, birthMonth: 1, nationGroup: '汉族', avatar: null,
      langs: { mandarin: true, dialectRegion: '', ethnicLang: '', familiarRegion: '' },
      hometownProv: '', hometownCity: '', hometown: '', growth: '县城',
      politics: '共青团员', partyJoinYear: null, specialty: '文字综合', difficulty: '标准',
      examScore: 0, examGrade: '—',
      position: null, tenure: 0, career: 0, perf: 0, examPts: 50.6, exp: 20,
      ap: 12, apMax: 12, months: 0, part: 1, history: [],
      mentorTrain: 0, energy: 100, netWorth: 25, garage: [], carSeq: 0, projects: [], projLog: [],
    spouse: null, family: null, lastPay: null, salaryLog: [],
    house: null, houseName: null, exposure: 0,
      evalYears: [],
      metrics: { fiscal: 32, gdp: 28, welfare: 49, eco: 53, biz: 40, security: 31 },
    };
  }

  function newGame() {
    const seed = irnd(10000000, 99999999);
    const R = seeded('pos' + seed);
    const loc = FY.randomProvince(R);
    G = window.G = {
      __monthlyV: 1, /* 月推进存档版本 */
      seed,
      year: 2024, month: 1, day: 1,
      player: newPlayer(),
      exam: { answers: Array(6).fill(null) },
      post: { province: loc.province, city: loc.city, area: loc.area, open: {}, selected: null, groups: null },
      news: [], log: [],
      city: { fiscal: r1(rnd(6, 22)), spend: r1(rnd(4, 14)), gdp: Math.round(rnd(600, 3200)), gdpG: r1(rnd(1.5, 6.5)), pop: r1(rnd(120, 480)), popAll: 0, mood: irnd(85, 100) },
      finance: 3.0, risk: 0, develop: irnd(40, 65), stable: irnd(70, 90),
      busy: { pending: irnd(4, 14), meeting: irnd(2, 4), project: irnd(1, 5), week: '0/6', appoint: 0 },
      ended: false,
      caseBox: {}, gwReply: {}, regOverrides: {}, favorById: {},
    };
    G.player.saveId = 'sv' + seed + '-' + Date.now().toString(36); /* FIX3E F1 存档身份 */
    G.player.salaryPaidAbs = 2024 * 12 + 1 - 1; /* 1月5日发薪日到账 */
    G.city.popAll = r1(G.city.pop * rnd(1.05, 1.2));
    G.player.school = pick(FY.SCHOOLS);
    G.player.major = pick(FY.MAJORS);
    buildGroups();
    G.candidates = []; if (window.EX && EX.ensureCandidates) EX.ensureCandidates(G);
    seedNews();
    return G;
  }

  function dateStr() { if(G.month>12){G.year+=Math.floor((G.month-1)/12);G.month=((G.month-1)%12)+1;}
    const w = ['星期一','星期二','星期三','星期四','星期五','星期六','星期日'];
    const d=new Date(Date.UTC(G.year,G.month-1,G.day||1)); return `${G.year}年${G.month}月${G.day}日 ${w[(d.getUTCDay()+6)%7]}`;
  }

  /* ================= 动态 ================= */
  function seedNews(line) {
    G.news = [];
    /* 开局动态只写本科员权限内事项，不替玩家「审核/批准」越权事项 */
    const TPL = {
      org: ['科室例会明确本月分工：你负责干部档案材料接收登记与缺件清单整理。',
        '干部考察谈话记录移交到科室，你逐份核对签字页与谈话人信息，整理归档。',
        '干部教育培训台账更新，你登记参训名单，核对学时证明材料。',
        '任前审核材料送达，你先核职数与资格条件清单，再报科室负责人审定。',
        '公务员平时考核材料开始收集，你负责发放表格、汇总回收进度。'],
      discipline: ['信访举报件登记分流，你负责编号登记、按权限转交承办室。',
        '巡察整改台账更新，你逐项核对整改措施与完成时限，标注逾期项。',
        '廉政档案材料移交，你核对填报完整性，缺项退回补报。',
        '监督检查工作底稿整理中，你负责证据材料编目与归档。'],
      police: ['接处警台账交接，你核对未结警情登记与处置回执。',
        '辖区重点场所名单更新，你陪同民警走访登记消防与治安隐患。',
        '矛盾纠纷排查表下发，你负责汇总社区上报的纠纷线索。',
        '案件材料移送清单核对中，你逐项核对卷宗页码与签字。'],
      finance: ['预算指标文件下达，你登记各单位指标额度，核对科目编码。',
        '国库集中支付凭证送审，你核对发票与合同要件，缺件退回。',
        '绩效评价材料收集开始，你汇总各单位自评表与佐证材料。',
        '政府债务台账更新，你登记到期本息与偿还计划，报科室负责人审核。'],
      develop: ['项目立项申报材料送达，你核对可研报告与用地预审要件。',
        '固定资产投资统计报表催报中，你汇总各项目进度数据。',
        '营商环境诉求台账更新，你登记企业反映的审批堵点。',
        '价格监测点数据上报，你核对采集表完整性后汇总。'],
      resource: ['用地报批材料送达，你核对权属证明与勘测定界图件。',
        '耕地保护巡查记录汇总中，你标注疑似占用耕地线索。',
        '卫片执法图斑核查表下发，你负责登记核查进度。',
        '不动产登记窗口排班公布，你负责材料预审与叫号引导。'],
      housing: ['工程质量监督交底材料送达，你核对参建单位资质与人员证书。',
        '安全生产隐患排查表汇总中，你标注未整改项并催办。',
        '问题楼盘信访件登记，你逐件登记诉求与购房合同信息。',
        '燃气安全入户检查台账更新，你汇总检查覆盖户数。'],
      livelihood: ['惠民政策咨询窗口排班公布，你负责政策答疑与材料预审。',
        '信访件登记分流，你按属地与职能转交承办单位并登记回执。',
        '民生实事项目进度表催报中，你汇总各责任单位完成情况。',
        '困难群众救助申请材料送达，你核对证明材料完整性。'],
      local: ['单位例会明确本月分工，你负责会议记录与任务清单整理。',
        '上级文件传阅登记中，你逐份登记收文编号与办理时限。',
        '入户走访排班公布，你随组走访登记群众诉求。',
        '惠农补贴发放名单公示，你负责核对户名与账号信息。'],
    };
    const list = (TPL[line] || TPL.local).slice();
    /* 确定性轮转，避免重复条目 */
    const off = (G.seed || 0) % list.length;
    const ordered = list.slice(off).concat(list.slice(0, off));
    ordered.forEach(t => addNews(t));
  }
  function addNews(t) {
    t = String(t).replace(/本周必办/g, '本月必办').replace(/本周/g, '本月')
      .replace(/推进一周/g, '推进一月').replace(/上周/g, '上月');
    G.news.unshift({ t, date: `${G.year}/${G.month}/${G.day}` });
    if (G.news.length > 90) G.news.pop();
  }
  window.__addNews = addNews;

  /* ================= 入仕登记（分组卡片 + 折叠面板） =================
     年龄/民族/语言/头像/背景全部进入人物数据并在办件中生效；
     民族身份不加任何分数，差异只来自语言与地区经历。 */
  const ENTRY_DRAFT_KEY = 'fy_entry_draft_v1';
  const EDU_AGE = { '专科': { def: 22, min: 20, max: 25 }, '本科': { def: 23, min: 21, max: 26 },
    '硕士': { def: 26, min: 24, max: 30 }, '博士': { def: 28, min: 26, max: 34 } };
  const ETHNIC_LIST = ['壮族','回族','满族','维吾尔族','苗族','彝族','土家族','藏族','蒙古族','侗族','布依族','瑶族','白族','哈尼族','哈萨克族','傣族','黎族','傈僳族','佤族','畲族','高山族','拉祜族','水族','东乡族','纳西族','景颇族','柯尔克孜族','土族','达斡尔族','仫佬族','羌族','布朗族','撒拉族','毛南族','仡佬族','锡伯族','阿昌族','普米族','塔吉克族','怒族','乌孜别克族','俄罗斯族','鄂温克族','德昂族','保安族','裕固族','京族','塔塔尔族','独龙族','鄂伦春族','赫哲族','门巴族','珞巴族','基诺族','其他民族'];
  const ETHNIC_LANG_HINT = { '维吾尔族': '维吾尔语', '哈萨克族': '哈萨克语', '藏族': '藏语', '蒙古族': '蒙古语',
    '朝鲜族': '朝鲜语', '壮族': '壮语', '彝族': '彝语', '苗族': '苗语', '布依族': '布依语', '侗族': '侗语',
    '瑶族': '瑶语', '白族': '白语', '傣族': '傣语', '哈尼族': '哈尼语', '黎族': '黎语', '傈僳族': '傈僳语',
    '佤族': '佤语', '纳西族': '纳西语', '景颇族': '景颇语', '柯尔克孜族': '柯尔克孜语', '土家族': '土家语',
    '羌族': '羌语', '满族': '满语', '锡伯族': '锡伯语', '达斡尔族': '达斡尔语', '鄂温克族': '鄂温克语', '赫哲族': '赫哲语' };
  const LANG_LIST = ['维吾尔语','哈萨克语','藏语','蒙古语','朝鲜语','壮语','彝语','苗语','布依语','侗语','瑶语','白语','傣语','哈尼语','黎语','傈僳语','佤语','纳西语','景颇语','柯尔克孜语','土家语','羌语','满语','锡伯语','达斡尔语','鄂温克语','赫哲语','其他民族语言'];
  const SPECIALTIES = ['文字综合','群众沟通','法律实务','财政审计','数据信息','工程管理'];

  /* 玩家头像统一出口：库头像随年龄段换同序号版本，上传头像不自动换；
     老存档无 avatar 字段时按姓名哈希给默认库头像。 */
  window.__playerAvatarSrc = function (o) {
    const p = (window.G && window.G.player) || null;
    if (!p || !window.AVATARS) return null;
    const av = p.avatar;
    if (av && av.type === 'upload' && av.data) return av.data;
    const sexKey = ((av && av.sex) || p.sex) === '女' ? 'f' : 'm';
    const age = (o && o.age) || p.age || 23;
    const band = age < 40 ? 0 : age < 55 ? 1 : 2;
    const idx = av && av.type === 'lib' && av.idx != null ? ((av.idx % 6) + 6) % 6
      : (window.AV && AV.idxOf ? AV.idxOf(p.name) : 0);
    return window.AVATARS[sexKey][band][idx];
  };
  window.__langText = function (p) {
    const L = (p && p.langs) || {};
    const parts = ['普通话'];
    if (L.dialectRegion) parts.push(L.dialectRegion.replace(/(省|自治区|市)$/, '') + '方言');
    if (L.ethnicLang) parts.push(L.ethnicLang);
    if (L.familiarRegion) parts.push('熟悉' + L.familiarRegion.replace(/(省|自治区|市)$/, '') + '风俗与基层沟通');
    return parts.join(' · ');
  };
  /* 地区常用民族语言（岗位环境判定用，与玩家民族身份无关） */
  const REGION_LANGS = [
    [/新疆/, ['维吾尔语','哈萨克语','柯尔克孜语','蒙古语']], [/西藏|青海|甘孜|阿坝|迪庆|玉树|果洛|海北|海南藏族|海西|黄南|甘南/,
      ['藏语','蒙古语']], [/内蒙古|锡林郭勒|呼伦贝尔|兴安盟|阿拉善/, ['蒙古语','达斡尔语','鄂温克语']],
    [/广西/, ['壮语','瑶语','苗语','侗语']], [/延边/, ['朝鲜语']], [/恩施|湘西/, ['土家语','苗语']],
    [/黔东南|黔南|黔西南|贵州/, ['苗语','布依语','侗语']], [/凉山|楚雄|红河|文山|云南/, ['彝语','白语','傣语','哈尼语','傈僳语']],
    [/宁夏/, []], [/黑龙江/, ['朝鲜语','蒙古语','赫哲语']], [/辽宁/, ['蒙古语','朝鲜语','满语']],
    [/甘肃/, ['藏语','蒙古语']], [/四川/, ['彝语','藏语','羌语']], [/湖南/, ['苗语','土家语']], [/湖北/, ['土家语','苗语']]];
  function regionLangsOf(prov, city, county) {
    const s = (prov || '') + (city || '') + (county || '');
    for (const [re, ls] of REGION_LANGS) if (re.test(s)) return ls;
    return [];
  }
  const COMM_RE = /群众|信访|接访|走访|调解|纠纷|村民|欠薪|讨薪|征地|补偿|宣讲|入学|业主|居民|商户|农户|邻里|拆迁|安置|救助|养老|医保|就业/;
  /* 群众沟通类办件的语言选项：有对应语言/经历出现专属沟通选项；
     无语言需请当地干部协助或配翻译，多花 1 行动点。普通岗位无民族门槛。 */
  window.__langOptionFor = function (g, cs, line) {
    const p = g.player, pos = p.position || {};
    const text = (cs.name || '') + (cs.obj || '') + (cs.facts || '');
    if (!COMM_RE.test(text) && line !== 'livelihood') return null;
    const prov = pos.province || (g.post && g.post.province) || '';
    const need = regionLangsOf(prov, pos.city, pos.county);
    const ethnicArea = need.length > 0 || /自治区|自治州|自治县|盟|旗/.test(prov + (pos.city || '') + (pos.county || ''));
    if (!ethnicArea && (p.level || 0) > 3) return null; /* 基层/民族边疆岗位才触发 */
    const L = p.langs || {};
    const hasEthnic = L.ethnicLang && need.includes(L.ethnicLang);
    const hasDialect = L.dialectRegion && L.dialectRegion === prov;
    const familiar = L.familiarRegion && L.familiarRegion === prov;
    if (hasEthnic || hasDialect || familiar) {
      const how = hasEthnic ? '用' + L.ethnicLang + '直接与群众沟通'
        : hasDialect ? '用当地方言与群众拉家常、讲政策' : '按本地风俗习惯入户沟通';
      return { n: how + '（语言专属）', apCost: 1, langBonus: true,
        fx: { stable: 1.8, perf: 1.0, exam: 0.4 },
        out: '你' + how + '，群众把真实诉求和顾虑都说透了，误会当场化解，重复走访明显减少，问题一次谈拢。有效信息量和沟通成功率都高于常规办理。' };
    }
    return { n: '请当地干部协助 / 配翻译沟通（多花1行动点）', apCost: 2, langBonus: false,
      fx: { stable: 0.9, perf: 0.5, energy: -3 },
      out: '你不通当地语言和习俗，请熟悉情况的当地干部陪同并配翻译逐户沟通，多花了时间和行动点，但避免了因语言不通造成的误会与投诉，事项稳妥办结。' };
  };
  /* 专长/成长环境对办件的修正：只对对口业务有效，不通吃 */
  const SPEC_RULES = {
    '文字综合': { lines: ['org'], kw: /材料|报告|文件|文稿|档案|台账|纪要/, note: '文字综合专长：材料质量与成文速度提升' },
    '群众沟通': { lines: ['livelihood'], kw: COMM_RE, note: '群众沟通专长：接访调解更顺，群众认可度提升' },
    '法律实务': { lines: ['discipline', 'police'], kw: /执法|立案|核查|线索|案件|法规|处罚|拆除/, note: '法律实务专长：程序与法条适用更准' },
    '财政审计': { lines: ['finance'], kw: /财政|预算|拨付|债务|审计|资金|绩效评价/, note: '财政审计专长：账目审核更快更准' },
    '数据信息': { lines: ['develop'], kw: /统计|数据|台账|信息|报表|监测|指标/, note: '数据信息专长：数据核验与分析更快' },
    '工程管理': { lines: ['housing'], kw: /工程|项目|施工|质量|建设|工地|楼盘/, note: '工程管理专长：现场问题判断更准' },
  };
  window.__entryFxBonus = function (p, line, cs) {
    const text = ((cs && cs.name) || '') + ((cs && cs.facts) || '');
    const out = { fx: {}, notes: [] };
    const rule = SPEC_RULES[p.specialty];
    if (rule && (rule.lines.includes(line) || rule.kw.test(text))) {
      out.fx.perf = 0.3; out.fx.exam = 0.2; out.notes.push(rule.note + '（绩效+0.3 · 考察+0.2）');
    }
    if (p.growth === '农村' && /村民|农户|走访|惠农|补贴|征地/.test(text)) {
      out.fx.stable = (out.fx.stable || 0) + 0.3; out.notes.push('农村成长经历：熟悉农户诉求，沟通更接地气（稳定+0.3）');
    } else if (p.growth === '边疆地区' && window.__langOptionFor) {
      out.notes.push('边疆成长经历：对边疆基层情况有直观认识');
    } else if (p.growth === '城市' && line === 'develop') {
      out.fx.metrics = { biz: 0.3 }; out.notes.push('城市成长经历：对营商环境诉求更敏感（营商+0.3）');
    } else if (p.growth === '县城' && line === 'local') {
      out.fx.perf = (out.fx.perf || 0) + 0.1; out.notes.push('县城成长经历：熟悉县域运行（绩效+0.1）');
    }
    return out;
  };

  function renderSetup() {
    if (window.__boot) window.__boot.set(80, '准备开局面板…');
    $('#setup').classList.remove('hidden');
    $('#game').classList.add('hidden');
    $('#takeBar').classList.add('hidden');
    const p = G.player;
    const body = $('#setupBody');
    const province = G.post.province, city = G.post.city;
    const schools = FY.SCHOOLS || ['北京大学'];
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const provsAll = (FY.PROVINCES || []).map(x => x.n);
    const provsMain = provsAll.filter(n => !/香港|澳门|台湾/.test(n));

    /* ---- 草稿状态：默认值快照用于判定「已填写」，草稿存 localStorage ---- */
    const defaults = {
      name: p.customName || p.name, sex: p.sex || '男', age: EDU_AGE[p.edu || '本科'].def,
      nationGroup: '汉族', nationDetail: '', edu: p.edu || '本科',
      school: (p.edu || '本科') === '本科' ? '中国人民大学' : p.school,
      major: (p.edu || '本科') === '本科' ? '行政管理' : p.major,
      avatar: (window.AV60 && !window.AV60.off)
        ? { type: 'av60', sex: p.sex || '男',
            identityId: window.AV60.defaultPlayerIdentity(p.sex || '男', p.name),
            avatarSeed: 'av60-' + window.AV60.defaultPlayerIdentity(p.sex || '男', p.name) }
        : { type: 'lib', sex: p.sex || '男', band: 0, idx: window.AV && AV.idxOf ? AV.idxOf(p.name) : 0 },
      dialectRegion: '', ethnicLang: '', familiarRegion: '',
      hometownProv: province, hometownCity: city, growth: '县城', politics: '共青团员',
      specialty: '文字综合', difficulty: '标准',
      birthYear: 2024 - EDU_AGE[p.edu || '本科'].def, birthMonth: 1, ageTouched: false,
      step: 0, maxStep: 0, underSchool: '', underMajor: '', langOk: false, intent: '综合行政', /* FIX3F 普通话默认不勾选，必须玩家主动勾选确认；草稿已勾状态恢复保留 */
    };
    let S = JSON.parse(JSON.stringify(defaults));
    try {
      const draft = JSON.parse(localStorage.getItem(ENTRY_DRAFT_KEY) || 'null');
      if (draft && typeof draft === 'object') S = Object.assign(S, draft);
    } catch (e) {}
    /* 初始组合按学历池校正：随机默认/老草稿的不适用组合换成该学历默认；
       切换学历后清空待选的空值保留，刷新不丢待选状态 */
    if (window.ENTRY2) {
      const _sp = ENTRY2.poolOf(S.edu, 'school'), _mp = ENTRY2.poolOf(S.edu, 'major');
      if (S.school && _sp.indexOf(S.school) < 0) S.school = _sp[0];
      if (S.major && _mp.indexOf(S.major) < 0) S.major = _mp[0];
      if (S.edu === '硕士' || S.edu === '博士') {
        const _us = ENTRY2.poolOf('本科', 'school'), _um = ENTRY2.poolOf('本科', 'major');
        if (!S.underSchool || _us.indexOf(S.underSchool) < 0) S.underSchool = _us[2];
        if (!S.underMajor || _um.indexOf(S.underMajor) < 0) S.underMajor = _um[0];
      }
      if (!S.birthYear) { S.birthYear = 2024 - (S.age || EDU_AGE[S.edu].def); S.birthMonth = S.birthMonth || 1; }
      S.step = Math.max(0, Math.min(4, S.step || 0));
      S.maxStep = Math.max(S.step, S.maxStep || 0);
    }
    const isFilled = () => JSON.stringify(S) !== JSON.stringify(defaults);
    const saveDraft = () => { try {
      if (isFilled()) { const _dj = JSON.stringify(S);
        localStorage.setItem(ENTRY_DRAFT_KEY, _dj);
        if (window.__logSaveWrite) window.__logSaveWrite(ENTRY_DRAFT_KEY, _dj); }
      else localStorage.removeItem(ENTRY_DRAFT_KEY); /* 纯默认值不存草稿，放弃后保持清空 */
    } catch (e) {} };
    const clearDraft = () => { try { localStorage.removeItem(ENTRY_DRAFT_KEY); } catch (e) {} };

    const seg = (key, opts) => '<div class="enSeg" data-seg="' + key + '">' +
      opts.map(o => '<button type="button" data-v="' + esc(o) + '" class="' + (S[key] === o ? 'on' : '') + '">' + esc(o) + '</button>').join('') + '</div>';
    const provOptions = (val, withNone, mainOnly) =>
      (withNone ? '<option value=""' + (!val ? ' selected' : '') + '>无</option>' : '') +
      (mainOnly ? provsMain : provsAll).map(n => '<option value="' + esc(n) + '"' + (val === n ? ' selected' : '') + '>' + esc(n) + '</option>').join('');

    body.innerHTML =
    '<style>' +
    '.enWrap{max-width:720px;margin:0 auto;padding:2px 2px calc(140px + env(safe-area-inset-bottom));box-sizing:border-box}' +
    '.enHead{position:sticky;top:0;z-index:55;background:var(--page-bg,#F5F6F8);display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 10px;padding:10px 2px 8px}' +
    '.enHead h2{font-size:20px;margin:0;color:var(--text-main,#24262B)}' +
    '.enClose{width:44px;height:44px;flex:none;border:1px solid var(--border,#ECECF1);background:#fff;border-radius:50%;font-size:20px;line-height:1;color:var(--text-sub,#7A7E89);cursor:pointer}' +
    '.enSteps{display:flex;gap:4px;margin:0 0 12px;font-size:11px;color:var(--text-sub,#7A7E89)}' +
    '.enSteps span{flex:1;text-align:center;padding:6px 0;background:#fff;border:1px solid var(--border,#ECECF1);border-radius:999px}' +
    '.enSteps span.on{background:var(--primary-light,#F0EDFF);color:var(--primary,#6C5CE7);border-color:transparent;font-weight:400}' +
    '.enCard{background:#fff;border:1px solid var(--border,#ECECF1);border-radius:16px;padding:14px;margin-bottom:12px;box-shadow:0 3px 14px rgba(35,30,60,.04)}' +
    '.enCard h3{font-size:17px;margin:0 0 4px;color:var(--text-main,#24262B)}' +
    '.enHint{font-size:12.5px;color:var(--text-sub,#7A7E89);line-height:1.6;margin:0 0 10px}' +
    '.enRow{display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap}' +
    '.enLab{width:52px;flex:none;font-size:13.5px;font-weight:400;color:var(--text-main,#24262B)}' +
    '.enInput,.enSel{min-height:46px;padding:10px 12px;border:1px solid var(--border,#ECECF1);border-radius:10px;font:inherit;font-size:15px;background:#fff;box-sizing:border-box;max-width:100%}' +
    '.enSeg{display:flex;gap:8px;flex-wrap:wrap}' +
    '.enSeg button{min-height:44px;padding:9px 16px;border:1px solid var(--border,#ECECF1);background:#fff;border-radius:10px;font:inherit;font-size:15px;cursor:pointer;color:var(--text-main,#24262B)}' +
    '.enSeg button.on{background:var(--primary,#6C5CE7);border-color:var(--primary,#6C5CE7);color:#fff;font-weight:400}' +
    '.enAgeBtn{width:46px;height:46px;border:1px solid var(--border,#ECECF1);background:#fff;border-radius:10px;font-size:20px;cursor:pointer}' +
    '.enAvGrid{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}' +
    '.enAvGrid button{padding:2px;border:2px solid transparent;background:none;border-radius:12px;cursor:pointer;min-height:44px}' +
    '.enAvGrid button img{width:100%;aspect-ratio:6/7;object-fit:cover;object-position:top center;border-radius:9px;display:block;background:#e8e4dc}' +
    '.enAvGrid button.on{border-color:var(--primary,#6C5CE7);background:var(--primary-light,#F0EDFF)}' +
    '.enAvGrid .enAvLab{font-size:11px;color:var(--text-sub,#7A7E89);display:block;padding:2px 0 1px}' +
    '.enFoldHead{width:100%;display:flex;justify-content:space-between;align-items:center;background:none;border:0;font:inherit;font-size:17px;font-weight:400;padding:6px 0;min-height:44px;cursor:pointer;color:var(--text-main,#24262B)}' +
    '.enSum{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;font-size:13.5px}' +
    '.enSum label{display:block;color:var(--text-sub,#7A7E89);font-size:11px;margin-bottom:2px}' +
    '.enBar{position:fixed;left:0;right:0;bottom:0;z-index:60;background:rgba(255,255,255,.96);border-top:1px solid var(--border,#ECECF1);padding:10px 14px calc(10px + env(safe-area-inset-bottom))}' +
    '.enBar button{display:block;width:100%;max-width:720px;margin:0 auto;height:52px;border:0;border-radius:12px;background:var(--primary,#6C5CE7);color:#fff;font:inherit;font-size:17px;font-weight:400;cursor:pointer}' +
    '.enCover{position:fixed;inset:0;z-index:9998;background:#f3ead9 var(--cover-img) center/cover no-repeat;display:none;align-items:flex-end;justify-content:center;padding-bottom:12vh}' +
    '.enCover.on{display:flex}' +
    '.enCover button{padding:14px 42px;border:1px solid rgba(212,178,120,.8);border-radius:999px;background:linear-gradient(180deg,#8b3a46,#6b2433);color:#fff7ec;font-size:17px;letter-spacing:6px;text-indent:6px;cursor:pointer;min-height:52px}' +
    '.enCropBox{width:240px;height:240px;margin:10px auto;border-radius:50%;overflow:hidden;position:relative;background:#eee;touch-action:none;box-shadow:inset 0 0 0 2px var(--primary,#6C5CE7)}' +
    '.enCropBox img{position:absolute;left:50%;top:50%;max-width:none;user-select:none;-webkit-user-drag:none}' +
    '.enSteps button{flex:1;text-align:center;padding:8px 2px;background:#fff;border:1px solid var(--border,#ECECF1);border-radius:999px;font:inherit;font-size:11px;color:var(--text-sub,#7A7E89);cursor:pointer;min-height:36px}' +
    '.enSteps button.on{background:var(--primary-light,#F0EDFF);color:var(--primary,#6C5CE7);border-color:transparent;font-weight:400}' +
    '.enSteps button.done{color:#269E7A;border-color:#bfe3d4}' +
    '.enCard[data-enstep]{display:none}.enCard[data-enstep].on{display:block}' +
    '.enInvalid{border-color:#E45761!important;box-shadow:0 0 0 2px rgba(228,87,97,.28)}' +
    '.enSum>div{cursor:pointer;border:1px solid var(--border,#ECECF1);border-radius:10px;padding:8px 10px;background:#fffdfa}' +
    '.enBar{display:flex;gap:10px;align-items:center}' +
    '.enBar #enPrev{flex:none;width:auto;padding:0 20px;background:#fff;color:var(--primary,#6C5CE7);border:1px solid var(--primary,#6C5CE7)}' +
    '@media (max-width:420px){.enAvGrid{grid-template-columns:repeat(6,1fr);gap:6px}.enSum{grid-template-columns:repeat(2,1fr)}}' +
    '</style>' +
    '<div class="enWrap" id="enWrap">' +
      '<div class="enHead"><div><h2>入仕登记</h2><div class="enHint" style="margin:2px 0 0">2024年1月 · ' + esc(province) + '·' + esc(city) + '</div></div>' +
      '<button type="button" class="enClose" id="enClose" aria-label="关闭入仕登记">×</button></div>' +
      '<div class="enSteps" id="enSteps">' +
      ['基础信息','个人形象','语言经历','背景能力','确认入仕'].map((n, i) =>
        '<button type="button" data-enstepbtn="' + i + '">' + (i + 1) + ' ' + n + '</button>').join('') + '</div>' +

      /* ① 基础信息 */
      '<div class="enCard" data-enstep="0"><h3>基础信息</h3>' +
      '<div class="enRow"><span class="enLab">姓名</span>' +
        '<input id="enName" class="enInput" type="text" maxlength="8" value="' + esc(S.name) + '" placeholder="请输入姓名" style="width:170px">' +
        '<span class="enSeg"><button type="button" id="enRandName">随机</button></span>' +
        '<span class="enHint" style="margin:0">姓名不影响任何属性</span></div>' +
      '<div class="enRow"><span class="enLab">性别</span>' + seg('sex', ['男', '女']) + '</div>' +
      '<div class="enRow"><span class="enLab">出生年月</span>' +
        '<button type="button" class="enAgeBtn" id="enAgeMinus" aria-label="年龄减一">−</button>' +
        '<select id="enBirthYear" class="enSel" style="width:112px;text-align:center" aria-label="出生年份"></select>' +
        '<select id="enBirthMonth" class="enSel" style="width:88px;text-align:center" aria-label="出生月份"></select>' +
        '<button type="button" class="enAgeBtn" id="enAgePlus" aria-label="年龄加一">＋</button>' +
        '<b id="enAgeShow" style="font-size:15px"></b></div>' +
      '<div class="enRow" style="margin-top:-6px"><span class="enLab"></span>' +
        '<span class="enHint" id="enAgeHint" style="margin:0"></span></div>' +
      '<div class="enRow"><span class="enLab">民族</span>' + seg('nationGroup', ['汉族', '少数民族']) +
        '<span class="enHint" style="margin:0">民族身份不加考察分、不影响录用考核；差异来自语言与地区经历</span></div>' +
      '<div class="enRow" id="enNationDetailRow" style="display:none"><span class="enLab">具体民族</span>' +
        '<select id="enNationDetail" class="enSel" style="min-width:200px"><option value="">请选择具体民族</option>' +
        ETHNIC_LIST.map(n => '<option value="' + n + '"' + (S.nationDetail === n ? ' selected' : '') + '>' + n + '</option>').join('') +
        '</select><span class="enHint" id="enNationHint" style="margin:0"></span></div>' +
      '<div class="enRow"><span class="enLab">意向方向</span>' +
        seg('intent', ['综合行政', '公安政法', '财政金融', '建设规划', '民生服务']) +
        '<span class="enHint" style="margin:0">按方向给默认学校/专业组合，可自由改；选岗页同方向岗位带「意向推荐」标记</span></div>' +
      '<div class="enRow"><span class="enLab">学历</span>' + seg('edu', ['专科', '本科', '硕士', '博士']) + '</div>' +
      '<div class="enRow"><span class="enLab" id="enSchoolLab">学校</span><select id="enSchool" class="enSel" style="flex:1;min-width:200px"></select></div>' +
      '<div class="enRow"><span class="enLab" id="enMajorLab">专业</span><select id="enMajor" class="enSel" style="flex:1;min-width:200px"></select></div>' +
      '<div class="enRow" id="enUnderRow" style="display:none"><span class="enLab">本科经历</span>' +
        '<select id="enUnderSchool" class="enSel" style="flex:1;min-width:150px"></select>' +
        '<select id="enUnderMajor" class="enSel" style="flex:1;min-width:130px"></select></div>' +
      '<div class="enRow" style="margin-bottom:2px"><span class="enLab"></span>' +
        '<span class="enHint" id="enEduHint" style="margin:0"></span></div></div>' +

      /* ② 个人形象 */
      '<div class="enCard" data-enstep="1"><h3>个人形象</h3><p class="enHint">以下为统一风格的虚构人物头像（非真实公职人员照片），共 <span id="enAvCount">—</span> 张随性别切换（当前性别可选形象数）；选定后个人信息、人物卡、组织架构、人物关系、政府网站、生涯纪念卡统一使用。库头像随年龄段自动换同序号青年/中年/中老年形象，不换岗换脸。</p>' +
      '<div style="display:flex;gap:14px;align-items:center;margin-bottom:12px">' +
        '<img id="enAvBig" alt="头像大图预览" style="width:96px;height:112px;object-fit:cover;object-position:top center;border-radius:14px;background:#e8e4dc">' +
        '<img id="enAvCircle" alt="圆形预览" style="width:64px;height:64px;object-fit:cover;object-position:top center;border-radius:50%;background:#e8e4dc">' +
        '<div><div id="enAvName" style="font-weight:400;font-size:15px"></div><div class="enHint" id="enAvDesc" style="margin:4px 0 8px"></div>' +
        '<div class="enSeg"><button type="button" id="enAvRandom">随机形象</button>' +
        '<button type="button" id="enAvUploadBtn">上传本地图片</button></div>' +
        '<input type="file" id="enAvFile" accept="image/*" style="display:none"></div></div>' +
      '<div class="enAvGrid" id="enAvGrid"></div>' +
      '<div id="enCrop" style="display:none;margin-top:12px;border-top:1px dashed var(--border,#ECECF1);padding-top:10px">' +
        '<div style="font-weight:400;font-size:15px;text-align:center">裁剪头像（拖动图片调整位置）</div>' +
        '<div class="enCropBox" id="enCropBox"><img id="enCropImg" alt="待裁剪图片"></div>' +
        '<div class="enRow" style="justify-content:center"><span class="enHint" style="margin:0">放大缩小</span>' +
        '<input type="range" id="enCropZoom" min="1" max="3" step="0.01" value="1" style="width:180px;height:44px"></div>' +
        '<div class="enSeg" style="justify-content:center"><button type="button" id="enCropOk" class="on">确认使用这张</button>' +
        '<button type="button" id="enCropCancel">取消上传</button></div>' +
        '<p class="enHint" style="text-align:center;margin-top:8px">图片只在本机压缩存入存档（256×256），不上传服务器。</p></div></div>' +

      /* ③ 语言与地区经历 */
      '<div class="enCard" data-enstep="2"><h3>语言与地区经历</h3>' +
      '<p class="enHint">普通话是工作语言，请本人确认熟练后主动勾选，未勾选不能进入下一步。方言、民族语言、熟悉风俗来自成长或长期学习经历——汉族可以学，少数民族也不是自动掌握。在民族/边疆/基层岗位办信访、调解、走访、宣讲时，有对应语言会出现专属沟通选项、成功率更高；不会的需请当地干部协助或配翻译，多花行动点。普通综合岗位不设民族门槛，确有语言要求的特定岗位才把语言作匹配条件。</p>' +
      '<div class="enRow"><span class="enLab">普通话</span>' +
        '<label style="display:flex;align-items:center;gap:8px;font-size:15px;min-height:44px;cursor:pointer">' +
        '<input type="checkbox" id="enLangOk" style="width:22px;height:22px"> 熟练（请主动勾选确认）</label></div>' +
      '<div class="enRow"><span class="enLab">当地方言</span><select id="enDialect" class="enSel" style="flex:1;min-width:200px">' + provOptions(S.dialectRegion, true, true) + '</select>' +
        '<span class="enHint" style="margin:0">选成长/长期生活地区，表示会当地话</span></div>' +
      '<div class="enRow"><span class="enLab">民族语言</span><select id="enEthnicLang" class="enSel" style="flex:1;min-width:200px">' +
        '<option value=""' + (!S.ethnicLang ? ' selected' : '') + '>无（未掌握）</option>' +
        LANG_LIST.map(l => '<option value="' + l + '"' + (S.ethnicLang === l ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div>' +
      '<div class="enRow" style="margin-bottom:2px"><span class="enLab">熟悉地区</span><select id="enFamiliar" class="enSel" style="flex:1;min-width:200px">' + provOptions(S.familiarRegion, true, true) + '</select>' +
        '<span class="enHint" style="margin:0">熟悉该地风俗与基层沟通方式</span></div></div>' +

      /* ④ 背景与能力（折叠） */
      '<div class="enCard" data-enstep="3"><button type="button" class="enFoldHead" id="enFoldHead" aria-expanded="true">' +
        '<span>背景与能力</span><span id="enFoldArrow" style="color:var(--text-sub,#7A7E89);font-size:13.5px">收起</span></button>' +
      '<p class="enHint">籍贯、成长环境、政治面貌、初始专长、生涯难度。专长只对对口业务有效，不通吃；难度改任职年限要求（轻松约六成、标准约九成、挑战约一点三倍）、差额竞争强度与事件压力；制度程序三档一致，破格一生仅1次只破12个月。</p>' +
      '<div id="enFoldBody" style="display:block">' +
      '<div class="enRow"><span class="enLab">籍贯</span>' +
        '<select id="enHomeProv" class="enSel" style="flex:1;min-width:140px">' + provOptions(S.hometownProv, false, false) + '</select>' +
        '<select id="enHomeCity" class="enSel" style="flex:1;min-width:140px"></select>' +
        '<span class="enHint" style="margin:0">用于籍贯、探亲、方言与人物关系，不等于必须回籍贯任职（任正职有回避规定）</span></div>' +
      '<div class="enRow"><span class="enLab">成长环境</span>' + seg('growth', ['农村', '县城', '城市', '边疆地区']) + '</div>' +
      '<div class="enRow"><span class="enLab">政治面貌</span>' + seg('politics', ['群众', '共青团员', '中共党员']) +
        '<span class="enHint" id="enPoliticsHint" style="margin:0"></span></div>' +
      '<div class="enRow"><span class="enLab">初始专长</span>' + seg('specialty', SPECIALTIES) + '</div>' +
      '<div class="enRow" style="margin-bottom:2px"><span class="enLab">生涯难度</span>' + seg('difficulty', ['轻松', '标准', '挑战']) +
        '<span class="enHint" style="margin:0">轻松：事件较少、待办压力小；挑战：事件密集、待办进件快</span></div>' +
      '</div></div>' +

      /* ⑤ 摘要 */
      '<div class="enCard" data-enstep="4"><h3>确认入仕 · 完整摘要</h3>' +
      '<p class="enHint">逐项核对登记资料；点任意一项跳回对应步骤修改，改完点下一步可回到确认页。确认后全部写入人物档案（个人信息/人物卡/履历一致）。</p>' +
      '<div class="enSum" id="enSummary"></div></div>' +
    '</div>' +
    '<div class="enBar"><button type="button" id="enPrev" style="display:none">上一步</button>' +
    '<button type="button" id="enConfirm">下一步：个人形象</button></div>' +
    '<div class="enCover" id="enCover"><button type="button" id="enCoverEnter">进入仕途</button></div>';

    const $id = id => document.getElementById(id);
    const bandName = ['青年', '中年', '中老年'];
    function avatarSrc() {
      if (S.avatar.type === 'upload' && S.avatar.data) return S.avatar.data;
      if (S.avatar.type === 'av60' && S.avatar.identityId && window.AV60 && !window.AV60.off)
        return window.AV60.playerChoiceSrc(S.avatar.identityId, ageOf(), 96);
      const sexKey = (S.avatar.sex || S.sex) === '女' ? 'f' : 'm';
      return window.AVATARS[sexKey][S.avatar.band || 0][((S.avatar.idx || 0) % 6 + 6) % 6];
    }
    function renderAvatarGrid() {
      const sexKey = S.sex === '女' ? 'f' : 'm';
      if (window.AV60 && !window.AV60.off) {
        /* 旧18预置草稿/性别切换后身份不符：迁移到新池默认身份（上传头像不覆盖） */
        if (S.avatar.type === 'lib' || (S.avatar.type === 'av60' &&
            String(S.avatar.identityId || '').charAt(0) !== sexKey)) {
          const did = window.AV60.defaultPlayerIdentity(S.sex, S.name);
          S.avatar = { type: 'av60', sex: S.sex, identityId: did, avatarSeed: 'av60-' + did };
        }
        const choices = window.AV60.playerChoices(S.sex);
        const _cnt = $id('enAvCount'); if (_cnt) _cnt.textContent = choices.length;
        $id('enAvGrid').innerHTML = choices.map((id, i) =>
          '<button type="button" data-av60="' + id + '" class="' +
          (S.avatar.type === 'av60' && S.avatar.identityId === id ? 'on' : '') +
          '" aria-label="形象' + (i + 1) + '"><img loading="lazy" src="' +
          window.AV60.playerChoiceSrc(id, ageOf(), 96) + '" alt="">' +
          '<span class="enAvLab">形象' + (i + 1) + '</span></button>').join('');
        $id('enAvGrid').querySelectorAll('[data-av60]').forEach(b => b.onclick = () => {
          S.avatar = { type: 'av60', sex: S.sex, identityId: b.dataset.av60,
            avatarSeed: 'av60-' + b.dataset.av60 };
          sync();
        });
        return;
      }
      const _cnt2 = $id('enAvCount'); if (_cnt2) _cnt2.textContent = 18;
      let h = '';
      for (let band = 0; band < 3; band++) for (let idx = 0; idx < 6; idx++) {
        const on = S.avatar.type === 'lib' && S.avatar.band === band && S.avatar.idx === idx && (S.avatar.sex || S.sex) === S.sex;
        h += '<button type="button" data-av="' + band + ':' + idx + '" class="' + (on ? 'on' : '') + '" aria-label="' + bandName[band] + '形象' + (idx + 1) + '">' +
          '<img src="' + window.AVATARS[sexKey][band][idx] + '" alt="">' +
          '<span class="enAvLab">' + bandName[band] + (idx + 1) + '</span></button>';
      }
      $id('enAvGrid').innerHTML = h;
      $id('enAvGrid').querySelectorAll('[data-av]').forEach(b => b.onclick = () => {
        const [band, idx] = b.dataset.av.split(':').map(Number);
        S.avatar = { type: 'lib', sex: S.sex, band, idx };
        sync();
      });
    }
    function ageOf() {
      return 2024 - S.birthYear - (S.birthMonth > 1 ? 1 : 0);
    }
    function renderAge() {
      const r = EDU_AGE[S.edu];
      if (!S.birthYear) { S.birthYear = 2024 - r.def; S.birthMonth = 1; }
      S.age = ageOf();
      let yh = '';
      for (let y = 2024 - r.max; y <= 2024 - r.min; y++)
        yh += '<option value="' + y + '"' + (y === S.birthYear ? ' selected' : '') + '>' + y + ' 年</option>';
      $id('enBirthYear').innerHTML = yh;
      let mh = '';
      for (let m = 1; m <= 12; m++)
        mh += '<option value="' + m + '"' + (m === S.birthMonth ? ' selected' : '') + '>' + m + ' 月</option>';
      $id('enBirthMonth').innerHTML = mh;
      $id('enAgeShow').textContent = S.age + ' 岁';
      $id('enAgeHint').textContent = S.edu + '推荐 ' + r.def + ' 岁（可选 ' + r.min + '—' + r.max + ' 岁）· 出生于 ' +
        S.birthYear + '年' + S.birthMonth + '月，年龄按游戏当前日期自动计算。' +
        '影响婚恋、生涯长度与退休时间；任职年限按实际任职经历计算。';
    }
    function renderEduOptions() {
      if (!window.ENTRY2) return;
      const fill = (id, pool, val, label) => {
        const el = $id(id); if (!el) return;
        const ok = pool.indexOf(val) >= 0;
        el.innerHTML = (ok ? '' : '<option value="" selected>请选择' + label + '（原选择不适用于' + S.edu + '学历，请重新选择）</option>') +
          pool.map(x => '<option value="' + esc(x) + '"' + (x === val ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
        el.classList.toggle('enInvalid', !ok);
        return ok;
      };
      const grad = S.edu === '硕士' || S.edu === '博士';
      $id('enSchoolLab').textContent = grad ? '研究生院校' : '学校';
      $id('enMajorLab').textContent = grad ? '研究生专业' : '专业';
      const okS = fill('enSchool', ENTRY2.poolOf(S.edu, 'school'), S.school, '学校');
      const okM = fill('enMajor', ENTRY2.poolOf(S.edu, 'major'), S.major, '专业');
      $id('enUnderRow').style.display = grad ? 'flex' : 'none';
      if (grad) {
        fill('enUnderSchool', ENTRY2.poolOf('本科', 'school'), S.underSchool, '本科院校');
        fill('enUnderMajor', ENTRY2.poolOf('本科', 'major'), S.underMajor, '本科专业');
      }
      $id('enEduHint').textContent = (!okS || !okM)
        ? '⚠ 原学校/专业不适用于' + S.edu + '学历，已清空待选（红框），请从' +
          (S.edu === '专科' ? '高职院校与专科专业目录' : grad ? '研究生院校与研究生专业目录' : '本科院校与本科专业目录') + '中重新选择。'
        : (S.edu === '专科' ? '专科院校为高职院校、专业为专科专业目录（如大数据与审计、护理、机电一体化技术）。'
          : grad ? '硕士/博士须同时登记本科经历与研究生经历，两段教育都会进入人物履历，年龄与学制连续校验。'
          : '本科院校与本科专业目录。');
      $id('enEduHint').style.color = (!okS || !okM) ? '#E45761' : '';
    }
    function renderHomeCities() {
      const cities = (FY.cityMap && FY.cityMap[S.hometownProv]) || [S.hometownProv];
      if (!cities.includes(S.hometownCity)) S.hometownCity = cities[0];
      $id('enHomeCity').innerHTML = cities.map(c =>
        '<option value="' + esc(c) + '"' + (c === S.hometownCity ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
    }
    function summary() {
      const lang = window.__langText({ langs: { dialectRegion: S.dialectRegion, ethnicLang: S.ethnicLang, familiarRegion: S.familiarRegion } });
      const nation = S.nationGroup === '汉族' ? '汉族' : (S.nationDetail || '少数民族（待选具体民族）');
      const grad = S.edu === '硕士' || S.edu === '博士';
      const item = (k, v, step) => '<div data-enjump="' + step + '" title="点此回第' + (step + 1) + '步修改"><label>' + k + '（点改）</label><b>' + esc(v) + '</b></div>';
      $id('enSummary').innerHTML =
        '<div data-enjump="1" title="点此回个人形象修改"><label>头像（点改）</label><img src="' + avatarSrc() + '" alt="摘要头像" style="width:44px;height:52px;object-fit:cover;object-position:top center;border-radius:8px;background:#e8e4dc"></div>' +
        item('姓名 · 性别', (S.name || '未填') + ' · ' + S.sex, 0) +
        item('出生年月 · 年龄', S.birthYear + '年' + S.birthMonth + '月 · ' + ageOf() + ' 岁', 0) +
        item('民族', nation, 0) +
        item('意向方向', S.intent || '综合行政', 0) +
        item('学历 · 学校 · 专业', S.edu + ' · ' + (S.school || '待选学校') + ' · ' + (S.major || '待选专业'), 0) +
        (grad ? item('本科经历', (S.underSchool || '待选') + ' · ' + (S.underMajor || '待选'), 0) : '') +
        item('语言与经历', lang + (S.langOk ? '（普通话已确认）' : '（普通话待确认）'), 2) +
        item('籍贯', S.hometownProv + '·' + S.hometownCity, 3) +
        item('成长环境 · 政治面貌', S.growth + ' · ' + S.politics, 3) +
        item('初始专长', S.specialty, 3) +
        item('生涯难度', S.difficulty, 3) +
        item('可报岗位范围', '九条业务线科员岗位（选岗页按空缺与资格提出）', 0);
      $id('enSummary').querySelectorAll('[data-enjump]').forEach(el => {
        el.onclick = () => { S.step = Number(el.dataset.enjump); sync(); window.scrollTo(0, 0); };
      });
      $id('enAvBig').src = avatarSrc();
      $id('enAvCircle').src = avatarSrc();
      $id('enAvName').textContent = S.name || '未填姓名';
      $id('enAvDesc').textContent = S.avatar.type === 'upload' ? '本地上传头像（已裁剪压缩）'
        : '虚构' + bandName[S.avatar.band || 0] + '形象 ' + ((S.avatar.idx || 0) + 1) + ' · 随年龄段自动切换同序号版本';
    }
    function validateStep(n) {
      if (n === 0) {
        if (!S.name) return { msg: '第1步未完成：请填写姓名', id: 'enName' };
        if (!S.birthYear || !S.birthMonth) return { msg: '第1步未完成：请选择出生年月', id: 'enBirthYear' };
        if (false && S.nationGroup === '少数民族' && !S.nationDetail) return { msg: '第1步未完成：请选择具体民族', id: 'enNationDetail' };
        if (false && window.ENTRY2 && !ENTRY2.validCombo(S.edu, S.school, S.major))
          return { msg: '第1步未完成：' + S.edu + '学历的学校/专业待重新选择（红框）', id: ENTRY2.poolOf(S.edu, 'school').indexOf(S.school) < 0 ? 'enSchool' : 'enMajor' };
        if (false && (S.edu === '硕士' || S.edu === '博士') && window.ENTRY2 &&
            (ENTRY2.poolOf('本科', 'school').indexOf(S.underSchool) < 0 || ENTRY2.poolOf('本科', 'major').indexOf(S.underMajor) < 0))
          return { msg: '第1步未完成：硕士/博士须填写本科院校与本科专业', id: 'enUnderSchool' };
      }
      if (n === 1 && !S.avatar) return { msg: '第2步未完成：请选择个人形象', id: 'enAvGrid' };
      if (n === 2) { S.langOk = true; return null; }
      if (n === 3) return null; /* 背景能力已删, 用默认值 */
      return null;
    }
    function gotoStep(n) {
      if (n > S.step) {
        for (let i = S.step; i < n; i++) {
          const bad = validateStep(i);
          if (bad) { S.step = i; sync(); toast(bad.msg);
            const el = $id(bad.id); if (el) { el.classList.add('enInvalid');
              el.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (el.focus) el.focus();
              setTimeout(() => el.classList.remove('enInvalid'), 2600); }
            return false; }
        }
      }
      S.step = Math.max(0, Math.min(4, n));
      S.maxStep = Math.max(S.maxStep || 0, S.step);
      sync(); window.scrollTo(0, 0);
      return true;
    }
    function sync() {
      saveDraft();
      document.querySelectorAll('[data-seg]').forEach(g => {
        const key = g.dataset.seg;
        g.querySelectorAll('button[data-v]').forEach(b => b.classList.toggle('on', S[key] === b.dataset.v));
      });
      $id('enNationDetailRow').style.display = S.nationGroup === '少数民族' ? 'flex' : 'none';
      const hint = S.nationDetail && ETHNIC_LANG_HINT[S.nationDetail];
      $id('enNationHint').textContent = hint
        ? '该民族常用语言为' + hint + '，但不会自动掌握——如确有语言经历，请在下方「语言与地区经历」中选择'
        : '具体民族只作身份登记，不加分、不设门槛';
      $id('enPoliticsHint').textContent = S.politics === '中共党员'
        ? '将生成合理入党履历（18岁后、开局前入党），党员身份不直接加升官分' : '';
      renderAge(); renderEduOptions(); renderAvatarGrid(); renderHomeCities(); summary();
      document.querySelectorAll('[data-enstep]').forEach(c => c.classList.toggle('on', Number(c.dataset.enstep) === S.step));
      document.querySelectorAll('[data-enstepbtn]').forEach(b => { const i = Number(b.dataset.enstepbtn);
        b.classList.toggle('on', i === S.step);
        b.classList.toggle('done', i !== S.step && i <= (S.maxStep || 0)); });
      $id('enConfirm').textContent = '确认入仕 · 去选岗位';
      $id('enPrev').style.display = S.step > 0 ? 'block' : 'none';
      const _lo = $id('enLangOk'); if (_lo) _lo.checked = !!S.langOk;
    }

    /* ---- 交互绑定 ---- */
    document.querySelectorAll('[data-seg]').forEach(g => {
      const key = g.dataset.seg;
      g.querySelectorAll('button[data-v]').forEach(b => b.onclick = () => {
        const v = b.dataset.v;
        if (key === 'edu') {
          const oldEdu = S.edu;
          /* 本科→硕博：原本科院校专业自动转入本科经历 */
          if (oldEdu === '本科' && (v === '硕士' || v === '博士') && window.ENTRY2 &&
              ENTRY2.poolOf('本科', 'school').indexOf(S.school) >= 0) {
            S.underSchool = S.school; S.underMajor = S.major;
          }
          S.edu = v;
          const r = EDU_AGE[v];
          if (!S.ageTouched) {
            /* 未手动改年龄：默认年龄跟随学历（专科22/本科23/硕士26/博士28） */
            S.birthYear = 2024 - r.def; S.birthMonth = 1;
          } else if (ageOf() < r.min || ageOf() > r.max) {
            S.birthYear = 2024 - r.def - (S.birthMonth > 1 ? 0 : 0);
            if (ageOf() < r.min || ageOf() > r.max) S.birthMonth = 1;
            toast('年龄超出' + v + '学历范围，已调整为推荐 ' + r.def + ' 岁（出生' + S.birthYear + '年' + S.birthMonth + '月）');
          }
          /* 院校专业联动：不适用明确清空待选并高亮提示，适用则保留 */
          if (window.ENTRY2) {
            const badS = ENTRY2.poolOf(v, 'school').indexOf(S.school) < 0;
            const badM = ENTRY2.poolOf(v, 'major').indexOf(S.major) < 0;
            if (badS) S.school = ENTRY2.poolOf(v, 'school')[0];
            if (badM) S.major = ENTRY2.poolOf(v, 'major')[0];
            if (v === '硕士' || v === '博士') {
              const us = ENTRY2.poolOf('本科', 'school'), um = ENTRY2.poolOf('本科', 'major');
              if (!S.underSchool || us.indexOf(S.underSchool) < 0) S.underSchool = us[2];
              if (!S.underMajor || um.indexOf(S.underMajor) < 0) S.underMajor = um[0];
            }
          }
        } else if (key === 'intent') {
          /* FIX3F 意向方向默认组合：仅当当前组合仍是某方向默认值（未手动改过）
             或为空时才换组合，玩家手动选的学校/专业不被覆盖、不锁定 */
          const COMBOS = {
            '本科': { '综合行政': ['中国人民大学', '行政管理'],
              '公安政法': ['中国刑事警察学院', '侦查学'],
              '财政金融': ['江西财经大学', '财政学'],
              '建设规划': ['长沙理工大学', '城乡规划'],
              '民生服务': ['南京大学', '社会工作'] },
            '硕士': { '综合行政': ['中国人民大学', '行政管理'],
              '公安政法': ['中国政法大学', '侦查学'],
              '财政金融': ['中央财经大学', '财政学'],
              '建设规划': ['同济大学', '城乡规划学'],
              '民生服务': ['南京大学', '社会工作'] },
            '博士': { '综合行政': ['中国人民大学', '行政管理'],
              '公安政法': ['中国政法大学', '宪法学与行政法学'],
              '财政金融': ['中央财经大学', '财政学'],
              '建设规划': ['同济大学', '城乡规划学'],
              '民生服务': ['南京大学', '社会学'] },
            '专科': { '综合行政': ['长沙民政职业技术学院', '行政管理'],
              '公安政法': ['长沙民政职业技术学院', '治安管理'],
              '财政金融': ['广东轻工职业技术学院', '大数据与会计'],
              '建设规划': ['上海城建职业学院', '建筑工程技术'],
              '民生服务': ['长沙民政职业技术学院', '社区管理与服务'] },
          };
          const table = COMBOS[S.edu] || COMBOS['本科'];
          const curIsDefault = Object.values(table).some(c => c[0] === S.school && c[1] === S.major);
          S.intent = v;
          const combo = table[v];
          if (combo && (curIsDefault || !S.school || !S.major)) {
            S.school = combo[0]; S.major = combo[1];
            toast('已按「' + v + '」给出默认组合：' + combo[0] + ' · ' + combo[1] + '（可自由修改）');
          } else if (combo) {
            toast('意向方向改为「' + v + '」；你已手动选过学校/专业，保持不变。');
          }
        } else if (key === 'sex') {
          S.sex = v;
          if (window.RELMAP && RELMAP.nameSexMismatch && RELMAP.nameSexMismatch(S.name, v)) {
            S.name = RELMAP.randomName(v);
            const _en = document.getElementById('enName');
            if (_en) _en.value = S.name;
          }
          if (S.avatar.type === 'lib') S.avatar.sex = v;
        } else S[key] = v;
        sync();
      });
    });
    $id('enName').addEventListener('input', e => { S.name = e.target.value.trim(); saveDraft(); summary(); });
    $id('enName').addEventListener('focus', e => setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250));
    $id('enRandName').onclick = () => {
      S.name = window.RELMAP && RELMAP.randomName ? RELMAP.randomName(S.sex) : pick(FY.SURNAMES) + pick(S.sex==='女'?FY.GIVEN_F:FY.GIVEN_M);
      $id('enName').value = S.name; sync();
    };
    $id('enBirthYear').onchange = e => { S.birthYear = Number(e.target.value); S.ageTouched = true; sync(); };
    $id('enBirthMonth').onchange = e => { S.birthMonth = Number(e.target.value); S.ageTouched = true; sync(); };
    $id('enAgeMinus').onclick = () => { const r = EDU_AGE[S.edu]; if (ageOf() > r.min) { S.birthYear += 1; S.ageTouched = true; } sync(); };
    $id('enAgePlus').onclick = () => { const r = EDU_AGE[S.edu]; if (ageOf() < r.max) { S.birthYear -= 1; S.ageTouched = true; } sync(); };
    $id('enNationDetail').onchange = e => { S.nationDetail = e.target.value; sync(); };
    $id('enSchool').onchange = e => { S.school = e.target.value; sync(); };
    $id('enMajor').onchange = e => { S.major = e.target.value; sync(); };
    $id('enUnderSchool').onchange = e => { S.underSchool = e.target.value; sync(); };
    $id('enUnderMajor').onchange = e => { S.underMajor = e.target.value; sync(); };
    $id('enLangOk').onchange = e => { S.langOk = !!e.target.checked; sync(); };
    document.querySelectorAll('[data-enstepbtn]').forEach(b => b.onclick = () => gotoStep(Number(b.dataset.enstepbtn)));
    $id('enPrev').onclick = () => gotoStep(S.step - 1);
    $id('enDialect').onchange = e => { S.dialectRegion = e.target.value; sync(); };
    $id('enEthnicLang').onchange = e => { S.ethnicLang = e.target.value; sync(); };
    $id('enFamiliar').onchange = e => { S.familiarRegion = e.target.value; sync(); };
    $id('enHomeProv').onchange = e => { S.hometownProv = e.target.value; S.hometownCity = ''; sync(); };
    $id('enHomeCity').onchange = e => { S.hometownCity = e.target.value; sync(); };
    $id('enFoldHead').onclick = () => {
      const bodyEl = $id('enFoldBody');
      const open = bodyEl.style.display === 'none';
      bodyEl.style.display = open ? 'block' : 'none';
      $id('enFoldHead').setAttribute('aria-expanded', open ? 'true' : 'false');
      $id('enFoldArrow').textContent = open ? '收起' : '展开';
    };
    $id('enAvRandom').onclick = () => {
      if (window.AV60 && !window.AV60.off) {
        const ch = window.AV60.playerChoices(S.sex);
        const id = ch[Math.floor(Math.random() * ch.length)];
        S.avatar = { type: 'av60', sex: S.sex, identityId: id, avatarSeed: 'av60-' + id };
      } else {
        S.avatar = { type: 'lib', sex: S.sex, band: Math.floor(Math.random() * 3), idx: Math.floor(Math.random() * 6) };
      }
      sync();
    };

    /* 上传 + 裁剪（拖动 + 滑杆缩放，canvas 压到 256×256 纯本地） */
    let crop = null;
    $id('enAvUploadBtn').onclick = () => $id('enAvFile').click();
    $id('enAvFile').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        crop = { img, zoom: 1, ox: 0, oy: 0 };
        $id('enCrop').style.display = 'block';
        $id('enCropZoom').value = '1';
        drawCrop();
        $id('enCrop').scrollIntoView({ block: 'center', behavior: 'smooth' });
      };
      img.src = url;
      e.target.value = '';
    });
    function drawCrop() {
      if (!crop) return;
      const el = $id('enCropImg');
      const scale = Math.max(240 / crop.img.naturalWidth, 240 / crop.img.naturalHeight) * crop.zoom;
      el.src = crop.img.src;
      el.style.width = crop.img.naturalWidth * scale + 'px';
      el.style.height = crop.img.naturalHeight * scale + 'px';
      el.style.transform = 'translate(calc(-50% + ' + crop.ox + 'px), calc(-50% + ' + crop.oy + 'px))';
    }
    $id('enCropZoom').addEventListener('input', e => { if (crop) { crop.zoom = Number(e.target.value); drawCrop(); } });
    (function () {
      const box = $id('enCropBox');
      let drag = null;
      box.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, ox: crop ? crop.ox : 0, oy: crop ? crop.oy : 0 }; box.setPointerCapture(e.pointerId); });
      box.addEventListener('pointermove', e => {
        if (!drag || !crop) return;
        crop.ox = Math.max(-140, Math.min(140, drag.ox + e.clientX - drag.x));
        crop.oy = Math.max(-140, Math.min(140, drag.oy + e.clientY - drag.y));
        drawCrop();
      });
      box.addEventListener('pointerup', () => { drag = null; });
      box.addEventListener('pointercancel', () => { drag = null; });
    })();
    $id('enCropCancel').onclick = () => { crop = null; $id('enCrop').style.display = 'none'; };
    $id('enCropOk').onclick = () => {
      if (!crop) return;
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      const scale = Math.max(256 / crop.img.naturalWidth, 256 / crop.img.naturalHeight) * crop.zoom;
      const w = crop.img.naturalWidth * scale, h = crop.img.naturalHeight * scale;
      ctx.fillStyle = '#e8e4dc'; ctx.fillRect(0, 0, 256, 256);
      ctx.drawImage(crop.img, (256 - w) / 2 + crop.ox * 256 / 240, (256 - h) / 2 + crop.oy * 256 / 240, w, h);
      S.avatar = { type: 'upload', data: c.toDataURL('image/jpeg', 0.85) };
      crop = null;
      $id('enCrop').style.display = 'none';
      sync();
      toast('头像已裁剪保存（本机存档，不上传）');
    };

    /* × 关闭：未填写回封面；已填写确认放弃（草稿暂存，刷新/重进可恢复） */
    $id('enClose').onclick = () => {
      if (!isFilled()) { $id('enCover').classList.add('on'); return; }
      modal('退出入仕登记？',
        '<p style="margin:0;line-height:1.8">已填写内容已存为本机草稿：选「退出并保留草稿」下次进入自动恢复；选「放弃登记」才会清空草稿、不再保留。</p>',
        [{ n: '继续填写', c: 'primary' },
         { n: '退出并保留草稿', fn: () => {
             try { localStorage.setItem(ENTRY_DRAFT_KEY, JSON.stringify(S)); } catch (e) {}
             const cov = document.getElementById('enCover');
             if (cov) cov.classList.add('on');
           } },
         { n: '放弃登记（清空草稿）', fn: () => {
             clearDraft();
             S = JSON.parse(JSON.stringify(defaults));
             renderSetup();
             const cov = document.getElementById('enCover');
             if (cov) cov.classList.add('on');
           } }]);
    };
    $id('enCoverEnter').onclick = () => $id('enCover').classList.remove('on');

    /* 确认入仕：全部字段落入人物数据 */
    $id('enConfirm').onclick = () => {
      S.langOk = true; S.step = 4;
      for (let i = 0; i < 2; i++) { const bad = validateStep(i);
        if (bad) { S.step = i; sync(); toast(bad.msg);
          const el = $id(bad.id); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (el.focus) el.focus(); }
          return; } }
      /* FIX3E F1 有已就任正式档且登记身份不同：必须玩家选择，默认保留原档 */
      try {
        const _sk = (window.__SAVE_KEYS__ && __SAVE_KEYS__.main) || 'fy_v2_save';
        const _exRaw = localStorage.getItem(_sk);
        const _ex = _exRaw ? JSON.parse(_exRaw) : null;
        const _exAppointed = !!(_ex && _ex.player && _ex.player.position && _ex.player.position.org);
        const _same = _exAppointed && _ex.player.name === S.name &&
          String(_ex.player.birthYear || '') === String(S.birthYear || '');
        if (_exAppointed && !_same && !window.__allowReplaceSave) {
          try { localStorage.setItem(ENTRY_DRAFT_KEY, JSON.stringify(S)); } catch (e) {}
          modal('已有正式存档，未覆盖',
            '<p style="margin:0;line-height:1.8">本机已有正式存档「<b>' + _ex.player.name +
            '</b>」（已就任）。本次登记「<b>' + S.name + '</b>」目前只存为草稿，' +
            '没有写入正式存档槽。<br>选「保留原存档」返回存档页继续原局；' +
            '选「替换原存档」会先把原档备份到保留槽，再用本次登记开新局。</p>',
            [{ n: '保留原存档（默认）', c: 'primary', fn: () => {
                window.__pendingSave = _ex;
                if (window.__renderResume) __renderResume(_ex);
                else location.reload();
              } },
             { n: '替换原存档（先备份）', fn: () => {
                try {
                  const _bk = 'fy_v2_save_prev_' + Date.now();
                  localStorage.setItem(_bk, _exRaw);
                  const _bm = localStorage.getItem(_sk + '_meta');
                  if (_bm) localStorage.setItem(_bk + '_meta', _bm);
                  window.__lastPrevSaveKey = _bk;
                } catch (e) {}
                window.__allowReplaceSave = true;
                document.getElementById('enConfirm').click();
              } },
             { n: '继续填写草稿' }]);
          return;
        }
      } catch (e) {}
      const p2 = G.player;
      p2.name = S.name; p2.customName = S.name;
      p2.sex = S.sex; p2.age = ageOf();
      p2.birthYear = S.birthYear; p2.birthMonth = S.birthMonth;
      p2.nationGroup = S.nationGroup;
      p2.nation = S.nationGroup === '汉族' ? '汉族' : S.nationDetail;
      p2.edu = S.edu; p2.school = S.school; p2.major = S.major;
      p2.intent = S.intent || '综合行政'; /* FIX3F 意向方向落人物档案，选岗推荐标记同源 */
      p2.underSchool = (S.edu === '硕士' || S.edu === '博士') ? S.underSchool : '';
      p2.underMajor = (S.edu === '硕士' || S.edu === '博士') ? S.underMajor : '';
      p2.avatar = JSON.parse(JSON.stringify(S.avatar));
      if (window.AV60 && !window.AV60.off && window.G) window.AV60.registerPlayer(window.G);
      p2.langs = { mandarin: true, dialectRegion: S.dialectRegion, ethnicLang: S.ethnicLang, familiarRegion: S.familiarRegion };
      p2.hometownProv = S.hometownProv; p2.hometownCity = S.hometownCity; p2.hometown = S.hometownCity;
      p2.growth = S.growth; p2.politics = S.politics;
      p2.specialty = S.specialty; p2.difficulty = S.difficulty;
      p2.history = p2.history || [];
      if (S.politics === '中共党员') {
        const joinYear = Math.max(p2.birthYear + 18, Math.min(2023, p2.birthYear + 22));
        p2.partyJoinYear = joinYear;
        const joinSchool = (S.underSchool && joinYear <= p2.birthYear + 22) ? S.underSchool : S.school;
        p2.history.push(joinYear + '年6月 · 在' + joinSchool + '学习期间加入中国共产党');
      } else p2.partyJoinYear = null;
      if (S.ethnicLang || S.familiarRegion) {
        p2.history.push('入仕前经历 · ' + window.__langText(p2) + '（语言与地区经历，考核看实际办事结果）');
      }
      /* 籍贯院校落履历: 与人物卡/档案同源字段, 防重复写入 */
      const _eduHist = '教育经历 · ' + S.edu + ' · ' + S.school + ' · ' + S.major +
        ((S.edu === '硕士' || S.edu === '博士') && S.underSchool ? '（本科：' + S.underSchool + ' · ' + S.underMajor + '）' : '');
      if (!p2.history.includes(_eduHist)) p2.history.push(_eduHist);
      const _homeHist = '籍贯 · ' + S.hometownProv + '·' + S.hometownCity;
      if (!p2.history.includes(_homeHist)) p2.history.push(_homeHist);
      p2.attrs.ability = clamp(Math.round(rnd(58, 72)), 40, 92);
      p2.attrs.exec = clamp(Math.round(rnd(55, 70)), 38, 95);
      p2.attrs.bold = clamp(Math.round(rnd(48, 62)), 35, 85);
      p2.attrs.clean = clamp(Math.round(rnd(68, 85)), 30, 95);
      p2.examGrade = '合格';
      p2.career = 0;
      /* 民族身份不加考察分：examPts 保持起点 50.6 不变 */
      clearDraft();
      save();
      renderPost();
    };

    sync();
    if (window.__boot) setTimeout(function () { window.__boot.done(); }, 80);
  }

  function gradeOf(score) {
    return score >= 85 ? '甲等' : score >= 65 ? '乙等' : '丙等';
  }

  /* ================= 选岗（真实行政区划 + 真实机构序列） ================= */
  function areaKey() { return G.post.province + '|' + G.post.city; }
  function areasOfCity() { return (FY.areaMap[areaKey()] || [G.post.city]).filter(a => !/(开发区|功能区|高新区|经济区|管理区|园区|试验区|示范区|风景名胜区|新区)$/.test(a) || a === '滨海新区' || a === '浦东新区'); }
  function citiesOfProvince() { return (FY.cityMap[G.post.province] || [G.post.province]).slice(); }

  function buildGroups() {
    /* 开局选岗扩充：按实际业务单元生成（ENTRYJOBS），每单元 1-3 个科员/民警岗位，
       办件/事件/KPI/风险/晋升按 unitKey 取池；未完成独立玩法的机构列 NPC 不可点。
       乡镇名数据未覆盖：派出所先驻地派出所、乡镇街道通用口径，不编造方位名称。 */
    G.post.groups = window.ENTRYJOBS ? ENTRYJOBS.buildGroups(G.post.area, G.player) : [];
    if (!G.post.__initOpen) { G.post.open = { '公安局': true }; G.post.__initOpen = true; }
  }

  let lastOrgScroll = 0;
  function renderPost() {
    $('#setup').classList.remove('hidden');
    $('#game').classList.add('hidden');
    const p = G.player;
    const groups = G.post.groups || [];
    const playable = groups.filter(g => !g.npc);
    const total = playable.reduce((a, g) => a + g.posts.length, 0);
    const police = playable.find(g => g.name === '公安局');
    const npcCount = groups.filter(g => g.npc).reduce((a, g) => a + (g.npcOrgs || []).length, 0);
    const retained = (window.JOBPOOL_CONFIG && JOBPOOL_CONFIG.retainedPosts) || 160;
    const areas = areasOfCity();
    const cities = citiesOfProvince();
    const kw = (G.post.kw || '').trim();
    const matchPost = (g, po) => !kw || (g.name + po.org + po.sec + po.role + (po.duty || '')).includes(kw);
    const qualOf = po => window.ENTRYJOBS ? ENTRYJOBS.qualCheck(po, p) : { ok: true };

    let html = `<style>
      .jp-wrap{max-width:1180px;margin:0 auto;padding-bottom:118px;box-sizing:border-box}
      .jp-wrap *{box-sizing:border-box;min-width:0}
      .jp-selrow{display:flex;gap:14px;flex-wrap:wrap;margin:10px 0}
      .jp-field{display:flex;align-items:center;gap:8px;flex:1 1 240px}
      .jp-field select{flex:1;min-width:0;min-height:44px;padding:6px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;background:#fff}
      .jp-areas{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
      .jp-searchrow{display:flex;gap:8px;margin:8px 0;align-items:stretch}
      #postSearch{flex:1;min-width:0;min-height:44px;padding:7px 12px;border:1px solid var(--line);border-radius:8px;font:inherit}
      .jp-expandrow{display:flex;gap:8px}
      .jp-expandrow .btn{min-height:44px;white-space:nowrap}
      #orgList{max-height:none;overflow:visible;padding:0 0 96px}
      .jp-card{display:block;width:100%;text-align:left;border:1px solid var(--border,#ECECF1);border-radius:12px;background:#fff;padding:12px;margin:8px 0;cursor:pointer}
      .jp-card.on{border:1.5px solid var(--primary,#6C5CE7);background:var(--primary-light,#F0EDFF)}
      .jp-card.dis{opacity:.6;cursor:not-allowed}
      .jp-row1{display:flex;gap:8px;align-items:flex-start}
      .jp-ico{flex:none;width:34px;height:34px;border-radius:9px;background:var(--primary-light,#F0EDFF);color:var(--primary,#6C5CE7);display:grid;place-items:center;font-weight:400;font-size:15px}
      .jp-title{flex:1;min-width:0;font-size:15px;line-height:1.45;overflow-wrap:anywhere;color:var(--text-main,#24262B)}
      .jp-row2{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 0 42px}
      .jp-row3{margin:7px 0 0 42px;font-size:12.5px;line-height:1.65;color:var(--text-sub,#7A7E89);overflow-wrap:anywhere}
      .jp-select{width:calc(100% - 42px);margin:10px 0 0 42px;min-height:44px;border-radius:10px;border:1px solid var(--primary,#6C5CE7);background:#fff;color:var(--primary,#6C5CE7);font-weight:400;font-size:15px;cursor:pointer}
      .jp-card.on .jp-select{background:var(--primary,#6C5CE7);color:#fff}
      .jp-card.dis .jp-select{border-color:#c9c2d4;color:#8a8496}
      .jp-npc{display:flex;flex-wrap:wrap;gap:6px;padding:10px 12px}
      .jp-npc span{border:1px dashed #cfc6dd;border-radius:999px;padding:4px 10px;font-size:12.5px;color:#8a8496;background:#faf9fc}
      @media (max-width:640px){
        #setupBody{padding:10px 8px 128px!important}
        .jp-selrow{flex-direction:column;gap:8px}
        .jp-field{flex:none;width:100%}
        .jp-field select{width:100%;max-width:none}
        .jp-areas{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
        .jp-areas .chip{width:100%;min-height:40px;white-space:normal;padding:6px 4px}
        .jp-searchrow{flex-direction:column}
        #postSearch{width:100%}
        .jp-expandrow{width:100%}
        .jp-expandrow .btn{flex:1}
        .jp-row2,.jp-row3{margin-left:0}
        .jp-select{width:100%;margin-left:0}
        .org .oh{flex-wrap:wrap}
        .org .oh b{min-width:0;overflow-wrap:anywhere}
      }
    </style>
    <div class="card jp-wrap">
      <div class="ch"><span class="ic green">岗</span><h3>选择开局岗位</h3>
        <span class="tail">人生事业，始于岗位。不同的岗位，代表着不同的资源和挑战。</span></div>
      <p class="sm" style="margin:0 0 8px">按<b>实际业务单元</b>选岗：每个可玩单元有专属办件、事件、考核指标、风险与晋升去向，单元内 1-3 个科员/民警开局岗位。建设与采购权限按岗位不看职级（主官能决策、发改只能审批、公安组织纪检无建设权限；公安只有警务保障涉及装备采购）。法检审判/检察业务岗需法学背景。未完成独立玩法的机构列在最后「NPC机构」，本批不可选。</p>

      <div class="jp-selrow">
        <label class="jp-field"><span class="sm dim">省份</span>
          <select id="selProv">
            ${FY.PROVINCES.map(x => { const lock = /香港|澳门|台湾/.test(x.n); return `<option value="${x.n}" ${x.n === G.post.province ? 'selected' : ''} ${lock ? 'disabled' : ''}>${x.n}${x.n === '台湾省' ? '（数据暂未覆盖，暂未开放）' : lock ? '（不套内地公考体系，暂未开放）' : ''}</option>`; }).join('')}
          </select></label>
        <label class="jp-field"><span class="sm dim">${DIVADAPT.tierLabels({province:G.post.province,city:G.post.city,county:G.post.area})[1]}</span>
          <select id="selCity">
            ${cities.map(x => `<option value="${x}" ${x === G.post.city ? 'selected' : ''}>${x}</option>`).join('')}
          </select></label>
      </div>

      <div class="jp-areas">
        ${areas.map(c => `<button class="chip${c === G.post.area ? ' on' : ''}" data-area="${c}">${c}</button>`).join('')}
      </div>

      <div class="jp-searchrow">
        <input id="postSearch" placeholder="搜索机构、业务单元或岗位，如「刑侦」「预算」「派出所」" value="${kw.replace(/"/g, '&quot;')}">
        <div class="jp-expandrow">
          <button class="btn sm" id="expandAll">全部展开</button>
          <button class="btn sm" id="collapseAll">全部收起</button>
        </div>
      </div>
      <p class="sm dim">${G.post.province} · ${G.post.city} · ${G.post.area} —— 共 ${total} 个开局可选岗、${playable.length} 个可玩机构${npcCount ? '，另有 ' + npcCount + ' 个 NPC 机构分批开放' : ''}${kw ? '；搜索「' + kw + '」匹配 ' + playable.reduce((a, g) => a + g.posts.filter(po => matchPost(g, po)).length, 0) + ' 岗' : ''}。</p>
      <p class="jp-pickhint" id="jpPickHint">尚未选择岗位：点下方岗位卡片选择，选定后底部出现就任按钮。</p>
      <div class="scroll" id="orgList"></div></div>`;
    $('#setupBody').innerHTML = html;

    $('#orgList').innerHTML = groups.map((g, gi) => {
      if (g.npc) {
        const orgs = (g.npcOrgs || []).filter(n => !kw || n.includes(kw));
        if (kw && !orgs.length) return '';
        const open = kw ? true : G.post.open[g.name];
        return `<div class="org"><div class="oh" data-org="i:${gi}"><b>${g.name}</b>
          <span class="tag">NPC机构</span><span class="sm dim">${orgs.length} 个机构 · 本批不可选</span>
          <span class="lk">${open ? '收起' : '展开 ▼'}</span></div>
          ${open ? `<p class="sm dim" style="margin:8px 12px 0">${g.note || ''}</p><div class="jp-npc">${orgs.map(n => `<span>${n} · NPC</span>`).join('')}</div>` : ''}
        </div>`;
      }
      const posts = g.posts.map((po, pi) => ({ po, pi })).filter(x => matchPost(g, x.po));
      if (kw && !posts.length) return '';
      const open = kw ? true : G.post.open[g.name];
      let h = `<div class="org"><div class="oh" data-org="i:${gi}"><b>${g.name}</b>
        <span class="tag">${g.lineLabel || (window.POSTSYS && g.line ? POSTSYS.LINES[g.line].name : '')}</span>
        <span class="sm dim">${g.units} 个业务单元 · ${g.posts.length} 岗</span>
        <span class="lk">${open ? '收起' : '展开 ▼'}</span></div>`;
      if (open) {
        if (g.note) h += `<p class="sm dim" style="margin:8px 12px 0">${g.note}</p>`;
        h += posts.map(({ po, pi }) => {
          const on = G.post.selected && G.post.selected.gi === gi && G.post.selected.pi === pi;
          const q = qualOf(po);
          const fullTitle = `${G.post.area}·${po.org}·${po.sec}·${po.role} · 科员`;
          return `<div class="post job-card jp-card${on ? ' on' : ''}${q.ok ? '' : ' dis'}" data-post="${gi}:${pi}" role="button" aria-label="${fullTitle}">
            <div class="jp-row1"><span class="jp-ico">${po.icon || '岗'}</span><b class="jp-title">${fullTitle}</b></div>
            <div class="jp-row2"><span class="tag">${po.lineLabel || (window.POSTSYS ? POSTSYS.LINES[po.line].name : '')}</span>${(function () {
              const intent = (G.player && G.player.intent) || '';
              const map = { '公安政法': /公安|政法|司法|法院|检察/, '财政金融': /财政|金融|审计|税务/,
                '建设规划': /住建|自然资源|规划|建设|发改/, '民生服务': /民生|民政|人社|卫生|教育|医保/,
                '综合行政': /综合|组织|政府办公室|地方主官/ };
              const re = map[intent];
              const lineTxt = String(po.lineLabel || '') + ' ' + String(po.org || '') + ' ' + String(po.sec || '');
              return (re && re.test(lineTxt))
                ? '<span class="tag" style="background:#F0EDFF;color:#6D5BD6;border-color:#D8D0FF">意向推荐</span>' : '';
            })()}<span class="tag">${po.kind === 'town' ? '乡镇（街道）机构' : '区县机构'}</span><span class="tag">业务单元：${po.sec}</span></div>
            <div class="jp-row3">岗位类型：${po.type} · 含权量：${po.power.toFixed(2)}<br>
              职责：${po.duty}<br>考核：${po.kpi} · 风险：${po.risk}${po.qualNote ? '<br>' + po.qualNote : ''}${q.ok ? '' : '<br><span style="color:#a5463e">不可报：' + q.reason + '</span>'}</div>
            <button class="jp-select" data-select="${gi}:${pi}">${on ? '已选择' : q.ok ? '选择' : '不可报（资格不符）'}</button>
          </div>`;
        }).join('');
      }
      return h + '</div>';
    }).join('') || '<p class="sm dim" style="padding:12px">没有匹配的岗位，换个关键词试试。</p>';

    const sel = G.post.selected;
    const bar = $('#takeBar');
    bar.classList.toggle('hidden', !sel); /* 未选岗位不悬浮遮挡搜索框/展开收起，提示走列表内联 */
    bar.classList.toggle('dis', !sel);
    const hint = $('#jpPickHint');
    if (hint) hint.textContent = sel
      ? '已选择岗位，可点底部就任按钮确认，或继续比较其他岗位；点右上角×可回入仕登记修改，已选岗位保留。'
      : '尚未选择岗位：点下方岗位卡片选择，选定后底部出现就任按钮。';
    bar.textContent = sel
      ? `就任「${G.post.province}·${G.post.city}·${G.post.area}·${sel.org}·${sel.sec}·${sel.role} · 科员」`
      : '请选择一个岗位';
    bar.onclick = () => {
      if (!G.post.selected) return;
      const s = G.post.selected;
      modal('确认就任岗位',
        `<div style="font-size:13.5px;line-height:1.85">
          <div><b>就任岗位：</b>${G.post.province}·${G.post.city}·${G.post.area}·${s.org}·${s.sec}·${s.role} · 一级科员</div>
          <div><b>业务线：</b>${s.lineLabel || (window.POSTSYS ? POSTSYS.LINES[s.line].name : '')}（业务单元：${s.sec}）</div>
          <div><b>岗位类型与权限：</b>${s.type}</div>
          <div><b>含权量：</b>${s.power.toFixed(2)}</div>
          <div><b>职责：</b>${s.duty}</div>
          <div><b>考核指标：</b>${s.kpi}</div>
          <div><b>专属风险：</b>${s.risk}</div>
          <div><b>晋升/交流去向：</b>${s.promo}</div>
          ${s.qualNote ? `<div><b>资格说明：</b>${s.qualNote}</div>` : ''}
          <p class="sm dim" style="margin:8px 0 0">确认后档案转入该单位报到；选岗决定开局业务线与办件池，后续可通过组织任用、交流、公开选调调整。</p>
        </div>`,
        [{ n: '确认就任', c: 'primary', fn: () => takePost() }, { n: '再看看' }]);
    };

    $('#selProv').onchange = e => {
      G.post.province = e.target.value;
      const cs = (FY.cityMap[G.post.province] || [G.post.province]);
      G.post.city = cs[0];
      const as = areasOfCity();
      G.post.area = as[0];
      G.post.selected = null; G.post.open = { '公安局': true };
      buildGroups(); renderPost();
    };
    $('#selCity').onchange = e => {
      G.post.city = e.target.value;
      const as = areasOfCity();
      G.post.area = as[0];
      G.post.selected = null; G.post.open = { '公安局': true };
      buildGroups(); renderPost();
    };
    $$('[data-area]').forEach(b => b.onclick = () => {
      G.post.area = b.dataset.area; G.post.selected = null; G.post.open = { '公安局': true };
      buildGroups(); renderPost();
    });
    $$('[data-org]').forEach(e => e.onclick = () => {
      const gi = Number(e.dataset.org.split(':')[1]);
      const name = groups[gi].name;
      G.post.open[name] = !G.post.open[name];
      renderPost();
    });
    const pickPost = (gi, pi) => {
      const po = groups[gi].posts[pi];
      const q = qualOf(po);
      if (!q.ok) { toast(q.reason); return; }
      G.post.selected = Object.assign({ gi, pi }, po);
      renderPost();
    };
    $$('[data-post]').forEach(e => e.onclick = ev => {
      ev.stopPropagation();
      const [gi, pi] = e.dataset.post.split(':').map(Number);
      pickPost(gi, pi);
    });
    $('#expandAll').onclick = () => { groups.forEach(g => G.post.open[g.name] = true); renderPost(); };
    $('#collapseAll').onclick = () => { G.post.open = {}; renderPost(); };
    window.scrollTo(0, lastOrgScroll || 0);
    window.onscroll = () => { lastOrgScroll = window.scrollY; };

    const ps = $('#postSearch');
    if (ps) ps.oninput = e => {
      G.post.kw = e.target.value;
      const pos = e.target.selectionStart;
      renderPost();
      const el2 = $('#postSearch');
      if (el2) { el2.focus(); try { el2.setSelectionRange(pos, pos); } catch (_) {} }
    };
  }

  function takePost() {
    const s = G.post.selected;
    const p = G.player;
    p.position = {
      province: G.post.province, city: G.post.city, county: G.post.area,
      org: s.org, sub: s.sub || '', sec: s.sec, role: '科员', title: '一级科员',
      type: s.type, power: s.power, kind: s.kind, line: s.line || 'local', perm: s.perm || null,
      unitKey: s.unitKey || null, roleName: s.role || '', unit: s.sec,
    };
    (function () { var c = DIVADAPT.posCodes(p.position);
      p.position.provinceCode = c.provinceCode; p.position.cityCode = c.cityCode;
      p.position.countyCode = c.countyCode; p.position.divisionCode = c.countyCode; })();
    p.tenure = 0; p.tenureInLevel = 0; p.postStartAbs = G.year * 12 + G.month;
    seedNews(s.line || 'local');
    if (window.TASK) TASK.init(G, p.level || 0);
    const full = `${G.post.province}·${G.post.city}·${G.post.area}·${s.org}${s.sub ? '·' + s.sub : ''}·${s.sec}${s.role ? '·' + s.role : ''}`;
    if (window.AP) AP.push(G, '任', p.name, '待分配', s.org + '·' + s.sec + '·科员', 'self');
    p.history.push(`${G.year}年${G.month}月 · 就任 ${full} · 一级科员`);
    /* 科室名与机构名重复时只显示一次 */
    const orgClean = String(s.org || '').replace(/（[^）]*）/g, '');
    const secShow = (s.sec === s.org || s.sec === orgClean) ? '' : '·' + s.sec;
    addNews(`你到 ${G.post.area}·${s.org}${secShow} 报到，任一级科员。`);
    save();
    $('#setup').classList.add('hidden');
    $('#takeBar').classList.add('hidden');
    renderGame();
    if (window.CAREER) CAREER.show({ mode: '入职', fromTitle: '新录用人员', fromUnit: '公开招考录用',
      fromLevel: 0, toTitle: '一级科员', toDuty: s.role || '科员', toRank: '一级科员',
      toUnit: (G.post.province === G.post.city ? G.post.province : G.post.province + G.post.city) + G.post.area + s.org + '·' + s.sec,
      toPost: s.role || '科员', toArea: G.post.area, toProvince: G.post.province, toCity: G.post.city, toOrg: s.org, toSec: s.sec, toLevel: 0,
      toLine: s.line || 'local', basis: '公开招考录用，档案转入、报到登记完成；任职区划代码 ' + (p.position.countyCode || '') + '，' + DIVISION.DATA_BASIS });
    else toast('已就任：' + s.org + '·' + s.sec);
  }

  /* ================= 职位库（晋升时自己挑） ================= */
  const JOB = {};

  /* 每个职级可去的职位池：同单位内晋升 + 跨单位平调/上调 */
  /* 职位池改为动态生成：调 window.JOBPOOL.poolFor(职级, 行政区名) */
  JOB.POOL = new Proxy({}, {
    get(_, lv) {
      const area = window.JOBPOOL && JOBPOOL.areaOf ? JOBPOOL.areaOf(G) : '';
      return (window.JOBPOOL ? JOBPOOL.poolFor(Number(lv), area) : []);
    },
    has() { return true; },
  });;

  function jobPoolLegacy(level) {
    const p = G.player;
    const pos = p.position || {};
    const area = pos.county || '本地';
    const city = pos.city || '本市';
    const prov = pos.province || '本省';
    /* 区县名去掉后缀，再拼「XX县人民医院」这类单位 */
    const areaBase = area.replace(/(区|县|市|旗|林区)$/, '');
    const suffix = (area.match(/(区|县|市|旗|林区)$/) || [, ''])[1];
    const town = areaBase + (suffix === '区' ? '街道' : '乡');
    return (JOB.POOL[level] || []).map(j => {
      let unit = '';
      let orgName = pos.org || '机关';
      let secName = pos.sec || '综合科';
      if (j.org === '本机关') {
        unit = area + '·' + orgName + '·' + (j.sec === '同上' ? secName : j.sec);
        orgName = orgName;
      } else if (j.org === '街道乡镇') {
        orgName = town;
        unit = area + '·' + town + '（' + j.title.replace(/副?乡长|乡党委书记/, '党政办') + '）';
      } else if (j.org === '县委办公室') {
        orgName = '县委办公室';
        unit = area + '·县委办公室';
      } else if (j.org === '区县人民政府') {
        orgName = area + '人民政府';
        unit = areaBase + (suffix === '区' ? '区' : '县') + '人民政府';
      } else if (j.org === '县委') {
        orgName = '县委';
        unit = area + '·县委';
      } else if (j.org === '上级市局') {
        orgName = orgName;
        unit = city + '·' + orgName;
      } else if (j.org === '市人民政府') {
        orgName = city + '人民政府';
        unit = city + '人民政府';
      } else if (j.org === '市委') {
        orgName = city + '市委';
        unit = city + '市委';
      } else if (j.org === '市委办公室') {
        orgName = city + '市委办公室';
        unit = city + '·市委办公室';
      } else if (j.org === '自治州人民政府') {
        orgName = city + '人民政府';
        unit = city + '人民政府';
      } else if (j.org === '省人民政府') {
        orgName = prov + '人民政府';
        unit = prov + '人民政府';
      } else if (j.org === '省委') {
        orgName = prov + '省委';
        unit = prov + '·省委·' + j.sec;
      } else if (j.org === '省直部门') {
        orgName = prov + '·' + orgName;
        unit = prov + '·' + orgName;
      } else if (j.org === '省发展和改革委员会') {
        orgName = prov + '发展和改革委员会';
        unit = prov + '·发展和改革委员会';
      } else if (j.org === '省会市委') {
        orgName = city + '市委';
        unit = city + '市委';
      } else if (j.org === '省人大常委会') {
        orgName = prov + '人大常委会';
        unit = prov + '人大常委会';
      } else if (j.org === '省政协') {
        orgName = prov + '政协';
        unit = prov + '政协';
      } else if (j.org === '区人民法院') {
        orgName = area + '人民法院';
        unit = area + '人民法院';
      } else if (j.org === '市中级人民法院') {
        orgName = city + '中级人民法院';
        unit = city + '中级人民法院';
      } else if (j.org === '区县部门') {
        orgName = orgName;
        unit = area + '·' + orgName;
      } else {
        unit = area + '·' + orgName;
      }
      return Object.assign({}, j, { level, unit, orgName, secName });

    });
  }

  /* 晋升时：弹出职位选择器，由玩家自己挑 */
  /* 选岗机制：空缺产生→资格过滤→组织提出1-3个去向（或公开选调单列）
     →玩家表达意愿/接受安排。取消随机抽14-18个任意挑选；
     未出缺岗位不进列表；法检等专业岗位须相应任职条件；
     跨业务线须组织安排与经历依据，解读面板安排原因写清。 */
  function jobEligible(level, mode) {
    const p = G.player, pos = p.position || {};
    const cur = window.POSTSYS ? POSTSYS.classify(G) : { line: 'local' };
    const wish = G.wish || (G.wish = { line: '', area: '', kind: '' });
    const raw = (window.buildJobPool ? buildJobPool(G, level) : jobPoolLegacy(level));
    const legalFiltered = raw.filter(j => /法院|检察院/.test(j.t || j.title || '')).length;
    const major = p.major || (p.profile && p.profile.major) || '';
    const hasLegal = /法学|法律/.test(major) || /法院|检察/.test(pos.org || '');
    let jobs = raw.map(j => window.POSTSYS ? POSTSYS.annotateJob(G, j) : j).filter(Boolean);
    const seen = new Set();
    jobs = jobs.filter(j => {
      const k = (window.__normJobTitle ? __normJobTitle(j.t || j.title) : (j.t || j.title)) + '|' + j.unit;
      if (seen.has(k)) return false; seen.add(k); return true;
    });
    /* 专业资格：法检岗位无法律背景/法检经历一律过滤（公安干部不能任意改任法院院长） */
    jobs = jobs.filter(j => !/法院|检察院/.test(j.t || j.title || '') || hasLegal);
    /* 回避(《党政领导干部任职回避暂行规定》): 不得在本人成长地担任县(市)党委/政府
       及纪检监察、组织、人事、公安、检察院、法院等部门主要领导; 籍贯市同口径,
       副职与一般干部不受此限。异地任职本身不设籍贯门槛。 */
    if (p.hometown) jobs = jobs.filter(j => {
      const unit = String(j.unit || ''), title = String(j.t || j.title || '');
      if (!unit.includes(p.hometown)) return true;
      const chief = (/书记$|长$|主任$/.test(title) && !/副/.test(title));
      const keyDept = /纪委|监委|组织部|人事|公安局|检察院|法院/.test(unit + title);
      return !(chief || (keyDept && /书记|局长|部长|主任|院长|检察长/.test(title) && !/副/.test(title)));
    });
    const ctx = window.__transferCtx || {};
    const isPromotion = level > (p.level || 0);
    if (isPromotion) {
      const needM = window.__termNeed ? __termNeed(p.level || 0) : 24;
      const waiver = G.breakPromoActive ? 12 : 0;
      if ((p.tenureInLevel || 0) < needM - waiver)
        return { jobs: [], legalFiltered,
          reason: '任现职 ' + (p.tenureInLevel || 0) + ' 个月，未满晋升年限要求 ' + needM + ' 个月'
            + (waiver ? '（破格只破12个月，仍差 ' + (needM - waiver - (p.tenureInLevel || 0)) + ' 个月）'
                      : '（还差 ' + (needM - (p.tenureInLevel || 0)) + ' 个月）')
            + '，年限门槛拦截提拔去向；先在本岗积累，考核与晋升资格卡可查八项条件。' };
    }
    const frozen = p.clueFreezeUntil && (G.year * 12 + G.month) < p.clueFreezeUntil;
    if (isPromotion && frozen) return { jobs: [], legalFiltered, reason: '有未结问题线索，任职冻结期间不提出提拔去向。' };
    if (isPromotion && mode !== 'public') {
      const vac = G.vacancy && G.vacancy.level === level ? G.vacancy : null;
      if (!vac) return { jobs: [], legalFiltered,
        reason: '当前没有' + RANK.byIndex(level).name + '职数空缺——未出缺的岗位不得进入可选列表。等组织架构岗位出缺（退休/调离/新设）后，组织再提出去向。' };
      const vj = jobs.find(j => (j.t || j.title) === vac.job.title) ||
        Object.assign({}, vac.job, { t: vac.job.title, unit: vac.job.unit, level });
      vj.__vacReason = vac.reason; vj.__qual = '职数已出缺 · 八项条件核对通过';
      return { jobs: [vj], legalFiltered, reason: '' };
    }
    const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h) % 100 / 100; };
    jobs.forEach(j => {
      let score = hash((j.t || j.title) + '|' + j.unit + '|' + (G.seed || 0));
      if (j.line === cur.line) score += 3;                    /* 条条部门本系统内优先 */
      if (wish.line && j.line === wish.line) score += 2;      /* 个人意愿影响组织考虑 */
      if (wish.area === 'local' && !/异地|外省/.test(j.unit || '')) score += 1;
      if (wish.area === 'away' && /异地|外省|交流/.test((j.unit || '') + (j.note || ''))) score += 1;
      if (wish.kind === 'grass' && /乡镇|街道|县|区/.test(j.unit || '')) score += 1;
      if (wish.kind === 'organ' && /部|厅|局|委|办/.test(j.unit || '')) score += 1;
      if (j.line !== cur.line && j.line !== 'local') score -= 1.5; /* 跨线需依据，排序靠后 */
      j.__score = score;
      j.__vacReason = mode === 'public' ? '公开选调岗位（竞争上岗，单列）'
        : ctx.type === '降职' ? '组织调整出缺（降职使用）'
        : '组织调整出缺（轮岗交流/任期调整）';
      j.__qual = '职级符合 · 任职年限已核 · ' + (j.line === cur.line ? '本系统内晋升/交流'
        : '跨业务线：组织安排，依据为' + (wish.line === j.line ? '个人意愿与专业背景匹配' : '多岗位历练需要') + '（解读面板写明）') +
        ' · 回避核查通过 · 廉洁无未结线索 · 职数已出缺';
      if (/信访|民族|宗教|边疆|统战/.test((j.t || j.title || '') + (j.unit || '') + (j.note || ''))) {
        const hasLang = p.langs && (p.langs.ethnicLang || p.langs.dialectRegion || p.langs.familiarRegion);
        j.__qual += hasLang ? ' · 语言匹配：具备语言/地区经历，群众沟通占优'
          : ' · 语言提示：该岗群众沟通多，无对应语言时配翻译/当地干部协助（非民族门槛）';
        if (hasLang) j.__score += 0.5;
      }
    });
    jobs.sort((x, y) => y.__score - x.__score);
    let top = jobs.slice(0, 8); /* SELFREC1227B 组织去向扩到5-8个 */
    if (wish.line && mode !== 'public' && !top.some(j => j.line === wish.line)) {
      const best = jobs.find(j => j.line === wish.line);
      if (best) top = top.slice(0, 7).concat([best]);
    }
    return { jobs: top, legalFiltered, reason: '' };
  }
  window.__jobEligible = jobEligible;
  function openJobPicker(level, mode) {
    const p = G.player;
    const wish = G.wish || (G.wish = { line: '', area: '', kind: '' });
    const res = jobEligible(level, mode);
    const jobs = res.jobs;
    const lv = RANK.byIndex(level);
    const orgScale = j => /中央|部委/.test(j.unit || '') ? '中央机关'
      : /省/.test(j.unit || '') ? DIVL.province + '机构' : /市|州|盟/.test(j.unit || '') ? DIVL.city + '机构'
      : /乡镇|街道/.test(j.unit || '') ? '乡镇（街道）' : '区县机构';
    const lineOpts = [['', '意向：服从组织安排']].concat(
      (window.POSTSYS ? POSTSYS.LINE_ORDER.map(k => [k, '意向：' + POSTSYS.LINES[k].name]) : []));
    const body = `
      <p class="sm dim" style="margin:0 0 10px">${window.__transferCtx ? '考核结果：<b>' + window.__transferCtx.type + '</b>（政绩 ' + window.__transferCtx.score + ' 分·' + window.__transferCtx.band + '）。' : ''}
      组织提出 <b>5-8 个</b>符合资格且已出缺的去向供表达意向，不能任意挑选全省同级岗位；
      你可以表达个人意愿，组织会考虑，但不保证。公开选调/竞争上岗单列。</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
        <select id="wishLine" style="flex:1;min-width:140px;min-height:40px;border:1px solid var(--border);border-radius:10px;padding:6px 9px;font:inherit;background:#fff">
          ${lineOpts.map(o => `<option value="${o[0]}" ${wish.line === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}
        </select>
        <button class="btn sm ${wish.area === 'local' ? 'primary' : ''}" data-wish="area:local" style="min-height:40px">意向本地</button>
        <button class="btn sm ${wish.area === 'away' ? 'primary' : ''}" data-wish="area:away" style="min-height:40px">意向异地交流</button>
        <button class="btn sm ${wish.kind === 'grass' ? 'primary' : ''}" data-wish="kind:grass" style="min-height:40px">意向基层</button>
        <button class="btn sm ${wish.kind === 'organ' ? 'primary' : ''}" data-wish="kind:organ" style="min-height:40px">意向机关</button>
      </div>
      ${jobs.length ? `<div style="display:flex;flex-direction:column;gap:8px;max-height:52vh;overflow-y:auto;padding-right:4px">
        ${jobs.map((j, idx) => `
        <div style="border:1px solid var(--border);border-radius:12px;padding:11px 14px;background:#fff;cursor:pointer"
             class="jobOpt" data-job="${idx}">
          <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap">
            <b style="color:var(--text-main);font-size:17px">${j.t || j.title}</b>
            <span class="tag" style="font-size:11px">${window.POSTSYS && POSTSYS.LINES[j.line] ? POSTSYS.LINES[j.line].name : ''}</span>
            <span class="tag" style="font-size:11px">${window.POSTSYS ? POSTSYS.PERM_NAME[j.perm] : ''}</span>
            <span style="margin-left:auto" class="sm dim">${j.unit}</span>
          </div>
          <div class="sm dim" style="margin-top:4px;line-height:1.7">
            机构规格：${orgScale(j)} · 职务：${j.t || j.title} · 个人职级：${lv.name}<br>
            出缺：${j.__vacReason || '职数已出缺'}<br>资格核对：${j.__qual || ''}<br>${j.note || ''}
          </div>
        </div>`).join('')}
      </div>` : `<div class="note" style="line-height:1.8">${res.reason || '暂无符合资格的出缺去向。'}</div>`}
      <p class="sm dim" style="margin-top:10px">资格过滤说明：法检等专业岗位须法律专业背景或法检经历，本轮已过滤 ${res.legalFiltered || 0} 个法检模板；
      公安干部不能仅因职级达到就改任法院院长。条条部门原则上本系统内晋升，跨业务线须组织安排与经历依据。</p>
      <button class="btn sm" id="btnPublicSel" style="min-height:44px">${mode === 'public' ? '返回组织提出去向（5-8个）' : '查看公开选调 / 竞争上岗（单列）'}</button>`;
    modal(`${window.__transferCtx ? window.__transferCtx.type + ' · 组织提出去向' : '组织提出去向'} · ${lv.name}`, body,
      [{ n: '让我再想想', fn: () => { G.player.transferDeferUntil = G.year * 12 + G.month + 3; window.__transferCtx = null; toast('暂缓，3个月后再议'); } }]);
    setTimeout(() => {
      document.querySelectorAll('.jobOpt').forEach(el => {
        el.onclick = () => {
          const j = jobs[Number(el.dataset.job)];
          document.getElementById('modalHost').innerHTML = '';
          takeJob(j);
        };
      });
      const wl = document.getElementById('wishLine');
      if (wl) wl.onchange = () => { wish.line = wl.value; save(); openJobPicker(level, mode); };
      document.querySelectorAll('[data-wish]').forEach(b => b.onclick = () => {
        const [k, v] = b.dataset.wish.split(':');
        wish[k] = wish[k] === v ? '' : v; save(); openJobPicker(level, mode);
      });
      const bp = document.getElementById('btnPublicSel');
      if (bp) bp.onclick = () => openJobPicker(level, mode === 'public' ? '' : 'public');
    }, 30);
  }

  window.__openJobPickerForTest = openJobPicker;
  function takeJob(j, isVirtual) {
    const p = G.player;
    const _from = { level: p.level || 0, title: (p.position && p.position.title) || '',
      unit: (p.position && (p.position.unitNow || p.position.org)) || '',
      line: p.position && p.position.line, tenure: p.tenureInLevel || 0 };
    const lv = RANK.byIndex(j.level);
    const kindFromTitle = /法院|检察/.test(j.title) ? 'other'
      : /党委书记|副书记|组织部|宣传部|政法委/.test(j.title) ? 'party'
      : /市长|县长|乡长|局长|主任|科长|副科长|科员/.test(j.title) ? 'gov' : (p.position && p.position.kind) || 'gov';
    p.position = Object.assign({}, p.position || {}, {
      rankTitle: j.t || j.title, title: j.t || j.title, unitNow: j.unit, kind: kindFromTitle,
      orgNow: j.orgName || j.org, secNow: j.sec,
      province: j.province || (p.position && p.position.province),
      city: j.city || (p.position && p.position.city),
      county: j.area || (p.position && p.position.county),
      org: j.orgName || j.org,
      line: j.line || (window.POSTSYS ? POSTSYS.classify(G).line : 'local'),
      perm: j.perm || null,
    });
    if (j.province && j.province !== (G.player.position || {}).province) G.townGrid = null;
    if (j.area && j.area !== (G.player.position || {}).county && j.level >= 3) G.townGrid = null;
    if (window.__planState) { window.__planState.lineKey = ''; window.__planState.layer = null; window.__planState.tool = null; window.__planState.op = null; }
    p.level = j.level;
    p.rank = lv.name;
    p.sidelined = !!isVirtual;
    if (isVirtual) G.leaderCache = null; /* 换了虚职，直接领导换人 */
    p.rankId = j.title;
    p.stage = j.level;
    p.tenureInLevel = 0; p.virtualMonths = 0; p.postStartAbs = G.year * 12 + G.month;
    if (window.TASK) TASK.init(G, j.level);
    p.promos = p.promos || [];
    p.promos.push({ date: `${G.year}年${G.month}月`, level: j.level, name: lv.name, title: j.t || j.title, unit: j.unit });
    /* 任免通知留档（本人） */
    const ctx = window.__transferCtx || { type: '', score: '-', band: '-', rel: '-', favor: '-', leaderName: '', note: '' };
    window.__transferCtx = null;
    /* 旧职务快照: 任职变更保存formatPostName快照,绝不undefined */
    if (!ctx.fromTitle || /undefined|null|NaN/.test(String(ctx.fromTitle)))
      ctx.fromTitle = _from.title || '原任职务（旧档未记录）';
    if (!ctx.type) ctx.type = j.level > _from.level ? '提拔任职' : j.level < _from.level ? '降职' : '平调';
    if (j.level < _from.level && /提拔|升职/.test(ctx.type)) ctx.type = '降职（组织调整）';
    if (j.level > _from.level && ctx.type === '平调') ctx.type = '提拔任职';
    const apKind = ctx.type.indexOf('降') >= 0 && ctx.type !== '明升暗降' ? '降' : ctx.type.indexOf('平') >= 0 ? '平' : ctx.type === '明升暗降' ? '调' : '升';
    if (window.AP) AP.push(G, apKind, p.name, ctx.fromTitle, (j.t || j.title) + '（' + j.unit + '）', 'self');
    p.history.push(`${G.year}年${G.month}月 · ${ctx.type} · ${ctx.fromTitle} → ${j.t || j.title}（${j.unit}，${lv.name}）`);
    addNews(`${G.year}年${G.month}月 · 任免：${ctx.type}，任${j.t || j.title}（${j.unit}）`);
    if (window.CONC) { try { CONC.onTakeJob(G, j, _from, ctx); } catch (e) {} }
    if (window.SCENE_ANIM && _from.unit && j.unit && _from.unit !== j.unit)
      setTimeout(function () { SCENE_ANIM.play(G, 'reportIn'); }, 2600);
    save();
    renderGame();
    transferNotice(ctx, ctx.fromTitle, j.t || j.title, j.unit, j.level, _from);
  }

  /* ================= 主界面 ================= */
  /* 底栏固定8格；其余入口全部收进「更多」两列网格。页面 key 不变，老存档/旧入口照常。 */
  const TAB = [
    ['task', '务', '任务'], ['gov', '政', '政务'], ['org', '构', '组织架构'], ['plan', '建', '建设'],
    ['life', '生', '人生'], ['news', '动', '动态'], ['more', '更', '更多'], /* DYNTAB-1227 七格 */
  ];
  /* 入口按岗位显隐：无关入口不显示（不是灰掉）。底栏五格不变，
     更多里只留本岗相关项；老存档停留在已隐藏页面时自动回「更多」。 */
  function pageAllowed(k) {
    const pc = window.POSTSYS ? POSTSYS.classify(G) : { line: 'local', perm: 'decide' };
    const lv = (G.player && G.player.level) || 0;
    const line = pc.line;
    const lines = window.CONC ? CONC.effectiveLines(G) : [line];
    const hasLine = arr => arr.some(x => lines.includes(x));
    switch (k) {
      case 'faction': return true; 
      case 'county': return hasLine(['local', 'develop', 'finance', 'resource', 'housing', 'livelihood']);
      case 'appoint': return lv >= 3 || hasLine(['org', 'local', 'discipline']);
      case 'discipline': return true; 
      case 'transfer': return true; 
      case 'project': return hasLine(['local', 'develop']) || (lines.includes('finance') && lv >= 4);
      case 'plan': return true; /* FIX3H 建设入口全岗位可见，权限在页内分层 */
      default: return true;
    }
  }
  window.__pageAllowed = pageAllowed;
  const MORE = [
    ['market', '市', '市场'], ['rank', '榜', '排行'], ['chron', '动', '动态'],
    ['home', '首', '首页'], ['web', '网', '政府网站'], ['faction', '背', '干部背景'], ['city', '省', '省份排行'],
    ['county', '县', '区县数据'], ['people', '人', '人物关系'], ['social', '往', '人际往来'], 
    ['discipline', '纪', '纪律审查'], ['transfer', '调', '人事调动'], ['project', '商', '招商引资'], ['archive', '档', '政绩档案'], ['career', '纪', '履职纪事'], ['second', '借', '借调'],
    ['map', '图', '全国地图'], ['plan', '规', '城市建设'], ['tutor', '册', '教程'], ['updates', '新', '历次更新'],
  ];

  function renderGame() {
    /* DAILYP1C: 渲染前按level同步rank,残留一级科员不得压过省委书记等现级别 */
    try { if (window.REG && REG.syncRank) REG.syncRank(G); } catch (e) {}
    repairTenure(G);
    /* 保滚动: 同页局部更新/整页重渲染不重置scrollY(切页才回顶部) */
    const __scrollY = window.scrollY || 0;
    const __samePage = window.__lastRenderPage === PAGE;
    window.__lastRenderPage = PAGE;
    if (window.__boot) window.__boot.set(75, '渲染界面…');
    /* 欢迎横幅只显示一次，之后不再常驻；离开城市规划页自动退出地图全屏 */
    try {
      const nb = document.getElementById('noticeBar');
      if (nb) {
        if (localStorage.getItem('fy_welcome_seen') === '1' && window.__welcomePage !== PAGE) nb.style.display = 'none';
        else if (localStorage.getItem('fy_welcome_seen') !== '1') {
          nb.style.display = '';
          localStorage.setItem('fy_welcome_seen', '1');
          window.__welcomePage = PAGE;
        }
      }
    } catch (e) {}
    if (PAGE !== 'plan') document.body.classList.remove('planFS');
    const p0 = G.player;
    /* 旧存档财政校正：旧版 cardCore 渲染时把 finance 写成负数，读档后恢复到与职级匹配的合理值 */
    if (!isFinite(G.finance) || G.finance < 0) {
      G.finance = Math.round((3 + ((p0 && p0.level) || 0) * 1.5) * 100) / 100;
    }
    /* 风险审查：>=80 直接双开结束；>=70 强制问话 */
    if (window.DC && !G.disc && !G.over) {
      const r0 = DC.risk(G);
      if (r0 >= 80) {
        G.over = 'double';
      } else if (r0 >= 70) {
        DC.start(G);
      }
    }
    if (G.over) {
      document.getElementById('discHost').innerHTML = DC.renderEnding(G, G.over);
      return;
    }
    $('#game').classList.remove('hidden');
    $('#setup').classList.add('hidden');
    /* 隐藏登录/存档确认页（否则会盖住游戏，导致点不动） */
    (function () {
      const ah = document.getElementById('authHost');
      if (ah) { ah.style.display = 'none'; ah.innerHTML = ''; }
      const dh = document.getElementById('discHost');
      if (dh) dh.style.display = '';   /* 纪律审查层由 DC 控制 */
    })();
    const p = G.player;
    { const _apT = '行动点 ' + p.ap + '/' + p.apMax; const _apE = $('#apLabel'); if (_apE && _apE.textContent !== _apT) _apE.textContent = _apT; }
    /* 行动点用完 → 高亮提示推进 */
    (function () {
      const el = document.getElementById('apLabel');
      if (!el) return;
      if ((p.ap || 0) <= 0) {
        el.style.background = '#fdf0e8';
        el.style.color = '#a5463e';
        el.style.fontWeight = '400'; el.style.fontSize = '15px';
        el.title = '行动点用完，点「推进一月」结算';
      } else {
        el.style.background = '';
        el.style.color = '';
        el.style.fontWeight = '';
        el.title = '';
      }
    })();
    { const _dT = dateStr(); const _dE = $('#dateLabel'); if (_dE && _dE.textContent !== _dT) _dE.textContent = _dT; }
    if (window.CONC) CONC.syncTop(G);
    G.busy = G.busy || { pending: 6, meeting: 1, project: 2, week: '0/6', appoint: 0 };
    if (G.busy.petition == null) G.busy.petition = Math.max(0, Math.round((100 - (G.stable || 80)) / 6));
    try { ensureCarPlatform(); } catch (e) { /* 公车台账补齐失败不挡主界面 */ }
    const govBadge = (G.busy.pending || 0) + (G.busy.meeting || 0) + (G.busy.appoint || 0);
    if (MORE.some(m => m[0] === PAGE) && !pageAllowed(PAGE)) PAGE = 'more';
    const inMore = PAGE === 'more' || (PAGE !== 'plan' && MORE.some(m => m[0] === PAGE));
    $('#tabBar').innerHTML = TAB.map(([k, i, n]) => {
      const on = k === 'more' ? inMore : PAGE === k;
      const badge = k === 'gov' && govBadge > 0
        ? `<em title="政务待办 ${govBadge} 件 = 本人待办${G.busy.pending || 0} + 会议${G.busy.meeting || 0} + 约谈${G.busy.appoint || 0}" aria-label="政务待办${govBadge}件">${govBadge > 99 ? '99+' : govBadge}</em>`
        : '';
      return `<a href="#" data-maintab="${k}" class="${on ? 'on' : ''}"><i>${i}</i>${n}${badge}</a>`;
    }).join('');
    $$('#tabBar a').forEach(a => a.onclick = ev => { ev.preventDefault(); const _k = a.dataset.maintab; if (_k === PAGE) { window.scrollTo(0, 0); return; } PAGE = _k; if (PAGE === 'org') { window.__orgTable = false; window.__vacView = false; } $$('#tabBar a').forEach(x => { x.className = x === a ? 'on' : ''; }); requestAnimationFrame(() => { setTimeout(() => { renderGame(); window.scrollTo(0, 0); }, 0); }); });

    if (PAGE === 'home') {
      $('#colLeft').innerHTML = cardProfile();
      $('#colMid').innerHTML = '<div class="homeTopMobile">' + cardProfile() + '</div>'
        + (window.REL ? REL.mustHtml({ noSummary: true }) : '')
        + (window.cardTasks ? cardTasks() : '') + cardMove()
        + (window.REL ? REL.summaryCard(G) : '')
        + cardCore() + cardPromote()
        + (window.cardSalary ? cardSalary(G) : '') + (window.cardGarage ? cardGarage(G) : '');
      $('#colRight').innerHTML = ''  + ''
        + (window.cardFavor ? cardFavor() : '')
        + '<div class="card"><div class="ch"><span class="ic">家</span><h3>感情与家庭</h3></div>' +
          '<p class="sm dim" style="margin:0 0 8px">' + (window.ROM ? ROM.homeStatus(G)
            : '相亲候选在「人生」页「感情与家庭」卡，法定结婚年龄男22周岁、女20周岁。') + '</p>' +
          '<button class="btn sm primary wide" data-navto="life" style="min-height:44px">去人生页看感情与家庭 →</button></div>';
    } else {
      var _sig = JSON.stringify([p.name, p.level, p.ap, p.perf, p.examPts,
        (p.position || {}).org, (p.position || {}).title, G.finance, G.stable,
        G.develop, dateStr(), (G.news || []).length, (G.news || [])[0] || '']);
      if (window.__colSig !== _sig) {
        window.__colSig = _sig;
        $('#colLeft').innerHTML = cardProfile();
      }
      
      $('#colRight').innerHTML = PAGE === 'task' ? cardNews() + (window.cardRisk ? cardRisk() : '') : '';
      /* FIX1228F: 长档单页渲染异常不整页空白,给兜底卡可重试/切页 */
      try { $('#colMid').innerHTML = (PAGE_VIEW[PAGE] || (() => ''))(); }
      catch (e) {
        window.__lastRenderErr = String(e && e.message || e);
        $('#colMid').innerHTML = '<div class="card"><h3>本页加载异常</h3>' +
          '<p class="sm dim">存档数据较长，本页渲染被拦截，存档未丢失。点下面重试，或先切到其他页面。</p>' +
          '<button class="btn primary wide" style="min-height:44px" onclick="window.__render&&__render()">重新加载本页</button></div>';
      }
    }
    window.__PAGE = PAGE;
    var _weekBarOn = ['task', 'gov', 'org', 'plan', 'life', 'news', 'more', 'home'].indexOf(PAGE) >= 0;
    document.body.classList.toggle('weekBarOn', _weekBarOn);
    $('#bottomBar').style.display = _weekBarOn ? '' : 'none';
    $('#bottomBar').innerHTML = `<div class="statBar"><div class="st">${(function(){
        const pcB = window.POSTSYS ? POSTSYS.classify(G) : { line:'local' };
        const lvB = p.level || 0;
        const taskPctB = (window.TASK && TASK.progress) ? Math.round(TASK.progress(G)*100) : 0;
        if (lvB <= 0) return '<span>本人办件 <b>' + ((G.busy&&G.busy.pending)||0) + ' 件</b></span>' +
          '<span>任务进度 <b>' + taskPctB + '%</b></span>' +
          '<span>材料质量 <b>' + Math.min(100,Math.round(p.examPts||50)) + '</b></span>' +
          '<span>近三年考核 <b>' + ((p.evalYears||[]).slice(-3).map(y=>y.grade).join('/') || '暂无') + '</b></span>' +
          '<span>廉洁情况 <b>' + Math.round((p.attrs&&p.attrs.clean)||60) + '</b></span>';
        if (pcB.line === 'finance' || (pcB.line === 'local' && lvB >= 3))
          return '<span>财政余额 <b>' + G.finance.toFixed(2) + ' 亿</b></span>' +
            '<span>廉政风险 <b>' + (window.RISK?RISK.get(G):G.risk) + '</b></span>' +
            '<span>辖区发展度 <b>' + Math.round(G.develop||0) + '</b></span>' +
            '<span>辖区稳定度 <b>' + Math.round(G.stable||0) + '</b></span>';
        return '<span>' + pcB.lineName + '办件 <b>' + ((G.busy&&G.busy.pending)||0) + ' 件</b></span>' +
          '<span>任务进度 <b>' + taskPctB + '%</b></span>' +
          '<span>近三年考核 <b>' + ((p.evalYears||[]).slice(-3).map(y=>y.grade).join('/') || '暂无') + '</b></span>' +
          '<span>廉洁情况 <b>' + Math.round((p.attrs&&p.attrs.clean)||60) + '</b></span>' +
          '<span class="dim">辖区数据为公开摘要，非本人直接管辖</span>';
      })()}</div></div><div class="weekBar"><button type="button" id="weekInfo" aria-label="必办与存档状态，点击切换存档时间显示"></button><button type="button" id="btnNextWeekBar">推进一月 →</button></div>`;
    if (window.__FIX3) __FIX3.refreshWeekBar();
    /* 保险：空弹窗层不拦截点击 */
    (function () {
      ['modalHost', 'discHost'].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        if (!el.innerHTML.trim()) el.style.pointerEvents = 'none';
        else el.style.pointerEvents = '';
      });
    })();
    window.__openSettings = () => {
      const cur = (window.AUTH && AUTH.current()) || {};
      const perm = (cur.days || 0) >= 36500;
      const left = (window.AUTH && cur.user) ? AUTH.remainDays(cur.user) : null;
      const expTxt = (window.AUTH && AUTH.statusText) ? AUTH.statusText(cur)
        : (perm ? '永久有效' : (cur.expireAt ? '有效期至 ' + AUTH.fmtDate(cur.expireAt) + (left != null ? '（剩余 ' + left + ' 天）' : '') : '—'));
      modal('设置',
        '<h4 style="margin:0 0 8px">账户与时长</h4>' +
        '<div id="acctSettings"></div>' +
        '<div class="kv"><span>当前时长</span><span><b>' + expTxt + '</b></span></div>' +
        '<p class="sm dim" style="margin:10px 0 6px">输入新卡密续期，时长叠加（季卡90天10元 / 年卡30元 / 永久50元，私聊群主购买）。</p>' +
        '<input id="renewCode" type="text" placeholder="FY-XXXX-XXXX-XXXX" maxlength="24" style="width:100%;box-sizing:border-box;padding:8px 11px;border:1px solid var(--line);border-radius:8px;font:inherit;text-transform:uppercase">' +
        '<div id="renewErr" style="color:#a5463e;font-size:12.5px;min-height:16px;margin-top:5px"></div>' +
        '<button class="btn primary wide" id="btnRenew">续 期</button>' +
        '<div style="display:flex;gap:8px;margin:12px 0 0">' +
        ((window.BUILD_CONFIG && BUILD_CONFIG.internal)
          ? '<button class="btn sm ghost" id="setExport" disabled aria-disabled="true" style="flex:1;opacity:.45;filter:grayscale(.4)">内部构建不提供导出</button>'
          : '<button class="btn sm ghost" id="setExport" style="flex:1">备份存档</button>') + '<button class="btn sm ghost" id="setImport" style="flex:1">导入存档</button><button class="btn sm ghost" id="setLogout" style="flex:1;color:#a5463e">退出</button></div>' +
        '<p class="sm dim" style="margin:8px 0 0">存档在本机浏览器，换设备前请先备份存档。</p>' +
        '<h4 style="margin:16px 0 8px">事件动效</h4>' +
        '<p class="sm dim" style="margin:0 0 8px">完整：重要事件与生涯节点有转场动画（可跳过）；精简：只保留轻反馈与静态纪念卡；关闭：直接显示结果。系统开启「减少动态效果」时默认精简。</p>' +
        '<div style="display:flex;gap:8px">' +
          [['full','完整动效'],['simple','精简动效'],['off','关闭动效']].map(m =>
            '<button class="btn sm ' + ((window.CAREER && CAREER.motion()) === m[0] ? 'primary' : '') +
            '" data-motion="' + m[0] + '" style="flex:1;min-height:44px">' + m[1] + '</button>').join('') +
        '</div>' +
        '<h4 style="margin:16px 0 8px">架空设置</h4>' +
        '<div class="kv"><span>高官靓号（架空）</span><span><b>' + ((G.settings && G.settings.fictionalPlate) ? '已开启（虚构）' : '关闭 · 真实制度模式') + '</b> <button class="btn sm" id="setFictional">' + ((G.settings && G.settings.fictionalPlate) ? '关闭' : '开启') + '</button></span></div>' +
        '<p class="sm dim" style="margin:6px 0 0">默认真实制度模式：公务车一律普通民用随机号牌，职务与靓号不绑定。架空规则不进入正式制度说明、教程和验收标准。</p>' +
        '<p class="sm dim" style="margin:10px 0 0">动效可跳过：转场中点任意处跳过；系统开启「减少动态效果」时默认精简，也可在此手动关闭。</p>' +
        '<h4 style="margin:16px 0 8px">存档管理</h4>' +
        '<button class="btn sm ghost" id="setRestart" style="width:100%;min-height:44px;color:#a5463e">重开一局（清空当前存档）</button>' +
        '<p class="sm dim" style="margin:8px 0 0">关于《仕途》 · <span class="qqCopy" data-copy-qq title="点击复制">玩家群 1124586331</span> · 版本 <span id="setVersion" style="cursor:pointer;text-decoration:underline dotted">v' + (window.__APP_VERSION__ || '') + '</span></p>');
      const _sr=document.getElementById('setRestart'); if(_sr)_sr.onclick=()=>{ if(window.__restartGame)window.__restartGame(); };
      document.querySelectorAll('[data-motion]').forEach(b=>b.onclick=()=>{ G.settings=G.settings||{}; G.settings.motion=b.dataset.motion; save(); if(window.CAREER)CAREER.applyMotionClass(); toast('动效已设为：'+b.textContent); window.__openSettings(); });
      const _sf=document.getElementById('setFictional'); if(_sf)_sf.onclick=()=>{
        G.settings=G.settings||{};
        if(G.settings.fictionalPlate){ G.settings.fictionalPlate=false; save(); toast('已关闭架空设置，恢复真实制度模式（普通随机号牌）'); window.__openSettings(); return; }
        if(!window.confirm('该号牌规则为游戏虚构，不对应国内现实公务用车制度。\n\n开启后，新核发车辆才可能出现靓号；已有车辆号牌不变。确定开启架空设置？'))return;
        G.settings.fictionalPlate=true; save(); toast('架空设置已开启（虚构规则）'); window.__openSettings();
      };
      const _se=document.getElementById('setExport'); if(_se)_se.onclick=()=>window.__exportSave(); const _si=document.getElementById('setImport'); if(_si)_si.onclick=()=>window.__importSave(); const _sl=document.getElementById('setLogout'); if(_sl)_sl.onclick=()=>window.__logout();
      const rb = document.getElementById('btnRenew');
      if (rb) rb.onclick = () => {
        const code = (document.getElementById('renewCode') || {}).value || '';
        const err = document.getElementById('renewErr');
        rb.disabled = true;
        ((window.ACCT && ACCT.hasToken()) ? ACCT.bindCard(code)
          : AUTH.register(cur.user || 'player1', 'qyz123456', '', code)).then(r => {
          rb.disabled = false;
          if (!r || !r.ok) { if (err) err.textContent = (r && r.msg) || '续期失败'; return; }
          toast('续期成功');
          window.__openSettings();
        }).catch(e => { rb.disabled = false; if (err) err.textContent = '续期失败：' + e.message; });
      };
      if (window.ACCT && ACCT.bindSettings) ACCT.bindSettings();
    };
    window.__openTutor = () => { PAGE = 'tutor'; renderGame(); window.scrollTo(0, 0); };
    bindActions();
    if (window.__linkNames) window.__linkNames();
    if (window.PROJ && PAGE === 'project') PROJ.bind(G);
    if (window.ARCH && PAGE === 'archive') ARCH.bind(G);
    if (window.__boot) window.__boot.done();

    /* 强制问话层 */
    const dh = document.getElementById('discHost');
    if (window.DC && G.disc && G.disc.forced) {
      dh.innerHTML = DC.renderOverlay(G);
      dh.querySelectorAll('[data-disc]').forEach(b => b.onclick = () => {
        const res = DC.answer(G, b.dataset.disc);
        if (res.over) { G.over = res.end; G.disc = null; }
        save(); renderGame();
      });
      return;
    } else if (dh) dh.innerHTML = '';

    if (window.initCityCanvas && document.getElementById('cityCanvas')) {
      setTimeout(() => { try { initCityCanvas(G); bindCityTools(G); } catch (e) { console.error(e); } }, 30);
    }
    if (window.drawTown) {
      const c = document.getElementById('townCanvas');
      if (c) setTimeout(() => { try { drawTown(c, G); } catch (e) {} }, 30);
    }
    if (__samePage && __scrollY > 0 && Math.abs((window.scrollY || 0) - __scrollY) > 2) {
      window.scrollTo(0, __scrollY);
      requestAnimationFrame(() => { if (Math.abs((window.scrollY || 0) - __scrollY) > 2) window.scrollTo(0, __scrollY); });
      setTimeout(() => { if (window.__lastRenderPage === PAGE &&
        Math.abs((window.scrollY || 0) - __scrollY) > 2) window.scrollTo(0, __scrollY); }, 80);
    }
  }

  /* ---------- 左栏：紧凑身份栏 + 动态三项（完整资料在人物卡/人生/政绩档案） ---------- */
  function repairTenure(g) {
    if (!g || !g.player || !g.player.position) return;
    const p = g.player, now = g.year * 12 + g.month;
    if (!Number.isFinite(now) || p.tenureClockVersion === 1) return;
    let latest = null;
    (p.history || []).forEach(function (entry) {
      if (typeof entry !== 'string') return;
      const m = entry.match(/^(\d{4})年(\d{1,2})月\s*·\s*(.*)$/);
      if (!m || +m[2] < 1 || +m[2] > 12) return;
      const t = m[3];
      if (!(/^(就任\s|(?:提拔任职|平调|降职|交流|明升暗降|调回实职|重新报考|提拔交流).*→)/.test(t)
        || /至.+，任.+/.test(t))) return;
      const at = +m[1] * 12 + +m[2];
      if (at <= now && (latest == null || at > latest)) latest = at;
    });
    const current = Number.isFinite(p.postStartAbs) && p.postStartAbs <= now
      ? p.postStartAbs : null;
    const knownMonths = Number.isFinite(p.tenureInLevel) ? Math.max(0, p.tenureInLevel) : 0;
    // 已有起点或累计月数可能被重算覆盖，优先使用可识别的任免履历。
    const inferred = now - knownMonths;
    const anchor = latest != null ? latest : Math.min(current == null ? now : current, inferred);
    p.postStartAbs = anchor;
    p.postSinceAbs = anchor;
    if (!p.sidelined) p.tenureInLevel = Math.max(knownMonths, now - anchor);
    p.tenureClockVersion = 1;
  }
  function postMonths(g) {
    const gg = g || G;
    if (!gg || !gg.player) return 0;
    const p = gg.player;
    repairTenure(gg);
    const abs = gg.year * 12 + gg.month;
    if (p.postStartAbs == null) p.postStartAbs = abs - (p.tenureInLevel || 0); /* 老存档迁移 */
    return Math.max(0, abs - p.postStartAbs);
  }
  function tenureText(g) {
    const m = postMonths(g), y = Math.floor(m / 12), r = m % 12;
    return '任现职' + (y > 0 ? y + '年' + (r ? r + '个月' : '') : m + '个月');
  }
  window.__tenureText = tenureText; window.__postMonths = postMonths;
  function cardProfile() {
    const p = G.player;
    const conc = window.CONC ? CONC.playerConcurrent(G) : [];
    let title = window.CONC ? CONC.mainTitleShort(G) : ((p.position || {}).title || p.rank || '科员');
    const _cty = (p.position || {}).county || '';
    if (_cty && (p.level || 0) <= 4 && title.indexOf(_cty) !== 0 && !/^(省|市委|市政府|市人大|市政协)/.test(title))
      title = _cty + title;
    let mustN = 0;
    try { mustN = window.REL ? REL.mustPending(G).length : 0; } catch (e) {}
    const riskV = window.RISK ? RISK.get(G) : 0;
    const ev = (p.evalYears || []).slice(-1)[0];
    const third = riskV >= 50
      ? ['风险提示', '廉政风险 ' + riskV + (riskV >= 70 ? ' · 已过线' : ''), 'var(--danger)']
      : ['最近考核', ev ? ev.y + '年度·' + ev.grade : '下次 ' + (G.year + 1) + '年1月', ''];
    const cell = (lab, val, col) => '<div style="flex:1;min-width:0;text-align:center;padding:2px 2px">' +
      '<div style="font-size:11px;color:var(--text-sub,#7A7E89)">' + lab + '</div>' +
      '<div style="font-size:13.5px;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' +
      (col ? ';color:' + col : '') + '">' + val + '</div></div>';
    return '<div class="card" style="padding:8px 12px">' +
      '<button type="button" data-home-identity="1" aria-label="打开本人完整人物卡" ' +
      'onclick="window.CONC&&CONC.openPlayerCard(window.G)" ' +
      'style="display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:2px 0;background:none;border:none;text-align:left;cursor:pointer;font:inherit;color:inherit">' +
      '<span style="flex:none">' + (window.AV ? AV.box(p.name, { size: 42, sex: p.sex, age: p.age, me: true }) : '') + '</span>' +
      '<span style="flex:1;min-width:0">' +
      '<span style="display:block;font-size:17px;font-weight:400;line-height:1.3">' + p.name +
      (conc.length ? '<span style="font-size:11px;color:#6D5BD6;font-weight:400"> 兼任：' + conc.map(c => c.title).join('、') + '</span>' : '') + '</span>' +
      '<span style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12.5px;color:var(--text-sub,#7A7E89);line-height:1.35">' +
      title + '｜' + tenureText() + '</span></span>' +
      '<span aria-hidden="true" style="flex:none;color:var(--text-sub,#7A7E89);font-size:17px">›</span></button>' +
      '<div style="display:flex;border-top:1px solid var(--border,#ECECF1);margin-top:6px;padding-top:6px">' +
      cell('本月行动点', (p.ap || 0) + '/' + (p.apMax || 0)) +
      cell('必办待处理', mustN + ' 件', mustN ? 'var(--danger)' : '') +
      cell(third[0], third[1], third[2]) +
      '</div></div>';
  }
  function cardAttrs() {
    const p = G.player;
    return `<div class="card">
      <div class="ch"><span class="ic">能</span><h3>个人能力</h3><span class="tail">八项属性里的七项</span></div>
      ${FY.ATTRS.map(a => `<div class="attr"><span class="n">${a.n}</span>
        <div class="prog"><i style="width:${clamp(p.attrs[a.k], 0, 100)}%"></i></div>
        <b>${Math.round(p.attrs[a.k])}</b></div>`).join('')}
    </div>`;
  }

  /* ---------- 中栏 ---------- */
  /* 稳定的种子随机 */
  function sd2(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; h |= 0; return ((h >>> 0) % 10000) / 10000; };
  }

  /* 核心数据：按玩家当前所在层级（省/市/区县）实时取数 */
  function coreScope() {
    const p = G.player || {};
    const pos = p.position || {};
    const prov = pos.province || (G.city && G.city.province) || '';
    const city = pos.city || (G.city && G.city.city) || '';
    const county = pos.county || '';
    const lv = p.level || 0;
    const org = pos.org || '';
    const CD = window.CDATA;
    if (!CD) return { scope: 'city', label: '全市口径', prov: prov, city: city, d: G.city };

    /* 判断层级：省/市/区县 */
    let kind;
    if (/省委|省政府|省人大|省政协|自治区/.test(org)) kind = 'prov';
    else if (lv >= 7) kind = 'prov';
    else if (lv >= 5) kind = 'city';
    else if (county) kind = 'county';
    else kind = /^省/.test(org) ? 'prov' : 'city';

    const cleanCity = String(city || '').replace(/(市|地区|自治州|盟)$/, '');
    const cleanProv = String(prov || '').replace(/(省|市|自治区|壮族|回族|维吾尔)/g, '');

    const mood = Math.round(clamp(((G.city && G.city.mood) || 80) + ((G.player&&G.player.metrics&&G.player.metrics.livelihood||50)-50)*0.3,0,100)); const dyn=1+(G.monthsWorked||0)*0.004+(((G.player&&G.player.metrics&&G.player.metrics.gdp)||50)-50)*0.002;
    const mk = function (fiscal, gdp, pop, income) {
      const r0 = sd2('core|' + prov + '|' + city + '|' + county + '|' + kind);
      return {
        fiscal: Math.round(fiscal*dyn*100)/100, gdp: Math.round(gdp*dyn*10)/10, pop: Math.round(pop*(1+(G.monthsWorked||0)*0.0005)*10)/10, income: Math.round(income*dyn),
        spend: Math.round(fiscal*dyn * (1.12 + r0() * 0.18) * 100) / 100,
        gdpG: Math.round((4.3 + r0() * 2.9) * 10) / 10,
        popAll: Math.round(pop * (1.03 + r0() * 0.07) * 10) / 10,
        mood: mood,
      };
    };
    if (lv >= 9 && window.CENTRAL && CENTRAL.POSTS.some(x => x[0] === (pos.title || ''))) { /* B34 部级全国口径 */
      return { scope: 'national', label: '全国口径', prov: prov, city: city,
               d: mk(217000, 1260000, 141000, 39000) };
    }
    if (kind === 'prov') {
      const avg = (CD.PROV_AVG || {})[prov] || (CD.PROV_AVG || {})[cleanProv];
      if (avg) {
        return { scope: 'prov', label: prov + ' · 全省口径', prov: prov, city: city,
                 d: mk(avg.rev, avg.gdp, avg.pop, avg.income) };
      }
    }
    if (kind === 'county' && county) {
      const dd = CD.district(prov, city, county);
      if (dd) {
        return { scope: 'county', label: county + ' · 本区县口径', prov: prov, city: city,
                 d: mk(dd.rev, dd.gdp, dd.pop, dd.income) };
      }
    }
    /* 地市 */
    const c = CD.city(prov, city) || G.city || {};
    return { scope: 'city', label: (city || '本市') + ' · 全市口径', prov: prov, city: city,
             d: mk(c.rev || c.fiscal || 0, c.gdp || 0, c.pop || 0, c.income || 0) };
  }

  window.__coreData = function () {
    const sc = coreScope();
    return { balance: G.finance, label: sc.label, pop: sc.d.pop, gdp: sc.d.gdp,
      fiscalIn: sc.d.fiscal, spend: sc.d.spend };
  };
  function cardCore() {
    const sc = coreScope();
    const c = sc.d;
    const p = G.player, lv = p.level || 0;
    const pc = window.POSTSYS ? POSTSYS.classify(G) : { line: 'local' };
    const canFiscal = pc.line === 'finance' || (pc.line === 'local' && lv >= 3);
    const fin = Number(c.fiscal) || 0;
    const sp = Number(c.spend) || Math.round(fin * 1.2);
    const gdp = Number(c.gdp) || 0;
    const pop = Number(c.pop) || 1;
    const popAll = Number(c.popAll) || pop;
    const gdpG = Number(c.gdpG) || 5.5;
    const mood = Number(c.mood) || 80;
    const perGdp = pop > 0 ? (gdp * 10000 / pop) : 0;
    if (!canFiscal) {
      /* 科员/非财政岗：只看本人办件与辖区公开摘要，不显示全市财政与主官指标 */
      const taskPct = window.TASK ? Math.round(TASK.progress(G) * 100) : 0;
      return `<div class="card">
        <div class="ch"><span class="ic blue">数</span><h3>本人办件与辖区公开摘要</h3><span class="tail">${sc.label}</span></div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:9px">
          <div class="kpi g1"><label>本人待办</label><b>${(G.busy && G.busy.pending) || 0}<em>件</em></b><div class="s">仅办件 · 政务角标另含会议${(G.busy && G.busy.meeting) || 0}+约谈${(G.busy && G.busy.appoint) || 0}</div></div> 
          <div class="kpi g2"><label>近三年考核</label><b style="font-size:15px">${(p.evalYears || []).slice(-3).map(y => y.y + '年' + y.grade).join(' · ') || '暂无记录'}</b><div class="s">考察评价 ${p.examPts >= 85 ? '优秀' : p.examPts >= 70 ? '良好' : p.examPts >= 55 ? '称职' : '待改进'}（百分制封顶）</div></div>
          <div class="kpi g3"><label>廉洁情况</label><b>${Math.round((p.attrs && p.attrs.clean) || 60)}</b><div class="s">廉政风险 ${window.RISK ? RISK.get(G) : 0}</div></div>
          <div class="kpi g4"><label>辖区满意度（公开）</label><b>${mood}</b><div class="s">常住人口 ${pop.toFixed(1)} 万 · GDP ${fmt(gdp)} 亿元</div></div>
        </div>
        <p class="sm dim" style="margin:8px 0 0">辖区数据为<b>${sc.label}</b>公开统计摘要，不计入本人管辖成果；财政收支与余额只对财政岗位和有管理权限的主官/分管领导开放。</p>
      </div>`;
    }
    return `<div class="card">
      <div class="ch"><span class="ic blue">数</span><h3>核心数据</h3><span class="tail">${sc.label}</span></div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr) 1.1fr;gap:9px">
        <div class="kpi g1"><label>财政收入</label><b>${fin.toFixed(2)}<em>亿元</em></b><div class="s">税收 ${(fin * 0.82).toFixed(2)} 亿</div></div>
        <div class="kpi g2"><label>财政支出</label><b>${sp.toFixed(2)}<em>亿元</em></b><div class="s">含上级转移支付统筹</div></div>
        <div class="kpi g3"><label>财政余额</label><b>${Number(G.finance || 0).toFixed(2)}<em>亿元</em></b><div class="s">全辖区口径 · 唯一数据源</div></div>
        <div class="kpi g4"><label>GDP / 常住人口</label><b>${fmt(gdp)}<em>亿元</em></b><div class="s">↑ ${gdpG.toFixed(1)}% · ${pop.toFixed(1)} 万人（总人口 ${popAll.toFixed(1)} 万）</div></div>
        <div class="skyline">城市剪影</div>
      </div>
      <p class="sm dim" style="margin:8px 0 0">统计口径：<b>${sc.label}</b>（${sc.scope === 'county' ? '本区县数据' : sc.scope === 'city' ? '全市数据，非本区县' : '全省数据'}）· 财政余额与底部栏、地图、建设、采购共用同一数据源 · 人均 GDP ${fmt(Math.round(perGdp))} 元 · 群众满意度 ${mood} / 100。全境地图网格示意数据另行标注，不与全辖区混用。</p>
    </div>`;
  }

  function cardGov() {
    const b = G.busy;
    return `<div class="card">
      <div class="ch"><span class="ic orange">政</span><h3>政务办公系统</h3>
        <span class="tail">办件 / 会议 / 项目招商 / 决策 / 排班 / 干部任免，都在里面办</span></div>
      <div class="miniStats">
        <div class="miniStat"><b>${b.pending}</b><span>在办的件（本人待办·仅办件）</span></div>
        <div class="miniStat"><b>${b.meeting}</b><span>等你开会</span></div>
        <div class="miniStat"><b>${b.project}</b><span>在办项目</span></div>
        <div class="miniStat"><b>${b.week}</b><span>本月排班</span></div>
        <div class="miniStat"><b>${b.appoint}</b><span>任免事项</span></div>
      </div>
      <button class="btn primary wide" style="margin-top:10px" data-nav="gov">进入政务办公系统</button>
      <p class="sm dim" style="margin:8px 0 0">手机上就是底栏的「政务」那一格；顶栏导航的「政务系统」是同一个门。办件、批件、会议与排班都在那一页里，主屏留给你看读数、走动与推进。</p>
    </div>`;
  }

  function cardMetrics() {
    const p = G.player;
    const m = p.metrics;
    const trend = (v) => v > 45 ? '↑' : '↓';
    return `<div class="card">
      <div class="ch"><span class="ic green">指</span><h3>指标</h3><span class="tail">6 一级指标 × 40 二级</span></div>
      <p class="sm dim" style="margin:0 0 7px">锦州市本级（6 个一级指标 · 区县汇总）</p>
      <div class="mx">
        ${FY.METRICS.map(x => `<div class="m"><label class="sm dim">${x.n}</label>
          <b>${m[x.k].toFixed(1)}</b><div class="d ${trend(m[x.k]) === '↑' ? 'up' : 'down'}">${trend(m[x.k])} ${G.year - 1}年${G.month}月</div></div>`).join('')}
      </div>
      <div class="flex ac" style="justify-content:space-between;margin:10px 0 6px">
        <span class="sm dim">${p.position ? p.position.county : '辖区'}（你所在区县）</span>
        <span class="sm dim">其余区县（一级）· 15 个 ▼</span>
      </div>
      <div class="mx">
        ${FY.METRICS.map(x => `<div class="m"><label class="sm dim">${x.n}</label>
          <b>${(m[x.k] * (0.7 + (G.seed % 17) / 100)).toFixed(1)}</b><div class="d up">↑ ${G.year}年${G.month}月</div></div>`).join('')}
      </div>
    </div>`;
  }

  function cardMove() {
    const p = G.player;
    const targets = commTargets();
    return `<div class="card">
      <div class="ch"><span class="ic">往</span><h3>沟通与联系</h3><span class="tail">选对象 + 选事项 · 每件 1 行动点</span></div>
      <p class="sm dim" style="margin:0 0 8px">主动汇报、请示工作、同事协作、了解基层情况。每次必须选具体对象和具体事项，结果写清获得什么信息、解决什么问题、对方态度如何变化；同一对象反复沟通有冷却、效果递减，不能刷关系。正常同志交往不涉及财物，跑官送礼不是晋升通道。</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px" id="commTargets">
        ${targets.map((t,i)=>`<button class="btn sm ${i===0?'primary':''}" data-comm-target="${i}" style="min-height:44px;width:100%;white-space:normal;line-height:1.35"><span style="display:block">${t.name}</span><span style="display:block;font-size:11px;opacity:.75">${t.role}</span></button>`).join('')}
      </div>
      <div class="acts" style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
        ${FY.MOVE_ACTIONS.map(a => `<button class="act" data-move="${a.k}" ${p.ap < a.cost ? 'disabled' : ''}
          title="${a.desc}">${a.n}（${a.cost} 点）</button>`).join('')}
      </div>
      <div id="commResult" class="sm" style="margin-top:8px;color:var(--text-sub)">${window.__lastComm||''}</div>
      ${window.REL ? REL.commHtml() : ''}
      <div class="flex g6" style="margin-top:10px">
        <div id="apWarn" style="display:none;margin-bottom:7px;padding:7px 10px;border-radius:8px;background:#fdf0e8;border:1px solid #e8cfc0;font-size:12.5px;color:#a5463e">行动点已用完 —— 点底部固定条「推进一月」进入下一月</div>
      </div>
    </div>`;
  }
  function commTargets() {
    const mi = meritInfo();
    const pos = G.player.position || {};
    var _dl2 = window.FAVOR2 ? FAVOR2.leader(G) : null;
    var _fv = _dl2 ? FAVOR2.get(G, _dl2.personId) : (mi.leader.favor || 50);
    return [
      { name: _dl2 ? _dl2.name : mi.leader.name,
        role: ((_dl2 && _dl2.title) || mi.leader.title || '') + ' · 直接领导 · 好感' + _fv +
          (window.FAVOR2 ? '（' + FAVOR2.label(_fv) + '）' : '') },
      { name: '科室同事', role: (pos.sec || '本科室') },
      { name: '基层单位负责人', role: (pos.county || '辖区') + '基层' },
      { name: '服务对象代表', role: '群众/企业' },
    ];
  }

  /* ---------- 右栏 ---------- */
  function cardNews(limit, title) { 
    return `<div class="card">
      <div class="ch"><span class="ic green">记</span><h3>${title || '最新动态'}</h3><span class="tail">共 ${G.news.length} 条</span></div>
      <div class="news">
        ${G.news.map((n, _i) => ({ n, _i })).sort((a, b) => {
          const pa = String(a.n.date || '').match(/(\d+)\D+(\d+)(?:\D+(\d+))?/);
          const pb = String(b.n.date || '').match(/(\d+)\D+(\d+)(?:\D+(\d+))?/);
          const ka = pa ? (+pa[1]) * 372 + (+pa[2]) * 31 + (+(pa[3] || 1)) : 0;
          const kb = pb ? (+pb[1]) * 372 + (+pb[2]) * 31 + (+(pb[3] || 1)) : 0;
          return kb !== ka ? kb - ka : b._i - a._i; /* B43 同日发生顺序 */
        }).slice(0, limit || 12).map(x => x.n).map(n => `<div class="nw"><span class="dot" style="background:${n.kind === 'bad' ? '#a5463e' : n.kind === 'good' ? '#4a8c5c' : '#b9a6cc'}"></span>
          <span class="grow">${String(n.t).replace(/retain/g,'留任').replace(/本周必办/g,'本月必办').replace(/本周/g,'本月').replace(/推进一周/g,'推进一月').replace(/上周/g,'上月')}${n.eff ? `<div class="sm" style="color:${n.effColor || '#7a7186'}">${String(n.eff).replace(/retain/g,'留任')}</div>` : ''}</span>
          <span class="tm" style="font-size:11px;white-space:normal;word-break:break-all;text-align:right">${n.date}</span></div>`).join('')}
      </div>
      ${(limit || 12) >= G.news.length ? '' : `<button class="btn sm ghost" style="width:100%;margin-top:6px" data-nav="news">展开全部 ${G.news.length} 条（还藏着 ${Math.max(0, G.news.length - 12)} 条）</button>`}
    </div>`;
  }

  function cardPromo() {
    const p = G.player;
    const lv = p.level || 0;
    const cur = window.RANK ? RANK.byIndex(lv) : { name: '科员', power: 1 };
    const next = window.RANK ? RANK.LEVELS[lv + 1] : null;
    const tenure = p.tenureInLevel || 0;
    const tasksOK = window.TASK ? TASK.allDone(G) : true;
    const taskPct = window.TASK ? Math.round(TASK.progress(G) * 100) : 100;
    const riskV = window.RISK ? RISK.get(G) : 0;
    const needM = window.__termNeed ? __termNeed(lv) : cur.term;
    const termOK = next ? tenure >= needM : true;
    const scoreOK = next ? p.examPts >= next.need : true;
    const riskOK = riskV < 70;

    if (!next) {
      return `<div class="card">
        <div class="ch"><span class="ic orange">任</span><h3>你已经到顶了</h3></div>
        <p class="sm dim" style="margin:0">省委书记 · 权力分 100。省内再没有更高的位置。</p>
      </div>`;
    }

    const rows = [
      ['政绩', window.__meritInfo ? __meritInfo().score >= 50 : tasksOK, window.__meritInfo ? __meritInfo().score + '分·' + __meritInfo().band : taskPct + '%', true],
      ['任职年限', termOK, tenure + ' / ' + needM + ' 个月（' + (p.difficulty || '标准') + '难度）', termOK],
      ['考察分', scoreOK, Math.min(100, p.examPts).toFixed(1) + ' / ' + next.need, scoreOK],
      ['风险', riskOK, riskV + ' / 70', riskOK],
    ];
    const allOK = tasksOK && termOK && scoreOK && riskOK;

    return `<div class="card">
      <div class="ch"><span class="ic orange">任</span><h3>${cur.name} → ${next.name}</h3>
        <span class="tail">权力分 ${cur.power} → ${next.power}</span></div>
      ${rows.map(([n, ok, v]) => `<div class="kv" style="padding:4px 0;border-bottom:1px dashed rgba(91,59,111,.1)">
        <span>${n}</span><span style="color:${ok ? '#3f7d5c' : '#a5463e'}">${ok ? '✓ ' : '✗ '}${v}</span></div>`).join('')}
      <p class="sm dim" style="margin:9px 0 0">${allOK
        ? '年限条件已具备，去「任务」页看考核与晋升资格，提拔还要看空缺与八项条件。'
        : '考核与晋升分开：年度/平时考核形成记录，提拔还要看职数空缺与八项条件并走组织程序；平调、降职、职级晋升并转任属组织调整，不因任职满若干月自动升降。'}</p>
      ${!allOK && !riskOK ? '<p class="sm" style="color:#a5463e;margin:4px 0 0">⚠ 风险过高，先降下来再谈提拔。</p>' : ''}
      ${window.FAVOR && FAVOR.canBreakPromote(G) ? '<p class="sm" style="color:#8a6a33;margin:6px 0 0">另外，领导好感已够，可以走「破格提拔」。</p>' : ''}
    </div>`;
  }

  /* ---------- 子页面 ---------- */
  const PAGE_VIEW = {
    task: () => '<div class="homeTopMobile">' + cardProfile() + '</div>' + (window.__eventsys ? __eventsys.cardHtml() : '') + (window.REL ? REL.mustHtml({ noSummary: true }) : '') + (window.cardTasks ? cardTasks() : '') + cardMove() + (window.REL ? REL.summaryCard(G) : '') + cardPromote(),
    gov: () => { /* B63S2 辖区看板首屏 */
      const _gt = window.__govTab || 'board';
      const _switch = '<div class="govSwitch" id="govSwitch"><button data-govtab="board" class="' + (_gt==='board'?'on':'') + '">辖区看板</button><button data-govtab="approve" class="' + (_gt==='approve'?'on':'') + '">办件审批</button></div>';
      if (_gt === 'board') return _switch + '<div class="govBoardWrap" id="govBoard">' + (window.renderCityPlanner ? renderCityPlanner(G) : '<p class="sm dim">地图模块没加载</p>') + '</div>';
      const b = G.busy, p = G.player;
      const pc = window.POSTSYS ? POSTSYS.classify(G) : null;
      const _cv = (pc && window.__casevar) ? __casevar.visible(pc) : { list: (pc ? pc.def.cases || [] : []).map((cs, i) => ({ cs, i })), total: 0, cooled: 0 };
      const rows = _cv.list.map(({ cs, i }) => {
        const n = caseCount(pc.line, i);
        return `<div style="display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:10px;padding:9px 12px;margin-bottom:8px;background:#fffdfa">
          <b style="font-size:20px;flex:0 0 40px;width:40px;text-align:center;color:var(--plum);white-space:nowrap">${n}</b>
          <div class="grow" style="flex:1 1 auto;min-width:0;overflow:hidden"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${cs.name}</b><div class="sm dim" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">来文：${cs.from} · 对象：${cs.obj}</div></div>
          <button class="btn sm ${n > 0 && (p.ap || 0) >= 1 ? 'primary' : ''}" data-govact="case:${i}" ${n > 0 && (p.ap || 0) >= 1 ? '' : 'disabled'} style="min-height:44px;flex:none;white-space:nowrap">查看办理</button>
        </div>`;
      }).join('');
      /* 政民互动留言进入对应业务线办件池 */
      let gwRows = '';
      try {
        const d = window.GW ? GW.data(G, 'district') : null;
        const mine = d ? d.msgs.filter(m => m.line === (pc && pc.line) && m.status !== '已办结') : [];
        gwRows = mine.map(m => `<div style="display:flex;align-items:center;gap:10px;border:1px solid #e8dcc4;border-radius:10px;padding:9px 12px;margin-bottom:8px;background:#fffdf5">
          <b style="font-size:13.5px;flex:0 0 40px;width:40px;text-align:center;color:#8a6a33;white-space:nowrap">留言</b>
          <div class="grow" style="flex:1 1 auto;min-width:0;overflow:hidden"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${m.title}</b><div class="sm dim">群众留言 ${m.date} · 承办：${m.dept} · ${m.status}（政府网站政民互动转办）</div></div>
          <button class="btn sm ${(p.ap || 0) >= 1 ? 'primary' : ''}" data-govact="gwmsg:${encodeURIComponent(m.id)}" ${(p.ap || 0) >= 1 ? '' : 'disabled'} style="min-height:44px">办理答复</button>
        </div>`).join('');
      } catch (e) {}
      const rel = [['project','商','招商引资'],['discipline','纪','纪律审查'] ,['market','车','公务用车'],['plan','规','城市建设'],['transfer','调','人事调动'],['archive','档','政绩档案']]
        .filter(m => pageAllowed(m[0]));
      const _bsc = window.GOV_SCOPE ? GOV_SCOPE(G) : { perm: 'none' };
      const _bpos = G.player.position || {};
      const _bjur = _bpos.county || _bpos.city || _bpos.province || '本辖区';
      const _bst = _bsc.canBuild ? '可建设' : _bsc.perm === 'approve' ? '审批环节'
        : _bsc.perm === 'undertake' ? '承办环节' : '本岗位无建设权限 · 只读查看';
      const buildEntryHtml = '<div class="buildEntry" data-nav="plan" role="button" tabindex="0" ' +
        'style="border:1px solid #DCE3F2;border-radius:12px;background:#EEF1F8;margin:0 0 10px">' +
        '<div class="buildEntryIco">建</div><div style="flex:1;min-width:0">' +
        '<b>城市建设</b><div class="sm dim">' + _bjur + ' · 地图/分类/项目/工程</div></div>' +
        '<span class="tag">' + _bst + '</span><span class="dim">›</span></div>';
      return _switch + `<div class="card">
        <div class="ch"><span class="ic orange">政</span><h3>政务办公</h3><span class="tail">每件花 1 行动点 · 还剩 ${p.ap || 0} 点</span></div>
        <p class="sm dim" style="margin:0 0 10px">当前岗位：<b>${pc ? pc.lineName + ' · ' + pc.role : ''}</b>（${pc ? pc.permName : ''}）。下面是本业务线专属办件，点「查看办理」看事项、来文、案情材料与办理选项，选定后结果落数值。考核指标：${pc ? pc.def.kpi.map(k => k[1] + k[2] + '%').join(' · ') : ''}。专属风险：${pc ? pc.def.risk : ''}。晋升去向：${pc ? pc.def.promo : ''}。</p>
        ${pc && pc.legacy ? '<p class="sm" style="color:#a5463e;margin:0 0 10px">当前岗位已转 NPC 池：保留任职到期，下次考核/调岗从九线任职池选岗。</p>' : ''}
        ${buildEntryHtml}${rows}
        <p class="sm dim" style="margin:0 0 10px">本业务线共 ${_cv.total} 类办件模板，本月轮换显示 ${_cv.list.length} 类（同模板办结后2个月冷却防重复${_cv.cooled ? '，冷却中 ' + _cv.cooled + ' 类' : ''}）；每件随机叠加对象/舆情/批示/历史/期限/资源/关联人物等变量，真实改变选项、行动点与后果，重大件分受理→核查→处置→回访链式推进。${_cv.central ? '中央岗位办件对象为省级部门与巡视督导，不办基层件。' : ''}</p>
        ${gwRows}
        <div style="display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:10px;padding:9px 12px;margin-bottom:8px;background:#fffdfa">
          <b style="font-size:20px;flex:0 0 40px;width:40px;text-align:center;color:var(--plum);white-space:nowrap">${b.meeting || 0}</b>
          <div class="grow" style="flex:1 1 auto;min-width:0;overflow:hidden"><b>会议</b><div class="sm dim">本业务线专题会议：看议题、选参会方式</div></div>
          <button class="btn sm ${(b.meeting || 0) > 0 && (p.ap || 0) >= 1 ? 'primary' : ''}" data-govact="meeting" ${(b.meeting || 0) > 0 && (p.ap || 0) >= 1 ? '' : 'disabled'} style="min-height:44px;flex:none;white-space:nowrap">查看议题</button>
        </div>
        <div style="display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:10px;padding:9px 12px;margin-bottom:8px;background:#fffdfa">
          <b style="font-size:20px;flex:0 0 40px;width:40px;text-align:center;color:var(--plum);white-space:nowrap">${b.week || '0/6'}</b>
          <div class="grow" style="flex:1 1 auto;min-width:0;overflow:hidden"><b>本月排班</b><div class="sm dim">值班 / 巡查 / 窗口：选班次落实</div></div>
          <button class="btn sm ${parseInt(b.week) < 6 && (p.ap || 0) >= 1 ? 'primary' : ''}" data-govact="week" ${parseInt(b.week) < 6 && (p.ap || 0) >= 1 ? '' : 'disabled'} style="min-height:44px;flex:none;white-space:nowrap">查看班次</button>
        </div>
        ${(p.ap || 0) < 1 ? '<p class="sm dim">行动点用完了，去「任务」页推进一月再来。</p>' : ''}
        ${rel.length ? `<div class="ch" style="margin-top:12px"><span class="ic">门</span><h3>相关入口</h3></div>
        <div class="moreGrid">${rel.map(m => `<button data-nav="${m[0]}"><i>${m[1]}</i>${m[2]}</button>`).join('')}</div>` : ''}
      </div>`;
    },
    transfer: () => transferPage(),
    more: () => `<div class="card">
        <div class="ch"><span class="ic">更</span><h3>更多功能</h3><span class="tail">按当前岗位显示相关入口</span></div>
        <div class="moreGrid">
          ${MORE.filter(m => m[0] !== 'tutor' && pageAllowed(m[0])).map(m => `<button data-nav="${m[0]}" class="${PAGE === m[0] ? 'on' : ''}"><i>${m[1]}</i>${m[2]}</button>`).join('')}
        </div>
      </div>
      ${window.ACCT && ACCT.entryHtml ? '<div class="card" style="padding:0 14px 14px">' + ACCT.entryHtml() + '</div>' : ''}
      <div class="card">
        <div class="ch"><span class="ic">系</span><h3>系统</h3></div>
        <div class="sysList">
          <button type="button" class="sysRow" data-sysact="save">存档<span class="sysSub">${window.__FIX3 ? __FIX3.saveRelText() : ''}</span><span class="sysArrow">›</span></button>
          ${window.BUILD_CONFIG && BUILD_CONFIG.internal
            ? '<button type="button" class="sysRow" data-sysact="export" disabled aria-disabled="true" data-disreason="内部构建不提供存档导出。正式版可在更多→系统→存档导出" style="opacity:.45;filter:grayscale(.4)">备份存档<span class="sysSub">内部构建不提供存档导出。正式版可在更多→系统→存档导出</span></button>' 
            : '<button type="button" class="sysRow" data-sysact="export">备份存档<span class="sysSub">导出文件带到新设备</span><span class="sysArrow">›</span></button>'}
          ${window.__prevSaves && __prevSaves().length
            ? '<button type="button" class="sysRow" data-sysact="restorePrev">恢复保留槽存档<span class="sysSub">保留槽 ' + __prevSaves().length + ' 份 · 最新 ' + (__prevSaves()[0].name || '') + '</span><span class="sysArrow">›</span></button>' : ''}
          <button type="button" class="sysRow" data-sysact="settings">设置<span class="sysArrow">›</span></button>
          <button type="button" class="sysRow" data-sysact="tutor">教程<span class="sysArrow">›</span></button>
          <div class="sysRow">关于《仕途》<span class="sysSub qqCopy" data-copy-qq title="点击复制">玩家群 1124586331</span></div>
        </div>
      </div>`,
    updates: () => `<div class="card">
        <div class="ch"><span class="ic">新</span><h3>历次更新</h3></div>
        ${[
          ['2026-12-29', '20261229.2 长档任务页修复：部门负责人姓名在存档重开后丢失导致任务页加载异常，已修复并自动治愈旧档，刷新即可继续，存档不丢'],
          ['2026-12-29', '20261229.1 展开箭头与官网文案修复：落地页系统清单及各处展开/收起箭头改文字与图形，不再出现方框缺字；官网同步七格底栏、账号登录与云存档说明；存档与卡密绑定不受影响'],
          ['2026-12-28', '20261228.2 职级与模板计数修复：任职模板计数与实际可选160个一致，开局154岗不变；老存档职级残留（如已升领导仍显示一级科员）加载与渲染时按现级别自动同步，职务不再被误降为工作人员；存档与卡密绑定不受影响'],
          ['2026-12-28', '20261228.1 职务与长档流畅度修复：异地交流任职职务不再带异地标记（如鹤壁市异地市委常委改为鹤壁市委常委），老存档刷新自动纠正；升任班子领导后岗位办件按现岗重新归线，不再残留旧业务线办件；长档任务列表分页显示、履历截断最近记录，任务界面打开更流畅不空白；存档与卡密绑定不受影响'],
          ['2026-12-27', '20261227.12 复合职务称谓修复：县纪委副书记、县监委副主任等复合班子职务不再误拼业务单元（如基础教育县纪委副书记），级别严格对应、不足按股长科长纠正，老存档刷新自动纠正；存档与卡密绑定不受影响'],
          ['2026-12-27', '20261227.11 职务称谓全量修复与动态底栏：人大、政协、党委、纪委等班子职务不再误拼内设机构（如党政综合办公室县政协副主席），全站职务按机构与职级对应生成，老存档刷新自动纠正；主界面底栏人生右边新增单独「动态」入口，全屏查看最新动态，人生页恢复原样。'],
          ['2026-12-27', '20261227.10 自荐多职位与自由玩法：组织谈话可署名自荐选意向岗，晋升去向扩到5-8个不同机构条线职位，组织按政绩、领导好感、专业匹配决定采纳并给理由；新增自由面板——自由行动、政策自选、建设规划、调动申请、突发事件多选、人物交往，耗行动点真改指标，入口在人生页；人生页右边加最新动态，其他附加栏目取消。'],
          ['2026-12-27', '20261227.8 职务称谓与组织架构修复：公安局指挥中心等内设机构不再误拼县长、市长，职务按机构与职级对应；组织架构机构名牌收窄，负责人职务、兼任与空缺信息完整显示不截断，班子行高自适应。'],
          ['2026-12-27', '20261227.7 建设地图与面板：像素网格地图（彩色地块、黄线道路、红虚线、路名），市民需求（就业岗位、电力供水污水）、城市数据、政务招商与地块信息面板，数据与建设真联动。'],
          ['2026-12-27', '20261227.6 老卡迁移与流畅度：已激活卡可迁移到账号按剩余时长续用，绑卡自动转迁移；点击即时反馈、存档合并落盘，长档不卡。'],
          ['2026-12-27', '20261227.3 账号云存档大更新：账号注册登录、卡密绑账号续费叠加、老玩家原卡迁移、云存档同步换设备恢复；入仕可选籍贯院校；新增16种写实场景动画；晋升直达、分数封顶、人物卡排版统一。'],
          ['2026-12-26', '2026.12.26 大版本：160个任职模板/154个开局岗位、六底栏、月推进12行动点、组织架构与政府网站同源人物、班子兼任与空缺程序、任免通知中心、留任谈话、处分与NPC人事变动、写实场景动画。'],
          ['2026-12-24', '组织架构人物列表重做：手机双列紧凑卡（头像48×56虚构半写实肖像库36张、姓名+职级徽标+职务缩写两行+年龄专业），筛选两行吸顶、含权量/年龄/级别收进抽屉，空缺岗位单独显示空缺卡，列表不再贴背景标签（改专业背景/成长经历），点卡开完整人物卡。职务变动统一任免文件+六项解读（级别/性质/职责/平台/原因/后续），提拔/职级晋升/进一步使用/平级交流/挂职/降职/退休分清，公文不写评价词，纪念卡与变动记录存履职纪事；动效分轻反馈/重要事件/生涯节点，设置可完整/精简/关闭。选岗取消随机抽取：空缺+资格过滤后组织只提出1-3个去向，可表达意愿，公开选调单列，法检须法律背景；晋升阶梯九级到正部级封顶，激活页岗位数与实际配置同步。'],
          ['2026-12-24', '地图与岗位大改：建设工具改底部抽屉（收起/半开/全开），新增全屏建设；手机手势分开——单指拖动只移动地图、双指缩放、单击选地块自动放大到2×2小地块、长按开建设菜单，建设必须选中→选项目→确认，预览绿合法红非法并写原因，确认才扣钱，可撤销回滚；道路点起点→终点→确认。开局空地保证三成以上。岗位精简为九条业务线（地方主官/发改/自然资源/住建/财政/公安/组织/纪检/民生），建设权限按岗位不看职级：主官能决策、乡镇主官额度内组织、发改只能审批或否决、自然资源住建财政民生只办本环节、公安组织纪检无建设按钮只看本业务图层；每条线有专属办件、事件和考核指标，非建设岗不靠建设刷政绩。法检宣传人大政协群团国企等转 NPC，在组织架构里仍可点开。公车目录图整车显示、样牌缩小不挡车，底部固定条不再压住卡片。公车号牌改普通民用随机号（新能源绿牌）：升职不换小号、不出靓号连号，老存档顺序号/公务样牌一次性换发随机普通牌（派车历史保留当时号牌）；职位改由保障等级（一般公务/部门负责人/地市领导/省一层领导）、调度响应与可用率体现，车辆卡显示使用单位、保障对象、状态、驾驶员与当前任务。采购不再按职级解锁，超标采购、违规固定专车、借企业车辆触发审计巡察与廉政风险；普通调研无警车开道，重大活动/应急可申请交通保障。设置新增架空设置（默认关，开启提示为虚构规则）；商人献88888号牌事件：接受涨风险可能被核查，拒绝得廉洁评价。全局视觉清理：取消进游戏后页面水墨背景（封面/加载品牌图保留），统一浅灰底白卡、系统中文黑体与紫色主题变量，底栏改五格（任务/政务/组织架构/人生/更多，市场/排行/动态移入更多靠前），统一线性 SVG 图标选中紫未选中灰，不再用单字方块与 emoji 图标。任务/沟通/提拔重构：取消刷任务升官——任务按九业务线生成（对象/期限/质量要求），完成只形成履职记录；删除一键做，批量只处理常规事务且可能退回；走动改沟通与联系（选对象+事项、结果叙述、冷却递减）；跑官送礼改违纪风险事件（拒绝得廉洁、接受留线索冻结任职），破格提拔入口取消；提拔须八项条件（政治素质/年限/职级/经历/实绩/群众评价/廉洁/职数空缺）齐备并走推荐→审查→考察→纪检意见→集体讨论→公示→宣誓九步，无空缺不能启动、可能落选；数据按岗位显示，科员只看本人办件与廉洁考察，财政数据只对财政线与主官开放。'],
          ['2026-12-24', '考核改版：不再自动升职，按政绩分（任务/指标/绩效/建设/稳定/纪律合成，界面可查）与直接领导关系定去留——优秀升职、称职平调、差的降职、政绩好但关系紧张明升暗降去虚职，虚职后政绩称职可调回实职。新增跨省任职四通道（商调五步/重新报考/干部交流/挂职），服务期未满与科员副科的限制按规矩写清，跨省后人脉失效、水土不服半年。底栏改成任务/政务/组织架构/人生/市场/排行/动态/更多八格，其余功能收进「更多」；新增政务办公页（办件、会议、项目督办、信访接待、任免事项、排班，政务带待办红点）；借调可以真申请了；公车号牌按所在地省份简称+城市字母核发，每辆唯一，台账与派车记录用同一块牌，老存档缺牌/重牌自动补齐（同日后续已改为普通民用随机号，见下一条）。'],
          ['2026-12-21', '公务用车平台19款车型实拍图入账；建设地图换成辖区图层，建设后右边数据、省份排行与GDP同步变化；人物卡补齐履历、档案关系与直接领导，名字都能点；政府网站可切省/市/区县三级。'],
          ['2026-12-20', '《仕途》上线：从科员到正部级九级晋升、全国选岗、省份排行、组织架构、干部背景、纪律审查、招商引资、城市规划等系统齐备；卡密一码一用。'],
        ].map(u => `<div style="border-bottom:1px dashed var(--line);padding:8px 0">
          <b style="color:var(--plum)">${u[0]}</b><p class="sm" style="margin:4px 0 0;line-height:1.7">${u[1]}</p></div>`).join('')}
      </div>`,

    web: () => (window.renderGovSite ? renderGovSite(G) : '<p class="sm dim">政府网站未加载</p>'),
    faction: () => (window.renderFaction ? renderFaction(G) : '<p class="sm dim">干部背景未加载</p>'),
    city: () => (window.renderCityData ? renderCityData(G) : cardCore()),
    county: () => (window.renderCountyData ? renderCountyData(G) : '<p class="sm dim">区县数据未加载</p>'),
    people: () => (window.renderPeoplePage ? renderPeoplePage(G) : '<p class="sm dim">人物关系未加载</p>') + oldTiesCard(),
    social: () => (window.renderSocialCenter ? renderSocialCenter(G) : '<p class="sm dim">事件中心未加载</p>'),
    appoint: () => (window.renderAppoint ? renderAppoint(G) : '<p class="sm dim">任免通知未加载</p>'),
    discipline: () => (window.renderDiscipline ? renderDiscipline(G) : '<p class="sm dim">纪律审查未加载</p>'),
    project: () => (window.PROJ ? PROJ.render(G) : '<p class="sm dim">招商模块未加载</p>'),
    archive: () => (window.ARCH ? ARCH.render(G) : '<p class="sm dim">档案模块未加载</p>'),
    career: () => (window.CAREER ? CAREER.page() : '<p class="sm dim">履职纪事未加载</p>'),
    second: () => {
      const p = G.player, nowAbs = G.year * 12 + G.month;
      const cur = p.secondment && p.secondment.endAbs > nowAbs ? p.secondment : null;
      const opts = [
        ['市委组织部干部科', 3, '经验+5 · 考察分+1'],
        ['市纪委监委案件监督管理室', 3, '廉洁+3 · 考察分+0.8'],
        ['上级政府办公室综合科', 6, '经验+8 · 绩效+1.5'],
      ];
      return `<div class="card"><div class="ch"><span class="ic">借</span><h3>借调</h3>
        <span class="tail">${cur ? '借调中' : '花 2 行动点申请'}</span></div>
        <p class="sm dim">借调能开阔眼界、攒人脉，但本职任务照常要推进。同一时间只能借调一处，到期自动结束。</p>
        ${cur ? `<div style="border:1px solid #9fc4a9;background:#f2f9f4;border-radius:9px;padding:9px 12px">
          正在<b>${cur.where}</b>借调（${cur.start} 起 · ${cur.months} 个月），到期自动回原单位。</div>` : ''}
        ${opts.map((o, i) => `<div style="display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:9px;padding:9px 12px;margin-top:8px;background:#fffdfa">
          <div class="grow"><b>${o[0]}</b>（${o[1]} 个月）<div class="sm dim">${o[2]}</div></div>
          <button class="btn sm ${!cur && (p.ap || 0) >= 2 ? 'primary' : ''}" data-second="${i}" ${!cur && (p.ap || 0) >= 2 ? '' : 'disabled'}>申请</button>
        </div>`).join('')}
        ${!cur && (p.ap || 0) < 2 ? '<p class="sm dim" style="margin-top:8px">行动点不够 2 点，推进一月再来。</p>' : ''}
      </div>`;
    },
    life: () => regionTransferCard() + `<div class="card"><div class="ch"><span class="ic">档</span><h3>个人档案</h3><span class="tail">与人物卡同一底册</span></div>
      <div class="kv"><span>姓名 / 性别 / 年龄</span><span>${G.player.name} · ${G.player.sex} · ${G.player.age}岁（${G.player.birthYear || (G.year - G.player.age)}年${G.player.birthMonth || 1}月生）</span></div>
      <div class="kv"><span>民族 / 籍贯</span><span>${G.player.nation || '汉族'} · ${G.player.hometownProv ? G.player.hometownProv + '·' + (G.player.hometownCity || '') : '—'}${G.player.growth ? ' · ' + G.player.growth + '成长' : ''}</span></div>
      <div class="kv"><span>政治面貌</span><span>${G.player.politics || '—'}${G.player.partyJoinYear ? '（' + G.player.partyJoinYear + '年入党）' : ''}</span></div>
      <div class="kv"><span>学历</span><span>${G.player.edu}·${G.player.school}·${G.player.major}</span></div>
      <div class="kv"><span>语言与经历</span><span>${window.__langText ? __langText(G.player) : '普通话'}</span></div>
      <div class="kv"><span>初始专长 / 难度</span><span>${G.player.specialty || '—'} · ${G.player.difficulty || '标准'}</span></div>
      <div class="kv"><span>职级 / 任现职</span><span>${G.player.rank || G.player.rankId || '科员'} · ${tenureText()}</span></div>
      <div class="kv"><span>考察 / 绩效 / 廉洁</span><span>${Math.max(0,Math.min(100,G.player.examPts||0)).toFixed(1)} / ${Math.max(0,Math.min(100,G.player.perf||0)).toFixed(1)} / ${Math.round((G.player.attrs && G.player.attrs.clean) || 60)}</span></div>
      <button class="btn sm primary wide" style="min-height:44px;margin-top:8px" onclick="window.CONC&&CONC.openPlayerCard(window.G)">打开完整人物卡（主职/兼任/领导关系/履历）</button>
    </div>
    <div class="card"><div class="ch"><span class="ic">生</span><h3>人生</h3></div>
      <div class="kv"><span>年龄</span><span>${G.player.age} 岁</span></div>
      <div class="kv"><span>履职</span><span>${G.year - 2024} 年 ${G.month} 个月</span></div>
      <div class="kv"><span>净资产</span><span>${G.player.netWorth.toFixed(1)} 万</span></div>
      <div class="ch" style="margin-top:12px"><span class="ic">履</span><h3>履职纪事</h3></div>
      ${G.player.history.slice(-60).reverse().map(h => `<div style="border-bottom:1px dashed var(--line);padding:5px 0;font-size:12.5px">${h}</div>`).join('') || '<p class="sm dim">还没有记录</p>'}
    </div>
    ${window.cardFamily ? cardFamily(G) : ''}
    ${window.lifeHouse ? lifeHouse() + lifeGovern() + lifeRetire() : ''}
    <button class="btn primary wide" style="min-height:46px;margin-top:2px" onclick="window.__FREE&&window.__FREE.open()">自由玩法（行动 / 政策 / 规划 / 调动 / 突发 / 交往）</button>`, /* DYNTAB-1227 人生恢复原样 */
    news: () => cardNews(9999, '动态'), 
    market: () => {
      const p = G.player; ensureCarPlatform();
      const pos = p.position || {}; const myRank = p.rank || '科员';
      const ri = CAR.RANK_IDX[myRank] || 0; const cp = p.carPlatform; const mine = p.garage || [];
      const subsidy = [500,650,800,1000,1200,1500,1800,2200,2600][ri];
      const canProc = window.REG ? REG.canProcure(G) : false;
      return `<div class="card">
        <div class="ch"><span class="ic">车</span><h3>公务用车平台</h3><span class="tail">车辆归单位所有 · 台账统一调度</span></div>
        <p class="sm dim" style="margin:0 0 10px">科员无配车、每月领交通补贴；副科起平台派车，补贴与用车二选一。号牌一律按登记地随机核发普通民用号（新能源绿牌），升职不换小号、不出靓号，职位差异看保障等级与调度效率。采购只看价格/排量/用途标准（一般公务≤18万/1.8L、大客≤45万、执法抢险等特种车按用途），职位高不解锁超标豪车；超标采购、违规固定专车、借企业车辆都会触发审计、巡察与廉政风险。普通调研不安排警车开道或车队随行；重大活动、应急处置可依法申请交通保障，须有任务依据。纯电车需先有充电设施。</p>
        <div class="kv"><span>保障方式</span><span>${cp.mode==='subsidy'?'领补贴 '+subsidy+' 元/月':'用车保障（停发补贴）'} <button class="btn sm" data-caract="toggle">${cp.mode==='subsidy'?'切换用车保障':'切换领补贴'}</button></span></div>
        <div class="kv"><span>本月派车 / 累计私用</span><span>${cp.monthUse} 次 / ${cp.privateCount} 次</span></div>
        ${(()=>{const gi=guaranteeInfo();return `<div class="kv"><span>保障等级</span><span><b>${gi.name}</b> · 调度响应约 ${gi.resp} 分钟 · 车辆可用率 ${gi.avail}%</span></div>
        <div class="kv"><span>保障对象 / 使用单位</span><span>${p.name||''}（${pos.title||p.rank||''}）/ ${pos.org||pos.county||''}公车平台</span></div>`;})()}
        <div class="kv"><span>充电设施</span><span>${cp.charging?'已建成':'未建成'} ${cp.charging?'':(canProc?'<button class="btn sm" data-caract="charging" style="min-height:44px">建设充电设施（立项→预算→采购→验收，财政支出2万）</button>':'<span class="sm dim">本岗位无建设决定权：由地方主官/分管副职研究决定，机关事务承办、财政预算审核、发改立项备案</span>')}</span></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0">
          ${['基层调研','开会','接待','应急防汛'].map(x=>`<button class="btn sm" data-caract="dispatch:${x}" ${ri<1?'disabled':''}>申请派车·${x}</button>`).join('')}
          ${['重大活动交通保障','应急处置交通保障'].map(x=>`<button class="btn sm" data-caract="dispatch:${x}" ${ri<1?'disabled':''}>申请${x}（须任务依据）</button>`).join('')}
          <button class="btn sm" data-caract="private" ${ri<1||!mine.length?'disabled':''}>公车私用（风险）</button>
          <button class="btn sm" data-caract="fixedcar" style="color:#a5463e">违规固定专车（风险）</button>
          <button class="btn sm" data-caract="borrowcar" style="color:#a5463e">借企业车辆（风险）</button>
        </div>
        ${ri<1?'<p class="sm dim">科员无配车，每月领500元补贴；副科级解锁平台派车。</p>':''}
        <div class="ch"><span class="ic green">账</span><h3>平台台账（${mine.length}辆）</h3></div>
        ${mine.length?mine.map((x,i)=>{const m=CAR.modelById(x.model);if(!m)return'';
          return `<div style="display:flex;align-items:center;gap:12px;border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-bottom:8px;background:#fffdfa;flex-wrap:wrap">
            <div class="carBox" data-model="${m.id}" data-plate="${x.plate}" data-prov="${pos.province||''}" style="width:min(280px,100%);border-radius:8px;flex:none"></div>
            <div class="grow" style="min-width:210px;flex:1"><b>${m.t}</b> <span class="sm dim">${m.ver} · ${m.cls}</span>
            <div style="margin-top:4px">${CAR.plateSvg(x.plate,pos.province,false)} <span class="tag">公务</span> <span class="tag">${x.legacy?'超标遗留':x.legal?'✓ 合规':'× 超标'}</span></div>
            ${(()=>{const gi=guaranteeInfo();const taskNow=(x.taskAbs===G.year*12+G.month&&x.task)?x.task:'待命调度';
              return `<div class="sm" style="line-height:1.75;margin-top:3px">保障等级 <b>${gi.name}</b>（响应约${gi.resp}分钟 · 可用率${gi.avail}%）<br>使用单位 ${pos.org||pos.county||''}公车平台 · 保障对象 ${p.name||''}（${pos.title||p.rank||''}）<br>车辆状态 ${x.status||'在库'} · 驾驶员 ${driverName(x.plate)} · 当前任务 ${taskNow}<br><span class="dim">${x.km||0}公里 · 月维护${m.maint}万 · ${x.source||'平台台账'} · ${x.date} · 号牌为普通民用随机号，升职不换牌</span></div>`;})()}</div>
            ${(x.legacy||!x.legal)&&canProc?`<button class="btn sm" data-caract="seal:${i}">封存</button> <button class="btn sm" data-caract="transfer:${i}">调拨合法用途</button> <button class="btn sm" data-caract="dispose:${i}">拍卖处置</button>`:''}
            ${(x.legacy||!x.legal)?'<div class="sm dim">超标遗留公务豪车只能封存、调拨到合法用途或拍卖处置，不得通过“特殊审批”变成领导常规配车。</div>':''}
          </div>`}).join(''):'<p class="sm dim">台账暂无车辆。</p>'}
        <div class="ch"><span class="ic">购</span><h3>采购目录（19款）</h3><span class="tail">图上为普通民用样牌，入账按登记地随机核发，升职不换小号</span></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px">
        ${CAR.MODELS.map((m,mi)=>{const comp=CAR.compliance(m);
          return `<div style="border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fffdfa">
            <div class="carBox" data-model="${m.id}" data-plate="${previewPlate(mi)}" data-prov="${pos.province||''}" style="border-radius:0"></div>
            <div style="padding:9px 11px"><div style="display:flex;gap:6px;flex-wrap:wrap"><b>${m.t}</b><span class="tag">${m.cls}</span><span class="tag">${comp.legal?'✓ 合规':'× 超标'}</span><span style="margin-left:auto;font-weight:400">${m.price} 万</span></div>
            <div class="sm dim" style="margin:3px 0">${m.ver} · ${m.cc} · ${m.seats}座 · 月维护${m.maint}万<br>${m.note}<br>${comp.standard}<br>入账按登记地随机核发普通号牌</div>
            ${canProc?`<button class="btn sm ${comp.legal&&!m.legacy?'primary':''}" data-buy="${m.id}" ${m.legacy?'disabled':''} style="min-height:44px;${!comp.legal&&!m.legacy?'color:#a5463e;border-color:#d9a49e':''}">${m.legacy?'不可采购（超标遗留）':comp.legal?'三步采购入账（财政支出）':'超标采购（违规：审计巡察风险）'}</button>`:'<span class="sm dim">本岗位无采购决定权，目录只读；采购由地方主官/分管副职决定，机关事务承办、财政审核预算、发改立项备案</span>'}
            </div></div>`}).join('')}
        </div>
        ${window.CONC ? CONC.luxHtml(G) : ''}
        <div class="ch" style="margin-top:14px"><span class="ic">痕</span><h3>用车留痕</h3></div>
        ${cp.log.length?cp.log.slice(0,20).map(l=>`<div style="border-bottom:1px dashed var(--line);padding:5px 0;font-size:12.5px">${l.when} · ${l.reason} · ${l.car}（${l.plate}）· ${l.km}公里 <span class="tag">${l.official?'公务':'私用'}</span></div>`).join(''):'<p class="sm dim">暂无留痕，派车/私用/采购/处置都会登记，离任审计核查。</p>'}
      </div>`;
    },
    map: () => (window.renderChinaMap ? renderChinaMap(G) : '<p class="sm dim">地图模块没加载</p>'),
    plan: () => (window.__b63ProjectLib ? __b63ProjectLib(G) : '<p class="sm dim">项目库没加载</p>'), /* B63S2 建设页不承载地图 */

    org: () => (window.renderOrgPage ? renderOrgPage(G) : '<p class="sm dim">组织架构未加载</p>'),
    rank: () => (window.renderRankPage ? renderRankPage(G) : '<p class="sm dim">排行榜未加载</p>'),
    chron: () => cardNews(9999, '动态'), 
    tutor: () => (window.renderTutor ? renderTutor(G) : '<p class="sm dim">教程未加载</p>'),
  };
  PAGE_VIEW.home = () => '';

  /* ---------- 交互 ---------- */
  /* ================= 任务执行（内联 onclick 用） ================= */
  window.__doTask = function (taskId) {
    if (!G || !G.player) return;
    const before = {
      exam: G.player.examPts || 0, perf: G.player.perf || 0,
      ap: G.player.ap || 0, net: G.player.netWorth || 0,
    };
    const r = TASK.run(G, Number(taskId));
    if (!r.ok) { toast(r.msg); return; }
    const dExam = Math.round(((G.player.examPts || 0) - before.exam) * 10) / 10;
    const dPerf = Math.round(((G.player.perf || 0) - before.perf) * 10) / 10;
    const dNet = Math.round(((G.player.netWorth || 0) - before.net) * 10) / 10;
    const gains = [];
    if (dExam > 0) gains.push('考察分 +' + dExam);
    if (dPerf > 0) gains.push('绩效 +' + dPerf);
    if (dNet !== 0) gains.push('净资产 ' + (dNet > 0 ? '+' : '') + dNet + ' 万');
    const nm = String(r.task.name).replace(/N/g, r.task.need);
    toast(nm + ' ' + r.task.done + '/' + r.task.need + (typeof r.task.quality === 'number' ? ' · 完成质量 ' + r.task.quality + ' 分' : '') + (gains.length ? '　' + gains.join(' · ') : ''));
    save();
    renderGame();
    if (r.done) {
      setTimeout(function () {
        modal('本期任务办结', '<p style="margin:0 0 10px">本岗位任务全部完成，已形成履职记录和绩效。</p>' +
          '<p class="sm dim">这不直接等同具备提拔条件。去「考核与晋升资格」卡看八项条件清单：政治素质、任职年限、职级条件、岗位经历、工作实绩、群众评价、廉洁情况、职数空缺，缺一不可；没有空缺职位时不能启动任职流程。</p>', [{ n: '知道了', c: 'primary' }]);
      }, 120);
    }
  };

  window.__doTaskAll = function () {
    if (!G || !G.player) return;
    const p = G.player;
    if (!p.tasks || !p.tasks.length) { toast('没有任务'); return; }
    const routine = p.tasks.filter(t => t.routine && t.done < t.need);
    if (!routine.length) { toast('没有可批量处理的常规事务；重要办件、群众诉求、案件和项目必须单独处理'); return; }
    if ((p.ap || 0) < 1) { toast('行动点不够，先推进一月'); return; }
    const snapBatch = { ap: p.ap, examPts: p.examPts, perf: p.perf,
      done: p.tasks.map(t => t.done) };
    try {
    p.ap -= 1;
    /* 按能力与材料完整度计算：可能退回，不保证全部成功 */
    const quality = Math.min(0.92, 0.45 + (p.examPts || 50) / 160 + ((p.attrs && p.attrs.exec) || 50) / 400);
    let okN = 0, backN = 0; const backs = [];
    routine.forEach(t => {
      if (Math.random() < quality) { t.done = Math.min(t.need, t.done + 1); okN++;
        p.examPts = (p.examPts || 0) + 0.8; p.perf = (p.perf || 0) + 0.4; }
      else { backN++; backs.push(t.name); }
    });
    const msg = '批量处理常规事务：办结 ' + okN + ' 件' +
      (backN ? '，退回 ' + backN + ' 件（' + backs.join('、') + '：材料不完整/口径不一致，需补正后单独办理）' : '，无退回') +
      '。重要办件未动，须单独处理。';
    window.__lastBatch = msg;
    addNews(msg); toast(msg);
    save(); renderGame();
    } catch (e) {
      p.ap = snapBatch.ap; p.examPts = snapBatch.examPts; p.perf = snapBatch.perf;
      p.tasks.forEach((t, i) => { t.done = snapBatch.done[i]; });
      toast('批量处理异常，已整批回滚，未扣行动点');
    }
  };

  function caseCount(line, i) {
    G.caseBox = G.caseBox || {};
    const k = line + ':' + i;
    if (G.caseBox[k] == null) G.caseBox[k] = i >= 4 ? 1 + (((G.seed || 1) + i) % 2) : 2 + (((G.seed || 1) + i * 7) % 3);
    return G.caseBox[k];
  }
  function fxPreview(fx) {
    const MN = { gdp: 'GDP', fiscal: '财政', welfare: '民生', eco: '生态', biz: '营商', security: '治安' };
    const out = [];
    const num = (label, v, unit) => { if (v) out.push(label + (v > 0 ? '+' : '') + (Math.round(v * 10) / 10) + (unit || '')); };
    num('绩效', fx.perf); num('考察', fx.exam); num('稳定/满意', fx.stable);
    num('财政', fx.finance, '亿'); num('精力', fx.energy); num('风险', fx.risk);
    if (fx.metrics) Object.keys(fx.metrics).forEach(k => num(MN[k] || k, fx.metrics[k]));
    return out.join(' · ') || '无数值变化';
  }

  /* ===== 办件变量组合系统: 1-3变量真实改变选项/AP/风险/后续链 =====
     对象性格/舆情/领导批示/历史遗留/期限/资源/关联人物/时间节点。
     同模板2个月冷却轮换;同组合不连出;重大件3阶段链(受理→核查→处置→回访);
     中央岗位办件对象为省级/巡视,不办基层件。旧档caseVar缺失自动初始化。 */
  const CASEVAR = {};
  window.__casevar = CASEVAR;
  const CV_DIMS = [
    ['obj','对象', [['配合',.34],['抵触',.24],['老上访户',.16],['企业主施压',.26]]],
    ['heat','舆情', [['无',.55],['本地论坛关注',.27],['媒体关注',.18]]],
    ['leader','领导批示', [['无',.58],['限期办结',.26],['主要领导亲自过问',.16]]],
    ['history','历史', [['无',.55],['前任遗留',.17],['多次退回',.15],['档案缺失',.13]]],
    ['deadline','期限', [['常规',.6],['3日内',.25],['今日下班前',.15]]],
    ['resource','资源', [['充足',.55],['经费不足',.23],['人手不足',.22]]],
    ['related','关联人物', [['无',.6],['下属经办失误',.15],['亲属牵涉需回避',.12],['老领导打招呼',.13]]],
  ];
  function cvState() {
    G.caseVar = G.caseVar || { cool: {}, pending: {}, lastCombo: {}, followups: [] };
    G.caseVar.cool = G.caseVar.cool || {}; G.caseVar.pending = G.caseVar.pending || {};
    G.caseVar.lastCombo = G.caseVar.lastCombo || {}; G.caseVar.followups = G.caseVar.followups || [];
    return G.caseVar;
  }
  function cvSeason() {
    const m = G.month || 1;
    if (m >= 6 && m <= 8) return '汛期';
    if (m === 3) return '两会安保期';
    if (m === 12) return '年度考核期';
    if (m === 1 || m === 10) return '节假日值班期';
    return '平时';
  }
  CASEVAR.isCentral = function () {
    const p = G.player, pos = p.position || {};
    return (p.level || 0) >= 7 && /中央|国家发展和改革委员会|部$|部委/.test(String(pos.title || '') + String(pos.org || pos.unitNow || ''));
  };
  const CV_CENTRAL = {
    discipline: [
      { name: '省级纪委巡视整改督导', from: '中央巡视工作领导小组办公室', obj: '某省巡视整改落实情况', facts: '巡视反馈问题42个，整改期限过半，3个问题整改进度滞后，省纪委报送材料与督导组掌握情况有出入。', mats: ['巡视反馈意见', '整改台账', '督导记录'],
        options: [{ n: '驻点督导逐项核销', fx: { perf: .9, exam: .6, stable: .8 }, out: '滞后问题挂牌督办，整改台账逐项核销，省级纪委主要负责人约谈提醒。' },
          { n: '书面催办等报告', fx: { perf: .3, stable: -.4 }, out: '报告如期报来，但滞后问题仍停留在纸面整改。' },
          { n: '接受省级纪委打招呼放宽标准', fx: { perf: .4, risk: 2.2 }, out: '放宽核销被巡视办复核发现，督导组组长被约谈。' }] },
      { name: '中管干部问题线索研判', from: '中央纪委案件监督管理室', obj: '反映中管干部的问题线索', facts: '线索反映某中管干部亲属经商问题，涉及多个省份，需研判处置方式。', mats: ['问题线索原件', '干部档案摘要', '亲属经商核查表'],
        options: [{ n: '初核后集体研判处置', fx: { perf: .9, exam: .7 }, out: '初核查清亲属经商与职权关联，集体研判决定立案审查。' },
          { n: '函询本人说明情况', fx: { perf: .4, stable: -.3 }, out: '本人说明与核查情况矛盾，仍需转初核，耽误两个月。' },
          { n: '压下线索不登记', fx: { risk: 3 }, out: '线索被其他渠道反映，压案行为被追责。' }] },
      { name: '派驻纪检监察组工作汇报', from: '中央纪委国家监委组织部', obj: '6家派驻机构年度履职', facts: '派驻组监督发现问题数量差异大，2家组全年零立案，监督质效存疑。', mats: ['派驻组工作报告', '监督台账', '考核评分表'],
        options: [{ n: '逐组点评并约谈零立案组长', fx: { perf: .8, exam: .5 }, out: '约谈后派驻监督力度明显加大，问题发现数回升。' },
          { n: '汇总报告报送了事', fx: { perf: .3 }, out: '报告报送，零立案问题无人过问。' },
          { n: '帮派驻组美化考核数据', fx: { risk: 2 }, out: '数据美化被考核复核识破，组织部被通报。' }] },
      { name: '全国纪检监察系统专项整治部署', from: '中央纪委常委会会议决定', obj: '群众身边不正之风专项整治', facts: '专项整治覆盖31个省份，需制定方案、明确重点领域与督导方式。', mats: ['常委会会议纪要', '各省问题清单', '督导方案草案'],
        options: [{ n: '分领域制定清单式整治方案', fx: { perf: 1, stable: 1 }, out: '方案落地，各省查处一批群众身边腐败问题，群众评价回升。' },
          { n: '发通知要求各地自查', fx: { perf: .3, stable: -.4 }, out: '自查流于形式，整治成效被媒体质疑。' },
          { n: '借专项整治扩大化乱问责', fx: { stable: -1.5, risk: 1.5 }, out: '基层干部反映问责泛化，整治被叫停纠偏。' }] },
    ],
    _generic: [
      { name: '全国系统专项督查部署', from: '部党组会议决定', obj: '各省对口部门工作落实', facts: '重点工作在部分省份推进滞后，需组织专项督查并通报。', mats: ['党组会议纪要', '各省进度表', '督查方案'],
        options: [{ n: '分片督查并公开通报排名', fx: { perf: .9, stable: .6 }, out: '滞后省份迎头赶上，通报排名形成倒逼。' },
          { n: '书面调度等汇报', fx: { perf: .3 }, out: '汇报材料齐全，实际进度依旧滞后。' },
          { n: '接受省份打招呼调整排名', fx: { risk: 2 }, out: '排名调整被其他省份反映，督查公信力受损。' }] },
      { name: '政策文件合法性审核', from: '部政策法规司', obj: '拟出台规范性文件', facts: '文件涉及行政处罚设定，法制审核提出3条修改意见，业务司局希望尽快出台。', mats: ['文件送审稿', '法制审核意见', '征求意见汇总'],
        options: [{ n: '采纳法制意见修改后出台', fx: { perf: .8, exam: .6 }, out: '文件合法合规出台，执行中无复议诉讼。' },
          { n: '压缩审核流程先行印发', fx: { perf: .4, risk: 1.2 }, out: '文件印发后被备案审查指出问题，被迫修订。' },
          { n: '绕过法制审核直接签发', fx: { risk: 2.4 }, out: '违规签发被国务院督查发现，部领导被约谈。' }] },
      { name: '部预算执行监管', from: '财政部预算司转办', obj: '部本级预算执行进度', facts: '上半年预算执行率仅38%，2个重大项目资金沉淀，财政部发函提醒。', mats: ['预算执行报表', '项目资金台账', '财政部提醒函'],
        options: [{ n: '逐项调度盘活沉淀资金', fx: { perf: .8, metrics: { fiscal: 1 } }, out: '执行率回升至合理区间，沉淀资金统筹用于重点项目。' },
          { n: '年底突击花钱赶进度', fx: { perf: .3, risk: 1 }, out: '突击支出被审计指出，资金效益低下。' },
          { n: '虚报执行进度应付提醒', fx: { risk: 2.2 }, out: '虚报被财政部核查识破，部预算被压减。' }] },
      { name: '全国性会议筹备协调', from: '部办公厅', obj: '全国系统工作会议', facts: '会议涉及31个省份参会，议程与典型发言材料尚未审定，距离开会10天。', mats: ['会议方案', '发言材料汇编', '参会名单'],
        options: [{ n: '逐项审定材料并预演流程', fx: { perf: .8, stable: .5 }, out: '会议顺利召开，典型经验获推广。' },
          { n: '材料边印边改', fx: { perf: .3, stable: -.4 }, out: '材料出现数据错误，会上被代表指出。' },
          { n: '超标准安排会议接待', fx: { risk: 1.8, finance: -.05 }, out: '超标接待被巡视发现，办公厅负责人被处分。' }] },
    ],
  };
  CASEVAR.centralCases = function (line) { return CV_CENTRAL[line] || CV_CENTRAL._generic; };

  /* 职级分层: 科员经办核查→科长审核把关→处长审批协调拍板→厅级督导问责。
     同模板在不同职级标题动作词/对象规模/选项权限/资金倍率全部不同, 不是换名。 */
  const CV_BANDS = [
    { verb: '经办核查', role: '经办人', scope: '单件材料与个案', objLv: '窗口/科室受理对象',
      act: '逐项核查材料、登记台账，提出办理建议报科长审定', fx: .7, money: .3 },
    { verb: '复核把关', role: '副科长', scope: '科室一批次事项', objLv: '科室经办事项与下级报送材料',
      act: '复核经办意见、退回补正，报科长审定', fx: .85, money: .5 },
    { verb: '审核把关', role: '科长', scope: '全科业务与辖区乡镇批次', objLv: '乡镇/街道与科室承办事项',
      act: '组织科室会审、审核把关并签发办理意见', fx: 1, money: .8 },
    { verb: '分管审批', role: '分管副职', scope: '分管领域与区县事项', objLv: '区县部门与分管科室',
      act: '分管审定方案、协调跨部门事项并督办落实', fx: 1.15, money: 1.2 },
    { verb: '主持审定', role: '部门主要负责人', scope: '全县（区）系统与市直部门事项', objLv: '县直部门/乡镇主要负责人',
      act: '主持专题会拍板定案、明确责任与时限并问责', fx: 1.3, money: 2 },
    { verb: '督导问责', role: '市级分管领导', scope: '全市系统与各区县', objLv: '区县政府与市直部门主要负责人',
      act: '带队督导、约谈滞后区县并启动问责程序', fx: 1.6, money: 4 },
    { verb: '统筹督导', role: '市级主要领导/省直厅局负责人', scope: '全市系统或全省条线', objLv: '设区市与省直部门',
      act: '统筹部署专项行动、通报排名并约谈主要负责人', fx: 1.9, money: 7 },
    { verb: '省级督导', role: '省级领导', scope: '全省系统与各设区市', objLv: '设区市党委政府与省直部门',
      act: '省级督导检查、听取汇报并对重大问题拍板', fx: 2.3, money: 12 },
    { verb: '全省统筹', role: '省委省政府主要领导', scope: '全省大局', objLv: '各设区市与省直部门主要负责人',
      act: '主持全省部署、定方向定责任并督查问责', fx: 2.8, money: 20 },
  ];
  CASEVAR.band = function (lv) {
    const l = lv == null ? ((G.player && G.player.level) || 0) : lv;
    return CV_BANDS[Math.max(0, Math.min(8, l))];
  };
  CASEVAR.decorate = function (cs, lv) {
    if (!cs || cs.__banded) return cs;
    if (CASEVAR.isCentral()) return cs; /* 中央池本身即层级专属 */
    const b = CASEVAR.band(lv);
    const scaleFx = fx => {
      const out = {};
      Object.keys(fx || {}).forEach(k => {
        if (k === 'metrics') { out.metrics = {}; Object.keys(fx.metrics).forEach(m =>
          out.metrics[m] = Math.round(fx.metrics[m] * b.fx * 10) / 10); }
        else if (k === 'finance') out.finance = Math.round(fx.finance * b.money * 1000) / 1000;
        else if (k === 'risk') out.risk = Math.round(fx.risk * (0.8 + b.fx * 0.3) * 10) / 10;
        else out[k] = Math.round(fx[k] * b.fx * 10) / 10;
      });
      return out;
    };
    return Object.assign({}, cs, {
      __banded: b.verb,
      name: b.verb + '·' + cs.name,
      obj: cs.obj + '（' + b.scope + '口径，对象层级：' + b.objLv + '）',
      facts: cs.facts + '【层级口径】你以' + b.role + '身份办理，范围为' + b.scope +
        '，涉及资金规模约为基层单件基准的' + b.money + '倍，权限为' + b.act + '。',
      options: (cs.options || []).map((o, oi) => Object.assign({}, o, {
        n: (oi === 0 ? b.act.split('、')[0] + '：' : '') + o.n,
        fx: scaleFx(o.fx),
        out: o.out + '（以' + b.role + '权限办结，' + b.scope + '口径落账。）',
      })),
    });
  };
  CASEVAR.visible = function (pc) {
    const st = cvState();
    const now = G.absWeek || 0;
    const cases = CASEVAR.isCentral() ? CASEVAR.centralCases(pc.line) : (pc.def.cases || []);
    const idx = cases.map((cs, i) => ({ cs: CASEVAR.decorate(cs), i }));
    const fresh = idx.filter(x => !(st.cool[pc.line + ':' + x.i] > now));
    const cooled = idx.filter(x => st.cool[pc.line + ':' + x.i] > now)
      .sort((a, b) => st.cool[pc.line + ':' + a.i] - st.cool[pc.line + ':' + b.i]);
    /* 轮换: 以月为种子旋转起点(absWeek每月+4),新鲜模板优先,冷却中靠后;每屏6件 */
    const rot = fresh.length ? now % fresh.length : 0;
    const ordered = fresh.slice(rot).concat(fresh.slice(0, rot)).concat(cooled);
    return { list: ordered.slice(0, 6), total: cases.length,
      cooled: cooled.length, central: CASEVAR.isCentral() };
  };
  function cvPick(rng, pairs) {
    let r = rng(), acc = 0;
    for (const [v, w] of pairs) { acc += w; if (r <= acc) return v; }
    return pairs[pairs.length - 1][0];
  }
  CASEVAR.instance = function (line, i, cs) {
    const st = cvState();
    const key = line + ':' + i;
    const pend = st.pending[key];
    if (pend && pend.week === (G.absWeek || 0)) return pend;
    if (pend && pend.chainStage > 0) return pend; /* 链式推进中不重掷变量 */
    let seed = (G.seed || 1) * 7919 + (G.absWeek || 0) * 104729 + i * 1299709
      + Object.keys(st.cool).length * 31;
    const rng = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    let vars = null, combo = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      const dims = CV_DIMS.slice();
      /* 洗牌后取前4维掷值,非中性变量保留1-3个 */
      for (let k = dims.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1)); const t = dims[k]; dims[k] = dims[j]; dims[j] = t; }
      vars = {};
      let nonNeutral = 0;
      dims.forEach(([dk, , pairs]) => {
        const v = cvPick(rng, pairs);
        const neutral = /^(配合|无|常规|充足)$/.test(v);
        if (!neutral && nonNeutral < 3) { vars[dk] = v; nonNeutral++; }
        else if (neutral && rng() < 0.5) vars[dk] = v;
      });
      if (nonNeutral === 0) { /* 保底1个变量 */
        const [dk, , pairs] = dims[0];
        vars[dk] = pairs.filter(x => !/^(配合|无|常规|充足)$/.test(x[0]))[0][0];
      }
      const season = cvSeason();
      if (season !== '平时' && rng() < 0.55) vars.season = season;
      combo = Object.keys(vars).sort().map(k => k + '=' + vars[k]).join('|');
      if (combo !== st.lastCombo[line]) break; /* 同组合不连出 */
    }
    st.lastCombo[line] = combo;
    const hard = Object.values(vars).filter(v => !/^(配合|无|常规|充足|平时)$/.test(v)).length;
    const inst = { key, line, i, vars, combo, week: G.absWeek || 0,
      chain: hard >= 3 || (vars.leader === '主要领导亲自过问' && vars.heat === '媒体关注'),
      chainStage: 0 };
    st.pending[key] = inst;
    return inst;
  };
  const CV_STAGE = ['受理', '核查', '处置', '回访'];
  CASEVAR.describe = function (inst) {
    const labels = { obj: '对象', heat: '舆情', leader: '领导批示', history: '历史', deadline: '期限', resource: '资源', related: '关联人物', season: '时间节点' };
    const tags = Object.keys(inst.vars).filter(k => !/^(配合|无|常规|充足|平时)$/.test(inst.vars[k]))
      .map(k => labels[k] + '：' + inst.vars[k]);
    const dl = inst.vars.deadline === '今日下班前' ? '今日下班前办结（加急）'
      : inst.vars.deadline === '3日内' || inst.vars.leader === '限期办结' ? '3日内办结答复（领导限期批示）'
      : '5个工作日内办结答复';
    return { tags, deadline: dl,
      html: (tags.length ? '<div style="margin-top:6px;line-height:2.1"><b>本件变量：</b>' +
        tags.map(t => '<span class="tag" style="display:inline-block;margin:0 4px 2px 0;line-height:1.9;vertical-align:middle">' + t + '</span>').join('') + '</div>' : '') +
        (inst.chain ? '<div class="sm" style="color:#8a6a33;margin-top:4px"><b>重大件链式推进：</b>受理→核查→处置→回访，当前第 ' +
          (inst.chainStage + 1) + ' 阶段「' + CV_STAGE[inst.chainStage] + '」，每阶段花行动点，办完回访才销号。</div>' : '') };
  };
  CASEVAR.effOptions = function (cs, inst) {
    const v = inst.vars;
    /* 重大件四阶段各有选项: 受理/核查/回访只花1点小收益, 处置阶段才用原选项全额落账,
       避免四阶段重复同一选项、重复扣点与四倍数值 */
    if (inst.chain && inst.chainStage !== 2) {
      const STAGE_OPTS = [
        [{ n: '登记受理并告知办理时限', fx: { stable: .2 }, out: '已登记受理，书面告知当事人办理时限与补正要求，台账编号生成。' },
         { n: '材料初审，缺件一次性告知', fx: { exam: .2 }, out: '材料初审完成，缺件清单一次性告知，避免群众反复跑。' },
         { n: '先安抚情绪，约谈听取诉求', fx: { stable: .4, perf: -.1 }, out: '先约谈听取诉求、安抚情绪，对方同意按程序等待核查结果。' }],
        [{ n: '现场核查并固定证据', fx: { exam: .3 }, out: '现场核查完成，照片、笔录与台账互相印证，事实链闭合。' },
         { n: '调阅档案与原始凭证', fx: { exam: .2, perf: .1 }, out: '原始档案调阅完毕，历史经办过程与责任边界查清。' },
         { n: '约谈相关人员核实情况', fx: { stable: .2, exam: .2 }, out: '相关人员逐一约谈，口径与证据对照后形成核查报告。' }],
        null,
        [{ n: '回访当事人确认结果', fx: { stable: .4 }, out: '回访当事人，对方确认处置结果落实，表示满意。' },
         { n: '公开处置结果接受监督', fx: { stable: .3, exam: .2 }, out: '处置结果在政务公开栏公示，接受群众监督，无异议。' },
         { n: '满意度测评并归档销号', fx: { perf: .2, stable: .2 }, out: '满意度测评达标，全部材料归档，重大件正式销号。' }]
      ];
      return STAGE_OPTS[inst.chainStage].map(o => Object.assign({}, o,
        { apCost: 1, __proper: true, __suffix: '重大件第' + (inst.chainStage + 1) + '阶段「' +
          CV_STAGE[inst.chainStage] + '」，花1行动点。' }));
    }
    const opts = cs.options.map((o, oi) => {
      const fx = JSON.parse(JSON.stringify(o.fx || {}));
      let ap = o.apCost || 1, suffix = '';
      const improper = (fx.risk || 0) > 0;
      const proper = oi === 0;
      const scaleStable = f => { if (fx.stable) fx.stable = Math.round(fx.stable * f * 10) / 10; };
      if (v.heat === '媒体关注') { scaleStable(1.5); if (improper) { fx.risk = (fx.risk || 0) + 2; suffix += '媒体盯着，处置不当将发酵成舆情事件。'; } if (proper) suffix += '处置得当将形成正面报道。'; }
      if (v.heat === '本地论坛关注') { scaleStable(1.25); if (improper) fx.risk = (fx.risk || 0) + 1; }
      if (v.obj === '抵触' || v.obj === '老上访户') {
        if (proper) { ap += 1; suffix += '对象情绪抵触，需多花1点沟通接访。'; }
        if (improper) { fx.risk = (fx.risk || 0) + 1.5; fx.stable = (fx.stable || 0) - 1; suffix += '简单处置将引发复议诉讼/越级上访。'; }
      }
      if (v.obj === '企业主施压' && proper) { fx.exam = (fx.exam || 0) + .5; suffix += '顶住企业施压依法办，考察评价加分。'; }
      if (v.leader === '主要领导亲自过问') {
        if (proper) { fx.perf = (fx.perf || 0) + .6; fx.exam = (fx.exam || 0) + .5; suffix += '主要领导亲自过问，办好获批示肯定。'; }
        if (improper) { fx.risk = (fx.risk || 0) + 1.5; suffix += '领导过问的件处置不当将被问责。'; }
      }
      if (v.leader === '限期办结' && !proper && !improper) fx.perf = (fx.perf || 0) - .5;
      if (v.history && v.history !== '无') {
        if (proper) { ap += 1; suffix += v.history + '，需补齐材料多花1点。'; }
        if (improper && v.history === '档案缺失') fx.risk = (fx.risk || 0) + 2;
      }
      if (v.deadline === '今日下班前') { ap += 1; if (proper) fx.perf = (fx.perf || 0) + .4; suffix += '今日下班前加急，多花1点。'; }
      if (v.resource === '经费不足' && proper) { fx.finance = Math.round(((fx.finance || 0) - .03) * 100) / 100; suffix += '经费不足，需从本级预算挤出配套资金。'; }
      if (v.resource === '人手不足' && proper) { ap += 1; suffix += '人手不足，亲自上手多花1点。'; }
      if (v.related === '亲属牵涉需回避' && !o.__avoid) { fx.risk = (fx.risk || 0) + 3; suffix += '亲属牵涉未回避直接办理，构成违规插手。'; }
      if (v.related === '老领导打招呼' && improper) fx.risk = (fx.risk || 0) + 2.5;
      if (v.related === '下属经办失误' && improper) { fx.risk = (fx.risk || 0) + 2.2; suffix += '掩盖下属失误将连带问责。'; }
      if (v.season && v.season !== '平时') { scaleStable(1.3); if (improper) suffix += v.season + '期间处置不当，问责从严。'; }
      return Object.assign({}, o, { fx, apCost: ap, __suffix: suffix, __proper: proper, __improper: improper });
    });
    /* 变量专属新增选项(真实改变可用选项集) */
    if (v.related === '亲属牵涉需回避')
      opts.push({ n: '主动回避并报备，移交同事办理', fx: { exam: 1, risk: -.5, perf: .3 }, apCost: 1, __avoid: true, __proper: true,
        out: '你书面报备回避，案件移交同事依法办理，组织评价你规矩意识强。', __suffix: '回避是唯一合规选择，其余选项均加风险。' });
    if (v.related === '老领导打招呼')
      opts.push({ n: '婉拒打招呼，按程序办并留痕报备', fx: { exam: 1, perf: .4 }, apCost: 1, __proper: true,
        out: '你礼貌婉拒并按程序办理，留痕报备，考察评价加分。', __suffix: '' });
    if (v.related === '下属经办失误')
      opts.push({ n: '纠正失误并约谈经办人整改', fx: { exam: .6, perf: .3, stable: .4 }, apCost: 1, __proper: true,
        out: '失误当场纠正，经办人被约谈并完善复核流程，未造成后果。', __suffix: '' });
    if (v.obj === '老上访户' || v.obj === '抵触')
      opts.push({ n: '主要领导接访+公开听证', fx: { stable: 1.8, perf: .4 }, apCost: 2, __proper: true,
        out: '公开听证把政策依据摆上台面，诉求合理部分当场解决，信访人息诉罢访。', __suffix: '多花1点行动点，稳定收益最高。' });
    if (v.obj === '企业主施压')
      opts.push({ n: '顺企业之意加快/放宽办理', fx: { perf: .6, risk: 2.5, metrics: { biz: .8 } }, apCost: 1, __improper: true,
        out: '企业满意了，但放宽标准被同行举报，纪委介入核查利益输送。', __suffix: '企业施压下的捷径，风险显著。' });
    if (v.history && v.history !== '无')
      opts.push({ n: '退回补正并书面说明历史问题', fx: { perf: .2, stable: -.2, exam: .4 }, apCost: 1, __proper: true,
        out: '退回补正并书面说明前任遗留/档案缺口，责任边界划清，程序合规。', __suffix: '' });
    if (v.resource === '经费不足')
      opts.push({ n: '分期实施并争取上级专项资金', fx: { perf: .3, stable: .4 }, apCost: 1, __proper: true,
        out: '分期实施保底线，上级专项资金申报获批，群众理解等待。', __suffix: '' });
    if (v.resource === '人手不足')
      opts.push({ n: '统筹抽调专班集中攻坚', fx: { perf: .8, stable: .5 }, apCost: 2, __proper: true,
        out: '专班一月攻坚办结，抽调单位工作同步交接未受影响。', __suffix: '多花1点行动点。' });
    return opts;
  };
  CASEVAR.onHandled = function (line, i, inst, opt, csName) {
    const st = cvState();
    const v = inst.vars;
    /* 后续链: 回访/复议/表扬/问责/舆情发酵,约1个月后落账 */
    const due = (G.absWeek || 0) + 2 + Math.floor(Math.random() * 3);
    let fu = null;
    if (opt.__improper && v.heat === '媒体关注')
      fu = { kind: '舆情发酵', text: '「' + csName + '」处置被媒体追踪报道，舆情发酵，主管部门被要求公开说明。', fx: { stable: -1.5, risk: 1 } };
    else if (opt.__improper && (v.obj === '老上访户' || v.obj === '抵触'))
      fu = { kind: '复议诉讼', text: '「' + csName + '」当事人提起行政复议并越级上访，上级要求重新核查。', fx: { stable: -1.2, perf: -.4 } };
    else if (opt.__improper && v.related === '下属经办失误')
      fu = { kind: '问责', text: '「' + csName + '」下属失误被审计发现，掩盖行为连带问责，约谈分管领导。', fx: { risk: 1.5, exam: -.5 } };
    else if (opt.__proper && v.heat === '媒体关注')
      fu = { kind: '正面报道', text: '「' + csName + '」处置获媒体正面报道，群众满意度回升。', fx: { stable: 1, perf: .5 } };
    else if (opt.__proper && v.obj === '老上访户')
      fu = { kind: '回访', text: '回访「' + csName + '」信访人，对方表示问题解决、息诉罢访，并送来感谢信。', fx: { stable: .8, exam: .4 } };
    else if (opt.__proper && v.leader === '主要领导亲自过问')
      fu = { kind: '领导批示表扬', text: '主要领导在「' + csName + '」办结报告上批示肯定，要求总结推广。', fx: { perf: .6, exam: .5 } };
    else if (inst.chain && inst.chainStage >= 3)
      fu = { kind: '回访', text: '重大件「' + csName + '」回访完成，处置结果向当事人与群众公开，满意度达标销号。', fx: { stable: .6 } };
    if (fu) st.followups.push(Object.assign({ dueWeek: due }, fu));
    if (v.obj === '老上访户' && window.__eventsys)
      __eventsys.registerPerson('petitioner|' + (G.seed || 1), '老周', '老上访户',
        (G.year + '年' + G.month + '月') + '办件「' + csName + '」中你' +
        (opt.__proper ? '依法处置并回访，他息诉罢访' : '处置方式让他不满意，仍在反映'));
    if (inst.chain && inst.chainStage < 3) {
      inst.chainStage += 1;
      return { done: false, stageText: '重大件链式推进：本阶段「' + CV_STAGE[inst.chainStage - 1] +
        '」完成，进入「' + CV_STAGE[inst.chainStage] + '」阶段，下次打开本件继续推进（变量保持不变）。' };
    }
    /* 销号: 同模板2个月冷却,清pending */
    st.cool[line + ':' + i] = (G.absWeek || 0) + 8;
    delete st.pending[line + ':' + i];
    return { done: true, stageText: fu ? '后续链已排定：约' + Math.max(1, Math.round((due - (G.absWeek || 0)) / 4)) + '个月后「' + fu.kind + '」落账。' : '' };
  };
  CASEVAR.tick = function (g) {
    const st = cvState();
    const now = g.absWeek || 0;
    const due = st.followups.filter(f => f.dueWeek <= now);
    if (!due.length) return;
    st.followups = st.followups.filter(f => f.dueWeek > now);
    due.forEach(f => {
      const fxTxt = window.POSTSYS ? POSTSYS.applyFx(g, f.fx || {}) : '';
      if (window.addNews) addNews('办件后续「' + f.kind + '」：' + f.text + (fxTxt ? '（' + fxTxt + '）' : ''));
      if (window.toast) toast('办件后续 · ' + f.kind);
    });
  };


  /* ===== 事件系统(六层轻量版) ===== */
  const EVENTSYS = {};
  window.__eventsys = EVENTSYS;
  function evState() {
    G.eventSys = G.eventSys || { lastWeek: -9, lastMidMonth: -9, bigByTerm: {},
      pending: null, delayed: [], people: {}, log: [], lastEraMonth: -99 };
    const st = G.eventSys;
    st.bigByTerm = st.bigByTerm || {}; st.delayed = st.delayed || [];
    st.people = st.people || {}; st.log = st.log || [];
    return st;
  }
  EVENTSYS.registerPerson = function (personId, name, kind, text) {
    const st = evState();
    st.people[personId] = { personId, name, kind, text,
      week: G.absWeek || 0, date: G.year + '年' + G.month + '月' };
  };
  function evPerson(kind) {
    const st = evState();
    const pool = Object.values(st.people).filter(x => !kind || x.kind === kind);
    if (pool.length) return pool[pool.length - 1];
    /* 无登记时从同源数据取: 团队下属/直接领导/配偶 */
    const p = G.player;
    if (kind === '下属' && p.teamMeta) {
      const id = Object.keys(p.teamMeta)[0];
      if (id) return { personId: id, name: (p.teamMeta[id].name || '下属'), kind,
        text: '你团队里的下属，此前办件协作过', date: '此前' };
    }
    if (kind === '老领导' && window.REG && REG.playerLeader) {
      try { const l = REG.playerLeader(G);
        if (l && l.name) return { personId: l.personId || 'leader', name: l.name, kind,
          text: '你的直接领导（' + (l.title || '') + '）', date: '现任' }; } catch (e) {}
    }
    if (kind === '老上访户')
      return { personId: 'petitioner|' + (G.seed || 1), name: '老周', kind,
        text: '去年你接访过的老上访户，诉求是征地补偿复核', date: '去年' };
    return { personId: 'npc|' + kind + '|' + (G.seed || 1), name: '老同事', kind: kind || '熟人',
      text: '此前工作中有过交集', date: '此前' };
  }
  /* 选项格式: [文案, fx, 结果文本, 延迟后果?{ctx:'审计'|'巡视'|'考察',text,fx}] */
  const EV_SMALL = [
    { t: '群众来访', d: '一位群众到窗口反映小区停车难，情绪有些激动，要求见领导。', opts: [
      ['一键妥善处理：登记诉求并承诺答复时限', { stable: .5 }, '诉求登记转办，群众情绪平复，留下答复时限承诺。'],
      ['亲自接访听完诉求', { stable: .9, exam: .3, energy: -3 }, '你听完诉求并现场协调物业，群众满意离开，耗了些精力。']] },
    { t: '下属请假顶岗', d: '科室骨干家中有事请假一月，手头两件办件临近期限。', opts: [
      ['一键妥善处理：内部调剂分工', { perf: .3 }, '分工调剂完成，办件未受影响，团队氛围不错。'],
      ['自己顶上最急的一件', { perf: .6, energy: -4 }, '你亲自顶岗办结急件，下属回来后主动补班致谢。']] },
    { t: '文件差错', d: '刚印发的文件被发现一处数据口径错误，已发到各单位。', opts: [
      ['一键妥善处理：发更正通知', { exam: .3 }, '更正通知当日发出，未造成执行偏差。'],
      ['召回重印并通报批评经办科室', { perf: .2, stable: -.3 }, '文件召回重印，科室工作更谨慎，但气氛有些紧张。']] },
    { t: '窗口排队投诉', d: '办事大厅上午排队过长，有群众拍视频发到本地论坛。', opts: [
      ['一键妥善处理：增开窗口并致歉', { stable: .6 }, '增开两个窗口分流，论坛帖子更新为已解决。'],
      ['调研堵点优化流程', { perf: .5, stable: .3, energy: -3 }, '发现材料重复提交堵点，流程优化后排队时长减半。']] },
    { t: '会议临时改期', d: '上级会议与本单位专题会撞期，材料已准备完毕。', opts: [
      ['一键妥善处理：专题会顺延并通知到位', {}, '顺延通知到位，无人白跑，材料留待下月。'],
      ['压缩议程两会合并开', { perf: .4, energy: -3 }, '合并会议效率高，但讨论不够充分，两个议题留了尾巴。']] },
  ];
  const EV_MID_LINE = {
    police: { t: '涉警舆情发酵', d: '一段执法视频在网上传播，剪辑掐头去尾，评论区一边倒质疑执法。完整记录显示执法合规但言语生硬。', opts: [
      ['保稳定：先公开完整记录与处置说明', { stable: 1.2, perf: .4 }, '完整记录公开后舆情反转，群众认可执法但提醒规范用语。', { ctx: '巡视', text: '巡视组调阅涉警舆情处置记录，公开透明处置获肯定', fx: { exam: .6 } }],
      ['查到底：先内部核查再对外回应', { stable: -.6, exam: .7, perf: .5 }, '核查三天后发布结论，程序无可挑剔，但舆情已发酵一轮。', { ctx: '巡视', text: '巡视组指出舆情回应迟缓，内部核查虽严谨但错过黄金窗口', fx: { perf: -.4 } }]] },
    finance: { t: '库款紧张预警', d: '国库余额逼近警戒线，工资社保与两个项目拨款同月到期，收入入库要等下旬。', opts: [
      ['保刚性：工资社保优先，项目拨款排序延后', { metrics: { fiscal: 1 }, stable: .4, perf: -.2 }, '刚性支出全额保障，项目单位虽有怨言但理解排序规则。'],
      ['快处置：申请上级调度款周转', { stable: .6, metrics: { fiscal: -.6 }, risk: .5 }, '调度款到账解了燃眉之急，但财政自给能力被上级关注。', { ctx: '审计', text: '审计发现频繁借调度款周转，指出库款管理预警机制不健全', fx: { perf: -.5, risk: .8 } }]] },
    local: { t: '乡镇群体访', d: '驻地乡30余名村民到县政府反映征地补偿款迟迟未到账，情绪激动。', person: '老上访户', opts: [
      ['保稳定：{person}带头，你现场接访承诺到账日期', { stable: 1.4, finance: -.03 }, '你与{person}等代表逐项核对名册，承诺一月内到账，群众散去。'],
      ['查到底：先审计补偿资金流向再答复', { stable: -.8, exam: .8 }, '审计发现资金卡在乡镇账户未及时发放，责任人被处理，但群众多等了十天。', { ctx: '巡视', text: '巡察组核查群体访处置，审计查实截留问题获肯定，但接访迟缓被提醒', fx: { exam: .4, stable: -.3 } }]] },
    discipline: { t: '实名举报处置', d: '群众实名举报某局副局长违规插手工程，附转账记录截图，举报人要求反馈。', opts: [
      ['快处置：初核后立案审查', { perf: .8, exam: .5, stable: .4 }, '初核属实立案，举报人收到反馈，工程招投标被叫停重招。'],
      ['程序完备：先函询再决定是否初核', { exam: .6, stable: -.5 }, '函询中对方串供转移证据，初核难度加大，举报人质疑拖延。', { ctx: '巡视', text: '巡视组复查实名举报处置，函询打草惊蛇被指出处置方式不当', fx: { perf: -.5 } }]] },
    org: { t: '考察信访突发', d: '拟提拔干部考察期间收到信访，反映其任职期间违规用人，公示在即。', opts: [
      ['程序完备：暂停公示先核查信访', { exam: .8, perf: -.2 }, '核查不属实恢复程序，干部本人表示理解，考察公信力提升。'],
      ['保进度：先公示同步核查', { perf: .5, risk: 1.2 }, '公示期间信访发酵，提拔被迫中止，组织部被动。', { ctx: '考察', text: '干部考察复盘指出带信访公示程序失当', fx: { exam: -.6 } }]] },
    develop: { t: '重点项目停工', d: '产业园项目因施工单位资金链断裂停工，农民工工资拖欠，投资方要求政府兜底。', opts: [
      ['保稳定：启用工资保证金并引入新施工方', { stable: 1.2, finance: -.05, perf: .4 }, '工资先行发放，项目换施工方复工，投资方追加投入。'],
      ['查到底：审计项目资金流向再定方案', { exam: .7, stable: -.7 }, '审计查清资金挪用，责任人被处理，但停工又拖了一个月。', { ctx: '审计', text: '审计回访停工项目，资金监管漏洞整改获肯定', fx: { perf: .5 } }]] },
    livelihood: { t: '食品安全舆情', d: '本地论坛曝光某学校食堂食材不新鲜，家长群转发迅速，教育局与市监局互相推诿。', opts: [
      ['快处置：联合检查并公开结果', { stable: 1.3, perf: .5 }, '联合检查发现储存不规范，食堂整改并公开检测报告，家长放心。'],
      ['程序完备：抽检送检等报告再回应', { exam: .5, stable: -.9 }, '检测报告一月后证明食材合格，但舆情已发酵，家长信任受损。', { ctx: '巡视', text: '巡察指出食品安全舆情回应迟缓、部门推诿', fx: { stable: -.4 } }]] },
    resource: { t: '违法占地抢建', d: '巡查发现基本农田边有人连夜抢建养殖棚，镇里反映多次制止无效。', opts: [
      ['快处置：联合执法当场制止拆除', { metrics: { eco: 1.2 }, stable: -.4 }, '抢建被制止拆除，耕地保住，养殖户损失部分材料费有怨言。'],
      ['程序完备：立案调查听证后处置', { exam: .6, metrics: { eco: -.6 } }, '听证期间养殖棚建成投产，拆除成本与阻力大增。', { ctx: '审计', text: '耕地保护审计指出抢建处置程序冗长、执法不力', fx: { perf: -.4 } }]] },
    housing: { t: '问题楼盘业主聚集', d: '停工楼盘业主到住建局聚集，要求明确交付日期，有人直播。', person: '老上访户', opts: [
      ['保稳定：{person}等业主代表座谈，公布保交楼时间表', { stable: 1.3, perf: .3 }, '时间表与资金监管情况公开，业主代表认可，聚集散去。'],
      ['查到底：先审计预售资金去向再答复', { exam: .8, stable: -.8 }, '审计查清资金挪用并追回部分，但业主多等半月情绪更激。', { ctx: '审计', text: '保交楼审计肯定资金追回，但指出业主沟通机制缺失', fx: { exam: .4, stable: -.3 } }]] },
  };
  const EV_LIFE = [
    { t: '父母就医', d: '父亲体检发现需要住院手术，母亲打电话来，你手头正赶一个重要材料。', opts: [
      ['请假陪护，工作交接给副手', { stable: .3, perf: -.3, energy: 4 }, '手术顺利，副手顶岗无差错，家人安心。'],
      ['白天上班晚上陪护硬撑', { perf: .4, energy: -8 }, '工作没耽误，但连轴转一月身体透支，材料还出了个小错。']] },
    { t: '配偶工作变动', d: '配偶单位改制面临转岗，情绪低落，家里开支也要重新规划。', opts: [
      ['陪配偶梳理选择并调整家庭预算', { stable: .4 }, '配偶转到更稳定的岗位，家庭预算重新排定，无后顾之忧。'],
      ['托关系帮配偶安排好岗位', { risk: 2, stable: .2 }, '岗位安排了，但托关系的事被同事议论，留下廉政风险记录。', { ctx: '巡视', text: '巡视谈话中有人反映配偶岗位安排托关系，组织提醒注意影响', fx: { exam: -.6, risk: .8 } }]] },
    { t: '孩子升学', d: '孩子面临升学择校，学区房与名校名额让全家焦虑，有人暗示花钱能进。', opts: [
      ['按学区政策正常入学', { exam: .5, stable: .3 }, '孩子就近入学适应良好，你心里踏实。'],
      ['托人打招呼进名校', { risk: 2.2 }, '孩子进了名校，但打招呼的记录留在教育局，风险隐患埋下。', { ctx: '巡视', text: '巡视发现子女入学打招呼问题，组织函询要求说明', fx: { exam: -.8, risk: 1 } }]] },
    { t: '老同学请托', d: '老同学找上门，想让你给辖区企业打个招呼承揽工程，话说得很直白。', person: '老同学', opts: [
      ['明确拒绝并讲清规矩', { exam: .8, stable: -.2 }, '老同学悻悻而去，同学群里有些微词，但你守住了底线。'],
      ['含糊应付不表态', { risk: 1 }, '老同学拿着你的含糊话去企业招摇，企业来核实，你被动澄清。', { ctx: '巡视', text: '巡视组收到反映：有人借你的名义承揽工程，含糊表态被指出', fx: { exam: -.5, risk: .8 } }]] },
    { t: '家庭大额开支', d: '家里老人看病加孩子培训，半年开支超预算，存款见底，配偶提议借消费贷。', opts: [
      ['削减非必要开支并如实申报财产变化', { exam: .5 }, '家庭开支回归平衡，财产申报如实更新，组织核查无异常。'],
      ['借消费贷周转不申报', { risk: 1.2, stable: .2 }, '周转开了，但大额借贷未申报，干部个人事项报告埋下隐患。', { ctx: '考察', text: '个人事项核查发现大额借贷未申报，被提醒谈话', fx: { exam: -.6 } }]] },
  ];
  const EV_TEAM = [
    { t: '领导批示风格变化', d: '主要领导最近批示明显变细变严，多次退回材料要求补充数据口径。', person: '老领导', opts: [
      ['主动汇报请教批示标准并调整材料', { exam: .6, perf: .4 }, '{person}对你的主动很满意，材料一次通过率明显提升。'],
      ['按老套路报送碰运气', { perf: -.5, stable: -.2 }, '材料又被退回两次，专题会进度受影响。']] },
    { t: '同事竞争同一空缺', d: '你和一位同事同时进入某空缺岗位考察名单，对方资历更老、呼声不低。', opts: [
      ['正常竞争，靠实绩说话', { exam: .5, perf: .4 }, '考察组全面比较后你以实绩胜出，同事表示服气。'],
      ['私下打听考察组动向拉票', { risk: 1.8 }, '拉票行为被考察组察觉，组织评价打折，空缺给了同事。', { ctx: '考察', text: '干部考察复盘提及拉票传闻，组织印象受损', fx: { exam: -.7 } }]] },
    { t: '下属被举报', d: '你提拔过的下属被举报违规接受宴请，纪委来函了解情况。', person: '下属', opts: [
      ['如实说明并配合核查，不护短', { exam: .7, stable: -.2 }, '核查属实{person}被提醒谈话，你的用人责任被认定为监督提醒到位。'],
      ['出面说情希望从轻', { risk: 1.6 }, '说情被纪委记录，你与下属双双被约谈。', { ctx: '巡视', text: '巡视指出你为下属说情干预监督执纪', fx: { exam: -.7, risk: .8 } }]] },
    { t: '班子分工调整征求意见', d: '主要领导征求分工调整意见，拟把信访维稳这块硬骨头交给你。', person: '老领导', opts: [
      ['服从安排并提出配套支持请求', { perf: .5, exam: .5 }, '{person}批准增配两名干部，你接下硬骨头并打开局面。'],
      ['以业务不熟为由推辞', { perf: -.3, exam: -.4 }, '分工给了别人，你在班子中的担当评价下降。']] },
  ];
  const EV_ERA = [
    { t: '巡察组进驻', d: '市委巡察组进驻你单位开展常规巡察，为期一个月，重点看工程项目与选人用人。', era: '巡视', opts: [
      ['主动提供材料清单并配合谈话', { exam: .7, perf: .2 }, '配合态度获巡察组肯定，指出的问题多为程序性整改项。'],
      ['突击补材料应付巡察', { risk: 1.5 }, '补造材料被巡察组识破，问题性质升级。']] },
    { t: '年度考核改革节点', d: '上级推行考核改革：平时考核权重上升，群众评价纳入，台账式迎检被叫停。', era: '考察', opts: [
      ['按新规重构平时考核台账', { perf: .6, exam: .5 }, '平时考核记录完整真实，年底考核名列前茅。'],
      ['观望等细则，维持老台账', { perf: -.4 }, '细则落地后补台账手忙脚乱，平时考核分被扣。']] },
    { t: '机构改革风声', d: '传闻本轮机构改革涉及你单位职能划转，干部队伍人心浮动。', opts: [
      ['开会稳定队伍并摸清职能底数', { stable: .8, perf: .3 }, '队伍稳定，职能底数摸清，改革方案征求意见时你有备而来。'],
      ['放任传闻发酵', { stable: -.7, perf: -.3 }, '两名骨干申请调走，工作衔接受影响。']] },
  ];
  function evFill(txt, person) {
    return String(txt || '').replace(/\{person\}/g, person ? person.name : '当事人');
  }
  /* 事件选项权限分层: 科员(<=1)阅览上报/请示领导; 科级(2-3)审核退回; 处级以上(>=4)才召回通报拍板 */
  const EV_MINLV = { '下属请假顶岗': 2, '下属被举报': 3, '班子分工调整征求意见': 5 };
  function evEligible(tpl) {
    const p = G.player || {}, lv = p.level || 0;
    if (EV_MINLV[tpl.t] != null && lv < EV_MINLV[tpl.t]) return false;
    if (tpl.t === '配偶工作变动' && !p.spouse) return false;
    if (tpl.t === '孩子升学' && !(p.family && p.family.child)) return false;
    return true;
  }
  function evPick(pool) {
    const ok = pool.filter(evEligible);
    const use = ok.length ? ok : pool;
    return use[Math.floor(Math.random() * use.length)];
  }
  const EV_AUTH_LOW = [
    ['召回重印并通报批评经办科室', '立即报告科长，拟更正通知请示领导处理'],
    ['一键妥善处理：发更正通知', '一键妥善处理：拟更正通知报科长审核后发出'],
    ['一键妥善处理：增开窗口并致歉', '一键妥善处理：请示领导增设窗口并向群众致歉'],
    ['一键妥善处理：内部调剂分工', '一键妥善处理：报告科长协调顶岗分工'],
    ['一键妥善处理：专题会顺延并通知到位', '一键妥善处理：请示领导顺延专题会并通知到位'],
    ['压缩议程两会合并开', '拟压缩议程方案请示领导'],
    ['快处置：初核后立案审查', '快处置：初核后报请领导决定下一步'],
    ['程序完备：暂停公示先核查信访', '程序完备：报请领导暂缓公示，先核查信访'],
    ['保稳定：启用工资保证金并引入新施工方', '保稳定：拟方案报批后启用保证金、引入新施工方'],
    ['快处置：联合执法当场制止拆除', '快处置：立即报告并配合联合执法制止抢建'],
    ['保刚性：工资社保优先，项目拨款排序延后', '保刚性：拟工资社保优先的排序方案报领导审定'],
    ['保稳定：先公开完整记录与处置说明', '保稳定：拟公开说明报领导审定后发布'],
    ['快处置：联合检查并公开结果', '快处置：报请领导组织联合检查并公开结果'],
    ['公布保交楼时间表', '拟保交楼时间表报领导审定后公布'],
    ['你现场接访承诺到账日期', '你陪同接访登记诉求，到账日期报领导审定后承诺'],
    ['开会稳定队伍并摸清职能底数', '配合摸清职能底数并向领导汇报队伍思想动态'],
    ['按新规重构平时考核台账', '按新规整理平时考核台账报科长审核'],
  ];
  function evAuthOpt(txt, lv) {
    let t = String(txt || '');
    if (lv <= 1) { for (const [a, b] of EV_AUTH_LOW) t = t.split(a).join(b); }
    else if (lv <= 3) {
      t = t.split('召回重印并通报批评经办科室').join('审核退回重印，并提醒经办人核对口径');
    }
    return t;
  }
  EVENTSYS.auditAuthority = function (lv) {
    const banned = lv <= 1 ? ['通报批评', '责令', '拍板', '召回重印', '增开窗口', '内部调剂',
      '立案审查', '暂停公示', '联合执法当场', '启用工资保证金并'] : ['通报批评经办科室'];
    const pools = [].concat(EV_SMALL, EV_LIFE, EV_TEAM, EV_ERA, Object.values(EV_MID_LINE));
    const bad = [];
    pools.forEach(tpl => tpl.opts.forEach(o => {
      const t = evAuthOpt(o[0], lv);
      banned.forEach(w => { if (t.indexOf(w) >= 0) bad.push(tpl.t + '：' + t); });
    }));
    return bad;
  };
  EVENTSYS.make = function (tier, forceTpl) {
    const pc = window.POSTSYS ? POSTSYS.classify(G) : { line: 'local', lineName: '' };
    let tpl = forceTpl, layer = '';
    if (!tpl) {
      if (tier === 'small') { tpl = evPick(EV_SMALL); layer = '日常插曲'; }
      else if (tier === 'era') { tpl = evPick(EV_ERA); layer = '时代节点'; }
      else {
        const r = Math.random();
        if (r < 0.5) { tpl = EV_MID_LINE[pc.line] || EV_MID_LINE.local; layer = '岗位突发 · ' + pc.lineName; }
        else if (r < 0.75) { tpl = evPick(EV_LIFE); layer = '人生事件'; }
        else { tpl = evPick(EV_TEAM); layer = '班子事件'; }
      }
    }
    const person = tpl.person ? evPerson(tpl.person) : null;
    return { tier, layer: layer || tpl.layer || '事件', title: tpl.t,
      desc: evFill(tpl.d, person), person: person ? { personId: person.personId, name: person.name,
        kind: person.kind, text: person.text, date: person.date } : null,
      era: tpl.era || null,
      opts: tpl.opts.map(o => ({ n: evAuthOpt(evFill(o[0], person), (G.player || {}).level || 0), fx: o[1] || {},
        out: evFill(o[2], person), delayed: o[3] || null })),
      week: G.absWeek || 0, date: G.year + '年' + G.month + '月' };
  };
  EVENTSYS.resolveDelayed = function (ctx) {
    const st = evState();
    const due = st.delayed.filter(d => d.ctx === ctx);
    if (!due.length) return [];
    st.delayed = st.delayed.filter(d => d.ctx !== ctx);
    due.forEach(d => {
      const fxTxt = window.POSTSYS ? POSTSYS.applyFx(G, d.fx || {}) : '';
      const msg = '延迟后果兑现（' + ctx + '）：' + d.text +
        '【源头：' + d.sourceDate + '「' + d.sourceTitle + '」选择「' + d.sourceChoice + '」】' +
        (fxTxt ? '（' + fxTxt + '）' : '');
      if (window.addNews) addNews(msg);
      if (window.LOGIC8) try { LOGIC8.log(G, '延迟后果', 0, msg); } catch (e) {}
      st.log.push({ kind: 'delayed', ctx, text: msg, week: G.absWeek || 0 });
    });
    return due;
  };
  EVENTSYS.choose = function (idx) {
    const st = evState();
    const ev = st.pending;
    if (!ev || !ev.opts[idx]) return null;
    const o = ev.opts[idx];
    const fxTxt = window.POSTSYS ? POSTSYS.applyFx(G, o.fx || {}) : '';
    st.pending = null;
    st.log.push({ kind: ev.tier, layer: ev.layer, title: ev.title, choice: o.n,
      week: G.absWeek || 0, date: ev.date });
    if (st.log.length > 60) st.log = st.log.slice(-60);
    if (o.delayed) st.delayed.push({ ctx: o.delayed.ctx, text: o.delayed.text,
      fx: o.delayed.fx || {}, sourceTitle: ev.title, sourceChoice: o.n, sourceDate: ev.date,
      dueAbsMonth: G.year * 12 + G.month + 14 });
    if (ev.person) EVENTSYS.registerPerson(ev.person.personId, ev.person.name,
      ev.person.kind, ev.date + '「' + ev.title + '」中你选择：' + o.n);
    if (window.addNews) addNews('「' + ev.title + '」已处理。' + fxTxt);
    if (ev.era) EVENTSYS.resolveDelayed(ev.era);
    if (window.save) save();
    if (window.renderGame) renderGame();
    return { out: o.out, fxTxt };
  };
  EVENTSYS.cardHtml = function () {
    const st = evState();
    const ev = st.pending;
    if (!ev) return '';
    const tierName = { small: '日常插曲 · 可一键妥善处理', mid: '突发事件 · 分支选择无唯一正确答案',
      era: '时代节点', big: '重大突发' }[ev.tier] || '事件';
    return '<div class="card" data-eventcard="1" style="border:1px solid #e8dcc4;background:#fffdf5">' +
      '<div class="ch"><span class="ic orange">事</span><h3>' + ev.title + '</h3>' +
      '<span class="tail">' + ev.layer + ' · ' + tierName + '</span></div>' +
      (ev.person ? '<p class="sm" style="margin:0 0 6px;color:#8a6a33">人物回归：<b>' + ev.person.name +
        '</b>（' + ev.person.kind + '）— 前情：' + ev.person.text + '（' + ev.person.date + '）</p>' : '') +
      '<p class="sm" style="margin:0 0 8px;line-height:1.8">' + ev.desc + '</p>' +
      '<div style="display:flex;flex-direction:column;gap:6px">' +
      ev.opts.map((o, i) => '<button class="btn sm ' + (i === 0 ? 'primary' : '') +
        '" data-eventopt="' + i + '" style="min-height:44px;text-align:left">' + o.n + '</button>').join('') +
      '</div><p class="sm dim" style="margin:6px 0 0">事件不占行动点、不阻塞本月必办；选择后果不同，延迟后果将在审计/巡视/考察时兑现并注明源头。</p></div>';
  };
  if (!window.__eventsysBound) {
    window.__eventsysBound = true;
    document.addEventListener('click', function (e) {
      const b = e.target.closest && e.target.closest('[data-eventopt]');
      if (!b || b.disabled) return;
      /* 防重复点击: 立即禁用全部选项并移除卡片, 不等整页重渲染 */
      const card = b.closest('[data-eventcard]');
      if (card) {
        card.querySelectorAll('[data-eventopt]').forEach(x => { x.disabled = true; });
        card.setAttribute('data-eventdone', '1');
      }
      const r = EVENTSYS.choose(Number(b.getAttribute('data-eventopt')));
      if (card && card.parentNode) card.parentNode.removeChild(card);
      if (r && window.toast) toast(r.out.slice(0, 60));
    });
  }
  /* 频率闸门: 每月至多1事件(中事件优先);大事件每任期1-2且必办未清不叠;
     时代节点巡察约3年一轮/考核12月;延迟后果到期兜底兑现 */
  EVENTSYS.tick = function () {
    const st = evState();
    const now = G.absWeek || 0, absM = G.year * 12 + G.month;
    /* 延迟后果到期兜底(14个月未遇对应节点则在年终考核/审计中兑现) */
    st.delayed.filter(d => d.dueAbsMonth <= absM).slice()
      .forEach(d => EVENTSYS.resolveDelayed(d.ctx));
    if (st.pending || st.lastWeek === now) return null;
    if (!G.player || !G.player.position || !G.player.position.title) return null;
    const mustPending = (G.rel && G.rel.must || []).filter(m => m.status === 'pending').length;
    const termKey = String(G.player.postStartAbs || 0);
    const bigUsed = st.bigByTerm[termKey] || 0;
    const tenureMonths = G.player.tenureInLevel || 0;
    /* 时代节点: 巡察约36个月一轮 */
    if (absM - st.lastEraMonth >= 36 && Math.random() < 0.5) {
      st.lastEraMonth = absM; st.lastWeek = now;
      st.pending = EVENTSYS.make('era', EV_ERA[0]);
      return st.pending;
    }
    if (G.month === 12 && st.lastMidMonth !== absM && Math.random() < 0.95) {
      st.lastMidMonth = absM; st.lastWeek = now;
      st.pending = EVENTSYS.make('era', EV_ERA[1]);
      EVENTSYS.resolveDelayed('考察');
      return st.pending;
    }
    /* 重大突发接F03: 每任期1-2,必办未清不叠加 */
    if (bigUsed < 2 && tenureMonths >= 6 && mustPending === 0 && Math.random() < 0.048) {
      st.bigByTerm[termKey] = bigUsed + 1; st.lastWeek = now;
      st.log.push({ kind: 'big', title: '重大突发（F03事故问责）', week: now,
        date: G.year + '年' + G.month + '月' });
      if (window.F03) F03.start(G);
      return { tier: 'big' };
    }
    /* 月推进频率: 中事件原每月约76%出现(每月30% x4次机会) -> 单次72%;
       日常插曲合并为每月至多1件(原约2.6件/月), 总事件约94%/月不过载 */
    const midReady = st.lastMidMonth !== absM;
    const r = Math.random();
    if (midReady && r < 0.72) {
      st.lastMidMonth = absM; st.lastWeek = now;
      st.pending = EVENTSYS.make('mid');
      return st.pending;
    }
    if (r < 0.94) {
      st.lastWeek = now;
      st.pending = EVENTSYS.make('small');
      return st.pending;
    }
    return null;
  };
  EVENTSYS.simulate = function (months) {
    /* 频率模拟(不改存档): 按月闸门概率估算分布 */
    let small = 0, mid = 0, big = 0, era = 0, bigTerm = 0;
    let seed = (G.seed || 1) * 31 + 7;
    const rng = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let m = 0; m < months; m++) {
      if (bigTerm < 2 && m >= 6 && rng() < 0.048) { big++; bigTerm++; continue; }
      const r = rng();
      if (r < 0.72) mid++;
      else if (r < 0.94) small++;
    }
    return { months, small, mid, big, era,
      perMonth: Math.round((small + mid + big) / months * 100) / 100 };
  };

  function govAction(kind) {
    const p = G.player, b = G.busy;
    if ((p.ap || 0) < 1) { toast('行动点不够，先推进一月'); return; }
    const pc = POSTSYS.classify(G);
    const clerk = (p.level || 0) <= 1;
    /* ---- 专属办件详情 ---- */
    if (String(kind).indexOf('case:') === 0) {
      const i = Number(String(kind).slice(5));
      const csRaw = (window.__casevar && __casevar.isCentral() ? __casevar.centralCases(pc.line) : (pc.def.cases || []))[i];
      const cs = (window.__casevar && __casevar.decorate) ? __casevar.decorate(csRaw) : csRaw;
      if (!cs || caseCount(pc.line, i) <= 0) { toast('这一项暂时没有待办'); return; }
      const roleNote = clerk
        ? '你当前是经办人员：负责审核材料、提出办理建议，重大事项报科室负责人和分管领导审定，不单独拍板。'
        : (p.level || 0) <= 3 ? '你负责审核把关并提出处理意见，重大事项报分管领导审定。'
        : '你负责审定处理方案，并对结果负责。';
      const langOpt = window.__langOptionFor ? __langOptionFor(G, cs, pc.line) : null;
      const bonus = window.__entryFxBonus ? __entryFxBonus(p, pc.line, cs) : { fx: {}, notes: [] };
      const inst = window.__casevar ? __casevar.instance(pc.line, i, cs) : null;
      const cvDesc = inst ? __casevar.describe(inst) : { tags: [], deadline: '5个工作日内办结答复', html: '' };
      const effOpts = inst ? __casevar.effOptions(cs, inst) : cs.options;
      const allOpts = effOpts.concat(langOpt ? [langOpt] : []);
      modal(cs.name,
        '<div style="font-size:13.5px;line-height:1.75">' +
        '<div><b>来文单位：</b>' + cs.from + '</div>' +
        '<div><b>办理对象：</b>' + cs.obj + '</div>' +
        '<div><b>办理时限：</b>' + cvDesc.deadline + '</div>' + cvDesc.html +
        '<div style="margin-top:6px"><b>案情与材料要点：</b>' + cs.facts + '</div>' +
        '<div style="margin-top:6px"><b>随件材料：</b>' + cs.mats.join('、') + '</div>' +
        '<p class="sm dim" style="margin:8px 0 0">' + roleNote + '选择办理方式后扣行动点（协助/翻译选项多花 1 点），结果叙述与数值同步落账。</p>' +
        (bonus.notes.length ? '<p class="sm" style="margin:6px 0 0;color:var(--primary)">' + bonus.notes.join('；') + '</p>' : '') +
        (window.REL ? REL.coopNote(pc.line, i) : '') +
        (langOpt && !langOpt.langBonus ? '<p class="sm dim" style="margin:6px 0 0">本地群众沟通需要语言支持：你暂无对应语言/经历，可请当地干部协助或配翻译（非民族门槛，普通岗位规则一致）。</p>' : '') +
        '</div>',
        allOpts.map((o, oi) => ({
          n: o.n + '（' + fxPreview(o.fx) + ((o.apCost || 1) > 1 ? ' · 行动点-' + o.apCost : '') + '）' + (o.__suffix ? ' — ' + o.__suffix : ''),
          c: oi === 0 || o.langBonus ? 'primary' : '',
          fn: () => {
            const apCost = o.apCost || 1;
            if ((p.ap || 0) < apCost) { toast('行动点不够（需 ' + apCost + ' 点），先推进一月'); return; }
            p.ap -= apCost;
            const cvRes = (inst && window.__casevar) ? __casevar.onHandled(pc.line, i, inst, o, cs.name) : { done: true, stageText: '' };
            if (cvRes.done) G.caseBox[pc.line + ':' + i] = Math.max(0, caseCount(pc.line, i) - 1);
            if (window.__B26_CASE_DONE__) __B26_CASE_DONE__(pc, i, cs, o);
            if (b.pending > 0) b.pending--;
            const fx = Object.assign({}, o.fx);
            const coopFx = window.REL ? REL.coopFx(pc.line, i) : null;
            if (coopFx) { Object.keys(coopFx).forEach(k => { fx[k] = Math.round(((fx[k] || 0) + coopFx[k]) * 10) / 10; }); REL.consumeCoop(pc.line, i); }
            /* 月推进: 单件代表整月一批次, 数值效果x1.8（风险同比例, 不鼓励违规） */
            Object.keys(fx).forEach(k => {
              if (k === 'metrics') Object.keys(fx.metrics).forEach(mk =>
                fx.metrics[mk] = Math.round(fx.metrics[mk] * 1.8 * 10) / 10);
              else if (typeof fx[k] === 'number')
                fx[k] = Math.round(fx[k] * 1.8 * 10) / 10;
            });
            Object.keys(bonus.fx).forEach(k => {
              if (k === 'metrics') { fx.metrics = Object.assign({}, fx.metrics || {}); Object.keys(bonus.fx.metrics).forEach(mk => fx.metrics[mk] = (fx.metrics[mk] || 0) + bonus.fx.metrics[mk]); }
              else fx[k] = Math.round(((fx[k] || 0) + bonus.fx[k]) * 10) / 10;
            });
            const fxTxt = POSTSYS.applyFx(G, fx);
            const outTxt = o.out + (cvRes.stageText ? ' ' + cvRes.stageText : '') + (bonus.notes.length ? '（' + bonus.notes.join('；') + '）' : '') +
              (coopFx ? '（人际协作生效：补充材料/部门会签已计入办理效果）' : '');
            addNews('「' + cs.name + '」' + (cvRes.done ? '办结' : '已推进') + '。' + fxTxt);
            save(); renderGame();
            modal('办理结果 · ' + cs.name,
              '<p style="margin:0;line-height:1.8">' + outTxt + '</p>' +
              '<p class="sm" style="margin:8px 0 0;color:var(--primary)"><b>数值落账：</b>' + fxTxt + '</p>',
              [{ n: '知道了', c: 'primary' }]);
          },
        })).concat([{ n: '先放一放', c: 'ghost' }]));
      return;
    }
    /* ---- 群众留言转办 ---- */
    if (String(kind).indexOf('gwmsg:') === 0) {
      const id = decodeURIComponent(String(kind).slice(6));
      const d = window.GW ? GW.data(G, 'district') : null;
      const m = d && d.msgs.find(x => x.id === id);
      if (!m) { toast('留言已办结或已转办'); return; }
      modal('群众留言办理 · ' + m.title,
        '<div style="font-size:13.5px;line-height:1.75">' +
        '<div><b>留言日期：</b>' + m.date + ' · <b>留言人：</b>' + m.from + '</div>' +
        '<div><b>承办部门：</b>' + m.dept + '（政府网站政民互动转办）</div>' +
        '<div style="margin-top:6px"><b>当前状态：</b>' + m.status + '。' + m.reply + '</div>' +
        '<p class="sm dim" style="margin:8px 0 0">办理结果将同步公开到政府网站留言答复栏，已办结必须写明实际办理结果。</p></div>',
        [{ n: '依法依规办理并公开答复（绩效+0.7 · 稳定+0.8）', c: 'primary', fn: () => {
            p.ap -= 1;
            const fxTxt = POSTSYS.applyFx(G, { perf: .7, stable: .8 });
            G.gwReply = G.gwReply || {};
            G.gwReply[id] = m.doneText || '经承办部门核查处理，问题已解决，办理结果已电话告知留言人，欢迎监督。';
            G.__gwCache = {};
            addNews('群众留言办结「' + m.title + '」：' + G.gwReply[id] + '（' + fxTxt + '）');
            toast('留言已办结，答复已同步政府网站 · ' + fxTxt);
            save(); renderGame();
          } },
         { n: '模板化敷衍答复（稳定-0.8 · 风险+0.6）', fn: () => {
            p.ap -= 1;
            const fxTxt = POSTSYS.applyFx(G, { stable: -.8, risk: .6 });
            G.gwReply = G.gwReply || {};
            G.gwReply[id] = '已责成相关部门调查处理，感谢您的关注。';
            G.__gwCache = {};
            addNews('群众留言敷衍答复「' + m.title + '」，群众不满意并再次留言（' + fxTxt + '）');
            toast('敷衍答复被群众指出：' + fxTxt);
            save(); renderGame();
          } },
         { n: '先放一放', c: 'ghost' }]);
      return;
    }
    /* ---- 会议详情 ---- */
    if (kind === 'meeting') {
      if ((b.meeting || 0) <= 0) { toast('本月没有待开会议'); return; }
      const topics = {
        org: '干部工作专题会：研究干部考察、任前审核与教育监督事项',
        discipline: '纪检监察工作例会：研究线索处置与巡察整改督办',
        police: '治安形势分析会：研判警情、案件与重点场所管控',
        finance: '财政收支调度会：研究预算执行、拨付排序与债务风险',
        develop: '重点项目调度会：研究立项审批、投资完成与要素保障',
        resource: '自然资源专题会：研究用地保障、耕地保护与卫片整改',
        housing: '住建工作专题会：研究工程质量安全与问题楼盘处置',
        livelihood: '民生工作专题会：研究学位、医疗、就业与信访积案',
        local: '常务会议/专题会：研究重点工作推进与分工落实',
      };
      modal('会议议题',
        '<p style="margin:0;line-height:1.8"><b>议题：</b>' + (topics[pc.line] || topics.local) + '</p>' +
        '<p class="sm dim">参会方式不同，结果不同；开会花 1 行动点（代表本月系列会议）。</p>',
        [{ n: '认真准备，汇报本岗情况并提出建议（考察+1.2 · 精力-3）', c: 'primary', fn: () => {
            p.ap -= 1; b.meeting--;
            const fxTxt = POSTSYS.applyFx(G, { exam: 1.2, energy: -3, perf: .6 });
            addNews('参加' + pc.lineName + '专题会议并汇报本岗工作（' + fxTxt + '）');
            toast('会议开完，汇报得到认可 · ' + fxTxt); save(); renderGame();
          } },
         { n: '只听不说，记下任务清单（考察+0.4 · 精力-2）', fn: () => {
            p.ap -= 1; b.meeting--;
            const fxTxt = POSTSYS.applyFx(G, { exam: .4, energy: -2 });
            addNews('参加专题会议，领回任务清单（' + fxTxt + '）');
            toast('会议开完 · ' + fxTxt); save(); renderGame();
          } },
         { n: '请假缺席，事后补看纪要（考察-0.6）', fn: () => {
            p.ap -= 1; b.meeting--;
            const fxTxt = POSTSYS.applyFx(G, { exam: -.6 });
            addNews('请假缺席专题会议，事后补看纪要（' + fxTxt + '）');
            toast('缺席已登记 · ' + fxTxt); save(); renderGame();
          } },
         { n: '先放一放', c: 'ghost' }]);
      return;
    }
    /* ---- 排班详情 ---- */
    if (kind === 'week') {
      const n = parseInt(b.week) || 0;
      if (n >= 6) { toast('本月排班已满'); return; }
      modal('本月排班',
        '<p style="margin:0;line-height:1.8">选择本班次职责，落实后花 1 行动点（代表本月轮值批次），排班进度 ' + b.week + '。</p>',
        [{ n: '值班值守：接听电话、处置突发事项（绩效+0.8 · 精力-2）', c: 'primary', fn: () => {
            p.ap -= 1; b.week = (n + 1) + '/6';
            const fxTxt = POSTSYS.applyFx(G, { perf: .8, energy: -2, stable: .6 });
            addNews('值班值守班次完成，突发事项均已登记转办（' + fxTxt + '）');
            toast('值班完成 · ' + fxTxt); save(); renderGame();
          } },
         { n: '一线巡查/窗口坐班：直接面对服务对象（绩效+0.6 · 稳定+1.0 · 精力-2）', fn: () => {
            p.ap -= 1; b.week = (n + 1) + '/6';
            const fxTxt = POSTSYS.applyFx(G, { perf: .6, stable: 1.0, energy: -2 });
            addNews('一线巡查/窗口坐班完成，现场解决群众诉求（' + fxTxt + '）');
            toast('班次完成 · ' + fxTxt); save(); renderGame();
          } },
         { n: '先放一放', c: 'ghost' }]);
      return;
    }
    toast('这一项暂时没有待办');
  }
  function secondAction(i) {
    const p = G.player, nowAbs = G.year * 12 + G.month;
    if (p.secondment && p.secondment.endAbs > nowAbs) { toast('正在借调中，到期再申请'); return; }
    if ((p.ap || 0) < 2) { toast('行动点不够 2 点'); return; }
    const opts = [
      ['市委组织部干部科', 3, () => { p.attrs.exp = clamp((p.attrs.exp || 0) + 5, 0, 100); p.examPts = r1((p.examPts || 0) + 1); }],
      ['市纪委监委案件监督管理室', 3, () => { p.attrs.clean = clamp((p.attrs.clean || 50) + 3, 0, 100); p.examPts = r1((p.examPts || 0) + 0.8); }],
      ['上级政府办公室综合科', 6, () => { p.attrs.exp = clamp((p.attrs.exp || 0) + 8, 0, 100); p.perf = r1((p.perf || 0) + 1.5); }],
    ];
    const o = opts[i]; if (!o) return;
    p.ap -= 2;
    p.secondment = { where: o[0], months: o[1], start: G.year + '年' + G.month + '月', endAbs: nowAbs + o[1] };
    o[2]();
    p.history.push(G.year + '年' + G.month + '月 · 借调' + o[0] + '（' + o[1] + '个月）');
    addNews('借调通知：到' + o[0] + '工作' + o[1] + '个月');
    if (window.CAREER) CAREER.show({ mode: '借调', termMonths: o[1],
      fromTitle: (p.position || {}).title || '', fromUnit: (p.position || {}).unitNow || (p.position || {}).org || '',
      fromLevel: p.level || 0, toTitle: '借调工作人员', toUnit: o[0], toLevel: p.level || 0,
      basis: '借调申请经原单位与借调单位协商同意' });
    else toast('借调已批：' + o[0]);
    save(); renderGame();
  }
  function bindActions() {
    $$('[data-nav]').forEach(e => e.onclick = ev => { ev.preventDefault(); PAGE = e.dataset.nav; renderGame(); });
    $$('[data-detail]').forEach(e => e.onclick = () => {
      if (e.dataset.detail === 'hist') {
        modal('履职纪事', G.player.history.length
          ? G.player.history.slice(-60).reverse().map(h => `<div style="border-bottom:1px dashed var(--line);padding:5px 0">${h}</div>`).join('')
          : '<p class="dim">还没有记录</p>');
      } else {
        const p = G.player;
        modal('考察分明细', `<div class="kv"><span>起点入仕</span><span>${p.examGrade || '合格'}</span></div>
          <div class="kv"><span>年度考核累计</span><span>${p.evalYears.reduce((a, y) => a + y.points, 0).toFixed(1)}</span></div>
          <div class="kv"><span>走动与汇报</span><span>${(p.examPts - 50.6).toFixed(1)}</span></div>
          <div class="kv"><span>合计考察分</span><span><b>${Math.max(0,Math.min(100,p.examPts||0)).toFixed(1)}</b> / 100</span></div>
          <p class="sm dim">考察分只看硬指标，不看你说了什么。</p>`);
      }
    });
    $$('[data-move]').forEach(e => e.onclick = () => doMove(e.dataset.move));
    $$('[data-gift-tempt]').forEach(e => e.onclick = () => { e.disabled = true; e.style.opacity = '.45';
      giftFlow({ name: e.dataset.giftName || '领导', title: e.dataset.giftTitle || '',
        personId: e.dataset.giftPid || null,
        favor: e.dataset.giftFavor != null && e.dataset.giftFavor !== '' ? Number(e.dataset.giftFavor) : null }); });
    $$('[data-comm-target]').forEach(e => e.onclick = () => {
      $$('[data-comm-target]').forEach(x => x.classList.toggle('primary', x === e));
    });
    $$('[data-buy]').forEach(e => e.onclick = () => buyCar(e.dataset.buy));
    $$('[data-caract]').forEach(e => e.onclick = () => carAction(e.dataset.caract));
    $$('[data-luxbuy]').forEach(e => e.onclick = () => { if (window.CONC) CONC.buyLux(G, e.dataset.luxbuy); });
    $$('[data-luxevent]').forEach(e => e.onclick = () => { if (window.CONC) CONC.luxEvent(G, e.dataset.luxevent === 'accept'); });
    $$('[data-luxseize]').forEach(e => e.onclick = () => { if (window.CONC) CONC.seizeAdvance(G, Number(e.dataset.luxseize)); });
    $$('[data-breakpromo]').forEach(e => e.onclick = () => { if (window.CONC) CONC.startBreakPromo(G); });
    $$('[data-candrefresh]').forEach(e => e.onclick = () => { if (window.EX && EX.refreshCandidates) { const r = EX.refreshCandidates(G); toast(r.msg); if (r.ok) { save(); renderGame(); } } });
    $$('[data-govact]').forEach(e => e.onclick = () => govAction(e.dataset.govact));
    $$('[data-second]').forEach(e => e.onclick = () => secondAction(Number(e.dataset.second)));
    $$('[data-transfer]').forEach(e => e.onclick = () => transferAction(e.dataset.transfer));
    $$('[data-region-transfer]').forEach(e => e.onclick = () => regionTransferAction());
    $$('[data-clean-selfcheck]').forEach(e => e.onclick = () => cleanSelfCheckAction());
    /* 车图：放进容器后统一绘制（优先真照片，否则渲染） */
    $$('.carBox').forEach(box => {
      const m = CAR.modelById(box.dataset.model);
      if (m) CAR.paint(box, m, box.dataset.plate, { province: box.dataset.prov });
    });
    const nw = $('#btnNextWeek');
    if (nw) nw.onclick = () => {
      if (window.REL && !window.__mustForceAdvance && !REL.beforeAdvance()) return;
      window.__mustForceAdvance = false;
      nextWeek();
      if (window.REL) REL.afterAdvance();
    };
    (function () {
      const w = document.getElementById('apWarn');
      if (w) w.style.display = ((G.player&&G.player.ap) || 0) <= 0 ? 'block' : 'none';
    })();
    document.querySelectorAll('[data-marry]').forEach(e => e.onclick = () => {
      const i = Number(e.dataset.marry);
      const c = (G.candidates || [])[i];
      if (!c) return;
      const mr = EX.marry(G, c);
      if (mr && mr.ok === false) { toast(mr.msg); return; }
      G.candidates = [];
      save(); renderGame();
      modal('喜结连理', '<div style="text-align:center;padding:10px 0">' +
        '<div style="font-size:13.5px;color:#7a7186;letter-spacing:4px">结 婚 证</div>' +
        '<div style="font-size:20px;font-weight:400;color:#7a2b3a;letter-spacing:4px;margin:14px 0">' + (G.player.name) + ' ❤ ' + c.name + '</div>' +
        '<div style="font-size:15px;color:#5b3b6f">' + c.role + ' · ' + c.age + ' 岁</div>' +
        '<div class="sm" style="color:#7a5c1e;margin-top:8px">' + c.desc + '</div></div>' +
        '<div class="note" style="margin-top:14px">婚后配偶月收入会并入家庭净资产，帮你更快买车。</div>',
        [{ n: '好', c: 'primary' }]);
    });
    document.querySelectorAll('[data-child]').forEach(e => e.onclick = () => {
      const r = EX.haveChild(G);
      if (!r.ok) { toast(r.msg); return; }
      save(); renderGame(); toast('孩子出生了：' + r.name);
    });
    document.querySelectorAll('[data-navto]').forEach(e => e.onclick = () => { PAGE = e.dataset.navto; renderGame(); });
    /* ==== 地图：点省 ==== */
    /* 排行榜 */
    if (window.bindRankPage && document.querySelector('[data-rkfilter]')) bindRankPage(G);
    /* 政府网站 */
    if (window.bindGovSite && document.querySelector('[data-gwtab]')) bindGovSite(G);
    /* 组织架构展开 */
    if (window.bindOrgPage && (document.querySelector('[data-orgopen]') || document.querySelector('[data-orgdept]') || document.querySelector('[data-orgperson]') || document.querySelector('[data-orgtable]') || document.querySelector('[data-orgsecperson]'))) bindOrgPage(G);
    /* 排行榜：点人看档案 */
    if (window.__bindCardNames && document.querySelector('[data-cardname]')) window.__bindCardNames(G);
    /* 任免通知：点人看档案 */
    if (window.AP && AP.bind && document.querySelector('[data-appname]')) AP.bind(G);
    /* 人物关系：点人看档案 */
    if (window.PL && PL.bindPersonClick && document.querySelector('[data-personid]')) PL.bindPersonClick(G);
    /* 人物关系：用人权 */
    document.querySelectorAll('[data-pl]').forEach(e => e.onclick = () => {
      const [pid, kind] = e.dataset.pl.split(':');
      const r = PL.act(G, Number(pid), kind);
      if (!r.ok) { toast(r.msg); return; }
      toast(r.msg);
      save(); renderGame();
    });
    /* 升职 / 平调：先选职位 */
    document.querySelectorAll('[data-pick]').forEach(e => e.onclick = () => {
      const [pid, kind] = e.dataset.pick.split(':');
      const person = PL.roster(G).list.find(x => x.id === Number(pid));
      if (!person) return;
      /* 送礼请托（违纪风险）：不问岗位，直接加好感 */
      if (kind === 'favor') { e.disabled = true; e.style.opacity = '.45'; giftFlow(person); return; }
      if (kind !== 'promote' && kind !== 'transfer') return;
      modal(kind === 'promote' ? '提拔 · 选择岗位' : '平调 · 选择岗位',
        renderJobPicker(G, person, kind), [{ n: '取消', c: 'ghost' }]);
      setTimeout(() => {
        document.querySelectorAll('[data-jobpick]').forEach(b => b.onclick = () => {
          const [pid2, kind2, idx] = b.dataset.jobpick.split(':');
          const r = PL.act(G, Number(pid2), kind2, Number(idx));
          const bigModal = document.getElementById('modalHost');
          if (r.vote) {
            modal(r.ok ? '常委会表决通过' : '常委会表决未通过',
              renderVoteResult(r.vote) + (r.ok ? '<p class="sm" style="margin-top:10px;color:#3f7d5c">已任命：' + r.msg + '</p>' : ''),
              [{ n: '知道了', c: 'primary' }]);
          } else {
            bigModal.innerHTML = '';
            toast(r.ok ? r.msg : r.msg);
          }
          save(); renderGame();
        });
      }, 40);
    });
    /* 给配偶安排编制 */
    document.querySelectorAll('[data-spouse]').forEach(e => e.onclick = () => {
      const sp = G.player.spouse;
      if (!sp) return;
      const posts = PL.SPOUSE_POSTS || [];
      modal('安排配偶 · ' + sp.name,
        '<p class="sm dim" style="margin:0 0 10px">配偶人事走三路径（合规随调/公开推荐回避/私下打招呼高风险），须真实空缺+资格+你的级别高于目标岗位；公务员编制必须公开考试，不能直接安排。请到「人生」页亲属名册办理：</p>' +
        posts.map((po, i) => '<button data-spousepick="' + i + '" style="display:block;width:100%;text-align:left;' +
          'margin-bottom:6px;padding:9px 12px;border:1px solid ' + (po.risk >= 35 ? '#e0b8b2' : 'var(--line)') + ';' +
          'background:' + (po.risk >= 35 ? '#fff8f7' : '#fffdfa') + ';border-radius:9px;font-size:12.5px;cursor:pointer">' +
          '<b style="color:#5b3b6f">' + po.n + '</b>' +
          '<span class="sm dim"> · ' + po.dept + '</span>' +
          '<span class="tag" style="float:right;font-size:11px;color:' + (po.risk >= 35 ? '#a5463e' : '#7a7186') + '">风险 +' + Math.round(po.risk / 4) + '</span>' +
          '</button>').join(''),
        [{ n: '取消', c: 'ghost' }]);
      setTimeout(() => {
        document.querySelectorAll('[data-spousepick]').forEach(b => b.onclick = () => {
          const r = PL.placeSpouse(G, Number(b.dataset.spousepick));
          document.getElementById('modalHost').innerHTML = '';
          toast(r.ok ? r.msg : r.msg);
          save(); renderGame();
        });
      }, 40);
    });
    /* 提交罢免案 */
    document.querySelectorAll('[data-recall]').forEach(e => e.onclick = () => {
      const pid = Number(e.dataset.recall);
      const person = PL.roster(G).list.find(x => x.id === pid);
      if (!person || !window.PERM) return;
      const r = PERM.submitRecall(G, person);
      toast(r.ok ? r.msg : r.msg);
      save(); renderGame();
    });
    /* 提交处分建议 */
    document.querySelectorAll('[data-suggest]').forEach(e => e.onclick = () => {
      const pid = Number(e.dataset.suggest);
      const person = PL.roster(G).list.find(x => x.id === pid);
      if (!person || !window.PERM) return;
      const r = PERM.suggest(G, person);
      toast(r.ok ? r.msg : r.msg);
      save(); renderGame();
    });
    /* 跑腿办事 */
    document.querySelectorAll('[data-errand]').forEach(e => e.onclick = () => {
      const pid = Number(e.dataset.errand);
      const person = PL.roster(G).list.find(x => x.id === pid);
      if (!person) return;
      modal('跑腿办事 · ' + person.title + person.name,
        '<p class="sm dim" style="margin:0 0 10px">给上级或同事办事，攒好感，将来提拔时用得上。</p>' +
        PL.ERRANDS.map(er =>
          '<button data-errandgo="' + pid + ':' + er.k + '" style="display:block;width:100%;text-align:left;' +
          'margin-bottom:6px;padding:9px 12px;border:1px solid ' + (er.risk ? '#e0b8b2' : 'var(--line)') + ';' +
          'background:' + (er.risk ? '#fff8f7' : '#fffdfa') + ';border-radius:9px;font-size:12.5px;cursor:pointer">' +
          '<b style="color:#5b3b6f">' + er.n + '</b>' +
          '<span class="sm dim"> · ' + er.desc + '</span>' +
          '<span style="float:right;font-size:11px;color:' + (er.risk ? '#a5463e' : '#3f7d5c') + '">' +
            er.ap + '行动点' + (er.money ? ' · ' + er.money + '万' : '') + ' · 好感+' + er.favor +
            (er.risk ? ' · 风险+' + er.risk : '') + '</span></button>').join(''),
        [{ n: '取消', c: 'ghost' }]);
      setTimeout(() => {
        document.querySelectorAll('[data-errandgo]').forEach(b => b.onclick = () => {
          const [pid2, k2] = b.dataset.errandgo.split(':');
          const r = PL.runErrand(G, Number(pid2), k2);
          document.getElementById('modalHost').innerHTML = '';
          toast(r.ok ? r.msg : r.msg);
          save(); renderGame();
        });
      }, 40);
    });
    /* 安置亲属 */
    document.querySelectorAll('[data-fam]').forEach(e => e.onclick = () => {
      const pid = Number(e.dataset.fam);
      const person = PL.roster(G).list.find(x => x.id === pid);
      if (!person) return;
      const posts = PL.RELATIVE_POSTS || [];
      modal('安排亲属 · ' + person.name + '（' + (person.relation || '') + '）',
        '<p class="sm dim" style="margin:0 0 10px">公务员编制必须公开考试、不能直接安排。此入口已关闭，请到「人生」页亲属名册走三路径（合规随调/公开推荐回避/私下打招呼）：</p>' +
        posts.map((po, i) => '<button data-fampick="' + pid + ':' + i + '" style="display:block;width:100%;text-align:left;' +
          'margin-bottom:6px;padding:9px 12px;border:1px solid ' + (po.risk >= 30 ? '#e0b8b2' : 'var(--line)') + ';' +
          'background:' + (po.risk >= 30 ? '#fff8f7' : '#fffdfa') + ';border-radius:9px;font-size:12.5px;cursor:pointer">' +
          '<b style="color:#5b3b6f">' + po.n + '</b>' +
          '<span class="sm dim"> · ' + po.dept + '</span>' +
          '<span class="tag" style="float:right;font-size:11px;color:' + (po.risk >= 30 ? '#a5463e' : '#7a7186') + '">风险 +' + Math.round(po.risk / 4) + '</span>' +
          '</button>').join(''),
        [{ n: '取消', c: 'ghost' }]);
      setTimeout(() => {
        document.querySelectorAll('[data-fampick]').forEach(b => b.onclick = () => {
          const [pid2, i2] = b.dataset.fampick.split(':');
          const r = PL.act(G, Number(pid2), 'place', Number(i2));
          document.getElementById('modalHost').innerHTML = '';
          toast(r.ok ? r.msg : r.msg);
          save(); renderGame();
        });
      }, 40);
    });
    /* 事件中心 */
    document.querySelectorAll('[data-social]').forEach(e => e.onclick = () => {
      const [key, idx] = e.dataset.social.split(':');
      const r = SC.exec(G, key, Number(idx));
      if (!r.ok) { toast(r.msg); return; }
      toast(r.ev.title + '：' + r.opt.n);
      save(); renderGame();
    });
    document.querySelectorAll('.provRow').forEach(e => e.onclick = () => {
      window.__mapState.selProv = e.dataset.prov;
      renderGame();
    });
    document.querySelectorAll('[data-prov]').forEach(e => e.onclick = () => {
      window.__mapState.selProv = e.dataset.prov;
      renderGame();
    });
    /* ==== 政务沙盘：办事务 ==== */
    document.querySelectorAll('[data-act]').forEach(e => e.onclick = () => {
      const r = runGovAction(G, e.dataset.act);
      if (!r.ok) { toast(r.msg); return; }
      const a = r.action;
      addNews(G.year + '年' + G.month + '月 · ' + a.n + '（' + (G.player.position && G.player.position.county || '本地') + '）');
      toast(a.n + '：已办结');
      save(); renderGame();
      const c = document.getElementById('townCanvas');
      if (c && window.drawTown) setTimeout(() => drawTown(c, G), 40);
    });
    /* ==== 任务 ==== */
    /* 单项任务只走内联 onclick=__doTask，批量只走 __doTaskAll（常规事务），
       不再二次绑定 [data-task]，避免一次点击双重执行/重复扣点。 */
    /* ==== 风险：主动向组织说明、整改清退（不花钱打点消风险） ==== */
    document.querySelectorAll('[data-appease]').forEach(e => e.onclick = () => {
      const p = G.player;
      if ((p.ap || 0) < 2) { toast('行动点不够 2 点：主动说明需要准备材料'); return; }
      const absM = G.year * 12 + G.month;
      if (p.lastRectifyAbs && absM - p.lastRectifyAbs < 3) {
        toast('本季度已主动说明过，整改措施落实后再报告'); return;
      }
      const before = RISK.get(G);
      p.ap -= 2;
      p.lastRectifyAbs = absM;
      /* 清退违纪所得（有则退），最大一条风险按主动交代从轻减半，不清零 */
      const refund = Math.min(5, Math.max(0, p.netWorth || 0));
      if (refund > 0) p.netWorth = Math.round((p.netWorth - refund) * 10) / 10;
      let top = null;
      (p.riskLog || []).forEach(x => { if (!top || x.v > top.v) top = x; });
      if (top) top.v = Math.ceil(top.v / 2);
      if (p.attrs && typeof p.attrs.clean === 'number')
        p.attrs.clean = Math.min(100, p.attrs.clean + 2);
      const after = RISK.get(G);
      addNews('主动向组织说明问题并整改清退' + (refund ? '违纪所得 ' + refund + ' 万元' : '') +
        '，风险 ' + before + ' → ' + after + '（主动交代从轻，但不清零）');
      toast('主动说明整改：风险 ' + before + ' → ' + after + '，廉洁+2' +
        (refund ? '，清退 ' + refund + ' 万' : ''));
      save(); renderGame();
    });
    /* 送礼/破格提拔不设入口：旧按钮即使残留也只提示违纪风险 */
    document.querySelectorAll('[data-gift],[data-breakpromote],[data-break]').forEach(e => e.onclick = () => {
      if (window.__temptationEvent) window.__temptationEvent('有人暗示送礼请托能“破格提拔”');
    });
    /* ==== 安排亲戚 ==== */
    document.querySelectorAll('[data-relative]').forEach(e => e.onclick = () => {
      const r = FAVOR.placeRelative(G, Number(e.dataset.relative));
      if (!r.ok) { toast(r.msg); return; }
      toast('安排了' + r.rel.name + '，风险 +' + r.risk);
      save(); renderGame();
    });
    /* ==== 提拔自己人 ==== */
    document.querySelectorAll('[data-follow]').forEach(e => e.onclick = () => {
      const r = FAVOR.promoteFollower(G, e.dataset.follow);
      if (!r.ok) { toast(r.msg); return; }
      toast('提拔了' + r.name + '，风险 +' + r.risk);
      save(); renderGame();
    });
    /* ==== 免职 ==== */
    document.querySelectorAll('[data-fire]').forEach(e => e.onclick = () => {
      const name = e.dataset.fire;
      modal('免去职务', '<p style="margin:0 0 10px">确定免去 <b>' + name + '</b> 的职务？</p>' +
        '<p class="sm dim">风险 +14，并会结下仇。将来他可能在背后举报你。</p>',
        [{ n: '算了' }, { n: '免职', c: 'primary', fn: () => {
          const r = FAVOR.fire(G, name, '不胜任现职');
          toast('已免去' + name + '，风险 +' + r.risk);
          save(); renderGame();
        } }]);
    });
    document.querySelectorAll('[data-house]').forEach(e => e.onclick = () => {
      const r = LF.buyHouse(G, e.dataset.house);
      if (!r.ok) { toast(r.msg); return; }
      save(); renderGame();
      modal('乔迁之喜', '<div style="text-align:center;padding:10px 0">' +
        '<div style="font-size:13.5px;color:#7a7186;letter-spacing:4px">乔 迁 之 喜</div>' +
        '<div style="font-size:20px;font-weight:400;color:#7a2b3a;letter-spacing:3px;margin:14px 0">' + r.house.name + '</div>' +
        '<div style="font-size:15px;color:#5b3b6f">' + r.house.price + ' 万 · ' + r.house.desc + '</div></div>',
        [{ n: '好', c: 'primary' }]);
    });
    document.querySelectorAll('[data-gov]').forEach(e => e.onclick = () => {
      const a = LF.GOV_ACTIONS.find(x => x.key === e.dataset.gov);
      if (!a) return;
      const p = G.player;
      if ((p.ap || 0) < a.cost) { toast('行动点不够'); return; }
      p.ap -= a.cost;
      a.fx(G);
      if (window.SCENE_ANIM && a.key === 'invest') SCENE_ANIM.play(G, 'invest');
      if (window.SCENE_ANIM && a.key === 'people') SCENE_ANIM.play(G, 'research');
      toast(a.name + '：已推进');
      save(); renderGame();
    });
    document.querySelectorAll('[data-retire]').forEach(e => e.onclick = () => {
      if (window.SCENE_ANIM) SCENE_ANIM.play(G, 'retireFarewell');
      const r = LF.retire(G);
      if (window.CAREER) CAREER.record(
        { fromTitle: (G.player.position || {}).title || r.rankName, toTitle: '退休',
          fromUnit: (G.player.position || {}).unitNow || '', toUnit: '离退休干部管理服务机构',
          fromLevel: G.player.level || 0, toLevel: G.player.level || 0 },
        '退休', CAREER.interpret({ fromTitle: (G.player.position || {}).title || r.rankName,
          toTitle: '退休', fromLevel: G.player.level || 0, toLevel: G.player.level || 0 }, '退休'),
        '退休纪念');
      modal('退休 · 一生总结',
        '<div style="text-align:center;padding:10px 0">' +
        '<div style="font-size:13.5px;color:#7a7186;letter-spacing:4px">退 休 通 知</div>' +
        '<div style="font-size:20px;font-weight:400;color:#7a2b3a;letter-spacing:4px;margin:14px 0">' + r.name + '</div>' +
        '<div style="font-size:15px;color:#5b3b6f">最终职级：' + r.rankName + '</div></div>' +
        '<div style="margin-top:14px;font-size:13.5px;line-height:2">' +
        '从政 ' + r.years + ' 年 · 退休金 ' + r.pension + ' 元/月<br>' +
        '家庭净资产 ' + r.netWorth.toFixed(1) + ' 万 · 名车 ' + r.cars + ' 辆<br>' +
        '子女 ' + r.children + ' 人' + (r.spouse ? ' · 配偶 ' + r.spouse : '') + '<br>' +
        '人生评分 <b style="color:#7a2b3a;font-size:20px">' + r.score + '</b> / 100</div>' +
        ((G.careerLog && G.careerLog.length)
          ? '<div style="margin-top:12px"><b>生涯时间轴</b>' + G.careerLog.slice().reverse().slice(0, 8).map(x =>
              '<div class="sm dim" style="padding:3px 0;border-bottom:1px dashed var(--border)">' + x.date + ' · ' + x.type +
              '：' + (x.from || '—') + ' → ' + (x.to || '—') + '</div>').join('') +
            '<p class="sm dim">整理办公物品、归档交接完成。下一代如报考公务员，须独立参加招考入职，不存在职务、级别与权力继承。</p></div>'
          : ''),
        [{ n: '重新来过', c: 'primary', fn: () => { localStorage.removeItem('fy_v2_save'); location.reload(); } }, { n: '再看看' }]);
    });
    document.querySelectorAll('[data-disc-good],[data-disc-bad]').forEach(e => e.onclick = () => {
      const good = e.hasAttribute('data-disc-good');
      const r = LF.answerDiscipline(G, good);
      document.getElementById('modalHost').innerHTML = '';
      toast(r.msg);
      save(); renderGame();
    });
    const bp = $('#btnPromote');
    const _pn = document.getElementById('btnPromoNext'); if (_pn) _pn.onclick = () => advancePromo();
    if (bp) bp.onclick = tryPromote;
    const rs = $('#rankSearch');
    if (rs) rs.oninput = e => {
      const kw = e.target.value.trim().toLowerCase();
      document.querySelectorAll('.cadreRow').forEach(r => {
        r.style.display = (!kw || (r.dataset.s || '').includes(kw)) ? '' : 'none';
      });
    };
  }

  const MOVE_FX = {
    report: p => { p.examPts += 3; p.attrs.loyal += 0.4; },
    ask: p => { p.examPts += 2; p.attrs.bold += 0.4; },
    share: p => { p.examPts += 5; p.perf += 0.6; p.attrs.exec += 0.4; },
    guard: p => { p.examPts += 5; p.mentorTrain = (p.mentorTrain || 0) + 1; },
    peer: p => { p.examPts += 7; p.attrs.ambition += 0.3; },
    climb: p => { const ok = Math.random() < clamp(p.examPts / 130, 0.1, 0.6); p.examPts += ok ? 4 : -1; toast(ok ? '打听到了一个位置' : '没打听到什么'); },
    gift: p => { p.netWorth -= 0.5; const risk = clamp((100 - p.attrs.clean) / 100, 0.05, 0.6); if (Math.random() < risk * 0.4) { G.risk += 1; p.attrs.clean -= 5; toast('这笔礼惹了闲话（廉政风险 +1）'); } else { p.examPts += 6; toast('关系走近了些'); } },
    askinfo: p => { p.examPts += 1; },
    walk: p => { p.examPts += 2; },
    local: p => { p.netWorth -= 0.5; p.examPts += 3; },
    gift2: p => MOVE_FX.gift(p),
    goods: p => { p.examPts += 4; },
    tea: p => { p.energy = Math.min(100, p.energy + 15); },
    cover: p => { p.examPts += 3; p.perf += 0.3; },
  };

  function doMove(k) {
    const p = G.player;
    if (k === 'climb' || k === 'gift' || k === 'gift2' || k === 'local' || k === 'guard') {
      temptationEvent('有人暗示跑官送礼能“活动位置”');
      return;
    }
    const a = [...FY.MOVE_ACTIONS, ...FY.VISIT_ACTIONS, ...FY.REST_ACTIONS].find(x => x.k === k);
    if (!a) return;
    if (p.ap < (a.cost || 0)) { toast('行动点不够了，先推进一月'); return; }
    const selBtn = document.querySelector('[data-comm-target].primary');
    const ti = selBtn ? Number(selBtn.dataset.commTarget) : 0;
    const target = commTargets()[ti] || commTargets()[0];
    const absWeek = G.absWeek || 0;
    p.commLog = p.commLog || {};
    const key = target.name + ':' + k;
    const last = p.commLog[key];
    if (last != null && absWeek - last < 2) {
      toast('冷却中：刚与' + target.name + '就「' + a.n + '」沟通过，隔一月再谈，避免反复打扰');
      window.__lastComm = '冷却提示：与' + target.name + '的「' + a.n + '」本月围绕同一事项已沟通，下月再跟进；反复点击不增加效果。';
      renderGame(); return;
    }
    const repeat = last != null;
    p.commLog[key] = absWeek;
    p.ap -= (a.cost || 0);
    const gain = repeat ? 1 : 2;
    p.examPts = r1((p.examPts || 0) + gain);
    if (k === 'share' || k === 'peer') p.perf = r1((p.perf || 0) + (repeat ? 0.2 : 0.5));
    if (k === 'grass') { G.stable = Math.min(100, (G.stable || 80) + 1); }
    const results = {
      report: '汇报了本职进展与卡点，' + target.name + '明确了下一步口径，你少走了弯路；对方态度：认可主动汇报。',
      ask: '请示事项得到明确答复，责任边界划清，避免了越权或拖延；对方态度：肯定事先请示。',
      share: '接下跨部门难办事项并协同推进，堵点打通一处；同事评价：靠得住。',
      peer: '与' + target.name + '对接了具体事项分工，材料一次过审；关系靠工作协作增进，不涉及财物。',
      grass: '在基层摸到真实情况：群众最急的是办事跑多趟，你把问题带回列入整改清单。',
      askinfo: '咨询到最新政策口径，办件标准对齐，避免退回重报。',
      walk: '与' + target.name + '沟通了具体事项，信息互通，问题有了落点。',
      goods: '工作对接完成，台账与口径统一。',
      tea: '休息恢复精力。', cover: '帮同事顶班，攒下正常同志情谊。',
    };
    const txt = a.n + ' · 对象：' + target.name + '（' + target.role + '）—— ' + (results[k] || '沟通完成。') +
      (repeat ? '（同一对象同一事项重复沟通，效果递减）' : '');
    window.__lastComm = txt;
    addNews(txt);
    toast(a.n + '完成：' + target.name);
    save(); renderGame();
  }
  /* 送礼请托统一流程：确认后必弹结果（已送出/未送出/没送成），
     写清扣行动点、花费、好感不变、风险与线索；同人本月只处理一次，按钮置灰防重复 */
  window.__leaderTendency = function (fv) {
    if (fv == null) return '—';
    if (fv >= 80) return '强力推荐（升职希望大）';
    if (fv >= 65) return '倾向推荐（升职希望提升）';
    if (fv >= 50) return '正常推荐（升职希望一般）';
    if (fv >= 40) return '推荐意愿弱（升职希望偏低）';
    return '不推荐（升职希望低，优秀也可能明升暗降）';
  };
  function giftFlow(person, scene) {
    const p = G.player;
    person = person || { name: '领导', title: '' };
    const key = person.personId || person.name;
    const absM = G.year * 12 + G.month;
    p.giftLock = p.giftLock || {};
    const escG = s => String(s == null ? '' : s).replace(/[&<>"]/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let fv = null;
    if (typeof person.favor === 'number') fv = person.favor;
    else if (person.personId && G.favorById && typeof G.favorById[person.personId] === 'number')
      fv = G.favorById[person.personId];
    const fvTxt = fv == null ? '不变' : fv + ' → ' + fv + '（不变）';
    const result = (title, rows) => modal(title,
      rows.map(r => '<div class="kv"><span>' + r[0] + '</span><span>' + r[1] + '</span></div>').join(''),
      [{ n: '知道了', c: 'primary' }]);
    if (p.giftLock[key] === absM) {
      result('送礼请托结果 · 本月已处理', [
        ['结果', '本月已对' + escG(person.name) + '处理过送礼请托，不能重复'],
        ['行动点 / 花费', '未扣'], ['好感', fvTxt], ['风险线索', '不新增']]);
      return;
    }
    modal('送礼请托（违纪风险）',
      (scene ? '<p>' + escG(scene) + '。</p>' : '') +
      '<p>给' + escG(person.name) + (person.title ? '（' + escG(person.title) + '）' : '') +
      '送礼打点、请托说情，属于违纪行为。坚持送礼将扣 <b>1 行动点</b>、花费 <b>0.5 万元</b>，' +
      '好感 <b>+2~4</b>（同一人每月上限 +4），领导推荐倾向随好感提升、<b>升职希望提升</b>；' +
      '但廉政风险与问题线索<b>明显增加（+20）</b>，对方日后被查时送礼记录还会加重你的处分风险。' +
      '提拔仍须八项条件、职数空缺与完整任职流程，无破格通道。</p>',
      [{ n: '拒绝送礼，正常沟通工作', c: 'primary', fn: () => {
          p.giftLock[key] = absM;
          if (p.attrs && typeof p.attrs.clean === 'number')
            p.attrs.clean = Math.min(100, p.attrs.clean + 2);
          if (scene) p.examPts = (p.examPts || 0) + 1;
          addNews('拒绝给' + person.name + '送礼请托，改为正常沟通工作，廉洁记录加分');
          save(); renderGame();
          result('送礼请托结果 · 未送出', [
            ['结果', '你拒绝了送礼，礼<b>没有送出</b>'],
            ['行动点', '未扣'], ['花费', '0 万元'], ['好感', fvTxt],
            ['廉洁', '+2' + (scene ? '，考察记录 +1' : '')], ['风险线索', '无']]);
        } },
       { n: '坚持送礼（风险）', fn: () => {
          if ((p.ap || 0) < 1) {
            result('送礼请托结果 · 没送成', [
              ['结果', '行动点不足，礼<b>没有送出</b>'],
              ['行动点', '未扣（当前 ' + (p.ap || 0) + '）'], ['花费', '0 万元'],
              ['好感', fvTxt], ['风险线索', '无新增']]);
            return;
          }
          if ((p.netWorth || 0) < 0.5) {
            result('送礼请托结果 · 没送成', [
              ['结果', '钱不够（需 0.5 万元），礼<b>没有送出</b>'],
              ['行动点', '未扣'], ['花费', '0 万元'],
              ['好感', fvTxt], ['风险线索', '无新增']]);
            return;
          }
          p.giftLock[key] = absM;
          p.ap -= 1;
          p.netWorth = Math.round(((p.netWorth || 0) - 0.5) * 10) / 10;
          /* 好感+2~4（同人每月上限+4，giftLock 保证本月只送一次）写唯一源 favorById */
          const gain = 2 + Math.floor(Math.random() * 3);
          let pid = person.personId || null;
          if (!pid && window.FAVOR && FAVOR.leaders(G)[0]) pid = FAVOR.leaders(G)[0].personId;
          G.favorById = G.favorById || {};
          const fvBefore = fv == null ? (pid && G.favorById[pid] != null ? G.favorById[pid] : 50) : fv;
          const fvAfter = Math.max(0, Math.min(100, fvBefore + gain));
          if (pid) G.favorById[pid] = fvAfter;
          p.riskLog = p.riskLog || [];
          p.riskLog.push({ kind: 'gift', note: '给' + person.name + '送礼请托', v: 20,
            personId: pid, personName: person.name, giftFavor: fvAfter - fvBefore,
            date: G.year + '/' + G.month });
          if (p.attrs && typeof p.attrs.clean === 'number')
            p.attrs.clean = Math.max(0, p.attrs.clean - 6);
          p.clueFreezeUntil = absM + 6;
          addNews('给' + person.name + '送礼请托已送出，好感+' + (fvAfter - fvBefore) +
            '，但留下明显问题线索，任职可能冻结；对方被查时记录将加重风险');
          save(); renderGame();
          result('送礼请托结果 · 已送出', [
            ['结果', '礼<b>已送出</b>，对方未当场退回'],
            ['行动点', '-1（剩 ' + p.ap + '）'],
            ['花费', '0.5 万元（净资产剩 ' + p.netWorth.toFixed(1) + ' 万）'],
            ['好感', fvBefore + ' → ' + fvAfter + '（+' + (fvAfter - fvBefore) + '，同一人每月上限 +4）'],
            ['领导推荐倾向', window.__leaderTendency(fvAfter) + '，升职希望提升'],
            ['廉政风险', '+20，问题线索明显增加'], ['廉洁', '-6'],
            ['任职', '冻结核查 6 个月；对方被查时送礼记录加重风险']]);
        } }]);
  }
  window.__giftFlow = giftFlow;
  window.__giftLocked = function (g, key) {
    return !!g && !!g.player && (g.player.giftLock || {})[key] === g.year * 12 + g.month;
  };
  /* 跑官/送礼诱惑走同一流程，结果弹窗同口径 */
  function temptationEvent(scene) { giftFlow(null, scene); }
  window.__temptationEvent = temptationEvent;

  function nextWeek() {
    repairTenure(G);
    /* FIX3F 多标签写锁：旧标签禁止推进（推进必写档），先刷新对齐 */
    if (window.__checkTabLock && window.__checkTabLock()) return;
    const p = G.player;
    if (window.__monthlyMigrate) __monthlyMigrate(G); /* 旧周推进存档一次性迁移 */
    /* 月推进: absWeek 内部仍以周计时, 一次推进 +4 周, 周粒度计时器日历速率不变 */
    G.absWeek = (G.absWeek || 0) + 4;
    try { if (window.__casevar) __casevar.tick(G); } catch (e) {}
    try { if (window.__eventsys) __eventsys.tick(); } catch (e) {}
    if (window.__financeTick) window.__financeTick(G); /* 财政入账：城市月结余整月到账 */
    /* 统一时钟：推进一月 = +1 个日历月（同日，月末钳制：1月31日→2月28日→3月28日） */
    const __prevAbs = G.year * 12 + G.month;
    const __nd = new Date(Date.UTC(G.year, G.month, 1));
    const __lastDay = new Date(Date.UTC(__nd.getUTCFullYear(), __nd.getUTCMonth() + 1, 0)).getUTCDate();
    G.year = __nd.getUTCFullYear(); G.month = __nd.getUTCMonth() + 1;
    G.day = Math.min(G.day || 1, __lastDay);
    const __crossedMonth = (G.year * 12 + G.month) > __prevAbs;
    if (__crossedMonth && G.month === 1) G.__yearRoll = 1;
    (function () { /* 政务待办每月进新件（原每月量 x 约3，积压上限同步放大） */
      G.busy = G.busy || { pending: 6, meeting: 1, project: 2, week: '0/6', appoint: 0, petition: 2 };
      const b = G.busy;
      b.pending = Math.max(0, Math.min(24, (b.pending || 0) + irnd(6, 12) + (p.difficulty === '挑战' ? 2 : p.difficulty === '轻松' ? -2 : 0)));
      b.meeting = irnd(2, 4);
      b.project = Math.max(1, Math.min(8, (b.project || 2) + irnd(-1, 2)));
      b.petition = Math.min(12, (b.petition || 0) + irnd(0, 4));
      b.week = '0/6';
      if ((p.level || 0) >= 3) b.appoint = Math.min(6, (b.appoint || 0) + irnd(0, 2));
    })();
    try { transferTick(); } catch (e) {}
    try { regionTransferTick(); } catch (e) {}
    if (__crossedMonth) {
      p.tenure++; p.months++;
      if (p.sidelined) p.virtualMonths = (p.virtualMonths || 0) + 1; /* 虚职不计晋升资格年限 */
      else p.tenureInLevel = (p.tenureInLevel || 0) + 1;
      G.monthsWorked = (G.monthsWorked || 0) + 1;
      /* 月度成长：经验/绩效/生涯随月份与任务进度增长 */
      (function () {
        const tp = (window.TASK && TASK.progress) ? TASK.progress(G) : 0;
        p.attrs.exp = clamp((p.attrs.exp || 0) + 1.5 + tp * 2, 0, 100);
        p.perf = r1((p.perf || 0) + 0.4 + tp * 0.8);
        p.career = r1((p.career || 0) + 0.1 + tp * 0.2);
      })();
      /* 招商项目按月推进 */
      if (window.PROJ && PROJ.tick) PROJ.tick(G);
      /* 工资移出月度块：每月 5 日到账，见下方统一发薪 */
      /* 月度系统：任务刷新/好感漂移/候选人年龄/核心数据 */
      if(window.TASK&&TASK.monthly)TASK.monthly(G);
      G.caseBox = {}; /* 新月份政务办件重新进件 */
      if(!G.vacancy && (p.level||0)<12 && Math.random()<((p.level||0)>=9?0.08:0.22)) makeVacancy(false);
      if(window.CONC){ try{ CONC.monthly(G); }catch(e){} }
      if(window.ROM){ try{ ROM.monthly(G); }catch(e){} }
      if(G.vacancy && G.vacancy.level!==(p.level||0)+1) G.vacancy=null;
      (G.candidates||[]).forEach(c=>{c.ageF=(c.ageF!=null?c.ageF:c.age)+1/12;c.age=Math.floor(c.ageF);});
      if(p.spouse){ p.spouse.ageF=(p.spouse.ageF!=null?p.spouse.ageF:p.spouse.age)+1/12; p.spouse.age=Math.floor(p.spouse.ageF); }
      if(p.family&&p.family.children)p.family.children.forEach(k=>{k.ageF=(k.ageF!=null?k.ageF:k.age)+1/12;k.age=Math.floor(k.ageF);});
      if(G.favorById)Object.keys(G.favorById).forEach(k=>{const v=G.favorById[k];
        const accident=(p.emergency&&p.emergency.concealed)||(p.sanctionUntil&&p.sanctionUntil>G.year*12+G.month);
        const d=v>70?-1:(v<40&&!accident?1:0);
        if(d){G.favorById[k]=Math.max(0,Math.min(100,v+d));
          if(window.LOGIC8)LOGIC8.log(G,'领导好感',d,'月漂移（'+(v>70?'高于70每月-1':'低于40且无事故每月+1')+'，'+v+'→'+G.favorById[k]+'）');}});
      if(window.PL&&PL.roster){try{PL.roster(G).list.forEach(x=>{if(x.favor!=null)x.favor=Math.max(0,Math.min(100,x.favor+(55-x.favor)*0.02)); if(x.age)x.ageF=(x.ageF!=null?x.ageF:x.age)+1/12,x.age=Math.floor(x.ageF);});}catch(e){}}
      G.city.gdp=r1((G.city.gdp||0)*(1+0.004+((p.metrics&&p.metrics.gdp||50)-50)*0.0004));
      G.city.fiscal=r1((G.city.fiscal||0)*(1+0.003+((window.TASK?TASK.progress(G):0))*0.004));
      /* 随机事件已由事件系统六层池+频率闸门替代(每月至多1/中事件优先/每任期1-2大),
         不再每月弹窗叠加阻塞必办;岗位突发模板见EV_MID_LINE与各线def.events口径一致 */
      (function(){ /* 商人/下属献靓号：不作正常奖励，接受涨风险，拒绝得廉洁评价 */
        const p2=G.player, abs=G.year*12+G.month;
        if((p2.level||0)<3||Math.random()>0.10||(G.fancyPlateAbs&&abs-G.fancyPlateAbs<12))return;
        G.fancyPlateAbs=abs;
        setTimeout(()=>{modal('有人献上「88888」号牌',
          '<p>一位商人托人递话：他名下有一块「88888」社会车辆号牌，愿意“免费过户”到你单位的车上，说是“领导的车就该配这个号”。</p><p class="sm dim">提醒：合法社会车辆的靓号与公职身份脱钩，不得利用职权免费取得；公务车号牌按登记地随机核发普通民用号，职务不绑定靓号。</p>',
          [{n:'接受献号（风险）',fn:()=>{
              p2.riskLog=p2.riskLog||[]; p2.riskLog.push({kind:'car',note:'接受商人献赠88888号牌',v:14,date:G.year+'/'+G.month});
              if(p2.attrs&&typeof p2.attrs.clean==='number')p2.attrs.clean=Math.max(0,p2.attrs.clean-4);
              let msg='你接受了献号。廉政风险+14，廉洁-4。';
              if(Math.random()<0.45){ p2.riskLog.push({kind:'car',note:'献号事件触发核查',v:8,date:G.year+'/'+G.month});
                msg+='纪委收到反映，核查组已调取车辆登记记录，廉政风险再+8。'; }
              addNews('接受商人献号，廉政风险上升'); toast(msg); save(); renderGame();
            }},
           {n:'当场拒绝',c:'primary',fn:()=>{
              if(p2.attrs&&typeof p2.attrs.clean==='number')p2.attrs.clean=Math.min(100,p2.attrs.clean+3);
              p2.examPts=(p2.examPts||0)+1;
              addNews('拒绝商人献赠靓号，廉洁评价上升');
              toast('你当场拒绝并登记报告：公务车用普通号牌。廉洁+3，考察分+1');
              save(); renderGame();
            }}]);},1100);})();

    }
    /* ===== 发工资：每月 5 日到账（与工资说明一致），跨过 5 日才发 ===== */
    (function () {
      if (!window.EX) return;
      const absNow = G.year * 12 + G.month;
      if (p.salaryPaidAbs == null) p.salaryPaidAbs = G.day >= 5 ? absNow : absNow - 1;
      const dueAbs = G.day >= 5 ? absNow : absNow - 1;
      while (p.salaryPaidAbs < dueAbs) {
        p.salaryPaidAbs++;
        const y = Math.floor((p.salaryPaidAbs - 1) / 12);
        const m = p.salaryPaidAbs - y * 12;
        const amount = EX.salaryOf(p.level || 0);
        p.netWorth += amount / 10000;
        if (p.spouse) p.netWorth += (p.spouse.salary || 0) / 10000;
        const pay = { date: y + '年' + m + '月5日', amount, bonus: 0 };
        p.salaryLog = p.salaryLog || [];
        p.salaryLog.push(pay);
        if (p.salaryLog.length > 60) p.salaryLog.shift();
        p.lastPay = pay;
        addNews(y + '年' + m + '月5日 工资到账 ¥' + Math.round(amount).toLocaleString('zh-CN') + (p.spouse ? '（含配偶收入）' : ''));
      }
      if (window.EX.familyTick && __crossedMonth) EX.familyTick(G);
    })();
    if (G.__yearRoll) {
      G.__yearRoll=0; if (p.birthYear) p.age = G.year - p.birthYear - ((G.month || 1) < (p.birthMonth || 1) ? 1 : 0); else p.age++;
      /* 纪委约谈（每年一次机会） */
      if (window.LF) {
        /* 风险 > 70 必约谈 */
        let q = null;
        if (window.RISK && RISK.get(G) >= 70) {
          const qq = window.__EXAM ? window.__EXAM[Math.floor(Math.random() * window.__EXAM.length)] : null;
          if (qq) q = qq;
        }
        if (!q && window.LF) q = LF.maybeDiscipline(G);
        if (q) {
          setTimeout(() => {
            if (window.SCENE_ANIM) SCENE_ANIM.play(G, 'integrity');
            modal('纪委约谈',
              '<p style="margin:0 0 10px">县纪委监委的同志请你过去谈一次话。</p>' +
              '<div style="border:1px solid var(--line);border-radius:10px;padding:12px;background:#fffdfa">' +
              '<b style="color:#7a2b3a">问：</b>' + q.q + '</div>' +
              '<p class="sm dim" style="margin:10px 0 0">廉洁：' + Math.round(p.attrs.clean || 60) + ' · 关注度：' + (p.exposure || 0) + '</p>',
              [{ n: '如实说明', c: 'primary', fn: () => { document.querySelector('[data-disc-good]') && null; } }]);
          }, 400);
        }
      }
      const score = p.perf + p.examPts * 0.2;
      const grade = score >= 68 ? '优秀' : score >= 45 ? '称职' : score >= 35 ? '基本称职' : '不称职'; /* B30 */
      const pts = grade === '优秀' ? 1.2 : grade === '称职' ? 0.6 : 0.2;
      p.evalYears.push({ y: G.year - 1, grade, points: pts });
      p.career = r1(p.career + pts);
      p.examPts = r1(p.examPts + (grade === '优秀' ? 2.5 : grade === '称职' ? 1.2 : 0.3));
      addNews(G.year - 1 + '年度考核：' + grade + '，生涯分 +' + pts);
      /* 年终奖 */
      if (window.EX) {
        const bonus = EX.yearEndBonus(G, p);
        p.netWorth += bonus / 10000;
        if (p.lastPay) p.lastPay.bonus = bonus;
        addNews('年终奖到账 ' + money(bonus));
      }
      toast(`年度考核 ${grade}，生涯分 +${pts}`);
      if (window.SCENE_ANIM) SCENE_ANIM.play(G, 'annualReport');
    }
    p.ap = (p.acclimUntilAbs && (G.year*12+G.month) < p.acclimUntilAbs) ? Math.max(1, Math.floor(p.apMax * 0.8)) : p.apMax; /* 跨省水土不服：前6个月行动点-20% */
    /* 无统一届期：科员与领导职务均不套60个月任期；考核按年度/平时/晋升资格分开 */

    /* 月度 tick 只在跨月时跑（不再每月误跑） */
    if (__crossedMonth && window.PERM && PERM.tickMonth) PERM.tickMonth(G);
    if (__crossedMonth && window.SCENE_ANIM && G.month === 7 && (p.level || 0) >= 2
        && G.__floodAnimYear !== G.year) { G.__floodAnimYear = G.year; SCENE_ANIM.play(G, 'flood'); }
    if (__crossedMonth && window.SCENE_ANIM && G.month === 1 && G.year % 5 === 2
        && (p.level || 0) >= 3 && G.__electionAnimYear !== G.year) { G.__electionAnimYear = G.year; SCENE_ANIM.play(G, 'election'); }
    /* 空岗满 3 个月 → 上级党委按程序任命补位 */
    if (__crossedMonth && window.PERSON && PERSON.tickMonth) PERSON.tickMonth(G);
    /* 时间消磨风险 */
    if (__crossedMonth && window.RISK && RISK.tick) {
      const faded = RISK.tick(G);
      if (faded) addNews('时间久了，「' + faded.note.slice(0, 16) + '」这条线索淡了（风险 -' + faded.v + '）');
    }

    /* 晋升检查：通过后弹出职位选择器，由玩家自己挑岗位 */
    const r = checkPromotion(G);
    if (r) {
      save();
      renderGame();
      return;
    }

    /* 经济波动（原每月50%小幅 -> 每月90%幅度x2，月期望漂移约等） */
    if (Math.random() < 0.9) {
      G.city.gdp = r1(G.city.gdp * (1 + rnd(-0.02, 0.04)));
      G.city.fiscal = r1(G.city.fiscal * (1 + rnd(-0.04, 0.06)));
      FY.METRICS.forEach(m => {
        p.metrics[m.k] = r1(clamp(p.metrics[m.k] + rnd(-2.4, 3.6), 0, 100));
      });
    }
    addNews(`本月办公例会研究${pick(FY.NEWS_ITEMS)}，形成纪要 ${irnd(3, 9)} 条。`);
    save();
    renderGame();
  }



  /* ================= 跨省任职：四种合法通道 =================
     1) 服务期(前5年)禁止跨省；科员-副科无商调通道，只能重新报考；
        正科-副处走面向全国公开选调(商调)，正处+干部交流，副厅+中央组织部统筹。
     2) 商调五步：找接收(空编/职数)→商调函→原单位放人→双方组织部会商→关系转移2-4个月。
        第一步成功率 = 45基础 + 专业匹配(0/10) + 年龄(-10~+10) + 任职年限(0~10)
        + 考察评价((政绩-50)/2) + 当地熟人(0/8)，夹在5-95。
     3) 重新报考：服务期满可辞职重考，职级清零重定、人脉归零、年龄+1(备考一年)；
        成功率 = 35 + 学历(专科0/本科8/硕士15/博士20) + 年龄(≤30:+15,≤35:+8,>40:-15) + 考察分/5(封顶+20)。
        考不上留原单位继续干，12个月后可再考，不玩死存档。
     4) 干部交流(正处+)：每5年一次，平级/提拔(政绩≥68)/挂职锻炼(24个月，期满回原单位，考察分+6)。
     5) 跨省后原省人脉标记失效、公车交回原单位(新单位按新省号牌重新保障)、
        前6个月水土不服行动点-20%；一年内申请≥2次记「不安心工作」政绩-5。 */
  const absMonth = () => G.year * 12 + G.month;
  const tRoll = () => window.__forceRoll != null ? window.__forceRoll : Math.random();
  function ensureTransfer() {
    const p = G.player;
    if (p.serviceStartAbs == null) p.serviceStartAbs = absMonth() - (G.monthsWorked || 0);
    p.transferApps = p.transferApps || [];
    p.oldTies = p.oldTies || [];
    return p;
  }
  const serviceMonths = () => { ensureTransfer(); return Math.max(0, absMonth() - G.player.serviceStartAbs); };
  function mainlandProvs() {
    return (window.FY && FY.PROVINCES ? FY.PROVINCES.map(x => x.n) : [])
      .filter(n => !/台湾|香港|澳门/.test(n) && n !== ((G.player.position || {}).province));
  }
  function oldTiesCard() {
    const p = ensureTransfer();
    if (!p.oldTies.length) return '';
    return `<div class="card"><div class="ch"><span class="ic">旧</span><h3>曾共事 / 原单位人脉（不冒充现任关系）</h3></div>
      ${p.oldTies.map(t => `<div class="kv"><span>${t.name}</span><span class="sm dim">${t.from} · ${t.status}</span></div>`).join('')}
      <p class="sm dim" style="margin:6px 0 0">调动后原单位老领导、老同事只作曾共事记录，不再是现任上级/同级/下级；现任关系以新机构名单为准。</p></div>`;
  }
  function channelInfo() {
    const p = ensureTransfer(), lv = p.level || 0, svc = serviceMonths();
    const svcOK = svc >= 60;
    return {
      lv, svc, svcOK,
      shangdiao: { ok: svcOK && lv >= 2,
        name: lv >= 5 ? '商调（中央组织部统筹）' : lv >= 4 ? '商调（干部交流序列）' : '商调（面向全国公开选调）',
        why: !svcOK ? '服务期未满：已服务 ' + svc + ' 个月，未满最低服务年限（5年），不得转任，还差 ' + (60 - svc) + ' 个月'
             : lv < 2 ? '科员至副科没有跨省商调通道，只能走重新报考'
             : lv >= 5 ? '副厅级以上跨省由中央组织部统筹，省委组织部会商' : lv >= 4 ? '正处级以上进入干部交流序列，由组织安排' : '正科至副处可参加面向全国公开选调，每年1-2次机会' },
      reexam: { ok: svcOK, name: '重新报考（辞职重考他省）',
        why: !svcOK ? '服务期未满（还差 ' + (60 - svc) + ' 个月），辞职重考也要先满最低服务年限'
             : lv < 2 ? '这是你当前职级唯一的跨省通道' : '代价最大：职级清零重定、人脉归零' },
      exchange: { ok: svcOK && lv >= 4 && !(p.exchangeNextAbs && absMonth() < p.exchangeNextAbs),
        name: lv >= 5 ? '干部交流（中央组织部统筹）' : '干部交流（组织安排）',
        why: lv < 4 ? '正处级以上才有组织安排跨省交流，普通干部走商调/选调'
             : !svcOK ? '服务期未满，还差 ' + (60 - svc) + ' 个月'
             : (p.exchangeNextAbs && absMonth() < p.exchangeNextAbs) ? '交流每5年一次，下次机会在 ' + Math.ceil((p.exchangeNextAbs - absMonth()) / 12) + ' 年后'
             : '平级交流 / 提拔交流（政绩≥68）/ 挂职锻炼（24个月回原单位）' },
    };
  }
  function transferPage() {
    const p = ensureTransfer(), ci = channelInfo(), pos = p.position || {};
    const provs = mainlandProvs();
    const moving = p.transfer && p.transfer.status === 'moving';
    const acclim = p.acclimUntilAbs && absMonth() < p.acclimUntilAbs;
    const card = (key, c, btns) => `<div style="border:1px solid var(--line);border-radius:11px;padding:11px 13px;margin-bottom:10px;background:${c.ok ? '#fffdfa' : '#f6f3fa'}">
      <b style="color:${c.ok ? '#5b3b6f' : '#8a7f8f'}">${c.name}</b>
      <span class="tag" style="margin-left:6px">${c.ok ? '可申请' : '暂不可走'}</span>
      <p class="sm dim" style="margin:5px 0 8px">${c.why}</p>${btns}</div>`;
    return `<div class="card">
      <div class="ch"><span class="ic">调</span><h3>人事调动 · 跨省任职</h3>
        <span class="tail">${pos.province || ''} · ${RANK.byIndex(ci.lv).name} · 已服务 ${Math.floor(ci.svc / 12)}年${ci.svc % 12}个月</span></div>
      ${moving ? `<div class="note" style="margin-bottom:10px">⏳ 商调在途：关系正转往<b>${p.transfer.target}</b>，预计 ${Math.max(0, p.transfer.arriveAbs - absMonth())} 个月后到任。转移期间不能重复申请，推进时间即可。</div>` : ''}
      ${p.guazhi ? `<div class="note" style="margin-bottom:10px">挂职锻炼中：${p.guazhi.prov}（不转关系），还剩 ${Math.max(0, p.guazhi.untilAbs - absMonth())} 个月期满回原单位，期满考察分+6。</div>` : ''}
      ${acclim ? `<div class="note" style="margin-bottom:10px">水土不服：外来干部前6个月办事效率-20%（行动点按80%计），还剩 ${p.acclimUntilAbs - absMonth()} 个月，慢慢建立本地关系。</div>` : ''}
      ${p.unsettledUntilAbs && absMonth() < p.unsettledUntilAbs ? `<div class="note" style="margin-bottom:10px">⚠ 近一年多次申请调动，已记「不安心工作」，考核政绩-5，${p.unsettledUntilAbs - absMonth()} 个月后消除。</div>` : ''}
      <div class="kv" style="margin-bottom:10px"><span>目标省份</span><span>
        <select id="targetProv" style="font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:8px;max-width:190px">
        ${provs.map(n => `<option value="${n}">${n}</option>`).join('')}</select></span></div>
      ${card('shangdiao', ci.shangdiao,
        `<button class="btn sm ${ci.shangdiao.ok && !moving ? 'primary' : ''}" data-transfer="shangdiao" ${ci.shangdiao.ok && !moving ? '' : 'disabled'}>申请商调（五步流程）</button>`)}
      ${card('exchange', ci.exchange,
        ['exchange-flat:平级交流', 'exchange-up:提拔交流', 'guazhi:挂职锻炼'].map(x => {
          const [k, n] = x.split(':');
          return `<button class="btn sm ${ci.exchange.ok && !moving && !p.guazhi ? 'primary' : ''}" data-transfer="${k}" ${ci.exchange.ok && !moving && !p.guazhi ? '' : 'disabled'} style="margin-right:6px">${n}</button>`;
        }).join(''))}
      ${card('reexam', ci.reexam,
        `<button class="btn sm" data-transfer="reexam" ${ci.reexam.ok && !moving && !p.guazhi ? '' : 'disabled'}>辞职重新报考（先看代价）</button>`)}
      <p class="sm dim" style="margin:0">没有空编和职数，商调就办不成；频繁申请会被记「不安心工作」。跨省后原省人脉失效、公车交回原单位，新省号牌重新核发。</p>
    </div>` + oldTiesCard();
  }
  function noteTransferApp() {
    const p = ensureTransfer();
    p.transferApps = p.transferApps.filter(m => absMonth() - m < 12);
    p.transferApps.push(absMonth());
    if (p.transferApps.length >= 2) p.unsettledUntilAbs = absMonth() + 12;
  }
  function applyCrossProvince(target, mode, newLevel) {
    const p = ensureTransfer(), pos = p.position || {}, oldProv = pos.province;
    const _fromCP = { title: pos.title || '', unit: pos.unitNow || pos.org || '', level: p.level || 0,
      line: pos.line, tenure: p.tenureInLevel || 0 };
    const leader = window.FAVOR ? FAVOR.leaders(G)[0] : null;
    (p.followers || []).forEach(f => p.oldTies.push({ name: f.name, from: oldProv, status: '已失效（跨省调动）' }));
    if (leader) p.oldTies.push({ name: leader.title + ' ' + leader.name, from: oldProv, status: '已弱化（老领导关系失效）' });
    p.followers = [];
    const city = (FY.cityMap[target] || [target])[0];
    const county = ((FY.areaMap[target + '|' + city] || [city])[0]);
    const lv = newLevel == null ? (p.level || 0) : newLevel;
    const curLine = window.POSTSYS ? POSTSYS.classify(G).line : 'local';
    const post = window.POSTSYS ? POSTSYS.postForLine(curLine, lv, target, city, county)
      : { title: RANK.byIndex(lv).title, org: county + '人民政府办公室', sec: '综合科', line: 'local' };
    const org = post.org;
    p.position = Object.assign({}, pos, { province: target, city, county, org, orgNow: org, unitNow: org,
      sec: post.sec, secNow: post.sec, title: post.title, rankTitle: post.title, kind: 'gov',
      line: post.line, perm: post.perm });
    G.townGrid = null;
    if (window.__planState) { window.__planState.lineKey = ''; window.__planState.layer = null; }
    p.level = lv; p.rank = RANK.byIndex(lv).name; p.rankId = RANK.byIndex(lv).title; p.stage = lv;
    p.tenureInLevel = 0; p.postStartAbs = absMonth(); p.sidelined = false; p.serviceStartAbs = absMonth();
    p.acclimUntilAbs = absMonth() + 6;
    G.leaderCache = null;
    if (window.TASK) TASK.init(G, lv);
    /* 公车归原单位：交回后新单位按新省号牌重新保障 */
    if (p.carPlatform) { p.carPlatform.log.unshift({ when: G.year + '年' + G.month + '月', reason: '跨省调动交回原单位', car: '平台车辆', plate: '—', official: true, km: 0 });
      p.carPlatform.seeded = {}; }
    p.garage = [];
    p.history.push(G.year + '年' + G.month + '月 · ' + mode + '至' + target + '，任' + org + post.title + '（' + RANK.byIndex(lv).name + ' · ' + POSTSYS.LINES[post.line].name + '）');
    addNews('人事调动：' + mode + '至' + target + '，任' + RANK.byIndex(lv).title + '。原省人脉失效，前6个月水土不服。');
    if (window.CAREER) CAREER.show({
      mode: mode === '重新报考' ? '重新报考' : undefined,
      ctxType: mode === '提拔交流' ? '提拔任职' : '平调',
      fromTitle: _fromCP.title, fromUnit: _fromCP.unit, fromLevel: _fromCP.level, fromLine: _fromCP.line,
      tenure: _fromCP.tenure, toTitle: post.title, toUnit: org, toLevel: lv, toLine: post.line,
      basis: mode + '：经双方组织部门会商（' + oldProv + '→' + target + '），关系转移完成',
    });
  }
  function transferTick() {
    const p = ensureTransfer();
    if (p.transfer && p.transfer.status === 'moving' && absMonth() >= p.transfer.arriveAbs) {
      const target = p.transfer.target; p.transfer = null;
      applyCrossProvince(target, '商调');
      save();
    }
    if (p.guazhi && absMonth() >= p.guazhi.untilAbs) {
      const back = p.guazhi.back, prov = p.guazhi.prov; p.guazhi = null;
      p.position = back.position; p.level = back.level; p.rank = RANK.byIndex(back.level).name; G.townGrid = null;
      if (window.__planState) { window.__planState.lineKey = ''; window.__planState.layer = null; }
      p.rankId = back.rankId; p.sidelined = back.sidelined; p.acclimUntilAbs = null;
      p.examPts = r1((p.examPts || 0) + 6);
      G.leaderCache = null;
      if (window.TASK) TASK.init(G, back.level);
      p.history.push(G.year + '年' + G.month + '月 · ' + prov + '挂职期满，回原单位（考察分+6）');
      addNews('挂职期满回原单位，基层锻炼经历记入考察评价（考察分+6）。');
      if (window.CAREER) { CAREER.record({ fromTitle: '挂职副县长（分管城建）', toTitle: (back.position || {}).title || '',
        fromLevel: back.level, toLevel: back.level }, '转任（挂职期满返回）',
        CAREER.interpret({ fromTitle: '挂职副县长（分管城建）', toTitle: (back.position || {}).title || '',
          fromLevel: back.level, toLevel: back.level }, '转任（挂职期满返回）'), '');
        CAREER.fxToast('挂职期满，已回原单位', '基层锻炼经历记入考察评价（考察分+6）', 'blue'); }
      else toast('挂职期满，已回原单位');
      save();
    }
  }
  function shangdiaoStep(step, target, ctx) {
    const p = ensureTransfer(), mi = meritInfo();
    const fail = reason => { p.transfer = null; save(); renderGame();
      modal('商调未成 · 第' + step + '步', '<p style="margin:0;line-height:1.8">' + reason + '</p><p class="sm dim">申请已记录。频繁申请会被记「不安心工作」影响考察评价。</p>', [{ n: '知道了', c: 'primary' }]); };
    const next = (title, body) => modal(title, '<p style="margin:0;line-height:1.8">' + body + '</p>',
      [{ n: '放弃申请', fn: () => { p.transfer = null; save(); renderGame(); } },
       { n: '继续办理 →', c: 'primary', fn: () => shangdiaoStep(step + 1, target, ctx) }]);
    if (step === 1) {
      let h = 0; for (const c of target + G.year) h = (h * 31 + c.charCodeAt(0)) % 997;
      const vacancy = h % 4; /* 0-3个空编，年度固定 */
      const majorOK = /法学|经济|管理|公共|政治|中文|汉语言/.test(p.major || '');
      const agePts = p.age <= 35 ? 10 : p.age <= 45 ? 5 : p.age > 50 ? -10 : 0;
      const tenurePts = Math.min(10, Math.round((p.tenureInLevel || 0) / 6));
      const examPts = Math.round((mi.score - 50) / 2);
      const contactPts = (p.followers || []).length >= 3 ? 8 : 0;
      const rate = clamp(45 + (majorOK ? 10 : 0) + agePts + tenurePts + examPts + contactPts, 5, 95);
      ctx.rate = rate;
      if (vacancy === 0) return fail(target + '今年没有空编和职数，编制限额卡死，接收方组织部明确回复：<b>无编可调</b>。换个省份或等明年编制调整再试。');
      if (tRoll() * 100 > rate) return fail(target + '有 ' + vacancy + ' 个空编，但综合比选没排上：成功率 ' + rate + '%（专业' + (majorOK ? '匹配+10' : '不对口+0') + '、年龄' + (agePts >= 0 ? '+' : '') + agePts + '、任职年限+' + tenurePts + '、考察评价' + (examPts >= 0 ? '+' : '') + examPts + '、当地熟人+' + contactPts + '）。' + (!majorOK ? '你的专业与岗位需求不对口是主要短板。' : p.age > 45 ? '年龄结构上对方更想要年轻干部。' : '同批竞争者考察评价更高。'));
      return next('商调第一步 · 找接收 ✓', target + '有 ' + vacancy + ' 个空编，你的综合匹配成功率 ' + rate + '%（专业' + (majorOK ? '匹配' : '一般') + '、年龄' + p.age + '岁、任现职' + (p.tenureInLevel || 0) + '个月、政绩' + mi.score + '分' + (contactPts ? '、当地有熟人帮着递话' : '') + '），接收方同意调入。');
    }
    if (step === 2) {
      if (tRoll() > 0.92) return fail(target + '组织部商调函没发出来：拟调入的职数被省委统筹用于安置转业干部，今年名额已满。');
      return next('商调第二步 · 商调函 ✓', target + '党委组织部已发商调函，商请你现单位同意调出，并调阅干部档案。');
    }
    if (step === 3) {
      const favor = mi.leader.favor;
      if ((G.busy && G.busy.project >= 5)) return fail('原单位不放人：你手上在办项目 ' + G.busy.project + ' 个，正是攻坚期，领导批示「重要工作未完成，暂缓调动」。先把项目办结再申请。');
      if (favor < 30 || (favor < 40 && tRoll() < 0.5)) return fail('原单位卡住了：直接领导' + mi.leader.name + '与你关系' + mi.rel + '（好感 ' + favor + '），批示「工作离不开，暂不同意调出」。把领导关系处好再申请。');
      return next('商调第三步 · 原单位放人 ✓', '直接领导' + mi.leader.name + '（好感 ' + favor + '，关系' + mi.rel + '）签字同意调出，单位党委会议通过。');
    }
    if (step === 4) {
      const rate = (p.level || 0) >= 5 ? 0.92 : 0.88;
      if (tRoll() > rate) return fail('双方组织部会商未通过：跨省调动需省一层层面会商，对方核查发现拟任岗位职数与编制限额冲突，今年办不成。');
      return next('商调第四步 · 组织部会商 ✓', ((p.level || 0) >= 5 ? '中央组织部统筹下，' : '') + '两省组织部会商通过，编制、职数、档案审核无误。');
    }
    /* step 5 关系转移 */
    const months = 2 + Math.floor(tRoll() * 3);
    p.transfer = { status: 'moving', target, arriveAbs: absMonth() + months };
    save(); renderGame();
    modal('商调第五步 · 关系转移', '<p style="margin:0;line-height:1.8">工资、组织、档案关系转移办理中，预计 <b>' + months + ' 个月</b>后到' + target + '报到。转移期间状态为「在途」，不能重复申请，推进时间即可到任。</p>',
      [{ n: '知道了', c: 'primary' }]);
  }
  function transferAction(kind) {
    const p = ensureTransfer(), ci = channelInfo();
    const sel = document.getElementById('targetProv');
    const target = sel ? sel.value : mainlandProvs()[0];
    if (!target) { toast('先选目标省份'); return; }
    if (p.transfer && p.transfer.status === 'moving') { toast('商调在途，不能重复申请'); return; }
    if (kind === 'shangdiao') {
      if (!ci.shangdiao.ok) { toast(ci.shangdiao.why); return; }
      noteTransferApp();
      p.transfer = { status: 'processing', target };
      shangdiaoStep(1, target, {});
      return;
    }
    if (kind === 'reexam') {
      if (!ci.reexam.ok) { toast(ci.reexam.why); return; }
      if (p.reexamCooldownUntil && absMonth() < p.reexamCooldownUntil) { toast('今年已考过，12个月后可再考'); return; }
      const eduPts = /博士/.test(p.edu || '') ? 20 : /硕士/.test(p.edu || '') ? 15 : /本科/.test(p.edu || '') ? 8 : 0;
      const agePts = p.age <= 30 ? 15 : p.age <= 35 ? 8 : p.age > 40 ? -15 : 0;
      const rate = clamp(35 + eduPts + agePts + Math.min(20, Math.round((p.examPts || 50) / 5)), 5, 90);
      modal('辞职重新报考 · 先看清代价',
        '<p style="margin:0 0 8px;line-height:1.9">报考<b>' + target + '</b>公务员，预估上岸率 <b>' + rate + '%</b>（学历+' + eduPts + '、年龄' + (agePts >= 0 ? '+' : '') + agePts + '、考察积累+' + Math.min(20, Math.round((p.examPts || 50) / 5)) + '）。</p>' +
        '<p style="margin:0;line-height:1.9">考上代价：<b>职级清零</b>（从一级科员重新干起，原级别不保留）、原省资历清零、人脉归零、备考一年年龄+1。<br>考不上：留原单位继续干，考察分-2，12个月后可再考，不会把路走死。</p>',
        [{ n: '再想想' }, { n: '确认辞职重考', c: 'primary', fn: () => {
          noteTransferApp();
          p.reexamCooldownUntil = absMonth() + 12;
          if (tRoll() * 100 <= rate) {
            p.age += 1; p.examPts = 52; p.perf = 10;
            applyCrossProvince(target, '重新报考上岸', 0);
            save(); renderGame();
            modal('上岸了', '<p style="margin:0;line-height:1.8">你考上了' + target + '公务员，按新录用人员入职：<b>一级科员</b>，原职级不保留，人脉从零开始。前6个月水土不服，办事效率-20%。</p>', [{ n: '重新开始', c: 'primary' }]);
          } else {
            p.examPts = r1((p.examPts || 50) - 2);
            addNews('重新报考' + target + '未上岸，留原单位继续工作。');
            save(); renderGame();
            modal('没考上', '<p style="margin:0;line-height:1.8">笔试差几分进面。原单位岗位还在，继续干，考察分-2。12个月后可以再考，也可以等商调/交流通道。</p>', [{ n: '继续干', c: 'primary' }]);
          }
        } }]);
      return;
    }
    /* 干部交流三式 */
    if (!ci.exchange.ok) { toast(ci.exchange.why); return; }
    const mi = meritInfo();
    if (mi.score < 35) { toast('政绩考核不称职（' + mi.score + '分），不列入干部交流名单'); return; }
    noteTransferApp();
    p.exchangeNextAbs = absMonth() + 60;
    if (kind === 'guazhi') {
      p.guazhi = { prov: target, untilAbs: absMonth() + 24,
        back: { position: JSON.parse(JSON.stringify(p.position || {})), level: p.level || 0, rankId: p.rankId, sidelined: !!p.sidelined } };
      const city = (FY.cityMap[target] || [target])[0];
      const county = ((FY.areaMap[target + '|' + city] || [city])[0]);
      p.position = Object.assign({}, p.position, { province: target, city, county,
        org: county + '人民政府（挂职）', orgNow: county + '人民政府（挂职）', title: '挂职副县长（分管城建）', line: 'local', perm: 'decide' });
      G.townGrid = null;
      p.acclimUntilAbs = absMonth() + 6;
      G.leaderCache = null;
      p.history.push(G.year + '年' + G.month + '月 · 赴' + target + '挂职锻炼（24个月，不转关系）');
      addNews('组织安排赴' + target + '挂职锻炼24个月，期满回原单位。');
      save(); renderGame();
      if (window.CAREER) CAREER.show({ mode: '挂职', termMonths: 24,
        fromTitle: p.guazhi.back.position.title || '', fromUnit: p.guazhi.back.position.unitNow || p.guazhi.back.position.org || '',
        fromLevel: p.guazhi.back.level, toTitle: '挂职副县长（分管城建）', toUnit: county + '人民政府（挂职）',
        toLevel: p.guazhi.back.level, toLine: 'local',
        basis: '组织安排挂职锻炼，补基层与异地工作经历' });
      return;
    }
    const up = kind === 'exchange-up';
    if (up && mi.score < 68) { toast('提拔交流需政绩优秀（≥68），你现在' + mi.score + '分，只能平级交流'); p.exchangeNextAbs = null; return; }
    const newLv = up ? Math.min(8, (p.level || 0) + 1) : (p.level || 0);
    applyCrossProvince(target, up ? '提拔交流' : '平级交流', newLv);
    save(); renderGame();
  }

  /* ================= B62 主动换地区：省内同层级平级调动 =================
     入口在人生页第一张卡。条件逐项列缺项；申请扣2行动点后给3个候选，
     选定生成申请中状态，下个月推进出结果。只平级、不跨层级、间隔≥6个月。 */
  function rtEsc(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function rtHash(str) { let h = 2166136261; const t = String(str || '');
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) % 10000; }
  function rtTier() { const lv = (G.player && G.player.level) || 0;
    return lv <= 4 ? 'county' : lv <= 6 ? 'city' : 'province'; }
  function rtAreaName(pos) { const t = rtTier();
    return t === 'county' ? (pos.county || '') : t === 'city' ? (pos.city || '') : (pos.province || ''); }
  function rtUnitName(pos) {
    const org = pos.unitNow || pos.orgNow || pos.org || '现任职单位';
    const area = rtAreaName(pos);
    const full = area && org.indexOf(area) !== 0 && org.indexOf(pos.county || '\0') !== 0 &&
      org.indexOf(pos.city || '\0') !== 0 ? area + org : org;
    return full + (pos.sec && full.indexOf(pos.sec) < 0 ? '·' + pos.sec : '');
  }
  function rtTargetOrg(pos, targetArea) {
    let org = String(pos.orgNow || pos.org || '人民政府办公室');
    const cur = rtAreaName(pos);
    if (cur && org.indexOf(cur) === 0) org = org.slice(cur.length);
    else [pos.county, pos.city, pos.province].forEach(a => {
      if (a && org.indexOf(a) === 0) org = org.slice(a.length); });
    const base = targetArea.replace(/(区|县|市|州|盟|旗)$/, '');
    org = org.replace(/^县委/, base + '委').replace(/^区委/, base + '委')
      .replace(/^市委/, base + '市委').replace(/^州委/, base + '州委');
    return org.indexOf(targetArea) === 0 ? org : targetArea + org;
  }
  function rtTargetTitle(pos, targetArea) {
    let t = String(pos.title || pos.rankTitle || G.player.rank || '科员');
    const cur = rtAreaName(pos);
    if (cur && t.indexOf(cur) === 0) t = targetArea + t.slice(cur.length);
    return t;
  }
  function rtState() {
    const p = G.player, pos = p.position || {};
    const months = postMonths(G);
    let must = 0; try { must = window.REL ? REL.mustPending(G).length : 0; } catch (e) {}
    const clean = Math.round((p.attrs && p.attrs.clean) || 60);
    const risk = window.RISK ? RISK.get(G) : (G.risk || 0);
    const ap = p.ap || 0;
    const pending = p.regionTransfer && p.regionTransfer.status === 'pending' ? p.regionTransfer : null;
    const lastAbs = p.lastRegionTransferAbs == null ? null : p.lastRegionTransferAbs;
    const missing = [];
    if (rtTier() === 'province')
      missing.push('当前为' + ((p.level || 0) >= 10 ? '中央' : '省级') + '岗位，省内无同层级地区可调，跨省请走人事调动通道');
    if (months < 6) missing.push('任职还差 ' + (6 - months) + ' 个月（本岗位任职 ' + months + ' 个月，需 ≥6 个月）');
    if (must > 0) missing.push('本月还有 ' + must + ' 件必办未处理');
    if (clean < 60) missing.push('廉洁还差 ' + (60 - clean) + '（当前 ' + clean + '，需 ≥60）');
    if (risk > 1) missing.push('廉政风险当前 ' + risk + '，需降到 1 以下（≤1）');
    if (ap < 2) missing.push('行动点还差 ' + (2 - ap) + '（当前 ' + ap + '，需 ≥2）');
    if (lastAbs != null && absMonth() - lastAbs < 6)
      missing.push('距上次调动还差 ' + (6 - (absMonth() - lastAbs)) + ' 个月（调动间隔需 ≥6 个月）');
    return { p, pos, months, must, clean, risk, ap, pending, lastAbs, missing };
  }
  function rtRemainingDays(req) {
    if (!req) return 0;
    const monthsLeft = Math.max(0, (req.dueAbs || absMonth()) - absMonth());
    return monthsLeft <= 0 ? 0 : (monthsLeft - 1) * 30 + Math.max(1, 31 - (G.day || 1));
  }
  function regionTransferCard() {
    const st = rtState(), p = st.p, pos = st.pos;
    const status = st.pending
      ? '调动申请中：' + rtEsc(st.pending.targetArea) + ' ' + rtEsc(st.pending.targetOrg) +
        '，剩余 ' + rtRemainingDays(st.pending) + ' 天（下个月推进出结果）'
      : st.missing.length ? '还差 ' + st.missing.length + ' 项：' + st.missing.map(rtEsc).join('、')
      : '可申请（省内同层级平级调动，申请扣 2 行动点）';
    const last = p.lastRegionTransferText || '无';
    const lastResult = p.regionTransferLastResult
      ? '<div class="kv"><span>最近结果</span><span>' + rtEsc(p.regionTransferLastResult) + '</span></div>' : '';
    return '<div class="card" id="regionTransferCard"><div class="ch"><span class="ic">调</span><h3>调动与地区</h3>' +
      '<span class="tail">省内同层级 · 平级</span></div>' +
      '<div class="kv"><span>现任职单位</span><span>' + rtEsc(rtUnitName(pos)) + '</span></div>' +
      '<div class="kv"><span>现任地区 / 职务</span><span>' + rtEsc([pos.province, pos.city !== pos.province ? pos.city : null,
        pos.county !== pos.city ? pos.county : null].filter(Boolean).join('·')) + ' · ' +
        rtEsc(pos.title || p.rank || '') + '（' + rtEsc(p.rank || '') + '）</span></div>' +
      '<div class="kv"><span>本岗位任职</span><span>' + st.months + ' 个月</span></div>' +
      '<div class="kv"><span>可申请状态</span><span>' + status + '</span></div>' +
      '<div class="kv"><span>上次调动时间</span><span>' + rtEsc(last) + '</span></div>' + lastResult +
      '<p class="sm dim" style="margin:8px 0 0">点申请即扣 2 行动点，暂不申请不退还</p>' +
      '<button class="btn primary wide" style="min-height:46px;margin-top:6px" data-region-transfer="1">申请跨地区调动</button>' +
      '<button class="btn wide" style="min-height:44px;margin-top:8px" data-clean-selfcheck="1">廉政自查（说明情况）</button>' +
      '<p class="sm dim" style="margin:6px 0 0">条件：本岗位任职 ≥6 个月、本月必办待处理 0 件、廉洁 ≥60 且风险 ≤1、行动点 ≥2；两次调动间隔 ≥6 个月。只能平级调动，县只换县、市只换市。廉政自查全层级可用、每月限 1 次、扣 1 行动点，消除最早 1 条 v≤2 的风险记录；自查说明是主动交代，不记为处分。</p></div>';
  }
  function rtCandidates() {
    const st = rtState(), pos = st.pos, prov = pos.province || '';
    const tier = rtTier(), pool = [];
    const badArea = /(开发区|功能区|高新区|经济区|管理区|园区|试验区|示范区|风景名胜区|新区)$/;
    if (tier === 'county') {
      (FY.cityMap[prov] || [prov]).forEach(city => {
        (FY.areaMap[prov + '|' + city] || []).forEach(county => {
          if (county === pos.county && city === pos.city) return;
          if (badArea.test(county) && county !== '滨海新区' && county !== '浦东新区') return;
          pool.push({ province: prov, city, county, targetArea: county });
        });
      });
    } else if (tier === 'city') {
      (FY.cityMap[prov] || []).forEach(city => {
        if (city === pos.city) return;
        const county = ((FY.areaMap[prov + '|' + city] || [city])
          .filter(a => !badArea.test(a) || a === '滨海新区' || a === '浦东新区')[0]) || city;
        pool.push({ province: prov, city, county, targetArea: city });
      });
    }
    pool.forEach(c => {
      c.targetOrg = rtTargetOrg(pos, c.targetArea);
      c.targetTitle = rtTargetTitle(pos, c.targetArea);
      c.vacant = rtHash([prov, c.city, c.county, c.targetOrg, G.year].join('|')) % 100 < 55;
      c.sortKey = rtHash([G.seed || 0, absMonth(), st.p.name, pos.county || pos.city, c.city, c.county].join('|'));
    });
    pool.sort((a, b) => a.sortKey - b.sortKey);
    const picked = [];
    const take = pred => { const c = pool.find(x => pred(x) && picked.indexOf(x) < 0);
      if (c) picked.push(c); };
    take(c => c.vacant); take(c => !c.vacant);
    pool.forEach(c => { if (picked.length < 3 && picked.indexOf(c) < 0) picked.push(c); });
    return picked.slice(0, 3).sort((a, b) => a.sortKey - b.sortKey);
  }

  function rtRiskDateVal(x) { const m = String((x && x.date) || '').match(/(\d{4})\D+(\d{1,2})/);
    return m ? (+m[1]) * 12 + (+m[2]) : 0; }
  function cleanSelfCheckAction() {
    const p = G.player; p.riskLog = p.riskLog || [];
    const eligible = p.riskLog.map((x, i) => ({ x, i }))
      .filter(o => (o.x.v || 0) <= 2 && (o.x.v || 0) > 0)
      .sort((a, b) => (rtRiskDateVal(a.x) - rtRiskDateVal(b.x)) || (a.i - b.i));
    const severe = p.riskLog.filter(x => (x.v || 0) >= 3);
    const missing = [];
    if (!eligible.length && severe.length)
      missing.push('该记录涉及立案审查，不能通过自查消除');
    else if (!eligible.length)
      missing.push('当前没有可通过自查说明的记录');
    if (p.lastCleanSelfCheckAbs === absMonth())
      missing.push('本月已自查过一次，下月再办');
    if ((p.ap || 0) < 1)
      missing.push('行动点还差 ' + (1 - (p.ap || 0)) + '（当前 ' + (p.ap || 0) + '，需 ≥1）');
    if (missing.length) {
      modal('廉政自查（说明情况）',
        '<p style="margin:0;line-height:1.8">' + missing.map(rtEsc).join('；') + '。</p>' +
        '<p class="sm dim" style="margin:8px 0 0">自查说明是主动交代，不记为处分。本次不扣行动点。</p>',
        [{ n: '知道了', c: 'primary' }]);
      return;
    }
    const beforeRisk = window.RISK ? RISK.get(G) : (G.risk || 0);
    const beforeCount = p.riskLog.length;
    const gone = p.riskLog.splice(eligible[0].i, 1)[0];
    p.ap = Math.round(((p.ap || 0) - 1) * 10) / 10;
    p.lastCleanSelfCheckAbs = absMonth();
    const afterRisk = window.RISK ? RISK.get(G) : Math.max(0, beforeRisk - (gone.v || 0));
    const note = gone.note || gone.kind || '相关事项';
    addNews('主动说明情况：就 ' + note + ' 事项向组织说明，风险 -' + (gone.v || 0) +
      '（' + G.year + '年' + G.month + '月）');
    save(); renderGame();
    modal('廉政自查（说明情况）',
      '<p style="margin:0;line-height:1.8">已就' + rtEsc(note) + '事项向组织作出说明，风险 ' +
      beforeRisk + '→' + afterRisk + '（剩余记录 ' + p.riskLog.length + ' 条）。</p>' +
      '<p class="sm dim" style="margin:8px 0 0">已扣 1 行动点（剩余 ' + p.ap + '），风险记录 ' +
      beforeCount + '→' + p.riskLog.length + ' 条。自查说明是主动交代，不记为处分。</p>',
      [{ n: '知道了', c: 'primary' }]);
  }
  function regionTransferAction() {
    const st = rtState(), p = st.p;
    if (st.pending) {
      modal('调动申请中', '<p style="margin:0;line-height:1.8">已申请调往<b>' +
        rtEsc(st.pending.targetArea) + ' ' + rtEsc(st.pending.targetOrg) + ' ' +
        rtEsc(st.pending.targetTitle) + '</b>，剩余 ' + rtRemainingDays(st.pending) +
        ' 天。下个月推进时出结果，申请期间不能重复申请。</p>', [{ n: '知道了', c: 'primary' }]);
      return;
    }
    if (st.missing.length) {
      modal('还差 ' + st.missing.length + ' 项',
        '<p style="margin:0 0 8px;line-height:1.8">还差 ' + st.missing.length + ' 项：' +
        st.missing.map(rtEsc).join('、') + '</p>' +
        '<p class="sm dim" style="margin:0">补齐后再申请，本次不扣行动点。</p>',
        [{ n: '知道了', c: 'primary' }]);
      return;
    }
    const cands = rtCandidates();
    if (cands.length < 3) {
      modal('暂无足够候选地区', '<p style="margin:0;line-height:1.8">本省同层级可调地区不足 3 个（当前找到 ' +
        cands.length + ' 个），本次不扣行动点。</p>', [{ n: '知道了', c: 'primary' }]);
      return;
    }
    p.ap = Math.round(((p.ap || 0) - 2) * 10) / 10;
    save(); renderGame();
    const body = '<p style="margin:0 0 8px;line-height:1.8">已扣 2 行动点（剩余 ' + p.ap +
      '）。以下 3 个候选均为本省同层级地区、目标单位为同类系统对口单位，平级调动不升职级。选一个后生成「调动申请中」，下个月推进出结果。空缺情况以接受单位回复为准。点申请即扣 2 行动点，暂不申请不退还。</p>' +
      cands.map((c, i) => '<div style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-top:8px;background:#fffdfa">' +
        '<b>' + (i + 1) + '. ' + rtEsc(c.targetArea) + '</b>' +
        (c.city !== c.targetArea && c.city !== (st.pos.province || '') ? '<span class="sm dim">（' + rtEsc(c.city) + '）</span>' : '') +
        '<div class="sm" style="margin-top:3px;line-height:1.7">目标单位：' + rtEsc(c.targetOrg) +
        (st.pos.sec ? '·' + rtEsc(st.pos.sec) : '') + '<br>拟任职务：' + rtEsc(c.targetTitle) +
        '（' + rtEsc(p.rank || '') + '，平级）<br>空缺情况：' +
        (c.vacant ? '<b style="color:#4a8c5c">有空缺</b>' : '<b style="color:#a5463e">暂无空缺</b>') +
        '</div></div>').join('');
    modal('选择调动候选地区', body,
      cands.map((c, i) => ({ n: '选' + c.targetArea, c: i === 0 ? 'primary' : '', fn: () => {
        p.regionTransfer = { status: 'pending', province: c.province, city: c.city, county: c.county,
          targetArea: c.targetArea, targetOrg: c.targetOrg, targetTitle: c.targetTitle,
          vacant: !!c.vacant, level: p.level || 0, appliedAbs: absMonth(), dueAbs: absMonth() + 1,
          fromArea: rtAreaName(st.pos), fromOrg: rtUnitName(st.pos) };
        save(); renderGame();
        modal('调动申请中', '<p style="margin:0;line-height:1.8">已申请调往<b>' + rtEsc(c.targetArea) +
          ' ' + rtEsc(c.targetOrg) + ' ' + rtEsc(c.targetTitle) + '</b>（平级调动）。剩余 ' +
          rtRemainingDays(p.regionTransfer) + ' 天，下个月推进时出结果。</p>',
          [{ n: '知道了', c: 'primary' }]);
      } })).concat([{ n: '暂不申请' }]));
  }
  function regionTransferTick() {
    const p = G.player, req = p && p.regionTransfer;
    if (!req || req.status !== 'pending' || absMonth() < (req.dueAbs || 0)) return;
    p.regionTransfer = null;
    const pos = p.position || {};
    let ok = false, reason = '';
    if (!req.vacant) reason = '无空缺：' + req.targetOrg + '本月职数已满，接收单位回复暂无空缺';
    else {
      const clean = Math.round((p.attrs && p.attrs.clean) || 60);
      const leader = (window.FAVOR && FAVOR.leaders(G)[0]) || { favor: 50 };
      const rate = clamp(62 + (clean - 60) * 0.3 + ((p.examPts || 50) - 50) * 0.2 +
        (leader.favor >= 65 ? 8 : leader.favor < 40 ? -12 : 0), 55, 92);
      ok = Math.random() * 100 <= rate;
      if (!ok) reason = leader.favor < 40
        ? '上级不同意：原单位主要领导认为当前工作离不开，暂不同意调出'
        : '考察未通过：接收单位考察组综合评价未达到调入要求';
    }
    if (ok) {
      const fromText = rtUnitName(pos);
      p.position = Object.assign({}, pos, { province: req.province, city: req.city, county: req.county,
        org: req.targetOrg, orgNow: req.targetOrg, unitNow: req.targetOrg,
        title: req.targetTitle, rankTitle: req.targetTitle });
      try { const c = DIVADAPT.posCodes(p.position);
        p.position.provinceCode = c.provinceCode; p.position.cityCode = c.cityCode;
        p.position.countyCode = c.countyCode; p.position.divisionCode = c.countyCode; } catch (e) {}
      p.postStartAbs = absMonth(); p.postSinceAbs = absMonth();
      p.lastRegionTransferAbs = absMonth();
      p.lastRegionTransferText = G.year + '年' + G.month + '月（' + req.fromArea + ' → ' + req.targetArea + '）';
      const hist = G.year + '年' + G.month + '月 · 调任 ' + req.targetArea + ' ' + req.targetOrg +
        ' ' + req.targetTitle + '（平级调动）';
      p.history = p.history || []; p.history.push(hist);
      p.regionTransferLastResult = '成功：' + hist;
      G.townGrid = null; G.leaderCache = null;
      if (window.__planState) { window.__planState.lineKey = ''; window.__planState.layer = null; }
      if (window.TASK) TASK.init(G, p.level || 0);
      addNews('调动结果：调任 ' + req.targetArea + ' ' + req.targetOrg + ' ' + req.targetTitle + '（平级调动），原单位 ' + fromText + '。');
      setTimeout(() => modal('调动成功', '<p style="margin:0;line-height:1.8">' + rtEsc(hist) +
        '</p><p class="sm dim">职级不变（' + rtEsc(p.rank || '') + '），本岗位任职重新计算。</p>',
        [{ n: '到新单位报到', c: 'primary' }]), 700);
    } else {
      p.regionTransferLastResult = '失败：申请调往 ' + req.targetArea + ' ' + req.targetOrg + ' 未成，原因：' + reason;
      addNews('调动结果：申请调往 ' + req.targetArea + ' ' + req.targetOrg + ' 未成，原因：' + reason + '。');
      setTimeout(() => modal('调动未成', '<p style="margin:0;line-height:1.8">申请调往<b>' +
        rtEsc(req.targetArea) + ' ' + rtEsc(req.targetOrg) + '</b>未成，原因：' + rtEsc(reason) +
        '。</p><p class="sm dim">现任职单位不变，动态页已留记录。</p>',
        [{ n: '知道了', c: 'primary' }]), 700);
    }
    save();
  }

  window.__transfer = { channelInfo, transferAction, serviceMonths };

  /* ================= 考核与组织调整：政绩为依据之一 =================
     政绩分(0-100) = 任务完成率30 + 六项指标均值30 + 绩效15 + 建设成效10 + 稳定满意10 + 纪律5，
     另有组织考察浮动 ±2（按年月种子固定，界面显示与判定一致，不黑箱）。
     档位：≥68 优秀 / 45-67 称职 / 35-44 基本称职 / <35 不称职。
     直接领导关系：好感 ≥65 融洽 / 40-64 正常 / <40 紧张。
     结局：优秀+关系不紧张→升职；优秀+关系紧张→明升暗降(职级升一级去虚职)；
           称职→平调(虚职期间称职以上可调回实职)；基本称职/不称职→降职一级(下限科员，
           降后12个月内不再降，防死循环)。工资按新职级，虚职影响力/省份贡献按35%、不新增配车。 */
  function meritInfo() {
    const p = G.player, m = p.metrics || {};
    /* P1FIX1227 分数内部钳制0-100：政绩/考察计算原本已clamp，封顶不改变68/45/35等平衡阈值 */
    if (typeof p.perf === 'number') p.perf = Math.max(0, Math.min(100, p.perf));
    if (typeof p.examPts === 'number') p.examPts = Math.max(0, Math.min(100, p.examPts));
    const taskPct = window.TASK ? TASK.progress(G) : 0;
    const keys = ['gdp','fiscal','welfare','eco','biz','security'];
    const mAvg = keys.reduce((a,k)=>a+(m[k]==null?50:m[k]),0)/keys.length;
    const risk = window.RISK ? RISK.get(G) : (G.risk||0);
    const pc = window.POSTSYS ? POSTSYS.classify(G) : null;
    const srcVal = {
      task: taskPct * 100, metrics: mAvg, perf: clamp(p.perf || 0, 0, 100),
      build: clamp((G.buildScore || 0) / 8, 0, 1) * 100, 
      stable: clamp(G.stable || 80, 0, 100), discipline: 100 - clamp(risk, 0, 100),
      exam: clamp(p.examPts || 50, 0, 100),
      gdp: m.gdp == null ? 50 : m.gdp, fiscal: m.fiscal == null ? 50 : m.fiscal,
      welfare: m.welfare == null ? 50 : m.welfare, eco: m.eco == null ? 50 : m.eco,
      biz: m.biz == null ? 50 : m.biz, security: m.security == null ? 50 : m.security,
    };
    const srcShow = { task: Math.round(taskPct * 100) + '%', build: clamp(G.buildScore || 0, 0, 8).toFixed(1) + '/8', 
      discipline: '风险' + risk };
    const kpiDef = pc ? pc.def.kpi : [['task','任务完成',30],['metrics','辖区指标',30],['perf','绩效',15],['build','建设成效',10],['stable','稳定满意',10],['discipline','纪律',5]];
    const parts = kpiDef.map(([k, label, w]) => [
      label + (pc ? '（' + pc.lineName + '）' : ''),
      k === 'build' ? (srcVal[k] * w / 100).toFixed(1) + '/' + w  : srcShow[k] != null ? srcShow[k] : Math.round(srcVal[k]) + '分',
      srcVal[k] * w / 100, w,
    ]);
    if (p.unsettledUntilAbs && (G.year*12+G.month) < p.unsettledUntilAbs)
      parts.push(['考察评价（不安心工作）','近一年多次申请调动',-5,-5]);
    if (p.familiarityBonus) parts.push(['辖区熟悉度（留任延续）','熟悉度+' + p.familiarityBonus,
      Math.round(p.familiarityBonus * 0.3 * 10) / 10, Math.round(p.familiarityBonus * 0.3 * 10) / 10]);
    const jitter = (((G.seed||0) + G.year*12 + G.month + (p.level||0)*7) % 41 - 20) / 10;
    const score = Math.round(clamp(parts.reduce((a,x)=>a+x[2],0) + jitter, 0, 100) * 10) / 10;
    const band = score>=68?'优秀':score>=45?'称职':score>=35?'基本称职':'不称职';
    const leader = (window.FAVOR && FAVOR.leaders(G)[0]) || { name:'—', title:'直接领导', favor:50 };
    const rel = leader.favor>=65?'融洽':leader.favor>=40?'正常':'紧张'; /* 明升暗降门槛好感<35, 35-39为紧张但不暗降 */
    let outcome, label;
    if (score>=68 && leader.favor<35) { outcome='sideline'; label='职级晋升并转任（级别提高，但当前直接管理事项减少）'; }
    else if (score>=68) { outcome='up'; label = p.sidelined?'升职并调回实职':'真升职'; }
    else if (score>=45) { outcome='flat'; label = p.sidelined?'平调回实职':'组织谈话三选一（晋升/交流/留任）'; }
    else { outcome='down'; label = (p.level||0)<=0?'已是科员下限，留任观察':'降职一级'; }
    return { score, band, parts, jitter, leader, rel, outcome, label, risk, line: pc ? pc.line : 'local', lineName: pc ? pc.lineName : '' };
  }
  window.__meritInfo = meritInfo;
  function virtualJob(level) {
    const pos = G.player.position || {};
    const county = pos.county || '本县', city = pos.city || '本市', prov = pos.province || '本省';
    const table = {
      1:[county+'人大常委会办公室副主任', county+'人大常委会'], 2:[county+'政协办公室主任', county+'政协'],
      3:[county+'政协专委会副主任', county+'政协'], 4:[city+'人大常委会副秘书长', city+'人大常委会'],
      5:[city+'政协副主席（分管文史）', city+'政协'], 6:[city+'人大常委会副主任（分管老干部）', city+'人大常委会'],
      7:[prov+'政协副主席（分管提案）', prov+'政协'], 8:[prov+'人大常委会副主任', prov+'人大常委会'],
      9:[prov+'政府参事室主任', prov+'政府参事室'],
    };
    const t = table[Math.max(1,Math.min(9,level))];
    return { t:t[0], title:t[0], unit:t[1], org:t[1], orgName:t[1], sec:'调研室', level:level,
             province:pos.province, city:pos.city, area:pos.county };
  }

  /* ================= 职务变动解读 + 事件动效（统一组件） =================
     所有变动入口（考核平调/降职/职级晋升转任、提拔流程、跨省商调/交流/挂职/
     重新报考、借调、入职、退休）共用：任免文件（公文，无评价词）+
     职务变动解读（六项）+ 分级动效（轻反馈/重要事件/生涯节点，可跳过可关闭）。
     安排原因引用真实记录（政绩档位/任现职月数/空缺原因/业务线），无依据写工作需要。 */
  const CAREER = {};
  window.CAREER = CAREER;
  CAREER.motion = function () {
    const m = G.settings && G.settings.motion;
    if (m === 'full' || m === 'simple' || m === 'off') return m;
    return (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'simple' : 'full';
  };
  CAREER.applyMotionClass = function () {
    document.body.classList.toggle('fxOff', CAREER.motion() === 'off');
  };
  /* 轻反馈：办件办结盖章/项目开工等，0.9秒不阻断；关闭动效时退化为普通 toast */
  CAREER.fxToast = function (title, sub, kind) {
    if (CAREER.motion() === 'off') { if (window.toast) toast(title + (sub ? ' · ' + sub : '')); return; }
    const old = document.querySelector('.fxToast'); if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'fxToast';
    el.innerHTML = '<span class="fxStamp ' + (kind || '') + '">' + (kind === 'blue' ? '办结' : kind === 'gold' ? '竣工' : '办结') + '</span>' +
      '<span><b style="font-size:15px">' + title + '</b>' +
      (sub ? '<span class="sm dim" style="display:block">' + sub + '</span>' : '') + '</span>';
    document.body.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 950);
    setTimeout(() => el.remove(), 1300);
  };
  const natureOf = t => /纪委|监委/.test(t) ? '纪检监察机关'
    : /法院|检察院/.test(t) ? '司法机关'
    : /人大/.test(t) ? '人大机关'
    : /政协/.test(t) ? '政协机关'
    : /工会|团委|妇联|工商联|文联|科协|残联|红十字/.test(t) ? '群团组织'
    : /党委|党组|组织部|宣传部|统战部|政法委|党校|纪委|书记/.test(t) ? '党委机关'
    : /学校|医院|研究院|中心$/.test(t) ? '事业单位'
    : /公司|集团|国资/.test(t) ? '国有企业'
    : /政府|局|厅|委员会|办公室|乡镇|街道|科$|省长|市长|县长|区长|镇长|乡长|主任$/.test(t) ? '政府机关'
    : '党政机关';
  const dutiesOf = (t, line) => {
    if (/宣传/.test(t)) return '宣传思想文化工作，并参与党委集体决策';
    if (/调研员|巡视员|顾问|参事/.test(t)) return '调研咨询、专题研究，不再分管具体条线';
    if (/组织部/.test(t)) return '干部考察任免、考核与人才工作';
    if (/纪委|监委/.test(t)) return '监督执纪、线索处置与廉政风险防控';
    if (/公安/.test(t)) return '接处警、案件办理、治安巡防与重大活动安保';
    if (/财政/.test(t)) return '预算编制、资金拨付、债务与绩效评价';
    if (/发改|发展改革/.test(t)) return '项目立项审批、投资计划与产业规划';
    if (/自然资源|规划/.test(t)) return '规划用地、征地与三区三线管控';
    if (/住建|住房/.test(t)) return '施工许可、工程质量、住房保障与城市更新';
    if (/教育|卫生|健康|民政|人社|信访/.test(t)) return '教育医疗、民政就业与信访等民生事项';
    if (/书记$/.test(t) && !/副书记|纪委书记|团/.test(t)) return '主持党委全面工作，抓班子带队伍、重大决策';
    if (/省长$|市长$|县长$|区长$|镇长$|乡长$/.test(t) && !/副/.test(t)) return '主持政府全面工作，对辖区发展、财政与民生负总责';
    if (/副/.test(t)) return '分管条线工作，协助主要领导推进分管领域事项';
    if (line && window.POSTSYS && POSTSYS.LINES[line]) return POSTSYS.LINES[line].name + '业务：' + POSTSYS.LINES[line].tasks.map(x => x[0]).slice(0, 3).join('、') + '等';
    return '本单位职责范围内的日常办件与专项工作';
  };
  CAREER.classify = function (c) {
    const from = c.fromTitle || '', to = c.toTitle || '';
    const dl = (c.toLevel || 0) - (c.fromLevel || 0);
    if (c.breakBasis || c.mode === '破格') return '破格提拔';
    if (c.mode === '兼任') return '兼任';
    if (c.mode === '不再担任') return '不再担任';
    if (c.mode === '免职') return '免职';
    if (c.mode === '继续担任') return '继续担任';
    if (c.mode === '入职') return '新录用入职';
    if (c.mode === '退休') return '退休';
    if (c.mode === '挂职') return '挂职';
    if (c.mode === '借调') return '借调';
    if (c.mode === '重新报考') return '辞去公职重新报考';
    if (/调研员|巡视员/.test(to) && !/调研员|巡视员/.test(from)) return '职级晋升';
    if (c.virtual || c.ctxType === '明升暗降') return '职级晋升（转任）';
    if (c.ctxType === '降职' || dl < 0) return '降职';
    if (dl > 0) return '提拔';
    if (/常委|副书记/.test(to) && !/常委|副书记/.test(from)) return '进一步使用';
    if (/调回实职/.test(c.ctxType || '')) return '转任（调回实职）';
    if (c.mode === '平级交流' || c.ctxType === '平调' || (c.fromUnit && c.toUnit && c.fromUnit !== c.toUnit)) return '平级交流';
    return '转任';
  };
  CAREER.interpret = function (c, type) {
    const from = c.fromTitle || '原职务', to = c.toTitle || '新职务';
    const fLv = RANK.byIndex(c.fromLevel || 0).name, tLv = RANK.byIndex(c.toLevel || 0).name;
    const dl = (c.toLevel || 0) - (c.fromLevel || 0);
    let levelTxt;
    if (type === '新录用入职') levelTxt = '新录用公务员，定级' + tLv + '，按试用期管理';
    else if (type === '退休') levelTxt = '达到退休年龄，按' + fLv + '办理退休，职务自然免除';
    else if (type === '挂职' || type === '借调') levelTxt = '级别未变（' + fLv + '），组织关系保留在原单位，期满返回';
    else if (type.indexOf('职级晋升') === 0) levelTxt = fLv + '→' + tLv + '，职级提高；职级晋升不等于担任更高领导职务，领导职责与职级待遇分别说明';
    else if (dl > 0) levelTxt = fLv + '→' + tLv + '，职务层次提高';
    else if (dl < 0) levelTxt = fLv + '→' + tLv + '，职务层次降低（依据见安排原因）';
    else levelTxt = '级别未变（' + fLv + '）';
    if (/县长$/.test(from) && /市.*局长$/.test(to))
      levelTxt += '；职务层次是否变化按当地机构规格判定，不凭县、市名称直接判断升降';
    if (/县委书记/.test(from) && /副秘书长/.test(to))
      levelTxt += '；先核对机构规格与个人职级，再比较职责，不凭县里市里直接判断升降';
    let platform;
    if (c.virtual) platform = '级别提高，但当前直接管理事项减少：不再主持单位全面工作、不直接审批项目与资金、不分管具体条线；保留职级待遇，承担调研咨询与专项督导。证据来自新岗位职责清单，而非单位名称。';
    else if (/常委/.test(to) && !/常委/.test(from)) platform = '进入党委常委会，参与集体决策，属于进一步使用；同时负责' + dutiesOf(to, c.toLine);
    else if (/县长$/.test(from) && /市.*局长$/.test(to)) platform = '不再主持县政府全面工作，转为负责' + DIVL.city + '专项条线。不自动认定为明升或暗降，长期影响结合后续分工观察。';
    else if (/书记$|省长$|市长$|县长$|区长$/.test(to) && !/副/.test(to)) platform = '担任正职，主持本单位（本地区）全面工作';
    else if (type === '平级交流' || type === '转任') platform = '属于' + type + '，长期影响需结合后续分工观察；信息不足时不作升降判定';
    else if (type === '挂职') platform = '挂职锻炼补基层/异地经历，不转组织关系，期满回原单位，经历记入考察评价';
    else if (type === '借调') platform = '借调期间在本职与借调单位双线工作，本职任务照常推进';
    else platform = '岗位平台随新职务确定，后续以实际分工为准';
    const reasonParts = [];
    if (c.score != null && c.score !== '-') reasonParts.push('考核政绩 ' + c.score + ' 分（' + (c.band || '') + '）');
    if (c.tenure != null) reasonParts.push('任现职 ' + c.tenure + ' 个月');
    if (c.vacancyReason) reasonParts.push('新岗位出缺原因：' + c.vacancyReason);
    if (c.fromLine && c.toLine && c.fromLine === c.toLine && window.POSTSYS) reasonParts.push('专业匹配：沿' + POSTSYS.LINES[c.toLine].name + '继续使用');
    if (c.virtual) reasonParts.push('政绩达标但与直接领导协作关系紧张，组织按职级晋升转任安排，保留待遇、减少直接管理事项');
    if (type === '降职') reasonParts.push('考核等次不达标，经组织研究降职一级使用，12个月内不再降职，给整改机会');
    if (type === '平级交流') reasonParts.push('轮岗交流、任期调整，补多岗位经历');
    if (type === '继续担任') reasonParts.push('考核达标，经组织谈话与审批留任：辖区熟悉度延续、在建项目与未结案件不断档、团队信任延续；代价是下一次晋升考察至少延后12个月，组织印象偏求稳，下届交流概率上升');
    if (type === '挂职') reasonParts.push('培养使用：补基层与异地工作经历');
    if (!reasonParts.length) reasonParts.push('工作需要（游戏内无更具体记录，不编造组织意图；观察点见后续影响）');
    const lineDef = c.toLine && window.POSTSYS ? POSTSYS.LINES[c.toLine] : null;
    const follow = type === '继续担任' ? '继续担任现职，任现职时长累计不清零；下一次晋升考察至少延后12个月；直接领导可按组织安排独立更换，换领导走人事重算与到任谈话'
      : type === '退休' ? '退休后按规定享受退休待遇，不再担任职务；生涯记录可在履职纪事回看'
      : type === '挂职' || type === '借调' ? '期满返回原单位；期间表现记入考察评价，需补的经历在挂职/借调中补齐'
      : (lineDef ? '新岗考核指标：' + (lineDef.kpi || []).map(k => k[1] + k[2] + '%').join(' · ') + '。晋升路径：' + (lineDef.path || lineDef.promo || '沿本业务线逐级晋升，提拔须职数空缺、符合资格并经推荐考察公示') + '。'
                 : '按新岗位职责考核，后续提拔仍须八项条件与职数空缺。') +
        (c.virtual ? '虚职期间政绩称职以上，下次考核可申请调回实职。' : '');
    return [
      ['级别变化', levelTxt],
      ['岗位性质', natureOf(from) + '（' + from + '）→ ' + natureOf(to) + '（' + to + '）'],
      ['职责变化', '原：' + dutiesOf(from, c.fromLine) + '。新：' + dutiesOf(to, c.toLine) + '。'],
      ['平台变化', platform],
      ['安排原因', reasonParts.join('；') + '。'],
      ['后续影响', follow],
    ];
  };
  CAREER.record = function (c, type, interp, memorial) {
    G.careerLog = G.careerLog || [];
    const rec = { date: G.year + '年' + G.month + '月', absMonth: G.year * 12 + G.month, type,
      from: c.fromTitle || '', to: c.toTitle || '', fromUnit: c.fromUnit || '', toUnit: c.toUnit || '',
      fromLevel: c.fromLevel || 0, toLevel: c.toLevel || 0, interp, memorial: memorial || '',
      breakBasis: c.breakBasis || '' };
    /* 连续晋升：36个月内两次独立提拔任用（分别文件、分别日期，不一次跳两级） */
    if (type === '提拔' || type === '破格提拔') {
      const prev = G.careerLog.find(r => (r.type === '提拔' || r.type === '破格提拔') && r.absMonth);
      if (prev && rec.absMonth - prev.absMonth <= 36 && rec.absMonth > prev.absMonth) {
        rec.consecutive = true;
        rec.memorial = (rec.memorial ? rec.memorial + ' · ' : '') + '连续晋升';
      }
    }
    G.careerLog.unshift(rec);
    if (G.careerLog.length > 80) G.careerLog.length = 80;
    return rec;
  };
  CAREER.show = function (c) {
    const type = CAREER.classify(c);
    const interp = CAREER.interpret(c, type);
    const p = G.player;
    const log = G.careerLog || [];
    let memorial = '';
    if (type === '破格提拔') memorial = '破格提拔纪念';
    else if (type === '新录用入职') memorial = '入职纪念';
    else if (type === '退休') memorial = '退休纪念';
    else if (type === '提拔' && !log.some(r => r.type === '提拔')) memorial = '首次提拔纪念';
    else if (/书记$|省长$|市长$|县长$|区长$/.test(c.toTitle || '') && !/副/.test(c.toTitle || '') &&
             !log.some(r => r.memorial === '首次担任主官纪念')) memorial = '首次担任主官纪念';
    CAREER.record(c, type, interp, memorial);
    CAREER.applyMotionClass();
    const motion = CAREER.motion();
    const fx = motion === 'full';
    const tone = type === '提拔' || type === '新录用入职' ? 'gold'
      : type.indexOf('职级晋升') === 0 ? 'blue'
      : type === '降职' ? 'gray' : type === '退休' ? 'gold' : '';
    const stampTxt = type === '退休' ? '退休' : type === '新录用入职' ? '报到'
      : type === '挂职' || type === '借调' ? '期限' : '任免';
    const basis = (c.basis || (c.score != null && c.score !== '-'
      ? '考核政绩 ' + c.score + ' 分（' + (c.band || '') + '），经组织研究决定'
      : '经组织研究决定')).replace(/明升暗降|被边缘化|前途大好|实权[^，。]*/g, '');
    const route = (type === '平级交流' || type === '挂职' || type === '借调') && fx
      ? '<div class="fxRouteWrap"><div class="fxRouteLine"></div><div class="fxRouteDot"></div>' +
        '<span class="sm dim" style="position:absolute;left:0;top:0">' + (c.fromUnit || c.fromTitle || '原单位') + '</span>' +
        '<span class="sm dim" style="position:absolute;right:0;top:0">' + (c.toUnit || c.toTitle || '新单位') + '</span></div>' : '';
    const termCard = (type === '挂职' || type === '借调')
      ? '<div class="note" style="margin-top:10px">' + type + '期限：' + (c.termMonths || (type === '挂职' ? 24 : 6)) +
        ' 个月，不转组织关系，期满回原单位。</div>' : '';
    const oath = type === '新录用入职'
      ? '<p class="sm" style="line-height:1.9;margin-top:10px">入职宣誓：忠于宪法、忠于人民，恪尽职守、廉洁奉公。宣誓记入个人档案。</p>' : '';
    const memHtml = memorial && motion !== 'off'
      ? '<div class="memorial"><div style="display:flex;gap:12px;align-items:center">' +
        (window.AV ? AV.box(p.name, { size: 54, height: 63, sex: p.sex, age: p.age, me: true }) : '') +
        '<div><b style="font-size:17px">' + memorial + '卡</b><div class="sm dim">' + G.year + '年' + G.month + '月 · ' +
        (c.toUnit || '') + '</div><div class="sm">' + (c.fromTitle || '—') + ' → ' + (c.toTitle || '') +
        '</div></div></div><p class="sm dim" style="margin:8px 0 0">组织评价：' +
        (c.score != null && c.score !== '-' ? '考核政绩 ' + c.score + ' 分（' + (c.band || '') + '）' : '按程序任职') +
        '。纪念卡已存入「更多 → 履职纪事」，可随时回看。</p>' +
        (type === '破格提拔' ? '<p class="sm" style="margin:6px 0 0"><b>破格提拔依据：</b>' + (c.breakBasis || '') +
          '<br>组织程序：民主推荐→资格审查→组织考察→纪检意见→党委集体讨论→任前公示→正式任职与宪法宣誓。破格一生仅1次、只破任职年限12个月，不越两级。</p>' : '') +
        '</div>' : '';
    modal(type + (type === '退休' ? ' · 生涯回顾' : ' · 任免文件'),
      '<div class="careerDoc' + (fx ? ' fxDoc' : '') + '">' +
        '<h4>任 免 文 件</h4>' +
        '<div class="' + (fx ? 'fxOld' : '') + ' sm dim">原职务：' + (c.fromTitle || '—') +
          (c.fromUnit ? '（' + c.fromUnit + '）' : '') + '</div>' +
        '<div class="' + (fx ? 'fxNew' : '') + '" style="font-size:20px;font-weight:400;margin:4px 0">新职务：' +
          (c.toTitle || '—') + (c.toUnit ? '<span class="sm dim" style="font-weight:400">（' + c.toUnit + '）</span>' : '') + '</div>' +
        route +
        '<div class="sm" style="line-height:1.9">任免机关：' + (c.organ || (window.__FIX3B ? __FIX3B.organFallback(c) : '中共地方党委组织部')) +
          '<br>依据：' + basis + '<br>生效时间：' + G.year + '年' + G.month + '月' +
          (type === '降职' ? '<br>说明：降职一级使用，保留申诉渠道；与撤职处分不同，本文件不涉及纪律处分。' : '') +
          (type.indexOf('职级晋升') === 0 ? '<br>说明：职级晋升，领导职务按新岗位职责执行。' : '') +
        '</div>' +
        (fx ? '<div style="text-align:right;margin-top:-34px"><span class="fxStamp ' + tone + '">' + stampTxt + '</span></div>' : '') +
      '</div>' +
      '<div class="careerInterp"><b>职务变动解读</b> <span class="tag">' + type + '</span>' +
        interp.map(r => '<div class="row"><span class="k">' + r[0] + '</span><span>' + r[1] + '</span></div>').join('') +
      '</div>' + termCard + oath + memHtml +
      '<p class="sm dim" style="margin-top:10px">公文只写任免事实，评价性判断只出现在解读区；本次变动已记入履职纪事，可追溯原因。</p>',
      [{ n: motion === 'full' ? '跳过动效，知道了' : '知道了', c: 'primary' }]);
    if (window.save) save();
    return type;
  };
  /* 旧档履历清洗: undefined/null/NaN回填上一条任职,回填不了写旧档未记录;
     级别倒退无降职类型 -> 修正类型并标注冲突。幂等,可重复调用。 */
  CAREER.sanitize = function (g) {
    g = g || G;
    const p = g.player || {};
    const bad = v => v == null || /undefined|null|NaN/.test(String(v)) || !String(v).trim();
    let lastTo = '';
    (p.history || []).forEach((h, i) => {
      let t = String(h == null ? '' : h);
      if (/undefined|null|NaN/.test(t)) {
        t = t.replace(/(undefined|null|NaN)(?=\s*→)/g, lastTo || '原任职务（旧档未记录）')
             .replace(/→\s*(undefined|null|NaN)/g, '→ 新职务（旧档未记录）')
             .replace(/undefined|null|NaN/g, '（旧档未记录）');
        p.history[i] = t;
      }
      const m = t.match(/→\s*([^（·]+)/);
      if (m && m[1].trim()) lastTo = m[1].trim();
    });
    const log = (g.careerLog || []).slice().reverse(); /* 时间正序 */
    let prev = null;
    log.forEach(r => {
      if (bad(r.from)) r.from = (prev && !bad(prev.to)) ? prev.to : '原任职务（旧档未记录）';
      if (bad(r.to)) r.to = '新职务（旧档未记录）';
      if (bad(r.date)) r.date = '日期未记录（旧档）';
      if ((r.toLevel || 0) < (r.fromLevel || 0) && !/降职|免职|退休|转任|职级晋升/.test(r.type || '')) {
        r.type = '降职（组织调整）';
        r.conflictNote = '旧档记录冲突：级别降低但原类型未标降职，已按降职/组织调整标注';
      }
      if ((r.toLevel || 0) > (r.fromLevel || 0) && /平调|交流/.test(r.type || '') && !r.breakBasis) {
        r.conflictNote = (r.conflictNote || '') + '旧档记录冲突：级别提高但原类型为平调，已按提拔理解';
        r.type = '提拔';
      }
      prev = r;
    });
    if (typeof p.examPts === 'number') p.examPts = Math.max(0, Math.min(100, p.examPts));
    if (typeof p.perf === 'number') p.perf = Math.max(0, Math.min(100, p.perf));
    return g;
  };
  window.__sanitizeResume = CAREER.sanitize;
  /* 时间线连续性校验: 起止连续/级别变化必有类型/无undefined */
  CAREER.validateTimeline = function (g) {
    g = g || G; CAREER.sanitize(g);
    const errs = [];
    const log = (g.careerLog || []).slice().reverse();
    log.forEach((r, i) => {
      if (/undefined|null|NaN/.test(JSON.stringify(r))) errs.push('第' + i + '条含undefined/null/NaN');
      if (!r.type) errs.push('第' + i + '条无变动类型');
      if (i && r.absMonth && log[i - 1].absMonth && r.absMonth < log[i - 1].absMonth)
        errs.push('第' + i + '条时间倒退');
      if ((r.toLevel || 0) !== (r.fromLevel || 0) && !/提拔|降职|免职|退休|转任|职级|破格|入职/.test(r.type || ''))
        errs.push('第' + i + '条级别变化无对应类型:' + r.type);
    });
    (g.player.history || []).forEach((h, i) => {
      if (/undefined|NaN/.test(String(h))) errs.push('history第' + i + '条含undefined/NaN');
    });
    return errs;
  };
  /* 履职纪事三层: 任职履历(起止+职务+级别一行式可展开)/纪事(入党结婚考核奖惩处分)/
     工作记录(公车采购充电财政等不进履历)。破格依据与任职合并一条;回避核查不进履历。 */
  CAREER.page = function () {
    CAREER.sanitize(G);
    const p = G.player;
    const logAsc = (G.careerLog || []).slice().reverse();
    const hist = p.history || [];
    const isWork = h => /公务用车|公车|充电设施|财政支出|派车|车辆采购|采购入账|封存停用|调拨至|拍卖处置/.test(h);
    const isEvent = h => /入党|转正|结婚|离婚|考核|表彰|奖励|处分|警告|记过|降级|撤职|双开|荣誉|记功|嘉奖/.test(h)
      && !/回避核查/.test(h);
    const work = hist.filter(isWork);
    const events = hist.filter(h => isEvent(h) && !isWork(h));
    let html = '<div id="myNoticeResume"><div class="card"><div class="ch"><span class="ic">历</span><h3>任职履历</h3>' +
      '<button class="btn sm" data-career-notice="1" style="margin-left:auto;min-height:36px">任免通知原文</button></div><div>' +
      '<span class="tail">起止年月 · 职务 · 级别</span></div>';
    if (!logAsc.length) html += '<p class="sm dim">暂无任职变动记录。下一次职务变动起自动记入；他人任免见任免通知中心。</p>';
    const _mineNt = (G.apptNotices || []).filter(n => n.who === 'me');
    html += logAsc.slice().reverse().map((r, ri) => {
      const idx = logAsc.length - 1 - ri;
      const end = idx + 1 < logAsc.length ? logAsc[idx + 1].date : '至今';
      const _nt = _mineNt.find(n => n.date === r.date && (n.toPost === r.to || (n.toPost || '').indexOf(r.to) >= 0))
        || _mineNt.find(n => n.toPost === r.to) || _mineNt[_mineNt.length - 1];
      return '<div style="border-bottom:1px dashed var(--line);padding:7px 0">' +
        '<div class="sm" style="line-height:1.7"><span class="dim">' + r.date + ' – ' + end + '</span> ' +
        '<b>' + r.to + '</b>' + (r.toUnit ? '（' + r.toUnit + '）' : '') +
        ' · ' + RANK.byIndex(r.toLevel || 0).name + ' · ' + r.type +
        (r.breakBasis ? ' · 破格依据：' + r.breakBasis : '') +
        (r.conflictNote ? '<div class="sm" style="color:#a5463e">' + r.conflictNote + '</div>' : '') +
        '</div><details><summary class="sm" style="color:var(--primary);cursor:pointer">展开：原职务与六项解读</summary>' +
        '<div class="sm dim" style="margin:4px 0">原职务：' + r.from + (r.fromUnit ? '（' + r.fromUnit + '）' : '') +
        ' · ' + RANK.byIndex(r.fromLevel || 0).name + ' → ' + RANK.byIndex(r.toLevel || 0).name + '</div>' +
        '<div class="careerInterp">' + (r.interp || []).map(x =>
          '<div class="row"><span class="k">' + x[0] + '</span><span>' + x[1] + '</span></div>').join('') +
        '</div></details>' +
        (_nt ? '<button class="btn sm" data-noticeopen="' + _nt.id + '" style="min-height:36px;margin-top:4px">查看任免通知原文</button>' : '') +
        '</div>';
    }).join('') + '</div>';
    html += '<div class="card"><div class="ch"><span class="ic">纪</span><h3>纪事</h3>' +
      '<span class="tail">入党 · 结婚 · 考核 · 奖惩处分</span></div>' +
      (events.length ? events.slice().reverse().slice(0, 30).map(h =>
        '<div class="sm" style="padding:4px 0;border-bottom:1px dashed var(--line);line-height:1.7">' + h + '</div>').join('')
        : '<p class="sm dim">暂无纪事记录。</p>') + '</div>';
    html += '<div class="card"><div class="ch"><span class="ic">工</span><h3>工作记录</h3>' +
      '<span class="tail">公车 · 采购 · 财政支出等，不进履历</span></div>' +
      (work.length ? '<details><summary class="sm" style="color:var(--primary);cursor:pointer">展开 ' + work.length + ' 条工作记录</summary>' +
        work.slice().reverse().slice(0, 30).map(h =>
          '<div class="sm dim" style="padding:4px 0;border-bottom:1px dashed var(--line);line-height:1.7">' + h + '</div>').join('') + '</details>'
        : '<p class="sm dim">暂无工作记录。</p>') + '</div></div>';
    return html;
    /* 以下旧渲染保留不可达(兼容引用) */
    if (false) { const log = G.careerLog || []; }
  };
  CAREER.pageLegacy = function () {
    const log = G.careerLog || [];
    const head = '<div class="card"><div class="ch"><span class="ic">纪</span><h3>履职纪事</h3>' +
      '<span class="tail">职务变动记录与生涯纪念卡 · 共 ' + log.length + ' 条</span></div>';
    if (!log.length) return head + '<p class="sm dim">暂无本人记录。下一次职务变动（提拔/交流/挂职/退休等）起自动记入；他人任免见任免通知中心，不进本人履历。</p></div>' +
      '';
    return head + log.map(r =>
      '<div style="border:1px solid var(--border);border-radius:14px;padding:12px 14px;margin-bottom:10px;background:#fff">' +
        '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>' + r.type + '</b>' +
        (r.consecutive ? '<span class="tag" style="background:#fdf0e8;color:#a5463e">连续晋升（36个月内两次独立任用）</span>' : '') +
        (r.memorial ? '<span class="tag">' + r.memorial + '卡</span>' : '') +
        (r.breakBasis ? '<span class="sm dim">破格依据：' + r.breakBasis + '</span>' : '') +
        '<span class="sm dim" style="margin-left:auto">' + r.date + '</span></div>' +
        '<div class="sm" style="margin:4px 0">' + (r.from || '—') + ' → <b>' + (r.to || '—') + '</b>' +
        (r.toUnit ? '（' + r.toUnit + '）' : '') + ' · ' + RANK.byIndex(r.fromLevel).name + '→' + RANK.byIndex(r.toLevel).name + '</div>' +
        '<details><summary class="sm" style="color:var(--primary);cursor:pointer">查看六项解读</summary>' +
        '<div class="careerInterp" style="margin-top:8px">' +
          (r.interp || []).map(x => '<div class="row"><span class="k">' + x[0] + '</span><span>' + x[1] + '</span></div>').join('') +
        '</div></details></div>').join('') + '</div>' +
      '';
  };
  window.__careerExample = function (fromTitle, toTitle, fromLevel, toLevel, extra) {
    return CAREER.show(Object.assign({ fromTitle, toTitle, fromLevel, toLevel,
      fromUnit: '原单位', toUnit: '新单位', score: 72, band: '优秀', tenure: 48 }, extra || {}));
  };

  function transferNotice(ctx, fromTitle, toTitle, unit, level, from) {
    CAREER.show({
      ctxType: ctx.type, virtual: ctx.type === '明升暗降',
      fromTitle, toTitle, toUnit: unit,
      fromUnit: from && from.unit, fromLevel: from ? from.level : Math.max(0, level - (ctx.type === '降职' ? -1 : ctx.type === '平调' ? 0 : 1)),
      toLevel: level, fromLine: from && from.line,
      toLine: G.player.position && G.player.position.line,
      score: ctx.score, band: ctx.band, tenure: from && from.tenure, breakBasis: ctx.breakBasis || null,
      basis: ctx.type === '明升暗降'
        ? '考核政绩 ' + ctx.score + ' 分（' + ctx.band + '），经组织研究，职级晋升并转任新岗位'
        : undefined,
    });
  }

  /* ================= 晋升面板 ================= */

  /* 工作任务按岗位生成：九业务线任务池 + 乡镇专项；每任务含对象/期限/质量/结果 */
  (function(){
    if (!window.TASK || TASK.__lineWrapped) return;
    const origInit = TASK.init;
    const TARGETS = {
      local:['政府办公室','乡镇党委','村（社区）两委','重点项目指挥部'],
      develop:['发改部门投资科','产业园区管委会','项目业主单位','统计局'],
      resource:['自然资源部门','乡镇国土所','征地村组','测绘单位'],
      housing:['住建部门','在建项目工地','老旧小区业委会','施工企业'],
      finance:['财政部门预算科','预算单位财务','国库支付中心','审计组'],
      police:['辖区派出所','案件当事人','社区网格员','重点场所经营者'],
      org:['组织部门干部科','考察对象所在单位','档案室','党校'],
      discipline:['纪委监委案件监督管理室','被监督单位','信访举报人','巡察组'],
      livelihood:['教育部门','辖区医院','乡镇便民服务中心','信访群众'],
    };
    const TOWN = [
      ['入户走访','走访脱贫户与监测户，核收入与帮扶措施','走访记录真实完整，问题当场登记'],
      ['惠农政策落实','核对惠农补贴发放名册到户','一户不漏、一分不错，公示留痕'],
      ['防汛防火巡查','巡查河堤与山林防火卡点','隐患点位登记并限时整改'],
      ['信访化解','接待来访群众并包案化解','见面谈透，答复有依据有期限'],
    ];
    TASK.init = function(g, level){
      const p = g.player;
      const pc = window.POSTSYS ? POSTSYS.classify(g) : null;
      if (!pc) { origInit(g, level); return; }
      const isTown = !pc.unit && pc.line === 'local' && (level || 0) <= 2 && /乡镇|街道|镇|乡/.test((p.position||{}).org || '');
      const clerkPool = pc.unit ? pc.def.tasks : ((level || 0) <= 1 && POSTSYS.CLERK_TASKS && POSTSYS.CLERK_TASKS[pc.line]);
      let pool = isTown ? TOWN.map(t => [t[0], t[1], { perf:.8, exam:.6 }, t[2]])
        : (clerkPool || pc.def.tasks).map(t => [t[0], t[1], t[2], '材料完整、程序合规、结果可核查']);
      /* 办件对象/表述层级匹配: 省级对省直部门/设区市, 市级对区县/市直部门, 不出现乡镇村两委 */
      if ((level || 0) >= 5) {
        const rep = (level || 0) >= 7
          ? [['调研乡镇街道','调研设区市'],['乡镇街道','设区市'],['乡镇党委','设区市党委'],
             ['村（社区）两委','设区市基层组织'],['村两委','基层组织'],['乡镇','市州基层'],['村组','基层']]
          : [['调研乡镇街道','调研区县'],['乡镇党委','区县党委'],['村（社区）两委','街道社区组织'],
             ['村两委','社区组织'],['乡镇','区县基层']];
        pool = pool.map(t => t.map(x => {
          if (typeof x !== 'string') return x;
          let v = x; rep.forEach(r => { v = v.split(r[0]).join(r[1]); }); return v;
        }));
      }
      const _lv = level || 0;
      const PROV = { local:['省委办公厅','省直部门','设区市党委','省属重点项目指挥部'],
        develop:['省发展改革委','省统计局','设区市人民政府','省级产业园区'],
        resource:['省自然资源厅','设区市人民政府','省级重点项目用地单位','省测绘地理信息局'],
        housing:['省住房城乡建设厅','设区市人民政府','省级保障性住房项目','省属建筑企业'],
        finance:['省财政厅预算处','省直预算单位','省国库支付中心','省审计厅'],
        police:['省公安厅指挥中心','设区市公安局','省级重点场所','全省治安形势研判专班'],
        org:['省委组织部干部处','设区市委组织部','省直部门党组','省委党校'],
        discipline:['省纪委监委案件监督管理室','省直被监督单位','省委巡视组','信访举报人'],
        livelihood:['省教育厅','省卫生健康委','设区市人民政府','省级民生实事专班'] };
      const CITY = { local:['市委办公室','区县党委','市直部门','市重点项目指挥部'],
        develop:['市发展改革委','市统计局','区县人民政府','市级产业园区'],
        resource:['市自然资源和规划局','区县人民政府','市级重点项目用地单位','市测绘院'],
        housing:['市住房城乡建设局','区县人民政府','市级保障性住房项目','建筑施工企业'],
        finance:['市财政局预算科','市直预算单位','市国库支付中心','市审计局'],
        police:['市公安局指挥中心','区县公安分局','市级重点场所','全市治安形势研判专班'],
        org:['市委组织部干部科','区县委组织部','市直部门党组','市委党校'],
        discipline:['市纪委监委案件监督管理室','市直被监督单位','市委巡察组','信访举报人'],
        livelihood:['市教育局','市卫生健康委','区县人民政府','市级民生实事专班'] };
      const targets = _lv >= 7 ? (PROV[pc.line] || PROV.local)
        : _lv >= 5 ? (CITY[pc.line] || CITY.local)
        : _lv >= 3 && pc.line === 'local'
          ? ['政府办公室','乡镇党委','县直部门','重点项目指挥部']
          : (TARGETS[pc.line] || TARGETS.local);
      const BAND_T = [['经办','单件材料与个案',1],['复核','科室一批次事项',1.2],['审核','全科业务与乡镇批次',1.5],
        ['分管推进','分管领域与区县事项',1.9],['主持推进','全县系统与市直部门事项',2.4],
        ['督导','全市系统与各区县',3.2],['统筹督导','全市系统或全省条线',4.2],
        ['省级督导','全省系统与各设区市',5.5],['全省统筹','全省大局',7]];
      const bandT = BAND_T[Math.max(0, Math.min(8, _lv))];
      p.tasks = pool.map((t, i) => {
        const routine = i < 2;
        const need = routine ? 2 : 1; /* 月推进: need减半, 单次奖励翻倍, 总量不变 */
        return { id:i, key:pc.line+':'+i, name:bandT[0]+'·'+t[0], need, done:0, unit:'件',
          ap: routine ? 1 : 2, reward:{ exam: Math.round((routine?4:7)*bandT[2]), perf: Math.round((routine?3:6)*bandT[2]) },
          desc:t[1]+'（'+bandT[1]+'口径）', target:targets[i % targets.length],
          deadline:'本月内（'+(routine?'常规时限':'重要办件，单独处理')+'）',
          quality:t[3], routine, line:pc.line,
          result:'办结形成履职记录与绩效，不直接等同提拔条件' };
      });
      p.tasksLevel = level; p.tasksLine = pc.line;
    };
    TASK.__lineWrapped = true;
  })();


  /* ================= 提拔：八项条件 + 职数空缺 + 九步流程 =================
     政绩只是条件之一；任务做完不自动提拔；无空缺不能启动；
     真提拔走推荐→审查→考察→纪检意见→集体讨论→公示→任职宣誓，
     平调/降职/明升暗降仍为组织调整通知式。 */
  const PROMO_STEPS = ['职数空缺','民主推荐','资格审查','组织考察与谈话','档案与纪检意见','党委集体讨论','任前公示','正式任职与宪法宣誓'];
  /* 晋升节奏三档: 年限系数+差额竞争强度。制度程序三档一致,只改摩擦。
     基准年限合计科员→副部276个月;轻松x0.62≈171月,标准x1.0,挑战x1.32≈364月。 */
  const PACE = {
    '轻松': { termScale: 0.60, compAdj: -8, label: '轻松' },
    '标准': { termScale: 0.90, compAdj: -3, label: '标准' },
    '挑战': { termScale: 1.28, compAdj: 6, label: '挑战' },
  };
  function paceOf(diff) { return PACE[diff] || PACE['标准']; }
  function termNeed(lv, diff) {
    if (lv >= 9) return 60; /* 中央层完整任期,难度不打折,破格不适用 */
    const base = (window.RANK ? RANK.byIndex(Math.min(9, lv)) : { term: 24 }).term || 24;
    const d = diff || (G.player && G.player.difficulty) || '标准';
    return Math.max(12, Math.round(base * paceOf(d).termScale));
  }
  window.__pace = { params: PACE, termNeed: termNeed, paceOf: paceOf,
    breakWaiverMonths: 12, breakCap: 1 };
  window.__termNeed = termNeed;
  function provTeamOk(p) {
    if ((p.age || 0) > 63) return false;
    const hist = (p.history || []).join(' ') + ' ' + ((p.position && p.position.title) || '');
    return /省委常委|副省长|省长|省委副书记|省人大常委会主任|省政协主席/.test(hist)
      && (p.tenureInLevel || 0) >= 36;
  }
  function promoConditions() {
    repairTenure(G);
    if (window.VAC) { try { VAC.ensure(G); VAC.syncPlayerVacancy(G); } catch (e) {} }
    const p = G.player, lv = p.level || 0, cur = RANK.byIndex(lv);
    const mi = meritInfo();
    const tenure = p.tenureInLevel || 0;
    const mass = Math.round(((p.metrics && p.metrics.welfare != null ? p.metrics.welfare : 60) + (G.stable || 80)) / 2);
    const clean = Math.round((p.attrs && p.attrs.clean) || 60);
    const absM = G.year * 12 + G.month;
    const frozen = p.clueFreezeUntil && absM < p.clueFreezeUntil;
    const expMonths = G.monthsWorked || p.months || 0;
    const vac = (G.vacancy && G.vacancy.level === lv + 1) ? G.vacancy : null;
    const items = [
      ['政治素质', (p.examPts || 0) >= 50 && clean >= 55,
        '考察记录 ' + Math.min(100,Math.round(p.examPts || 0)) + ' 分（需≥50），廉洁 ' + clean + (clean >= 55 ? '' : '，尚缺：廉洁评价偏低')],
      ['任职年限', tenure >= termNeed(lv) || (!!G.breakPromoActive && tenure >= termNeed(lv) - 12),
        '任现职 ' + tenure + '/' + termNeed(lv) + ' 个月（' + (p.difficulty || '标准') + '难度年限要求）'
        + (G.breakPromoActive
          ? '（破格提拔：一生仅1次、只破任职年限12个月，依据「' + G.breakPromoActive.basis + '」，其余条件照查）'
          : tenure >= termNeed(lv) ? '' : '，还差 ' + (termNeed(lv) - tenure) + ' 个月；年限不能被好感、送礼或一键任务替代'
            + (p.sidelined ? '；虚职期间不计晋升资格年限' : ''))],
      ['职级条件', lv < 12, lv < 12 ? '符合提任下一职级资格' + (lv>=9?'（中央层破格不适用，须完整任期）':'') : '已到最高职务'],
      ['岗位经历', lv >= 9 ? (tenure >= 60 && (p.age||99) <= (lv===9?63:lv===10?65:67) && clean >= 80 && (p.examPts||0) >= 85)
          : (expMonths >= 12 || lv >= 1) && (lv < 8 || provTeamOk(p)),
        lv >= 9
          ? '中央层门槛：完整任期60个月（已任' + tenure + '）、年龄窗口（现' + (p.age||'-') + '岁，限' + (lv===9?63:lv===10?65:67) + '）、廉洁≥80（现' + clean + '）、考察≥85（现' + Math.round(p.examPts||0) + '），破格不适用'
          : lv >= 8
          ? (provTeamOk(p) ? '省级班子完整任期经历具备（常委/副省长/省长等），年龄窗口内'
            : '晋升省委书记须有省级班子完整任期经历（省委常委/副省长/省长/副书记等）且年龄不超63岁，尚缺此项经历或已超年龄窗口')
          : '累计履职 ' + expMonths + ' 个月' + (expMonths >= 12 || lv >= 1 ? '，含基层/本岗经历' : '，尚缺：基层经历不足12个月')],
      ['工作实绩', mi.score >= (lv>=11?90:lv>=10?88:lv>=9?85:60),
        '政绩分 ' + mi.score.toFixed(1) + '（' + mi.band + '，需≥' + (lv>=11?90:lv>=10?88:lv>=9?85:60) + '进入考察范围）' + (mi.score >= (lv>=11?90:lv>=10?88:lv>=9?85:60) ? '' : '，尚缺 ' + ((lv>=11?90:lv>=10?88:lv>=9?85:60) - mi.score).toFixed(1) + ' 分' )],
      ['群众评价', mass >= (lv>=9?75:60),
        '群众满意度约 ' + mass + '（需≥' + (lv>=9?75:60) + '）' + (mass >= (lv>=9?75:60) ? '' : '，尚缺 ' + ((lv>=9?75:60) - mass).toFixed(1) + ' 分' )],
      ['廉洁情况', mi.risk < 40 && !frozen,
        frozen ? '有未结问题线索，任职冻结至 ' + Math.floor(p.clueFreezeUntil / 12) + '年' + (p.clueFreezeUntil % 12 || 12) + '月'
          : '廉政风险 ' + mi.risk + '（需<40，无未结线索）' + (mi.risk < 40 ? '' : '，尚缺：先整改降风险')],
      ['职数空缺', !!vac,
        vac ? vac.job.unit + '「' + (vac.job.title||vac.job.t||'副科级岗位') + '」出缺（' + vac.reason + '），'
          + ((vac.competitors && vac.competitors.length > 1)
            ? '差额竞争者 ' + vac.competitors.map(c => c.name).join('、') + '（正厅以上差额考察）'
            : '竞争者 ' + vac.competitor.name)
          : '当前无下一职级空缺职位——即使任务全部完成也不能提拔，等组织架构岗位出缺（退休/调离/新设）'],
    ];
    return { items, mi, vac, allOk: items.every(x => x[1]),
      missing: items.filter(x => !x[1]).map(x => x[0]) };
  }
  function makeVacancy(force) {
    const p = G.player, lv = p.level || 0;
    if (lv >= 12) return null;
    if (G.vacancy && G.vacancy.level === lv + 1 && !force) return G.vacancy;
    const jobs = (window.buildJobPool ? buildJobPool(G, lv + 1) : [])
      .map(j => POSTSYS.annotateJob(G, j)).filter(Boolean);
    if (!jobs.length) return null;
    const job = jobs[Math.floor(Math.random() * jobs.length)];
    const surnames = '王李张刘陈杨黄赵吴周徐孙胡朱高林';
    const given = ['建国','志强','海燕','文博','晓峰','玉兰','国栋','春梅','子健','慧敏'];
    const mkComp = (adj) => ({ name: surnames[Math.floor(Math.random()*surnames.length)]
        + given[Math.floor(Math.random()*given.length)],
      score: Math.round(58 + Math.random() * 26 + paceOf(p.difficulty).compAdj + (adj || 0)) });
    const comp = mkComp(lv + 1 >= 6 ? 2 : 0);
    /* 正厅以上差额考察: 2-3名竞争者,取最强者与你比较,落选理由写明差额结果 */
    const competitors = lv + 1 >= 6
      ? [comp, mkComp(-6 - Math.random() * 6), mkComp(-10 - Math.random() * 8)]
          .sort((a, b) => b.score - a.score)
      : [comp];
    G.vacancy = { level: lv + 1, job, competitor: competitors[0], competitors,
      reason: ['原任职干部退休','原任职干部调离','机构改革新设职数','换届调整出缺','干部交流轮岗出缺','重大工作需要新设岗位'][Math.floor(Math.random()*6)],
      atAbs: G.year * 12 + G.month };
    addNews('职数空缺：' + job.unit + '「' + (job.title||job.t||'副科级岗位') + '」出缺（' + G.vacancy.reason + '），组织部门将启动民主推荐');
    return G.vacancy;
  }
  window.__promo = { conditions: promoConditions, makeVacancy,
    clearVacancy: () => { G.vacancy = null; }, steps: PROMO_STEPS };
  function promoScore() {
    const p = G.player, mi = meritInfo();
    const mass = ((p.metrics && p.metrics.welfare != null ? p.metrics.welfare : 60) + (G.stable || 80)) / 2;
    return Math.round(mi.score * 0.55 + Math.min(100, p.examPts || 50) * 0.25 + mass * 0.2);
  }
  function endPromoFlow(msg, filled) {
    G.promoFlow = null;
    if (filled) G.vacancy = null;
    addNews(msg); toast(msg);
    save(); renderGame();
  }
  function advancePromo() {
    const p = G.player;
    if (!G.promoFlow && p.retainDeferPromoUntil && (G.year * 12 + G.month) < p.retainDeferPromoUntil) {
      toast('留任后下一次晋升考察至少延后12个月，至' + Math.floor((p.retainDeferPromoUntil - 1) / 12) +
        '年' + (((p.retainDeferPromoUntil - 1) % 12) + 1) + '月后才可启动任职流程；期间继续履职积累实绩');
      return;
    }
    if (!G.promoFlow) {
      const c = promoConditions();
      if (!c.vac) { toast('没有职数空缺，不能启动任职流程'); return; }
      if (!c.allOk) { toast('尚缺条件：' + c.missing.join('、')); return; }
      G.promoFlow = { step: 1, job: c.vac.job, competitor: c.vac.competitor, log: ['职数空缺确认：' + c.vac.job.unit + '「' + (c.vac.job.title||c.vac.job.t||'副科级岗位') + '」'] };
      toast('任职流程启动：进入民主推荐');
      save(); renderGame(); return;
    }
    const f = G.promoFlow, step = f.step;
    const absM = G.year * 12 + G.month;
    if (p.clueFreezeUntil && absM < p.clueFreezeUntil) {
      endPromoFlow('任职流程中止：出现问题线索，纪检监察部门核查期间任职冻结，待结论明确后再议。', false);
      return;
    }
    if (step === 1) { /* 民主推荐 */
      const mine = promoScore(), theirs = f.competitor.score;
      if (mine < theirs - 6) {
        endPromoFlow('民主推荐结果：' + f.competitor.name + ' 得票靠前（综合 ' + theirs + '），你综合 ' + mine + ' 未进入考察名单。本次落选不惩罚，空缺由组织按程序使用，等下次出缺再竞争。', true);
        return;
      }
      f.log.push('民主推荐：你与' + f.competitor.name + '一同进入考察范围（你 ' + mine + ' / 对方 ' + theirs + '）');
      if (window.SCENE_ANIM) SCENE_ANIM.play(G, 'vote');
      f.step = 2; toast('民主推荐通过，进入资格审查');
    } else if (step === 2) { /* 资格审查 */
      const c = promoConditions();
      const hard = c.items.filter(x => !x[1] && x[0] !== '职数空缺');
      if (hard.length) { endPromoFlow('资格审查未通过：' + hard.map(x => x[0]).join('、') + '尚不具备，流程中止，补齐条件后等下次空缺。', false); return; }
      f.log.push('资格审查：八项条件逐项核对通过');
      f.step = 3; toast('资格审查通过，进入组织考察与谈话');
      if (window.SCENE_ANIM) SCENE_ANIM.play(G, 'inspectTalk');
      save(); renderGame();
      modal('组织考察谈话', '<p>考察组与你谈话：请谈谈任现职以来的主要工作、存在的不足，以及对拟任岗位的认识。</p>',
        [{ n: '如实汇报成绩与不足', c: 'primary', fn: () => {
            p.examPts = (p.examPts || 0) + 1;
            f.log.push('考察谈话：如实汇报，考察组评价坦诚务实');
            toast('考察谈话完成，考察组形成考察材料');
            save(); renderGame();
          } },
         { n: '回避问题、只谈成绩', fn: () => {
            p.riskLog = p.riskLog || [];
            p.riskLog.push({ kind: 'inspect', note: '考察谈话回避问题', v: 3, date: G.year + '/' + G.month });
            f.log.push('考察谈话：回避不足，考察组在材料中如实记录');
            toast('考察组记录：谈话不够坦诚，廉政风险+3');
            save(); renderGame();
          } }]);
      return;
    } else if (step === 3) { /* 档案与纪检意见 */
      const mi = meritInfo();
      if (mi.risk >= 40) { endPromoFlow('征求纪检监察意见：廉政风险 ' + mi.risk + ' 偏高，纪委建议暂缓使用，流程中止。先整改降风险。', false); return; }
      f.log.push('查阅档案无涂改造假；纪检监察部门回复：无影响任职的问题线索');
      f.step = 4; toast('档案与纪检意见通过，进入党委集体讨论');
    } else if (step === 4) { /* 集体讨论 */
      const mi = meritInfo();
      const mine = promoScore() + (mi.leader.favor >= 65 ? 4 : mi.leader.favor < 40 ? -6 : 0);
      if (mine < f.competitor.score - 10) {
        endPromoFlow('党委集体讨论：综合比较后决定使用' + f.competitor.name + '（你 ' + mine + ' / 对方 ' + f.competitor.score + '，与直接领导关系' + mi.rel + '）。落选不惩罚，继续在本岗积累实绩。', true);
        return;
      }
      f.log.push('党委集体讨论：同意提名你为拟任人选，进入任前公示');
      f.step = 5; f.publicityWeek = G.absWeek || 0;
      toast('集体讨论通过，进入任前公示（公示期5个工作日，推进一月后可办任职）');
      if (window.SCENE_ANIM) SCENE_ANIM.play(G, 'publicity');
    } else if (step === 5) { /* 公示 */
      if ((G.absWeek || 0) < (f.publicityWeek || 0) + 1) {
        toast('任前公示期未满：公示 5 个工作日，先推进一月');
        return;
      }
      const mi = meritInfo();
      if (mi.risk >= 25 && Math.random() < 0.5) {
        endPromoFlow('公示期间收到举报，组织核查后认为有关问题需进一步核实，决定暂缓任职，流程中止。', false);
        return;
      }
      f.log.push('任前公示期满，无影响任职的反映（或反映经核查不属实）');
      f.step = 6; toast('公示通过，办理正式任职与宪法宣誓');
    } else if (step === 6) { /* 任职宣誓 */
      const job = f.job;
      G.promoFlow = null; G.vacancy = null;
      modal('正式任职 · 宪法宣誓',
        '<p style="line-height:1.9">经民主推荐、资格审查、组织考察、纪检监察意见、党委集体讨论和任前公示，决定任命你为<b>' +
        job.unit + '「' + job.title + '」</b>。</p>' +
        '<p style="line-height:1.9">我宣誓：忠于中华人民共和国宪法，维护宪法权威，履行法定职责，忠于祖国、忠于人民，恪尽职守、廉洁奉公，接受人民监督，为建设富强民主文明和谐美丽的社会主义现代化强国努力奋斗！</p>' +
        '<p class="sm dim">宣誓后岗位、地图图层与考核指标随新岗位切换。</p>',
        [{ n: '宣誓就职', c: 'primary', fn: () => {
            window.__transferCtx = { type: G.breakPromoActive ? '破格提拔' : '提拔任职',
              breakBasis: G.breakPromoActive ? G.breakPromoActive.basis : null,
              score: meritInfo().score, band: meritInfo().band, rel: meritInfo().rel,
              note: '经完整任职程序提拔：空缺→推荐→审查→考察→纪检意见→集体讨论→公示→宣誓。' };
            takeJob(job, false);
          } }]);
      save(); renderGame();
      return;
    }
    save(); renderGame();
  }
  window.__advancePromo = advancePromo;

  function cardPromote() {
    const p = G.player;
    if (p.level == null) p.level = 0;
    const lv = p.level, cur = RANK.byIndex(lv);
    const c = promoConditions();
    const f = G.promoFlow;
    const flowHtml = f ? `<div style="border:1px solid var(--border);border-radius:12px;padding:10px 12px;margin-top:10px;background:var(--primary-light)">
        <b>任职流程进行中：${f.job.unit}「${f.job.title}」</b>
        <div class="sm" style="margin-top:6px;line-height:1.8">${PROMO_STEPS.map((st,i)=>
          (i < f.step ? '✓ ' : i === f.step ? '▶ ' : '· ') + st).join('<br>')}</div>
        <div class="sm dim" style="margin-top:6px">${(f.log||[]).join('；')}</div>
        <button class="btn primary" style="width:100%;margin-top:8px;min-height:44px" id="btnPromoNext">推进到下一步：${PROMO_STEPS[f.step]||''}</button>
        <p class="sm dim" style="margin:6px 0 0">每一步都可能因推荐竞争、审查、纪检意见、集体讨论或公示举报中止；出现问题线索将冻结流程。不得一键提拔。</p>
      </div>` : '';
    return `<div class="card">
      <div class="ch"><span class="ic orange">考</span><h3>考核与晋升资格</h3>
        <span class="tail">${cur.name}${p.sidelined?' · 虚职':''} · ${tenureText()}</span></div>
      <div class="kv"><span>年度考核</span><span>${(p.evalYears||[]).length ? (p.evalYears[p.evalYears.length-1].y + '年度 · ' + p.evalYears[p.evalYears.length-1].grade) : '尚无记录'} · 下次 ${G.year + 1}年1月</span></div>
      ${window.__retain ? __retain.cardHtml() : ''}
      <div class="kv"><span>平时考核</span><span>绩效 ${Math.max(0,Math.min(100,p.perf||0)).toFixed(1)} · 考察 ${Math.max(0,Math.min(100,p.examPts||0)).toFixed(1)}（百分制封顶，办件质量与履职记录累积）</span></div>
      <div class="kv"><span>晋升资格</span><span>八项条件与职数空缺单独核（见下），考核不等于自动升降</span></div>
      <div class="kv"><span>直接领导推荐倾向</span><span>${c.mi.leader.name} 好感 ${c.mi.leader.favor} · ${window.__leaderTendency ? __leaderTendency(c.mi.leader.favor) : c.mi.rel}</span></div>
      <p class="sm dim" style="margin:4px 0 0">领导好感影响推荐倾向与升职希望：好感越高越倾向推荐，好感低于40升职希望低、政绩优秀也可能明升暗降。好感靠汇报协作增进，送礼也能涨但风险线索大增。</p>
      <div class="kv"><span>政绩分（工作实绩输入）</span><span><b style="font-size:20px;color:${c.mi.score>=68?'var(--success)':c.mi.score>=50?'var(--warning)':'var(--danger)'}">${c.mi.score}</b> / 100 · ${c.mi.band}</span></div>
      ${c.mi.parts.map(x=>`<div class="kv" style="padding:2px 0"><span class="sm dim">${x[0]} ${x[1]}</span><span class="sm">${x[2].toFixed(1)} / ${x[3]}</span></div>`).join('')}
      <h4 style="margin:12px 0 6px;font-size:15px">提拔八项条件（${c.allOk?'已全部具备':'尚缺：'+c.missing.join('、')}）</h4>
      ${c.items.map(x=>`<div class="kv" style="padding:3px 0;align-items:flex-start">
        <span style="color:${x[1]?'var(--success)':'var(--danger)'};font-weight:400;flex:none">${x[1]?'✓':'✕'} ${x[0]}</span>
        <span class="sm" style="text-align:right">${x[2]}</span></div>`).join('')}
      <p class="sm dim" style="margin:8px 0 0">任务全部完成只形成履职记录和绩效，不显示“做完即可提拔”。没有职数空缺时，即使政绩优秀也不能启动任职流程。平调、降职、职级晋升并转任属组织调整，按程序通知式办理并附六项解读；提拔必须有职数空缺并走完整流程，不因任职满若干月自动升降。</p>
      ${window.CONC ? CONC.promoExtraHtml(G) : ''}
      ${window.VAC ? VAC.promoNoteHtml(G) : ''}
      ${flowHtml}
      ${!f ? `<button class="btn ${c.allOk?'primary':''}" style="width:100%;margin-top:10px;min-height:44px" id="btnPromote" ${c.allOk?'':'disabled'}>
        ${!c.vac ? '无职数空缺，不能启动任职流程' : c.allOk ? '进入任职流程（民主推荐）→' : '尚缺条件：'+c.missing.join('、')}</button>` : ''}
    </div>`;
  }

  function tryPromote() { advancePromo(); }


  /* ================= 晋升系统 ================= */
  function promotable(lv) {
    if (lv >= RANK.LEVELS.length - 1) return null;
    return RANK.LEVELS[lv + 1];
  }

  function addLog(t) {
    const p = G && G.player; if (!p) return;
    p.history.push(G.year + '年' + G.month + '月 · ' + t);
    if (p.history.length > 200) p.history.shift();
  }


  /* ================= 留任核心版: 考核称职不再必然平调 =================
     年度考核/任期节点触发组织谈话三选一: 争取晋升(资格+真实空缺)/服从交流平调/
     申请留任。留任是组织审批: 显示倾向(倾向同意/需研究/倾向交流)+逐条理由,
     不显示精确概率; 否决给理由+交流去向1-3个。硬限制: 同一领导职务连任<=2届;
     组织/纪检/财政/公安主要负责人满5年原则交流(批准极低须特殊理由);
     同一岗位超5年廉政与圈子固化风险逐年累积进数值理由日志。
     基本称职以下/处分影响期/问责降职冷却/虚职不可申请。科员等非领导岗位
     简化为继续现岗位,不触发强制交流。批准: 继续担任决定宣读动画(任免大会变体)+
     任免通知类型继续担任+履历续记届次+任现职不清零+晋升考察延后>=12月+
     熟悉度/团队信任收益+组织印象求稳代价。直接领导可独立更换(B27重算不变)。 */
  function retainAbs() { return G.year * 12 + G.month; }
  function retainTitle() { const pos = G.player.position || {}; return pos.title || pos.rankTitle || ''; }
  function retainFull() {
    const p = G.player, pos = p.position || {};
    try { if (window.formatPostName) { const f = formatPostName(p); if (f) return f; } } catch (e) {}
    return (pos.org || '') + retainTitle();
  }
  function retainIsLeader() {
    const p = G.player;
    if ((p.level || 0) < 1) return false;
    return !/调研员|巡视员|主任科员|科员|专员|参事|顾问/.test(retainTitle());
  }
  function retainKeyPost() {
    const pos = G.player.position || {}, s = (pos.org || '') + retainTitle();
    if (/副/.test(retainTitle())) return false;
    return /(组织部部长|组织部长|纪委书记|监委主任|财政局局长|财政厅厅长|公安局局长|公安厅厅长)/.test(s) ||
      ((/组织部|纪委|监委|财政|公安/.test(pos.org || '')) && /(部长|书记|局长|厅长|主任)$/.test(retainTitle()));
  }
  function retainEnsure() {
    const p = G.player, pos = p.position || {};
    const sig = [pos.province, pos.city, pos.county, pos.org, pos.sec, pos.title, p.level].join('|');
    if (p.postTermNo == null) { /* 旧档迁移: 届次默认第1届,不伪造历史 */
      p.postTermNo = 1; p.postTermSig = sig;
      p.postTermStartAbs = p.postStartAbs || (retainAbs() - (p.tenureInLevel || 0));
    } else if (p.postTermSig && p.postTermSig !== sig && !p.__retainContinuing) {
      p.postTermNo = 1; p.postTermSig = sig; p.postTermStartAbs = retainAbs();
      p.orgImpressionStable = false;
    }
    /* 同一岗位超5年: 廉政与圈子固化风险逐年累积,进数值理由日志 */
    const tenure = p.tenureInLevel || 0;
    if (tenure > 60 && p.retainRiskYear !== G.year) {
      p.retainRiskYear = G.year;
      const yrs = Math.floor((tenure - 60) / 12) + 1;
      p.riskLog = p.riskLog || [];
      p.riskLog.unshift({ kind: 'retain', note: '同一岗位任职超5年（第' + yrs + '年累积）：廉政与圈子固化风险上升，组织将重点评估交流必要性',
        v: 2, date: G.year + '/' + G.month });
      G.changeLog = G.changeLog || [];
      G.changeLog.unshift({ date: G.year + '年' + G.month + '月', kind: '廉政风险', delta: 2,
        reason: '同一岗位超5年第' + yrs + '年累积：廉政与圈子固化风险+2（留任代价，交流可解除累积）' });
      G.changeLog = G.changeLog.slice(0, 80);
    }
    return p;
  }
  function retainAssess() {
    const p = retainEnsure(), mi = meritInfo(), abs = retainAbs();
    const leader = retainIsLeader(), key = retainKeyPost();
    const tenure = p.tenureInLevel || 0, termNo = p.postTermNo || 1;
    const hard = [], reasons = [];
    let score = 50;
    const add = (v, txt) => { score += v; reasons.push({ v: v, txt: txt }); };
    if (mi.band === '优秀') add(22, '年度考核优秀，组织认可度高');
    else if (mi.band === '称职') add(14, '年度考核称职，履职达标，组织倾向保持工作连续性');
    else hard.push('考核' + mi.band + '（基本称职以下不可申请留任，须整改或调整）');
    if (p.sidelined) hard.push('现任虚职（职级晋升转任），应先调回实职，不适用留任');
    if (p.sanctionUntil && abs < p.sanctionUntil) hard.push('处分影响期内不可申请留任，提拔晋升同步冻结');
    if (p.clueFreezeUntil && abs < p.clueFreezeUntil) hard.push('有未结问题线索，任职冻结期间不可申请留任');
    if (p.demoteCooldownUntil && abs < p.demoteCooldownUntil) hard.push('问责/考核降职冷却期内不可申请留任');
    if (leader && termNo >= 2 && tenure >= 96) hard.push('同一领导职务已连任两届（任职满8年），达到连任上限，须交流或转任');
    const favor = mi.leader.favor;
    if (favor >= 65) add(14, '直接领导' + mi.leader.name + '评价融洽（好感' + favor + '），倾向支持留任');
    else if (favor >= 40) add(10, '直接领导' + mi.leader.name + '评价正常（好感' + favor + '），协作无障碍');
    else add(-10, '直接领导' + mi.leader.name + '关系紧张（好感' + favor + '）：组织倾向交流换环境，政绩优秀且好感低于35才可能明升暗降，谈话中明示不暗箱');
    if (!leader) add(10, '非领导岗位继续现岗位，不触发强制交流');
    else if (tenure < 36) add(6, '任现职' + tenure + '个月，工作刚打开局面，频繁调整不利于连续性');
    else if (tenure < 60) add(0, '任现职' + tenure + '个月，处于一届任期内');
    else add(key ? -18 : -12, '任现职已' + tenure + '个月（超5年）：廉政与圈子固化风险逐年累积，组织倾向交流');
    if (key && tenure >= 60) add(-38, '组织/纪检/财政/公安主要负责人满5年原则交流：留任批准极低，须有重大工作连续性等特殊理由并经上级批准');
    else if (key) add(-4, '关键岗位（组织/纪检/财政/公安主要负责人），满5年原则交流，本届留任后下届基本须交流');
    const projects = (G.buildProjects || []).filter(x => x && !/竣工|验收完成|已完工/.test(x.status || '')).length;
    const cases = Object.values(G.caseBox || {}).reduce((a, x) => a + (Number(x) || 0), 0);
    if (projects > 0 || cases >= 5) add(8, '在建项目' + projects + '个、未结办件约' + cases + '件，留任可保项目与案件不断档（特殊理由）');
    else add(0, '无重大在建项目/未结案件连续性需求，交流断档成本低');
    const ageLine = 40 + (p.level || 0) * 3, dist = ageLine - (p.age || 30);
    if (dist >= 8) add(4, '年龄距提拔参考线尚有余地，留任一届不耽误梯队');
    else if (dist >= 0) add(-4, '年龄接近提拔参考线，留任将压缩后续晋升窗口，组织会权衡梯队');
    else add(-10, '年龄已过提拔参考线，组织倾向交流或转任二线为年轻干部腾位置');
    if (mi.risk >= 40) add(-20, '廉政风险' + mi.risk + '偏高，留任不予考虑，先整改');
    else if (mi.risk >= 25) add(-8, '廉政风险' + mi.risk + '，留任须加强监督');
    else add(6, '廉政风险低（' + mi.risk + '），无影响任职的问题线索');
    if (p.orgImpressionStable) add(-8, '上次已留任，组织印象偏求稳，本届交流概率明显上升');
    const tendency = hard.length ? '不可申请' : score >= 62 ? '倾向同意' : score >= 45 ? '需研究' : '倾向交流';
    return { eligible: !hard.length, hard: hard, score: score, tendency: tendency,
      reasons: reasons, leader: leader, key: key, tenure: tenure, termNo: termNo, mi: mi };
  }
  function retainExchange(ctxNote) {
    const p = G.player, mi = meritInfo();
    window.__transferCtx = { type: '平调', score: mi.score, band: mi.band, rel: mi.rel,
      favor: mi.leader.favor, leaderName: mi.leader.name,
      fromTitle: retainTitle(), note: ctxNote || '服从组织安排同级交流轮岗，分管重新调整。' };
    openJobPicker(p.level || 0);
  }
  function retainNpcRotation() {
    /* NPC换届同步: 班子部分留任/交流/提拔/退二线,同personId记账;
       实际空缺/继任仍走VAC队列与NPC人事事件池,不另造第二套人事引擎 */
    try {
      const x = window.ORGX2 && ORGX2.build(G);
      const seats = [];
      if (x) x.cols.forEach(c => (c.seats || []).forEach(s => {
        if (s && s.personId && s.personId !== 'player' && !s.vacant && s.name) seats.push(s);
      }));
      const seen = {}, uniq = seats.filter(s => !seen[s.personId] && (seen[s.personId] = 1));
      if (!uniq.length) return null;
      const outs = ['留任', '交流', '提拔', '退二线'];
      const items = uniq.slice(0, 4).map((s, i) => ({ personId: s.personId, name: s.name,
        post: s.title || '', outcome: outs[(i + (G.seed || 0) + G.year) % 4] }));
      G.npcRotationLog = G.npcRotationLog || [];
      G.npcRotationLog.unshift({ date: G.year + '年' + G.month + '月', items: items });
      G.npcRotationLog = G.npcRotationLog.slice(0, 20);
      addNews('班子换届调整：' + items.map(i => i.name + '（' + i.post + '）' + i.outcome).join('；') +
        '。交流/提拔/退二线出缺按程序补位，组织架构与政府网站同步更新。');
      return items;
    } catch (e) { return null; }
  }
  function retainApprove(a) {
    const p = G.player, abs = retainAbs(), full = retainFull();
    p.__retainContinuing = true;
    if (a.leader) p.postTermNo = (p.postTermNo || 1) + 1;
    p.retainCount = (p.retainCount || 0) + 1;
    p.retainDeferPromoUntil = abs + 12;
    p.familiarityBonus = Math.min(18, (p.familiarityBonus || 0) + 6);
    p.teamTrustBonus = (p.teamTrustBonus || 0) + 5;
    p.orgImpressionStable = true;
    p.transferDeferUntil = abs + 24; /* 留任后24个月再议去向, 不每年谈话逼交流 */
    const termNo = p.postTermNo || 1;
    p.history.push(G.year + '年' + G.month + '月 · 继续担任' + full +
      (a.leader ? '（第' + termNo + '届）' : '（继续现岗位）') +
      '：考核' + a.mi.band + '，经组织谈话与审批留任；任现职时长累计不清零，下一次晋升考察至少延后12个月');
    if (window.NOTICES) NOTICES.add(G, { who: 'me', group: 'mine', personId: 'player', name: p.name,
      type: '继续担任', fromPost: full, toPost: full,
      reason: '年度考核' + a.mi.band + '，经组织谈话与审批继续担任' + (a.leader ? '（第' + termNo + '届）' : ''),
      fromLevel: p.level || 0, toLevel: p.level || 0 });
    addNews('任免：' + p.name + '继续担任' + full + (a.leader ? '（第' + termNo + '届）' : '') +
      '，在建项目与未结案件连续推进。');
    G.changeLog = G.changeLog || [];
    G.changeLog.unshift({ date: G.year + '年' + G.month + '月', kind: '留任', delta: p.familiarityBonus,
      reason: '留任收益：辖区熟悉度+' + p.familiarityBonus + '、团队信任+' + p.teamTrustBonus +
        '、项目案件不断档；代价：晋升考察延后12个月、组织印象求稳下届交流概率上升' });
    retainNpcRotation();
    save(); renderGame();
    if (window.CAREER && CAREER.show) CAREER.show({ mode: '继续担任', ctxType: '继续担任',
      fromTitle: full, toTitle: full, fromUnit: (p.position || {}).org || '',
      toUnit: (p.position || {}).org || '', fromLevel: p.level || 0, toLevel: p.level || 0,
      termNo: a.leader ? termNo : null, score: a.mi.score, band: a.mi.band,
      basis: '年度考核' + a.mi.band + '（政绩' + a.mi.score + '分），经组织谈话与审批，继续担任现职' +
        (a.leader ? '（第' + termNo + '届）' : '') + '；下一次晋升考察至少延后12个月' });
    p.__retainContinuing = false;
    return { approved: true, termNo: termNo };
  }
  function retainDeny(a, why) {
    const p = G.player;
    let dests = [];
    try { dests = (jobEligible(p.level || 0).jobs || []).slice(0, 3); } catch (e) {}
    const neg = a.reasons.filter(r => r.v < 0).map(r => r.txt);
    modal('组织审批结果 · 留任未批准',
      '<p style="line-height:1.9">组织认真研究了你的留任申请，<b>未予批准</b>。' + (why || '') + '</p>' +
      '<p class="sm" style="line-height:1.9"><b>否决理由：</b><br>' +
      (a.hard.concat(neg).map(x => '· ' + x).join('<br>') || '· 综合评估后认为交流更利于干部成长与岗位监督') + '</p>' +
      '<p class="sm" style="line-height:1.9"><b>交流去向（组织提出' + (dests.length || '1-3') + '个，均为真实出缺）：</b><br>' +
      (dests.length ? dests.map(j => '· ' + (j.unit || '') + '「' + (j.t || j.title) + '」（' + (j.__vacReason || '职数出缺') + '）').join('<br>')
        : '· 暂无同级出缺去向，先在本岗整改积累，3个月后组织再议') + '</p>' +
      '<p class="sm dim" style="line-height:1.8">留任是组织审批，不是个人一键拒绝交流；服从交流不影响考核评价，补多岗位经历对后续晋升有利。</p>',
      [{ n: '服从交流安排', c: 'primary', fn: () => retainExchange('申请留任未批准，服从组织交流安排。') },
       { n: '接受决定，暂缓再议', fn: () => { p.transferDeferUntil = retainAbs() + 3; toast('接受组织决定，3个月后再议去向'); save(); renderGame(); } }]);
    return { approved: false, dests: dests.map(j => (j.unit || '') + (j.t || j.title)) };
  }
  function retainApply() {
    const a = retainAssess();
    if (!a.eligible) return retainDeny(a, '存在硬性限制：');
    const threshold = (a.key && a.tenure >= 60) ? 78 : 58;
    if (a.score >= threshold) return retainApprove(a);
    if (a.score >= 48 && threshold === 58) {
      const roll = Math.abs(((G.seed || 0) * 31 + retainAbs() * 17 + a.termNo * 13) % 100);
      if (roll < 50) return retainApprove(a);
      return retainDeny(a, '组织倾向需研究，综合比较后本轮安排交流。');
    }
    return retainDeny(a, a.key && a.tenure >= 60
      ? '关键岗位满5年原则交流，特殊理由不足以突破。' : '组织倾向交流。');
  }

  /* SELFREC1227 署名自荐(《党政领导干部选拔任用工作条例》):
     个人可向党组织负责地写出推荐材料并署名推荐人选(含自己);
     组织谈话可表达意愿,追求组织意图与个人意愿统一,但不构成个人选择权。
     游戏: 谈话时从空缺列表选1个意向岗+写自荐材料署名递交,组织按政绩/
     直接领导好感/专业匹配综合研究决定采纳与否并逐条给理由;采纳则该岗
     作为本轮空缺优先进入任职流程,不采纳按组织原安排,自荐不保证结果。 */
  function selfRecCandidates() {
    const p = G.player, lv = (p.level || 0) + 1;
    let jobs = [];
    try { /* 空缺意向列表不受任职年限拦截: 直接从岗位池取下一职级出缺候选,资格在任职流程再核 */
      const major = p.major || (p.profile && p.profile.major) || '';
      const hasLegal = /法学|法律/.test(major) || /法院|检察/.test((p.position || {}).org || '');
      jobs = (window.buildJobPool ? buildJobPool(G, lv) : [])
        .map(j => window.POSTSYS ? POSTSYS.annotateJob(G, j) : j).filter(Boolean)
        .filter(j => !/法院|检察院/.test(j.t || j.title || '') || hasLegal);
      const cur = window.POSTSYS ? POSTSYS.classify(G) : { line: 'local' };
      jobs.sort((a, b) => ((b.line === cur.line) - (a.line === cur.line)));
    } catch (e) {}
    const vac = (G.vacancy && G.vacancy.level === lv) ? G.vacancy : null;
    if (vac && vac.job && !jobs.some(j => (j.t || j.title) === (vac.job.title || vac.job.t) && j.unit === vac.job.unit))
      jobs.unshift(window.POSTSYS ? POSTSYS.annotateJob(G, Object.assign({}, vac.job, { t: vac.job.title || vac.job.t })) : vac.job);
    const seen = new Set();
    jobs = jobs.filter(j => { const k = (j.t || j.title) + '|' + j.unit;
      if (seen.has(k)) return false; seen.add(k); return true; });
    /* SELFREC1227B 多给职位: 5-8个空缺意向,优先不同机构/条线各取1个再补齐 */
    const picked = [], usedLine = new Set(), usedUnit = new Set();
    for (const j of jobs) { if (picked.length >= 8) break;
      if (!usedLine.has(j.line) && !usedUnit.has(j.unit)) { picked.push(j); usedLine.add(j.line); usedUnit.add(j.unit); } }
    for (const j of jobs) { if (picked.length >= 8) break; if (!picked.includes(j)) picked.push(j); }
    return picked;
  }
  function selfRecEvaluate(job) {
    const p = G.player, mi = meritInfo();
    const cur = window.POSTSYS ? POSTSYS.classify(G) : { line: 'local' };
    const major = p.major || (p.profile && p.profile.major) || '';
    let match = 0.3, matchTxt = '跨业务线，专业匹配较弱，须多岗位历练依据';
    if (job.line && job.line === cur.line) { match = 1; matchTxt = '与现任业务线一致，专业与经历匹配'; }
    else if (job.line === 'local') { match = 0.6; matchTxt = '地方综合岗位，经历可迁移、匹配中等'; }
    if (major && (job.unit + (job.t || job.title)).includes(major.slice(0, 2))) {
      match = Math.min(1, match + 0.2); matchTxt += '；所学专业与岗位相关';
    }
    const favor = mi.leader.favor;
    const score = Math.round(mi.score * 0.5 + favor * 0.3 + match * 20);
    const reasons = [
      '政绩 ' + mi.score + ' 分（' + mi.band + '）' + (mi.score >= 68 ? '，实绩突出' : mi.score >= 60 ? '，达到考察范围' : '，尚未达到优秀线'),
      '直接领导' + mi.leader.name + '好感 ' + favor + '（' + mi.rel + '）' + (favor >= 65 ? '，推荐倾向强' : favor >= 40 ? '，评价正常' : '，协作关系紧张，推荐意愿弱'),
      '专业匹配：' + matchTxt,
      '空缺核实：意向岗' + (job.unit || '') + '「' + (job.t || job.title) + '」为本轮出缺/拟出缺职数，组织已核职数与回避',
    ];
    return { score: score, adopt: score >= 62, reasons: reasons, mi: mi, match: match };
  }
  function selfRecSubmit(job, material) {
    const p = G.player, lv = (p.level || 0) + 1;
    const ev = selfRecEvaluate(job);
    const rec = { date: G.year + '年' + G.month + '月', name: p.name,
      job: (job.unit || '') + '「' + (job.t || job.title) + '」',
      material: String(material || '').slice(0, 200), adopt: ev.adopt, score: ev.score };
    G.selfRecLog = G.selfRecLog || []; G.selfRecLog.unshift(rec);
    G.selfRecLog = G.selfRecLog.slice(0, 20);
    p.history.push(rec.date + ' · 向党组织递交署名自荐材料，意向' + rec.job +
      '，组织研究后' + (ev.adopt ? '采纳意向' : '未采纳，按组织安排'));
    if (ev.adopt) {
      if (!G.vacancy || G.vacancy.level !== lv) makeVacancy(false);
      if (G.vacancy) { G.vacancy.job = Object.assign({}, job, { title: job.title || job.t });
        G.vacancy.reason = '组织采纳署名自荐意向，空缺职数已核实'; }
      addNews('组织谈话：' + p.name + '递交署名自荐材料意向' + rec.job +
        '，组织综合政绩、领导评价与专业匹配研究后采纳，该岗作为本轮空缺优先进入任职流程（仍须完整程序，不保证当选）。');
    } else {
      addNews('组织谈话：' + p.name + '递交署名自荐材料意向' + rec.job +
        '，组织综合研究后未采纳，按组织原安排推进；自荐是表达意愿，不构成个人选择权。');
    }
    save();
    const vac = G.vacancy && G.vacancy.level === lv ? G.vacancy : null;
    modal('组织研究结果 · 署名自荐' + (ev.adopt ? '采纳' : '未采纳'),
      '<p style="line-height:1.9">你署名递交的自荐材料意向<b>' + rec.job + '</b>' +
      (rec.material ? '（自荐要点：' + rec.material + '）' : '') +
      '，组织已认真研究。<b>' + (ev.adopt ? '采纳你的意向' : '本轮未采纳') + '</b>。</p>' +
      '<p class="sm" style="line-height:1.9"><b>逐条理由：</b><br>' +
      ev.reasons.map(r => '· ' + r).join('<br>') + '</p>' +
      '<p class="sm dim" style="line-height:1.8">' + (ev.adopt
        ? '采纳意向不等于直接任命：仍须民主推荐、考察、集体讨论、公示等完整程序，差额竞争照常。'
        : '未采纳不影响考核评价。组织意图与个人意愿尽量统一，但岗位安排以工作需要和班子结构为准，服从组织安排。') + '</p>',
      [{ n: vac ? (ev.adopt ? '按意向岗进入任职流程' : '服从组织安排进入任职流程') : '知道了',
         c: 'primary', fn: () => { if (vac) { if (window.__navState) __navState.setPage('task');
           save(); advancePromo(); } else renderGame(); } },
       { n: '暂缓研究', fn: () => { toast('组织暂缓研究，3个月后再谈'); save(); renderGame(); } }]);
    return rec;
  }
  function selfRecHtml() {
    const jobs = selfRecCandidates();
    window.__selfRecJobs = jobs; window.__selfRecIdx = '0'; window.__selfRecMaterial = '';
    if (!jobs.length) return '<p class="sm" style="line-height:1.9"><b>署名自荐：</b>本轮暂无下一职级空缺岗位可表达意向，等出缺后谈话时可递交自荐材料。</p>';
    return '<div style="border:1px solid var(--border);border-radius:12px;padding:10px 12px;margin-top:8px">' +
      '<p class="sm" style="line-height:1.9;margin:0"><b>署名自荐（可选）：</b>按《党政领导干部选拔任用工作条例》，个人可向党组织负责地写出推荐材料并署名（包括推荐自己）；谈话中也可坦诚说明职业规划与专业特长。组织尽量追求组织意图与个人意愿统一，但<b>不构成个人选择权</b>，采纳与否由组织按政绩、领导评价、专业匹配综合研究决定。</p>' +
      '<select id="selfRecJob" onchange="window.__selfRecIdx=this.value" style="width:100%;min-height:44px;margin-top:8px;border:1px solid var(--border);border-radius:10px;padding:6px 9px;font:inherit;background:#fff">' +
      jobs.map((j, i) => { const ev = selfRecEvaluate(j);
        return '<option value="' + i + '">意向：' + (j.unit || '') + '「' + (j.t || j.title) + '」· ' +
        RANK.byIndex((G.player.level || 0) + 1).name + ' · 空缺 · 匹配度' + Math.round(ev.match * 100) + '%</option>'; }).join('') +
      '</select>' +
      '<textarea id="selfRecMaterial" oninput="window.__selfRecMaterial=this.value" maxlength="200" placeholder="自荐材料要点（可选）：专业特长、相关经历、职业规划……" style="width:100%;min-height:56px;margin-top:8px;border:1px solid var(--border);border-radius:10px;padding:8px 9px;font:inherit;box-sizing:border-box"></textarea>' +
      '<p class="sm dim" style="margin:6px 0 0">署名：' + G.player.name + ' · 递交后组织逐条反馈采纳理由；不递交则按三选一正常推进。</p></div>';
  }
  window.__selfRec = { candidates: selfRecCandidates, evaluate: selfRecEvaluate,
    submit: selfRecSubmit, html: selfRecHtml };

  function openRetainTalk(mi, kind) {
    const p = retainEnsure(), a = retainAssess(), abs = retainAbs();
    p.transferDeferUntil = abs + 3; /* 关窗不每月重复弹,3个月后再议 */
    const c = kind === 'up' ? promoConditions() : null;
    const promoTxt = kind === 'up'
      ? (c.allOk ? '八项条件已具备且有真实职数空缺，可进入任职流程（推荐→考察→公示→宣誓），不保证当选。'
                 : '尚缺条件：' + c.missing.join('、') + '，补齐并等职数空缺后才能启动；本轮可先交流或申请留任积累。')
      : '本轮考核称职，未进入提拔考察范围；政绩优秀、资格齐备且有真实空缺时才启动晋升流程。';
    const retainTxt = a.eligible
      ? '组织倾向：<b>' + a.tendency + '</b>。批准后继续担任' + (a.leader ? '进入第' + (a.termNo + 1) + '届' : '现岗位') +
        '，熟悉度与团队信任延续、项目案件不断档；代价是下一次晋升考察至少延后12个月、组织印象求稳。'
      : '不可申请：' + a.hard.join('；');
    const body =
      '<p style="line-height:1.9">组织部门与你谈话：年度考核<b>' + mi.band + '</b>（政绩' + mi.score +
      '分），任现职' + a.tenure + '个月' + (a.leader ? '、现为第' + a.termNo + '届' : '（非领导岗位）') +
      '，直接领导' + mi.leader.name + '关系' + mi.rel + '。考核称职<b>不再必然平调</b>，请表明意向，组织综合研究决定。</p>' +
      '<p class="sm" style="line-height:1.9"><b>组织评估逐条理由</b>（倾向：' + a.tendency + '，不显示精确概率）：<br>' +
      a.reasons.map(r => (r.v > 0 ? '＋ ' : r.v < 0 ? '－ ' : '· ') + r.txt).join('<br>') + '</p>' +
      '<p class="sm" style="line-height:1.9"><b>三选一：</b><br>① 争取晋升：' + promoTxt +
      '<br>② 服从交流平调：同级交流轮岗，组织提出5-8个真实出缺去向，补多岗位经历。' +
      '<br>③ ' + (a.leader ? '申请留任' : '继续现岗位') + '：' + retainTxt + '</p>' + (kind === 'up' ? selfRecHtml() : '');
    const btns = [];
    if (kind === 'up' && c.allOk) btns.push({ n: '争取晋升（进任职流程）', c: 'primary', fn: () => {
      if (!G.vacancy || G.vacancy.level !== (p.level || 0) + 1) makeVacancy(false);
      p.transferDeferUntil = abs + 6;
      addNews('考核政绩' + mi.band + '，进入提拔考察范围，八项条件已具备且有职数空缺，已直接启动任职流程。');
      if (window.__navState) __navState.setPage('task'); /* P1FIX1227 直达 */
      save(); advancePromo();
      setTimeout(() => { const b = document.getElementById('btnPromoNext') || document.getElementById('btnPromote');
        if (b) b.scrollIntoView({ block: 'center' }); }, 80);
    } });
    btns.push({ n: '服从交流平调', fn: () => retainExchange() });
    if (a.eligible) btns.push({ n: a.leader ? '申请留任（组织审批）' : '继续现岗位', c: kind === 'up' && c.allOk ? '' : 'primary',
      fn: () => retainApply() });
    if (kind === 'up' && window.__selfRecJobs && __selfRecJobs.length)
      btns.push({ n: '递交署名自荐材料', fn: () => {
        const j = __selfRecJobs[Number(window.__selfRecIdx || 0)] || __selfRecJobs[0];
        selfRecSubmit(j, window.__selfRecMaterial || '');
      } });
    btns.push({ n: '暂缓研究', fn: () => { toast('组织暂缓研究，3个月后再谈'); save(); renderGame(); } });
    modal('组织谈话 · 考核与去向', body, btns);
    save();
    return a;
  }
  function openSidelineTalk(ctx, target) {
    const p = G.player;
    modal('组织谈话 · 职级晋升并转任',
      '<p style="line-height:1.9">组织部门与你谈话，明示如下：本轮考核政绩<b>' + ctx.band + '</b>（' + ctx.score +
      '分）达到优秀，但与直接领导' + ctx.leaderName + '协作关系紧张（好感' + ctx.favor +
      '）。组织研究决定：<b>职级晋升一级并转任</b>——级别与待遇提高，当前直接管理事项减少，先到人大/政协等岗位承担调研咨询与专项督导。</p>' +
      '<p class="sm" style="line-height:1.9">这不是处分，也不进处分记录。虚职期间政绩称职以上，下次考核可申请调回实职；期间也可申请交流到其他实职岗位。留任现职本轮不予考虑：班子协作问题须先通过调整解决。</p>',
      [{ n: '接受组织安排', c: 'primary', fn: () => {
          window.__transferCtx = ctx; takeJob(virtualJob(target), true);
        } },
       { n: '申请交流实职', fn: () => retainExchange('政绩优秀但与直接领导关系紧张，申请交流到同级实职岗位。') }]);
  }
  window.__retain = { ensure: retainEnsure, assess: retainAssess, apply: retainApply,
    talk: openRetainTalk, isLeader: retainIsLeader, keyPost: retainKeyPost,
    cardHtml: function () {
      const p = retainEnsure(), a = { leader: retainIsLeader(), key: retainKeyPost() };
      const defer = p.retainDeferPromoUntil && retainAbs() < p.retainDeferPromoUntil
        ? ' · 留任后晋升考察延后至' + Math.floor((p.retainDeferPromoUntil - 1) / 12) + '年' +
          (((p.retainDeferPromoUntil - 1) % 12) + 1) + '月后' : '';
      return '<div class="kv"><span>任期届次</span><span>' +
        (a.leader ? '第' + (p.postTermNo || 1) + '届（同一领导职务连任≤2届' +
          (a.key ? '；关键岗位满5年原则交流' : '') + '）' : '非领导岗位，继续现岗位不触发强制交流') +
        (p.familiarityBonus ? ' · 熟悉度+' + p.familiarityBonus : '') + defer + '</span></div>';
    } };

  function checkPromotion(g, force) {
    repairTenure(g);
    const p = g.player;
    if (p.level == null) p.level = 0;
    const lv = p.level, cur = RANK.byIndex(lv);
    if (p.sidelined ? (p.virtualMonths || 0) < 12
        : (p.tenureInLevel || 0) < termNeed(lv)) return false;
    const absMonth = g.year * 12 + g.month;
    if (!force && p.transferDeferUntil && absMonth < p.transferDeferUntil) return false;
    if (window.RISK && RISK.get(g) >= 70) return false; /* 纪律程序优先 */
    const mi = meritInfo();
    const fromTitle = (p.position && (p.position.title || p.position.rankTitle)) || cur.title;
    const ctx = { score: mi.score, band: mi.band, rel: mi.rel, favor: mi.leader.favor,
                  leaderName: mi.leader.name, fromTitle, note: '' };
    if (mi.outcome === 'sideline') {
      ctx.type = '明升暗降';
      ctx.note = '政绩过硬压不住，职级给你升一级，但实职先让出来。虚职期间政绩称职以上，下次考核可调回实职。';
      const target = Math.min(9, lv + 1);
      p.transferDeferUntil = absMonth + 3;
      openSidelineTalk(ctx, target);
      return { type: '组织谈话·明升暗降明示', level: lv };
    }
    if (mi.outcome === 'up' && lv < 9 && !p.sidelined) {
      /* 政绩优秀进组织谈话三选一: 争取晋升(八项+空缺才启动流程)/交流/留任 */
      openRetainTalk(mi, 'up');
      return { type: '组织谈话·三选一', level: lv };
    }
    if (mi.outcome === 'up' && lv < 9 && p.sidelined) {
      ctx.type = '调回实职';
      ctx.note = '虚职期间政绩优秀，组织调整调回实职（组织调整通知式，非提拔流程）。';
      window.__transferCtx = ctx;
      openJobPicker(lv);
      return { type: ctx.type, level: lv };
    }
    if (mi.outcome === 'down' && lv > 0 && !(p.demoteCooldownUntil && absMonth < p.demoteCooldownUntil)) {
      ctx.type = '降职';
      ctx.note = '政绩考核' + mi.band + '，经组织研究降职一级使用。降后12个月内不再降职，给你整改机会。';
      p.demoteCooldownUntil = absMonth + 12;
      window.__transferCtx = ctx;
      openJobPicker(lv - 1);
      return { type: ctx.type, level: lv - 1 };
    }
    /* 称职不再必然平调: 进组织谈话三选一(争取晋升/服从交流/申请留任) */
    if (mi.outcome === 'flat' && !p.sidelined) {
      openRetainTalk(mi, 'flat');
      return { type: '组织谈话·三选一', level: lv };
    }
    /* 平调回实职 / 科员下限留任观察 / 降职冷却期内 / 已到顶 */
    ctx.type = p.sidelined && mi.score >= 45 ? '平调回实职' : '平调';
    ctx.note = mi.outcome === 'down'
      ? (lv <= 0 ? '政绩考核' + mi.band + '，但已是科员下限，留任观察、换岗整改。' : '政绩仍不理想，但降职冷却期内先平调整改，不重复降。')
      : (p.sidelined ? '虚职期间政绩称职，调回同级实职。' : '组织安排同级交流轮岗，分管重新调整。');
    window.__transferCtx = ctx;
    openJobPicker(lv);
    return { type: ctx.type, level: lv };
  }
  window.__checkPromotion = checkPromotion;
  window.__advanceWeek = nextWeek;

  /* ================= 公车号牌：普通民用随机号 =================
     所有公务车按登记地随机生成普通民用号牌（新能源按绿牌规则），
     不与职务绑定：升职不换小号、不出连号靓号、同单位不按职务排序。
     职位差异体现在保障等级/调度响应/可用率，不在号牌数字。
     仅「架空设置」开启后新核发车辆才可能出现靓号（默认关）。 */
  function plateHead() {
    const pos = G.player.position || {}; const prov0 = pos.province || G.player.hometownProv || '北京市';
    let short = CAR.PLATE_SHORT[prov0];
    if (!short && prov0) {
      const key = Object.keys(CAR.PLATE_SHORT).find(k =>
        k.startsWith(prov0) || prov0.startsWith(k.replace(/(省|市|自治区|壮族|回族|维吾尔).*$/, '')));
      short = key ? CAR.PLATE_SHORT[key] : '京';
    }
    return (short || '京') + (CAR.plateLetter(prov0, pos.city) || 'A');
  }
  const PLATE_SAMPLES = ['K7M29','P3X81','M5T47','X9K62','T2R85','R6W13','W4Y70','Y8U36','U1E54','E7Q92','Q5A28','A3S67','S9D41','D6F75','F2G89','G8H24','H5J63','J7K18','K4L52'];
  function previewPlate(mi) { return plateHead() + PLATE_SAMPLES[mi % PLATE_SAMPLES.length]; }
  function validPlate(pl) { return /^[\u4e00-\u9fa5][A-Z]([A-Z0-9]{5}|[DF][0-9]{5})$/.test(pl || ''); }
  function isOldSeqPlate(pl) {
    return !validPlate(pl) || /公务/.test(pl || '') || /^[\u4e00-\u9fa5][A-Z]0\d{4}$/.test(pl || '') ||
      /(00001|00002|88888|66666|12345|54321)$/.test(pl || '');
  }
  function fictionalPlateOn() { return !!(G.settings && G.settings.fictionalPlate); }
  function allocPlate(model) {
    const p = G.player, cp = p.carPlatform;
    const used = new Set();
    (p.garage || []).forEach(x => { if (x.plate) used.add(x.plate); });
    const head = plateHead();
    const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', D = '0123456789';
    const pickC = str => str[Math.floor(Math.random() * str.length)];
    let plate, guard = 0;
    do {
      if (fictionalPlateOn() && Math.random() < 0.35) {
        plate = head + ['88888','66666','00001','12345','A8888','8888A'][Math.floor(Math.random() * 6)];
      } else if (model && model.energy === '纯电') {
        plate = head + pickC('DF') + Array.from({length:5}, () => pickC(D)).join('');
        if (/00000|88888|66666|12345/.test(plate)) continue;
      } else {
        const patterns = ['LDLDD','DLLDD','LDDLD','DDLLD','LDLDL','DLDLD'];
        const patStr = patterns[Math.floor(Math.random() * patterns.length)];
        plate = head + patStr.split('').map(ch => pickC(ch === 'L' ? L : D)).join('');
        if (/(.)\1{3,}/.test(plate.slice(2)) || /000|888|666|123|321/.test(plate.slice(2))) continue;
      }
    } while (used.has(plate) && ++guard < 1000);
    return plate;
  }
  /* 保障等级：职位越高调度越快、可用率越高，号牌保持普通 */
  function guaranteeInfo() {
    const p = G.player, lv = p.sidelined ? Math.max(0, (p.level || 0) - 2) : (p.level || 0);
    if (lv >= 7) return { name: DIVL.province + '领导保障', resp: 5, avail: 98 };
    if (lv >= 5) return { name: DIVL.city + '领导保障', resp: 10, avail: 95 };
    if (lv >= 3) return { name: '部门负责人保障', resp: 18, avail: 90 };
    return { name: '一般公务保障', resp: 30, avail: 82 };
  }
  function driverName(plate) {
    const surnames = '王李张刘陈杨黄赵吴周徐孙胡朱高林何郭马罗';
    const given = ['建军','国强','志明','海峰','永刚','春生','文斌','大勇','小军','卫东','长青','福生'];
    let h = 0; String(plate || '').split('').forEach(ch => h = (h * 31 + ch.charCodeAt(0)) >>> 0);
    return surnames[h % surnames.length] + given[h % given.length];
  }
  window.__carInfo = { guaranteeInfo, allocPlate, previewPlate, driverName };
  /* 商人献靓号事件（手动/测试入口；月度低频自动触发在 nextWeek） */
  window.__fancyPlateEvent = function () {
    const p2 = G.player;
    modal('有人献上「88888」号牌',
      '<p>一位商人托人递话：他名下有一块「88888」社会车辆号牌，愿意“免费过户”到你单位的车上，说是“领导的车就该配这个号”。</p><p class="sm dim">提醒：合法社会车辆的靓号与公职身份脱钩，不得利用职权免费取得；公务车号牌按登记地随机核发普通民用号，职务不绑定靓号。</p>',
      [{ n: '接受献号（风险）', fn: () => {
          p2.riskLog = p2.riskLog || [];
          p2.riskLog.push({ kind: 'car', note: '接受商人献赠88888号牌', v: 14, date: G.year + '/' + G.month });
          if (p2.attrs && typeof p2.attrs.clean === 'number') p2.attrs.clean = Math.max(0, p2.attrs.clean - 4);
          let msg = '你接受了献号。廉政风险+14，廉洁-4。';
          if (Math.random() < 0.45) { p2.riskLog.push({ kind: 'car', note: '献号事件触发核查', v: 8, date: G.year + '/' + G.month });
            msg += '纪委收到反映，核查组已调取车辆登记记录，廉政风险再+8。'; }
          addNews('接受商人献号，廉政风险上升'); toast(msg); save(); renderGame();
        } },
       { n: '当场拒绝', c: 'primary', fn: () => {
          if (p2.attrs && typeof p2.attrs.clean === 'number') p2.attrs.clean = Math.min(100, p2.attrs.clean + 3);
          p2.examPts = (p2.examPts || 0) + 1;
          addNews('拒绝商人献赠靓号，廉洁评价上升');
          toast('你当场拒绝并登记报告：公务车用普通号牌。廉洁+3，考察分+1');
          save(); renderGame();
        } }]);
  };

  function ensureCarPlatform() {
    const p = G.player; const pos = p.position || {};
    p.carPlatform = p.carPlatform || { mode:'subsidy', log:[], privateCount:0, monthUse:0, totalUse:0, disposed:0, charging:false, seeded:{} };
    const cp = p.carPlatform; cp.log = cp.log || []; cp.seeded = cp.seeded || {}; p.garage = p.garage || [];
    /* 老存档迁移：顺序号/公务样牌/靓号式旧牌一次性换发随机普通牌；
       已是普通民用号的固定不变（升职/调岗不换牌）；派车历史保留当时号牌文本不回改 */
    const seen = new Set();
    p.garage.forEach(x => {
      if (!x.province) x.province = pos.province;
      if (!x.city) x.city = pos.city;
      if (isOldSeqPlate(x.plate) || seen.has(x.plate)) x.plate = allocPlate(CAR.modelById(x.model));
      seen.add(x.plate);
    });
    const ri = p.sidelined ? 0 : (CAR.RANK_IDX[p.rank || '科员'] || 0); /* 虚职不新增配车，存量车保留 */
    const plan = [[1,'lavida','县公车平台派车（存量）'],[2,'magotan280','车队存量（优先调度）'],[4,'hongqi_h5','县平台保障车'],[6,'a6l','存量清查超标遗留车']];
    plan.forEach(([need,id,src]) => {
      if (ri >= need && !cp.seeded[id]) { cp.seeded[id]=1;
        if (!p.garage.some(x=>x.model===id)) { const m=CAR.modelById(id);
          p.garage.push({model:id,plate:allocPlate(m),date:`${G.year}年${G.month}月`,party:p.part,province:pos.province,city:pos.city,status:'在库',km:0,legal:CAR.compliance(m).legal,legacy:!!m.legacy,source:src}); } }
    });
    return cp;
  }
  function carLog(reason,x,official,km){ const cp=ensureCarPlatform(); const m=x?CAR.modelById(x.model):null;
    cp.log.unshift({when:`${G.year}年${G.month}月`,reason,car:m?m.t+' '+m.ver:'无车',plate:x?x.plate:'—',official:!!official,km:km||0});
    if(cp.log.length>120)cp.log.length=120; }
  function carRisk(v,note){ if(window.RISK&&RISK.add){const p=G.player;p.riskLog=p.riskLog||[];p.riskLog.push({kind:'car',note,v,date:`${G.year}/${G.month}`});} }
  function carAction(act) {
    const p=G.player, cp=ensureCarPlatform(), ri=CAR.RANK_IDX[p.rank||'科员']||0;
    if (act==='toggle'){ cp.mode=cp.mode==='subsidy'?'car':'subsidy'; toast(cp.mode==='subsidy'?'已切换为领补贴':'已切换为用车保障，停发补贴'); }
    else if (act==='charging'){
      if(!(window.REG&&REG.canProcure(G))){toast('本岗位无建设决定权：充电设施由地方主官/分管副职研究决定，机关事务承办、财政预算审核、发改立项备案');return;}
      if((G.finance||0)<0.02){toast('财政余额不足 2 万元（财政余额为唯一数据源）');return;}
      if(!window.confirm('第一步 立项备案：机关事务提出充电设施建设需求，发改立项备案。确定进入预算审核？'))return;
      if(!window.confirm('第二步 预算审核：财政审核预算 2 万元，从财政余额支出（当前 '+Number(G.finance||0).toFixed(2)+' 亿元）。确定进入政府采购与施工？'))return;
      if(!window.confirm('第三步 政府采购→施工→验收：验收合格后入台账。确定建成？'))return;
      G.finance=Math.round(((G.finance||0)-0.02)*100)/100; cp.charging=true;
      p.history.push(G.year+'年'+G.month+'月 · 充电设施经立项备案、预算审核、政府采购建成验收，财政支出2万元');
      toast('充电设施已建成验收（财政支出2万），可采购纯电公务车'); }
    else if (act.indexOf('dispatch:')===0){ const scene=act.slice(9);
      const cands=(p.garage||[]).filter(x=>{const m=CAR.modelById(x.model);return m&&x.status!=='维修'&&x.status!=='封存'&&
        (m.cls!=='执法执勤'||/应急/.test(scene))&&(m.cls!=='调研接待中巴'||/调研|接待/.test(scene))&&
        (m.cls!=='商务接待MPV'||/接待|调研/.test(scene))&&(!x.legacy||/接待|调研/.test(scene));});
      if(ri<1){toast('科员无配车，每月领500元补贴');return;}
      if(!cands.length){toast('当前无可调用车辆（台账为空或用途不符）');return;}
      const gi=guaranteeInfo();
      if(Math.random()*100>gi.avail){toast(gi.name+'：平台车辆暂无可用（可用率'+gi.avail+'%），已改走公共交通/补贴，本次未派车');save();renderGame();return;}
      const x=cands[Math.floor(Math.random()*cands.length)],km=18+Math.floor(Math.random()*55);
      const respMin=Math.max(3,Math.round(gi.resp*(0.7+Math.random()*0.6)));
      x.km=(x.km||0)+km; x.status='在库'; x.task=scene; x.taskAbs=G.year*12+G.month; cp.monthUse++;cp.totalUse++;
      carLog('派车·'+scene,x,true,km); p.history.push(`${G.year}年${G.month}月 · 公车派车 ${scene}，${CAR.modelById(x.model).t}（${x.plate}，${gi.name}，响应${respMin}分钟）留痕`);
      if(cp.mode==='subsidy'&&cp.monthUse>=3){carRisk(2,'领补贴又长期占用公车');toast('已派车（响应'+respMin+'分钟）留痕。提醒：领补贴又长期占用公车，纪检关注+2');}
      else toast('已派车：'+CAR.modelById(x.model).t+' '+x.plate+' · '+gi.name+'响应'+respMin+'分钟，留痕登记');
    }
    else if (act==='fixedcar'){
      if(!window.confirm('违规固定专车：把平台车辆长期固定给个人使用，违反公务用车管理规定，将触发审计、巡察关注，廉政风险上升。确定要做？'))return;
      cp.fixedCar=(cp.fixedCar||0)+1; carRisk(12,'违规固定专车第'+cp.fixedCar+'次');
      p.history.push(`${G.year}年${G.month}月 · 违规固定专车，巡察组已记录，廉政风险上升`);
      toast('已违规固定专车：审计/巡察关注，廉政风险+12');
    }
    else if (act==='borrowcar'){
      if(!window.confirm('借企业车辆：向管理服务对象借车使用，涉嫌利用职权谋取私利，将触发审计、巡察与廉政风险。确定要借？'))return;
      cp.borrowedCar=(cp.borrowedCar||0)+1; carRisk(15,'借企业车辆第'+cp.borrowedCar+'次');
      if(p.attrs&&typeof p.attrs.clean==='number')p.attrs.clean=Math.max(0,p.attrs.clean-3);
      p.history.push(`${G.year}年${G.month}月 · 借企业车辆使用，审计线索已登记`);
      toast('已借企业车辆：廉政风险+15，廉洁-3，可能触发核查');
    }
    else if (act==='private'){ const x=(p.garage||[])[0]; if(!x)return;
      if(x.legacy){ cp.privateCount++; carLog('超标遗留车私用',x,false,26); carRisk(25,'超标遗留车私用'); toast('纪委通报：超标车私用，纪检关注+25'); }
      else { cp.privateCount++; const add=cp.privateCount===1?3:cp.privateCount===2?8:18;
        carLog('办私事（公车私用）',x,false,22); carRisk(add,'公车私用第'+cp.privateCount+'次');
        toast('公车私用第'+cp.privateCount+'次，纪检关注+'+add+(cp.privateCount===1?'，主动说明不通报':cp.privateCount===2?'，纪委提醒函':'，触发函询')); }
    }
    else if (act.indexOf('seal:')===0){ const i=+act.slice(5),x=p.garage[i]; if(!x)return; const m=CAR.modelById(x.model);
      x.status='封存'; carLog('封存超标遗留车'+m.t,x,true,0); carRisk(-3,'封存超标遗留车');
      p.history.push(`${G.year}年${G.month}月 · 超标遗留车 ${m.t}（${x.plate}）封存停用，待调拨合法用途或拍卖，不得作领导配车`);
      toast('已封存停用：封存期间不得派车使用'); }
    else if (act.indexOf('transfer:')===0){ const i=+act.slice(9),x=p.garage[i]; if(!x)return; const m=CAR.modelById(x.model);
      p.garage.splice(i,1); carLog('调拨合法用途'+m.t,x,true,0); carRisk(-4,'调拨超标车至合法用途');
      p.history.push(`${G.year}年${G.month}月 · 超标遗留车 ${m.t}（${x.plate}）调拨至执法执勤/应急保障合法用途，台账核销`);
      toast('已调拨到合法用途并核销台账'); }
    else if (act.indexOf('dispose:')===0){ const i=+act.slice(8),x=p.garage[i]; if(!x)return; const m=CAR.modelById(x.model);
      const income=Math.round(m.price*0.35*10)/10; p.garage.splice(i,1); cp.disposed++;
      carLog('拍卖处置'+m.t,x,true,0); carRisk(-5,'拍卖处置超标车');
      p.history.push(`${G.year}年${G.month}月 · 拍卖处置 ${m.t}（${x.plate}），收入${income}万缴入财政，台账核销`);
      toast('已拍卖处置，收入'+income+'万缴入财政'); }
    save(); renderGame();
  }
  function buyCar(id) {
    const p=G.player, cp=ensureCarPlatform(), m=CAR.modelById(id); if(!m)return;
    const pos=p.position||{}, ri=CAR.RANK_IDX[p.rank||'科员']||0, comp=CAR.compliance(m);
    if(m.legacy){toast('奥迪A6L为超标遗留车，不可采购，应拍卖处置');return;}
    if(!(window.REG&&REG.canProcure(G))){toast('本岗位无采购决定权：采购由地方主官/分管副职决定，机关事务承办、财政审核预算、发改立项备案');return;}
    /* 能否采购只看价格/排量/用途标准，职位升高不解锁超标豪华车 */
    if(m.energy==='纯电'&&!cp.charging){toast('纯电车需先建成充电设施（立项→预算→采购→验收）');return;}
    if((G.finance||0)<m.price/10000){toast('财政余额不足（当前 '+Number(G.finance||0).toFixed(2)+' 亿元，财政余额为唯一数据源）');return;}
    if(!window.confirm('第一步 编制核定+预算审核：'+m.t+' '+m.ver+'，'+m.price+'万从财政余额支出，'+comp.standard+'。确定进入政府采购？'))return;
    let approved=false;
    if(!comp.legal){
      if(!window.confirm('⚠ 超标采购警告：'+m.t+' '+m.price+'万/'+m.cc+' 超出'+comp.standard+'。审批备案不能把超标豪华车合法化——强行采购将触发审计、巡察和廉政风险（纪检关注+18），车辆入账即标超标、离任审计必查。确定仍要违规采购？'))return;
      approved=false;
    }
    else if(!window.confirm('第二步 政府采购：合规车型，按程序采购入账？号牌入账时按登记地随机核发普通民用号。'))return;
    G.finance=Math.round(((G.finance||0)-m.price/10000)*10000)/10000;
    const plate=allocPlate(m);
    const x={model:id,plate,date:`${G.year}年${G.month}月`,party:p.part,province:pos.province,city:pos.city,status:'在库',km:0,legal:comp.legal,approved,source:'三步采购入平台台账'};
    p.garage.push(x); carLog('采购入账'+m.t,x,true,0);
    if(!comp.legal){carRisk(18,'超标采购公务用车：'+m.t+'，审计巡察已介入');toast('审计/巡察介入：超标采购 '+m.t+'，廉政风险+18，台账标超标待处置');}
    else toast('第三步完成：已入平台台账 '+plate+'（普通民用随机号）');
    p.history.push(`${G.year}年${G.month}月 · 公务用车采购入账 ${m.t}（${plate}，${comp.legal?'合规':'超标采购，审计巡察关注'}）`);
    save(); renderGame();
  }

  /* ================= 启动 ================= */
  /* 未登录 → 显示登录页 */
  window.__showAuth = function () {
    const host = document.getElementById('authHost');
    if (!host || !window.renderAuth) return false;
    host.innerHTML = window.renderAuth('login');
    host.style.display = 'block';
    /* 登录页就绪 → 关闭加载动画 */
    if (window.__boot) setTimeout(function () { window.__boot.done(); }, 60);
    window.bindAuth(function (r) {
      host.style.display = 'none';
      host.innerHTML = '';
      /* 登录成功后按账号重新载入存档 */
      const newSave = 'fy_v2_save_' + ((r && r.user) || (AUTH.current() || {}).user || 'player1');
      location.reload();
    });
    return true;
  };

  window.__logout = function () {
    if (window.ACCT && ACCT.hasToken()) {
      ACCT.logout().then(function () { location.reload(); });
      return;
    }
    if (window.AUTH) AUTH.logout();
    location.reload();
  };

  /* 导入存档 */
  window.__importSave = function () {
    const u = (window.AUTH && AUTH.current()) || {};
    if (!window.AUTH || !u.user) { alert('请先输入卡密激活'); return; }

    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = function () {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = function () {
        const txt = String(rd.result || '');
        /* 预览信息 */
        let info = '';
        try {
          const o = JSON.parse(txt);
          const d2 = o.data || o;
          if (d2.player) {
            info = '存档来自：本机存档\n' +
                   '玩家：' + (d2.player.name || '?') + '（' + (d2.player.rank || '?') + '）\n' +
                   '时间：' + (d2.year || '?') + '年' + (d2.month || '?') + '月\n' +
                   '导入时间：' + (o.at ? new Date(o.at).toLocaleString('zh-CN') : '未知');
          }
        } catch (e) {
          alert('文件不是有效的存档 JSON');
          return;
        }
        /* 当前有存档 → 先自动备份 */
        const cur = AUTH.loadSave(u.user);
        let backed = false;
        if (cur && cur.player) {
          try {
            const bk = AUTH.exportSave(u.user);
            if (bk) {
              localStorage.setItem('fy_backup_before_import_' + u.user, bk);
              backed = true;
            }
          } catch (e) {}
        }
        const msg2 = '即将导入存档，会覆盖当前进度。\n\n' + info +
          (backed ? '\n\n（原存档已自动备份，可在控制台执行 AUTH.restoreBackup(\'' + u.user + '\') 找回）' : '') +
          '\n\n确定吗？';
        if (!confirm(msg2)) return;
        const r = AUTH.importSave(u.user, txt);
        if (r.ok) {
          alert('导入成功！页面将刷新。');
          location.reload();
        } else {
          alert('导入失败：' + r.msg);
        }
      };
      rd.readAsText(f, 'utf-8');
    };
    inp.click();
  };

  window.__exportSave = function () {
    /* FIX3F 内部构建禁备份导出（旧构建迁移取证导出是另一入口，不受此限） */
    if (window.BUILD_CONFIG && BUILD_CONFIG.internal) {
      if (window.toast) toast('内部构建不提供导出。');
      return;
    }
    const u = (window.AUTH && AUTH.current()) || {};
    if (!window.AUTH || !u.user) { alert('尚未激活'); return; }
    const txt = AUTH.exportSave(u.user);
    if (!txt) { alert('还没有存档'); return; }
    const blob = new Blob([txt], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '仕途存档_' + u.user + '_' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
  };

  /* ================= 启动 ================= */
  /* ---- 档案卡操作入口 ---- */
  window.__doFire = function (pid, info) {
    const person = window.__resolvePerson(pid, info);
    if (!person) { toast('找不到该干部'); return; }
    const r = PL.act(G, pid, 'fire');
    toast(r.ok ? r.msg : r.msg);
    save(); renderGame();
  };
  window.__doRecall = function (pid, info) {
    const person = window.__resolvePerson(pid, info);
    if (!person || !window.PERM) return;
    const r = PERM.submitRecall(G, person);
    toast(r.ok ? r.msg : r.msg);
    save(); renderGame();
  };
  window.__doSuggest = function (pid, info) {
    const person = window.__resolvePerson(pid, info);
    if (!person || !window.PERM) return;
    const r = PERM.suggest(G, person);
    toast(r.ok ? r.msg : r.msg);
    save(); renderGame();
  };
  /* 从 id 或姓名找到人；组织架构里的人若不在名单，按职务补进去 */
  window.__resolvePerson = function (ref, info) {
    const list = PL.roster(G).list;
    let p = list.find(function (x) { return x.id === ref; });
    if (p) return p;
    if (typeof ref === 'string') p = list.find(function (x) { return x.name === ref; });
    if (p) return p;
    /* 还找不到 → 用 info 造一个并加入名单 */
    if (info && info.name) {
      const lvNum = function (t) {
        const s = String(t || '');
        if (/省委书记|自治区党委书记/.test(s)) return 8;
        if (/省委副书记|省长|省政协主席|省人大常委会主任/.test(s)) return 7;
        if (/副省长|省委常委/.test(s)) return 7;
        if (/市委书记|市长|县长|区长|县委书记|区委书记/.test(s)) return 6;
        if (/市委常委|副市长/.test(s)) return 5;
        if (/区委常委|县委常委|副县长|副区长/.test(s)) return 3;
        if (/科长|乡镇长|街道办主任/.test(s)) return 2;
        return 1;
      };
      const nl = lvNum(info.title);
      const np = {
        id: 70000 + list.length + Math.floor(Math.random() * 900),
        name: info.name, lv: nl, title: info.title || '',
        dept: info.dept || '', rel: 'down',
        favor: 30 + Math.floor(Math.random() * 45),
        loyal: 25 + Math.floor(Math.random() * 50),
        sex: info.sex || (Math.random() < 0.7 ? '男' : '女'),
        faction: info.faction || '',
      };
      list.push(np);
      return np;
    }
    return null;
  };

  window.__openJobPicker = function (pid, kind, info) {
    const person = window.__resolvePerson(pid, info);
    if (!person) { toast('找不到该干部'); return; }
    modal(kind === 'promote' ? '提拔 · 选择岗位' : '平调 · 选择岗位',
      renderJobPicker(G, person, kind), [{ n: '取消', c: 'ghost' }]);
    setTimeout(function () {
      document.querySelectorAll('[data-jobpick]').forEach(function (b) {
        b.onclick = function () {
          const parts = b.dataset.jobpick.split(':');
          const r = PL.act(G, Number(parts[0]), parts[1], Number(parts[2]));
          if (r.vote) {
            modal(r.ok ? '常委会表决通过' : '常委会表决未通过',
              renderVoteResult(r.vote) + (r.ok ? '<p class="sm" style="margin-top:10px;color:#3f7d5c">已任命：' + r.msg + '</p>' : ''),
              [{ n: '知道了', c: 'primary' }]);
          } else {
            window.__closeModal();
            toast(r.ok ? r.msg : r.msg);
          }
          save(); renderGame();
        };
      });
    }, 60);
  };

  window.__toast = toast;
  window.__closeModal = function () { const m = document.getElementById("modalHost"); if (m) m.innerHTML = ""; };
  window.__modal = modal;
  window.__render = () => renderGame();
  window.__save = () => { try { save(); } catch (e) {} };

  /* 职级 → 常见职务名 */
  function titleForLevel(lv) {
    return ['科员','副科长','科长','副县长','县长','副市长','市长','副省长','省长','省委书记'][Math.max(0, Math.min(9, lv || 0))];
  }
  window.titleForLevel = titleForLevel;

  /* ================= 启动加载动画控制 ================= */
  window.__boot = {
    bar: null, pct: null, tip: null,
    init: function () {
      this.bar = document.getElementById('bootBar');
      this.pct = document.getElementById('bootPct');
      this.tip = document.getElementById('bootTip');
    },
    set: function (p, text) {
      if (!this.bar) this.init();
      if (this.bar) this.bar.style.width = Math.min(100, p) + '%';
      if (this.pct) this.pct.textContent = '正在加载 ' + Math.round(Math.min(100, p)) + '%';
      if (text && this.tip) this.tip.textContent = text;
      if (window.__bootWatch) { if (p >= 100) window.__bootWatch.finish(); else window.__bootWatch.stage(p, text); }
    },
    done: function () {
      if (window.__bootWatch) window.__bootWatch.finish();
      this.set(100, '加载完成');
      const el = document.getElementById('bootLoader');
      if (!el) return;
      el.classList.add('done');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 200);
    },
  };
  /* 立即初始化（DOM 已就绪时） */
  if (document.readyState !== 'loading' && document.getElementById('bootBar')) window.__boot.init();

  /* ================= 存档确认页 ================= */
  function renderResume(save, opts) { window.__renderResume = renderResume;
    opts = opts || {};
    window.__resumeCardExpired = !!opts.cardExpired;
    window.__resumeCardUser = opts.user || '';
    const p = save.player || {};
    const host = document.getElementById('authHost');
    if (!host) { G = window.G = save; renderGame(); return; }

    /* 统计信息 */
    const pos = p.position || {};
    const where = [pos.province, pos.city !== pos.province ? pos.city : null,
      pos.county !== pos.city ? pos.county : null].filter(Boolean).join('·'); 
    const orgTxt = [pos.org, pos.sec].filter(Boolean).join('·'); 
    const lvName = (window.LVNAMES && window.LVNAMES[p.level || 0]) || '科员';
    const projectCount = (p.projects || []).filter(x => x.stage === 'done').length;
    const taskDone = p.tasks ? p.tasks.filter(t => t.done >= t.need).length : 0;
    const taskPct = p.tasks && p.tasks.length ? Math.round(p.tasks.reduce((a,t)=>a+Math.min(1,(t.done||0)/Math.max(1,t.need||1)),0)/p.tasks.length*100) : 0;
    const taskTotal = p.tasks ? p.tasks.length : 0;
    const riskNow = (function(){ try { return window.RISK ? RISK.get(save) : 0; } catch(e) { return 0; } })();

    /* 存档时间 */
    let savedAt = '';
    try {
      let meta = JSON.parse(localStorage.getItem(SAVE + '_meta') || 'null');
      if (!meta || !meta.at) { for (let _i = 0; _i < localStorage.length; _i++) { const _k = localStorage.key(_i); if (_k && _k.indexOf('fy_v2_save_') === 0 && _k.slice(-5) === '_meta') { try { const _m = JSON.parse(localStorage.getItem(_k) || 'null'); if (_m && _m.at && (!meta || _m.at > meta.at)) meta = _m; } catch (e) {} } } }
      if (meta && meta.at) {
        const dt = new Date(meta.at);
        const pad = n => ('0' + n).slice(-2);
        savedAt = pad(dt.getMonth()+1) + '-' + pad(dt.getDate()) +
          ' ' + pad(dt.getHours()) + ':' + pad(dt.getMinutes());
      }
    } catch (e) {}

    /* 发现存档弹层重做：右上×关闭回卡密页（不删档不确认）/右侧新池头像/
       宋体品牌与主标题/职务职级拆行/游戏日期与上次保存分列 */
    const escRs = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const _split = (window.__FIX3 && __FIX3.splitTitle)
      ? __FIX3.splitTitle(p, pos) : { duty: pos.role || '科员', rank: p.rankId || lvName };
    const _av = (window.__FIX3 && __FIX3.resumeAvatar) ? __FIX3.resumeAvatar(p) : null;
    const _months = (function () {
      try { if (window.__postMonths) return __postMonths(save); } catch (e) {}
      return p.tenureInLevel || 0;
    })();
    const _cell = (k, v) => '<div><div class="k">' + k + '</div><div class="v">' + escRs(v) + '</div></div>';
    const _avatarHtml = _av
      ? '<img class="rsAvatar" data-rsavatar="' + escRs(_av.identityId || '') + '" src="' + escRs(_av.src) + '" alt="" ' +
        'onerror="this.onerror=null;this.outerHTML=\'<div class=&quot;rsAvatarPh&quot;>' +
        escRs(String(p.name || '仕').charAt(0)) + '</div>\'">'
      : '<div class="rsAvatarPh" data-rsavatar="placeholder">' + escRs(String(p.name || '仕').charAt(0)) + '</div>';
    host.innerHTML =
      '<div class="rsWrap" id="rsWrap"><div class="rsCard" role="dialog" aria-label="发现一份存档">' +
      '<button type="button" class="rsClose" id="btnResumeClose" aria-label="关闭">×</button>' +
      '<div class="rsEn">SHITU · Political Strategy Simulation</div>' +
      '<div class="rsBrand">仕途</div>' +
      '<div class="rsTitle">发现一份存档</div>' +
      '<p class="rsSub">本机有一局存档正在进行，是否继续？</p>' +
      '<div class="rsMain"><div class="rsLeft">' +
      '<div class="rsName">' + escRs(p.name || '—') + '</div>' +
      '<div class="rsUnit">' + escRs([where, orgTxt].filter(Boolean).join(' · ') || '任职信息待核对') + '</div>' + 
      '<div class="rsDuty">' + ([_split.duty ? '<span class="rsLab">职务</span> ' + escRs(_split.duty) : '',
        _split.rank ? '<span class="rsLab">职级</span> ' + escRs(_split.rank) : ''].filter(Boolean).join(' · ') || '任职信息待核对') + '</div>' + 
      '<hr class="rsHr"><div class="rsGrid">' +
      _cell('游戏日期', (save.year || 2024) + '-' + ('0' + (save.month || 1)).slice(-2) + '-' + ('0' + (save.day || 1)).slice(-2)) +
      _cell('上次保存', savedAt ? savedAt + '（真实时间）' : '待核对') + 
      _cell('任务进度', ((save.busy && save.busy.pending) || 0) + ' 件待办') + 
      _cell('累计履职', (save.monthsWorked != null ? save.monthsWorked : (p.tenure || 0)) + ' 个月') +
      _cell('廉洁 / 风险', Math.round(p.attrs && p.attrs.clean || 0) + ' / ' + riskNow) +
      _cell('净资产', (Math.round((p.netWorth || 0) * 10) / 10) + ' 万') +
      (projectCount ? _cell('招商投产', projectCount + ' 个项目') : '') +
      '</div></div>' +
      '<div class="rsRight">' + _avatarHtml +
      '<div class="rsTenure">任现职' + _months + '个月</div></div>' +
      '</div>' +
      (opts.cardExpired
        ? '<div id="rsCardExpired" style="margin:12px 0;padding:12px 14px;border-radius:14px;' +
          'background:#FFF4E5;border:1px solid #E8C98A;color:#7A5410;font-size:13.5px;line-height:1.7">' +
          '<b>卡已到期，续卡后可继续，存档不会丢失。</b><br>存档摘要如上，续卡成功后「继续这一局」即可用；' +
          '不要清除浏览器数据。</div>' +
          '<div id="rsRenewBox" style="margin:0 0 12px;padding:12px 14px;border:1px solid #E7E0D4;' +
          'border-radius:14px;background:#FFFDF8">' +
          '<label style="display:block;font-size:13.5px;color:#8A827B;margin-bottom:6px">输入新卡密续期</label>' +
          '<input id="rsRenewCode" type="password" autocomplete="off" placeholder="FY-XXXX-XXXX-XXXX" maxlength="24" ' +
          'style="width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid #D8D0FF;border-radius:12px;' +
          'font:inherit;font-size:17px;text-transform:uppercase">' +
          '<div id="rsRenewErr" style="color:#A5463E;font-size:12.5px;min-height:18px;margin-top:6px"></div>' +
          '<div style="display:flex;gap:8px"><button type="button" id="rsRenewGo" ' +
          'style="flex:1;height:46px;border:0;border-radius:12px;background:#6D5BD6;color:#fff;font-weight:400">续卡并继续</button>' +
          '<button type="button" id="rsRenewRestore" ' +
          'style="flex:1;height:46px;border:1.5px solid #D8D0FF;border-radius:12px;background:#fff;color:#6D5BD6;font-weight:400">恢复上次卡密</button></div>' +
          '<p style="font-size:12.5px;color:#8A827B;margin:8px 0 0">季卡90天10元 / 年卡30元 / 永久50元，私聊群主购买。恢复只填入，仍点「续卡并继续」向服务器校验。</p></div>'
        : '') +
      ((window.ACCT && ACCT.entryHtml) ? ACCT.entryHtml() : '') +
      '<button class="rsBtnP" id="btnResume"' +
        (opts.cardExpired ? ' aria-disabled="true" style="opacity:.45;filter:grayscale(.4)"' : '') +
        '>继续这一局 →</button>' +
      '<button class="rsBtnS" id="btnNewGame"' +
        (opts.cardExpired ? ' aria-disabled="true" style="opacity:.45;filter:grayscale(.4)"' : '') +
        '>开始新的一局</button>' +
      '<div class="rsLinks"><a href="#" id="btnResumeExport">备份存档</a> · ' +
      '<a href="#" id="btnResumeLogout">退出</a></div>' +
      '<p class="rsFoot">备份存档可带到新设备</p>' +
      '</div></div>';
    host.style.display = 'block';
    document.getElementById('game').classList.add('hidden');
    document.getElementById('setup').classList.add('hidden');

    /* 继续 */
    document.getElementById('btnResume').onclick = function () {
      if (window.__resumeCardExpired) {
        var _e = document.getElementById('rsRenewErr');
        if (_e) _e.textContent = '卡已到期，续卡后可继续，存档不会丢失。';
        var _i = document.getElementById('rsRenewCode'); if (_i) _i.focus();
        return;
      }
      host.style.display = 'none';
      host.innerHTML = '';
      G = window.G = window.__pendingSave;
      window.__pendingSave = null;
      if (window.REG) { try { REG.migrate(G); REG.syncJobCount(); } catch (e) {} }
      if (window.__boot) window.__boot.done();
      if (G.player && G.player.position) renderGame();
      else { renderPost(); }
    };
    /* 新局 */
    document.getElementById('btnNewGame').onclick = function () {
      if (window.__resumeCardExpired) {
        var _e2 = document.getElementById('rsRenewErr');
        if (_e2) _e2.textContent = '卡已到期，续卡后可继续，存档不会丢失；续卡前不能开新局以免覆盖存档。';
        return;
      }
      /* FIX3E F1 二次确认写明保留/替换，默认保留：原档进保留槽可恢复 */
      const _doNew = function (mode) {
        if (mode === 'keep') {
          /* FIX3E F1 保留（默认）：正式槽原封不动，新登记只写草稿键，
             确认入仕时再由冲突确认决定保留/替换，草稿永不顶正式档 */
          host.style.display = 'none'; host.innerHTML = '';
          window.__pendingSave = null;
          window.__allowReplaceSave = false;
          window.__saveConflictShown = false;
          newGame(); renderSetup();
          if (window.__boot) window.__boot.done();
          if (window.toast) toast('原正式存档保留未动；新登记只存草稿，确认入仕时再选保留或替换。');
          return;
        }
        try {
          const _sk2 = (window.__SAVE_KEYS__ && __SAVE_KEYS__.main) || SAVE;
          const _raw2 = localStorage.getItem(_sk2);
          if (_raw2) {
            const _bk2 = 'fy_v2_save_prev_' + Date.now();
            localStorage.setItem(_bk2, _raw2);
            const _bm2 = localStorage.getItem(_sk2 + '_meta');
            if (_bm2) localStorage.setItem(_bk2 + '_meta', _bm2);
            window.__lastPrevSaveKey = _bk2;
            if (window.__logSaveWrite) window.__logSaveWrite(_bk2, _raw2);
          }
        } catch (e) {}
        host.style.display = 'none';
        host.innerHTML = '';
        window.__pendingSave = null;
        window.__allowReplaceSave = true;
        clearSave();
        newGame();
        renderSetup();
        if (window.__boot) window.__boot.done();
        if (window.toast) toast('原存档已备份到保留槽后替换，新的一局开始登记。');
      };
      /* FIX3F 同一存档容器两步：原位切 step=confirm，不新开层。
         旧写法 modal(z90) 被 .rsWrap(z9999) 覆盖，两按钮均不可点。 */
      const _card = document.querySelector('#rsWrap .rsCard');
      if (_card) {
        _card.setAttribute('data-step', 'confirm');
        _card.setAttribute('aria-label', '开始新的一局？');
        _card.innerHTML =
          '<div class="rsEn">SHITU · Political Strategy Simulation</div>' +
          '<div class="rsBrand">仕途</div>' +
          '<div class="rsTitle">开始新的一局？</div>' +
          '<p class="rsSub" style="line-height:1.8;text-align:left">本机已有正式存档。' +
          '<b>保留原存档</b>（默认）：正式槽原封不动，新登记只写草稿，确认入仕时再选；' +
          '<b>替换原存档</b>：先备份原档到保留槽（更多→系统可恢复）再开新局。两种都不会静默丢档。</p>' +
          '<button type="button" class="rsBtnP" id="rsKeepNew">保留原存档，开始新局</button>' +
          '<button type="button" class="rsBtnS" id="rsReplaceNew">替换原存档</button>' +
          '<button type="button" class="rsBtnS" id="rsCancelNew">取消</button>';
        document.getElementById('rsKeepNew').onclick = () => _doNew('keep');
        document.getElementById('rsReplaceNew').onclick = () => _doNew('replace');
        const _cancel = () => renderResume(save, opts);
        document.getElementById('rsCancelNew').onclick = _cancel;
        _card.onkeydown = function (ev) { if (ev.key === 'Escape') _cancel(); };
        document.getElementById('rsKeepNew').focus();
      } else if (confirm('保留原存档（另存保留槽）并开始新的一局？取消则不操作。')) _doNew('keep');
      return;
      if (window.__boot) window.__boot.done();
    };
    /* 卡到期续卡：存档页内可达，成功后刷新回存档页继续可用；失败不清档 */
    (function () {
      var go = document.getElementById('rsRenewGo');
      if (!go) return;
      var restore = document.getElementById('rsRenewRestore');
      var input = document.getElementById('rsRenewCode');
      var err = document.getElementById('rsRenewErr');
      var saved = null;
      try { saved = window.__CARDMEM && __CARDMEM.load(); } catch (e) {}
      if (restore) {
        if (!saved || !saved.code) { restore.disabled = true; restore.textContent = '恢复上次卡密（无保存记录）'; restore.style.opacity = '.5'; }
        restore.onclick = function () {
          if (saved && saved.code) { input.value = saved.code; err.textContent = '已填入上次卡密，点「续卡并继续」向服务器校验。'; }
        };
      }
      go.onclick = function () {
        var code = (input.value || '').trim();
        if (!code) { err.textContent = '请输入新卡密。'; input.focus(); return; }
        var u = window.__resumeCardUser ||
          ((window.AUTH && AUTH.current()) ? AUTH.current().user : 'player1');
        go.disabled = true; go.textContent = '正在校验…';
        /* 账号可选: 有令牌绑账号, 无令牌走旧本地卡兑换, 不强制登录 */
        ((window.ACCT && ACCT.hasToken()) ? ACCT.bindCard(code)
          : AUTH.register(u, 'qyz123456', '', code)).then(function (r) {
          go.disabled = false; go.textContent = '续卡并继续';
          if (r && r.ok) { err.style.color = '#2E7D43'; err.textContent = '续卡成功，正在回到存档页…'; setTimeout(function () { location.reload(); }, 500); }
          else err.textContent = (r && r.msg) || '续卡失败，存档未受影响，请核对卡密。';
        }).catch(function () {
          go.disabled = false; go.textContent = '续卡并继续';
          err.textContent = '网络原因，卡密未消耗，存档未受影响，请重试。';
        });
      };
    })();
    /* 备份 */
    document.getElementById('btnResumeExport').onclick = function (e) {
      e.preventDefault();
      const u = (window.AUTH && AUTH.current()) ? AUTH.current().user : null;
      if (!u || !window.AUTH) { alert('请先输入卡密激活'); return; }
      const txt = AUTH.exportSave(u);
      if (!txt) { alert('没有存档'); return; }
      const blob = new Blob([txt], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '仕途存档_' + u + '_' + Date.now() + '.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
    };
    /* 退出：离开游戏流程（与×只关弹层区分） */
    document.getElementById('btnResumeLogout').onclick = function (e) {
      e.preventDefault();
      if (window.__logout) window.__logout();
    };
    /* ×关闭：只关弹层回卡密页，不改不动不删存档；本弹层是读档确认、
       无未保存进度，故不二次确认。重开/刷新仍会出现同一存档。 */
    document.getElementById('btnResumeClose').onclick = function () {
      var wrap = document.getElementById('rsWrap');
      var done = function () {
        if (window.__showAuth) { window.__showAuth(); }
        else { host.style.display = 'none'; host.innerHTML = ''; }
      };
      if (wrap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        wrap.classList.add('rsOut');
        setTimeout(done, 140);
      } else done();
    };
  }

  function bootFail(err) {
    try { console.error('[boot]', err); } catch (e) {}
    var box = document.getElementById('bootRetry'), txt = document.getElementById('bootRetryTxt');
    var tip = document.getElementById('bootTip');
    if (tip) tip.textContent = '加载遇到问题，可以重新加载试试';
    if (box && txt) {
      txt.innerHTML = '加载遇到问题（' + String((err && err.message) || err || '未知错误').slice(0, 80) + '）。' +
        '点「重新加载」会带新版本号打开，绕开旧缓存；也可以关闭这个标签页重新打开，或换个网络/浏览器（夸克 / QQ浏览器）。' +
        '<br><b>不要清除浏览器数据</b>——存档和卡密绑定都在本机浏览器里，清了卡密会显示已被使用。';
      box.style.display = 'block';
    }
  }
  window.__bootFail = bootFail;
  function boot() {
    if (window.__bootStarted) return; window.__bootStarted = true;
    var B = window.__boot;
    /* 分步异步：每步先报真实进度再执行，进度条能动；任一步报错都给出重试，不卡死 */
    var step = function (p, text, fn) {
      if (B) B.set(p, text);
      setTimeout(function () { try { fn(); } catch (e) { bootFail(e); } }, 30);
    };
    step(70, '检查激活状态…', function () {
      var _proceed70 = function () {
      if (window.__startAutoSave) window.__startAutoSave();
      var _u = (window.AUTH && AUTH.current()) ? AUTH.current() : null;
      var _cardExpired = true; /* 找存档后按本地有效激活判定, 见下方 */
      /* 卡失效不屏蔽存档：先找本机存档（含会话丢失时按 fy_v2_save_* 扫描），
         有档先展示摘要、继续置灰+页内续卡；无档行为不变走激活页 */
      var _findSave = function () {
        var s0 = load();
        if (s0 && s0.player) return { save: s0, user: _u ? _u.user : null };
        try {
          var cands = [];
          for (var i = 0; i < localStorage.length; i++) {
            var k = localStorage.key(i);
            if (!k || k.indexOf('fy_v2_save_') !== 0 || k.indexOf('fy_v2_save_prev_') === 0 || k.slice(-5) === '_meta') continue;
            try {
              var o = JSON.parse(localStorage.getItem(k) || 'null');
              if (o && o.player) cands.push({ save: window.__expandSave ? window.__expandSave(o) : o, user: k.slice('fy_v2_save_'.length),
                at: (function () { try { var m = JSON.parse(localStorage.getItem(k + '_meta') || 'null'); return (m && m.at) || 0; } catch (e) { return 0; } })() });
            } catch (e) {}
          }
          cands.sort(function (a, b) { return b.at - a.at; });
          if (cands.length) return cands[0];
        } catch (e) {}
        return null;
      };
      var _found = _findSave();
      /* 老玩家本地卡未到期/永久卡直接继续, 账号为可选迁移不强制登录;
         过期判定以本地/服务器到期时间为准, 永久卡永不过期。 */
      var _valid = (window.AUTH && AUTH.localValid)
        ? AUTH.localValid(_found ? _found.user : (_u && _u.user)) : null;
      _cardExpired = !_valid;
      if (_valid) _u = AUTH.current() || _valid;
      if (_found && _found.save && _found.save.internal) {
        step(88, '打开激活页…', function () {
          var ok = window.__showAuth && window.__showAuth();
          var _ah = document.getElementById('authHost');
          if (_ah) {
            _ah.style.display = 'block';
            var _bn = document.createElement('div');
            _bn.id = 'internalSaveReject';
            _bn.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);left:12px;right:12px;z-index:99999;background:#FFF4E5;border:1px solid #E8C98A;color:#7A5410;border-radius:14px;padding:12px 14px;font-size:13.5px;line-height:1.7';
            _bn.textContent = '该存档来自内部测试构建，不能在正式版读取。现有正式存档未被清除或覆盖。';
            document.body.appendChild(_bn);
          }
          if (!ok) bootFail(new Error('激活页初始化失败'));
        });
        return;
      }
      if (_found && _found.save && _found.save.player && (_cardExpired || _found.save.player.position)) {
        step(82, '读取存档…', function () {
          if (B) B.set(94, '读取存档…');
          window.__pendingSave = _found.save;
          renderResume(_found.save, { cardExpired: _cardExpired, user: _found.user || (_u && _u.user) || 'player1' });
          if (B) setTimeout(function () { B.done(); }, 60);
        });
        return;
      }
      if (!_u || _cardExpired) {
        step(88, '打开激活页…', function () {
          var ok = window.__showAuth && window.__showAuth();
          var _ah = document.getElementById('authHost');
          if (_ah) _ah.style.display = 'block';
          if (!ok) bootFail(new Error('激活页初始化失败'));
        });
        return;
      }
      step(82, '读取存档…', function () {
        var s = load();
        if (s && s.player && s.player.position) {
          if (B) B.set(94, '读取存档…');
          window.__pendingSave = s;
          renderResume(s);
          if (B) setTimeout(function () { B.done(); }, 60);
          return;
        }
        if (s) {
          G = window.G = s;
          if (window.REG) { try { REG.migrate(G); REG.syncJobCount(); } catch (e) {} }
          if (G.player && G.player.position) { renderGame(); if (B) B.done(); return; }
          if (G.player && G.player.examGrade && G.player.examGrade !== '—') { renderPost(); if (B) B.done(); return; }
          if (G.exam && G.exam.answers.some(function (x) { return x !== null; })) { renderPost(); if (B) B.done(); return; }
        }
        step(90, '准备开局…', function () {
          newGame();
          renderSetup();
          if (B) B.done();
        });
      });
      };
      if (window.ACCT && ACCT.bootSync) {
        try { ACCT.bootSync().then(function(ok){ if(ok===false){ var ok2=window.__showAuth&&window.__showAuth(); var ah=document.getElementById('authHost'); if(ah)ah.style.display='block'; if(window.toast)toast('登录凭证校验失败，请重新登录'); return; } _proceed70(); }, function(){ var ah=document.getElementById('authHost'); if(window.__showAuth)window.__showAuth(); if(ah)ah.style.display='block'; }); }
        catch (e) { _proceed70(); }
      } else _proceed70();
    });
  }

  $('#btnRestart') && $('#btnRestart');
  document.addEventListener('DOMContentLoaded', () => {
    const bx = document.getElementById('btnExport');
    if (bx) bx.onclick = function (e) { e.preventDefault(); window.__exportSave(); };
    const bi = document.getElementById('btnImport');
    if (bi) bi.onclick = function (e) { e.preventDefault(); window.__importSave(); };
    const bl = document.getElementById('btnLogout');
    if (bl) bl.onclick = function (e) { e.preventDefault(); window.__logout(); };
    window.__restartGame = () => modal('重开一局？', '<p>会清空当前存档。</p>', [
      { n: '取消' }, { n: '确定重开', c: 'primary', fn: () => { clearSave(); location.reload(); } },
    ]);
    const rb = $('#btnRestart');
    if (rb) rb.onclick = window.__restartGame;
    boot();
  });
})();

;
