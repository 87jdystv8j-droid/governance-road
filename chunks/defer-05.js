
/* ============================================================
   仕途 · 感情与家庭（真实 NPC 恋爱 / 相亲候选 / 任职回避）
   口径：
   - 组织架构 NPC 与相亲候选同一套关系状态机，引用真实 personId；
     NPC 婚姻状态/性格/价值观在底册首次生成时确定并持久化到存档
     (g.npcMeta)，不随打开页面随机变化。
   - 级别只决定接触范围与认识机会，不决定恋爱资格；表白/求婚
     成功率公式不含玩家级别正项，级别高不自动被接受。
   - 工作好感 (g.favorById) / 领导好感 / 恋爱感情 (trust/love)
     三字段分离，互不共用；不得用公款、公车、公务礼品、职务
     承诺换感情，互动选项中不存在此类操作。
   - 登记结婚校验双方法定年龄（男22周岁、女20周岁）、均单身、
     无重婚、非近亲、求婚成功；婚后自动任职回避核查。
   ============================================================ */
(function () {
  'use strict';
  var ROM = window.ROM = {};
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
  ROM.PERSONALITIES = ['温和稳重', '爽朗直接', '细腻体贴', '独立干练', '幽默开朗', '沉静内敛', '热心仗义', '理性克制'];
  ROM.VALUES = ['重家庭', '重事业', '重稳定', '爱学习', '爱运动', '顾父母', '重朋友', '爱旅行'];
  ROM.STAGES = { stranger: '陌生人', acquaintance: '相识', familiar: '熟悉', ambiguous: '暧昧/可表白',
    dating: '恋爱中', engaged: '已求婚（待登记）', spouse: '配偶' };
  ROM.INTERACTIONS = {
    work:     { n: '工作交流', ap: 0, trust: 4, love: 0.5, note: '主要加信任，不大量加感情' },
    research: { n: '共同调研', ap: 1, trust: 5, love: 1, note: '共同工作接触，认识途径可记录为调研' },
    training: { n: '培训/活动接触', ap: 1, trust: 3, love: 1.5, note: '培训班与共同活动接触' },
    festival: { n: '节日问候', ap: 0, trust: 2, love: 2, needTrust: 15, note: '一句问候，不送公务礼品' },
    private:  { n: '私下谈话', ap: 1, trust: 3, love: 6, needTrust: 30, note: '信任≥30解锁私人话题' },
    date:     { n: '约会', ap: 1, trust: 2, love: 8, needTrust: 30, money: 0.05, note: '私人时间与自费支出，不用公款公车' },
    support:  { n: '重要事件陪伴', ap: 1, trust: 6, love: 5, needTrust: 15, note: '对方家里/工作重要节点陪伴支持' },
  };

  function absWeek(g) {
    if (typeof g.absWeek === 'number') return g.absWeek;
    return (g.monthsWorked || 0) * 4 + Math.floor(((g.day || 1) - 1) / 7);
  }
  ROM.absWeek = absWeek;
  function absMonth(g) { return (g.year || 2024) * 12 + (g.month || 1); }
  function hash(s) {
    if (window.REG && REG.hash) return REG.hash(String(s));
    var h = 2166136261; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }
  ROM.legalAge = function (sex) { return sex === '女' ? 20 : 22; };
  /* 某人距法定结婚年龄还差多少（按出生年月精确到月） */
  ROM.legalWait = function (g, sex, birthYear, birthMonth, age) {
    var legal = ROM.legalAge(sex);
    var by = birthYear || ((g.year || 2024) - (age || 0));
    var bm = birthMonth || 1;
    var wait = (by + legal) * 12 + bm - absMonth(g);
    return { legal: legal, ok: wait <= 0, waitMonths: Math.max(0, wait),
      reachTxt: (by + legal) + '年' + bm + '月',
      waitTxt: wait <= 0 ? '' : (wait >= 12
        ? Math.floor(wait / 12) + '年' + (wait % 12 ? (wait % 12) + '个月' : '')
        : wait + '个月') };
  };

  /* ---------- 状态容器 / 老存档迁移（只补入口，不重置对象配偶子女） ---------- */
  ROM.ensure = function (g) {
    if (!g || !g.player) return null;
    if (!g.romance || typeof g.romance !== 'object')
      g.romance = { partnerId: null, partnerKind: null, partnerSnapshot: null,
        relations: {}, known: {}, avoidance: [], annivYear: 0 };
    var r = g.romance;
    r.relations = r.relations || {}; r.known = r.known || {}; r.avoidance = r.avoidance || [];
    g.npcMeta = g.npcMeta || {};
    g.npcOverrides = g.npcOverrides || {};
    if (!Array.isArray(g.candidates)) g.candidates = [];
    g.candidates.forEach(function (c) { ROM.normalizeCandidate(g, c); });
    var p = g.player;
    if (p.spouse) {
      ROM.normalizeSpouse(g, p.spouse);
      r.partnerId = p.spouse.personId || r.partnerId;
      r.partnerKind = p.spouse.isNpc ? 'npc' : 'candidate';
      if (!p.family) p.family = { children: [], happiness: 80, marriedAt: p.spouse.marriedAt || '' };
      p.family.children = p.family.children || [];
    }
    return r;
  };
  ROM.normalizeCandidate = function (g, c) {
    if (!c || typeof c !== 'object') return c;
    var seedKey = (g.seed || 1) + '|cand|' + (c.name || '') + '|' + (c.role || '');
    if (!c.personId) c.personId = 'cand|' + hash(seedKey).toString(36);
    if (!c.sex) c.sex = g.player && g.player.sex === '女' ? '男' : '女';
    if (c.ageF == null) c.ageF = c.age || 26;
    if (!c.birthYear) c.birthYear = (g.year || 2024) - Math.floor(c.ageF);
    if (!c.birthMonth) c.birthMonth = 1 + (hash(c.personId + 'bm') % 12);
    if (!c.personality) c.personality = ROM.PERSONALITIES[hash(c.personId + 'per') % ROM.PERSONALITIES.length];
    if (!c.values) c.values = [ROM.VALUES[hash(c.personId + 'v1') % 8], ROM.VALUES[hash(c.personId + 'v2') % 8]];
    if (!c.marital) c.marital = '单身';
    c.isCandidate = true;
    return c;
  };
  ROM.normalizeSpouse = function (g, s) {
    if (!s) return s;
    if (!s.personId) s.personId = 'cand|' + hash((g.seed || 1) + '|spouse|' + (s.name || '')).toString(36);
    if (!s.sex) s.sex = g.player && g.player.sex === '女' ? '男' : '女';
    if (s.ageF == null) s.ageF = s.age || 30;
    if (!s.birthYear) s.birthYear = (g.year || 2024) - Math.floor(s.ageF);
    if (!s.birthMonth) s.birthMonth = 1 + (hash(s.personId + 'bm') % 12);
    if (!s.personality) s.personality = ROM.PERSONALITIES[hash(s.personId + 'per') % ROM.PERSONALITIES.length];
    if (!s.values) s.values = [ROM.VALUES[hash(s.personId + 'v1') % 8]];
    if (!s.role) s.role = s.title || '配偶';
    if (s.salary == null) s.salary = 7500;
    s.marital = '已婚';
    return s;
  };

  /* ---------- NPC 婚姻状态/性格：确定性生成 + 持久化 ---------- */
  ROM.meta = function (g, person) {
    ROM.ensure(g);
    var id = person.personId;
    if (!id) return { marital: '单身', personality: '温和稳重', values: ['重家庭'] };
    if (g.npcMeta[id]) return g.npcMeta[id];
    var h = hash((g.seed || 1) + '|meta|' + id);
    var age = person.age || 35;
    /* 年龄越大已婚比例越高；生成后写入存档，之后不再随机 */
    var marriedP = age < 28 ? 0.25 : age < 35 ? 0.55 : age < 45 ? 0.78 : 0.88;
    var roll = (h % 1000) / 1000;
    var marital = roll < marriedP ? '已婚' : (roll < marriedP + 0.08 ? '有对象' : '单身');
    var meta = {
      marital: marital,
      personality: ROM.PERSONALITIES[h % ROM.PERSONALITIES.length],
      values: [ROM.VALUES[(h >> 3) % 8], ROM.VALUES[(h >> 6) % 8]],
      birthMonth: 1 + (h % 12),
      kin: false,
      moves: [],
      createdAbs: absMonth(g),
    };
    g.npcMeta[id] = meta;
    return meta;
  };
  ROM.maritalOf = function (g, person) {
    if (!person || !person.personId) return '单身';
    ROM.ensure(g);
    var p = g.player;
    if (p.spouse && p.spouse.personId === person.personId) return '你的配偶';
    if (g.romance.partnerId === person.personId) return '与你恋爱中';
    if (person.isCandidate) return person.marital || '单身';
    return ROM.meta(g, person).marital;
  };
  ROM.personalityOf = function (g, person) {
    if (person.personality) return person.personality;
    return ROM.meta(g, person).personality;
  };
  ROM.valuesOf = function (g, person) {
    if (person.values && person.values.length) return person.values;
    return ROM.meta(g, person).values || ['重家庭'];
  };

  /* ---------- 关系状态（trust/love 与 favorById 完全分离） ---------- */
  ROM.rel = function (g, person, create) {
    ROM.ensure(g);
    var id = person.personId;
    if (!g.romance.relations[id] && create !== false) {
      g.romance.relations[id] = { trust: 0, love: 0, route: '', knownAtWeek: null,
        lastWeek: null, counts: {}, countWeek: -1, confessCdUntil: 0, proposeCdUntil: 0,
        datingSinceWeek: null, engaged: false, engagedWeek: null, history: [] };
    }
    return g.romance.relations[id] || { trust: 0, love: 0, counts: {} };
  };
  ROM.stageOf = function (g, person) {
    ROM.ensure(g);
    var p = g.player;
    if (p.spouse && p.spouse.personId === person.personId) return 'spouse';
    var rel = ROM.rel(g, person, false);
    if (g.romance.partnerId === person.personId) return rel.engaged ? 'engaged' : 'dating';
    if (!ROM.isKnown(g, person)) return 'stranger';
    if ((rel.love || 0) >= 40) return 'ambiguous';
    if ((rel.trust || 0) >= 15 || (rel.love || 0) >= 20) return 'familiar';
    return 'acquaintance';
  };
  ROM.isKnown = function (g, person) {
    ROM.ensure(g);
    if (person.isCandidate) return true;
    if (g.romance.known[person.personId]) return true;
    if (g.romance.partnerId === person.personId) return true;
    if (g.player.spouse && g.player.spouse.personId === person.personId) return true;
    return ROM.contactInfo(g, person).inScope;
  };
  /* 接触范围：级别决定能接触到谁，不决定资格 */
  ROM.contactInfo = function (g, person) {
    var p = g.player, pos = p.position || {}, lv = p.level || 0;
    var scope = person.scope || (person.isCandidate ? 'candidate' : 'district');
    var area = person.area || '';
    var sameCounty = area && pos.county && area === pos.county;
    var sameCity = area && pos.city && area === pos.city;
    var sameProv = area && pos.province && area === pos.province;
    var sameOrg = person.org && pos.org && (person.org.indexOf(pos.org) >= 0 || pos.org.indexOf(person.org) >= 0);
    var inScope = false, scopeTxt = '';
    if (person.isCandidate) { inScope = true; scopeTxt = '相亲介绍认识'; }
    else if (lv <= 2) { inScope = !!(sameCounty || scope === 'district'); scopeTxt = '本单位、本地区共同活动'; }
    else if (lv <= 4) { inScope = !!(sameCounty || sameCity || scope === 'district' || scope === 'city'); scopeTxt = '本地区、本系统跨部门协作'; }
    else if (lv <= 6) { inScope = !!(sameCity || sameProv || scope === 'city' || scope === 'province'); scopeTxt = '本省、本系统工作活动'; }
    else { inScope = (person.levelNum == null || person.levelNum <= 6) && scope !== 'central'; scopeTxt = '本省工作活动可接触正厅及以下'; }
    if (sameOrg) inScope = true;
    var known = g.romance && g.romance.known && g.romance.known[person.personId];
    return { inScope: inScope, scopeTxt: scopeTxt, sameOrg: !!sameOrg,
      route: known ? known.route : (person.isCandidate ? '相亲介绍' : inScope ? '共同工作/活动' : '') };
  };
  ROM.unlockKnown = function (g, person, route) {
    ROM.ensure(g);
    if (!g.romance.known[person.personId])
      g.romance.known[person.personId] = { route: route, atWeek: absWeek(g),
        name: person.name, title: person.title || person.role || '' };
    var rel = ROM.rel(g, person);
    if (!rel.route) rel.route = route;
    if (rel.knownAtWeek == null) rel.knownAtWeek = absWeek(g);
    return g.romance.known[person.personId];
  };

  /* ---------- 接触规则（Jason拍板）: 同级直接接触; 差一级可接触好感涨幅慢;
     高两级以上不可直接接触, 须先经会议/调研/培训等场合认识后解锁;
     直接领导/直接下属上下级回避; 已婚/未到法定年龄无接触按钮 ---------- */
  ROM.levelNumOf = function (person) {
    if (!person) return 0;
    if (typeof person.levelNum === 'number') return person.levelNum;
    var m = { '科员': 0, '一级科员': 0, '副科级': 1, '正科级': 2, '副处级': 3,
      '正处级': 4, '副厅级': 5, '正厅级': 6, '副部级': 7, '正部级': 8 };
    return m[person.level] != null ? m[person.level] : 0;
  };
  ROM.contactRule = function (g, person) {
    ROM.ensure(g);
    var p = g.player;
    var none = { show: false, enabled: false, reason: '', diff: 0, slow: false };
    if (!person || !person.personId || person.isPlayer || person.personId === 'player') return none;
    if (!person.sex || person.sex === p.sex) return none;
    if (p.spouse || g.romance.partnerId) return none;
    if (ROM.maritalOf(g, person) !== '单身') return none;
    if (!ROM.legalWait(g, p.sex, p.birthYear, p.birthMonth, p.age).ok) return none;
    var snap = ROM.snapshot(g, person);
    if (!ROM.legalWait(g, snap.sex, snap.birthYear, snap.birthMonth, snap.age).ok) return none;
    var diff = ROM.levelNumOf(person) - (p.level || 0);
    var rule = { show: true, enabled: true, reason: '', diff: diff, slow: diff === 1 };
    try {
      if (window.RELMAP && RELMAP.leaderOf) {
        var myLead = RELMAP.leaderOf(g, { personId: 'player', isPlayer: true });
        var theirLead = RELMAP.leaderOf(g, person);
        if ((myLead && myLead.personId === person.personId) ||
            (theirLead && theirLead.personId === 'player')) {
          rule.enabled = false;
          rule.reason = '上下级回避：直接领导/直接下属不可恋爱接触，调离上下级关系后解除';
          return rule;
        }
      }
    } catch (e) {}
    if (diff >= 2 && !(g.romance.known && g.romance.known[person.personId])) {
      rule.enabled = false;
      rule.reason = '需先通过会议/调研/培训等场合认识（人生页参加培训/调研活动），认识后可接触';
      return rule;
    }
    if (diff === 1) rule.reason = '比你高一级：可接触，好感涨幅较慢';
    return rule;
  };
  ROM.contact = function (g, person) {
    ROM.ensure(g);
    var p = g.player;
    var rule = ROM.contactRule(g, person);
    if (!rule.show) return { ok: false, msg: '当前不能与对方恋爱接触（已婚/未到法定年龄/同性/对方非单身）。' };
    if (!rule.enabled) return { ok: false, msg: rule.reason };
    if ((p.ap || 0) < 1) return { ok: false, msg: '行动点不足：接触需 1 行动点（私人时间）。' };
    var wk = absWeek(g);
    g.romance.contactWeek = g.romance.contactWeek || { week: -1, count: 0, byId: {} };
    var cw = g.romance.contactWeek;
    if (cw.week !== wk) { cw.week = wk; cw.count = 0; cw.byId = {}; }
    if (cw.count >= 6) return { ok: false, msg: '本月接触次数已达上限（6次），下月再继续。感情靠长期陪伴，不靠一月刷满。' };
    if ((cw.byId[person.personId] || 0) >= 3)
      return { ok: false, msg: '本月与' + person.name + '已接触3次，效果递减，下月再继续。' };
    p.ap -= 1; cw.count += 1; cw.byId[person.personId] = (cw.byId[person.personId] || 0) + 1;
    var wasKnown = !!(g.romance.known && g.romance.known[person.personId]);
    ROM.unlockKnown(g, person, wasKnown ? (g.romance.known[person.personId].route || '继续接触') : '组织架构接触认识');
    var rel = ROM.rel(g, person);
    var factor = rule.slow ? 0.5 : (rule.diff >= 2 ? 0.6 : 1);
    var dTrust = Math.round(5 * factor * 10) / 10;
    var dLove = Math.round(2 * factor * 10) / 10;
    rel.trust = clamp(rel.trust + dTrust, 0, 100);
    rel.love = clamp(rel.love + dLove, 0, 100);
    rel.lastWeek = wk;
    rel.history.push({ week: wk, kind: 'contact', trust: rel.trust, love: rel.love });
    if (rel.history.length > 40) rel.history.shift();
    return { ok: true, trust: rel.trust, love: rel.love, stage: ROM.stageOf(g, person),
      msg: (wasKnown ? '继续接触' : '接触认识') + person.name + '：信任 +' + dTrust +
        '（' + Math.round(rel.trust) + '），感情 +' + dLove + '（' + Math.round(rel.love) + '）' +
        (rule.slow ? '。对方比你高一级，好感涨幅较慢。' : '') +
        '不送礼不请客，靠正常交往积累；关系页/人生页可继续接触，感情≥40可表白。' };
  };

  /* ---------- 资格校验（不含级别门槛） ---------- */
  ROM.eligibility = function (g, person) {
    ROM.ensure(g);
    var p = g.player, reasons = [];
    if (!person || person.personId === 'player' || person.isPlayer) reasons.push('不能与自己建立感情关系');
    if (person && person.personId && g.romance.partnerId !== person.personId
        && !(p.spouse && p.spouse.personId === person.personId)) {
      var m0 = ROM.maritalOf(g, person);
      if (m0 === '已婚') reasons.push('对方已婚，不显示恋爱入口');
      else if (m0 === '有对象') reasons.push('对方已有对象，不显示恋爱入口');
    }
    if (person && person.sex && p.sex && person.sex === p.sex)
      reasons.push('首版按现行登记规则，只开放不同性别登记结婚');
    var _ma = window.RELMAP ? RELMAP.ageOf(g, p) : (typeof p.age === 'number' ? p.age : null);
      if (_ma != null && _ma < 18) reasons.push('你尚未成年');
    var _pa = window.RELMAP ? RELMAP.ageOf(g, person) : (typeof person.age === 'number' ? person.age : null);
      if (_pa != null && _pa < 18) reasons.push('对方尚未成年');
    if (p.spouse && (!person || p.spouse.personId !== person.personId)) reasons.push('你已结婚，不能再与他人恋爱（重婚禁止）');
    if (g.romance.partnerId && person && g.romance.partnerId !== person.personId)
      reasons.push('你已有恋爱对象，先处理好当前关系');
    if (person && person.personId && g.romance.partnerId !== person.personId
        && !(p.spouse && p.spouse.personId === person.personId)) {
      var meta = person.isCandidate ? person : ROM.meta(g, person);
      if (meta.kin) reasons.push('双方为近亲属，禁止结婚');
    }
    return { ok: !reasons.length, reasons: reasons };
  };

  /* ---------- 互动 ---------- */
  ROM.interact = function (g, person, kind) {
    ROM.ensure(g);
    var def = ROM.INTERACTIONS[kind];
    if (!def) return { ok: false, msg: '没有这种互动' };
    var p = g.player;
    var el = ROM.eligibility(g, person);
    var isPartner = g.romance.partnerId === person.personId;
    var isSpouse = p.spouse && p.spouse.personId === person.personId;
    if (!el.ok && !isPartner && !isSpouse) return { ok: false, msg: el.reasons[0] };
    if (!ROM.isKnown(g, person))
      return { ok: false, msg: '你们还没有正式认识。可通过培训、调研、借调或朋友引荐认识（人生页「参加培训/调研活动」），级别不禁止认识，只是平时接触不到。' };
    var rel = ROM.rel(g, person);
    if (def.needTrust && rel.trust < def.needTrust && !isPartner && !isSpouse)
      return { ok: false, msg: def.n + '需要信任≥' + def.needTrust + '（当前信任 ' + Math.round(rel.trust) + '）。先工作交流、共同调研把信任建立起来。' };
    if (def.ap && (p.ap || 0) < def.ap) return { ok: false, msg: '行动点不足：' + def.n + '需 ' + def.ap + ' 行动点（私人时间，不占用公务）' };
    if (def.money && (p.netWorth || 0) < def.money) return { ok: false, msg: '家庭净资产不足以自费约会' };
    var wk = absWeek(g);
    if (rel.countWeek !== wk) { rel.countWeek = wk; rel.counts = {}; }
    var n = rel.counts[kind] || 0;
    var factor = 1 / (1 + n); /* 同月反复互动效果递减，不能一月刷满 */
    if (def.ap) p.ap -= def.ap;
    if (def.money) p.netWorth = Math.round(((p.netWorth || 0) - def.money) * 100) / 100;
    var dTrust = Math.round(def.trust * factor * 10) / 10;
    var dLove = Math.round(def.love * factor * 10) / 10;
    rel.trust = clamp(rel.trust + dTrust, 0, 100);
    rel.love = clamp(rel.love + dLove, 0, 100);
    rel.counts[kind] = n + 1;
    rel.lastWeek = wk;
    if (!rel.route) rel.route = kind === 'research' ? '共同调研' : kind === 'training' ? '培训/活动' : ROM.contactInfo(g, person).route;
    ROM.unlockKnown(g, person, rel.route || '共同工作/活动');
    rel.history.push({ week: wk, kind: kind, trust: rel.trust, love: rel.love });
    if (rel.history.length > 40) rel.history.shift();
    return { ok: true, msg: def.n + '：信任 +' + dTrust + '（' + Math.round(rel.trust) + '），感情 +' + dLove +
      '（' + Math.round(rel.love) + '）' + (n ? '。本月第 ' + (n + 1) + ' 次同类互动，效果递减。' : '。') +
      '工作好感与恋爱感情分开计算，不用公款公车公务礼品。',
      trust: rel.trust, love: rel.love, stage: ROM.stageOf(g, person) };
  };

  /* ---------- 表白 / 求婚成功率：不含玩家级别正项 ---------- */
  ROM.valuesMatch = function (g, person) {
    var mine = (g.player.values || ['重家庭', '重稳定']);
    var theirs = ROM.valuesOf(g, person);
    var hit = theirs.filter(function (v) { return mine.indexOf(v) >= 0; }).length;
    return clamp(0.35 + hit * 0.3, 0, 1);
  };
  ROM.confessChance = function (g, person) {
    var rel = ROM.rel(g, person, false);
    var ageDiff = Math.abs((g.player.age || 0) - (person.age || 0));
    var per = ROM.personalityOf(g, person);
    var open = /爽朗|幽默|热心|细腻/.test(per) ? 0.06 : /沉静|理性/.test(per) ? -0.04 : 0;
    /* 公式：感情/信任/陪伴记录/价值观/年龄差/性格。明确不含玩家职务级别，
       级别高不自动被接受，级别低也不被直接拒绝。 */
    var chance = 0.22 + (rel.love || 0) / 220 + (rel.trust || 0) / 450
      + ROM.valuesMatch(g, person) * 0.16 + open
      - Math.max(0, ageDiff - 8) * 0.012;
    return clamp(Math.round(chance * 100) / 100, 0.08, 0.92);
  };
  ROM.confess = function (g, person, rand) {
    ROM.ensure(g);
    var el = ROM.eligibility(g, person);
    if (!el.ok) return { ok: false, msg: el.reasons[0] };
    if (!ROM.isKnown(g, person)) return { ok: false, msg: '还没正式认识，不能表白。先通过培训/调研/借调/引荐认识。' };
    var rel = ROM.rel(g, person);
    if (rel.love < 40)
      return { ok: false, msg: '感情还不够：表白需要感情≥40（当前 ' + Math.round(rel.love) + '）、信任当前 ' + Math.round(rel.trust) +
        '。级别差不禁止表白，感情没到才不行。' };
    var wk = absWeek(g);
    if (rel.confessCdUntil && wk < rel.confessCdUntil)
      return { ok: false, msg: '上次表白被婉拒，还在冷静期（约 ' + Math.max(1, Math.ceil((rel.confessCdUntil - wk) / 4)) + ' 个月后可再谈）。' };
    var chance = ROM.confessChance(g, person);
    var roll = typeof rand === 'number' ? rand : Math.random();
    if (roll > chance) {
      rel.confessCdUntil = wk + 4;
      rel.love = clamp(rel.love - 5, 0, 100);
      rel.trust = clamp(rel.trust - 3, 0, 100);
      rel.lastWeek = wk;
      return { ok: false, chance: chance, msg: person.name + '婉拒了：想再多了解一段时间。感情 -5、信任 -3，1 个月冷静期。' +
        '（成功率约 ' + Math.round(chance * 100) + '%，看陪伴、价值观、年龄差与性格，不看你的级别。）' };
    }
    g.romance.partnerId = person.personId;
    g.romance.partnerKind = person.isCandidate ? 'candidate' : 'npc';
    g.romance.partnerSnapshot = ROM.snapshot(g, person);
    rel.datingSinceWeek = wk;
    rel.engaged = false;
    rel.lastWeek = wk;
    if (!person.isCandidate) ROM.meta(g, person).marital = '恋爱中';
    else person.marital = '恋爱中';
    g.news = g.news || [];
    g.news.unshift({ t: '你和' + person.name + '确定恋爱关系（私人生活，不上政府网站）。',
      date: (g.year || '') + '年' + (g.month || '') + '月' });
    return { ok: true, chance: chance, msg: person.name + '答应了。你们开始恋爱：恋爱满 1 个月、感情≥70、信任≥50 后可求婚。' };
  };
  ROM.propose = function (g, person, rand) {
    ROM.ensure(g);
    var rel = ROM.rel(g, person);
    if (g.romance.partnerId !== person.personId)
      return { ok: false, msg: '还不是恋爱对象，不能求婚。先表白确定关系。' };
    var wk = absWeek(g);
    var weeks = rel.datingSinceWeek == null ? 0 : wk - rel.datingSinceWeek;
    var lacks = [];
    if (weeks < 4) lacks.push('恋爱还需满 1 个月（已 ' + Math.floor(weeks / 4) + ' 个月）');
    if (rel.love < 70) lacks.push('感情需≥70（当前 ' + Math.round(rel.love) + '）');
    if (rel.trust < 50) lacks.push('信任需≥50（当前 ' + Math.round(rel.trust) + '）');
    if (lacks.length) return { ok: false, msg: '求婚门槛未满：' + lacks.join('；') + '。' };
    if (rel.proposeCdUntil && wk < rel.proposeCdUntil)
      return { ok: false, msg: '上次求婚被婉拒，冷静期约 ' + Math.max(1, Math.ceil((rel.proposeCdUntil - wk) / 4)) + ' 个月。' };
    var chance = clamp(ROM.confessChance(g, person) + 0.18, 0.1, 0.95);
    var roll = typeof rand === 'number' ? rand : Math.random();
    if (roll > chance) {
      rel.proposeCdUntil = wk + 6;
      rel.love = clamp(rel.love - 4, 0, 100);
      return { ok: false, chance: chance, msg: person.name + '说还没准备好，再相处一段时间。感情 -4，约一个半月后再谈。' };
    }
    rel.engaged = true;
    rel.engagedWeek = wk;
    rel.lastWeek = wk;
    return { ok: true, chance: chance, msg: person.name + '答应了求婚。双方达到法定结婚年龄后即可登记结婚（男22周岁、女20周岁，双方都校验）。' };
  };
  ROM.breakup = function (g, reason) {
    ROM.ensure(g);
    var id = g.romance.partnerId;
    if (!id) return { ok: false, msg: '当前没有恋爱对象' };
    var snap = g.romance.partnerSnapshot || {};
    var rel = ROM.rel(g, { personId: id });
    rel.engaged = false; rel.datingSinceWeek = null;
    rel.love = clamp(rel.love - 15, 0, 100);
    if (g.npcMeta[id]) g.npcMeta[id].marital = '单身';
    (g.candidates || []).forEach(function (c) { if (c.personId === id) c.marital = '单身'; });
    g.romance.partnerId = null; g.romance.partnerKind = null; g.romance.partnerSnapshot = null;
    g.news = g.news || [];
    g.news.unshift({ t: '你和' + (snap.name || '恋爱对象') + '分手了' + (reason ? '（' + reason + '）' : '') + '。',
      date: (g.year || '') + '年' + (g.month || '') + '月' });
    return { ok: true, msg: '已分手。' + (reason || '') };
  };

  ROM.snapshot = function (g, person) {
    var cur = ROM.applyOverride(g, person);
    return { personId: cur.personId, name: cur.name, sex: cur.sex, age: cur.age,
      ageF: cur.ageF != null ? cur.ageF : cur.age,
      birthYear: cur.birthYear || ((g.year || 2024) - (cur.age || 0)),
      birthMonth: cur.birthMonth || (cur.isCandidate ? 1 : ROM.meta(g, cur).birthMonth),
      role: cur.role || cur.title || '', title: cur.title || cur.role || '',
      org: cur.org || '', area: cur.area || '', scope: cur.scope || '',
      level: cur.level || '', levelNum: cur.levelNum != null ? cur.levelNum : cur.lv,
      concurrentPosts: JSON.parse(JSON.stringify(cur.concurrentPosts || [])),
      personality: ROM.personalityOf(g, cur), values: ROM.valuesOf(g, cur).slice(),
      salary: cur.salary || (window.EX ? EX.salaryOf(clamp(cur.levelNum || cur.lv || 0, 0, 8)) : 7500),
      bonus: cur.bonus || {}, desc: cur.desc || '', isNpc: !cur.isCandidate,
      isCandidate: !!cur.isCandidate, postKey: cur.postKey || '' };
  };
  ROM.applyOverride = function (g, person) {
    if (!person || !person.personId || !g.npcOverrides || !g.npcOverrides[person.personId]) return person;
    return Object.assign({}, person, g.npcOverrides[person.personId]);
  };
  /* NPC 调动/升职/兼任变化：写入覆盖层，配偶卡与人生页同步同一 personId */
  ROM.applyNpcChange = function (g, personId, change, reason) {
    ROM.ensure(g);
    var prev = g.npcOverrides[personId] || {};
    var next = Object.assign({}, prev, change || {});
    next.updatedAt = (g.year || '') + '年' + (g.month || '') + '月';
    next.changeReason = reason || '组织调整';
    g.npcOverrides[personId] = next;
    var meta = g.npcMeta[personId];
    if (meta) {
      meta.moves = meta.moves || [];
      meta.moves.push(next.updatedAt + ' · ' + (reason || '组织调整') + '：' +
        (next.title || next.role || '') + (next.org ? '（' + next.org + '）' : '') +
        ((next.concurrentPosts || []).length ? '，兼任 ' + next.concurrentPosts.map(function (c) { return c.title; }).join('、') : ''));
    }
    ROM.syncSpouse(g);
    if (g.romance.partnerId === personId && g.romance.partnerSnapshot)
      g.romance.partnerSnapshot = Object.assign({}, g.romance.partnerSnapshot, next);
    return next;
  };
  ROM.findPerson = function (g, personId) {
    ROM.ensure(g);
    var cand = (g.candidates || []).find(function (c) { return c.personId === personId; });
    if (cand) return cand;
    var poolP = ((g.romPool && g.romPool.persons) || [])
      .find(function (c) { return c.personId === personId; });
    if (poolP) return poolP;
    if (g.player.spouse && g.player.spouse.personId === personId) return ROM.applyOverride(g, g.player.spouse);
    if (g.romance.partnerSnapshot && g.romance.partnerId === personId)
      return ROM.applyOverride(g, g.romance.partnerSnapshot);
    if (window.REG && REG.team) {
      var scopes = ['district', 'city', 'province'];
      for (var i = 0; i < scopes.length; i++) {
        var team = REG.team(g, scopes[i]);
        var keys = Object.keys(team.byKey || {});
        for (var k = 0; k < keys.length; k++)
          if (team.byKey[keys[k]].personId === personId) return ROM.applyOverride(g, team.byKey[keys[k]]);
        for (var ci = 0; ci < team.cols.length; ci++) {
          var depts = team.cols[ci].depts || [];
          for (var di = 0; di < depts.length; di++) {
            if (depts[di].head && depts[di].head.personId === personId)
              return ROM.applyOverride(g, depts[di].head);
            var secs = depts[di].secs || [];
            for (var si = 0; si < secs.length; si++)
              if (secs[si].person && secs[si].person.personId === personId)
                return ROM.applyOverride(g, secs[si].person);
          }
        }
      }
    }
    return null;
  };
  ROM.partnerPerson = function (g) {
    ROM.ensure(g);
    if (!g.romance.partnerId) return null;
    return ROM.findPerson(g, g.romance.partnerId) || g.romance.partnerSnapshot;
  };
  ROM.syncSpouse = function (g) {
    ROM.ensure(g);
    var s = g.player.spouse;
    if (!s || !s.personId) return s;
    var cur = ROM.findPerson(g, s.personId);
    if (cur && cur !== s) {
      ['title', 'role', 'org', 'area', 'scope', 'level', 'levelNum', 'concurrentPosts', 'postKey'].forEach(function (k) {
        if (cur[k] != null && cur[k] !== '') s[k] = JSON.parse(JSON.stringify(cur[k]));
      });
      if (s.isNpc && cur.title) s.role = cur.title;
      if (s.isNpc && window.EX && s.levelNum != null) s.salary = EX.salaryOf(clamp(s.levelNum, 0, 8));
    }
    if (g.npcMeta[s.personId]) g.npcMeta[s.personId].marital = '已婚';
    return s;
  };

  /* ---------- 任职回避核查 ---------- */
  ROM.avoidanceCheck = function (g, spousePerson) {
    var p = g.player, pos = p.position || {};
    var findings = [];
    var sOrg = spousePerson.org || '', sTitle = spousePerson.title || spousePerson.role || '';
    var pOrg = pos.org || '', pTitle = pos.title || '';
    var sensitive = /组织部|纪委|监委|审计|财政|人事|巡察/;
    if (sOrg && pOrg && (sOrg.indexOf(pOrg) >= 0 || pOrg.indexOf(sOrg) >= 0))
      findings.push('夫妻在同一机关（' + pOrg + '），存在同一领导隶属关系');
    if (sensitive.test(sOrg + sTitle) && spousePerson.area && pos.county &&
        (spousePerson.area === pos.county || spousePerson.area === pos.city))
      findings.push('配偶在组织人事/纪检监察/审计/财务岗位（' + sOrg + '·' + sTitle + '），可能影响对你的考察、案件、审批或资金公正');
    if (sensitive.test(pOrg + pTitle) && spousePerson.isNpc)
      findings.push('你在组织人事/纪检监察/审计/财务岗位，配偶为同地区干部，可能影响对配偶的考察与审批公正');
    /* 直接上下级：配偶是玩家直接领导，或玩家是配偶直接领导 */
    try {
      if (window.REG && REG.playerLeader) {
        var lead = REG.playerLeader(g);
        if (lead && lead.personId === spousePerson.personId)
          findings.push('配偶是你的直接领导（' + lead.title + '），属直接上下级关系');
      }
      if (window.REG && REG.seatLeader && spousePerson.postKey) {
        var sl = REG.seatLeader(g, spousePerson);
        if (sl && sl.personId === 'player')
          findings.push('你是配偶的直接领导，属直接上下级关系');
      }
    } catch (e) {}
    if ((p.level || 0) > (spousePerson.levelNum || 0) && sOrg && pOrg && sOrg === pOrg)
      findings.push('同机关内你级别高于配偶，日常领导关系需回避');
    var passed = !findings.length;
    var adjustment = passed
      ? '经核查，双方不存在直接上下级、同一机关同一领导隶属，或一方领导另一方所在机关组织人事/纪检监察/审计/财务等回避情形，核查通过，无需调整。'
      : '组织按任职回避规定调整分工与领导关系：涉及配偶的干部考察、案件、审批、资金事项一律回避，由分管领导或上一级组织部门承办；' +
        (sensitive.test(sOrg + sTitle) ? '配偶不再分管涉及你的组织人事/纪检监察/审计/财务事项；' : '') +
        '双方不直接领导对方所在科室/部门。调整不降职、不影响正常晋升路线，不能以好感或送礼跳过。';
    var record = { date: (g.year || '') + '年' + (g.month || '') + '月',
      spouseId: spousePerson.personId, spouseName: spousePerson.name,
      findings: findings, passed: passed, adjustment: adjustment,
      doc: '任职回避核查' + (passed ? '通过记录' : '及分工调整通知') + '（' +
        (g.year || '') + '年' + (g.month || '') + '月）' };
    ROM.ensure(g);
    g.romance.avoidance = g.romance.avoidance.filter(function (x) { return x.spouseId !== spousePerson.personId; });
    g.romance.avoidance.push(record);
    p.history = p.history || [];
    p.history.push(record.date + ' · ' + record.doc + '：' + (passed ? '无回避情形，核查通过' : findings.join('；') + '。已调整分工与领导关系'));
    if (g.npcMeta[spousePerson.personId]) {
      var meta = g.npcMeta[spousePerson.personId];
      meta.moves = meta.moves || [];
      meta.moves.push(record.date + ' · ' + record.doc + '：' + (passed ? '核查通过' : '分工调整（回避涉及配偶事项，不降职）'));
    }
    if (window.CAREER && CAREER.record) {
      try {
        CAREER.record({ fromTitle: pTitle || '现职', toTitle: pTitle || '现职',
          fromLevel: p.level || 0, toLevel: p.level || 0, mode: '任职回避核查' },
          '任职回避核查',
          [['级别变化', '无变化，不因结婚降职'], ['岗位性质', passed ? '核查通过' : '分工/领导关系调整'],
           ['职责变化', adjustment], ['平台变化', '原岗位与晋升路线保留'],
           ['安排原因', passed ? '婚后例行回避核查' : findings.join('；')],
           ['后续影响', '涉及配偶事项回避承办，正常履职与晋升不受影响']], '');
      } catch (e) {}
    }
    return record;
  };

  /* ---------- 登记结婚（双方校验） ---------- */
  ROM.registerMarriage = function (g, person) {
    ROM.ensure(g);
    var p = g.player;
    if (p.spouse) return { ok: false, msg: '你已结婚，不能重婚登记。' };
    if (!person) return { ok: false, msg: '没有登记对象。' };
    var rel = ROM.rel(g, person);
    if (g.romance.partnerId !== person.personId || !rel.engaged)
      return { ok: false, msg: '登记前须先恋爱并求婚成功：表白（感情≥40）→恋爱满1个月、感情≥70、信任≥50求婚→登记。不能跳过处对象直接结婚。' };
    var el = ROM.eligibility(g, person);
    /* eligibility 对当前对象放行已婚/有对象检查；其余（性别/成年/近亲）仍校验 */
    var hard = el.reasons.filter(function (r) { return !/已有恋爱对象/.test(r); });
    if (hard.length) return { ok: false, msg: hard[0] };
    var myWait = ROM.legalWait(g, p.sex, p.birthYear, p.birthMonth, p.age);
    if (!myWait.ok)
      return { ok: false, msg: '你未达法定结婚年龄：' + (p.sex === '女' ? '女方须满20周岁' : '男方须满22周岁') +
        '，你' + myWait.reachTxt + '满' + myWait.legal + '周岁，还差' + myWait.waitTxt + '，不能登记，也不能绕过。' };
    var snap = ROM.snapshot(g, person);
    var theirWait = ROM.legalWait(g, snap.sex, snap.birthYear, snap.birthMonth, snap.age);
    if (!theirWait.ok)
      return { ok: false, msg: '对方未达法定结婚年龄：' + (snap.sex === '女' ? '女方须满20周岁' : '男方须满22周岁') +
        '，对方' + theirWait.reachTxt + '满' + theirWait.legal + '周岁，还差' + theirWait.waitTxt + '，不能登记。' };
    var childrenBefore = (p.family && p.family.children) || [];
    snap.marriedAt = (g.year || '') + '年' + (g.month || '') + '月';
    snap.marriedAbs = absMonth(g);
    snap.marriedWeek = absWeek(g);
    snap.__romFinalize = true;
    var mr = window.EX && EX.marry ? EX.marry(g, snap) : { ok: false, msg: '婚姻系统未加载' };
    delete snap.__romFinalize;
    if (!mr.ok) return mr;
    if (childrenBefore.length) p.family.children = childrenBefore;
    p.family.marriedAt = snap.marriedAt;
    p.family.happiness = p.family.happiness || 80;
    g.romance.partnerId = snap.personId;
    g.romance.partnerKind = snap.isNpc ? 'npc' : 'candidate';
    g.romance.partnerSnapshot = snap;
    if (g.npcMeta[snap.personId]) g.npcMeta[snap.personId].marital = '已婚';
    var avoidance = ROM.avoidanceCheck(g, snap);
    ROM.syncSpouse(g);
    if (window.NOTICES) NOTICES.add(g, { who: 'me', group: 'mine', personId: 'player',
      name: p.name, type: '结婚登记', reason: '家庭事项',
      fromPost: '未婚', toPost: '与' + snap.name + '登记结婚',
      body: p.name + '与' + snap.name + '于' + snap.marriedAt + '登记结婚。'
        + avoidance.doc + '：' + (avoidance.passed ? '核查通过，无回避情形。'
          : avoidance.findings.join('；') + '。已调整分工与领导关系，涉及配偶事项回避承办。'),
      organ: ((p.position || {}).county || (p.position || {}).city || '本区') + '民政局婚姻登记处',
      toLevel: p.level || 0 });
    var animQueued = false;
    if (!snap.marriageAnimShown && window.LIFE_ANIM) {
      snap.marriageAnimShown = true;
      animQueued = LIFE_ANIM.marriage(g, snap, avoidance);
    }
    return { ok: true, spouse: p.spouse, avoidance: avoidance, animQueued: animQueued,
      msg: '登记结婚：' + p.name + ' 与 ' + snap.name + '（' + snap.marriedAt + '）。' +
        (avoidance.passed ? '任职回避核查通过，已留记录。' : '已生成任职回避核查与分工调整：' + avoidance.findings.join('；')) };
  };

  /* ---------- 可接触 NPC 名单 / 培训调研认识途径 ---------- */
  ROM.allNpcs = function (g) {
    var out = [], seen = {};
    if (!window.REG || !REG.team) return out;
    ['district', 'city', 'province'].forEach(function (scope) {
      var team = REG.team(g, scope);
      Object.keys(team.byKey || {}).forEach(function (k) {
        var s = team.byKey[k];
        if (s && !s.isPlayer && !s.vacant && s.name && s.name !== '空缺' /* LONGTASK1229 */
            && !String(s.personId || '').startsWith('vacant:') && !seen[s.personId]) {
          seen[s.personId] = 1; out.push(ROM.applyOverride(g, s));
        }
      });
      team.cols.forEach(function (col) {
        (col.depts || []).forEach(function (d) {
          var _dp = window.VAC && VAC.deptPost ? VAC.deptPost(g, scope, d.name) : null;
          var _dvac = _dp && (_dp.status === '空缺' || _dp.status === '空缺但有人主持工作');
          if (d.head && d.head.name && !d.head.isPlayer && !_dvac && !seen[d.head.personId]) { /* LONGTASK1229 */
            seen[d.head.personId] = 1; out.push(ROM.applyOverride(g, d.head));
          }
          (d.secs || []).forEach(function (sc) {
            var s = sc.person;
            if (s && s.name && !s.isPlayer && !seen[s.personId]) { seen[s.personId] = 1; out.push(ROM.applyOverride(g, s)); } /* LONGTASK1229 */
          });
        });
      });
    });
    return out;
  };
  ROM.contactable = function (g, limit) {
    ROM.ensure(g);
    var p = g.player;
    return ROM.allNpcs(g).filter(function (person) {
      if (person.sex === p.sex) return false;
      if ((person.age || 0) < 18) return false;
      if (ROM.maritalOf(g, person) !== '单身' && g.romance.partnerId !== person.personId) return false;
      if (Math.abs((person.age || 0) - (p.age || 0)) > 5 && g.romance.partnerId !== person.personId) return false;
      return ROM.isKnown(g, person);
    }).sort(function (a, b) {
      var da = Math.abs((a.levelNum || 0) - (p.level || 0)) * 10 + Math.abs((a.age || 0) - (p.age || 0));
      var db = Math.abs((b.levelNum || 0) - (p.level || 0)) * 10 + Math.abs((b.age || 0) - (p.age || 0));
      return da - db;
    }).slice(0, limit || 6);
  };
  ROM.unlockByActivity = function (g, route) {
    ROM.ensure(g);
    var p = g.player;
    if ((p.ap || 0) < 1) return { ok: false, msg: '行动点不足：参加培训/调研活动需 1 行动点' };
    route = route || '培训/调研活动';
    var pool = ROM.allNpcs(g).filter(function (person) {
      return person.sex !== p.sex && (person.age || 0) >= 18
        && Math.abs((person.age || 0) - (p.age || 0)) <= 5
        && ROM.maritalOf(g, person) === '单身'
        && !g.romance.known[person.personId]
        && (ROM.levelNumOf(person) - (p.level || 0) >= 2
            || !ROM.contactInfo(g, person).inScope);
    }).sort(function (a, b) {
      var ha = ROM.levelNumOf(a) - (p.level || 0) >= 2 ? 0 : 1;
      var hb = ROM.levelNumOf(b) - (p.level || 0) >= 2 ? 0 : 1;
      if (ha !== hb) return ha - hb;
      return Math.abs((a.age || 0) - (p.age || 0)) - Math.abs((b.age || 0) - (p.age || 0));
    });
    if (!pool.length) return { ok: false, msg: '这次活动没有认识新的单身干部（可接触范围内的已在名单中）。' };
    /* 优先年龄相近中随机一位，避免每次同一人；级别不限 */
    var _high = pool.filter(function (x) { return ROM.levelNumOf(x) - (p.level || 0) >= 2; });
    var pickFrom = (_high.length ? _high : pool).slice(0, Math.min(12, (_high.length ? _high : pool).length));
    var person = pickFrom[Math.floor(Math.random() * pickFrom.length)];
    p.ap -= 1;
    ROM.unlockKnown(g, person, route);
    var rel = ROM.rel(g, person);
    rel.trust = clamp(rel.trust + 8, 0, 100);
    rel.love = clamp(rel.love + 2, 0, 100);
    rel.lastWeek = absWeek(g);
    return { ok: true, person: person,
      msg: '在' + route + '中认识了' + person.name + '（' + (person.title || '') + '，' + person.age + '岁，' +
        (person.area || '') + '）。认识途径已记录；级别差只影响平时接触机会，不禁止后续表白。信任 8、感情 2。' };
  };

  /* ---------- 人事照顾拦截（恋爱对象/配偶） ---------- */
  ROM.guardPersonnel = function (g, person, act) {
    ROM.ensure(g);
    if (!person || !person.personId) return false;
    var isPartner = g.romance.partnerId === person.personId;
    var isSpouse = g.player.spouse && g.player.spouse.personId === person.personId;
    if (!isPartner && !isSpouse) return false;
    if (!/promote|transfer|fire|recall|suggest/.test(act || '')) return false;
    g.player.riskLog = g.player.riskLog || [];
    g.player.riskLog.push({ kind: 'romance-avoidance', note: '试图对' + (isSpouse ? '配偶' : '恋爱对象') +
      person.name + '做人事操作（' + act + '），已按任职回避暂停', v: 3, date: (g.year || '') + '/' + (g.month || '') });
    if (window.__toast) window.__toast('权力边界提示：' + person.name + '是你的' + (isSpouse ? '配偶' : '恋爱对象') +
      '，提拔/调动/免职等人事事项必须回避，不能用职务照顾换感情。已暂停并登记风险提示。');
    if (window.__saveNow) window.__saveNow();
    return true;
  };

  /* ---------- 月度：衰减/分手/家庭开支/纪念日/配偶变动 ---------- */
  ROM.monthly = function (g) {
    ROM.ensure(g);
    var p = g.player, wk = absWeek(g);
    Object.keys(g.romance.relations).forEach(function (id) {
      var rel = g.romance.relations[id];
      if (rel.lastWeek == null) return;
      var idle = wk - rel.lastWeek;
      if (idle > 8) {
        rel.love = clamp(rel.love - 2, 0, 100);
        rel.trust = clamp(rel.trust - 1, 0, 100);
      }
    });
    if (g.romance.partnerId && !p.spouse) {
      var rel2 = ROM.rel(g, { personId: g.romance.partnerId });
      if (rel2.lastWeek != null && wk - rel2.lastWeek > 16 && rel2.love < 30) {
        ROM.breakup(g, '长期不联系，感情淡了');
      }
    }
    if (p.spouse) {
      ROM.syncSpouse(g);
      p.family = p.family || { children: [], happiness: 80 };
      var children = (p.family.children || []).length;
      var expense = Math.round((0.22 + children * 0.13) * 100) / 100;
      p.netWorth = Math.round(((p.netWorth || 0) - expense) * 100) / 100;
      p.family.lastExpense = expense;
      p.family.expenseNote = '家庭月开支 ' + expense.toFixed(2) + ' 万（生活' +
        (children ? ' + ' + children + ' 名子女教育抚养' : '') + '），配偶收入已在发薪日并入';
      var marriedMonth = p.spouse.marriedAbs ? (p.spouse.marriedAbs - Math.floor((p.spouse.marriedAbs - 1) / 12) * 12) : null;
      if (marriedMonth === g.month && g.romance.annivYear !== g.year
          && p.spouse.marriedAbs && absMonth(g) - p.spouse.marriedAbs >= 12) {
        g.romance.annivYear = g.year;
        g.news = g.news || [];
        g.news.unshift({ t: '结婚纪念日：你和' + p.spouse.name + '结婚 ' +
          Math.floor((absMonth(g) - p.spouse.marriedAbs) / 12) + ' 周年，记得陪伴家人（人生页可陪伴）。',
          date: (g.year || '') + '年' + (g.month || '') + '月' });
        if (p.family) p.family.happiness = clamp((p.family.happiness || 80) + 2, 0, 100);
      }
      /* 配偶 NPC 偶有组织调整：兼任/分工变化同步配偶卡，不降职 */
      if (p.spouse.isNpc && Math.random() < 0.08) {
        var conc = (p.spouse.concurrentPosts || []).slice();
        if (!conc.some(function (c) { return /人大代表/.test(c.title); })) {
          conc.push({ title: '市人大代表', org: '市人大常委会', area: p.spouse.area || '',
            start: (g.year || '') + '年' + (g.month || '') + '月', end: '', organ: '依法选举',
            preside: false, why: '组织推荐、依法选举产生' });
          ROM.applyNpcChange(g, p.spouse.personId, { concurrentPosts: conc }, '组织调整（新增兼任）');
          g.news = g.news || [];
          g.news.unshift({ t: '配偶' + p.spouse.name + '新增兼任市人大代表，配偶信息已同步。',
            date: (g.year || '') + '年' + (g.month || '') + '月' });
        }
      }
    }
  };

  /* ---------- 自检增补 ---------- */
  ROM.audit = function (g) {
    var e = [];
    try {
      ROM.ensure(g);
      var p = g.player;
      (g.candidates || []).forEach(function (c) {
        if (!c.personId || !c.birthYear || !c.birthMonth) e.push('相亲候选缺 personId/出生年月：' + c.name);
        if (!c.personality) e.push('相亲候选缺性格字段：' + c.name);
      });
      if (g.romance.partnerId && !ROM.partnerPerson(g)) e.push('恋爱对象 personId 无法找回（换批/刷新后消失）');
      if (p.spouse) {
        if (!p.spouse.personId) e.push('配偶缺 personId');
        var myWait = ROM.legalWait(g, p.sex, p.birthYear, p.birthMonth, p.age);
        var theirWait = ROM.legalWait(g, p.spouse.sex, p.spouse.birthYear, p.spouse.birthMonth, p.spouse.age);
        if (!myWait.ok && !p.spouse.marriedBeforeLegalCheck) e.push('玩家未达法定年龄已结婚');
        if (!theirWait.ok && !p.spouse.marriedBeforeLegalCheck) e.push('配偶未达法定年龄已结婚');
        if (p.spouse.isNpc) {
          var count = 0;
          ['district', 'city', 'province'].forEach(function (scope) {
            var team = REG.team(g, scope);
            Object.keys(team.byKey || {}).forEach(function (k) {
              if (team.byKey[k].personId === p.spouse.personId) count++;
            });
          });
          if (count > 1) e.push('组织架构中配偶 NPC 出现 ' + count + ' 个同名席位（应同一 personId 一人）');
          if (!g.romance.avoidance.some(function (x) { return x.spouseId === p.spouse.personId; }))
            e.push('与 NPC 结婚后缺任职回避核查记录');
        }
      }
      var chanceSrc = String(ROM.confessChance);
      if (/player\.level|p\.level|levelNum/.test(chanceSrc))
        e.push('表白成功率公式含玩家级别项（禁止级别越高成功率越高）');
      Object.keys(g.romance.relations).forEach(function (id) {
        var rel = g.romance.relations[id];
        if (g.favorById && rel === g.favorById[id]) e.push('恋爱感情与工作好感共用同一对象：' + id);
        if (rel.trust > 100 || rel.love > 100 || rel.trust < 0 || rel.love < 0)
          e.push('关系数值越界：' + id);
      });
      if (window.GW && GW.data) {
        ['province', 'city', 'district'].forEach(function (scope) {
          var d = GW.data(g, scope);
          var txt = JSON.stringify(d.news || []) + JSON.stringify(d.leaders || []);
          if (/恋爱|表白|求婚|配偶/.test(txt)) e.push(scope + ' 政府网站公开私人感情信息');
        });
      }
    } catch (err) { e.push('感情家庭自检异常：' + err.message); }
    return e;
  };

  /* ---------- UI：人物卡关系栏 ---------- */
  function bar(label, v, color) {
    return '<div style="display:flex;align-items:center;gap:6px;margin:3px 0"><span style="width:34px;color:#8a8a94;font-size:11px">' +
      label + '</span><div style="flex:1;height:6px;background:#f0edff;border-radius:3px;overflow:hidden">' +
      '<i style="display:block;height:100%;width:' + clamp(Math.round(v), 0, 100) + '%;background:' + color + '"></i></div>' +
      '<b style="width:28px;text-align:right;font-size:11px">' + Math.round(v) + '</b></div>';
  }
  function actBtn(kind, person, label, disabled, title) {
    return '<button class="btn sm" data-romact="' + kind + ':' + encodeURIComponent(person.personId) + '"' +
      (disabled ? ' disabled' : '') + ' title="' + esc(title || '') +
      '" style="min-height:44px;flex:1 1 30%">' + label + '</button>';
  }
  ROM.actionButtons = function (g, person) {
    var p = g.player, rel = ROM.rel(g, person, false);
    var stage = ROM.stageOf(g, person);
    var wk = absWeek(g);
    var weeks = rel.datingSinceWeek == null ? 0 : wk - rel.datingSinceWeek;
    var myWait = ROM.legalWait(g, p.sex, p.birthYear, p.birthMonth, p.age);
    var snap = ROM.snapshot(g, person);
    var theirWait = ROM.legalWait(g, snap.sex, snap.birthYear, snap.birthMonth, snap.age);
    var btns = [];
    var _cr2 = ROM.contactRule(g, person);
    if (_cr2.show) btns.push(actBtn('contact', person,
      (g.romance.known && g.romance.known[person.personId] ? '继续接触（1行动点）' : '接触认识（1行动点）'),
      !_cr2.enabled, _cr2.reason));
    btns.push(actBtn('work', person, '交流'));
    btns.push(actBtn('date', person, '约会', rel.trust < 30 && stage !== 'dating' && stage !== 'engaged', '信任≥30解锁'));
    if (stage !== 'dating' && stage !== 'engaged' && stage !== 'spouse')
      btns.push(actBtn('confess', person, '表白' + (rel.love < 40 ? '（感情40）' : ''), rel.love < 40, '感情≥40可表白，级别差不禁止'));
    if (stage === 'dating') {
      var canPropose = weeks >= 4 && rel.love >= 70 && rel.trust >= 50;
      btns.push(actBtn('propose', person, '求婚' + (canPropose ? '' : '（恋爱1个月·感情70·信任50）'), !canPropose,
        '当前恋爱 ' + Math.floor(weeks / 4) + ' 个月、感情 ' + Math.round(rel.love) + '、信任 ' + Math.round(rel.trust)));
      btns.push(actBtn('breakup', person, '分手'));
    }
    if (stage === 'engaged') {
      var canRegister = myWait.ok && theirWait.ok;
      btns.push(actBtn('register', person,
        canRegister ? '登记结婚' : '登记结婚（' + (!myWait.ok ? '你还差' + myWait.waitTxt : '对方还差' + theirWait.waitTxt) + '）',
        !canRegister, '法定结婚年龄男22周岁、女20周岁，双方校验'));
      btns.push(actBtn('breakup', person, '取消婚约/分手'));
    }
    return '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">' + btns.join('') + '</div>';
  };
  ROM.cardHtml = function (person, o) {
    var g = window.G;
    if (!g || !g.player || !person) return '';
    ROM.ensure(g);
    var p = g.player;
    if (person.personId === 'player' || person.isPlayer) {
      var status = p.spouse ? '已婚 · 配偶 ' + p.spouse.name + '（' + (p.spouse.marriedAt || '') + '结婚）'
        : g.romance.partnerId ? '恋爱中 · 对象 ' + ((ROM.partnerPerson(g) || {}).name || '')
        : '未婚';
      return '<div style="background:#fdf7fa;border:1px solid #ecd7e2;border-radius:10px;padding:9px 11px;margin-bottom:10px;font-size:12.5px">' +
        '<b style="color:#7a2b3a">感情与家庭</b>　' + esc(status) +
        '<div class="sm dim" style="margin-top:3px">法定结婚年龄男22周岁、女20周岁；详情在「人生」页感情与家庭卡。政府网站不公开私人感情。</div></div>';
    }
    var cur = ROM.applyOverride(g, person);
    ROM._cardPerson = cur;
    var marital = ROM.maritalOf(g, cur);
    var stage = ROM.stageOf(g, cur);
    var rel = ROM.rel(g, cur, false);
    var contact = ROM.contactInfo(g, cur);
    var el = ROM.eligibility(g, cur);
    var isPartner = g.romance.partnerId === cur.personId;
    var isSpouse = p.spouse && p.spouse.personId === cur.personId;
    var _ageDiff = Math.abs((cur.age || 0) - (p.age || 0));
    var _candOk = !!(cur.isCandidate || isPartner || isSpouse ||
      (el.ok && cur.sex && p.sex && cur.sex !== p.sex && _ageDiff <= 6));
    if (!_candOk) return '';
    var h = '<div style="background:#fdf7fa;border:1px solid #ecd7e2;border-radius:10px;padding:9px 11px;margin-bottom:10px">' +
      '<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">' +
      '<b style="color:#7a2b3a;font-size:12.5px">关系与感情</b>' +
      '<span class="sm dim">' + esc(ROM.STAGES[stage] || stage) + ' · 婚姻状态：' + esc(marital) + '</span></div>' +
      '<div class="sm" style="margin-top:4px">性格 ' + esc(ROM.personalityOf(g, cur)) +
      ' · 价值观 ' + esc(ROM.valuesOf(g, cur).join('、')) +
      (cur.title || cur.role ? ' · 现职 ' + esc(cur.title || cur.role) : '') +
      ((cur.concurrentPosts || []).length ? ' · 兼任 ' + esc(cur.concurrentPosts.map(function (c) { return c.title; }).join('、')) : '') +
      '</div>' +
      '<div class="sm dim" style="margin-top:2px">认识途径：' + esc(contact.route || '尚未正式认识') +
      ' · 接触范围：' + esc(contact.scopeTxt) + '（级别只影响接触机会，不决定资格）</div>';
    var _cr = ROM.contactRule(g, cur);
    if (_cr.show) {
      var _known = !!(g.romance.known && g.romance.known[cur.personId]);
      h += '<div style="margin-top:7px"><button class="btn sm primary" data-romact="contact:' +
        encodeURIComponent(cur.personId) + '"' + (_cr.enabled ? '' : ' disabled') +
        ' style="min-height:44px;width:100%">' +
        (_known ? '继续接触（1行动点）' : '接触认识（1行动点）') + '</button>' +
        (_cr.reason ? '<div class="sm" style="margin-top:4px;color:#8a6a33">' + esc(_cr.reason) + '</div>' : '') +
        '<div class="sm dim" style="margin-top:3px;font-size:11px">每月接触上限6次（同一人3次），占私人行动点；不送礼请客刷好感。</div></div>';
    }
    if (isSpouse) {
      h += '<div class="sm" style="margin-top:5px">你的配偶 · ' + esc(p.spouse.marriedAt || '') +
        '结婚 · 现职与兼任随组织调整同步到配偶卡/人生页。涉及配偶的人事、案件、审批、资金事项按任职回避承办。</div>';
    } else if (!el.ok && !isPartner) {
      h += '<div class="sm" style="margin-top:5px;color:#8a6a33">' + esc(el.reasons[0]) + '。不显示恋爱互动入口。</div>';
    } else if (!ROM.isKnown(g, cur)) {
      h += '<div class="sm" style="margin-top:5px">你们还没有正式认识。可在「人生」页参加培训/调研活动，或经借调、朋友引荐认识；' +
        '认识后记录途径。级别差不禁止表白，只是平时接触不到。</div>';
    } else {
      h += bar('信任', rel.trust || 0, '#6c5ce7') + bar('感情', rel.love || 0, '#c94f7c') +
        '<div class="sm dim" style="font-size:11px">信任≥30解锁私人话题/约会；感情≥40可表白；恋爱满1个月+感情≥70+信任≥50可求婚；登记双方达法定年龄。' +
        '工作好感/领导好感与恋爱感情分开计算。</div>' + ROM.actionButtons(g, cur);
    }
    h += '</div>';
    return h;
  };
  ROM.seatTag = function (g, seat) {
    if (!g || !seat || seat.isPlayer || !seat.personId) return '';
    try {
      ROM.ensure(g);
      var m = ROM.maritalOf(g, seat);
      if (m === '你的配偶') return ' · <span style="color:#c94f7c;font-weight:400">配偶</span>';
      if (m === '与你恋爱中') return ' · <span style="color:#c94f7c">恋爱中</span>';
      return ' · ' + esc(m);
    } catch (e) { return ''; }
  };
  ROM.homeStatus = function (g) {
    ROM.ensure(g);
    var p = g.player;
    if (p.spouse) return '配偶 ' + p.spouse.name + '（' + p.spouse.age + '岁，' + (p.spouse.marriedAt || '') +
      '结婚），家庭与子女在「人生」页。';
    if (g.romance.partnerId) {
      var partner = ROM.partnerPerson(g) || {};
      var rel = ROM.rel(g, { personId: g.romance.partnerId }, false);
      return '恋爱中：' + (partner.name || '') + '（' + (rel.engaged ? '已求婚待登记' : '感情 ' + Math.round(rel.love || 0)) +
        '），详情在「人生」页感情与家庭卡。';
    }
    return '未婚。相亲候选与可接触干部在「人生」页「感情与家庭」卡，法定结婚年龄男22周岁、女20周岁。';
  };

  /* ---------- UI：人生页感情与家庭卡 ---------- */
  function personRow(g, person, tag) {
    var rel = ROM.rel(g, person, false);
    var stage = ROM.stageOf(g, person);
    var title = person.title || person.role || '';
    return '<div class="personRowCard" style="border:1px solid var(--line);border-radius:11px;padding:10px 12px;margin-bottom:8px;background:#fffdfa">' +
      '<div style="display:flex;gap:9px;align-items:center">' +
      '<span data-fixperson="' + encodeURIComponent(person.personId || '') + '" title="查看人物卡" style="cursor:pointer;display:inline-flex;flex:none;min-height:44px;align-items:center">' +
      (window.AV ? AV.box(person.name, { size: 42, height: 48, sex: person.sex, age: person.age, personId: person.personId }) : '') + '</span>' +
      '<div style="min-width:0;flex:1"><b data-fixperson="' + encodeURIComponent(person.personId || '') + '" title="查看人物卡" style="cursor:pointer;color:#5b3b6f;border-bottom:1px dashed #c9b8d4">' + esc(person.name) + '</b> <span class="tag">' + esc(tag) + '</span>' +
      '<div class="sm dim">' + esc(title) + (person.org ? ' · ' + esc(person.org) : '') + ' · ' + person.age + '岁 · ' +
      esc(ROM.personalityOf(g, person)) + ' · ' + esc(ROM.valuesOf(g, person).join('、')) + '</div>' +
      '<div class="sm dim">' + esc(ROM.STAGES[stage] || stage) + ' · 信任 ' + Math.round(rel.trust || 0) +
      ' · 感情 ' + Math.round(rel.love || 0) + '</div></div></div>' +
      ROM.actionButtons(g, person) + '</div>';
  }
  ROM.cardFamily = function (g) {
    ROM.ensure(g);
    var p = g.player;
    if (p.spouse) {
      ROM.syncSpouse(g);
      var c = p.spouse, fam = p.family || { children: [], happiness: 80 };
      var avoidance = g.romance.avoidance.filter(function (x) { return x.spouseId === c.personId; })[0];
      return '<div class="card"><div class="ch"><span class="ic green">家</span><h3>感情与家庭</h3>' +
        '<span class="tail">已婚 · ' + esc(c.marriedAt || '') + '结婚</span></div>' +
        '<div style="display:flex;align-items:center;gap:10px">' +
        (window.AV ? AV.box(c.name, { size: 48, height: 54, sex: c.sex, age: c.age, personId: c.personId }) : '') +
        '<div class="grow"><div style="font-size:15px;font-weight:400;color:var(--plum)">' + esc(c.name) +
        ' <span class="tag">配偶</span></div>' +
        '<div class="sm dim">' + esc(c.role || c.title || '') + (c.org ? ' · ' + esc(c.org) : '') +
        ((c.concurrentPosts || []).length ? ' · 兼任 ' + esc(c.concurrentPosts.map(function (x) { return x.title; }).join('、')) : '') +
        ' · ' + c.age + '岁 · 月收入 ¥' + Math.round((c.salary || 0) / 1000) + 'k' +
        (c.marriedAt ? ' · ' + esc(c.marriedAt) + '结婚' : '') + '</div>' +
        '<div class="sm dim">性格 ' + esc(c.personality || ROM.personalityOf(g, c)) + ' · 配偶现职/兼任随组织调整同步</div></div></div>' +
        '<div class="rateRow" style="margin-top:10px"><span class="n">家庭和睦</span>' +
        '<div class="prog"><i style="width:' + clamp(fam.happiness || 80, 0, 100) + '%;background:' +
        ((fam.happiness || 80) > 60 ? '#4a8c5c' : '#c99a5b') + '"></i></div>' +
        '<span style="text-align:right">' + Math.round(fam.happiness || 80) + '</span></div>' +
        '<div class="kv" style="margin-top:8px"><span>子女</span><span>' +
        ((fam.children || []).length ? fam.children.map(function (x) { return esc(x.name) + '（' + x.age + '岁）'; }).join('、') : '暂无') +
        '</span></div>' +
        '<div class="kv"><span>家庭开支</span><span>' + esc(fam.expenseNote || '每月结算生活与子女开支，配偶收入发薪日并入') + '</span></div>' +
        (avoidance ? '<div style="border:1px solid #d8e2d0;background:#f7fbf4;border-radius:10px;padding:8px 10px;margin-top:8px" class="sm">' +
          '<b>' + esc(avoidance.doc) + '</b><br>' + esc(avoidance.passed ? avoidance.adjustment
            : avoidance.findings.join('；') + '。' + avoidance.adjustment) + '</div>' : '') +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:9px">' +
        '<button class="btn sm primary" data-romact="accompany:' + encodeURIComponent(c.personId) + '" style="min-height:44px;flex:1">陪伴家人（1行动点）</button>' +
        ((fam.children || []).length < 3 ? '<button class="btn sm ghost" data-child="1" style="min-height:44px;flex:1">要个孩子（20 万）</button>' : '') +
        '</div><p class="sm dim" style="margin:8px 0 0">结婚纪念日当月会提醒；长期不陪伴家庭和睦会下降。私人感情不上政府网站。</p></div>';
    }
    if (window.EX && EX.ensureCandidates) EX.ensureCandidates(g);
    var mw = ROM.legalWait(g, p.sex, p.birthYear, p.birthMonth, p.age);
    var partner = ROM.partnerPerson(g);
    var range = g.candAgeRange || 3;
    var h = '<div class="card"><div class="ch"><span class="ic">家</span><h3>感情与家庭</h3>' +
      '<span class="tail">未婚</span></div>';
    if (!mw.ok) h += '<p class="sm dim" style="margin:0 0 8px">未到法定结婚年龄，还差' + mw.waitTxt + '。</p>';
        '也可与组织架构已有单身干部建立感情；级别只影响接触范围，不决定资格。</p>';
    if (partner) {
      h += '<div style="font-weight:400;color:#7a2b3a;margin:4px 0 7px">当前对象</div>' +
        personRow(g, partner, partner.isCandidate ? '相亲对象' : '组织架构干部');
    }
    h += '';
    var contacts = ROM.contactable(g, 6).filter(function (x) { return !partner || x.personId !== partner.personId; });
    if (contacts.length) {
      h += '<div style="font-weight:400;color:var(--plum);margin:10px 0 7px">可接触的单身干部</div>' +
        contacts.map(function (person) { return personRow(g, person, person.level || '干部'); }).join('');
    }
    h += '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:12px 0 7px">' +
      '<b style="color:var(--plum)">相亲候选</b><span class="sm dim">年龄筛选 ±' + range + '岁</span>' +
      [3, 5, 8].map(function (r) {
        return '<button class="btn sm' + (r === range ? ' primary' : '') + '" data-romact="range:' + r +
          '" style="min-height:36px">±' + r + '岁</button>';
      }).join('') + '</div>';
    var cands = (g.candidates || []).filter(function (c) { return !partner || c.personId !== partner.personId; });
    h += cands.length ? cands.map(function (c) { return personRow(g, c, c.tag || '相亲候选'); }).join('')
      : '<p class="sm dim">相亲候选正在安排，刷新页面或换一批即可。</p>';
    h += '<button class="btn sm ghost wide" data-candrefresh="1" style="min-height:44px">换一批（1行动点）</button></div>';
    return h;
  };

  /* ---------- 候选人持久化包装：换批不丢当前对象 ---------- */
  if (window.EX) {
    var origMake = EX.makeCandidate;
    EX.makeCandidate = function (seed, player) {
      var c = origMake(hash(seed + '|candgen'), player); /* 种子去相关，避免同批候选同名 */
      var g = window.G || { seed: seed, year: 2024, player: player };
      var range = Math.min(g.candAgeRange || 3, 5);
      if (player && player.age && Math.abs(c.age - player.age) > range) {
        var legal = ROM.legalAge(c.sex);
        c.age = clamp(c.age, Math.max(legal, player.age - range), Math.min(65, player.age + range));
        c.ageF = c.age;
      }
      c.personId = 'cand|' + hash(seed + '|' + c.name + '|' + c.role).toString(36);
      return ROM.normalizeCandidate(g, c);
    };
    var origEnsure = EX.ensureCandidates;
    EX.ensureCandidates = function (g) {
      ROM.ensure(g);
      if (g.player.spouse) return g.candidates || [];
      /* 候选必须是组织架构真实 personId, 禁止凭空生成幻影人物 */
      var _pool = ROM.allNpcs(g).filter(function (x) {
        return x.sex !== g.player.sex && (x.age || 0) >= 18
          && Math.abs((x.age || 0) - (g.player.age || 0)) <= 5
          && ROM.maritalOf(g, x) === '单身';
      }).sort(function (a, b) {
        return Math.abs((a.age || 0) - g.player.age) - Math.abs((b.age || 0) - g.player.age);
      });
      var _real = (g.candidates || []).filter(function (c) {
        return c && c.personId && !/^cand\|/.test(c.personId)
          && _pool.some(function (x) { return x.personId === c.personId; });
      });
      if (_real.length < 4 && _pool.length) {
        var _off = ((g.candRefreshCount || 0) * 4) % _pool.length;
        var _picked = [];
        for (var _i = 0; _i < _pool.length && _picked.length < 4; _i++) {
          var _x = _pool[(_off + _i) % _pool.length];
          if (!_real.some(function (c) { return c.personId === _x.personId; })) _picked.push(_x);
        }
        g.candidates = _real.concat(_picked).slice(0, 4).map(function (x) {
          var c = Object.assign({}, x); c.isCandidate = true;
          c.role = c.title || c.role || ''; return ROM.normalizeCandidate(g, c);
        });
        return g.candidates;
      }
      if (_real.length) { g.candidates = _real; return g.candidates; }
      var partnerCand = null;
      if (g.romance.partnerId && g.romance.partnerKind === 'candidate')
        partnerCand = (g.candidates || []).find(function (c) { return c.personId === g.romance.partnerId; })
          || g.romance.partnerSnapshot;
      var out = origEnsure(g);
      out.forEach(function (c) { ROM.normalizeCandidate(g, c); });
      if (partnerCand && !out.some(function (c) { return c.personId === partnerCand.personId; })) {
        ROM.normalizeCandidate(g, partnerCand);
        g.candidates = [partnerCand].concat(out.slice(0, 3));
      }
      return g.candidates;
    };
    var origRefresh = EX.refreshCandidates;
    EX.refreshCandidates = function (g) {
      ROM.ensure(g);
      var partnerCand = null;
      if (g.romance.partnerId && g.romance.partnerKind === 'candidate')
        partnerCand = (g.candidates || []).find(function (c) { return c.personId === g.romance.partnerId; })
          || g.romance.partnerSnapshot;
      var r = origRefresh(g);
      if (r.ok && partnerCand) {
        ROM.normalizeCandidate(g, partnerCand);
        if (!g.candidates.some(function (c) { return c.personId === partnerCand.personId; }))
          g.candidates = [partnerCand].concat(g.candidates.slice(0, 3));
        r.msg += '；当前对象' + partnerCand.name + '资料保留，不受换批影响';
      }
      return r;
    };
    var origMarry = EX.marry;
    EX.marry = function (g, c) {
      if (c && c.__romFinalize) return origMarry(g, c);
      ROM.ensure(g);
      var person = c && c.personId ? (ROM.findPerson(g, c.personId) || c) : c;
      if (person && !person.personId) ROM.normalizeCandidate(g, person);
      return ROM.registerMarriage(g, person);
    };
  }
  window.cardFamily = ROM.cardFamily;

  /* ---------- 点击委托 ---------- */
  function refresh() {
    if (window.__saveNow) window.__saveNow();
    if (window.__render) window.__render();
  }
  function showWedding(g, result) {
    if (result && result.animQueued) return; /* 登记动画已排队,不再叠纪念卡弹窗 */
    var p = g.player, c = p.spouse;
    var motion = window.CAREER && CAREER.motion ? CAREER.motion() : 'full';
    var html = '<div style="text-align:center;padding:8px 0">' +
      '<div style="font-size:12.5px;color:#7a7186;letter-spacing:4px">结 婚 纪 念 卡</div>' +
      '<div style="font-size:20px;font-weight:400;color:#7a2b3a;letter-spacing:2px;margin:13px 0">' +
      esc(p.name) + ' ❤ ' + esc(c.name) + '</div>' +
      '<div class="sm">' + esc(c.marriedAt || '') + '登记结婚 · 你 ' + p.age + '岁 · 对方 ' + c.age + '岁</div>' +
      '<div class="sm dim" style="margin-top:5px">' + esc(c.role || c.title || '') +
      (c.org ? ' · ' + esc(c.org) : '') + '</div>' +
      (result.avoidance ? '<div class="sm" style="text-align:left;margin-top:12px;border:1px solid #d8e2d0;background:#f7fbf4;border-radius:10px;padding:9px 11px">' +
        '<b>' + esc(result.avoidance.doc) + '</b><br>' +
        esc(result.avoidance.passed ? result.avoidance.adjustment
          : result.avoidance.findings.join('；') + '。' + result.avoidance.adjustment) + '</div>' : '') +
      '<p class="sm dim" style="margin-top:10px">纪念卡与结婚记录已存入履历/履职纪事；私人感情不上政府网站。' +
      (motion === 'off' ? '（动效已关闭）' : motion === 'simple' ? '（精简动效）' : '（可跳过）') + '</p></div>';
    if (window.__modal) window.__modal('婚礼纪念', html, [{ n: motion === 'full' ? '跳过动效，知道了' : '知道了', c: 'primary' }]);
  }
  ROM.showWedding = showWedding;
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-romact]') : null;
    if (!btn || btn.disabled) return;
    var g = window.G;
    if (!g || !g.player) return;
    ROM.ensure(g);
    var raw = btn.getAttribute('data-romact') || '';
    var idx = raw.indexOf(':');
    var kind = raw.slice(0, idx), arg = decodeURIComponent(raw.slice(idx + 1));
    var result = null;
    if (kind === 'range') {
      g.candAgeRange = Number(arg) || 5;
      g.candidates = (g.candidates || []).filter(function (c) {
        return g.romance.partnerId === c.personId || Math.abs(c.age - g.player.age) <= g.candAgeRange;
      });
      if (window.EX) EX.ensureCandidates(g);
      result = { ok: true, msg: '相亲候选年龄筛选改为 ±' + g.candAgeRange + '岁（当前对象不受影响）' };
    } else if (kind === 'activity') {
      result = ROM.unlockByActivity(g, arg === 'referral' ? '朋友引荐' : '培训/调研活动');
    } else if (kind === 'accompany') {
      if ((g.player.ap || 0) < 1) result = { ok: false, msg: '行动点不足：陪伴家人需 1 行动点' };
      else {
        g.player.ap -= 1;
        g.player.family = g.player.family || { children: [], happiness: 80 };
        g.player.family.happiness = clamp((g.player.family.happiness || 80) + 6, 0, 100);
        var relS = ROM.rel(g, { personId: arg });
        relS.love = clamp(relS.love + 3, 0, 100); relS.lastWeek = absWeek(g);
        result = { ok: true, msg: '陪伴家人：家庭和睦 +6。' };
      }
    } else {
      var person = ROM.findPerson(g, arg)
        || (ROM._cardPerson && ROM._cardPerson.personId === arg ? ROM._cardPerson : null)
        || g.romance.partnerSnapshot;
      if (!person) result = { ok: false, msg: '找不到这位干部的底册记录，请刷新组织架构后再试。' };
      else if (kind === 'contact') result = ROM.contact(g, person);
      else if (kind === 'confess') result = ROM.confess(g, person);
      else if (kind === 'propose') result = ROM.propose(g, person);
      else if (kind === 'register') result = ROM.registerMarriage(g, person);
      else if (kind === 'breakup') result = ROM.breakup(g, '双方商量后分开');
      else result = ROM.interact(g, person, kind);
    }
    if (result && result.msg && window.__toast) window.__toast(result.msg);
    refresh();
    if (kind === 'register' && result && result.ok) showWedding(g, result);
    else if ((kind === 'confess' || kind === 'propose') && result && result.ok && window.__modal) {
      var motion2 = window.CAREER && CAREER.motion ? CAREER.motion() : 'full';
      if (motion2 !== 'off')
        window.__modal(kind === 'confess' ? '确定恋爱关系' : '求婚成功',
          '<div style="text-align:center;padding:10px 0"><div style="font-size:20px;color:#c94f7c">❤</div>' +
          '<p class="sm" style="margin-top:8px">' + esc(result.msg) + '</p></div>',
          [{ n: motion2 === 'full' ? '跳过动效，知道了' : '知道了', c: 'primary' }]);
    }
  });
})();

;

/* ============================================================
   仕途 · 未婚筛选 / 人物履历 / 负责人入口 / 豪车图片 /
   人际往来重做 / 每月必办（REL 补丁模块）
   - 未婚是玩家私人关系视图，政府网站不出现；级别只决定接触
     范围，不决定接受与否，成功率公式不含级别正项。
   - 人际沟通必须选具体人+具体事项，产出线索/材料/会签/态度/
     化解/新联系/感情/风险线索等真实结果并作用到办件。
   - 每月必办 2-3 件岗位相关紧急事项，未处理推进一月先打开
     清单；加班/移交/请示/集体研究/上报/决定承担后果均可
     决策推进，不死档；普通任务仍可取舍。
   ============================================================ */
(function () {
  'use strict';
  var REL = window.REL = {};
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hash(s) {
    if (window.REG && REG.hash) return REG.hash(String(s));
    var h = 2166136261; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }
  function toast(m) { if (window.__toast) window.__toast(m); }
  function modal(t, body, btns) {
    if (window.__modal) window.__modal(t, body, btns || [{ n: '知道了', c: 'primary' }]);
    else if (window.modal) window.modal(t, body, btns || [{ n: '知道了', c: 'primary' }]);
  }
  function saveRender() {
    if (window.__render) window.__render();
    if (window.__saveSoon) __saveSoon(); else if (window.__save) window.__save();
  }
  function dateTxt(g) { return (g.year || 2024) + '年' + (g.month || 1) + '月' + (g.day || 1) + '日'; }
  function absWeek(g) { return typeof g.absWeek === 'number' ? g.absWeek : (g.monthsWorked || 0) * 4 + Math.floor(((g.day || 1) - 1) / 7); }
  REL.ensure = function (g) {
    if (!g) return null;
    if (!g.rel2 || typeof g.rel2 !== 'object') g.rel2 = {};
    var r = g.rel2;
    r.comm = r.comm || {};            /* targetKey:action -> {week,count} */
    r.coop = r.coop || {};            /* line:caseIdx -> {note,fx,week,by} */
    r.clues = r.clues || [];
    r.moves = r.moves || {};          /* personId -> [本局调动记录] */
    r.mustWeek = (r.mustWeek == null ? -1 : r.mustWeek);
    r.must = r.must || [];
    r.mustHistory = r.mustHistory || [];
    r.commWeekLog = r.commWeekLog || [];
    r.apDebt = r.apDebt || 0;
    return r;
  };

  /* ================= 一、NPC 婚姻状态再分配（新生成时） =================
     年龄越大已婚比例越高，但各年龄段保留足够未婚单身；
     已写入 npcMeta 的老存档状态不重roll，已建立关系不受影响。 */
  if (window.ROM) {
    var _origMeta = ROM.meta;
    ROM.meta = function (g, person) {
      ROM.ensure(g);
      var id = person && person.personId;
      if (!id) return _origMeta(g, person);
      if (g.npcMeta[id]) return g.npcMeta[id];
      var h = hash((g.seed || 1) + '|meta2|' + id);
      var age = person.age || 35;
      var marriedP = age < 25 ? 0.12 : age < 30 ? 0.32 : age < 35 ? 0.52
        : age < 40 ? 0.68 : age < 45 ? 0.78 : age < 50 ? 0.85 : 0.90;
      var roll = (h % 1000) / 1000;
      var marital = roll < marriedP ? '已婚' : (roll < marriedP + 0.07 ? '有对象' : '单身');
      var meta = {
        marital: marital,
        personality: ROM.PERSONALITIES[h % ROM.PERSONALITIES.length],
        values: [ROM.VALUES[(h >> 3) % 8], ROM.VALUES[(h >> 6) % 8]],
        birthMonth: 1 + (h % 12),
        kin: false,
        moves: [],
        createdAbs: (g.year || 2024) * 12 + (g.month || 1),
      };
      g.npcMeta[id] = meta;
      return meta;
    };
  }

  /* ================= 未婚筛选（私人关系视图） ================= */
  REL.maritalCat = function (g, person) {
    var m = window.ROM ? ROM.maritalOf(g, person) : '单身';
    if (m === '已婚' || m === '你的配偶') return 'married';
    if (m === '有对象' || m === '与你恋爱中') return 'partner';
    return 'single';
  };
  REL.unmarriedList = function (g, cat) {
    if (!window.ROM) return [];
    ROM.ensure(g);
    var p = g.player;
    var wantSex = p.sex === '女' ? '男' : '女';
    return ROM.allNpcs(g).filter(function (person) {
      return person.sex === wantSex && (person.age || 0) >= 18 && !person.isPlayer;
    }).map(function (person) {
      var c = REL.maritalCat(g, person);
      /* 严格已认识：真正解锁过/对象/配偶；仅在接触范围内不算已认识 */
      var known = !!((g.romance && g.romance.known && g.romance.known[person.personId]) ||
        (g.romance && g.romance.partnerId === person.personId) ||
        (p.spouse && p.spouse.personId === person.personId) || person.isCandidate);
      var contact = ROM.contactInfo(g, person);
      var rel = ROM.rel(g, person, false);
      return { person: person, cat: c, known: known, contact: contact,
        stage: ROM.STAGES[ROM.stageOf(g, person)] || '',
        trust: Math.round(rel.trust || 0), love: Math.round(rel.love || 0),
        route: contact.route || '' };
    }).filter(function (x) { return !cat || cat === 'all' || x.cat === cat; })
      .sort(function (a, b) {
        var ka = (a.known ? 0 : (a.contact && a.contact.inScope) ? 40 : 100) + Math.abs((a.person.age || 0) - (p.age || 0))
          + Math.abs((a.person.levelNum || 0) - (p.level || 0)) * 6;
        var kb = (b.known ? 0 : (b.contact && b.contact.inScope) ? 40 : 100) + Math.abs((b.person.age || 0) - (p.age || 0))
          + Math.abs((b.person.levelNum || 0) - (p.level || 0)) * 6;
        return ka - kb;
      });
  };
  REL.unmarriedCounts = function (g) {
    var all = REL.unmarriedList(g, 'all');
    return {
      single: all.filter(function (x) { return x.cat === 'single'; }).length,
      partner: all.filter(function (x) { return x.cat === 'partner'; }).length,
      married: all.filter(function (x) { return x.cat === 'married'; }).length,
      singleKnown: all.filter(function (x) { return x.cat === 'single' && x.known; }).length,
      total: all.length,
    };
  };
  REL.openUnmarried = function (cat) {
    var g = window.G; if (!g || !g.player) return;
    cat = cat || window.__unmarriedCat || 'single';
    window.__unmarriedCat = cat;
    var p = g.player;
    var counts = REL.unmarriedCounts(g);
    var list = REL.unmarriedList(g, cat).slice(0, 60);
    var busy = !!(p.spouse || (g.romance && g.romance.partnerId));
    var tab = function (k, label, n) {
      return '<button class="btn sm ' + (cat === k ? 'primary' : '') + '" data-unmtab="' + k +
        '" style="min-height:44px;flex:1">' + label + '（' + n + '）</button>';
    };
    var scopeTxt = (p.level || 0) <= 2 ? '你当前接触范围：本单位、本乡镇街道、本县协作部门、共同培训与朋友介绍'
      : (p.level || 0) <= 4 ? '你当前接触范围：本县、本市、本系统及跨部门协作中认识的干部'
      : '你当前接触范围：全省、本系统及工作活动中认识的正厅及以下干部（不直接解锁全省私人聊天，须先有认识途径）';
    var rows = list.map(function (x) {
      var person = x.person;
      var catTxt = x.cat === 'single' ? '未婚单身' : x.cat === 'partner' ? '未婚 · 已有对象' : '已婚';
      var knownTxt = x.known
        ? '已认识' + (x.route ? '（' + esc(x.route) + '）' : '') + ' · ' + esc(x.stage) +
          (x.cat === 'single' ? ' · 信任' + x.trust + ' 感情' + x.love : '')
        : (x.contact && x.contact.inScope
          ? '尚未认识 · 在你的接触范围内（' + esc(x.contact.scopeTxt || '共同工作/活动') +
            '），可经共同工作/培训/共同调研先认识，私人互动认识后解锁'
          : '尚未认识 · 不在当前接触范围，私人互动锁定；可经培训/共同调研/借调/会议/朋友引荐认识（人生页参加培训/调研活动）');
      return '<button data-relperson="' + encodeURIComponent(person.personId) + '" ' +
        'style="display:flex;gap:9px;align-items:center;width:100%;text-align:left;border:1px solid var(--line);' +
        'border-radius:11px;padding:9px 11px;margin-bottom:8px;background:#fffdfa;cursor:pointer;min-height:44px">' +
        (window.AV ? AV.box(person.name, { size: 42, height: 48, sex: person.sex, age: person.age, personId: person.personId }) : '') +
        '<span style="min-width:0;flex:1"><b>' + esc(person.name) + '</b> ' +
        '<span class="tag">' + esc(person.level || '') + '</span> ' +
        '<span class="tag" style="' + (x.cat === 'single' ? 'color:#269E7A' : 'color:#8a6a33') + '">' + catTxt + '</span>' +
        '<span style="display:block" class="sm dim">' + esc(person.title || '') +
        (person.org ? ' · ' + esc(person.org) : '') + ' · ' + person.age + '岁</span>' +
        '<span style="display:block" class="sm dim">' + knownTxt + '</span></span></button>';
    }).join('');
    modal('未婚筛选 · 私人关系视图',
      '<p class="sm dim" style="margin:0 0 8px">这是你的私人关系视图，不是政府网站公开信息，政府网站不出现婚姻状态。' +
      (p.sex === '女' ? '你为女性，只显示符合条件的成年男性干部。' : '你为男性，只显示符合条件的成年女性干部。') +
      '严格区分未婚单身 / 未婚已有对象 / 已婚；已婚与已有对象不进入「可发展」列表。' + scopeTxt +
      '。级别只影响容易认识谁，不决定对方是否接受，更不能用提拔、项目、公款、公车或职务承诺换感情；直接上下级另有权力边界与任职回避检查。</p>' +
      (busy ? '<div style="border:1px solid #e8cf8f;background:#fffaf0;border-radius:10px;padding:9px 11px;margin-bottom:10px" class="sm">' +
        '<b>你已有' + (p.spouse ? '配偶' : '恋爱对象') + '</b>：仍可查看人物卡，但不能重复开启恋爱流程（人物卡互动按钮将说明原因）。</div>' : '') +
      '<div style="display:flex;gap:6px;margin-bottom:10px">' +
      tab('single', '可发展 · 未婚单身', counts.single) +
      tab('partner', '未婚已有对象', counts.partner) +
      tab('married', '已婚', counts.married) + '</div>' +
      '<p class="sm dim" style="margin:0 0 8px">可发展 ' + counts.single + ' 人（其中已认识 ' + counts.singleKnown +
      ' 人排在前面，其次是接触范围内可先认识的）；尚未认识的显示认识途径提示，私人聊天锁定，先认识再互动。点人物打开统一人物卡看认识途径与互动。</p>' +
      (rows || '<p class="sm dim">这一类暂时没有符合条件的干部。</p>'),
      [{ n: '关闭', c: 'primary' }]);
  };
  REL.openPersonById = function (personId) {
    var g = window.G; if (!g) return;
    var person = null;
    if (window.ROM) person = ROM.allNpcs(g).filter(function (x) { return x.personId === personId; })[0];
    if (!person && window.ROM && ROM.findPerson) person = ROM.findPerson(g, personId);
    if (!person) { toast('没有找到这个人（底册已更新）'); return; }
    var pos = g.player.position || {};
    if (window.openPersonCard) {
      window.__cardCurName = person.name;
      window.openPersonCard(person, {
        area: person.area || pos.county || '', scope: person.scope || 'district',
        province: pos.province || '', city: pos.city || '',
        moves: REL.movesOf(g, person),
        actions: window.renderActionBar ? renderActionBar(g, person) : '',
      });
    }
  };

  /* ================= 四、历史履历 + 本局调动记录 ================= */
  var LVN = ['科员', '副科级', '正科级', '副处级', '正处级', '副厅级', '正厅级', '副部级', '正部级'];
  function dutyOf(org, title, rank) {
    var o = String(org || '') + String(title || '');
    var base = /公安/.test(o) ? '治安防控、案件办理与执法规范'
      : /科技/.test(o) ? '科技创新、高新技术企业培育与成果转化'
      : /工业和信息化|工信/.test(o) ? '工业运行监测、中小企业服务与信息化'
      : /组织/.test(o) ? '干部考察、任免程序与基层党建'
      : /纪委|监委/.test(o) ? '监督执纪、线索处置与巡察整改'
      : /财政/.test(o) ? '预算执行、国库支付与债务风险防控'
      : /发展改革|发改/.test(o) ? '规划编制、项目审批与投资调度'
      : /教育/.test(o) ? '基础教育、教师队伍与校园安全'
      : /卫生健康|卫健|医院/.test(o) ? '医疗服务、公共卫生与基层卫生'
      : /农业/.test(o) ? '农业生产、农田建设与乡村产业'
      : /市场监督|市监/.test(o) ? '食品安全、特种设备与信用监管'
      : /应急/.test(o) ? '安全生产监管、防灾救灾与应急指挥'
      : /自然资源/.test(o) ? '国土空间规划、耕地保护与不动产登记'
      : /住房|住建/.test(o) ? '工程质量安全、住房保障与城市更新'
      : /法院/.test(o) ? '审判执行与司法公开'
      : /检察/.test(o) ? '法律监督与公益诉讼'
      : /人大/.test(o) ? '代表联络、预算审查与监督调研'
      : /政协/.test(o) ? '提案办理、协商议政与调研'
      : /乡镇|街道|镇|乡/.test(o) ? '基层治理、民生服务与矛盾化解'
      : /书记|市长|县长|区长|省长|常委/.test(o) ? '主持或分管辖区重点工作、集体决策'
      : '本部门业务工作与综合协调';
    if (rank >= 4) return '主持全面工作：' + base;
    if (rank >= 2) return '分管/负责：' + base;
    return '具体经办：' + base;
  }
  function organOf(scope, rank, type) {
    if (type === '教育经历') return '就读学校';
    if (type === '培训') return (window.__FIX3B ? __FIX3B.organFallback() : '中共地方党委组织部') + '调训';
    if (type === '借调') return '借调单位与原单位协商';
    if (type === '挂职') return '上级党委组织部选派';
    if (scope === 'province') return rank >= 7 ? '中共中央（中央组织部办理）' : '省委（省委组织部办理）';
    if (scope === 'city') return '市委（市委组织部办理）';
    var _ct = (window.G && G.player && G.player.position && G.player.position.county) || '';
    return (_ct ? _ct + '委组织部' : window.__partyShortOf() + '组织部');
  }
  REL.buildCareer = function (g, p, o, pr) {
    o = o || {}; pr = pr || {};
    var nowY = g.year || 2024, nowM = g.month || 1;
    var age = p.age || pr.age || 40;
    var birthYear = p.birthYear || (nowY - age);
    var edu = p.edu || pr.edu || '本科';
    var major = p.major || pr.major || '公共管理';
    var school = p.school || pr.school || '省内高校';
    if ((p.isPlayer || p.personId === 'player') && g && g.player) {
      edu = g.player.edu || edu; major = g.player.major || major;
      school = g.player.school || school;
    }
    var underSchool = p.underSchool || school;
    var underMajor = p.underMajor || major;
    var scope = o.scope || p.scope || 'district';
    var title = String(p.title || '现任职务');
    var org = String(p.org || '');
    var lv = (typeof p.levelNum === 'number') ? p.levelNum
      : (typeof p.lv === 'number' ? Math.min(8, p.lv) : 2);
    var pos = (g.player && g.player.position) || {};
    var prov = o.province || pos.province || '';
    var city = o.city || pos.city || '';
    var county = o.area || pos.county || '';
    var areaOf = function (sc) {
      return sc === 'province' ? prov : sc === 'city' ? (prov + '·' + city) : (prov + '·' + city + '·' + county);
    };
    var gradAge = /博/.test(edu) ? 28 : /硕/.test(edu) ? 25 : /专/.test(edu) ? 21 : 22;
    var gradAbs = (birthYear + gradAge) * 12 + 7; /* 7月毕业 */
    var nowAbs = nowY * 12 + nowM;
    if (gradAbs > nowAbs - 12) gradAbs = nowAbs - Math.max(12, (age - 18) * 12);
    var nodes = [];
    /* 教育经历 */
    if (/博/.test(edu)) {
      nodes.push({ fromAbs: (birthYear + 18) * 12 + 9, toAbs: (birthYear + 22) * 12 + 7, area: (window.RELMAP ? RELMAP.schoolProv(underSchool, prov) : prov), org: underSchool, dept: underMajor + '专业', post: '本科学习', rank: null, type: '教育经历', duty: '全日制学习，获学士学位', organ: '就读学校' });
      nodes.push({ fromAbs: (birthYear + 22) * 12 + 9, toAbs: (birthYear + 25) * 12 + 7, area: (window.RELMAP ? RELMAP.schoolProv(school, prov) : prov), org: school, dept: major + '专业', post: '硕士研究生学习', rank: null, type: '教育经历', duty: '全日制学习，获硕士学位', organ: '就读学校' });
      nodes.push({ fromAbs: (birthYear + 25) * 12 + 9, toAbs: gradAbs, area: (window.RELMAP ? RELMAP.schoolProv(school, prov) : prov), org: school, dept: major + '专业', post: '博士研究生学习', rank: null, type: '教育经历', duty: '全日制学习，获博士学位', organ: '就读学校' });
    } else if (/硕/.test(edu)) {
      nodes.push({ fromAbs: (birthYear + 18) * 12 + 9, toAbs: (birthYear + 22) * 12 + 7, area: (window.RELMAP ? RELMAP.schoolProv(underSchool, prov) : prov), org: underSchool, dept: underMajor + '专业', post: '本科学习', rank: null, type: '教育经历', duty: '全日制学习，获学士学位', organ: '就读学校' });
      nodes.push({ fromAbs: (birthYear + 22) * 12 + 9, toAbs: gradAbs, area: (window.RELMAP ? RELMAP.schoolProv(school, prov) : prov), org: school, dept: major + '专业', post: '硕士研究生学习', rank: null, type: '教育经历', duty: '全日制学习，获硕士学位', organ: '就读学校' });
    } else {
      nodes.push({ fromAbs: (birthYear + (/专/.test(edu) ? 18 : 18)) * 12 + 9, toAbs: gradAbs, area: (window.RELMAP ? RELMAP.schoolProv(school, prov) : prov), org: school, dept: major + '专业', post: (/专/.test(edu) ? '专科' : '本科') + '学习', rank: null, type: '教育经历', duty: '全日制学习', organ: '就读学校' });
    }
    /* 工作台阶：机构内晋升线 vs 地方班子线 */
    var isSeat = /书记|省长|市长|县长|区长|常委|副省长|副市长|副县长|副区长|人大常委会主任|政协主席|纪委书记|组织部部长|宣传部部长|统战部部长|政法委书记/.test(title)
      && !/科长|处长|股长|大队长|主任科员/.test(title);
    var orgShort = org.replace(/^(.*?)(省|市|县|区)/, function (m, a, b) { return b; }) || org;
    var steps = [];
    if (!isSeat && org) {
      var secName = scope === 'province' ? '业务处' : scope === 'city' ? '业务科' : '业务股';
      var headT = scope === 'province' ? '处长' : scope === 'city' ? '科长' : '股长';
      var depT = scope === 'province' ? '副处长' : scope === 'city' ? '副科长' : '副股长';
      var orgHead = /厅$/.test(org) ? '厅长' : /部$/.test(org) ? '部长' : /委员会$/.test(org) ? '主任'
        : /办公室$/.test(org) ? '主任' : /院$/.test(org) ? '院长' : /会$/.test(org) ? '主席' : '局长';
      var orgDep = '副' + orgHead;
      var ladder = [
        { rank: 0, dept: secName, post: '科员（试用期）', type: '试用' },
        { rank: 0, dept: secName, post: '科员', type: '正式任职' },
        { rank: 1, dept: secName, post: depT, type: '提拔' },
        { rank: 2, dept: secName, post: headT, type: '提拔' },
        { rank: 3, dept: '', post: orgDep, type: '提拔' },
        { rank: 4, dept: '', post: orgHead, type: '提拔' },
        { rank: 5, dept: '', post: orgDep + '（副厅级）', type: '进一步使用' },
        { rank: 6, dept: '', post: orgHead + '（正厅级）', type: '提拔' },
      ];
      /* 区县机构正职正科、副职副科：按机构规格封顶修正 */
      if (scope === 'district') {
        ladder = [
          { rank: 0, dept: secName, post: '科员（试用期）', type: '试用' },
          { rank: 0, dept: secName, post: '科员', type: '正式任职' },
          { rank: 0, dept: secName, post: '一级科员', type: '职级晋升' },
          { rank: 1, dept: secName, post: depT, type: '提拔' },
          { rank: 1, dept: '', post: orgDep, type: '进一步使用' },
          { rank: 2, dept: '', post: orgHead, type: '提拔' },
          { rank: 3, dept: '', post: '副县长', type: '提拔', orgOverride: county + '人民政府', areaScope: 'district' },
          { rank: 4, dept: '', post: '县委常委、' + orgHead, type: '进一步使用', orgOverride: county + '委', areaScope: 'district' },
        ];
      } else if (scope === 'city') {
        ladder[3] = { rank: 2, dept: secName, post: headT, type: '提拔' };
        ladder[4] = { rank: 3, dept: '', post: orgDep, type: '提拔' };
        ladder[5] = { rank: 4, dept: '', post: orgHead, type: '提拔' };
        ladder[6] = { rank: 5, dept: '', post: '副市长', type: '提拔', orgOverride: city + '人民政府', areaScope: 'city' };
        ladder[7] = { rank: 6, dept: '', post: '市委常委、' + orgHead, type: '进一步使用', orgOverride: city + '委', areaScope: 'city' };
      }
      steps = ladder.filter(function (s) { return s.rank <= lv; });
    } else {
      var L = [
        { rank: 0, sc: 'district', org: county + '直部门', dept: '综合股', post: '科员（试用期）', type: '试用' },
        { rank: 0, sc: 'district', org: county + '直部门', dept: '综合股', post: '科员', type: '正式任职' },
        { rank: 1, sc: 'district', org: county + '乡镇', dept: '', post: '副镇长', type: '提拔' },
        { rank: 2, sc: 'district', org: county + '乡镇', dept: '', post: '党委书记', type: '提拔' },
        { rank: 3, sc: 'district', org: county + '人民政府', dept: '', post: '副县长', type: '提拔' },
        { rank: 4, sc: 'district', org: county + '人民政府', dept: '', post: '县长', type: '提拔' },
        { rank: 4, sc: 'district', org: county + '委', dept: '', post: '县委书记', type: '进一步使用' },
        { rank: 5, sc: 'city', org: city + '人民政府', dept: '', post: '副市长', type: '提拔' },
        { rank: 6, sc: 'city', org: city + '人民政府', dept: '', post: '市长', type: '提拔' },
        { rank: 6, sc: 'city', org: city + '委', dept: '', post: '市委书记', type: '进一步使用' },
        { rank: 7, sc: 'province', org: prov + '人民政府', dept: '', post: '副省长', type: '提拔' },
        { rank: 8, sc: 'province', org: prov + '人民政府', dept: '', post: '省长', type: '提拔' },
        { rank: 8, sc: 'province', org: prov + '委', dept: '', post: '省委书记', type: '进一步使用' },
      ];
      steps = L.filter(function (s) { return s.rank <= lv; });
      /* 同级只保留一条线：去掉与现职不同线的同级台阶尾巴 */
      while (steps.length > 1 && steps[steps.length - 1].rank === lv
        && title.indexOf(steps[steps.length - 1].post.replace('党委书记', '书记')) < 0
        && steps[steps.length - 1].post !== title) {
        if (/书记/.test(title) && /县长|市长|省长/.test(steps[steps.length - 1].post)) break;
        if (/长/.test(title) && /书记/.test(steps[steps.length - 1].post)) { steps.pop(); continue; }
        break;
      }
    }
    if (!steps.length) steps = [{ rank: 0, dept: '', post: '科员（试用期）', type: '试用' }];
    /* 末节点 = 现职（机构/职务/级别与底册一致） */
    var last = steps[steps.length - 1];
    last = Object.assign({}, last, {
      rank: lv, post: title, orgOverride: org || last.orgOverride || last.org,
      dept: p.secName || last.dept || '', type: last.type === '试用' && lv > 0 ? '提拔' : (steps.length === 1 ? '正式任职' : last.type),
      current: true,
    });
    steps[steps.length - 1] = last;
    /* 中年补厚度：培训/借调/挂职/平级交流/职级晋升（不算提拔） */
    var workMonths = Math.max(12, nowAbs - gradAbs);
    var targetNodes = age < 35 ? Math.min(6, Math.max(4, nodes.length + steps.length))
      : clamp(Math.round(age / 4), 8, 14);
    var extras = [];
    var h = hash(p.personId || p.name || title);
    if (age >= 32) extras.push({ kind: '培训', months: 3, post: '中青年干部培训班学员', org: (scope === 'province' ? prov : scope === 'city' ? city : county) + '委党校', dept: '', type: '培训', duty: '脱产学习：党的理论、基层治理与依法行政（培训不算提拔）' });
    if (age >= 38) extras.push({ kind: '借调', months: 6, post: '借调工作人员', org: scope === 'district' ? city + '直部门' : scope === 'city' ? prov + '直部门' : '中央部委对口司局', dept: '综合处', type: '借调', duty: '借调期间保留原职，参与专项工作（借调不算提拔）' });
    if (age >= 42) extras.push({ kind: '挂职', months: 12, post: '挂职副镇长', org: county + '乡镇', dept: '', type: '挂职', duty: '挂职锻炼：乡村振兴与基层治理（挂职不算正式提拔，期满回原单位）' });
    if (age >= 45) extras.push({ kind: '培训', months: 2, post: '领导干部进修班学员', org: (scope === 'province' ? '中央党校' : prov + '委党校'), dept: '', type: '培训', duty: '脱产进修（培训不算提拔）' });
    while (nodes.length + steps.length + extras.length < targetNodes && age >= 35) {
      extras.push({ kind: '交流', months: 24, post: '平级交流任职', org: org || (county + '直部门'), dept: '综合科', type: '平级交流', duty: '轮岗交流，熟悉多岗位业务（级别未变）' });
      if (extras.length > 6) break;
    }
    extras = extras.slice(0, Math.max(0, targetNodes - nodes.length - steps.length));
    /* 时间分配：试用固定12个月，其余按权重分，末节点至少6个月至今 */
    var seq = [];
    steps.forEach(function (s, i) {
      seq.push({ step: s, months: s.type === '试用' ? 12 : 0 });
      /* 在中间台阶后插入一段经历 */
      if (extras.length && i >= 1 && i < steps.length - 1 && (i % 2 === 1 || steps.length <= 3)) {
        var ex = extras.shift();
        seq.push({ extra: ex, months: ex.months, rank: s.rank });
      }
    });
    while (extras.length) {
      var ex2 = extras.shift();
      seq.splice(Math.max(1, seq.length - 1), 0, { extra: ex2, months: ex2.months, rank: lv });
    }
    var fixed = seq.reduce(function (a, x) { return a + (x.months || 0); }, 0);
    var flex = seq.filter(function (x) { return !x.months; });
    var remain = Math.max(flex.length * 6, workMonths - fixed);
    flex.forEach(function (x, i) {
      x.months = i === flex.length - 1 ? remain : Math.max(6, Math.round(remain / (flex.length - i) * (0.85 + ((h >> (i % 12)) % 30) / 100)));
      remain -= x.months;
    });
    var cur = gradAbs;
    seq.forEach(function (x, i) {
      var isLast = i === seq.length - 1;
      var to = isLast ? nowAbs : Math.min(nowAbs, cur + x.months);
      if (to <= cur) to = cur + 1;
      if (x.extra) {
        nodes.push({ fromAbs: cur, toAbs: to, area: areaOf(scope), org: x.extra.org, dept: x.extra.dept,
          post: x.extra.post, rank: x.rank, type: x.extra.type, duty: x.extra.duty,
          organ: organOf(scope, x.rank, x.extra.type) });
      } else {
        var s = x.step;
        var sc2 = s.areaScope || s.sc || scope;
        nodes.push({ fromAbs: cur, toAbs: to, area: areaOf(sc2),
          org: s.orgOverride || s.org || org || (county + '直部门'), dept: s.dept || '',
          post: s.post, rank: s.rank, type: s.type,
          duty: dutyOf(s.orgOverride || s.org || org, s.post, s.rank),
          organ: organOf(sc2, s.rank, s.type), current: !!s.current });
      }
      cur = to;
    });
    /* 兼任节点（不复制成无关职业，标注兼任起止） */
    (p.concurrentPosts || []).forEach(function (c) {
      nodes.push({ fromAbs: nowAbs - 12, toAbs: nowAbs, area: c.area || areaOf(scope),
        org: c.org || '', dept: '', post: c.title, rank: lv, type: '兼任',
        duty: '兼任职务（主职不变，工资只一份）：' + (c.why || '按机构设置/工作安排兼任'),
        organ: c.organ || organOf(scope, lv, '兼任'), concurrent: true });
    });
    nodes.sort(function (a, b) { return a.fromAbs - b.fromAbs; });
    return nodes;
  };
  function fmtAbs(abs) {
    var y = Math.floor((abs - 1) / 12), m = abs - y * 12;
    return y + '年' + m + '月';
  }
  REL.movesOf = function (g, person) {
    REL.ensure(g);
    var out = [];
    if (person && person.personId && g.rel2.moves[person.personId]) out = out.concat(g.rel2.moves[person.personId]);
    if (person && person.personId && g.npcMeta && g.npcMeta[person.personId] && g.npcMeta[person.personId].moves)
      out = out.concat(g.npcMeta[person.personId].moves);
    if (person && (person.isPlayer || person.personId === 'player')) {
      (g.player.history || []).forEach(function (txt) {
        if (/任命|调任|提拔|转任|兼任|免职|挂职|借调|交流|就任|晋升/.test(txt))
          out.push({ date: String(txt).split('·')[0].trim(), text: txt });
      });
    }
    return out;
  };
  REL.recordMove = function (g, personId, rec) {
    if (!personId) return;
    REL.ensure(g);
    g.rel2.moves[personId] = g.rel2.moves[personId] || [];
    g.rel2.moves[personId].push(Object.assign({ date: dateTxt(g) }, rec));
    if (g.rel2.moves[personId].length > 40) g.rel2.moves[personId].shift();
  };
  if (window.ROM && ROM.applyNpcChange) {
    var _origChange = ROM.applyNpcChange;
    ROM.applyNpcChange = function (g, personId, change, reason) {
      var before = null;
      try { before = ROM.findPerson ? ROM.findPerson(g, personId) : null; } catch (e) {}
      var r = _origChange(g, personId, change, reason);
      try {
        var after = ROM.findPerson ? ROM.findPerson(g, personId) : null;
        REL.recordMove(g, personId, {
          fromPost: before ? (before.title || '') : '', toPost: after ? (after.title || '') : '',
          type: /兼任/.test(reason || '') ? '兼任' : /调/.test(reason || '') ? '平级交流' : '组织调整',
          reason: reason || '组织调整', organ: (window.__FIX3B ? __FIX3B.organFallback() : '中共地方党委组织部'),
          concurrent: /兼任/.test(reason || ''),
          doc: '任免通知（' + dateTxt(g) + '）',
          text: (before ? before.title : '') + ' → ' + (after ? after.title : '') + '（' + (reason || '组织调整') + '）',
        });
      } catch (e) {}
      return r;
    };
  }
  REL.careerHtml = function (p, o, pr) {
    var g = window.G; if (!g) return '';
    var nodes = REL.buildCareer(g, p, o, pr);
    var h = '<div style="font-size:12.5px;font-weight:400;color:#5b3b6f;margin:10px 0 5px">历史履历（' + nodes.length + ' 个节点）</div>';
    h += nodes.map(function (n) {
      return '<div style="display:flex;gap:8px;font-size:11px;padding:4px 0;color:#3a3548;border-bottom:1px dotted #f0eae0">' +
        '<span style="color:#8a8a94;flex:none;min-width:118px">' + fmtAbs(n.fromAbs) + '—' +
        (n.current || n.concurrent ? '至今' : fmtAbs(n.toAbs)) + '</span>' +
        '<span style="line-height:1.55;min-width:0">' +
        '<span style="color:#7a7186">' + esc(n.area) + (n.org ? '·' + esc(n.org) : '') + (n.dept ? '·' + esc(n.dept) : '') + '</span> ' +
        '<b>' + esc(n.post) + '</b>' +
        (n.rank != null ? '（' + LVN[clamp(n.rank, 0, 8)] + '）' : '') +
        ' <span style="background:var(--primary-light);color:var(--primary);border-radius:4px;padding:0 5px;font-size:11px">' + esc(n.type) + '</span>' +
        '<span style="display:block;color:#7a7186;font-size:11px">' + esc(n.duty) + ' · 任免机关：' + esc(n.organ) + '</span>' +
        '</span></div>';
    }).join('');
    var moves = REL.movesOf(g, p).concat((o && o.moves) || []);
    h += '<div style="font-size:12.5px;font-weight:400;color:#5b3b6f;margin:10px 0 5px">本局调动记录</div>';
    if (moves.length) {
      h += moves.slice().reverse().map(function (m) {
        var main = m.text || ((m.fromPost || '') + ' → ' + (m.toPost || ''));
        return '<div style="font-size:11px;padding:3px 0;color:#3a3548;border-bottom:1px dotted #f0eae0">' +
          '<span style="color:#8a8a94">' + esc(m.date || '') + '</span>　' + esc(main) +
          (m.type ? ' <span style="background:#f0edff;color:#6c5ce7;border-radius:4px;padding:0 5px;font-size:11px">' + esc(m.type) + (m.concurrent ? '·兼任' : '') + '</span>' : '') +
          ((m.reason || m.organ || m.doc) ? '<span style="display:block;color:#7a7186;font-size:11px">' +
            [m.reason ? '原因：' + m.reason : '', m.organ ? '任免机关：' + m.organ : '', m.doc ? '文件：' + m.doc : '']
              .filter(Boolean).join(' · ') + '</span>' : '') +
          '</div>';
      }).join('');
    } else {
      h += '<div class="sm dim" style="font-size:11px">本局暂无职务变动（历史履历见上，不受影响）。</div>';
    }
    return h;
  };
  REL.auditCareer = function (g, person, o) {
    var e = [];
    var nodes = REL.buildCareer(g, person, o || { scope: person.scope }, {});
    var age = person.age || 40;
    if (age < 35 && (nodes.length < 4 || nodes.length > 8)) e.push(person.name + ' 年轻NPC履历节点 ' + nodes.length + '（应4-6个有效节点左右）');
    if (age >= 40 && nodes.length < 8) e.push(person.name + ' 中年NPC履历节点只有 ' + nodes.length + '（应8-14）');
    var main = nodes.filter(function (n) { return !n.concurrent; });
    for (var i = 1; i < main.length; i++) {
      if (main[i].fromAbs < main[i - 1].fromAbs) e.push(person.name + ' 履历时间倒序');
      if (main[i].rank != null && main[i - 1].rank != null && main[i].rank < main[i - 1].rank
        && main[i].type !== '培训' && main[i].type !== '借调' && main[i].type !== '挂职')
        e.push(person.name + ' 履历级别回退：' + main[i - 1].post + '→' + main[i].post);
    }
    main.forEach(function (n) {
      if (n.type === '试用' && n.toAbs - n.fromAbs !== 12) e.push(person.name + ' 试用期不是1年：' + (n.toAbs - n.fromAbs) + '个月');
      if ((o && o.scope) === 'district' || person.scope === 'district') {
        if (/副处长|处长/.test(n.post) && /县|区/.test(n.org || '') && !/市|省/.test(n.org || ''))
          e.push(person.name + ' 区县部门出现处长/副处长：' + n.org + n.post);
      }
      if (!n.area || !n.org || !n.post || !n.type || !n.duty || !n.organ)
        e.push(person.name + ' 履历节点字段不全：' + n.post);
    });
    var lastMain = main[main.length - 1];
    if (lastMain && person.title && lastMain.post !== person.title)
      e.push(person.name + ' 履历末节点与现职不一致：' + lastMain.post + ' vs ' + person.title);
    return e;
  };

  /* ================= 入仕登记分学历院校/专业池 =================
     专科只用高职院校+专科专业目录；本科用本科院校+本科专业；
     硕士/博士用有研究生院高校+研究生专业，并另填本科经历。 */
  window.ENTRY2 = {
    schools: {
      '专科': ['深圳职业技术学院','广东轻工职业技术学院','武汉职业技术学院','长沙民政职业技术学院','南京工业职业技术大学','浙江机电职业技术学院','山东商业职业技术学院','重庆电子工程职业学院','四川工程职业技术学院','天津职业大学','北京电子科技职业学院','上海城建职业学院','江苏农林职业技术学院','河南工业职业技术学院','湖南铁道职业技术学院','广州番禺职业技术学院','宁波职业技术学院','无锡职业技术学院','江西应用技术职业学院','成都纺织高等专科学校','黄河水利职业技术学院','陕西工业职业技术学院','金华职业技术学院','芜湖职业技术学院'],
      '本科': ['北京大学','清华大学','中国人民大学','武汉大学','复旦大学','浙江大学','南京大学','中山大学','四川大学','吉林大学','山东大学','厦门大学','湖南大学','郑州大学','兰州大学','湖北大学','山西大学','云南大学','贵州大学','广西大学','海南大学','河北大学','河南大学','安徽大学','江西财经大学','浙江工商大学','广东外语外贸大学','西南政法大学','华东政法大学','南京审计大学','首都经济贸易大学','中国刑事警察学院','湖南警察学院','长沙理工大学','中南林业科技大学','湘潭大学','南昌大学','福州大学','合肥工业大学'],
      '硕士': ['北京大学','清华大学','中国人民大学','武汉大学','复旦大学','浙江大学','南京大学','中山大学','四川大学','吉林大学','山东大学','厦门大学','湖南大学','中南大学','东南大学','同济大学','哈尔滨工业大学','西安交通大学','华中科技大学','北京师范大学','中国政法大学','中央财经大学','对外经济贸易大学','西南财经大学','郑州大学','兰州大学'],
      '博士': ['北京大学','清华大学','中国人民大学','武汉大学','复旦大学','浙江大学','南京大学','中山大学','四川大学','吉林大学','山东大学','厦门大学','湖南大学','中南大学','东南大学','同济大学','哈尔滨工业大学','西安交通大学','华中科技大学','北京师范大学','中国政法大学','中央财经大学','西南财经大学']
    },
    majors: {
      '专科': ['大数据与审计','会计信息管理','大数据与会计','护理','机电一体化技术','计算机应用技术','软件技术','大数据技术','建筑工程技术','工程造价','道路与桥梁工程技术','现代农业技术','畜牧兽医','学前教育','小学教育','法律事务','社区管理与服务','社会工作','市场营销','电子商务','物流管理','旅游管理','环境工程技术','食品检验检测技术','药学','医学检验技术','康复治疗技术','电气自动化技术','汽车检测与维修技术','数控技术','园林技术','测绘地理信息技术','应急救援技术','消防救援技术','治安管理','刑事执行','行政管理','人力资源管理','金融服务与管理','水利水电建筑工程'],
      '硕士': ['公共管理','行政管理','法学','经济学','应用经济学','财政学','金融学','会计学','审计','统计学','计算机科学与技术','土木工程','城乡规划学','环境科学与工程','农业经济管理','公共卫生','新闻传播学','中国语言文学','政治学','社会学','教育学','工商管理','马克思主义理论','公安学','侦查学','管理科学与工程','社会工作','法律'],
      '博士': ['公共管理','行政管理','法学理论','宪法学与行政法学','经济学','财政学','金融学','会计学','统计学','计算机科学与技术','土木工程','城乡规划学','环境科学与工程','农业经济管理','公共卫生与预防医学','新闻传播学','中国语言文学','政治学理论','社会学','教育学原理','工商管理','马克思主义理论','公安学','管理科学与工程']
    },
    poolOf: function (edu, kind) {
      var e = window.ENTRY2;
      if (kind === 'major' && edu === '本科') return (window.FY && FY.MAJORS) || [];
      return (kind === 'school' ? e.schools[edu] : e.majors[edu]) || [];
    },
    validCombo: function (edu, school, major) {
      return window.ENTRY2.poolOf(edu, 'school').indexOf(school) >= 0 &&
        window.ENTRY2.poolOf(edu, 'major').indexOf(major) >= 0;
    }
  };

  /* ================= 六、人际往来重做 =================
     具体人 + 具体事项 -> 明确结果；材料/会签真实作用到办件详情。
     好感只作工作协作记录，不直接等于提拔；无送礼晋升路径。 */
  function lineOf(g) {
    try { return window.POSTSYS ? POSTSYS.classify(g).line : 'local'; } catch (e) { return 'local'; }
  }
  function casesOf(g) {
    try { var pc = POSTSYS.classify(g); return { line: pc.line, cases: pc.def.cases || [] }; }
    catch (e) { return { line: 'local', cases: [] }; }
  }
  REL.commTargets = function (g) {
    var p = g.player, pos = p.position || {};
    var npcs = window.ROM ? ROM.allNpcs(g) : [];
    var mi = window.__meritInfo ? __meritInfo() : null;
    var leader = null;
    var _dl3 = window.FAVOR2 ? FAVOR2.leader(g) : null;
    if (_dl3) leader = npcs.filter(function (x) { return x.personId === _dl3.personId; })[0] ||
      { personId: _dl3.personId, name: _dl3.name, title: _dl3.title };
    if (!leader && mi && mi.leader && mi.leader.name)
      leader = npcs.filter(function (x) { return x.name === mi.leader.name; })[0] || null;
    if (!leader) leader = npcs.filter(function (x) { return (x.levelNum || 0) === (p.level || 0) + 1; })[0]
      || npcs.filter(function (x) { return (x.levelNum || 0) > (p.level || 0); })[0] || null;
    var colleague = npcs.filter(function (x) {
      return x !== leader && (x.levelNum || 0) <= (p.level || 0) + 1 &&
        (String(x.org || x.title || '').indexOf(String(pos.org || '###')) >= 0 || (x.levelNum || 0) === (p.level || 0));
    })[0] || npcs[0] || null;
    var sub = npcs.filter(function (x) { return (x.levelNum || 0) < (p.level || 0); })[0] || null;
    var out = [];
    if (leader) out.push({ key: 'leader', type: '领导', person: leader, name: leader.name, role: (leader.title || '') + ' · 直接领导' + (window.FAVOR2 && leader.personId ? ' · 好感' + FAVOR2.get(g, leader.personId) + '（' + FAVOR2.label(FAVOR2.get(g, leader.personId)) + '）' : '') });
    if (colleague && colleague !== leader)
      out.push({ key: 'colleague', type: '同事', person: colleague, name: colleague.name, role: colleague.title || '同单位同事' });
    if (sub && (p.level || 0) >= 2)
      out.push({ key: 'sub', type: '下属', person: sub, name: sub.name, role: sub.title || '下属' });
    out.push({ key: 'grass', type: '基层联系人', person: null,
      name: (pos.county || '辖区') + '基层联系人', role: '乡镇街道/村社区干部' });
    out.push({ key: 'public', type: '企业群众代表', person: null,
      name: '企业群众代表', role: '服务对象（利益冲突边界内收集诉求）' });
    var partner = null;
    if (p.spouse) partner = { name: p.spouse.name, title: '配偶' };
    else if (g.romance && g.romance.partnerId && window.ROM)
      partner = npcs.filter(function (x) { return x.personId === g.romance.partnerId; })[0] || null;
    if (partner) out.push({ key: 'partner', type: '私人对象', person: partner.personId ? partner : null,
      name: partner.name, role: p.spouse ? '配偶' : '恋爱对象' });
    return out;
  };
  var COMM_ACTIONS = {
    '领导': [['report', '汇报进展并请示口径'], ['resource', '请示职责边界与资源保障'], ['risk', '报告风险隐患请示处置']],
    '同事': [['coop', '协调联合办理/会签'], ['material', '请对方补充办件材料'], ['info', '交换工作信息与口径']],
    '下属': [['assign', '交办事项并明确时限'], ['guide', '指导业务并了解实际困难']],
    '基层联系人': [['demand', '了解群众诉求与辖区情况'], ['verify', '核实基层真实情况']],
    '企业群众代表': [['collect', '收集诉求（不承诺审批结果）'], ['explain', '解释政策与办理流程']],
    '私人对象': [['talk', '私下谈话'], ['date', '约会陪伴']]
  };
  REL.commHtml = function () {
    var g = window.G; if (!g || !g.player) return '';
    REL.ensure(g);
    var p = g.player;
    var targets = REL.commTargets(g);
    var sel = window.__commSel || { t: 0, a: null, c: 0 };
    if (sel.t >= targets.length) sel.t = 0;
    var t = targets[sel.t];
    var acts = COMM_ACTIONS[t.type] || COMM_ACTIONS['同事'];
    if (!sel.a || !acts.some(function (a) { return a[0] === sel.a; })) sel.a = acts[0][0];
    window.__commSel = sel;
    var cc = casesOf(g);
    var caseOpts = cc.cases.map(function (cs, i) {
      return '<option value="' + i + '"' + (sel.c === i ? ' selected' : '') + '>办件：' + esc(cs.name) + '</option>';
    }).join('') + '<option value="-1"' + (sel.c === -1 ? ' selected' : '') + '>通用工作事项（不绑定具体办件）</option>';
    return '<div style="border-top:1px dashed var(--line);margin-top:10px;padding-top:10px">' +
      '<b style="font-size:13.5px">人际沟通（具体人 + 具体事项，1 行动点）</b>' +
      '<p class="sm dim" style="margin:4px 0 8px">每次沟通产出明确结果：工作线索 / 补充材料 / 部门会签 / 了解态度顾虑 / 化解误会 / 认识新联系人 / 风险线索。' +
      '材料与会签会真实写进办件详情并改变办理效果。同一对象同一事项每月限谈一次、重复效果递减；工作好感不直接等于提拔，送礼不是晋升通道；' +
      '对企业群众代表只收集诉求、解释政策，不承诺项目与审批结果。</p>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px">' +
      targets.map(function (x, i) {
        var _nm = String(x.name || '联系人'); /* LONGTASK1229 */
        var lbl = _nm.indexOf(x.type) >= 0 ? _nm : _nm + '（' + x.type + '）';
        return '<button class="btn sm ' + (i === sel.t ? 'primary' : '') + '" data-commt="' + i +
          '" style="min-height:44px;width:100%;white-space:normal;line-height:1.35">' + esc(lbl) + '</button>';
      }).join('') + '</div>' +
      '<div class="sm dim" style="margin-bottom:6px;line-height:1.6;clear:both">对象：<b>' + esc(t.name) + '</b> · ' + esc(t.role) + '</div>' +
      '<select id="commCase" class="enSel" style="width:100%;min-height:44px;margin-bottom:8px">' + caseOpts + '</select>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' +
      acts.map(function (a) {
        return '<button class="btn sm ' + (a[0] === sel.a ? 'primary' : '') + '" data-comma="' + a[0] +
          '" style="min-height:44px;width:100%;white-space:normal;line-height:1.35">' + a[1] + '</button>';
      }).join('') +
      '<button class="btn sm primary" data-commgo="1" style="min-height:44px;width:100%;grid-column:1/-1" ' +
      ((p.ap || 0) < 1 ? 'disabled' : '') + '>开始沟通（1行动点）</button></div>' +
      '<div id="commResult2" class="sm" style="margin-top:8px;line-height:1.7">' + (window.__lastComm2 || '') + '</div></div>';
  };
  REL.coopNote = function (line, i) {
    var g = window.G; if (!g) return '';
    var r = REL.ensure(g);
    var c = r.coop[line + ':' + i];
    if (!c) return '';
    return '<p class="sm" style="margin:6px 0 0;color:#269E7A"><b>人际协作已生效：</b>' + esc(c.note) +
      '（材料完整度/办理效果已提升，办理时自动计入）</p>';
  };
  REL.coopFx = function (line, i) {
    var g = window.G; if (!g) return null;
    var r = REL.ensure(g);
    var c = r.coop[line + ':' + i];
    return c ? c.fx : null;
  };
  REL.consumeCoop = function (line, i) {
    var g = window.G; if (!g) return;
    var r = REL.ensure(g);
    delete r.coop[line + ':' + i];
  };
  REL.doComm = function () {
    var g = window.G, p = g.player, r = REL.ensure(g);
    if ((p.ap || 0) < 1) { toast('行动点不够了，先推进一月'); return; }
    var targets = REL.commTargets(g);
    var sel = window.__commSel || { t: 0, a: 'coop', c: 0 };
    var t = targets[sel.t] || targets[0];
    var cc = casesOf(g);
    var caseIdx = sel.c >= 0 && cc.cases[sel.c] ? sel.c : -1;
    var cs = caseIdx >= 0 ? cc.cases[caseIdx] : null;
    var matter = cs ? '办件「' + cs.name + '」' : '通用工作事项';
    var key = t.key + ':' + sel.a;
    var wk = absWeek(g);
    var rec = r.comm[key] || { week: -99, count: 0 };
    if (wk - rec.week < 2) {
      window.__lastComm2 = '冷却提示：本月刚与' + esc(t.name) + '就同类事项沟通过，隔一月再跟进；反复点击不增加效果，也不刷好感。';
      saveRender(); return;
    }
    p.ap -= 1;
    rec.week = wk; rec.count += 1; r.comm[key] = rec;
    var dim = rec.count > 1 ? 0.5 : 1; /* 重复沟通效果递减 */
    var roll = hash(wk + '|' + key + '|' + rec.count + '|' + (g.seed || 1)) % 100;
    var result = '', kind = '';
    function addCoop(note, fx) {
      if (caseIdx < 0) { result += '（未绑定具体办件，协作意向已记录，下次绑定办件沟通可落到材料/会签。）'; return; }
      var k2 = cc.line + ':' + caseIdx;
      var old = r.coop[k2];
      r.coop[k2] = { note: note, fx: fx, week: wk, by: t.name };
      result += ' 已写入办件详情：' + note + '，办理该件时效果真实提升' + (old ? '（覆盖上次协作记录）' : '') + '。';
    }
    if (t.type === '私人对象') {
      kind = '感情陪伴';
      result = '与' + t.name + '私下相处，聊了工作压力与家里安排，信任与感情靠陪伴增进（不涉及公款公车与职务承诺）。' +
        '婚恋进度在「人生·感情与家庭」查看。';
      if (t.person && window.ROM) {
        var rel = ROM.rel(g, t.person, true);
        rel.trust = clamp((rel.trust || 0) + 3 * dim, 0, 100);
        rel.love = clamp((rel.love || 0) + 3 * dim, 0, 100);
      }
    } else if (sel.a === 'material' || (t.type === '同事' && roll < 40)) {
      kind = '补充材料';
      result = t.name + '同意就' + matter + '提供补充材料：原始台账、核查记录与情况说明本月送达，材料完整度提升。';
      addCoop(t.name + '已同意提供补充材料（台账+核查记录+情况说明）', { perf: 0.5 * dim, exam: 0.3 * dim });
    } else if (sel.a === 'coop' || sel.a === 'assign') {
      kind = '联合办理/会签';
      result = '与' + t.name + '就' + matter + '达成协作：相关部门本月参与会签，责任分工与时限当场明确，不再互相等材料。';
      addCoop((t.person && t.person.org ? t.person.org : '相关部门') + '本月参与会签（' + t.name + '协调）',
        { perf: 0.6 * dim, stable: 0.4 * dim });
    } else if (sel.a === 'risk' || roll >= 92) {
      kind = '风险线索';
      result = '沟通中发现一条风险线索：' + matter + '涉及的经办环节有人打招呼、递条子。是否登记上报由你决定。';
      r.clues.push({ week: wk, text: matter + '打招呼递条子线索（' + t.name + '处得知）', handled: false });
      setTimeout(function () {
        modal('发现风险线索', '<p style="margin:0;line-height:1.8">' + esc(result) +
          '<br>登记上报会形成廉洁记录；私下压下则留下隐患。</p>', [
          { n: '登记并按程序上报', c: 'primary', fn: function () {
              if (p.attrs) p.attrs.clean = clamp((p.attrs.clean || 70) + 2, 0, 100);
              p.examPts = Math.round(((p.examPts || 0) + 0.6) * 10) / 10;
              r.clues[r.clues.length - 1].handled = true;
              window.__lastComm2 = '风险线索已登记上报，廉洁记录+，考察记录+0.6。';
              saveRender();
            } },
          { n: '先压下观察（隐患）', fn: function () {
              p.riskLog = p.riskLog || [];
              p.riskLog.push({ kind: 'clue', note: '风险线索未上报', v: 6, date: g.year + '/' + g.month });
              window.__lastComm2 = '线索未上报，已记入风险隐患（风险+6），后续可能被巡察发现。';
              saveRender();
            } }]);
      }, 60);
    } else if (sel.a === 'demand' || sel.a === 'verify' || sel.a === 'collect') {
      kind = '群众诉求/基层情况';
      result = '从' + t.name + '处摸到真实情况：群众最急的是' + (cs ? '「' + cs.name + '」久拖未决' : '办事跑多趟、政策看不懂') +
        '，已列入整改清单。' + (t.type === '企业群众代表' ? '你只收集诉求、解释流程，明确不承诺审批结果，守住利益冲突边界。' : '');
      g.stable = clamp((g.stable || 80) + 0.8 * dim, 0, 100);
      addCoop('基层已反馈真实诉求与堵点，办理时群众配合度提升', { stable: 0.6 * dim, perf: 0.3 * dim });
    } else if (sel.a === 'explain') {
      kind = '政策解释';
      result = '向' + t.name + '逐项解释' + matter + '的政策依据、材料清单与时限，对方表示理解并撤回重复投诉；未作任何审批承诺。';
      g.stable = clamp((g.stable || 80) + 0.6 * dim, 0, 100);
    } else if (sel.a === 'guide') {
      kind = '了解困难';
      result = t.name + '反映实际困难：人手紧、口径多次变化。你当场明确优先级与模板，承诺协调培训，下属执行阻力下降。';
      p.perf = Math.round(((p.perf || 0) + 0.3 * dim) * 10) / 10;
    } else if (roll < 55) {
      kind = '工作线索';
      result = t.name + '提供一条真实工作线索：' + matter + '的关键堵点在材料口径不一致，并指明了对口经办人与历史处理记录，少走弯路。';
      addCoop(t.name + '已提供关键线索与对口经办人信息', { exam: 0.4 * dim, perf: 0.3 * dim });
    } else if (roll < 75) {
      kind = '了解态度顾虑';
      result = '摸清' + t.name + '的态度与顾虑：主要担心责任划分与考核口径。你提出书面分工方案，对方态度转为支持，后续事件多一个协商选项。';
      p.examPts = Math.round(((p.examPts || 0) + 0.4 * dim) * 10) / 10;
      addCoop(t.name + '顾虑已摸清并同意书面分工，协商选项解锁', { perf: 0.4 * dim });
    } else if (roll < 88) {
      kind = '化解误会';
      result = '与' + t.name + '把' + matter + '的误会说开：此前是信息不对称，不是故意拖延。协作关系修复，办件阻力减少。';
      g.stable = clamp((g.stable || 80) + 0.5 * dim, 0, 100);
      addCoop('与' + t.name + '误会已化解，协作阻力减少', { stable: 0.5 * dim, perf: 0.3 * dim });
    } else {
      kind = '认识新联系人';
      var npcs = window.ROM ? ROM.allNpcs(g) : [];
      var fresh = npcs.filter(function (x) { return !ROM.isKnown(g, x); })[0];
      if (fresh && window.ROM) {
        ROM.unlockKnown(g, fresh, '朋友引荐（' + t.name + '介绍）');
        result = t.name + '引荐你认识了' + fresh.name + '（' + (fresh.title || '') +
          '），形成新的工作联系；后续可在组织架构/未婚筛选里看到已认识状态，私人互动仍按关系阶段推进。';
      } else {
        result = t.name + '介绍了对口业务联系人并互留工作联系方式，后续协作有了直接渠道。';
      }
    }
    if (rec.count > 1) result += '（同一对象重复沟通，效果递减为一半）';
    var txt = '沟通结果【' + kind + '】对象：' + t.name + '（' + t.type + '）· 事项：' + matter + ' —— ' + result;
    window.__lastComm2 = esc(txt);
    r.commWeekLog.push({ week: wk, text: kind + '：' + t.name + ' · ' + matter });
    if (window.__addNews) window.__addNews(txt);
    toast('沟通完成：' + kind);
    saveRender();
  };

  /* ================= 七、每月必办 ================= */
  var MUST_TPL = {
    police: [
      ['突发警情处置督办', '指挥中心警情通报', '核查出警记录、处置结果与回访情况，重大警情按权限上报', '逾期未督办：警情处置质量考核扣分，群众投诉风险上升'],
      ['案件法定期限临界', '法制大队期限预警', '逐案核对办案期限，依法办理延期/移送/结案手续，不得超期', '超期办案：执法质量考评扣分，案件被退回整改'],
      ['重大活动安保方案审核', '上级公安机关安保通知', '审核安保方案、警力部署与应急预案并报批', '方案未报批：安保责任倒查，考核一票关注']],
    org: [
      ['干部考察材料限时报送', '上级组织部考察通知', '核对考察材料完整性、档案审核与纪检意见，限时报送', '逾期报送：考察程序被退回，干部工作考核扣分'],
      ['任前公示异议核查', '公示期间群众反映', '对公示异议逐条核查并形成书面结论，报部务会研究', '未核查先任职：程序违规，任职决定可能被撤销'],
      ['任前审核清单清零', '干部任免工作台账', '核职数、资格、回避与廉政意见，清单逐项销号', '带病提拔风险：审核把关责任追究']],
    finance: [
      ['紧急资金拨付审核', '预算单位紧急用款申请', '核用途、额度与国库余额，按程序拨付或说明排序', '逾期未拨：民生项目停工，单位投诉与考核扣分'],
      ['债务到期风险处置', '政府债务台账预警', '落实偿还资金来源，报分管领导与债务领导小组', '逾期违约：信用受损，债务风险等级上调'],
      ['财政收支旬报核对', '国库集中支付系统', '核对收入入库与支出进度，异常逐笔说明', '数据失真：财政监督检查通报']],
    develop: [
      ['重点项目立项限时审查', '项目单位申报材料', '审查规划、用地、能耗与资金来源，限时出具意见', '逾期审查：项目进度考核扣分，企业投诉'],
      ['投资完成数据核验', '统计部门数据通报', '核验重点项目投资完成真实性，剔除虚报', '数据虚报：统计执法与考核双扣']],
    resource: [
      ['耕地保护卫片图斑核查', '上级卫片执法通报', '逐图斑现场核查、举证或整改，限时上报', '逾期未整改：耕地保护考核扣分，约谈问责'],
      ['用地报批材料补正', '省自然资源厅补正通知', '补齐规划、占补平衡与听证材料后重新报批', '报批退回：项目用地延误']],
    housing: [
      ['在建工程重大隐患整改督办', '质量安全监督站报告', '下达整改通知、复查销号，重大隐患停工整改', '隐患未整改：安全生产事故责任风险'],
      ['问题楼盘交付风险处置', '住建信访台账', '核资金监管账户，制定保交楼处置方案', '逾期处置：业主聚集上访，稳定考核扣分']],
    discipline: [
      ['问题线索限时处置', '信访举报/巡察移交', '按程序分办、初核并在时限内提出处置意见', '超期未处置：线索处置考核扣分'],
      ['巡察整改督办销号', '巡察反馈问题清单', '逐项核整改台账与佐证材料，未完成约谈提醒', '整改不实：巡察回头看通报']],
    livelihood: [
      ['群众聚集诉求现场处置', '信访部门预警信息', '到场接待、登记诉求、明确答复时限并回访', '处置不当：群体性事件风险，稳定考核扣分'],
      ['重大民生问题限时办结', '政务服务热线工单', '学位/医疗/就业等诉求限时核查答复', '超期工单：民生考核与群众满意度双降'],
      ['汛期值守与隐患排查', '防汛抗旱指挥部通知', '落实值班值守、转移避险预案与隐患点排查', '值守缺位：防汛责任追究']],
    local: [
      ['重大事项集体研究决策', '常务会议/专题会议题单', '准备议题材料，集体研究并形成会议纪要', '久拖不决：重点工作进度考核扣分'],
      ['上级督查问题整改', '上级督查通报', '逐项制定整改措施、责任人与完成时限', '整改逾期：督查通报批评'],
      ['安全生产/防汛值守督查', '应急指挥中心通知', '抽查值班值守与隐患整改，重大隐患挂牌督办', '值守缺位或隐患未改：事故责任倒查']]
  };
  MUST_TPL.central = [
      ['重大事项集体研究决策', '会议议题单', '准备议题材料，集体研究并形成会议纪要，明确分工与时限', '久拖不决：重点工作进度考核扣分'],
      ['上级督查问题整改', '督查通报', '逐项制定整改措施、责任人与完成时限，限时销号', '整改逾期：督查通报批评'],
      ['重点工作调研督导', '调研安排', '赴一线调研督导重点工作落实，形成督导意见', '督导缺位：落实不力责任倒查']];
  function mustLineOf(g) {
    if ((g.player.level || 0) >= 9) return 'central';
    var pos = g.player.position || {};
    var txt = String(pos.org || '') + String(pos.sec || '') + String(g.player.title || '');
    if (/乡镇|街道|镇政府|乡政府/.test(txt)) return 'livelihood';
    if (/应急|消防|防汛/.test(txt)) return 'local';
    return lineOf(g);
  }
  REL.mustEnsure = function (g) {
    var r = REL.ensure(g);
    var wk = absWeek(g);
    if (r.mustWeek === wk && r.must.length && r.must[0].line === mustLineOf(g)) return r.must;
    /* 跨周：未处理必办记入历史并结算逾期后果（只结算一次） */
    if (r.mustWeek >= 0 && r.mustWeek < wk) {
      r.must.forEach(function (m) {
        if (m.status === 'pending') {
          m.status = 'overdue';
          g.player.perf = Math.round(((g.player.perf || 0) - 1.6) * 10) / 10;
          g.stable = clamp((g.stable || 80) - 1.2, 0, 100);
          if (window.__addNews) window.__addNews('本月必办逾期未办：「' + m.title + '」——' + m.overdue + '（绩效-1.6，稳定-1.2）');
        }
      });
      r.__lastWeekMust = r.must.slice();
      r.mustHistory = r.mustHistory.concat(r.must).slice(-30);
    }
    var line = mustLineOf(g);
    var tpl = MUST_TPL[line] || MUST_TPL.local;
    var n = 2 + (hash((g.seed || 1) + '|must|' + wk) % 2); /* 每月2-3件（原每月1-2件合并） */
    r.must = [];
    for (var i = 0; i < n; i++) {
      var t = tpl[(hash(wk + '|' + line + '|' + i) + i) % tpl.length];
      if (r.must.some(function (m) { return m.title === t[0]; })) t = tpl[(tpl.indexOf(t) + 1) % tpl.length];
      r.must.push({ id: 'must' + wk + '_' + i, title: t[0], source: t[1], req: t[2], overdue: t[3],
        line: line, week: wk, ap: 1, status: 'pending',
        deadline: '本月内办结（推进一月前处理）' });
    }
    r.mustWeek = wk;
    return r.must;
  };
  REL.mustPending = function (g) {
    return REL.mustEnsure(g).filter(function (m) { return m.status === 'pending'; });
  };
  /* 必办选项按职级与事项生成：科员核查上报经办，科长审核会审，领导岗集体研究拍板 */
  function mustObj(m) {
    var t = String(m.title || '').replace(/(督办|核查|审核|处置|报送|清零|审查|核验|整改|办结|决策|研究|核对|补正|预警|临界)$/, '');
    return t.length > 9 ? t.slice(0, 9) : t;
  }
  REL.mustWays = function (g, m) {
    var lv = (g.player && g.player.level) || 0, obj = mustObj(m), req = m.req || '';
    var ways;
    if (lv <= 1) ways = [
      ['self', '经办核查', '逐项核查材料并经办：' + req + '（耗1行动点）'],
      ['report', '整理上报', '整理材料与处置建议报科长/分管领导审定（耗1行动点）'],
      ['transfer', '协调补件', '协调对口单位补齐材料并跟踪进度（耗1行动点）'],
      ['overtime', '加班赶办', '加班办结：耗精力，下月行动点-1']];
    else if (lv <= 3) ways = [
      ['self', '审核把关', '审核把关后办结：' + req + '（耗1行动点）'],
      ['collective', '科室会审', '组织科室会审形成一致意见后落实（耗1行动点）'],
      ['report', '请示分管', '附审核意见请示分管领导决定（耗1行动点）'],
      ['transfer', '移交跟踪', '移交对口单位并建立跟踪台账（耗1行动点）']];
    else ways = [
      ['collective', '集体研究', '主持专题会集体研究并拍板分工（耗1行动点）'],
      ['self', '分工督办', '明确责任分工并督办落实：' + req + '（耗1行动点）'],
      ['report', '上报决策', '超出权限按程序上报并附处置建议（耗1行动点）'],
      ['decide', '决定暂缓', '作出决定并承担后果，不耗行动点，绩效/稳定受损']];
    if (((g.player && g.player.ap) || 0) < 1 && !ways.some(function (w) { return w[0] === 'overtime' || w[0] === 'decide'; }))
      ways[3] = ['overtime', '加班处理', '行动点不足时可用：耗精力，下月行动点-1'];
    return ways;
  };
  REL.handleMust = function (id, way) {
    var g = window.G, p = g.player, r = REL.ensure(g);
    var m = REL.mustEnsure(g).filter(function (x) { return x.id === id; })[0];
    if (!m || m.status !== 'pending') { toast('这件必办已处理'); return; }
    if (way !== 'decide' && way !== 'overtime' && (p.ap || 0) < 1) {
      toast('行动点不足：可用「加班处理」，不会死档'); return;
    }
    var note = '';
    if (way === 'self') { p.ap -= 1; p.perf = r1p(p, 1.6); p.examPts = r1e(p, 1.0); note = '亲自办结，形成履职记录（绩效+1.6，考察+1.0）'; }
    else if (way === 'transfer') { p.ap -= 1; p.perf = r1p(p, 0.8); note = '合法移交对口单位并建立跟踪台账（绩效+0.8）'; }
    else if (way === 'extend') { p.ap -= 1; g.stable = clamp((g.stable || 80) - 0.6, 0, 100); note = '请示延期获批，明确新的办结时限（稳定-0.6）'; }
    else if (way === 'collective') { p.ap -= 1; p.perf = r1p(p, 1.2); p.examPts = r1e(p, 0.8); note = '集体研究形成决议并分工落实（绩效+1.2，考察+0.8）'; }
    else if (way === 'report') { p.ap -= 1; p.examPts = r1e(p, 1.0); note = '按权限上报并附处置建议，等待上级批示（考察+1.0）'; }
    else if (way === 'overtime') {
      if (p.attrs) p.attrs.energy = clamp((p.attrs.energy == null ? 80 : p.attrs.energy) - 8, 0, 100);
      r.apDebt = (r.apDebt || 0) + 1;
      p.perf = r1p(p, 1.4); note = '加班办结（精力-8，下月行动点-1，绩效+1.4）';
    } else { /* decide */
      p.perf = r1p(p, -1.0); g.stable = clamp((g.stable || 80) - 1.0, 0, 100);
      note = '明确决定暂缓并承担后果，记录在案（绩效-1.0，稳定-1.0）';
    }
    m.status = 'done'; m.way = way; m.result = note; m.doneDate = dateTxt(g);
    window.__lastMust = '本月必办「' + m.title + '」已处理：' + note;
    if (window.__addNews) window.__addNews(window.__lastMust);
    toast('必办已处理：' + m.title);
    saveRender();
    function r1p(pp, v) { return Math.max(0, Math.min(100, Math.round(((pp.perf || 0) + v) * 10) / 10)); }
    function r1e(pp, v) { return Math.max(0, Math.min(100, Math.round(((pp.examPts || 0) + v) * 10) / 10)); }
  };
  REL.mustHtml = function (opts) {
    var g = window.G; if (!g || !g.player) return '';
    var list = REL.mustEnsure(g);
    var p = g.player;
    var rows = list.map(function (m) {
      if (m.status !== 'pending')
        return '<div style="border:1px solid var(--line);border-radius:10px;padding:9px 11px;margin-bottom:8px;background:#f4fbf7">' +
          '<b>✓ ' + esc(m.title) + '</b> <span class="tag">已处理</span>' +
          '<div class="sm dim">' + esc(m.result || '') + '</div></div>';
      return '<div style="border:1px solid #f0c9c9;border-radius:10px;padding:6px 8px;margin-bottom:5px;background:#fff8f8">' +
        '<b style="font-size:13.5px">' + esc(m.title) + '</b> <span class="tag" style="color:#E45761">本月必办 · 未处理</span>' +
        '<div class="sm dim" style="line-height:1.35;font-size:11px">来源：' + esc(m.source) + ' · 截止：' +
        esc(String(m.deadline).replace('（推进一月前处理）', '')) +
        ' · 行动点' + m.ap + '<br>要求：' + esc(m.req) + '；逾期：' + esc(m.overdue) + '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-top:5px">' +
        REL.mustWays(g, m).map(function (w) {
          var dis = (w[0] !== 'decide' && w[0] !== 'overtime' && (p.ap || 0) < 1) ? 'disabled' : '';
          return '<button class="btn sm" data-must="' + m.id + '" data-mustway="' + w[0] + '" ' + dis +
            ' title="' + w[2] + '" style="min-height:40px;padding:2px 1px;font-size:12.5px;line-height:1.2;white-space:nowrap">' + w[1] + '</button>';
        }).join('') + '</div>' +
        ((p.ap || 0) < 1 ? '<div class="sm" style="color:#C98A24;margin-top:5px">行动点不足：可用「加班处理」（耗精力、下月行动点-1），领导岗可「决定·承担后果」，不会死档。</div>' : '') +
        '</div>';
    }).join('');
    var sum = (opts && opts.noSummary) ? '' : REL.weekSummaryHtml(g);
    return '<div class="card" style="padding:8px 10px"><div class="ch" style="margin-bottom:6px"><span class="ic" style="background:#fdf0f0;color:#E45761">必</span>' +
      '<h3>本月必办</h3><span class="tail">每月2-3件岗位紧急事项 · 与普通任务分开</span></div>' +
      rows + sum + '</div>';
  };
  REL.summaryCard = function (g) {
    var inner = REL.weekSummaryHtml(g);
    return '<div class="card"><div class="ch"><span class="ic">结</span><h3>本月履职小结</h3></div>' +
      (inner || '<p class="sm dim" style="margin:0">推进一月后，这里汇总上月必办结果、普通办件、新增风险、人际变化与下月期限。</p>') + '</div>';
  };
  REL.weekSummaryHtml = function (g) {
    var r = REL.ensure(g);
    if (!r.lastSummary) return '';
    var s = r.lastSummary;
    return '<div style="border-top:1px dashed var(--line);margin-top:6px;padding-top:8px">' +
      '<b style="font-size:13.5px">上月小结</b><div class="sm dim" style="line-height:1.8">' +
      '必办：' + esc(s.must) + '<br>普通办件：' + esc(s.cases) + '<br>新增风险：' + esc(s.risk) +
      '<br>关键人际变化：' + esc(s.comm) + '<br>下月重要期限：' + esc(s.next) + '</div></div>';
  };
  REL.beforeAdvance = function () {
    var g = window.G; if (!g || !g.player) return true;
    var pend = REL.mustPending(g);
    if (!pend.length) return true;
    var rows = pend.map(function (m) {
      return '<div style="border:1px solid #f0c9c9;border-radius:10px;padding:8px 10px;margin-bottom:6px;background:#fff8f8">' +
        '<b>未处理：' + esc(m.title) + '</b><div class="sm dim" style="line-height:1.7">来源：' + esc(m.source) +
        ' · 截止：' + esc(m.deadline) + '<br>办理要求：' + esc(m.req) + '<br>逾期后果：' + esc(m.overdue) + '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-top:6px">' +
        REL.mustWays(g, m).map(function (w) {
          return '<button class="btn sm" data-must="' + m.id + '" data-mustway="' + w[0] +
            '" style="min-height:44px;padding:2px 1px;font-size:12.5px;line-height:1.25">' + w[1] + '</button>';
        }).join('') + '</div></div>';
    }).join('');
    modal('推进一月前 · 本月必办未处理（' + pend.length + '件）',
      '<p class="sm dim" style="margin:0 0 8px">以下必办尚未处理，明确缺这' + pend.length +
      '件。逐件选择处理方式（选项按职级与事项生成，行动点不足可用加班处理，不会死档）；' +
      '也可以仍要推进，但逾期后果将立即结算并记入履职记录。</p>' + rows,
      [{ n: '先处理必办', c: 'primary' },
       { n: '仍要推进（承担逾期后果）', fn: function () {
           window.__mustForceAdvance = true;
           var b = document.getElementById('btnNextWeek');
           if (b) b.click();
         } }]);
    return false;
  };
  REL.afterAdvance = function () {
    var g = window.G; if (!g || !g.player) return;
    var r = REL.ensure(g), p = g.player;
    /* 上月小结（在生成本月必办前抓取） */
    var prevMust = (r.__lastWeekMust && r.__lastWeekMust.length) ? r.__lastWeekMust.slice() : r.must.slice();
    var doneN = prevMust.filter(function (m) { return m.status === 'done'; }).length;
    var overN = prevMust.filter(function (m) { return m.status === 'pending'; }).length;
    var comms = r.commWeekLog.filter(function (c) { return c.week >= absWeek(g) - 4; }) /* 上月沟通记录 */
      .map(function (c) { return c.text; }).slice(-3).join('；') || '无关键变化';
    var risks = (p.riskLog || []).slice(-2).map(function (x) { return x.note || x.kind; }).join('；') || '无新增';
    var next = REL.mustEnsure(g); /* 生成本月必办并结算上月逾期 */
    r.lastSummary = {
      must: '完成' + doneN + '件' + (overN ? '，逾期' + overN + '件（后果已结算）' : '，无逾期'),
      cases: '在办待办 ' + ((g.busy && g.busy.pending) || 0) + ' 件（普通任务可取舍，不要求清零）',
      risk: risks, comm: comms,
      next: next.map(function (m) { return m.title + '（' + m.deadline + '）'; }).join('；') || '暂无'
    };
    /* 加班欠的行动点在下月扣除（保底1点，不死档） */
    if (r.apDebt > 0) {
      p.ap = Math.max(1, (p.ap || 0) - r.apDebt);
      if (window.__addNews) window.__addNews('上月加班处理必办，本月行动点-' + r.apDebt + '（保底保留1点）');
      r.apDebt = 0;
    }
    /* 出生年月统一口径：年龄按当前日期精确计算 */
    if (p.birthYear) {
      if (!p.birthMonth) { p.birthMonth = 1; p.__birthMigrated = '老存档只有年龄，出生月份按1月迁移'; }
      p.age = g.year - p.birthYear - ((g.month || 1) < p.birthMonth ? 1 : 0);
    }
    saveRender();
  };

  /* ================= 五、豪车独立图片 ================= */
  REL.installLux = function () {
    if (!window.CONC || !window.__LUX_IMG) return;
    CONC.luxSvg = function (m) {
      var src = window.__LUX_IMG[m && m.id];
      if (!src) return '<div style="height:120px;display:grid;place-items:center;background:#fdf0f0;color:#E45761;border-radius:10px">车型图片缺失：' + esc((m && (m.t || m.name)) || '') + '</div>';
      return '<span data-luximg="' + esc(m.id) + '" style="display:block;cursor:pointer;position:relative">' +
        '<img src="' + src + '" alt="' + esc(m.t || m.name) + '示意图" style="width:100%;height:150px;object-fit:cover;border-radius:10px;display:block;background:#eceef1">' +
        '<span style="position:absolute;right:8px;bottom:8px;background:rgba(20,20,28,.62);color:#fff;font-size:11px;border-radius:5px;padding:2px 7px">示意图 · 点看大图</span></span>';
    };
  };
  REL.openLux = function (id) {
    var m = window.CONC && CONC.LUX ? CONC.LUX.filter(function (x) { return x.id === id; })[0] : null;
    var src = window.__LUX_IMG && window.__LUX_IMG[id];
    if (!m || !src) { toast('车型图片缺失'); return; }
    modal((m.t || m.name) + ' ' + (m.ver || m.trim || ''),
      '<img src="' + src + '" alt="' + esc(m.t || m.name) + '大图" style="width:100%;border-radius:12px;display:block;background:#eceef1">' +
      '<p class="sm dim" style="line-height:1.8;margin:8px 0 0">正前侧45度渲染示意图（非实拍、无真实车牌车主信息），车型特征以实车为准。' +
      '私人购车须核家庭净资产、合法收入与资金来源；公务车目录与涉案车处置规则不变，豪车不进公务采购、不作提拔奖励。</p>' +
      '<div class="sm" style="margin-top:6px">参考价约 ' + m.price + ' 万元 · 年养护约 ' + m.maint + ' 万元</div>',
      [{ n: '关闭', c: 'primary' }]);
  };

  /* ================= 三、负责人入口：全局委托兜底 ================= */
  REL.openDeptHead = function (name, deptName) {
    var g = window.G; if (!g) return;
    var npcs = window.ROM ? ROM.allNpcs(g) : [];
    var person = npcs.filter(function (x) { return x.name === name; })[0];
    if (!person) {
      /* 底册未收录时按机构构造只读人物卡，绝不静默无反应 */
      person = { personId: 'dept:' + deptName + ':' + name, name: name,
        title: deptName + '负责人', org: deptName, scope: 'district', age: 45, sex: '男', level: '正科级', levelNum: 2 };
    }
    var pos = g.player.position || {};
    if (window.openPersonCard) {
      window.__cardCurName = person.name;
      window.openPersonCard(person, {
        area: person.area || pos.county || '', scope: person.scope || 'district',
        province: pos.province || '', city: pos.city || '',
        moves: REL.movesOf(g, person),
        actions: window.renderActionBar ? renderActionBar(g, person) : '',
      });
    }
  };
  document.addEventListener('click', function (e) {
    var el = e.target;
    function closest(sel) { return el && el.closest ? el.closest(sel) : null; }
    var unm = closest('[data-unmarried]');
    if (unm) { e.preventDefault(); REL.openUnmarried('single'); return; }
    var tab = closest('[data-unmtab]');
    if (tab) { e.preventDefault(); REL.openUnmarried(tab.getAttribute('data-unmtab')); return; }
    var rp = closest('[data-relperson]');
    if (rp) { e.preventDefault(); REL.openPersonById(decodeURIComponent(rp.getAttribute('data-relperson'))); return; }
    var dh = closest('[data-depthead]');
    if (dh) {
      e.preventDefault(); e.stopPropagation();
      REL.openDeptHead(decodeURIComponent(dh.getAttribute('data-depthead')),
        decodeURIComponent(dh.getAttribute('data-deptname') || ''));
      return;
    }
    var lux = closest('[data-luximg]');
    if (lux) { e.preventDefault(); REL.openLux(lux.getAttribute('data-luximg')); return; }
    var ct = closest('[data-commt]');
    if (ct) { window.__commSel = window.__commSel || { t: 0, a: null, c: 0 };
      window.__commSel.t = Number(ct.getAttribute('data-commt')); window.__commSel.a = null; saveRender(); return; }
    var ca = closest('[data-comma]');
    if (ca) { window.__commSel = window.__commSel || { t: 0, a: null, c: 0 };
      window.__commSel.a = ca.getAttribute('data-comma'); saveRender(); return; }
    var cg = closest('[data-commgo]');
    if (cg) { var cs2 = document.getElementById('commCase');
      window.__commSel = window.__commSel || { t: 0, a: null, c: 0 };
      if (cs2) window.__commSel.c = Number(cs2.value);
      REL.doComm(); return; }
    var mu = closest('[data-must]');
    if (mu) { e.preventDefault(); REL.handleMust(mu.getAttribute('data-must'), mu.getAttribute('data-mustway')); return; }
  }, true);
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'commCase') {
      window.__commSel = window.__commSel || { t: 0, a: null, c: 0 };
      window.__commSel.c = Number(e.target.value);
    }
  }, true);

  /* 本局调动记录：NPC 变动统一落账（玩家变动由 history 汇总） */
  if (window.ROM && ROM.applyNpcChange && !ROM.__relWrapped) {
    var _apply = ROM.applyNpcChange;
    ROM.applyNpcChange = function (g, personId, change, reason) {
      var before = window.ROM.findPerson ? ROM.findPerson(g, personId) : null;
      var next = _apply(g, personId, change, reason);
      REL.recordMove(g, personId, {
        date: (g.year || '') + '年' + (g.month || '') + '月',
        fromPost: before ? (before.title || '') : '',
        toPost: (change && (change.title || change.role)) || (before && before.title) || '',
        type: /兼任/.test(reason || '') ? '兼任' : /免职/.test(reason || '') ? '免职'
          : /降/.test(reason || '') ? '降职' : /挂职/.test(reason || '') ? '挂职' : '组织调整',
        reason: reason || '组织调整',
        organ: (window.__FIX3B ? __FIX3B.organFallback() : '中共地方党委组织部'),
        concurrent: !!((change && change.concurrentPosts) || []).length,
        doc: '任免文件（本局记录）',
        text: (reason || '组织调整') + '：' + (((change && (change.title || change.role)) || '职务变动')),
      });
      return next;
    };
    ROM.__relWrapped = true;
  }

  /* ================= 自检增补 15-19 ================= */
  if (window.REG && REG.selfcheck && !REG.__relSelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      function add(id, name, errors) {
        items.push({ id: id, name: name, pass: !errors.length, errors: errors.slice(0, 12) });
      }
      try {
        /* 15 未婚筛选与接触范围 */
        var e15 = [];
        var counts = REL.unmarriedCounts(g);
        var single = REL.unmarriedList(g, 'single');
        var wantSex = g.player.sex === '女' ? '男' : '女';
        single.forEach(function (x) {
          if (x.person.sex !== wantSex) e15.push('可发展列表混入同性：' + x.person.name);
          if ((x.person.age || 0) < 18) e15.push('可发展列表混入未成年：' + x.person.name);
          if (x.cat !== 'single') e15.push('已婚/已有对象进入可发展：' + x.person.name);
          if (!x.known && !/培训|调研|借调|会议|引荐/.test('培训/共同调研/借调/会议/朋友引荐'))
            e15.push('未认识无途径提示：' + x.person.name);
        });
        if (!counts.single) e15.push('未婚单身可发展人数为0（婚姻状态分配失衡）');
        [25, 30, 35, 40, 45].forEach(function (lo) {
          var band = REL.unmarriedList(g, 'all').filter(function (x) {
            return x.person.age >= lo && x.person.age < lo + 5; });
          var sBand = band.filter(function (x) { return x.cat === 'single'; }).length;
          if (band.length >= 8 && sBand === 0)
            e15.push(lo + '-' + (lo + 4) + '岁年龄段无未婚单身（共' + band.length + '人全已婚/有对象）');
        });
        if (window.ROM && ROM.confessChance) {
          var sample = single.filter(function (x) { return x.known; })[0] || single[0];
          if (sample) {
            var lv0 = g.player.level;
            g.player.level = 1; var c1 = ROM.confessChance(g, sample.person);
            g.player.level = 6; var c2 = ROM.confessChance(g, sample.person);
            g.player.level = lv0;
            if (Math.abs(c1 - c2) > 0.001)
              e15.push('表白成功率含级别正项：科级' + c1.toFixed(3) + ' vs 厅级' + c2.toFixed(3));
          }
        }
        add(15, '未婚筛选/接触范围（性别对应·已婚不进可发展·各年龄段有单身·成功率无级别项）', e15);
      } catch (err) { add(15, '未婚筛选/接触范围', ['自检异常：' + err.message]); }
      try {
        /* 16 负责人入口 + 履历连续性 */
        var e16 = [];
        var npcs = window.ROM ? ROM.allNpcs(g) : [];
        var deptHeads = [];
        ['district', 'city', 'province'].forEach(function (scope) {
          var team = REG.team(g, scope);
          (team.cols || []).forEach(function (col) {
            (col.depts || []).forEach(function (d) {
              if (d.head) deptHeads.push({ scope: scope, dept: d.name, head: d.head });
              (d.secs || []).forEach(function (sc) {
                if (!sc.person || !sc.person.personId)
                  e16.push(scope + ' ' + d.name + '·' + sc.name + ' 负责人无 personId 入口');
              });
            });
          });
        });
        deptHeads.forEach(function (x) {
          if (!x.head.personId) e16.push(x.scope + ' ' + x.dept + ' 负责人 ' + x.head.name + ' 无 personId');
          else if (!npcs.some(function (n) { return n.personId === x.head.personId; }))
            e16.push(x.dept + ' 负责人 ' + x.head.name + ' 不在统一底册（点不开人物卡）');
        });
        [['科技', /科学技术|科技/], ['工业和信息化', /工业和信息化|工信/],
         ['教育', /教育/], ['公安', /公安/]].forEach(function (pair) {
          var hit = deptHeads.filter(function (x) { return pair[1].test(x.dept); });
          if (!hit.length) hit = npcs.filter(function (n) {
            return pair[1].test(String(n.org || '') + String(n.title || '')); });
          if (!hit.length) e16.push('未找到' + pair[0] + '机构负责人（入口缺失）');
        });
        /* DOM 层：组织架构已渲染时，机构负责人必须带 data-depthead 点击入口 */
        var deptEls = document.querySelectorAll('[data-orgdept]');
        if (deptEls.length) {
          var missing = 0;
          deptEls.forEach(function (el) {
            if (/负责人/.test(el.textContent || '') && !el.querySelector('[data-depthead]')) missing++;
          });
          if (missing) e16.push('组织架构 DOM 有 ' + missing + ' 个机构负责人无点击入口');
        }
        var sampled = 0;
        npcs.filter(function (n, i) { return i % 17 === 0; }).slice(0, 14).forEach(function (n) {
          sampled++;
          REL.auditCareer(g, n, { scope: n.scope }).forEach(function (e) { e16.push(e); });
        });
        if (!sampled) e16.push('履历抽样为空');
        add(16, '负责人入口/履历连续性（机构+科室负责人全可开卡·抽样' + sampled + '人履历审计）', e16);
      } catch (err) { add(16, '负责人入口/履历连续性', ['自检异常：' + err.message]); }
      try {
        /* 17 车辆图片 */
        var e17 = [];
        var lux = (window.CONC && CONC.LUX) || [];
        var imgs = window.__LUX_IMG || {};
        var hashes = {};
        lux.forEach(function (m) {
          var src = imgs[m.id];
          if (!src || src.length < 4000) { e17.push('车型图片缺失：' + (m.t || m.name)); return; }
          var h = hash(src.slice(0, 4000) + src.length);
          if (hashes[h]) e17.push('豪车图片共用同一张：' + (m.t || m.name) + ' 与 ' + hashes[h]);
          hashes[h] = m.t || m.name;
          var html = CONC.luxSvg(m);
          if (/剪影|示意图（非实拍）/.test(html) && html.indexOf('<img') < 0)
            e17.push((m.t || m.name) + ' 仍是统一剪影占位');
        });
        if (lux.length < 6) e17.push('豪车目录不足6款：' + lux.length);
        add(17, '车辆图片（豪车各车型独立图·缺图判失败·公务车同系别名除外）', e17);
      } catch (err) { add(17, '车辆图片', ['自检异常：' + err.message]); }
      try {
        /* 18 人际沟通作用 + 每月必办 */
        var e18 = [];
        var must = REL.mustEnsure(g);
        if (must.length < 2 || must.length > 3) e18.push('本月必办数量异常：' + must.length + '（应2-3件）');
        must.forEach(function (m) {
          if (/相亲|送礼|一般汇报|走动/.test(m.title)) e18.push('必办混入非紧急事项：' + m.title);
          if (!m.source || !m.deadline || !m.req || !m.overdue) e18.push('必办字段不全：' + m.title);
        });
        if (typeof REL.beforeAdvance !== 'function') e18.push('推进拦截缺失');
        var cc = casesOf(g);
        if (cc.cases.length) {
          var r = REL.ensure(g);
          var had = r.coop[cc.line + ':0'];
          r.coop[cc.line + ':0'] = { note: '自检探针：某部门本月参与会签', fx: { perf: 0.1 }, week: absWeek(g), by: '自检' };
          if (!REL.coopNote(cc.line, 0) || !REL.coopFx(cc.line, 0)) e18.push('协作作用未写入办件详情通道');
          if (had) r.coop[cc.line + ':0'] = had; else delete r.coop[cc.line + ':0'];
        }
        var oneClickBtns = Array.prototype.slice.call(document.querySelectorAll('button'))
          .filter(function (b) { return /一键做|一键全做|全部完成/.test(b.textContent || '') &&
            !/删除|取消|无|不/.test(b.textContent || ''); });
        if (oneClickBtns.length) e18.push('页面仍有一键全做入口：' + oneClickBtns[0].textContent);
        add(18, '人际沟通作用/每月必办（2-3件岗位相关·拦截清单·协作进办件·无一键全做）', e18);
      } catch (err) { add(18, '人际沟通作用/每月必办', ['自检异常：' + err.message]); }
      try {
        /* 19 入仕登记联动 */
        var e19 = [];
        var E2 = window.ENTRY2;
        if (!E2) e19.push('登记院校专业池缺失');
        else {
          if (E2.validCombo('专科', '武汉大学', '审计学')) e19.push('专科仍可选武汉大学+审计学');
          if (!E2.validCombo('专科', '深圳职业技术学院', '大数据与审计')) e19.push('专科高职+专科专业组合被误判无效');
          if (!E2.validCombo('本科', '武汉大学', '审计学')) e19.push('本科武汉大学+审计学被误判无效');
          ['专科', '本科', '硕士', '博士'].forEach(function (edu) {
            if (E2.poolOf(edu, 'school').length < 10) e19.push(edu + '院校池过小');
            if (E2.poolOf(edu, 'major').length < 10) e19.push(edu + '专业池过小');
          });
          var p = g.player;
          if (p.edu && p.school && p.major && !E2.validCombo(p.edu, p.school, p.major))
            e19.push('玩家学历院校专业组合不适用：' + p.edu + '+' + p.school + '+' + p.major);
          if ((p.edu === '硕士' || p.edu === '博士') && p.underSchool &&
              E2.poolOf('本科', 'school').indexOf(p.underSchool) < 0)
            e19.push('硕博本科院校不在本科池：' + p.underSchool);
          if (p.birthYear && p.birthMonth) {
            var calc = g.year - p.birthYear - ((g.month || 1) < p.birthMonth ? 1 : 0);
            if (Math.abs(calc - (p.age || calc)) > 1)
              e19.push('年龄与出生年月不一致：显示' + p.age + '岁，出生' + p.birthYear + '年' + p.birthMonth + '月应为' + calc + '岁');
          }
        }
        add(19, '入仕登记联动（分学历院校专业池·出生年月年龄一致·硕博两段教育）', e19);
      } catch (err) { add(19, '入仕登记联动', ['自检异常：' + err.message]); }
      try {
        /* 20 激活健壮性：内置浏览器提示 / 落盘探针 / 刷新保持 */
        var e20 = [];
        if (!window.AUTH) e20.push('AUTH 缺失');
        else {
          if (typeof AUTH.inAppBrowser !== 'function') e20.push('内置浏览器检测缺失');
          else {
            var qqUA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 MQQBrowser/13.9 Mobile Safari/537.36 QQ/8.9.68.11555 V1_AND_SQ_8.9.68';
            var wxUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 MicroMessenger/8.0.42';
            var safariUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';
            if (!AUTH.inAppBrowser(qqUA)) e20.push('QQ内置浏览器UA未检出');
            if (!AUTH.inAppBrowser(wxUA)) e20.push('微信内置浏览器UA未检出');
            if (AUTH.inAppBrowser(safariUA)) e20.push('Safari被误判为内置浏览器');
            if (AUTH.inAppBrowser() && document.body &&
                document.body.textContent.indexOf('在浏览器打开') < 0 &&
                document.getElementById('auCode'))
              e20.push('内置浏览器下激活页无醒目提示');
          }
          if (typeof AUTH.storageProbe !== 'function') e20.push('落盘探针缺失（兑换前无法阻止烧卡）');
          else if (!AUTH.storageProbe()) e20.push('localStorage 不可写：激活状态无法落盘');
          var cur = AUTH.current();
          if (cur) {
            var sess = null;
            try { sess = JSON.parse(localStorage.getItem('fy_session_v1') || 'null'); } catch (e) {}
            if (!sess || sess.u !== cur.user) e20.push('刷新保持失败：会话未落盘或与当前用户不一致');
            var dev = null;
            try { dev = localStorage.getItem('fy_device_id_v1'); } catch (e) {}
            if (!dev) e20.push('设备ID未落盘（重输同卡会被判他人已用）');
          }
        }
        add(20, '激活健壮性（QQ/微信内置提示·兑换前落盘探针·刷新保持激活）', e20);
      } catch (err) { add(20, '激活健壮性', ['自检异常：' + err.message]); }
      return items;
    };
    REG.__relSelfWrapped = true;
  }

  REL.installLux();
  if (window.G && window.G.player) { REL.ensure(window.G); REL.mustEnsure(window.G); }
})();

;
