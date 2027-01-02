
/* ============================================================
   仕途 · 岗位空缺 / 退休补位 / 组织任用 / 高级干部动态
   岗位与人物彻底分离：postId 岗位表（席位+部门负责人）为唯一口径，
   空缺先行、主持工作、组织程序按月推进、补位优先已有 NPC；
   玩家提拔目标必须是岗位表真实空缺（或已登记的增设职数出缺）；
   正厅及以上动态分级提醒 + 消息中心；全局履历纪事可筛选。
   已知简化：岗位表覆盖玩家所在省/市/县三级班子席位与部门负责人，
   科室副职以下普通岗位不逐个建 postId（考录选调补充口径在文案注明）；
   补位候选从已有 NPC 副职/同系统/下级正职中按规则选取；
   程序时长：酝酿约半月（重要岗更久），月推进合并步进。
   ============================================================ */
(function () {
  'use strict';
  if (window.VAC) return;
  var VAC = {};
  window.VAC = VAC;

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function hash(s) {
    var h = 2166136261; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }
  function absM(g) { return (g.year || 2024) * 12 + (g.month || 1); }
  function absW(g) { return absM(g) * 4 + Math.ceil((g.day || 1) / 7); }
  function dateStr(g) { return (g.year || 2024) + '年' + (g.month || 1) + '月'; }
  function dateFull(g) { return dateStr(g) + (g.day || 1) + '日'; }
  function lvName(n) { return window.REG ? REG.levelName(n) : ['科员','副科级','正科级','副处级','正处级','副厅级','正厅级','副部级','正部级'][Math.max(0, Math.min(8, n || 0))]; }
  function playerLvNum(g) { return window.REG ? REG.playerLevelNum((g.player && g.player.level) || 0) : 0; }
  function motion(g) {
    if (window.CAREER && CAREER.motion) return CAREER.motion();
    return (g.settings && g.settings.motion) || 'full';
  }
  function saveRender() {
    if (window.__render) window.__render();
    if (window.__saveSoon) __saveSoon(); else if (window.__save) window.__save();
  }
  function showModal(title, body, btns) {
    if (window.__modal) window.__modal(title, body, btns);
    else if (typeof window.modal === 'function') window.modal(title, body, btns);
  }
  function toastMsg(t) {
    if (typeof window.__toast === 'function') window.__toast(t);
    else if (typeof window.toast === 'function') window.toast(t);
  }
  function addNews(g, t) {
    g.news = g.news || [];
    g.news.unshift({ t: t, date: (g.year || '') + '/' + (g.month || '') + '/' + (g.day || 1) });
    if (g.news.length > 80) g.news.length = 80;
  }

  var KEY_CHIEFS = { sec: 1, govHead: 1, npcChair: 1, cppccChair: 1 };
  var VACANT_STATUS = { '空缺': 1, '空缺但有人主持工作': 1 };

  function organFor(post) {
    var scope = post.scope, title = post.title || '', org = post.org || '';
    var up = scope === 'province' ? '中央组织部（省委组织部办理）'
      : scope === 'city' ? '省委组织部（市委组织部办理）' : '市委组织部（县委组织部办理）';
    if (/人大/.test(org + title)) return (scope === 'province' ? '省' : scope === 'city' ? '市' : window.__countyWordOf(post.area)) + '人民代表大会 / 人大常委会';
    if (/政协/.test(org + title)) return (scope === 'province' ? '省' : scope === 'city' ? '市' : window.__countyWordOf(post.area)) + '政协常委会（协商）';
    if (/法院|检察院/.test(org + title)) return (scope === 'province' ? '省' : scope === 'city' ? '市' : window.__countyWordOf(post.area)) + '人大常委会（决定任命）';
    if (/政府|局长|厅长|副省长|副市长|副县长|副区长|省长|市长|县长|区长/.test(title) && post.kind === 'seat')
      return (scope === 'province' ? '省' : scope === 'city' ? '市' : window.__countyWordOf(post.area)) + '人大常委会（决定任命）';
    if (post.kind === 'dept') return window.__partyShortOf(post.area, scope) + '（组织部办理）';
    return up;
  }
  function stepsFor(post) {
    var t = (post.org || '') + (post.title || '');
    if (/人大/.test(t)) return ['组织形成人选方案', '民主推荐', '组织考察', '党委集体讨论', '人民代表大会选举 / 人大常委会任命', '正式任职交接'];
    if (/政协/.test(t)) return ['协商提名', '组织考察', '党委集体讨论', '政协常委会协商决定', '正式任职交接'];
    if (/法院|检察院/.test(t)) return ['组织形成人选方案', '民主推荐', '组织考察', '党委集体讨论', '人大常委会决定任命', '正式任职交接'];
    if (post.kind === 'seat' && /政府|省长|市长|县长|区长|副省长|副市长|副县长|副区长/.test(t))
      return ['组织形成人选方案', '民主推荐', '组织考察', '党委集体讨论', '人大常委会决定任命', '正式任职交接'];
    return ['组织形成人选方案', '民主推荐', '组织考察', '党委（党组）集体讨论', '任前公示', '正式任职交接'];
  }
  function qualFor(post) {
    var lv = post.levelNum;
    var base = '须具备' + lvName(Math.max(0, lv - 1)) + '以上任职经历、任现职年限与基层/岗位经历符合规定，'
      + '考核称职以上，廉洁无未结问题线索，符合任职回避与干部管理权限';
    if (/法院|检察院/.test(post.org + post.title)) base += '；须具备法律专业背景与相应法律职业资格';
    if (/纪委|监委/.test(post.org + post.title)) base += '；须熟悉纪检监察业务，无影响执纪的回避情形';
    if (/组织部/.test(post.org + post.title)) base += '；须熟悉干部人事政策，中共党员';
    return base + '。最终由组织按程序研究决定，收藏关注不产生任用资格。';
  }
  function retireAge(person, post) {
    /* 退休年龄按级别(游戏简化): 正部65/副部60/正厅60/副厅60/正处60;
       女性干部副处以上60、科级以下55; 男60。提前荣退必须写明健康/转任二线等原因,
       不再出现正部61岁、人大主任60岁默认荣退。 */
    if (!person) return 60;
    var lv = post ? (post.levelNum != null ? post.levelNum : 0) : 0;
    if (lv >= 8) return 65;
    if (person.sex === '女' && lv <= 2) return 55;
    return 60;
  }
  function snapOf(person) {
    if (!person) return null;
    return { personId: person.personId, name: person.name, sex: person.sex, age: person.age,
      edu: person.edu, major: person.major, title: person.title, level: person.level,
      levelNum: person.levelNum != null ? person.levelNum : person.lv, org: person.org,
      scope: person.scope, area: person.area, isPlayer: !!person.isPlayer };
  }

  /* ---------- 岗位表构建 / 迁移 ---------- */
  var building = false;
  VAC.ensure = function (g) {
    if (!g || !g.player || !g.player.position || !window.REG) return null;
    var pos = g.player.position;
    if (!pos.province) return null;
    g.vac = g.vac || { posts: {}, chronicle: [], msgs: [], favs: [], retired: {},
      personStatus: {}, seededAt: null, startAbs: absM(g) };
    var V = g.vac;
    V.posts = V.posts || {}; V.chronicle = V.chronicle || []; V.msgs = V.msgs || [];
    V.favs = V.favs || []; V.retired = V.retired || {}; V.personStatus = V.personStatus || {};
    if (!V.startAbs) V.startAbs = absM(g);
    if (building) return V;
    building = true;
    try {
      ['district', 'city', 'province'].forEach(function (scope) {
        var team;
        try { team = REG.team(g, scope); } catch (e) { return; }
        if (!team || !team.byKey) return;
        var area = team.area, path = team.path;
        Object.keys(team.byKey).forEach(function (key) {
          var person = team.byKey[key];
          if (!person || person.vacant) return;
          var postId = scope + '|' + path + '|' + key;
          var post = V.posts[postId];
          /* 兼任席岗位名用席位名,不用兼任者主职名(人大主任席不能叫省委书记) */
          var seatPrefix = scope === 'province' ? '省' : scope === 'city' ? '市'
            : (/区$/.test(area) ? '区' : '县');
          var titleOverride = key === 'npcChair' ? seatPrefix + '人大常委会主任'
            : key === 'cppccVice3' ? seatPrefix + '政协副主席' : '';
          if (post && titleOverride) post.title = titleOverride;
          if (!post) {
            post = V.posts[postId] = {
              postId: postId, scope: scope, area: area, path: path, key: key, kind: 'seat',
              org: person.org || '', title: titleOverride || person.title || key,
              spec: DIVADAPT.scopeLabel(scope, (window.G && G.player && G.player.position) || {}) + '机构 · ' + lvName(person.levelNum),
              levelNum: person.levelNum != null ? person.levelNum : (person.lv || 0),
              level: lvName(person.levelNum != null ? person.levelNum : person.lv),
              quota: 1, holderId: person.personId, holderName: person.name, holderSnap: snapOf(person),
              status: '在岗', vacReason: '', vacDate: '', qual: '', organ: '',
              hostId: '', hostName: '', hostTitle: '', duty: person.duty || person.supervise || '',
              former: [], stage: '', stageIdx: 0, fillAfterWeek: 0, retireWarnWeek: 0,
              /* 同一人已占本级另一席位（如兼任副职席位）标兼任，不算双主职 */
              concurrentSeat: Object.keys(V.posts).some(function (k) {
                var q = V.posts[k];
                return q.scope === scope && q.kind === 'seat' && q.holderId === person.personId;
              }),
            };
            post.qual = qualFor(post); post.organ = organFor(post);
            post.mainTemplate = person.mainPost || null;
            post.concTemplate = person.concurrentPosts || [];
          } else if (post.status === '在岗' && !post.holderId
                     && !String(person.personId).startsWith('vacant:')) {
            /* 外部系统（兼任/补位覆盖等）已换人：同步现任，不重复记纪事 */
            post.holderId = person.personId; post.holderName = person.name;
            post.holderSnap = snapOf(person); post.title = person.title || post.title;
            post.org = person.org || post.org;
          }
        });
        (team.cols || []).forEach(function (col) {
          (col.depts || []).forEach(function (d) {
            if (!d.head || d.head.vacant) return;
            var postId = scope + '|' + path + '|dept:' + d.name;
            if (V.posts[postId]) return;
            var lvNum = Math.max(0, (window.__fix2 ? __fix2.cadreL(scope, pos.province, pos.city, pos.county) : scope === 'province' ? 8 : scope === 'city' ? 6 : 4) - 2);
            var post = V.posts[postId] = {
              postId: postId, scope: scope, area: area, path: path, key: 'dept:' + d.name, kind: 'dept',
              org: d.head.org || d.name, title: d.head.deptTitle || (d.name + '负责人'),
              spec: DIVADAPT.scopeLabel(scope, (window.G && G.player && G.player.position) || {}) + '机构 · ' + lvName(lvNum),
              levelNum: lvNum, level: lvName(lvNum), quota: 1,
              holderId: d.head.personId, holderName: d.head.name, holderSnap: snapOf(d.head),
              status: '在岗', vacReason: '', vacDate: '', qual: '', organ: '',
              hostId: '', hostName: '', hostTitle: '',
              duty: '主持' + d.name + '全面工作', former: [], stage: '', stageIdx: 0,
              fillAfterWeek: 0, retireWarnWeek: 0,
              concurrentSeat: d.head.deptRole === '兼任',
            };
            post.qual = qualFor(post); post.organ = organFor(post);
            post.mainTemplate = d.head.mainPost || null;
            post.concTemplate = d.head.concurrentPosts || [];
          });
        });
      });
    } finally { building = false; }
    Object.keys(V.posts).forEach(function (k) {
      var p = V.posts[k];
      if (!p) return;
      if (p.quota == null) p.quota = 1;
      if (!p.scope || !p.path || !p.key) {
        const parts = String(p.postId || k).split('|');
        p.scope = p.scope || parts[0] || '';
        p.key = p.key || parts[parts.length - 1] || '';
        p.path = p.path || parts.slice(1, -1).join('|');
        p.area = p.area || parts[parts.length - 2] || '';
      }
      if (!p.status) p.status = '在岗';
      if (!p.holderName && p.holderSnap) p.holderName = p.holderSnap.name || '';
      /* LONGTASK1229 旧档丢名治愈: 从覆盖表找回姓名, 重建 holderSnap */
      if (p.holderId && p.holderId !== 'player' && !p.holderName && g.regOverrides) {
        var _ovk = Object.keys(g.regOverrides).filter(function (kk) {
          var o = g.regOverrides[kk]; return o && o.personId === p.holderId && o.name; })[0];
        if (_ovk) p.holderName = g.regOverrides[_ovk].name;
      }
      if (p.holderId && p.holderName && !p.holderSnap)
        p.holderSnap = { personId: p.holderId, name: p.holderName,
          level: p.level, levelNum: p.levelNum, title: p.title, org: p.org };
      if (p.levelNum == null && p.holderSnap) p.levelNum = p.holderSnap.levelNum;
      if (!p.title && p.holderSnap) p.title = p.holderSnap.title || '';
      if (!p.org && p.holderSnap) p.org = p.holderSnap.org || '';
      if (!p.level) p.level = lvName(p.levelNum);
      if (p.duty == null) p.duty = p.kind === 'dept' ? '主持本部门全面工作' : '';
      ['vacReason','vacDate','hostId','hostName','hostTitle','stage'].forEach(function (f) {
        if (p[f] == null) p[f] = ''; });
      ['stageIdx','fillAfterWeek','retireWarnWeek'].forEach(function (f) {
        if (p[f] == null) p[f] = 0; });
      if (!p.qual) { p.qual = qualFor(p); p.organ = organFor(p);
        p.spec = p.spec || (DIVADAPT.scopeLabel(p.scope, pos) + '机构 · ' + lvName(p.levelNum)); }
    });
    /* 部门负责人岗与班子席位岗同人: 组织/宣传/统战/政法/秘书长等以席位现任为准同步部门岗 */
    try {
      var _seatDept = { orgMin: /组织部$/, propMin: /宣传部$/, unitedMin: /统一战线工作部$|统战部$/,
        legalSec: /政法委员会$/, partyOffice: /党委办公室$|办公厅$/, govSecGen: /政府办公室$/,
        npcSecGen: /人大常委会办公室$/, cppccSecGen: /政协办公室$/,
        courtPres: /人民法院$/, procChief: /人民检察院$/, cdiSec: /纪委监委$/ };
      Object.keys(V.posts).forEach(function (k) {
        var dp = V.posts[k];
        if (!dp || dp.kind !== 'dept') return;
        Object.keys(_seatDept).forEach(function (sk) {
          if (!_seatDept[sk].test(dp.org || '') && !_seatDept[sk].test(dp.title || '')) return;
          var sp = V.posts[dp.scope + '|' + dp.path + '|' + sk];
          if (!sp) return;
          if (/空缺/.test(sp.status || '') && dp.status === '在岗') {
            dp.status = sp.status; dp.holderId = ''; dp.holderName = '';
            dp.hostId = sp.hostId || ''; dp.hostName = sp.hostName || '';
            dp.hostTitle = sp.hostTitle || ''; dp.vacDate = sp.vacDate || dp.vacDate;
            dp.concurrentSeat = true;
          } else if (sp.status === '在岗' && sp.holderId && dp.status === '在岗'
              && dp.holderId !== sp.holderId) {
            dp.holderId = sp.holderId; dp.holderName = sp.holderName;
            dp.holderSnap = sp.holderSnap; dp.concurrentSeat = true;
            dp.concTemplate = (sp.concTemplate || []).slice();
          }
        });
      });
    } catch (e) {}
    concMigrate(g, V);
    if (!V.seededAt) seedInitial(g, V);
    ensureVisibleVacancies(g, V);
    ensureDeptVacancies(g, V);
    VAC.syncPlayerVacancy(g);
    return V;
  };

  function postsOf(g, scope) {
    var V = g.vac; if (!V) return [];
    var pos = g.player.position || {};
    return Object.keys(V.posts).map(function (k) { return V.posts[k]; })
      .filter(function (p) {
        if (scope && p.scope !== scope) return false;
        /* 只展示玩家所在省/市/县当前路径的岗位（历史地区岗位保留在表中） */
        if (p.scope === 'province') return p.area === pos.province;
        if (p.scope === 'city') return p.area === pos.city;
        if (p.scope === 'district') return p.area === pos.county;
        return true;
      });
  }
  VAC.postsOf = postsOf;
  VAC.postById = function (g, postId) { return g.vac && g.vac.posts[postId]; };
  VAC.seatPost = function (g, scope, seat) {
    if (!g || !seat) return null;
    /* ACCEPTFIX-DEPTPOST 只查表: 空表才 ensure, 否则每查一岗全量重建+syncVac 指数爆炸 */
    if (!g.vac || !g.vac.posts || !Object.keys(g.vac.posts).length) VAC.ensure(g);
    var pos = g.player.position || {};
    var path = scope === 'province' ? pos.province
      : scope === 'city' ? pos.province + '|' + pos.city
      : pos.province + '|' + pos.city + '|' + pos.county;
    var post = g.vac && g.vac.posts[scope + '|' + path + '|' + (seat.seatKey || seat.postKey)];
    return post || null;
  };
  VAC.deptPost = function (g, scope, deptName) {
    if (!g || !deptName) return null;
    if (!g.vac || !g.vac.posts || !Object.keys(g.vac.posts).length) VAC.ensure(g);
    var pos = g.player.position || {};
    var path = scope === 'province' ? pos.province
      : scope === 'city' ? pos.province + '|' + pos.city
      : pos.province + '|' + pos.city + '|' + pos.county;
    return (g.vac && g.vac.posts[scope + '|' + path + '|dept:' + deptName]) || null;
  };
  /* FIX3I 空缺可见性保底：省市县每层领导首组（党委常委班子）确定性轮换
     保持1席空缺（书记/政府正职不空缺），部门负责人空缺率6%（5-8%区间），
     乡镇班子种子偶发1空缺。空缺产生岗位动态未读；补员队列填补后
     冷却6周再轮换出缺，不瞬间补满也不大面积空缺。 */
  var VIS_KEYS = ['exec','cdiSec','orgMin','propMin','unitedMin','legalSec','partyOffice','depGov1','depSec'];
  function vacateSeeded(g, post, reason, weeksAgo, delayWeeks, msg) {
    var formerName = post.holderName;
    var d = new Date(Date.UTC(g.year, (g.month || 1) - 1, (g.day || 1) - weeksAgo * 7));
    var vacDate = d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日';
    makeVacant(g, post, reason, { vacDate: vacDate, delayWeeks: delayWeeks });
    chronicle(g, {
      personName: formerName, personId: (post.former[0] || {}).personId || '',
      fromTitle: post.title, toTitle: /退休/.test(reason) ? '退休' : '调离原岗位',
      type: /退休/.test(reason) ? '退休' : '免职', post: post, reason: reason,
      proc: '按干部管理权限办理', vacated: true,
      text: vacDate + '，' + formerName + '不再担任' + post.area + post.title
        + '（' + reason + '）。岗位空缺'
        + (post.hostName ? '，暂由' + post.hostTitle + post.hostName + '主持工作' : '')
        + '，正式人选按组织程序研究。',
    });
    if (msg) pushMsg(g, post, 'vacancy', post.area + post.title + '岗位空缺',
      post.title + '空缺，正式配备按组织程序推进。');
  }
  function ensureVisibleVacancies(g, V) {
    var week = absW(g);
    V.fix3iVisWeek = V.fix3iVisWeek || {};
    ['province', 'city', 'district'].forEach(function (scope) {
      var posts = postsOf(g, scope);
      var has = posts.some(function (p) {
        return p.kind === 'seat' && VIS_KEYS.indexOf(p.key) >= 0 && VACANT_STATUS[p.status];
      });
      if (has) return;
      if (V.fix3iVisWeek[scope] != null && week - V.fix3iVisWeek[scope] < 6) return;
      var cands = posts.filter(function (p) {
        return p.kind === 'seat' && VIS_KEYS.indexOf(p.key) >= 0
          && p.status === '在岗' && p.holderId && p.holderId !== 'player';
      }).sort(function (a, b) {
        return hash((g.seed || 0) + '|visvac|' + scope + '|' + Math.floor(absM(g) / 3) + '|' + a.key)
             - hash((g.seed || 0) + '|visvac|' + scope + '|' + Math.floor(absM(g) / 3) + '|' + b.key);
      });
      if (!cands.length) return;
      var post = cands[0];
      var reasons = ['原任职干部调离交流', '换届调整出缺', '原任职干部退休', '机构改革职数调整后待配备'];
      vacateSeeded(g, post, reasons[hash((g.seed || 0) + scope + post.key) % reasons.length],
        3 + hash((g.seed || 0) + 'ago' + scope + post.key) % 8,
        12 + hash((g.seed || 0) + 'd' + scope + post.key) % 8, true);
      V.fix3iVisWeek[scope] = week;
    });
  }
  function ensureDeptVacancies(g, V) {
    var week = absW(g);
    V.fix3iDeptWeek = V.fix3iDeptWeek || {};
    V.fix3iDeptSeeded = V.fix3iDeptSeeded || {};
    var playerOrg = (g.player.position || {}).org || '';
    ['province', 'city', 'district'].forEach(function (scope) {
      var depts = postsOf(g, scope).filter(function (p) { return p.kind === 'dept'; });
      if (!depts.length) return;
      var target = Math.max(1, Math.round(depts.length * 0.06));
      var cur = depts.filter(function (p) { return VACANT_STATUS[p.status]; }).length;
      var firstSeed = !V.fix3iDeptSeeded[scope];
      if (cur >= target) { V.fix3iDeptSeeded[scope] = true; return; }
      if (!firstSeed && V.fix3iDeptWeek[scope] != null && week - V.fix3iDeptWeek[scope] < 4) return;
      var want = firstSeed ? (target - cur) : 1;
      var cands = depts.filter(function (p) {
        return p.status === '在岗' && p.holderId && p.holderId !== 'player'
          && !p.concurrentSeat && (!playerOrg || p.org.indexOf(playerOrg) < 0);
      }).sort(function (a, b) {
        return hash((g.seed || 0) + '|deptvac|' + a.postId) - hash((g.seed || 0) + '|deptvac|' + b.postId);
      });
      var made = 0;
      cands.forEach(function (post) {
        if (made >= want) return;
        vacateSeeded(g, post, made % 2 ? '原任职干部退休' : '原任职干部调离交流',
          2 + hash(post.postId + 'ago') % 6, 4 + hash(post.postId + 'd') % 5, made === 0 || scope === 'province' || (post.levelNum || 0) >= 6);
        made++;
      });
      /* 乡镇班子偶发1空缺（种子半数档） */
      if (scope === 'district' && firstSeed && hash((g.seed || 0) + '|townvac') % 2 === 0) {
        var town = depts.filter(function (p) {
          return /乡镇|街道/.test(p.key) && p.status === '在岗' && p.holderId !== 'player';
        }).sort(function (a, b) {
          return hash((g.seed || 0) + '|town|' + a.postId) - hash((g.seed || 0) + '|town|' + b.postId);
        })[0];
        if (town) vacateSeeded(g, town, '乡镇班子调整出缺', 3, 8, false);
      }
      if (made) { V.fix3iDeptWeek[scope] = week; V.fix3iDeptSeeded[scope] = true; }
    });
  }
  VAC.unreadCount = function (g) {
    return ((g.vac && g.vac.msgs) || []).filter(function (m) { return !m.read; }).length;
  };

  function pickHost(g, post, excludeId) {
    var all = postsOf(g, post.scope).filter(function (p) {
      return p.postId !== post.postId && p.status === '在岗' && p.holderId
        && p.holderId !== 'player' && p.holderId !== excludeId
        && p.kind === 'seat' && !KEY_CHIEFS[p.key];
    }).sort(function (a, b) { return b.levelNum - a.levelNum; });
    /* 同系统副职优先且不受级别差过滤: 人大主任(正部)空缺由人大副主任(副厅)主持是常态,
       不能因级别差跳过副主任去找副省长主持人大工作 */
    /* 系统判定先看席位 key: 兼任席 post.title 可能带主职名(书记),不能靠 title 猜系统 */
    /* 秘书长类空缺: 主持顺位由副秘书长/办公厅主任承担(syncVac按副职数据派), 此处先禁跨系统副职 */
    if (['partyOffice', 'govSecGen', 'npcSecGen', 'cppccSecGen'].includes(post.key)) {
      var depSecPost = all.filter(function (p) { return p.key === 'depSec'; })[0];
      return depSecPost || null;
    }
    var sys = post.key === 'npcChair' ? /人大/ : post.key === 'cppccChair' ? /政协/
      : post.key === 'cdiSec' ? /纪委|监委/ : post.key === 'courtPres' ? /法院/
      : post.key === 'procChief' ? /检察院/
      : /政协/.test(post.title) ? /政协/ : /人大/.test(post.title) ? /人大/
      : /纪委|监委/.test(post.title) ? /纪委|监委/ : /法院/.test(post.title) ? /法院/
      : /检察院/.test(post.title) ? /检察院/ : null;
    if (sys) {
      var same = all.filter(function (p) { return sys.test(p.title) && /副/.test(p.title); });
      if (same.length) return same[0];
    }
    var cands = all.filter(function (p) { return p.levelNum >= post.levelNum - 1; });
    var deps = cands.filter(function (p) { return /副/.test(p.title); });
    if (deps.length) cands = deps.concat(cands);
    return cands[0] || all[0] || null;
  }
  /* ---------- 兼任岗联动: 书记兼人大主任/统战部长兼政协副主席 ---------- */
  function concPairOf(post) {
    if (!post || !window.REG) return null;
    if ((post.key === 'sec' || post.key === 'npcChair')
        && REG.secNpcMode && REG.secNpcMode(post.scope, post.area) === 'concurrent')
      return { main: 'sec', conc: 'npcChair', kind: 'npc' };
    if ((post.key === 'unitedMin' || post.key === 'cppccVice3')
        && REG.unitedCppcc && REG.unitedCppcc(post.scope, post.area))
      return { main: 'unitedMin', conc: 'cppccVice3', kind: 'cppcc' };
    return null;
  }
  function siblingPost(g, post, key) {
    return postsOf(g, post.scope).filter(function (q) {
      return q.path === post.path && q.key === key;
    })[0] || null;
  }
  function setNpcPending(g, secPost) {
    var npc = siblingPost(g, secPost, 'npcChair');
    if (!npc) return null;
    npc.concurrentSeat = true;
    if (npc.holderId && secPost.holderId && npc.holderId === secPost.holderId) {
      npc.linkedPending = false; return npc;
    }
    if (!npc.holderId) {
      npc.linkedPending = true;
      if (npc.electionWeek == null || npc.electionWeek < absW(g) - 52) {
        npc.electionWeek = absW(g) + 6;
        npc.fillAfterWeek = npc.electionWeek;
      }
      npc.stage = '待人民代表大会选举：新任党委书记先任党委书记，经下一次人民代表大会选举后兼任人大常委会主任；选举前由人大常委会副主任主持工作';
      if (!npc.hostId || !/人大/.test(npc.hostTitle || '')
          || !/副主任/.test(npc.hostTitle || '')) {
        var host = pickHost(g, npc, '');
        if (host) { npc.hostId = host.holderId; npc.hostName = host.holderName;
          npc.hostTitle = host.title; npc.status = '空缺但有人主持工作'; }
      }
    }
    return npc;
  }
  function fillNpcBySec(g, npc, secPost) {
    if (!secPost || !secPost.holderId) return false;
    var snap = secPost.holderSnap || { personId: secPost.holderId, name: secPost.holderName };
    npc.holderId = secPost.holderId; npc.holderName = secPost.holderName;
    npc.holderSnap = Object.assign({}, snap, { title: npc.title, org: npc.org,
      level: npc.level, levelNum: npc.levelNum, scope: npc.scope, area: npc.area });
    npc.status = '在岗'; npc.stage = ''; npc.stageIdx = 0;
    npc.hostId = ''; npc.hostName = ''; npc.hostTitle = '';
    npc.vacReason = ''; npc.vacDate = ''; npc.linkedPending = false;
    npc.concurrentSeat = true;
    g.vac.personStatus[npc.holderId] = '在岗';
    if (npc.holderId === 'player') {
      var pc = g.player.concurrent = g.player.concurrent || [];
      if (!pc.some(function (c) { return /人大常委会主任/.test(c.title || ''); })) {
        pc.unshift({ title: npc.title, org: npc.org, area: npc.area, start: dateStr(g),
          end: '', organ: npc.area + '人民代表大会', preside: true, line: 'local',
          why: '党委书记经人民代表大会选举兼任人大常委会主任（选举前由副主任主持工作）' });
      }
    }
    chronicle(g, {
      personName: npc.holderName, personId: npc.holderId,
      fromTitle: secPost.title, toTitle: npc.title, type: '任命', post: npc,
      reason: '党委书记兼任人大常委会主任（补选）',
      proc: '党委书记到任→人民代表大会选举→当选人大常委会主任（选举前副主任主持工作）',
      vacated: false,
      text: dateStr(g) + '，经' + npc.area + '人民代表大会选举，' + npc.holderName
        + '当选' + npc.area + npc.title + '（' + secPost.title + '兼任，同一人双职务）。'
        + '选举前人大常委会工作由副主任主持。',
    });
    addNews(g, '人事任免：经' + npc.area + '人民代表大会选举，' + npc.holderName
      + '当选' + npc.area + npc.title + '，与' + secPost.title + '由同一人兼任。');
    pushMsg(g, npc, 'appoint', npc.area + npc.title + '补选完成',
      npc.holderName + '经人民代表大会选举当选' + npc.title
      + '（党委书记兼任，同一人双职务）；选举前由人大常委会副主任主持工作。');
    if (window.NOTICES) NOTICES.add(g, { who: npc.holderId === 'player' ? 'me' : 'peer',
      group: npc.holderId === 'player' ? 'mine' : 'peer', personId: npc.holderId,
      name: npc.holderName, type: '任命', reason: '空缺补位',
      fromPost: secPost.area + secPost.title, toPost: npc.area + npc.title,
      body: '经' + npc.area + '人民代表大会选举，' + npc.holderName + '当选'
        + npc.area + npc.title + '。新任党委书记先任党委书记、经选举后兼任人大常委会主任，'
        + '选举前由人大常委会副主任主持工作。',
      organ: npc.area + '人民代表大会', toLevel: npc.levelNum });
    delete g.__regCache; delete g.__orgX2; delete g.__gwCache; delete g.__gw;
    return true;
  }
  function fillConcByMain(g, mainPost, concKey, whyTxt) {
    var conc = siblingPost(g, mainPost, concKey);
    if (!conc || !mainPost.holderId) return null;
    if (conc.holderId && conc.holderId !== mainPost.holderId && conc.holderSnap) {
      conc.former = conc.former || [];
      conc.former.unshift({ name: conc.holderName, personId: conc.holderId,
        title: conc.title, until: dateStr(g), reason: whyTxt + '，原任转任交流，履历保留' });
      g.vac.personStatus[conc.holderId] = '交流待安排';
    }
    var snap = mainPost.holderSnap || { personId: mainPost.holderId, name: mainPost.holderName };
    conc.holderId = mainPost.holderId; conc.holderName = mainPost.holderName;
    conc.holderSnap = Object.assign({}, snap, { title: conc.title, org: conc.org,
      level: conc.level, levelNum: conc.levelNum, scope: conc.scope, area: conc.area });
    conc.status = '在岗'; conc.stage = ''; conc.hostId = ''; conc.hostName = '';
    conc.hostTitle = ''; conc.vacReason = ''; conc.vacDate = '';
    conc.concurrentSeat = true; conc.linkedPending = false;
    delete g.__regCache; delete g.__gwCache; delete g.__gw;
    return conc;
  }
  /* 旧档双人占兼任岗迁移合并: 以主职为准,原兼任岗任职者转交流并保留履历,不静默删除 */
  function concMigrate(g, V) {
    if (!window.REG || !REG.secNpcMode) return;
    V.concFix = V.concFix || {};
    postsOf(g).filter(function (p) { return p.key === 'sec'; }).forEach(function (sec) {
      if (REG.secNpcMode(sec.scope, sec.area) !== 'concurrent') return;
      var npc = siblingPost(g, sec, 'npcChair');
      if (!npc) return;
      npc.concurrentSeat = true;
      if (sec.holderId && npc.holderId && sec.holderId !== npc.holderId) {
        var old = npc.holderSnap || { name: npc.holderName, personId: npc.holderId };
        npc.former = npc.former || [];
        npc.former.unshift({ name: old.name, personId: old.personId, title: npc.title,
          until: dateStr(g),
          reason: '兼任口径校正：党委书记兼任人大常委会主任，原专职主任转任交流，履历保留' });
        if (old.personId) V.personStatus[old.personId] = '交流待安排';
        npc.holderId = sec.holderId; npc.holderName = sec.holderName;
        npc.holderSnap = Object.assign({}, sec.holderSnap || {}, { title: npc.title,
          org: npc.org, level: npc.level, levelNum: npc.levelNum,
          scope: npc.scope, area: npc.area });
        npc.status = '在岗'; npc.hostId = ''; npc.hostName = ''; npc.hostTitle = '';
        npc.vacReason = ''; npc.vacDate = ''; npc.linkedPending = false;
        if (g.regOverrides) delete g.regOverrides[npc.scope + '|' + npc.path + '|npcChair'];
        if (!V.concFix[npc.postId]) {
          V.concFix[npc.postId] = 1;
          chronicle(g, { personName: sec.holderName, personId: sec.holderId,
            fromTitle: sec.title, toTitle: npc.title, type: '任命', post: npc,
            reason: '兼任口径校正（旧档双人合并）',
            proc: '党委书记兼任人大常委会主任，同一人双职务',
            text: dateStr(g) + '，兼任口径校正：' + sec.area + sec.title + sec.holderName
              + '兼任' + npc.title + '（同一人双职务）；原专职主任' + old.name
              + '转任交流，履历保留，不再出现书记与人大主任两人分任。' });
        }
        delete g.__regCache; delete g.__gwCache; delete g.__gw;
      } else if (sec.holderId && !npc.holderId) {
        setNpcPending(g, sec);
      } else if (!sec.holderId && npc.holderId) {
        makeVacant(g, npc, '党委书记空缺联动：书记兼任人大常委会主任，两职同人同退',
          { noLink: true });
        npc.linkedPending = true;
        npc.stage = '党委书记空缺联动：新任书记经下一次人民代表大会选举后兼任人大常委会主任，选举前由人大常委会副主任主持工作';
      } else if (!sec.holderId && !npc.holderId) {
        npc.linkedPending = true;
        npc.stage = '党委书记空缺联动：新任书记经下一次人民代表大会选举后兼任人大常委会主任，选举前由人大常委会副主任主持工作';
        if (!npc.hostId) {
          var host = pickHost(g, npc, '');
          if (host) { npc.hostId = host.holderId; npc.hostName = host.holderName;
            npc.hostTitle = host.title; npc.status = '空缺但有人主持工作'; }
        }
      }
    });
    postsOf(g).filter(function (p) { return p.key === 'unitedMin'; }).forEach(function (um) {
      if (!REG.unitedCppcc || !REG.unitedCppcc(um.scope, um.area)) return;
      var vice = siblingPost(g, um, 'cppccVice3');
      if (!vice) return;
      vice.concurrentSeat = true;
      if (um.holderId && vice.holderId !== um.holderId)
        fillConcByMain(g, um, 'cppccVice3', '统战部部长兼任政协副主席口径校正');
    });
  }
  VAC.concMigrate = concMigrate;

  function makeVacant(g, post, reason, opts) {
    opts = opts || {};
    var V = g.vac;
    var former = post.holderSnap;
    if (former && former.personId !== 'player') {
      post.former = post.former || [];
      post.former.unshift({ name: former.name, personId: former.personId,
        title: post.title, until: dateStr(g), reason: reason });
      if (post.former.length > 6) post.former.length = 6;
      V.personStatus[former.personId] = /退休/.test(reason) ? '退休'
        : /免职|处分/.test(reason) ? '免职' : '免职';
      if (/退休/.test(reason)) V.retired[former.personId] = former;
    }
    post.holderId = ''; post.holderName = ''; post.holderSnap = null;
    post.vacReason = reason;
    post.vacDate = opts.vacDate || dateFull(g);
    post.stage = '组织形成人选方案'; post.stageIdx = 0;
    var delay = opts.delayWeeks != null ? opts.delayWeeks
      : 2 + (post.levelNum >= 6 ? 3 : post.levelNum >= 4 ? 1 : 0);
    post.fillAfterWeek = absW(g) + delay;
    var host = opts.noHost ? null : pickHost(g, post, former && former.personId);
    /* 原主持人已退休/调离的其它空缺岗：改派主持人，不留已离任者主持 */
    if (former && former.personId) {
      postsOf(g).forEach(function (q) {
        if (q.postId !== post.postId && VACANT_STATUS[q.status] && q.hostId === former.personId) {
          var nh = pickHost(g, q, former.personId);
          if (nh) { q.hostId = nh.holderId; q.hostName = nh.holderName; q.hostTitle = nh.title; }
          else { q.hostId = ''; q.hostName = ''; q.hostTitle = ''; q.status = '空缺'; }
        }
      });
    }
    if (host && opts.hosted !== false) {
      post.status = '空缺但有人主持工作';
      post.hostId = host.holderId; post.hostName = host.holderName; post.hostTitle = host.title;
    } else {
      post.status = '空缺'; post.hostId = ''; post.hostName = ''; post.hostTitle = '';
    }
    /* 兼任岗联动空缺: 主职/兼任任一离任,同一人另一职务同步空缺,不留第二人 */
    if (!opts.noLink && former && former.personId) {
      var pair = concPairOf(post);
      if (pair) {
        var otherKey = post.key === pair.main ? pair.conc : pair.main;
        var other = siblingPost(g, post, otherKey);
        if (other && other.holderId === former.personId) {
          makeVacant(g, other, reason + (pair.kind === 'npc'
            ? '（党委书记兼任人大常委会主任，两职同人同退，联动空缺）'
            : '（统战部部长兼任政协副主席，两职同人同退，联动空缺）'),
            { noLink: true, vacDate: opts.vacDate });
          if (pair.kind === 'npc') {
            other.linkedPending = true;
            other.stage = '党委书记兼任人大常委会主任联动空缺：新任书记经下一次人民代表大会选举后兼任主任，选举前由人大常委会副主任主持工作';
            chronicle(g, { personName: former.name, personId: former.personId,
              fromTitle: other.title, toTitle: '空缺（联动）', type: '免职', post: other,
              reason: '书记兼任人大主任，两职同人同退', proc: '联动空缺→副主任主持→新任书记选举补选',
              vacated: true,
              text: dateStr(g) + '，' + former.name + '不再担任' + other.area + other.title
                + '（与' + post.title + '由同一人兼任，两职同人同退）。人大常委会主任联动空缺'
                + (other.hostName ? '，暂由' + other.hostTitle + other.hostName + '主持工作' : '')
                + '；新任党委书记经下一次人民代表大会选举后兼任主任。' });
            if (other.levelNum >= 6) pushMsg(g, other, 'vacancy',
              other.area + other.title + '联动空缺',
              former.name + '离任，' + post.title + '与' + other.title
              + '由同一人兼任、两职同人同退。' + other.title + '空缺'
              + (other.hostName ? '，由' + other.hostTitle + other.hostName + '主持工作' : '')
              + '；新任书记经人民代表大会选举后兼任主任。');
          }
        }
      }
    }
    delete g.__regCache; delete g.__orgX2; delete g.__gwCache; delete g.__gw;
    return post;
  }

  function seedInitial(g, V) {
    V.seededAt = dateFull(g);
    var seed = g.seed || 0;
    var plan = [
      ['district', ['cppccVice3', 'unionChair', 'npcVice3', 'youthSec', 'womenChair', 'cdiMember2', 'cppccVice2', 'npcVice2'], 1],
      ['city', ['cppccVice3', 'unionChair', 'npcVice3', 'womenChair', 'cdiMember2', 'youthSec'], 2],
      ['province', ['cppccVice3', 'unionChair', 'womenChair', 'npcVice3'], 1],
    ];
    var reasons = ['原任职干部退休', '原任职干部调离交流', '换届调整出缺', '机构改革职数调整后待配备'];
    plan.forEach(function (row) {
      var scope = row[0], keys = row[1].slice(), want = row[2];
      keys.sort(function (a, b) {
        return hash(seed + '|seedvac|' + scope + '|' + a) - hash(seed + '|seedvac|' + scope + '|' + b);
      });
      var made = 0;
      keys.forEach(function (key) {
        if (made >= want) return;
        var post = postsOf(g, scope).filter(function (p) { return p.key === key; })[0];
        if (!post || post.holderId === 'player' || post.status !== '在岗') return;
        if (postsOf(g, scope).some(function (p) {
          return p.title === post.title && VACANT_STATUS[p.status];
        })) return; /* 同名副职不重复空缺，避免看起来像复制岗 */
        var reason = reasons[hash(seed + scope + key) % reasons.length];
        var weeksAgo = 2 + hash(seed + 'ago' + scope + key) % 6;
        var d = new Date(Date.UTC(g.year, (g.month || 1) - 1, (g.day || 1) - weeksAgo * 7));
        var vacDate = d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日';
        var formerName = post.holderName;
        makeVacant(g, post, reason, { vacDate: vacDate, delayWeeks: 8 + (hash(seed + 'd' + scope + key) % 7) });
        chronicle(g, {
          personName: formerName, personId: (post.former[0] || {}).personId || '',
          fromTitle: post.title, toTitle: /退休/.test(reason) ? '退休' : '调离原岗位',
          type: /退休/.test(reason) ? '退休' : '免职', post: post, reason: reason,
          proc: '按干部管理权限办理', vacated: true,
          text: vacDate + '，' + formerName + '不再担任' + post.area + post.title
            + (/退休/.test(reason) ? '，退休。' : '（' + reason + '）。')
            + post.title + '岗位空缺' + (post.hostName ? '，暂由' + post.hostTitle + post.hostName + '主持工作' : '')
            + '，正式人选按组织程序研究。',
        });
        if (post.levelNum >= 6) {
          pushMsg(g, post, 'vacancy', post.area + post.title + '岗位空缺',
            post.title + '因' + reason + '空缺（' + vacDate + '）'
            + (post.hostName ? '，暂由' + post.hostTitle + post.hostName + '主持工作' : '')
            + '。正式配备须经组织程序，不点击申请上任。', true);
        }
        made++;
      });
    });
    /* 区县再留一个正科级部门负责人空缺：玩家中长期可达目标（非本单位） */
    (function () {
      var playerOrg = (g.player.position || {}).org || '';
      var depts = postsOf(g, 'district').filter(function (p) {
        return p.kind === 'dept' && p.status === '在岗' && p.holderId !== 'player'
          && p.org.indexOf(playerOrg) < 0 && !p.concurrentSeat;
      }).sort(function (a, b) {
        return hash(seed + '|seeddept|' + a.postId) - hash(seed + '|seeddept|' + b.postId);
      });
      var post = depts[0];
      if (!post) return;
      var formerName = post.holderName;
      makeVacant(g, post, '原任职干部调离交流', { delayWeeks: 10 });
      chronicle(g, {
        personName: formerName, personId: (post.former[0] || {}).personId || '',
        fromTitle: post.title, toTitle: '调离原岗位', type: '免职', post: post,
        reason: '干部交流调离', proc: '按干部管理权限办理', vacated: true,
        text: post.vacDate + '，' + formerName + '不再担任' + post.area + post.title
          + '（交流调离）。岗位空缺'
          + (post.hostName ? '，暂由' + post.hostTitle + post.hostName + '主持工作' : '')
          + '，正式人选按组织程序研究。',
      });
    })();
    /* 保证玩家所在地区有即将退休目标：县/市各标一位临近退休干部（年龄口径修正到退休前1-2年） */
    ['district', 'city'].forEach(function (scope) {
      var list = postsOf(g, scope).filter(function (p) {
        return p.status === '在岗' && p.kind === 'seat' && p.holderSnap && p.holderId !== 'player'
          && !KEY_CHIEFS[p.key];
      });
      var soon = list.filter(function (p) {
        return retireAge(p.holderSnap, p) - effAge(g, p) <= 2;
      });
      if (!soon.length && list.length) {
        var target = list[hash(seed + 'soon' + scope) % list.length];
        var ra = retireAge(target.holderSnap, target);
        target.holderSnap.age = ra - 1;
        g.regOverrides = g.regOverrides || {};
        var ok = scope + '|' + target.path + '|' + target.key;
        g.regOverrides[ok] = Object.assign({}, g.regOverrides[ok] || {}, { age: ra - 1 });
        delete g.__regCache;
      }
    });
  }
  function effAge(g, post) {
    if (!post.holderSnap) return 0;
    var years = Math.floor((absM(g) - (g.vac.startAbs || absM(g))) / 12);
    return (post.holderSnap.age || 0) + Math.max(0, years);
  }
  VAC.effAge = effAge;
  VAC.retireAge = retireAge;

  /* ---------- 履历纪事 / 消息 ---------- */
  function chronicle(g, e) {
    var V = g.vac; if (!V) return;
    var post = e.post || {};
    V.chronicle.unshift({
      id: 'chr' + hash((g.seed || 0) + '|' + absW(g) + '|' + (e.personId || '') + '|' + (e.toTitle || '') + '|' + V.chronicle.length).toString(36),
      date: e.date || dateStr(g), absWeek: absW(g),
      personName: e.personName || '', personId: e.personId || '',
      fromTitle: e.fromTitle || '', toTitle: e.toTitle || '',
      type: e.type || '组织调整', organ: e.organ || post.organ || (window.__FIX3B ? __FIX3B.organFallback() : '中共地方党委组织部'),
      reason: e.reason || '', proc: e.proc || '', vacated: !!e.vacated,
      area: post.area || e.area || '', scope: post.scope || '', org: post.org || e.org || '',
      postId: post.postId || '', text: e.text || '',
    });
    if (V.chronicle.length > 500) V.chronicle.length = 500;
  }
  VAC.chronicle = chronicle;
  function pushMsg(g, post, kind, title, body, silentSeed) {
    var V = g.vac; if (!V) return null;
    /* 去重: 同一岗位同一空缺未补位前重复生成只保留首条（乌兰县宣传部长两条同文） */
    if (kind === 'vacancy' || kind === 'retire') {
      var dup = (V.msgs || []).filter(function (m) {
        return m.postId === post.postId && m.kind === kind && m.title === title;
      })[0];
      if (dup) return dup;
    }
    var pos = g.player.position || {};
    /* P1FIX1227 降频：科员(level0)只推本单位/本市/收藏；高级别才推本省 */
    var _lv0 = (g.player.level || 0) <= 0;
    var _local = post.area === pos.city || post.area === pos.county
      || (post.org && pos.org && (post.org.indexOf(pos.org) >= 0 || pos.org.indexOf(post.org) >= 0));
    var priority = (V.favs || []).indexOf(post.postId) >= 0
      || (_lv0 ? _local
        : post.levelNum >= 6 && (post.area === pos.province || post.area === pos.city
          || post.levelNum === playerLvNum(g) + 1));
    var msg = {
      id: 'msg' + hash((g.seed || 0) + '|' + absW(g) + '|' + post.postId + '|' + kind + '|' + V.msgs.length).toString(36),
      date: dateFull(g), absWeek: absW(g), kind: kind, title: title, body: body,
      levelNum: post.levelNum, postId: post.postId, area: post.area,
      priority: !!priority, read: false, shown: !!silentSeed,
    };
    V.msgs.unshift(msg);
    if (V.msgs.length > 200) V.msgs.length = 200;
    return msg;
  }

  /* ---------- 玩家提拔空缺同步 ---------- */
  VAC.syncPlayerVacancy = function (g) {
    if (!g || !g.player || !g.vac || g.promoFlow) return;
    var lv = g.player.level || 0;
    if (lv >= 9) return;
    var nextLvNum = playerLvNum(g) + 1;
    /* 已登记空缺被 NPC 补上：玩家未被选用，清除旧方案 */
    if (g.vacancy && g.vacancy.job && g.vacancy.job.postId) {
      var cur = g.vac.posts[g.vacancy.job.postId];
      if (cur && cur.status === '在岗' && cur.holderId !== 'player') {
        addNews(g, '组织方案调整：' + cur.area + cur.title + '已按程序配备' + cur.holderName
          + '，本次未选用你，继续在现岗位履职，等下一次空缺与组织研究。');
        g.vacancy = null;
      }
    }
    if (g.vacancy && g.vacancy.level === lv + 1) {
      /* 已有出缺事件但未登记岗位表：登记为增设/出缺岗位，目标可追溯 postId */
      if (!g.vacancy.job.postId) {
        var job = g.vacancy.job;
        var pos = g.player.position || {};
        var scope = window.REG ? REG.playerScope(g) : 'district';
        var area = scope === 'province' ? pos.province : scope === 'city' ? pos.city : pos.county;
        var path = scope === 'province' ? pos.province
          : scope === 'city' ? pos.province + '|' + pos.city
          : pos.province + '|' + pos.city + '|' + pos.county;
        var postId = scope + '|' + path + '|added:' + hash(job.unit + '|' + job.title).toString(36);
        if (!g.vac.posts[postId]) {
          var post = g.vac.posts[postId] = {
            postId: postId, scope: scope, area: area, path: path, key: 'added', kind: 'added',
            org: job.unit || area, title: job.title,
            spec: DIVADAPT.scopeLabel(scope, (window.G && G.player && G.player.position) || {}) + '机构 · ' + lvName(nextLvNum),
            levelNum: nextLvNum, level: lvName(nextLvNum), quota: 1,
            holderId: '', holderName: '', holderSnap: null,
            status: '空缺', vacReason: g.vacancy.reason || '组织架构出缺',
            vacDate: dateFull(g), qual: '', organ: '',
            hostId: '', hostName: '', hostTitle: '', duty: job.duty || '',
            former: [], stage: '组织形成人选方案', stageIdx: 0,
            fillAfterWeek: absW(g) + 26, retireWarnWeek: 0, concurrentSeat: false,
          };
          post.qual = qualFor(post); post.organ = organFor(post);
        }
        job.postId = postId;
      }
      return;
    }
    /* 优先真实空缺：下一职级、玩家所在地区、主持岗可正式配备 */
    var cands = postsOf(g).filter(function (p) {
      if (!(VACANT_STATUS[p.status] && p.levelNum === nextLvNum && p.kind !== 'added')) return false;
      /* 兼任席不作单独晋升目标: 人大主任由书记选举兼任/政协副主席由统战部长兼任 */
      if (p.key === 'npcChair' && window.REG && REG.secNpcMode
          && REG.secNpcMode(p.scope, p.area) === 'concurrent') return false;
      if (p.key === 'cppccVice3' && window.REG && REG.unitedCppcc
          && REG.unitedCppcc(p.scope, p.area)) return false;
      return true;
    }).sort(function (a, b) {
      var rank = { district: 0, city: 1, province: 2 };
      return (rank[a.scope] - rank[b.scope]) || String(a.vacDate).localeCompare(String(b.vacDate));
    });
    if (!cands.length) return;
    var post = cands[0];
    var compPool = postsOf(g, post.scope).filter(function (p) {
      return p.status === '在岗' && p.holderId && p.holderId !== 'player'
        && p.levelNum === nextLvNum - 1 && p.kind === 'seat';
    });
    var comp = compPool.length
      ? compPool[hash((g.seed || 0) + post.postId) % compPool.length].holderSnap
      : { name: '同批符合条件干部', age: 45 };
    g.vacancy = {
      level: lv + 1,
      job: { unit: post.org, title: post.title, postId: post.postId, level: lv + 1,
        province: (g.player.position || {}).province, city: (g.player.position || {}).city,
        county: (g.player.position || {}).county },
      competitor: { name: comp.name, score: 62 + hash(post.postId + 'comp') % 22 },
      reason: post.vacReason || '岗位空缺',
      atAbs: absM(g),
    };
  };

  /* ---------- 补位 ---------- */
  function chooseCandidate(g, post) {
    var pool = [];
    ['district', 'city', 'province'].forEach(function (scope) {
      postsOf(g, scope).forEach(function (p) {
        if (p.postId === post.postId || p.status !== '在岗' || !p.holderSnap) return;
        if (p.holderId === 'player' || p.concurrentSeat) return;
        if (p.levelNum < post.levelNum - 1 || p.levelNum > post.levelNum) return;
        if (KEY_CHIEFS[p.key] && !KEY_CHIEFS[post.key]) return;
        if (effAge(g, p) >= retireAge(p.holderSnap, p) - 1) return;
        var score = 0;
        if (p.holderId === post.hostId) score += 50;               /* 主持工作者优先正式配备 */
        if (p.scope === post.scope) score += 30;                   /* 本地区 */
        else if (Math.abs(['district','city','province'].indexOf(p.scope)
          - ['district','city','province'].indexOf(post.scope)) === 1) score += 12; /* 上下级交流 */
        if (p.levelNum === post.levelNum) score += 18;             /* 平级交流 */
        if (/副/.test(p.title)) score += 15;                       /* 副职提任 */
        if (p.kind === 'dept') score += 6;
        score += hash((g.seed || 0) + '|' + post.postId + '|' + p.holderId + '|' + absW(g)) % 17;
        pool.push({ post: p, score: score });
      });
    });
    pool.sort(function (a, b) { return b.score - a.score; });
    return pool[0] || null;
  }
  function fillPost(g, post) {
    /* 兼任席不单独选人: 人大主任只能由书记选举兼任,政协副主席由统战部长兼任 */
    var pair0 = concPairOf(post);
    if (pair0 && post.key === pair0.conc) {
      var mainPost0 = siblingPost(g, post, pair0.main);
      if (pair0.kind === 'npc') {
        if (mainPost0 && mainPost0.holderId) return fillNpcBySec(g, post, mainPost0);
        post.linkedPending = true;
        post.stage = '党委书记空缺：新任书记经下一次人民代表大会选举后兼任人大常委会主任，选举前由人大常委会副主任主持工作';
        return false;
      }
      if (mainPost0 && mainPost0.holderId)
        return !!fillConcByMain(g, mainPost0, 'cppccVice3', '统战部部长兼任政协副主席');
      post.stage = '统战部部长空缺：政协副主席由新任统战部部长兼任（协商程序）';
      return false;
    }
    var pick = chooseCandidate(g, post);
    if (!pick) {
      post.stage = '暂无人选，继续空缺（组织继续酝酿）';
      post.fillAfterWeek = absW(g) + 4; post.stageIdx = 0;
      return false;
    }
    var fromPost = pick.post;
    var cand = fromPost.holderSnap;
    var cross = fromPost.area !== post.area;
    var type = fromPost.levelNum < post.levelNum ? '提拔' : (cross ? '平级交流' : '转任');
    var steps = stepsFor(post);
    /* 先登记新任，再让原岗位进空缺队列（不连锁同帧补满） */
    post.holderId = cand.personId; post.holderName = cand.name;
    post.holderSnap = Object.assign({}, cand, { title: post.title, org: post.org,
      level: post.level, levelNum: post.levelNum, scope: post.scope, area: post.area });
    post.status = '在岗'; post.stage = ''; post.stageIdx = 0;
    post.hostId = ''; post.hostName = ''; post.hostTitle = '';
    post.vacReason = ''; post.vacDate = '';
    g.vac.personStatus[cand.personId] = '在岗';
    g.regOverrides = g.regOverrides || {};
    if (post.kind === 'seat') {
      g.regOverrides[post.scope + '|' + post.path + '|' + post.key] = {
        personId: cand.personId, name: cand.name, age: effAge(g, fromPost), sex: cand.sex,
        edu: cand.edu, major: cand.major, title: post.title, level: post.level,
        levelNum: post.levelNum, lv: post.levelNum, org: post.org,
        mainPost: post.mainTemplate
          ? Object.assign({}, post.mainTemplate, { start: dateStr(g) })
          : { title: post.title, org: post.org, area: post.area, start: dateStr(g),
              end: '', organ: post.organ, preside: !/副/.test(post.title) },
        concurrentPosts: (post.concTemplate || []).slice(),
      };
    } else if (post.kind === 'dept') {
      g.regOverrides[post.scope + '|' + post.path + '|' + post.key] = {
        personId: cand.personId, name: cand.name, age: effAge(g, fromPost), sex: cand.sex,
        edu: cand.edu, major: cand.major, title: post.title, level: post.level,
        levelNum: post.levelNum, lv: post.levelNum, org: post.org,
        mainPost: { title: post.title, org: post.org, area: post.area, start: dateStr(g),
          end: '', organ: post.organ, preside: true },
        concurrentPosts: (post.concTemplate || []).slice(),
      };
    }
    chronicle(g, {
      personName: cand.name, personId: cand.personId,
      fromTitle: fromPost.title, toTitle: post.title, type: type, post: post,
      reason: cross ? '干部交流、班子结构需要' : '岗位空缺，按程序配备',
      proc: steps.join('→'), vacated: false,
      text: dateStr(g) + '，' + cand.name + '任' + post.area + post.title
        + '，此前任' + fromPost.area + fromPost.title + '。'
        + (cross ? '属跨地区交流任职。' : '')
        + fromPost.title + '岗位因此空缺，正式人选另行研究。',
    });
    addNews(g, '人事任免：' + cand.name + '任' + post.area + post.title
      + '（此前任' + fromPost.title + '），经' + steps.slice(1, -1).join('、') + '等程序。');
    if (post.levelNum >= 6) {
      pushMsg(g, post, 'appoint', post.area + post.title + '正式配备',
        cand.name + '任' + post.title + '，此前任' + fromPost.area + fromPost.title
        + (cross ? '，属跨地区交流' : '') + '。原岗位进入空缺补位队列。');
    }
    /* 原岗位空缺进队列 */
    if (fromPost.holderId === cand.personId) {
      makeVacant(g, fromPost, '调任' + post.title + '后出缺', {});
      chronicle(g, {
        personName: cand.name, personId: cand.personId,
        fromTitle: fromPost.title, toTitle: post.title, type: '免职', post: fromPost,
        reason: '调任新职', proc: '按干部管理权限办理', vacated: true,
        text: dateStr(g) + '，' + cand.name + '不再担任' + fromPost.area + fromPost.title
          + '（调任' + post.title + '）。该岗位空缺'
          + (fromPost.hostName ? '，暂由' + fromPost.hostTitle + fromPost.hostName + '主持工作' : '')
          + '，补位按程序推进，不立即补满。',
      });
    }
    /* 主职补位联动兼任席 */
    if (post.key === 'sec' && window.REG && REG.secNpcMode
        && REG.secNpcMode(post.scope, post.area) === 'concurrent') {
      setNpcPending(g, post);
      addNews(g, '人事程序：' + cand.name + '先任' + post.area + post.title
        + '，经下一次人民代表大会选举后兼任人大常委会主任；选举前由人大常委会副主任主持工作。');
      if (window.NOTICES) NOTICES.add(g, { who: 'peer', group: 'peer',
        personId: cand.personId, name: cand.name, type: '任命', reason: '空缺补位',
        fromPost: fromPost.area + fromPost.title, toPost: post.area + post.title,
        body: '经研究决定，' + cand.name + '任' + post.area + post.title
          + '。按程序，' + cand.name + '经下一次人民代表大会选举后兼任人大常委会主任，'
          + '选举前由人大常委会副主任主持工作；书记与人大常委会主任由同一人兼任，不另行配备专职主任。',
        organ: post.organ, toLevel: post.levelNum });
    }
    if (post.key === 'unitedMin' && window.REG && REG.unitedCppcc
        && REG.unitedCppcc(post.scope, post.area)) {
      var vice = fillConcByMain(g, post, 'cppccVice3', '统战部部长兼任政协副主席');
      if (vice) chronicle(g, { personName: cand.name, personId: cand.personId,
        fromTitle: post.title, toTitle: vice.title, type: '任命', post: vice,
        reason: '统战部部长兼任政协副主席', proc: '协商提名→政协常委会协商决定',
        text: dateStr(g) + '，经协商，' + cand.name + '兼任' + vice.area + vice.title
          + '（统战部部长兼任，同一人）。' });
    }
    delete g.__regCache; delete g.__orgX2; delete g.__gwCache; delete g.__gw;
    return true;
  }
  VAC.fillPost = fillPost;

  function retirePost(g, post) {
    var former = post.holderSnap;
    var name = former.name, title = post.title, area = post.area;
    makeVacant(g, post, '原任职干部退休', {});
    chronicle(g, {
      personName: name, personId: former.personId, fromTitle: title, toTitle: '退休',
      type: '退休', post: post, reason: '达到退休年龄，办理退休手续',
      proc: '退休预告→手续办理→岗位空缺→组织酝酿人选', vacated: true,
      text: dateStr(g) + '，' + name + '不再担任' + area + title + '，退休。'
        + title + '岗位空缺' + (post.hostName ? '，暂由' + post.hostTitle + post.hostName + '主持工作' : '')
        + '，补位须经组织程序，不立即补人。',
    });
    var linkNote = (post.key === 'sec' && window.REG && REG.secNpcMode
      && REG.secNpcMode(post.scope, post.area) === 'concurrent')
      ? '其兼任的人大常委会主任职务同步免去，两职同人同退、联动空缺；选举前由人大常委会副主任主持工作，新任书记经人民代表大会选举后兼任主任。' : '';
    addNews(g, '人事动态：' + name + '退休，不再担任' + area + title + '；该岗位空缺，补位按程序推进。' + linkNote);
    if (post.levelNum >= 6) {
      pushMsg(g, post, 'retire', name + '荣退 · ' + area + title + '空缺',
        name + '（' + effAge(g, { holderSnap: former }) + '岁）办理退休，不再担任' + title
        + '。主要履历：' + (former.org || area) + '任职，' + (former.edu || '') + (former.major || '') + '专业。'
        + '岗位先空缺' + (post.hostName ? '，由' + post.hostTitle + post.hostName + '主持工作' : '')
        + '，正式补位经推荐、考察、集体讨论等程序后公布。' + linkNote);
    }
    queueNoticeAnim(g, { kind: 'retire', warm: true,
      head: '荣退致谢', docNo: noticeDocNo(g, post, '退'),
      lines: [name + '同志（' + area + title + '）达到退休年龄（'
          + retireAge(former, post) + '岁），办理退休手续；',
        '感谢' + name + '同志多年来为' + area + '发展作出的贡献，祝身体健康、生活愉快。',
        linkNote || ('岗位空缺' + (post.hostName
          ? '，暂由' + post.hostTitle + post.hostName + '主持工作' : '')
          + '，正式补位按组织程序研究。')],
      organ: '中共' + area + '委组织部', date: dateFull(g) },
      isImportantPost(g, post, former.personId));
  }

  /* ---------- NPC人事通报动画: 红头文件逐行宣读,排队逐条阅,×跳过本条 ----------
     分级防刷屏: 本人/直接领导/团队/本级班子/省级以上弹窗;其余只进任免通知+新闻。
     数据先落盘(纪事/通知/新闻/空缺),动画只是宣读层,结束五处同文号日期职务。 */
  var noticeAnimQueue = [], noticeAnimOpen = false;
  function noticeDocNo(g, post, tag) {
    var pre = post.scope === 'province' ? '组发' : post.scope === 'city' ? '市组发' : '县组发';
    if (tag === '纪') pre = post.scope === 'province' ? '纪通' : post.scope === 'city' ? '市纪通' : '县纪通';
    return pre + '〔' + (g.year || 2024) + '〕'
      + (1 + hash((g.seed || 0) + '|' + post.postId + '|' + absW(g) + '|' + tag) % 180) + '号';
  }
  VAC.noticeDocNo = noticeDocNo;
  function isImportantPost(g, post, personId) {
    if (!post) return false;
    if (personId === 'player') return true;
    if (post.levelNum >= 6 || post.scope === 'province') return true;
    try {
      var lead = window.RELMAP && RELMAP.playerLeaderOf ? RELMAP.playerLeaderOf(g)
        : (window.REG && REG.playerLeader ? REG.playerLeader(g) : null);
      if (lead && lead.personId && lead.personId === personId) return true;
      var roster = window.RELMAP && RELMAP.roster ? RELMAP.roster(g).list : [];
      if (roster.some(function (x) { return x.rel === 'down' && x.personId === personId; }))
        return true;
    } catch (e) {}
    var pScope = window.REG && REG.playerScope ? REG.playerScope(g) : 'district';
    return post.scope === pScope && post.kind === 'seat';
  }
  VAC.isImportantPost = isImportantPost;
  function noticeAnimCss() {
    if (document.getElementById('npcNoticeCss')) return;
     
    
    
  }
  function noticeSceneSvg(item) {
    var warm = item.warm, red = warm ? '#A9713B' : '#7E2A20';
    var bg = warm ? '#F7EBD8' : '#E9E1D2', wall = warm ? '#9A6A38' : '#57473E';
    var P = window.ANIM_DOC ? ANIM_DOC.person : function () { return ''; };
    var AUD = window.ANIM_DOC ? ANIM_DOC.audience : function () { return ''; };
    var folds = '';
    for (var fx = 48; fx < 340; fx += 34)
      folds += '<path d="M' + fx + ' 14 Q' + (fx + 8) + ' 62 ' + fx + ' 108" stroke="#000" stroke-width="10" fill="none" opacity=".14"/>';
    var desk = function (plate) {
      return '<rect x="86" y="132" width="208" height="9" fill="#5E4A38"/>'
        + '<rect x="86" y="141" width="208" height="24" fill="#6E5844"/>'
        + '<path d="M86 141 L294 141 L288 165 L92 165 Z" fill="#63503E"/>'
        + '<path d="M120 143 L120 163 M190 143 L190 163 M260 143 L260 163" stroke="#52402F" stroke-width="3" opacity=".6"/>'
        + '<rect x="112" y="118" width="52" height="15" rx="2" fill="#FFFDF8" stroke="#C9BFA9"/>'
        + '<text x="138" y="129" text-anchor="middle" font-size="10" fill="#5A4A3A">' + plate + '</text>'
        + '<path d="M176 132 Q174 114 184 106" stroke="#2B2B2B" stroke-width="2.5" fill="none"/>'
        + '<circle cx="186" cy="105" r="4" fill="#2B2B2B"/>'
        + '<rect x="204" y="116" width="44" height="17" rx="1" fill="#FFFEF7" stroke="#C9BFA9"/>'
        + '<path d="M210 121 L242 121 M210 126 L242 126 M210 131 L232 131" stroke="#C4BBA6" stroke-width="2"/>'
        + '<rect x="264" y="121" width="10" height="11" rx="2" fill="#EDE6DA"/>';
    };
    var extra = '';
    if (item.double) {
      extra = '<text x="190" y="64" text-anchor="middle" font-size="15" letter-spacing="8" fill="#F0E2CE" opacity=".55">警钟长鸣 · 廉洁自律</text>'
        + '<rect x="96" y="126" width="188" height="8" fill="#5E4A38"/>'
        + '<rect x="96" y="134" width="188" height="20" fill="#6E5844"/>'
        + '<ellipse cx="146" cy="126" rx="34" ry="6" fill="#4A3828"/>'
        + '<circle cx="146" cy="104" r="24" fill="#B03A2E"/>'
        + '<circle cx="146" cy="104" r="24" fill="none" stroke="#8E2A20" stroke-width="2"/>'
        + (window.ANIM_DOC ? ANIM_DOC.emblem(146, 104, 17) : '')
        + '<text x="146" y="146" text-anchor="middle" font-size="11" fill="#F0E2CE">党徽收回</text>'
        + '<g transform="rotate(-4 222 108)"><rect x="192" y="86" width="60" height="42" rx="4" fill="#FFFDF8" stroke="#8A827B"/>'
        + '<rect x="192" y="86" width="60" height="11" fill="#8E2A20"/>'
        + '<text x="222" y="94.5" text-anchor="middle" font-size="8" letter-spacing="2" fill="#F7E8C9">工作证</text>'
        + '<rect x="199" y="101" width="17" height="21" fill="#D9D2C4" stroke="#B9B0A0"/>'
        + '<circle cx="207.5" cy="108" r="4.5" fill="#B9A888"/><path d="M201 122 Q207.5 114 214 122 Z" fill="#8A827B"/>'
        + '<path d="M222 105 L246 105 M222 112 L246 112 M222 119 L240 119" stroke="#B9B0A0" stroke-width="2"/></g>'
        + '<path d="M192 128 L252 86" stroke="#5C5268" stroke-width="2.5"/>'
        + '<text x="222" y="146" text-anchor="middle" font-size="11" fill="#F0E2CE">工作证收回</text>';
    } else if (warm) {
      extra = P(112, 140, 0.92, '#4A4258', {}) + P(268, 140, 0.92, '#6E4A3A', { female: true })
        + '<rect x="86" y="132" width="208" height="9" fill="#7A4A2E"/>'
        + '<rect x="86" y="141" width="208" height="24" fill="#96603C"/>'
        + '<rect x="150" y="66" width="80" height="46" rx="4" fill="#FFF6E3" stroke="#C9A227" stroke-width="2"/>'
        + '<rect x="156" y="72" width="68" height="34" fill="none" stroke="#C9A227" opacity=".65"/>'
        + '<text x="190" y="90" text-anchor="middle" font-size="15" letter-spacing="4" fill="#8A5A1E">荣退致谢</text>'
        + '<text x="190" y="104" text-anchor="middle" font-size="9.5" fill="#A97A2B">感谢多年奉献</text>'
        + '<g><circle cx="104" cy="120" r="8" fill="#D98A9E"/><circle cx="118" cy="112" r="10" fill="#C96F8A"/>'
        + '<circle cx="130" cy="121" r="7.5" fill="#E3A7B8"/><path d="M114 124 L118 134 M124 122 L122 134" stroke="#5F7D4F" stroke-width="3"/>'
        + '<path d="M108 132 L132 132 L128 142 L112 142 Z" fill="#A9713B"/></g>'
        + '<g><circle cx="252" cy="121" r="7.5" fill="#E3A7B8"/><circle cx="264" cy="112" r="10" fill="#D98A9E"/>'
        + '<circle cx="276" cy="120" r="8" fill="#C96F8A"/><path d="M260 122 L262 134 M270 124 L266 134" stroke="#5F7D4F" stroke-width="3"/>'
        + '<path d="M250 132 L274 132 L270 142 L254 142 Z" fill="#A9713B"/></g>'
        + '<rect x="158" y="118" width="64" height="15" rx="2" fill="#FFFDF8" stroke="#C9BFA9"/>'
        + '<text x="190" y="129" text-anchor="middle" font-size="10" fill="#5A4A3A">荣退干部</text>';
    } else if (item.kind === 'investigate' || item.kind === 'sanction') {
      /* 肃静会场: 通报人就座宣读+主席台+听众背影, 无装饰无庆祝元素 */
      extra = P(138, 140, 0.94, '#2E3440', {}) + P(248, 140, 0.94, '#3D3A4A', {})
        + desk('通报人')
        + '<rect x="222" y="118" width="52" height="15" rx="2" fill="#FFFDF8" stroke="#C9BFA9"/>'
        + '<text x="248" y="129" text-anchor="middle" font-size="10" fill="#5A4A3A">主持人</text>';
    } else {
      extra = P(138, 140, 0.94, '#2E3440', {}) + P(248, 140, 0.94, '#45405A', {})
        + desk('组织部门')
        + '<rect x="222" y="118" width="52" height="15" rx="2" fill="#FFFDF8" stroke="#C9BFA9"/>'
        + '<text x="248" y="129" text-anchor="middle" font-size="10" fill="#5A4A3A">主持人</text>'
        + '<circle cx="226" cy="126" r="8" fill="none" stroke="#C0271B" stroke-width="2" opacity=".75"/>';
    }
    return '<svg viewBox="0 0 380 198" style="display:block;width:100%;height:auto" role="img" aria-label="'
      + esc(item.head || '人事通报') + '会场">'
      + '<rect x="0" y="0" width="380" height="198" fill="' + bg + '"/>'
      + '<rect x="26" y="12" width="328" height="118" fill="' + wall + '"/>' + folds
      + '<rect x="26" y="12" width="328" height="27" fill="' + red + '"/>'
      + '<text x="190" y="31" text-anchor="middle" font-size="14" letter-spacing="6" fill="#F7E8C9">'
      + esc(item.banner || (warm ? '荣退座谈会' : '干部会议')) + '</text>'
      + '<circle cx="330" cy="58" r="13" fill="#F7F2E7" stroke="#8A827B" stroke-width="2"/>'
      + '<path d="M330 58 L330 49 M330 58 L336 61" stroke="#5A4A3A" stroke-width="2" stroke-linecap="round"/>'
      + extra
      + '<rect x="0" y="166" width="380" height="32" fill="' + (warm ? '#EBD9BC' : '#D8CDB8') + '"/>'
      + AUD(1, 178, 380) + '</svg>';
  }
  function noticeScene(item) {
    if (!(window.ANIM_DOC && ANIM_DOC.photoScene)) return noticeSceneSvg(item);
    ANIM_DOC.css();
    var map = {
      retire: ['retire', 'warm', null], investigate: ['investigate', 'dim', null],
      ordered: ['investigate', 'desat', null],
      sanction: ['investigate', item.double ? 'dark' : 'dim', null],
      resign: ['appoint', 'desat', 'low'], secondline: ['appoint', 'warm', 'top']
    };
    var m = map[item.kind] || (item.warm ? map.retire : ['appoint', null, null]);
    return ANIM_DOC.photoScene(m[0], { fx: m[1], pos: m[2],
      caption: item.banner || (item.warm ? '荣退座谈会' : '干部会议'),
      alt: (item.head || '人事通报') + '会场', fallback: noticeSceneSvg(item),
      static: ANIM_DOC.motionOf(null) !== 'full' });
  }
  function showNextNoticeAnim(g) {
    if (noticeAnimOpen) return;
    var item = noticeAnimQueue.shift();
    if (!item) return;
    noticeAnimOpen = true;
    noticeAnimCss();
    var reduced = motion(g) === 'off';
    var stepMs = motion(g) === 'simple' ? 0.16 : 0.38;
    if (window.ANIM_DOC) ANIM_DOC.css();
    var wrap = document.createElement('div');
    wrap.id = 'npcNoticeAnim';
    if (reduced) wrap.className = 'skip';
    wrap.setAttribute('data-kind', item.kind || '');
    var red = item.warm ? '#A9713B' : '#B03A2E';
    wrap.innerHTML = '<div class="npcNoticeCard" role="dialog" aria-label="' + esc(item.head) + '">' +
      '<div style="display:flex;align-items:center;padding:12px 16px 6px">' +
      '<b style="font-size:20px;color:#2F2A33;letter-spacing:2px">' + esc(item.head) + '</b>' +
      (noticeAnimQueue.length ? '<span style="font-size:12.5px;color:#8A827B;margin-left:8px">还有'
        + noticeAnimQueue.length + '条通报排队</span>' : '') +
      '<button data-npcclose="1" aria-label="跳过本条通报" style="margin-left:auto;width:40px;height:40px;' +
      'border:0;background:transparent;font-size:20px;color:#8A827B;cursor:pointer">×</button></div>' +
      '<div data-npcscene="1" title="点按跳过动画">' + noticeScene(item) + '</div>' +
      '<div class="animPaper" style="margin:12px 14px 6px;border:1px solid #EDE6DA;border-radius:8px;padding:14px 16px 34px">' +
      '<div class="animRedHead">' + esc(item.organ || '党委组织部') + '文件</div>' +
      '<div class="animDocNo">' + esc(item.docNo || '') + '</div>' +
      '<div class="animRedRule"></div>' +
      '<div style="text-align:center;font-size:17px;color:#2F2A33;letter-spacing:4px;margin-bottom:9px">'
      + esc(item.head) + '</div>' +
      item.lines.map(function (ln, i) {
        return '<div class="npcLine" style="animation-delay:' + (0.55 + i * stepMs + Math.min(0.3, ln.length * 0.006)).toFixed(2)
          + 's;font-size:15px;line-height:1.85;color:#2F2A33;word-break:break-word;text-indent:2em">'
          + esc(ln) + '</div>';
      }).join('') +
      '<div class="npcLine" style="animation-delay:' + (0.7 + item.lines.length * stepMs).toFixed(2)
      + 's;text-align:right;font-size:15px;line-height:1.85;color:#2F2A33;margin-top:10px;padding-right:62px">'
      + esc(item.organ || '党委组织部') + '<br>' + esc(item.date || dateFull(g)) + '</div>' +
      (window.ANIM_DOC ? ANIM_DOC.seal(item.organ || '党委组织部') : '') + '</div>' +
      '<div class="npcFoot" style="display:flex;justify-content:flex-end;gap:8px;padding:8px 14px 12px">' +
      (noticeAnimQueue.length
        ? '<button data-npcskipall="1" style="background:transparent;color:#8A827B;border:1px solid #E0D6C2;' +
          'border-radius:8px;padding:10px 14px;font-size:15px;cursor:pointer">全部跳过</button>' : '') +
      '<button data-npcread="1" class="npcRead" style="animation-delay:'
      + (0.85 + item.lines.length * stepMs).toFixed(2) + 's;background:' + red
      + ';color:#fff;border:0;border-radius:8px;padding:10px 22px;font-size:15px;cursor:pointer">阅'
      + (noticeAnimQueue.length ? '（下一条）' : '（继续）') + '</button></div></div>';
    document.body.appendChild(wrap);
    var done = function () {
      wrap.remove(); noticeAnimOpen = false;
      setTimeout(function () { showNextNoticeAnim(g); }, 60);
    };
    wrap.querySelector('[data-npcclose]').addEventListener('click', done);
    wrap.querySelector('[data-npcread]').addEventListener('click', done);
    var skipAll = wrap.querySelector('[data-npcskipall]');
    if (skipAll) skipAll.addEventListener('click', function () {
      noticeAnimQueue.length = 0; wrap.remove(); noticeAnimOpen = false;
    });
    wrap.querySelector('[data-npcscene]').addEventListener('click', function () {
      wrap.classList.add('skip');
    });
  }
  function queueNoticeAnim(g, item, important) {
    if (!important) return false; /* 一般动态只进任免通知+新闻,不弹窗 */
    noticeAnimQueue.push(item);
    setTimeout(function () { showNextNoticeAnim(g); }, 350);
    return true;
  }
  VAC.queueNoticeAnim = queueNoticeAnim;
  VAC.noticeAnimQueueLen = function () { return noticeAnimQueue.length + (noticeAnimOpen ? 1 : 0); };

  /* ---------- NPC领导干部人事变动事件池 ----------
     调查(先免职空缺副职主持→后续双开通报)/主动辞职/责令辞职/转二线/到龄荣退。
     频率克制: 每月至多1例且间隔>=8周,月触发率约17%(年均约2例全地区合计),
     省级班子数年一例量级;不刷屏不连续弹窗。人物全虚构,官方通报口径。 */
  function runNpcEvent(g, post, type) {
    var V = g.vac, former = post.holderSnap;
    if (!former || former.personId === 'player') return null;
    var name = former.name, full = post.area + post.title;
    var leaderId = '';
    try {
      var lead = window.RELMAP && RELMAP.playerLeaderOf ? RELMAP.playerLeaderOf(g) : null;
      if (lead) leaderId = lead.personId || '';
    } catch (e) {}
    var important = isImportantPost(g, post, former.personId);
    var docNo = noticeDocNo(g, post, type === 'investigate' ? '纪' : '组');
    var reason, toTitle, body, head, lines = [];
    var organ = '中共' + post.area + '委组织部';
    if (type === 'investigate') {
      reason = '涉嫌严重违纪违法，接受纪律审查和监察调查，免去现职';
      toTitle = '接受纪律审查和监察调查'; head = '通 报';
      organ = (post.scope === 'province' ? '省' : post.scope === 'city' ? '市' : '县') + '纪委监委';
      body = '经上级纪委监委批准，' + full + name
        + '涉嫌严重违纪违法，目前正接受纪律审查和监察调查。经研究决定，免去' + name
        + '的' + post.title + '职务，岗位空缺由副职主持工作，正式人选按组织程序研究。';
      lines = ['经上级纪委监委批准，' + full + name
          + '涉嫌严重违纪违法，目前正接受纪律审查和监察调查。',
        '经研究决定，免去' + name + '的' + post.title + '职务。',
        '岗位空缺期间，由副职主持工作；正式人选按组织程序研究决定。'];
      V.pendingSanctions = V.pendingSanctions || [];
      V.pendingSanctions.push({ personId: former.personId, name: name, title: full,
        area: post.area, scope: post.scope, levelNum: post.levelNum, postId: post.postId,
        dueWeek: absW(g) + 10 + hash((g.seed || 0) + '|sanction|' + former.personId) % 8 });
    } else if (type === 'resign') {
      var health = hash((g.seed || 0) + '|resign|' + former.personId) % 2 === 0;
      reason = health ? '因健康原因主动辞去职务' : '因个人原因主动辞去职务';
      toTitle = '辞去职务'; head = '辞职决定';
      body = name + '同志因' + (health ? '健康' : '个人') + '原因，主动提出辞去' + full
        + '职务。经研究决定，同意' + name + '辞去' + post.title
        + '职务。岗位空缺由副职主持工作，正式人选按组织程序研究。';
      lines = [name + '同志因' + (health ? '健康' : '个人') + '原因，主动提出辞去' + full + '职务。',
        '经研究决定，同意' + name + '辞去' + post.title + '职务。',
        '岗位空缺期间，由副职主持工作；正式人选按组织程序研究决定。'];
    } else if (type === 'ordered') {
      reason = '责令辞职'; toTitle = '责令辞职'; head = '免职决定';
      body = '因工作履职不到位、群众反映较为集中，经组织谈话提醒后仍无明显改进，'
        + '经研究决定，责令' + full + name + '辞去' + post.title
        + '职务。岗位空缺由副职主持工作，正式人选按组织程序研究。';
      lines = ['因工作履职不到位，经组织谈话提醒后仍无明显改进，',
        '经研究决定，责令' + full + name + '辞去' + post.title + '职务。',
        '岗位空缺期间，由副职主持工作；正式人选按组织程序研究决定。'];
    } else if (type === 'secondline') {
      var dest = hash((g.seed || 0) + '|second|' + former.personId) % 2 === 0
        ? '人大常委会有关专门委员会' : '政协有关专门委员会';
      reason = '转任二线（' + dest + '）'; toTitle = '转任二线'; head = '任免决定';
      body = '因年龄和班子结构调整需要，经研究决定，' + name + '不再担任' + full
        + '职务，转任' + post.area + dest + '工作。岗位空缺由副职主持工作，正式人选按组织程序研究。';
      lines = ['因年龄和班子结构调整需要，经研究决定：',
        '免去' + name + '的' + post.title + '职务，转任' + post.area + dest + '工作。',
        '岗位空缺期间，由副职主持工作；正式人选按组织程序研究决定。'];
    } else { /* retire 到龄荣退(提前须写明原因,不默认) */
      var ra = retireAge(former, post), age = effAge(g, post);
      var early = age < ra;
      reason = early ? '因健康原因提前退休（组织批准）' : '达到退休年龄，办理退休手续';
      toTitle = '退休'; head = '荣退致谢';
      body = name + '同志（' + full + '，' + age + '岁）'
        + (early ? '因健康原因，经组织批准提前办理退休手续（法定退休年龄' + ra + '岁）。'
                 : '达到退休年龄（' + ra + '岁），办理退休手续。')
        + '感谢' + name + '同志多年来为' + post.area + '发展作出的贡献。'
        + '岗位空缺由副职主持工作，正式人选按组织程序研究。';
      lines = [name + '同志（' + full + '，' + age + '岁）'
          + (early ? '因健康原因，经组织批准提前办理退休手续。' : '达到退休年龄，办理退休手续。'),
        '感谢' + name + '同志多年来为' + post.area + '发展作出的贡献，祝身体健康、生活愉快。',
        '岗位空缺期间，由副职主持工作；正式人选按组织程序研究决定。'];
    }
    makeVacant(g, post, reason, {});
    if (type === 'investigate') {
      V.personStatus[former.personId] = '接受纪律审查和监察调查';
      /* 给被查领导送过礼：记录被牵出，风险加重（每条+12，上限+24，只算一次） */
      var gp = g.player, gifts = (gp.riskLog || []).filter(function (x) {
        return x.kind === 'gift' && !x.exposed &&
          (x.personId === former.personId || x.personName === name); });
      if (gifts.length) {
        var add = Math.min(24, gifts.length * 12);
        gifts.forEach(function (x) { x.exposed = true; });
        gp.riskLog.push({ kind: 'gift-exposed',
          note: '给' + name + '的送礼记录在其被查后被牵出，加重风险', v: add,
          personId: former.personId, personName: name, date: g.year + '/' + g.month });
        if (gp.attrs && typeof gp.attrs.clean === 'number')
          gp.attrs.clean = Math.max(0, gp.attrs.clean - 4);
        gp.clueFreezeUntil = Math.max(gp.clueFreezeUntil || 0, g.year * 12 + g.month + 6);
        addNews(g, '【牵连风险】你此前给' + name + '的送礼记录在其被查后被牵出：廉政风险+' +
          add + '，廉洁-4，任职冻结核查延长6个月。');
        pushMsg(g, post, 'investigate', '送礼记录被牵出',
          '你给' + name + '的送礼记录在其接受审查调查后被牵出，廉政风险+' + add +
          '，任职冻结核查延长6个月。');
      }
    }
    chronicle(g, { personName: name, personId: former.personId,
      fromTitle: post.title, toTitle: toTitle,
      type: type === 'investigate' ? '免职' : type === 'retire' ? '退休' : '免职',
      post: post, reason: reason, proc: organ + '通报（' + docNo + '）', vacated: true,
      text: dateStr(g) + '，' + body + '（' + docNo + '）' });
    addNews(g, '【人事通报】' + body + '（' + organ + ' ' + docNo + '）');
    pushMsg(g, post, type === 'investigate' ? 'investigate' : 'vacancy',
      full + name + toTitle, body + '（' + docNo + '）');
    if (window.NOTICES) NOTICES.add(g, { who: 'peer', group: 'peer',
      personId: former.personId, name: name,
      type: type === 'investigate' ? '处分决定' : '免职', reason: '问责处理',
      fromPost: full, toPost: toTitle, body: body, organ: organ, docNo: docNo,
      toLevel: post.levelNum });
    if (leaderId && leaderId === former.personId) {
      addNews(g, '人事变动与你相关：你的直接领导' + name + '已离任（' + toTitle + '），'
        + (post.hostName ? '暂由' + post.hostTitle + post.hostName + '主持工作，考核评价人同步调整；'
          : '直接领导岗位空缺，组织酝酿中；')
        + '新领导到任后将与你谈话，汇报请示对象随之更新（B27人事重算）。');
    }
    V.lastNpcEventWeek = absW(g);
    V.npcEventLog = V.npcEventLog || [];
    V.npcEventLog.unshift({ week: absW(g), month: absM(g), type: type, cat: V.__npcCat || '',
      postId: post.postId, scope: post.scope, name: name, title: full, important: important });
    if (V.npcEventLog.length > 60) V.npcEventLog.length = 60;
    queueNoticeAnim(g, { kind: type, warm: type === 'retire', head: head,
      banner: type === 'retire' ? '荣退座谈会' : '干部会议',
      lines: lines, organ: organ, docNo: docNo, date: dateFull(g) }, important);
    delete g.__regCache; delete g.__orgX2; delete g.__gwCache; delete g.__gw;
    return { type: type, post: post, name: name, important: important, docNo: docNo };
  }
  VAC.runNpcEvent = runNpcEvent;
  VAC.forceNpcEvent = function (g, scope, key, type) {
    VAC.ensure(g);
    var post = postsOf(g, scope).filter(function (p) {
      return p.key === key && p.status === '在岗' && p.holderId !== 'player';
    })[0];
    if (!post) return null;
    return runNpcEvent(g, post, type);
  };
  function npcEventTick(g) {
    var V = g.vac, week = absW(g);
    /* 调查后续: 双开公开通报(动画+通知+新闻) */
    V.pendingSanctions = V.pendingSanctions || [];
    V.pendingSanctions.slice().forEach(function (ps) {
      if (week < ps.dueWeek) return;
      V.pendingSanctions = V.pendingSanctions.filter(function (x) { return x !== ps; });
      var post = V.posts[ps.postId] || { postId: ps.postId, scope: ps.scope, area: ps.area,
        title: ps.title, levelNum: ps.levelNum, path: '', key: '' };
      var docNo = noticeDocNo(g, post, '纪');
      var organ = (ps.scope === 'province' ? '省' : ps.scope === 'city' ? '市' : '县') + '纪委监委';
      var body = '经查，' + ps.title + ps.name + '严重违纪违法。经研究决定，给予' + ps.name
        + '开除党籍、开除公职处分，涉嫌违法犯罪问题移送司法机关依法处理。（公开通报口径）';
      V.personStatus[ps.personId] = '开除党籍、开除公职';
      if (window.SANCTION && SANCTION.applyOther)
        SANCTION.applyOther(g, { name: ps.name, personId: ps.personId, title: ps.title,
          double: true, docNo: docNo, anim: false });
      else {
        addNews(g, '【公开通报】' + body + '（' + organ + ' ' + docNo + '）');
        if (window.NOTICES) NOTICES.add(g, { who: 'peer', group: 'peer',
          personId: ps.personId, name: ps.name, type: '处分决定', reason: '问责处理',
          fromPost: ps.title, toPost: '开除党籍、开除公职', body: body,
          organ: organ, docNo: docNo, toLevel: ps.levelNum });
      }
      chronicle(g, { personName: ps.name, personId: ps.personId,
        fromTitle: ps.title, toTitle: '开除党籍、开除公职', type: '处分', post: post,
        reason: '严重违纪违法', proc: organ + '公开通报（' + docNo + '）', vacated: false,
        text: dateStr(g) + '，' + body + '（' + docNo + '）' });
      pushMsg(g, post, 'sanction', ps.name + '被开除党籍、开除公职',
        body + '（' + docNo + '）');
      queueNoticeAnim(g, { kind: 'sanction', double: true, head: '处分决定',
        banner: '警示教育会议',
        lines: ['经查，' + ps.title + ps.name + '严重违纪违法。',
          '经研究决定，给予' + ps.name + '开除党籍、开除公职处分。',
          '涉嫌违法犯罪问题移送司法机关依法处理。党徽、工作证予以收回。'],
        organ: organ, docNo: docNo, date: dateFull(g) },
        isImportantPost(g, post, ps.personId));
      V.npcEventLog = V.npcEventLog || [];
      V.npcEventLog.unshift({ week: week, month: absM(g), type: 'sanction',
        postId: ps.postId, scope: ps.scope, name: ps.name, title: ps.title, important: true });
    });
    /* 频率保底排期(种子确定): 本级班子首例4-20个月内、此后每18-30个月至少1例;
       部门负责人首例2-11个月内、此后每40-64周约1例(年均约1例)。
       仍守每月至多1例、间隔>=8周; 空缺过多只延后8周, 到期保底必发不被饿死。 */
    var pScope = 'district';
    try { pScope = window.REG && REG.playerScope ? REG.playerScope(g) : 'district'; } catch (e) {}
    if (!V.npcSched) {
      V.npcSched = {
        teamDue: week + 18 + hash((g.seed || 0) + '|npcteam0') % 70,
        deptDue: week + 6 + hash((g.seed || 0) + '|npcdept0') % 42
      };
    }
    var sched = V.npcSched;
    var cat = null, dueWeek = 0;
    if (sched.teamDue <= week && (sched.deptDue > week || sched.teamDue <= sched.deptDue)) {
      cat = 'team'; dueWeek = sched.teamDue;
    } else if (sched.deptDue <= week) { cat = 'dept'; dueWeek = sched.deptDue; }
    else return;
    if (V.lastNpcEventMonth === absM(g)) return;
    if (V.lastNpcEventWeek != null && week - V.lastNpcEventWeek < 8) return;
    var vacantN = postsOf(g).filter(function (p) { return VACANT_STATUS[p.status]; }).length;
    if (vacantN >= 12 && week - dueWeek < 8) return; /* 空缺扎堆短暂延后, 超8周保底强制 */
    function poolOf(c) {
      return postsOf(g).filter(function (p) {
        if (p.status !== '在岗' || !p.holderSnap || p.holderId === 'player') return false;
        if (p.concurrentSeat || p.kind === 'added') return false;
        if (c === 'team') return p.kind === 'seat' && p.scope === pScope;
        return p.kind === 'dept' && p.scope === pScope && p.levelNum >= 2;
      });
    }
    var pool = poolOf(cat);
    if (!pool.length && cat === 'dept') /* 本级部门池空: 放宽到全地区部门负责人 */
      pool = postsOf(g).filter(function (p) {
        return p.status === '在岗' && p.holderSnap && p.holderId !== 'player'
          && !p.concurrentSeat && p.kind === 'dept' && p.levelNum >= 3;
      });
    if (!pool.length && cat === 'team') /* 本级班子池空: 上一级班子兜底, 不饿死 */
      pool = postsOf(g).filter(function (p) {
        return p.status === '在岗' && p.holderSnap && p.holderId !== 'player'
          && !p.concurrentSeat && p.kind === 'seat' && p.levelNum >= 5;
      });
    if (!pool.length) { /* 仍无池: 一月后重试, 不清保底 */
      if (cat === 'team') sched.teamDue = week + 4; else sched.deptDue = week + 4;
      return;
    }
    /* 班子正职(书记/政府正职)权重压低: 其余成员三倍权重入池 */
    var weighted = [];
    pool.forEach(function (p) {
      var w = (cat === 'team' && (p.key === 'sec' || p.key === 'govHead')) ? 1 : 3;
      for (var i = 0; i < w; i++) weighted.push(p);
    });
    var post = weighted[hash((g.seed || 0) + '|npcevtpost|' + cat + '|' + dueWeek) % weighted.length];
    var tRoll = hash((g.seed || 0) + '|npcevttype|' + cat + '|' + dueWeek + '|' + post.postId) % 100;
    /* 被查稀有(约一成), 二线/辞职/荣退为主 */
    var type = cat === 'team'
      ? (tRoll < 10 ? 'investigate' : tRoll < 28 ? 'resign'
        : tRoll < 38 ? 'ordered' : tRoll < 75 ? 'secondline' : 'retire')
      : (tRoll < 12 ? 'investigate' : tRoll < 34 ? 'resign'
        : tRoll < 48 ? 'ordered' : tRoll < 80 ? 'secondline' : 'retire');
    if (type === 'retire' && effAge(g, post) < retireAge(post.holderSnap, post) - 3)
      type = 'secondline'; /* 未近退休不硬凑荣退,转二线 */
    if (type === 'investigate' && effAge(g, post) >= retireAge(post.holderSnap, post))
      type = 'retire';
    V.__npcCat = cat;
    V.lastNpcEventMonth = absM(g);
    var done = runNpcEvent(g, post, type);
    V.__npcCat = '';
    if (!done) { if (cat === 'team') sched.teamDue = week + 4; else sched.deptDue = week + 4; return; }
    if (cat === 'team')
      sched.teamDue = week + 78 + hash((g.seed || 0) + '|npcteam|' + week) % 53; /* 18-30个月 */
    else
      sched.deptDue = week + 40 + hash((g.seed || 0) + '|npcdept|' + week) % 25; /* 40-64周 */
    /* 另一类若已到期, 推到间隔期后, 守每月1例/间隔>=8周 */
    if (sched.teamDue <= week + 7) sched.teamDue = week + 8;
    if (sched.deptDue <= week + 7) sched.deptDue = week + 8;
  }
  VAC.npcEventTick = npcEventTick;

  /* ---------- 每月推进 ---------- */
  VAC.tick = function (g) {
    if (!g || !g.player) return [];
    VAC.ensure(g);
    var V = g.vac; if (!V) return [];
    var week = absW(g);
    if (V.lastTickWeek === week) return []; /* 同一月只推进一次，防多入口重复结算 */
    V.lastTickWeek = week;
    var newMsgs = [];
    var msgBefore = V.msgs.length;
    /* 1) 退休排期 -> 预告 -> 空缺（错峰：同批达龄者按岗位散开数周，
       每月退休空缺至多6个、副部以上至多2个，关键岗不扎堆空缺；
       预告与空缺至少隔一月，绝不同秒补位） */
    var retireDone = 0, retireHighDone = 0;
    postsOf(g).slice().sort(function (a, b) { return a.levelNum - b.levelNum; })
    .forEach(function (post) {
      if (post.status !== '在岗' || !post.holderSnap || post.holderId === 'player') return;
      if (post.kind === 'added') return;
      if (effAge(g, post) < retireAge(post.holderSnap, post)) return;
      if (post.retireDueWeek == null) {
        var spread = post.levelNum >= 7 ? 14 : post.levelNum >= 6 ? 10 : 6;
        post.retireDueWeek = week + (hash((g.seed || 0) + '|retire|' + post.postId) % spread);
        post.stage = '临近退休（组织已掌握，退休手续排期中）';
      }
      if (week < post.retireDueWeek) return;
      if (!post.retireWarnWeek) {
        post.retireWarnWeek = week;
        post.stage = '退休预告（手续办理中）';
        chronicle(g, {
          personName: post.holderName, personId: post.holderId,
          fromTitle: post.title, toTitle: '退休预告', type: '退休', post: post,
          reason: '临近/达到退休年龄', proc: '退休预告与手续办理', vacated: false,
          text: dateStr(g) + '，' + post.area + post.title + post.holderName
            + '进入退休预告与手续办理阶段，岗位暂未空缺，组织同步酝酿人选。',
        });
        addNews(g, '人事预告：' + post.holderName + '（' + post.area + post.title + '）办理退休手续中。');
      } else if (week > post.retireWarnWeek) {
        if (retireDone >= 6 || (post.levelNum >= 7 && retireHighDone >= 2)) { /* 月限额(原每月2/1) */
          post.stage = '退休手续已备，排队等待交接（错峰办理）';
          return;
        }
        retireDone++; if (post.levelNum >= 7) retireHighDone++;
        post.retireWarnWeek = 0; post.retireDueWeek = null;
        retirePost(g, post);
      }
    });
    /* 2) 偶发交流出缺（约半年一次，非关键岗，空缺过多时暂停） */
    var vacantNow = postsOf(g).filter(function (p) { return VACANT_STATUS[p.status]; });
    if ((g.monthsWorked || 0) % 6 === 0 && vacantNow.length < 7 && hash((g.seed || 0) + '|exch|' + week) % 2 === 0) { /* 约年均1次交流出缺 */
      var pool = postsOf(g).filter(function (p) {
        return p.status === '在岗' && p.kind === 'seat' && !KEY_CHIEFS[p.key]
          && p.holderId !== 'player' && p.levelNum <= 6;
      });
      if (pool.length) {
        var target = pool[hash((g.seed || 0) + '|exchpost|' + week) % pool.length];
        var nm = target.holderName;
        makeVacant(g, target, '干部交流轮岗调离', {});
        chronicle(g, {
          personName: nm, personId: (target.former[0] || {}).personId || '',
          fromTitle: target.title, toTitle: '交流调离', type: '平级交流', post: target,
          reason: '干部交流轮岗', proc: '组织研究决定', vacated: true,
          text: dateStr(g) + '，' + nm + '不再担任' + target.area + target.title
            + '（交流轮岗）。岗位空缺，补位按程序推进。',
        });
        if (target.levelNum >= 6) pushMsg(g, target, 'vacancy',
          target.area + target.title + '岗位空缺',
          nm + '交流调离，' + target.title + '空缺'
          + (target.hostName ? '，暂由' + target.hostTitle + target.hostName + '主持工作' : '') + '。');
      }
    }
    /* 2.5) NPC人事变动事件池(调查/辞职/责令/二线/荣退,频率克制) */
    try { npcEventTick(g); } catch (e) {}
    /* 3) 补位队列：每月最多正式配备6个，程序逐步推进 */
    var queue = postsOf(g).filter(function (p) { return VACANT_STATUS[p.status]; })
      .sort(function (a, b) { return (a.fillAfterWeek || 0) - (b.fillAfterWeek || 0); });
    var filled = 0;
    queue.forEach(function (post) {
      if (g.promoFlow && g.promoFlow.job && g.promoFlow.job.postId === post.postId) {
        post.stage = '任用程序进行中（组织方案涉及玩家）';
        return;
      }
      /* 人大主任补选: 新任书记到任后经人民代表大会选举兼任,选举前副主任主持 */
      if (post.key === 'npcChair' && window.REG && REG.secNpcMode
          && REG.secNpcMode(post.scope, post.area) === 'concurrent') {
        var secPost = siblingPost(g, post, 'sec');
        if (secPost && secPost.holderId) {
          if (week >= (post.electionWeek || post.fillAfterWeek || 0)) {
            if (fillNpcBySec(g, post, secPost)) filled++;
          } else {
            post.linkedPending = true;
            post.stage = '待人民代表大会选举：新任党委书记经下一次人民代表大会选举后兼任人大常委会主任，选举前由人大常委会副主任主持工作';
          }
        } else {
          post.linkedPending = true;
          post.stage = '党委书记空缺联动：新任书记经下一次人民代表大会选举后兼任人大常委会主任，选举前由人大常委会副主任主持工作';
        }
        return;
      }
      if (week < (post.fillAfterWeek || 0)) {
        if (!post.stage || post.stage === '组织形成人选方案')
          post.stage = '组织酝酿人选方案（空缺第' + Math.max(1, Math.ceil((week - (post.fillAfterWeek - 2)) / 4)) + '个月）';
        return;
      }
      var steps = stepsFor(post);
      post.stageIdx = (post.stageIdx || 0) + 4; /* 月推进程序步进合并(原每月1步) */
      if (post.stageIdx < steps.length - 1) {
        post.stage = steps[post.stageIdx] + '（程序进行中）';
        return;
      }
      if (filled >= 6) { post.stage = '程序已备，排队等待正式任职（每月限额）'; return; }
      if (fillPost(g, post)) filled++;
    });
    /* 4) 玩家已就任某空缺岗：登记 filled，原岗由既有系统处理 */
    var pTitle = (g.player.position || {}).title || '';
    postsOf(g).forEach(function (post) {
      if (VACANT_STATUS[post.status] && pTitle && post.title === pTitle
          && playerLvNum(g) >= post.levelNum
          && (g.vacancy == null || (g.vacancy.job && g.vacancy.job.postId === post.postId))) {
        post.holderId = 'player'; post.holderName = g.player.name;
        post.holderSnap = { personId: 'player', name: g.player.name, sex: g.player.sex,
          age: g.player.age, edu: g.player.edu, major: g.player.major, title: post.title,
          level: post.level, levelNum: post.levelNum, org: post.org, isPlayer: true };
        post.status = '在岗'; post.stage = ''; post.hostId = ''; post.hostName = ''; post.hostTitle = '';
        chronicle(g, {
          personName: g.player.name, personId: 'player', fromTitle: '原岗位',
          toTitle: post.title, type: '提拔', post: post,
          reason: '经组织任用程序正式任职', proc: stepsFor(post).join('→'), vacated: false,
          text: dateStr(g) + '，' + g.player.name + '任' + post.area + post.title
            + '（原空缺岗位正式配备）。原岗位空缺由组织另行研究补位。',
        });
        if (post.key === 'sec' && window.REG && REG.secNpcMode
            && REG.secNpcMode(post.scope, post.area) === 'concurrent') {
          setNpcPending(g, post);
          addNews(g, '人事程序：你先任' + post.area + post.title
            + '，经下一次人民代表大会选举后兼任人大常委会主任；选举前由人大常委会副主任主持工作。');
        }
        if (post.key === 'unitedMin' && window.REG && REG.unitedCppcc
            && REG.unitedCppcc(post.scope, post.area))
          fillConcByMain(g, post, 'cppccVice3', '统战部部长兼任政协副主席');
        delete g.__regCache; delete g.__gwCache; delete g.__gw;
      }
    });
    VAC.syncPlayerVacancy(g);
    newMsgs = V.msgs.slice(0, Math.max(0, V.msgs.length - msgBefore + (V.msgs.length >= 200 ? 0 : 0)));
    /* msgs 为 unshift 新在前：取本月新生成 */
    newMsgs = V.msgs.filter(function (m) { return m.absWeek === week && !m.shown; });
    var pri = newMsgs.filter(function (m) { return m.priority; });
    if (pri.length && motion(g) !== 'off') {
      pri.forEach(function (m) { m.shown = true; });
      setTimeout(function () { VAC.showImportant(g, pri); }, 650);
    } else {
      newMsgs.forEach(function (m) { m.shown = true; });
    }
    return newMsgs;
  };

  /* ---------- 重要人事动态 / 消息中心 ---------- */
  var pendingImportant = [], importantTimer = 0;
  function flushImportant(g) {
    importantTimer = 0;
    if (window.G !== g) { pendingImportant = []; return; }
    if (document.querySelector('#modalHost .modal, #rsWrap .modal, .enCover.on .modal')) {
      importantTimer = setTimeout(function () { flushImportant(g); }, 750);
      return;
    }
    var batch = pendingImportant; pendingImportant = [];
    if (batch.length) VAC.showImportant(g, batch);
  }
  VAC.showImportant = function (g, msgs) {
    // 月推进的人事提醒不得覆盖正在等待玩家选择的组织谈话。
    if (document.querySelector('#modalHost .modal, #rsWrap .modal, .enCover.on .modal')) {
      pendingImportant = pendingImportant.concat(msgs);
      if (!importantTimer) importantTimer = setTimeout(function () { flushImportant(g); }, 750);
      return;
    }
    /* P1FIX1227 降频：科员只汇总本市/收藏；每月最多弹1次汇总，其余只进消息中心 */
    VAC.ensure(g);
    if ((g.player.level || 0) <= 0) {
      var _pos = g.player.position || {}, _favs = (g.vac && g.vac.favs) || [];
      msgs = msgs.filter(function (m) {
        return m.area === _pos.city || m.area === _pos.county || _favs.indexOf(m.postId) >= 0;
      });
      if (!msgs.length) return;
    }
    var _mk = g.year * 12 + g.month;
    if (g.vac.__impShownMonth === _mk) return;
    g.vac.__impShownMonth = _mk;
    
    var kindName = { retire: '荣退纪念', vacancy: '岗位空缺', appoint: '正式任职' };
    var rows = msgs.map(function (m) {
      var post = g.vac.posts[m.postId];
      var eligible = post && VACANT_STATUS[post.status]
        && post.levelNum === playerLvNum(g) + 1;
      return '<div class="vacFx" style="border:1px solid var(--border);border-radius:14px;padding:12px;margin-bottom:10px;background:'
        + (m.kind === 'retire' ? 'linear-gradient(160deg,#fdf6e3,#fff)' : m.kind === 'appoint' ? '#f2f9f4' : '#f5f6f8') + '">'
        + '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="tag">'
        + (kindName[m.kind] || '人事动态') + '</span><b>' + esc(m.title) + '</b>'
        + '<span class="sm dim" style="margin-left:auto">' + esc(m.date) + '</span></div>'
        + '<p class="sm" style="line-height:1.8;margin:7px 0 0">' + esc(m.body) + '</p>'
        + (eligible ? '<p class="sm" style="margin:7px 0 0;color:var(--primary)"><b>你可能符合该岗位部分资格条件</b>'
            + '（职级层次接近）；是否进入组织方案由年限、经历、专业匹配、考核、廉洁回避与班子结构综合研究，不代表即将晋升。</p>' : '')
        + '</div>';
    }).join('');
    showModal(msgs.length > 1 ? '重要人事动态 ×' + msgs.length : '重要人事动态',
      '<p class="sm dim" style="margin:0 0 10px">正厅及以上岗位变化提醒（与你本人/本省/本系统相关优先）。'
      + '免职、降职、处分形成的空缺不播放庆祝动画。关闭动画后仍可在岗位动态·消息中心查看。</p>' + rows,
      [{ n: '逐条查看（消息中心）', c: 'primary', fn: function () { VAC.openMsgs(g); } },
       { n: motion(g) === 'full' ? '跳过，稍后看' : '知道了' }]);
  };
  VAC.openMsgs = function (g) {
    VAC.ensure(g);
    var msgs = (g.vac.msgs || []).slice();
    var rows = msgs.length ? msgs.map(function (m) {
      return '<button data-vacmsg="' + m.id + '" style="display:block;width:100%;text-align:left;border:1px solid var(--border);'
        + 'border-radius:12px;padding:11px 12px;margin-bottom:8px;background:' + (m.read ? '#fff' : 'var(--primary-light)')
        + ';cursor:pointer;min-height:44px">'
        + '<span style="display:flex;gap:7px;align-items:center;flex-wrap:wrap">'
        + (m.read ? '' : '<span style="width:8px;height:8px;border-radius:50%;background:var(--danger);flex:none"></span>')
        + '<b>' + esc(m.title) + '</b><span class="tag">' + lvName(m.levelNum) + '</span>'
        + '<span class="sm dim" style="margin-left:auto">' + esc(m.date) + '</span></span>'
        + '<span class="sm dim" style="display:block;line-height:1.7;margin-top:5px">' + esc(m.body) + '</span></button>';
    }).join('') : '<p class="sm dim">暂无正厅及以上人事动态消息。岗位空缺、退休、正式补位与跨地区交流会在此留存。</p>';
    showModal('消息中心 · 重要人事动态',
      '<p class="sm dim" style="margin:0 0 10px">未读 ' + VAC.unreadCount(g) + ' 条。全国其他地区一般动态只进纪事与消息中心，不连续弹窗阻断操作。</p>' + rows,
      [{ n: '全部标为已读', fn: function () {
          (g.vac.msgs || []).forEach(function (m) { m.read = true; });
          document.querySelectorAll('.vacBadge').forEach(function (b) { b.remove(); });
          if (window.__saveSoon) __saveSoon();
          requestAnimationFrame(function () { if (window.__render) __render(); });
        } },
       { n: '关闭', c: 'primary' }]);
  };

  /* ---------- 岗位详情 / 收藏 ---------- */
  VAC.openPost = function (g, postId) {
    VAC.ensure(g);
    var post = g.vac.posts[postId];
    if (!post) return;
    var fav = (g.vac.favs || []).indexOf(postId) >= 0;
    var steps = stepsFor(post);
    var eligible = VACANT_STATUS[post.status] && post.levelNum === playerLvNum(g) + 1;
    var former = (post.former || []).map(function (f) {
      return '<div class="kv"><span>' + esc(f.name) + '</span><span class="sm dim">任至 ' + esc(f.until) + ' · ' + esc(f.reason) + '</span></div>';
    }).join('') || '<p class="sm dim" style="margin:4px 0">暂无历任记录（本局开始记录）</p>';
    var body = '<div style="line-height:1.85">'
      + '<div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center"><b style="font-size:17px">'
      + esc(post.area + post.title) + '</b><span class="tag">' + esc(post.level) + '</span>'
      + '<span class="tag">' + esc(post.status) + '</span>'
      + (fav ? '<span class="tag" style="background:#fdf0e8;color:#a5463e">已收藏关注</span>' : '') + '</div>'
      + '<div class="kv"><span>机构</span><span>' + esc(post.org) + '（' + esc(post.spec) + '）</span></div>'
      + '<div class="kv"><span>职数</span><span>' + post.quota + ' 名</span></div>'
      + '<div class="kv"><span>现任</span><span>' + (post.holderName ? esc(post.holderName) : '<b style="color:var(--warning)">空缺</b>') + '</span></div>'
      + (post.hostName ? '<div class="kv"><span>主持工作</span><span>由' + esc(post.hostTitle + post.hostName)
          + '主持工作（非正式任职，该岗位为' + esc(post.title) + '，主持者暂代行职责）</span></div>' : '')
      + (VACANT_STATUS[post.status]
          ? '<div class="kv"><span>空缺日期</span><span>' + esc(post.vacDate) + '</span></div>'
            + '<div class="kv"><span>空缺原因</span><span>' + esc(post.vacReason) + '</span></div>'
            + (function () { var m = String(post.vacDate || '').match(/(\d+)年(\d+)月/);
                var mo = m ? Math.max(0, absM(g) - (Number(m[1]) * 12 + Number(m[2]))) : 0;
                return '<div class="kv"><span>空缺已持续</span><span>' + mo + ' 个月'
                  + (mo > 12 ? '（超过 12 个月长期空缺，组织加快酝酿）' : '') + '</span></div>'; })()
            + '<div class="kv"><span>补位程序</span><span>' + esc(post.stage || steps[0]) + '</span></div>'
            + '<p class="sm dim" style="margin:6px 0">程序：' + steps.join(' → ')
            + '。退休与补位之间保留时间差，无人选或程序未完成时继续空缺。</p>' : '')
      + '<div class="kv"><span>任免机关</span><span>' + esc(post.organ) + '</span></div>'
      + '<p class="sm" style="margin:8px 0 2px"><b>岗位职责</b>：' + esc(post.duty || '主持本单位全面工作') + '</p>'
      + '<p class="sm" style="margin:2px 0"><b>任职资格</b>：' + esc(post.qual) + '</p>'
      + (eligible ? '<p class="sm" style="color:var(--primary);margin:8px 0"><b>你可能符合该岗位部分资格条件</b>'
          + '（职级层次接近）。空缺不是点击申请就能上任：组织按年限、经历、专业匹配、考核实绩、廉洁回避、管理权限与班子结构形成方案，你也可能未被选用而由其他干部补上。</p>'
        : VACANT_STATUS[post.status]
          ? '<p class="sm dim" style="margin:8px 0">与你当前职级层次' + (post.levelNum > playerLvNum(g) + 1 ? '差距较大，尚不具备任职资格' : '不匹配或已有更高层次安排')
            + '，不能点击上任。收藏、送礼、跑官都不能直接获得岗位。</p>' : '')
      + '<h4 style="margin:12px 0 4px">历任负责人</h4>' + former
      + '<p class="sm dim" style="margin:10px 0 0">退休、免职人员移出现任班子，但保留人物卡与历史班子记录，不删除人物。'
      + '普通科员空缺通过考录、选调、转任补充；领导岗位通过组织任用程序补充。</p></div>';
    var _noticeWasOpen = !!document.getElementById('apptNoticeModal');
    if (_noticeWasOpen) document.getElementById('apptNoticeModal').remove();
    showModal('岗位详情', body, [
      { n: fav ? '取消收藏' : '收藏关注', fn: function () {
          var i = g.vac.favs.indexOf(postId);
          if (i >= 0) g.vac.favs.splice(i, 1); else g.vac.favs.push(postId);
          saveRender();
          toastMsg(i >= 0 ? '已取消收藏' : '已收藏关注：只能查看职责资格与人员变化，组织程序决定任用');
        } },
      { n: '返回', c: 'primary', fn: function () {
          if (_noticeWasOpen && window.NOTICES) setTimeout(function () { NOTICES.open(g, 'vac'); }, 0);
        } }]);
  };

  /* ---------- 岗位动态页 ---------- */
  VAC._lists = function (g) {
    VAC.ensure(g);
    var all = postsOf(g);
    var soon = all.filter(function (p) {
      return p.status === '在岗' && p.holderSnap && p.holderId !== 'player'
        && retireAge(p.holderSnap, p) - effAge(g, p) <= 2;
    });
    var recent = (g.vac.chronicle || []).filter(function (c) {
      return /任职|提拔|转任|交流/.test(c.type) && absW(g) - (c.absWeek || 0) <= 12;
    });
    var lists = {
      vacant: all.filter(function (p) { return VACANT_STATUS[p.status]; }),
      soon: soon,
      host: all.filter(function (p) { return p.status === '空缺但有人主持工作'; }),
      recent: recent.map(function (c) { return g.vac.posts[c.postId]; }).filter(Boolean),
      mine: all.filter(function (p) {
        return (g.vac.favs || []).indexOf(p.postId) >= 0
          || (VACANT_STATUS[p.status] && p.levelNum >= playerLvNum(g) + 1
              && p.levelNum <= playerLvNum(g) + 2)
          || (p.status === '在岗' && p.holderSnap && retireAge(p.holderSnap, p) - effAge(g, p) <= 2
              && p.levelNum === playerLvNum(g) + 1);
      }),
      all: all,
    };
    return { lists: lists, soon: soon };
  };
  var VAC_CHIPS = [['vacant', '当前空缺'], ['soon', '即将退休'], ['host', '主持工作'],
    ['recent', '近期补位'], ['mine', '与本人发展相关'], ['all', '全部岗位']];
  /* 未婚式底部弹窗列表：紧凑行，点整行看岗位详情，星标收藏 */
  VAC.sheetHtml = function (g) {
    var d = VAC._lists(g), lists = d.lists, soon = d.soon;
    var filter = window.__vacFilter || 'vacant';
    var list = lists[filter] || lists.vacant;
    var seen = {};
    list = list.filter(function (x) { if (seen[x.postId]) return false; seen[x.postId] = 1; return true; });
    var rows = list.length ? list.map(function (x) {
      var fav = (g.vac.favs || []).indexOf(x.postId) >= 0;
      var vacant = VACANT_STATUS[x.status];
      var retireIn = x.holderSnap ? retireAge(x.holderSnap, x) - effAge(g, x) : null;
      var sub2 = vacant
        ? '空缺于 ' + esc(x.vacDate) + '（' + esc(x.vacReason) + '）'
          + (x.hostName ? ' · ' + esc(x.hostTitle + x.hostName) + '主持' : '')
          + ' · ' + esc(x.stage || '组织酝酿人选方案')
        : '现任 ' + esc(x.holderName) + '（' + effAge(g, x) + '岁）'
          + (retireIn != null && retireIn <= 2 ? ' · 距退休约' + Math.max(0, retireIn) + '年' : '');
      return '<div class="vacRow" style="display:flex;gap:9px;align-items:center;width:100%;border:1px solid #E7E0D4;'
        + 'border-radius:11px;padding:9px 11px;margin-bottom:8px;background:#FFFDF8;box-sizing:border-box">'
        + '<button data-vacpost="' + esc(x.postId) + '" style="display:flex;gap:9px;align-items:center;flex:1;'
        + 'min-width:0;text-align:left;border:0;background:transparent;cursor:pointer;min-height:44px;padding:0">'
        + '<span style="width:40px;height:46px;border-radius:8px;display:grid;place-items:center;flex:none;font-size:12.5px;'
        + (vacant ? 'border:1px dashed #C9CDD6;color:var(--warning);background:#fffdf5'
                  : 'background:var(--primary-light);color:var(--primary)') + '">'
        + (vacant ? '空缺' : esc((x.holderName || '').slice(0, 2))) + '</span>'
        + '<span style="min-width:0;flex:1"><b>' + esc(x.area + x.title) + '</b> '
        + '<span class="tag">' + esc(x.level) + '</span> <span class="tag">' + esc(x.status) + '</span>'
        + '<span style="display:block" class="sm dim">' + esc(x.org) + ' · 职数' + x.quota + '</span>'
        + '<span style="display:block" class="sm dim">' + sub2 + '</span></span>'
        + '<span style="flex:none;color:#8A827B;font-size:20px">›</span></button>'
        + '<button class="btn sm" data-vacfav="' + esc(x.postId) + '" aria-label="收藏" '
        + 'style="min-height:44px;flex:none">' + (fav ? '★' : '☆') + '</button></div>';
    }).join('') : '<p class="sm dim">该筛选下暂无岗位。空缺受职数与组织运行逻辑限制，不会随机清空班子。</p>';
    return '<p class="sm dim" style="margin:0 0 8px">当前空缺 ' + lists.vacant.length + ' 个 · 主持工作 '
      + lists.host.length + ' 个 · 即将退休 ' + soon.length + ' 人。点岗位看详情；收藏只能查看职责、资格和人员变化，'
      + '不能直接获得岗位，最终由组织程序决定。</p>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">'
      + VAC_CHIPS.map(function (c) {
          return '<button class="btn sm ' + (filter === c[0] ? 'primary' : '') + '" data-vacfilter="' + c[0]
            + '" style="min-height:44px">' + c[1] + '</button>';
        }).join('')
      + '<button class="btn sm" data-vacmsgs="1" style="min-height:44px">消息中心'
      + (VAC.unreadCount(g) ? '（未读' + VAC.unreadCount(g) + '）' : '') + '</button>'
      + '<button class="btn sm" data-vacchron="1" style="min-height:44px">任免归档</button></div>'
      + (window.__vacShowChron ? VAC.chronicleHtml(g) : rows);
  };
  VAC.page = function (g) {
    var d = VAC._lists(g), lists = d.lists, soon = d.soon;
    var filter = window.__vacFilter || 'vacant';
    var chips = VAC_CHIPS;
    var list = lists[filter] || lists.vacant;
    var seen = {};
    list = list.filter(function (p) { if (seen[p.postId]) return false; seen[p.postId] = 1; return true; });
    var cards = list.length ? list.map(function (p) {
      var fav = (g.vac.favs || []).indexOf(p.postId) >= 0;
      var vacant = VACANT_STATUS[p.status];
      var retireIn = p.holderSnap ? retireAge(p.holderSnap, p) - effAge(g, p) : null;
      return '<div style="border:1px solid var(--border);border-radius:14px;padding:12px;margin-bottom:10px;background:#fff">'
        + '<div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap">'
        + '<span style="width:40px;height:46px;border-radius:8px;display:grid;place-items:center;flex:none;font-weight:400;font-size:12.5px;'
        + (vacant ? 'border:1px dashed #C9CDD6;color:var(--warning);background:#fffdf5'
                  : 'background:var(--primary-light);color:var(--primary)') + '">'
        + (vacant ? '空缺' : esc((p.holderName || '').slice(0, 2))) + '</span>'
        + '<span style="min-width:0;flex:1"><b>' + esc(p.area + p.title) + '</b>'
        + '<span class="sm dim" style="display:block">' + esc(p.org) + ' · ' + esc(p.level) + ' · 职数' + p.quota + '</span></span>'
        + '<span class="tag">' + esc(p.status) + '</span></div>'
        + '<div class="sm" style="line-height:1.75;margin-top:7px">'
        + (vacant
            ? '空缺于 ' + esc(p.vacDate) + '（' + esc(p.vacReason) + '）'
              + (p.hostName ? '<br>由' + esc(p.hostTitle + p.hostName) + '主持工作（非正式任职）' : '')
              + '<br>补位程序：' + esc(p.stage || '组织酝酿人选方案')
            : '现任 ' + esc(p.holderName) + '（' + effAge(g, p) + '岁）'
              + (retireIn != null && retireIn <= 2 ? ' · <b style="color:var(--warning)">距退休年龄约' + Math.max(0, retireIn) + '年</b>' : ''))
        + '</div>'
        + '<div style="display:flex;gap:8px;margin-top:9px">'
        + '<button class="btn sm primary" data-vacpost="' + esc(p.postId) + '" style="flex:1;min-height:44px">岗位详情</button>'
        + '<button class="btn sm" data-vacfav="' + esc(p.postId) + '" style="min-height:44px">' + (fav ? '★ 已收藏' : '☆ 收藏') + '</button>'
        + '</div></div>';
    }).join('') : '<p class="sm dim">该筛选下暂无岗位。空缺受职数与组织运行逻辑限制，不会随机清空班子；关键领导岗位不宜大面积空缺。</p>';
    return '<div class="card"><div class="ch"><span class="ic">岗</span><h3>岗位动态</h3>'
      + '<span class="tail">岗位与人物分离 · 空缺先行 · 程序补位</span></div>'
      + '<p class="sm dim" style="margin:0 0 10px">当前空缺 ' + lists.vacant.length + ' 个 · 主持工作 '
      + lists.host.length + ' 个 · 即将退休 ' + soon.length + ' 人。收藏只能查看职责、资格和人员变化，'
      + '不能通过收藏、送礼或跑官直接获得岗位，最终由组织程序决定。</p>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">'
      + chips.map(function (c) {
          return '<button class="btn sm ' + (filter === c[0] ? 'primary' : '') + '" data-vacfilter="' + c[0]
            + '" style="min-height:44px">' + c[1] + '</button>';
        }).join('')
      + '<button class="btn sm" data-vacmsgs="1" style="min-height:44px">消息中心'
      + (VAC.unreadCount(g) ? '（未读' + VAC.unreadCount(g) + '）' : '') + '</button>'
      + '<button class="btn sm" data-vacchron="1" style="min-height:44px">任免归档</button>'
      + '</div>'
      + (window.__vacShowChron ? VAC.chronicleHtml(g) : cards)
      + '</div>';
  };

  /* ---------- 履历纪事（筛选） ---------- */
  VAC.chronicleHtml = function (g) {
    VAC.ensure(g);
    var f = window.__vacChronFilter || { scope: '', type: '', kw: '' };
    var all = (g.vac.chronicle || []).slice();
    /* 玩家本人变动并入同一纪事（careerLog 已有记录不重复造） */
    var playerRecs = (g.careerLog || []).map(function (r) {
      return { date: r.date, personName: g.player.name, personId: 'player',
        fromTitle: r.from, toTitle: r.to, type: r.type, area: (g.player.position || {}).county || '',
        scope: 'district', org: r.toUnit || '', reason: r.breakBasis || '',
        text: r.date + '，' + g.player.name + '：' + (r.from || '—') + ' → ' + (r.to || '—') + '（' + r.type + '）。',
        player: true };
    });
    var merged = all.concat(playerRecs);
    var types = [];
    merged.forEach(function (c) { if (types.indexOf(c.type) < 0) types.push(c.type); });
    var list = merged.filter(function (c) {
      if (f.scope && c.scope !== f.scope) return false;
      if (f.type && c.type !== f.type) return false;
      if (f.kw && (c.personName + c.fromTitle + c.toTitle + c.area + c.org + c.text).indexOf(f.kw) < 0) return false;
      return true;
    });
    var rows = list.slice(0, 100).map(function (c) {
      return '<div class="chronRow" style="border:1px solid var(--border);border-radius:12px;padding:11px 12px;margin-bottom:8px;background:#fff">'
        + '<div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center"><b>' + esc(c.personName) + '</b>'
        + '<span class="tag">' + esc(c.type) + '</span>'
        + (c.player ? '<span class="tag" style="background:var(--primary-light);color:var(--primary)">本人</span>' : '')
        + '<span class="sm dim" style="margin-left:auto">' + esc(c.date) + '</span></div>'
        + '<p class="sm" style="line-height:1.8;margin:6px 0 0">' + esc(c.text || ((c.fromTitle || '—') + ' → ' + (c.toTitle || '—'))) + '</p>'
        + '<p class="sm dim" style="margin:4px 0 0">任免机关：' + esc(c.organ || (window.__FIX3B ? __FIX3B.organFallback() : '中共地方党委组织部'))
        + (c.proc ? ' · 程序：' + esc(c.proc) : '')
        + (c.vacated ? ' · 原岗位因此空缺' : '') + '</p></div>';
    }).join('') || '<p class="sm dim">该筛选下暂无纪事。正式任职、兼任、交流、退休、免职都会写入此处。</p>';
    return '<div style="border-top:1px dashed var(--border);padding-top:10px;margin-top:4px">'
      + '<b>任免归档</b> <span class="sm dim">事件文档归档（非个人履历）· 共 ' + merged.length + ' 条（NPC ' + all.length
      + ' + 本人 ' + playerRecs.length + '，保留上限500条）· 显示 ' + Math.min(100, list.length) + ' 条</span>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:9px 0">'
      + '<select data-vacchronscope style="min-height:44px;flex:1;min-width:100px">'
      + [['', '全部地区'], ['province', DIVADAPT.tierLabels((window.G && G.player && G.player.position) || {})[0]], ['city', DIVADAPT.tierLabels((window.G && G.player && G.player.position) || {})[1]], ['district', DIVADAPT.tierLabels((window.G && G.player && G.player.position) || {})[2]]].map(function (o) {
          return '<option value="' + o[0] + '"' + (f.scope === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select>'
      + '<select data-vacchrontype style="min-height:44px;flex:1;min-width:100px"><option value="">全部变动类型</option>'
      + types.map(function (t) {
          return '<option value="' + esc(t) + '"' + (f.type === t ? ' selected' : '') + '>' + esc(t) + '</option>';
        }).join('') + '</select>'
      + '<input data-vacchronkw placeholder="搜人物 / 机构" value="' + esc(f.kw) + '" style="min-height:44px;flex:2;min-width:130px">'
      + '</div>' + rows + '</div>';
  };

  /* ---------- 提拔卡补充：领导职务 vs 职级晋升 ---------- */
  VAC.promoNoteHtml = function (g) {
    VAC.ensure(g);
    var lv = g.player.level || 0;
    var nextLvNum = playerLvNum(g) + 1;
    var vacs = postsOf(g).filter(function (p) {
      return VACANT_STATUS[p.status] && p.levelNum === nextLvNum;
    });
    var tenureOk = (g.player.tenureInLevel || 0) >= 24;
    return '<div style="border:1px solid var(--border);border-radius:12px;padding:11px 12px;margin-top:10px;background:#fff">'
      + '<b>领导职务任用与职级晋升分开</b>'
      + '<p class="sm" style="line-height:1.8;margin:6px 0 0">领导职务须有真实岗位空缺（或主持岗位正式配备、增设职数、交流腾岗）'
      + '并走完整组织程序；当前下一职级（' + lvName(nextLvNum) + '）真实空缺 <b>' + vacs.length + ' 个</b>'
      + (vacs.length ? '：' + vacs.slice(0, 3).map(function (p) { return esc(p.area + p.title); }).join('、')
          + '。组织从少量空缺中按年限、经历、专业匹配、考核、廉洁回避、管理权限与班子结构形成1—3个方案，不随机抽14—18个；未被选用时岗位可由其他干部补上。'
        : '。没有空缺时即使绩效好、年限够也只代表进入组织视野，不能凭空获得领导职务。')
      + '<br>职级晋升是另一条线：' + (tenureOk
          ? '你任现职年限已较长，组织考核时可按职级晋升并转任办理（调研员等序列），职级提高不等于担任更高领导职务。'
          : '任现职年限积累后，组织考核时可考虑职级晋升；职级提高不等于担任更高领导职务。')
      + '破格提拔同样不能绕过职数、组织程序与不得越两级。</p>'
      + '<button class="btn sm" data-vacgoto="1" style="min-height:44px;margin-top:8px">查看岗位动态（空缺 / 主持 / 即将退休）</button>'
      + '</div>';
  };

  /* ---------- 底册渲染叠加：空缺席位 / 部门负责人 ---------- */
  if (window.REG && REG.team && !REG.__vacWrapped) {
    var _team = REG.team;
    REG.team = function (g, scope, prov, city, county) {
      var team = _team(g, scope, prov, city, county);
      try {
        if (g && g.vac && g.vac.posts && team && team.byKey) {
          Object.keys(team.byKey).forEach(function (key) {
            var post = g.vac.posts[scope + '|' + team.path + '|' + key];
            if (post && post.status === '在岗' && post.holderSnap
                && post.holderId !== 'player' && team.byKey[key].name !== post.holderName) {
              team.byKey[key] = Object.assign({}, team.byKey[key], post.holderSnap, {
                personId: post.holderId, name: post.holderName, title: post.title,
                level: post.level, levelNum: post.levelNum, org: post.org,
                mainPost: team.byKey[key].mainPost || { title: post.title, org: post.org, area: post.area,
                  start: '', end: '', organ: post.organ, preside: !/副/.test(post.title) },
                concurrentPosts: (post.concTemplate || team.byKey[key].concurrentPosts || []).slice(),
              });
            }
            if (post && VACANT_STATUS[post.status]) {
              var orig = team.byKey[key];
              team.byKey[key] = Object.assign({}, orig, {
                personId: 'vacant:' + post.postId, name: '空缺', vacant: true,
                vacPostId: post.postId, vacReason: post.vacReason, vacDate: post.vacDate,
                hostName: post.hostName, hostTitle: post.hostTitle, age: 0,
                title: post.title, level: post.level, levelNum: post.levelNum,
                duty: post.duty, supervise: post.duty, org: post.org,
                mainPost: orig.mainPost || { title: post.title, org: post.org, area: post.area,
                  start: '', end: '', organ: post.organ, preside: false },
                concurrentPosts: (post.concTemplate || orig.concurrentPosts || []).slice(),
              });
            }
          });
          (team.cols || []).forEach(function (col) {
            col.seats = (col.seats || []).map(function (s) {
              var post = g.vac.posts[scope + '|' + team.path + '|' + s.postKey];
              if (post && post.status === '在岗' && post.holderSnap
                  && post.holderId !== 'player' && s.name !== post.holderName) {
                return Object.assign({}, s, post.holderSnap, {
                  personId: post.holderId, name: post.holderName,
                  title: s.title, level: post.level, levelNum: post.levelNum,
                });
              }
              if (post && VACANT_STATUS[post.status]) {
                return Object.assign({}, s, {
                  personId: 'vacant:' + post.postId, name: '空缺', vacant: true,
                  vacPostId: post.postId, vacReason: post.vacReason, vacDate: post.vacDate,
                  hostName: post.hostName, hostTitle: post.hostTitle, age: 0,
                  title: s.title, concCount: 0, seatRole: '空缺',
                });
              }
              return s;
            });
            (col.depts || []).forEach(function (d) {
              var post = g.vac.posts[scope + '|' + team.path + '|dept:' + d.name];
              if (post && VACANT_STATUS[post.status] && d.head) {
                d.head = Object.assign({}, d.head, {
                  personId: 'vacant:' + post.postId, name: '空缺'
                    + (post.hostName ? '（' + post.hostName + '主持）' : ''),
                  vacant: true, vacPostId: post.postId, deptRole: '空缺',
                });
              } else if (post && post.status === '在岗' && d.head
                         && post.holderId && d.head.personId !== post.holderId
                         && post.holderSnap) {
                d.head = Object.assign({}, d.head, post.holderSnap, {
                  deptTitle: post.title, deptRole: post.concurrentSeat ? '兼任' : '主职',
                });
              }
              /* 班子成员兼任部门首长: 与席位同一人(组织部部长等), 不再部门另造一人 */
              if (d.head && d.head.postKey && team.byKey[d.head.postKey]
                  && team.byKey[d.head.postKey].personId !== d.head.personId) {
                d.head = Object.assign({}, team.byKey[d.head.postKey], {
                  deptTitle: d.head.deptTitle, deptRole: d.head.deptRole });
              }
            });
          });
        }
      } catch (e) {}
      return team;
    };
    REG.__vacWrapped = true;
  }

  /* ---------- 月推进钩子 ---------- */
  if (window.REL && REL.afterAdvance && !REL.__vacWrapped) {
    var _after = REL.afterAdvance;
    REL.afterAdvance = function () {
      _after();
      try { if (window.G) { VAC.tick(window.G); saveRender(); } } catch (e) {}
    };
    REL.__vacWrapped = true;
  }
  if (window.__advanceWeek && !window.__vacWeekWrapped) {
    var _adv = window.__advanceWeek;
    window.__advanceWeek = function () {
      var r = _adv();
      try { if (window.G) VAC.tick(window.G); } catch (e) {}
      return r;
    };
    window.__vacWeekWrapped = true;
  }

  /* ---------- 全局委托 ---------- */
  document.addEventListener('click', function (e) {
    var g = window.G; if (!g || !g.player) return;
    var t = e.target;
    function closest(sel) { return t.closest ? t.closest(sel) : null; }
    var el;
    if ((el = closest('[data-vacgoto]'))) {
      /* 岗位动态只留任免通知页签一个入口 */
      if (window.NOTICES) NOTICES.open(g, 'vac');
      return;
    }
    if ((el = closest('[data-vacfilter]'))) {
      window.__vacFilter = el.getAttribute('data-vacfilter');
      window.__vacShowChron = false;
      saveRender(); return;
    }
    if ((el = closest('[data-vacchron]'))) {
      window.__vacShowChron = !window.__vacShowChron;
      saveRender(); return;
    }
    if ((el = closest('[data-vacmsgs]'))) { VAC.openMsgs(g); return; }
    if ((el = closest('[data-vacmsg]'))) {
      var id = el.getAttribute('data-vacmsg');
      (g.vac.msgs || []).forEach(function (m) { if (m.id === id) m.read = true; });
      VAC.openMsgs(g); saveRender(); return;
    }
    if ((el = closest('[data-vacfav]'))) {
      e.stopPropagation();
      var postId = el.getAttribute('data-vacfav');
      VAC.ensure(g);
      var i = g.vac.favs.indexOf(postId);
      if (i >= 0) g.vac.favs.splice(i, 1); else g.vac.favs.push(postId);
      toastMsg(i >= 0 ? '已取消收藏' : '已收藏关注：组织程序决定任用，收藏不产生资格');
      saveRender(); return;
    }
    if ((el = closest('[data-vacpost]'))) {
      VAC.openPost(g, el.getAttribute('data-vacpost')); return;
    }
    if ((el = closest('[data-orgvac]'))) {
      var v = decodeURIComponent(el.getAttribute('data-orgvac') || '');
      if (v.indexOf('|') >= 0) {
        e.stopPropagation(); e.preventDefault();
        VAC.openPost(g, v);
      }
    }
  }, true);
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    window.__vacChronFilter = window.__vacChronFilter || { scope: '', type: '', kw: '' };
    if (t.hasAttribute('data-vacchronscope')) { window.__vacChronFilter.scope = t.value; saveRender(); }
    if (t.hasAttribute('data-vacchrontype')) { window.__vacChronFilter.type = t.value; saveRender(); }
  }, true);
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.hasAttribute && t.hasAttribute('data-vacchronkw')) {
      window.__vacChronFilter = window.__vacChronFilter || { scope: '', type: '', kw: '' };
      window.__vacChronFilter.kw = t.value;
      /* 输入不整页重绘以免失焦：仅更新纪事区由下一次渲染生效，提示回车筛选 */
    }
  }, true);
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && t.hasAttribute && t.hasAttribute('data-vacchronkw') && e.key === 'Enter') {
      e.preventDefault(); saveRender();
    }
  }, true);

  /* ---------- 自检 21 ---------- */
  if (window.REG && REG.selfcheck && !REG.__vacSelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var errors = [];
      try {
        VAC.ensure(g);
        var all = postsOf(g);
        if (!all.length) errors.push('岗位表为空');
        var vacant = all.filter(function (p) { return VACANT_STATUS[p.status]; });
        if (!vacant.length) errors.push('开局无真实空缺（不应人人满员）');
        if (vacant.length > Math.max(24, all.length * 0.18)) errors.push('空缺过多（' + vacant.length + '/' + all.length + '，疑似随机清空班子）');
        var districtVac = vacant.filter(function (p) { return p.scope === 'district'; });
        var soon = all.filter(function (p) {
          return p.status === '在岗' && p.holderSnap
            && retireAge(p.holderSnap, p) - effAge(g, p) <= 2;
        });
        if (!districtVac.length && !soon.length)
          errors.push('玩家所在地区无空缺/即将空缺的中长期目标岗位');
        /* 唯一性：同一唯一岗位不双任职；一人不占两个主职席位（兼任席位除外） */
        var holderCount = {};
        all.forEach(function (p) {
          if (p.status === '在岗') {
            if (!p.holderId) errors.push('在岗岗位无现任：' + p.area + p.title);
            if (!p.concurrentSeat && p.kind === 'seat' && p.holderId !== 'player') {
              holderCount[p.holderId] = (holderCount[p.holderId] || 0) + 1;
              if (holderCount[p.holderId] > 1)
                errors.push('同一人占两个主职席位：' + p.holderName + '（' + p.area + p.title + '）');
            }
          }
          if (VACANT_STATUS[p.status] && p.holderId)
            errors.push('空缺岗位仍有现任：' + p.area + p.title + ' / ' + p.holderName);
          if (p.status === '空缺但有人主持工作') {
            if (!p.hostName) errors.push('主持工作岗位无主持人：' + p.area + p.title);
            if (p.hostId && p.hostId === p.holderId) errors.push('主持者被误写为正式任职：' + p.title);
          }
          if (!p.postId || !p.organ || !p.qual || p.quota == null)
            errors.push('岗位字段不全（postId/任免机关/资格/职数）：' + p.title);
        });
        /* 补位程序与时间差 */
        vacant.forEach(function (p) {
          if (!p.stage) errors.push('空缺岗位无补位程序阶段：' + p.area + p.title);
          if (!p.vacDate || !p.vacReason) errors.push('空缺岗位无日期/原因：' + p.area + p.title);
        });
        /* 玩家提拔空缺必须可追溯 postId */
        if (g.vacancy && g.vacancy.job && !g.vacancy.job.postId)
          errors.push('玩家提拔目标空缺无 postId（不可追溯真实岗位）');
        if (g.vacancy && g.vacancy.job && g.vacancy.job.postId
            && !g.vac.posts[g.vacancy.job.postId])
          errors.push('玩家提拔目标 postId 不在岗位表');
        /* 纪事字段 */
        (g.vac.chronicle || []).slice(0, 30).forEach(function (c) {
          if (!c.date || !c.personName || !c.type || !c.organ)
            errors.push('履历纪事字段不全：' + (c.text || c.type));
        });
        /* 正厅以上动态进消息中心 */
        var highVac = vacant.filter(function (p) { return p.levelNum >= 6; });
        highVac.forEach(function (p) {
          var has = (g.vac.msgs || []).some(function (m) { return m.postId === p.postId; });
          if (!has) errors.push('正厅及以上空缺无消息中心记录：' + p.area + p.title);
        });
        if (typeof VAC.tick !== 'function' || typeof VAC.page !== 'function')
          errors.push('岗位动态/月推进缺失');
      } catch (err) { errors.push('自检异常：' + err.message); }
      items.push({ id: 21, name: '岗位空缺/退休补位/组织任用（岗位表唯一性·主持不误写·补位程序时间差·提拔空缺postId·纪事消息）',
        pass: !errors.length, errors: errors.slice(0, 12) });
      return items;
    };
    REG.__vacSelfWrapped = true;
  }

  /* 动效样式 */
  
  
  

  if (window.G && window.G.player && window.G.player.position) {
    try { VAC.ensure(window.G); } catch (e) {}
  }
})();

;

/* ============================================================
   人物卡 / 婚恋候选 / 弹窗状态修复包
   根因（郑雅静串人）：
   1) 相亲候选是独立生成对象（EX.makeCandidate），不在 REG 底册；
      姓名池仅 10 姓×10 名，与底册干部同名概率高。
   2) 人生页 personRow 姓名/头像本身不可点，靠 __linkNames 全站
      人名自动链接把姓名文本包成 data-cardname（只带姓名+职务，
      职务映射先到先得、候选最后加入被同名干部覆盖）；
      __openByName 再按姓名优先查组织架构席位、其次 PL 名单、
      最后才 ROM.allNpcs（不含候选），找不到还兜底造一个
      sex:'男' 的假人，并把候选职业「军警」覆盖为 title。
      于是列表是候选本人（女25岁），卡片是同名席位/兜底假人
      （男45岁），性格/婚姻却按候选 personId 读 ROM 数据，
      出现一半对一半错。认识途径同理：卡片对象无 isCandidate，
      contactInfo 默认「共同工作/活动」。
   3) 人物卡只能点开一次：__bindCardNames 以 __cardCurName
      拦截同名点击，而该标记打开时设置、关闭从不清除。
   4) 自检21偶发双主职：县委书记高配兼市人大常委会副主任
      （hash%3==0 的种子）同一 personId 占 district sec 与
      city npcVice3 两席，VAC concurrentSeat 只查同 scope，
      跨 scope 兼任席位未标记。
   修复原则：一切打开人物卡走 personId；姓名仅作消歧辅助，
   候选/配偶优先于同名席位；找不到人不造假人；职业具体化；
   级别/职级/警衔确定性补齐；弹窗关闭完整重置状态。
   ============================================================ */
(function () {
  'use strict';
  if (window.__personFix) return;
  window.__personFix = true;
  var FIX = window.FIX = {};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function hash(str) { var h = 2166136261; str = String(str);
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0); }
  FIX.hash = hash;

  /* ---------- 职级 / 警衔口径（全站一致） ----------
     公务员（含公安民警）个人级别=职务层次（科员级/副科级…），
     职级=公务员职级序列（一级科员/四级主任科员/…/一级巡视员）；
     公安另附警衔（一级警员/三级警司/…）。事业单位候选显示
     专业技术岗+职称，企业/自由职业显示岗位类别+岗位名称。 */
  var RANK_SEQ = ['一级科员', '四级主任科员', '二级主任科员', '四级调研员',
    '二级调研员', '二级巡视员', '一级巡视员', '副部级领导职务', '正部级领导职务'];
  var POLICE_RANK = ['一级警员', '三级警司', '一级警司', '三级警督',
    '一级警督', '三级警监', '二级警监', '一级警监', '副总警监'];
  var LV_TXT = ['科员级', '副科级', '正科级', '副处级', '正处级', '副厅级', '正厅级', '副部级', '正部级'];
  FIX.levelNumOf = function (person) {
    if (!person) return 0;
    if (typeof person.levelNum === 'number') return Math.max(0, Math.min(8, person.levelNum));
    if (typeof person.lv === 'number' && person.lv > 0) return Math.min(8, person.lv);
    var t = String(person.title || person.role || '');
    if (/省委书记|省长$|正部/.test(t)) return 8;
    if (/副省长|省委常委|副部/.test(t)) return 7;
    if (/市委书记|市长$|厅长$|正厅/.test(t)) return 6;
    if (/副市长|市委常委|副厅|人大常委会副主任|政协副主席/.test(t)) return 5;
    if (/县委书记|区委书记|县长|区长|局长$|正处/.test(t)) return 4;
    if (/副县长|副区长|县委常委|区委常委|副局长|副处/.test(t)) return 3;
    if (/科长|股长|所长|大队长|主任$|正科/.test(t)) return 2;
    if (/副科长|副所长|副大队长|副主任|副科/.test(t)) return 1;
    return 0;
  };
  FIX.isPolice = function (person) {
    return /公安|派出所|警/.test(String((person && (person.org || '')) + (person && (person.title || person.role || ''))));
  };
  FIX.rankOf = function (person) {
    var lv = FIX.levelNumOf(person), age = person.age || 0;
    var rank = RANK_SEQ[lv];
    if (lv === 1 && age >= 45) rank = '三级主任科员';
    if (lv === 2 && age >= 48) rank = '一级主任科员';
    if (lv === 3 && age >= 50) rank = '三级调研员';
    if (lv === 4 && age >= 52) rank = '一级调研员';
    if (FIX.isPolice(person)) {
      var pr = POLICE_RANK[lv];
      if (lv === 0 && age >= 32) pr = '三级警司';
      if (lv === 0 && age >= 42) pr = '二级警司';
      return { level: LV_TXT[lv], rankTitle: rank + ' · 警衔' + pr, policeRank: pr };
    }
    return { level: LV_TXT[lv], rankTitle: rank, policeRank: '' };
  };
  var REAL_RANK = /科员|主任科员|调研员|巡视员|警员|警司|警督|警监|教师|医师|护士|律师|经理|主管|运营|领导职务/;
  /* 补齐级别/职级/postId/orgId（确定性、幂等；缺失时自检报错） */
  FIX.enrich = function (g, person) {
    if (!person || person.personId === 'player' || person.isPlayer) return person;
    if (person.isCandidate || /^cand\|/.test(String(person.personId || '')))
      return FIX.enrichCandidate(g, person);
    var r = FIX.rankOf(person);
    if (!person.level || person.level === '—') person.level = r.level;
    if (/高配/.test(String(person.level))) person.personalLevel = person.level;
    else if (!person.personalLevel) person.personalLevel = person.level;
    if (!person.rankTitle || person.rankTitle === '—' || !REAL_RANK.test(person.rankTitle))
      person.rankTitle = r.rankTitle;
    if (r.policeRank && !person.policeRank) person.policeRank = r.policeRank;
    if (!person.orgId && person.org) person.orgId = 'org|' + hash(person.org).toString(36);
    if (!person.postId && person.personId)
      person.postId = 'post|' + (person.postKey || hash((person.org || '') + '|' + (person.title || '')).toString(36));
    return person;
  };

  /* ---------- 候选职业具体化 ----------
     旧职业池泛称（军警/教师/医生/公务员/企业高管/律师/
     自由职业/商人子弟）→ 具体单位+具体岗位，同一字段
     role=title=主职务，org/orgId/postId/level/rankTitle 齐全。
     军人/武警/消防未建模，不再生成；公安只生成县公安局
     具体内设机构民警。 */
  var POLICE_UNITS = ['指挥中心', '刑事侦查大队', '治安管理大队', '交通警察大队',
    '网络安全保卫大队', '经济犯罪侦查大队', '驻地派出所'];
  FIX.concretize = function (g, c) {
    if (!c) return c;
    /* 幂等：已具体化（kind+具体单位+具体岗位）不再按新标题重选单位，
       否则每次 enrich 哈希变化，刑侦/网安/经侦之间跳，列表卡片不一致 */
    if (c.kind && c.org && c.title
      && !/^(军警|教师|医生|公务员|企业高管|律师|自由职业|商人子弟|学校教师|医院医生|机关公务员|企业经理|执业律师|自由职业者|公安民警|家族企业主管)$/.test(String(c.title))) {
      if (!c.role) c.role = c.title;
      if (!c.orgId) c.orgId = 'org|' + hash(c.org).toString(36);
      if (!c.postId) c.postId = 'post|cand|' + String(c.personId || hash(c.name + c.title).toString(36));
      return c;
    }
    var pos = (g && g.player && g.player.position) || {};
    var county = pos.county || '本县', city = pos.city || '本市';
    var role = String(c.role || c.title || '');
    var h = hash((c.personId || c.name || '') + '|' + role);
    var pick = function (arr) { return arr[h % arr.length]; };
    var age = c.age || 26;
    var spec = null;
    if (/军警|公安|民警|警察/.test(role)) {
      var unit = pick(POLICE_UNITS);
      spec = { kind: 'police', tag: '公安民警', org: county + '公安局' + unit,
        title: county + '公安局' + unit + '民警', edu: '本科', school: '省警察学院',
        major: '公安学', level: '科员级',
        rankTitle: (age >= 40 ? '三级主任科员' : age >= 33 ? '四级主任科员' : '一级科员')
          + ' · 警衔' + (age >= 42 ? '二级警司' : age >= 32 ? '三级警司' : '一级警员'),
        policeRank: age >= 42 ? '二级警司' : age >= 32 ? '三级警司' : '一级警员' };
    } else if (/教师|老师/.test(role)) {
      var sch = pick([county + '实验小学', county + '第一中学', county + '第二中学', county + '实验中学']);
      spec = { kind: 'teacher', tag: '教师', org: sch, title: sch + '教师',
        edu: '本科', school: '省师范大学', major: pick(['汉语言文学', '数学与应用数学', '英语', '教育学']),
        level: '事业单位专业技术岗', rankTitle: age >= 38 ? '一级教师' : '二级教师' };
    } else if (/医生|护士|医师/.test(role)) {
      var hosp = pick([county + '人民医院', county + '中医院']);
      var isDoc = h % 3 !== 0;
      spec = { kind: 'medical', tag: isDoc ? '医生' : '护士', org: hosp,
        title: hosp + (isDoc ? '主治医师' : '主管护师'),
        edu: isDoc ? '本科' : '大专', school: '省医科大学',
        major: isDoc ? '临床医学' : '护理学',
        level: '事业单位专业技术岗', rankTitle: isDoc ? '主治医师（中级职称）' : '主管护师（中级职称）' };
    } else if (/公务员|机关/.test(role)) {
      var org2 = pick([county + '政务服务中心', county + '人民政府办公室', county + '人力资源和社会保障局', county + '民政局']);
      spec = { kind: 'civil', tag: '公务员', org: org2, title: org2 + '科员',
        edu: '本科', school: pick(['省行政学院', '省财经大学', '省师范大学']),
        major: pick(['行政管理', '汉语言文学', '法学', '会计学']), level: '科员级',
        rankTitle: age >= 40 ? '三级主任科员' : age >= 33 ? '四级主任科员' : '一级科员' };
    } else if (/律师/.test(role)) {
      var firm = pick(['正衡律师事务所', '明理律师事务所', '恒信律师事务所']);
      spec = { kind: 'lawyer', tag: '律师', org: firm, title: firm + '执业律师',
        edu: '本科', school: '省政法大学', major: '法学',
        level: '社会组织专业岗位', rankTitle: '执业律师' };
    } else if (/高管|经理|企业|商人|家族/.test(role)) {
      var co = pick([city + '恒远商贸有限公司', county + '兴农实业有限公司', city + '嘉禾食品有限公司']);
      var post = /商人|家族/.test(role) ? '财务主管' : '部门经理';
      spec = { kind: 'enterprise', tag: '企业', org: co, title: co + post,
        edu: '本科', school: '省财经大学', major: pick(['工商管理', '会计学', '市场营销']),
        level: '企业岗位', rankTitle: post };
    } else if (/自由/.test(role)) {
      spec = { kind: 'freelance', tag: '自由职业', org: '自由职业（新媒体运营）',
        title: '自由职业者 · 新媒体运营', edu: '大专', school: '省传媒职业学院',
        major: '新闻传播', level: '自由职业', rankTitle: '新媒体运营' };
    }
    if (spec) {
      c.kind = spec.kind; c.tag = spec.tag; c.org = spec.org;
      c.title = spec.title; c.role = spec.title;
      if (!c.edu) c.edu = spec.edu;
      if (!c.school) c.school = spec.school;
      if (!c.major) c.major = spec.major;
      c.level = spec.level; c.personalLevel = spec.level;
      c.rankTitle = spec.rankTitle;
      if (spec.policeRank) c.policeRank = spec.policeRank;
      c.area = c.area || county;
    }
    if (!c.title) c.title = c.role || '';
    if (!c.role) c.role = c.title;
    if (!c.orgId) c.orgId = 'org|' + hash(c.org || c.title).toString(36);
    if (!c.postId) c.postId = 'post|cand|' + String(c.personId || hash(c.name + c.title).toString(36));
    return c;
  };
  FIX.enrichCandidate = function (g, c) {
    if (!c) return c;
    c.isCandidate = true;
    return FIX.concretize(g, c);
  };

  /* ---------- 权威人物解析（personId 主键） ---------- */
  FIX.allPersons = function (g) {
    var out = [], seen = {};
    function push(p, src) {
      if (!p || !p.personId || p.isPlayer || p.personId === 'player') return;
      if (seen[p.personId]) return;
      seen[p.personId] = 1;
      p.__src = p.__src || src;
      out.push(p);
    }
    (g.candidates || []).forEach(function (c) { push(FIX.enrichCandidate(g, c), 'candidate'); });
    if (g.player && g.player.spouse) push(FIX.enrichCandidate(g, g.player.spouse), 'spouse');
    if (g.romance && g.romance.partnerSnapshot) push(g.romance.partnerSnapshot, 'partner');
    if (window.ROM && ROM.allNpcs) ROM.allNpcs(g).forEach(function (p) { push(FIX.enrich(g, p), 'reg'); });
    try { if (window.RELMAP) RELMAP.roster(g).list.forEach(function (x) {
      if (x && x.rel === 'family') push(FIX.enrich(g, Object.assign({}, x,
        { title: x.title || x.relation || '亲属', tag: x.relation || '亲属' })), 'family');
    }); } catch (e) {}
    return out;
  };
  FIX.byId = function (g, personId) {
    if (!g || !personId) return null;
    if (personId === 'player') return null;
    var cand = (g.candidates || []).filter(function (c) { return c.personId === personId; })[0];
    if (cand) return FIX.enrichCandidate(g, cand);
    if (g.player.spouse && g.player.spouse.personId === personId)
      return FIX.enrichCandidate(g, g.player.spouse);
    if (g.romance && g.romance.partnerSnapshot && g.romance.partnerId === personId)
      return g.romance.partnerSnapshot;
    if (window.ROM && ROM.findPerson) {
      var p = ROM.findPerson(g, personId);
      if (p) return FIX.enrich(g, p);
    }
    return FIX.allPersons(g).filter(function (x) { return x.personId === personId; })[0] || null;
  };
  /* 姓名消歧：候选/配偶（标题吻合）优先于同名底册席位；
     多个同名时标题精确吻合优先；仍歧义取候选，其次席位。
     绝不按姓名把候选打开成同名干部。 */
  FIX.byName = function (g, name, title) {
    if (!g || !name) return null;
    var all = FIX.allPersons(g).filter(function (x) { return x.name === name; });
    if (!all.length) return null;
    if (all.length === 1) return all[0];
    var t = String(title || '');
    function titleHit(x) {
      return t && (x.title === t || x.role === t || x.tag === t
        || String(x.title || '').indexOf(t) >= 0 || t.indexOf(String(x.title || '')) >= 0);
    }
    var hit = all.filter(titleHit);
    if (hit.length === 1) return hit[0];
    var pool = hit.length ? hit : all;
    return pool.filter(function (x) { return x.isCandidate; })[0] || pool[0];
  };

  /* ---------- 打开人物卡（统一 personId 入口） ---------- */
  var origOpenCard = window.openPersonCard;
  FIX.openPerson = function (person, extra) {
    var g = window.G; if (!g || !person) return false;
    var auth = person.personId ? (FIX.byId(g, person.personId) || person) : person;
    /* 权威字段覆盖传入的残缺/串人字段（姓名性别年龄头像学历专业） */
    var p = Object.assign({}, person, auth);
    FIX.enrich(g, p);
    var pos = g.player.position || {};
    var o = Object.assign({}, extra || {});
    o.area = o.area || p.area || pos.county || '';
    o.province = o.province || pos.province || '';
    o.city = o.city || pos.city || '';
    if (o.superior === undefined) {
      o.superior = null;
      try {
        if (p.postKey && window.REG && REG.seatLeader) {
          var lead = REG.seatLeader(g, p);
          if (lead) o.superior = lead.none ? { none: true, title: lead.title } : lead;
        }
      } catch (e) {}
      if (!o.superior) o.superior = p.isCandidate
        ? { none: true, title: '非公务员系统（' + (p.org || '所在单位') + '）' }
        : { none: true, title: '上级党委（组织关系在上级党委）' };
    }
    if (!o.subordinates) {
      o.subordinates = p.isCandidate ? [] : FIX.allPersons(g).filter(function (x) {
        return x.personId !== p.personId && !x.isCandidate
          && FIX.levelNumOf(x) === FIX.levelNumOf(p) - 1
          && (x.scope || '') === (p.scope || '');
      }).slice(0, 10).map(function (x) { return { name: x.name, title: x.title, personId: x.personId }; });
    }
    if (!o.peers) {
      o.peers = p.isCandidate ? [] : FIX.allPersons(g).filter(function (x) {
        return x.personId !== p.personId && !x.isCandidate
          && FIX.levelNumOf(x) === FIX.levelNumOf(p)
          && (x.scope || '') === (p.scope || '');
      }).slice(0, 10).map(function (x) { return { name: x.name, title: x.title, personId: x.personId }; });
    }
    if (o.actions === undefined)
      o.actions = (!p.isCandidate && window.renderActionBar) ? renderActionBar(g, p) : '';
    if (!o.onAction) o.onAction = function (act, per) {
      if (window.ROM && ROM.guardPersonnel && ROM.guardPersonnel(g, p, act)) return;
      window.__closeModal && window.__closeModal();
      var info = { name: per.name, title: per.title, faction: per.faction, sex: per.sex, personId: per.personId };
      if (act === 'promote' || act === 'transfer') window.__openJobPicker && window.__openJobPicker(per.id, act, info);
      else if (act === 'fire') window.__doFire && window.__doFire(per.id, info);
      else if (act === 'recall') window.__doRecall && window.__doRecall(per.id, info);
      else if (act === 'suggest') window.__doSuggest && window.__doSuggest(per.id, info);
    };
    window.__cardCurId = p.personId || null;
    window.__cardCurName = p.name || null;
    origOpenCard(p, o);
    return true;
  };
  FIX.openById = function (personId, extra) {
    var g = window.G; if (!g) return false;
    var p = FIX.byId(g, personId);
    if (!p) { if (window.__toast) __toast('未找到该人物档案（底册已更新）'); return false; }
    return FIX.openPerson(p, extra);
  };
  /* 覆盖按姓名入口：extra.person.personId 优先，其次姓名消歧；
     找不到人不造假人（旧逻辑兜底 sex:'男' 是串人源头之一） */
  window.__openByName = function (name, title, extra) {
    var g = window.G; if (!g) return;
    extra = extra || {};
    if (extra.person && extra.person.personId) {
      var byId = FIX.byId(g, extra.person.personId);
      if (byId) { FIX.openPerson(byId, extra); return; }
      FIX.openPerson(extra.person, extra); return;
    }
    var p = FIX.byName(g, name, title);
    if (!p) { if (window.__toast) __toast('未找到「' + name + '」的人物档案'); return; }
    FIX.openPerson(p, extra);
  };
  window.__openPersonById = FIX.openById;

  /* 人名链接标注 personId：__linkNames 只带姓名时补权威 id */
  if (window.__linkNames && !window.__linkNames.__fixWrapped) {
    var origLink = window.__linkNames;
    var wrappedLink = function (root) {
      origLink(root);
      var g = window.G; if (!g || !g.player) return;
      var scope = root || document;
      Array.prototype.forEach.call(scope.querySelectorAll('[data-cardname]:not([data-cardperson])'), function (el) {
        var nm = decodeURIComponent(el.getAttribute('data-cardname') || '');
        var tl = decodeURIComponent(el.getAttribute('data-cardtitle') || '');
        var p = FIX.byName(g, nm, tl);
        if (p && p.personId) el.setAttribute('data-cardperson', encodeURIComponent(p.personId));
      });
    };
    wrappedLink.__fixWrapped = true;
    window.__linkNames = wrappedLink;
  }
  /* 人名点击：personId 优先；弹窗已开且同人则不重复弹，
     关闭后状态已重置，可反复打开（修复只能点开一次） */
  window.__bindCardNames = function (g) {
    document.querySelectorAll('[data-cardname]').forEach(function (el) {
      el.onclick = function (ev) {
        ev.stopPropagation();
        var pid = el.getAttribute('data-cardperson');
        var nm = decodeURIComponent(el.getAttribute('data-cardname') || '');
        var tl = decodeURIComponent(el.getAttribute('data-cardtitle') || '');
        var host = document.getElementById('modalHost');
        var modalOpen = host && host.querySelector('.modal');
        if (pid) {
          pid = decodeURIComponent(pid);
          if (modalOpen && window.__cardCurId === pid) return;
          FIX.openById(pid);
        } else {
          if (modalOpen && window.__cardCurName === nm && el.closest('#modalHost')) return;
          window.__openByName(nm, tl);
        }
      };
    });
  };
  /* 婚恋列表/配偶卡等显式 personId 入口（头像+姓名） */
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-fixperson]') : null;
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    var pid = decodeURIComponent(el.getAttribute('data-fixperson') || '');
    var host = document.getElementById('modalHost');
    if (host && host.querySelector('.modal') && window.__cardCurId === pid) return;
    FIX.openById(pid);
  }, true);

  /* ---------- 弹窗状态完整重置 ---------- */
  FIX.resetModalState = function () {
    window.__cardCurName = null;
    window.__cardCurId = null;
    if (document.body) {
      document.body.style.overflow = '';
      document.body.classList.remove('modal-open', 'locked', 'no-scroll');
    }
    if (document.documentElement) document.documentElement.style.overflow = '';
  };
  if (window.__closeModal && !window.__closeModal.__fixWrapped) {
    var origClose = window.__closeModal;
    var wrappedClose = function () { origClose(); FIX.resetModalState(); };
    wrappedClose.__fixWrapped = true;
    window.__closeModal = wrappedClose;
  }
  /* 关闭按钮/遮罩/底部按钮直接清 host.innerHTML 的路径：
     观察 modalHost 变空即重置（覆盖全部关闭方式） */
  function watchModal() {
    var host = document.getElementById('modalHost');
    if (!host || host.__fixWatched) return;
    host.__fixWatched = true;
    new MutationObserver(function () {
      if (!host.querySelector('.modal')) FIX.resetModalState();
    }).observe(host, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchModal);
  else watchModal();
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var host = document.getElementById('modalHost');
    if (host && host.querySelector('.modal')) { host.innerHTML = ''; FIX.resetModalState(); }
  });

  /* ---------- 婚恋：同一资格判定，列表与卡片一致 ---------- */
  if (window.ROM && ROM.eligibility && !ROM.eligibility.__fixWrapped) {
    var origElig = ROM.eligibility;
    var wrappedElig = function (g, person) {
      var auth = person && person.personId ? (FIX.byId(g, person.personId) || person) : person;
      var r = origElig(g, auth);
      r.reasons = (r.reasons || []).map(function (x) {
        return String(x).replace(/，不显示恋爱入口/g, '').replace(/。不显示恋爱互动入口。?/g, '。');
      });
      return r;
    };
    wrappedElig.__fixWrapped = true;
    ROM.eligibility = wrappedElig;
  }
  if (window.ROM && ROM.actionButtons && !ROM.actionButtons.__fixWrapped) {
    var origBtns = ROM.actionButtons;
    var wrappedBtns = function (g, person) {
      var auth = person && person.personId ? (FIX.byId(g, person.personId) || person) : person;
      var isPartner = g.romance && g.romance.partnerId === auth.personId;
      var isSpouse = g.player.spouse && g.player.spouse.personId === auth.personId;
      var el = ROM.eligibility(g, auth);
      if (!el.ok && !isPartner && !isSpouse)
        return '<div class="sm" style="margin-top:8px;color:#8a6a33">' + esc(el.reasons[0] || '不符合恋爱条件')
          + '。恋爱互动暂不开放。</div>';
      if (window.ROM && ROM.isKnown && !ROM.isKnown(g, auth) && !isPartner && !isSpouse)
        return '<div class="sm" style="margin-top:8px;color:#8a6a33">尚未正式认识：先通过培训/调研、借调、共同工作或朋友引荐认识，认识后再互动。级别只影响接触机会，不决定资格。</div>';
      return origBtns(g, auth);
    };
    wrappedBtns.__fixWrapped = true;
    ROM.actionButtons = wrappedBtns;
  }
  if (window.ROM && ROM.cardHtml && !ROM.cardHtml.__fixWrapped) {
    var origCardHtml = ROM.cardHtml;
    var wrappedCardHtml = function (person, o) {
      var g = window.G;
      var auth = person && person.personId && g ? (FIX.byId(g, person.personId) || person) : person;
      var h = origCardHtml(auth, o);
      return String(h).replace(/。不显示恋爱互动入口。/g, '。恋爱互动暂不开放，原因见上。')
        .replace(/不显示恋爱互动入口/g, '恋爱互动暂不开放');
    };
    wrappedCardHtml.__fixWrapped = true;
    ROM.cardHtml = wrappedCardHtml;
  }
  /* 候选生成/规范化即具体化；老存档清洗（不重置配偶/对象） */
  if (window.EX && EX.makeCandidate && !EX.makeCandidate.__fixWrapped) {
    var origMake = EX.makeCandidate;
    var wrappedMake = function (seed, player) {
      var c = origMake(seed, player);
      return FIX.concretize(window.G || { player: player }, c);
    };
    wrappedMake.__fixWrapped = true;
    EX.makeCandidate = wrappedMake;
  }
  if (window.ROM && ROM.normalizeCandidate && !ROM.normalizeCandidate.__fixWrapped) {
    var origNorm = ROM.normalizeCandidate;
    var wrappedNorm = function (g, c) { return FIX.enrichCandidate(g, origNorm(g, c)); };
    wrappedNorm.__fixWrapped = true;
    ROM.normalizeCandidate = wrappedNorm;
  }
  FIX.cleanSave = function (g) {
    if (!g || !g.player) return [];
    var log = g.__fixLog = g.__fixLog || [];
    var p = g.player;
    var partnerId = g.romance && g.romance.partnerId;
    var before = (g.candidates || []).length;
    g.candidates = (g.candidates || []).filter(function (c) {
      FIX.enrichCandidate(g, c);
      if (c.personId === partnerId) return true;
      if (c.sex && p.sex && c.sex === p.sex) { log.push('清洗候选（同性别）：' + c.name); return false; }
      if ((c.age || 0) < 18) { log.push('清洗候选（未成年）：' + c.name); return false; }
      if (c.marital && c.marital !== '单身') { log.push('清洗候选（非单身）：' + c.name + ' ' + c.marital); return false; }
      return true;
    });
    if (g.candidates.length !== before && window.EX && EX.ensureCandidates && !p.spouse)
      try { EX.ensureCandidates(g); } catch (e) {}
    (g.candidates || []).forEach(function (c) { FIX.enrichCandidate(g, c); });
    if (p.spouse) FIX.enrichCandidate(g, p.spouse);
    if (g.romance && g.romance.partnerSnapshot) FIX.enrichCandidate(g, g.romance.partnerSnapshot);
    if (log.length > 50) log.splice(0, log.length - 50);
    return log;
  };
  if (window.ROM && ROM.ensure && !ROM.ensure.__fixWrapped) {
    var origEnsure = ROM.ensure;
    var wrappedEnsure = function (g) {
      var r = origEnsure(g);
      try { FIX.cleanSave(g); } catch (e) {}
      return r;
    };
    wrappedEnsure.__fixWrapped = true;
    ROM.ensure = wrappedEnsure;
  }

  /* ---------- CONC 人物卡级别/职级补齐 ---------- */
  if (window.CONC && CONC.postsOf && !CONC.postsOf.__fixWrapped) {
    var origPostsOf = CONC.postsOf;
    var wrappedPostsOf = function (person, o) {
      var d = origPostsOf(person, o);
      if (person && person.personId !== 'player' && !person.isPlayer) {
        FIX.enrich(window.G, person);
        if (!d.level || d.level === '—') d.level = person.personalLevel || person.level || '';
        if (!d.rankTitle || d.rankTitle === '—' || !REAL_RANK.test(d.rankTitle))
          d.rankTitle = person.rankTitle || '';
        if (d.main && /^(军警|教师|医生|公务员|企业高管|律师|自由职业|商人子弟)$/.test(String(d.main.title || ''))) {
          d.main = Object.assign({}, d.main, { title: person.title || d.main.title, org: person.org || d.main.org });
        }
      }
      return d;
    };
    wrappedPostsOf.__fixWrapped = true;
    CONC.postsOf = wrappedPostsOf;
  }

  /* ---------- REL 负责人入口：按 personId/机构消歧，不造假人 ---------- */
  if (window.REL && REL.openDeptHead && !REL.openDeptHead.__fixWrapped) {
    REL.openDeptHead = function (name, deptName) {
      var g = window.G; if (!g) return;
      var pool = FIX.allPersons(g).filter(function (x) { return x.name === name; });
      var person = pool.filter(function (x) {
        return deptName && String(x.org || x.title || '').indexOf(deptName) >= 0;
      })[0] || (pool.length === 1 ? pool[0] : null);
      if (!person) { if (window.__toast) __toast('未找到「' + name + '」的人物档案'); return; }
      FIX.openPerson(person, { moves: window.REL.movesOf ? REL.movesOf(g, person) : [] });
    };
    REL.openDeptHead.__fixWrapped = true;
  }
  if (window.REL && REL.openPersonById && !REL.openPersonById.__fixWrapped) {
    REL.openPersonById = function (personId) {
      var g = window.G; if (!g) return;
      var person = FIX.byId(g, personId);
      if (!person) { if (window.__toast) __toast('没有找到这个人（底册已更新）'); return; }
      FIX.openPerson(person, { moves: window.REL.movesOf ? REL.movesOf(g, person) : [] });
    };
    REL.openPersonById.__fixWrapped = true;
  }

  /* ---------- VAC 双主职归一（跨 scope 兼任席位标记） ---------- */
  var MAIN_KEY = { sec: 0, govHead: 1, npcChair: 2, cppccChair: 3, depSec: 4,
    cdiSec: 5, orgMin: 6, exec: 7 };
  FIX.normalizeVac = function (g) {
    if (!g || !g.vac || !g.vac.posts) return 0;
    var byHolder = {};
    Object.keys(g.vac.posts).forEach(function (k) {
      var p = g.vac.posts[k];
      if (p.status === '在岗' && p.kind === 'seat' && p.holderId && p.holderId !== 'player')
        (byHolder[p.holderId] = byHolder[p.holderId] || []).push(p);
    });
    var fixed = 0;
    Object.keys(byHolder).forEach(function (hid) {
      var arr = byHolder[hid];
      if (arr.length < 2) return;
      var sorted = arr.slice().sort(function (a, b) {
        var ka = MAIN_KEY[a.key] != null ? MAIN_KEY[a.key] : 50;
        var kb = MAIN_KEY[b.key] != null ? MAIN_KEY[b.key] : 50;
        if (ka !== kb) return ka - kb;
        var scopeRank = { district: 0, city: 1, province: 2 };
        return (scopeRank[a.scope] || 0) - (scopeRank[b.scope] || 0);
      });
      sorted.forEach(function (p, i) {
        var want = i > 0;
        if (!!p.concurrentSeat !== want) { p.concurrentSeat = want; fixed++; }
      });
    });
    return fixed;
  };
  if (window.VAC && VAC.ensure && !VAC.ensure.__fixWrapped) {
    var origVacEnsure = VAC.ensure;
    var wrappedVacEnsure = function (g) {
      var v = origVacEnsure(g);
      try { FIX.normalizeVac(g); } catch (e) {}
      return v;
    };
    wrappedVacEnsure.__fixWrapped = true;
    VAC.ensure = wrappedVacEnsure;
  }

  /* ---------- 自检 25：身份一致 / 职业具体 / 职级 / 弹窗 / 双主职 ---------- */
  if (window.REG && REG.selfcheck && !REG.__fixSelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var e = [];
      try {
        FIX.cleanSave(g);
        if (window.VAC && VAC.ensure) VAC.ensure(g);
        var p = g.player;
        var cands = g.candidates || [];
        cands.forEach(function (c) {
          if (!c.personId || !c.postId || !c.orgId)
            e.push('候选缺 personId/postId/orgId：' + c.name);
          if (/^(军警|教师|医生|公务员|企业高管|律师|自由职业|商人子弟)$/.test(String(c.title || c.role || '')))
            e.push('候选主职务仍为泛称：' + c.name + ' ' + (c.title || c.role));
          if (!c.level || c.level === '—' || !c.rankTitle || c.rankTitle === '—') {
            e.push('缺少职级配置 personId=' + c.personId + ' postId=' + c.postId + '（' + c.name + '）');
            if (window.console) console.error('[自检25] 缺少职级配置', c.personId, c.postId, c.name);
          }
          if (c.sex === p.sex) e.push('候选性别与玩家相同：' + c.name);
          if ((c.age || 0) < 18) e.push('候选未成年：' + c.name);
          if (c.marital && c.marital !== '单身' && !(g.romance && g.romance.partnerId === c.personId))
            e.push('候选非单身：' + c.name + ' ' + c.marital);
          var auth = FIX.byId(g, c.personId);
          if (!auth || auth.sex !== c.sex || auth.age !== c.age || auth.name !== c.name)
            e.push('候选列表与人物卡身份不一致：' + c.name);
          var el = window.ROM ? ROM.eligibility(g, c) : { ok: true };
          var isPartner = g.romance && g.romance.partnerId === c.personId;
          if (!el.ok && !isPartner && !p.spouse)
            e.push('候选不符合婚恋条件却在列表：' + c.name + ' ' + el.reasons[0]);
        });
        var all = FIX.allPersons(g);
        var seenId = {}, dup = 0;
        all.forEach(function (x) { if (seenId[x.personId]) dup++; seenId[x.personId] = 1; });
        if (dup) e.push('权威人物表 personId 重复 ' + dup + ' 个');
        var sample = all.slice(0, 40);
        sample.forEach(function (x) {
          FIX.enrich(g, x);
          if (!x.level || x.level === '—' || !x.rankTitle || x.rankTitle === '—') {
            e.push('缺少职级配置 personId=' + x.personId + ' postId=' + (x.postId || '无') + '（' + x.name + ' ' + (x.title || '') + '）');
            if (window.console) console.error('[自检25] 缺少职级配置', x.personId, x.postId, x.name);
          }
          if (/^军警$/.test(String(x.title || ''))) e.push('主职务为军警泛称：' + x.name);
          var auth = FIX.byId(g, x.personId);
          if (!auth || auth.name !== x.name || auth.sex !== x.sex || auth.age !== x.age)
            e.push('列表与人物卡身份不一致：' + x.name + ' ' + x.personId);
        });
        if (typeof FIX.resetModalState !== 'function') e.push('弹窗状态重置函数缺失');
        if (typeof FIX.openById !== 'function') e.push('personId 打开人物卡入口缺失');
        /* 双主职复核（归一后） */
        if (g.vac && g.vac.posts) {
          var cnt = {};
          Object.keys(g.vac.posts).forEach(function (k) {
            var post = g.vac.posts[k];
            if (post.status === '在岗' && post.kind === 'seat' && !post.concurrentSeat
              && post.holderId && post.holderId !== 'player') {
              cnt[post.holderId] = (cnt[post.holderId] || 0) + 1;
              if (cnt[post.holderId] > 1)
                e.push('同一人占两个主职席位：' + post.holderName + '（' + post.area + post.title + '）');
            }
          });
        }
      } catch (err) { e.push('自检异常：' + err.message); }
      items.push({ id: 25, name: '人物身份一致/婚恋候选/弹窗状态（personId权威·候选职业具体化无军警泛称·级别职级警衔齐全·列表卡片同人·弹窗关闭重置·双主职归一）',
        pass: !e.length, errors: e.slice(0, 12) });
      return items;
    };
    REG.__fixSelfWrapped = true;
  }
})();

;
/* ============================================================
   仕途 · 顶部身份栏 + 暖灰视觉 + 组织架构层级优化包
   与人物卡修复包合并交付（fix-work）。
   原则：只改展示层与选择交互，不另造人物数据；组织架构
   复用 REG.team 同一底册（personId 不变），不显示背景分组标签，
   兼任写全称不用「兼N」徽标，席位/空缺读 VAC 岗位表。
   ============================================================ */
(function () {
  'use strict';
  if (window.__VISORG) return;
  var VIS = window.__VISORG = {};
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  VIS.esc = esc;

  /* ---------------- 暖灰视觉 CSS（覆盖冷灰口径，封面/激活不动） ---------------- */
  
  
  
  
  

  /* ---------------- 固定身份栏（同一 DOM 节点，五页不重建） ---------------- */
  function buildTop() {
    var top = document.querySelector('#game .top');
    if (!top || top.__visBuilt) return top;
    var btn = document.getElementById('btnMyPost');
    var ap = document.getElementById('apLabel');
    var date = document.getElementById('dateLabel');
    var notice = document.getElementById('noticeBar');
    if (!btn || !ap || !date) return top;
    top.__visBuilt = true;
    btn.className = 'visCapsule';
    btn.removeAttribute('style');
    btn.setAttribute('data-home-identity', 'top');
    btn.setAttribute('aria-label', '打开本人完整人物卡');
    btn.innerHTML = '<span class="visAv" id="visAv"></span>' +
      '<span class="visIdTxt"><span class="visIdLine1" id="visIdLine1">本人</span>' +
      '<span class="visLine2Row"><span class="visIdLine2 myPostTxt" id="visIdLine2">本人职务</span>' +
      '<span class="visSaveTag" id="visSaveTag"></span></span>' +
      '<span class="visConc" id="visConc" style="display:none"></span></span>';
    var row1 = document.createElement('div'); row1.className = 'visTopRow1';
    var brand = document.createElement('span'); brand.className = 'visBrand'; brand.textContent = '仕途';
    row1.appendChild(brand); row1.appendChild(btn);
    var row2 = document.createElement('div'); row2.className = 'visTopRow2';
    row2.appendChild(ap); row2.appendChild(date);
    var oldRow = top.querySelector('.topRow');
    if (oldRow) oldRow.remove();
    top.insertBefore(row2, top.firstChild);
    top.insertBefore(row1, top.firstChild);
    if (notice && notice.parentNode !== top) top.appendChild(notice);
    VIS.topNode = top; VIS.capsuleNode = btn;
    return top;
  }
  function tenure() {
    try { if (window.__tenureText) return __tenureText(); } catch (e) {}
    return '任现职';
  }
  function syncIdentity(g) {
    buildTop();
    if (!g || !g.player) return;
    var p = g.player;
    var conc = [];
    try { conc = window.CONC ? CONC.playerConcurrent(g) : []; } catch (e) {}
    var title = '';
    try { title = window.CONC ? CONC.mainTitleShort(g) : ((p.position || {}).title || p.rank || ''); } catch (e) {}
    var county = (p.position || {}).county || '';
    if (county && (p.level || 0) <= 4 && title.indexOf(county) !== 0 &&
        !/^(省|市委|市政府|市人大|市政协)/.test(title)) title = county + title;
    var av = document.getElementById('visAv');
    if (av && window.AV) {
      var key = p.name + '|' + p.sex + '|' + p.age + '|' + JSON.stringify(p.avatar || {});
      if (av.__key !== key) { av.__key = key; av.innerHTML = AV.box(p.name, { size: 44, height: 44, sex: p.sex, age: p.age, me: true, radius: 22 }); }
    }
    var l1 = document.getElementById('visIdLine1');
    var l2 = document.getElementById('visIdLine2');
    var cc = document.getElementById('visConc');
    var btn = document.getElementById('btnMyPost');
    var t1 = p.name + ' · ' + (p.age || '') + '岁 · ' + tenure();
    if (l1 && l1.textContent !== t1) l1.textContent = t1;
    if (l2 && l2.textContent !== title) l2.textContent = title;
    var _st = document.getElementById('visSaveTag');
    if (_st && window.__lastSaveTxt && _st.textContent !== window.__lastSaveTxt)
      _st.textContent = window.__lastSaveTxt;
    if (cc) {
      var ct = conc.length ? '兼任：' + conc.map(function (c) { return c.title; }).join('、') : '';
      if (cc.textContent !== ct) cc.textContent = ct;
      var disp = conc.length ? '' : 'none';
      if (cc.style.display !== disp) cc.style.display = disp;
    }
    if (btn) {
      var _bt = '本人职务：' + title +
        (conc.length ? '；兼任：' + conc.map(function (c) { return c.title; }).join('、') : '') +
        '（点击打开完整人物卡）';
      if (btn.title !== _bt) btn.title = _bt;
      if (!btn.__visOnclick) { btn.__visOnclick = true;
        btn.onclick = function () { if (window.CONC) CONC.openPlayerCard(window.G); }; }
    }
  }
  VIS.syncIdentity = syncIdentity;
  if (window.CONC && CONC.syncTop && !CONC.__visWrapped) {
    CONC.syncTop = function (g) { syncIdentity(g); };
    CONC.__visWrapped = true;
  }

  /* ---------------- 首页：去重复身份按钮，动态三项改瓷砖 ---------------- */
  function enhanceHome(root) {
    var tiles = root.querySelectorAll ? root : document;
    document.querySelectorAll('.homeTopMobile [data-home-identity], #colLeft [data-home-identity]').forEach(function (b) {
      if (b.id === 'btnMyPost') return;
      b.style.display = 'none';
      b.removeAttribute('data-home-identity');
      var card = b.closest('.card');
      if (card && !card.__visTiles) {
        card.__visTiles = true;
        card.style.padding = '10px 12px';
        var cells = card.querySelectorAll(':scope > div > div');
        var wrap = card.querySelector(':scope > div');
        if (wrap && cells.length >= 3) {
          wrap.className = 'homeTiles';
          wrap.removeAttribute('style');
          cells.forEach(function (c, i) {
            c.className = 'homeTile t' + (i % 3);
            c.removeAttribute('style');
            var divs = c.querySelectorAll('div');
            if (divs[0]) { divs[0].className = 'tl'; divs[0].removeAttribute('style'); }
            if (divs[1]) { divs[1].className = 'tv'; divs[1].removeAttribute('style'); }
          });
        }
      }
    });
  }

  /* ---------------- 沟通：先选对象再选事项 + 冷却/递减提示 ----------------
     主沟通（cardMove）：默认不再预选对象；未选点事项原位提示、不扣点。
     选中对象后显示该对象各事项冷却状态（与 doMove 同口径：
     commLog[name:action]，absWeek 差 <2 冷却，重复效果递减）。
     REL 人际沟通：选中态浅紫（CSS），结果区浅底；其对象/事项
     本就有默认选中，提交按钮保持唯一实心主操作。 */
  var commPicked = false;
  function commTargetName(btn) {
    return (btn.textContent || '').replace(/（.*$/, '').trim();
  }
  function commHintHtml(g, name) {
    var p = g.player, log = p.commLog || {}, wk = g.absWeek || 0;
    var acts = (window.FY && FY.MOVE_ACTIONS) || [];
    var parts = acts.map(function (a) {
      var last = log[name + ':' + a.k];
      if (last == null) return a.n + '：未沟通，效果完整';
      var diff = wk - last;
      if (diff < 2) return a.n + '：本月已沟通，下月再谈';
      return a.n + '：可再沟通，重复沟通效果递减';
    });
    return '<b>已选对象：' + esc(name) + '</b>，再选事项提交（每件 1 行动点）。' +
      (parts.length ? '<br>' + parts.map(esc).join('；') + '。' : '');
  }
  function enhanceComm() {
    var box = document.getElementById('commTargets');
    if (!box) return;
    var card = box.closest('.card');
    if (card && !card.__visComm) {
      card.__visComm = true;
      /* 推进一月移出沟通卡 → 任务页吸底操作区 */
      var nw = document.getElementById('btnNextWeek');
      if (nw && card.contains(nw)) {
        var bar = document.createElement('div');
        bar.className = 'advanceBar';
        var warn = document.getElementById('apWarn');
        card.parentNode.insertBefore(bar, card.nextSibling);
        if (warn) { warn.style.marginBottom = '8px'; bar.appendChild(warn); }
        bar.appendChild(nw);
      }
      /* 默认取消预选，等待玩家先选对象 */
      if (!commPicked) {
        box.querySelectorAll('[data-comm-target].primary').forEach(function (b) { b.classList.remove('primary'); });
      }
      var hint = document.createElement('div');
      hint.className = 'commHint'; hint.id = 'commHint';
      var sel = box.querySelector('[data-comm-target].primary');
      hint.innerHTML = sel && window.G ? commHintHtml(G, commTargetName(sel))
        : '<b>先选沟通对象，再选事项。</b>未选对象时点事项不会提交、不会扣行动点；同一对象同一事项隔一月才能再谈，重复沟通效果递减。';
      box.parentNode.insertBefore(hint, box);
      box.querySelectorAll('[data-comm-target]').forEach(function (b) {
        b.addEventListener('click', function () {
          commPicked = true;
          var h = document.getElementById('commHint');
          if (h && window.G) h.innerHTML = commHintHtml(G, commTargetName(b));
        });
      });
    }
  }
  /* 事项点击拦截（捕获阶段）：未选对象不提交 */
  document.addEventListener('click', function (e) {
    var mv = e.target.closest ? e.target.closest('[data-move]') : null;
    if (!mv) return;
    var box = document.getElementById('commTargets');
    if (!box) return;
    if (!box.querySelector('[data-comm-target].primary')) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      var hint = document.getElementById('commHint');
      if (hint) hint.innerHTML = '<b>请先选择沟通对象，再选择事项。</b>未选对象不能提交，本次未扣行动点。';
      var res = document.getElementById('commResult');
      if (res) res.textContent = '请先选择沟通对象，再选择事项（未扣行动点）。';
      if (box.scrollIntoView) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, true);

  /* ---------------- 组织架构新渲染（复用 ORGX2.build 数据） ---------------- */
  function foldState(g) {
    if (!g.__orgFold) g.__orgFold = {};
    return g.__orgFold;
  }
  function seatVacPost(g, scope, s) {
    try { return window.VAC ? VAC.seatPost(g, scope, s) : null; } catch (e) { return null; }
  }
  function isVacSeat(g, scope, s) {
    var vp = seatVacPost(g, scope, s);
    if (vp && (vp.status === '空缺' || vp.status === '空缺但有人主持工作')) return vp;
    if (window.PERSON && PERSON.vacancies(g)[PERSON.vacKey(g, s.title)]) return { title: s.title };
    if (g.vacancy && g.vacancy.job && g.vacancy.job.title === s.title) return { title: s.title };
    return null;
  }
  function fullTitle(s) {
    /* 完整职务：主职 + 兼任全称，不用兼N徽标 */
    var t = String(s.title || '');
    var conc = (s.concurrentPosts || []).map(function (c) { return c.title; }).filter(Boolean);
    conc = conc.filter(function (c) { return t.indexOf(c) < 0; });
    if (conc.length) t += '，兼任' + conc.join('、兼任');
    return t;
  }
  function bgTag(s) {
    /* 专业背景/成长经历（不显示背景分组）；faction 字段存的是背景类文本，
       若混入背景分组词则过滤掉 */
    var v = s.growth || s.faction || '';
    if (new RegExp('(' + ['本地','学院','改革','无'].join('|') + ')' + String.fromCharCode(27966) + '|' + String.fromCharCode(27966,31995)).test(v)) v = '';
    return v;
  }
  function majorCat(major) {
    var m = String(major || '').replace(/专业$/, '');
    if (!m) return '';
    if (/法学|法律|宪法|刑法|民商|诉讼/.test(m)) return '法学';
    if (/行政管理|公共管理|政治学/.test(m)) return '行政管理';
    if (/经济|财政|金融|会计|审计|税务|贸易/.test(m)) return '经济';
    if (/汉语言|中文|新闻|传播|文学/.test(m)) return '中文';
    if (/工程|规划|建筑|土木|交通|水利|环境|测绘/.test(m)) return '工程';
    if (/治安|侦查|公安|警务|刑事/.test(m)) return '公安学';
    if (/医学|临床|护理|药学|卫生/.test(m)) return '医学';
    if (/教育|师范/.test(m)) return '教育学';
    if (/农学|农业|林学|畜牧/.test(m)) return '农学';
    if (/计算机|信息|数据|软件/.test(m)) return '信息技术';
    if (/管理/.test(m)) return '管理学';
    return m;
  }
  function dispMainConc(s) {
    /* FIX3I 显示口径：职务行=中央状态+主职，兼任行独立；政府/纪委列以本系统职务为主职 */
    var conc = (s.concurrentPosts || []).map(function (c) {
      var t = String(c.title || '');
      if (/^副(主席|主任|部长|书记|厅长|局长|院长|检察长)$/.test(t) && c.org) t = c.org + t;
      else if (c.org && t.indexOf(c.org) < 0 && !/^(县|市|省|州|盟|区|旗|地委|自治区|常务|副)/.test(t) &&
          !/党组|党委书记|党校/.test(t)) t = c.org + t;
      return t;
    }).filter(Boolean);
    var main = (s.mainPost && s.mainPost.title) || String(s.title || '').split(/，?兼任/)[0];
    var embedded = String(s.title || '').indexOf('兼任') >= 0
      ? String(s.title).split(/，?兼任/).slice(1).join('；').split(/[、；]/).filter(Boolean) : [];
    embedded.forEach(function (t) { if (conc.indexOf(t) < 0 && main.indexOf(t) < 0) conc.push(t); });
    /* 玩家复合标题（常委、组织部部长）与兼任重复段从主职剥离 */
    conc.forEach(function (t) {
      if (main.indexOf('、' + t) >= 0) main = main.replace('、' + t, '');
      else if (main.indexOf(t + '、') === 0 && /常委/.test(main)) main = main.replace(t + '、', '');
    });
    if (s.seatCol === 'gov' && (s.postKey === 'exec' || s.postKey === 'depGov1')) {
      var gi = conc.findIndex(function (t) { return /常务副|副(省长|市长|县长|区长|州长|盟长|专员)/.test(t); });
      if (gi >= 0) { var gm = conc.splice(gi, 1)[0]; conc.unshift(main); main = gm; }
    }
    if (s.seatCol === 'cdi' && s.postKey === 'cdiSec') {
      var ci = conc.findIndex(function (t) { return /纪委书记$/.test(t); });
      if (ci >= 0) { var cm = conc.splice(ci, 1)[0]; conc.unshift(main); main = cm; }
    }
    conc = conc.filter(function (t, i) { return t && t !== main && conc.indexOf(t) === i; });
    if (/^副(主席|主任|部长|书记)$/.test(main) && s.org) main = s.org + main;
    return { main: main, conc: conc };
  }
  function leaderCard(g, scope, s, vacInfo) {
    var vac = isVacSeat(g, scope, s);
    var dc = dispMainConc(s);
    if (vac) {
      var vm = String(vac.vacDate || '').match(/(\d+)年(\d+)月/);
      var months = vm ? Math.max(0, (g.year * 12 + g.month) - (Number(vm[1]) * 12 + Number(vm[2]))) : 0;
      var conc0 = dc.conc.length
        ? dc.conc[0].replace(/^(自治区党委|省委|市委|县委|区委|州委|盟委)(?=组织部|宣传部|统战部|政法委|秘书长|纪委)/, '')
            .replace(/^(自治区|省|市|县|区|州|盟)(?=纪委|政府|人大|政协)/, '') : '';
      conc0 = conc0.replace(/^(自治区党委|省委|市委|县委|区委|州委|盟委)(?=党校)/, '');
      var postName = (conc0 ? dc.main.replace(/（专职）$/, '') : dc.main)
        + (conc0 ? '（' + conc0 + '）' : '');
      if (s.postKey === 'npcChair') postName = s.seatTitle || s.title;
      else if (s.postKey === 'sec' && /人大常委会主任/.test((s.concurrentPosts || [])
          .map(function (c) { return c.title; }).join('、')))
        postName = dc.main + '、' + (s.concurrentPosts || [])
          .map(function (c) { return c.title; })
          .filter(function (t) { return /人大常委会主任/.test(t); })[0];
      var hostTxt = vac.hostName /* B39 空缺只作上方状态标签 */
        ? esc(vac.hostName) + '（' + esc(String(vac.hostTitle || '')) + '）主持工作'
        : '暂无人主持，组织酝酿中';
      return '<button class="orgLeader orgVacCard" data-orgvac="' +
        encodeURIComponent(vac.postId || s.title) + '" aria-label="' + esc(postName) + '空缺，点看空缺详情">' +
        '<span class="av orgVacAv">虚位</span>' +
        '<span class="bd"><span class="orgLine1"><span class="nm">' + esc(postName) + '</span>' +
        '<span class="orgVacTag">空缺</span></span>' +
        '<span class="sub">' + hostTxt +
        (months ? ' · 空缺已持续' + months + '个月' : '') +
        (s.level ? ' · ' + esc(s.level) : '') + '</span></span></button>';
    }
    /* ORGUNI 四行: 姓名(+直接领导标签)/主职/兼任(无则不占行)/级别·年龄·性别·学历·单位 */
    var sub = [s.org, (s.age || '') + '岁', s.sex, s.edu].filter(Boolean).map(esc).join(' · ');
    var allConc = dc.conc;
    var dispTitle = (s.centralStatus ? s.centralStatus + '、' : '') + dc.main;
    var leadTag = '';
    try {
      var _ck = g.year + '-' + g.month + '|' + scope + '|' + (s.personId || s.name) + '|' + (s.postKey || '');
      window.__orgLeadCache = window.__orgLeadCache || {};
      if (!(_ck in window.__orgLeadCache) && !window.__orgLeadBusy) {
        window.__orgLeadBusy = true;
        var _ld = (window.RELMAP && RELMAP.leaderOf)
          ? RELMAP.leaderOf(g, Object.assign({}, s, { scope: scope })) : null;
        window.__orgLeadBusy = false;
        window.__orgLeadCache[_ck] = (_ld && _ld.name && _ld.personId !== s.personId)
          ? { name: _ld.name, title: _ld.title || '', personId: _ld.personId || '' }
          : (_ld && _ld.none ? { name: '', title: _ld.title || '', personId: '' } : null);
      }
      var _lc = window.__orgLeadCache[_ck];
      if (_lc && _lc.name)
        leadTag = '<span class="orgLeadTag" data-orglead="' +
          encodeURIComponent(JSON.stringify(_lc)) + '">↑' + esc(_lc.name) + '</span>';
      else if (_lc && _lc.title)
        leadTag = '<span class="orgLeadTag">↑' + esc(String(_lc.title).replace(/（.*$/, '')) + '</span>';
    } catch (e) { window.__orgLeadBusy = false; }
    return '<button class="orgLeader' + (s.isPlayer ? ' sel isPlayerCard' : '') + '" data-orgperson="' +
      encodeURIComponent(s.name) + '" data-title="' + encodeURIComponent(s.title) +
      '" data-personid2="' + encodeURIComponent(s.personId || '') + '" data-cardlines="4">' +
      '<span class="av">' + (window.AV ? AV.box(s.name, { size: 40, height: 40, sex: s.sex, age: s.age, personId: s.personId, me: !!s.isPlayer }) : '') + '</span>' +
      '<span class="bd"><span class="orgL1"><span class="nm">' + esc(s.name) + (s.isPlayer ? '<span class="youBadge">你</span>' : '') + '</span>' + leadTag +
      (s.level ? '<span class="orgLvTag">' + esc(s.level) + '</span>' : '') + '</span>' +
      '<span class="tt">' + esc(dispTitle) + '</span>' +
      '<span class="sub">' + sub + '</span>' +
      (allConc.length ? '<span class="concLine">兼任：' + allConc.map(esc).join('；兼任：') + '</span>' : '') +
      '</span></button>';
  }
  function playerStaffCard(g, d, head) {
    var _pos = g && g.player && g.player.position;
    if (d.mine && _pos && (d.secs || []).some(function (x) { return x.name === _pos.sec; })) return '';
    if (!d.mine || !g.player) return '';
    var pn = g.player.name || '';
    var present = (head && head.isPlayer) || (d.secs || []).some(function (sc) {
      return (sc.person && sc.person.isPlayer) || sc.head === pn;
    });
    if (present) return '';
    var pos = g.player.position || {};
    var post = [pos.sec, pos.title].filter(Boolean).join('·');
    var segs = [(window.RANK ? RANK.byIndex(g.player.level || 0).name : ''),
      g.player.age ? g.player.age + '岁' : '', g.player.sex, g.player.edu,
      majorCat(g.player.major)].filter(Boolean);
    /* 玩家行与副职行同尺寸同框架, 只紫框+你标签, 不放大 */
    return '<button type="button" class="orgDepRow isPlayerCard" data-orgsecperson="' +
      encodeURIComponent(pn) + '" data-secname="' + encodeURIComponent(pos.sec || '') +
      '" data-sectitle="' + encodeURIComponent(post) + '">' +
      (window.AV ? AV.box(pn, { size: 24, height: 24,
        sex: g.player.sex, age: g.player.age, personId: 'player', me: true }) : '') +
      '<b>' + esc(pn) + '<span class="youBadge">你</span></b>' +
      '<span class="orgDepPost">' + esc(post) + '</span>' +
      '<span class="orgDepInfo">' + segs.map(esc).join('·') + '</span></button>';
  }
  function shortHeadTitle(d, head) {
    if (!head) return '';
    var conc = (head.concurrentPosts || []).map(function (c) { return c.title; });
    if (['partyOffice', 'govSecGen', 'npcSecGen', 'cppccSecGen'].indexOf(head.postKey) >= 0) {
      var sg = conc.filter(function (t) { return /秘书长$/.test(t); })[0];
      if (sg) return sg.replace(/^(自治区党委|自治区政府|自治区人大常委会|自治区政协|省委|省政府|省人大常委会|省政协|市委|市政府|市人大常委会|市政协|县委|县政府|区委|区政府|州委|州政府)/, '');
    }
    if (['orgMin', 'propMin', 'unitedMin', 'legalSec', 'cdiSec'].indexOf(head.postKey) >= 0 && conc.length)
      return conc[0].replace(/^(自治区党委|自治区委|自治区|省委|市委|县委|区委|州委|省|市|县|区|州)/, '');
    var t = String(head.deptTitle || head.title || '');
    if (/负责人$/.test(t)) t = t.replace(/负责人$/,
      /部$/.test(d.name) ? '部长' : /厅$/.test(d.name) ? '厅长' : /局$/.test(d.name) ? '局长'
      : /会$/.test(d.name) ? '主席' : '主任');
    if (t.indexOf(d.name) === 0) t = t.slice(d.name.length);
    t = t.replace(/^(自治区党委|自治区委|自治区人民政府|自治区政府|自治区人大常委会|自治区政协|自治区|省委|省政府|省人大常委会|省政协|市委|市政府|市人大常委会|市政协|县委|县政府|区委|区政府|州委|州政府|省|市|县|区|州)/, '');
    if (!t) t = String(head.deptTitle || '');
    /* 机构名牌已写全称, 人物牌只写职务尾称: 自治区委组织部 -> 组织部部长 */
    var tail = d.name.replace(/^(自治区党委|自治区委|自治区人民政府|自治区政府|自治区人大常委会|自治区政协|自治区|省委|省政府|省人大常委会|省政协|市委|市政府|市人大常委会|市政协|县委|县政府|区委|区政府|州委|州政府|省|市|县|区|州)/, '');
    if (tail && t && tail.indexOf(t.replace(/(部长|厅长|局长|主任|主席|院长|检察长|书记)$/, '')) < 0
        && !/^(部长|厅长|局长|主任|主席|院长|检察长)$/.test(t)) return t;
    return tail + t;
  }
  function headConcDisplay(d, head, shortT) {
    return (head.concurrentPosts || []).map(function (c) { return c.title; }).filter(function (t) {
      if (!t) return false;
      var norm = function (x) { return String(x).replace(/统一战线工作部/g, '统战部')
        .replace(/政法委员会/g, '政法委').replace(/党委办公厅/g, '办公厅'); };
      var bare = norm(t.replace(/^(自治区党委|自治区委|自治区人民政府|自治区政府|自治区人大常委会|自治区政协|自治区|省委|省政府|市委|市政府|县委|区委|州委|省|市|县|区|州)/, ''));
      var shortN = norm(shortT || '');
      if (bare === shortN || t === head.deptTitle) return false; /* 负责人主职本身不重复兼任 */
      if (shortN && (bare.endsWith(shortN) || shortN.endsWith(bare))
          && /组织部|宣传部|统战部|政法委|秘书长|公安厅|公安局/.test(shortN)) return false;
      return true;
    });
  }
  function infoSegs(per, rank) {
    return [rank || per.level, per.age ? per.age + '岁' : '', per.sex, per.edu,
      majorCat(per.major), bgTag(per)].filter(Boolean).join('·');
  }
  function staffRowsOf(g, d, sc) {
    var surn = '王李张刘陈杨黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武莫贺赖龚文';
    var givenM = ['伟','强','磊','军','洋','勇','艳','杰','涛','明','超','雪','晨','浩','子豪','一鸣','建国','志强','海峰','文博','天宇','子健','俊杰','晓东','鹏飞','春生','国庆','永强','振华','立新'];
    var givenF = ['芳','娜','敏','静','丽','强','磊','洋','艳','娟','涛','明','雪','晨','婷','佳怡','子涵','雨桐','欣怡','梓萱','一诺','思远','晓梅','春梅','秀英','桂兰','玉珍','红霞','美玲','雪梅'];
    var seedStr = String((g && g.seed) || '') + '|' + d.name + '|' + sc.name;
    var h = 0; for (var i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) >>> 0;
    function rnd() { h = (h * 1103515245 + 12345) >>> 0; return h / 4294967296; }
    var n = 3 + Math.floor(rnd() * 3), out = [], used = {};
    used[sc.head] = 1; (sc.deputies || []).forEach(function (x) { used[x.name || x] = 1; });
    for (var j = 0; j < n; j++) {
      var female = rnd() < 0.45, name = '', guard = 0;
      do { name = surn[Math.floor(rnd() * surn.length)] +
        (female ? givenF : givenM)[Math.floor(rnd() * 30)]; guard++; } while (used[name] && guard < 20);
      used[name] = 1;
      var age = 24 + Math.floor(rnd() * 22);
      var title = age < 28 ? '二级科员' : '一级科员';
      if (rnd() < 0.12) title = '办事员';
      out.push({ personId: 'staff|' + d.name + '|' + sc.name + '|' + j, name: name,
        sex: female ? '女' : '男', age: age, edu: rnd() < 0.7 ? '本科' : '大专',
        title: title, level: title, org: d.name, dept: sc.name, isStaff: true });
    }
    var pos = g && g.player && g.player.position;
    if (d.mine && pos && pos.sec === sc.name && !/局长|主任|书记|科长|股长|队长|所长/.test(pos.title || ''))
      out.splice(Math.min(1, out.length), 0, { isPlayer: true });
    return out;
  }
  function staffHtmlOf(g, d, sc) {
    return staffRowsOf(g, d, sc).map(function (st) {
      if (st.isPlayer) return playerStaffRow(g, d, sc);
      return '<button type="button" class="orgDepRow sm orgStaffRow" data-staffcard="' +
        esc(JSON.stringify(st)) + '">' +
        (window.AV ? AV.box(st.name, { size: 22, height: 22, sex: st.sex, age: st.age, personId: st.personId }) : '') +
        '<b>' + esc(st.name) + '</b><span class="orgDepPost">' + esc(sc.name + '·' + st.title) + '</span>' +
        '<span class="orgDepInfo">' + esc(st.level + '·' + st.age + '岁·' + st.sex + '·' + st.edu) + '</span></button>';
    }).join('');
  }
  window.__staffHtmlOf = staffHtmlOf;
  function playerStaffRow(g, d, sc) {
    var p = g.player, pos = p.position || {};
    var segs = [(window.RANK ? RANK.byIndex(p.level || 0).name : pos.title || '科员'),
      p.age ? p.age + '岁' : '', p.sex, p.edu].filter(Boolean);
    return '<button type="button" class="orgDepRow sm isPlayerCard" data-orgsecperson="' +
      encodeURIComponent(p.name) + '" data-secname="' + encodeURIComponent(sc.name) +
      '" data-sectitle="' + encodeURIComponent(d.name + '·' + sc.name + '·' + (pos.title || '科员')) + '">' +
      (window.AV ? AV.box(p.name, { size: 22, height: 22, sex: p.sex, age: p.age, personId: 'player', me: true }) : '') +
      '<b>' + esc(p.name) + '<span class="youBadge">你</span></b>' +
      '<span class="orgDepPost">' + esc(sc.name + '·' + (pos.title || '科员')) + '</span>' +
      '<span class="orgDepInfo">' + segs.map(esc).join('·') + '</span></button>';
  }
  function deptRow(g, scope, col, d) {
    var k = col.key + '|' + d.name;
    var opened = (window.__orgOpen && window.__orgOpen[k] != null) ? !!window.__orgOpen[k] : !!d.mine;
    var head = d.head;
    var dpost = window.VAC && VAC.deptPost ? VAC.deptPost(g, scope, d.name) : null;
    var isVac = !!(dpost && (dpost.status === '空缺' || dpost.status === '空缺但有人主持工作'))
      || !!(head && head.vacant);
    var shortT = shortHeadTitle(d, head || { deptTitle: d.name + '负责人' });
    var plateHtml;
    if (isVac) {
      var hostName = (dpost && dpost.hostName) || (head && head.hostName) || '';
      var hostTitle = (dpost && dpost.hostTitle) || (head && head.hostTitle) || '';
      plateHtml = '<span class="orgHeadPlate orgVacPlate" data-orgvac="' +
        encodeURIComponent((dpost && dpost.postId) || (head && head.vacPostId) || d.name) +
        '" title="点看空缺详情"><span class="orgVacAv sm">虚位</span>' +
        '<span class="orgHeadTxt"><span class="orgHeadLine"><b>空缺</b><span class="orgHeadPost">' +
        esc(shortT) + '</span></span>' +
        (hostName ? '<span class="orgHostSm">' + esc(hostTitle + hostName) + '主持工作</span>' : '') +
        '</span></span>';
    } else if (head && head.name) {
      var concD = headConcDisplay(d, head, shortT);
      plateHtml = '<span class="orgHeadPlate" data-depthead="' + encodeURIComponent(head.name) +
        '" data-deptname="' + encodeURIComponent(d.name) + '" data-headpid="' +
        encodeURIComponent(head.personId || '') + '" title="点开人物卡">' +
        (window.AV ? AV.box(head.name, { size: 24, height: 24, sex: head.sex, age: head.age, personId: head.personId, me: !!head.isPlayer }) : '') +
        '<span class="orgHeadTxt"><span class="orgHeadLine"><b>' + esc(head.name) + '</b>' +
        (head.isPlayer ? '<span class="youBadge">你</span>' : '') +
        '<span class="orgHeadPost">' + esc(shortT) + '</span>' +
        (concD.length ? '<span class="concTxt">兼任' + concD.map(esc).join('；兼任') + '</span>' : '') +
        '</span></span></span>';
    } else {
      plateHtml = '<span class="orgHeadPlate orgVacPlate"><span class="orgVacAv sm">虚位</span>' +
        '<span class="orgHeadTxt"><span class="orgHeadLine"><b>空缺</b><span class="orgHeadPost">' +
        esc(shortT) + '</span></span></span></span>';
    }
    var expandHtml = '';
    { /* 展开内容常驻DOM隐藏, 点击只局部切换display, 不整页重渲染 */
      var headFull;
      if (isVac) {
        headFull = ''; /* 同岗空缺只在机构行显示一行, 展开层不重复 */
      } else if (head && head.name) {
        var concF = headConcDisplay(d, head, shortT);
        headFull = '<button type="button" class="orgHeadFull" data-depthead="' + encodeURIComponent(head.name) +
          '" data-deptname="' + encodeURIComponent(d.name) + '" data-headpid="' +
          encodeURIComponent(head.personId || '') + '">' +
          '<span class="av">' + (window.AV ? AV.box(head.name, { size: 36, height: 36, sex: head.sex, age: head.age, personId: head.personId, me: !!head.isPlayer }) : '') + '</span>' +
          '<span class="bd"><span class="orgLine1"><span class="nm">' + esc(head.name) +
          (head.isPlayer ? '<span class="youBadge">你</span>' : '') + '</span>' +
          '<span class="tt">' + esc(shortT) + '</span></span>' +
          (concF.length ? '<span class="concLine concTxt">兼任' + concF.map(esc).join('；兼任') + '</span>' : '') +
          '<span class="sub">' + esc(infoSegs(head)) + '</span></span></button>';
      } else headFull = '';
      var depRows = (d.deputies || []).map(function (dep) {
        var dc = (dep.concurrentPosts || []).map(function (c) { return c.title; });
        var dt = String(dep.mainPost.title).replace(d.name, '') || dep.mainPost.title;
        return '<button type="button" class="orgDepRow" data-orgdepperson="' + encodeURIComponent(dep.personId) +
          '" data-deptname="' + encodeURIComponent(d.name) + '">' +
          (window.AV ? AV.box(dep.name, { size: 24, height: 24, sex: dep.sex, age: dep.age, personId: dep.personId }) : '') +
          '<b>' + esc(dep.name) + '</b><span class="orgDepPost">' + esc(dt) + '</span>' +
          (dc.length ? '<span class="concTxt">兼任' + dc.map(esc).join('；兼任') + '</span>' : '') +
          '<span class="orgDepInfo">' + esc(infoSegs(dep)) + '</span></button>';
      }).join('');
      var secRows = (d.secs || []).map(function (sc) {
        var per = sc.person || {};
        var post = d.name + '·' + sc.name + '·' + (sc.post || '主任');
        var scConc = (per.concurrentPosts || []).map(function (c) { return c.title; }).filter(Boolean);
        var isMe = !!(per.isPlayer || sc.head === (g.player && g.player.name));
        var deps = sc.deputies || [];
        var depList = deps.map(function (dep) {
          var dt2 = String(dep.mainPost.title).replace(sc.name, '') || dep.mainPost.title;
          return '<button type="button" class="orgDepRow sm" data-orgdepperson="' + encodeURIComponent(dep.personId) +
            '" data-deptname="' + encodeURIComponent(d.name) + '" data-secname2="' + encodeURIComponent(sc.name) + '">' +
            (window.AV ? AV.box(dep.name, { size: 22, height: 22, sex: dep.sex, age: dep.age, personId: dep.personId }) : '') +
            '<b>' + esc(dep.name) + '</b><span class="orgDepPost">' + esc(sc.name + '·' + dt2) + '</span>' +
            '<span class="orgDepInfo">' + esc(infoSegs(dep)) + '</span></button>';
        }).join('');
        var staffList = staffRowsOf(g, d, sc);
        var staffHtml = staffList.map(function (st) {
          if (st.isPlayer) return playerStaffRow(g, d, sc);
          return '<button type="button" class="orgDepRow sm orgStaffRow" data-staffcard="' +
            esc(JSON.stringify(st)) + '">' +
            (window.AV ? AV.box(st.name, { size: 22, height: 22, sex: st.sex, age: st.age, personId: st.personId }) : '') +
            '<b>' + esc(st.name) + '</b><span class="orgDepPost">' + esc(sc.name + '·' + st.title) + '</span>' +
            '<span class="orgDepInfo">' + esc(st.level + '·' + st.age + '岁·' + st.sex + '·' + st.edu) + '</span></button>';
        }).join('');
        return '<div class="orgSecWrap"><div class="orgSecRow">' +
          '<span class="orgSecPlate">' + esc(sc.name) +
          '<span class="orgLvPlate">' + esc(sc.rank || per.level || '') + '</span></span>' +
          '<button type="button" class="orgSecPerson' + (isMe ? ' isPlayerCard' : '') +
          '" data-orgsecperson="' + encodeURIComponent(sc.head) + '" data-secname="' +
          encodeURIComponent(sc.name) + '" data-sectitle="' + encodeURIComponent(post) + '">' +
          (window.AV ? AV.box(sc.head, { size: 24, height: 24, sex: per.sex, age: per.age, personId: per.personId || sc.personId, me: isMe }) : '') +
          '<b>' + esc(sc.head) + (isMe ? '<span class="youBadge">你</span>' : '') + '</b>' +
          '<span class="orgDepPost">' + esc(sc.name + '·' + (sc.post || '主任')) + '</span>' +
          '' +
          '</button>' +
          '<button type="button" class="orgSecDepBtn" data-orgsecdep="' + esc(k + '|' + sc.name) +
          '" aria-expanded="false">副职' + deps.length + '·工作人员' + staffList.length + ' 展开</button></div>' +
          '<div class="orgSecDeps" hidden>' +
          (depList ? '<div class="orgDepLabel">副职</div>' + depList : '') +
          '<div class="orgDepLabel">工作人员</div><div data-staffslot="' +
          esc(encodeURIComponent(d.name) + '|' + encodeURIComponent(sc.name)) + '"></div></div></div>';
      }).join('');
      expandHtml = '<div class="orgDeptExpand" data-orgdeptbody="1"' + (opened ? '' : ' hidden') + '>' + '<div class="orgDepLabel">负责人</div>' + headFull +
        (depRows ? '<div class="orgDepLabel">副职</div>' + depRows : '') +
        playerStaffCard(g, d, head) +
        '<div class="orgDepLabel">内设机构</div>' + secRows + '</div>';
    }
    return '<div data-orgdeptwrap="1"' + (d.mine ? ' style="border-color:#D9B96A!important;background:#FFFBEF!important"' : '') + '>' +
      '<div class="orgDeptRow" data-orgdept="' + esc(k) + '">' +
      '<span class="orgDeptPlate">' + esc(d.name) +
      (d.mine ? '<span class="orgYouTag">你在这</span>' : '') + '</span>' + plateHtml +
      '<span class="orgDeptRight">内设' + (d.secs || []).length + ' ' + (opened ? '收起' : '展开') + '</span>' +
      '</div>' + expandHtml + '</div>';
  }
  function orgRender(g) {
    var OX = window.ORGX2;
    var x = OX.build(g);
    if (!x) return '<p class="sm dim">组织架构未加载</p>';
    var _vacMode = !!(window.__vacView && window.VAC);
    if (window.__orgTable) {
      var lvW = { '正部级': 100, '副部级': 85, '正厅级': 70, '副厅级': 58, '正处级': 45,
        '副处级': 33, '正科级': 22, '副科级': 14, '科员': 6, '一级科员': 6 };
      var rows = [];
      x.cols.forEach(function (col) {
        col.seats.forEach(function (sd) {
          var vac = isVacSeat(g, x.scope, sd);
          var _pdc = dispMainConc(sd);
          rows.push({ seat: _pdc.main, conc: _pdc.conc, org: col.title,
            level: sd.level || '', name: vac ? '' : sd.name, pid: sd.personId,
            vac: !!vac, vacKey: vac ? (vac.postId || sd.title) : '' });
        });
        col.depts.forEach(function (dp) {
          if (dp.head) { var _dp = window.VAC && VAC.deptPost ? VAC.deptPost(g, x.scope, dp.name) : null;
            var _dvac = _dp && (_dp.status === '空缺' || _dp.status === '空缺但有人主持工作');
            rows.push({ seat: dp.head.deptTitle || (dp.name + '负责人'),
              conc: (dp.head.concurrentPosts || []).map(function (c) { return c.title; }),
              org: dp.name, level: dp.head.level || '', name: _dvac ? '' : dp.head.name,
              pid: dp.head.personId, vac: !!_dvac, vacKey: _dp ? _dp.postId : dp.name + '负责人' }); }
          dp.secs.forEach(function (sc) {
            rows.push({ seat: dp.name + '·' + sc.name + '·' + (sc.post || '负责人'), org: dp.name,
              level: sc.rank || '', name: sc.head, pid: sc.person && sc.person.personId,
              vac: false, vacKey: '' });
          });
        });
      });
      /* 去重: 同人同职只一行(副书记/县长在党委政府两列各出现一次合并, 兼任并入) */
      (function () {
        var chiefOf = function (s) { var m = String(s || '').match(/(省长|市长|县长|区长|州长|旗长)$/); return m ? m[1] : ''; };
        var out = [];
        rows.forEach(function (r) {
          var dup = null;
          if (r.pid && !r.vac) {
            dup = out.filter(function (o) {
              if (!o.pid || o.pid !== r.pid || o.vac) return false;
              if (o.seat === r.seat) return true;
              var oc = chiefOf(o.seat.replace(/（.*?）/g, '')), rc = chiefOf(r.seat.replace(/（.*?）/g, ''));
              if (oc && oc === rc) return true;
              if (o.seat.indexOf(r.seat) >= 0 || r.seat.indexOf(o.seat) >= 0) return true;
              var oc2 = (o.conc || []).join('、'), rc2 = (r.conc || []).join('、');
              if (oc2 && (oc2.indexOf(r.seat) >= 0 || r.seat.indexOf(oc2.split('、')[0]) >= 0)) return true;
              if (rc2 && (rc2.indexOf(o.seat) >= 0 || o.seat.indexOf(rc2.split('、')[0]) >= 0)) return true;
              return false;
            })[0];
          }
          if (dup) {
            if (r.seat.length > dup.seat.length) dup.seat = r.seat;
            dup.conc = (dup.conc || []).concat(r.conc || []).filter(function (c, i, a) { return a.indexOf(c) === i; });
          } else out.push(r);
        });
        rows = out;
      })();
      rows.forEach(function (r) {
        var w = lvW[r.level] || 6;
        if (/书记/.test(r.seat) && !/副书记/.test(r.seat)) w += 6;
        else if (/(省长|市长|县长|区长|州长|局长|厅长|主任)$/.test(r.seat.replace(/（.*?）/g, ''))) w += 4;
        r.w = w;
        r.qual = '须具备' + (r.level || '相应') + '任职经历与资格条件，经组织程序任用';
      });
      rows.sort(function (a, b) { return b.w - a.w; });
      return '<div class="card"><div class="ch"><span class="ic">构</span><h3>含权量表</h3>' +
        '<span class="tail">' + esc(x.area) + ' · 共 ' + rows.length + ' 个岗位 · 按含权量降序</span></div>' +
        '<div class="orgSeg"><button type="button" data-orgtable="1">返回组织架构</button>' +
        '<button type="button" class="on" aria-pressed="true">含权量表</button></div>' +
        '<div>' + rows.map(function (r) {
          return '<button type="button" class="orgPowerRow" ' +
            (r.vac ? 'data-orgvac="' + encodeURIComponent(r.vacKey) + '"'
                   : 'data-orgperson="' + encodeURIComponent(r.name) + '" data-title="' +
                     encodeURIComponent(r.seat) + '" data-personid2="' + encodeURIComponent(r.pid || '') + '"') + '>' +
            '<span style="flex:1;min-width:0"><b>' + esc(r.seat) + '</b>' +
            '<span class="powerSub">' + esc(r.org) + ' · ' + esc(r.level) +
            ' · ' + (r.vac ? '空缺待任用' : esc(r.name)) +
            ((r.conc && r.conc.length) ? ' · 兼' + r.conc.map(esc).join('、') : '') +
            '</span></span>' +
            '<b style="color:#6D5BD6;font-size:17px">' + r.w + '</b></button>';
        }).join('') + '</div></div>';
    }
    var pos = g.player.position || {};
    var scopeName = DIVADAPT.scopeLabel(x.scope, pos);
    var areaPath = x.scope === 'province' ? (pos.province || x.area)
      : x.scope === 'city' ? (pos.city === pos.province ? (pos.city || x.area)
          : ((pos.province || '') + ' / ' + (pos.city || x.area)))
      : (pos.city === pos.province ? ((pos.province || '') + ' / ' + (pos.county || x.area))
          : pos.county === pos.city ? ((pos.province || '') + ' / ' + (pos.city || x.area))
          : ((pos.province || '') + ' / ' + (pos.city || '') + ' / ' + (pos.county || x.area)));
    var fold = foldState(g);
    /* 默认展开与玩家最相关系统（本人所在机构所属列），其余默认折叠；
       玩家手动折叠/展开后以存档偏好为准 */
    var mineCol = null;
    x.cols.forEach(function (c) { if (c.depts.some(function (d) { return d.mine; })) mineCol = c.key; });
    var _fullName = x.scope === 'province' ? (pos.province || x.area)
      : x.scope === 'city' ? (pos.city === pos.province ? pos.city : (pos.province || '') + (pos.city || x.area))
      : (pos.city === pos.province ? (pos.province || '') + (pos.county || x.area)
        : pos.county === pos.city ? (pos.province || '') + (pos.city || x.area)
        : (pos.province || '') + (pos.city || '') + (pos.county || x.area));
    var _term2 = DIVADAPT.derive(x.area, x.scope, DIVADAPT.scopeCode(x.scope, pos));
    /* FIX3H 青云志框架：单行面包屑卡（取消大标题卡），岗位动态+关闭在面包屑行右侧，
       返回保留最左小号（返回/关闭分离）；级别基准/代码进 title 与面包屑小字 */
    var _wk = '日一二三四五六'.charAt(new Date(Date.UTC(g.year, g.month - 1, g.day)).getUTCDay());
    var _crumbArea = x.scope === 'province' ? (pos.province || '')
      : x.scope === 'city' ? (pos.city || '') : (pos.county || '');
    var _unreadH = window.VAC && VAC.unreadCount ? VAC.unreadCount(g) : 0;
    var head =
      '<div class="orgFilter" id="orgFilter">' +
      '<div class="orgCrumbRow"><button type="button" class="orgBackBtn" data-orgback="1" aria-label="返回上一级" class="f3jBackX">×</button>' +
      '<div class="orgPath" title="' + esc(_fullName + ' · ' + (_term2.govLabel || _term2.levelLabel) +
        ' · 代码 ' + (_term2.code || '—')) + '">' +
      '<b>' + esc((function () { var a = _crumbArea || x.area || '';
        if (a.length > 5) { try { var dv2 = DIVADAPT.derive(a, x.scope);
          return (dv2.docShort || a) + (dv2.shortChar || ''); } catch (e) {} }
        return a; })()) + ' · ' + esc(scopeName) + '</b></div>' +
      '<button type="button" class="orgCloseBtn" data-orgclose="1" aria-label="关闭组织架构回任务页">×</button></div>' +
      '<div class="orgSeg" role="tablist" aria-label="组织层级">' +
      ([['central', '中央'], ['province', '省级'], ['city', '市级'], ['district', '区县']]).map(function (p) {
        var on = window.__orgViewScope === p[0] || (!window.__orgViewScope && x.scope === p[0]);
        return '<button type="button" class="' + (on ? 'on' : '') + '" data-orglvv="' + p[0] +
          '" aria-pressed="' + on + '">' + esc(p[1]) + '</button>';
      }).join('') +
      '</div>' +
      '<div class="orgRow2">' +
      '<button type="button" class="orgChip" data-unmarried="1" title="私人关系视图，政府网站不出现">未婚</button>' +
      '<button type="button" class="orgChip' + (window.__orgTable ? ' on' : '') +
      '" data-orgtable="1" aria-pressed="' + !!window.__orgTable + '">按含权量排序</button></div></div>';

    if (_vacMode) {
      var _unread2 = VAC.unreadCount ? VAC.unreadCount(g) : 0;
      return '<div class="card">' + head + '<div id="orgListWrap">' + VAC.page(g) + '</div></div>';
    }
    var colsParts = x.cols.map(function (col) {
      var isMine = col.key === mineCol || col.seats.some(function (s) { return s.isPlayer; })
        || col.depts.some(function (d) { return d.mine || (d.head && d.head.isPlayer); });
      var collapsed = fold[col.key] != null ? !!fold[col.key] : !isMine && x.cols.length > 1 && col.key !== 'party';
      /* 党委系统默认展开（班子点名），本人所在系统默认展开，其余折叠 */
      if (fold[col.key] == null && (col.key === 'party' || col.key === 'gov' || isMine)) collapsed = false;
      var seats = col.seats.slice();
      /* 席位口径：以本列编制席位为准，空缺数读 VAC 岗位表 */
      var vacN = col.seats.filter(function (s) { return !!isVacSeat(g, x.scope, s); }).length;
      var seatInfo = col.seatLabel
        ? '共 ' + col.seats.length + ' 席，现任 ' + (col.seats.length - vacN) + ' 人' +
          (vacN ? '，空缺 ' + vacN + ' 席' : '') + ''
        : '共 ' + col.seats.length + ' 人' + (vacN ? '，空缺 ' + vacN + ' 席' : '');
      var body = '', deptBody = '';
      if (!collapsed) {
        body = '<div class="orgSeatBox"><div class="orgSeatBoxHd"><b>' + esc(col.seatLabel || (col.title + '领导班子')) +
          '</b><span>' + esc(seatInfo) + '</span></div>' +
          seats.map(function (s) { return leaderCard(g, x.scope, s, { quota: col.seats.length, filled: col.seats.length - vacN, vac: vacN }); }).join('') + '</div>';
        deptBody = '<div class="orgDeptHd"><b>下设机构</b><span>共 ' + col.depts.length + ' 个机构 · 点机构展开内设机构</span>' +
          '<button class="btn sm" data-orgall="' + col.key + '">全部展开/收起</button></div>' +
          col.depts.map(function (d) { return deptRow(g, x.scope, col, d); }).join('');
      }
      return { seat: '<section class="orgGroup" data-orggroup="' + col.key + '">' +
        '<div class="orgGroupHd" data-orgfold="' + col.key + '" role="button" aria-expanded="' + (!collapsed) + '">' +
        '<span class="sys">' + esc(col.sys) + '</span><b>' + esc(col.title) + '</b>' +
        '<span class="cnt">下设 ' + col.depts.length + ' 个机构 · 点开看全班人马</span>' +
        (isMine ? '<span class="orgTag mine">你在这条线上</span>' : '') +
        '<span class="fold">' + (collapsed ? '展开' : '折叠') + '</span></div>' + body + '</section>',
        dept: deptBody ? '<section class="orgGroup orgDeptGroup" data-orggroup="' + col.key + '-depts">' + deptBody + '</section>' : '' };
    });
    /* fix1of6 各系统班子在前,下设机构在后,一屏先看人 */
    var colsHtml = colsParts.map(function (c) { return c.seat; }).join('') +
      colsParts.map(function (c) { return c.dept; }).join('');

    return '<div class="card">' + head + '<div id="orgListWrap">' + colsHtml + '</div></div>';
  }
  if (window.ORGX2 && ORGX2.render && !ORGX2.__visWrapped) {
    VIS._orgRenderOrig = ORGX2.render;
    ORGX2.render = orgRender;
    ORGX2.__visWrapped = true;
  }
  /* 分组折叠（偏好存本存档 g.__orgFold）+ 负责人点击不触发展开 */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t.closest) return;
    var head = t.closest('[data-depthead]');
    if (head) { e.stopPropagation(); return; }
    var fh = t.closest('[data-orgfold]');
    if (fh && window.G) {
      var key = fh.getAttribute('data-orgfold');
      var fold = foldState(G);
      var cur = fh.getAttribute('aria-expanded') === 'true';
      fold[key] = cur; /* 当前展开 → 折叠=true */
      if (window.__render) __render();
    }
  }, false);

  /* ---------------- 全站清理「兼N」徽标文本（人物卡顶部等） ---------------- */
  function scrubConcBadge(root) {
    (root || document).querySelectorAll('.myPostBadge').forEach(function (el) {
      if (/^兼\d+$/.test((el.textContent || '').trim())) el.remove();
    });
  }

  /* ---------------- 渲染后增强（防循环：只处理新节点） ---------------- */
  var pending = false, __obs = null, __selfChanging = false;
  function measureBottom() {
    var bb = document.getElementById('bottomBar');
    var tb = document.getElementById('tabBar');
    var h = (bb ? bb.offsetHeight : 0) + (tb ? tb.offsetHeight : 0);
    if (h > 40) {
      var v = h + 'px';
      if (document.documentElement.style.getPropertyValue('--bottomStack') !== v)
        document.documentElement.style.setProperty('--bottomStack', v);
    }
  }
  function enhance() {
    pending = false;
    if (window.__isScrolling) { schedule(); return; }
    __selfChanging = true;
    if (__obs) __obs.disconnect();
    try {
      measureBottom();
      buildTop();
      if (window.G && G.player) syncIdentity(G);
      enhanceHome(document);
      enhanceComm();
      scrubConcBadge(document);
    } catch (err) { if (window.console) console.error('[visorg]', err); }
    if (__obs) { __obs.takeRecords(); __obs.observe(document.documentElement, { childList: true, subtree: true }); }
    __selfChanging = false;
  }
  function schedule() {
    if (pending) return; pending = true;
    if (window.__queueAfterScroll) window.__queueAfterScroll(function(){ setTimeout(enhance, 30); });
    else setTimeout(enhance, 30);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
  __obs = new MutationObserver(function (muts) {
    if (__selfChanging) return;
    for (var i = 0; i < muts.length; i++) {
      if (muts[i].addedNodes && muts[i].addedNodes.length) { schedule(); return; }
    }
  });
  __obs.observe(document.documentElement, { childList: true, subtree: true });

  /* ---------------- 自检 26 视觉 / 27 组织架构 ---------------- */
  if (window.REG && REG.selfcheck && !REG.__visSelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var e26 = [], e27 = [];
      try {
        buildTop(); syncIdentity(g);
        var btn = document.getElementById('btnMyPost');
        var ap = document.getElementById('apLabel');
        var date = document.getElementById('dateLabel');
        if (!btn || !btn.classList.contains('visCapsule')) e26.push('身份胶囊未建立');
        else {
          var txt = btn.textContent || '';
          if (txt.indexOf(g.player.name) < 0) e26.push('身份胶囊缺姓名');
          if (txt.indexOf('岁') < 0) e26.push('身份胶囊缺年龄');
          if (txt.indexOf('任现职') < 0) e26.push('身份胶囊缺任现职');
          var l2 = document.getElementById('visIdLine2');
          if (!l2 || !(l2.textContent || '').trim()) e26.push('身份胶囊缺当前岗位');
          if (btn.getBoundingClientRect().height < 44 && btn.offsetParent !== null)
            e26.push('身份胶囊高度<44');
        }
        if (ap && date && ap.offsetParent !== null) {
          var ar = ap.getBoundingClientRect(), dr = date.getBoundingClientRect();
          if (Math.abs(ar.top - dr.top) > 14) e26.push('行动点与日期不在第二行同行');
          if (dr.right < ar.right) e26.push('日期未右对齐');
        }
        var bodyBg = getComputedStyle(document.body).backgroundColor;
        if (bodyBg !== 'rgb(244, 241, 236)') e26.push('页面背景非暖灰#F4F1EC：' + bodyBg);
        var card = document.querySelector('#colMid .card, .card');
        if (card && card.offsetParent !== null) {
          var cs = getComputedStyle(card);
          if (cs.backgroundColor !== 'rgb(255, 253, 248)') e26.push('卡片非奶油暖白#FFFDF8：' + cs.backgroundColor);
          var rad = parseFloat(cs.borderTopLeftRadius) || 0;
          if (rad < 14 || rad > 20) e26.push('卡片圆角不在16-18附近：' + rad);
        }
        var selBtn = document.querySelector('[data-orglvv].primary,[data-comm-target].primary');
        if (selBtn) {
          var sb = getComputedStyle(selBtn).backgroundColor;
          if (sb === 'rgb(109, 91, 214)') e26.push('选中态仍为实心紫');
        }
        var nw = document.getElementById('btnNextWeek');
        if (nw) {
          var commCard = document.getElementById('commTargets');
          if (commCard && commCard.closest('.card') && commCard.closest('.card').contains(nw))
            e26.push('推进一月仍在沟通卡内');
        }
        var tabs = document.querySelectorAll('[data-maintab]');
        if (tabs.length && tabs.length !== 5) e26.push('底栏不是五项：' + tabs.length);
        if (document.documentElement.scrollWidth > window.innerWidth + 1)
          e26.push('横向溢出 ' + document.documentElement.scrollWidth + '>' + window.innerWidth);
        var badge = Array.prototype.some.call(document.querySelectorAll('.myPostBadge,.lv,.orgTag'),
          function (el) { return /^兼\d+$/.test((el.textContent || '').trim()); });
        if (badge) e26.push('仍有兼N徽标');
      } catch (err) { e26.push('自检26异常：' + err.message); }
      try {
        var x = window.ORGX2 ? ORGX2.build(g) : null;
        if (!x) e27.push('组织数据未生成');
        else {
          x.cols.forEach(function (col) {
            var vacN = col.seats.filter(function (s) { return !!isVacSeat(g, x.scope, s); }).length;
            if (vacN > col.seats.length) e27.push(col.title + '空缺数超过席位数');
            col.seats.forEach(function (s) {
              if (new RegExp('(' + ['本地','学院','改革','无'].join('|') + ')' + String.fromCharCode(27966)).test(bgTag(s))) e27.push('背景标签：' + s.name);
              if (/^(军警|干部|工作人员)$/.test(String(s.title || '').trim()))
                e27.push('领导职务泛称：' + s.name + ' ' + s.title);
            });
            col.depts.forEach(function (d) {
              if (d.head && d.head.name && !d.head.personId && !d.head.isPlayer)
                e27.push('机构负责人缺personId：' + d.name + ' ' + d.head.name);
              d.secs.forEach(function (sc) {
                if (/^(军警|干部|工作人员)$/.test(String(sc.post || '').trim()))
                  e27.push('内设岗位泛称：' + d.name + sc.name);
              });
            });
          });
          /* DOM 层（组织页已渲染时）：负责人全可点、整行卡、搜索不溢出、背景分组0、兼N为0 */
          var deptRows = document.querySelectorAll('[data-orgdept]');
          if (deptRows.length) {
            var missing = 0;
            deptRows.forEach(function (el) {
              if (/负责人|主持工作/.test(el.textContent || '')
                  && !el.querySelector('[data-depthead]') && !el.querySelector('[data-orgvac]')) missing++;
            });
            if (missing) e27.push(missing + ' 个机构负责人无点击入口');
            var orgTxt = (document.querySelector('[data-orggroup]') || document.body).textContent || '';
            var allTxt = document.body.textContent || '';
            if (new RegExp('(' + ['本地','学院','改革','无'].join('|') + ')' + String.fromCharCode(27966)).test(orgTxt)) e27.push('组织页出现背景标签');
            if (/兼\d(?![\d年月])/.test(allTxt.replace(/兼任/g, '')) &&
                document.querySelector('.orgLeader')) {
              var badBadge = Array.prototype.some.call(
                document.querySelectorAll('.orgLeader .lv,.orgLeader .orgTag'),
                function (el) { return /^兼\d+$/.test((el.textContent || '').trim()); });
              if (badBadge) e27.push('组织页仍有兼N徽标');
            }
            var si = document.getElementById('orgSearch');
            if (si && si.getBoundingClientRect().right > window.innerWidth + 1)
              e27.push('搜索框超出屏幕');
            var chips = document.querySelectorAll('.orgFilterRow .btn');
            if (chips.length) {
              var tops = {};
              chips.forEach(function (c) { tops[Math.round(c.getBoundingClientRect().top)] = 1; });
              if (Object.keys(tops).length > 1) e27.push('筛选行不是单行');
              chips.forEach(function (c) {
                if (getComputedStyle(c).whiteSpace !== 'nowrap') e27.push('筛选chip可拆字：' + c.textContent);
                if (c.getBoundingClientRect().height < 40) e27.push('筛选chip触控高<40');
              });
              var lvSel = document.querySelectorAll('[data-orglvv].primary');
              if (lvSel.length !== 1) e27.push('层级选中应互斥单选，实际' + lvSel.length + '个');
              var vacBtn = document.querySelector('[data-vacview]');
              if (vacBtn && /未读/.test(vacBtn.textContent.replace(/\d+$/, '')) &&
                  !vacBtn.querySelector('.vacBadge')) e27.push('岗位动态未读未做独立角标');
            }
            document.querySelectorAll('.orgLeader').forEach(function (card) {
              var t = card.textContent || '';
              if (/兼\d/.test(t)) e27.push('领导卡仍有兼N编号');
              var concN = (t.match(/兼任：/g) || []).length;
              if (concN > 1) e27.push('领导卡兼任重复显示：' + t.slice(0, 30));
            });
            var wrapEl = document.querySelector('.wrap');
            var bbEl = document.getElementById('bottomBar'), tbEl = document.getElementById('tabBar');
            if (wrapEl && bbEl && tbEl) {
              var padB = parseFloat(getComputedStyle(wrapEl).paddingBottom) || 0;
              var stack = bbEl.offsetHeight + tbEl.offsetHeight;
              if (padB < stack) e27.push('内容区底部padding不足，末卡会被遮挡：' + padB + '<' + stack);
            }
          }
        }
      } catch (err) { e27.push('自检27异常：' + err.message); }
      items.push({ id: 26, name: '顶部身份栏/暖灰视觉（身份胶囊姓名年龄岗位任现职·第二行行动点左日期右·暖灰奶油卡圆角·选中浅紫·推进一月移出沟通卡·五项底栏·无兼N徽标·无横溢）',
        pass: !e26.length, errors: e26.slice(0, 12) });
      items.push({ id: 27, name: '组织架构层级（路径/席位空缺读岗位表·领导整行完整职务分工级别·兼任全称·下设机构负责人全可点空缺主持分明·普通人员具体岗位·背景分组标签0·搜索不溢出）',
        pass: !e27.length, errors: e27.slice(0, 12) });
      return items;
    };
    REG.__visSelfWrapped = true;
  }
  VIS.orgRender = orgRender;
  VIS.enhance = enhance;
})();

;
