window.__bootWatch&&__bootWatch.stage(45,'正在下载并解析游戏文件 2.5/3.8 MB…');
;

document.addEventListener('click', function (e) {
  var el = e.target.closest && e.target.closest('[data-copy-qq]');
  if (!el) return;
  var done = function () {
    if (window.toast) toast('已复制群号');
    else { var o = el.textContent; el.textContent = '已复制'; setTimeout(function(){ el.textContent = o; }, 1200); }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText('1124586331').then(done).catch(function(){ fallback(); });
  } else fallback();
  function fallback() {
    var ta = document.createElement('textarea');
    ta.value = '1124586331'; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (err) {}
    ta.remove();
  }
});

;
(()=>{var K="__LUX_IMG",U="chunks/lazy-lux_img.js";window.__lazyChunks=window.__lazyChunks||{};window.__lazyChunks[K]=U;var v;Object.defineProperty(window,K,{configurable:true,get:function(){if(v!==undefined)return v;if(window.__userGesture&&window.__loadChunk)window.__loadChunk(U).then(function(){try{window.dispatchEvent(new Event('lazyimg'))}catch(e){}});return {};},set:function(x){v=x;}});})();
window.__bootWatch&&__bootWatch.stage(48,'正在下载并解析游戏文件 2.7/3.8 MB…');
;
window.__bootWatch&&__bootWatch.stage(51,'正在下载并解析游戏文件 2.9/3.8 MB…');
;

/* ============================================================
   手机端快速点击放大修复 + 关键按钮防连点
   - viewport 不禁用缩放（无 user-scalable=no / maximum-scale），
     双指缩放保留；touch-action:manipulation 消除双击缩放延迟；
   - input/select/textarea 16px，避免 iPhone 聚焦自动放大；
   - 地图画布 #cityCanvas / 头像裁剪保留 touch-action:none 手势；
   - 不全局拦截 touchstart/touchmove，滚动/输入/下拉不受影响；
   - 通用提交锁：同一关键操作在锁定期内只提交一次，
     按钮临时禁用（视觉反馈、不改布局尺寸），到期自动恢复。
   ============================================================ */
(function () {
  'use strict';
  if (window.__touchFix) return;
  window.__touchFix = true;

  var locks = {};
  /* 通用防重入：返回 true=本次可执行，false=重复提交已拦截 */
  window.__submitGuard = function (key, ms, el) {
    var now = Date.now();
    if (locks[key] && now < locks[key]) return false;
    locks[key] = now + (ms || 900);
    if (el && el.tagName === 'BUTTON' && !el.disabled) {
      var prevOpacity = el.style.opacity;
      /* 延后一帧再禁用，避免捕获阶段禁用吞掉本次点击的处理器；
         重复点击由锁表拦截，不依赖 disabled */
      setTimeout(function () {
        if (document.contains(el)) {
          el.disabled = true;
          el.setAttribute('aria-disabled', 'true');
          el.classList.add('submitLocked');
        }
      }, 0);
      setTimeout(function () {
        if (document.contains(el)) {
          el.disabled = false;
          el.removeAttribute('aria-disabled');
          el.classList.remove('submitLocked');
          el.style.opacity = prevOpacity;
        }
      }, ms || 900);
    }
    return true;
  };
  window.__submitLocked = function (key) {
    return !!(locks[key] && Date.now() < locks[key]);
  };

  function criticalKey(el) {
    if (!el || el.disabled) return null;
    var id = el.id || '';
    var text = (el.textContent || '').replace(/\s+/g, '');
    if (id === 'btnNextWeek' || text === '推进一月') return ['advance-week', 1500];
    /* F09: auGo 三入口共用 id，防连点锁按按钮文案区分模式，
       否则登录失败后 3 秒内切到恢复/注册提交会被静默拦截 */
    if (id === 'auGo') return ['activate-redeem-' + text, 3000];
    if (id === 'btnRenew') return ['renew-redeem', 3000];
    if (id === 'btnSave') return ['save-now', 900];
    if (id === 'btnPromote' || id === 'btnPromoNext') return ['promo-' + id + '-' + text, 1200];
    var buy = el.getAttribute && (el.getAttribute('data-buy') || el.getAttribute('data-luxbuy'));
    if (buy) return ['buy-' + buy, 1500];
    var rom = el.getAttribute && el.getAttribute('data-romact');
    if (rom && /^(confess|propose|register):/.test(rom)) return ['rom-' + rom, 1500];
    var gov = el.getAttribute && el.getAttribute('data-govact');
    if (gov) return ['gov-' + gov, 900];
    var must = el.getAttribute && el.getAttribute('data-must');
    if (must) return ['must-' + must, 900];
    var onclick = el.getAttribute && (el.getAttribute('onclick') || '');
    if (/__doTaskAll/.test(onclick)) return ['task-batch', 1200];
    if (/__doTask\(/.test(onclick)) return ['task-' + onclick, 900];
    if (/批量处理/.test(text)) return ['task-batch', 1200];
    /* 办件选项 / 就任确认 / 购买确认等弹窗提交按钮 */
    var inModal = el.closest && el.closest('#modalHost,.modal,.modalBox');
    if (inModal && /^(确认就任|确认购买|确认办理|依法办理|简化先办|退回补正|确认登记|登记结婚|求婚|表白|推进到下一步.*|确认.*购买.*|私人购买.*)$/.test(text))
      return ['modal-' + text, 1200];
    if (/^确认就任/.test(text)) return ['take-post', 1500];
    return null;
  }

  /* 捕获阶段只拦截重复提交；首次点击放行，不拦截滚动/触摸手势 */
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!el) return;
    var hit = criticalKey(el);
    if (!hit) return;
    if (!window.__submitGuard(hit[0], hit[1], el)) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    }
  }, true);

  
  
  
  

  /* PERFFIX pointerdown 即时反馈:只加/删类,不拦截手势与滚动 */
  try {
    var __pressedEl = null;
    var __clearPressed = function () {
      if (__pressedEl) { __pressedEl.classList.remove('__pressed'); __pressedEl = null; }
    };
    document.addEventListener('pointerdown', function (e) {
      var el = e.target && e.target.closest
        ? e.target.closest('button,[role="button"]') : null;
      __clearPressed();
      if (el && !el.disabled) { el.classList.add('__pressed'); __pressedEl = el; }
    }, true);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) {
      document.addEventListener(t, __clearPressed, true);
    });
    document.addEventListener('scroll', __clearPressed, true);
  } catch (e) {}

  /* 自检 22：防放大 / 防连点 */
  if (window.REG && REG.selfcheck && !REG.__touchSelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var errors = [];
      try {
        var meta = document.querySelector('meta[name="viewport"]');
        var content = meta ? (meta.getAttribute('content') || '') : '';
        if (!/width=device-width/.test(content)) errors.push('viewport 缺 width=device-width');
        if (!/initial-scale=1/.test(content)) errors.push('viewport 缺 initial-scale=1');
        if (!/viewport-fit=cover/.test(content)) errors.push('viewport 缺 viewport-fit=cover');
        if (/user-scalable\s*=\s*no/.test(content)) errors.push('viewport 禁用了用户缩放（应保留双指缩放）');
        if (/maximum-scale/.test(content)) errors.push('viewport 含 maximum-scale（应保留双指缩放）');
        var bodyTA = getComputedStyle(document.body).touchAction;
        if (bodyTA !== 'manipulation') errors.push('body touch-action 非 manipulation：' + bodyTA);
        var probeBtn = document.createElement('button');
        probeBtn.textContent = '探针';
        probeBtn.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(probeBtn);
        if (getComputedStyle(probeBtn).touchAction !== 'manipulation')
          errors.push('button touch-action 非 manipulation');
        probeBtn.remove();
        ['input', 'select', 'textarea'].forEach(function (tag) {
          var el = document.createElement(tag);
          el.style.cssText = 'position:fixed;left:-9999px;top:0';
          document.body.appendChild(el);
          var fs = parseFloat(getComputedStyle(el).fontSize);
          if (!(fs >= 16)) errors.push(tag + ' 字号 ' + fs + 'px <16，iPhone 聚焦会放大');
          el.remove();
        });
        var canvas = document.createElement('canvas');
        canvas.id = 'cityCanvas';
        canvas.style.cssText = 'position:fixed;left:-9999px;top:0;width:10px;height:10px';
        document.body.appendChild(canvas);
        if (getComputedStyle(canvas).touchAction !== 'none')
          errors.push('地图画布 touch-action 非 none，双指缩放手势会被浏览器接管');
        canvas.remove();
        /* 提交锁：同 key 第二次必须被拦 */
        var k = 'selfcheck-' + Date.now();
        if (!window.__submitGuard(k, 600, null)) errors.push('提交锁首次调用被误拦');
        if (window.__submitGuard(k, 600, null)) errors.push('提交锁未拦截重复提交');
        /* 旧「一键做」按钮不得残留（批量处理常规事务保留） */
        var badBtn = Array.prototype.slice.call(document.querySelectorAll('button'))
          .filter(function (b) { return /一键做/.test(b.textContent || ''); });
        if (badBtn.length) errors.push('仍残留「一键做」按钮');
      } catch (err) { errors.push('自检异常：' + err.message); }
      items.push({ id: 22, name: '手机防放大/防连点（viewport保留缩放·manipulation·输入16px·地图手势·提交锁·无一键做残留）',
        pass: !errors.length, errors: errors.slice(0, 12) });
      /* 23：1小时测试卡（days=0/FY-1H- 前缀） */
      var e23 = [];
      try {
        var A = window.AUTH;
        if (!A || !A.isTest1H || !A.test1HExpire || !A.statusText) e23.push('1小时测试卡识别函数缺失');
        else {
          if (!A.isTest1H('FY-1H-TEST', 0)) e23.push('FY-1H- 前缀未识别');
          if (!A.isTest1H('FY-XXXX', 0)) e23.push('days=0 未识别为1小时卡');
          if (A.isTest1H('FY-XXXX', 90)) e23.push('季卡被误判为1小时卡');
          var now = Date.now();
          var exp1 = A.test1HExpire(now, 0);
          if (Math.abs(exp1 - now - 3600000) > 1000) e23.push('1小时卡到期非兑换后约1小时');
          var longExp = now + 90 * 86400000;
          if (A.test1HExpire(now, longExp) !== longExp) e23.push('1小时卡覆盖/缩短了已有长时长');
          if (A.test1HExpire(now, now + 36500 * 86400000) !== now + 36500 * 86400000)
            e23.push('1小时卡覆盖了永久时长');
          if (window.BUILD_CONFIG && BUILD_CONFIG.internal) {
            /* 内部构建免卡密，测试卡文案不适用，只验识别/到期计算 */
          } else {
            var st = A.statusText({ test1H: true, days: 0, expireAt: now + 1800000 });
            if (st.indexOf('1小时测试卡') < 0 || st.indexOf('剩余约30分钟') < 0)
              e23.push('测试卡状态文案不对：' + st);
            var stExp = A.statusText({ test1H: true, days: 0, expireAt: now - 1000 });
            if (stExp.indexOf('已到期') < 0) e23.push('过期测试卡未显示已到期：' + stExp);
          }
        }
      } catch (err) { e23.push('自检异常：' + err.message); }
      items.push({ id: 23, name: '1小时测试卡（days=0识别·到期约1小时·过期拦截·不覆盖长时长）',
        pass: !e23.length, errors: e23.slice(0, 12) });
      return items;
    };
    REG.__touchSelfWrapped = true;
  }
})();

;

/* 自检 24：首页精简（身份栏/动态三项/无个人信息卡/无届期/顺序/数据保留） */
(function () {
  if (!window.REG || !REG.selfcheck || REG.__homeSelfWrapped) return;
  var _self = REG.selfcheck;
  REG.selfcheck = function (g) {
    var items = _self(g);
    var e = [];
    try {
      var p = g.player || {};
      ['name','age','sex','nation','politics','specialty','edu','school','major','examPts','perf','tenureInLevel']
        .forEach(function (k) { if (p[k] == null || p[k] === '') e.push('人物字段丢失：' + k); });
      if (!p.attrs || p.attrs.clean == null) e.push('廉洁字段丢失');
      if (typeof window.__tenureText !== 'function') e.push('任现职时长函数缺失');
      else if (!/^任现职(\d+年(\d+个月)?|\d+个月)$/.test(window.__tenureText()))
        e.push('任现职文案格式不对：' + window.__tenureText());
      if (p.postStartAbs != null && window.__postMonths) {
        var expect = Math.max(0, g.year * 12 + g.month - p.postStartAbs);
        if (window.__postMonths() !== expect) e.push('任现职月数与起始日期不一致');
        if (Math.abs((p.tenureInLevel || 0) - expect) > 0)
          e.push('任现职月数与资格校验 tenureInLevel 不一致：' + expect + ' vs ' + p.tenureInLevel);
      }
      var ids = Array.prototype.slice.call(document.querySelectorAll('[data-home-identity]'));
      var vis = ids.filter(function (el) { return el.offsetParent !== null; });
      if (ids.length && vis.length !== 1) e.push('身份栏可见数量应为1，实际 ' + vis.length + '/' + ids.length);
      if (vis.length) {
        var t = vis[0].textContent || '';
        if (t.indexOf(p.name) < 0) e.push('身份栏缺姓名');
        if (!/任现职/.test(t)) e.push('身份栏缺任现职时长');
        if (vis[0].getBoundingClientRect().height < 44) e.push('身份栏触控高度<44px');
        var card = vis[0].closest('.card');
        var ct = card ? card.textContent
          : ((document.querySelector('.homeTopMobile') || {}).textContent || '');
        /* 固定身份栏五页常驻；动态三项只在任务首页校验 */
        if (ct) {
          ['本月行动点', '必办待处理'].forEach(function (k) {
            if (ct.indexOf(k) < 0) e.push('动态三项缺：' + k);
          });
          if (!/最近考核|风险提示/.test(ct)) e.push('动态三项缺最近考核/风险提示');
        }
      }
      var mid = document.getElementById('colMid'), left = document.getElementById('colLeft');
      var zone = ((left && left.offsetParent !== null) ? left.textContent : '') + (mid ? mid.textContent : '');
      if (/个人信息|初始专长|语言与经历|经验值/.test(zone) && vis.length)
        e.push('首页仍有完整个人信息卡残留');
      if (/届满|60\s*个月|第\d+届/.test(zone)) e.push('首页仍有届期/60个月文案');
      if (mid && /本月必办/.test(mid.textContent) && /岗位办件/.test(mid.textContent)) {
        var mt = mid.textContent;
        var order = ['本月必办', '岗位办件', '沟通与联系', '本月履职小结'].map(function (k) { return mt.indexOf(k); });
        if (order.some(function (x) { return x < 0; })) e.push('任务首页四段不齐：' + order.join(','));
        else if (!(order[0] < order[1] && order[1] < order[2] && order[2] < order[3]))
          e.push('任务首页顺序不对：必办→岗位办件→沟通→小结');
      }
    } catch (err) { e.push('自检异常：' + err.message); }
    items.push({ id: 24, name: '首页精简（紧凑身份栏·动态三项·无个人信息卡/届期·顺序·底层数据保留）',
      pass: !e.length, errors: e.slice(0, 12) });
    return items;
  };
  REG.__homeSelfWrapped = true;
})();

;
/* ============================================================
   仕途 · 卡密本地记忆与一键恢复
   只保存最近一次成功激活/验证通过的卡密；恢复只填入输入框
   （默认掩码），必须手动点「激活并开始」走服务器校验。
   存储为 XOR+base64 混淆：防随手窥屏，非真加密，不防本机
   调试（客户端无密钥可藏，如实说明）。卡密不进 URL/标题/
   日志/分享文案。防烧卡探针与内置浏览器警告不变（在
   AUTH.register / bindAuth 原逻辑内）。
   ============================================================ */
(function () {
  'use strict';
  if (window.__CARDMEM) return;
  var LS = 'fy_cardmem_v1';
  var LS_PREF = 'fy_cardmem_remember_v1';
  var CM = window.__CARDMEM = {};

  function xorB64(str, key) {
    var out = '';
    for (var i = 0; i < str.length; i++)
      out += String.fromCharCode(str.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    return btoa(out);
  }
  function unXorB64(b64, key) {
    var raw = atob(b64), out = '';
    for (var i = 0; i < raw.length; i++)
      out += String.fromCharCode(raw.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    return out;
  }
  function obKey() {
    var dev = '';
    try { dev = (window.AUTH && AUTH.deviceId && AUTH.deviceId()) || ''; } catch (e) {}
    return 'fy-cm|' + dev + '|shitu';
  }
  CM.encode = function (obj) { return xorB64(JSON.stringify(obj), obKey()); };
  CM.decode = function (s) { return JSON.parse(unXorB64(String(s || ''), obKey())); };
  CM.formatOk = function (code) {
    return /^(FY|QY)(-[A-Z0-9]{2,}){2,}$/.test(String(code || '').trim().toUpperCase());
  };
  CM.rememberOn = function () {
    try { return localStorage.getItem(LS_PREF) !== '0'; } catch (e) { return true; }
  };
  CM.setRemember = function (on) {
    try { localStorage.setItem(LS_PREF, on ? '1' : '0'); } catch (e) {}
    if (!on) CM.clear();
  };
  CM.load = function () {
    var raw = null;
    try { raw = localStorage.getItem(LS); } catch (e) { return null; }
    if (!raw) return null;
    try {
      var rec = JSON.parse(raw);
      var data = CM.decode(rec && rec.data);
      if (!data || !CM.formatOk(data.code)) throw new Error('bad');
      var dev = '';
      try { dev = (window.AUTH && AUTH.deviceId && AUTH.deviceId()) || ''; } catch (e) {}
      if (data.deviceId && dev && data.deviceId !== dev) { CM.clear(); return null; }
      return data;
    } catch (e) {
      /* 损坏数据自动清除，回手动输入，不报错不卡死 */
      CM.clear();
      return null;
    }
  };
  CM.save = function (code, expireAt) {
    if (!CM.rememberOn()) { CM.clear(); return false; }
    var c = String(code || '').trim().toUpperCase();
    if (!CM.formatOk(c)) return false;
    var prev = CM.load();
    var now = Date.now();
    var dev = '';
    try { dev = (window.AUTH && AUTH.deviceId && AUTH.deviceId()) || ''; } catch (e) {}
    var data = {
      code: c,
      savedAt: (prev && prev.code === c && prev.savedAt) ? prev.savedAt : now,
      lastVerifiedAt: now,
      expireAt: expireAt || (prev && prev.code === c ? prev.expireAt : 0) || 0,
      deviceId: dev
    };
    try {
      localStorage.setItem(LS, JSON.stringify({ v: 1, data: CM.encode(data) }));
      return !!CM.load();
    } catch (e) { return false; }
  };
  CM.clear = function () {
    try { localStorage.removeItem(LS); } catch (e) {}
  };

  /* 成功激活/验证通过才保存（输错不保存）；关闭记住则清卡且不再保存。
     续期（设置页）同样走 AUTH.register，一并覆盖。 */
  if (window.AUTH && AUTH.register && !AUTH.__cmWrapped) {
    var _register = AUTH.register;
    AUTH.register = function (u, p, nick, code) {
      return _register(u, p, nick, code).then(function (r) {
        try {
          if (r && r.ok) {
            if (CM.rememberOn()) {
              var cur = AUTH.current && AUTH.current();
              CM.save(code, cur && cur.expireAt);
            } else CM.clear();
          }
        } catch (e) {}
        return r;
      });
    };
    AUTH.__cmWrapped = true;
  }

  /* ---------------- 卡密页 UI ---------------- */
  
  
   
  

  function refreshAuthUI() {
    var btn = document.getElementById('cmRestore');
    var clear = document.getElementById('cmClear');
    var chk = document.getElementById('cmRemember');
    if (!btn) return;
    var saved = CM.load();
    btn.disabled = !saved;
    btn.textContent = saved ? '恢复上次卡密' : '恢复上次卡密（无保存记录）';
    if (clear) clear.disabled = !saved;
    if (chk) chk.checked = CM.rememberOn();
  }
  CM.refreshAuthUI = refreshAuthUI;

  function enhanceAuth() {
    var input = document.getElementById('auCode');
    if (!input || input.__cmDone) return;
    var field = input.closest('.authField') || input.parentNode;
    if (!field || !field.parentNode) return;
    input.__cmDone = true;
    /* 输入框占满一行 + 显示/隐藏切换 */
    var wrap = document.createElement('div');
    wrap.className = 'cmEyeWrap';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    var eye = document.createElement('button');
    eye.type = 'button'; eye.className = 'cmEye'; eye.id = 'cmEye';
    eye.setAttribute('aria-label', '显示或隐藏卡密');
    eye.textContent = '👁';
    eye.onclick = function () {
      input.type = input.type === 'password' ? 'text' : 'password';
      eye.textContent = input.type === 'password' ? '👁' : '🙈';
      input.focus();
    };
    wrap.appendChild(eye);

    var box = document.createElement('div');
    box.className = 'cmRow';
    box.innerHTML =
      '<button type="button" class="cmRestore" id="cmRestore">恢复上次卡密</button>' +
      '<div class="cmMeta"><label><input type="checkbox" id="cmRemember">记住卡密（本机）</label>' +
      '<button type="button" class="cmClear" id="cmClear">清除已保存卡密</button></div>' +
      '<div class="cmHint">只记住最近一次成功激活的卡密，保存在本浏览器本设备；' +
      '清浏览器数据、换设备或换浏览器后不可恢复。点恢复只填入（默认掩码），' +
      '仍须手动点「激活并开始」向服务器校验，不会直接进游戏。</div>';
    /* 顺序：输入框 → 恢复按钮 → 错误提示 → 激活主按钮 */
    var err = document.getElementById('auErr');
    if (err && err.parentNode) err.parentNode.insertBefore(box, err);
    else field.parentNode.insertBefore(box, field.nextSibling);

    document.getElementById('cmRestore').onclick = function () {
      var saved = CM.load();
      var errEl = document.getElementById('auErr');
      if (!saved) { refreshAuthUI(); return; }
      input.value = saved.code;
      input.type = 'password';
      eye.textContent = '👁';
      if (errEl) {
        errEl.style.color = '#6D5BD6';
        errEl.textContent = '已填入上次卡密（掩码显示，点眼睛可查看）。请点「激活并开始」校验后进入。';
      }
      var go = document.getElementById('auGo');
      if (go) go.focus();
    };
    document.getElementById('cmClear').onclick = function () {
      CM.clear();
      input.value = '';
      var errEl = document.getElementById('auErr');
      if (errEl) { errEl.style.color = '#6D5BD6'; errEl.textContent = '已清除本机保存的卡密。'; }
      refreshAuthUI();
    };
    document.getElementById('cmRemember').onchange = function () {
      CM.setRemember(this.checked);
      var errEl = document.getElementById('auErr');
      if (errEl) {
        errEl.style.color = '#6D5BD6';
        errEl.textContent = this.checked
          ? '已开启记住卡密：下次成功激活后保存在本机。'
          : '已关闭记住卡密，并清除已保存记录；之后激活不再保存。';
      }
      refreshAuthUI();
    };
    refreshAuthUI();
  }

  /* 设置页：清除已保存卡密入口（注入续期区下方） */
  function enhanceSettings() {
    var renew = document.getElementById('btnRenew');
    if (!renew || document.getElementById('cmSetClear')) return;
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap';
    var saved = CM.load();
    row.innerHTML = '<span class="sm dim" style="flex:1;min-width:150px;line-height:1.6">本机卡密记忆：' +
      (saved ? '已保存最近一次成功激活的卡密（掩码，不显示全文）' : '无保存记录') +
      '。清数据/换设备/换浏览器不可恢复。</span>' +
      '<button class="btn sm" id="cmSetClear" style="min-height:44px;color:#a5463e"' +
      (saved ? '' : ' disabled') + '>清除已保存卡密</button>';
    renew.parentNode.insertBefore(row, renew.nextSibling);
    document.getElementById('cmSetClear').onclick = function () {
      CM.clear();
      this.disabled = true;
      this.textContent = '已清除';
      if (window.__toast) __toast('已清除本机保存的卡密');
      refreshAuthUI();
    };
  }

  var pending = false;
  function enhance() {
    pending = false;
    try { enhanceAuth(); enhanceSettings(); } catch (e) {
      if (window.console) console.error('[cardmem]', e);
    }
  }
  function schedule() { if (!pending) { pending = true; setTimeout(enhance, 30); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++)
      if (muts[i].addedNodes && muts[i].addedNodes.length) { schedule(); return; }
  }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------------- 自检 28：卡密记忆 ---------------- */
  if (window.REG && REG.selfcheck && !REG.__cmSelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var e = [];
      try {
        var dummy = { code: 'FY-TEST-0000-0000', savedAt: 1, lastVerifiedAt: 2, expireAt: 3, deviceId: 'x' };
        var enc = CM.encode(dummy);
        if (enc.indexOf('FY-TEST') >= 0) e.push('混淆后仍含卡密明文');
        var dec = CM.decode(enc);
        if (!dec || dec.code !== dummy.code) e.push('卡密混淆往返失败');
        if (!CM.formatOk('FY-XXXX-XXXX-XXXX')) e.push('标准卡密格式被误判');
        if (!CM.formatOk('FY-1H-XXXX-XXXX')) e.push('1小时卡格式被误判');
        if (CM.formatOk('XXXX-XXXX')) e.push('无FY前缀未拦截');
        if (CM.formatOk('FY-')) e.push('残缺卡密未拦截');
        var raw = null;
        try { raw = localStorage.getItem(LS); } catch (err) {}
        if (raw) {
          var saved = CM.load();
          if (saved && raw.indexOf(saved.code) >= 0) e.push('localStorage 含卡密明文');
        }
        var input = document.getElementById('auCode');
        if (input && input.offsetParent !== null) {
          if (!document.getElementById('cmRestore')) e.push('卡密页缺恢复按钮');
          if (!document.getElementById('cmRemember')) e.push('卡密页缺记住开关');
          if (!document.getElementById('cmClear')) e.push('卡密页缺清除入口');
          var rb = document.getElementById('cmRestore');
          if (rb && !CM.load() && !rb.disabled) e.push('无保存时恢复按钮未置灰');
        }
        if (location.href.indexOf('FY-') >= 0) e.push('URL 含卡密');
      } catch (err) { e.push('自检28异常：' + err.message); }
      items.push({ id: 28, name: '卡密本地记忆（仅成功保存·混淆非明文·恢复掩码手动校验·记住开关/清除·格式校验·URL无卡密）',
        pass: !e.length, errors: e.slice(0, 12) });
      return items;
    };
    REG.__cmSelfWrapped = true;
  }
})();

;
window.__bootWatch&&__bootWatch.stage(54,'正在下载并解析游戏文件 3.0/3.8 MB…');
;

/* ============================================================
   组织架构卡片压缩 + 全局返回键/系统返回手势
   - 领导整行卡 ≤100px（头像40+姓名级别/主职务含兼任一行省略/
     分工一行省略/年龄性别学历专业婚姻一行），完整分工在人物卡。
   - 普通干部两人一排 ≤80px，只头像/姓名/岗位/级别。
   - 390x844 首屏≥5人：压缩组织页头（路径一行/隐藏提示行/分组头一行）
     与底部状态栏（保留五项底栏与存档设置入口）。
   - 全局返回：二级页/流程页/弹窗右上固定返回或关闭（≥44px、防连点、
     安全区内）；history/popstate 与返回键同行为，不退出游戏不丢存档。
   ============================================================ */
(function () {
  'use strict';
  if (window.__orgNav) return;
  window.__orgNav = true;

  
  
   
  

  /* ---------- 组织卡增强 ---------- */
  function enhanceOrg() {
    var orgPage = document.querySelector('.orgFilter') || document.querySelector('.orgLeader');
    document.body.classList.toggle('orgCompact', !!orgPage);
    if (!orgPage) return;
    /* FIX3F 段3: 搜索占位文案按新规格保留，不再被压缩模块改写 */
    var path = document.querySelector('.orgPath');
    if (path && !path.dataset.compact) {
      path.dataset.compact = '1';
      path.textContent = path.textContent.replace(/（党委系统[\s\S]*$/, '');
    }
    document.querySelectorAll('.orgLeader:not([data-compact])').forEach(function (card) {
      card.dataset.compact = '1';
      var tt = card.querySelector('.tt');
      if (tt) tt.title = tt.textContent; /* FIX3F 段3: 兼任独立行保留，不拼职务 */
      var duty = card.querySelector('.duty');
      if (duty) duty.title = duty.textContent + '（完整分工在人物卡查看）';
      var sub = card.querySelector('.sub');
      /* FIX3F 段3: 信息行五字段整项换行，不截断不拍平 */
      if (sub && card.classList.contains('orgVacCard'))
        sub.innerHTML = sub.innerHTML.replace(/<br>/g, ' · ');
    });
    document.querySelectorAll('.orgStaff:not([data-compact])').forEach(function (card) {
      card.dataset.compact = '1';
      var tt = card.querySelector('.tt');
      if (tt) tt.title = tt.textContent;
    });
  }
  window.__registerDomTick('enhanceOrg',enhanceOrg);
  enhanceOrg();

  /* ---------- 全局返回 / history ---------- */
  var MORE_PAGES = ['market', 'rank', 'chron', 'web', 'faction', 'city', 'county',
    'people', 'social', 'appoint', 'discipline', 'transfer', 'project', 'archive',
    'career', 'second', 'map', 'tutor', 'updates'];
  var MAIN_PAGES = ['task', 'gov', 'org', 'plan', 'life', 'news', 'more', 'home'];
  var PAGES = MORE_PAGES.concat(['人物卡弹窗', '设置弹窗', '组织下设展开', '岗位动态',
    '含权量表', '入仕登记', '选岗', '婚恋流程弹窗', '卡密激活页', '政府网站', '履历纪事']);
  var stack = [];
  var historyDepth = 0, suppressPop = 0, closingViaPop = false;
  var lastBackAt = 0, modalWasOpen = false, savedScroll = 0, flowWasVisible = false;

  var btn = document.createElement('button');
  btn.id = 'navBackBtn'; btn.type = 'button';
  btn.textContent = '×';
  btn.setAttribute('aria-label', '返回上一级');
  document.body.appendChild(btn);

  function page() {
    return (window.__navState && __navState.getPage()) || 'task';
  }
  function visible(el) {
    return !!el && !el.classList.contains('hidden') &&
      el.offsetParent !== null || (!!el && getComputedStyle(el).display !== 'none' &&
      el.getBoundingClientRect().height > 0);
  }
  function context() {
    var modal = document.querySelector('#modalHost .modal');
    var setup = document.getElementById('setup');
    var setupOn = setup && !setup.classList.contains('hidden') &&
      getComputedStyle(setup).display !== 'none';
    var entry = setupOn && setup.querySelector('.enHead');
    var job = setupOn && !entry;
    var authCard = document.getElementById('authCard');
    var cover = document.getElementById('coverScreen');
    var rel = document.querySelector('.relPage');
    var orgSub = !!(window.__vacView || window.__orgTable ||
      document.querySelector('[data-orgdeptwrap] .orgSecs'));
    var pg = page();
    return { modal: modal, entry: entry, job: job,
      auth: visible(authCard), cover: !!(cover && cover.classList.contains('on')),
      rel: rel, orgSub: orgSub, page: pg,
      secondary: MORE_PAGES.indexOf(pg) >= 0 };
  }
  function syncBtn() {
    var c = context();
    var show = !c.modal && !c.entry && !c.auth && !c.cover && (!c.rel || ['plan','life','news'].indexOf(c.page) >= 0) && (!document.querySelector('.orgFilter') || ['plan','life','news'].indexOf(c.page) >= 0) && /* FIX3E F10 组织页只用面包屑行返回，悬浮胶囊不叠筛选行 */
      ((MAIN_PAGES.indexOf(c.page) < 0 && (c.secondary || c.job || c.orgSub)) || ['plan','life','news'].indexOf(c.page) >= 0);
    btn.classList.toggle('on', !!show);
    document.body.classList.toggle('navBackOn', !!(show && c.secondary && !c.job));
    if (show) {
      var top = document.querySelector('.top');
      var inGame = top && getComputedStyle(top).display !== 'none' && !c.job;
      btn.style.top = inGame
        ? (top.getBoundingClientRect().height + 8) + 'px'
        : 'calc(12px + env(safe-area-inset-top))';
    }
    return c;
  }
  window.__registerDomTick('syncBtn',syncBtn);

  function pushHistory() {
    try { history.pushState({ navDepth: historyDepth + 1 }, ''); historyDepth++; } catch (e) {}
  }
  function consumeHistory() {
    if (historyDepth <= 0) return;
    historyDepth--; suppressPop++;
    try { history.back(); } catch (e) { suppressPop--; }
  }
  try {
    history.replaceState({ navBase: 1 }, '');
    history.pushState({ navGuard: 1 }, '');
    historyDepth = 1;
  } catch (e) {}

  function closeModalUi() {
    var x = document.querySelector('#modalHost .modal .x');
    if (x) x.click();
    else {
      var host = document.getElementById('modalHost');
      if (host) host.innerHTML = '';
    }
  }
  function rerender() {
    if (window.__navState && __navState.renderGame) __navState.renderGame();
  }
  function goPage(pg, scroll) {
    if (window.__navState) { __navState.setPage(pg); rerender(); }
    setTimeout(function () { window.scrollTo(0, scroll || 0); }, 30);
  }
  function jobBackConfirm() {
    if (window.__modal) {
      __modal('返回修改登记？',
        '<p style="line-height:1.8">返回入仕登记修改信息？已选岗位会保留，重新确认登记后可继续选岗；' +
        '已填写的登记草稿不会丢失。</p>',
        [{ n: '继续选岗', c: 'ghost', fn: function () {} },
         { n: '返回修改登记', c: 'primary', fn: function () {
            if (window.__navState) __navState.renderSetup();
            window.scrollTo(0, 0);
          } }]);
    } else if (window.__navState) __navState.renderSetup();
  }
  function doBack(source) {
    var now = Date.now();
    if (now - lastBackAt < 450) return 'locked';
    lastBackAt = now;
    var c = context();
    if (c.modal) {
      if (source === 'popstate') closingViaPop = true;
      closeModalUi();
      if (source !== 'popstate') consumeHistory();
      return 'modal';
    }
    if (c.entry) {
      var close = document.querySelector('.enClose');
      if (close) close.click(); /* 弹出草稿保留/放弃确认，文案与行为一致 */
      return 'entry-confirm';
    }
    if (c.job) { jobBackConfirm(); return 'job-confirm'; }
    if (c.auth) {
      var ac = document.getElementById('authClose');
      if (ac) ac.click();
      if (source === 'popstate') pushHistory();
      return 'auth-cover';
    }
    if (c.rel) {
      var rb = document.querySelector('[data-relback]');
      if (rb) rb.click();
      if (source !== 'popstate') consumeHistory();
      return 'rel';
    }
    if (c.orgSub && c.page === 'org') {
      window.__vacView = false; window.__orgTable = false;
      if (window.__orgOpen) window.__orgOpen = {};
      rerender();
      if (source !== 'popstate') consumeHistory();
      return 'org-sub';
    }
    if (c.secondary) {
      var prev = stack.pop();
      goPage(prev ? prev.page : 'more', prev ? prev.scroll : 0);
      if (source !== 'popstate') consumeHistory();
      return 'secondary';
    }
    if (['plan','life','news'].indexOf(c.page) >= 0) { goPage('task', 0); return 'main-secondary'; }
    /* 主页/封面：留在游戏内，不退出、不丢存档 */
    if (source === 'popstate') pushHistory();
    return 'stay';
  }
  btn.addEventListener('click', function () { doBack('ui'); });
  window.addEventListener('popstate', function () {
    if (suppressPop > 0) { suppressPop--; return; }
    if (historyDepth > 0) historyDepth--;
    doBack('popstate');
  });

  /* 导航点击：记录上一页与滚动位置，二级页入栈并推 history */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t.closest) return;
    var main = t.closest('[data-maintab]');
    var nav = t.closest('[data-nav],[data-navto],[data-relentry]');
    var orgSubClick = t.closest('[data-orgtable],[data-orgdept]');
    if (main) {
      stack = [];
      setTimeout(function () {
        while (historyDepth > 1) consumeHistory();
      }, 0);
      return;
    }
    if (nav) {
      var prevPage = page(), prevScroll = window.scrollY;
      setTimeout(function () {
        var np = page();
        if (MORE_PAGES.indexOf(np) >= 0 && np !== prevPage) {
          stack.push({ page: prevPage, scroll: prevScroll });
          pushHistory();
        }
        syncBtn();
      }, 0);
    }
    if (orgSubClick) {
      setTimeout(function () {
        var c = context();
        if (c.orgSub) pushHistory();
        syncBtn();
      }, 0);
    }
  }, true);

  /* 弹窗开关：推/消费 history + 锁滚动/恢复滚动 */
  var host = document.getElementById('modalHost');
  if (host && window.MutationObserver) {
    new MutationObserver(function () {
      var open = !!host.querySelector('.modal');
      if (open && !modalWasOpen) {
        savedScroll = window.scrollY;
        document.documentElement.style.overflow = 'hidden';
        document.documentElement.style.overscrollBehavior = 'none';
        pushHistory();
      } else if (!open && modalWasOpen) {
        document.documentElement.style.overflow = '';
        document.documentElement.style.overscrollBehavior = '';
        if (Math.abs(window.scrollY - savedScroll) > 2) window.scrollTo(0, savedScroll);
        if (closingViaPop) closingViaPop = false;
        else consumeHistory();
      }
      modalWasOpen = open;
      syncBtn();
    }).observe(host, { childList: true, subtree: false });
  }
  /* 流程页出现：推一层 history，系统返回走确认而非退出 */
  setInterval(function () {
    var c = context();
    var flow = !!(c.entry || c.job);
    if (flow && !flowWasVisible) pushHistory();
    flowWasVisible = flow;
  }, 500);

  /* 关闭类按钮防连点 */
  var lastCloseAt = 0;
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t.closest) return;
    if (t.closest('.modal .x,.enClose,#authClose,[data-relback],[data-relclose]')) {
      var now = Date.now();
      if (now - lastCloseAt < 450) { e.preventDefault(); e.stopPropagation(); return; }
      lastCloseAt = now;
    }
  }, true);

  window.NAVBACK = { PAGES: PAGES, MORE_PAGES: MORE_PAGES, doBack: doBack,
    context: context, stack: function () { return stack.slice(); },
    historyDepth: function () { return historyDepth; } };

  /* 自检31：组织卡高/首屏人数 + 返回键覆盖 */
  if (window.REG && REG.selfcheck && !REG.__orgNavSelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var e = [], note = '';
      try {
        enhanceOrg();
        var leaders = Array.prototype.slice.call(document.querySelectorAll('.orgLeader'));
        var staff = Array.prototype.slice.call(document.querySelectorAll('.orgStaff'));
        if (leaders.length) {
          var maxL = Math.max.apply(null, leaders.map(function (x) {
            return x.getBoundingClientRect().height; }));
          if (maxL > 100.5) e.push('领导卡最高 ' + Math.round(maxL) + 'px > 100px');
          var bottomStack = 0;
          ['bottomBar', 'tabBar'].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) bottomStack += el.getBoundingClientRect().height;
          });
          var limit = window.innerHeight - bottomStack;
          var visibleN = leaders.filter(function (x) {
            var r = x.getBoundingClientRect();
            return r.top >= 0 && r.bottom <= limit;
          }).length;
          note = '领导卡最高' + Math.round(maxL) + 'px·首屏完整可见' + visibleN + '人';
          if (window.innerWidth <= 430 && window.innerHeight >= 800 && visibleN < 5 &&
              leaders[0].getBoundingClientRect().top < limit)
            e.push('组织首屏完整可见领导 ' + visibleN + ' 人 < 5 人');
        } else note = '组织页未打开（卡高/首屏由390截图验收）';
        if (staff.length) {
          var maxS = Math.max.apply(null, staff.map(function (x) {
            return x.getBoundingClientRect().height; }));
          if (maxS > 80.5) e.push('普通干部卡最高 ' + Math.round(maxS) + 'px > 80px');
          note += '·普通卡最高' + Math.round(maxS) + 'px';
        }
        if (!document.getElementById('navBackBtn')) e.push('全局返回键缺失');
        var missing = MORE_PAGES.filter(function (p) { return PAGES.indexOf(p) < 0; });
        if (missing.length) e.push('返回覆盖缺页：' + missing.join(','));
        note += '·返回覆盖' + PAGES.length + '类页面';
      } catch (err) { e = ['组织/返回自检异常：' + err.message]; }
      items.push({ id: 31,
        name: '组织卡压缩（领导≤100px/普通≤80px/首屏≥5人/兼任并入主职务行省略/标签≤2）' +
          '+全局返回（二级/流程/弹窗右上固定≥44px·系统返回手势同行为·弹窗锁滚动恢复）〔' + note + '〕',
        pass: !e.length, errors: e });
      return items;
    };
    REG.__orgNavSelfWrapped = true;
  }
  syncBtn();
})();

;

/* ============================================================
   空缺岗位与人物卡分离（P0）
   根因：VAC 的 REG.team 叠加层把空缺席位做成复制原任职人的对象
   （name 改「空缺」、vacant=true，但继承性别/学历/专业/性格等字段），
   组织卡判定未命中时按真人渲染，开卡入口又按姓名「空缺」找到该
   对象并补全年龄/婚姻/能力，生成名叫「空缺」的人物卡。
   修复：空缺是岗位状态不是人物——personId 为空、不进人物底册/
   婚恋/好感/统计；所有开卡入口遇 vacant 一律走岗位空缺卡；
   任免机关按行政区划类型（省/市/州/地区/盟/县/区）映射并全量校验。
   状态枚举（避免自相矛盾）：
     在岗 / 空缺 / 岗位空缺·主持工作（正式任职人空缺+主持人并存）
     / 已配备·主持工作（已正式任命、主持全面工作，不标空缺）
     / 拟任未到岗 / 免职待补 / 停职审查·岗位暂缺
   ============================================================ */
(function () {
  'use strict';
  if (window.__vacPost) return;
  window.__vacPost = true;
  var VP = window.VACPOST = {};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var LVN = ['科员级', '副科级', '正科级', '副处级', '正处级', '副厅级', '正厅级', '副部级', '正部级'];
  var RANK_RANGE = ['二级科员至一级科员', '四级主任科员至二级主任科员', '二级主任科员至一级主任科员',
    '四级调研员至二级调研员', '二级调研员至一级调研员', '二级巡视员至一级巡视员',
    '一级巡视员', '副部级领导职务', '正部级领导职务'];
  VP.STATES = ['在岗', '空缺', '岗位空缺·主持工作', '已配备·主持工作',
    '拟任未到岗', '免职待补', '停职审查·岗位暂缺'];
  VP.isVacantPerson = function (p) {
    return !!p && (p.vacant === true || p.name === '空缺' ||
      /^vacant:/.test(String(p.personId || '')));
  };
  VP.statusOf = function (post) {
    if (!post) return '空缺';
    var txt = String(post.status || '') + String(post.stage || '');
    if (/停职|被审查|纪律审查/.test(txt)) return '停职审查·岗位暂缺';
    if (post.nomineeName || /拟任|任前公示/.test(txt)) return '拟任未到岗';
    var vacant = post.status === '空缺' || post.status === '空缺但有人主持工作' || !post.holderId;
    if (vacant) {
      if (post.hostName) return '岗位空缺·主持工作';
      if (/免职/.test(post.vacReason || '')) return '免职待补';
      return '空缺';
    }
    if (post.preside || /主持工作/.test(txt)) return '已配备·主持工作';
    return '在岗';
  };
  /* 行政区划类型前缀：自治州用州、地区用地区、盟用盟、县级市用市 */
  VP.regionPrefix = function (post) {
    var area = String(post.area || ''), title = String(post.title || '');
    if (/自治州$/.test(area) || /^州/.test(title)) return '州';
    if (/地区$/.test(area)) return '地区';
    if (/盟$/.test(area) || /^盟/.test(title)) return '盟';
    if (/^(北京|天津|上海|重庆)市$/.test(area)) return '市';
    if (post.scope === 'province') return '省';
    if (/^省/.test(title)) return '省';
    if (post.scope === 'city') return '市';
    if (/区$/.test(area) || /^区/.test(title)) return '区';
    if (/市$/.test(area) || /^市/.test(title)) return '市';
    return '县';
  };
  function parentPrefix(g, post) {
    if (post.scope === 'province') return '中央';
    if (post.scope === 'city') return '省';
    var city = (g && g.player && g.player.position && g.player.position.city) || '';
    if (/自治州$/.test(city)) return '州';
    if (/地区$/.test(city)) return '地区';
    if (/盟$/.test(city)) return '盟';
    return '市';
  }
  VP.organFor = function (g, post) {
    var p = VP.regionPrefix(post);
    var t = String(post.org || '') + String(post.title || '');
    if (/政协/.test(t))
      return p === '地区' ? '地区政协工作委员会（协商）' : p + '政协常委会（协商）';
    if (/人大/.test(t)) return p + '人民代表大会 / ' + p + '人大常委会';
    if (/法院|检察院/.test(t)) return p + '人大常委会（决定任命）';
    if (post.kind === 'seat' && /政府|省长|市长|州长|县长|区长|盟长|专员/.test(t))
      return p + '人大常委会（决定任命）';
    if (/纪委书记|监委主任/.test(t))
      return parentPrefix(g, post) + '纪委监委与' + p + '委共同办理';
    if (/党委书记|党工委书记|常委|组织部部长|宣传部部长|统战部部长|政法委书记/.test(t))
      return parentPrefix(g, post) + '委（' + parentPrefix(g, post) + '委组织部办理）';
    return p + '委（' + p + '委组织部办理）';
  };
  VP.stepsFor = function (post) {
    var p = VP.regionPrefix(post);
    var t = String(post.org || '') + String(post.title || '');
    if (/政协/.test(t)) return ['协商提名', '组织考察', p + '委集体讨论',
      (p === '地区' ? '地区政协工作委员会协商' : p + '政协常委会协商决定（常委会表决）'), '正式任职交接'];
    if (/人大/.test(t)) return ['组织形成人选方案', '民主推荐', '组织考察', p + '委集体讨论',
      p + '人民代表大会选举 / ' + p + '人大常委会任命（表决）', '正式任职交接'];
    if (/法院|检察院/.test(t) || (post.kind === 'seat' && /政府|省长|市长|州长|县长|区长/.test(t)))
      return ['组织形成人选方案', '民主推荐', '组织考察', p + '委集体讨论',
        p + '人大常委会决定任命（表决）', '正式任职交接'];
    return ['组织形成人选方案', '民主推荐', '组织考察', p + '委（党组）集体讨论',
      '任前公示', '正式任职交接（不经人大/政协常委会表决）'];
  };
  VP.qualFor = function (post) {
    if (post.qual) return post.qual;
    var lv = post.levelNum || 0;
    return '须具备' + (LVN[Math.max(0, lv - 1)]) + '以上任职经历，任现职年限、基层与岗位经历符合规定，' +
      '考核称职以上，廉洁无未结问题线索，符合任职回避与干部管理权限。最终由组织按程序研究决定。';
  };
  VP.auditOrgans = function (g, repair) {
    var posts = g && g.vac && g.vac.posts
      ? Object.keys(g.vac.posts).map(function (k) { return g.vac.posts[k]; }) : [];
    var bad = [];
    posts.forEach(function (post) {
      var expect = VP.organFor(g, post);
      if (post.organ !== expect) {
        bad.push({ postId: post.postId, title: (post.area || '') + post.title,
          actual: post.organ || '（空）', expect: expect });
        if (repair) post.organ = expect;
      }
    });
    return { total: posts.length, mismatch: bad.length, samples: bad.slice(0, 8) };
  };
  /* 旧档清洗：删除已生成的「空缺」假人物，岗位恢复空缺，真人不受影响 */
  VP.cleanFakePersons = function (g) {
    var removed = [];
    if (!g) return removed;
    if (Array.isArray(g.candidates)) {
      g.candidates = g.candidates.filter(function (c) {
        if (VP.isVacantPerson(c)) { removed.push('候选:' + (c.title || c.role || '')); return false; }
        return true;
      });
    }
    if (g.__roster && Array.isArray(g.__roster.list)) {
      g.__roster.list = g.__roster.list.filter(function (x) {
        if (VP.isVacantPerson(x)) { removed.push('关系名册:' + (x.title || '')); return false; }
        return true;
      });
    }
    if (g.vac && g.vac.posts) {
      Object.keys(g.vac.posts).forEach(function (k) {
        var post = g.vac.posts[k];
        if (post.holderName === '空缺' || /^vacant:/.test(String(post.holderId || ''))) {
          post.holderId = ''; post.holderName = ''; post.holderSnap = null;
          if (post.status === '在岗') post.status = post.hostName ? '空缺但有人主持工作' : '空缺';
          removed.push('岗位holder:' + post.postId);
        }
      });
    }
    ['npcMeta'].forEach(function (key) {
      if (!g[key]) return;
      Object.keys(g[key]).forEach(function (id) {
        if (/^vacant:/.test(id)) { delete g[key][id]; removed.push(key + ':' + id); }
      });
    });
    if (g.romance) {
      ['known', 'relations'].forEach(function (key) {
        if (!g.romance[key]) return;
        Object.keys(g.romance[key]).forEach(function (id) {
          if (/^vacant:/.test(id)) { delete g.romance[key][id]; removed.push('romance.' + key + ':' + id); }
        });
      });
      if (/^vacant:/.test(String(g.romance.partnerId || ''))) {
        g.romance.partnerId = null; removed.push('romance.partnerId');
      }
    }
    if (removed.length) {
      g.__vacClean = { count: removed.length, items: removed.slice(0, 20),
        at: (g.year || '') + '年' + (g.month || '') + '月' };
    }
    return removed;
  };

  var PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">' +
    '<rect width="96" height="96" rx="14" fill="#EFE9DC"/>' +
    '<circle cx="48" cy="36" r="15" fill="none" stroke="#B9AC93" stroke-width="3" stroke-dasharray="5 4"/>' +
    '<path d="M22 82c4-16 14-24 26-24s22 8 26 24" fill="none" stroke="#B9AC93" stroke-width="3" stroke-dasharray="5 4"/>' +
    '</svg>');
  VP.placeholder = PLACEHOLDER;

  function hostPersonId(g, post) {
    if (post.hostId) return post.hostId;
    if (post.hostName && window.FIX && FIX.byName) {
      var p = FIX.byName(g, post.hostName, post.hostTitle);
      if (p && !VP.isVacantPerson(p)) return p.personId;
    }
    return '';
  }
  VP.canSeeEligible = function (g) {
    var p = g.player || {}, pos = p.position || {};
    if ((p.level || 0) >= 2) return true;
    return /组织部|人事|干部科|人力资源/.test(String(pos.org || '') + String(pos.title || '') + String(pos.sec || ''));
  };
  VP.cardHtml = function (g, post) {
    var status = VP.statusOf(post);
    var lv = post.levelNum || 0;
    var prefix = VP.regionPrefix(post);
    var shortArea = String(post.area || '').replace(
      /(?:蒙古族|藏族|回族|维吾尔族|壮族|苗族|彝族|土家族|布依族|朝鲜族|满族|侗族|瑶族|白族|哈尼族|哈萨克族|傣族|黎族|傈僳族|佤族|畲族|拉祜族|水族|东乡族|纳西族|景颇族|柯尔克孜族|土族|达斡尔族|仫佬族|羌族|布朗族|撒拉族|毛南族|仡佬族|锡伯族|阿昌族|普米族|塔吉克族|怒族|乌孜别克族|俄罗斯族|鄂温克族|德昂族|保安族|裕固族|京族|塔塔尔族|独龙族|鄂伦春族|赫哲族|门巴族|珞巴族|基诺族|哈萨克|柯尔克孜|维吾尔)+自治州$/, '州');
    var fullTitle = !post.area ? post.title
      : String(post.title).indexOf(shortArea) === 0 ? post.title
      : String(post.title).indexOf(prefix) === 0
        ? shortArea + String(post.title).slice(prefix.length)
        : post.area + post.title;
    var hostId = hostPersonId(g, post);
    var rows = [
      ['岗位全称', fullTitle],
      ['所属单位', post.org || post.area || '—'],
      ['岗位级别', post.level || LVN[lv]],
      ['职级口径', '对应职级区间：' + RANK_RANGE[lv] + '（岗位级别口径，不对应具体人职级）'],
      ['当前状态', status + (post.stage ? ' · ' + post.stage : '')],
      ['空缺起始', post.vacDate || '本局开始时已空缺/待配备'],
      ['空缺原因', post.vacReason || '待补（组织酝酿中）'],
      ['主持工作', post.hostName
        ? (hostId ? '<a href="javascript:void(0)" data-fixperson="' + encodeURIComponent(hostId) +
            '" style="color:#6D5BD6;font-weight:400">' + esc(post.hostName) + '</a>' : esc(post.hostName)) +
          ' 主持工作（' + esc(post.hostTitle || '') + '，非正式任职，该岗位为' + esc(fullTitle) + '）'
        : '暂无主持人，由分管领导代管相关工作'],
      post.nomineeName ? ['拟任人选', esc(post.nomineeName) + '（待履行程序，未到岗，不按已任职显示）'] : null,
      /停职|审查/.test(status) ? ['原任职人去向', '原任职人停职接受审查，保留其人物档案（状态：停职），岗位暂缺待组织决定'] : null,
      ['任职资格', VP.qualFor(post)],
      ['补位程序', VP.stepsFor(post).join(' → ')],
      ['任免机关', VP.organFor(g, post)],
      ['岗位职责', post.duty || '按岗位职责分工主持/负责本单位相关工作']
    ].filter(Boolean);
    return '<div style="line-height:1.75">' +
      '<div style="display:flex;gap:12px;align-items:center;margin-bottom:10px">' +
      '<img src="' + PLACEHOLDER + '" alt="空位占位" style="width:64px;height:64px;border-radius:14px;flex:none">' +
      '<div><div style="font-size:20px;font-weight:400">' + esc(fullTitle) + '</div>' +
      '<div style="color:#8A827B;font-size:13.5px">' + esc(status) + ' · ' +
      esc(post.level || LVN[lv]) + ' · 职数 ' + (post.quota || 1) + ' 名</div>' +
      '<div style="color:#A97A2B;font-size:12.5px">这是岗位状态，不是人物档案</div></div></div>' +
      rows.map(function (kv) {
        return '<div class="kv"><span>' + kv[0] + '</span><span>' + kv[1] + '</span></div>';
      }).join('') + '</div>';
  };
  function resolvePost(g, ref) {
    if (!ref) return null;
    if (typeof ref === 'object' && ref.postId && g.vac && g.vac.posts[ref.postId])
      return g.vac.posts[ref.postId];
    var id = typeof ref === 'string' ? ref.replace(/^vacant:/, '')
      : (ref.vacPostId || String(ref.personId || '').replace(/^vacant:/, ''));
    if (id && g.vac && g.vac.posts[id]) return g.vac.posts[id];
    /* 按职务名找空缺岗位 */
    var title = typeof ref === 'object' ? ref.title : '';
    if (title && g.vac && g.vac.posts) {
      var hits = Object.keys(g.vac.posts).map(function (k) { return g.vac.posts[k]; })
        .filter(function (p) {
          return (p.status === '空缺' || p.status === '空缺但有人主持工作') &&
            (p.title === title || title.indexOf(p.title) >= 0 || p.title.indexOf(title) >= 0);
        });
      if (hits.length) return hits[0];
    }
    if (typeof ref === 'object' && ref.title) {
      return { postId: id || ('seat|' + ref.title), title: ref.title, org: ref.org || '',
        area: ref.area || '', scope: ref.scope || 'district',
        levelNum: ref.levelNum || 0, level: ref.level || LVN[ref.levelNum || 0],
        status: '空缺', vacReason: ref.vacReason || '待补', vacDate: ref.vacDate || '',
        hostName: ref.hostName || '', hostTitle: ref.hostTitle || '', quota: 1,
        duty: ref.duty || ref.supervise || '', kind: 'seat' };
    }
    return null;
  }
  VP.openCard = function (ref) {
    var g = window.G; if (!g) return false;
    if (window.VAC && VAC.ensure) { try { VAC.ensure(g); } catch (e) {} }
    VP.cleanFakePersons(g);
    var post = resolvePost(g, ref);
    if (!post) {
      if (window.__toast) __toast('该岗位当前空缺（岗位记录待同步），不生成人物档案');
      return false;
    }
    var btns = [{ n: '关闭', c: 'primary' },
      { n: '查看该单位组织架构', fn: function () {
          window.__orgViewScope = post.scope || window.__orgViewScope;
          var tab = document.querySelector('[data-maintab="org"]');
          if (tab) tab.click();
        } }];
    if (VP.canSeeEligible(g)) {
      btns.push({ n: '查看符合资格人选', fn: function () { VP.openEligible(post); } });
    }
    if (window.__modal) __modal('岗位空缺', VP.cardHtml(g, post), btns);
    return true;
  };
  VP.openEligible = function (post) {
    var g = window.G; if (!g) return;
    var pool = (window.FIX ? FIX.allPersons(g) : []).filter(function (p) {
      return !VP.isVacantPerson(p) && !p.isCandidate && !p.isPlayer &&
        (p.levelNum === post.levelNum - 1 || p.levelNum === post.levelNum) &&
        (p.age || 0) >= 18 && (p.age || 0) < 58;
    }).sort(function (a, b) {
      return (b.levelNum - a.levelNum) || ((a.age || 0) - (b.age || 0));
    }).slice(0, 10);
    var body = '<p class="sm dim" style="margin:0 0 8px">仅组织人事/领导岗位可见。以下为级别层次接近的干部名单，' +
      '只供了解梯队情况：是否符合资格须组织核查年限、经历、考核、廉洁与回避后按程序决定，不能点击任命。</p>' +
      (pool.length ? pool.map(function (p) {
        return '<button data-fixperson="' + encodeURIComponent(p.personId) + '" ' +
          'style="display:block;width:100%;text-align:left;border:1px solid #E7E0D4;border-radius:11px;' +
          'padding:10px 12px;margin-bottom:8px;background:#FFFDF8;cursor:pointer;min-height:44px">' +
          '<b>' + esc(p.name) + '</b> · ' + esc(p.title || '') + ' · ' + esc(p.level || LVN[p.levelNum] || '') +
          ' · ' + (p.age || '') + '岁<span style="display:block" class="sm dim">' +
          esc((function () {
            var org = String(p.org || ''), county = p.county || p.area || '';
            if (county && org.indexOf(county) !== 0 && org.charAt(0) === county.charAt(0))
              org = county + org.slice(1);
            return org;
          })()) + '（点开人物卡）</span></button>';
      }).join('') : '<p class="sm dim">当前底册中暂无级别层次接近的人选。</p>');
    if (window.__modal) __modal('符合资格人选（梯队参考）', body, [{ n: '关闭', c: 'primary' }]);
  };

  /* ---------- 入口拦截：遇 vacant 一律走空缺卡，不造人 ---------- */
  if (window.FIX && FIX.openPerson && !FIX.__vacWrapped) {
    var _openPerson = FIX.openPerson;
    FIX.openPerson = function (person, extra) {
      if (VP.isVacantPerson(person)) return VP.openCard(person);
      return _openPerson(person, extra);
    };
    var _openById = FIX.openById;
    FIX.openById = function (personId, extra) {
      if (/^vacant:/.test(String(personId || ''))) return VP.openCard(personId);
      return _openById(personId, extra);
    };
    var _allPersons = FIX.allPersons;
    FIX.allPersons = function (g) {
      return _allPersons(g).filter(function (p) { return !VP.isVacantPerson(p); });
    };
    FIX.__vacWrapped = true;
  }
  if (window.__openByName && !window.__openByName.__vacWrapped) {
    var _openByName = window.__openByName;
    var wrappedByName = function (name, title, extra) {
      if (name === '空缺' || (extra && VP.isVacantPerson(extra.person)))
        return VP.openCard((extra && extra.person) || { title: title, name: '空缺', vacant: true });
      return _openByName(name, title, extra);
    };
    wrappedByName.__vacWrapped = true;
    window.__openByName = wrappedByName;
  }
  if (window.ROM && ROM.allNpcs && !ROM.__vacWrapped) {
    var _allNpcs = ROM.allNpcs;
    ROM.allNpcs = function (g) {
      return _allNpcs(g).filter(function (p) { return !VP.isVacantPerson(p); });
    };
    ROM.__vacWrapped = true;
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t.closest) return;
    var card = t.closest('[data-orgperson]');
    if (card) {
      var nm = decodeURIComponent(card.getAttribute('data-orgperson') || '');
      var pid = decodeURIComponent(card.getAttribute('data-personid2') || '');
      if (nm === '空缺' || /^vacant:/.test(pid)) {
        e.preventDefault(); e.stopPropagation();
        VP.openCard(pid || { title: decodeURIComponent(card.getAttribute('data-title') || ''),
          name: '空缺', vacant: true });
        return;
      }
    }
    var link = t.closest('[data-cardname]');
    if (link && decodeURIComponent(link.getAttribute('data-cardname') || '') === '空缺') {
      e.preventDefault(); e.stopPropagation();
      VP.openCard({ title: decodeURIComponent(link.getAttribute('data-cardtitle') || ''),
        name: '空缺', vacant: true });
    }
  }, true);

  /* 组织列表空缺卡视觉修复：真人头像换空位占位、标签写清状态 */
  function enhanceVacCards() {
    document.querySelectorAll('.orgVacCard .av').forEach(function (av) {
      if (av.dataset.vacPh) return;
      av.dataset.vacPh = '1';
      av.innerHTML = '<img src="' + PLACEHOLDER + '" alt="空位占位" ' +
        'style="width:40px;height:40px;border-radius:50%">';
    });
    document.querySelectorAll('.orgLeader[data-orgperson]').forEach(function (card) {
      var nm = decodeURIComponent(card.getAttribute('data-orgperson') || '');
      var pid = decodeURIComponent(card.getAttribute('data-personid2') || '');
      if (nm !== '空缺' && !/^vacant:/.test(pid)) return;
      if (card.dataset.vacFixed) return;
      card.dataset.vacFixed = '1';
      card.classList.add('orgVacCard');
      var av = card.querySelector('.av');
      if (av) av.innerHTML = '<img src="' + PLACEHOLDER + '" alt="空位占位" ' +
        'style="width:40px;height:40px;border-radius:50%">';
      var sub = card.querySelector('.sub');
      var g = window.G;
      var post = g ? resolvePost(g, pid || { title: decodeURIComponent(card.getAttribute('data-title') || '') }) : null;
      if (sub) sub.textContent = post
        ? VP.statusOf(post) + (post.hostName ? ' · ' + post.hostName + '主持工作' : '') +
          (post.vacDate ? ' · 空缺于' + post.vacDate : '') + ' · 点看岗位空缺卡'
        : '岗位空缺 · 点看岗位空缺卡';
      var duty = card.querySelector('.duty');
      if (duty) duty.remove();
    });
  }
  window.__registerDomTick('enhanceVacCards',enhanceVacCards);
  enhanceVacCards();

  /* 进游戏自动清洗 + 任免机关修复一次 */
  var initTimer = setInterval(function () {
    if (window.G && G.player && G.player.position && G.player.position.org && !G.__vacPostInit) {
      G.__vacPostInit = true;
      try {
        if (window.VAC && VAC.ensure) VAC.ensure(G);
        VP.cleanFakePersons(G);
        var audit = VP.auditOrgans(G, true);
        G.__organAudit = audit;
      } catch (e) {}
      clearInterval(initTimer);
    }
  }, 800);

  /* 人名自动链接不得把「空缺」当人名链接 */
  var linkTimer = setInterval(function () {
    if (window.__linkNames && !window.__linkNames.__vacFiltered) {
      var _link = window.__linkNames;
      var wrapped = function (root) {
        _link(root);
        document.querySelectorAll('.nameLink').forEach(function (a) {
          if (a.textContent.trim() === '空缺') a.replaceWith(document.createTextNode('空缺'));
        });
      };
      wrapped.__vacFiltered = true;
      window.__linkNames = wrapped;
      clearInterval(linkTimer);
    }
  }, 600);

  /* 自检32：空缺不挂personId/不渲染人物卡/空缺卡无婚姻能力/任免机关层级 */
  if (window.REG && REG.selfcheck && !REG.__vacPostSelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      items.forEach(function (it) {
        if (it.id === 16 && it.errors) {
          it.errors = it.errors.filter(function (e) {
            return !/负责人 空缺.*不在统一底册/.test(e);
          });
          it.pass = !it.errors.length;
        }
      });
      var e = [], note = '';
      try {
        if (window.VAC && VAC.ensure) VAC.ensure(g);
        var cleaned = VP.cleanFakePersons(g);
        var organAudit = VP.auditOrgans(g, true);
        var posts = g.vac && g.vac.posts
          ? Object.keys(g.vac.posts).map(function (k) { return g.vac.posts[k]; }) : [];
        var vacant = posts.filter(function (p) {
          return p.status === '空缺' || p.status === '空缺但有人主持工作'; });
        vacant.forEach(function (p) {
          if (p.holderId || p.holderName)
            e.push('空缺岗位仍挂任职人 postId=' + p.postId + ' holder=' + (p.holderName || p.holderId));
        });
        var persons = window.FIX ? FIX.allPersons(g) : [];
        var fake = persons.filter(function (p) { return VP.isVacantPerson(p); });
        if (fake.length) e.push('人物底册含空缺假人物 ' + fake.length + ' 人');
        if (vacant.length) {
          var html = VP.cardHtml(g, vacant[0]);
          if (/婚姻状态|性格|能力|好感|有对象|恋爱/.test(html))
            e.push('空缺卡含婚姻/性格/能力字段 postId=' + vacant[0].postId);
          if (html.indexOf('岗位空缺') < 0 && html.indexOf('空缺') < 0)
            e.push('空缺卡未标明岗位状态 postId=' + vacant[0].postId);
        }
        var after = VP.auditOrgans(g, false);
        if (after.mismatch) e.push('任免机关层级仍不匹配 ' + after.mismatch + ' 个：' +
          after.samples.map(function (x) { return x.postId + ' ' + x.actual + '≠' + x.expect; }).join('；'));
        note = '岗位表' + posts.length + '个·空缺' + vacant.length + '个·任免机关扫描' +
          organAudit.total + '个修复' + organAudit.mismatch + '个·清洗假人物' + cleaned.length + '处';
      } catch (err) { e = ['空缺自检异常：' + err.message]; }
      items.push({ id: 32,
        name: '空缺岗位与人物分离（vacant不挂personId·不进底册婚恋好感·空缺卡无头像性格婚姻能力·' +
          '主持/拟任/免职待补/停职状态枚举·任免机关按省市州地区盟县区层级映射全量扫描）〔' + note + '〕',
        pass: !e.length, errors: e });
      return items;
    };
    REG.__vacPostSelfWrapped = true;
  }
})();

;
window.__fix2Install && __fix2Install();
;

/* AV60头像180接入（FIX3 P0-1）：60身份x3阶段，同单位唯一，seed入存档 */
/* ============================================================
   AV60 半写实证件照头像模块 v2（条件整改版，可移植）
   60身份(m01-m30/f01-f30)×3阶段，avatars/thumb|hd/<id>-<stage>.webp
   - 分配以单位(orgId)为作用域唯一：同单位同性别每身份只用一次；
     同性别超30人溢出用异年龄段版本图（不与同单位已用图相同）并报告。
   - seed 权威存储在存档内：g.npcMeta[personId].avatarSeed/identityId
     + g.__av60 索引（orgUse/byPerson/moves/overflow，可由 npcMeta 重建）；
     玩家 g.player.avatar={type:'av60',identityId,avatarSeed}。
     localStorage av60_assign_v2 仅缓存镜像，可丢弃，不作权威。
   - 人员调动：身份尽量不变，仅与新单位已占用冲突时才换并记 moves。
   - 玩家身份在所属单位占用，NPC 分配绕开；上传头像不覆盖。
   - 回滚：?av60=off 或 localStorage av60_off=1 退旧36池，seed字段保留。
   rebase 接入点：把本文件内容以 <script> 注入 index.html <script>
/* ============================================================
   FIX3J 集中修复层 B01-B22 (F01/F02 不在本包)
   原则: 玩家任职写回与 NPC 同一份底册 (REG.team 席位 + VAC 岗位表
   + regOverrides), 三出口 (组织/政府网站/公文新闻) 同读底册。
   ============================================================ */
(function () {
  'use strict';
  if (window.__FIX3J__) return; window.__FIX3J__ = true;
  var GROWTHS = ['高校科研背景', '组织人事经历', '本地成长经历', '改革试点经历',
    '军转经历', '工程技术背景', '综合经历'];
  function hash(s) { var h = 2166136261; s = String(s || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h); }
  function growthOf(pid) { return GROWTHS[hash(pid + '|growth') % GROWTHS.length]; }

  /* ---------- B05/B06/B13 文本净化 ---------- */
  function cleanTxt(t) {
    if (typeof t !== 'string') return t;
    var s = t;
    s = s.replace(/纪律风险/g, '廉政风险');
    s = s.replace(/\s*·\s*编制表点名/g, '').replace(/编制表点名/g, '领导班子');
    /* 区划前缀只拼一次: 仁怀市市委->仁怀市委, 贵州省省住房->贵州省住房 */
    for (var i = 0; i < 3; i++) {
      s = s.replace(/([省市县区州盟旗])\1(?=委|政府|人大|政协|纪委|监委|住房|残联|总工会|妇女|工商联|团委|党委|发展|教育|公安|民政|财政|交通|水利|农业|商务|卫生|应急|审计|统计|林业|机关|国有|投资|政务|医疗|工业|科学|自然|生态|退役|文化|人力|司法|城市|市场监督|人民法院|人民检察院)/g, '$1');
    }
    s = s.replace(/(市)市市场监督/g, '$1市场监督');
    s = s.replace(/残联局长/g, '残联主席').replace(/残疾人联合会局长/g, '残疾人联合会主席');
    s = s.replace(/委员会主任主任/g, '委员会主任');
    /* B06 空缺不当人名 (数据层为主, 这里兜底) */
    s = s.replace(/(^|[。；：\s])空缺（([^）]+)）(?=走访|调研|主持|出席|参加|慰问|检查|部署|强调|要求|召开|赴)/g,
      '$1$2主持工作同志');
    s = s.replace(/(^|[。；：\s])(待定|暂无)（([^）]+)）(?=走访|调研|主持|出席|参加|慰问|检查|部署|强调|要求|召开|赴)/g,
      '$1$3主持工作同志');
    return s;
  }
  window.__F3J_CLEAN__ = cleanTxt;
  function cleanDeep(o, depth) {
    if (!o || depth > 6) return o;
    if (typeof o === 'string') return cleanTxt(o);
    if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) o[i] = cleanDeep(o[i], depth + 1); return o; }
    if (typeof o === 'object') {
      for (var k in o) {
        if (k === 'personId' || k === 'postId' || k === 'id') continue;
        if (typeof o[k] === 'string') o[k] = cleanTxt(o[k]);
        else if (o[k] && typeof o[k] === 'object') cleanDeep(o[k], depth + 1);
      }
    }
    return o;
  }

  /* ---------- 玩家岗位 -> 席位键 ---------- */
  function titleKeys(title) {
    var t = String(title || ''), keys = [];
    function add(k) { if (keys.indexOf(k) < 0) keys.push(k); }
    var parts = t.split(/[、，,；;]/).map(function (x) { return x.trim(); }).filter(Boolean);
    var hasGovHead = /(^|、)(省长|市长|县长|区长|州长|盟长|专员)$/.test(t) ||
      parts.some(function (p) { return /(省长|市长|县长|区长|州长|盟长)$/.test(p) && !/副/.test(p); });
    var hasExec = /常务副(省长|市长|县长|区长|州长|盟长|专员)/.test(t);
    parts.forEach(function (p) {
      if (/专职副书记/.test(p)) add('depSec');
      else if (/纪委书记/.test(p) && !/副/.test(p)) add('cdiSec');
      else if (/组织部部长/.test(p)) add('orgMin');
      else if (/宣传部部长/.test(p)) add('propMin');
      else if (/统战部部长|统一战线工作部部长/.test(p)) add('unitedMin');
      else if (/政法委书记/.test(p)) add('legalSec');
      else if (/(党委|省委|市委|县委|区委|州委|盟委)秘书长/.test(p)) add('partyOffice');
      else if (/办公室主任/.test(p) && /(党委|省委|市委|县委|区委|州委|盟委)/.test(p)) add('partyOffice');
      else if (/纪委副书记|监委副主任/.test(p)) add('cdiVice');
      else if (/纪委常委|监委委员/.test(p)) add('cdiMember');
      else if (/人大常委会副主任|人大副主任/.test(p)) add('npcVice');
      else if (/人大常委会主任/.test(p) && !/副/.test(p)) add('npcChair');
      else if (/人大秘书长/.test(p)) add('npcSecGen');
      else if (/政协副主席/.test(p)) add('cppccVice');
      else if (/政协主席/.test(p) && !/副/.test(p)) add('cppccChair');
      else if (/政协秘书长/.test(p)) add('cppccSecGen');
      else if (/政府副秘书长/.test(p)) add('govSecGen');
      else if (/政府秘书长|办公厅主任/.test(p)) add('govSecGen');
      else if (/人民法院副院长|法院副院长/.test(p)) add('courtVice');
      else if (/人民法院院长/.test(p)) add('courtPres');
      else if (/人民检察院副检察长|检察院副检察长/.test(p)) add('procVice');
      else if (/人民检察院检察长/.test(p)) add('procChief');
      else if (/总工会主席|工会主席/.test(p)) add('unionChair');
      else if (/团委书记/.test(p)) add('youthSec');
      else if (/妇联主席/.test(p)) add('womenChair');
      else if (/工商联主席/.test(p)) add('ficChair');
      else if (/常务副/.test(p)) add('exec');
      else if (/副(省长|市长|县长|区长|州长|盟长|专员)/.test(p)) add(/常委/.test(t) ? 'depGov1' : 'depGov');
      else if (/(省长|市长|县长|区长|州长|盟长|专员|自治区主席)$/.test(p)) add('govHead');
      else if (/(党委|省委|市委|县委|区委|州委|盟委)书记$/.test(p)) add('sec');
      else if (/副书记/.test(p) && !hasGovHead && !hasExec) add('depSec');
      /* 常委本身不是独立席: 与主职同席 (exec/orgMin/...), 纯常委无主职时不占班子席 */
    });
    return keys;
  }
  function playerTitles(g) {
    var p = g.player || {}, pos = p.position || {}, out = [];
    if (pos.title) out.push(pos.title);
    var conc = [];
    try { if (window.CONC && CONC.playerConcurrent) conc = CONC.playerConcurrent(g) || []; } catch (e) {}
    conc = conc.concat(p.concurrent || [], p.concurrentPosts || [], pos.concurrent || []);
    conc.forEach(function (c) {
      var t = typeof c === 'string' ? c : (c && c.title);
      if (t && out.indexOf(t) < 0) out.push(t);
    });
    return out;
  }
  function scopeOfPlayer(g, key) {
    var pos = (g.player && g.player.position) || {};
    var org = String(pos.org || '') + String(pos.title || '');
    if (pos.county && org.indexOf(pos.county) >= 0) return 'district';
    if (pos.province && org.indexOf(pos.province) >= 0 && !(pos.city && org.indexOf(pos.city) >= 0)) return 'province';
    if (pos.city && org.indexOf(pos.city) >= 0) return 'city';
    /* 按职级与席位级别就近: 县级市副处 exec 在 district, 地级副厅在 city */
    var lv = g.player.level || 0;
    if (key === 'sec' || key === 'govHead') return lv >= 7 ? 'province' : lv >= 5 ? 'city' : 'district';
    return lv >= 7 ? 'province' : lv >= 5 ? 'city' : 'district';
  }
  var SEAT_GROUPS = { cppccVice: ['cppccVice1', 'cppccVice2', 'cppccVice3'],
    npcVice: ['npcVice1', 'npcVice2', 'npcVice3'],
    cdiVice: ['cdiVice1', 'cdiVice2'], cdiMember: ['cdiMember1', 'cdiMember2'],
    depGov: ['depGov2', 'depGov3', 'depGov4'] };
  function resolveSeatKey(g, sc, group, title, allKeys) {
    var cands = SEAT_GROUPS[group];
    if (!cands) return group;
    /* 统战部长兼政协副主席固定第三席（兼任席），不抢专职副主席席位 */
    if (group === 'cppccVice' && allKeys.indexOf('unitedMin') >= 0) return 'cppccVice3';
    var pos = (g.player && g.player.position) || {};
    var saved = pos.__seatChoice;
    if (saved && saved.scope === sc && saved.group === group &&
        saved.title === title && cands.indexOf(saved.key) >= 0) return saved.key;
    var area = sc === 'district' ? pos.county : sc === 'city' ? pos.city : pos.province;
    var posts = (g.vac && g.vac.posts) ? Object.values(g.vac.posts) : [];
    function postOf(k) {
      return posts.find(function (x) {
        return x.scope === sc && x.key === k && (!area || x.area === area ||
          (x.path || '').indexOf(area) >= 0);
      });
    }
    var pick = null;
    cands.forEach(function (k) { var x = postOf(k);
      if (!pick && x && x.holderId === 'player') pick = k; });
    if (!pick) cands.forEach(function (k) { var x = postOf(k);
      if (!pick && x && /空缺|待补|暂缺/.test(x.status || '')) pick = k; });
    if (!pick) pick = cands[0];
    try { pos.__seatChoice = { scope: sc, group: group, title: title, key: pick }; } catch (e) {}
    return pick;
  }
  function playerSeatSet(g) {
    var set = {}; /* scope|key -> title */
    var titles = playerTitles(g);
    var allKeys = [];
    titles.forEach(function (t) { titleKeys(t).forEach(function (k) {
      if (allKeys.indexOf(k) < 0) allKeys.push(k); }); });
    titles.forEach(function (t) {
      titleKeys(t).forEach(function (k0) {
        var sc = scopeOfPlayer(g, k0);
        var k = resolveSeatKey(g, sc, k0, t, allKeys);
        if (!set[sc + '|' + k]) set[sc + '|' + k] = t;
      });
    });
    return set;
  }

  /* ---------- 原任 NPC 免职记录 (B02-3/B02-6) ---------- */
  function recordFormer(g, former, postTitle, scope, area) {
    if (!former || !former.personId || former.personId === 'player') return null;
    if (/^空缺|待定|暂无/.test(former.name || '')) return null;
    g.vac = g.vac || {}; g.vac.formerPeople = g.vac.formerPeople || {};
    g.vac.personStatus = g.vac.personStatus || {};
    g.__fix3jDisplaced = g.__fix3jDisplaced || {};
    var mark = former.personId + '|' + (g.year||'') + '-' + (g.month||'');
    var date = (g.year || '') + '年' + (g.month || '') + '月';
    var rec = g.vac.formerPeople[former.personId] || Object.assign({}, former);
    rec.resumeAdd = rec.resumeAdd || [];
    if (!g.__fix3jDisplaced[mark]) {
      g.__fix3jDisplaced[mark] = date;
      var line = date + ' 免去' + postTitle + '职务，交流任职（玩家到任，组织调整）';
      if (rec.resumeAdd.indexOf(line) < 0) rec.resumeAdd.push(line);
      rec.formerTitle = postTitle; rec.formerArea = area; rec.leftDate = date;
      rec.status = '免职交流';
      g.vac.personStatus[former.personId] = '免职交流';
      g.vac.chronicle = g.vac.chronicle || [];
      g.vac.chronicle.unshift({ date: date, kind: '人事任免',
        text: former.name + '免去' + area + postTitle + '职务，交流任职；' +
          (g.player.name || '玩家') + '到任' + postTitle + '。' });
      if (g.vac.chronicle.length > 200) g.vac.chronicle.length = 200;
      g.vac.msgs = g.vac.msgs || [];
      var mid = 'f3j-' + hash(mark);
      if (!g.vac.msgs.some(function (m) { return m.id === mid; })) {
        g.vac.msgs.unshift({ id: mid, kind: '人事任免', read: false, date: date,
          title: former.name + '免职交流，' + (g.player.name || '') + '到任' + postTitle,
          scope: scope, area: area });
      }
      g.__fix3jMigrationNote = '岗位重复已修复：原任' + former.name + '（' + postTitle +
        '）已补免职交流记录并移出该岗，现任以你为准。';
    }
    g.vac.formerPeople[former.personId] = rec;
    return rec;
  }

  /* ---------- B09 党政镜像 + B12 成长背景 + 标题净化 ---------- */
  function mirrorSeat(seat, scope, area) {
    if (!seat) return;
    var c = /省$/.test(area) ? '省' : /自治区$/.test(area) ? '自治区' :
      /州$/.test(area) ? '州' : /盟$/.test(area) ? '盟' :
      /区$/.test(area) ? '区' : /县$/.test(area) ? '县' : /旗$/.test(area) ? '旗' : '市';
    var party = c === '自治区' ? '自治区党委' : c + '委';
    var gov = c === '自治区' ? '自治区政府' : c + '政府';
    seat.concurrentPosts = (seat.concurrentPosts || []).filter(function (x) { return x && x.title; });
    function ensureConc(title, org) {
      if (!seat.concurrentPosts.some(function (x) { return x.title === title; }))
        seat.concurrentPosts.push({ title: title, org: org || gov, area: area, preside: true });
    }
    function dropConc(re) {
      seat.concurrentPosts = seat.concurrentPosts.filter(function (x) { return !re.test(x.title); });
    }
    if (seat.postKey === 'govHead') {
      var head = c === '省' ? '省长' : c === '自治区' ? '自治区主席' : c === '州' ? '州长' :
        c === '盟' ? '盟长' : c === '区' ? '区长' : c === '县' ? '县长' : c === '旗' ? '旗长' : '市长';
      seat.title = party + '副书记、' + head;
      if (seat.mainPost) seat.mainPost.title = seat.title;
      dropConc(/副书记/); ensureConc(gov + '党组书记', gov);
    } else if (seat.postKey === 'exec') {
      var exec = '常务副' + (c === '省' ? '省长' : c === '自治区' ? '主席' : c === '州' ? '州长' :
        c === '盟' ? '盟长' : c === '区' ? '区长' : c === '县' ? '县长' : c === '旗' ? '旗长' : '市长');
      seat.title = party + '常委、' + gov + exec;
      if (seat.mainPost) seat.mainPost.title = seat.title;
      dropConc(/常委|常务副/); ensureConc(gov + '党组副书记', gov);
    }
    seat.title = cleanTxt(seat.title || '');
    seat.concurrentPosts.forEach(function (x) { x.title = cleanTxt(x.title); });
    if (seat.name && !seat.isPlayer) {
      seat.growth = growthOf(seat.personId || seat.name);
      seat.faction = seat.growth;
    }
    if (seat.marital !== undefined) delete seat.marital;
  }

  /* ---------- 底册同步: 席位层 ---------- */
  var syncing = {};
  function syncTeam(g, scope, team) {
    if (!g || !team || !team.byKey || syncing[scope]) return team;
    syncing[scope] = true;
    try {
      var area = team.area || '';
      /* 1) regOverrides 正确解析 scope|path...|key (旧代码 parts[1]===path
            在市/县层永不命中, NPC 补位覆盖失效) */
      var ov = g.regOverrides || {};
      Object.keys(ov).forEach(function (k) {
        var parts = k.split('|');
        if (parts[0] !== scope) return;
        var key = parts[parts.length - 1];
        var path = parts.slice(1, -1).join('|');
        if (team.path && path !== team.path) return;
        var seat = team.byKey[key];
        if (seat && ov[k] && ov[k].personId !== 'player')
          Object.assign(seat, ov[k], { postKey: key });
      });
      /* 2) 玩家占席写回 (覆盖 NPC/空缺, 原任免职记录) */
      var set = playerSeatSet(g);
      Object.keys(set).forEach(function (sk) {
        var sc = sk.split('|')[0], key = sk.split('|')[1];
        if (sc !== scope) return;
        var seat = team.byKey[key];
        if (!seat) return;
        var former = (seat.personId && seat.personId !== 'player' &&
          !/^空缺/.test(seat.name || '')) ? Object.assign({}, seat) : null;
        var p = g.player;
        Object.assign(seat, {
          personId: 'player', name: p.name || '你', isPlayer: true,
          age: p.age, sex: p.sex, edu: p.edu, major: p.major || seat.major,
          vacant: false, hostName: '', hostTitle: '',
        });
        if (seat.mainPost) seat.mainPost.title = set[sk];
        mirrorSeat(seat, scope, area);
        /* cols 席位是 byKey 副本: 玩家占席必须同步副本, 否则组织/政府网站仍显示原NPC */
        (team.cols || []).forEach(function (col) {
          (col.seats || []).forEach(function (cs) {
            if (cs.postKey === key) Object.assign(cs, {
              personId: 'player', name: p.name || '你', isPlayer: true,
              age: p.age, sex: p.sex, edu: p.edu, vacant: false,
              hostName: '', hostTitle: '' });
          });
        });
        if (former) recordFormer(g, former, cleanTxt(seat.title), scope, area);
        /* 写回覆盖表, 与 NPC 同一份底册 */
        g.regOverrides = g.regOverrides || {};
        g.regOverrides[scope + '|' + (team.path || area) + '|' + key] = {
          personId: 'player', name: p.name, age: p.age, sex: p.sex, edu: p.edu,
          major: p.major, isPlayer: true, title: seat.title,
          level: seat.level, levelNum: seat.levelNum, lv: seat.levelNum,
        };
      });
      /* 3) 全部席位镜像/净化/成长背景 */
      Object.keys(team.byKey).forEach(function (k) {
        var s = team.byKey[k]; s.postKey = s.postKey || k;
        mirrorSeat(s, scope, area);
      });
      /* 4) 机构负责人: 兼任占岗写回 + 空缺互斥 (B04) */
      syncDepts(g, scope, team);
    } catch (e) { window.__F3J_SYNC_ERR__ = String(e && e.message || e); }
    syncing[scope] = false;
    return team;
  }
  function deptHeadTitle(deptName) {
    var n = String(deptName || '');
    if (/残联|残疾人联合会/.test(n)) return n.replace(/残联$/, '残疾人联合会') + '主席';
    if (/政协.*经济委员会$/.test(n) || /经济委员会$/.test(n)) return n + '主任';
    if (/厅$/.test(n)) return n + '厅长';
    if (/局$/.test(n)) return n + '局长';
    if (/委员会$/.test(n)) return n + '主任';
    if (/部$/.test(n)) return n + '部长';
    if (/办公室$|办公厅$/.test(n)) return n + '主任';
    if (/总工会$|妇女联合会$|工商联$|红十字会$/.test(n)) return n + '主席';
    if (/团.*委$/.test(n)) return n + '书记';
    return n + '负责人';
  }
  function syncDepts(g, scope, team) {
    var area = team.area || '';
    /* 常委兼任机构正职 -> 该机构负责人就是本人, 不得同时空缺 */
    var concHeads = {}; /* deptName -> seat */
    Object.keys(team.byKey).forEach(function (k) {
      var s = team.byKey[k];
      (s.concurrentPosts || []).forEach(function (c) {
        if (c.org) concHeads[c.org] = s;
      });
      /* 主职本身是机构正职 (组织部部长等) */
      if (s.mainPost && s.mainPost.org) concHeads[s.mainPost.org] = s;
    });
    (team.cols || []).forEach(function (col) {
      (col.depts || []).forEach(function (d) {
        d.name = cleanTxt(d.name);
        var holder = concHeads[d.name] ||
          Object.keys(concHeads).filter(function (o) {
            return o && (d.name.indexOf(o) >= 0 || o.indexOf(d.name) >= 0);
          }).map(function (o) { return concHeads[o]; })[0];
        var post = null;
        try { if (window.VAC && VAC.deptPost) post = VAC.deptPost(g, scope, d.name); } catch (e) {}
        if (holder && holder.name && !/^空缺/.test(holder.name)) {
          d.head = Object.assign({}, holder, {
            deptTitle: deptHeadTitle(d.name), deptRole: holder.isPlayer ? '主职' : '兼任',
            title: deptHeadTitle(d.name),
          });
          if (post && (post.status !== '在岗' || post.holderId !== holder.personId)) {
            if (post.holderId && post.holderId !== holder.personId && post.holderId !== 'player')
              recordFormer(g, { personId: post.holderId, name: post.holderName },
                deptHeadTitle(d.name), scope, area);
            post.status = '在岗'; post.holderId = holder.personId;
            post.holderName = holder.name; post.hostId = ''; post.hostName = '';
            /* LONGTASK1229 holderSnap 必须同步写, 否则存档瘦身删 holderName 后姓名丢失 */
            post.holderSnap = { personId: holder.personId, name: holder.name,
              sex: holder.sex, age: holder.age, level: holder.level,
              levelNum: holder.levelNum, title: deptHeadTitle(d.name), org: d.name };
            post.hostTitle = ''; post.vacDate = ''; post.stage = '';
          }
        } else if (post && /空缺/.test(post.status || '') &&
                   d.head && d.head.name && !/^空缺/.test(d.head.name)) {
          post.status = '在岗'; post.holderId = d.head.personId || '';
          post.holderName = d.head.name; post.hostId = ''; post.hostName = '';
          post.hostTitle = ''; post.vacDate = ''; post.stage = '';
          /* LONGTASK1229 */
          post.holderSnap = { personId: d.head.personId, name: d.head.name,
            sex: d.head.sex, age: d.head.age, level: d.head.level,
            levelNum: d.head.levelNum, title: deptHeadTitle(d.name), org: d.name };
        } else if (post && post.status === '在岗' && post.holderId) {
          if (!post.holderName && !(post.holderSnap && post.holderSnap.name)
              && d.head && d.head.name) {
            /* LONGTASK1229 旧档部门负责人姓名已丢失: 以确定性生成负责人治愈岗位表 */
            post.holderId = d.head.personId || post.holderId;
            post.holderName = d.head.name;
            post.holderSnap = { personId: post.holderId, name: d.head.name,
              sex: d.head.sex, age: d.head.age, level: d.head.level,
              levelNum: d.head.levelNum, title: deptHeadTitle(d.name), org: d.name };
          }
          if (!d.head || d.head.personId !== post.holderId) {
            var snap = post.holderSnap || {};
            d.head = Object.assign({}, snap, {
              personId: post.holderId,
              name: post.holderName || snap.name || (d.head && d.head.name) || '',
              isPlayer: post.holderId === 'player',
              deptTitle: deptHeadTitle(d.name), title: deptHeadTitle(d.name),
            });
          }
        }
        if (d.head) {
          d.head.deptTitle = deptHeadTitle(d.name);
          if (d.head.marital !== undefined) delete d.head.marital;
          if (d.head.name && !d.head.isPlayer) {
            d.head.growth = growthOf(d.head.personId || d.head.name);
            d.head.faction = d.head.growth;
          }
        }
        (d.secs || []).forEach(function (sc) {
          if (sc.person) {
            if (sc.person.marital !== undefined) delete sc.person.marital;
            if (sc.person.name && !sc.person.isPlayer) {
              sc.person.growth = growthOf(sc.person.personId || sc.person.name);
              sc.person.faction = sc.person.growth;
            }
          }
        });
      });
    });
  }

  /* ---------- 底册同步: VAC 岗位表层 ---------- */
  function pickHost(g, post, teams, hostCount) {
    var scope = post.scope, team = teams[scope];
    if (!team) return null;
    var cands = [];
    function push(person, why, prio) {
      if (!person || !person.name || /^空缺|待定|暂无/.test(person.name)) return;
      if (person.personId === post.holderId) return;
      if ((hostCount[person.personId || person.name] || 0) >= 2) return;
      cands.push({ person: person, why: why, prio: prio });
    }
    /* 1) 本机构副职主持 (副部长/副厅长等, 表述清楚); 秘书长空缺由副秘书长(兼办公厅主任)主持 */
    var _secGenDept = { partyOffice: /党委办公室$|办公厅$/, govSecGen: /政府办公室$/,
      npcSecGen: /人大常委会办公室$/, cppccSecGen: /政协办公室$/ };
    (team.cols || []).forEach(function (col) {
      (col.depts || []).forEach(function (d) {
        var isDeptPost = post.kind === 'dept' && (d.name === post.org || (post.org || '').indexOf(d.name) >= 0);
        var isSecGenPost = post.kind === 'seat' && _secGenDept[post.key] && _secGenDept[post.key].test(d.name);
        if (isDeptPost || isSecGenPost) {
          (d.deputies || []).forEach(function (dep, di) {
            push(Object.assign({}, dep, { title: dep.mainPost.title +
              ((dep.concurrentPosts || []).length ? '、' + dep.concurrentPosts[0].title : '') }),
              isSecGenPost ? '副秘书长顺位主持' : '本机构副职主持', di === 0 ? 1 : 1.5);
          });
        }
      });
    });
    /* 2) 分管领导: 政府口->常务/分管副职, 党口->专职副书记(仅党口), 纪检->纪委副书记 */
    var orgTxt = (post.org || '') + (post.title || '');
    var bk = team.byKey;
    if (/纪委|监委/.test(orgTxt)) { push(bk.cdiVice1, '分管领导', 2); push(bk.cdiSec, '上级主官', 3); }
    else if (/组织部|宣传部|统战|政法|党校|机关工委|巡察|编办|网信/.test(orgTxt)) {
      push(bk.depSec, '分管领导（党口）', 2); push(bk.sec, '上级主官', 3);
    } else if (/人大/.test(orgTxt)) { push(bk.npcVice1, '分管领导', 2); push(bk.npcChair, '上级主官', 3); }
    else if (/政协/.test(orgTxt)) { push(bk.cppccVice1, '分管领导', 2); push(bk.cppccChair, '上级主官', 3); }
    else if (/法院/.test(orgTxt)) { push(bk.courtVice, '分管领导', 2); push(bk.courtPres, '上级主官', 3); }
    else if (/检察/.test(orgTxt)) { push(bk.procVice, '分管领导', 2); push(bk.procChief, '上级主官', 3); }
    else {
      push(bk.depGov2, '分管领导', 2); push(bk.depGov3, '分管领导', 2);
      push(bk.exec, '分管领导', 2); push(bk.govHead, '上级主官', 3);
    }
    /* 3) 上级主官兜底 (禁止默认专职副书记) */
    push(bk.govHead, '上级主官', 4); push(bk.sec, '上级主官', 4);
    cands.sort(function (a, b) { return a.prio - b.prio; });
    return cands.length ? cands[0] : null;
  }
  var vacSyncing = false;
  function syncVac(g) {
    if (!g || !g.vac || !g.vac.posts || vacSyncing) return;
    vacSyncing = true;
    try {
      var teams = {};
      ['province', 'city', 'district'].forEach(function (sc) {
        try { teams[sc] = REG.team(g, sc); } catch (e) {}
      });
      var set = playerSeatSet(g);
      var posts = Object.values(g.vac.posts);
      posts.forEach(function (post) {
        post.title = cleanTxt(post.title || '');
        if (post.org) post.org = cleanTxt(post.org);
        var isPlayerSeat = post.kind === 'seat' && set[post.scope + '|' + post.key];
        if (isPlayerSeat) {
          if (post.holderId && post.holderId !== 'player')
            recordFormer(g, { personId: post.holderId, name: post.holderName },
              post.title, post.scope, post.area);
          post.status = '在岗'; post.holderId = 'player';
          post.holderName = g.player.name;
          post.holderSnap = Object.assign({}, post.holderSnap || {}, {
            personId: 'player', name: g.player.name, age: g.player.age,
            sex: g.player.sex, edu: g.player.edu, major: g.player.major,
            title: post.title, level: post.level, isPlayer: true });
          post.hostId = ''; post.hostName = ''; post.hostTitle = '';
          post.vacDate = ''; post.stage = ''; post.vacReason = '';
        } else if (post.holderId === 'player' && post.kind === 'seat' &&
                   g.player.position && g.player.position.title) {
          /* 玩家已离任: 席位进空缺/补员, 不再占岗 */
          post.status = '空缺'; post.holderId = ''; post.holderName = '';
          post.holderSnap = null;
          post.vacDate = (g.year || '') + '年' + (g.month || '') + '月';
          post.vacReason = '原任调离';
          g.vac.chronicle = g.vac.chronicle || [];
          g.vac.chronicle.unshift({ date: post.vacDate, kind: '岗位空缺',
            text: post.area + post.title + '因原任调离出现空缺，进入补员程序。' });
        }
      });
      /* 主持工作重派: 副职->分管->上级, 同一人最多主持2岗 */
      var hostCount = {};
      posts.filter(function (p) {
        return p.status === '空缺' || p.status === '空缺但有人主持工作';
      }).forEach(function (post) {
        var pick = pickHost(g, post, teams, hostCount);
        if (pick) {
          post.hostId = pick.person.personId || '';
          post.hostName = pick.person.name;
          post.hostTitle = cleanTxt(pick.person.title || '');
          post.hostWhy = pick.why;
          if (post.status === '空缺') post.status = '空缺但有人主持工作';
          var hk = pick.person.personId || pick.person.name;
          hostCount[hk] = (hostCount[hk] || 0) + 1;
        }
      });
      /* 未读去重: 同 postId+kind 只留最新一条未读; 历史种子消息标已读 */
      if (Array.isArray(g.vac.msgs)) {
        var seen = {};
        g.vac.msgs.forEach(function (m) {
          var k = (m.postId || m.title || '') + '|' + (m.kind || '');
          if (!m.read && seen[k]) m.read = true;
          if (!m.read) seen[k] = 1;
          if (m.title) m.title = cleanTxt(m.title);
        });
      }
      if (g.__fix3jMigrationNote && !g.__fix3jMigrationShown) {
        g.__fix3jMigrationShown = true;
        var note = g.__fix3jMigrationNote;
        setTimeout(function () { if (typeof window.toast==='function') window.toast(note); }, 1200);
      }
    } catch (e) { window.__F3J_VAC_ERR__ = String(e && e.message || e); }
    vacSyncing = false;
  }
  window.__F3J_SYNC__ = function (g) {
    g = g || window.G; if (!g) return;
    ['province', 'city', 'district'].forEach(function (sc) {
      try { REG.team(g, sc); } catch (e) {}
    });
    syncVac(g); sanitizeCandidates(g);
  };

  /* ---------- B07 相亲候选净化 ---------- */
  var SUR = '王李张刘陈杨黄赵吴周徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武莫贺赖龚文';
  var GIV_M = (window.FY&&FY.GIVEN_M)||[];
  var GIV_F = (window.FY&&FY.GIVEN_F)||[];
  function fixCandidate(g, c) {
    if (!c || typeof c !== 'object') return c;
    var pos = (g.player && g.player.position) || {};
    var county = pos.county || '', city = pos.city || '';
    if (!c.personId) c.personId = 'cand-' + hash(JSON.stringify(c).slice(0, 120));
    if (!c.name || /^空缺|待定|暂无$/.test(c.name)) {
      var h = hash(c.personId);
      var giv = c.sex === '女' ? GIV_F : GIV_M;
      c.name = SUR[h % SUR.length] + giv[Math.floor(h / 97) % giv.length];
    }
    ['org', 'title', 'role', 'unit', 'route', 'intro'].forEach(function (k) {
      if (typeof c[k] === 'string') {
        var v = c[k];
        if (county) v = v.replace(/本县|本区|本乡镇|本镇|本街道/g, county);
        if (city) v = v.replace(/本市/g, city);
        c[k] = cleanTxt(v);
      }
    });
    if (c.growth === undefined || c.faction !== undefined) {
      c.growth = growthOf(c.personId); c.faction = c.growth;
    }
    return c;
  }
  function sanitizeCandidates(g) {
    if (!g) return;
    ['candidates', 'candPool', 'romCandidates'].forEach(function (k) {
      if (Array.isArray(g[k])) g[k].forEach(function (c) { fixCandidate(g, c); });
    });
    if (g.romPool && Array.isArray(g.romPool.pool))
      g.romPool.pool.forEach(function (c) { fixCandidate(g, c); });
    if (g.partner) fixCandidate(g, g.partner);
    if (g.spouse) fixCandidate(g, g.spouse);
  }

  /* ---------- 包裹核心入口 ---------- */
  function wrap() {
    if (window.REG && REG.team && !REG.__f3j) {
      var _team = REG.team;
      REG.team = function (g, scope) {
        var team = _team.apply(this, arguments);
        try { syncTeam(g, scope, team); } catch (e) {}
        return team;
      };
      REG.__f3j = true;
    }
    if (window.VAC && !VAC.__f3j) {
      ['ensure', 'tick'].forEach(function (fn) {
        if (typeof VAC[fn] === 'function') {
          var orig = VAC[fn];
          VAC[fn] = function (g) {
            var r = orig.apply(this, arguments);
            try { syncVac(g || window.G); } catch (e) {}
            return r;
          };
        }
      });
      VAC.__f3j = true;
    }
    if (window.GW && GW.data && !GW.__f3j) {
      var _data = GW.data;
      GW.data = function (g, scope) {
        try { window.__F3J_SYNC__(g); } catch (e) {}
        var d = _data.apply(this, arguments);
        try {
          /* B06: 新闻/公文演员不得为空缺; B02: 玩家岗署名玩家 */
          var team = REG.team(g, scope);
          var actorFor = function (key, fallbackOrg) {
            var s = team.byKey[key];
            if (s && s.name && !/^空缺|待定|暂无/.test(s.name))
              return s.name + '（' + cleanTxt(s.title) + '）';
            var post = null;
            try { post = VAC.seatPost(g, scope, s); } catch (e) {}
            if (post && post.hostName) return post.hostName + '（主持工作）';
            return fallbackOrg || team.area;
          };
          var execActor = actorFor('exec', team.area + '人民政府');
          var headActor = actorFor('govHead', team.area + '人民政府');
          var secActor = actorFor('sec', team.area + '党委');
          (d.news || []).concat(d.docs || []).forEach(function (n) {
            ['title', 'body', 'author', 'speaker'].forEach(function (k) {
              if (typeof n[k] === 'string') {
                n[k] = n[k]
                  .replace(/空缺（[^）]*常务副[^）]*）/g, execActor)
                  .replace(/空缺（[^）]*(市长|县长|区长|州长|省长)[^）]*）/g, headActor)
                  .replace(/空缺（[^）]*书记[^）]*）/g, secActor)
                  .replace(/空缺（([^）]+)）/g, '$1主持工作同志')
                  .replace(/(待定|暂无)（([^）]+)）/g, '$2主持工作同志');
                n[k] = cleanTxt(n[k]);
              }
            });
            if (Array.isArray(n.body)) n.body = n.body.map(function (x) {
              return typeof x === 'string' ? cleanTxt(x
                .replace(/空缺（[^）]*常务副[^）]*）/g, execActor)
                .replace(/空缺（([^）]+)）/g, '$1主持工作同志')) : x;
            });
          });
          (d.leaders || []).forEach(function (l) {
            l.post = cleanTxt(l.post || '');
            if (l.conc) l.conc = l.conc.map(cleanTxt);
            if (!l.vacant && l.name) { delete l.marital; }
            if (l.vacant) {
              var s2 = team.byKey[l.seatKey || l.postKey];
              l.level = l.level || (s2 && s2.level) || '';
              l.quota = 1;
              var post2 = null;
              try { post2 = VAC.seatPost(g, scope,
                { seatKey: l.seatKey || l.postKey, postKey: l.postKey }); } catch (e) {}
              if (post2) {
                l.hostName = post2.hostName || l.hostName || '';
                l.hostTitle = post2.hostTitle || l.hostTitle || '';
                var vm = String(post2.vacDate || '').match(/(\d+)年(\d+)月/);
                l.vacMonths = vm ? Math.max(0, (g.year * 12 + g.month) -
                  (Number(vm[1]) * 12 + Number(vm[2]))) : (l.vacMonths || 0);
              }
            }
          });
          cleanDeep(d.depts || [], 0);
        } catch (e) { window.__F3J_GW_ERR__ = String(e && e.message || e); }
        return d;
      };
      GW.__f3j = true;
    }
    /* B08 履历称谓按区划类型 + 原任免职记录并入履历 */
    if (window.REG && REG.profile && !REG.__f3jProfile) {
      var _profile = REG.profile;
      REG.profile = function (g, person, opts) {
        var prof = _profile.apply(this, arguments);
        try {
          var pos = (g && g.player && g.player.position) || {};
          var area = (person && (person.area || (opts && opts.area))) || pos.county || '';
          var kind = /县级市|市$/.test(area) && person.scope === 'district' ? 'city'
            : /区$/.test(area) ? 'district' : /自治县$/.test(area) ? 'autocounty'
            : /旗$/.test(area) ? 'banner' : /自治州$/.test(area) ? 'prefecture'
            : /地区$/.test(area) ? 'region' : /盟$/.test(area) ? 'league'
            : /县$/.test(area) ? 'county' : 'city';
          var map = {
            city: [['副县长', '副市长'], ['县委书记', '市委书记'], ['县长', '市长'],
              ['县直部门', '市直部门'], ['县委', '市委'], ['县政府', '市政府']],
            district: [['副县长', '副区长'], ['县委书记', '区委书记'], ['县长', '区长'],
              ['县直部门', '区直部门'], ['乡镇党委书记', '街道党工委书记'],
              ['乡镇副镇长', '街道办事处副主任'], ['县委', '区委'], ['县政府', '区政府']],
            county: [], autocounty: [],
            banner: [['副县长', '副旗长'], ['县委书记', '旗委书记'], ['县长', '旗长'],
              ['县直部门', '旗直部门'], ['乡镇', '苏木乡镇'], ['县委', '旗委'], ['县政府', '旗政府']],
            prefecture: [['副市长', '副州长'], ['市委书记', '州委书记'], ['市长', '州长'],
              ['市直部门', '州直部门'], ['市委', '州委'], ['市政府', '州政府']],
            region: [['副市长', '副专员'], ['市委书记', '地委书记'], ['市长', '专员'],
              ['市直部门', '行署部门'], ['市委', '地委'], ['市政府', '行署']],
            league: [['副市长', '副盟长'], ['市委书记', '盟委书记'], ['市长', '盟长'],
              ['市直部门', '盟直部门'], ['市委', '盟委'], ['市政府', '盟行署']],
          }[kind] || [];
          function fixPost(t) {
            var v = String(t || '');
            map.forEach(function (pair) { v = v.split(pair[0]).join(pair[1]); });
            return cleanTxt(v);
          }
          if (prof && Array.isArray(prof.career))
            prof.career.forEach(function (c) { c.post = fixPost(c.post); });
          var former = g && g.vac && g.vac.formerPeople && person &&
            g.vac.formerPeople[person.personId];
          if (former && former.resumeAdd && prof && Array.isArray(prof.career)) {
            former.resumeAdd.forEach(function (line) {
              if (!prof.career.some(function (c) { return c.post === line; }))
                prof.career.push({ from: g.year, to: g.year, post: line });
            });
          }
          if (prof) { prof.growth = growthOf(person.personId || person.name); }
        } catch (e) {}
        return prof;
      };
      REG.__f3jProfile = true;
    }
    /* B08 直接领导带层级单位, 不得同名/本人 */
    if (window.REG && REG.seatLeader && !REG.__f3jLeader) {
      var _leader = REG.seatLeader;
      REG.seatLeader = function (g, person) {
        var lead = null;
        try { lead = _leader.apply(this, arguments); } catch (e) {}
        try {
          var pos = (g.player && g.player.position) || {};
          function climb(scope) {
            var team = REG.team(g, scope);
            var sec = team.byKey.sec;
            if (!sec) return null;
            return Object.assign({}, sec, {
              title: cleanTxt(team.area + sec.title.replace(/^[^市县区州盟省]*?(市委|县委|区委|州委|盟委|省委)/, '$1')),
              org: cleanTxt(team.area + (scope === 'province' ? '省委' :
                scope === 'city' ? '市委' : '县委')),
              area: team.area, scope: scope,
            });
          }
          if (!lead || lead.none ||
              (person && lead.personId && lead.personId === person.personId) ||
              (person && lead.name && lead.name === person.name && !person.isCandidate)) {
            var sc = person && person.scope;
            if (sc === 'district') lead = climb('city');
            else if (sc === 'city') lead = climb('province');
            else if (sc === 'province')
              lead = { none: true, title: '无直接领导（本级最高）' };
            else if (!lead) lead = { none: true, title: '上级党委（组织关系在上级党委）' };
            if (lead && person && lead.personId === person.personId)
              lead = { none: true, title: '无直接领导（本级最高）' };
          }
          if (lead && !lead.none && lead.title) {
            lead.title = cleanTxt(lead.title);
            if (lead.area && lead.title.indexOf(lead.area) !== 0 &&
                /(市委|县委|区委|州委|盟委|省委)书记/.test(lead.title))
              lead.title = cleanTxt(lead.area + lead.title);
            if (!lead.org && lead.area) lead.org = lead.area + '党委';
          }
        } catch (e) {}
        return lead;
      };
      REG.__f3jLeader = true;
    }

    /* B02 组织页 ORGX2 名册与 REG 底册统一: 席位逐个对齐 */
    if (window.ORGX2 && ORGX2.build && !ORGX2.__f3j) {
      var _oxBuild = ORGX2.build;
      ORGX2.build = function (g) {
        var x = _oxBuild.apply(this, arguments);
        try {
          if (x && x.cols && window.REG) {
            var scope = x.scope || window.__orgViewScope || 'district';
            var team = REG.team(g, scope);
            var set = playerSeatSet(g);
            var areaName = team.area || x.area || '';
            var wantC = /市$/.test(areaName) ? '市' : /县$/.test(areaName) ? '县' :
              /旗$/.test(areaName) ? '旗' : /州$/.test(areaName) ? '州' :
              /盟$/.test(areaName) ? '盟' : /省$/.test(areaName) ? '省' : '区';
            x.cols.forEach(function (col) {
              ['title','seatLabel','sys'].forEach(function (k) {
                if (col[k]) col[k] = col[k].replace(/区(委|政府|人大|政协|纪委)/g, wantC + '$1')
                  .replace(/县(委|政府|人大|政协|纪委)/g, wantC + '$1');
              });
              (col.seats || []).forEach(function (seat) {
                var key = seat.postKey || seat.key;
                var reg = key && team.byKey[key];
                if (reg) {
                  seat.name = reg.name; seat.personId = reg.personId;
                  seat.title = reg.title; seat.level = reg.level;
                  seat.age = reg.age; seat.sex = reg.sex; seat.edu = reg.edu;
                  seat.major = reg.major; seat.isPlayer = !!reg.isPlayer;
                  seat.concurrentPosts = reg.concurrentPosts;
                  seat.centralStatus = reg.centralStatus;
                  seat.growth = reg.growth; seat.faction = reg.faction;
                  if (seat.marital !== undefined) delete seat.marital;
                  if (seat.person) Object.assign(seat.person, reg);
                } else if (seat.isPlayer || set[scope + '|' + key]) {
                  seat.name = g.player.name; seat.personId = 'player';
                  seat.age = g.player.age; seat.sex = g.player.sex;
                  seat.edu = g.player.edu; seat.isPlayer = true;
                }
              });
              (col.depts || []).forEach(function (d) {
                var regCol = (team.cols || []).filter(function (c) { return c.key === col.key; })[0];
                var regDept = regCol && (regCol.depts || []).filter(function (rd) {
                  return rd.name === d.name;
                })[0];
                if (regDept && regDept.head) d.head = regDept.head;
              });
            });
          }
        } catch (e) { window.__F3J_OX_ERR__ = String(e && e.message || e); }
        return x;
      };
      ORGX2.__f3j = true;
    }
    /* B01/B02 人物卡字段兜底: 原任/候选等残缺对象不得崩卡 */
    if (window.FIX && FIX.openPerson && !FIX.__f3jOpen) {
      var _open = FIX.openPerson;
      FIX.openPerson = function (person, extra) {
        if (person) {
          person.rel = person.rel || {};
          person.attrs = person.attrs || {};
          if (!person.title && person.formerTitle) person.title = person.formerTitle;
          if (!person.org && person.formerArea) person.org = person.formerArea;
        }
        try { return _open(person, extra); }
        catch (e) {
          window.__F3J_OPEN_ERR__ = String(e && e.message || e);
          if (window.modal && person) {
            var lines = (person.resumeAdd || []).join('<br>');
            window.modal(person.name + ' · 人物档案',
              '<p style="margin:0;line-height:1.8">' +
              (person.formerTitle ? '原任：' + person.formerTitle + '<br>' : '') +
              (person.status ? '状态：' + person.status + '<br>' : '') +
              (lines ? '履历记录：<br>' + lines : '') + '</p>',
              [{ n: '关闭', c: 'primary' }]);
            return true;
          }
          return false;
        }
      };
      FIX.__f3jOpen = true;
    }
  }
  wrap();
  var wrapTimer = setInterval(function () {
    wrap();
    if (window.REG && REG.__f3j && window.VAC && VAC.__f3j && window.GW && GW.__f3j)
      clearInterval(wrapTimer);
  }, 300);
  setTimeout(function () { clearInterval(wrapTimer); }, 15000);

  /* ---------- B01 人物卡解析: personId 优先, 全域搜索 ---------- */
  var _peopleCache = { t: 0, list: null };
  function allPeople(g) {
    if (_peopleCache.list && Date.now() - _peopleCache.t < 30000) return _peopleCache.list;
    var out = [], seen = {};
    function add(p) {
      if (!p || !p.name || /^空缺|待定|暂无/.test(p.name)) return;
      var k = p.personId || p.name + '|' + (p.title || '');
      if (seen[k]) return; seen[k] = 1; out.push(p);
    }
    try { window.__F3J_SYNC__(g); } catch (e) {}
    ['province', 'city', 'district'].forEach(function (sc) {
      try {
        var team = REG.team(g, sc);
        Object.keys(team.byKey).forEach(function (k) { add(team.byKey[k]); });
        (team.cols || []).forEach(function (col) {
          (col.depts || []).forEach(function (d) {
            if (d.head) add(d.head);
            (d.secs || []).forEach(function (s) { if (s.person) add(s.person); });
          });
        });
      } catch (e) {}
    });
    if (g.vac && g.vac.posts) Object.values(g.vac.posts).forEach(function (p) {
      if (p.holderSnap) add(p.holderSnap);
      if (p.hostName) add({ personId: p.hostId, name: p.hostName, title: p.hostTitle });
    });
    if (g.vac && g.vac.formerPeople)
      Object.values(g.vac.formerPeople).forEach(add);
    sanitizeCandidates(g);
    (g.candidates || []).forEach(add);
    if (g.romPool && g.romPool.pool) g.romPool.pool.forEach(add);
    try { if (window.FIX && FIX.allPersons) FIX.allPersons(g).forEach(add); } catch (e) {}
    if (g.player) add({ personId: 'player', name: g.player.name, isPlayer: true,
      title: (g.player.position || {}).title, age: g.player.age, sex: g.player.sex,
      edu: g.player.edu, major: g.player.major, level: g.player.rank });
    _peopleCache = { t: Date.now(), list: out };
    return out;
  }
  window.__F3J_PEOPLE__ = allPeople;
  function resolvePerson(g, pid, name, title) {
    var people = allPeople(g);
    if (pid) {
      var byId = people.filter(function (p) { return p.personId === pid; })[0];
      if (byId) return byId;
    }
    var nm = String(name || '').replace(/（你）$/, '');
    var cands = people.filter(function (p) { return p.name === nm; });
    if (title) {
      var exact = cands.filter(function (p) {
        return p.title === title || (p.mainPost && p.mainPost.title === title);
      })[0];
      if (exact) return exact;
    }
    if (cands.length) return cands[0];
    if (nm) return { personId: pid || ('dom-' + hash(nm + title)), name: nm, title: title || '' };
    return null;
  }
  function openPerson(g, person) {
    if (!person) return false;
    if ((person.personId === 'player' || person.isPlayer) &&
        window.CONC && typeof CONC.openPlayerCard === 'function') {
      try { CONC.openPlayerCard(g); return true; } catch (e) {}
    }
    try {
      if (window.FIX && FIX.openPerson) return FIX.openPerson(person, {}) !== false;
    } catch (e) { window.__F3J_OPEN_ERR__ = String(e && e.message || e); }
    try {
      if (window.__openByName) { window.__openByName(person.name, { person: person }); return true; }
    } catch (e) {}
    return false;
  }
  document.addEventListener('click', function (e) {
    var g = window.G; if (!g || !e.target.closest) return;
    /* B15 岗位动态中点层级 tab: 退出动态回该级组织 */
    var lvBtn = e.target.closest('[data-orglvv]');
    if (lvBtn && window.__vacView) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      window.__vacView = false; window.__orgTable = false;
      var v = lvBtn.getAttribute('data-orglvv');
      window.__orgViewScope = v === 'auto' ? null : v;
      if (window.__render) window.__render();
      return;
    }
    var card = e.target.closest('[data-orgperson],[data-depthead],[data-orgsecperson],[data-gwleader]');
    if (!card) return;
    if (card.closest && card.closest('#modalHost')) return;
    var pid = card.getAttribute('data-personid2') || card.getAttribute('data-headpid') ||
      card.getAttribute('data-pid') || '';
    var name = card.getAttribute('data-orgperson') || card.getAttribute('data-depthead') ||
      card.getAttribute('data-orgsecperson') || card.getAttribute('data-gwleader') || '';
    try { name = decodeURIComponent(name); pid = decodeURIComponent(pid); } catch (err) {}
    var title = card.getAttribute('data-title') || card.getAttribute('data-sectitle') || '';
    try { title = decodeURIComponent(title); } catch (err) {}
    var person = resolvePerson(g, pid, name, title);
    if (person) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      openPerson(g, person);
    }
  }, true);

  /* ---------- DOM 层: B03构建标识 B05机构名 B10胶囊 B11婚姻
                B19底栏避让 B20空缺两行 B21真按钮 B22灰显原因 ---------- */
  
  
  

  function buildBadge() {
    var bc = window.BUILD_CONFIG || {};
    var el = document.getElementById('f3jBuildBadge');
    if (bc.internal) {
      if (!el) { el = document.createElement('div'); el.id = 'f3jBuildBadge';
        document.body.appendChild(el); }
      var txt = '内部构建 ' + (bc.buildId || '') +
        ('' && window.__fmtBeijing ? ' · 到期 ' + __fmtBeijing('').slice(5) : '');
      if (el.textContent !== txt) el.textContent = txt;
      if (!el.__vfBound) { el.__vfBound = true;
        el.style.pointerEvents = 'auto'; el.style.cursor = 'pointer';
        el.title = '内部构建标识，点开看构建号与到期';
        el.addEventListener('click', function () {
          el.classList.remove('vfDot');
          clearTimeout(el.__vfT);
          el.__vfT = setTimeout(function () { el.classList.add('vfDot'); }, 3000);
        });
        el.__vfT = setTimeout(function () { el.classList.add('vfDot'); }, 3000);
      }
    } else if (el) el.remove();
    /* 正式版版本号: 页脚/关于可见 */
    if (!bc.internal) {
      document.querySelectorAll('footer,.footer,#aboutVer,[data-about]').forEach(function (f) {
        if (f && !f.querySelector('.f3jVer')) {
          var s = document.createElement('span'); s.className = 'f3jVer';
          s.textContent = ' 版本 ' + (window.__APP_VERSION__ || '');
          f.appendChild(s);
        }
      });
    }
  }
  function currentAreaName() {
    var g = window.G; if (!g || !g.player) return '';
    var pos = g.player.position || {};
    var sc = window.__orgViewScope;
    if (sc === 'province') return pos.province || '';
    if (sc === 'city') return pos.city || '';
    if (sc === 'district') return pos.county || '';
    var hd = document.querySelector('.orgAreaFull');
    if (hd) {
      var m = hd.textContent.match(/[\u4e00-\u9fa5]{2,}(省|市|县|区|州|盟|旗|自治区)/);
      if (m) return m[0];
    }
    return pos.county || pos.city || pos.province || '';
  }
  function domFix() {
    try {
      buildBadge();
      if (window.__F3J_BOOT_OK__ &&
          document.querySelector('#game:not(.hidden),#setup:not(.hidden),#testPwInput'))
        window.__F3J_BOOT_OK__();
      /* 文本净化 (跳过输入区) */
      var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          var p = n.parentElement;
          if (!p || /SCRIPT|STYLE|TEXTAREA|INPUT/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
          return /市市|省省|县县|区区|纪律风险|编制表点名|残联局长/.test(n.nodeValue)
            ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        } });
      var nodes = [], n;
      while ((n = walker.nextNode())) nodes.push(n);
      nodes.forEach(function (node) { node.nodeValue = cleanTxt(node.nodeValue); });
      /* B11 公开名单婚姻外露删除 */
      document.querySelectorAll('.orgLeader .marTag,.orgStaff .marTag,[data-gwleader] .marTag')
        .forEach(function (el) { el.remove(); });
      /* B10 级别胶囊与信息行二选一: 信息行已有级别则删胶囊 */
      document.querySelectorAll('.orgLeader,.orgStaff,[data-gwleader]').forEach(function (card) {
        var caps = card.querySelectorAll('.lv,.lvTag,.levelTag,.rankTag');
        if (!caps.length) return;
        var txt = card.textContent;
        caps.forEach(function (cap) {
          var lv = cap.textContent.trim();
          if (lv && txt.split(lv).length > 2) cap.remove();
        });
      });
      /* B05 机构名补区划前缀 + 残联/政协经济委员会口径 */
      var area = currentAreaName();
      document.querySelectorAll('.orgDeptName').forEach(function (el) {
        var name = el.textContent.trim();
        var orig = name;
        if (/残联$/.test(name)) name = name.replace(/残联$/, '残疾人联合会');
        if (name === '经济委员会') name = '政协经济委员会';
        if (area && name && name.indexOf(area) !== 0 &&
            !/^(省|市|县|区|州|盟|旗|自治区|街道|乡镇|团)/.test(name) &&
            /(局|厅|委员会|办公室|部|院|会|中心)$/.test(name)) {
          name = cleanTxt(area + name);
        } else name = cleanTxt(name);
        if (name !== orig) el.textContent = name;
      });
      /* B21 领导之窗真按钮 + B20 空缺卡两行 */
      document.querySelectorAll('div[data-gwleader]').forEach(function (div) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('data-gwleader', div.getAttribute('data-gwleader'));
        if (div.className) btn.className = div.className;
        btn.setAttribute('aria-label', '查看' + div.getAttribute('data-gwleader') + '的人物档案');
        btn.style.cssText = div.style.cssText;
        btn.innerHTML = div.innerHTML;
        div.replaceWith(btn);
      });
      document.querySelectorAll('#colMid div').forEach(function (div) {
        if (div.dataset.f3jVacDone) return;
        var t = div.textContent || '';
        if (!/空缺待任用/.test(t) || !/职数空缺/.test(t)) return;
        if (div.querySelector('div div')) return;
        var lines = t.split(/\s+/).filter(Boolean);
        var post = '';
        var m = t.match(/([\u4e00-\u9fa5、]{2,30}(?:市长|县长|区长|州长|省长|书记|主任|主席|部长|厅长|局长))\s*·\s*空缺待任用/);
        if (m) post = m[1];
        if (!post) return;
        var host = (t.match(/([\u4e00-\u9fa5]{2,4})主持工作/) || [])[1] || '';
        var vacDate = (t.match(/空缺于(\d{4})年(\d{1,2})月/) || []);
        var months = '';
        if (vacDate.length && window.G)
          months = Math.max(0, (G.year * 12 + G.month) -
            (Number(vacDate[1]) * 12 + Number(vacDate[2]))) + '个月';
        var level = (t.match(/(正部级|副部级|正厅级|副厅级|正处级|副处级|正科级|副科级)/) || [])[1] || '';
        div.dataset.f3jVacDone = '1';
        div.innerHTML =
          '<span style="width:28px;height:33px;border:1px dashed #C9CDD6;border-radius:7px;' +
          'display:grid;place-items:center;color:#A97A2B;font-size:11px;font-weight:400;flex:none;background:#FFFDF3">空缺</span>' +
          '<div style="min-width:0;line-height:1.55"><div style="font-size:15px;font-weight:400;line-height:1.55;color:#8A827B">' +
          cleanTxt(post) + '（空缺）</div>' +
          '<div style="font-size:13.5px;line-height:1.55;color:#6F6479">' +
          [level, '职数1', months ? '空缺' + months : '空缺待任用',
           host ? host + '主持工作' : ''].filter(Boolean).join(' · ') +
          '</div></div>';
      });
      /* B07 年龄筛选严格: 隐藏超档候选卡 */
      var rangeBtn = document.querySelector('[data-candrange].on,[data-agerange].on');
      if (rangeBtn && window.G && G.player) {
        var rm = rangeBtn.textContent.match(/±\s*(\d+)/);
        if (rm) {
          var range = Number(rm[1]);
          document.querySelectorAll('[data-candcard],.candCard,.romCard').forEach(function (card) {
            var am = card.textContent.match(/(\d{2})\s*岁/);
            if (am) card.style.display =
              Math.abs(Number(am[1]) - G.player.age) <= range ? '' : 'none';
          });
        }
      }
      /* B22/B59FIX/B59FS 灰显写真实原因: 放按钮外同级span, 禁写进label; 启用后立即消失 */
      document.querySelectorAll('button').forEach(function (b) {
        b.childNodes.forEach(function (nd) {
          if (nd.nodeType === 3) nd.textContent = nd.textContent.replace(/（[^）]*(行动点不足|前置未完成)[^）]*）/g, '');
        });
      });
      document.querySelectorAll('button .f3jDisReason').forEach(function (x) { x.remove(); });
      document.querySelectorAll('.f3jDisReason').forEach(function (x) {
        var prev = x.previousElementSibling;
        if (!prev || prev.tagName !== 'BUTTON' || !prev.disabled) x.remove();
      });
      document.querySelectorAll('button[disabled]').forEach(function (b) {
        var nx = b.nextElementSibling;
        if (nx && nx.classList && nx.classList.contains('f3jDisReason')) return;
        if (b.hasAttribute('data-f02rate') || b.getAttribute('aria-pressed') === 'true') return; /* B31 当前比例格不标还差项见横条 */
        var t = b.textContent.trim();
        if (/无|不足|未|需|暂|已满|到期|锁定|条件|下个版本|开放/.test(t) && t.length > 6) return;
        var reason = b.getAttribute('data-disreason') || '还差项见上方横条，去对应页面补齐，进度见横条';
        if (b.getAttribute('data-sysact') === 'export' && reason.indexOf('内部构建不提供存档导出') === 0) { b.title = reason; b.setAttribute('aria-label', t + '，' + reason); return; } 
        if (!b.getAttribute('data-disreason') && /议题/.test(t)) reason = '本月无会议议题';
        else if (!b.getAttribute('data-disreason') && /推进|下一月/.test(t)) reason = '先完成本月必办';
        else if (!b.getAttribute('data-disreason') && /确认|提交|办理|处理/.test(t)) reason = '先完成前置条件';
        else if (!b.getAttribute('data-disreason') && /购买|兑换|激活/.test(t)) reason = '暂不可用';
        else if (!b.getAttribute('data-disreason') && /报名|申请|参加/.test(t)) reason = '未满足报名条件';
        else if (!b.getAttribute('data-disreason') && /任命|提拔|调动/.test(t)) reason = '无空缺或资格未满足';
        var s = document.createElement('span');
        s.className = 'f3jDisReason sm dim'; s.textContent = '（' + reason + '）';
        if (b.parentNode) b.parentNode.insertBefore(s, b.nextSibling);
        b.setAttribute('aria-label', t + '，' + reason);
        if (!b.title) b.title = reason;
      });
    } catch (e) { window.__F3J_DOM_ERR__ = String(e && e.message || e); }
  }
  var domTimer = null;
  function scheduleDom() {
    if (domTimer) return;
    domTimer = setTimeout(function () { domTimer = null;
      if (window.__orgScrolling) { scheduleDom(); return; } domFix(); }, 120);
  }
  if (document.body) {
    new MutationObserver(scheduleDom).observe(document.body,
      { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  }
  setInterval(function () {
    if (window.__orgScrolling) return;
    domFix();
    if (window.G) { try { sanitizeCandidates(window.G); } catch (e) {} }
  }, 5000);
  document.addEventListener('DOMContentLoaded', domFix);

  /* ---------- B24 返回键统一× / 浮层清理 / QQ群号复制 ---------- */
  
  
  
  function orgActive() {
    return document.body.classList.contains('orgImmersive') ||
      !!document.querySelector('[data-maintab="org"].on,[data-maintab="org"][aria-selected="true"]') ||
      window.__PAGE === 'org';
  }
  function cleanOrphans() {
    if (!orgActive()) {
      document.querySelectorAll('#orgFilter,.orgCrumbRow,.orgBackBtn,.orgCloseBtn,.orgVacBadgeBtn')
        .forEach(function (el) { if (!el.closest('#modalHost')) el.remove(); });
      document.body.classList.remove('orgImmersive', 'orgCompact');
    }
    /* 任何 fixed 残留返回/关闭按钮 (非弹窗/非底栏/非构建标识) */
    document.querySelectorAll('button,a').forEach(function (el) {
      if (el.closest('#modalHost,#bottomBar,#tabBar,.orgCrumbRow')) return;
      var t = (el.textContent || '').trim();
      if (!/^(‹\s*)?返回$/.test(t)) return;
      var cs = getComputedStyle(el);
      if (cs.position === 'fixed' && !orgActive()) el.remove();
    });
  }
  function backButtonsToX() {
    /* 组织页: 左返回+右关闭合并只留一个× (右上角关闭键承担返回层级) */
    document.querySelectorAll('.orgCrumbRow').forEach(function (row) {
      row.querySelectorAll('[data-orgback],.orgBackBtn').forEach(function (el) { el.remove(); });
      var close = row.querySelector('[data-orgclose],.orgCloseBtn');
      if (close && !close.dataset.__xDone) {
        close.dataset.__xDone = '1';
        if (close.textContent !== '×') close.textContent = '×';
        if (close.getAttribute('aria-label') !== '返回') close.setAttribute('aria-label', '返回');
        close.classList.add('f3jBackX'); close.style.setProperty('height','44px','important'); close.style.setProperty('min-height','44px','important'); close.style.setProperty('width','44px','important'); close.style.setProperty('min-width','44px','important');
        if (row.lastElementChild !== close) row.appendChild(close);
      }
    });
    var __mainPg = ['task','gov','org','plan','life','news','more','home'].indexOf(window.__PAGE || '') >= 0;
    document.querySelectorAll('button,a').forEach(function (el) {
      if (el.closest('#modalHost')) return;
      if (el.id === 'navBackBtn') { if (__mainPg && ['plan','life','news'].indexOf(window.__PAGE || '') < 0) el.classList.remove('on'); return; }
      if (__mainPg && (el.classList.contains('f3jBackX') || el.hasAttribute('data-orgclose'))) { el.remove(); return; }
      var t = (el.textContent || '').trim().replace(/\s+/g, '');
      if (/^(‹|‹?返回(组织架构|上一级|首页|列表)?|×关闭)$/.test(t) ||
          el.hasAttribute('data-gwback') || el.hasAttribute('data-back')) {
        if (el.dataset.f3jX) return;
        el.dataset.f3jX = '1';
        el.setAttribute('aria-label', '返回');
        el.textContent = '×';
        el.classList.add('f3jBackX'); el.style.setProperty('height','44px','important'); el.style.setProperty('min-height','44px','important'); el.style.setProperty('width','44px','important'); el.style.setProperty('min-width','44px','important');
      }
    });
    /* 文案里的点‹返回提示同步 */
    document.querySelectorAll('#colMid div,#colMid span,#colMid p').forEach(function (el) {
      if (el.children.length === 0 && /点‹返回/.test(el.textContent))
        el.textContent = el.textContent.replace(/点‹返回/g, '点右上角×');
    });
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    /* QQ群号复制: 全站出现处 */
    var qq = e.target.closest('[data-copy-qq],.qqCopy');
    if (!qq && e.target.textContent && e.target.children.length === 0 &&
        e.target.textContent.indexOf('1124586331') >= 0 &&
        !e.target.closest('#modalHost')) qq = e.target;
    if (qq) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      var num = '1124586331';
      var done = function () {
        if (typeof window.toast==='function') window.toast('已复制群号 ' + num);
        var o = qq.textContent; qq.textContent = '已复制 ✓ ' + num;
        setTimeout(function () { if (qq.isConnected) qq.textContent = o; }, 1600);
      };
      var fail = function () {
        if (window.modal) window.modal('玩家群号',
          '<p style="margin:0;line-height:1.8">自动复制失败，长按下方号码复制：<br>' +
          '<b style="font-size:20px;user-select:all;-webkit-user-select:all">' + num + '</b></p>',
          [{ n: '知道了', c: 'primary' }]);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(num).then(done).catch(function () {
          try {
            var ta = document.createElement('textarea');
            ta.value = num; ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.appendChild(ta); ta.select();
            var ok = document.execCommand('copy'); ta.remove();
            if (ok) done(); else fail();
          } catch (err) { fail(); }
        });
      } else fail();
      return;
    }
    /* 组织单×行为: 回上一级; 岗位动态/顶级退出回主界面 */
    var close = e.target.closest('[data-orgclose]');
    if (close) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (window.__vacView) {
        window.__vacView = false; window.__orgTable = false; window.__orgOpen = {};
        cleanOrphans();
        var t1 = document.querySelector('[data-maintab="task"]');
        if (t1) t1.click();
        setTimeout(cleanOrphans, 60); setTimeout(cleanOrphans, 400);
      } else if (window.__orgTable) {
        window.__orgTable = false; if (window.__render) window.__render();
      } else if (document.querySelector('.orgSecs')) {
        window.__orgOpen = {}; if (window.__render) window.__render();
      } else if (window.__orgViewScope) {
        window.__orgViewScope = null; if (window.__render) window.__render();
      } else {
        window.__orgOpen = {};
        var t2 = document.querySelector('[data-maintab="task"]');
        if (t2) t2.click();
        setTimeout(cleanOrphans, 60); setTimeout(cleanOrphans, 400);
      }
      return;
    }
    /* 切底栏 tab 清理组织浮层状态 */
    var tab = e.target.closest('[data-maintab]');
    if (tab && tab.getAttribute('data-maintab') !== 'org') {
      window.__vacView = false; window.__orgTable = false; window.__orgOpen = {};
      setTimeout(cleanOrphans, 60); setTimeout(cleanOrphans, 400);
      setTimeout(cleanOrphans, 1200);
    }
  }, true);
  var _domFixB23 = domFix;
  domFix = function () { _domFixB23(); try { backButtonsToX(); cleanOrphans(); } catch (e) {} };
  window.__F3J_CLEAN_ORPHANS__ = cleanOrphans;


  /* ---------- B23 字体观感定稿A (Jason拍板照原表全量, 密度基线6人作废) ---------- */
  
  
  
  
  /* 兼任二字弱化色 */
  var _domFixB23Font = domFix;
  domFix = function () {
    _domFixB23Font();
    try {
      document.querySelectorAll('.concLine').forEach(function (el) {
        if (el.dataset.f3jConc) return;
        el.dataset.f3jConc = '1';
        el.innerHTML = el.innerHTML.replace(/兼任/g,
          '<span class="f3jConcWord">兼任</span>');
      });
    } catch (e) {}
  };


  /* ---------- B25 职务名统一生成器 + B24 任职变更原子重算 ---------- */
  var BIZ_WORDS = ['审查调查', '监督检查', '案件审理', '执纪审查', '纪检线'];
  function stripBiz(t) {
    var v = String(t || '');
    /* 监督检查室/审查调查室/案件审理室是纪委监委真实内设机构, 保留; 裸业务线词剥除 */
    v = v.replace(/(审查调查|监督检查|案件审理|执纪审查)(?!室|部)/g, '');
    v = v.split('纪检线').join('');
    return v.replace(/^[·\s]+|[·\s]+$/g, '');
  }
  function dedupeJoin(parts) {
    var out = '';
    parts.filter(Boolean).forEach(function (part) {
      var v = stripBiz(part);
      if (!v || out.indexOf(v) >= 0) return;
      /* 区划前缀去重: 贵州省+省委常委->贵州省委常委; 涪陵区+区委书记->涪陵区委书记;
         仁怀市+市公安局局长->仁怀市公安局局长 */
      var m = out.match(/([省市县区州盟旗局厅部院会室])$/);
      if (m && v.indexOf(m[1]) === 0 && !/^(局长|厅长|部长|院长|会长|主任|书记|主席|县长|市长|区长|省长|州长|盟长|旗长)/.test(v)) v = v.slice(1);
      /* 机构已含区划: 锦江区+锦江区民政局 -> 只取机构 */
      if (out && v.indexOf(out) === 0) { out = v; return; }
      for (var k = Math.min(4, out.length, v.length - 1); k >= 2; k--) {
        if (out.slice(-k) === v.slice(0, k)) { v = v.slice(k); break; }
      }
      out += v;
    });
    return cleanTxt(out);
  }
  window.formatPostName = function (person) {
    if (!person) return '';
    /* CENTRAL-1231 中央职务全称直显,不拼机构/内设残留 */
    var _ct=(person.position&&person.position.title)||person.title||'';
    if((person.level>=9||/^(中共中央|中央纪委|国家主席|国家副主席|全国人大|国务院总理|国务院副总理|国务委员|全国政协|中央军委|国家监察|最高人民)/.test(_ct))&&_ct)return _ct;
    var pos = person.position || person;
    var org = stripBiz(pos.org || pos.unit || '');
    var secRaw = String(pos.sec || pos.section || '');
    if (/纪委|监委/.test(pos.org || '') && /^(监督检查|审查调查|案件审理)$/.test(secRaw)) secRaw += '室';
    var sec = stripBiz(secRaw);
    if (sec.length <= 1) sec = ''; /* 审查调查室剥业务线后剩单字室, 不拼 */
    var title = stripBiz(pos.title || person.title || '');
    /* FIX1228A: 调动标记不得拼职务(异地市委常委/挂职副县长类),状态另行显示 */
    (function () {
      var MARK = /^(外省交流|挂职锻炼|交流任职|异地|外省|邻县|邻市|挂职|交流)(?=[省市县区州盟旗副常人大政协纪委监委])/;
      title = title.replace(MARK, '');
      if (/^(异地市|异地省|异地|外省|邻县|邻市|挂职|交流)$/.test(org)) org = '';
      org = org.replace(/[（(](挂职|异地|交流)[）)]$/, '');
      if (/^(挂职|异地|交流)$/.test(sec)) sec = '';
    })();
    /* 科室与职务不重复: title 已含 sec 时不再拼 sec */
    if (sec && title.indexOf(sec) >= 0) sec = '';
    if (org && title.indexOf(org) === 0) title = title.slice(org.length);
    var orgCore = org.replace(/^.*?(省|市|区|县|州|盟|旗)/, '');
    if (orgCore && orgCore.length >= 3 && title.indexOf(orgCore) === 0)
      title = title.slice(orgCore.length);
    if (sec && title.indexOf(sec) === 0) title = title.slice(sec.length);
    if (org && sec && org.indexOf(sec) >= 0) sec = '';
    var areaParts = [];
    if (!org || (pos.province && org.indexOf(pos.province) < 0 &&
        org.indexOf(String(pos.province || '').replace(/省$/, '')) < 0)) {
      /* 机构不含区划时才补区划链 */
      if (pos.province && /省委|省政府|省人大|省政协|省纪委/.test(title)) areaParts.push(pos.province);
      else if (pos.city && pos.county && /区委|县委|区政府|县政府/.test(title)) {
        areaParts.push(pos.city); areaParts.push(pos.county);
      } else if (pos.county && !org) areaParts.push(pos.county);
      else if (pos.city && !org) areaParts.push(pos.city);
      else if (pos.province && !org) areaParts.push(pos.province);
    }
    if (org && org.indexOf('省') < 0 && pos.county && org.indexOf(pos.county) < 0 &&
        !(pos.city && org.indexOf(pos.city) >= 0) &&
        !(pos.province && org.indexOf(pos.province) >= 0) &&
        !/^(省|市|县|区|州|盟)/.test(org) && /(局|厅|委员会|部|院)$/.test(org)) {
      org = dedupeJoin([pos.county, org]);
    }
    if (org && org.indexOf('省') < 0 && pos.city && org.indexOf(pos.city) < 0 &&
        !/^(省|市|区|县|州|盟|旗)/.test(org) && /(局|厅|委员会|部|院|办)$/.test(org) &&
        !(pos.county && org.indexOf(pos.county) >= 0))
      org = dedupeJoin([pos.city, org]);
    if (/常委/.test(title) && title.indexOf('、') >= 0) { org = ''; sec = ''; }
    if (/常委|副书记|书记|市长|副市长|县长|副县长|区长|副区长|省长|副省长|州长|副州长|盟长|旗长|人大常委会主任|政协主席/.test(title) &&
        /(人民政府|党委|人大常委会|政协|纪委|监委|省委|市委|区委|县委|州委|办公厅|办公室)$/.test(org)) { org = ''; sec = ''; }
    /* 班子主官职务名不带内设机构: 省委书记 org=省委办公厅 -> 浙江省委书记 */
    if (/^(省委书记|省委副书记|省长|副省长|市委书记|市长|区委书记|区长|县委书记|县长|州委书记|州长)$/.test(title) &&
        /办公厅|办公室/.test(org)) { org = ''; sec = ''; }
    if (sec && /办公厅|办公室/.test(sec) && /书记|省长|市长|区长|县长|州长|主任|主席/.test(title) &&
        !/办公厅主任|办公室主任/.test(title)) sec = '';
    if (!areaParts.length && !org) {
      if (/省长|省委/.test(title) && pos.province) areaParts.push(pos.province);
      else if (/市长|市委/.test(title) && pos.city) areaParts.push(pos.city);
      else if (/区长|县长|区委|县委/.test(title) && pos.county) areaParts.push(pos.county);
    }
    if (sec && /^(副)?(科长|科员)$/.test(title) && !/科$/.test(sec)) sec += '科';
    if (sec && /^(副)?处长$/.test(title) && !/处$/.test(sec)) sec += '处';
    /* TITLEFIX: 行政首长称谓(县长等)与部门/内设机构不匹配时按机构职级纠正,
       杜绝"公安局指挥中心县长"类误拼; 政府/党委机构不受影响 */
    if (/^(常务副|副)?(省长|市长|县长|区长|州长|盟长|旗长|镇长|乡长)$/.test(title) &&
        org && !/(人民政府|政府|党委|人大常委会|政协)$/.test(org)) {
      var _lv = person.level != null ? person.level : (pos.level != null ? pos.level : (/科员/.test(person.rankId || '') ? 0 : 0)); /* DAILYP1D level优先 */
      var _secHead = /大队$/.test(sec) ? '大队长' : /总队$/.test(sec) ? '总队长'
        : /派出所$/.test(sec) ? '所长' : /科$/.test(sec) ? '科长' : /处$/.test(sec) ? '处长'
        : /庭$/.test(sec) ? '庭长' : '主任';
      var _orgHead = /局$/.test(org) ? '局长' : /厅$/.test(org) ? '厅长' : /部$/.test(org) ? '部长'
        : /院$/.test(org) ? '院长' : '主任';
      if (_lv >= 4) { title = _orgHead; sec = ''; }
      else if (sec) {
        title = _lv >= 3 ? sec + _secHead
          : _lv === 2 ? sec + '副' + _secHead
          : sec + (/公安/.test(org) ? '民警' : '工作人员');
        sec = '';
      } else title = _lv >= 2 ? '副' + _orgHead : (/公安/.test(org) ? '民警' : '工作人员');
    }
    /* TITLEFIX3: 复合班子职务+业务单元拼接与级别错位(基础教育县纪委副书记类) */
    (function () {
      var parts = title.split('、');
      var re = /^(省|市|县|区|州|盟|旗|镇|乡|自治区|直辖市)?(人大常委会副主任|人大常委会主任|政协副主席|政协主席|党委副书记|党委书记|纪委副书记|纪委书记|监委副主任|监委主任|委副书记|委书记|常委)$/;
      var ms = parts.map(function (p) { return p.match(re); });
      if (!ms[0] || ms.some(function (m) { return !m; })) return;
      var tier = { '省': 8, '自治区': 8, '直辖市': 8, '市': 6, '州': 6, '盟': 6,
                   '县': 4, '区': 4, '旗': 4, '镇': 2, '乡': 2 }[ms[0][1] || ''] || 4;
      var expect = tier - (/副|常委/.test(ms[0][2]) ? 1 : 0);
      var lv3 = person.level != null ? person.level
        : (pos.level != null ? pos.level : (/科员/.test(person.rankId || '') ? 0 : expect)); /* DAILYP1D */
      if (lv3 >= expect) {
        var area = ms[0][1] === '省' || ms[0][1] === '自治区' ? pos.province
          : ms[0][1] === '市' || ms[0][1] === '州' || ms[0][1] === '盟' ? pos.city
          : (pos.county || pos.city);
        org = ''; sec = '';
        if (area && title.indexOf(area) < 0) areaParts = [area];
      } else {
        var inner = sec || org.replace(/^.*?(省|市|区|县|州|盟|旗)/, '');
        if (/^(审查|监督|审理|执纪)$/.test(inner)) inner = inner + '调查室';
        if (!inner || inner.length <= 1) inner = '综合办公室';
        var head = /科$/.test(inner) ? '科长' : /处$/.test(inner) ? '处长'
          : /股$/.test(inner) ? '股长' : /室$/.test(inner) ? '主任'
          : (pos.county && tier <= 4 ? '股长' : '科长');
        title = lv3 >= 2 ? inner + head
          : lv3 === 1 ? inner + '副' + head
          : inner + '工作人员';
        sec = '';
        if (org === inner) org = '';
      }
    })();
    /* TITLEFIX2B: 四套班子职务不得拼内设/部门机构(党政综合办公室县政协副主席类) */
    if (/^(常务副|副)?(省长|市长|县长|区长|州长|盟长|旗长|镇长|乡长)$/.test(title)) sec = '';
    (function () {
      var m = title.match(/^(省|市|县|区|州|盟|旗|镇|乡|自治区|直辖市)?(人大常委会副主任|人大常委会主任|政协副主席|政协主席|党委副书记|党委书记|纪委副书记|纪委书记|监委副主任|监委主任|委副书记|委书记|常委)$/);
      if (!m || (!org && !sec)) return;
      /* org本身就是对应班子机构且无内设残留时正常拼接,如 栾川县政协+副主席类已在上方处理;
         此处title已含班子全称,org/sec一律为残留 */
      var tier = { '省': 8, '自治区': 8, '直辖市': 8, '市': 6, '州': 6, '盟': 6,
                   '县': 4, '区': 4, '旗': 4, '镇': 2, '乡': 2 }[m[1] || ''] || 4;
      var expect = tier - (/副|常委/.test(m[2]) ? 1 : 0);
      var lv2 = person.level != null ? person.level
        : (pos.level != null ? pos.level : (/科员/.test(person.rankId || '') ? 0 : expect)); /* DAILYP1D */
      if (lv2 >= expect - 1) {
        /* 真班子岗: 去机构内设残留,补区划前缀 */
        var area = m[1] === '省' || m[1] === '自治区' ? pos.province
          : m[1] === '市' || m[1] === '州' || m[1] === '盟' ? pos.city
          : (pos.county || pos.city);
        org = ''; sec = '';
        if (area && title.indexOf(area) < 0) areaParts = [area];
      } else {
        /* 级别远低于班子职务: 内设岗误标,按内设纠正 */
        var inner = sec || org.replace(/^.*?(省|市|区|县|州|盟|旗)/, '');
        var head = /科$/.test(inner) ? '科长' : /处$/.test(inner) ? '处长' : '主任';
        title = lv2 >= 3 ? inner + head
          : lv2 === 2 ? inner + '副' + head
          : inner + '工作人员';
        sec = '';
        if (org && org.indexOf(inner) >= 0 && org !== inner) { /* org含内设名,保留区划段 */ }
        else if (org === inner) org = '';
      }
    })();
    var name = dedupeJoin(areaParts.concat([org, sec, title]));
    name = name.replace(/(省委|市委|区委|县委|州委|省政府|市政府|区政府|县政府|州政府)\1+/g, '$1');
    name = name.replace(/省省长/g, '省长').replace(/市市长/g, '市长')
      .replace(/区区长/g, '区长').replace(/县县长/g, '县长').replace(/州州长/g, '州长');
    name = name.replace(/^(.{2,8}?(?:省|市|区|县|州))(?:省委|市委|区委|县委|州委)(省委书记|市委书记|区委书记|县委书记|州委书记)$/,
      function (m, a, t) { return a + t.slice(2); });
    return name;
  };
  function posSignature(g) {
    var pos = (g.player && g.player.position) || {};
    return [pos.province, pos.city, pos.county, pos.org, pos.sec, pos.title,
      pos.unitKey].join('|');
  }
  function recalcPosition(g) {
    if (!g || !g.player || !g.player.position || !g.player.position.org) return null;
    repairTenure(g);
    var p = g.player, pos = p.position;
    var before = { exam: p.examPts, clean: p.attrs && p.attrs.clean,
      perf: p.perf, assets: p.assets, age: p.age };
    var poisoned = BIZ_WORDS.some(function (w) {
      return String(pos.title || '').indexOf(w) >= 0 &&
        !/纪委|监委/.test(pos.org || '');
    });
    var unitMismatch = false;
    if (pos.unitKey) {
      var ukOrg = String(pos.unitKey).split('|')[0];
      var orgNorm = String(pos.org || '').replace(/公安分局/g, '公安局')
        .replace(/^[^市县区省]{1,6}(市|县|区)/, function (m) {
          return /市委|县委|区委|市政府|县政府|区政府/.test(m) ? m : ''; });
      var ukNorm = ukOrg.replace(/公安分局/g, '公安局');
      if (ukOrg && orgNorm.indexOf(ukNorm) < 0 && ukNorm.indexOf(orgNorm) < 0 &&
          !/乡镇|街道|镇政府|乡政府/.test(pos.org || ''))
        unitMismatch = true;
    }
    var sig = posSignature(g);
    var changed = g.__f3jPosSig && g.__f3jPosSig !== sig;
    if (!changed && !poisoned && !unitMismatch) { g.__f3jPosSig = sig; return null; }
    var oldSig = g.__f3jPosSig || '(旧存档)';
    /* 岗位字段规范化不构成任免，保留任职时钟。 */
    /* 职级与级别同步: 升降职后存档摘要/人物卡不得残留旧职级(如局长仍一级科员) */
    try {
      var _LV = ['科员', '副科级', '正科级', '副处级', '正处级', '副厅级', '正厅级', '副部级', '正部级'];
      p.rank = _LV[p.level || 0] || p.rank;
      if (window.FIX && FIX.rankOf) p.rankId = FIX.rankOf({ lv: p.level || 0, age: p.age || 35 }).rankTitle;
    } catch (e) {}
    var oldTitle = g.__f3jPosTitle || pos.title;
    /* 1 办件池: 旧线归档, 新线生成 */
    var pc = null;
    try { pc = window.POSTSYS && POSTSYS.classify(g); } catch (e) {}
    g.taskArchive = g.taskArchive || [];
    g.taskArchive.push({ date: (g.year || '') + '年' + (g.month || '') + '月',
      from: oldTitle, to: pos.title,
      tasks: (p.tasks || []).map(function (t) { return t.name; }),
      caseBox: Object.assign({}, g.caseBox || {}) });
    if (g.taskArchive.length > 20) g.taskArchive.shift();
    /* 清理中毒字段 */
    pos.title = stripBiz(pos.title);
    if (pos.sec) { if (/纪委|监委/.test(pos.org||'') && /^(监督检查|审查调查|案件审理)$/.test(pos.sec)) pos.sec += '室'; else pos.sec = stripBiz(pos.sec); }
    if (pos.roleName && pos.unitKey && window.EJ && EJ.findUnit) {
      var _f = EJ.findUnit(pos.unitKey);
      if (!_f || (_f.unit[2] || []).indexOf(pos.roleName) < 0) delete pos.roleName;
    }
    if (unitMismatch || poisoned) {
      delete pos.unitKey; delete pos.roleName; delete pos.line; delete pos.lineName;
      /* 按新机构+科室尝试匹配业务单元 */
      try {
        if (window.EJ && EJ.findUnit) {
          var orgShort = String(pos.org || '').replace(/^.*?(市|区|县|省)/, function (m) {
            return m.slice(-1); });
          var candidates = [pos.org + '|' + pos.sec, orgShort + '|' + pos.sec,
            String(pos.org || '').replace(/^[\u4e00-\u9fa5]+?(市|区|县)/, '') + '|' + pos.sec];
          for (var i = 0; i < candidates.length; i++) {
            if (EJ.findUnit(candidates[i])) { pos.unitKey = candidates[i]; break; }
          }
        }
      } catch (e) {}
    }
    try { pc = window.POSTSYS && POSTSYS.classify(g); } catch (e) {}
    var newLine = pc && pc.line;
    if (g.caseBox && newLine) {
      Object.keys(g.caseBox).forEach(function (k) {
        if (k.split(':')[0] !== newLine) delete g.caseBox[k];
      });
    }
    if (window.TASK && TASK.init) { try { TASK.init(g, p.level || 0); } catch (e) {} }
    /* 2/3 必办与行动点（月推进：每月12点） */
    p.apMax = 12;
    if ((p.ap || 0) > p.apMax) p.ap = p.apMax;
    g.busy = g.busy || {};
    if (newLine && pc.def && pc.def.cases) {
      var sum = 0;
      pc.def.cases.forEach(function (cs, i) {
        var k = newLine + ':' + i;
        if (g.caseBox[k] == null) g.caseBox[k] = 2 + (((g.seed || 1) + i * 7) % 3);
        sum += g.caseBox[k];
      });
      g.busy.pending = sum;
    }
    /* 11 岗位动态旧未读归档 */
    if (g.vac && Array.isArray(g.vac.msgs)) {
      g.vac.msgs.forEach(function (m) {
        if (m.area && pos.county && m.area !== pos.county &&
            m.area !== pos.city && m.area !== pos.province) m.read = true;
      });
    }
    /* 12 履历任免记录 */
    var date = (g.year || '') + '年' + (g.month || '') + '月';
    p.career = p.career || p.history || [];
    var recLine = date + ' 任' + window.formatPostName(p) +
      '（原任' + stripBiz(oldTitle) + '同期免去，任命机关：' +
      ((pos.county || pos.city || '') + '党委组织部') + '）';
    if (!p.career.some(function (c) { return (c.post || c) === recLine; }))
      p.career.push({ from: g.year, to: g.year, post: recLine });
    g.vac = g.vac || {}; g.vac.chronicle = g.vac.chronicle || [];
    g.vac.chronicle.unshift({ date: date, kind: '任职变更',
      text: (p.name || '') + '转任' + window.formatPostName(p) +
        '，办件/权限/领导关系已按新岗位重算' +
        (poisoned || unitMismatch ? '（旧存档岗位上下文不一致已自动修复）' : '') + '。' });
    /* 6/7/9 缓存失效, 组织与政府网站按新岗重建 */
    delete g.__regCache; delete g.__gwCache; delete g.__gw; delete g.__orgX2;
    delete g.__roster; delete g.__rankV;
    g.__f3jPosSig = posSignature(g);
    g.__f3jPosTitle = pos.title;
    var after = { exam: p.examPts, clean: p.attrs && p.attrs.clean,
      perf: p.perf, assets: p.assets, age: p.age };
    window.__F3J_LAST_RECALC__ = { from: oldSig, to: g.__f3jPosSig,
      poisoned: poisoned, unitMismatch: unitMismatch, newLine: newLine,
      lineName: pc && pc.lineName, before: before, after: after,
      preserved: JSON.stringify(before) === JSON.stringify(after) };
    return window.__F3J_LAST_RECALC__;
  }
  window.__F3J_RECALC__ = recalcPosition;
  var _syncB24 = window.__F3J_SYNC__;
  window.__F3J_SYNC__ = function (g) {
    g = g || window.G;
    if (g) { try { recalcPosition(g); } catch (e) { window.__F3J_RECALC_ERR__ = String(e && e.message || e); } }
    return _syncB24(g);
  };
  /* B25 身份栏职务名统一生成, 两行不截断词中间 */
  var _domFixB25 = domFix;
  domFix = function () {
    _domFixB25();
    try {
      var g = window.G;
      if (g && g.player && g.player.position) {
        var _btn = document.getElementById('btnMyPost');
        if (_btn && _btn.classList.contains('visCapsule')) {
          /* 身份胶囊已建: 只由 VIS.syncIdentity 写职务名, 本处不再写不同口径文本防忽闪 */
          if (window.VIS && VIS.syncIdentity) VIS.syncIdentity(g);
        } else {
        var el = document.querySelector('#btnMyPost .myPostTxt');
        if (el) {
          var full = window.formatPostName(g.player);
          if (full && el.textContent !== full) el.textContent = full;
          el.title = full;
          el.style.whiteSpace = 'normal';
          el.style.wordBreak = 'break-all';
        }
        }
      }
    } catch (e) {}
  };


  /* B23 内联套用: 后置样式块特异度更高, 逐卡 important 落地 */
  var _domFixFontInline = domFix;
  domFix = function () {
    _domFixFontInline();
    try {
      document.querySelectorAll('.orgLeader,.orgStaff').forEach(function (card) {
        if (card.dataset.f3jFont) return;
        card.dataset.f3jFont = '1';
        var st = card.style;
        var isMe = card.classList.contains('isPlayerCard') ||
          (card.querySelector('.nm') || {}).textContent.indexOf('（你）') >= 0;
        if (isMe) card.classList.add('isPlayerCard');
        st.setProperty('padding', '6px 10px', 'important'); /* ORGUNI */
        st.setProperty('margin-bottom', '0', 'important');
        st.setProperty('background', isMe ? '#F1EDFF' : 'rgba(255,252,250,.94)', 'important');
        st.setProperty('border', isMe ? '1.5px solid #6D5BD6' : '1px solid rgba(216,203,226,.9)', 'important');
        st.setProperty('border-radius', '10px', 'important');
        st.setProperty('box-shadow', isMe ? '0 0 0 2px rgba(109,91,214,.16)' : '0 1px 2px rgba(0,0,0,.04)', 'important');
        st.setProperty('font-size', '13.5px', 'important'); st.setProperty('line-height', '1.45', 'important');
        var nm = card.querySelector('.nm');
        if (nm) {
          nm.style.setProperty('font-size', '15px', 'important');
          nm.style.setProperty('font-weight', '400', 'important');
          nm.style.setProperty('letter-spacing', '.02em', 'important');
          nm.style.setProperty('line-height', '1.45', 'important');
        }
        var tt = card.querySelector('.tt');
        if (tt) {
          tt.style.setProperty('font-size', '14px', 'important');
          tt.style.setProperty('line-height', '1.45', 'important');
        }
        card.querySelectorAll('.concLine').forEach(function (c) {
          c.style.setProperty('font-size', '13px', 'important');
          c.style.setProperty('line-height', '1.45', 'important');
        });
        var sub = card.querySelector('.sub');
        if (sub) {
          sub.style.setProperty('font-size', '13px', 'important');
          sub.style.setProperty('line-height', '1.45', 'important');
          sub.style.setProperty('color', '#6F6479', 'important');
        }
      });
    } catch (e) {}
  };


  var _domFixB07 = domFix;
  domFix = function () {
    _domFixB07();
    try {
      /* [object Object] 纪事条目清理 */
      document.querySelectorAll('#colMid div,#colMid p,#colMid li').forEach(function (e) {
        if (e.children.length === 0 && e.textContent.trim() === '[object Object]') e.remove();
      });
      /* B07 年龄筛选: 选中 ±N 后隐藏超范围候选卡 */
      var sel = [...document.querySelectorAll('button')].find(function (b) {
        return /^±\d+岁$/.test(b.textContent.trim()) &&
          (b.classList.contains('primary') || b.classList.contains('on'));
      });
      if (sel && window.G && G.player) {
        var range = parseInt(sel.textContent.replace(/\D/g, ''), 10);
        var pageAge = G.player.age;
        document.querySelectorAll('#colMid .card, #colMid [class*="cand"]').forEach(function (card) {
          if (!/阶段|信任/.test(card.textContent)) return;
          var m = card.textContent.match(/(\d{2})岁/);
          if (!m) return;
          var diff = Math.abs(parseInt(m[1], 10) - pageAge);
          card.style.display = diff > range ? 'none' : '';
          card.dataset.f3jAgeHidden = diff > range ? '1' : '';
        });
        var cards = [...document.querySelectorAll('#colMid .card, #colMid [class*="cand"]')]
          .filter(function (c) { return /阶段|信任/.test(c.textContent); });
        var hint = document.getElementById('f3jAgeEmpty');
        if (cards.length && cards.every(function (c) { return c.dataset.f3jAgeHidden === '1'; })) {
          if (!hint) {
            hint = document.createElement('div'); hint.id = 'f3jAgeEmpty';
            hint.style.cssText = 'padding:14px;color:#6F6479;font-size:15px;text-align:center';
            cards[0].parentNode.insertBefore(hint, cards[0]);
          }
          hint.textContent = '当前年龄范围（±' + range + '岁）内暂无可接触干部，可放宽年龄范围或参加活动认识新干部。';
        } else if (hint) hint.remove();
      }
    } catch (e) {}
  };


  var _domFixB20 = domFix;
  domFix = function () {
    _domFixB20();
    try {
      document.querySelectorAll('#colMid div[style*="opacity"]').forEach(function (e) {
        if (e.dataset.f3jVac2 || !/空缺待任用/.test(e.textContent)) return;
        var inner = e.querySelector('div[style*="min-width"]');
        if (!inner) return;
        var lines = [...inner.children].map(function (c) { return c.textContent.trim(); });
        var post = (lines[1] || '').replace(/ · 空缺待任用.*$/, '').trim();
        var nameEl = inner.querySelector('[data-cardname]');
        var hostName = '';
        if (nameEl) { try { hostName = decodeURIComponent(nameEl.getAttribute('data-cardname')); } catch (e) {} }
        var hostM = hostName ? [null, hostName] :
          (lines[2] || '').match(/([\u4e00-\u9fa5]{2,3})主持工作/);
        var dateM = (lines[2] || '').match(/空缺于(\d{4})年(\d{1,2})月/);
        var months = '';
        if (dateM && window.G && G.year) {
          var mm = (G.year - +dateM[1]) * 12 + (G.month - +dateM[2]);
          if (mm >= 0) months = ' · 空缺' + mm + '个月';
        }
        e.dataset.f3jVac2 = '1';
        inner.innerHTML = '<div style="font-size:15px">' + post + '（空缺）</div>' +
          '<div style="color:#6F6479;font-size:13.5px">职数1' + months +
          (hostM ? ' · ' + hostM[1] + '主持工作' : '') + '</div>';
      });
    } catch (e) {}
  };

  /* ---------- fix3j收尾 B23密度: 组织头压缩(不删入口/不降卡字号/触控>=36) ---------- */
  
  
  

  /* B25根源: 身份栏/人物卡主职名改走formatPostName, 不再各页拼接 */
  try {
    if (window.CONC && CONC.mainTitleShort && !CONC.__f3jWrapped) {
      CONC.__f3jWrapped = true;
      var _origMainTitle = CONC.mainTitleShort;
      CONC.mainTitleShort = function (g) {
        try {
          var f = g && g.player && window.formatPostName(g.player);
          if (f) return f;
        } catch (e) {}
        return _origMainTitle(g);
      };
    }
  } catch (e) {}


  /* B25收尾: 玩家可见职务名出口统一净化 + 存档摘要走formatPostName */
  var _domFixFinal = domFix;
  domFix = function () {
    _domFixFinal();
    try {
      /* 筛选两行并一行横滑: 年龄行子节点移入岗位规格行, 入口全保留 */
      /* 年龄筛选行保留独立行, 默认隐藏, 点筛选抽屉时显示(不再并行溢出) */

      /* 头部压缩 inline !important (后置样式特异度战争, inline压死) */
      var imp = function (el, prop, val) {
        if (el) el.style.setProperty(prop, val, 'important'); };
      document.querySelectorAll('#colMid>.card').forEach(function (c) {
        if (c.querySelector('#orgFilter')) imp(c, 'padding-top', '0'); });
      document.querySelectorAll('#orgFilter').forEach(function (f) {
        imp(f, 'margin', '0 12px'); imp(f, 'padding', '0');
        var crumb = f.querySelector('.orgCrumbRow');
        imp(crumb, 'margin', '0'); imp(crumb, 'height', '38px');
        imp(crumb, 'min-height', '38px'); imp(crumb, 'max-height', '38px');
        var seg = f.querySelector('.orgSeg');
        imp(seg, 'margin', '0'); imp(seg, 'height', '40px');
        if (seg) seg.querySelectorAll('button').forEach(function (b) {
          imp(b, 'height', '38px'); imp(b, 'min-height', '38px'); });
        var r2 = f.querySelector('.orgRow2');
        imp(r2, 'margin', '0');
        var close = f.querySelector('.orgCloseBtn');
        imp(close, 'height', '40px'); imp(close, 'min-height', '40px');
        imp(close, 'max-height', '40px'); imp(close, 'width', '40px');
        var vac = f.querySelector('.orgVacBadgeBtn');
        imp(vac, 'height', '40px'); imp(vac, 'min-height', '40px');
      });
      document.querySelectorAll('.orgGroup').forEach(function (grp) {
        imp(grp, 'margin', '0 12px'); imp(grp, 'padding', '0 8px 8px');
        var hd = grp.querySelector(':scope>.orgGroupHd');
        if (hd) {
          imp(hd, 'height', '32px'); imp(hd, 'min-height', '32px');
          imp(hd, 'flex-wrap', 'nowrap'); imp(hd, 'overflow', 'hidden');
          imp(hd, 'align-items', 'center'); imp(hd, 'padding', '0 4px');
          hd.querySelectorAll('.cnt').forEach(function (c) {
            imp(c, 'flex-basis', 'auto'); imp(c, 'white-space', 'nowrap');
            imp(c, 'overflow', 'hidden'); imp(c, 'text-overflow', 'ellipsis');
            imp(c, 'min-width', '0'); });
          hd.querySelectorAll('.fold').forEach(function (c) {
            imp(c, 'padding', '0 2px'); imp(c, 'min-height', '36px');
            imp(c, 'display', 'inline-flex'); imp(c, 'align-items', 'center'); });
        }
      });
      document.querySelectorAll('.orgSeatBox').forEach(function (box) {
        var hd = box.querySelector(':scope>.orgSeatBoxHd');
        var duty = box.querySelector(':scope>.orgDutyCheck');
        if (!hd || !duty) return;
        imp(box, 'display', 'block');
        imp(box, 'margin', '0'); imp(box, 'padding', '0 8px 2px');
        imp(hd, 'min-height', '32px'); imp(hd, 'padding', '0 2px');
        imp(hd, 'align-items', 'center'); imp(hd, 'overflow', 'hidden');
        imp(hd, 'flex-wrap', duty.open ? 'wrap' : 'nowrap');
        if (duty.parentNode !== hd) hd.appendChild(duty);
        imp(duty, 'margin', '0 0 0 auto'); imp(duty, 'padding', '0');
        imp(duty, 'flex', duty.open ? '1 1 100%' : 'none');
        imp(duty, 'max-width', 'none');
        var sum = duty.querySelector('summary');
        if (sum) {
          if (!sum.dataset.f3jShort) { sum.dataset.f3jShort = '1';
            sum.title = sum.textContent; sum.textContent = '分工核对'; }
          imp(sum, 'min-height', '32px'); imp(sum, 'display', 'flex');
          imp(sum, 'align-items', 'center'); imp(sum, 'font-size', '12.5px');
          imp(sum, 'white-space', 'nowrap'); imp(sum, 'line-height', '1.3');
        }
        hd.querySelectorAll(':scope>span').forEach(function (sp) {
          imp(sp, 'white-space', 'nowrap'); imp(sp, 'overflow', 'hidden');
          imp(sp, 'text-overflow', 'ellipsis'); imp(sp, 'min-width', '0'); });
      });


      /* B24机构成员挂载: 玩家所在机构展开时本人入列, 旧机构不残留 */
      var g2 = window.G;
      if (g2 && g2.player && g2.player.position) {
        var orgFull = String(g2.player.position.org || '');
        var orgCore2 = orgFull.replace(/^.*?(省|市|区|县|州|盟|旗)/, '');
        document.querySelectorAll('[data-orgdept]').forEach(function (row) {
          var dept = (row.getAttribute('data-orgdept') || '').split('|')[1] || '';
          var sec2 = String(g2.player.position.sec || '');
          var mine = !!dept && !!orgCore2 &&
            (dept === orgCore2 || orgFull.endsWith(dept) ||
             (sec2 && (dept === sec2 || dept.endsWith(sec2) ||
               sec2.endsWith(dept))));
          var sib = row.nextElementSibling;
          var existing = sib && sib.classList &&
            sib.classList.contains('f3jPlayerMember') ? sib : null;
          var expanded = /收起/.test(row.textContent);
          var wrapEl = row.closest('[data-orgdeptwrap]');
          var hasPlayerCard = !!(wrapEl && wrapEl.querySelector('.isPlayerCard'));
          if (mine && expanded && !existing && !hasPlayerCard) {
            var div = document.createElement('div');
            div.className = 'f3jPlayerMember';
            div.style.cssText = 'padding:8px 10px;margin:4px 0;' +
              'background:#F1EDFF;' +
              'border:1.5px solid #6D5BD6;border-radius:10px;' +
              'font-size:15px;color:#2F2A33';
            div.textContent = g2.player.name + '（你） · ' +
              window.formatPostName(g2.player);
            row.after(div);
          } else if ((!mine || !expanded || hasPlayerCard) && existing) existing.remove();
        });
      }

      /* 职务名文本出口: 组织卡/政府网站/人物卡/关系与消息弹窗标题行统一净化
         (区划前缀去重+业务线名剥离, 与formatPostName同规则) */
      document.querySelectorAll(
        '.orgLeader .tt,.orgStaff .tt,[data-gwleader] .tt,' +
        '#modalHost .pmTitle,#modalHost .personTitle,#modalHost .relTitle,' +
        '.relCard .tt,.contactCard .tt,.msgCard .tt'
      ).forEach(function (el) {
        if (el.children.length) return;
        var t = el.textContent, v = stripBiz(cleanTxt(t));
        if (v && v !== t) el.textContent = v;
      });
      /* 存档摘要/继续页玩家职务走formatPostName */
      var g = window.G;
      if (g && g.player && g.player.position && window.formatPostName) {
        var full = window.formatPostName(g.player);
        var raw = g.player.position.title || '';
        if (full && raw && full !== raw) {
          document.querySelectorAll('#modalHost *,#colMid .saveCard *,#colMid [class*="save"] *')
            .forEach(function (el) {
              if (el.children.length || !el.textContent) return;
              var host = el.closest('#modalHost,.saveCard,[class*="save"]');
              var ctx = host ? host.textContent : '';
              if (!/存档|继续这一局|继续游戏/.test(ctx)) return;
              if (el.textContent.indexOf(raw) >= 0 &&
                  el.textContent.indexOf(full) < 0)
                el.textContent = el.textContent.split(raw).join(full);
            });
        }
      }
    } catch (e) { window.__F3J_FINAL_ERR__ = String(e && e.message || e); }
  };


})();


;
window.__bootWatch&&__bootWatch.stage(58,'正在下载并解析游戏文件 3.3/3.8 MB…');
;
