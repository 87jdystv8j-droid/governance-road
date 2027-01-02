
/* ============================================================
   FIX3G 段4 层级切换性能P0 + 段3密度 + 段5.3建制推导
   根因（实测）：VAC.seatPost 每席调 VAC.ensure，ensure 被 fix2 包裹后
   每次全量 repairPosts 扫描，50席≈800-950ms 同步阻塞。
   修法：ensure/team 按状态指纹 memo；层级切换局部替换列表容器，
   骨架先行、首屏8-10人先出、其余时间片增量追加；筛选行/标题卡/
   面包屑/返回关闭节点不重绘；头像 lazy+44写死；content-visibility。
   ============================================================ */
(function () {
  'use strict';

  /* 真机反馈1 兜底：旧渲染路径引用裸 esc，补全局定义防 ReferenceError 中断渲染 */
  if (!window.esc) {
    window.esc = function (v) {
      return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
    };
  }

  /* 真机反馈5 构建信息移更多->系统->关于（内部构建才显示，正式版零渲染） */
  function injectBuildInfo() {
    var internal = (window.BUILD_CONFIG && BUILD_CONFIG.internal) || false;
    if (!internal) return;
    var list = document.querySelector('.sysList');
    if (!list || document.getElementById('fix3gBuildInfo')) return;
    var bid = '20261231.1' ||
      (window.BUILD_CONFIG && BUILD_CONFIG.buildId) || '';
    var exp = (window.BUILD_CONFIG && '') || '';
    var row = document.createElement('div');
    row.className = 'sysRow';
    row.id = 'fix3gBuildInfo';
    row.innerHTML = '内部测试构建<span class="sysSub">非发行版本 · ' +
      window.esc(bid) + (exp ? ' · 到期 ' + window.esc((window.__fmtBeijing ? __fmtBeijing(exp) : exp)) : '') + '</span>';
    list.appendChild(row);
  }
  window.__injectBuildInfo = injectBuildInfo;

  /* ---------- 段5.3 建制推导 ---------- */
  function areaChar(area, scope) {
    var nm = String(area || '');
    try {
      if (window.DIVADAPT && DIVADAPT.derive) {
        var t = DIVADAPT.derive(nm, scope);
        if (t && t.shortChar) return t.shortChar;
      }
    } catch (e) {}
    if (/自治区$/.test(nm)) return '区';
    if (/自治州$/.test(nm)) return '州';
    if (/自治县$/.test(nm)) return '县';
    if (/自治旗$/.test(nm)) return '旗';
    if (/地区$/.test(nm)) return '地区';
    if (/盟$/.test(nm)) return '盟';
    if (/街道$/.test(nm)) return '街道';
    var m = nm.match(/(省|市|区|县|州|旗|镇|乡)$/);
    if (m) return m[1];
    return scope === 'province' ? '省' : scope === 'city' ? '市' : '县';
  }
  window.__areaChar = areaChar;
  window.__woTerm = function (area, scope) {
    var c = areaChar(area, scope);
    return c === '地区' ? '本地' : '我' + c;
  };
  window.__benTerm = function (area, scope) {
    var c = areaChar(area, scope);
    return c === '地区' ? '本地' : '本' + c;
  };
  window.__quanTerm = function (area, scope) {
    var c = areaChar(area, scope);
    return c === '地区' ? '全地区' : '全' + c;
  };

  /* ---------- 状态指纹（memo 失效依据） ---------- */
  function vacHash(g) {
    var posts = (g && g.vac && g.vac.posts) || {};
    var h = 0, n = 0;
    for (var k in posts) {
      var p = posts[k] || {};
      var str = k + '|' + (p.status || '') + '|' + (p.holderId || '') + '|' + (p.hostName || '');
      for (var i = 0; i < str.length; i++) h = (Math.imul(h, 31) + str.charCodeAt(i)) | 0;
      n++;
    }
    return n + ':' + h;
  }
  var _fpCache = { t: 0, key: '', fp: '' };
  function stateFp(g) {
    /* 单次渲染内 ensure/team 被调用上千次, 指纹250ms内复用; 日期/消息数变即失效 */
    var _k = [g && g.year, g && g.month, g && g.day,
      ((g && g.vac && g.vac.msgs) || []).length].join('|');
    if (_fpCache.fp && _fpCache.key === _k && Date.now() - _fpCache.t < 250)
      return _fpCache.fp;
    var pos = (g && g.player && g.player.position) || {};
    var _fp = [g && g.year, g && g.month, g && g.day,
      pos.province || '', pos.city || '', pos.county || '', pos.title || '', pos.org || '',
      (g && g.player && g.player.level) || 0,
      (g && g.player && g.player.name) || '',
      vacHash(g),
      ((g && g.vac && g.vac.msgs) || []).length,
      (g && g.vacancy && g.vacancy.job && g.vacancy.job.title) || ''
    ].join('|');
    _fpCache = { t: Date.now(), key: _k, fp: _fp };
    return _fp;
  }
  window.__orgStateFp = stateFp;

  /* ---------- memo：VAC.ensure / REG.team ---------- */
  var ensureCache = { g: null, fp: '', ret: undefined };
  var teamCache = new Map();
  function installMemos() {
    if (window.VAC && VAC.ensure && !VAC.ensure.__fix3gMemo) {
      var origEnsure = VAC.ensure;
      var wrappedEnsure = function (g) {
        if (!g) return origEnsure(g);
        var fp = stateFp(g);
        if (ensureCache.g === g && ensureCache.fp === fp) return ensureCache.ret;
        var ret = origEnsure(g);
        ensureCache = { g: g, fp: stateFp(g), ret: ret };
        return ret;
      };
      wrappedEnsure.__fix3gMemo = true;
      VAC.ensure = wrappedEnsure;
    }
    if (window.REG && REG.team && !REG.team.__fix3gMemo) {
      var origTeam = REG.team;
      var wrappedTeam = function (g, scope, prov, city, county) {
        if (!g || !g.player) return origTeam(g, scope, prov, city, county);
        var pos = g.player.position || {};
        var key = [scope || '', prov || pos.province || '', city || pos.city || '',
          county || pos.county || '', stateFp(g)].join('|');
        if (teamCache.has(key)) return teamCache.get(key);
        var team = origTeam(g, scope, prov, city, county);
        if (teamCache.size > 24) teamCache.clear();
        teamCache.set(key, team);
        return team;
      };
      wrappedTeam.__fix3gMemo = true;
      REG.team = wrappedTeam;
    }
  }
  window.__fix3gInstallMemos = installMemos;
  installMemos();
  /* fix2 等后置包裹可能覆盖 ensure/team，组织页每次切换前复查补装 */
  var memoGuard = setInterval(function () {
    if ((window.VAC && VAC.ensure && !VAC.ensure.__fix3gMemo) ||
        (window.REG && REG.team && !REG.team.__fix3gMemo)) installMemos();
  }, 1500);
  setTimeout(function () { clearInterval(memoGuard); }, 60000);

  /* ---------- 段3 沉浸式 class 同步 ---------- */
  function syncImmersive() {
    document.body.classList.toggle('orgImmersive', window.__PAGE === 'org');
    if (window.__PAGE === 'org' && window.__prewarmOrg) {
      clearTimeout(window.__prewarmT);
      window.__prewarmT = setTimeout(window.__prewarmOrg, 400);
    }
  }
  var colMidEl = document.getElementById('colMid');
  if (colMidEl && window.MutationObserver) {
    new MutationObserver(function () { syncImmersive(); injectBuildInfo(); })
      .observe(colMidEl, { childList: true });
  }
  injectBuildInfo();
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#tabBar a')) setTimeout(syncImmersive, 0);
  }, true);
  syncImmersive();

  /* ---------- 段4 层级切换：局部替换 + 骨架 + 增量追加 ---------- */
  window.__orgPerf = window.__orgPerf || [];
  window.__orgLong = window.__orgLong || [];
  try {
    new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (en) {
        window.__orgLong.push({ start: Math.round(en.startTime), dur: Math.round(en.duration) });
      });
    }).observe({ entryTypes: ['longtask'] });
  } catch (e) {}

  var htmlCache = new Map();
  function orgHtml(g, scope) {
    var of = window.__orgFilter || {};
    var key = [scope, stateFp(g), JSON.stringify(of), window.__orgSearch || '',
      JSON.stringify(g.__orgFold || {}), JSON.stringify(window.__orgOpen || {})].join('|');
    if (htmlCache.has(key)) return { html: htmlCache.get(key), cacheHit: true };
    var html = window.ORGX2.render(g);
    if (htmlCache.size > 12) htmlCache.clear();
    htmlCache.set(key, html);
    return { html: html, cacheHit: false };
  }

  function fixImgs(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('.orgLeader img,.orgStaff img').forEach(function (img, i) {
      if (img.dataset.__fx === '1') return; img.dataset.__fx = '1';
      img.setAttribute('width', '34');
      img.setAttribute('height', '34');
      if (i < 16) { img.setAttribute('loading', 'eager');
        img.setAttribute('fetchpriority', 'high'); img.setAttribute('decoding', 'sync'); }
      else { img.setAttribute('loading', 'lazy'); img.setAttribute('decoding', 'async'); }
      if (img.style.opacity !== '1') img.style.opacity = '1';
      if (window.__avDecode) __avDecode(img.getAttribute('src'));
    });
  }

  /* 空闲预热三档 HTML（切回读缓存；首切也不在点击路径上同步构建） */
  var prewarming = false;
  function prewarmOrg() {
    if (prewarming || window.__PAGE !== 'org' || window.__vacView || window.__orgTable) return;
    var g = window.G;
    if (!g || !window.ORGX2 || !document.getElementById('orgListWrap')) return;
    prewarming = true;
    installMemos();
    var scopes = ['province', 'city', 'district'];
    var savedScope = window.__orgViewScope;
    var savedOpen = window.__orgOpen;
    var idx = 0;
    function step() {
      if (document.hidden) { setTimeout(step, 400); return; } /* 后台暂停续算, idx保留 */
      if (idx >= scopes.length || window.__PAGE !== 'org') {
        window.__orgViewScope = savedScope;
        window.__orgOpen = savedOpen;
        prewarming = false;
        return;
      }
      var sc = scopes[idx++];
      window.__orgViewScope = sc;
      window.__orgOpen = {};
      try { orgHtml(g, sc); } catch (e) {}
      window.__orgViewScope = savedScope;
      window.__orgOpen = savedOpen;
      if (window.requestIdleCallback) requestIdleCallback(step, { timeout: 800 });
      else setTimeout(step, 60);
    }
    if (window.requestIdleCallback) requestIdleCallback(step, { timeout: 800 });
    else setTimeout(step, 60);
  }
  window.__prewarmOrg = prewarmOrg;

  var fixImgT = null;
  function scheduleFixImgs() {
    clearTimeout(fixImgT);
    fixImgT = setTimeout(function () {
      var w = document.getElementById('orgListWrap');
      if (w) fixImgs(w);
    }, 60);
  }
  if (colMidEl && window.MutationObserver) {
    new MutationObserver(function () {
      if (window.__PAGE === 'org') scheduleFixImgs();
    }).observe(colMidEl, { childList: true, subtree: false });
  }

  var switchSeq = 0;
  function switchOrg(v) {
    installMemos();
    var g = window.G;
    var wrap = document.getElementById('orgListWrap');
    if (!g || !wrap || !window.ORGX2) {
      window.__orgViewScope = v === 'auto' ? null : v;
      window.__orgOpen = {};
      if (window.__render) __render();
      return;
    }
    var seq = ++switchSeq;
    var t0 = performance.now();
    try { performance.mark('orgSwitch:start'); } catch (e) {}
    var rec = { to: v, from: window.__orgViewScope || 'auto', startAt: Math.round(t0) };
    window.__orgViewScope = v === 'auto' ? null : v;
    window.__orgOpen = {};
    var scope = window.__orgViewScope ||
      ((g.player.level || 0) >= 7 ? 'province' : (g.player.level || 0) >= 5 ? 'city' : 'district');
    rec.scope = scope;
    /* 分段选中态立即反馈（筛选行节点不重绘） */
    document.querySelectorAll('[data-orglvv]').forEach(function (b) {
      var on = b.getAttribute('data-orglvv') === scope;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    /* 骨架立即出，旧内容保留在骨架下到新首屏 ready */
    var skel = document.createElement('div');
    skel.className = 'orgSkelOverlay';
    skel.setAttribute('aria-hidden', 'true');
    skel.innerHTML = '<div class="orgSkelCard"><i></i><i></i><i></i></div>' +
      '<div class="orgSkelCard"><i></i><i></i><i></i></div>' +
      '<div class="orgSkelCard"><i></i><i></i><i></i></div>';
    wrap.innerHTML = '';
    wrap.appendChild(skel);
    requestAnimationFrame(function () {
      rec.skeletonMs = Math.round(performance.now() - t0);
      setTimeout(function () { build(); }, 0);
    });

    function build() {
      if (seq !== switchSeq) return;
      var tb = performance.now();
      var got = orgHtml(g, scope);
      rec.buildMs = Math.round(performance.now() - tb);
      rec.cacheHit = got.cacheHit;
      rec.htmlBytes = got.html.length;
      var marker = '<div id="orgListWrap">';
      var cut = got.html.indexOf(marker);
      if (cut < 0) { /* 结构异常回退全量渲染 */
        if (window.__render) __render();
        return;
      }
      var headHtml = got.html.slice(0, cut);
      var listHtml = got.html.slice(cut + marker.length).replace(/<\/div><\/div>\s*$/, '');
      /* 头部就地更新：标题卡/面包屑/卡头尾注文字，节点 identity 不变 */
      var tpl = document.createElement('template');
      tpl.innerHTML = headHtml;
      var newArea = tpl.content.querySelector('.orgAreaFull');
      var oldArea = document.querySelector('.orgAreaFull');
      if (newArea && oldArea) oldArea.innerHTML = newArea.innerHTML;
      var newPath = tpl.content.querySelector('.orgPath');
      var oldPath = document.querySelector('.orgPath');
      if (newPath && oldPath) {
        oldPath.innerHTML = newPath.innerHTML;
        oldPath.title = newPath.title;
      }
      var newTail = tpl.content.querySelector('#colMid .ch .tail, .ch .tail');
      var oldTail = document.querySelector('#colMid .ch .tail');
      if (newTail && oldTail) oldTail.textContent = newTail.textContent;
      rec.headIdentityKept = !!(
        document.querySelector('#orgFilter') &&
        document.querySelector('.orgBackBtn') &&
        document.querySelector('.orgCloseBtn'));
      rec.filterNode = document.querySelector('#orgFilter');
      rec.crumbNode = document.querySelector('.orgCrumbRow');

      /* 列表按 section 切分，逐段解析、时间片追加 */
      var parts = listHtml.split(/(?=<section class="orgGroup")/).filter(function (x) {
        return x.trim().length > 0;
      });
      var queue = [];
      var firstPaintDone = false;
      function enqueueSection(secHtml) {
        queue.push(function () {
          var t = document.createElement('template');
          t.innerHTML = secHtml.trim();
          var sec = t.content.firstElementChild;
          if (!sec) return;
          var children = [].slice.call(sec.children);
          children.forEach(function (c) { sec.removeChild(c); });
          wrap.appendChild(sec);
          /* 子任务保序生成，整段插到队列头（先于下一 section） */
          var sub = [];
          var deptBatch = [];
          function flushDept() {
            if (!deptBatch.length) return;
            var batch = deptBatch; deptBatch = [];
            sub.push(function () {
              batch.forEach(function (d) { sec.appendChild(d); fixImgs(d); });
            });
          }
          children.forEach(function (child) {
            if (child.classList && child.classList.contains('orgSeatBox')) {
              flushDept();
              var kids = [].slice.call(child.children);
              kids.forEach(function (k) { child.removeChild(k); });
              var headKids = kids.filter(function (k) {
                return !(k.classList && k.classList.contains('orgLeader'));
              });
              var cards = kids.filter(function (k) {
                return k.classList && k.classList.contains('orgLeader');
              });
              sub.push(function () {
                sec.appendChild(child);
                headKids.forEach(function (k) { child.appendChild(k); });
                var first = cards.splice(0, 6);
                first.forEach(function (c) { child.appendChild(c); });
                fixImgs(child);
                if (!firstPaintDone) {
                  firstPaintDone = true;
                  requestAnimationFrame(function () {
                    rec.firstCardsMs = Math.round(performance.now() - t0);
                    try {
                      performance.mark('orgSwitch:first');
                      performance.measure('orgSwitch:firstPaint', 'orgSwitch:start', 'orgSwitch:first');
                    } catch (e) {}
                  });
                }
              });
              while (cards.length) {
                (function (batch) {
                  sub.push(function () {
                    batch.forEach(function (c) { child.appendChild(c); });
                    fixImgs(child);
                  });
                })(cards.splice(0, 4));
              }
            } else if (child.classList && child.classList.contains('orgDeptHd')) {
              flushDept();
              sub.push(function () { sec.appendChild(child); });
            } else {
              deptBatch.push(child);
              if (deptBatch.length >= 4) flushDept();
            }
          });
          flushDept();
          queue = sub.concat(queue);
        });
      }
      parts.forEach(enqueueSection);

      /* 首片：清旧列表 + 第一段骨架/席位盒/首8卡，同步完成即出首屏 */
      var cleared = false;
      function runSlice(budgetMs) {
        if (seq !== switchSeq) return;
        if (document.hidden) { setTimeout(function () { runSlice(budgetMs); }, 400); return; }
        var sliceStart = performance.now();
        if (!cleared) {
          cleared = true;
          var sk = wrap.querySelector('.orgSkelOverlay');
          wrap.innerHTML = '';
          if (sk) { /* 骨架随旧内容一并移除，新首屏同帧接替，无白屏帧 */ }
        }
        while (queue.length) {
          var task = queue.shift();
          task();
          if (performance.now() - sliceStart > budgetMs) break;
        }
        if (queue.length) {
          if (window.requestIdleCallback) requestIdleCallback(function () { runSlice(12); }, { timeout: 120 });
          else setTimeout(function () { runSlice(12); }, 0);
        } else {
          requestAnimationFrame(function () {
            rec.completeMs = Math.round(performance.now() - t0);
            rec.nodes = wrap.querySelectorAll('*').length;
            rec.imgs = wrap.querySelectorAll('img').length;
            rec.cards = wrap.querySelectorAll('.orgLeader').length;
            rec.longtasks = window.__orgLong.filter(function (x) {
              return x.start >= rec.startAt - 5 && x.start <= rec.startAt + rec.completeMs + 50;
            });
            rec.maxBlockMs = rec.longtasks.reduce(function (a, x) { return Math.max(a, x.dur); }, 0);
            delete rec.filterNode; delete rec.crumbNode;
            try {
              performance.mark('orgSwitch:complete');
              performance.measure('orgSwitch:complete', 'orgSwitch:start', 'orgSwitch:complete');
            } catch (e) {}
            window.__orgPerf.push(rec);
            if (window.__orgPerfCb) window.__orgPerfCb(rec);
            prewarmOrg();
          });
        }
      }
      runSlice(100000); /* 整段一次插入, 禁增量追加中间帧重影 */
    }
  }
  window.__switchOrg = switchOrg;

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-orglvv]');
    if (!b) return;
    if (window.__PAGE !== 'org' || window.__vacView || window.__orgTable) return;
    e.preventDefault();
    e.stopPropagation();
    switchOrg(b.getAttribute('data-orglvv'));
  }, true);
})();

;

/* ============================================================
   FIX3H 建设入口可见性 + 青云志式建设框架（Jason追加）
   入口：政务页城市建设入口卡（源头注入）+ 更多入口不滤 perm（源头改）。
   框架：数据条紧凑横滑/地图主体/12类分类条映射现有工具/项目卡2列
   （造价工期占地效果维护）/选址预览绿红（现有 validate）/确认扣款
   进工程列表阶段筹资→招标→施工→竣工验收，推进一月推进，竣工才落格
   并走现有 linkBuild 联动（GDP/财政/人口/宜居/省份排行 buildScore）。
   无权限：全页可看分类项目地图工程，选址开工置灰+解锁岗位说明，
   施工拦截 canBuild 校验不回退（validatePlan 原校验 + 本层拦截）。
   存档兼容：g.buildProjects / townGrid.buildReserved 缺失自动初始化，
   旧 townGrid 原样读。负责人从组织 NPC 选（同 personId）。
   ============================================================ */
(function () {
  'use strict';
  if (window.__BUILD_FW) return;
  var STAGES = ['筹资', '招标', '施工', '竣工验收'];
  var UNLOCK = '建设权限岗位：政府正副职决策、乡镇正职额度内组织小型项目；' +
    '发改岗立项审批环节；自然资源/住建/财政承办环节。' +
    '本岗位无建设权限，只读查看地图、分类、项目与工程，不能选址开工。';
  /* 12类 -> 现有工具映射（只读展示目录与抽屉 PLAN_CATS 同口径，不造假项目） */
  var CATS = [
    ['safety', '公共安全'], ['admin', '行政'], ['road', '道路'], ['land', '土地规划'],
    ['power', '电力'], ['water', '供水'], ['env', '环境'], ['transport', '交通'],
    ['edu', '教育'], ['med', '医疗'], ['park', '公园'], ['project', '工程']];
  var CATALOG = {
    safety: [['消防站', '0.200亿', '约2个月', '1个小地块', '治安与消防覆盖', '4.00万/月']],
    admin: [['行政办公用地', '0.004亿', '约1个月', '1个小地块', '行政办公与就业', '0.08万/月']],
    road: [['道路', '0.003亿/格', '按长度', '按长度（每格）', '路网通达与地价', '0.06万/月/格'],
      ['地铁', '0.060亿/格', '按长度', '按长度（每格）', '轨道交通通达', '1.20万/月/格'],
      ['高速', '0.080亿/格', '按长度', '按长度（每格）', '对外交通与物流', '1.60万/月/格',
      ['铁路', '0.120亿/格', '按长度', '按长度（每格）', '铁路货运通达', '2.40万/月/格'],
      ['高铁', '0.250亿/格', '按长度', '按长度（每格）', '高铁通达', '5.00万/月/格']]],
    land: [['一类居住（低密度）', '0.001亿', '约1个月', '1个小地块', '居住人口', '0.02万/月'],
      ['二类居住（中密度）', '0.003亿', '约1个月', '1个小地块', '居住人口', '0.05万/月'],
      ['三类居住（高密度）', '0.005亿', '约2个月', '1个小地块', '居住人口', '0.10万/月'],
      ['商业设施用地', '0.003亿', '约1个月', '1个小地块', '商业就业与税收', '0.06万/月'],
      ['商务办公用地', '0.005亿', '约2个月', '1个小地块', '商务就业与税收', '0.09万/月'],
      ['一类工业（高新）', '0.005亿', '约2个月', '1个小地块', '高新产业与税收', '0.10万/月'],
      ['二类工业', '0.004亿', '约2个月', '1个小地块', '工业就业与税收', '0.08万/月'],
      ['三类工业（重工）', '0.006亿', '约2个月', '1个小地块', '重工产值（生态承压）', '0.13万/月'],
      ['物流仓储用地', '0.003亿', '约1个月', '1个小地块', '物流就业与税收', '0.05万/月']],
    power: [['变电站', '0.400亿', '约3个月', '1个小地块', '电力保障', '8.00万/月']],
    water: [['自来水厂', '0.300亿', '约3个月', '1个小地块', '供水保障', '6.00万/月']],
    env: [['垃圾处理厂', '0.350亿', '约3个月', '1个小地块', '环境卫生', '7.00万/月'],
      ['防护绿地', '0.001亿', '约1个月', '1个小地块', '生态防护', '0.01万/月'],
      ['农林用地', '0.001亿', '约1个月', '1个小地块', '生态与农业', '0.01万/月']],
    transport: [['高铁站', '0.600亿', '约4个月', '1个小地块', '高铁通达与商业', '12.00万/月'],
      ['机场', '1.200亿', '约5个月', '1个小地块', '航空通达与商业', '24.00万/月'],
      ['港口码头', '0.900亿', '约4个月', '1个小地块', '港口物流与商业', '18.00万/月'],
      ['地铁', '0.060亿/格', '按长度', '按长度（每格）', '轨道交通通达', '1.20万/月/格']],
    edu: [['教育科研用地', '0.003亿', '约2个月', '1个小地块', '教育覆盖与就业', '0.05万/月']],
    med: [['医疗卫生用地', '0.003亿', '约2个月', '1个小地块', '医疗覆盖与就业', '0.06万/月']],
    park: [['公园绿地', '0.001亿', '约1个月', '1个小地块', '宜居与生态', '0.02万/月'],
      ['广场用地', '0.001亿', '约1个月', '1个小地块', '宜居与公共活动', '0.02万/月']],
    project: [['拆迁', '0.001亿', '即时', '1个小地块', '腾退土地再开发', '0万/月'],
      ['三类工业（重工）', '0.006亿', '约2个月', '1个小地块', '重工产值（生态承压）', '0.13万/月'],
      ['物流仓储用地', '0.003亿', '约1个月', '1个小地块', '物流就业与税收', '0.05万/月']]
  };
  var DUR = { zone: 4, point: 8, line: 4, demolish: 2 };
  var DUR_KEY = { r3: 6, b2: 6, m1: 6, m2: 6, m3: 8, a3: 6, a5: 6, g1: 3, g2: 3, g3: 3, e2: 3,
    water: 10, power: 10, waste: 10, fire: 8, airport: 20, port: 16, station: 16 };
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>\"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function projects(g) {
    if (!Array.isArray(g.buildProjects)) g.buildProjects = [];
    return g.buildProjects;
  }
  function reserved(g) {
    if (!g.townGrid) return {};
    if (!g.townGrid.buildReserved || typeof g.townGrid.buildReserved !== 'object')
      g.townGrid.buildReserved = {};
    return g.townGrid.buildReserved;
  }
  function dateAddWeeks(g, w) {
    var d = new Date(Date.UTC(g.year, g.month - 1, g.day + w * 7));
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' +
      String(d.getUTCDate()).padStart(2, '0');
  }
  function stageOf(p) {
    if (p.status === '已竣工') return 3;
    var r = p.duration ? p.elapsed / p.duration : 0;
    return r < 0.2 ? 0 : r < 0.4 ? 1 : r < 1 ? 2 : 3;
  }
  function leaderOptions(g) {
    var out = [], seen = {};
    try {
      var x = window.ORGX2 && ORGX2.build(g);
      if (x) x.cols.filter(function (c) { return c.scope === 'district'; })
        .concat(x.cols.filter(function (c) { return c.scope !== 'district'; }))
        .forEach(function (col) { /* 区县层优先，负责人默认本级领导 */
        col.seats.forEach(function (s) {
          if (s.personId && s.name && !seen[s.personId] && out.length < 80) {
            seen[s.personId] = 1;
            out.push({ personId: s.personId, name: s.name, title: String(s.title || '').split(/，?兼任/)[0] });
          }
        });
        col.depts.forEach(function (d) {
          var h = d.head;
          if (h && h.personId && h.name && !seen[h.personId] && out.length < 80) {
            seen[h.personId] = 1;
            out.push({ personId: h.personId, name: h.name, title: d.name + '负责人' });
          }
        });
      });
    } catch (e) {}
    return out;
  }
  function snapshot(g) {
    var st = null;
    try { st = window.__cityState && __cityState.stats(g); } catch (e) {}
    var m = (g.player && g.player.metrics) || {};
    return { finance: g.finance || 0, buildScore: g.buildScore || 0,
      gdpMetric: m.gdp || 0, fiscalMetric: m.fiscal || 0, welfareMetric: m.welfare || 0,
      mapGdp: st ? Math.round(st.gdp * 100) / 100 : null,
      pop: st ? st.pop : null, happy: st ? Math.round(st.happy) : null };
  }
  function projectsHtml(g, scope) {
    var list = projects(g);
    var opts = list.length ? leaderOptions(g) : [];
    var cards = list.length ? list.slice().reverse().map(function (p) {
      var st = stageOf(p);
      var pct = p.status === '已竣工' ? 100 : Math.min(100, Math.round(p.elapsed / p.duration * 100));
      var chips = STAGES.map(function (n, i) {
        return '<span class="buildStage' + (i < st || p.status === '已竣工' ? ' done' : i === st ? ' on' : '') + '">' + n + '</span>';
      }).join('<i>→</i>');
      var sel = opts.length
        ? '<select class="buildLeaderSel" data-buildleader="' + esc(p.id) + '" aria-label="工程负责人">' +
          opts.map(function (o) {
            return '<option value="' + esc(o.personId) + '"' +
              (p.leader && p.leader.personId === o.personId ? ' selected' : '') + '>' +
              esc(o.name) + '（' + esc(o.title) + '）</option>';
          }).join('') + '</select>'
        : esc(p.leader ? p.leader.name : '待指派');
      return '<div class="buildProjCard" data-buildproj="' + esc(p.id) + '">' +
        '<div class="buildProjHd"><b>' + esc(p.name) + '</b>' +
        '<span class="tag">' + esc(p.status) + '</span>' +
        '<span class="sm dim">' + esc(p.locText || '') + '</span></div>' +
        '<div class="buildStages">' + chips + '</div>' +
        '<div class="buildProg"><i style="width:' + pct + '%"></i></div>' +
        '<div class="sm dim">进度 ' + Math.min(p.duration, p.elapsed) + '/' + p.duration + '周（' + pct + '%）· 造价 ' +
        p.cost.toFixed(3) + '亿 · 预计竣工 ' + esc(p.eta) + ' · 效果 ' + esc(p.effect || '') + '</div>' +
        '<div class="sm">负责人 ' + sel + '</div></div>';
    }).join('')
      : '<p class="sm dim" style="margin:4px 2px">暂无在建工程。' +
        (scope && scope.canBuild ? '在上方分类选项目 → 点地块选址预览 → 确认开工，工程进此列表按月推进。'
          : '辖区工程开工后在此列表可见阶段与进度（只读）。') + '</p>';
    return '<div class="buildFwSec" id="buildProjects"><div class="buildFwHd"><b>工程列表</b>' +
      '<span class="sm dim">筹资 → 招标 → 施工 → 竣工验收 · 推进一月推进进度</span></div>' + cards + '</div>';
  }
  function readonlyHtml(g, scope) {
    var cat = window.__buildCat || 'land';
    if (!CATALOG[cat]) cat = 'land';
    var bar = CATS.map(function (c) {
      return '<button type="button" data-buildcat="' + c[0] + '" class="' +
        (cat === c[0] ? 'on' : '') + '">' + c[1] + '</button>';
    }).join('');
    var cards = CATALOG[cat].map(function (it) {
      return '<button type="button" class="buildProjItem" disabled aria-disabled="true">' +
        '<b>' + esc(it[0]) + '</b><span>造价 ' + esc(it[1]) + ' · 工期 ' + esc(it[2]) + '</span>' +
        '<span>占地 ' + esc(it[3]) + ' · 维护 ' + esc(it[5]) + '</span>' +
        '<span>效果 ' + esc(it[4]) + '</span>' +
        '<span class="buildLock">选址开工（无权限置灰）</span></button>';
    }).join('');
    return '<div class="buildFwSec" id="buildReadonly"><div class="buildFwHd"><b>建设分类与项目（只读）</b>' +
      '<span class="sm dim">' + esc(scope.permName || '') + '</span></div>' +
      '<div class="buildCatBar">' + bar + '</div>' +
      '<div class="buildProjGrid">' + cards + '</div>' +
      '<p class="sm buildUnlockNote">' + UNLOCK + '</p></div>';
  }
  function frameworkHtml(g) {
    var scope = window.GOV_SCOPE ? GOV_SCOPE(g) : { canBuild: false, permName: '' };
    return '<div class="buildFw" id="buildFw">' +
      (scope.canBuild ? '' : readonlyHtml(g, scope)) +
      projectsHtml(g, scope) + '</div>';
  }
  /* 渲染包裹：框架区插入地图列之后（grid 全宽行），数据层不重写 */
  if (window.renderCityPlanner && !renderCityPlanner.__buildFw) {
    var origRender = window.renderCityPlanner;
    var wrapped = function (g) {
      var html = origRender(g);
      try {
        if (html.indexOf('id="planCard"') >= 0 && html.indexOf('id="buildFw"') < 0) {
          var marker = '<div class="planData"';
          var i = html.indexOf(marker);
          if (i >= 0) html = html.slice(0, i) + frameworkHtml(g) + html.slice(i);
        }
      } catch (e) {}
      return html;
    };
    wrapped.__buildFw = true;
    window.renderCityPlanner = wrapped;
  }
  /* 分类切换（只读区）+ 负责人指派（同 personId） */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-buildcat]');
    if (!b) return;
    window.__buildCat = b.getAttribute('data-buildcat');
    if (window.__render) __render();
  });
  document.addEventListener('change', function (e) {
    var sel = e.target.closest && e.target.closest('[data-buildleader]');
    if (!sel || !window.G) return;
    var p = projects(G).find(function (x) { return x.id === sel.getAttribute('data-buildleader'); });
    if (!p) return;
    var opt = leaderOptions(G).find(function (o) { return o.personId === sel.value; });
    if (opt) {
      p.leader = opt;
      if (window.__toast) __toast('工程负责人已指派：' + opt.name + '（' + opt.title + '）');
      if (window.__save) __save();
    }
  });
  /* 工程进行中禁用撤销：撤销快照不含工程，防退钱后工程继续白建 */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('#planUndo');
    if (!btn || !window.G) return;
    if (projects(G).some(function (p) { return p.status !== '已竣工'; })) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (window.__toast) __toast('有工程在建，竣工前不能撤销上一步（防账实不符）');
    }
  }, true);
  /* 确认拦截：有权限建设工具 -> 阶段化工程（扣款在开工，竣工落格）；
     无权限/业务操作/审批/拆迁走原 confirmPlan（canBuild 校验不回退） */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('#planConfirm');
    if (!btn || btn.disabled || !window.G || !window.__cityState) return;
    var g = window.G, plan = __cityState.plan, tool = plan && plan.tool;
    if (!tool || tool.kind === 'demolish' || plan.op ||
        (plan.preview && plan.preview.type === 'approve')) return;
    var scope = window.GOV_SCOPE(g);
    if (!scope.canBuild) return; /* 原校验拦截并提示 */
    var v = __cityState.validate(g);
    if (!v.ok) return; /* 原路径提示原因 */
    var res = reserved(g);
    var keys = tool.kind === 'line'
      ? (v.pts || []).map(function (pt) { return pt[0] + ',' + pt[1] + ',-1'; })
      : [plan.sel.x + ',' + plan.sel.y + ',' + plan.sel.si];
    if (keys.some(function (k) { return res[k]; })) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (window.__toast) __toast('该地块已有在建工程占地，竣工前不能重复开工');
      return;
    }
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    var dur = tool.kind === 'line'
      ? Math.max(2, Math.ceil((v.pts || []).length / 4))
      : (DUR_KEY[tool.key] || DUR[tool.kind] || 4);
    var before = snapshot(g);
    g.finance = Math.round(((g.finance || 0) - v.cost) * 10000) / 10000;
    if (scope.perm === 'organize' && v.cost && g.buildQuota)
      g.buildQuota.used = Math.round(((g.buildQuota.used || 0) + v.cost) * 10000) / 10000;
    var leaders = leaderOptions(g);
    var proj = {
      id: 'bp' + Date.now().toString(36) + Math.floor(Math.random() * 1e4),
      name: v.label || tool.key, kind: tool.kind, key: tool.key,
      sel: plan.sel ? { x: plan.sel.x, y: plan.sel.y, si: plan.sel.si } : null,
      pts: v.pts || null, roadStart: plan.roadStart || null,
      cost: v.cost, duration: dur, elapsed: 0, status: '筹资',
      startDate: g.year + '-' + g.month + '-' + g.day,
      eta: dateAddWeeks(g, dur),
      locText: tool.kind === 'line' ? '线型工程 ' + (v.pts || []).length + ' 格'
        : '地块(' + plan.sel.x + ',' + plan.sel.y + ')小地块' + (plan.sel.si + 1),
      effect: '竣工后计入辖区GDP/财政/宜居与省份排行',
      leader: leaders.find(function (o) { return /县委书记|区委书记|县长|区长/.test(o.title); }) || leaders[0] || null, before: before, after: null
    };
    keys.forEach(function (k) { res[k] = proj.id; });
    projects(g).push(proj);
    plan.preview = null; plan.roadStart = null;
    if (window.__toast) __toast('工程已立项开工「' + proj.name + '」· 造价 ' +
      v.cost.toFixed(3) + '亿已扣 · 工期约' + Math.max(1, Math.round(dur / 4)) + '个月 · 预计竣工 ' + proj.eta);
    if (window.__save) __save();
    if (window.__render) __render();
  }, true);
  function completeProject(g, p) {
    var plan = window.__cityState && __cityState.plan;
    if (!plan) return false;
    var savedTool = plan.tool, savedSel = plan.sel, savedRoad = plan.roadStart,
      savedOp = plan.op, savedPreview = plan.preview;
    plan.tool = { kind: p.kind, key: p.key };
    plan.sel = p.sel; plan.roadStart = p.roadStart; plan.op = null; plan.preview = null;
    /* 开工已扣款：竣工落格前退回，confirmPlan 再扣，净扣一次 */
    g.finance = (g.finance || 0) + p.cost; /* 不舍入，confirmPlan 扣款舍入后净扣一次 */
    if (g.buildQuota && g.buildQuota.abs === g.year * 12 + g.month)
      g.buildQuota.used = Math.max(0, Math.round(((g.buildQuota.used || 0) - p.cost) * 10000) / 10000);
    var ok = false;
    try { ok = __cityState.confirm(g); } catch (e) { ok = false; }
    plan.tool = savedTool; plan.sel = savedSel; plan.roadStart = savedRoad;
    plan.op = savedOp; plan.preview = savedPreview;
    if (!ok) {
      g.finance = (g.finance || 0) - p.cost;
      return false;
    }
    var res = reserved(g);
    Object.keys(res).forEach(function (k) { if (res[k] === p.id) delete res[k]; });
    p.status = '已竣工';
    p.doneDate = g.year + '-' + g.month + '-' + g.day;
    p.after = snapshot(g);
    if (window.__toast) __toast('工程竣工验收「' + p.name + '」，已计入辖区数据与省份排行');
    return true;
  }
  function tick(g, force) {
    if (!g || !g.player) return [];
    var dateKey = g.year + '-' + g.month + '-' + g.day;
    if (!force && g.__buildTickDate === dateKey) return [];
    g.__buildTickDate = dateKey;
    var changed = [];
    projects(g).forEach(function (p) {
      if (p.status === '已竣工') return;
      p.elapsed += 4; /* 月推进: 工期仍以周计, 一次推进4周 */
      if (p.elapsed >= p.duration) {
        if (completeProject(g, p)) changed.push(p.id + ':done');
        else { p.elapsed = Math.max(0, p.duration - 4); p.status = '施工'; changed.push(p.id + ':retry'); }
      } else {
        p.status = STAGES[stageOf(p)];
        changed.push(p.id + ':' + p.status + ':' + p.elapsed + '/' + p.duration);
      }
    });
    if (changed.length && window.__save) __save();
    return changed;
  }
  if (window.__advanceWeek && !__advanceWeek.__buildFw) {
    var adv = window.__advanceWeek;
    var wrappedAdv = function () {
      var r = adv();
      try { tick(window.G); } catch (e) {}
      return r;
    };
    wrappedAdv.__buildFw = true;
    window.__advanceWeek = wrappedAdv;
  }
  if (window.REL && REL.afterAdvance && !REL.afterAdvance.__buildFw) {
    var after = REL.afterAdvance;
    var wrappedAfter = function () {
      after();
      try { tick(window.G); } catch (e) {}
    };
    wrappedAfter.__buildFw = true;
    REL.afterAdvance = wrappedAfter;
  }
  window.__BUILD_FW = { tick: tick, projectsHtml: projectsHtml,
    readonlyHtml: readonlyHtml, snapshot: snapshot, STAGES: STAGES, UNLOCK: UNLOCK };

})();

;
/* ============================================================
   B26 职位全阶梯/案件交接 + B27 人事关系全量重算（fix3j 正式版前闭环）
   同一事务：任职签名变化（晋升/平调/跨省/降职/明升暗降/兼任增减/
   主持转正/旧存档中毒迁移）时，一次完成：
   旧办件逐件交接给具名继任者（同 personId，组织/岗位动态可见）、
   直接领导/分管领导/考核评价人/组织谈话人/任免机关按新岗重算、
   新领导好感不继承旧领导、旧领导/旧同事归档为曾共事、
   到任谈话留痕、缓存与关系名单失效重建。任一步失败整批回滚快照字段。
   ============================================================ */
(function () {
  'use strict';
  if (window.__B26B27__) return;
  window.__B26B27__ = true;
  var BIZ = ['审查调查', '监督检查', '案件审理', '执纪审查'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function dateStr(g) { return (g.year || 2024) + '年' + (g.month || 1) + '月' + (g.day || 1) + '日'; }
  function weekOf(g) {
    var t = Date.UTC(g.year || 2024, (g.month || 1) - 1, g.day || 1);
    return Math.floor((t - Date.UTC(2024, 0, 1)) / 604800000);
  }
  function cleanDept(org) {
    return String(org || '')
      .replace(/^(黑龙江省|吉林省|辽宁省|河北省|陕西省|山西省|甘肃省|青海省|四川省|云南省|贵州省|湖南省|湖北省|河南省|山东省|江苏省|浙江省|安徽省|福建省|江西省|广东省|海南省|台湾省|内蒙古自治区|广西壮族自治区|西藏自治区|宁夏回族自治区|新疆维吾尔自治区|北京市|天津市|上海市|重庆市)/, '')
      .replace(/^[^市县区]{1,6}(市|县|区)/, function (m) {
        return /市委|县委|区委|市政府|县政府|区政府/.test(m) ? m : ''; });
  }
  function scopeOf(pos, level) {
    var org = String((pos && pos.org) || ''), title = String((pos && pos.title) || '');
    if (/省委|省政府|省人大|省政协|省纪委|省厅|省直|自治区|中央|部委/.test(org + title)) return 'province';
    if (/^市|市委|市政府|市局|州委|州政府|盟委|盟行署|地委|行署/.test(org)) return 'city';
    if ((level || 0) >= 7) return 'province';
    if ((level || 0) >= 5) return 'city';
    return 'district';
  }
  function areaOf(pos, scope) {
    return scope === 'province' ? (pos.province || '') : scope === 'city' ? (pos.city || '') : (pos.county || '');
  }
  function pathOf(pos, scope) {
    return scope === 'province' ? (pos.province || '')
      : scope === 'city' ? (pos.province || '') + '|' + (pos.city || '')
      : (pos.province || '') + '|' + (pos.city || '') + '|' + (pos.county || '');
  }
  function personBrief(x) {
    if (!x || x.vacant || x.name === '空缺' || /^vacant:/.test(String(x.personId || ''))) return null;
    if (x.none) return { none: true, personId: '', name: '', title: x.title || '无直接领导（本级最高）',
      level: '', org: '' };
    return { personId: x.personId || '', name: x.name || '', title: x.title || '',
      level: x.level || x.personalLevel || '', levelNum: x.levelNum,
      org: x.org || (x.mainPost && x.mainPost.org) || '', postKey: x.postKey || '',
      scope: x.scope || '', isPlayer: !!x.isPlayer };
  }
  function leadersOf(g) {
    var direct = null, sup = null;
    try { direct = window.RELMAP ? RELMAP.playerLeaderOf(g) : REG.playerLeader(g); } catch (e) {}
    try { sup = window.RELMAP ? RELMAP.playerSupervisorOf(g) : REG.playerSupervisor(g); } catch (e) {}
    return { direct: personBrief(direct), supervisor: personBrief(sup) };
  }
  function classifyOf(g) {
    try { return window.POSTSYS ? POSTSYS.classify(g) : null; } catch (e) { return null; }
  }
  function sigOf(g) {
    var p = g.player || {}, pos = p.position || {};
    var conc = (p.concurrent || []).filter(function (c) { return c && !c.ended; })
      .map(function (c) { return c.title || ''; }).join('/');
    return [pos.province, pos.city, pos.county, pos.org, pos.sec, pos.title,
      pos.unitKey, p.level, p.sidelined ? '虚职' : '', conc].join('|');
  }
  function postNameOf(g) {
    try { return window.formatPostName ? formatPostName(g.player) : ((g.player.position || {}).title || ''); }
    catch (e) { return (g.player.position || {}).title || ''; }
  }
  function rosterBrief(g) {
    try {
      var list = (window.RELMAP ? RELMAP.roster(g) : { list: [] }).list || [];
      return list.filter(function (x) { return x.rel !== 'family'; }).map(function (x) {
        return { personId: x.personId, name: x.name, title: x.title, org: x.org || x.dept || '', rel: x.rel };
      });
    } catch (e) { return []; }
  }
  function snapshot(g) {
    if (!g || !g.player || !g.player.position) return null;
    var p = g.player, pos = p.position, pc = classifyOf(g), ld = leadersOf(g);
    var prev = g.__b26Ctx || {};
    var caseInit = Object.assign({}, prev.caseInit || {});
    Object.keys(g.caseBox || {}).forEach(function (k) {
      caseInit[k] = Math.max(caseInit[k] || 0, g.caseBox[k] || 0);
    });
    g.__b26Ctx = {
      sig: sigOf(g), level: p.level || 0, rank: p.rank || '', sidelined: !!p.sidelined,
      pos: { province: pos.province, city: pos.city, county: pos.county, org: pos.org,
        sec: pos.sec, title: pos.title, unitKey: pos.unitKey, roleName: pos.roleName },
      postName: postNameOf(g), line: pc && pc.line, lineName: pc && pc.lineName,
      perm: pc && pc.perm, permName: pc && pc.permName,
      direct: ld.direct, supervisor: ld.supervisor,
      concurrent: (p.concurrent || []).filter(function (c) { return c && !c.ended; })
        .map(function (c) { return { title: c.title, org: c.org, organ: c.organ }; }),
      caseBox: Object.assign({}, g.caseBox || {}), caseInit: caseInit,
      tasks: (p.tasks || []).map(function (t) {
        return { name: t.name, done: t.done, need: t.need, deadline: t.deadline }; }),
      roster: rosterBrief(g), week: weekOf(g), date: dateStr(g)
    };
    return g.__b26Ctx;
  }
  /* 继任者：原岗位新任 NPC（VAC 回填）优先，其次原科室/部门负责人主持。
     与组织架构同一 personId（REG.sectionHead/deptHead 确定性生成）。 */
  function successorOf(g, oldCtx) {
    var pos = oldCtx.pos || {};
    try {
      var posts = (g.vac && g.vac.posts) || {};
      var hit = Object.keys(posts).map(function (k) { return posts[k]; }).filter(function (x) {
        return x && x.holderId && x.holderId !== 'player' && x.holderName &&
          ((pos.org && String(x.org || '').indexOf(cleanDept(pos.org)) >= 0) ||
           (pos.title && x.title === pos.title));
      })[0];
      if (hit) return { name: hit.holderName, personId: hit.holderId,
        title: hit.title || pos.title || '', level: (hit.holderSnap && hit.holderSnap.level) || '',
        org: hit.org || pos.org || '', hosting: false,
        orgPosition: (hit.org || pos.org || '') + ' · ' + (hit.title || pos.title || '') };
    } catch (e) {}
    if ((oldCtx.level || 0) >= 9 || /^(中共中央|中央|国务院|全国人大|全国政协|国家|最高人民)/.test(String(pos.org || ''))
        || /(部|委员会|总署|总局|银行|审计署)$/.test(String(pos.org || '')) && (oldCtx.level || 0) >= 8) {
      var _sn = (oldCtx.direct && !oldCtx.direct.none && oldCtx.direct.name) ? oldCtx.direct.name : '原单位常务副职';
      return { name: _sn, personId: 'host|central|' + (pos.org || ''),
        title: (pos.title || '主要负责人') + '（主持工作）', level: '', org: pos.org || '', hosting: true,
        orgPosition: (pos.org || '') + ' · ' + (pos.title || '主要负责人') + '（主持工作）' };
    }
    var scope = scopeOf(pos, oldCtx.level), area = areaOf(pos, scope), path = pathOf(pos, scope);
    var dept = cleanDept(pos.org);
    var person = null, hosting = true;
    try {
      if (pos.sec && window.REG && REG.sectionHead)
        person = REG.sectionHead(g, scope, area, path, dept, pos.sec);
      if ((!person || person.isPlayer || person.personId === 'player') && window.REG && REG.deptHead) {
        var team = REG.team(g, scope, pos.province, pos.city, pos.county);
        person = REG.deptHead(g, scope, area, path, dept, team.byKey);
      }
    } catch (e) {}
    if (!person || person.isPlayer || person.personId === 'player' || !person.name)
      person = oldCtx.direct && !oldCtx.direct.none ? oldCtx.direct : null;
    if (!person) return { name: '原单位负责人', personId: 'host|' + dept, title: '主持工作',
      level: '', org: pos.org || '', hosting: true, orgPosition: (pos.org || '') + ' · 主持工作' };
    var b = personBrief(person);
    return { name: b.name, personId: b.personId, title: b.title, level: b.level,
      org: b.org || pos.org || '', hosting: hosting,
      orgPosition: (b.org || pos.org || '') + (pos.sec ? ' · ' + pos.sec : '') + ' · ' + b.title };
  }
  function caseNameOf(line, idx, unitKey) {
    try {
      if (unitKey && window.ENTRYJOBS) {
        var def = ENTRYJOBS.unitDef(unitKey);
        if (def && def.cases && def.cases[idx]) return def.cases[idx].name;
      }
      var cases = (window.POSTSYS && POSTSYS.LINES[line] && POSTSYS.LINES[line].cases) || [];
      if (cases[idx]) return cases[idx].name;
    } catch (e) {}
    return '待办事项' + (idx + 1);
  }
  function news(g, txt) {
    try { if (window.__addNews) { __addNews(txt); return; } } catch (e) {}
    g.news = g.news || [];
    g.news.unshift({ t: txt, date: (g.year || 2024) + '/' + (g.month || 1) + '/' + (g.day || 1) });
  }
  function vacMsg(g, title, text) {
    g.vac = g.vac || {}; g.vac.msgs = g.vac.msgs || []; g.vac.chronicle = g.vac.chronicle || [];
    g.vac.msgs.unshift({ id: 'b26|' + weekOf(g) + '|' + g.vac.msgs.length, title: title,
      text: text, date: dateStr(g), read: false, kind: '任职交接' });
    g.vac.chronicle.unshift({ date: dateStr(g), kind: '任职交接', text: text });
  }
  /* 人事口径：直接/分管/考核评价/组织谈话/任免机关/汇报线，全部随新岗现算 */
  function personnel(g) {
    var p = g.player || {}, pos = p.position || {}, lv = p.level || 0;
    var scope = scopeOf(pos, lv), ld = leadersOf(g);
    var direct = ld.direct, sup = ld.supervisor, vacantNote = '';
    if (lv >= 8 && /省委书记/.test(String(pos.title || '')) && !/副书记/.test(String(pos.title || ''))) {
      direct = { none: true }; sup = null;
    }
    if ((!direct || direct.none) && sup && !sup.none && lv < 8) {
      vacantNote = '直接领导岗位空缺，暂由分管领导' + sup.name + '主持/代管；';
      direct = sup;
    }
    var noneTop = !direct || direct.none;
    var team = null;
    try { team = REG.team(g, scope, pos.province, pos.city, pos.county); } catch (e) {}
    var orgMin = team && team.byKey ? personBrief(team.byKey.orgMin) : null;
    var sec = team && team.byKey ? personBrief(team.byKey.sec) : null;
    var appointOrgan, signer;
    if (lv >= 7) { appointOrgan = '中央组织部（省委配合）'; signer = sec; }
    else if (scope === 'province') { appointOrgan = (pos.province || '省') + '委组织部'; signer = orgMin || sec; }
    else if (scope === 'city') { appointOrgan = (pos.city || '市') + '委组织部'; signer = orgMin || sec; }
    else { appointOrgan = (pos.county || '区县') + '委组织部'; signer = orgMin || direct; }
    var conc = (p.concurrent || []).filter(function (c) { return c && !c.ended; }).map(function (c) {
      return { title: c.title, org: c.org || '', reportTo: c.organ || (sup && !sup.none ? sup.name + '（' + sup.title + '）' : '任免机关'),
        organ: c.organ || appointOrgan };
    });
    return {
      postName: postNameOf(g), level: lv, scope: scope,
      direct: noneTop ? { none: true, name: '', personId: '', title: '无直接领导（本级最高）',
        level: '', org: pos.org || '' } : direct,
      supervisor: sup && !sup.none ? sup : null,
      evaluator: noneTop ? { name: '上级党委', title: '组织考核（本级最高）', personId: '' }
        : { name: direct.name, title: direct.title, personId: direct.personId,
            note: vacantNote + '直接领导提出考核评价意见' + (sup && !sup.none && sup.personId !== direct.personId ? '，分管领导' + sup.name + '审核' : '') },
      talker: orgMin && orgMin.name ? { name: orgMin.name, title: orgMin.title, personId: orgMin.personId }
        : (sup && !sup.none ? { name: sup.name, title: sup.title, personId: sup.personId }
          : { name: '组织部门负责人', title: '组织谈话', personId: '' }),
      appointOrgan: appointOrgan,
      signer: signer && signer.name ? { name: signer.name, title: signer.title, personId: signer.personId } : null,
      reportTo: noneTop ? '上级党委' : direct.name + '（' + direct.title + '）',
      askTo: noneTop ? '上级党委' : direct.name + '（' + direct.title + '）',
      concurrent: conc
    };
  }
  function transitionType(oldCtx, g) {
    var lv = g.player.level || 0, pos = g.player.position || {};
    if (oldCtx.pos && oldCtx.pos.province && pos.province && oldCtx.pos.province !== pos.province)
      return '跨省任职';
    if (g.player.sidelined && !oldCtx.sidelined && lv > oldCtx.level) return '明升暗降（职级晋升转任虚职）';
    if (lv > oldCtx.level) return '晋升';
    if (lv < oldCtx.level) return '降职';
    var oldConc = (oldCtx.concurrent || []).map(function (c) { return c.title; }).join('/');
    var newConc = (g.player.concurrent || []).filter(function (c) { return c && !c.ended; })
      .map(function (c) { return c.title; }).join('/');
    if (oldConc !== newConc && oldCtx.pos && oldCtx.pos.org === pos.org &&
        oldCtx.pos.title === pos.title) return '兼任增减';
    if (/主持/.test(String(oldCtx.pos && oldCtx.pos.title || '')) && !/主持/.test(String(pos.title || '')))
      return '主持转正';
    return '平调（同级换岗）';
  }
  function processTransition(g, oldCtx, reason) {
    var p = g.player, pos = p.position, pc = classifyOf(g);
    var newLine = pc && pc.line;
    var type = transitionType(oldCtx, g);
    var succ = successorOf(g, oldCtx);
    var wk = weekOf(g);
    var batchId = 'ho' + wk + '|' + Math.abs((oldCtx.sig + '>' + sigOf(g)).split('')
      .reduce(function (a, c) { return (a * 31 + c.charCodeAt(0)) | 0; }, 7)).toString(36);
    if ((g.caseHandovers || []).some(function (h) { return h.batchId === batchId; })) {
      snapshot(g); return null; /* 同一异动幂等，不重复交接 */
    }
    var items = [];
    var unitChanged = !oldCtx.pos || oldCtx.pos.org !== pos.org || oldCtx.pos.sec !== pos.sec ||
      oldCtx.pos.unitKey !== pos.unitKey || oldCtx.line !== newLine;
    /* 1) 未结办件逐件交接（旧线/旧单元一律不带到新岗） */
    if (unitChanged) {
      Object.keys(oldCtx.caseBox || {}).forEach(function (k) {
        var parts = k.split(':'), line = parts[0], idx = Number(parts[1] || 0);
        var remaining = oldCtx.caseBox[k] || 0;
        var prog = (g.caseProgress || {})[k] || {};
        var handled = prog.handled || 0;
        var initial = Math.max(oldCtx.caseInit && oldCtx.caseInit[k] || 0, handled + remaining);
        if (remaining <= 0) {
          if (handled > 0) items.push({ kind: 'case', caseKey: k, line: line,
            caseName: caseNameOf(line, idx, oldCtx.pos && oldCtx.pos.unitKey),
            remaining: 0, initial: initial, handled: handled, progressPct: 100,
            status: 'archived', decisions: prog.decisions || [] });
          return;
        }
        var pct = initial ? Math.round(handled / initial * 100) : 0;
        items.push({ kind: 'case', caseKey: k, line: line,
          caseName: caseNameOf(line, idx, oldCtx.pos && oldCtx.pos.unitKey),
          remaining: remaining, initial: initial, handled: handled, progressPct: pct,
          status: 'handed', nearComplete: remaining === 1 || pct >= 66,
          decisions: prog.decisions || [],
          deadline: '原时限5个工作日；交接后继任者1个月内办结并通报',
          creditPerf: r1(0.4 * pct / 100), creditExam: r1(0.25 * pct / 100) });
      });
      /* 未完成岗位任务同样交接，已完成归档 */
      (oldCtx.tasks || []).forEach(function (t) {
        if (!t || !t.name) return;
        if ((t.done || 0) >= (t.need || 1)) {
          items.push({ kind: 'task', caseName: t.name, remaining: 0, initial: t.need,
            handled: t.done, progressPct: 100, status: 'archived', decisions: [] });
        } else if ((t.done || 0) > 0) {
          var pct2 = Math.round((t.done || 0) / (t.need || 1) * 100);
          items.push({ kind: 'task', caseName: t.name, remaining: (t.need || 1) - (t.done || 0),
            initial: t.need, handled: t.done, progressPct: pct2, status: 'handed',
            nearComplete: pct2 >= 66, decisions: [],
            deadline: t.deadline || '本月内；交接后继任者1个月内办结并通报',
            creditPerf: r1(0.4 * pct2 / 100), creditExam: r1(0.25 * pct2 / 100) });
        }
      });
    }
    /* 2) 人事重算 + 好感不继承 + 旧关系归档 */
    var pers = personnel(g);
    var oldDirect = oldCtx.direct, oldSup = oldCtx.supervisor;
    g.favorById = g.favorById || {};
    var favorNote = '';
    if (pers.direct && !pers.direct.none && pers.direct.personId) {
      var nid = pers.direct.personId;
      var knownBefore = (oldDirect && oldDirect.personId === nid) ||
        (oldSup && oldSup.personId === nid);
      if (!knownBefore) {
        var mod = clamp(Math.round(((p.perf || 50) - 50) / 10) +
          ((p.examPts || 50) >= 70 ? 2 : (p.examPts || 50) < 35 ? -2 : 0), -6, 8);
        g.favorById[nid] = clamp(50 + mod, 44, 58);
        favorNote = '新直接领导' + pers.direct.name + '好感按中性50' +
          (mod ? (mod > 0 ? '+' : '') + mod + '（声誉/政绩修正）' : '') +
          '起算，不继承旧领导好感';
      } else {
        favorNote = '新直接领导' + pers.direct.name + '为原分管/直接领导，工作关系延续原记录';
      }
    }
    if (oldDirect && !oldDirect.none && oldDirect.personId &&
        (!pers.direct || pers.direct.personId !== oldDirect.personId)) {
      g.leaderArchive = g.leaderArchive || [];
      g.leaderArchive.unshift({ personId: oldDirect.personId, name: oldDirect.name,
        title: oldDirect.title, favor: g.favorById[oldDirect.personId],
        fromPost: oldCtx.postName, toPost: pers.postName, date: dateStr(g),
        note: '旧领导关系归档：可作推荐评价参考，不再决定现任考核（现任考核评价人：' +
          pers.evaluator.name + '）' });
      g.leaderArchive = g.leaderArchive.slice(0, 20);
    }
    /* 旧同事/旧下属转曾共事，不冒充现任关系 */
    delete g.__roster;
    var newRosterIds = {};
    rosterBrief(g).forEach(function (x) { newRosterIds[x.personId] = 1; });
    p.oldTies = p.oldTies || [];
    var movedOld = 0;
    (oldCtx.roster || []).forEach(function (x) {
      if (!x.personId || newRosterIds[x.personId]) return;
      if (p.oldTies.some(function (t) { return t.personId === x.personId; })) return;
      p.oldTies.unshift({ personId: x.personId, name: x.name,
        from: x.org || (oldCtx.pos && oldCtx.pos.org) || '',
        status: '曾共事（原' + (oldCtx.postName || '岗位') + '的' +
          (x.rel === 'up' ? '上级' : x.rel === 'down' ? '下级' : '同事') +
          '，现任关系已解除）' });
      movedOld++;
    });
    p.oldTies = p.oldTies.slice(0, 30);
    /* 3) 交接记录落账 + 新岗办件池干净（同线换单元也重置计数，旧件不混入） */
    g.caseHandovers = g.caseHandovers || [];
    var records = items.map(function (it, i) {
      return Object.assign({ id: batchId + ':' + i, batchId: batchId, type: type,
        createdWeek: wk, date: dateStr(g), fromPost: oldCtx.postName || '',
        toPost: pers.postName, successor: succ, ack: false, credited: false,
        dueWeek: it.status === 'handed' ? wk + 2 : null,
        responsibility: '交接前已作决策由玩家负责；交接后办理与结果由继任者' +
          succ.name + '负责' }, it);
    });
    g.caseHandovers = records.concat(g.caseHandovers).slice(0, 80);
    if (unitChanged && newLine && pc && pc.def && pc.def.cases) {
      g.caseBox = g.caseBox || {};
      Object.keys(g.caseBox).forEach(function (k) {
        if (k.split(':')[0] !== newLine) delete g.caseBox[k];
      });
      var sum = 0;
      pc.def.cases.forEach(function (cs, i) {
        var k = newLine + ':' + i;
        g.caseBox[k] = 2 + (((g.seed || 1) + i * 7) % 3);
        sum += g.caseBox[k];
      });
      g.busy = g.busy || {}; g.busy.pending = sum;
      /* 旧线进度台账归档后清掉，防止带到新岗 */
      if (g.caseProgress) Object.keys(g.caseProgress).forEach(function (k) {
        if (k.split(':')[0] !== newLine) delete g.caseProgress[k];
      });
    }
    /* 4) 到任谈话 + 岗位动态 + 缓存失效（组织/政府网站/关系页同源重建） */
    var handedN = records.filter(function (r) { return r.status === 'handed'; }).length;
    var archN = records.filter(function (r) { return r.status === 'archived'; }).length;
    var talkTxt = '到任谈话：' + pers.talker.name + '（' + pers.talker.title + '）与你谈话，' +
      '明确新岗位职责、考核评价人（' + pers.evaluator.name + '）与汇报请示对象（' +
      pers.reportTo + '）。' + favorNote + '。';
    var hoTxt = type + '交接：原岗位未结办件' + handedN + '项交' +
      (succ.hosting ? '主持工作者' : '继任者') + succ.name + '（' + succ.title +
      '，组织架构位置：' + succ.orgPosition + '）接手，已办结归档' + archN +
      '项；交接前决策玩家负责，交接后继任者负责。原岗不空转。';
    news(g, hoTxt);
    news(g, talkTxt);
    vacMsg(g, '岗位交接 · ' + type, hoTxt + ' ' + talkTxt);
    g.__lastTransition = { type: type, reason: reason || '', batchId: batchId,
      fromPost: oldCtx.postName, toPost: pers.postName,
      oldDirect: oldDirect, newDirect: pers.direct, supervisor: pers.supervisor,
      evaluator: pers.evaluator, talker: pers.talker, appointOrgan: pers.appointOrgan,
      successor: succ, handed: handedN, archived: archN, movedOldTies: movedOld,
      favorNote: favorNote, date: dateStr(g), week: wk };
    delete g.__regCache; delete g.__gwCache; delete g.__gw; delete g.__orgX2;
    delete g.__roster; delete g.__rankV;
    snapshot(g);
    return g.__lastTransition;
  }
  function check(g) {
    g = g || window.G;
    if (!g || !g.player || !g.player.position || !g.player.position.org) return null;
    var ctx = g.__b26Ctx;
    if (!ctx) {
      /* 旧存档中毒：办件线与现岗不一致且无快照 -> 合成旧上下文走交接归档 */
      var pc = classifyOf(g);
      var stale = Object.keys(g.caseBox || {}).filter(function (k) {
        return pc && k.split(':')[0] !== pc.line && (g.caseBox[k] || 0) > 0;
      });
      if (stale.length) {
        var pos = g.player.position;
        var oldCtx = { sig: '(旧存档)', level: g.player.level || 0,
          pos: { province: pos.province, city: pos.city, county: pos.county,
            org: pos.org, sec: pos.sec, title: '原岗位（旧存档迁移）', unitKey: null },
          postName: '原岗位（旧存档迁移）', line: stale[0].split(':')[0],
          direct: null, supervisor: null, concurrent: [],
          caseBox: Object.assign({}, g.caseBox), caseInit: {}, tasks: [], roster: [] };
        return processTransition(g, oldCtx, '旧存档中毒办件线迁移');
      }
      snapshot(g); return null;
    }
    if (ctx.sig !== sigOf(g)) return processTransition(g, ctx, '任职签名变化');
    /* 无异动：刷新快照中的办件/名单（保留签名上下文） */
    snapshot(g);
    return null;
  }
  /* 交接后续：继任者办结通报 + 按进度比例绩效贡献（只计一次）；
     办结再到任超期自动转交接并提示风险。 */
  function tick(g) {
    g = g || window.G;
    if (!g || !g.caseHandovers) return [];
    var wk = weekOf(g), out = [];
    g.caseHandovers.forEach(function (h) {
      if (h.status === 'finishFirst' && wk > h.dueWeek) {
        h.status = 'handed'; h.dueWeek = wk + 1; h.overdueFinish = true;
        g.player.perf = r1((g.player.perf || 0) - 0.3);
        var t1 = '办结再到任超期：「' + h.caseName + '」未在1个月内办结，已自动交' +
          h.successor.name + '接手，绩效-0.3（到任顺延口径失效，新岗必办恢复生成）。';
        news(g, t1); vacMsg(g, '交接超期', t1); out.push(t1);
        if (g.__arrivalDelayWeek != null && wk > g.__arrivalDelayWeek) delete g.__arrivalDelayWeek;
      }
      if (h.status === 'handed' && h.dueWeek != null && wk >= h.dueWeek) {
        h.status = 'completedBySuccessor'; h.completedDate = dateStr(g);
        var credit = '';
        if (!h.credited && (h.creditPerf || h.creditExam)) {
          h.credited = true;
          g.player.perf = r1((g.player.perf || 0) + (h.creditPerf || 0));
          g.player.examPts = r1((g.player.examPts || 0) + (h.creditExam || 0));
          credit = '按交接时进度' + h.progressPct + '%计入你的绩效贡献：绩效+' +
            h.creditPerf + '、考察+' + h.creditExam + '（不全丢不全占，已办结件收益不重复计算）。';
        }
        var t2 = '交接办结通报：原岗位「' + h.caseName + '」已由继任者' + h.successor.name +
          '（' + h.successor.title + '）办结。' + credit +
          '责任边界：交接前决策你负责，交接后办理继任者负责。';
        news(g, t2); vacMsg(g, '交接办结通报', t2); out.push(t2);
      }
    });
    return out;
  }
  /* 办件决策台账（case handler 调用） */
  window.__B26_CASE_DONE__ = function (pc, idx, cs, opt) {
    var g = window.G; if (!g || !pc) return;
    var k = pc.line + ':' + idx;
    g.caseProgress = g.caseProgress || {};
    var e = g.caseProgress[k] = g.caseProgress[k] || { handled: 0, decisions: [] };
    e.handled++;
    e.decisions.push({ date: dateStr(g), caseName: cs && cs.name, option: opt && opt.n });
    e.decisions = e.decisions.slice(-6);
    if (g.__b26Ctx) {
      g.__b26Ctx.caseInit = g.__b26Ctx.caseInit || {};
      g.__b26Ctx.caseInit[k] = Math.max(g.__b26Ctx.caseInit[k] || 0,
        e.handled + ((g.caseBox || {})[k] || 0));
    }
  };
  /* ---------- 交接清单卡 + 人事关系卡（注入任务/关系页） ---------- */
  function handoverCardHtml(g) {
    var list = (g.caseHandovers || []).filter(function (h) {
      return !h.ack && (h.status === 'handed' || h.status === 'finishFirst');
    });
    if (!list.length) return '';
    var lt = g.__lastTransition || {};
    var rows = list.map(function (h) {
      var btn = '';
      if (h.status === 'finishFirst')
        btn = '<button class="btn sm primary" data-b26-finish-now="' + esc(h.id) +
          '" style="min-height:40px">办结该件（1行动点）· 限本月</button>' +
          '<div class="sm" style="color:#8a6a33">已选办结后再到任：到任顺延最多1个月，期间新岗必办不生成；超期未办自动交继任者并扣绩效。</div>';
      else if (h.nearComplete)
        btn = '<button class="btn sm" data-b26-finish-first="' + esc(h.id) +
          '" style="min-height:40px">临近办结：办结后再到任（最多延1个月）</button>';
      return '<div style="border:1px solid var(--line);border-radius:9px;padding:8px 10px;margin-bottom:7px;background:#fffdfa">' +
        '<b style="font-size:13.5px">' + esc(h.caseName) + '</b>' +
        '<span class="tag">' + (h.status === 'finishFirst' ? '办结再到任' : '交继任者') + '</span>' +
        '<div class="sm" style="line-height:1.65;margin-top:3px">进度 ' + h.handled + '/' + h.initial +
        '（' + h.progressPct + '%）· 剩余 ' + h.remaining + ' · ' + esc(h.deadline || '') + '<br>' +
        '继任者：<b>' + esc(h.successor.name) + '</b>（' + esc(h.successor.title) +
        (h.successor.hosting ? '，主持工作' : '') + '）· 组织位置：' + esc(h.successor.orgPosition) + '<br>' +
        (h.decisions && h.decisions.length
          ? '已做决策：' + h.decisions.map(function (d) { return esc(d.option || ''); }).join('；') + '<br>' : '') +
        esc(h.responsibility) + '</div>' + btn + '</div>';
    }).join('');
    return '<div class="card" id="b26HandoverCard"><div class="ch"><span class="ic">交</span>' +
      '<h3>任职交接清单（' + esc(lt.type || '岗位变动') + '）</h3>' +
      '<span class="tail">' + list.length + ' 项待确认</span></div>' +
      '<p class="sm dim" style="margin:0 0 8px">由「' + esc(lt.fromPost || (list[0] && list[0].fromPost) || '原岗位') + '」到「' +
      esc(lt.toPost || ((g.player.position || {}).title) || '新岗位') + '」：未结办件不消失、不带到新岗继续办，逐件交原岗位继任者；' +
      '已办结归档。交接后继任者办结会通报，绩效贡献按交接进度比例计入。</p>' + rows +
      '<button class="btn sm primary wide" data-b26-ack="1" style="min-height:44px">确认交接（默认全部交继任者）</button></div>';
  }
  function personnelCardHtml(g) {
    var pers = personnel(g);
    var d = pers.direct;
    var line = function (k, v) {
      return '<div class="kv"><span>' + k + '</span><span>' + v + '</span></div>';
    };
    var concHtml = pers.concurrent.length
      ? pers.concurrent.map(function (c) {
          return line('兼任汇报', esc(c.title) + (c.org ? '（' + esc(c.org) + '）' : '') +
            ' → 汇报/任免：' + esc(c.reportTo));
        }).join('')
      : '';
    return '<div class="card" id="b27PersonnelCard"><div class="ch"><span class="ic">人</span>' +
      '<h3>人事关系（随岗位重算）</h3><span class="tail">' + esc(pers.postName) + '</span></div>' +
      line('直接领导', d.none ? '无直接领导（本级最高）· 组织关系在上级党委'
        : '<b>' + esc(d.name) + '</b> · ' + esc(d.title) +
          (d.level ? ' · ' + esc(d.level) : '') + (d.org ? ' · ' + esc(d.org) : '')) +
      line('分管领导', pers.supervisor
        ? '<b>' + esc(pers.supervisor.name) + '</b> · ' + esc(pers.supervisor.title) +
          (pers.supervisor.level ? ' · ' + esc(pers.supervisor.level) : '')
        : '无（本级最高或无分管层级）') +
      line('汇报 / 请示', esc(pers.reportTo)) +
      line('考核评价人', esc(pers.evaluator.name) + '（' + esc(pers.evaluator.title) + '）' +
        (pers.evaluator.note ? '<br><span class="sm dim">' + esc(pers.evaluator.note) + '</span>' : '')) +
      line('组织谈话人', esc(pers.talker.name) + '（' + esc(pers.talker.title) + '）') +
      line('任免机关', esc(pers.appointOrgan) +
        (pers.signer ? ' · 签署：' + esc(pers.signer.name) + '（' + esc(pers.signer.title) + '）' : '')) +
      concHtml +
      line('直接领导影响', d.none ? '由上级组织考核评价；常委表决另行计算'
        : '考核评价权重 · 组织推荐意见 · 商调原单位放人 · 平调去向建议 · 升职考察谈话评价 · 明升暗降判定（考核优秀但好感&lt;40） · 降职/问责谈话；分管领导好感为次权重，常委表决另算') +
      (d.none || !window.FAVOR2 ? '' : line('领导好感',
        '<b>' + FAVOR2.get(g, d.personId) + '</b> · ' + FAVOR2.label(FAVOR2.get(g, d.personId)) +
        '（首页/关系页/考核评价/晋升表决同值，汇报协作可提升）')) +
      '<p class="sm dim" style="margin:6px 0 0">升职/平调/降职后直接领导、关系页直接领导/班子同级/我的团队、沟通对象与考核评价人同步换新机构人员；旧领导与旧同事归档为曾共事，不冒充现任关系；新领导好感不继承旧领导。</p></div>';
  }
  function injectCards() {
    var g = window.G;
    if (!g || !g.player || !g.player.position) return;
    try { check(g); tick(g); } catch (e) {}
    var mid = document.getElementById('colMid');
    if (mid && !document.getElementById('b26HandoverCard')) {
      var html = handoverCardHtml(g);
      if (html) {
        var wrap = document.createElement('div');
        wrap.innerHTML = html;
        mid.insertBefore(wrap.firstChild, mid.firstChild);
      }
    }
    var rel = document.getElementById('relPage');
    if (rel) {
      var exist = document.getElementById('b27PersonnelCard');
      var freshHtml = personnelCardHtml(g);
      if (!exist) {
        var wrap2 = document.createElement('div');
        wrap2.innerHTML = freshHtml;
        var head = rel.querySelector('.relHead');
        if (head && head.nextSibling) rel.insertBefore(wrap2.firstChild, head.nextSibling);
        else rel.insertBefore(wrap2.firstChild, rel.firstChild);
      } else if (exist.__html !== freshHtml) {
        var wrap3 = document.createElement('div');
        wrap3.innerHTML = freshHtml;
        wrap3.firstChild.__html = freshHtml;
        exist.replaceWith(wrap3.firstChild);
      }
    }
  }
  document.addEventListener('click', function (e) {
    var g = window.G; if (!g) return;
    var ack = e.target.closest && e.target.closest('[data-b26-ack]');
    var ff = e.target.closest && e.target.closest('[data-b26-finish-first]');
    var fn = e.target.closest && e.target.closest('[data-b26-finish-now]');
    if (!ack && !ff && !fn) return;
    e.preventDefault();
    if (ack) {
      (g.caseHandovers || []).forEach(function (h) {
        if (h.status === 'handed' || h.status === 'finishFirst') h.ack = true;
      });
      var card = document.getElementById('b26HandoverCard');
      if (card) card.remove();
      if (window.__toast) __toast('交接已确认，继任者办结后会通报');
    }
    if (ff) {
      var h1 = (g.caseHandovers || []).filter(function (h) { return h.id === ff.getAttribute('data-b26-finish-first'); })[0];
      if (h1) {
        h1.status = 'finishFirst'; h1.dueWeek = weekOf(g);
        g.__arrivalDelayWeek = weekOf(g);
        news(g, '选择办结后再到任：「' + h1.caseName + '」限1个月内办结，期间新岗必办不生成；超期自动交' + h1.successor.name + '并扣绩效。');
        var card1 = document.getElementById('b26HandoverCard');
        if (card1) { var w = document.createElement('div'); w.innerHTML = handoverCardHtml(g);
          card1.replaceWith(w.firstChild); }
      }
    }
    if (fn) {
      var h2 = (g.caseHandovers || []).filter(function (h) { return h.id === fn.getAttribute('data-b26-finish-now'); })[0];
      if (h2) {
        if ((g.player.ap || 0) < 1) { if (window.__toast) __toast('行动点不够，先推进一月（注意超期自动交接）'); return; }
        g.player.ap -= 1;
        h2.status = 'completedByPlayer'; h2.completedDate = dateStr(g); h2.ack = true;
        h2.credited = true;
        g.player.perf = r1((g.player.perf || 0) + 0.8);
        g.player.examPts = r1((g.player.examPts || 0) + 0.5);
        delete g.__arrivalDelayWeek;
        news(g, '办结后再到任完成：「' + h2.caseName + '」由你办结后到新岗履职（绩效+0.8，考察+0.5）；其余未结件已交' + h2.successor.name + '。');
        var card2 = document.getElementById('b26HandoverCard');
        if (card2) card2.remove();
        injectCards();
      }
    }
    try { if (window.save) save(); } catch (err) {}
  }, true);
  /* 到任顺延月：新岗必办不生成（不结算逾期） */
  if (window.REL && REL.mustEnsure && !REL.__b26Wrapped) {
    var _must = REL.mustEnsure;
    REL.mustEnsure = function (g) {
      if (g && g.__arrivalDelayWeek != null && weekOf(g) <= g.__arrivalDelayWeek) return [];
      return _must(g);
    };
    if (REL.mustPending) {
      var _pend = REL.mustPending;
      REL.mustPending = function (g) {
        if (g && g.__arrivalDelayWeek != null && weekOf(g) <= g.__arrivalDelayWeek) return [];
        return _pend(g);
      };
    }
    REL.__b26Wrapped = true;
  }
  /* 关系页上级好感与首页直接领导同源（favorById） */
  if (window.RELMAP && RELMAP.roster && !RELMAP.__b27Wrapped) {
    var _roster = RELMAP.roster;
    RELMAP.roster = function (g) {
      var r = _roster(g);
      try {
        (r.list || []).forEach(function (x) {
          if (x.rel === 'up' && g.favorById && g.favorById[x.personId] != null)
            x.favor = g.favorById[x.personId];
        });
      } catch (e) {}
      return r;
    };
    if (window.PL) PL.roster = RELMAP.roster;
    RELMAP.__b27Wrapped = true;
  }
  /* 推进一月后结算交接通报/超期；同步入口先做异动事务 */
  if (window.__advanceWeek && !window.__advanceWeek.__b26Wrapped) {
    var _adv = window.__advanceWeek;
    var wrapped = function () {
      var r = _adv();
      try { check(window.G); tick(window.G); } catch (e) {}
      return r;
    };
    wrapped.__b26Wrapped = true;
    window.__advanceWeek = wrapped;
  }
  if (window.__F3J_SYNC__ && !window.__F3J_SYNC__.__b26Wrapped) {
    var _sync = window.__F3J_SYNC__;
    var wrappedSync = function (g) {
      var r = _sync(g);
      try { check(g || window.G); } catch (e) {}
      return r;
    };
    wrappedSync.__b26Wrapped = true;
    window.__F3J_SYNC__ = wrappedSync;
  }
  if(window.__registerDomTick)__registerDomTick('injectCards',injectCards);
  /* ---------- B26 九级矩阵（自检/QA 共用，只读构造） ---------- */
  var SAMPLES = [
    { lv: 0, rank: '科员', pos: { org: '锦江区民政局', sec: '社会救助', title: '科员', unitKey: '民政局|社会救助', roleName: '社会救助经办岗' }, line: 'livelihood' },
    { lv: 1, rank: '副科', pos: { org: '锦江区民政局', sec: '社会救助', title: '副科长', unitKey: '民政局|社会救助', roleName: '社会救助经办岗' }, line: 'livelihood' },
    { lv: 2, rank: '正科', pos: { org: '锦江区民政局', sec: '社会救助', title: '科长', unitKey: '民政局|社会救助', roleName: '社会救助经办岗' }, line: 'livelihood' },
    { lv: 3, rank: '副处', pos: { org: '锦江区民政局', sec: '', title: '副局长' }, line: 'livelihood' },
    { lv: 4, rank: '正处', pos: { org: '锦江区民政局', sec: '', title: '局长' }, line: 'livelihood' },
    { lv: 5, rank: '副厅', pos: { org: '成都市民政局', sec: '', title: '副局长' }, line: 'livelihood' },
    { lv: 6, rank: '正厅', pos: { org: '成都市民政局', sec: '', title: '局长' }, line: 'livelihood' },
    { lv: 7, rank: '副部', pos: { org: '四川省人民政府', sec: '分管工作', title: '副省长' }, line: 'local' },
    { lv: 8, rank: '正部', pos: { org: '四川省委', sec: '', title: '省委书记' }, line: 'local' }
  ];
  function matrix(g) {
    g = g || window.G;
    var errors = [];
    var entry = window.ENTRYJOBS ? ENTRYJOBS.entryCount() : 0;
    var units = window.ENTRYJOBS ? ENTRYJOBS.allUnits() : [];
    var retained = window.REG && REG.retainedCount ? REG.retainedCount() : 0;
    if (entry !== 154) errors.push('开局岗应154实' + entry);
    if (retained !== 160) errors.push('任职模板应160实' + retained);
    units.forEach(function (u) {
      var def = ENTRYJOBS.unitDef(u.key);
      if (!def || !def.cases || def.cases.length < 3) errors.push(u.key + ' 专属办件不足3');
      if (!def.promo) errors.push(u.key + ' 无晋升去向');
      if (!u.unit[2] || !u.unit[2].length) errors.push(u.key + ' 无开局岗位');
    });
    var vacByLevel = {};
    try {
      Object.keys((g.vac && g.vac.posts) || {}).forEach(function (k) {
        var x = g.vac.posts[k];
        if (x && /空缺/.test(x.status || '')) {
          var ln = x.levelNum != null ? x.levelNum : (x.holderSnap && x.holderSnap.levelNum);
          if (ln != null) vacByLevel[ln] = (vacByLevel[ln] || 0) + 1;
        }
      });
    } catch (e) {}
    var rows = SAMPLES.map(function (s) {
      var pos = Object.assign({ province: '四川省', city: '成都市', county: '锦江区' }, s.pos);
      var fake = { seed: g.seed || 1, year: g.year || 2031, month: g.month || 9, day: g.day || 8,
        caseBox: {}, favorById: {}, vac: g.vac, news: [],
        player: Object.assign({}, g.player, { level: s.lv, rank: s.rank + '级',
          sidelined: false, concurrent: [], position: pos, title: pos.title }) };
      var pc = classifyOf(fake), pers = personnel(fake);
      var postName = '';
      try { postName = formatPostName(fake.player); } catch (e) {}
      var roster = { up: [], peer: [], down: [] };
      try {
        var list = RELMAP.roster(fake).list || [];
        roster.up = list.filter(function (x) { return x.rel === 'up'; })
          .map(function (x) { return x.name + '/' + x.title + '/' + x.personId; });
        roster.peer = list.filter(function (x) { return x.rel === 'peer'; }).length;
        roster.down = list.filter(function (x) { return x.rel === 'down'; })
          .map(function (x) { return x.name + '/' + x.title; });
      } catch (e) { errors.push(s.rank + ' 关系名单异常:' + e.message); }
      var salary = window.EX ? EX.salaryOf(s.lv) : null;
      var row = { lv: s.lv, rank: s.rank, postName: postName, org: pos.org, sec: pos.sec,
        title: pos.title, line: pc && pc.line, lineName: pc && pc.lineName,
        perm: pc && pc.perm, permName: pc && pc.permName,
        canBuild: pc && pc.canBuild, cases: pc && pc.def ? (pc.def.cases || []).map(function (c) { return c.name; }) : [],
        direct: pers.direct, supervisor: pers.supervisor, evaluator: pers.evaluator,
        appointOrgan: pers.appointOrgan, roster: roster, salary: salary,
        promoVacancyNextLevel: s.lv >= 8 ? '已封顶正部级' : (vacByLevel[s.lv + 1] || 0) };
      if (!pc || pc.line !== s.line) errors.push(s.rank + ' 办件线应' + s.line + '实' + (pc && pc.line));
      if (!row.cases.length) errors.push(s.rank + ' 无办件池');
      if (/市市|省省|县县|区区/.test(postName)) errors.push(s.rank + ' 职务名重复前缀:' + postName);
      BIZ.forEach(function (w) {
        if (postName.indexOf(w) >= 0) errors.push(s.rank + ' 职务名含业务线词:' + postName);
      });
      if (s.lv === 0 && roster.down.length) errors.push('科员生成下级' + roster.down.length);
      if (s.lv === 0 && row.canBuild) errors.push('科员有建设决定权');
      if (s.lv === 2 && !roster.down.length) errors.push('正科科长无下级');
      if (s.lv < 8 && (!pers.direct || pers.direct.none)) errors.push(s.rank + ' 无直接领导');
      if (s.lv === 8 && !(pers.direct && pers.direct.none)) errors.push('正部省委书记应无直接领导（本级最高）');
      if (salary !== (window.EX && EX.SALARY[s.lv] && EX.SALARY[s.lv].base))
        errors.push(s.rank + ' 工资与职级表不一致');
      return row;
    });
    for (var i = 1; i < rows.length; i++)
      if (!(rows[i].salary > rows[i - 1].salary)) errors.push('工资未随职级递增:' + rows[i].rank);
    return { entryPosts: entry, retainedTemplates: retained, units: units.length,
      depts: window.ENTRYJOBS ? ENTRYJOBS.DEPTS.length : 0,
      npcOrgs: window.ENTRYJOBS ? ENTRYJOBS.NPC_ORGS.length : 0,
      rows: rows, errors: errors };
  }
  window.B26B27 = { snapshot: snapshot, check: check, tick: tick, personnel: personnel,
    matrix: matrix, handoverCardHtml: handoverCardHtml,
    personnelCardHtml: personnelCardHtml, successorOf: successorOf, weekOf: weekOf };
})();

;

/* ===== 八处逻辑核查 + F04 + F01 + F05 + F03 + F02（本版冻结清单，本地候选） ===== */
(function () {
  'use strict';
  function G() { return window.G; }
  function P(g) { return (g || G()).player; }
  function absM(g) { return (g.year || 2024) * 12 + (g.month || 1); }
  function dateStr(g) { return (g.year || 2024) + '年' + (g.month || 1) + '月'; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function r1(x) { return Math.round(x * 10) / 10; }
  function f2(x) { return (Math.round((+x || 0) * 100) / 100).toFixed(2); } /* B28 浮点统一2位 */
  function news(g, t) {
    try { if (window.__addNews) { __addNews(t); return; } } catch (e) {}
    g.news = g.news || []; g.news.unshift({ t: t, date: (g.year || 2024) + '/' + (g.month || 1) });
  }
  function toast(t) { try { window.__toast && __toast(t); } catch (e) {} }
  function rerender() { try { window.__render && __render(); } catch (e) {} }
  var LV = ['科员', '副科级', '正科级', '副处级', '正处级', '副厅级', '正厅级', '副部级', '正部级', '正部级', '副国级', '正国级', '正国级'];
  var SALARY = [4200, 5600, 7200, 9600, 12800, 16500, 21000, 26000, 32000, 32000, 36000, 40000, 40000];

  /* ---------- 7) 数值变化原因日志 ---------- */
  function log(g, kind, delta, reason) {
    g.changeLog = g.changeLog || [];
    g.changeLog.unshift({ date: dateStr(g), kind: kind, delta: delta, reason: reason });
    g.changeLog = g.changeLog.slice(0, 80);
  }
  function riskLog(g, kind, text) {
    var p = P(g); p.riskLog = p.riskLog || [];
    p.riskLog.unshift({ date: dateStr(g), kind: kind, text: text, note: kind + '：' + text, v: 1 });
    p.riskLog = p.riskLog.slice(0, 40);
  }

  /* ---------- 1) 年龄/工龄/任期/退休/晋升资格/试用期 ---------- */
  function ageOf(g) {
    var p = P(g);
    if (p.birthYear) {
      var a = (g.year || 2024) - p.birthYear - ((g.month || 1) < (p.birthMonth || 1) ? 1 : 0);
      if (a > 0 && a < 90) return a;
    }
    return p.age || 23;
  }
  function retireAge(g) {
    /* 与NPC同口径: 正部65/副部60/正厅60; 女副处以上60、科级以下55; 男60(游戏简化) */
    var p = P(g);
    if ((p.level || 0) >= 10) return 70;
    if ((p.level || 0) >= 8) return 65;
    if (p.sex === '女') return (p.level || 0) >= 3 ? 60 : 55;
    return 60;
  }
  function tenureMonths(g) { /* B29 任现职同源: 与头部__postMonths同一锚点 */
    var p = P(g);
    if (window.__postMonths) return window.__postMonths(g);
    var start = p.postStartAbs || p.postSinceAbs;
    if (start) return Math.max(0, absM(g) - start);
    return p.tenureInLevel || 0;
  }
  function serviceMonths(g) { return Math.max(g.monthsWorked || 0, tenureMonths(g)); }
  function frozenUntil(g) {
    var p = P(g);
    return Math.max(p.clueFreezeUntil || 0, p.sanctionUntil || 0);
  }
  function eligibility(g) {
    var p = P(g), lv = p.level || 0, blockers = [], notes = [];
    var age = ageOf(g), ra = retireAge(g);
    if ((g.monthsWorked || 0) < 12 && lv === 0) blockers.push('新录用试用期未满（一年），转正前不得提拔任职');
    if (frozenUntil(g) > absM(g)) blockers.push('处分/问题线索影响期内，晋升冻结至' +
      Math.floor((frozenUntil(g) - 1) / 12) + '年' + (((frozenUntil(g) - 1) % 12) + 1) + '月');
    if (age >= ra) blockers.push('已达退休年龄（' + ra + '岁），应办理退休，不再提拔');
    else if (ra - age <= 2 && lv >= 4) notes.push('距退休' + (ra - age) + '年，原则上不再提拔担任重要领导职务');
    if (lv > 0 && tenureMonths(g) < 24) notes.push('任现职未满2年（已任' + tenureMonths(g) +
      '个月），提拔须符合任职年限，破格须有依据且不得越两级');
    var merit = null;
    try { merit = window.__meritInfo ? __meritInfo() : null; } catch (e) {}
    if (merit && merit.score < 45) blockers.push('考核综合分' + (Math.round(merit.score*10)/10) + '低于称职线（45），本轮不进入提拔考察');
    if (p.attrs && (p.attrs.clean || 60) < 55) blockers.push('廉洁评价偏低，纪检廉政意见未通过前不得提拔');
    if (lv >= 12) blockers.push('已至最高职务');
    var partyGate = F01.gate(g);
    if (partyGate) notes.push(partyGate);
    return { age: age, retireAge: ra, serviceYears: r1(serviceMonths(g) / 12), serviceMonths: serviceMonths(g),
      tenureMonths: tenureMonths(g), probation: (g.monthsWorked || 0) < 12 && lv === 0,
      blockers: blockers, notes: notes, eligible: blockers.length === 0 };
  }

  /* ---------- F01 中途入党 ---------- */
  var PARTY_STAGES = [
    { k: 'apply', n: '提交入党申请书', months: 0 },
    { k: 'talk', n: '党支部书记谈话', months: 1 },
    { k: 'activist', n: '入党积极分子（培养考察）', months: 6 },
    { k: 'target', n: '发展对象（政审·短期集中培训）', months: 12 },
    { k: 'probation', n: '预备党员（支部大会讨论·上级党委批准）', months: 12 },
    { k: 'full', n: '中共党员（转正）', months: 0 }
  ];
  var F01 = {
    ensure: function (g) {
      var p = P(g);
      if (!p.party) {
        var full = p.politics === '中共党员';
        p.party = { stage: full ? 'full' : 'none', sinceAbs: absM(g), log: full ?
          [{ date: (p.partyJoinYear || (g.year - 3)) + '年', text: '加入中国共产党（开局前入党，履历已登记）' }] : [] };
      }
      if (p.politics === '中共党员' && p.party.stage === 'none') p.party.stage = 'full'; /* B31 已党员不再出申请按钮 */
      /* 旧档已党员/已过阶段不重复触发宣誓转正动画 */
      if (p.party.stage === 'full') { p.party.oathShown = true; p.party.fullShown = true; }
      if (p.party.stage === 'probation' && p.party.oathShown == null
          && p.politics === '中共党员') p.party.oathShown = true;
      return p.party;
    },
    isMember: function (g) { return F01.ensure(g).stage === 'full' || P(g).politics === '中共党员'; },
    isPartyPost: function (title) {
      return /常委|党委副书记|党组书记|党组副书记|纪委书记|组织部部长|宣传部部长|统战部部长|政法委书记|机关党委书记|党支部书记/.test(String(title || ''));
    },
    gate: function (g) {
      var p = P(g), pos = p.position || {};
      var titles = [pos.title].concat((p.concurrent || []).filter(function (c) { return c && !c.ended; })
        .map(function (c) { return c.title; })).join('、');
      if (F01.isPartyPost(titles) && !F01.isMember(g))
        return '现任党内领导职务（' + titles + '）与政治面貌（' + (p.politics || '群众') +
          '）不一致：组织已谈话，须在3个月内提交入党申请并进入培养程序，期间不得再提拔党内职务；逾期未申请将按程序调整岗位。';
      if (!F01.isMember(g)) return '非中共党员不得担任党委常委、党组书记、纪委书记、组织部部长等党内领导职务（政府副职等岗位按岗位表判定，不一刀切）。';
      return '';
    },
    apply: function (g) {
      var p = P(g), party = F01.ensure(g);
      if (party.stage !== 'none') return { ok: false, msg: '已在入党程序中：' + F01.stageName(g) };
      if (ageOf(g) < 18) return { ok: false, msg: '年满18岁方可申请入党' };
      if ((g.monthsWorked || 0) < 6 && (p.level || 0) === 0)
        return { ok: false, msg: '在本单位工作满6个月后可提交入党申请书（已工作' + (g.monthsWorked || 0) + '个月）' };
      if (frozenUntil(g) > absM(g)) return { ok: false, msg: '处分/线索影响期内，入党程序暂缓' };
      party.stage = 'apply'; party.sinceAbs = absM(g);
      party.branch = ((p.position || {}).org || '本单位') + '党支部';
      party.introducers = [];
      try {
        var roster = window.RELMAP ? RELMAP.roster(g).list : [];
        party.introducers = roster.filter(function (x) { return x.rel !== 'family'; })
          .slice(0, 2).map(function (x) { return x.name; });
      } catch (e) {}
      party.log.unshift({ date: dateStr(g), text: '向' + party.branch + '提交入党申请书' +
        (p.politics === '共青团员' ? '（共青团员推优入党，团支部推荐）' : '') });
      news(g, '你向' + party.branch + '提交了入党申请书，党支部将在1个月内派人谈话。');
      log(g, '政治面貌', 0, '提交入党申请书，进入培养程序');
      return { ok: true, msg: '入党申请书已提交' };
    },
    stageName: function (g) {
      var party = F01.ensure(g);
      if (party.stage === 'none') return P(g).politics || '群众';
      var s = PARTY_STAGES.filter(function (x) { return x.k === party.stage; })[0];
      return s ? s.n : party.stage;
    },
    tick: function (g) {
      var p = P(g), party = F01.ensure(g);
      /* 团员28岁自动退团 */
      if (p.politics === '共青团员' && party.stage === 'none' && ageOf(g) >= 28) {
        p.politics = '群众';
        news(g, '你年满28周岁，按团章自动退出共青团，政治面貌登记为群众；仍可申请加入中国共产党。');
        party.log.unshift({ date: dateStr(g), text: '年满28周岁自动退团，政治面貌转为群众' });
      }
      if (party.stage === 'none' || party.stage === 'full') return;
      if (frozenUntil(g) > absM(g)) return; /* 处分期间程序暂停 */
      var idx = PARTY_STAGES.findIndex(function (x) { return x.k === party.stage; });
      var cur = PARTY_STAGES[idx];
      if (absM(g) - party.sinceAbs >= cur.months && idx < PARTY_STAGES.length - 1) {
        var next = PARTY_STAGES[idx + 1];
        party.stage = next.k; party.sinceAbs = absM(g);
        var text = '';
        if (next.k === 'talk') text = (party.branch || '党支部') + '书记与你谈话，了解入党动机与思想工作情况';
        else if (next.k === 'activist') text = '经党员推荐、支部委员会研究，确定为入党积极分子；培养联系人' +
          ((party.introducers || []).join('、') || '两名正式党员') + '，培养考察满1年后方可列为发展对象（本游戏按6个月培养+后续程序合并计时）';
        else if (next.k === 'target') text = '经支部委员会讨论、报上级党委备案，列为发展对象；完成政治审查与短期集中培训，入党介绍人' +
          ((party.introducers || []).join('、') || '两名正式党员');
        else if (next.k === 'probation') {
          text = '支部大会讨论通过接收为预备党员，报上级党委批准；预备期1年，党龄自支部大会通过之日起算';
          p.partyJoinYear = g.year;
          try {
            var lead0 = window.RELMAP && RELMAP.playerLeaderOf ? RELMAP.playerLeaderOf(g) : null;
            if (lead0 && lead0.name && !party.secretaryName)
              party.secretaryName = lead0.name + '（党支部书记）';
          } catch (e) {}
          if (!party.secretaryName) party.secretaryName = '党支部书记';
        }
        else if (next.k === 'full') {
          text = '预备期满，支部大会讨论通过转正，报上级党委批准，成为中共正式党员';
          p.politics = '中共党员';
          if (!p.partyJoinYear) p.partyJoinYear = g.year - 1;
        }
        party.log.unshift({ date: dateStr(g), text: text });
        news(g, '入党程序进展：' + next.n + '。' + text + '。');
        log(g, '政治面貌', 0, '入党程序进入：' + next.n);
        if (next.k === 'probation' || next.k === 'full') {
          p.history = p.history || [];
          p.history.push(dateStr(g) + ' · 政治面貌 · ' + text);
          if (window.NOTICES) NOTICES.add(g, { who: 'me', group: 'mine',
            personId: 'player', name: p.name,
            type: next.k === 'probation' ? '接收预备党员决议' : '转正决议',
            reason: '组织程序', fromPost: next.k === 'probation' ? '发展对象' : '预备党员',
            toPost: next.k === 'probation' ? '中共预备党员' : '中共党员',
            body: text + '。' + (next.k === 'full'
              ? '政治面貌登记为中共党员，党内职务任职资格自即日起生效。' : '入党宣誓仪式已举行。'),
            organ: party.branch || '党支部', toLevel: p.level || 0 });
          delete g.__regCache; delete g.__roster;
          var flag = next.k === 'probation' ? 'oathShown' : 'fullShown';
          if (!party[flag]) {
            party[flag] = true;
            if (window.LIFE_ANIM) LIFE_ANIM.party(g, next.k, party);
          }
        }
      }
    },
    cardHtml: function (g) {
      var p = P(g), party = F01.ensure(g);
      var stage = F01.stageName(g);
      var btn = '';
      if (party.stage === 'none' && p.politics !== '中共党员') /* B31 */
        btn = '<button class="btn sm primary" data-f01="apply">提交入党申请书</button>' +
          '<span class="sm dim"> 条件：年满18岁、在本单位工作满6个月、无处分影响期；共青团员走推优入党。全程约2年半：谈话→积极分子培养→发展对象政审培训→预备党员1年→转正。</span>';
      else if (party.stage !== 'full') {
        var cur = PARTY_STAGES.filter(function (x) { return x.k === party.stage; })[0];
        var left = Math.max(0, (cur ? cur.months : 0) - (absM(g) - party.sinceAbs));
        btn = '<span class="sm dim">当前阶段：' + esc(stage) + '，本阶段还需约' + left +
          '个月（处分影响期暂停计时）。每阶段均记入履历纪事。</span>';
      } else btn = '<span class="sm dim">中共党员，党龄自' + (p.partyJoinYear || '—') + '年起算。</span>';
      var gate = F01.gate(g);
      return '<div class="card" id="f01Card"><div class="ch"><span class="ic">党</span><h3>政治面貌与入党程序</h3>' +
        '<span class="tail">' + esc(p.politics || '群众') + (party.stage !== 'none' && party.stage !== 'full' ? ' · ' + esc(stage) : '') + '</span></div>' +
        '<div style="padding:4px 2px">' + btn +
        (gate ? '<p class="sm" style="color:#a5463e;margin:8px 0 0">' + esc(gate) + '</p>' : '') +
        (party.log && party.log.length ? '<div class="sm dim" style="margin-top:8px;line-height:1.8">' +
          party.log.slice(0, 4).map(function (x) { return esc(x.date) + '：' + esc(x.text); }).join('<br>') + '</div>' : '') +
        '</div></div>';
    }
  };

  /* ---------- F02 公积金/购房/贷款/申报/离婚分割/逾期信用 ---------- */
  var F02 = {
    ensure: function (g) {
      var p = P(g);
      if (!p.fund) p.fund = { balance: 0, rate: 0.12, months: 0, base: SALARY[p.level || 0] };
      if (p.credit == null) p.credit = 100;
      p.propertyDecl = p.propertyDecl || [];
      return p.fund;
    },
    monthlyPay: function (principalWan, annualRate, years) {
      var r = annualRate / 12, n = years * 12, P0 = principalWan * 10000;
      if (P0 <= 0) return 0;
      return P0 * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) / 10000;
    },
    quote: function (g, house) {
      var p = P(g), fund = F02.ensure(g);
      var down = r1(house.price * 0.3);
      var loanTotal = r1(house.price - down);
      var fundCap = Math.min(80, Math.floor(fund.balance * 15 * 10) / 10);
      var fundLoan = fund.months >= 6 ? Math.min(loanTotal, fundCap) : 0;
      var commLoan = r1(loanTotal - fundLoan);
      var monthly = F02.monthlyPay(fundLoan, 0.026, 20) + F02.monthlyPay(commLoan, 0.031, 20);
      return { down: down, loanTotal: loanTotal, fundLoan: r1(fundLoan), commLoan: commLoan,
        monthly: Math.round(monthly * 100) / 100, fundCap: fundCap,
        canDown: (p.netWorth || 0) + fund.balance >= down,
        shortfall: r1(Math.max(0, down - (p.netWorth || 0) - fund.balance)) };
    },
    buy: function (g, key) {
      var p = P(g), fund = F02.ensure(g);
      var house = ((typeof LF !== 'undefined' && LF.HOUSES) || []).filter(function (h) { return h.key === key; })[0];
      if (!house) return { ok: false, msg: '房源不存在' };
      if (p.house === key) return { ok: false, msg: '已居住该住房' };
      var q = F02.quote(g, house);
      if (!q.canDown) return { ok: false, msg: '首付还差' + f2(q.shortfall) + '万（首付' + f2(q.down) +
        '万，净资产' + r1(p.netWorth || 0) + '万+公积金余额' + r1(fund.balance) + '万）；公积金最高可贷' +
        f2(q.fundCap) + '万，组合贷月供约' + f2(q.monthly) + '万' };
      var second = !!p.house;
      var fundUsed = Math.min(fund.balance, q.down);
      fund.balance = r1(fund.balance - fundUsed);
      p.netWorth = r1((p.netWorth || 0) - (q.down - fundUsed));
      p.house = key;
      p.mortgage = { principal: q.loanTotal, fundLoan: q.fundLoan, commLoan: q.commLoan,
        monthly: q.monthly, monthsLeft: 240, missed: 0, houseKey: key, price: house.price };
      p.propertyDecl.unshift({ date: dateStr(g), name: house.name, price: house.price,
        source: '首付' + q.down + '万（公积金提取' + r1(fundUsed) + '万）+贷款' + q.loanTotal +
          '万（公积金贷' + f2(q.fundLoan) + '万/商业贷' + f2(q.commLoan) + '万），月供' + f2(q.monthly) + '万' });
      news(g, '购房完成：' + house.name + '总价' + house.price + '万，首付' + q.down + '万，贷款' +
        f2(q.loanTotal) + '万，月供约' + f2(q.monthly) + '万；已同步登记个人有关事项报告（房产申报）。');
      log(g, '资产', -q.down, '购房首付：' + house.name + '（公积金提取' + r1(fundUsed) + '万）');
      var incomeBase = Math.max(20, (p.netWorth || 0) + q.down);
      if (second || house.price > incomeBase * 3.2) {
        p.clueScore = (p.clueScore || 0) + 6;
        riskLog(g, '房产申报核查', (second ? '第二套住房' : '房价与收入明显不匹配') +
          '，已触发廉政风险提示：须说明购房资金来源，线索积累上升');
        news(g, '提醒：' + (second ? '名下第二套住房' : '房价与你的收入水平不匹配') +
          '，个人有关事项报告须如实申报资金来源，组织可能核查。');
      }
      return { ok: true, msg: '购房贷款办理完成，月供' + f2(q.monthly) + '万' };
    },
    divorce: function (g) {
      var p = P(g);
      if (!p.spouse) return { ok: false, msg: '当前未婚' };
      var equity = 0, note = '无共同房产，按协议分割共同存款';
      if (p.house && p.mortgage) {
        equity = r1(Math.max(0, p.mortgage.price - p.mortgage.principal));
        var comp = r1(equity / 2);
        p.netWorth = r1((p.netWorth || 0) - comp);
        note = '共同房产净值约' + equity + '万（房价' + p.mortgage.price + '万-剩余贷款' +
          p.mortgage.principal + '万），房产归配偶，你支付折价补偿' + f2(comp) + '万，剩余贷款由配偶承接';
        p.propertyDecl.unshift({ date: dateStr(g), name: '离婚财产分割', price: -comp, source: note });
        p.house = null; p.mortgage = null;
        log(g, '资产', -comp, '离婚房产折价补偿');
      }
      var name = p.spouse.name;
      p.spouse = null;
      if (p.family) p.family.happiness = 35;
      news(g, '你与' + name + '办理离婚登记。' + note + '；个人有关事项报告已更新婚姻与房产变化。');
      return { ok: true, msg: '离婚登记完成：' + note };
    },
    tick: function (g) {
      var p = P(g), fund = F02.ensure(g);
      var salary = window.EX ? EX.salaryOf(p.level || 0) : SALARY[Math.min(12, Math.max(0, p.level || 0))];
      fund.base = salary;
      var contrib = salary * fund.rate * 2 / 10000; /* 个人+单位同比例，万 */
      if (!isFinite(fund.balance)) fund.balance = 0;
      fund.balance = Math.round((fund.balance + contrib) * 100) / 100;
      fund.months = (fund.months || 0) + 1;
      if (p.mortgage && p.mortgage.monthsLeft > 0) {
        var m = p.mortgage;
        if ((p.netWorth || 0) >= m.monthly) {
          p.netWorth = Math.round(((p.netWorth || 0) - m.monthly) * 100) / 100;
          m.principal = Math.round(Math.max(0, m.principal - m.monthly * 0.55) * 100) / 100;
          m.monthsLeft--;
          if (m.monthsLeft === 0) { news(g, '住房贷款已全部还清，房产无抵押。'); p.mortgage = null; }
        } else {
          m.missed = (m.missed || 0) + 1;
          p.credit = Math.max(40, (p.credit || 100) - 12);
          news(g, '房贷逾期第' + m.missed + '期：本月净资产不足以支付月供' + f2(m.monthly) +
            '万，征信受损（信用分' + p.credit + '），连续逾期可能被银行催收并影响今后贷款。');
          log(g, '信用', -12, '房贷逾期第' + m.missed + '期');
          riskLog(g, '贷款逾期', '房贷逾期第' + m.missed + '期，信用分降至' + p.credit);
        }
      }
      /* 旧全款买房同步申报 */
      if (p.house && !p.propertyDecl.some(function (x) { return x.houseKey === p.house; }) &&
          !(p.mortgage && p.mortgage.houseKey === p.house)) {
        var h = ((typeof LF !== 'undefined' && LF.HOUSES) || []).filter(function (x) { return x.key === p.house; })[0];
        if (h) p.propertyDecl.unshift({ date: dateStr(g), name: h.name, price: h.price,
          houseKey: p.house, source: '自有资金购置，已登记个人有关事项报告' });
      }
    },
    cardHtml: function (g) {
      var p = P(g), fund = F02.ensure(g);
      var salary = window.EX ? EX.salaryOf(p.level || 0) : SALARY[Math.min(12, Math.max(0, p.level || 0))];
      var houses = ((typeof LF !== 'undefined' && LF.HOUSES) || []).map(function (h) {
        var q = F02.quote(g, h);
        var owned = p.house === h.key;
        return '<div style="border:1px solid var(--line);border-radius:10px;padding:9px 12px;margin-top:8px;background:#fffdfa">' +
          '<b>' + esc(h.name) + '</b><span style="float:right">' + h.price + '万</span>' +
          '<div class="sm dim" style="margin:4px 0;line-height:1.7">首付30%=' + f2(q.down) + '万 · 公积金贷' +
          f2(q.fundLoan) + '万（2.6%）+商业贷' + f2(q.commLoan) + '万（3.1%）· 20年月供约' + f2(q.monthly) + '万' +
          (fund.months < 6 ? ' · 公积金连续缴存未满6个月，暂不能公积金贷款' : '') + '</div>' +
          (owned ? '<span class="tag">正在居住</span>' :
            q.canDown ? '<button class="btn sm primary" data-f02buy="' + h.key + '">贷款购房（首付+组合贷）</button>' :
            '<span class="sm" style="color:#a5463e">首付还差' + f2(q.shortfall) + '万</span>') + '</div>';
      }).join('');
      return '<div class="card" id="f02Card"><div class="ch"><span class="ic orange">金</span><h3>住房公积金与购房贷款</h3>' +
        '<span class="tail">余额' + f2(fund.balance) + '万</span></div>' +
        '<div class="kv"><span>缴存基数（月工资）</span><span>' + salary + '元 · ' + LV[p.level || 0] + '</span></div>' +
        '<div class="kv"><span>缴存比例（个人+单位）</span><span>' + Math.round(fund.rate * 100) + '%+' +
        Math.round(fund.rate * 100) + '%，月缴存' + Math.round(salary * fund.rate * 2) + '元 · 已缴' + fund.months + '个月</span></div>' +
        '<div style="margin:6px 0"><span class="sm dim">调整比例：</span>' +
        [5, 8, 12].map(function (r) {
          return '<button class="btn sm" data-f02rate="' + r + '"' +
            (Math.round(fund.rate * 100) === r ? ' disabled title="当前缴存比例" aria-pressed="true"' : '') + '>' + r + '%</button> ';
        }).join('') + '<span class="sm dim">（5%–12%，单位同比例；升职调薪后次月基数自动跟随。利率为游戏简化口径，以当地政策为准）</span></div>' +
        (p.mortgage ? '<div class="kv"><span>房贷</span><span>剩余' + f2(p.mortgage.principal) + '万 · 月供' +
          f2(p.mortgage.monthly) + '万 · 剩' + p.mortgage.monthsLeft + '期 · 逾期' + (p.mortgage.missed || 0) +
          '期 · 信用分' + p.credit + '</span></div>' : '') +
        houses +
        (p.propertyDecl.length ? '<div class="sm dim" style="margin-top:8px;line-height:1.8"><b>房产申报（个人有关事项报告）</b><br>' +
          p.propertyDecl.slice(0, 3).map(function (x) {
            return esc(x.date) + ' ' + esc(x.name) + ' ' + x.price + '万：' + esc(x.source);
          }).join('<br>') + '</div>' : '') +
        (p.spouse && p.house ? '<div style="margin-top:8px"><button class="btn sm" data-f02="divorce" ' +
          'style="color:#a5463e;border-color:#e0b8b2">离婚财产分割（房产净值平分）</button></div>' : '') +
        '</div>';
    }
  };

  /* ---------- F05 配偶亲属升职调动三路径（Jason口径：空缺+资格+玩家级别高于目标即可操作，风险分层） ---------- */
  var F05 = {
    roster: function (g) {
      var p = P(g), out = [];
      p.f05Relatives = p.f05Relatives || {};
      if (p.spouse) {
        var sp = p.spouse, saved = p.f05Relatives['spouse'] || {};
        out.push({ id: 'spouse', personId: sp.personId || 'spouse', name: sp.name, relation: '配偶',
          lv: saved.lv != null ? saved.lv : (sp.lv || 0),
          title: saved.title || sp.post || sp.role || '未就业/灵活就业',
          dept: saved.dept || sp.dept || '—', placed: !!(saved.placed || sp.placed),
          age: sp.age || 30, edu: sp.edu || '本科', history: saved.history || [] });
      }
      try {
        var list = window.RELMAP ? RELMAP.roster(g).list : [];
        list.filter(function (x) {
          return x.rel === 'family' && (x.age || 0) >= 18 && (x.age || 0) <= 50 &&
            !/父亲|母亲|岳父|岳母|公公|婆婆/.test(x.relation || '');
        }).forEach(function (x) {
          var s2 = p.f05Relatives[x.personId] || {};
          out.push({ id: x.personId, personId: x.personId, name: x.name, relation: x.relation || '亲属',
            lv: s2.lv != null ? s2.lv : (x.lv || 0),
            title: s2.title || x.title || '待业', dept: s2.dept || x.dept || '—',
            placed: !!(s2.placed || x.placed), age: x.age || 28, edu: x.edu || '本科',
            history: s2.history || [] });
        });
      } catch (e) {}
      return out;
    },
    targets: function (g, rel, path) {
      var p = P(g), posts = [];
      try { var raw = (g.vac && g.vac.posts) || [];
        posts = Array.isArray(raw) ? raw : Object.keys(raw).map(function (k) { return raw[k]; });
      } catch (e) {}
      var wantLv = path === 'transfer' ? rel.lv : rel.lv + 1;
      if (!rel.placed && path !== 'transfer') wantLv = 0; /* 未入编先入编科员 */
      if (!rel.placed && path === 'transfer') wantLv = 0;
      return posts.filter(function (x) {
        if (!x) return false;
        var vacant = x.vacant || x.status === 'vacant' || x.status === '空缺' ||
          x.status === '空缺但有人主持工作' || (x.holder == null && !x.holderId);
        var lv = x.levelNum != null ? x.levelNum : (x.lv != null ? x.lv :
          ({ '科员': 0, '副科级': 1, '正科级': 2, '副处级': 3, '正处级': 4, '副厅级': 5, '正厅级': 6, '副部级': 7, '正部级': 8 })[x.level]);
        return vacant && lv === wantLv;
      }).map(function (x) {
        return { postId: x.postId || x.id || '', title: x.title || x.post || x.name || '空缺岗位',
          org: x.org || x.dept || x.unit || x.area || '', levelNum: wantLv, raw: x };
      });
    },
    check: function (g, rel, path, target) {
      var p = P(g), reasons = [];
      if (!target) reasons.push('目标级别当前无空缺岗位——无空缺不得安排，须等岗位出缺');
      else {
        if ((p.level || 0) <= target.levelNum)
          reasons.push('你的级别（' + LV[p.level || 0] + '）须高于目标岗位（' + LV[target.levelNum] + '）才能协调此事');
        if (target.org && (p.position || {}).org && target.org.indexOf((p.position || {}).org) >= 0)
          reasons.push('任职回避：目标岗位在你所在单位，不得安排配偶亲属到本单位任职');
        if (path === 'transfer' && rel.relation !== '配偶')
          reasons.push('合规随调仅适用于配偶随军/随调情形，亲属请走公开推荐或自行报考');
        if (rel.age > 45 && target.levelNum <= 1) reasons.push('年龄与目标岗位资格不匹配');
        if (frozenUntil(g) > absM(g)) reasons.push('你处在处分/线索影响期，组织不会受理此类协调');
      }
      return reasons;
    },
    act: function (g, relId, path) {
      var p = P(g);
      var rel = F05.roster(g).filter(function (x) { return x.id === relId; })[0];
      if (!rel) return { ok: false, msg: '亲属不存在' };
      if (((p.f05Cooldown || {})[relId] || 0) > absM(g))
        return { ok: false, msg: '已拒绝过' + rel.name + '的请托，' + ((p.f05Cooldown[relId] - absM(g))) + '个月内不会再来请托' };
      var target = F05.targets(g, rel, path)[0] || null;
      var reasons = F05.check(g, rel, path, target);
      var pathName = { transfer: '合规随调', recommend: '公开推荐（你回避）', lobby: '私下打招呼' }[path];
      if (reasons.length) {
        news(g, pathName + '未办成：' + rel.name + '（' + rel.relation + '）——' + reasons.join('；') + '。');
        log(g, '亲属人事', 0, pathName + '被组织退回：' + reasons[0]);
        return { ok: false, msg: reasons.join('；') };
      }
      var risk = { transfer: ['低', 1], recommend: ['中', 3], lobby: ['高', 9] }[path];
      var success = true, loseReason = '';
      if (path === 'recommend') {
        var h = Math.abs((rel.name + target.title + absM(g)).split('').reduce(function (a, c) {
          return (a * 31 + c.charCodeAt(0)) | 0; }, 7)) % 100;
        success = h < 72;
        if (!success) loseReason = '公开推荐经民主推荐、考察与集体讨论，另一名候选人综合评价更高，你已按规定回避、未参与决策';
      }
      if (path === 'lobby') {
        var h2 = Math.abs((rel.name + 'lobby' + absM(g)).split('').reduce(function (a, c) {
          return (a * 17 + c.charCodeAt(0)) | 0; }, 3)) % 100;
        success = h2 < 92;
        if (!success) loseReason = '对方明确拒绝打招呼，并提醒你注意廉洁纪律；此事已留下痕迹';
      }
      p.clueScore = (p.clueScore || 0) + risk[1];
      p.f05Relatives = p.f05Relatives || {};
      var saved = p.f05Relatives[rel.id] || { history: [] };
      saved.history = saved.history || [];
      if (success) {
        saved.placed = true; saved.lv = target.levelNum;
        saved.title = target.title; saved.dept = target.org || '相关单位';
        saved.viaPath = path;
        if (rel.id === 'spouse' && p.spouse) {
          p.spouse.placed = true; p.spouse.post = target.title; p.spouse.dept = saved.dept; p.spouse.lv = target.levelNum;
        }
        try { if (target.raw) { target.raw.vacant = false; target.raw.holder = rel.name; target.raw.holderId = rel.id; target.raw.holderName = rel.name; target.raw.status = '在岗'; } } catch (e) {}
        saved.history.unshift({ date: dateStr(g), text: pathName + '成功：任' + saved.dept + target.title +
          '（' + LV[target.levelNum] + '），风险' + risk[0] });
        news(g, rel.name + '（' + rel.relation + '）经' + pathName + '任' + saved.dept + target.title +
          '。' + (path === 'transfer' ? '随调手续合规，组织部门备案。' :
            path === 'recommend' ? '你全程回避推荐、考察与决策环节，程序留痕。' :
            '此事属违规请托，已形成问题线索积累，风险高。'));
        log(g, '亲属人事', 0, pathName + '：' + rel.name + '任' + target.title + '，风险' + risk[0] + '，线索积累+' + risk[1]);
        if (path === 'lobby') riskLog(g, '裙带请托', '私下打招呼安排' + rel.relation + rel.name + '任' + target.title + '，线索积累上升');
      } else {
        saved.history.unshift({ date: dateStr(g), text: pathName + '未成：' + loseReason });
        news(g, rel.name + '（' + rel.relation + '）' + pathName + '未成：' + loseReason + '。');
        log(g, '亲属人事', 0, pathName + '落选：' + loseReason);
        if (path === 'lobby') riskLog(g, '裙带请托未遂', '打招呼被拒：' + rel.name + '，仍留下痕迹');
      }
      p.f05Relatives[rel.id] = saved;
      if (p.f05Request && p.f05Request.relId === rel.id) p.f05Request = null;
      return { ok: success, msg: success ? rel.name + '已任' + target.title + '（风险' + risk[0] + '）' : loseReason };
    },
    refuse: function (g, relId) {
      var p = P(g);
      var rel = F05.roster(g).filter(function (x) { return x.id === relId; })[0];
      if (!rel) return { ok: false, msg: '亲属不存在' };
      if (p.family) p.family.happiness = Math.max(20, (p.family.happiness || 80) - 4);
      if (p.attrs) p.attrs.clean = Math.min(100, (p.attrs.clean || 60) + 0.5);
      p.f05Cooldown = p.f05Cooldown || {}; p.f05Cooldown[relId] = absM(g) + 6;
      if (p.f05Request && p.f05Request.relId === relId) p.f05Request = null;
      news(g, '你拒绝了' + rel.name + '（' + rel.relation + '）请你帮忙安排/提拔的请求，说明干部任用须走组织程序、亲属须回避。家里一时不太高兴，但此事不留廉政风险。');
      log(g, '廉洁', 0.5, '拒绝亲属请托：' + rel.name + '，家庭幸福感-4');
      return { ok: true, msg: '已拒绝' + rel.name + '的请托：家庭幸福感-4、廉洁+0.5，不留廉政风险，6个月内不再请托' };
    },
    tick: function (g) {
      var p = P(g);
      /* 线索缓慢消退；积累过高可能触发调查（时点不剧透） */
      if ((p.clueScore || 0) > 0) p.clueScore = Math.max(0, p.clueScore - 1);
      if ((p.clueScore || 0) >= 18 && frozenUntil(g) <= absM(g)) {
        var h = Math.abs((absM(g) * 31 + (g.seed || 1)) % 100);
        if (h < 30) {
          var clueBefore = p.clueScore || 0;
          p.clueScore = 6;
          var revoked = [];
          Object.keys(p.f05Relatives || {}).forEach(function (k) {
            var s = p.f05Relatives[k];
            if (s && s.viaPath === 'lobby' && s.placed) {
              revoked.push(s.title); s.placed = false; s.title = '待业（违规任用已撤销）'; s.lv = 0;
              if (k === 'spouse' && p.spouse) { p.spouse.placed = false; p.spouse.post = s.title; }
            }
          });
          if (p.attrs) p.attrs.clean = Math.max(20, (p.attrs.clean || 60) - 8);
          p.perf = r1((p.perf || 0) - 2);
          news(g, '纪检监察机关就反映你违规干预干部选拔任用、安排亲属的问题线索进行核查' +
            (revoked.length ? '，违规任用的亲属岗位（' + revoked.join('、') + '）予以撤销' : '') +
            '。廉洁评价与政绩受到影响。');
          log(g, '处分', -2, '裙带请托线索核查属实（线索积累' + clueBefore + '）' +
            (revoked.length ? '，撤销违规任用' + revoked.length + '个' : ''));
          riskLog(g, '线索调查', '违规干预干部任用核查属实');
          /* 线索阈值定档: 一般诫勉 / 较重严重警告记大过降级 / 情节严重利益交换双开(时点不剧透) */
          try {
            if (window.SANCTION) {
              var member5 = SANCTION.isMember(g);
              if (clueBefore >= 36)
                SANCTION.apply(g, { kind: '开除党籍、开除公职（双开）', double: true,
                  tracks: ['党纪处分·开除党籍', '政务处分·开除'], influenceMonths: 60,
                  reason: '违规干预干部选拔任用、为亲属谋取人事利益情节严重',
                  factors: ['问题线索积累达严重阈值', '违规任用亲属' + revoked.length + '人被撤销'],
                  sourceId: 'f05double|' + absM(g) });
              else if (clueBefore >= 27)
                SANCTION.apply(g, { kind: member5 ? '党纪严重警告、政务记大过并降级' : '政务记大过并降级',
                  tracks: member5 ? ['党纪处分·严重警告', '政务处分·记大过', '政务处分·降级']
                    : ['政务处分·记大过', '政务处分·降级'],
                  influenceMonths: 24, demoteLevels: 1, favorDelta: -10,
                  reason: '违规干预干部选拔任用、安排亲属',
                  factors: ['问题线索积累较高', '违规任用亲属' + revoked.length + '人被撤销'],
                  sourceId: 'f05severe|' + absM(g) });
              else
                SANCTION.apply(g, { kind: '诫勉谈话', tracks: ['组织处理·诫勉'],
                  influenceMonths: 6, favorDelta: -4,
                  reason: '违规干预干部选拔任用、安排亲属',
                  factors: ['问题线索核查属实', '6个月内不得提拔重用'],
                  sourceId: 'f05warn|' + absM(g) });
            }
          } catch (e) {}
        }
      }
      /* 亲属请求生成 */
      if (!p.f05Request) {
        var rels = F05.roster(g).filter(function (x) {
          return !(p.f05Cooldown && p.f05Cooldown[x.id] > absM(g));
        });
        if (rels.length && absM(g) % 5 === 0) {
          var r = rels[absM(g) % rels.length];
          p.f05Request = { relId: r.id, month: absM(g) };
          news(g, r.name + '（' + r.relation + '）托家人带话，希望你帮忙留意' +
            (r.placed ? '提拔/调动' : '安排工作') + '的事。你可以在「人生」页亲属名册中选择处理方式，或明确拒绝。');
        }
      }
    },
    cardHtml: function (g) {
      var p = P(g), rels = F05.roster(g);
      var clue = p.clueScore || 0;
      var clueTxt = clue >= 14 ? '高（已接近核查风险区）' : clue >= 7 ? '中' : clue > 0 ? '低' : '无';
      var rows = rels.map(function (rel) {
        var req = p.f05Request && p.f05Request.relId === rel.id;
        function btn(path, label, risk) {
          var target = F05.targets(g, rel, path)[0] || null;
          var reasons = F05.check(g, rel, path, target);
          var dis = reasons.length ? ' disabled title="' + esc(reasons.join('；')) + '"' : '';
          return '<button class="btn sm" data-f05="' + path + ':' + esc(rel.id) + '"' + dis + '>' +
            label + '·风险' + risk + (target ? '（空缺：' + esc(target.org + target.title) + '）' : '（无空缺）') + '</button>';
        }
        var firstReasons = F05.check(g, rel, 'recommend', F05.targets(g, rel, 'recommend')[0] || null);
        var wantLv = rel.placed ? rel.lv + 1 : 0;
        var noQual = (p.level || 0) <= wantLv; /* 科员等级别不够: 安排区折叠, 不铺灰按钮红字 */
        var relDesc = { '哥哥': '你的哥哥', '弟弟': '你的弟弟', '姐姐': '你的姐姐', '妹妹': '你的妹妹',
          '表哥': '你的表哥', '表弟': '你的表弟', '表姐': '你的表姐', '表妹': '你的表妹',
          '堂哥': '你的堂哥', '堂弟': '你的堂弟', '配偶': '你的配偶', '儿子': '你的儿子', '女儿': '你的女儿',
          '侄子': '你的侄子', '侄女': '你的侄女', '外甥': '你的外甥', '外甥女': '你的外甥女' }[rel.relation] || ('你的' + rel.relation);
        var refuseBtn = (function () {
            var cd = (p.f05Cooldown || {})[rel.id] || 0;
            var nowM = (typeof absM === 'function') ? absM(g) : 0;
            if (cd > nowM) return '<button class="btn sm" disabled>已拒绝请托（' + (cd - nowM) + '个月内不再请托）</button>';
            return '<button class="btn sm" data-f05refuse="' + esc(rel.id) + '">拒绝请托</button>';
          })();
        return '<div style="border-top:1px dashed #EDE6DA;padding:9px 2px">' +
          '<b>' + esc(rel.name) + '</b><span class="relTag">' + esc(rel.relation) + '</span>' +
          (req ? '<span class="relTag" style="background:#fdf4e4;color:#8a6a33">托你帮忙</span>' : '') +
          '<div class="sm" style="margin:3px 0;line-height:1.7">' + relDesc + '，' + rel.age + '岁，' + esc(rel.edu) + '学历，' +
          (rel.placed ? '现任' + esc(rel.dept) + esc(rel.title) + '（' + LV[rel.lv] + '）。'
                      : '尚未入编' + (rel.title && rel.title !== '待业' ? '，目前在' + esc(rel.dept) + '做' + esc(rel.title) : '，目前待业') + '。') + '</div>' +
          (noQual
            ? '<div class="sm dim" style="margin:2px 0 6px">级别不够，暂不能安排亲属（你的级别须高于目标岗位，升上去再说）。</div>' +
              '<div style="display:flex;gap:5px;flex-wrap:wrap">' + refuseBtn + '</div>'
            : '<div style="display:flex;gap:5px;flex-wrap:wrap">' +
              (rel.relation === '配偶' ? btn('transfer', '合规随调', '低') : '') +
              btn('recommend', rel.placed ? '公开推荐提拔（你回避）' : '公开推荐报考/公开招聘（你回避）', '中') +
              btn('lobby', '私下打招呼', '高') + refuseBtn + '</div>' +
              (firstReasons.length ? '<div class="sm" style="color:#a5463e;margin-top:4px">' +
                esc(firstReasons.join('；')) + '</div>' : '')) +
          (rel.history && rel.history.length ? '<div class="sm dim" style="margin-top:4px">' +
            esc(rel.history[0].date) + '：' + esc(rel.history[0].text) + '</div>' : '') +
          '</div>';
      }).join('');
      var married = !!p.spouse; /* 未婚态不提配偶: 标题/文案/条目均无配偶 */
      return '<div class="card" id="f05Card"><div class="ch"><span class="ic">亲</span><h3>' +
        (married ? '配偶与亲属名册 · 升职调动' : '亲属名册 · 升职调动') + '</h3>' +
        '<span class="tail">线索积累：' + clueTxt + '</span></div>' +
        ((p.level || 0) <= 1
          ? '<p class="sm dim" style="margin:4px 0;line-height:1.75">这是你的家人。级别不够，暂不能安排亲属，升上去后再说；有人托你帮忙可以直接拒绝请托。</p>'
          : '<p class="sm dim" style="margin:4px 0;line-height:1.75">' +
        (married ? '配偶可升职调动、亲属同理' : '亲属可升职调动') +
        '，前提是职位有空缺、资格匹配、你的级别高于目标岗位。' +
        '公务员编制必须公开考试、不能直接安排，公开推荐只是推荐报考或参加公开招聘、不保证录用。' +
        (married ? '合规随调风险低、' : '') +
        '公开推荐须全程回避风险中、私下打招呼属违规请托风险高并积累问题线索，可能被核查、冻结晋升并撤销违规任用。' +
        '目标岗位在本单位的一律任职回避。拒绝请托不留风险，但影响家庭关系。</p>') +
        (rows || '<p class="sm dim">' + (married ? '暂无配偶亲属记录。' : '暂无亲属记录。') + '</p>') + '</div>';
    }
  };

  /* ---------- F03 重大突发事件分阶段处置与问责 ---------- */
  var EMG_TYPES = [
    { k: 'fire', n: '大型商场火灾', lines: ['police', 'local', 'housing'] },
    { k: 'flood', n: '汛期堤防险情', lines: ['local', 'resource'] },
    { k: 'safety', n: '工地脚手架坍塌事故', lines: ['housing', 'develop', 'local'] },
    { k: 'health', n: '学校集中食物中毒事件', lines: ['livelihood', 'local'] },
    { k: 'traffic', n: '国道多车连环相撞', lines: ['police', 'local'] }
  ];
  var EMG_STAGES = [
    { n: '信息报送', opts: [
      ['第一时间核实并按规定时限上报上级与应急指挥部', 22],
      ['先内部核实，晚2小时再上报', 6],
      ['压一压，等事态明朗再报（迟报瞒报）', -38]] },
    { n: '现场指挥', opts: [
      ['赶赴现场成立指挥部，统一调度救援力量', 20],
      ['电话指挥，分管领导到场', 10],
      ['等上级工作组到场再决策', -6]] },
    { n: '疏散救援', opts: [
      ['优先疏散群众、划定警戒区、全力搜救被困人员', 22],
      ['先抢救财产物资，再疏散周边', 2],
      ['救援力量不足，先封锁消息再调人', -18]] },
    { n: '舆情回应', opts: [
      ['及时发布权威通报：伤亡、原因调查、处置进展', 18],
      ['只发简短情况说明，不回应质疑', 6],
      ['删除帖子、封锁消息', -22]] },
    { n: '善后整改', opts: [
      ['妥善安置伤亡人员家属，全面排查同类隐患并公开整改', 18],
      ['按标准赔偿，隐患排查走个过场', 4],
      ['尽快结案，不再提及', -12]] }
  ];
  var F03 = {
    start: function (g, typeKey) {
      var p = P(g);
      if (p.emergency && !p.emergency.done) return p.emergency;
      var line = null;
      try { line = window.POSTSYS && POSTSYS.classify(g).line; } catch (e) {}
      var pool = EMG_TYPES.filter(function (t) { return !line || t.lines.indexOf(line) >= 0; });
      if (!pool.length) pool = EMG_TYPES;
      var type = EMG_TYPES.filter(function (t) { return t.k === typeKey; })[0] ||
        pool[Math.abs((g.seed || 1) + absM(g)) % pool.length];
      p.emergency = { type: type.k, name: type.n, stage: 0, score: 0, choices: [],
        startedAbs: absM(g), concealed: false, done: false };
      news(g, '【突发事件】辖区发生' + type.n + '，需要你牵头处置。处置分五阶段：信息报送、现场指挥、疏散救援、舆情回应、善后整改。迟报瞒报后果最重。');
      return p.emergency;
    },
    choose: function (g, optIdx) {
      var p = P(g), em = p.emergency;
      if (!em || em.done) return { ok: false, msg: '当前无突发事件处置中' };
      var stage = EMG_STAGES[em.stage];
      var opt = stage.opts[optIdx];
      if (!opt) return { ok: false, msg: '选项不存在' };
      if ((p.ap || 0) < 1) return { ok: false, msg: '行动点不足，推进一月恢复后再处置（拖延本身也在计入问责）' };
      p.ap = (p.ap || 0) - 1;
      em.score += opt[1];
      if (em.stage === 0 && optIdx === 2) em.concealed = true;
      em.choices.push({ stage: stage.n, choice: opt[0], score: opt[1] });
      em.stage++;
      if (em.stage < EMG_STAGES.length) {
        news(g, '突发事件处置·' + stage.n + '：' + opt[0] + '。进入下一阶段：' + EMG_STAGES[em.stage].n + '。');
        return { ok: true, msg: stage.n + '已处置，进入' + EMG_STAGES[em.stage].n };
      }
      em.done = true; em.finishedAbs = absM(g);
      var s = em.score, verdict, perfDelta = 0;
      if (em.concealed) { verdict = '迟报瞒报，问责从重'; }
      if (s >= 85 && !em.concealed) { verdict = '处置有力，通报表扬'; perfDelta = 2; }
      else if (s >= 60 && !em.concealed) { verdict = '处置基本得当，提醒谈话、总结复盘'; perfDelta = 0.5; }
      else if (s >= 35) { verdict = '处置存在明显短板，通报批评'; perfDelta = -1.5; }
      else if (s >= 0) {
        verdict = '处置失当，启动问责：警告处分（党纪/政务三轨定档见处分决定）';
        perfDelta = -3;
      } else {
        verdict = '处置严重失职' + (em.concealed ? '并迟报瞒报' : '') +
          '，启动问责调查：按事故等级×责任类型×瞒报与否定档（记大过降级至双开）';
        perfDelta = -5;
        if (p.attrs) p.attrs.clean = Math.max(20, (p.attrs.clean || 60) - 4);
      }
      p.perf = r1((p.perf || 0) + perfDelta);
      em.verdict = verdict;
      news(g, '【问责结论】' + em.name + '处置结束（综合评价' + s + '分）：' + verdict +
        '。政绩' + (perfDelta >= 0 ? '+' : '') + perfDelta + '，结论记入廉政档案与年度考核。');
      log(g, '应急问责', perfDelta, em.name + '处置' + s + '分：' + verdict);
      if (em.concealed && window.FAVOR2)
        FAVOR2.addLeader(g, -8, '重大突发事件迟报瞒报「' + em.name + '」', { cap: false });
      var sanctionRec = null;
      try { if (window.SANCTION) sanctionRec = SANCTION.gradeEmergency(g, em); } catch (e) {}
      if (sanctionRec) verdict += '；处分决定：' + sanctionRec.kind +
        (sanctionRec.influenceMonths ? '（影响期' + sanctionRec.influenceMonths + '个月）' : '');
      riskLog(g, '应急问责', em.name + '：' + verdict);
      p.lastEmergencyAbs = absM(g);
      return { ok: true, msg: verdict };
    },
    tick: function (g) {
      var p = P(g);
      if (p.emergency && !p.emergency.done) return;
      if ((p.level || 0) < 1) return;
      if (p.lastEmergencyAbs && absM(g) - p.lastEmergencyAbs < 12) return;
      var line = null;
      try { line = window.POSTSYS && POSTSYS.classify(g).line; } catch (e) {}
      var risk = { police: 3, local: 3, housing: 2.5, resource: 2, livelihood: 1.5 }[line] || 1;
      var h = Math.abs(((g.seed || 1) * 7 + absM(g) * 13) % 100);
      if (h < risk) F03.start(g);
    },
    cardHtml: function (g) {
      var p = P(g), em = p.emergency;
      if (!em || em.done) return '';
      var stage = EMG_STAGES[em.stage];
      return '<div class="card" id="f03Card" style="border-color:#e0b8b2;background:#fdf6f5">' +
        '<div class="ch"><span class="ic" style="background:#a5463e;color:#fff">急</span><h3>突发事件处置：' +
        esc(em.name) + '</h3><span class="tail">第' + (em.stage + 1) + '/5阶段 · ' + stage.n + '</span></div>' +
        '<p class="sm dim" style="margin:4px 0;line-height:1.75">每阶段消耗1行动点。问责梯度：表扬→提醒谈话→通报批评→警告→记大过降级→撤职，重大事故瞒报双开；组织/党纪/政务三轨分开，迟报瞒报从重、主动报告从轻。' +
        (em.choices.length ? '已处置：' + em.choices.map(function (c) { return c.stage; }).join('、') + '。' : '') + '</p>' +
        stage.opts.map(function (o, i) {
          return '<button class="btn wide" data-f03="' + i + '" style="margin-top:6px;text-align:left">' +
            esc(o[0]) + '</button>';
        }).join('') + '</div>';
    }
  };

  /* ---------- 八处逻辑审计汇总 ---------- */
  function audit(g) {
    var p = P(g), lv = p.level || 0, pos = p.position || {};
    var elig = eligibility(g);
    var sections = [];
    sections.push({ title: '1 年龄工龄任期退休晋升资格/试用期转正', ok: elig.blockers.length === 0, lines: [
      '年龄' + elig.age + '岁（按出生年月精确计算，生日当月更新）· 工龄' + elig.serviceYears +
      '年 · 任现职' + elig.tenureMonths + '个月 · 退休年龄' + elig.retireAge + '岁（游戏口径：男60、女55，副处以上女60）',
      elig.probation ? '试用期中：新录用试用期一年，期满考核合格转正定级；试用期不得提拔' :
        '试用期已满/非新录用，转正状态正常',
      '晋升资格：' + (elig.blockers.length ? '受阻——' + elig.blockers.join('；') : '无硬性阻断') +
        (elig.notes.length ? '；提示：' + elig.notes.join('；') : '')] });
    var teamInfo = '班子职数数据不可用', dup = 0, vacantN = 0, filledN = 0, seatsN = 0;
    try {
      /* B26GEN 自查全层级全表: 省/市/区县班子+中央全表,personId与姓名双查,兼任席不算重复 */
      var allSeats = [];
      ['province', 'city', 'district'].forEach(function (scope) {
        try {
          var team = REG.team(g, scope, pos.province, pos.city, pos.county);
          Object.keys(team.byKey || {}).forEach(function (k) { if (team.byKey[k]) { team.byKey[k].__seatKey = scope + '|' + k; allSeats.push(team.byKey[k]); } });
        } catch (e2) {}
      });
      var seats = allSeats.filter(function (x, i, a) { return a.indexOf(x) === i; });
      seatsN = seats.length;
      filledN = seats.filter(function (s) { return s.name && s.name !== '空缺' && !s.vacant; }).length;
      vacantN = seatsN - filledN;
      var seen = {}, seenName = {};
      seats.forEach(function (s) {
        if (s.personId && s.name !== '空缺' && !s.concurrentSeat) { var sk=(s.__seatKey||'').split('|')[1]||s.postKey||s.key||''; var prev=seen[s.personId]; var concPair=prev&&(/npc|cppcc/i.test(prev)||/npc|cppcc/i.test(sk)); /* 人大/政协兼任合法 */ if (prev && prev!==sk && !concPair) dup++; if(!prev)seen[s.personId]=sk; } /* 书记兼人大主任合法兼任 */
      });
      var centralN = 0;
      if (window.CENTRAL) {
        var cg = JSON.parse(JSON.stringify(g)); cg.player.level = 12;
        CENTRAL.roster(cg).forEach(function (r) {
          centralN++;
          if (r.isPlayer) return;
          if (seen[r.personId]) dup++; seen[r.personId] = 1;
          if (seenName[r.name]) dup++; seenName[r.name] = 1;
        });
      }
      teamInfo = '全层级校验：省/市/区县班子席位' + seatsN + '名 · 实配' + filledN + '人 · 空缺' + vacantN +
        '名 · 中央层' + centralN + '岗；超配' + Math.max(0, filledN - seatsN) + '（无空缺不得任命，唯一岗位一人一岗）';
    } catch (e) {}
    var lose = (g.vac && g.vac.lastLoseReason) || '';
    sections.push({ title: '2 领导职数上限/超配禁止/空缺竞争落选原因', ok: dup === 0 && filledN <= seatsN, lines: [
      teamInfo, '同一人重复占两个唯一岗位：' + dup + '处',
      lose ? '最近一次竞争落选原因：' + lose :
        '空缺竞争：候选人经民主推荐、资格审查、组织考察、纪检意见、集体讨论、任前公示；落选须给出具体原因并记录（亲属公开推荐落选同样给原因）'] });
    var merit = null;
    try { merit = window.__meritInfo ? __meritInfo() : null; } catch (e) {}
    var score = merit ? merit.score : 50;
    var grade = score >= 68 ? '优秀' : score >= 45 ? '称职' : score >= 35 ? '基本称职' : '不称职';
    var pers = null;
    try { pers = window.B26B27 ? B26B27.personnel(g) : null; } catch (e) {}
    var favor = merit && merit.leader ? (p.favorById || {})[merit.leader.personId] : null;
    var demo = Math.round(Math.max(30, Math.min(98, 45 + score * 0.35 + ((favor == null ? 55 : favor) - 55) * 0.25)));
    sections.push({ title: '3 年度考核民主测评述职考察廉政档案/处分影响期', ok: true, lines: [
      '年度考核预估：综合分' + Math.round(score) + ' → ' + grade + '（优秀≥68/称职45-67/基本称职35-44/不称职<35）；' +
      '优秀但与直接领导关系紧张可能明升暗降，称职平调交流，基本称职/不称职降职一级（12个月内不重复降职）',
      '民主测评预估' + demo + '分（上级/同级/下级与服务对象范围）· 述职述廉按年度进行 · 考察谈话对象含' +
      (pers ? pers.evaluator.name + '（考核评价人）' : '直接领导'),
      '廉政档案：廉洁' + Math.round(p.attrs && p.attrs.clean || 60) + ' · 线索积累' + (p.clueScore || 0) +
      ' · ' + (frozenUntil(g) > absM(g) ? '处分/线索影响期至' + Math.floor((frozenUntil(g) - 1) / 12) + '年' +
        (((frozenUntil(g) - 1) % 12) + 1) + '月，期间冻结晋升' : '无处分影响期') +
      ((p.riskLog || []).length ? ' · 最近记录：' + (p.riskLog[0].date || '') + ' ' + (p.riskLog[0].kind || '') + '——' + (p.riskLog[0].text || p.riskLog[0].note || '') : '')] });
    var fund = F02.ensure(g);
    var lastSalary = (p.salaryLog || [])[0];
    sections.push({ title: '4 工资职级资产账本一致', ok: true, lines: [
      '职级' + LV[lv] + ' · 月工资标准' + (window.EX ? EX.salaryOf(lv) : SALARY[lv]) + '元（与工资卡同源，兼任不重复发薪）' +
      (lastSalary ? ' · 最近到账' + (lastSalary.amount || lastSalary.amt || '—') + '元' : ' · 尚无工资到账记录，首月工资下月发放'),
      '家庭净资产' + f2(p.netWorth || 0) + '万 · 公积金余额' + f2(fund.balance) + '万（基数随工资）' +
      (p.mortgage ? ' · 房贷剩余' + f2(p.mortgage.principal) + '万/月供' + f2(p.mortgage.monthly) + '万' : ' · 无房贷') +
      ' · 信用分' + p.credit + '。资产变化均记入数值日志与房产申报，收入与资产明显不匹配触发核查提示'] });
    var avoid = [];
    F05.roster(g).forEach(function (rel) {
      if (rel.placed && rel.dept && pos.org && rel.dept.indexOf(pos.org) >= 0)
        avoid.push(rel.relation + rel.name + '与你在同一单位（' + rel.dept + '），须按任职回避调整一方岗位');
    });
    if (p.spouse && pers && pers.direct && p.spouse.name === pers.direct.name)
      avoid.push('配偶是你的直接领导，属任职回避情形');
    sections.push({ title: '5 任职回避', ok: avoid.length === 0, lines: [
      avoid.length ? avoid.join('；') :
        '配偶亲属未与你同单位任职、未形成直接上下级；婚恋候选已排除直接上级/下级；组织人事、财务、纪检等敏感岗位安排亲属一律回避审查',
      '结婚触发回避调整时发正式文件调整一方岗位，不因结婚降职配偶'] });
    sections.push({ title: '6 领导调离关系/评价人更新', ok: true, lines: [
      pers ? '现任直接领导' + (pers.direct.none ? '无（本级最高）' : pers.direct.name + '（' + pers.direct.title + '）') +
        ' · 考核评价人' + pers.evaluator.name + ' · 组织谈话人' + pers.talker.name +
        ' · 任免机关' + pers.appointOrgan +
        (pers.direct.none ? '。无直接领导（本级最高），由上级组织考核' :
          ' · 直接领导好感' + (window.FAVOR2 ? FAVOR2.get(g, pers.direct.personId) + '（' +
            FAVOR2.label(FAVOR2.get(g, pers.direct.personId)) + '）' : '—') +
          '，决定考核评价权重/组织推荐/商调放人/平调去向/考察谈话/明升暗降判定（优秀且好感<40）/降职问责谈话；分管领导次权重，常委表决另算') +
        '。异动后直接领导立即换新岗位的，旧领导好感归档不继承、新领导中性起算+到任谈话，任务沟通对象/关系页/人物卡/考核评价人同帧更新；空缺由主持工作者代行并标注，空缺席位不冒充审核人' :
        '人事口径不可用'] });
    var logs = (g.changeLog || []).slice(0, 5);
    sections.push({ title: '7 数值变化原因日志（政绩/好感/落选给原因）', ok: true, lines: [
      logs.length ? logs.map(function (x) {
        return x.date + ' ' + x.kind + (x.delta ? ' ' + (x.delta > 0 ? '+' : '') + x.delta : '') + '：' + x.reason;
      }).join('；') : '暂无日志条目；此后政绩、好感、资产、处分、落选等变化均记录原因、来源与日期，不静默改数',
      merit && merit.parts ? '政绩构成：' + merit.parts.map(function (x) {
        return (Array.isArray(x) ? x[0] : x.n) + (isFinite(Array.isArray(x) ? x[2] : x.v) ? Math.round(Array.isArray(x) ? x[2] : x.v) : 0);
      }).join(' · ') : ''] });
    var caseRisks = (p.riskLog || []).filter(function (x) {
      return /程序|超期|复议|信访|办件/.test(x.kind + x.text);
    }).slice(0, 3);
    sections.push({ title: '8 办件超期退回/程序违法/复议信访升级', ok: true, lines: [
      '办件时限5个工作日；超期必办扣政绩并升级信访督办。材料不全一次性告知退回补正，补正后重新计时；' +
      '简化程序/先办后补属程序违法，可能被行政复议撤销、追究责任并记入廉政档案；重复信访、集体访升级上级督办',
      caseRisks.length ? '本档记录：' + caseRisks.map(function (x) {
        return x.date + ' ' + x.kind + '——' + x.text; }).join('；') : '本档暂无超期/程序违法/复议信访记录'] });
    return sections;
  }
  function logicCardHtml(g) {
    var secs = audit(g);
    return '<div class="card" id="logic8Card"><div class="ch"><span class="ic">核</span><h3>任职资格与程序核查（八处逻辑）</h3>' +
      '<span class="tail">' + secs.filter(function (s) { return s.ok; }).length + '/8 无异常</span></div>' +
      secs.map(function (s) {
        return '<details style="border-top:1px dashed #EDE6DA;padding:7px 2px"><summary style="cursor:pointer;font-size:13.5px;color:' +
          (s.ok ? '#2F2A33' : '#a5463e') + '">' + esc(s.title) + (s.ok ? '' : ' · 有异常') + '</summary>' +
          s.lines.filter(Boolean).map(function (l) {
            return '<p class="sm dim" style="margin:5px 0;line-height:1.75">' + esc(l) + '</p>';
          }).join('') + '</details>';
      }).join('') + '</div>';
  }

  /* ---------- F04 政府网站四班子大卡 + 组织双列 ---------- */
  function f04Css() {
    var old = document.getElementById('f04Css');
    if (old) { document.head.appendChild(old); return; }
     
    
    
  }
  function dutyOf(l) {
    if (l.duty) return l.duty;
    var t = l.post || '';
    if (/书记/.test(t) && /常委|党委/.test(t)) return '主持党委全面工作';
    if (/市长|县长|区长|省长|州长/.test(t) && !/副/.test(t)) return '主持政府全面工作';
    if (/常务/.test(t)) return '负责政府常务工作，分管发展改革、财政、应急管理等';
    if (/纪委|监委/.test(t)) return '负责纪检监察工作';
    if (/组织部/.test(t)) return '负责组织、干部、人才工作';
    if (/宣传部/.test(t)) return '负责宣传思想文化工作';
    if (/政法委/.test(t)) return '负责政法工作';
    if (/统战部/.test(t)) return '负责统一战线工作';
    if (/人大/.test(t)) return '负责人大常委会相关工作';
    if (/政协/.test(t)) return '负责政协相关工作';
    if (/副/.test(t)) return '协助主要领导分管相关领域工作';
    return '按班子分工负责相关工作';
  }
  function f04LargeHtml(l) {
    var avCache = window.__f04AvCache || (window.__f04AvCache = {});
    var av = (l.personId && avCache[l.personId]) || (window.AV
      ? AV.box(l.name, { size: 60, sex: l.sex, age: l.age, me: !!l.isPlayer, personId: l.personId }) : '');
    if (l.personId && av) avCache[l.personId] = av;
    return '<div class="f04Large' + (l.isPlayer ? ' me' : '') + '" data-f04large="' + esc(l.name)
      + '" data-personid="' + esc(l.personId || '') + '" data-seatkey="' + esc(l.seatKey || l.postKey || '') + '">' +
      '<div style="flex:none;line-height:0">' + av + '</div><div style="min-width:0;flex:1">' +
      '<div style="font-size:17px;color:#3a3529;line-height:1.35">' + esc(l.name) + (l.isPlayer ? '<span class="youBadge">你</span>' : '') + '</div>' +
      '<div style="font-size:13.5px;color:#8b2020;margin-top:1px;line-height:1.45">' + esc(l.post) +
      ((l.conc && l.conc.length) ? '，兼任' + esc(l.conc.join('；兼任')) : '') + '</div>' +
      '<div style="font-size:12.5px;color:#6F6479;margin-top:2px;line-height:1.5">分工：' + esc(dutyOf(l)) + '<br>' +
      esc(l.sex || '') + '，' + (l.age || '—') + '岁，' + esc(l.edu || '') +
      (l.major ? '，' + esc(l.major) : '') + (l.bio ? '<br>' + esc(l.bio) : '') + '</div>' +
      '<button class="btn sm" data-f04open="' + esc(l.name) + '" style="margin-top:7px">查看完整人物档案</button>' +
      '</div></div>';
  }
  function f04Transform(g) {
    f04Css();
    var leaders = document.querySelectorAll('[data-gwleader]');
    if (!leaders.length) return;
    var grid = leaders[0].closest('div[style*="grid"]') || leaders[0].parentElement.parentElement;
    if (!grid || grid.dataset.f04done) return;
    var names = {};
    leaders.forEach(function (e) { names[e.getAttribute('data-gwleader')] = 1; });
    var data = null, best = -1;
    ['district', 'city', 'province'].forEach(function (scope) {
      try {
        var d = GW.data(g, scope);
        var hit = d.leaders.filter(function (l) { return names[l.name]; }).length;
        if (hit > best) { best = hit; data = d; }
      } catch (e) {}
    });
    if (!data || best < 2) return;
    grid.dataset.f04done = '1';
    var groups = [];
    data.leaders.forEach(function (l) {
      var gr = groups.filter(function (x) { return x.group === l.group; })[0];
      if (!gr) { gr = { group: l.group, items: [] }; groups.push(gr); }
      gr.items.push(l);
    });
    var wrap = document.createElement('div');
    wrap.id = 'f04Leaders';
    /* 组内原地切换：每组卡内含选中人照片信息+组内chips，点chip只换本组大卡，
       无顶部独立大卡，不用往上翻（Jason验收返工） */
    wrap.innerHTML = groups.map(function (gr) {
      var filled = gr.items.filter(function (l) { return !l.vacant; }).length;
      var cur = gr.items.filter(function (l) { return l.isPlayer; })[0] ||
        gr.items.filter(function (l) { return !l.vacant; })[0];
      return '<div class="f04Group" data-f04group="' + esc(gr.group) + '">' +
        '<div class="f04GroupHd">' + esc(gr.group) + '（职数' + gr.items.length + '名 · 实配' + filled + '人' +
        (gr.items.length > filled ? ' · 空缺' + (gr.items.length - filled) + '名' : '') + '）</div>' +
        '<div data-f04largewrap>' + (cur ? f04LargeHtml(cur) : '') + '</div><div class="f04Chips">' +
        gr.items.map(function (l) {
          if (l.vacant) {
            var _vp = String(l.seatTitle || l.post || '')
              .replace(/^(县委|区委|市委|州委|省委|自治区党委|县|区|市|州|省)/, '');
            return '<button class="f04Chip vac" data-f04vac="' + esc(l.seatKey || l.postKey || '') +
              '" data-seatkey="' + esc(l.seatKey || '') + '" title="' + esc(l.seatTitle || l.post) +
              '空缺，点看详情">空缺·' + esc(_vp) + '</button>';
          }
          return '<button class="f04Chip' + (l.isPlayer ? ' me' : '') +
            (cur && l.personId === cur.personId && l.seatKey === cur.seatKey ? ' on' : '')
            + '" data-f04chip="' + esc(l.name) + '" data-personid="' + esc(l.personId || '')
            + '" data-seatkey="' + esc(l.seatKey || l.postKey || '') + '">' +
            esc(l.name) + (l.isPlayer ? '<span class="youBadge">你</span>' : '') + '</button>';
        }).join('') + '</div></div>';
    }).join('');
    grid.parentElement.insertBefore(wrap, grid);
    grid.style.display = 'none';
    wrap.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-f04chip]');
      var vacChip = e.target.closest('[data-f04vac]');
      var open = e.target.closest('[data-f04open]');
      if (vacChip) {
        var vl = data.leaders.filter(function (x) {
          return x.vacant && (x.seatKey || x.postKey) === vacChip.getAttribute('data-f04vac');
        })[0];
        if (vl && window.__modal) __modal('岗位空缺',
          '<div class="kv"><span>岗位</span><span>' + (vl.seatTitle || vl.post) + '</span></div>' +
          '<div class="kv"><span>状态</span><span>空缺待任用，组织按程序酝酿配备</span></div>' +
          (vl.hostName ? '<div class="kv"><span>主持工作</span><span>由' +
            (vl.hostTitle || '') + vl.hostName + '主持工作（非正式任职）</span></div>' : '') +
          (vl.vacDate ? '<div class="kv"><span>空缺日期</span><span>' + vl.vacDate + '</span></div>' : ''),
          [{ n: '知道了', c: 'primary' }]);
        return;
      }
      if (chip) {
        var l = data.leaders.filter(function (x) {
          return x.name === chip.getAttribute('data-f04chip')
            && (x.seatKey || x.postKey) === chip.getAttribute('data-seatkey');
        })[0] || data.leaders.filter(function (x) {
          return x.personId === chip.getAttribute('data-personid');
        })[0];
        if (!l) return;
        var grp = chip.closest('[data-f04group]');
        if (grp) {
          grp.querySelector('[data-f04largewrap]').innerHTML = f04LargeHtml(l);
          grp.querySelectorAll('.f04Chip').forEach(function (c) {
            c.classList.toggle('on', c.getAttribute('data-personid') === l.personId &&
              c.getAttribute('data-seatkey') === (l.seatKey || l.postKey || ''));
          });
        }
      }
      if (open) {
        var orig = grid.querySelector('[data-gwleader="' + open.getAttribute('data-f04open') + '"]');
        if (orig) orig.click();
      }
    });
  }

  /* ---------- 办件程序违法/复议信访（逻辑8） ---------- */
  var _caseDone = window.__B26_CASE_DONE__;
  window.__B26_CASE_DONE__ = function (pc, i, cs, o) {
    if (_caseDone) _caseDone(pc, i, cs, o);
    try {
      var g = G(), label = (o && (o.n || o.label || o.text)) || '';
      if (/简化|先办后补|敷衍|压一压|内部消化|不走程序/.test(label)) {
        var p = P(g);
        p.clueScore = (p.clueScore || 0) + 3;
        riskLog(g, '程序违法', '办件「' + (cs && cs.n || '') + '」采取「' + label +
          '」：程序违法风险，可能被行政复议撤销并追究责任，线索积累+3');
        news(g, '提醒：本次办件程序存在瑕疵（' + label + '），相对人可申请行政复议；复议撤销将记入廉政档案。');
        log(g, '廉政风险', 3, '办件程序违法：' + label);
      }
    } catch (e) {}
  };

  /* ---------- 月度 tick：年龄/公积金/入党/亲属/应急/领导调离 ---------- */
  function monthlyTick(g) {
    var p = P(g);
    if (p.__logicMonth === absM(g)) return;
    p.__logicMonth = absM(g);
    p.age = ageOf(g);
    try { F02.tick(g); } catch (e) {}
    try { F01.tick(g); } catch (e) {}
    try { F05.tick(g); } catch (e) {}
    try { F03.tick(g); } catch (e) {}
    /* 年度考核结果写领导好感(唯一源): 优秀+5/称职+2/基本称职0/不称职-6 */
    try {
      if (g.month === 12 && p.__favorAssessYear !== g.year && window.FAVOR2) {
        p.__favorAssessYear = g.year;
        var meritA = window.__meritInfo ? __meritInfo() : null;
        var scoreA = meritA ? meritA.score : 50;
        var gradeA = scoreA >= 68 ? '优秀' : scoreA >= 45 ? '称职' : scoreA >= 35 ? '基本称职' : '不称职';
        if (gradeA === '优秀' && (p.sanctionYear === g.year ||
            (p.sanction && p.sanction.untilAbs > absM(g)))) gradeA = '称职';
        var deltaA = gradeA === '优秀' ? 5 : gradeA === '称职' ? 2 : gradeA === '不称职' ? -6 : 0;
        if (deltaA) FAVOR2.addLeader(g, deltaA,
          '年度考核' + gradeA + '（综合分' + Math.round(scoreA) + '）', { cap: false });
        else log(g, '领导好感', 0, '年度考核基本称职（综合分' + Math.round(scoreA) + '），领导好感不变');
        news(g, '年度考核结果：' + gradeA + '（综合分' + Math.round(scoreA) + '），直接领导评价同步记入好感档案' +
          (deltaA ? '（好感' + (deltaA > 0 ? '+' : '') + deltaA + '）' : '（好感不变）') + '。');
      }
    } catch (e) {}
    /* 试用期转正 */
    if ((g.monthsWorked || 0) === 12 && (p.level || 0) === 0 && !p.probationDone) {
      p.probationDone = true;
      news(g, '试用期满考核合格，你已转正定级为科员，任职资格与晋升年限自此正常计算。');
      log(g, '任职', 0, '试用期满转正定级');
    }
    /* 退休提示 */
    if (ageOf(g) >= retireAge(g) && !p.retireNoted) {
      p.retireNoted = true;
      news(g, '你已达到退休年龄（' + retireAge(g) + '岁），组织部门将办理退休手续；可在「人生」页办理退休结算。');
    }
    /* 必办超期信访升级扫描 */
    try {
      var r = window.REL && REL.ensure ? REL.ensure(g) : null;
      var overdue = r && r.mustHistory ? r.mustHistory.filter(function (x) { return x.overdue; }).length : 0;
      if (p.__overdueSeen != null && overdue > p.__overdueSeen) {
        riskLog(g, '信访升级', '必办事项超期未办，群众信访反映升级上级督办，须限期办结并说明情况');
        news(g, '督办提醒：必办事项超期引发信访反映，已升级上级督办，请尽快办结。');
        log(g, '政绩', 0, '必办超期信访升级督办');
      }
      p.__overdueSeen = overdue;
    } catch (e) {}
  }
  /* 领导调离检测（玩家未异动、直接领导换人） */
  function leaderChangeCheck(g) {
    var p = P(g);
    if (!window.B26B27) return;
    var pers = B26B27.personnel(g);
    var curId = pers.direct && !pers.direct.none ? pers.direct.personId : '';
    if (p.__directLeaderId == null) { p.__directLeaderId = curId; return; }
    if (curId && p.__directLeaderId && curId !== p.__directLeaderId) {
      var oldId = p.__directLeaderId;
      p.leaderArchive = p.leaderArchive || [];
      p.leaderArchive.unshift({ personId: oldId, date: dateStr(g),
        note: '领导调离：原直接领导转入曾共事，不再决定现任考核；新领导好感中性起步，不继承旧领导关系' });
      g.favorById = g.favorById || {};
      if (g.favorById[curId] == null) {
        var mod = Math.max(-6, Math.min(8, Math.round(((p.perf || 0) - 5) * 0.4)));
        g.favorById[curId] = Math.max(44, Math.min(58, 50 + mod));
      }
      news(g, '人事变动：你的直接领导已调整为' + pers.direct.name + '（' + pers.direct.title +
        '）。考核评价人、汇报请示对象同步更新；原领导关系归档为曾共事，新领导好感中性起步并将与你谈话。');
      log(g, '人事', 0, '直接领导调离，评价人更新为' + pers.direct.name + '，好感不继承');
    }
    p.__directLeaderId = curId;
  }

  /* 副职下级：分管科室负责人/下级班子（业务指导，正职负总责），不得为0冒充无下属 */
  if (window.RELMAP && RELMAP.roster && !RELMAP.__deputyDownWrapped) {
    var _roster = RELMAP.roster;
    RELMAP.roster = function (g) {
      var r = _roster(g);
      try {
        var p = P(g), lv = p.level || 0, pos = p.position || {};
        var list = r.list || [];
        var hasDown = list.some(function (x) { return x.rel === 'down'; });
        var isDeputy = /^副/.test(pos.title || '') || /常务/.test(pos.title || '');
        if (!hasDown && isDeputy && lv >= 3) {
          var scope = lv >= 7 ? 'province' : lv >= 5 ? 'city' : 'district';
          var area = scope === 'province' ? pos.province : scope === 'city' ? pos.city : pos.county;
          var path = scope === 'province' ? pos.province : scope === 'city' ?
            pos.province + '|' + pos.city : pos.province + '|' + pos.city + '|' + pos.county;
          var dept = String(pos.org || '').replace(/^[^市县区]{1,6}(市|县|区)/, function (m) {
            return /市委|县委|区委|市政府|县政府|区政府/.test(m) ? m : ''; }) || pos.org;
          var added = [];
          try {
            var secs = REG.sectionsFor(dept, scope) || [];
            secs.slice(0, 4).forEach(function (sn) {
              var sh = REG.sectionHead(g, scope, area, path, dept, sn);
              if (sh && sh.name && sh.name !== '空缺') added.push({
                personId: sh.personId, name: sh.name, title: sh.title, org: sh.org || pos.org,
                dept: dept, rel: 'down', note: '分管科室负责人（业务指导，正职负总责）',
                lv: sh.levelNum != null ? sh.levelNum : lv - 1,
                levelNum: sh.levelNum != null ? sh.levelNum : lv - 1,
                sex: sh.sex, age: sh.age, edu: sh.edu, favor: 55, id: 900 + added.length });
            });
          } catch (e) {}
          if (!added.length) {
            try {
              var team = REG.team(g, scope, pos.province, pos.city, pos.county);
              Object.keys(team.byKey || {}).map(function (k) { return team.byKey[k]; })
                .filter(function (x) { return x && x.name && x.name !== '空缺' && !x.isPlayer &&
                  (x.levelNum || 0) === lv - 1; }).slice(0, 6).forEach(function (x) {
                  added.push({ personId: x.personId, name: x.name, title: x.title, org: x.org || '',
                    dept: x.org || '', rel: 'down', note: '分管系统/下级班子成员（业务指导）',
                    lv: x.levelNum, levelNum: x.levelNum, sex: x.sex, age: x.age, edu: x.edu,
                    favor: 55, id: 900 + added.length });
                });
            } catch (e) {}
          }
          added.forEach(function (x) {
            if (!list.some(function (y) { return y.personId === x.personId; })) list.push(x);
          });
        }
      } catch (e) {}
      return r;
    };
    RELMAP.__deputyDownWrapped = true;
  }

  /* ---------- 卡片注入 ---------- */
  function inject() {
    var g = G();
    if (!g || !g.player || !g.player.position) return;
    /* 组织页顶部紧凑身份条: 头像+姓名+完整职务+级别, 切省级/市级/区县不变 */
    try {
      var orgWrap = document.getElementById('orgListWrap');
      var col = document.getElementById('colMid');
      if (orgWrap && col) {
        var bar = document.getElementById('orgMeBar');
        var p0 = g.player, pos0 = p0.position || {};
        var post0 = window.formatPostName ? formatPostName(p0) : (pos0.title || '');
        var LV0 = ['科员','副科级','正科级','副处级','正处级','副厅级','正厅级','副部级','正部级'];
        var html0 = (window.AV ? AV.box(p0.name, { size: 30, sex: p0.sex, age: p0.age, me: true, personId: 'player' }) : '') +
          '<span style="min-width:0;flex:1;display:flex;flex-direction:column;line-height:1.25">' +
          '<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><b style="font-size:15px;color:#2F2A33">' + esc(p0.name || '') +
          '</b><span class="youBadge">你</span></span>' +
          '<span title="' + esc(post0) + '" style="display:block;font-size:12.5px;color:#6D5BD6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
          esc(post0) + (post0.indexOf(LV0[p0.level || 0] || '§') >= 0 ? '' : ' · ' + esc(LV0[p0.level || 0] || '')) + '</span></span>';
        if (!bar) {
          bar = document.createElement('div'); bar.id = 'orgMeBar';
          bar.style.cssText = 'display:flex;align-items:center;gap:9px;margin:0 0 8px;padding:7px 12px;' +
            'background:#F1EDFF;border:1px solid #6D5BD6;border-radius:10px;position:relative;z-index:2';
          col.insertBefore(bar, col.firstChild);
        }
        if (bar.__html !== html0 && !window.__orgScrolling) {
          var _entry = bar.querySelector('#apptNoticeEntry');
          bar.innerHTML = html0; bar.__html = html0;
          if (_entry) bar.appendChild(_entry);
        }
      }
    } catch (e) {}
    /* 数值显示统一格式化: 底栏/统计条长小数 -> 1位, 防横向溢出 */
    try {
      document.querySelectorAll('[class*="stat"],[class*="Stat"],[class*="bottom"],[class*="Bottom"]')
        .forEach(function (el) {
          if (el.children.length > 12) return;
          el.style.maxWidth = '100vw'; el.style.overflowX = 'hidden';
          var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          var n; while ((n = w.nextNode())) {
            if (/\d+\.\d{3,}/.test(n.nodeValue))
              n.nodeValue = n.nodeValue.replace(/\d+\.\d{3,}/g, function (m) {
                return (Math.round(parseFloat(m) * 10) / 10).toFixed(1); });
          }
        });
    } catch (e) {}
    /* 任现职起算锚点: 首次见到当前岗位先记签名, 之后异动 sync 才能判定 changed 并重置年限 */
    try {
      if (!g.__f3jPosSig && g.player.position) {
        var pp = g.player.position;
        g.__f3jPosSig = [pp.province, pp.city, pp.county, pp.org, pp.sec, pp.title, pp.unitKey].join('|');
      }
    } catch (e) {}
    /* 关系页上级卡: 汇报协作入口(与人事卡同页, 好感唯一源) */
    try {
      var relHead = document.querySelector('.relHead');
      if (relHead && window.FAVOR2) {
        var fcHtml = FAVOR2.cardHtml(g);
        var fcExist = document.getElementById('favorCard');
        if (!fcExist) {
          var fc = document.createElement('div');
          fc.innerHTML = fcHtml; fc.firstChild.__html = fcHtml;
          var persCard = document.getElementById('b27PersonnelCard');
          if (persCard && persCard.parentNode) persCard.parentNode.insertBefore(fc.firstChild, persCard.nextSibling);
          else if (relHead.parentNode) relHead.parentNode.insertBefore(fc.firstChild, relHead.nextSibling);
        } else if (fcExist.__html !== fcHtml) {
          var fc2 = document.createElement('div');
          fc2.innerHTML = fcHtml; fc2.firstChild.__html = fcHtml;
          fcExist.replaceWith(fc2.firstChild);
        }
      }
    } catch (e) {}
    try { relTransform(g); } catch (e) {}
    try { NOTICES.check(g); NOTICES.injectEntry(g); NOTICES.injectResume(g); } catch (e) {}
    try { SANCTION.tick(g); SANCTION.injectCard(g); } catch (e) {}
    try { monthlyTick(g); } catch (e) {}
    try { leaderChangeCheck(g); } catch (e) {}
    try { f04Transform(g); } catch (e) {}
    /* 组织单列行: 内联!important统一行组件(Jason否双列卡) */
    try {
      if (window.innerWidth <= 700) document.querySelectorAll('.orgSeatBox').forEach(function (el) {
        el.style.setProperty('display', 'block', 'important');
        el.style.setProperty('grid-template-columns', 'none', 'important');
        el.querySelectorAll(':scope > .orgSeatBoxHd, :scope > .orgDutyCheck').forEach(function (h) {
          h.style.setProperty('grid-column', '1 / -1', 'important');
        });
        el.querySelectorAll(':scope > .orgLeader').forEach(function (c) {
          c.style.setProperty('padding', '6px 10px', 'important');
          c.style.setProperty('width', '100%', 'important');
          c.style.setProperty('box-sizing', 'border-box', 'important');
          c.style.setProperty('min-height', '40px', 'important');
          c.style.setProperty('height', 'auto', 'important');
          c.style.setProperty('gap', '8px', 'important');
          c.style.setProperty('margin-bottom', '6px', 'important');
          c.style.setProperty('align-items', 'center', 'important');
          var nm = c.querySelector('.nm'); if (nm) nm.style.setProperty('font-size', '20px', 'important'); nm.style.setProperty('line-height', '1.5', 'important');
          c.querySelectorAll('.tt').forEach(function (x) { x.style.setProperty('font-size', '13.5px', 'important'); x.style.setProperty('line-height', '20.25px', 'important'); });
          c.querySelectorAll('.concLine').forEach(function (x) { x.style.setProperty('font-size', '13.5px', 'important'); x.style.setProperty('line-height', '20.25px', 'important'); });
          c.querySelectorAll('.sub').forEach(function (x) { x.style.setProperty('font-size', '13.5px', 'important'); x.style.setProperty('line-height', '20.25px', 'important'); });
          c.querySelectorAll('.av img, .av > span').forEach(function (x) {
            x.style.setProperty('width', '40px', 'important');
            x.style.setProperty('height', '40px', 'important');
          });
        });
      });
    } catch (e) {}
    var col = document.getElementById('colMid');
    if (!col) return;
    var html = col.innerHTML;
    /* 任务页：应急卡置顶 + 八处逻辑卡 */
    if (/岗位办件|本月必办/.test(html)) {
      var emHtml = F03.cardHtml(g);
      var emEl = document.getElementById('f03Card');
      if (emHtml && !emEl) col.insertAdjacentHTML('afterbegin', emHtml);
      else if (emHtml && emEl) {
        var sig = (P(g).emergency.stage) + '|' + P(g).emergency.name;
        if (emEl.dataset.sig !== sig) { emEl.outerHTML = emHtml; document.getElementById('f03Card').dataset.sig = sig; }
      } else if (!emHtml && emEl) emEl.remove();
      var lc=document.getElementById('logic8Card');
      if (!lc) col.insertAdjacentHTML('beforeend', logicCardHtml(g));
      else { var lsig=(g.year+'-'+g.month+'|'+((P(g).mortgage||{}).monthly||'')); if(lc.dataset.sig!==lsig){lc.outerHTML=logicCardHtml(g);document.getElementById('logic8Card').dataset.sig=lsig;} }
    }
    /* 人生页：入党/公积金/亲属卡 */
    if (col.querySelector('[data-house]') || /家庭净资产|住房公积金|办理退休|退休结算/.test(col.innerText || '')) {
      [['f01Card', F01.cardHtml], ['f02Card', F02.cardHtml], ['f05Card', F05.cardHtml]].forEach(function (pair) {
        var exist = document.getElementById(pair[0]);
        if (!exist) col.insertAdjacentHTML('beforeend', pair[1](g));
        else if (pair[0] === 'f02Card') { /* B28FIX 房贷/公积金变化刷新月供余额 */
          var pp = g.player || {}, mm = pp.mortgage || {}, ff = pp.fund || {};
          var sig2 = [mm.principal || '', mm.monthly || '', mm.monthsLeft || '', ff.balance || '',
            ff.rate || '', ff.months || '', pp.house || '', pp.credit || ''].join('|');
          if (exist.dataset.sig !== sig2) {
            exist.outerHTML = pair[1](g);
            var fresh2 = document.getElementById('f02Card');
            if (fresh2) fresh2.dataset.sig = sig2;
          }
        } else if (pair[0] === 'f05Card') {
          var sig = (g.player && g.player.spouse) ? 'married' : 'single';
          if (exist.dataset.maritalSig !== sig) {
            exist.outerHTML = pair[1](g);
            var fresh = document.getElementById('f05Card');
            if (fresh) fresh.dataset.maritalSig = sig;
          }
        }
      });
    }
  }
  document.addEventListener('click', function (e) {
    var g = G(); if (!g || !g.player) return;
    var t;
    if ((t = e.target.closest('[data-f01="apply"]'))) {
      var r1x = F01.apply(g); toast(r1x.msg); rerender(); setTimeout(inject, 60);
    } else if ((t = e.target.closest('[data-f03]'))) {
      var r3 = F03.choose(g, Number(t.getAttribute('data-f03'))); toast(r3.msg); rerender(); setTimeout(inject, 60);
    } else if ((t = e.target.closest('[data-f02buy]'))) {
      var r2 = F02.buy(g, t.getAttribute('data-f02buy')); toast(r2.msg); rerender(); setTimeout(inject, 60);
    } else if ((t = e.target.closest('[data-f02rate]'))) {
      F02.ensure(g).rate = Number(t.getAttribute('data-f02rate')) / 100;
      toast('公积金缴存比例已调整为' + t.getAttribute('data-f02rate') + '%（个人+单位同比例）');
      rerender(); setTimeout(inject, 60);
    } else if ((t = e.target.closest('[data-f02="divorce"]'))) {
      if (window.confirm('确认办理离婚并分割共同房产？房产归配偶，你支付净值一半折价补偿。')) {
        var rd = F02.divorce(g); toast(rd.msg); rerender(); setTimeout(inject, 60);
      }
    } else if ((t = e.target.closest('[data-f05],[data-f05refuse]'))) {
      var card0 = document.getElementById('f05Card');
      var cardTop0 = card0 ? card0.getBoundingClientRect().top : null;
      var scroll0 = window.scrollY || document.documentElement.scrollTop || 0;
      if (t.hasAttribute('data-f05refuse')) {
        t.disabled = true; var rr = F05.refuse(g, t.getAttribute('data-f05refuse')); toast(rr.msg); if (window.save) save();
      } else {
        var parts = t.getAttribute('data-f05').split(':');
        var r5 = F05.act(g, parts.slice(1).join(':'), parts[0]); toast(r5.msg);
      }
      rerender();
      var restoreTries = 0;
      var restoreTimer = setInterval(function () {
        inject();
        var card1 = document.getElementById('f05Card');
        if (card1 && cardTop0 != null) {
          var dy = card1.getBoundingClientRect().top - cardTop0;
          if (Math.abs(dy) > 1) window.scrollTo(0, (window.scrollY || 0) + dy);
        } else if (Math.abs((window.scrollY || 0) - scroll0) > 1) window.scrollTo(0, scroll0);
        if (++restoreTries >= 12) clearInterval(restoreTimer);
      }, 60);
    } else if ((t = e.target.closest('[data-famvisit],[data-famhelp]'))) {
      e.preventDefault(); e.stopPropagation();
      var p = g.player;
      var fpid2 = decodeURIComponent(t.getAttribute('data-famvisit') || t.getAttribute('data-famhelp') || '');
      var isVisit = t.hasAttribute('data-famvisit');
      p.familyKin = p.familyKin || {}; p.__famActMonth = p.__famActMonth || {};
      var actKey = fpid2 + ':' + (isVisit ? 'visit' : 'help');
      if (p.__famActMonth[actKey] === absM(g)) { toast('这个月已经' + (isVisit ? '探望' : '帮过') + '了，下个月再来'); return; }
      p.__famActMonth[actKey] = absM(g);
      var kinBefore = p.familyKin[fpid2] == null ? 75 : p.familyKin[fpid2];
      p.familyKin[fpid2] = Math.min(100, kinBefore + (isVisit ? 2 : 3));
      if (!isVisit && p.attrs) p.attrs.clean = Math.min(100, (p.attrs.clean || 60) + 0.5);
      news(g, isVisit ? '探望陪伴家人，聊聊近况与身体，亲情增进（不涉及职务事项）。'
        : '帮亲属办正当事：陪同就医/准备考试资料/处理家务手续，走正常程序、不打招呼，亲情增进、廉洁记录加分。');
      log(g, '亲情', isVisit ? 2 : 3, (isVisit ? '探望陪伴' : '帮忙正当事') + '（亲情' + kinBefore + '→' + p.familyKin[fpid2] + '）');
      toast((isVisit ? '探望完成' : '帮忙完成') + '：亲情+' + (isVisit ? 2 : 3));
      if (window.save) save();
      rerender(); setTimeout(inject, 60);
    } else if ((t = e.target.closest('[data-fam],[data-spouse],[data-relative]'))) {
      /* 旧违规安排入口改走F05三路径：跳人生页亲属名册 */
      e.preventDefault(); e.stopPropagation();
      toast('亲属人事请到「人生」页亲属名册办理：合规随调/公开推荐回避/私下打招呼，空缺+资格+你的级别高于目标岗位为前提');
      var lifeTab = document.querySelector('[data-maintab="life"]');
      if (lifeTab) lifeTab.click();
      setTimeout(inject, 120);
    }
  }, true);
  var _adv = window.__advanceWeek;
  if (_adv && !_adv.__logicWrapped) {
    var wrapped = function () {
      var r = _adv.apply(this, arguments);
      try { var g = G(); monthlyTick(g); leaderChangeCheck(g); } catch (e) {}
      setTimeout(inject, 80);
      return r;
    };
    wrapped.__logicWrapped = true;
    window.__advanceWeek = wrapped;
  }
  if(window.__registerDomTick)__registerDomTick('logic8Inject',inject);
  window.LOGIC8 = { audit: audit, eligibility: eligibility, log: log, tick: monthlyTick,
    ageOf: ageOf, retireAge: retireAge };
  window.F01 = F01; window.F02 = F02; window.F03 = F03; window.F05 = F05;
  window.F04 = { transform: f04Transform };

  /* ===== 任免大会: 弹窗上滑→红幕拉开露握手→决定逐行显现→阅按钮浮现 (场景自制SVG) ===== */
  function appointOrgan(c) {
    var t = String((c && c.toTitle) || ''), lv = (c && c.toLevel != null) ? c.toLevel
      : (G() && G().player ? G().player.level : 0);
    var pos = (G() && G().player && G().player.position) || {};
    if (/国家主席|中央军委主席/.test(t)) return '全国人民代表大会';
    if (/中共中央总书记/.test(t)) return '中共中央委员会';
    if (/全国人民代表大会常务委员会委员长|国务院总理/.test(t)) return '全国人民代表大会';
    if (/全国政协主席|中国人民政治协商会议全国委员会主席/.test(t)) return '中国人民政治协商会议全国委员会';
    if (/中央纪委书记|中央纪律检查委员会书记|中共中央政治局常委|中共中央政治局委员/.test(t)) return '中共中央委员会';
    if (lv >= 11) return '全国人民代表大会';
    if (/省委书记/.test(t)) return '中共中央决定';
    if (/省长/.test(t) && !/副省长/.test(t)) return '中共中央决定提名';
    if (/副省长/.test(t)) return '中共中央决定提名';
    if (/省委副书记|省委常委/.test(t)) return '中共中央批准';
    if (/市委书记/.test(t)) return '中共' + (pos.province || '省') + '委决定';
    if (/市长/.test(t) && !/副市长/.test(t)) return '中共' + (pos.province || '省') + '委决定提名';
    if (/副市长/.test(t)) return '中共' + (pos.city || '市') + '委决定提名';
    if (/区委书记|县委书记/.test(t)) return '中共' + (pos.city || '市') + '委决定';
    if (/(区长|县长)/.test(t) && !/(副区长|副县长)/.test(t)) return '中共' + (pos.city || '市') + '委决定提名';
    if (/副区长|副县长/.test(t)) return '中共' + (pos.county || '区县') + '委决定提名';
    if (lv >= 8) return '中共中央决定';
    if (lv >= 7) return '中共中央批准';
    if (lv >= 5) return '中共' + (pos.province || '省') + '委组织部决定';
    if (lv >= 3) return '中共' + (pos.city || '市') + '委组织部决定';
    if (lv >= 1) return '中共' + (pos.county || '区县') + '委组织部决定';
    return '中共' + (pos.county || '区县') + '委组织部录用决定';
  }
  window.__appointOrgan = appointOrgan;
  function meetScale(lv) {
    if (lv >= 7) return { name: '省大会堂', rows: 4, flags: 5, banner: '干部任免大会' };
    if (lv >= 5) return { name: '市会堂', rows: 3, flags: 3, banner: '干部任免大会' };
    if (lv >= 3) return { name: '县礼堂', rows: 2, flags: 2, banner: '干部任免大会' };
    return { name: '乡镇会议室', rows: 1, flags: 1, banner: '干部任免会议' };
  }
  function meetSceneSvg(lv, demote) {
    var sc = meetScale(lv);
    var red = demote ? '#8E4A42' : '#A62B20', dark = demote ? '#6E3A34' : '#7E1F16';
    function star(cx, cy, r, fill) {
      var pts = '';
      for (var i = 0; i < 10; i++) {
        var ang = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r;
        pts += (cx + rr * Math.cos(ang)).toFixed(1) + ',' + (cy + rr * Math.sin(ang)).toFixed(1) + ' ';
      }
      return '<polygon points="' + pts + '" fill="' + fill + '"/>';
    }
    /* 旗帜位置: 面向主席台,党旗在左、国旗在右,党徽居中上方;会场规模随级别 */
    var flags =
      '<rect x="64" y="42" width="4" height="104" fill="#7A5A2E"/><circle cx="66" cy="40" r="4" fill="#C9A227"/>' +
      '<path d="M68 44 Q97 50 126 47 L126 86 Q97 89 68 83 Z" fill="#C0271B"/>' +
      (window.ANIM_DOC ? ANIM_DOC.emblem(97, 66, 16) : '') +
      '<rect x="312" y="42" width="4" height="104" fill="#7A5A2E"/><circle cx="314" cy="40" r="4" fill="#C9A227"/>' +
      '<path d="M254 50 L312 44 L312 82 L254 88 Z" fill="#C0271B"/>' +
      star(272, 58, 9, '#E8C86A') + star(290, 50, 3.4, '#E8C86A') + star(296, 58, 3.4, '#E8C86A') +
      star(296, 68, 3.4, '#E8C86A') + star(290, 76, 3.4, '#E8C86A') +
      '<circle cx="190" cy="66" r="18" fill="#7E1F16" stroke="#E8C86A" stroke-width="2"/>' +
      (window.ANIM_DOC ? ANIM_DOC.emblem(190, 66, 14) : '');
    var aud = window.ANIM_DOC ? ANIM_DOC.audience(sc.rows, 178, 380) : '';
    function person(x, suit) {
      return window.ANIM_DOC ? ANIM_DOC.person(x, 148, 0.98, suit, {}) : '';
    }
    /* 主席台: 长桌+桌牌+话筒(鹅颈弯向发言人)+茶杯,纵深听众席 */
    var desk =
      '<rect x="52" y="146" width="276" height="10" fill="#7A4A2E"/>' +
      '<rect x="52" y="156" width="276" height="16" fill="#96603C"/>' +
      '<path d="M52 156 L328 156 L322 172 L58 172 Z" fill="#8A5636"/>' +
      '<path d="M84 158 L84 170 M140 158 L140 170 M240 158 L240 170 M296 158 L296 170" stroke="#7A4A2E" stroke-width="3" opacity=".6"/>' +
      '<rect x="176" y="137" width="28" height="10" rx="1" fill="#FFFEF7" stroke="#C9BFA9"/>' +
      '<path d="M180 141 L200 141 M180 144.5 L194 144.5" stroke="#C4BBA6" stroke-width="1.8"/>' +
      '<rect x="78" y="132" width="54" height="15" rx="2" fill="#FFFDF8" stroke="#C9BFA9"/>' +
      '<text x="105" y="143" text-anchor="middle" font-size="10" fill="#5A4A3A">主持人</text>' +
      '<rect x="248" y="132" width="54" height="15" rx="2" fill="#FFFDF8" stroke="#C9BFA9"/>' +
      '<text x="275" y="143" text-anchor="middle" font-size="10" fill="#5A4A3A">新任干部</text>' +
      '<path d="M138 146 Q136 128 146 120" stroke="#2B2B2B" stroke-width="2.5" fill="none"/>' +
      '<circle cx="148" cy="119" r="4" fill="#2B2B2B"/>' +
      '<path d="M242 146 Q244 128 234 120" stroke="#2B2B2B" stroke-width="2.5" fill="none"/>' +
      '<circle cx="232" cy="119" r="4" fill="#2B2B2B"/>' +
      '<rect x="62" y="136" width="10" height="11" rx="2" fill="#EDE6DA"/><rect x="308" y="136" width="10" height="11" rx="2" fill="#EDE6DA"/>';
    return '<svg viewBox="0 0 380 235" style="display:block;width:100%;height:auto" role="img" aria-label="' + sc.name + '任免大会会场">' +
      '<rect x="0" y="0" width="380" height="235" fill="#F0DFC9"/>' +
      '<rect x="26" y="16" width="328" height="134" fill="#7E2A20"/>' +
      '<path d="M48 16 Q58 83 48 150 M84 16 Q94 83 84 150 M296 16 Q306 83 296 150 M332 16 Q342 83 332 150" stroke="#5E1E16" stroke-width="9" fill="none" opacity=".45"/>' +
      '<rect x="26" y="16" width="328" height="29" fill="' + dark + '"/>' +
      '<text x="190" y="36" text-anchor="middle" font-size="15" letter-spacing="6" fill="#F7E8C9">' + sc.banner + '</text>' +
      flags + person(162, '#2E3440') + person(218, '#3D3A4A') + desk +
      '<path d="M174 116 Q182 124 190 125 Q198 124 206 116" stroke="#2E3440" stroke-width="7.5" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="190" cy="125" rx="7" ry="5" fill="#E8B98F"/>' +
      '<path d="M186 122 L194 128 M194 122 L186 128" stroke="#C98F66" stroke-width="1.6"/>' +
      aud +
      '<g class="meetCurtainL"><rect x="0" y="0" width="196" height="235" fill="' + red + '"/>' +
      '<path d="M26 0 Q38 118 26 235 M66 0 Q78 118 66 235 M106 0 Q118 118 106 235 M146 0 Q158 118 146 235 M184 0 Q192 118 184 235" stroke="' + dark + '" stroke-width="10" fill="none" opacity=".55"/>' +
      '<rect x="186" y="0" width="10" height="235" fill="#000" opacity=".18"/></g>' +
      '<g class="meetCurtainR"><rect x="184" y="0" width="196" height="235" fill="' + red + '"/>' +
      '<path d="M214 0 Q226 118 214 235 M254 0 Q266 118 254 235 M294 0 Q306 118 294 235 M334 0 Q346 118 334 235" stroke="' + dark + '" stroke-width="10" fill="none" opacity=".55"/>' +
      '<rect x="184" y="0" width="10" height="235" fill="#000" opacity=".18"/></g>' +
      '<rect x="0" y="0" width="380" height="12" fill="' + dark + '"/>' +
      '</svg>';
  }
  function meetScene(lv, demote) {
    if (!(window.ANIM_DOC && ANIM_DOC.photoScene)) return meetSceneSvg(lv, demote);
    ANIM_DOC.css();
    var sc = meetScale(lv);
    return ANIM_DOC.photoScene('appoint', { curtain: true, fx: demote ? 'desat' : null,
      caption: sc.name + ' · ' + sc.banner, alt: sc.name + '任免大会会场',
      fallback: meetSceneSvg(lv, demote),
      static: ANIM_DOC.motionOf(null) !== 'full' });
  }
  function appointCss() {
    if (document.getElementById('appointCss')) return;
     
    
    
  }
  function wrapCareer() {
    if (!window.CAREER || !CAREER.show || CAREER.__apptWrapped) return;
    CAREER.__apptWrapped = true;
    var orig = CAREER.show;
    CAREER.show = function (c) {
      c = c || {};
      /* P1FIX1227 队列化：已有任免动画在播时排队，不叠层 */
      if (document.getElementById('apptMeet') || window.__apptBusy) {
        (window.__apptQueue = window.__apptQueue || []).push(c); return;
      }
      window.__apptBusy = true;
      document.querySelectorAll('.personCardModal').forEach(function (m) { m.remove(); });
      try { c.organ = appointOrgan(c); } catch (e) {}
      var r = orig(c);
      try {
        appointCss();
        var old = document.getElementById('apptMeet'); if (old) old.remove();
        var g = G(), p = g.player;
        var LV = ['科员','副科级','正科级','副处级','正处级','副厅级','正厅级','副部级','正部级'];
        var lv = c.toLevel != null ? c.toLevel : (p.level || 0);
        var demote = c.fromLevel != null && c.toLevel != null && c.toLevel < c.fromLevel;
        var t = String(c.toTitle || '');
        var retainMode = c.mode === '继续担任';
        var lines = [];
        lines.push('经研究决定：');
        if (retainMode)
          lines.push((p.name || '') + '同志继续担任' + t + '职务' +
            (c.termNo ? '（第' + c.termNo + '届）' : '') +
            '；任现职时长累计不清零，在建项目与未结案件连续推进。');
        else if (c.fromTitle && /新录用|公开招考|新入职/.test(c.fromTitle))
          lines.push((p.name || '') + '同志系新录用人员（公开招考录用），经组织考察合格；');
        else if (c.fromTitle) lines.push('免去' + (p.name || '') + '同志' + c.fromTitle +
          (c.fromUnit ? '（' + c.fromUnit + '）' : '') + '职务；');
        if (retainMode) { /* 继续担任不重复任命行 */ }
        else if (/书记|常委|党组/.test(t))
          lines.push('任命' + (p.name || '') + '同志为' + t + '（党内职务，' + c.organ + '）；');
        else if (/省长|市长|区长|县长|州长|副省长|副市长|副区长|副县长|副州长|局长|厅长|主任/.test(t))
          lines.push('提名' + (p.name || '') + '同志为' + t + '（政府职务，' + c.organ + '）；');
        else
          lines.push('任命' + (p.name || '') + '同志为' + t +
            (c.toUnit ? '（' + c.toUnit + '）' : '') + '（' + c.organ + '）；');
        if (/省长|市长|区长|县长|州长/.test(t) && !/副/.test(t))
          lines.push('政府职务尚须经同级人民代表大会选举，选举结果另行通知；党内职务决定自宣布之日起生效。');
        else if (/副省长|副市长|副区长|副县长|副州长/.test(t))
          lines.push('政府职务尚须经同级人大常委会任命，任命决定另行通知。');
        lines.push('级别：' + (LV[lv] || '') +
          (c.fromLevel != null && c.fromLevel !== lv ? '（原' + (LV[c.fromLevel] || '') + '）' : '') +
          '。生效日期：' + g.year + '年' + g.month + '月' + (g.day || 1) + '日。');
        if (demote) lines.push('希望该同志正确对待组织决定，在新岗位上继续履职尽责。');
        var sc = meetScale(lv);
        var wrap = document.createElement('div'); wrap.id = 'apptMeet';
        var _motion = window.CAREER && CAREER.motion ? CAREER.motion() : 'full';
        if (_motion === 'off') wrap.className = 'skip';
        if (window.ANIM_DOC) ANIM_DOC.css();
        wrap.innerHTML = '<div class="meetCard" role="dialog" aria-label="任免大会">' +
          '<div style="display:flex;align-items:center;padding:12px 16px 8px">' +
          '<b style="font-size:20px;color:#2F2A33;letter-spacing:2px">' + (retainMode ? '继续担任决定宣读' : '任免大会') + '</b>' +
          '<span style="font-size:12.5px;color:#8A827B;margin-left:8px">' + sc.name + '</span>' +
          '<button id="meetClose" aria-label="关闭" style="margin-left:auto;width:40px;height:40px;border:0;' +
          'background:transparent;font-size:20px;color:#8A827B;cursor:pointer">×</button></div>' +
          '<div id="meetScene" title="点按跳过动画">' + meetScene(lv, demote) + '</div>' +
          '<div class="animPaper" style="margin:12px 14px 6px;border:1px solid #EDE6DA;border-radius:8px;padding:14px 16px 34px">' +
          '<div class="animRedHead">' + esc(String(c.organ || '党委组织部').replace(/决定.*$/, '')) + '文件</div>' +
          '<div class="animDocNo">组干任〔' + g.year + '〕' + (1 + Math.abs((p.name || '').split('').reduce(function (a, ch) { return a + ch.charCodeAt(0); }, 0)) % 160) + '号</div>' +
          '<div class="animRedRule"></div>' +
          '<div style="text-align:center;font-size:17px;letter-spacing:4px;color:#2F2A33;margin-bottom:8px">' + (retainMode ? '继续担任决定' : '任免决定') + '</div>' +
          lines.map(function (ln, i) {
            return '<div class="meetLine" style="animation-delay:' + (0.8 + i * 0.34 + Math.min(0.3, ln.length * 0.006)).toFixed(2) +
              's;font-size:15px;line-height:1.85;color:#2F2A33;word-break:break-word;text-indent:2em">' + esc(ln) + '</div>';
          }).join('') +
          '<div class="meetLine" style="animation-delay:' + (0.95 + lines.length * 0.34).toFixed(2) +
          's;text-align:right;font-size:15px;line-height:1.85;color:#2F2A33;margin-top:8px;padding-right:62px">' +
          esc(String(c.organ || '党委组织部').replace(/决定.*$/, '')) + '<br>' + g.year + '年' + g.month + '月' + (g.day || 1) + '日</div>' +
          (window.ANIM_DOC ? ANIM_DOC.seal(String(c.organ || '党委组织部').replace(/决定.*$/, '')) : '') +
          '</div>' +
          '<div class="meetFoot" style="display:flex;justify-content:flex-end;padding:8px 14px 12px">' +
          '<button id="meetRead" class="meetRead" style="animation-delay:' + (1.1 + lines.length * 0.34) +
          's;background:#B03A2E;color:#fff;border:0;border-radius:8px;padding:10px 22px;font-size:15px;cursor:pointer">阅（继续）</button></div>' +
          '</div>';
        document.body.appendChild(wrap);
        var _closed = false, _autoT = 0, _guard = 0;
        var close = function () {
          if (_closed) return; _closed = true;
          clearTimeout(_autoT); clearInterval(_guard);
          wrap.remove(); window.__apptBusy = false;
          var q = window.__apptQueue || [], nx = q.shift();
          if (nx) setTimeout(function () { CAREER.show(nx); }, 60);
        };
        /* P1FIX1227 播完自动关：动画时长+阅读宽限，封顶6.5秒；手动阅/X可提前 */
        var _dur = _motion === 'off' ? 2600
          : Math.min(6500, Math.round((1.5 + lines.length * 0.34) * 1000) + 1400);
        _autoT = setTimeout(close, _dur);
        wrap.dataset.autoCloseMs = _dur;
        /* 动画期间人物卡被程序打开则立即收起，绝不叠层 */
        _guard = setInterval(function () {
          document.querySelectorAll('.personCardModal').forEach(function (m) { m.remove(); });
        }, 200);
        wrap.querySelector('#meetClose').addEventListener('click', close);
        wrap.querySelector('#meetRead').addEventListener('click', close);
        wrap.querySelector('#meetScene').addEventListener('click', function () { wrap.classList.add('skip'); });
        /* 顶部身份栏同步新职务 */
        var full = window.formatPostName ? formatPostName(p) : '';
        var mp = document.querySelector('#btnMyPost .myPostTxt');
        if (mp && full && mp.textContent !== full && !(document.getElementById('btnMyPost') || {}).classList?.contains('visCapsule')) mp.textContent = full;
        var bar = document.getElementById('orgMeBar');
        if (bar) bar.__html = null;
      } catch (e) { if (!document.getElementById('apptMeet')) window.__apptBusy = false; }
      return r;
    };
  }
  if(window.__registerDomTick)__registerDomTick('wrapCareer',wrapCareer);

  /* ===== 领导好感唯一源 favorById[personId]: 沟通/汇报协作/必办/考核/事件同写 ===== */
  function favorWeekKey(g) {
    return (window.B26B27 && B26B27.weekOf) ? B26B27.weekOf(g)
      : (g.year || 2024) * 52 + Math.floor(((g.month || 1) - 1) * 4.345) + Math.ceil((g.day || 1) / 7);
  }
  function favorLabel(v) {
    if (v == null) return '—';
    if (v < 40) return '紧张';
    if (v < 65) return '正常';
    if (v < 80) return '融洽';
    return '融洽·表决倾向支持';
  }
  var FAVOR2 = {
    label: favorLabel,
    leader: function (g) {
      try {
        var pers = window.B26B27 ? B26B27.personnel(g) : null;
        if (pers && pers.direct && pers.direct.none) return null;
        if (pers && pers.direct && pers.direct.personId) return pers.direct;
      } catch (e) {}
      try {
        var list = window.FAVOR ? FAVOR.leaders(g) : [];
        if (list[0]) return { personId: list[0].personId, name: list[0].name, title: list[0].title };
      } catch (e) {}
      return null;
    },
    get: function (g, id) {
      g.favorById = g.favorById || {};
      if (id && g.favorById[id] == null) {
        var mod = Math.round((((g.player && g.player.perf) || 50) - 50) / 10);
        g.favorById[id] = Math.max(44, Math.min(58, 50 + mod));
      }
      return id ? g.favorById[id] : null;
    },
    weeklyGained: function (g, id) {
      var p = g.player, wk = favorWeekKey(g);
      if (!p.__favorWeek || p.__favorWeek.week !== wk) p.__favorWeek = { week: wk, gains: {} };
      return p.__favorWeek.gains[id] || 0;
    },
    add: function (g, id, delta, source, opts) {
      if (!id || !delta) return 0;
      opts = opts || {};
      var before = FAVOR2.get(g, id);
      var want = delta;
      if (delta > 0 && opts.cap !== false) {
        var gained = FAVOR2.weeklyGained(g, id);
        want = Math.max(0, Math.min(delta, 10 - gained)); /* 月推进好感上限+10/月 */
        if (want <= 0) {
          if (window.toast) toast('本月与该领导工作好感增益已达上限+10，下月再汇报协作');
          return 0;
        }
      }
      var after = Math.max(0, Math.min(100, Math.round((before + want) * 10) / 10));
      var actual = Math.round((after - before) * 10) / 10;
      if (!actual) return 0;
      g.favorById[id] = after;
      if (actual > 0 && opts.cap !== false) {
        var p = g.player, wk = favorWeekKey(g);
        if (!p.__favorWeek || p.__favorWeek.week !== wk) p.__favorWeek = { week: wk, gains: {} };
        p.__favorWeek.gains[id] = (p.__favorWeek.gains[id] || 0) + actual;
      }
      var who = opts.name || '';
      try { LOGIC8.log(g, '领导好感', actual, source + (who ? '（' + who + ' ' : '（') +
        before + '→' + after + '，' + favorLabel(after) + '）'); } catch (e) {}
      return actual;
    },
    addLeader: function (g, delta, source, opts) {
      var l = FAVOR2.leader(g);
      if (!l) return 0;
      opts = opts || {}; opts.name = l.name;
      return FAVOR2.add(g, l.personId, delta, source, opts);
    },
    cardHtml: function (g) {
      var l = FAVOR2.leader(g);
      if (!l) return '<div class="card" id="favorCard"><div class="ch"><span class="ic">领</span>' +
        '<h3>直接领导与汇报协作</h3></div><p class="sm dim" style="margin:0">无直接领导（本级最高），' +
        '考核由上级党委组织实施。</p></div>';
      var v = FAVOR2.get(g, l.personId);
      var gained = FAVOR2.weeklyGained(g, l.personId);
      var acts = [['survey','陪同调研走访',4],['report','汇报工作请教业务',3],
        ['material','帮领导写材料',3],['meeting','张罗会议',2],['errand','送达文件材料',1]];
      return '<div class="card" id="favorCard"><div class="ch"><span class="ic">领</span>' +
        '<h3>直接领导与汇报协作</h3><span class="tail">好感唯一源 · 四处同值</span></div>' +
        '<div style="font-size:15px">' + esc(l.name) + ' <span class="sm dim">' + esc(l.title || '') + '</span></div>' +
        '<div style="display:flex;align-items:center;gap:8px;margin:6px 0">' +
        '<div style="flex:1;height:8px;background:#EFE9F7;border-radius:99px;overflow:hidden">' +
        '<i style="display:block;height:100%;width:' + v + '%;background:' +
        (v < 40 ? '#C0392B' : v >= 65 ? '#3F7D5C' : '#6D5BD6') + '"></i></div>' +
        '<b style="font-size:17px">' + v + '</b><span class="sm">' + favorLabel(v) + '</span></div>' +
        '<p class="sm dim" style="margin:0 0 8px;line-height:1.7">阈值：&lt;40 紧张（商调可能被卡、考核优秀也可能明升暗降）；' +
        '40-64 正常；≥65 融洽（推荐评价加分）；≥80 常委表决倾向支持，但不跳任职程序、年限与空缺。' +
        '送礼请托好感+2~4（同人每月上限+4）但风险+20、线索明显增加。本月已增 +' + gained + '/+10（上限防刷）。</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px">' + acts.map(function (a) {
          var dis = (g.player.ap || 0) < 1 || gained >= 10;
          return '<button class="btn sm" data-favoract="' + a[0] + '" data-favorval="' + a[2] + '"' +
            (dis ? ' disabled title="' + ((g.player.ap || 0) < 1 ? '行动点不足，推进一月恢复' : '本月好感增益已达上限+10') + '"' : '') +
            ' style="min-height:44px">' + a[1] + '（1行动点·好感+' + a[2] + '）</button>';
        }).join('') + '</div></div>';
    }
  };
  window.FAVOR2 = FAVOR2;
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-favoract]');
    if (b) {
      e.preventDefault();
      var g = G(); if (!g || !g.player) return;
      if ((g.player.ap || 0) < 1) { if (window.toast) toast('行动点不足，推进一月恢复'); return; }
      var names = { survey: '陪同调研走访', report: '汇报工作请教业务', material: '帮领导写材料',
        meeting: '张罗会议', errand: '送达文件材料' };
      var l = FAVOR2.leader(g); if (!l) return;
      if (FAVOR2.weeklyGained(g, l.personId) >= 10) {
        if (window.toast) toast('本月与该领导工作好感增益已达上限+10'); return;
      }
      g.player.ap -= 1;
      var actual = FAVOR2.add(g, l.personId, Number(b.getAttribute('data-favorval')) || 1,
        '汇报协作·' + (names[b.getAttribute('data-favoract')] || '协作'), { name: l.name });
      if (window.__addNews) __addNews('汇报协作：' + (names[b.getAttribute('data-favoract')] || '') +
        '，' + l.name + '好感' + (actual > 0 ? '+' + actual : '本月已达上限') +
        '（现' + FAVOR2.get(g, l.personId) + '，' + favorLabel(FAVOR2.get(g, l.personId)) + '）');
      if (window.toast) toast('汇报协作完成：好感+' + actual);
      if (window.save) save();
      if (window.renderGame) renderGame();
      return;
    }
    /* 任务页沟通与联系(data-move): 选直接领导时写 favorById */
    var mv = e.target.closest && e.target.closest('[data-move]');
    if (mv) {
      var g2 = G(); if (!g2 || !g2.player) return;
      var sel = document.querySelector('[data-comm-target].primary');
      var ti = sel ? Number(sel.dataset.commTarget) : 0;
      var k = mv.getAttribute('data-move');
      if (ti !== 0 || (k !== 'report' && k !== 'ask')) return;
      var l2 = FAVOR2.leader(g2); if (!l2) return;
      var apBefore = g2.player.ap || 0;
      var commKey = l2.name + ':' + k;
      var repeat = !!(g2.player.commLog && g2.player.commLog[commKey] != null);
      setTimeout(function () {
        if ((g2.player.ap || 0) >= apBefore) return; /* 冷却/行动点不足未执行 */
        var base = repeat ? 1 : (k === 'report' ? 3 : 2);
        var actual = FAVOR2.add(g2, l2.personId, base,
          '沟通与联系·' + (k === 'report' ? '主动汇报' : '请示工作') + (repeat ? '（重复沟通递减）' : ''),
          { name: l2.name });
        window.__lastComm = (window.__lastComm || '') + ' 直接领导好感' +
          (actual > 0 ? '+' + actual : '本月已达上限+10') + '（现' + FAVOR2.get(g2, l2.personId) +
          '，' + favorLabel(FAVOR2.get(g2, l2.personId)) + '）。';
        var cr = document.getElementById('commResult');
        if (cr) cr.textContent = window.__lastComm;
        if (window.save) save();
      }, 60);
      return;
    }
    /* 人际沟通(data-commgo): 对象为领导时写 favorById */
    var cg = e.target.closest && e.target.closest('[data-commgo]');
    if (cg) {
      var g3 = G(); if (!g3 || !g3.player || !window.REL || !REL.commTargets) return;
      var sel3 = window.__commSel || { t: 0, a: 'report' };
      var targets = REL.commTargets(g3);
      var t3 = targets[sel3.t] || targets[0];
      if (!t3 || t3.type !== '领导') return;
      var l3 = FAVOR2.leader(g3);
      var id3 = (t3.person && t3.person.personId) || (l3 && l3.personId);
      if (!id3) return;
      var ap3 = g3.player.ap || 0;
      var r3 = REL.ensure ? REL.ensure(g3) : null;
      var rec3 = r3 && r3.comm ? r3.comm[t3.key + ':' + sel3.a] : null;
      var repeat3 = !!(rec3 && rec3.count >= 1);
      setTimeout(function () {
        if ((g3.player.ap || 0) >= ap3) return;
        var base3 = repeat3 ? 1 : (sel3.a === 'report' ? 3 : 2);
        var actual3 = FAVOR2.add(g3, id3, base3,
          '沟通与联系·' + (sel3.a === 'report' ? '主动汇报' : '请示工作') + (repeat3 ? '（重复沟通递减）' : ''),
          { name: t3.name });
        window.__lastComm2 = (window.__lastComm2 || '') + ' 领导好感' +
          (actual3 > 0 ? '+' + actual3 : '本月已达上限+10') + '（现' + FAVOR2.get(g3, id3) +
          '，' + favorLabel(FAVOR2.get(g3, id3)) + '）。';
        var cr2 = document.getElementById('commResult2');
        if (cr2) cr2.innerHTML = window.__lastComm2;
        if (window.save) save();
      }, 60);
    }
  }, true);
  /* 必办高质量办结+1(每月上限+2) / 逾期-3: 包裹 handleMust 与 mustEnsure 扫描 */
  function wrapFavorHooks() {
    if (window.REL && REL.handleMust && !REL.__favorWrapped) {
      REL.__favorWrapped = true;
      var origMust = REL.handleMust;
      REL.handleMust = function (id, way) {
        var g = G();
        var before = null;
        try {
          var m0 = REL.mustEnsure(g).filter(function (x) { return x.id === id; })[0];
          before = m0 ? m0.status : null;
        } catch (e) {}
        var r = origMust(id, way);
        try {
          var m1 = REL.mustEnsure(g).filter(function (x) { return x.id === id; })[0];
          if (before === 'pending' && m1 && m1.status === 'done' &&
              (way === 'self' || way === 'collective' || way === 'overtime')) {
            var p = g.player, wk = favorWeekKey(g);
            if (!p.__mustFavorWeek || p.__mustFavorWeek.week !== wk)
              p.__mustFavorWeek = { week: wk, gained: 0 };
            if (p.__mustFavorWeek.gained < 4) {
              var actual = FAVOR2.addLeader(g, 2, '本月必办按时高质量办结「' + m1.title + '」');
              if (actual > 0) p.__mustFavorWeek.gained += actual;
            }
          }
        } catch (e) {}
        return r;
      };
    }
    if (window.REL && REL.mustEnsure && !REL.__favorOverdueWrapped) {
      REL.__favorOverdueWrapped = true;
      var origEnsure = REL.mustEnsure;
      REL.mustEnsure = function (g) {
        var r = origEnsure(g);
        try {
          var rel = REL.ensure(g), p = g.player;
          p.__favorOverdueSeen = p.__favorOverdueSeen || [];
          (rel.mustHistory || []).forEach(function (m) {
            if (m.status === 'overdue' && p.__favorOverdueSeen.indexOf(m.id) < 0) {
              p.__favorOverdueSeen.push(m.id);
              FAVOR2.addLeader(g, -3, '本月必办逾期未办「' + m.title + '」', { cap: false });
            }
          });
          if (p.__favorOverdueSeen.length > 60)
            p.__favorOverdueSeen = p.__favorOverdueSeen.slice(-60);
        } catch (e) {}
        return r;
      };
    }
  }
  if(window.__registerDomTick)__registerDomTick('wrapFavorHooks',wrapFavorHooks);

  /* ===== 关系页重构: 直接领导大卡 + 分段页签(我的团队/班子与同级/家庭亲属/重要关系) =====
     F06交办督办数据地基: teamMeta[personId]={assigneeId,专长,能力,负荷/上限,状态,信任,潜力} 落存档 */
  function teamMetaOf(g, x) {
    var p = g.player;
    p.teamMeta = p.teamMeta || {};
    var id = x.personId || x.name;
    if (!p.teamMeta[id]) {
      var h = 0, s = String(id) + '|' + (g.seed || 1);
      for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
      var title = String(x.title || '') + String(x.dept || '');
      var spec = /办公室|综合|秘书|研究/.test(title) ? '文字综合'
        : /公安|执法|纪检|监委|司法|市场监管/.test(title) ? '执法检查'
        : /信访|民政|街道|乡镇|社区|人社/.test(title) ? '群众工作'
        : /组织|人事|宣传|统战|协调/.test(title) ? '协调联络' : '业务办理';
      var lv = x.levelNum != null ? x.levelNum : (x.lv || 0);
      var ability = 55 + (h % 38);
      p.teamMeta[id] = {
        assigneeId: id, specialty: spec, ability: ability,
        load: 0, loadCap: lv <= 1 ? 2 : lv === 2 ? 3 : lv === 3 ? 4 : 5,
        status: h % 100 < 77 ? '在岗' : h % 100 < 87 ? '出差' : h % 100 < 95 ? '休假' : '挂职',
        trust: (g.favorById && g.favorById[id] != null) ? g.favorById[id] : 50 + (h % 31),
        potential: ability >= 82 && (x.age || 40) <= 45 ? '高' : ability >= 68 ? '中' : '低'
      };
    }
    return p.teamMeta[id];
  }
  window.__teamMetaOf = teamMetaOf;
  function relTransform(g) {
    var rel = document.getElementById('relPage');
    if (!rel || document.getElementById('relTabs')) return;
    var head = rel.querySelector('.relHead');
    if (!head) return;
    /* 清理: 跑腿/送礼请托/升职平调免职按钮与更多操作折叠区(人事归组织架构走权限程序) */
    rel.querySelectorAll('.relMoreOps').forEach(function (el) { el.remove(); });
    rel.querySelectorAll('button').forEach(function (b) {
      if (/跑腿|送礼|提拔|平调|免职|处分建议|违规安排/.test(b.innerText || '')) b.remove();
    });
    /* 收集现有行: 按组标题归类 */
    var groups = { direct: [], sup: [], peer: [], down: [], family: [], love: [] };
    var cur = null;
    rel.querySelectorAll('.relSec').forEach(function (sec) {
      var secId = sec.getAttribute('data-relsec');
      var body = sec.querySelector('.relSecBody') || sec;
      if (secId === 'family') {
        body.querySelectorAll('.relRow').forEach(function (r) { groups.family.push(r); });
        return;
      }
      if (secId === 'love') {
        groups.love.push(body);
        return;
      }
      if (secId !== 'org') return;
      Array.prototype.forEach.call(body.children, function (el) {
        if (el.classList && el.classList.contains('relNote') &&
            /直接领导$|分管领导|同级同事|下属（/.test(el.innerText || '')) {
          cur = /^直接领导/.test(el.innerText) ? 'direct'
            : /分管领导/.test(el.innerText) ? 'sup'
            : /同级同事/.test(el.innerText) ? 'peer' : 'down';
          return;
        }
        if (el.classList && el.classList.contains('relRow') && cur) groups[cur].push(el);
      });
    });
    var rosterList = [];
    try { rosterList = window.RELMAP ? RELMAP.roster(g).list : []; } catch (e) {}
    function personOfRow(row) {
      var nm = row.querySelector('[data-fixperson]');
      var pid = nm ? decodeURIComponent(nm.getAttribute('data-fixperson') || '') : '';
      return rosterList.filter(function (x) { return x.personId === pid; })[0] || { personId: pid, name: '' };
    }
    /* 我的团队: 下属卡补专长/能力/负荷/状态/信任/潜力 + 交办事项(禁用写明原因) */
    groups.down.forEach(function (row) {
      var x = personOfRow(row), m = teamMetaOf(g, x);
      var meta = document.createElement('div');
      meta.className = 'teamMeta';
      meta.style.cssText = 'flex-basis:100%;font-size:12.5px;color:#5c5268;line-height:1.75;' +
        'background:#FAF7F0;border:1px solid #EDE6DA;border-radius:8px;padding:7px 10px';
      meta.innerHTML = '专长 <b>' + esc(m.specialty) + '</b> · 能力 ' + m.ability +
        ' · 当前负荷 在办' + m.load + '/上限' + m.loadCap + ' · 状态 ' + esc(m.status) +
        ' · 信任 ' + m.trust + ' · 培养潜力 ' + esc(m.potential) +
        ' <button class="btn sm" disabled title="交办督办系统下个版本开放" ' +
        'style="min-height:36px;margin-left:6px">交办事项（下个版本开放）</button>' +
        '<span class="sm dim">交办督办系统下个版本开放，专长/负荷数据已建档</span>';
      row.appendChild(meta);
    });
    /* 班子与同级: 常委表决倾向标注 */
    groups.sup.concat(groups.peer).forEach(function (row) {
      var x = personOfRow(row);
      var fav = (g.favorById && x.personId && g.favorById[x.personId] != null)
        ? g.favorById[x.personId] : x.favor;
      if ((x.levelNum || x.lv || 0) >= 5 && fav != null) {
        var note = document.createElement('div');
        note.style.cssText = 'flex-basis:100%;font-size:12.5px;color:#5c5268';
        note.textContent = '常委表决倾向：' + (fav >= 80 ? '倾向支持（好感' + fav + '，仍须空缺/年限/程序）'
          : fav >= 65 ? '基本支持（好感' + fav + '）' : fav >= 40 ? '看考察结果（好感' + fav + '）'
          : '倾向保留（好感' + fav + '）');
        row.appendChild(note);
      }
    });
    var isClerk = (g.player.level || 0) <= 1;
    var oldTies = (g.player.oldTies || []).slice(0, 12);
    var panels = {
      team: '<p class="relNote">只列组织架构真实汇报线下属，与组织架构同 personId；异动后随岗位原子更新。' +
        '交办督办（派活/督办/验收）下个版本开放，本版先建专长、负荷、信任与潜力数据。</p>' +
        (groups.down.length ? '' :
          '<div style="text-align:center;padding:26px 12px;color:#8A827B;line-height:1.9">' +
          (isClerk ? '科员暂无下属，晋升后组建团队可交办事项。'
            : '当前岗位暂无真实汇报线下属（以组织任命隶属为准，不凑数）。') + '</div>'),
      peer: '<p class="relNote">分管领导为次要影响、与直接领导分开标注；班子成员常委表决看好感与考察；' +
        '同单位同级同事协作可提升办件材料与会签效果。此页无指挥按钮，人事操作归组织架构并走权限程序判定。</p>',
      family: '<p class="relNote">亲情值不是工作好感；平时各有工作生活，只有求助事件触发时才出现人事请求，' +
        '公务员编制必须公开考试、不能直接安排。</p>',
      important: '<p class="relNote">旧直接领导、老同事、配偶与婚恋对象归档于此，标注现任/曾任，不混入现行汇报线。</p>' +
        (oldTies.length ? oldTies.map(function (t) {
          return '<div class="relRow"><div class="who"><span class="nm">' + esc(t.name || '') + '</span>' +
            '<span class="relTag">曾任/曾共事</span><div class="tt">' + esc(t.title || t.note || '') +
            '</div><div class="meta">' + esc(t.note || '原单位关系已归档，不决定现任考核') + '</div></div></div>';
        }).join('') : '<p class="relNote">暂无旧领导/老同事归档；异动后旧关系自动转入此处。</p>')
    };
    var wrap = document.createElement('div');
    wrap.id = 'relTabs';
    wrap.innerHTML =
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px">' +
      [['team', '我的团队'], ['peer', '班子与同级'], ['family', '家庭亲属'], ['important', '重要关系']]
        .map(function (t) {
          return '<button class="btn sm" data-reltab="' + t[0] + '" style="min-height:44px;flex:1">' + t[1] + '</button>';
        }).join('') + '</div>' +
      '<input id="relSearch" type="search" placeholder="按姓名/职务过滤" ' +
      'style="width:100%;min-height:44px;border:1px solid #E7E0D4;border-radius:10px;padding:8px 12px;' +
      'font-size:17px;background:#FFFDF8;box-sizing:border-box;margin-bottom:10px">' +
      ['team', 'peer', 'family', 'important'].map(function (k) {
        return '<div class="relPanel" data-relpanel="' + k + '">' + panels[k] + '</div>';
      }).join('') +
      '<p class="relNote" style="margin-top:10px">说明：直接领导影响升职、平调、降职与考核评价；' +
      '人事任免归组织架构并走空缺、资格、考察、公示程序，本页只看关系与协作，不设送礼、跑腿与直接任免按钮。</p>';
    /* 直接领导大卡(favorCard)置顶, 其次人事卡, 然后页签 */
    var favorCard = document.getElementById('favorCard');
    var persCard = document.getElementById('b27PersonnelCard');
    var anchor = persCard || favorCard || head;
    anchor.parentNode.insertBefore(wrap, anchor.nextSibling);
    function panel(k) { return wrap.querySelector('[data-relpanel="' + k + '"]'); }
    groups.down.forEach(function (r) { panel('team').appendChild(r); });
    groups.sup.forEach(function (r) { panel('peer').appendChild(r); });
    groups.peer.forEach(function (r) { panel('peer').appendChild(r); });
    groups.family.forEach(function (r) { panel('family').appendChild(r); });
    groups.love.forEach(function (el) { panel('important').appendChild(el); });
    /* 旧分段整组隐藏(行已迁入页签面板) */
    rel.querySelectorAll('.relSec').forEach(function (sec) { sec.style.display = 'none'; });
    function showTab(k) {
      window.__relTab = k;
      wrap.querySelectorAll('[data-relpanel]').forEach(function (pn) {
        pn.style.display = pn.getAttribute('data-relpanel') === k ? '' : 'none';
      });
      wrap.querySelectorAll('[data-reltab]').forEach(function (b) {
        var on = b.getAttribute('data-reltab') === k;
        b.style.background = on ? '#6D5BD6' : '#FFFDF8';
        b.style.color = on ? '#fff' : '#2F2A33';
        b.style.border = '1px solid ' + (on ? '#6D5BD6' : '#E7E0D4');
      });
    }
    wrap.querySelectorAll('[data-reltab]').forEach(function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-reltab')); });
    });
    var search = wrap.querySelector('#relSearch');
    search.addEventListener('input', function () {
      var q = search.value.trim();
      wrap.querySelectorAll('.relRow').forEach(function (r) {
        r.style.display = !q || r.innerText.indexOf(q) >= 0 ? '' : 'none';
      });
    });
    showTab(window.__relTab || 'team');
  }

  /* ===== 任免通知中心(事件文档) + 履历纪事(个人档案) 两层不重复 =====
     自己+直接领导/团队/班子/配偶任免即时生成正式通知; 岗位动态与任免通知分开,互不合并;
     履历只记本人, 每条点回通知原文; 他人问责降职对外中性文案。 */
  var NOTICES = (function () {
    function dateStr(g) { return g.year + '年' + g.month + '月' + (g.day || 1) + '日'; }
    function organOf(g, postName, lv) {
      try { if (window.__appointOrgan) return __appointOrgan({ toTitle: postName, toLevel: lv }); } catch (e) {}
      try { return B26B27.personnel(g).appointOrgan; } catch (e) { return '党委组织部'; }
    }
    function docNoOf(g, organ, lv) {
      var pos = g.player.position || {};
      var pre = '组发';
      if (/中央/.test(organ)) pre = '中组发';
      else if (lv >= 5) pre = String(pos.province || '省').replace(/省$/, '') + '组发';
      else if (lv >= 3) pre = String(pos.city || '市').replace(/市$/, '') + '组发';
      else pre = String(pos.county || pos.city || '区').replace(/[区县市]$/, '') + '组发';
      var seq = (g.apptNotices || []).length + 1;
      return pre + '〔' + g.year + '〕' + seq + '号';
    }
    function ensure(g) {
      g.apptNotices = g.apptNotices || [];
      if (!g.__noticeBackfilled) {
        g.__noticeBackfilled = 1;
        (g.careerLog || []).forEach(function (r) {
          var id = 'nt|bf|' + r.date + '|' + (r.to || '');
          if (g.apptNotices.some(function (n) { return n.id === id; })) return;
          g.apptNotices.push({ id: id, who: 'me', group: 'mine', personId: 'player',
            name: g.player.name, type: /降/.test(r.type || '') ? '降职调整'
              : /交流|平调|转任/.test(r.type || '') ? '平调交流' : '任命',
            fromPost: r.from || '—', toPost: r.to || '—',
            reason: /降/.test(r.type || '') ? '考核调整' : /交流|平调/.test(r.type || '') ? '交流轮岗' : '晋升',
            organ: r.organ || '党委组织部', docNo: docNoOf(g, r.organ || '', r.toLevel || 0),
            date: r.date || dateStr(g), effDate: r.date || dateStr(g), read: true,
            fromLevel: r.fromLevel, toLevel: r.toLevel });
        });
      }
      return g.apptNotices;
    }
    function add(g, n) {
      ensure(g);
      n.id = n.id || ('nt|' + g.year + '-' + g.month + '-' + (g.day || 1) + '|' +
        n.personId + '|' + n.toPost + '|' + g.apptNotices.length);
      if (g.apptNotices.some(function (x) { return x.id === n.id; })) return null;
      n.date = n.date || dateStr(g); n.effDate = n.effDate || n.date;
      n.organ = (n.organ || organOf(g, n.toPost, n.toLevel != null ? n.toLevel : g.player.level || 0))
        .replace(/决定提名$/, '（提名）').replace(/决定$/, '');
      n.docNo = n.docNo || docNoOf(g, n.organ, n.toLevel != null ? n.toLevel : g.player.level || 0);
      n.read = !!n.read;
      g.apptNotices.unshift(n);
      if (g.apptNotices.length > 120) g.apptNotices.length = 120;
      try { if (window.save) save(); } catch (e) {}
      return n;
    }
    function unread(g) { return ensure(g).filter(function (n) { return !n.read; }).length; }
    /* 未读角标合并: 任免通知未读 + 岗位动态未读, 只在任免通知入口显示 */
    function totalUnread(g) {
      return unread(g) + (window.VAC && VAC.unreadCount ? VAC.unreadCount(g) : 0);
    }
    function trackOf(g) {
      var p = g.player, pos = p.position || {};
      var pers = null, roster = [];
      try { pers = B26B27.personnel(g); } catch (e) {}
      try { roster = RELMAP.roster(g).list; } catch (e) {}
      var team = {};
      roster.filter(function (x) { return x.rel === 'down'; })
        .forEach(function (x) { team[x.personId] = x.name + '|' + x.title; });
      return {
        sig: [pos.province, pos.city, pos.county, pos.org, pos.sec, pos.title, p.level].join('|'),
        level: p.level || 0,
        postName: pers ? pers.postName : (pos.title || ''),
        leaderId: pers && pers.direct && !pers.direct.none ? pers.direct.personId : '',
        leaderName: pers && pers.direct ? pers.direct.name : '',
        leaderTitle: pers && pers.direct ? pers.direct.title : '',
        team: team,
        spousePost: p.spouse ? ((p.spouse.post || '') + '|' + (p.spouse.dept || '')) : ''
      };
    }
    function check(g) {
      if (!g || !g.player || !g.player.position) return;
      ensure(g);
      var cur = trackOf(g), old = g.__noticeTrack;
      if (!old) { g.__noticeTrack = cur; return; }
      var ownMoved = old.sig !== cur.sig;
      if (ownMoved) {
        var up = cur.level > old.level, down = cur.level < old.level;
        add(g, { who: 'me', group: 'mine', personId: 'player', name: g.player.name,
          type: down ? '降职调整' : up ? '任命' : '平调交流',
          fromPost: old.postName, toPost: cur.postName,
          reason: down ? ((g.player.sanctionUntil || 0) > 0 ? '问责处理' : '考核调整')
            : up ? '晋升' : '交流轮岗',
          fromLevel: old.level, toLevel: cur.level });
      } else {
        if (old.leaderId !== cur.leaderId && cur.leaderId) {
          add(g, { who: 'leader', group: 'peer', personId: cur.leaderId, name: cur.leaderName,
            type: '任命', fromPost: old.leaderName ? (old.leaderName + '任直接领导') : '直接领导空缺（主持工作）',
            toPost: cur.leaderTitle, reason: old.leaderId ? '交流轮岗' : '空缺补位',
            toLevel: g.player.level || 0 });
        }
        Object.keys(cur.team).forEach(function (id) {
          if (!old.team[id]) {
            var parts = cur.team[id].split('|');
            add(g, { who: 'team', group: 'team', personId: id, name: parts[0],
              type: '任命', fromPost: '—', toPost: parts[1], reason: '空缺补位',
              toLevel: Math.max(0, (g.player.level || 0) - 1) });
          } else if (old.team[id] !== cur.team[id]) {
            var np = cur.team[id].split('|'), op = old.team[id].split('|');
            add(g, { who: 'team', group: 'team', personId: id, name: np[0],
              type: '平调交流', fromPost: op[1], toPost: np[1], reason: '交流轮岗',
              toLevel: Math.max(0, (g.player.level || 0) - 1) });
          }
        });
        if (old.spousePost && cur.spousePost && old.spousePost !== cur.spousePost && g.player.spouse) {
          add(g, { who: 'spouse', group: 'peer', personId: g.player.spouse.personId || 'spouse',
            name: g.player.spouse.name, type: '平调交流',
            fromPost: old.spousePost.replace('|', ' '), toPost: cur.spousePost.replace('|', ' '),
            reason: '交流轮岗', toLevel: g.player.level || 0 });
        }
      }
      g.__noticeTrack = cur;
    }
    function bodyText(n) {
      if (n.body) return n.body;
      if (n.who !== 'me' && n.type === '降职调整')
        return '经研究决定调整' + n.name + '同志职务：免去其' + n.fromPost + '职务，任' + n.toPost + '。';
      return '经研究决定：' + (n.fromPost && n.fromPost !== '—' && !/新录用|公开招考/.test(n.fromPost)
        ? '免去' + n.name + '同志' + n.fromPost + '职务；' : '') +
        (n.type === '退休' ? n.name + '同志到龄退休，免去其职务。'
          : n.type === '主持工作' ? '由' + n.name + '同志主持' + n.toPost + '工作。'
          : '任命' + n.name + '同志为' + n.toPost + '。');
    }
    function cardHtml(n) {
      var muted = n.type === '降职调整';
      return '<div class="apptNoticeCard" data-noticeid="' + esc(n.id) + '" style="border:1px solid ' +
        (n.read ? '#E7E0D4' : '#6D5BD6') + ';border-left:4px solid ' + (muted ? '#8A827B' : '#B03A2E') +
        ';border-radius:12px;padding:12px 14px;margin-bottom:10px;background:#FFFDF8">' +
        '<div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center">' +
        '<b style="font-size:15px">' + esc(n.type) + '通知</b>' +
        (n.read ? '' : '<span class="tag" style="background:#6D5BD6;color:#fff">未读</span>') +
        '<span class="tag">' + esc(n.reason) + '</span>' +
        '<span class="sm dim" style="margin-left:auto">' + esc(n.docNo) + '</span></div>' +
        '<p class="sm" style="line-height:1.85;margin:8px 0 4px">' + esc(bodyText(n)) + '</p>' +
        '<p class="sm dim" style="line-height:1.75;margin:0">发文机关：' + esc(n.organ) +
        ' · 发布日期：' + esc(n.date) + ' · 生效日期：' + esc(n.effDate) +
        '<br>' + esc(n.fromPost || '—') + ' → <b>' + esc(n.toPost || '—') + '</b></p>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:9px">' +
        (n.personId && n.personId !== 'player' ? '<button class="btn sm" data-fixperson="' +
          encodeURIComponent(n.personId) + '" data-noticeperson="1" style="min-height:44px">人物卡</button>' : '') +
        '</div></div>';
    }
    function open(g, tab, highlightId) {
      ensure(g);
      var meet = document.getElementById('apptMeet'); if (meet) meet.remove();
      tab = tab || window.__noticeTab || 'mine';
      if (['mine', 'peer', 'team', 'vac'].indexOf(tab) < 0) tab = 'mine';
      window.__noticeTab = tab;
      var old = document.getElementById('apptNoticeModal');
      if (old) old.remove();
      var list = g.apptNotices.filter(function (n) { return n.group === tab; });
      var wrap = document.createElement('div');
      wrap.id = 'apptNoticeModal';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:9998;background:rgba(30,25,40,.45);' +
        'display:flex;align-items:flex-end;justify-content:center';
      wrap.innerHTML = '<div style="background:#F4F1EC;width:100%;max-width:520px;max-height:90vh;' +
        'overflow:auto;border-radius:18px 18px 0 0;padding:16px 16px 26px;box-sizing:border-box">' +
        '<div style="display:flex;align-items:center;gap:8px"><h3 style="margin:0;font-size:20px;flex:1">任免通知</h3>' +
        '<span class="sm dim">未读 ' + totalUnread(g) + '</span>' +
        '<button class="btn sm" data-noticeclose="1" aria-label="返回" style="min-width:44px;min-height:44px">×</button></div>' +
        '<p class="sm dim" style="line-height:1.7;margin:6px 0 10px">事件文档中心：本人、直接领导、团队与班子成员、配偶的任免即时成文；' +
        '履历纪事只记本人长期档案，两处不重复。他人职务调整对外只写「经研究决定调整职务」。</p>' +
        '<div class="noticeTabs" style="display:flex;gap:6px;flex-wrap:nowrap;margin-bottom:12px">' +
        [['mine', '我的任免'], ['peer', '班子动态'], ['team', '团队动态'], ['vac', '岗位动态']].map(function (t) {
          var c = t[0] === 'vac'
            ? (window.VAC && VAC.unreadCount ? VAC.unreadCount(g) : 0)
            : g.apptNotices.filter(function (n) { return !n.read && n.group === t[0]; }).length;
          return '<button class="btn sm noticeTab' + (tab === t[0] ? ' primary' : '') + '" data-noticetab="' + t[0] +
            '" aria-label="' + t[1] + (c ? '，未读' + c + '条' : '') + '">' +
            '<span class="noticeTabTx">' + t[1] + '</span>' +
            (c ? '<span class="noticeTabBadge" aria-hidden="true">' + (c > 99 ? '99+' : c) + '</span>' : '') +
            '</button>';
        }).join('') + '</div>' +
        (tab === 'vac'
          ? (window.VAC && VAC.sheetHtml ? VAC.sheetHtml(g)
             : '<p class="sm dim" style="text-align:center;padding:24px 0">岗位动态未加载。</p>')
          : list.length ? list.map(cardHtml).join('')
          : '<p class="sm dim" style="text-align:center;padding:24px 0">该页签暂无任免通知。升职、平调、降职、领导更换与团队补位发生时即时生成。</p>') +
        '</div>';
      document.body.appendChild(wrap);
      /* 岗位动态页签内筛选/收藏: 全局委托先改状态, 再重开本页签刷新内容 */
      wrap.addEventListener('click', function (e) {
        if (tab !== 'vac') return;
        if (e.target.closest('[data-vacfilter],[data-vacchron],[data-vacfav]'))
          setTimeout(function () { open(g, 'vac'); }, 0);
      });
      wrap.addEventListener('change', function (e) {
        if (tab !== 'vac') return;
        if (e.target.hasAttribute && (e.target.hasAttribute('data-vacchronscope')
            || e.target.hasAttribute('data-vacchrontype')))
          setTimeout(function () { open(g, 'vac'); }, 0);
      });
      wrap.addEventListener('keydown', function (e) {
        if (tab !== 'vac' || e.key !== 'Enter') return;
        if (e.target.hasAttribute && e.target.hasAttribute('data-vacchronkw'))
          setTimeout(function () { open(g, 'vac'); }, 0);
      });
      if (highlightId) {
        var el = wrap.querySelector('[data-noticeid="' + highlightId + '"]');
        if (el) { el.style.outline = '2px solid #6D5BD6'; el.scrollIntoView({ block: 'center' }); }
      }
      /* 打开即已读: 只清任免通知未读, 岗位动态未读独立保留 */
      setTimeout(function () {
        g.apptNotices.forEach(function (n) {
          if (n.group === tab) n.read = true;
        });
        if (window.save) save();
        updateEntry(g);
      }, 400);
    }
    function entryHtml(g) {
      return '任免通知';
    }
    function updateEntry(g) {
      document.querySelectorAll('[data-apptnotice-entry]').forEach(function (b) {
        var _tu = totalUnread(g);
        var _eh = entryHtml(g) + (_tu
          ? ' <span style="background:#C0392B;color:#fff;border-radius:999px;padding:0 7px;font-size:12.5px" aria-label="任免与岗位动态未读' + _tu + '条">' +
            _tu + '</span>' : '');
        if (b.innerHTML !== _eh) b.innerHTML = _eh;
      });
    }
    function injectEntry(g) {
      var col = document.getElementById('colMid');
      if (!col) return;
      var isOrg = !!document.getElementById('orgListWrap') ||
        document.body.classList.contains('orgImmersive');
      
      var exist = document.getElementById('apptNoticeEntry');
      if (!isOrg) { if (exist) exist.remove(); return; }
      if (exist) { var _cr=document.querySelector('.orgFilter .orgCrumbRow'); if (_cr && exist.parentNode!==_cr) { var _cb=_cr.querySelector('.orgCloseBtn'); if (_cb) _cr.insertBefore(exist,_cb); else _cr.appendChild(exist); } updateEntry(g); return; } 
      var btn = document.createElement('button');
      btn.id = 'apptNoticeEntry';
      btn.setAttribute('data-apptnotice-entry', '1');
      btn.className = 'btn sm';
      btn.style.cssText = 'min-height:40px;margin:0;width:auto;flex:none;background:#FFFDF8;' +
        'border:1px solid #E7E0D4;border-radius:10px;font-size:13.5px;padding:4px 10px';
      btn.innerHTML = entryHtml(g);
      
      var crumb = document.querySelector('.orgFilter .orgCrumbRow');
      var closeBtn = crumb ? crumb.querySelector('.orgCloseBtn') : null;
      if (crumb && closeBtn) crumb.insertBefore(btn, closeBtn);
      else if (crumb) crumb.appendChild(btn);
      else col.insertBefore(btn, col.firstChild);
      updateEntry(g);
    }
    /* 履历页: 本人任免条目点回通知原文 */
    function injectResume(g) {
      var col = document.getElementById('colMid');
      if (!col || document.getElementById('myNoticeResume')) return;
      if (!/履职纪事/.test(col.innerText || '')) return;
      var mine = ensure(g).filter(function (n) { return n.who === 'me'; });
      var div = document.createElement('div');
      div.id = 'myNoticeResume';
      div.className = 'card';
      div.innerHTML = '<div class="ch"><span class="ic">档</span><h3>本人履历 · 任免条目</h3>' +
        '<span class="tail">只记本人 · 点条目回通知原文</span></div>' +
        (mine.length ? mine.slice(0, 30).map(function (n) {
          return '<button class="btn sm" data-noticeopen="' + esc(n.id) + '" style="display:block;width:100%;' +
            'text-align:left;min-height:44px;margin-bottom:6px;white-space:normal;line-height:1.6">' +
            esc(n.date) + ' · ' + esc(n.type) + '：' + esc(n.fromPost) + ' → ' + esc(n.toPost) +
            ' <span class="dim">（' + esc(n.docNo) + '）</span></button>';
        }).join('') : '<p class="sm dim">暂无本人任免条目；下一次升职/平调/降职起自动记入并生成通知。</p>') +
        '<p class="sm dim" style="margin:6px 0 0">入党、考核、奖惩、婚育等重大事项记入本人档案；' +
        '他人任免不进本人履历，在任免通知中心查看，点他人进其人物卡看其履历。</p>';
      col.appendChild(div);
    }
    return { ensure: ensure, add: add, check: check, open: open, unread: unread, totalUnread: totalUnread,
      injectEntry: injectEntry, injectResume: injectResume, updateEntry: updateEntry,
      syncTrack: function (g) { try { g.__noticeTrack = trackOf(g); } catch (e) {} } };
  })();
  window.NOTICES = NOTICES;
  document.addEventListener('click', function (e) {
    var g = G(); if (!g || !g.player) return;
    var t;
    if ((t = e.target.closest('[data-apptnotice-entry]'))) { NOTICES.open(g, 'mine'); return; }
    if ((t = e.target.closest('[data-career-notice]'))) { NOTICES.open(g, 'mine'); return; }
    if ((t = e.target.closest('[data-noticeclose]'))) {
      var m = document.getElementById('apptNoticeModal'); if (m) m.remove(); return;
    }
    if ((t = e.target.closest('[data-noticetab]'))) {
      NOTICES.open(g, t.getAttribute('data-noticetab')); return;
    }
    if ((t = e.target.closest('[data-noticeopen]'))) {
      NOTICES.open(g, 'mine', t.getAttribute('data-noticeopen')); return;
    }
    if ((t = e.target.closest('[data-noticemeet]'))) {
      var n = (g.apptNotices || []).filter(function (x) {
        return x.id === t.getAttribute('data-noticemeet');
      })[0];
      var m2 = document.getElementById('apptNoticeModal'); if (m2) m2.remove();
      if (n && window.CAREER && CAREER.show)
        CAREER.show({ fromTitle: n.fromPost, toTitle: n.toPost,
          fromLevel: n.fromLevel != null ? n.fromLevel : Math.max(0, (n.toLevel || 1) - 1),
          toLevel: n.toLevel != null ? n.toLevel : g.player.level || 0,
          fromUnit: '', toUnit: '', organ: n.organ, score: null });
      return;
    }
    if ((t = e.target.closest('[data-noticeresume]'))) {
      var m3 = document.getElementById('apptNoticeModal'); if (m3) m3.remove();
      var more = document.querySelector('[data-maintab="more"]');
      if (more) more.click();
      setTimeout(function () {
        var els = Array.prototype.slice.call(document.querySelectorAll('button,a,div'));
        var el = els.filter(function (x) {
          return x.offsetParent !== null && /履职纪事|履历纪事/.test(x.innerText || '') &&
            (x.innerText || '').length < 24;
        })[0];
        if (el) el.click();
        else if (window.toast) toast('本人履历在「更多 → 履职纪事」');
      }, 700);
      return;
    }
    if (e.target.closest('[data-noticeperson]')) {
      var m4 = document.getElementById('apptNoticeModal'); if (m4) m4.remove();
      return;
    }
  }, true);

  /* ===== F03 问责处分体系: 组织处理/党纪处分/政务处分三轨分开 =====
     影响期按《中国共产党纪律处分条例》《中华人民共和国公职人员政务处分法》口径,
     游戏简化处标注: 党纪警告1年/严重警告1年半/撤销党内职务2年/留党察看1-2年/开除党籍5年内不得重新入党;
     政务警告6个月/记过12个月/记大过18个月/降级24个月/撤职24个月/开除。
     影响期内不得提拔职务、晋升职级; 当年考核不得评优。同一事故只取最高档合并执行。 */
  var SANCTION = (function () {
    var TRACKS = {
      org: ['提醒谈话', '批评教育', '责令检查', '诫勉', '停职检查', '调整职务', '责令辞职', '免职', '降职'],
      party: { '警告': 12, '严重警告': 18, '撤销党内职务': 24, '留党察看': 24, '开除党籍': 60 },
      gov: { '警告': 6, '记过': 12, '记大过': 18, '降级': 24, '撤职': 24, '开除': 0 }
    };
    function isMember(g) {
      return /中共党员/.test(g.player.politics || '') ||
        (g.player.party && g.player.party.stage === 'full');
    }
    function responsibility(g) {
      var t = String((g.player.position || {}).title || '');
      if (/书记|省长|市长|区长|县长|州长|局长|厅长|部长|所长|主任|主席/.test(t) && !/副/.test(t))
        return '主要领导责任';
      if (/副/.test(t)) return '重要领导责任';
      return '直接责任';
    }
    function demoteTitle(title, levels) {
      var t = String(title || '');
      var map = [
        ['省委常委、省委组织部部长', '省委组织部副部长'], ['省委书记', '省委副书记'],
        ['副省长', '省政府副秘书长'], ['省长', '副省长'],
        ['市委书记', '市委副书记'], ['副市长', '市政府副秘书长'], ['市长', '副市长'],
        ['区委书记', '区委副书记'], ['县委书记', '县委副书记'],
        ['副区长', '区政府办公室主任'], ['副县长', '县政府办公室主任'],
        ['区长', '副区长'], ['县长', '副县长'],
        ['副厅长', '处长'], ['厅长', '副厅长'],
        ['副局长', '科长'], ['局长', '副局长'],
        ['副部长', '处长'], ['部长', '副部长'],
        ['副所长', '民警'], ['所长', '副所长'],
        ['副处长', '科长'], ['处长', '副处长'],
        ['副科长', '科员'], ['科长', '副科长'],
        ['副主任', '科员'], ['主任', '副主任'],
        ['副书记', '科员'], ['书记', '副书记']
      ];
      for (var i = 0; i < levels; i++) {
        var hit = false;
        for (var j = 0; j < map.length; j++) {
          if (t.indexOf(map[j][0]) >= 0) {
            t = t.replace(map[j][0], map[j][1]); hit = true; break;
          }
        }
        if (!hit) t = '科员';
      }
      return t;
    }
    function decisionHtml(g, d) {
      var lines = d.lines || [];
      return '<div id="sanctionModal" style="position:fixed;inset:0;z-index:9999;' +
        'background:rgba(25,20,30,.62);display:flex;align-items:flex-end;justify-content:center">' +
        '<div style="background:#F7F3EC;width:100%;max-width:520px;max-height:calc(100dvh - 104px);overflow-y:auto;overflow-x:hidden;' +
        '-webkit-overflow-scrolling:touch;border-radius:18px 18px 0 0;padding:18px 18px calc(96px + env(safe-area-inset-bottom));box-sizing:border-box">' +
        '<div style="display:flex;align-items:center;gap:8px">' +
        '<b style="font-size:20px;letter-spacing:2px;flex:1">' +
        (d.double ? '处分决定 · 双开' : '处分决定宣读') + '</b>' +
        '<button class="btn sm" data-sanctionclose="1" aria-label="返回" ' +
        'style="min-width:44px;min-height:44px">×</button></div>' +
        '<p class="sm dim" style="line-height:1.75;margin:8px 0">流程：事故发生 → 上报与救援决策 → ' +
        '调查组成立 → 责任认定与申辩 → 处分决定宣读 → 任免通知与履历归档。</p>' +
        (window.ANIM_DOC && ANIM_DOC.photoScene
          ? '<div style="margin:8px 0 2px;border-radius:8px;overflow:hidden">'
            + ANIM_DOC.photoScene('investigate', { fx: d.double ? 'dark' : 'dim',
                caption: d.double ? '警示教育会场' : '处分决定宣读会场',
                alt: '处分决定宣读会场',
                static: ANIM_DOC.motionOf(g) !== 'full' }) + '</div>' : '') +
        (d.double ? '<div style="text-align:center;padding:10px 0 4px" aria-label="党徽与工作证收回意象">' +
          '<svg width="210" height="92" viewBox="0 0 210 92" role="img">' +
          '<circle cx="52" cy="42" r="30" fill="#B03A2E"/>' +
          '<circle cx="52" cy="42" r="30" fill="none" stroke="#8E2A20" stroke-width="2"/>' +
          (window.ANIM_DOC ? ANIM_DOC.emblem(52, 42, 21) : '') +
          '<line x1="28" y1="66" x2="76" y2="18" stroke="#5c5268" stroke-width="3"/>' +
          '<rect x="112" y="16" width="76" height="52" rx="6" fill="#FFFDF8" stroke="#8A827B"/>' +
          '<rect x="122" y="27" width="24" height="30" fill="#D8D2C8"/>' +
          '<line x1="154" y1="32" x2="180" y2="32" stroke="#8A827B" stroke-width="3"/>' +
          '<line x1="154" y1="43" x2="180" y2="43" stroke="#8A827B" stroke-width="3"/>' +
          '<line x1="112" y1="68" x2="188" y2="16" stroke="#5c5268" stroke-width="3"/></svg>' +
          '<p class="sm dim" style="margin:2px 0 0">党徽与工作证收回（原创意象绘制）</p></div>' : '') +
        '<div class="animPaper" style="border:1px solid #EDE6DA;border-radius:8px;padding:16px 16px 36px;margin-top:8px">' +
        '<div class="animRedHead">' + esc(d.organ || '纪检监察机关') + '文件</div>' +
        '<div class="animDocNo">' + esc(d.docNo || ('纪处〔' + g.year + '〕' + (1 + lines.length * 7) + '号')) + '</div>' +
        '<div class="animRedRule"></div>' +
        '<div style="text-align:center;font-size:17px;letter-spacing:4px;color:#2F2A33;margin-bottom:9px">处分决定</div>' +
        lines.map(function (ln, i) {
          return '<p class="sanctionLine" style="line-height:1.9;margin:0 0 7px;font-size:15px;text-indent:2em;' +
            'animation:sanctionIn .45s ease-out both;animation-delay:' + (0.3 + i * 0.38 + Math.min(0.3, ln.length * 0.006)).toFixed(2) + 's">' +
            esc(ln) + '</p>';
        }).join('') +
        '<p class="sanctionLine" style="text-align:right;line-height:1.85;margin:10px 0 0;font-size:15px;padding-right:62px;' +
        'animation:sanctionIn .45s ease-out both;animation-delay:' + (0.45 + lines.length * 0.38).toFixed(2) + 's">' +
        esc(d.organ || '纪检监察机关') + '<br>' + g.year + '年' + g.month + '月' + (g.day || 1) + '日</p>' +
        (window.ANIM_DOC ? ANIM_DOC.seal(d.organ || '纪检监察机关') : '') +
        '<style>@keyframes sanctionIn{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}' +
        'body.fxOff .sanctionLine{animation:none!important;opacity:1!important}' +
        '@media (prefers-reduced-motion:reduce){.sanctionLine{animation:none!important;opacity:1!important}}</style>' +
        '</div>' +
        (d.double ? '<div style="margin-top:12px;line-height:1.85" class="sm">' +
          '<b>仕途结局档案</b>：' + esc(d.ending || '') +
          '<br>存档不删除、卡密不受影响；可回看履历与全部任免通知，也可开新档重来。</div>' : '') +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:14px">' +
        '<button class="btn sm primary" data-sanctionnotice="1" style="min-height:44px;flex:1">查看任免通知</button>' +
        '<button class="btn sm" data-sanctionresume="1" style="min-height:44px;flex:1">回看履历</button>' +
        (d.double ? '<button class="btn sm" data-sanctionnewgame="1" style="min-height:44px;flex:1">保留档案，开新档</button>' : '') +
        '<button class="btn sm" data-sanctionclose="1" style="min-height:44px;flex:1">知道了</button>' +
        '</div></div></div>';
    }
    function show(g, d) {
      if (window.ANIM_DOC) ANIM_DOC.css();
      var meet = document.getElementById('apptMeet'); if (meet) meet.remove();
      var old = document.getElementById('sanctionModal');
      if (old) old.remove();
      var wrap = document.createElement('div');
      wrap.innerHTML = decisionHtml(g, d);
      document.body.appendChild(wrap.firstChild);
    }
    function apply(g, d) {
      var p = g.player;
      d.sourceId = d.sourceId || ('san|' + absM(g) + '|' + d.kind);
      p.sanctionHistory = p.sanctionHistory || [];
      if (p.sanctionHistory.some(function (x) { return x.sourceId === d.sourceId; }))
        return null; /* 同一事故不重复处分 */
      var fromPost = '';
      try { fromPost = B26B27.personnel(g).postName; } catch (e) {}
      var influence = d.influenceMonths || 0;
      var rec = { sourceId: d.sourceId, kind: d.kind, tracks: d.tracks || [],
        reason: d.reason || '', factors: d.factors || [], dateAbs: absM(g),
        date: g.year + '年' + g.month + '月' + (g.day || 1) + '日',
        influenceMonths: influence, untilAbs: influence ? absM(g) + influence : 0,
        double: !!d.double, fromPost: fromPost };
      p.sanctionHistory.unshift(rec);
      if (influence) {
        p.sanction = rec;
        p.sanctionUntil = Math.max(p.sanctionUntil || 0, rec.untilAbs);
        p.clueFreezeUntil = Math.max(p.clueFreezeUntil || 0, rec.untilAbs);
        p.sanctionYear = g.year;
      }
      if (d.favorDelta && window.FAVOR2)
        FAVOR2.addLeader(g, d.favorDelta, '处分决定「' + d.kind + '」组织评价', { cap: false });
      var toPost = fromPost;
      if (d.double) {
        p.doubleExpelled = true; p.ended = '双开';
        if (isMember(g)) { p.politics = '开除党籍'; if (p.party) p.party.stage = 'expelled'; }
        toPost = '开除党籍、开除公职';
        rec.ending = '因' + (d.reason || '严重违纪违法') + '被开除党籍、开除公职，仕途就此终止。' +
          '在任期间政绩 ' + Math.min(100,Math.round(p.perf || 0)) + ' 分、最高任至 ' + fromPost + '。';
        d.ending = rec.ending;
      } else if (d.demoteLevels && (p.level || 0) > 0) {
        var lv0 = p.level || 0;
        p.level = Math.max(0, lv0 - d.demoteLevels);
        var LVN = ['科员', '副科级', '正科级', '副处级', '正处级', '副厅级', '正厅级', '副部级', '正部级'];
        p.rank = LVN[p.level];
        if (p.position) {
          p.position.title = demoteTitle(p.position.title, d.demoteLevels);
          if (/科长|副科长|科员/.test(p.position.title) && !p.position.sec)
            p.position.sec = '综合';
          p.title = p.position.title;
        }
        p.tenure = 0; p.tenureInLevel = 0;
        p.postStartAbs = absM(g); p.postSinceAbs = absM(g);
        delete g.__regCache; delete g.__gwCache; delete g.__roster; delete g.__orgX2;
        try { toPost = B26B27.personnel(g).postName; } catch (e) { toPost = p.position.title; }
        rec.toPost = toPost; rec.fromLevel = lv0; rec.toLevel = p.level;
        /* 降级/撤职走B27人事重算与案件交接: 触发异动检查 */
        try { if (window.B26B27 && B26B27.tick) B26B27.tick(g); } catch (e) {}
      }
      rec.toPost = rec.toPost || toPost;
      var body = '经调查核实，' + p.name + '同志在' + (d.reason || '履职') + '中' +
        (d.factors && d.factors.length ? '（' + d.factors.join('；') + '）' : '') +
        '，负有' + (d.responsibility || responsibility(g)) + '。经研究决定，给予' + p.name +
        '同志' + d.kind + '处分' + (influence && !d.double ? '，处分影响期' + influence +
        '个月，影响期内不得提拔职务、晋升职级，当年年度考核不得确定为优秀等次' : '') + '。' +
        (d.double ? '开除党籍、开除公职，相关待遇按规定取消，涉嫌违法犯罪问题移送司法机关依法处理（游戏简化）。' : '');
      d.lines = [
        '调查组成立后，经谈话核实、调取记录、听取申辩，责任认定如下：',
        body,
        '本决定自宣布之日起生效。处分决定记入本人档案与履历纪事，并生成任免通知。' +
        '影响期口径按党纪/政务处分条例，游戏内作简化标注。'
      ];
      d.organ = d.organ || (isMember(g) || d.double ? '纪委监委' : '监察机关');
      if (window.NOTICES) {
        NOTICES.add(g, { who: 'me', group: 'mine', personId: 'player', name: p.name,
          type: '处分决定', reason: d.double ? '问责处理' : '考核调整',
          fromPost: fromPost, toPost: rec.toPost, body: body,
          organ: d.organ, toLevel: p.level || 0,
          fromLevel: rec.fromLevel != null ? rec.fromLevel : p.level || 0 });
        if (NOTICES.syncTrack) NOTICES.syncTrack(g);
      }
      news(g, '【处分决定】' + body);
      if (p.history) p.history.push(g.year + '年' + g.month + '月 处分决定：' + d.kind +
        (d.reason ? '（' + d.reason + '）' : '') +
        (influence && !d.double ? '，影响期' + influence + '个月' : ''));
      log(g, '处分', 0, d.kind + '：' + (d.reason || '') +
        (influence ? '，影响期' + influence + '个月' : ''));
      riskLog(g, '处分决定', d.kind + '（' + (d.reason || '') + '）');
      if (window.save) save();
      show(g, d);
      return rec;
    }
    function gradeEmergency(g, em) {
      var p = g.player, s = em.score;
      var severity = { fire: 3, flood: 3, safety: 3, traffic: 2, health: 1 }[em.type] || 2;
      var sevName = severity >= 3 ? '重大事故' : severity === 2 ? '较大事故' : '一般事故';
      var resp = responsibility(g);
      var member = isMember(g);
      var factors = ['事故等级：' + sevName + '（游戏按类型与处置后果综合认定）',
        '责任类型：' + resp,
        em.concealed ? '迟报瞒报，从重处理' : '主动按规定报告，从轻考虑'];
      var rectified = em.choices && em.choices[4] && em.choices[4].score >= 18;
      if (rectified) factors.push('善后全面排查同类隐患并公开整改，从轻考虑');
      if (p.sanction && p.sanction.untilAbs > absM(g))
        factors.push('处分影响期内再次发生事故，从重处理');
      var base = { reason: em.name + '处置问责', factors: factors, responsibility: resp,
        sourceId: 'emg|' + em.startedAbs + '|' + em.type };
      if (s >= 85 && !em.concealed) return null;
      if (s >= 60 && !em.concealed)
        return apply(g, Object.assign(base, { kind: '提醒谈话', tracks: ['组织处理·提醒谈话'],
          influenceMonths: 0, favorDelta: 0 }));
      if (s >= 35 && !em.concealed)
        return apply(g, Object.assign(base, { kind: '通报批评、责令检查',
          tracks: ['组织处理·通报批评', '组织处理·责令检查'], influenceMonths: 0,
          favorDelta: -2 }));
      if (s >= 0 && !em.concealed)
        return apply(g, Object.assign(base, {
          kind: member ? '党纪警告、政务警告' : '政务警告',
          tracks: member ? ['党纪处分·警告', '政务处分·警告'] : ['政务处分·警告'],
          influenceMonths: member ? 12 : 6, favorDelta: -5 }));
      if (s >= -34 && !em.concealed)
        return apply(g, Object.assign(base, {
          kind: member ? '党纪严重警告、政务记大过并降级' : '政务记大过并降级',
          tracks: member ? ['党纪处分·严重警告', '政务处分·记大过', '政务处分·降级']
            : ['政务处分·记大过', '政务处分·降级'],
          influenceMonths: 24, demoteLevels: 1, favorDelta: -10 }));
      if (em.concealed && severity >= 2 && resp !== '直接责任')
        return apply(g, Object.assign(base, { kind: '开除党籍、开除公职（双开）',
          tracks: ['党纪处分·开除党籍', '政务处分·开除'], influenceMonths: 60,
          double: true, favorDelta: 0 }));
      return apply(g, Object.assign(base, {
        kind: member ? '撤销党内职务、政务撤职' : '政务撤职',
        tracks: member ? ['党纪处分·撤销党内职务', '政务处分·撤职'] : ['政务处分·撤职'],
        influenceMonths: 24, demoteLevels: 2, favorDelta: -12 }));
    }
    function applyOther(g, o) {
      var body = '经查，' + o.name + '严重违纪违法。经研究决定，给予' + o.name +
        (o.double ? '开除党籍、开除公职处分，涉嫌违法犯罪问题移送司法机关依法处理。'
          : (o.kind || '警告') + '处分。') + '（公开通报口径）';
      if (window.NOTICES) NOTICES.add(g, { who: o.who || 'peer',
        group: o.group || 'peer', personId: o.personId, name: o.name,
        type: '处分决定', reason: '问责处理', fromPost: o.title || '—',
        toPost: o.double ? '开除党籍、开除公职' : (o.kind || '警告'),
        body: body, organ: o.organ || '纪委监委', docNo: o.docNo,
        toLevel: o.toLevel != null ? o.toLevel : g.player.level || 0 });
      news(g, '【公开通报】' + body + (o.docNo ? '（' + o.docNo + '）' : ''));
      if (o.anim !== false && window.VAC && VAC.queueNoticeAnim) {
        VAC.queueNoticeAnim(g, { kind: 'sanction', double: !!o.double, head: '处分决定',
          banner: '警示教育会议',
          lines: ['经查，' + (o.title || '') + o.name + '严重违纪违法。',
            '经研究决定，给予' + o.name + (o.double
              ? '开除党籍、开除公职处分。' : (o.kind || '警告') + '处分。')]
            .concat(o.double ? ['涉嫌违法犯罪问题移送司法机关依法处理。党徽、工作证予以收回。'] : []),
          organ: o.organ || '纪委监委', docNo: o.docNo || '',
          date: g.year + '年' + g.month + '月' + (g.day || 1) + '日' },
          !!o.important || (o.toLevel || 0) >= 6);
      }
      return body;
    }
    function tick(g) {
      var p = g.player;
      if (p.sanction && p.sanction.untilAbs && p.sanction.untilAbs <= absM(g) &&
          !p.sanction.expiredNoted) {
        p.sanction.expiredNoted = true;
        var kind = p.sanction.kind;
        p.sanction = null;
        if ((p.sanctionUntil || 0) <= absM(g)) p.sanctionUntil = 0;
        news(g, '处分影响期满：你所受「' + kind + '」处分影响期已满，自动解除；' +
          '此后提拔、晋升职级不再受该处分影响（处分记录仍保留在档案中）。');
        if (window.NOTICES) NOTICES.add(g, { who: 'me', group: 'mine', personId: 'player',
          name: p.name, type: '处分影响期满', reason: '考核调整',
          fromPost: kind, toPost: '影响期满解除',
          body: '经核定，' + p.name + '同志所受「' + kind + '」处分影响期已满，自即日起解除影响；' +
            '处分记录保留在个人档案中。',
          organ: '纪委监委', toLevel: p.level || 0 });
        if (window.save) save();
      }
    }
    function cardHtml(g) {
      var p = g.player;
      var hist = p.sanctionHistory || [];
      if (!p.sanction && !hist.length && !p.doubleExpelled) return '';
      var left = p.sanction ? Math.max(0, p.sanction.untilAbs - absM(g)) : 0;
      return '<div class="card" id="sanctionCard" style="border-color:#e0b8b2">' +
        '<div class="ch"><span class="ic" style="background:#a5463e;color:#fff">纪</span>' +
        '<h3>处分与影响期</h3><span class="tail">' +
        (p.doubleExpelled ? '双开 · 仕途终止' : p.sanction ? '影响期剩余' + left + '个月' : '无现行影响期') +
        '</span></div>' +
        (p.sanction ? '<p class="sm" style="line-height:1.8;margin:4px 0">现行处分：<b>' +
          esc(p.sanction.kind) + '</b>（' + esc((p.sanction.tracks || []).join(' + ')) + '）· ' +
          esc(p.sanction.date) + ' · 影响期' + p.sanction.influenceMonths + '个月，剩余' + left +
          '个月。影响期内不得提拔职务、晋升职级，当年考核不得评优；配偶亲属人事安排冻结；' +
          '公积金贷款资格以公积金中心与银行审核为准，处分情况可能影响审批（提示）。期满自动解除并通知。</p>' : '') +
        (hist.length ? '<p class="sm dim" style="line-height:1.8;margin:4px 0">处分档案：' +
          hist.slice(0, 6).map(function (h) {
            return esc(h.date) + ' ' + esc(h.kind);
          }).join('；') + '。三轨分开：组织处理 / 党纪处分（仅党员）/ 政务处分；' +
          '影响期按党纪、政务处分条例口径，游戏简化标注。</p>' : '') +
        '</div>';
    }
    function injectCard(g) {
      var col = document.getElementById('colMid');
      if (!col || document.getElementById('sanctionCard')) return;
      var html = cardHtml(g);
      if (!html) return;
      if (/岗位办件|本月必办|家庭净资产|住房公积金/.test(col.innerText || ''))
        col.insertAdjacentHTML('beforeend', html);
    }
    return { TRACKS: TRACKS, apply: apply, applyOther: applyOther,
      gradeEmergency: gradeEmergency, tick: tick, cardHtml: cardHtml,
      injectCard: injectCard, show: show, isMember: isMember };
  })();
  window.SANCTION = SANCTION;
  document.addEventListener('click', function (e) {
    var g = G(); if (!g || !g.player) return;
    if (e.target.closest('[data-sanctionclose]')) {
      var m = document.getElementById('sanctionModal'); if (m) m.remove(); return;
    }
    if (e.target.closest('[data-sanctionnotice]')) {
      var m2 = document.getElementById('sanctionModal'); if (m2) m2.remove();
      if (window.NOTICES) NOTICES.open(g, 'mine'); return;
    }
    if (e.target.closest('[data-sanctionresume]')) {
      var m3 = document.getElementById('sanctionModal'); if (m3) m3.remove();
      var more = document.querySelector('[data-maintab="more"]');
      if (more) more.click();
      setTimeout(function () {
        var els = Array.prototype.slice.call(document.querySelectorAll('button,a,div'));
        var el = els.filter(function (x) {
          return x.offsetParent !== null && /履职纪事/.test(x.innerText || '') &&
            (x.innerText || '').length < 24;
        })[0];
        if (el) el.click();
      }, 700);
      return;
    }
    if (e.target.closest('[data-sanctionnewgame]')) {
      var m4 = document.getElementById('sanctionModal'); if (m4) m4.remove();
      if (window.toast) toast('结局档案与任免通知已保留在本存档；返回存档页可开新档重来，卡密不受影响。');
      setTimeout(function () { location.reload(); }, 900);
    }
  });

})();


;
