/* ============================================================
   仕途 · 任务 / 提拔 / 人情 / 风险
   ============================================================ */
window.TASK = {};
window.FAVOR = {};
window.RISK = {};

const _c = (v, a, b) => Math.max(a, Math.min(b, v));
const _p = a => a[Math.floor(Math.random() * a.length)];
const _i = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const _money = v => '¥' + Math.round(Math.abs(v)).toLocaleString('zh-CN');

/* ---------------- 任务模板 ---------------- */
/* 每个职级一组任务，完成才能满足「晋升条件」 */
TASK.TEMPLATES = {
  0: [ /* 科员 */
    { k: 'doc',    n: '办理 N 件公文',          need: 12, unit: '件', ap: 1, reward: { exam: 6, perf: 3 }, desc: '按时限办结公文，不许压件' },
    { k: 'meet',   n: '做好 N 场会议服务',      need: 6,  unit: '场', ap: 1, reward: { exam: 5, perf: 4 }, desc: '会务、记录、纪要' },
    { k: 'visit',  n: '陪同领导调研 N 次',      need: 4,  unit: '次', ap: 1, reward: { exam: 7, perf: 2 }, desc: '写调研报告，领导记住你' },
    { k: 'report', n: '上报 N 篇信息稿',        need: 5,  unit: '篇', ap: 1, reward: { exam: 8 }, desc: '被采用才算数' },
    { k: '窗口',   n: '窗口坐班 N 天',          need: 8,  unit: '天', ap: 1, reward: { exam: 6, liv: 2 }, desc: '直接面对群众，办事实打实' },
    { k: '档案',   n: '整理 N 卷档案',          need: 10, unit: '卷', ap: 1, reward: { exam: 5, integ: 1 }, desc: '迎检前必须归位' },
    { k: '接访',   n: '接访 N 人次',            need: 6,  unit: '人次', ap: 1, reward: { exam: 6, stab: 2 }, desc: '听群众把话说完' },
    { k: '跑腿',   n: '为科室跑办 N 次手续',    need: 6,  unit: '次', ap: 1, reward: { exam: 4, rep: 1 }, desc: '领导省心就是你的成绩' },
  ],
  1: [ /* 副科 */
    { k: 'doc',    n: '办结 N 件急件',          need: 18, unit: '件', ap: 1, reward: { exam: 7, perf: 4 } },
    { k: 'project',n: '推进 N 个项目',          need: 3,  unit: '个', ap: 2, reward: { exam: 10, perf: 6 } },
    { k: 'petition',n: '化解 N 起信访积案',     need: 4,  unit: '起', ap: 2, reward: { exam: 9, stab: 5 } },
    { k: 'train',  n: '参加 N 次党校培训',      need: 2,  unit: '次', ap: 1, reward: { exam: 8, rep: 3 } },
    { k: '检查',   n: '带队 N 次执法检查',      need: 5,  unit: '次', ap: 1, reward: { exam: 7, stab: 3 }, desc: '现场发现问题，别走过场' },
    { k: '材料',   n: '起草 N 份汇报材料',      need: 4,  unit: '份', ap: 1, reward: { exam: 8, rep: 2 }, desc: '领导讲话稿、专题汇报' },
    { k: '协调',   n: '协调 N 件跨部门事项',    need: 3,  unit: '件', ap: 2, reward: { exam: 8, perf: 3 }, desc: '跑断腿的事，别人不愿接' },
  ],
  2: [ /* 正科 */
    { k: 'project',n: '落地 N 个招商项目',      need: 4,  unit: '个', ap: 2, reward: { exam: 12, perf: 8, gdp: 3 } },
    { k: 'petition',n: '化解 N 起群体性事件',   need: 3,  unit: '起', ap: 2, reward: { exam: 11, stab: 6 } },
    { k: 'party',  n: '组织 N 场党建活动',      need: 5,  unit: '场', ap: 1, reward: { exam: 8, rep: 4 } },
    { k: 'audit',  n: '通过 N 次审计检查',      need: 2,  unit: '次', ap: 2, reward: { exam: 10, integ: 3 } },
    { k: '整治',   n: '完成 N 项专项整治',      need: 3,  unit: '项', ap: 2, reward: { exam: 10, stab: 4 }, desc: '环保、安监、食药哪一项都能查' },
    { k: '宣讲',   n: '开展 N 场政策宣讲',      need: 4,  unit: '场', ap: 1, reward: { exam: 7, liv: 3 }, desc: '把政策讲到群众心坎上' },
    { k: '招商',   n: '洽谈 N 家意向企业',      need: 4,  unit: '家', ap: 2, reward: { exam: 11, gdp: 4 }, desc: '先把项目谈下来再说落地' },
  ],
  3: [ /* 副处 */
    { k: 'project',n: '牵头 N 个重点项目',      need: 5,  unit: '个', ap: 2, reward: { exam: 14, perf: 9, gdp: 4 } },
    { k: 'storm',  n: '处置 N 次突发事件',      need: 3,  unit: '次', ap: 2, reward: { exam: 15, stab: 8 } },
    { k: 'reform', n: '推动 N 项改革举措',      need: 3,  unit: '项', ap: 2, reward: { exam: 13, perf: 6 } },
    { k: '督查',   n: '带队 N 次专项督查',      need: 4,  unit: '次', ap: 2, reward: { exam: 12, rep: 4 }, desc: '查出问题比掩盖问题有用' },
    { k: '调研',   n: '完成 N 个专题调研',      need: 3,  unit: '个', ap: 2, reward: { exam: 13, rep: 5 }, desc: '一份好报告能定一项政策' },
    { k: '安置',   n: '安置 N 户搬迁群众',      need: 4,  unit: '户', ap: 2, reward: { exam: 12, liv: 6 }, desc: '拆迁过渡户，最难的是人心' },
  ],
  4: [ /* 正处 */
    { k: 'gdp',    n: '辖区 GDP 增长 3 个百分点', need: 3, unit: '%', ap: 2, reward: { exam: 18, perf: 12, gdp: 6 } },
    { k: 'stable', n: '稳定度提升 8 个点',      need: 8,  unit: '点', ap: 2, reward: { exam: 16, stab: 8 } },
    { k: 'people', n: '民生满意度提升 6 个点',  need: 6,  unit: '点', ap: 2, reward: { exam: 15, liv: 6 } },
    { k: 'invest', n: '引进 N 个亿元项目',      need: 3,  unit: '个', ap: 2, reward: { exam: 20, perf: 10 } },
    { k: '财政',   n: '财政收入增收 N 亿',      need: 2,  unit: '亿', ap: 3, reward: { exam: 19, perf: 8 }, desc: '谁摊上谁头疼的硬指标' },
    { k: '信访',   n: '包案化解 N 件信访',      need: 3,  unit: '件', ap: 2, reward: { exam: 14, stab: 6 }, desc: '一把手包案，压给谁都躲不掉' },
    { k: '招商会', n: '举办 N 场招商推介会',    need: 2,  unit: '场', ap: 3, reward: { exam: 18, gdp: 7 }, desc: '签约容易，落地才是真本事' },
    { k: '城建',   n: '完成 N 个城建项目',      need: 3,  unit: '个', ap: 2, reward: { exam: 16, liv: 5 }, desc: '路、桥、管网，看得见的政绩' },
  ],
  5: [ /* 副厅 */
    { k: 'gdp',    n: '全市 GDP 增速进前 3',    need: 3,  unit: '位', ap: 2, reward: { exam: 20, perf: 14 } },
    { k: 'storm',  n: '处置 N 次重大舆情',      need: 2,  unit: '次', ap: 2, reward: { exam: 18, stab: 10 } },
    { k: 'reform', n: '推出 N 项全省推广经验',  need: 2,  unit: '项', ap: 2, reward: { exam: 22, rep: 8 } },
    { k: '调研',   n: '完成 N 个专项调研',      need: 3,  unit: '个', ap: 2, reward: { exam: 17, rep: 6 } },
    { k: '招商',   n: '引进 N 个十亿项目',      need: 2,  unit: '个', ap: 3, reward: { exam: 22, gdp: 9 } },
    { k: '创建',   n: '创建 N 个示范样板',      need: 2,  unit: '个', ap: 2, reward: { exam: 19, rep: 7, liv: 4 } },
  ],
  6: [ /* 正厅 */
    { k: 'gdp',    n: '市政府工作报告通过',     need: 1,  unit: '次', ap: 3, reward: { exam: 24, rep: 10 } },
    { k: 'invest', n: '引进 N 个百亿项目',      need: 2,  unit: '个', ap: 3, reward: { exam: 28, perf: 16 } },
    { k: 'stable', n: '零重大安全事故',         need: 1,  unit: '季', ap: 2, reward: { exam: 20, stab: 12 } },
    { k: '两会',   n: '办好 N 次两会',          need: 1,  unit: '次', ap: 3, reward: { exam: 22, rep: 9 } },
    { k: '债务',   n: '化解 N 亿隐性债务',      need: 5,  unit: '亿', ap: 3, reward: { exam: 26, perf: 14 } },
    { k: '民生',   n: '完成 N 件民生实事',      need: 5,  unit: '件', ap: 2, reward: { exam: 20, liv: 10 } },
  ],
  7: [ /* 副部 */
    { k: 'reform', n: '推动 N 项国家级试点',    need: 1,  unit: '项', ap: 3, reward: { exam: 26, rep: 12 } },
    { k: 'storm',  n: '化解 N 次重大风险',      need: 2,  unit: '次', ap: 3, reward: { exam: 24, stab: 12 } },
    { k: '调研',   n: '陪同中央调研 N 次',      need: 2,  unit: '次', ap: 3, reward: { exam: 25, rep: 11 } },
    { k: '招商',   n: '引进 N 个央企项目',      need: 2,  unit: '个', ap: 3, reward: { exam: 27, gdp: 10 } },
  ],
  8: [ /* 正部 */
    { k: 'gdp',    n: '全省经济增长达标',       need: 1,  unit: '年', ap: 3, reward: { exam: 28, perf: 18 } },
    { k: 'people', n: '全省满意度提升',         need: 5,  unit: '点', ap: 3, reward: { exam: 25, liv: 8 } },
    { k: '两会',   n: '主持 N 次省委全会',      need: 1,  unit: '次', ap: 4, reward: { exam: 30, rep: 15 } },
    { k: '换届',   n: '完成 N 次干部换届',      need: 1,  unit: '次', ap: 4, reward: { exam: 28, rep: 12 } },
  ],
};

TASK.init = function (g, level) {
  const p = g.player;
  const pool = TASK.TEMPLATES[level] || TASK.TEMPLATES[0];
  /* 任务数量：基层多一点，高层少而重 */
  const n = level <= 1 ? 4 : level <= 4 ? 5 : level <= 6 ? 4 : 3;
  const list = pool.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(n, pool.length));
  p.tasks = list.map((t, i) => ({
    id: i, key: t.k,
    /* 把模板里的 N 替换成实际数字（月推进 need 减半，点击减半、奖励总量不变） */
    name: String(t.n).replace(/N/g, String(Math.max(1, Math.ceil(t.need / 2)))),
    need: Math.max(1, Math.ceil(t.need / 2)), done: 0, unit: t.unit,
    ap: t.ap, reward: Object.assign({}, t.reward), desc: t.desc || '',
    routine: i < 2, target: t.target || '本单位业务', deadline: t.deadline || '本月内办结',
  }));
  p.tasksLevel = level;
};

TASK.allDone = g => {
  const p = g.player;
  if (!p.tasks || !p.tasks.length) return false;
  return p.tasks.every(t => t.done >= t.need);
};
TASK.progress = g => {
  const p = g.player;
  if (!p.tasks || !p.tasks.length) return 0;
  const tot = p.tasks.reduce((a, t) => a + t.need, 0);
  const dn = p.tasks.reduce((a, t) => a + Math.min(t.done, t.need), 0);
  return tot ? dn / tot : 0;
};

TASK.monthly = function(g){
  const p=g.player; if(!p.tasks||!p.tasks.length){TASK.init(g,p.level||0);return;}
  p.taskStage=(p.taskStage||1);
  /* 分阶段：全部完成且未晋升 -> 刷新下一阶段新任务；未完成保留进度 */
  if(TASK.allDone(g)){ p.taskStage++; TASK.init(g,p.level||0); p.tasks.forEach(t=>{t.stage=p.taskStage; t.name='第'+p.taskStage+'阶段·'+t.name;}); if(g.news)g.news.unshift({t:'本阶段任务完成，已刷新第'+p.taskStage+'阶段任务',date:g.year+'/'+g.month}); }
  else if((g.monthsWorked||0)%3===0){ /* 每季度未完成任务自动推进一点，避免卡死 */ const t=p.tasks.find(x=>x.done<x.need); if(t)t.done=Math.min(t.need,t.done+1); }
};
TASK.initStage=function(g,level){const p=g.player;p.taskStage=1;TASK.init(g,level);p.tasks.forEach(t=>t.stage=1);};
/* 执行任务：花行动点 */
/* 任务执行事务化：先校验与初始化，在快照上计算，全部成功才提交；
   任何异常完整回滚（不扣行动点、不推进度、不加数值），禁止半执行。 */
TASK.ensure = function (g) {
  const p = g.player;
  p.attrs = p.attrs || { ability: 52, exec: 50, exp: 20, bold: 48, clean: 70, loyal: 52, ambition: 55 };
  if (typeof p.attrs.clean !== 'number') p.attrs.clean = 70;
  p.metrics = p.metrics || { fiscal: 32, gdp: 28, welfare: 49, eco: 53, biz: 40, security: 31 };
  g.metrics = g.metrics || { stable: g.stable || 80, gdp: 50, livelihood: 50 };
  if (typeof g.metrics.stable !== 'number') g.metrics.stable = g.stable || 80;
  if (typeof g.metrics.gdp !== 'number') g.metrics.gdp = 50;
  if (typeof g.metrics.livelihood !== 'number') g.metrics.livelihood = 50;
  if (typeof p.examPts !== 'number') p.examPts = 0;
  if (typeof p.perf !== 'number') p.perf = 0;
};
TASK.run = function (g, id) {
  const p = g.player;
  const t = (p.tasks || []).find(x => x.id === id);
  if (!t) return { ok: false, msg: '没有这个任务' };
  if (t.done >= t.need) return { ok: false, msg: '这个任务已经完成了' };
  if ((p.ap || 0) < t.ap) return { ok: false, msg: '行动点不够（需要 ' + t.ap + ' 点）' };
  TASK.ensure(g);
  const snap = {
    ap: p.ap, done: t.done, examPts: p.examPts, perf: p.perf,
    clean: p.attrs.clean,
    gdp: g.metrics.gdp, stable: g.metrics.stable, livelihood: g.metrics.livelihood,
    pm: JSON.stringify(p.metrics), quality: t.quality,
  };
  try {
    const r = t.reward || {};
    /* 未知奖励键视为数据损坏，整笔回滚而不是半执行 */
    const KNOWN = ['exam','perf','integ','rep','gdp','stab','liv'];
    for (const k in r) if (KNOWN.indexOf(k) < 0) throw new Error('任务奖励数据异常（' + k + '），已整笔回滚');
    p.ap -= t.ap;
    t.done = Math.min(t.need, t.done + 1);
    if (r.exam) p.examPts += r.exam / t.need;
    if (r.perf) p.perf += r.perf / t.need;
    if (r.integ) p.attrs.clean = _c(p.attrs.clean + r.integ / t.need, 0, 100);
    if (r.rep) p.examPts += 0.2;
    if (r.gdp) g.metrics.gdp = _c(g.metrics.gdp + r.gdp / t.need, 0, 100);
    if (r.stab) g.metrics.stable = _c(g.metrics.stable + r.stab / t.need, 0, 100);
    if (r.liv) g.metrics.livelihood = _c(g.metrics.livelihood + r.liv / t.need, 0, 100);
    /* 完成质量由材料完整度与能力决定，写回任务供反馈展示 */
    t.quality = Math.max(55, Math.min(100, Math.round(70 + ((p.attrs.ability || 50) - 50) * 0.4 + (Math.random() * 16 - 8))));
    return { ok: true, task: t, done: TASK.allDone(g) };
  } catch (e) {
    p.ap = snap.ap; t.done = snap.done; p.examPts = snap.examPts; p.perf = snap.perf;
    p.attrs.clean = snap.clean;
    g.metrics.gdp = snap.gdp; g.metrics.stable = snap.stable; g.metrics.livelihood = snap.livelihood;
    try { p.metrics = JSON.parse(snap.pm); } catch (_) {}
    t.quality = snap.quality;
    return { ok: false, msg: e.message || '任务执行异常，已回滚，未扣行动点' };
  }
};

/* ---------------- 风险系统 ---------------- */
RISK.VALUES = {
  house: 12,      /* 超出收入的大房子 */
  car: 6,         /* 每多一辆好车 */
  nepotism: 18,   /* 安排一个亲戚 */
  promoteOwn: 10, /* 提拔一个自己人 */
  fire: 14,       /* 免职一个人 */
  gift: 15,       /* 给领导送大礼 */
};
RISK.SOURCES = [];   /* 记录来源，方便展示 */

RISK.get = function (g) {
  const p = g.player;
  /* 基础风险来自廉洁反向 + 明面来源 */
  /* 基础风险：廉洁低于 55 才开始累积（廉洁 60 的普通干部开局风险为 0） */
  let base = _c(55 - (typeof p.attrs.clean === 'number' ? p.attrs.clean : 60), 0, 55);
  let sum = base;
  (p.riskLog || []).forEach(x => { sum += x.v; });
  return Math.round(_c(sum, 0, 100));
};

RISK.add = function (g, kind, note, mult) {
  const p = g.player;
  p.riskLog = p.riskLog || [];
  const v = Math.round((RISK.VALUES[kind] || 8) * (mult || 1));
  p.riskLog.push({ kind, note, v, date: `${g.year}/${g.month}` });
  return v;
};

RISK.clearSome = function (g, ratio) {
  const p = g.player;
  p.riskLog = (p.riskLog || []).filter(() => Math.random() > (ratio || 0.4));
};

/* 消掉最大的一条，返回被消掉的记录 */
RISK.clearTop = function (g) {
  const p = g.player;
  p.riskLog = p.riskLog || [];
  if (!p.riskLog.length) return null;
  let mi = 0;
  p.riskLog.forEach((x, i) => { if (x.v > p.riskLog[mi].v) mi = i; });
  const gone = p.riskLog.splice(mi, 1)[0];
  return gone;
};

/* 时间消磨：每 6 个月淡出最早的一条 */
RISK.tick = function (g) {
  const p = g.player;
  p.riskLog = p.riskLog || [];
  if (!p.riskLog.length) return null;
  g.__riskTick = (g.__riskTick || 0) + 1;
  if (g.__riskTick >= 6) {
    g.__riskTick = 0;
    const gone = p.riskLog.shift();
    return gone;
  }
  return null;
};

/* 风险 > 70 触发约谈 */
RISK.check = function (g) {
  const v = RISK.get(g);
  return v >= 70 ? v : 0;
};

/* ---------------- 人情：送礼 / 安排亲戚 / 提拔自己人 / 免职 ---------------- */
/* 跑官送礼不设正面收益：无送礼按钮、无好感换提拔；只保留违纪诱惑事件
   （拒绝得廉洁记录，接受留线索、可能谈话核查与任职冻结）。 */
FAVOR.GIFTS = [];
FAVOR.leaders = function (g) {
  /* 直接领导/分管领导一律来自统一人物底册（同一 personId 全站共用） */
  const out = [];
  try {
    const direct = REG.playerLeader(g), sup = REG.playerSupervisor(g);
    g.favorById = g.favorById || {};
    [direct, sup].forEach((person, i) => {
      if (!person || person.none) return;
      if (out.some(x => x.personId === person.personId)) return;
      if (g.favorById[person.personId] == null)
        g.favorById[person.personId] = Math.max(44, Math.min(58, 50 + Math.round((((g.player&&g.player.perf)||50)-50)/10))); /* B27 新领导中性起算+声誉修正，不继承旧领导 */
      out.push({ id: i, personId: person.personId, name: person.name,
        title: person.title, role: i === 0 ? '直接领导' : '分管领导',
        favor: g.favorById[person.personId], person });
    });
  } catch (e) {}
  return out;
};
FAVOR.giveGift = function () {
  return { ok: false, msg: '跑官请托、送礼拉关系属于违纪行为，游戏不设此收益入口。' };
};

/* 破格提拔：领导好感 ≥ 80 */
FAVOR.canBreakPromote = function (g) { return null; }; /* 跑官请托不设正面收益，破格提拔入口取消 */

/* 亲戚 */
FAVOR.RELATIVES = [
  { name: '表弟', role: '进事业单位', post: '县文联办公室科员' },
  { name: '外甥', role: '进国企',     post: '城投公司综合部职员' },
  { name: '堂妹', role: '进学校',     post: '第三小学会计' },
  { name: '侄子', role: '进街道',     post: '街道办城管科' },
  { name: '小舅子', role: '进医院',   post: '人民医院后勤科' },
];

FAVOR.placeRelative = function (g, idx) {
  const p = g.player;
  const r = FAVOR.RELATIVES[idx];
  if (!r) return { ok: false, msg: '参数错误' };
  if ((p.level || 0) < 2) return { ok: false, msg: '至少要正科级才安排得动' };
  p.relativeCount = (p.relativeCount || 0) + 1;
  const v = RISK.add(g, 'nepotism', `安排${r.name}${r.role}`, 1);
  g.news.unshift({ t: `违规安排${r.name}进了${r.post}（风险 +${v}，无正面收益）`, date: `${g.year}/${g.month}` });
  return { ok: true, rel: r, risk: v };
};

/* 提拔自己人 */
FAVOR.FOLLOWERS = ['周立新', '陈海峰', '王静怡', '李国强', '张明远', '刘守成', '杨德昌', '赵振华'];

FAVOR.promoteFollower = function (g, name) {
  const p = g.player;
  if ((p.level || 0) < 3) return { ok: false, msg: '副处级才有人事权' };
  p.followers = p.followers || [];
  if (p.followers.some(x => x.name === name)) return { ok: false, msg: '已经提拔过了' };
  p.followers.push({ name, at: `${g.year}/${g.month}`, from: '普通干部', to: '科长' });
  const v = RISK.add(g, 'promoteOwn', `提拔自己人 ${name}`, 1);
  g.news.unshift({ t: `任人唯亲提拔老同事${name}当科长（风险 +${v}，无正面收益）`, date: `${g.year}/${g.month}` });
  return { ok: true, name, risk: v };
};

/* 免职别人 */
FAVOR.fire = function (g, name, reason) {
  const p = g.player;
  if ((p.level || 0) < 3) return { ok: false, msg: '副处级才动得了人' };
  const v = RISK.add(g, 'fire', `免职 ${name}（${reason}）`, 1);
  p.enemies = p.enemies || [];
  p.enemies.push({ name, at: `${g.year}/${g.month}`, reason });
  p.examPts = Math.max(0, (p.examPts || 0) - 4);
  g.news.unshift({ t: `免去了${name}的职务（${reason}），风险 +${v}`, date: `${g.year}/${g.month}` });
  return { ok: true, name, risk: v };
};

/* ---------------- 约谈（风险 > 70） ---------------- */
FAVOR.QUESTIONS = [
  { q: '有反映说你安排了不少亲戚进单位，你解释一下。',
    good: '确实有，是我考虑不周，愿意主动清理', bad: '都是正常招聘，跟我没关系' },
  { q: '有人举报你收受贵重礼品。',
    good: '我主动上交，接受组织处理',           bad: '那是正常人情往来，不值钱' },
  { q: '你提拔的干部，和你都是老关系，这个怎么讲？',
    good: '我看的是能力，如果程序有问题我配合调查', bad: '用人不疑，我相信他' },
  { q: '你免掉的那位同志，现在实名举报你打击报复。',
    good: '我愿意说明原因，该纠正就纠正',       bad: '是他自己有问题，不该我的事' },
  { q: '你名下的房子，和你的收入明显不符。',
    good: '是家里父母出资，凭证我整理给您',     bad: '家里的事，不方便细说' },
];
window.__EXAM = FAVOR.QUESTIONS;

;
/* ============================================================
   仕途 · 任务 / 人情 / 风险 面板
   ============================================================ */
(function () {
  'use strict';
  const money = v => '¥' + Math.round(Math.abs(v)).toLocaleString('zh-CN');

  /* ---------------- 任务面板 ---------------- */
  window.cardTasks = function () {
    const g = window.G, p = g.player;
    if (!p.tasks || !p.tasks.length) {
      if (window.TASK) TASK.init(g, p.level || 0);
      if (!p.tasks) return '';
    }
    const all = TASK.allDone(g);
    return `<div class="card">
      <div class="ch"><span class="ic orange">务</span><h3>岗位办件（${window.POSTSYS ? POSTSYS.classify(g).lineName : ''}）</h3>
        <span class="tail">${all ? '本期办结' : Math.round(TASK.progress(g) * 100) + '%'}</span></div>
      <div style="display:flex;align-items:center;gap:7px;margin:0 0 8px">
        <p class="sm dim" style="margin:0;font-size:12.5px;flex:1">任务完成形成履职记录和绩效，不直接等同提拔条件；提拔还要看年限、实绩、群众评价、廉洁与职数空缺。重要办件单独处理，批量只处理无风险常规事务且可能退回。</p>
        <button class="btn sm" onclick="window.__doTaskAll && window.__doTaskAll()"
          style="padding:6px 10px;font-size:12.5px;flex:none;min-height:44px">批量处理常规事务</button>
      </div>
      ${(window.__taskShowAll ? p.tasks : p.tasks.slice(0, 6)).map(t => {
        const done = t.done >= t.need;
        const pct = Math.min(100, t.done / t.need * 100);
        return `<div style="border:1px solid ${done ? '#9fc4a9' : 'var(--line)'};
          background:${done ? '#f2f9f4' : '#fffdfa'};border-radius:9px;padding:7px 10px;margin-bottom:6px">
          <div style="display:flex;align-items:center;gap:7px">
            <b style="font-size:12.5px;color:${done ? '#3f7d5c' : '#5b3b6f'};flex:none">${t.name}</b>
            <span style="flex:1;height:5px;background:#efe8dc;border-radius:3px;overflow:hidden">
              <i style="display:block;height:100%;width:${pct}%;background:${done ? '#4a8c5c' : 'linear-gradient(90deg,#c99a5b,#8a6a33)'}"></i>
            </span>
            <span style="font-size:11px;font-variant-numeric:tabular-nums;color:${done ? '#3f7d5c' : '#8a6a33'};flex:none;min-width:56px;text-align:right">${t.done}/${t.need} ${t.unit}</span>
            ${done ? '<span style="font-size:11px;color:#3f7d5c;flex:none">✓</span>'
              : `<button class="btn sm ${(p.ap || 0) >= t.ap ? 'primary' : ''}" data-task="${t.id}"
                  onclick="window.__doTask && window.__doTask(${t.id})"
                  style="flex:none;padding:2px 10px;font-size:11px"
                  ${(p.ap || 0) < t.ap ? 'disabled' : ''}>${t.ap}点</button>`}
          </div>
          <div style="font-size:11px;color:var(--text-sub);margin-top:3px;line-height:1.55">
            ${t.desc || ''}<br>办理对象：${t.target || '本单位'} · 期限：${t.deadline || '本月内'} · ${typeof t.quality === 'number' ? '最近完成质量 ' + t.quality + ' 分' : '质量要求：' + (t.quality || '材料完整、程序合规')}${t.routine ? ' · 常规事务（可批量）' : ' · 重要办件（单独处理）'}</div>
        </div>`;
      }).join('')}
      ${p.tasks.length > 6 ? `<button class="btn sm ghost wide" style="margin-top:6px;min-height:44px" onclick="window.__taskShowAll=!window.__taskShowAll;window.__render&&__render()">${window.__taskShowAll ? '收起任务列表' : '展开全部 ' + p.tasks.length + ' 件任务（先显示6件防卡顿）'}</button>` : ''}
      ${all ? `<p class="sm" style="margin:6px 0 0;color:#3f7d5c">本期任务办结，已形成履职记录和绩效。提拔另看八项条件与职数空缺，不因任务做完自动具备。</p>` : ''}
    </div>`;
  };

  /* ---------------- 风险面板 ---------------- */
  window.cardRisk = function () {
    const g = window.G, p = g.player;
    const v = RISK.get(g);
    const danger = v >= 70;
    const warn = v >= 50 && v < 70;
    return `<div class="card" style="${danger ? 'border-color:#e0b8b2;background:#fff8f7' : ''}">
      <div class="ch"><span class="ic" style="background:${danger ? '#fbe6e4' : '#f3edf8'};color:${danger ? '#a5463e' : 'var(--plum)'}">险</span>
        <h3 style="color:${danger ? '#a5463e' : 'var(--plum)'}">风险</h3>
        <span class="tail">超过 70 会被约谈</span></div>
      <div class="rateRow"><span class="n">当前</span>
        <div class="prog"><i style="width:${v}%;background:${danger ? '#a5463e' : warn ? '#c99a5b' : '#4a8c5c'}"></i></div>
        <span style="text-align:right;font-weight:400;color:${danger ? '#a5463e' : '#5b3b6f'}">${v}</span></div>
      ${danger ? '<p class="sm" style="color:#a5463e;margin:6px 0 0">⚠ 风险已过线，随时可能被纪委约谈。</p>' : ''}
      ${(p.riskLog && p.riskLog.length) ? `<div style="margin-top:8px">
        ${p.riskLog.slice(-6).reverse().map(x => `<div style="display:flex;gap:8px;font-size:12.5px;padding:3px 0;
          border-bottom:1px dashed rgba(91,59,111,.1)">
          <span class="grow dim">${x.note}</span>
          <span style="color:#a5463e">+${x.v}</span></div>`).join('')}
      </div>` : '<p class="sm dim" style="margin:8px 0 0">暂时没什么把柄在别人手上。</p>'}
      ${(p.riskLog && p.riskLog.length) ? `
        <button class="btn sm primary wide" style="margin-top:8px;min-height:44px" data-appease="1">
          主动向组织说明并整改清退（2 行动点 · 每季度一次）</button>
        <div class="sm" style="margin-top:7px;color:#7a7186;line-height:1.7">
          <b style="color:#5b3b6f">怎么降风险（花钱打点不是选项）：</b><br>
          · <b>主动说明整改</b>：向组织交代问题、清退违纪所得，最大一条风险从轻减半，不清零<br>
          · <b>专项整治/廉洁学习</b>：在政务办件与任务中落实整改要求<br>
          · <b>时间消磨</b>：每过 6 个月，最早的一条会自动淡出<br>
          · <b>提高廉洁</b>：廉洁越高，基础风险越低
        </div>` : ''}
    </div>`;
  };

  /* ---------------- 人情往来 ---------------- */
  window.cardFavor = function () {
    const g = window.G, p = g.player;
    const lv = p.level || 0;
    const leaders = FAVOR.leaders(g);
    const bp = FAVOR.canBreakPromote(g);
    return `<div class="card">
      <div class="ch"><span class="ic">情</span><h3>人情往来</h3>
        <span class="tail">${leaders.length ? '直接领导/分管领导工作关系' : '暂无直接领导信息'}</span></div>

      <div class="sm dim" style="margin:0 0 8px">直接领导与分管领导来自统一人物底册（与组织架构同一人）。工作关系靠工作协作、主动汇报质量增进；送礼请托好感+2~4、升职希望提升，但风险线索明显增加并可能冻结任职，对方被查时记录加重。提拔走八项条件+职数空缺+完整流程。</div>
      ${leaders.map(L => `<div style="border:1px solid var(--line);border-radius:10px;padding:8px 11px;margin-bottom:8px;background:#fffdfa">
        <div style="display:flex;align-items:baseline;gap:8px">
          <b style="font-size:13.5px">${L.name}</b><span class="tag">${L.title}</span>
          <span style="margin-left:auto;color:${L.favor >= 70 ? '#a5463e' : 'var(--plum)'};font-weight:400">好感 ${L.favor}</span>
        </div>
        <div class="prog" style="margin:5px 0 6px"><i style="width:${L.favor}%;background:${L.favor >= 70 ? 'linear-gradient(90deg,#c96b5b,#a5463e)' : 'linear-gradient(90deg,#9a79bd,#5b3b6f)'}"></i></div>
        <div style="display:flex;flex-wrap:wrap;gap:4px">
          <details class="relMoreOps"><summary style="font-size:11px;color:#8a827b;cursor:pointer;padding:5px 0">更多操作</summary><div style="border:1px dashed #e3c9c9;border-radius:8px;padding:8px 10px;margin-top:2px"><span style="font-size:11px;color:#a5463e;line-height:1.6">送礼请托属于违纪行为：好感+2~4但风险+20、问题线索明显增加，对方被查时记录加重，风险累积触发审查。正常往来走沟通与联系的具体事项。</span> <button class="btn sm" data-gift-tempt="1" data-gift-name="${L.name}" data-gift-title="${L.title}" data-gift-pid="${L.personId || ''}" data-gift-favor="${L.favor}" ${window.__giftLocked && __giftLocked(g, L.personId || L.name) ? 'disabled style="color:#b0806e;border-color:#e8dcd8;font-size:11px;opacity:.45"' : 'style="color:#b0806e;border-color:#e8dcd8;font-size:11px"'}>${window.__giftLocked && __giftLocked(g, L.personId || L.name) ? '本月已处理（送礼请托）' : '送礼请托（违纪风险）'}</button></div></details>
        </div>
      </div>`).join('')}

      ${bp ? `<button class="btn primary wide" style="margin-bottom:10px" data-breakpromote="1">
        ⚡ 找${bp.title}${bp.name}破格提拔（好感 ${bp.favor}）</button>` : ''}

      <div class="ch" style="margin-top:12px"><span class="ic green">亲</span><h3>安排亲戚</h3></div>
      ${false ? '' : `
        <div style="display:flex;flex-wrap:wrap;gap:5px">
          ${FAVOR.RELATIVES.map((r, i) => `<button class="btn sm" data-relative="${i}">
            ${r.name}→${r.post}</button>`).join('')}
        </div>
        <p class="sm dim" style="margin:6px 0 0">公务员编制必须公开考试、不能直接安排；配偶亲属人事到「人生」页走三路径（空缺+资格+你的级别高于目标岗位），私下打招呼积累线索。</p>`}

      ${lv >= 3 ? `<div class="ch" style="margin-top:12px"><span class="ic blue">人</span><h3>用人权</h3></div>
        <div style="display:flex;flex-wrap:wrap;gap:5px">
          ${FAVOR.FOLLOWERS.filter(n => !(p.followers || []).some(x => x.name === n)).slice(0, 5)
            .map(n => `<button class="btn sm" data-follow="${n}">提拔 ${n}</button>`).join('')}
        </div>
        <p class="sm dim" style="margin:6px 0 8px">任人唯亲属违纪行为：风险 +10，无正面收益；正常用人走民主推荐与考察程序。</p>
        <div style="display:flex;flex-wrap:wrap;gap:5px">
          ${['周立新', '陈海峰', '王静怡'].map(n => `<button class="btn sm" data-fire="${n}" style="color:#a5463e;border-color:#e0b8b2">免去 ${n}</button>`).join('')}
        </div>
        <p class="sm dim" style="margin:6px 0 0">免职，风险 +14，且会结下仇。</p>` : ''}

      ${(p.followers && p.followers.length) ? `<div class="sm dim" style="margin-top:8px">
        已提拔：${p.followers.map(x => x.name).join('、')}</div>` : ''}
      ${(p.enemies && p.enemies.length) ? `<div class="sm" style="margin-top:4px;color:#a5463e">
        得罪：${p.enemies.map(x => x.name).join('、')}</div>` : ''}
    </div>`;
  };
})();

;
/* ============================================================
   仕途 · 玩家岗位精简与岗位玩法分离（九条业务线）
   - 组织架构里的单位/干部保留为 NPC（领导关系/公文/办件协作/人事竞争）；
     只有有完整业务循环的岗位进玩家任职池，按九条业务线分组。
   - 建设权限按岗位判断，不看职级：decide 地方主官/分管城建副职可决定项目；
     organize 乡镇主官额度内组织小型项目；approve 发改只能立项审批/否决；
     undertake 自然资源/住建/财政/民生只承担本环节；none 公安/组织/纪检等无建设权限。
   - 每条线有专属日常办件、事件池、考核指标构成、风险与晋升去向；
     非建设岗考核不靠 buildScore。缺循环的岗位（法检/宣传/统战/人大政协/
     群团/国企/开发区/交通水利农业商务等）一律转 NPC 池，不开放给玩家。
   ============================================================ */
(function () {
  'use strict';
  const PS = {};
  window.POSTSYS = PS;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* 图层定义：名称 → 负责单位（查看他人图层时明示） */
  PS.LAYER_OWNER = {
    '建设': '地方党委政府（主官决策）', '产业': '发改委 / 工信局', '民生': '教育局 / 卫健委 / 民政局',
    '财政': '财政局', '风险': '纪委监委 / 应急局', '三区三线': '自然资源和规划局',
    '项目储备': '发改委', '立项审批': '发改委', '投资完成': '发改委 / 统计局', '产业结构': '发改委',
    '用地性质': '自然资源和规划局', '规划指标': '自然资源和规划局', '征地': '自然资源和规划局',
    '耕地': '自然资源和规划局 / 农业农村局', '生态红线': '自然资源和规划局 / 生态环境局',
    '在建项目': '住建局', '施工许可': '住建局', '工程质量': '住建局', '老旧小区': '住建局 / 街道',
    '资金来源': '财政局', '拨付进度': '财政局', '债务': '财政局', '项目绩效': '财政局',
    '警情': '公安局', '案件': '公安局', '巡防网格': '公安局', '重点场所': '公安局', '交通拥堵': '公安局交警支队',
    '干部队伍': '组织部', '单位考核': '组织部', '人才分布': '组织部 / 人社局',
    '廉政风险': '纪委监委', '问题线索': '纪委监委', '重点项目监督': '纪委监委',
    '学校': '教育局', '医院': '卫健委', '养老': '民政局', '就业': '人社局', '信访热点': '信访局',
  };

  /* 九条业务线：perm 建设权限 / layers 本线图层 / tasks 专属日常办件 /
     events 专属事件池 / kpi 考核指标构成(权重合计100) / risk 专属风险 / promo 晋升去向 */
  PS.LINES = {
    local: { name: '地方主官线', perm: 'decide', layers: ['建设', '产业', '民生', '财政', '风险', '三区三线'], def: '建设',
      kpi: [['task', '任务完成', 20], ['metrics', '辖区综合指标', 25], ['perf', '绩效', 15], ['build', '建设成效', 15], ['stable', '稳定满意', 15], ['discipline', '纪律', 10]],
      risk: '决策失误、债务扩张、征地拆迁矛盾', promo: '乡镇主官→区县副职→区县主官→' + DIVL.city + '副职→' + DIVL.city + '主官→' + DIVL.province + '副职→省委书记',
      tasks: [
        ['主持常务会/专题会', '研究重点工作，拍板分工', { perf: .8, exam: .5, energy: -3 }],
        ['重点项目现场办公', '到工地解难题，督进度', { perf: .9, metrics: { gdp: 1.2, biz: .8 } }],
        ['接待群众来访', '一把手接访，化解积案', { stable: 1.2, exam: .6 }],
        ['调研乡镇街道', '摸实情，找短板', { exam: .7, metrics: { welfare: .8 } }]],
      events: [
        { t: '重点项目卡在征地', d: '市重点项目征地补偿谈不拢，施工队进不了场，工期告急。', a: ['亲自带队入户谈', { stable: 1.5, perf: 1, energy: -6 }], b: ['让分管副职去磨', { perf: .3, stable: -.5 }] },
        { t: '财政收支紧平衡', d: '本月刚性支出压顶，几个项目拨款排队。', a: ['压一般性支出保重点', { metrics: { fiscal: 1.5 }, perf: .6 }], b: ['先借调度款周转', { metrics: { fiscal: -.8 }, risk: .6 }] }] },
    develop: { name: '发展改革线', perm: 'approve', layers: ['项目储备', '立项审批', '投资完成', '产业结构'], def: '立项审批',
      kpi: [['task', '任务完成', 25], ['gdp', '投资与增长', 20], ['fiscal', '财政资金', 15], ['biz', '营商环境', 15], ['perf', '绩效', 15], ['discipline', '纪律', 10]],
      risk: '违规审批、重复建设、投资失控', promo: '发改科员→科长→副主任→主任→政府副职（分管经济）→主官',
      tasks: [
        ['审核项目立项材料', '核投资估算与建设必要性', { perf: .8, exam: .4 }],
        ['调度重点项目投资完成', '逐项对表，催开工促投产', { perf: .7, metrics: { gdp: 1 } }],
        ['编制产业规划专章', '定赛道、排项目库', { exam: .6, metrics: { biz: .9 } }],
        ['价格与收费核查', '涉企收费清理', { metrics: { biz: .8 }, stable: .4 }]],
      events: [
        { t: '企业催批产业园项目', d: '投资方催着立项批复，环评手续还差一环。', a: ['容缺受理并行推进', { metrics: { gdp: 1.2, biz: 1 }, risk: .8 }], b: ['手续齐全再批', { metrics: { eco: .8 }, perf: .4 }] },
        { t: '重复建设预警', d: '两个乡镇各报一个同类物流园，明显重复。', a: ['整合为一个' + DIVL.county + '园区', { metrics: { fiscal: 1.2 }, perf: .8 }], b: ['都批，先上再说', { metrics: { gdp: .6, fiscal: -1 }, risk: .5 }] }] },
    resource: { name: '自然资源线', perm: 'undertake', layers: ['用地性质', '规划指标', '征地', '耕地', '生态红线'], def: '用地性质',
      kpi: [['task', '任务完成', 25], ['eco', '生态与耕地保护', 25], ['metrics', '辖区综合指标', 15], ['perf', '绩效', 15], ['stable', '稳定满意', 10], ['discipline', '纪律', 10]],
      risk: '违法占地、耕地流失、征地补偿纠纷', promo: '自然资源科员→科长→副局长→局长→政府副职（分管城建）',
      tasks: [
        ['用地预审与选址', '核三区三线，避让红线', { perf: .8, metrics: { eco: .8 } }],
        ['征地补偿安置审核', '逐户核面积与补偿标准', { stable: .9, perf: .6 }],
        ['耕地卫片执法核查', '疑似违法图斑逐个销号', { metrics: { eco: 1.1 }, exam: .5 }],
        ['规划指标调整论证', '容积率与绿地率把关', { perf: .6, metrics: { biz: .5 } }]],
      events: [
        { t: '卫片发现违法占地', d: '一个在建厂房占了基本农田边角，镇里说已沟通。', a: ['依法立案拆除复耕', { metrics: { eco: 1.6 }, stable: -.6, perf: .7 }], b: ['补办手续从轻处理', { metrics: { eco: -1.2 }, risk: 1.2 }] },
        { t: '征地补偿标准争议', d: '村民对青苗补偿标准不满意，围在村委会。', a: ['按最高标准复核兑现', { stable: 1.6, finance: -.04 }], b: ['维持原标准解释政策', { stable: -.8, perf: .3 }] }] },
    housing: { name: '住建线', perm: 'undertake', layers: ['在建项目', '施工许可', '工程质量', '老旧小区'], def: '在建项目',
      kpi: [['task', '任务完成', 25], ['welfare', '住房与民生福祉', 20], ['stable', '稳定满意', 15], ['perf', '绩效', 15], ['metrics', '辖区综合指标', 15], ['discipline', '纪律', 10]],
      risk: '工程质量事故、安全生产、烂尾楼信访', promo: '住建科员→科长→副局长→局长→政府副职（分管城建）',
      tasks: [
        ['核发施工许可证', '核图纸审查与资金到位', { perf: .8, metrics: { biz: .6 } }],
        ['工程质量安全巡查', '查脚手架、深基坑、塔吊', { perf: .7, stable: .7 }],
        ['老旧小区改造督办', '管网、加装电梯、停车位', { metrics: { welfare: 1.2 }, stable: .6 }],
        ['住房保障资格审核', '公租房轮候与补贴发放', { metrics: { welfare: 1 }, exam: .4 }]],
      events: [
        { t: '工地塔吊隐患举报', d: '群众拍到塔吊超载吊运，视频已在本地群传播。', a: ['立即停工整改处罚', { stable: 1.2, perf: .8, metrics: { biz: -.5 } }], b: ['约谈施工单位自查', { stable: -.7, risk: .9 }] },
        { t: '楼盘延期交付苗头', d: '开发商资金链紧，业主群开始串联维权。', a: ['预售资金监管专户核查', { stable: 1.5, perf: .7 }], b: ['等开发商自报方案', { stable: -1.2 }] }] },
    finance: { name: '财政线', perm: 'undertake', layers: ['资金来源', '拨付进度', '债务', '项目绩效'], def: '拨付进度',
      kpi: [['task', '任务完成', 25], ['fiscal', '财政资金与债务', 30], ['perf', '绩效', 15], ['discipline', '纪律', 15], ['metrics', '辖区综合指标', 15]],
      risk: '债务风险、违规拨付、绩效造假', promo: '财政科员→预算科长→副局长→局长→政府副职（分管财税）',
      tasks: [
        ['编制预算草案', '零基预算，压一般性支出', { perf: .8, metrics: { fiscal: 1 } }],
        ['审核资金拨付申请', '对进度、对合同、对验收', { perf: .7, metrics: { fiscal: .7 } }],
        ['债务风险排查', '隐性债务逐笔登记化解', { metrics: { fiscal: 1.2 }, exam: .5 }],
        ['项目绩效评价', '花钱必问效，无效必问责', { perf: .6, metrics: { fiscal: .8 } }]],
      events: [
        { t: '部门突击花钱', d: '年底几个部门集中报账，发票连号、验收单后补。', a: ['退回重审，通报典型', { metrics: { fiscal: 1.3 }, perf: .7, stable: -.3 }], b: ['为保支出进度先付', { metrics: { fiscal: -.9 }, risk: 1 }] },
        { t: '平台公司到期债务', d: '一笔融资平台债务下月到期，借新还旧窗口收紧。', a: ['提前置换+压投资', { metrics: { fiscal: 1 }, perf: .6 }], b: ['展期拖一拖', { metrics: { fiscal: -.7 }, risk: .7 }] }] },
    police: { name: '公安线', perm: 'none', layers: ['警情', '案件', '巡防网格', '重点场所', '交通拥堵'], def: '警情',
      kpi: [['task', '任务完成', 25], ['security', '治安指数', 30], ['stable', '稳定满意', 20], ['perf', '绩效', 15], ['discipline', '纪律', 10]],
      risk: '重大案件、执法过错、舆情发酵', promo: '民警/科员→派出所所长→副局长→公安局长→政法委书记/政府副职',
      tasks: [
        ['接处警调度', '警情分级，压响应时间', { perf: .8, metrics: { security: 1 } }],
        ['案件侦办督导', '盗抢骗案件逐案盯进度', { perf: .8, metrics: { security: 1.1 } }],
        ['巡防网格排班', '重点时段见警率拉满', { stable: .8, metrics: { security: .8 }, energy: -2 }],
        ['重大活动安保方案', '人流测算与应急预案', { exam: .6, stable: .7 }]],
      events: [
        { t: '连环入室盗窃', d: '一月三起，手法相似，居民群里人心惶惶。', a: ['成立专班合成作战', { metrics: { security: 1.8 }, stable: 1, energy: -5 }], b: ['加强巡逻先压发案', { metrics: { security: .6 }, stable: .2 }] },
        { t: '工地纠纷警情', d: '施工方与村民因占地补偿对峙，有人推搡。', a: ['控制现场，移交属地与自然资源部门处置', { stable: 1.2, perf: .6 }], b: ['现场拍板补偿标准息事', { stable: -.4, risk: 1.1 }] }] },
    org: { name: '组织线', perm: 'none', layers: ['干部队伍', '单位考核', '人才分布'], def: '干部队伍',
      kpi: [['task', '任务完成', 25], ['exam', '考察评价', 25], ['perf', '绩效', 20], ['discipline', '纪律', 15], ['stable', '稳定满意', 15]],
      risk: '用人失察、跑官要官、考核失真', promo: '组织部科员→干部科长→副部长→组织部长→党委副书记',
      tasks: [
        ['干部考察把关', '个别谈话、民主测评、查档案，防带病提拔', { perf: .8, exam: .7 }],
        ['任免事项审核上会', '职数核对、资格审查、廉政意见双签字', { perf: .7, exam: .6 }],
        ['单位年度考核组织', '指标核验，防数据注水', { perf: .7, stable: .5 }],
        ['人才工作统筹', '高层次人才引进、安家与编制协调', { exam: .6, metrics: { biz: .7 } }]],
      events: [
        { t: '考察对象有反映', d: '拟提拔干部收到实名反映，涉及工程打招呼。', a: ['暂缓考察，联合纪委核查', { exam: 1, perf: .6, stable: -.3 }], b: ['反映不实，先上会再说', { risk: 1.3, perf: .3 }] },
        { t: '乡镇班子缺员', d: '两个乡镇副职空缺半年，工作靠借调撑着。', a: ['从后备库择优配备', { stable: .9, perf: .8 }], b: ['等下一批统一调整', { stable: -.6 }] }] },
    discipline: { name: '纪检线', perm: 'none', layers: ['廉政风险', '问题线索', '重点项目监督'], def: '廉政风险',
      kpi: [['task', '任务完成', 25], ['discipline', '监督执纪与廉政', 30], ['exam', '考察评价', 20], ['perf', '绩效', 15], ['stable', '稳定满意', 10]],
      risk: '办案安全、线索泄密、监督缺位', promo: '纪检科员→纪检监察室主任→纪委副书记→纪委书记→上级纪委',
      tasks: [
        ['问题线索处置', '谈话函询、初步核实分类', { perf: .8, exam: .6 }],
        ['重点项目监督检查', '招投标、资金拨付全程盯', { perf: .7, metrics: { fiscal: .6 } }],
        ['廉政风险排查', '关键岗位权力清单梳理', { exam: .7, stable: .5 }],
        ['巡察整改督办', '反馈问题逐条销号', { perf: .7, exam: .5 }]],
      events: [
        { t: '工程领域线索', d: '反映某局长在项目发包中打招呼，附有录音片段。', a: ['初核调取招投标档案', { perf: .9, exam: .8, stable: -.3 }], b: ['先谈话提醒压一压', { risk: .8, perf: .2 }] },
        { t: '被监督单位求情', d: '老领导打电话，希望对某干部从轻处理。', a: ['依规依纪，记录在案', { exam: 1.1, perf: .5 }], b: ['给个面子降格处理', { risk: 1.4 }] }] },
    livelihood: { name: '民生线', perm: 'undertake', layers: ['学校', '医院', '养老', '就业', '信访热点'], def: '学校',
      kpi: [['task', '任务完成', 25], ['welfare', '民生福祉', 25], ['stable', '稳定满意', 20], ['perf', '绩效', 15], ['discipline', '纪律', 15]],
      risk: '学位医位短缺、欠薪、信访积案', promo: '民生部门科员→科长→副局长→局长→政府副职（分管民生）',
      tasks: [
        ['学位供给调度', '新建校投用与教师调配', { metrics: { welfare: 1.1 }, stable: .6 }],
        ['医保基金监管', '查过度诊疗与骗保', { metrics: { welfare: .7, fiscal: .6 }, perf: .6 }],
        ['就业帮扶与欠薪治理', '根治欠薪冬季行动', { stable: 1, metrics: { welfare: .9 } }],
        ['信访积案化解', '包案到人，见面谈透', { stable: 1.1, exam: .5 }]],
      events: [
        { t: '入学学位告急', d: '新建小区集中交房，周边小学学位缺口三百个。', a: ['扩班+校车分流+新建校提速', { metrics: { welfare: 1.4 }, stable: 1, finance: -.03 }], b: ['按户籍排序，落选统筹', { stable: -1 }] },
        { t: '农民工讨薪聚集', d: '工地欠薪两个月，工人堵在项目部。', a: ['启动工资保证金先行垫付', { stable: 1.6, finance: -.05, perf: .6 }], b: ['让总包自行协商', { stable: -1.3 }] }] },
  };
  PS.LINE_ORDER = ['local', 'develop', 'resource', 'housing', 'finance', 'police', 'org', 'discipline', 'livelihood'];
  /* 建设权限三类统一文案: 动画卡/提示条/建设页顶部共用, 改一处三处一致 */
  PS.PERM_TEXT = {
    decide:    { label: '可建设', desc: '能选地建项目、作建设决策' },
    organize:  { label: '可建设', desc: '能在额度内选地组织小型项目、作建设决策' },
    approve:   { label: '可审批', desc: '能批项目立项、用地等审批事项，不能直接选地施工' },
    undertake: { label: '可承办', desc: '能承办用地、许可、拨付等具体建设事务，不能替主官拍板' },
    none:      { label: '无建设权限', desc: '建设页只读，不能建设、审批或承办' } };
  PS.PERM_NAME = { decide: '可建设（能选地建项目决策）', organize: '可建设（额度内小型项目决策）',
    approve: '可审批（能批项目立项用地）', undertake: '可承办（能承办具体建设事务）', none: '无建设权限' };

  /* 政务办件详情：每线 4 件真实办件（来文/对象、案情材料、选项与后果）。
     fx 落点与 PS.applyFx 一致：perf 绩效 / exam 考察 / stable 稳定 / finance 财政(亿) /
     risk 风险 / metrics{gdp,fiscal,welfare,eco,biz,security}。科员层级自动降为经办措辞。 */
  PS.CASES = {
    local: [
      { name: '重点项目征地补偿协调', from: '县重点项目办公室', obj: '滨河新区道路工程涉及的 42 户征地户',
        facts: '道路工程已立项批复，征地补偿按区片综合地价测算，6 户对青苗补偿标准有异议，要求按果园标准补偿；施工单位进场日期已定，拖延将产生窝工索赔。',
        mats: ['征地批复文件', '分户补偿测算表', '青苗清点影像资料', '信访登记记录'],
        options: [
          { n: '逐户复核清点，属实的按实调整', fx: { stable: 1.6, perf: .8, finance: -.02 }, out: '复核后 4 户青苗数量确有漏记，补发差额；其余 2 户对政策口径认可签字，工程按期进场。' },
          { n: '维持原测算，组织政策宣讲', fx: { stable: -.9, perf: .3 }, out: '宣讲后仍有 3 户未签字，施工单位调整作业面先行施工，遗留问题转入信访包案。' },
          { n: '超标准一揽子包干息访', fx: { stable: .6, risk: 1.2, finance: -.06 }, out: '当下平息，但超标准补偿被审计指出，留下违规支出风险记录。' }] },
      { name: '财政收支调度会', from: '财政局', obj: '本月刚性支出与项目拨款排序',
        facts: '本月工资、社保、民生刚性支出需 1.9 亿，库款余额 2.3 亿；三个在建项目申请拨付 0.7 亿，其中一个进度未达合同节点。',
        mats: ['库款日报', '刚性支出清单', '项目拨付申请与监理报告'],
        options: [
          { n: '保工资保民生，项目按节点拨付', fx: { metrics: { fiscal: 1.4 }, perf: .8 }, out: '刚性支出全额保障，未达节点的项目退回补手续，库款保持安全水位。' },
          { n: '项目优先拨付，刚性支出延后几天', fx: { stable: -1.2, perf: .2 }, out: '工资迟发引发干部议论，上级财政部门电话提醒库款保障顺序。' },
          { n: '压减一般性支出 10%，统筹调度', fx: { metrics: { fiscal: 1.8 }, stable: -.4, perf: .7 }, out: '会议、培训、公务接待支出压减，腾出资金保障重点，部门有怨言但执行到位。' }] },
      { name: '安全生产大检查部署', from: '应急管理局', obj: '危化、建筑施工、燃气三类重点领域',
        facts: '邻县刚发生一起燃气爆炸事故，上级要求一月内完成拉网式排查；本地有 2 家危化企业超期未检、11 个工地深基坑未报备。',
        mats: ['重点企业清单', '隐患台账', '专家库名单'],
        options: [
          { n: '领导带队分片督查，隐患挂牌督办', fx: { stable: 1.5, perf: .9, metrics: { security: 1 } }, out: '查出重大隐患 5 处全部停产整改，督查通报点名两个乡镇。' },
          { n: '发文部署，部门自行排查上报', fx: { perf: .3, risk: .5 }, out: '报表齐全但现场复核发现 2 处隐患未上报，被上级暗访组记录。' },
          { n: '聘请第三方专家全覆盖检查', fx: { stable: 1.1, finance: -.015, perf: .7 }, out: '专家查出专业性隐患 9 处，企业认可整改方案，费用从安全生产专项列支。' }] },
      { name: '群众来访接待（积案）', from: '信访局', obj: '反映村级财务问题的 5 名村民代表',
        facts: '该村连续三年未公开财务，村民多次上访；镇纪委初核发现村主任有虚报误工补贴问题，金额 1.8 万元，尚未处理。',
        mats: ['信访登记表', '镇纪委初核报告', '村财务公开栏照片'],
        options: [
          { n: '现场交办：公开财务+依纪处理+回访', fx: { stable: 1.8, perf: .8 }, out: '一月内村财务上墙公开，村主任受到党内警告并退赔，代表表示息访。' },
          { n: '承诺调查，两个月内答复', fx: { stable: -.6 }, out: '代表认为又是拖延，扬言去市里上访，属地镇被要求包案稳控。' },
          { n: '给困难户临时救助先稳住', fx: { stable: .4, risk: .8, finance: -.01 }, out: '救助金发了，财务公开问题没解决，村民说这是拿钱堵嘴。' }] },
    ],
    develop: [
      { name: '产业园项目立项审核', from: '县经济开发区管委会', obj: '新能源零部件产业园一期（投资 3.2 亿）',
        facts: '项目已取得用地预审，环评报告表已受理未批复；投资估算中设备购置占比异常偏高，疑似为争取奖补虚报；能耗指标需' + DIVL.city + '统筹。',
        mats: ['项目可行性研究报告', '用地预审意见', '环评受理回执', '投资估算明细表'],
        options: [
          { n: '容缺受理，环评与能耗并行推进', fx: { metrics: { gdp: 1.1, biz: 1 }, risk: .6, perf: .7 }, out: '企业对进度满意，批复中明确环评未过不得开工，风险可控。' },
          { n: '退回补充：核减虚报投资后重新申报', fx: { metrics: { fiscal: .9 }, perf: .8, stable: -.3 }, out: '核减投资 4000 万，奖补基数相应下调，企业虽有意见但接受。' },
          { n: '先批复立项，手续后补', fx: { metrics: { gdp: .7 }, risk: 1.3 }, out: '批复发出后被市发改抽查指出程序倒置，要求整改并书面说明。' }] },
      { name: '重复建设项目整合', from: '两个乡镇政府', obj: '同类农产品冷链物流园各报一个',
        facts: '两镇相距 9 公里，各规划冷库 2 万吨，县域农产品年外运量测算仅需 2.5 万吨；两镇都已完成选址，争抢' + DIVL.county + '奖补资金。',
        mats: ['两镇项目建议书', '县域冷链需求测算', '奖补资金管理办法'],
        options: [
          { n: '整合为一个' + DIVL.county + '园区，收益两镇共享', fx: { metrics: { fiscal: 1.3, gdp: .6 }, perf: .9 }, out: '选址交通更优的一镇，另一镇以土地入股分红，避免重复建设。' },
          { n: '两个都批，先建后补', fx: { metrics: { gdp: .5, fiscal: -1.1 }, risk: .6 }, out: '建成后利用率不足四成，奖补资金绩效评价被评为低效。' },
          { n: '只批一个，另一个直接否决', fx: { metrics: { fiscal: .8 }, stable: -.8, perf: .5 }, out: '被否决镇意见很大，多次到县里反映，协调成本上升。' }] },
      { name: '涉企收费专项清理', from: '市场监管局转办', obj: '工业园区企业反映的 3 项收费',
        facts: '企业反映园区收取“综合服务费”、检测机构强制年度检测、协会会费与审批挂钩；经核查，服务费无收费依据，检测频次超出规定。',
        mats: ['企业座谈记录', '收费文件依据清单', '检测机构资质与频次规定'],
        options: [
          { n: '取消无依据收费，退还近一年费用', fx: { metrics: { biz: 1.6 }, stable: .8, perf: .8 }, out: '退费 86 万元，企业满意度回访明显提升，园区管委会作检讨。' },
          { n: '保留收费但公示标准', fx: { metrics: { biz: -.7 }, risk: .7 }, out: '公示后企业仍投诉到市营商办，被列入问题清单督办。' },
          { n: '收费转政府购买服务', fx: { metrics: { biz: 1.1, fiscal: -.5 }, perf: .6 }, out: '服务内容纳入财政预算购买，企业零负担，财政多一笔刚性支出。' }] },
      { name: '重点项目投资调度', from: '县重点项目办公室', obj: '年度 24 个重点项目投资完成率',
        facts: '上半年投资完成率 38%，低于时序进度；3 个项目因用地指标未落实停滞，2 个项目施工单位资金链紧张，1 个项目征地未完成。',
        mats: ['项目进度台账', '用地指标分配表', '施工单位履约情况'],
        options: [
          { n: '逐项对表：一项目一专班解难题', fx: { metrics: { gdp: 1.3 }, perf: .9 }, out: '用地指标调剂到位，2 个停滞项目复工，季度完成率追回时序。' },
          { n: '通报批评后进单位', fx: { perf: .4, stable: -.3 }, out: '通报后数据报表好看了，但现场进度无实质变化。' },
          { n: '调减年度投资目标', fx: { metrics: { gdp: -.6 }, perf: .2 }, out: '目标降了完成率升了，年终考核时被认定为目标管理不严。' }] },
    ],
    resource: [
      { name: '卫片违法占地处置', from: '自然资源执法监察大队', obj: '某建材厂占基本农田 2.3 亩建堆场',
        facts: '卫片图斑核查属实，企业称镇里口头同意先占后补；堆场已硬化地面，恢复耕种需破除硬化层；企业是镇里纳税大户。',
        mats: ['卫片图斑核查表', '土地利用现状图', '企业用地手续清单'],
        options: [
          { n: '依法立案，限期拆除复耕并处罚', fx: { metrics: { eco: 1.7 }, stable: -.5, perf: .8 }, out: '堆场拆除复耕，罚款 11 万元；镇里被约谈，违法占地势头刹住。' },
          { n: '补办农转用手续，罚款后保留', fx: { metrics: { eco: -1.3, gdp: .4 }, risk: 1.2 }, out: '基本农田补划手续繁琐未获批，图斑在' + DIVL.province + '核查中被挂牌。' },
          { n: '异地置换：企业迁至工业用地', fx: { metrics: { eco: 1.2, biz: .5 }, finance: -.03, perf: .7 }, out: '园区腾出地块承接，复耕与搬迁同步，企业生产未中断。' }] },
      { name: '征地补偿安置审核', from: '县土地储备中心', obj: '高铁站前广场项目 118 亩征地',
        facts: '补偿方案已公告，社保安置名额测算为 96 人，村里上报 121 人，多出人员多为嫁入未迁户与在校学生；青苗补偿有 7 户争议。',
        mats: ['征地补偿安置方案', '社保安置人员名单', '户籍与学籍证明'],
        options: [
          { n: '按政策逐人核定，争议户听证', fx: { stable: 1.5, perf: .8 }, out: '核定 101 人符合条件，听证后 7 户青苗争议解决，征地协议签订率 98%。' },
          { n: '按村里名单全额安置', fx: { stable: .7, risk: 1.1, finance: -.05 }, out: '多安置 20 人被审计指出，社保资金需追回，村干部被问责。' },
          { n: '暂缓征地，先做群众工作', fx: { stable: .3, metrics: { gdp: -.8 } }, out: '站前广场工期顺延两个月，市里调度会上被点名。' }] },
      { name: '规划指标调整论证', from: '某房地产开发企业', obj: '商住地块容积率 2.0 申请调至 2.6',
        facts: '企业以配建幼儿园、保障房为由申请调容；周边学校学位已紧张，交通影响评价显示路口饱和度将超 0.95；土地出让合同明确容积率上限。',
        mats: ['控规图则', '交通影响评价', '土地出让合同', '学位测算表'],
        options: [
          { n: '不予调整，配建义务按原合同履行', fx: { metrics: { eco: .9, welfare: .6 }, perf: .7, stable: -.2 }, out: '企业接受，幼儿园按期配建移交，周边居民无投诉。' },
          { n: '调容但补缴土地出让金并扩建学校', fx: { finance: .12, metrics: { gdp: .6, welfare: -.5 }, risk: .5 }, out: '补缴出让金 1800 万，但学位缺口扩大，交房时业主维权。' },
          { n: '直接批准调整', fx: { risk: 1.5, metrics: { gdp: .5 } }, out: '调容未补缴出让金被巡察发现，相关审批人员被调查。' }] },
      { name: '矿山生态修复验收', from: '县生态修复项目办', obj: '关闭矿山 3 处共 210 亩复绿工程',
        facts: '施工单位自报完成，第三方检测显示 2 处边坡未按设计削坡，覆土厚度不足；修复资金已拨付 80%，尾款待验收后支付。',
        mats: ['修复设计方案', '第三方检测报告', '资金拨付台账'],
        options: [
          { n: '不予验收，整改达标后付尾款', fx: { metrics: { eco: 1.5 }, perf: .8 }, out: '施工单位返工削坡补土，复检合格，尾款按约支付。' },
          { n: '先验收付款，问题边改边报', fx: { metrics: { eco: -.8 }, risk: 1 }, out: '雨季边坡滑塌冲毁农田，验收签字人员被追责。' },
          { n: '扣减尾款，剩余工程另行招标', fx: { metrics: { eco: 1, fiscal: .5 }, perf: .6 }, out: '扣款 60 万，剩余工程重新招标完成，工期延误一个月。' }] },
    ],
    housing: [
      { name: '施工许可证核发', from: '某建筑公司', obj: '商业综合体项目施工许可申请',
        facts: '施工图审查合格，建设资金到位证明为银行保函；消防设计审查尚未通过，企业称可与施工同步办理；安全监督手续齐全。',
        mats: ['施工图审查合格书', '资金到位证明', '消防设计审查受理单'],
        options: [
          { n: '消防审查通过后再发证，告知时限', fx: { stable: .9, perf: .7 }, out: '企业一月后补齐消防审查，许可证按期核发，无程序瑕疵。' },
          { n: '先发证，消防边施工边审', fx: { metrics: { biz: .6 }, risk: 1.2 }, out: '消防审查提出重大修改，地下层已施工部分返工，企业索赔。' },
          { n: '容缺受理并书面承诺补正', fx: { metrics: { biz: .9 }, perf: .6, risk: .4 }, out: '承诺期内补正到位，项目提前进场，营商环境评价加分。' }] },
      { name: '塔吊安全隐患处置', from: '群众举报（12345 转办）', obj: '在建住宅项目塔吊超载吊运',
        facts: '举报视频显示塔吊吊运整捆钢筋明显超载，司索工无证上岗；该项目上月刚因扬尘问题被通报；监理日志无相关记录。',
        mats: ['举报视频截图', '特种作业人员证书核查', '监理日志'],
        options: [
          { n: '停工整改，处罚施工与监理单位', fx: { stable: 1.4, perf: .9, metrics: { biz: -.4 } }, out: '停工 5 天整改，罚款 8 万元，无证人员清退，全县工地自查。' },
          { n: '约谈项目经理，限期自查', fx: { stable: -.6, risk: .9 }, out: '一月后复查仍发现违规吊运，举报人再次投诉到市里。' },
          { n: '全县在建项目拉网排查', fx: { stable: 1.2, perf: .8, finance: -.01 }, out: '排查 34 个工地，整改隐患 61 处，起重机械专项整治见效。' }] },
      { name: '老旧小区改造方案审定', from: '街道办事处', obj: '建于 1998 年的 6 栋楼改造',
        facts: '居民诉求集中在管网堵塞、加装电梯、停车位；加装电梯 2 个单元低层住户反对；改造资金 480 万，居民出资意愿低。',
        mats: ['居民意见征集表', '管网检测报告', '资金测算表'],
        options: [
          { n: '管网先行，电梯按单元协商推进', fx: { metrics: { welfare: 1.4 }, stable: 1.1, perf: .8 }, out: '管网改造完成，4 个单元电梯开工，反对单元保留协商通道。' },
          { n: '整体打包一次到位，强制推进电梯', fx: { metrics: { welfare: .8 }, stable: -1.3 }, out: '低层住户集体上访，工程停滞半月后重新协商。' },
          { n: '只做外立面刷白见效快', fx: { metrics: { welfare: -.6 }, perf: .2 }, out: '居民批评面子工程，管网问题依旧，满意度测评垫底。' }] },
      { name: '问题楼盘处置协调', from: '信访局转办', obj: '延期交房 8 个月的住宅项目（业主 420 户）',
        facts: '开发商挪用预售监管资金 2600 万用于其他项目，主体已封顶，剩余工程需 1800 万；业主群串联准备集体上访；银行按揭已放款。',
        mats: ['预售资金监管台账', '剩余工程量清单', '业主诉求登记'],
        options: [
          { n: '冻结监管账户，专班推进复工续建', fx: { stable: 1.7, perf: .9 }, out: '追回挪用资金 1900 万，施工单位垫资复工，承诺 5 个月内交房。' },
          { n: '约谈开发商限期自筹', fx: { stable: -.8, risk: .5 }, out: '开发商口头承诺无实际进展，业主集体到市政府上访。' },
          { n: '协调国企收购续建', fx: { stable: 1.2, finance: -.15, perf: .6 }, out: '城投公司接盘续建，财政承担部分差价，业主基本满意。' }] },
    ],
    finance: [
      { name: '预算编制审核', from: '教育部门', obj: '下年度部门预算申报 2.1 亿元',
        facts: '申报中培训费、会议费同比增长 40%，新建信息化平台与已有系统功能重叠；教师工资与生均经费为刚性，需足额保障；全县财力缺口 0.8 亿。',
        mats: ['部门预算申报表', '信息化项目清单', '刚性支出测算'],
        options: [
          { n: '保刚性压一般，砍重复信息化项目', fx: { metrics: { fiscal: 1.6 }, perf: .9 }, out: '核减 2600 万，教师工资足额列入，人大预算审查顺利通过。' },
          { n: '按申报数全额安排，缺口靠调入资金', fx: { metrics: { fiscal: -1.2 }, risk: .6 }, out: '年中库款紧张，调入资金未到位，多部门拨款排队。' },
          { n: '各部门等比例压减 8%', fx: { metrics: { fiscal: 1 }, stable: -.5, perf: .5 }, out: '一刀切伤及刚性项目，学校取暖费不足引发投诉。' }] },
      { name: '资金拨付审核', from: '县交通运输局', obj: '农村公路建设补助资金 900 万元拨付申请',
        facts: '工程进度监理报告显示完成 70%，申请拨付比例 90%；其中 2 条路验收资料缺失；施工单位农民工工资专户未足额缴存。',
        mats: ['监理进度报告', '验收资料清单', '农民工工资专户流水'],
        options: [
          { n: '按进度拨付 70%，补资料后再付余款', fx: { metrics: { fiscal: 1.2 }, perf: .8, stable: .4 }, out: '拨付 630 万，施工单位补齐验收资料并补缴工资保证金。' },
          { n: '按申请全额拨付保进度', fx: { metrics: { gdp: .5, fiscal: -.8 }, risk: 1 }, out: '超进度拨付被审计指出，2 条路质量问题整改无资金抓手。' },
          { n: '全部退回，资料齐全重新申报', fx: { metrics: { fiscal: .6 }, stable: -.7 }, out: '施工单位停工等款，农民工工资拖欠风险上升。' }] },
      { name: '隐性债务风险排查', from: '县债务管理办公室', obj: '平台公司存量债务 14.6 亿元',
        facts: '其中一年内到期 3.8 亿，平均利率 6.9%；平台经营性现金流仅能覆盖利息的 60%；2 笔债务涉及违规担保承诺函。',
        mats: ['债务台账', '平台财务报表', '担保承诺函复印件'],
        options: [
          { n: '置换高息债务+压减平台投资', fx: { metrics: { fiscal: 1.5 }, perf: .9 }, out: '置换 2.5 亿高息债，年节约利息 900 万，违规承诺函撤销。' },
          { n: '借新还旧维持周转', fx: { metrics: { fiscal: -.9 }, risk: .8 }, out: '债务规模继续滚动扩大，风险等级被上级列为黄色预警。' },
          { n: '注入土地资产做大平台报表', fx: { metrics: { fiscal: -.5 }, risk: 1.2 }, out: '资产注入手续不全，审计认定为虚增资产，融资被叫停。' }] },
      { name: '惠农补贴资金核查', from: '审计局移送', obj: '耕地地力保护补贴发放名单',
        facts: '抽查发现 37 户补贴面积大于确权面积，涉及金额 4.2 万元；2 名村干部亲属名下多报；补贴已通过一卡通发放到户。',
        mats: ['补贴发放清册', '土地确权数据', '一卡通流水'],
        options: [
          { n: '逐户核实追回，移送纪委处理村干部', fx: { metrics: { fiscal: .8 }, stable: .9, perf: .8 }, out: '追回多发补贴 3.9 万，2 名村干部受处分，公示名单接受监督。' },
          { n: '下年度补贴中抵扣，不再追回', fx: { risk: .7, perf: .2 }, out: '抵扣做法无政策依据，审计整改验收未通过。' },
          { n: '全县补贴数据与确权数据比对整改', fx: { metrics: { fiscal: 1.1 }, perf: .9, stable: .5 }, out: '比对发现问题数据 214 条全部修正，建立发放前比对机制。' }] },
    ],
    police: [
      { name: '连环入室盗窃案件侦办', from: '刑侦大队', obj: '一月内 3 起入室盗窃（同一小区）',
        facts: '作案手法均为技术开锁，涉案金额合计 6 万余元；小区监控有 2 处盲区；居民群恐慌，有人组织夜间自发巡逻。',
        mats: ['现场勘查记录', '监控调取清单', '被盗物品登记'],
        options: [
          { n: '成立专班，图侦+走访合成作战', fx: { metrics: { security: 1.8 }, stable: 1.2, perf: .9 }, out: '第 6 天锁定嫌疑人并抓获，追回赃物大部，居民送来锦旗。' },
          { n: '加强巡逻压发案，案件排队侦办', fx: { metrics: { security: .5 }, stable: -.6 }, out: '又发生一起，舆情发酵，市局挂牌督办。' },
          { n: '发布协查通报，发动群众提供线索', fx: { metrics: { security: 1.1 }, stable: .6, perf: .6 }, out: '群众提供关键线索，嫌疑人在邻县落网，盲区监控同步补装。' }] },
      { name: '工地纠纷警情处置', from: '110 指挥中心', obj: '施工方与村民因占地补偿对峙',
        facts: '村民 30 余人堵住工地大门，施工方强行进场发生推搡，1 人轻微伤；补偿标准争议属自然资源部门职责，镇政府人员在场协调。',
        mats: ['接处警记录', '征地补偿方案', '现场执法记录仪视频'],
        options: [
          { n: '控制现场防激化，移交属地与自然资源部门处置', fx: { stable: 1.4, perf: .8 }, out: '双方分离，镇政府当晚组织协商，补偿复核后村民撤离。' },
          { n: '现场拍板补偿标准息事宁人', fx: { stable: -.3, risk: 1.1 }, out: '公安越权定标准被投诉，后续同类项目都来找公安要价。' },
          { n: '以扰乱秩序为由带离村民代表', fx: { stable: -1.5, risk: .8 }, out: '矛盾激化，村民集体上访，执法行为被复议审查。' }] },
      { name: '电信诈骗预警劝阻', from: '反诈中心', obj: '辖区居民正向涉诈账户转账 18 万元',
        facts: '预警平台推送高危预警，当事人电话占线疑似被冒充公检法诈骗分子操控；其家属在外地，银行网点距派出所 2 公里。',
        mats: ['预警信息单', '当事人联系方式', '银行网点地址'],
        options: [
          { n: '民警上门+银行同步止付', fx: { metrics: { security: 1.5 }, stable: 1, perf: .9 }, out: '上门时当事人正在转账，成功劝阻并止付已转出的 5 万元。' },
          { n: '电话劝阻并短信提醒', fx: { metrics: { security: .3 }, stable: -.5 }, out: '当事人被诈骗分子洗脑拒接民警电话，18 万全部转出。' },
          { n: '联系家属共同劝阻', fx: { metrics: { security: 1.1 }, stable: .7, perf: .6 }, out: '女儿视频劝阻成功，老人醒悟，配合做了反诈宣传素材。' }] },
      { name: '重大活动安保方案', from: '县文旅局函请', obj: '万人音乐节安保（预计 1.2 万人）',
        facts: '活动场地为开放式广场，出入口 3 个；主办方安保力量 120 人，医疗点 2 处；天气预报活动日有雷阵雨；周边道路需临时管制。',
        mats: ['活动安全许可申请', '人流测算报告', '应急疏散预案'],
        options: [
          { n: '增派警力+分区限流+雨天预案', fx: { stable: 1.3, perf: .9, metrics: { security: 1 } }, out: '活动平稳结束，散场 40 分钟疏散完毕，无拥挤踩踏风险。' },
          { n: '按主办方方案备案，警力外围巡逻', fx: { stable: -.4, risk: .9 }, out: '降雨导致人群集中涌向出口，现场一度混乱，幸无伤亡。' },
          { n: '建议延期或缩减规模', fx: { stable: .6, metrics: { biz: -.6 }, perf: .5 }, out: '主办方缩减至 8000 人并加装疏散通道，活动顺利举办。' }] },
    ],
    org: [
      { name: '干部人事档案审核', from: '县教育局人事股', obj: '拟提拔副校长人选档案专审',
        facts: '档案中出生日期有涂改痕迹，参加工作时间与社保缴费记录差 8 个月；学历为在职研究生，学籍材料缺失学位授予决议复印件。',
        mats: ['干部人事档案', '社保缴费记录', '学历学位认证报告'],
        options: [
          { n: '退回补充认定材料，专审结论暂缓出具', fx: { perf: .8, exam: .7 }, out: '教育局补充原始户籍底册与学位材料，年龄认定以最早材料为准，程序合规。' },
          { n: '按档案记载直接出具审核意见', fx: { risk: 1.2, perf: .3 }, out: '上级巡察抽查发现年龄涂改未认定，审核人员被批评教育。' },
          { n: '联合人社、公安核查原始记录', fx: { perf: .9, exam: .8, stable: .3 }, out: '三方核查确认出生年月，档案问题清单销号，同类问题举一反三。' }] },
      { name: '考察材料整理归档', from: '干部科', obj: '3 名拟任科级干部考察材料',
        facts: '考察谈话记录 42 份，民主测评汇总表有 1 处涂改未签字确认；廉政意见已征求，纪委回复 1 人有信访反映正在初核。',
        mats: ['谈话记录', '民主测评汇总表', '纪委廉政意见回复函'],
        options: [
          { n: '涂改处重新核对签字，有反映的暂缓上会', fx: { perf: .9, exam: .8 }, out: '材料完整规范，2 人顺利上会，1 人待初核结论后再议，避免带病提拔。' },
          { n: '材料先行上会，问题会后补', fx: { risk: 1.3 }, out: '常委会上被指出材料瑕疵，议题被撤回，组织部门作说明。' },
          { n: '全部暂缓，等初核结束一并上会', fx: { perf: .4, stable: -.3 }, out: '岗位空缺延长两个月，用人单位多次催促，工作受影响。' }] },
      { name: '任前审核（职数与资格）', from: '县卫健委党组', obj: '拟任县医院院长人选任前审核',
        facts: '县医院为正科级事业单位，院长职数 1 名现空缺；拟任人选为副院长，任副职满 3 年，专业技术职称副高；但其配偶在该院药剂科任职，涉及任职回避。',
        mats: ['机构编制文件', '干部任免审批表', '任职回避申报表'],
        options: [
          { n: '审核通过，配偶岗位按回避规定调整', fx: { perf: .9, exam: .7, stable: .4 }, out: '配偶调至疾控中心，任职程序合规，医院班子配齐。' },
          { n: '回避问题不影响任职，直接批复', fx: { risk: 1.1 }, out: '职工举报院长配偶管药，巡察指出回避执行不到位。' },
          { n: '以回避为由否决人选，重新推荐', fx: { perf: .3, stable: -.5 }, out: '优秀人选被否，医院院长继续空缺，班子运转受影响。' }] },
      { name: '干部教育培训台账核查', from: '县委党校', obj: '科级干部年度培训学时统计',
        facts: '全县科级干部 386 人，网络培训学时达标率 92%；抽查发现 11 人存在代学刷课记录（同一 IP 多账号同时在线）；2 个单位未组织集中学习。',
        mats: ['培训学时导出表', '平台登录日志', '单位学习记录'],
        options: [
          { n: '代学学时清零重学，通报相关单位', fx: { perf: .8, exam: .7, stable: .3 }, out: '11 人重新完成学时，培训纪律明显好转，年终考核扣分兑现。' },
          { n: '学时数据直接上报，不核查', fx: { risk: .9 }, out: '上级抽查发现代学问题，全县培训工作被通报批评。' },
          { n: '只提醒不处理，下不为例', fx: { perf: .3, risk: .5 }, out: '刷课现象蔓延，下一期达标率数据失真更严重。' }] },
    ],
    discipline: [
      { name: '问题线索分类处置', from: '信访室移送', obj: '反映某局副局长违规经商办企业线索',
        facts: '举报称其配偶注册公司承揽该局信息化项目；工商登记显示配偶为公司监事，项目中标金额 86 万；该副局长分管信息化工作。',
        mats: ['举报材料', '工商登记信息', '项目招投标档案'],
        options: [
          { n: '初步核实：调取招投标与资金流水', fx: { perf: .9, exam: .8 }, out: '初核证实其参与评标打招呼，立案审查，项目重新招标。' },
          { n: '谈话提醒，要求配偶退出经营', fx: { risk: .9, perf: .3 }, out: '配偶名义退出但实际控制未变，二次举报后被上级督办。' },
          { n: '暂存待查，等巡察时一并处理', fx: { risk: .6, stable: -.3 }, out: '线索超期未处置被案件监督管理室预警通报。' }] },
      { name: '重点项目监督检查', from: '党风政风监督室', obj: '高标准农田建设项目招投标监督',
        facts: '项目分 6 个标段，中标单位中有 3 家注册地址相同、联系人电话一致；评标专家抽取记录齐全；投标保证金从同一账户转出。',
        mats: ['招投标文件', '投标保证金流水', '评标报告'],
        options: [
          { n: '叫停中标结果，调查围标串标', fx: { perf: .9, metrics: { fiscal: .8 }, exam: .7 }, out: '查实围标，3 家企业列入黑名单，项目重新招标节约资金 120 万。' },
          { n: '程序无瑕疵，正常推进', fx: { risk: 1.2, metrics: { fiscal: -.6 } }, out: '施工中偷工减料被举报，倒查发现围标，监督失职被问责。' },
          { n: '约谈招标代理与业主单位', fx: { perf: .5, risk: .4 }, out: '约谈后业主自查发现问题主动废标，重新组织招标。' }] },
      { name: '巡察整改督办', from: '县委巡察办', obj: '某乡镇巡察反馈 23 个问题整改',
        facts: '整改期限已过半，11 个问题已销号；村级工程未招投标、惠民资金发放不规范 2 个重点问题整改进展缓慢；乡镇称人手不足。',
        mats: ['巡察反馈意见', '整改台账', '销号佐证材料'],
        options: [
          { n: '现场督办+重点问题挂牌，约谈党委书记', fx: { perf: .9, stable: .7, exam: .6 }, out: '乡镇组建专班，重点问题半月内整改到位并建章立制。' },
          { n: '书面催办，延期一个月', fx: { perf: .3, risk: .5 }, out: '延期后仍未完成，巡察整改评估被评为不合格档次。' },
          { n: '直接问责乡镇分管领导', fx: { perf: .6, stable: -.4, exam: .5 }, out: '问责形成震慑，整改提速，但乡镇干部积极性受挫。' }] },
      { name: '廉政风险排查（关键岗位）', from: '派驻纪检监察组', obj: '行政审批局窗口岗位权力清单',
        facts: '梳理出审批事项 64 项，其中 9 项无明确办理时限，3 项需申请人重复提交材料；窗口人员与中介机构交往频繁，有群众反映“不找中介办不快”。',
        mats: ['权力清单', '办件时限统计', '群众满意度调查'],
        options: [
          { n: '推动时限公开+材料清单瘦身+轮岗', fx: { perf: .9, metrics: { biz: 1 }, stable: .6 }, out: '平均办理时限压缩 40%，中介代办现象明显减少，群众点赞。' },
          { n: '发廉政提醒函，组织观看警示片', fx: { perf: .4, exam: .4 }, out: '教育有触动，但流程堵点未改，投诉量无变化。' },
          { n: '暗访取证，查处吃拿卡要个案', fx: { perf: .8, stable: .8, exam: .6 }, out: '查实 1 名窗口人员收受中介好处费，严肃处理并全县通报。' }] },
    ],
    livelihood: [
      { name: '小学学位供给调度', from: '县教育局基教科', obj: '城南片区一年级学位缺口 310 个',
        facts: '新建小区集中交房，片区 2 所小学班额已达 50 人上限；新建学校主体完工，装修与设备采购需 4 个月；家长群情绪激动，要求就近入学。',
        mats: ['学龄人口摸底表', '新建校工程进度', '学位分配方案'],
        options: [
          { n: '扩班+校车分流至邻近学校+新建校提速', fx: { metrics: { welfare: 1.4 }, stable: 1.1, finance: -.02, perf: .8 }, out: '临时扩班 4 个，校车免费接送分流学生，新建校提前一学期投用。' },
          { n: '严格按户籍排序，落选统筹安排', fx: { stable: -1.2, perf: .3 }, out: '落选家长集体到教育局上访，舆情发酵后被迫调整方案。' },
          { n: '借用民办学校教室过渡一年', fx: { metrics: { welfare: 1 }, finance: -.04, stable: .6 }, out: '公办教师进驻民办校舍办学，家长基本接受，财政承担租金。' }] },
      { name: '医保基金监管核查', from: '县医保局基金监管科', obj: '某民营医院疑似过度诊疗',
        facts: '智能监控提示该院 CT 检查阳性率仅 18%，远低于同级医院；抽查病历发现 12 份存在分解收费；涉及医保基金约 23 万元。',
        mats: ['智能监控预警单', '抽查病历清单', '收费明细'],
        options: [
          { n: '全覆盖检查，违规费用追回并处罚', fx: { metrics: { fiscal: .9, welfare: .7 }, perf: .9 }, out: '追回基金 21 万，暂停医保结算 1 个月，全县医疗机构自查自纠。' },
          { n: '约谈院长，限期自查整改', fx: { perf: .4, risk: .5 }, out: '自查上报金额明显偏低，' + DIVL.city + '飞行检查时被查出大额违规。' },
          { n: '只处理抽查病历涉及费用', fx: { metrics: { fiscal: .4 }, perf: .5 }, out: '处理不彻底，同类问题在其他医院继续发生。' }] },
      { name: '根治欠薪专项行动', from: '人社局劳动监察大队', obj: '建筑工地拖欠 86 名农民工工资 142 万元',
        facts: '总包单位称建设单位未付工程款，建设单位称已按进度支付；工资保证金账户余额 60 万；工人扬言堵路讨薪，年关将至。',
        mats: ['欠薪人员花名册', '工程款支付凭证', '工资保证金账户信息'],
        options: [
          { n: '启动保证金先行垫付，同步追偿责任方', fx: { stable: 1.7, perf: .9, finance: -.06 }, out: '工人一月内拿到工资返乡，保证金向责任方追偿，项目列入重点监管。' },
          { n: '组织三方协商，分期支付', fx: { stable: .2, perf: .4 }, out: '协商两轮未果，工人到县政府门口聚集，属地紧急处置。' },
          { n: '移送公安以拒不支付劳动报酬立案', fx: { stable: .9, perf: .7, metrics: { biz: -.4 } }, out: '立案震慑下总包连夜筹款支付大部，剩余部分达成协议。' }] },
      { name: '养老机构安全与服务检查', from: '县民政局养老服务科', obj: '全县 9 家养老机构联合检查',
        facts: '1 家民办机构消防通道堆放杂物，2 家护理人员配比不达标，1 家食堂留样不规范；入住老人 640 人，家属投诉集中在护理质量。',
        mats: ['检查记录表', '护理人员花名册', '消防设施检测报告'],
        options: [
          { n: '隐患限期整改+护理培训+家属开放日', fx: { metrics: { welfare: 1.3 }, stable: .9, perf: .8 }, out: '消防隐患当场清除，护理员全员培训考核，家属满意度回升。' },
          { n: '对问题机构罚款并曝光', fx: { metrics: { welfare: .5 }, stable: -.4, perf: .5 }, out: '罚款后机构压缩成本，护理质量进一步下降，老人转出增多。' },
          { n: '关停最差的 1 家，分流老人', fx: { metrics: { welfare: .8 }, stable: -.6, finance: -.02 }, out: '老人分流至公办机构妥善安置，行业震动后整体整改提速。' }] },
    ],
  };
  /* 科员/工作人员层级任务：经办口径，不主持、不拍板 */
  PS.CLERK_TASKS = {
    org: [['干部档案审核', '逐卷核三龄两历，问题清单销号', { perf: .7, exam: .6 }],
      ['考察材料整理', '谈话记录、测评表归档核对', { perf: .7, exam: .5 }],
      ['任前审核材料准备', '职数核对、回避申报、廉政意见征求', { perf: .6, exam: .6 }],
      ['干部教育监督台账', '培训学时、提醒函询登记更新', { perf: .6, stable: .4 }]],
    discipline: [['线索台账登记', '信访举报件分类录入、编号流转', { perf: .7, exam: .5 }],
      ['谈话函询材料准备', '函询通知、说明材料整理归档', { perf: .6, exam: .5 }],
      ['廉政档案更新', '个人事项报告、处分决定入档', { perf: .6, stable: .4 }],
      ['巡察整改台账核对', '销号佐证材料逐项核对', { perf: .7, exam: .5 }]],
    police: [['接处警记录整理', '警情分类录入、回访登记', { perf: .7, metrics: { security: .6 } }],
      ['案件材料装订移送', '卷宗目录、证据清单核对', { perf: .6, exam: .5 }],
      ['巡防排班表编制', '网格巡逻班次与点位排布', { stable: .6, metrics: { security: .7 } }],
      ['矛盾纠纷排查登记', '社区走访、纠纷台账更新', { stable: .7, perf: .5 }]],
    finance: [['预算申报表初审', '科目、标准、人数逐项核对', { perf: .7, metrics: { fiscal: .7 } }],
      ['拨付凭证审核', '合同、验收单、发票三单匹配', { perf: .7, metrics: { fiscal: .6 } }],
      ['绩效目标表汇总', '部门绩效指标完整性审查', { perf: .6, exam: .5 }],
      ['债务台账更新', '到期债务、利率、担保逐笔登记', { metrics: { fiscal: .8 }, exam: .4 }]],
    develop: [['立项材料初审', '可研报告完整性、投资估算核对', { perf: .7, exam: .5 }],
      ['项目库台账维护', '储备项目进度、手续节点更新', { perf: .6, metrics: { gdp: .6 } }],
      ['投资完成数据汇总', '重点项目月报收集核验', { perf: .7, metrics: { gdp: .5 } }],
      ['涉企收费清单梳理', '收费依据、标准逐项标注', { metrics: { biz: .7 }, stable: .3 }]],
    resource: [['用地报件组卷', '勘测定界、补偿方案材料装订', { perf: .7, metrics: { eco: .5 } }],
      ['卫片图斑核查登记', '疑似违法图斑外业核查记录', { metrics: { eco: .8 }, perf: .5 }],
      ['不动产登记受理', '窗口收件、权属材料初审', { stable: .6, perf: .6 }],
      ['耕地保护台账更新', '占补平衡指标登记核销', { metrics: { eco: .7 }, exam: .4 }]],
    housing: [['施工许可材料初审', '图纸审查、资金证明清单核对', { perf: .7, metrics: { biz: .5 } }],
      ['工程巡查记录整理', '隐患清单、整改回复归档', { perf: .6, stable: .5 }],
      ['住房保障申请受理', '收入证明、轮候资格初审', { metrics: { welfare: .8 }, stable: .4 }],
      ['老旧小区民意征集', '入户问卷、意见汇总分类', { metrics: { welfare: .7 }, stable: .5 }]],
    livelihood: [['学位摸底数据汇总', '学龄人口、班额数据核对', { metrics: { welfare: .7 }, perf: .6 }],
      ['医保结算单据审核', '费用清单、病历抽查登记', { metrics: { fiscal: .6, welfare: .5 }, perf: .6 }],
      ['就业帮扶台账更新', '失业登记、岗位推荐记录', { stable: .6, metrics: { welfare: .7 } }],
      ['信访件登记转办', '来访登记、分类转办、回访', { stable: .7, perf: .5 }]],
    local: [['公文流转登记', '收发文编号、传阅催办', { perf: .6, exam: .5 }],
      ['会议记录整理', '纪要起草、议定事项台账', { perf: .6, exam: .5 }],
      ['督查事项跟踪', '重点工作进展收集汇总', { perf: .7, stable: .3 }],
      ['调研材料准备', '点位路线、汇报材料核对', { exam: .6, perf: .5 }]],
  };
  /* 办件变量池补短板: 每线新增6模板(审计原36件->90件) */
  const CASES_EXTRA = {"local": [{"name": "乡镇征地补偿复核", "from": "乡镇人民政府", "obj": "驻地乡道路拓宽涉及31户", "facts": "补偿标准已公示，5户对丈量面积有异议，施工队下月进场。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "逐户复测并公示结果", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "复测纠正2户面积误差，其余签字确认，工程按期进场。"}, {"n": "先施工后协调", "fx": {"perf": 0.3, "stable": -0.5}, "out": "作业面避开争议地块，遗留问题转包案，工期略延。"}, {"n": "超标准包干息访", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "当下平息，超标准部分被审计盯上，留下违规支出记录。"}]}, {"name": "村集体资产清查", "from": "县农业农村局", "obj": "3个村集体经营性资产", "facts": "清查发现2处集体门面房长期低价出租、合同未公开竞价。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "公开竞价重新发包并追缴差价", "fx": {"metrics": {"welfare": 1.2}, "stable": 0.6, "perf": 0.8, "exam": 0.4}, "out": "门面房租金翻倍入集体账户，村民代表大会通过整改报告。"}, {"n": "维持现状到期再说", "fx": {"perf": 0.3, "stable": -0.5}, "out": "低价合同继续履行，群众在村务公开栏前议论纷纷。"}, {"n": "默许村干部亲属续租", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "亲属低价续租被举报，纪委介入核查利益输送。"}]}, {"name": "安全生产隐患整改回头看", "from": "应急管理局", "obj": "前期挂牌的7处隐患点", "facts": "复查发现2处隐患反弹：一处消防通道再堵塞，一处危化仓库超量存放。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "挂牌督办限期整改并约谈负责人", "fx": {"metrics": {"security": 1.2}, "stable": 0.5, "perf": 0.8, "exam": 0.4}, "out": "7处隐患全部销号，约谈记录入企信用档案。"}, {"n": "发整改通知书了事", "fx": {"perf": 0.3, "stable": -0.5}, "out": "通知发了无人跟进，反弹隐患被上级督查发现。"}, {"n": "提前通知企业迎检", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "迎检造假被暗访拍到，通报批评并问责经办人。"}]}, {"name": "防汛物资储备核查", "from": "县防汛抗旱指挥部", "obj": "乡镇防汛仓库12座", "facts": "汛期将至，抽查发现3座仓库编织袋受潮、抽水泵2台无法启动。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "立即补充更换并逐库验收", "fx": {"metrics": {"security": 1.2}, "stable": 0.5, "perf": 0.8, "exam": 0.4}, "out": "物资全部达标，值班表与转移路线同步更新到村。"}, {"n": "报损后等上级拨付", "fx": {"perf": 0.3, "stable": -0.5}, "out": "汛期前物资缺口未补，指挥部调度会上被点名。"}, {"n": "虚报储备数量", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "台账与实物不符被巡察发现，防汛责任追究启动。"}]}, {"name": "村级换届信访核查", "from": "县委组织部转办", "obj": "2个村换届候选人资格争议", "facts": "村民反映候选人有违规经商问题，换届选举下月举行。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "联合核查并公开答复", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "核查属实取消资格，选举依法延期一月顺利完成。"}, {"n": "先选举后核查", "fx": {"perf": 0.3, "stable": -0.5}, "out": "当选后被取消资格，村里工作停摆一个月。"}, {"n": "压下信访不报", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "信访人越级上访，换届指导组被约谈。"}]}, {"name": "耕地保护田长制巡查", "from": "县自然资源局", "obj": "3个乡镇永久基本农田", "facts": "巡查发现疑似占用基本农田建养殖棚2处，面积约1.8亩。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "责令拆除复耕并追责监管责任", "fx": {"metrics": {"eco": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "养殖棚拆除复耕，田长巡查频次加密并留痕。"}, {"n": "罚款了事保留建筑", "fx": {"perf": 0.3, "stable": -0.5}, "out": "罚款后建筑仍在，卫片执法时被上级挂牌。"}, {"n": "帮养殖户补办手续掩盖", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "违规补证被审计发现，相关人员被处理。"}]}], "develop": [{"name": "政府投资项目超概算审查", "from": "县重点项目办公室", "obj": "文体中心项目超概算18%", "facts": "材料涨价与设计变更叠加，施工单位申请追加投资1200万。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "第三方评审后按程序调整概算", "fx": {"metrics": {"fiscal": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "评审核减310万，调整概算报人大备案后拨付。"}, {"n": "先拨付后补手续", "fx": {"perf": 0.3, "stable": -0.5}, "out": "资金先行拨付，审计指出程序倒置。"}, {"n": "默许拆分合同规避审批", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "拆分合同被巡察发现，项目负责人被约谈。"}]}, {"name": "招商承诺兑现核查", "from": "县招商服务中心", "obj": "3家企业反映奖补未兑现", "facts": "企业投产两年，约定设备补贴因财政紧张拖欠，拟迁往邻县。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "排定兑现计划并书面承诺期限", "fx": {"metrics": {"biz": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "分两期兑现并上门解释，企业打消外迁念头。"}, {"n": "口头安抚继续拖", "fx": {"perf": 0.3, "stable": -0.5}, "out": "企业在营商环境测评中打低分并向市里反映。"}, {"n": "新官不理旧账推诿", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "承诺不兑现被媒体曝光，招商信誉受损。"}]}, {"name": "专项债券项目申报", "from": "县发改局", "obj": "2027年专项债储备项目6个", "facts": "收益测算偏乐观，2个项目现金流覆盖倍数不足1.2。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "剔除不达标项目完善收益测算", "fx": {"metrics": {"fiscal": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "4个项目通过省级评审，申报质量获肯定。"}, {"n": "全部打包申报碰运气", "fx": {"perf": 0.3, "stable": -0.5}, "out": "2个项目被退回，申报窗口期被耽误。"}, {"n": "虚构收益数据", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "数据造假被财政部门核查，申报资格被暂停。"}]}, {"name": "能耗双控预警处置", "from": "市发改委转办", "obj": "高耗能企业能耗超进度", "facts": "两家企业上半年能耗达全年指标75%，下半年订单又创新高。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "一企一策节能改造与错峰生产", "fx": {"metrics": {"eco": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "节能改造后能耗回落，订单与指标双保。"}, {"n": "简单限电停产", "fx": {"perf": 0.3, "stable": -0.5}, "out": "企业停产投诉，产业链上下游受波及。"}, {"n": "帮企业瞒报能耗数据", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "瞒报被在线监测识破，企业与经办人双双被处理。"}]}, {"name": "涉企执法检查统筹", "from": "县优化营商环境办公室", "obj": "园区企业反映检查过频", "facts": "一月内同一企业迎检9次，多部门重复查同一事项。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "推行综合查一次并公示清单", "fx": {"metrics": {"biz": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "检查频次降六成，企业满意度回升。"}, {"n": "发文要求减少检查", "fx": {"perf": 0.3, "stable": -0.5}, "out": "文件发了执行走样，企业反映依旧。"}, {"n": "以检查名义吃拿卡要", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "执法人员被举报，纪委立案审查。"}]}, {"name": "产业园区低效用地盘活", "from": "开发区管委会", "obj": "闲置厂房与低效用地420亩", "facts": "3家企业圈地多年未投产，新项目无地可用。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "依法收回与腾笼换鸟并举", "fx": {"metrics": {"gdp": 1.0, "biz": 0.6}, "perf": 0.8, "exam": 0.4}, "out": "盘活260亩引入2个新项目，亩均税收提升。"}, {"n": "等企业自行处置", "fx": {"perf": 0.3, "stable": -0.5}, "out": "土地继续闲置，园区考核排名靠后。"}, {"n": "低价转让给关系户", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "低价转让被审计质疑国有资产流失。"}]}], "resource": [{"name": "耕地占补平衡指标核查", "from": "市自然资源局", "obj": "补充耕地项目3个", "facts": "验收后2年，部分地块撂荒长草，质量等别存疑。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "整改复耕并重新评定等别", "fx": {"metrics": {"eco": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "撂荒地块复耕种粮，指标库动态更新。"}, {"n": "维持验收结论", "fx": {"perf": 0.3, "stable": -0.5}, "out": "上级核查时被扣减指标，建设项目用地受影响。"}, {"n": "找人临时种草应付验收", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "造假被卫星影像比对识破，项目被撤销。"}]}, {"name": "不动产登记积压清理", "from": "县不动产登记中心", "obj": "历史遗留办证积压860件", "facts": "开发商手续不全与购房户办证诉求交织，信访量上升。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "分类处置：容缺受理与追缴并行", "fx": {"metrics": {"welfare": 1.2}, "stable": 0.6, "perf": 0.8, "exam": 0.4}, "out": "半年清理积压七成，信访量明显下降。"}, {"n": "按序排队慢慢办", "fx": {"perf": 0.3, "stable": -0.5}, "out": "积压继续增长，群众聚集登记大厅。"}, {"n": "收加急费优先办理", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "收费被举报，窗口人员被处理。"}]}, {"name": "矿业权延续审查", "from": "市自然资源局", "obj": "石灰石矿采矿权延续申请", "facts": "矿山生态修复保证金未足额缴存，周边村民反映粉尘污染。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "补缴保证金与环保整改达标后延续", "fx": {"metrics": {"eco": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "企业补缴并升级除尘设备，延续获批。"}, {"n": "先延续后整改", "fx": {"perf": 0.3, "stable": -0.5}, "out": "整改无期限拖延，村民持续投诉。"}, {"n": "收受企业好处放宽审查", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "审查人员被留置，矿业权延续被撤销。"}]}, {"name": "林地占用审批核查", "from": "县林业局", "obj": "光伏项目占用林地申请", "facts": "项目选址涉及公益林边缘地带，生态影响评估不充分。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "调整选址避让公益林", "fx": {"metrics": {"eco": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "项目改址后顺利获批，生态红线未碰。"}, {"n": "按原方案上报", "fx": {"perf": 0.3, "stable": -0.5}, "out": "被省级退回，项目工期延误半年。"}, {"n": "把公益林调出图斑", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "违规调图被国家林草局督查发现问责。"}]}, {"name": "土地出让金催缴", "from": "县土地储备中心", "obj": "2宗地块出让金拖欠", "facts": "开发商以市场下行为由拖欠出让金1.4亿，项目已开工预售。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "依法催缴并限制预售许可延续", "fx": {"metrics": {"fiscal": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "分期缴清并缴纳滞纳金，购房户权益保住。"}, {"n": "口头催促不采取措施", "fx": {"perf": 0.3, "stable": -0.5}, "out": "拖欠扩大，财政收入缺口加剧。"}, {"n": "私下减免滞纳金", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "减免无依据被审计指出，相关人员被处理。"}]}, {"name": "闲置土地处置认定", "from": "县自然资源局执法队", "obj": "闲置土地5宗共310亩", "facts": "2宗因政府规划调整闲置，3宗企业自身原因闲置超2年。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "分类认定：政府原因延期企业原因收回", "fx": {"metrics": {"gdp": 1.0, "biz": 0.6}, "perf": 0.8, "exam": 0.4}, "out": "依法收回2宗，规划调整的完善手续。"}, {"n": "全部延期处理", "fx": {"perf": 0.3, "stable": -0.5}, "out": "闲置土地被省级通报，处置率考核扣分。"}, {"n": "帮企业伪造动工痕迹", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "假动工被卫片识破，执法人员被问责。"}]}], "housing": [{"name": "保交楼项目资金监管", "from": "县住建局", "obj": "停工住宅项目2个", "facts": "预售资金监管账户余额不足以完成剩余工程，购房户多次聚集。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "专班进驻封闭运行监管资金", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "引入纾困资金复工，首批楼栋年底交付。"}, {"n": "协调开发商自筹", "fx": {"perf": 0.3, "stable": -0.5}, "out": "自筹无果继续停工，聚集事件升级。"}, {"n": "挪用其他项目监管资金", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "挪用被审计发现，监管人员被立案。"}]}, {"name": "物业纠纷调解", "from": "街道办事处转办", "obj": "老旧小区物业费收缴争议", "facts": "物业服务缩水与业主拒缴互为因果，电梯维保欠费停运风险。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "第三方评估服务等级并重新定价", "fx": {"metrics": {"welfare": 1.2}, "stable": 0.6, "perf": 0.8, "exam": 0.4}, "out": "质价相符方案获业主大会通过，电梯恢复维保。"}, {"n": "简单要求业主缴费", "fx": {"perf": 0.3, "stable": -0.5}, "out": "矛盾激化，业主集体到区政府反映。"}, {"n": "偏袒物业公司打压业主代表", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "偏袒行为被曝光，街道干部被约谈。"}]}, {"name": "燃气安全专项整治", "from": "县住建局燃气办", "obj": "餐饮场所燃气报警器安装", "facts": "抽查60家餐饮，23家报警器未通电或超期未检。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "限期整改并联合执法复查", "fx": {"metrics": {"security": 1.2}, "stable": 0.5, "perf": 0.8, "exam": 0.4}, "out": "全部整改到位，建立月度巡查台账。"}, {"n": "发通知自查自报", "fx": {"perf": 0.3, "stable": -0.5}, "out": "自报全合格，复查仍发现多家问题。"}, {"n": "提前泄露检查名单", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "泄密被举报，执法公信力受损。"}]}, {"name": "违法建设拆除认定", "from": "县城管局", "obj": "城乡结合部违建厂房3处", "facts": "违建存在多年并出租经营，业主称有历史审批手续但拿不出。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "依法认定并组织听证后拆除", "fx": {"metrics": {"eco": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "听证后业主自行拆除，腾出土地复绿。"}, {"n": "罚款保留使用", "fx": {"perf": 0.3, "stable": -0.5}, "out": "违建继续出租，周边群众效仿抢建。"}, {"n": "收好处出具合规证明", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "虚假证明被纪委查实，干部被处分。"}]}, {"name": "保障性住房分配审核", "from": "县住建局住房保障中心", "obj": "公租房申请家庭420户", "facts": "大数据比对发现17户名下有车有房仍在轮候，群众质疑公平。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "清退不符合并公示轮候顺序", "fx": {"metrics": {"welfare": 1.2}, "stable": 0.6, "perf": 0.8, "exam": 0.4}, "out": "清退17户，公示后质疑声平息。"}, {"n": "维持轮候名单不变", "fx": {"perf": 0.3, "stable": -0.5}, "out": "不符合家庭分到房被曝光，引发舆情。"}, {"n": "为关系户插队分配", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "插队被举报，分配结果被撤销并问责。"}]}, {"name": "工程款拖欠农民工工资", "from": "县人社局转办", "obj": "在建项目拖欠工资380万", "facts": "总包称建设单位未付进度款，农民工围堵项目部讨薪。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "启用工资保证金先行垫付并追偿", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "工资一月内发放，建设单位被记入信用档案。"}, {"n": "让农民工走仲裁程序", "fx": {"perf": 0.3, "stable": -0.5}, "out": "仲裁周期长，讨薪事件升级为群体事件。"}, {"n": "压农民工签低额和解", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "克扣工资被曝光，项目被停工整改。"}]}], "finance": [{"name": "审计整改销号督办", "from": "县审计局", "obj": "上年度审计指出问题23个", "facts": "整改期限将至，5个问题仍未销号，其中2个涉及资金追回。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "逐项督办并约谈责任单位", "fx": {"metrics": {"fiscal": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "23个问题全部销号，追回资金入账。"}, {"n": "延期整改报备", "fx": {"perf": 0.3, "stable": -0.5}, "out": "审计整改被上级通报，考核扣分。"}, {"n": "虚假整改应付销号", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "假整改被回头看识破，责任人被问责。"}]}, {"name": "政府债务风险化解", "from": "县财政局债务科", "obj": "平台公司到期债务兑付", "facts": "平台一笔债券下月到期，再融资受阻，存在违约风险。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "资产盘活与展期谈判双线推进", "fx": {"metrics": {"fiscal": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "成功展期并盘活资产偿还部分本金，未发生违约。"}, {"n": "借新还旧滚动", "fx": {"perf": 0.3, "stable": -0.5}, "out": "债务规模继续膨胀，风险等级上调。"}, {"n": "违规担保承诺兜底", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "违规担保被财政部通报，相关人员被处理。"}]}, {"name": "预算绩效评价结果运用", "from": "县财政局绩效科", "obj": "重点项目绩效评价12个", "facts": "3个项目绩效评价差，资金使用效益低，部门仍申请增资。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "评价结果与预算安排挂钩削减", "fx": {"metrics": {"fiscal": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "低效项目预算削减三成，资金转投民生短板。"}, {"n": "评价归评价预算照旧", "fx": {"perf": 0.3, "stable": -0.5}, "out": "绩效评价流于形式被人大质询。"}, {"n": "干预评价机构改分", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "改分被举报，评价结果作废重评。"}]}, {"name": "政府采购投诉处理", "from": "县财政局采购办", "obj": "信息化项目采购投诉", "facts": "落标供应商投诉评分标准倾向特定品牌，项目急需上线。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "暂停采购核查评分标准", "fx": {"metrics": {"biz": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "核查属实修改标准重新招标，项目延期但合规。"}, {"n": "驳回投诉强行推进", "fx": {"perf": 0.3, "stable": -0.5}, "out": "供应商提起行政诉讼，项目被法院叫停。"}, {"n": "私下安抚投诉人撤诉", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "利益交换被录音曝光，采购办负责人被查。"}]}, {"name": "国有资产处置审批", "from": "县国资中心", "obj": "闲置办公楼处置申请", "facts": "资产评估价明显低于市场价，拟协议转让给一家民企。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "公开挂牌竞价处置", "fx": {"metrics": {"fiscal": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "竞价成交价高出评估价四成，收入全额入国库。"}, {"n": "按评估价协议转让", "fx": {"perf": 0.3, "stable": -0.5}, "out": "低价转让被群众举报，国有资产流失质疑发酵。"}, {"n": "评估机构配合压价", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "压价评估被查实，交易被撤销。"}]}, {"name": "惠企资金兑付审核", "from": "县财政局企业科", "obj": "惠企奖补资金申请86家", "facts": "大数据比对发现4家企业重复申报同一项目补贴。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "剔除重复申报并追回已拨付", "fx": {"metrics": {"biz": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "重复资金追回，其余82家一月内兑付到位。"}, {"n": "全部拨付事后核查", "fx": {"perf": 0.3, "stable": -0.5}, "out": "重复资金流失，审计指出审核把关不严。"}, {"n": "为熟悉企业放宽审核", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "放宽审核被巡察发现，干部被提醒谈话。"}]}], "police": [{"name": "涉警舆情处置", "from": "市公安局宣传处转办", "obj": "执法视频在网上传播", "facts": "一段截取的执法视频引发热议，完整记录显示执法合规但言语生硬。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "公开完整记录并规范执法用语培训", "fx": {"metrics": {"security": 1.2}, "stable": 0.5, "perf": 0.8, "exam": 0.4}, "out": "舆情平息，执法规范化培训全警覆盖。"}, {"n": "删帖压热度不回应", "fx": {"perf": 0.3, "stable": -0.5}, "out": "越压越热，媒体跟进报道质疑执法。"}, {"n": "处分当事民警平息舆论", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "无过错处分寒了民警心，队伍士气受挫。"}]}, {"name": "限期破案命案积案", "from": "市公安局刑侦支队", "obj": "命案积案攻坚专班", "facts": "一起15年前命案有新线索，家属多年上访要求破案。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "专班攻坚DNA比对与走访并行", "fx": {"metrics": {"security": 1.2}, "stable": 0.5, "perf": 0.8, "exam": 0.4}, "out": "嫌疑人落网，家属送锦旗，积案清零再进一步。"}, {"n": "常规排队侦查", "fx": {"perf": 0.3, "stable": -0.5}, "out": "线索窗口期错过，家属继续上访。"}, {"n": "刑讯逼供凑证据", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "非法证据被排除，办案人员被追责。"}]}, {"name": "电信诈骗资金返还", "from": "县公安局反诈中心", "obj": "冻结涉案资金返还受害人", "facts": "冻结账户资金权属复杂，37名受害人等待返还已半年。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "逐笔核权属公示后返还", "fx": {"metrics": {"welfare": 1.2}, "stable": 0.6, "perf": 0.8, "exam": 0.4}, "out": "首批返还210万，受害人签署确认书。"}, {"n": "等案件全部办结再返", "fx": {"perf": 0.3, "stable": -0.5}, "out": "等待无期，受害人集体到局里反映。"}, {"n": "截留返还资金作办案经费", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "截留被审计发现，负责人被处分。"}]}, {"name": "交通亡人事故深度调查", "from": "市公安局交警支队", "obj": "国道亡人事故3起", "facts": "同一路段半年3起亡人事故，群众质疑道路设计与限速设置。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "联合交通部门隐患治理", "fx": {"metrics": {"security": 1.2}, "stable": 0.5, "perf": 0.8, "exam": 0.4}, "out": "增设隔离与信号灯，路段事故归零。"}, {"n": "只处理驾驶人责任", "fx": {"perf": 0.3, "stable": -0.5}, "out": "隐患未除再发事故，政府被约谈。"}, {"n": "压事故数据不报", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "瞒报被上级核查发现，交警负责人被问责。"}]}, {"name": "未成年人保护警情处置", "from": "县公安局治安大队", "obj": "校园周边欺凌警情", "facts": "视频显示多名学生围殴同学，家长要求严惩，涉事者均未成年。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "依法处置并联动学校家庭干预", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "涉事学生接受矫治教育，被害学生获心理援助。"}, {"n": "简单批评教育放人", "fx": {"perf": 0.3, "stable": -0.5}, "out": "家长不满上网曝光，舆情发酵。"}, {"n": "超范围公开未成年人信息", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "信息泄露被投诉，民警被处分。"}]}, {"name": "重点场所治安清查", "from": "县公安局治安大队", "obj": "娱乐场所涉黄涉赌线索", "facts": "群众多次举报某KTV涉赌，前期检查均无果，疑有通风报信。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "异地警力突击清查", "fx": {"metrics": {"security": 1.2}, "stable": 0.5, "perf": 0.8, "exam": 0.4}, "out": "查获赌博团伙，通风报信辅警被清除。"}, {"n": "常规检查走过场", "fx": {"perf": 0.3, "stable": -0.5}, "out": "线索继续发酵，群众对公安信任下降。"}, {"n": "收保护费放任经营", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "保护伞被纪委查实，涉案民警被双开。"}]}], "org": [{"name": "干部考察信访核查", "from": "市委组织部干部科", "obj": "拟提拔干部考察期间信访", "facts": "考察对象被反映违规经商，提拔程序已进入公示前环节。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "暂停程序核查信访问题", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "核查不属实恢复程序，举报人获书面答复。"}, {"n": "先提拔后核查", "fx": {"perf": 0.3, "stable": -0.5}, "out": "提拔后问题查实，干部被免职并追责考察组。"}, {"n": "压下信访不登记", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "信访件被上级转办督办，组织部被通报。"}]}, {"name": "干部档案涂改核查", "from": "县委组织部档案室", "obj": "档案专项审核发现涂改", "facts": "3名干部档案出生年月有涂改痕迹，涉及退休时间认定。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "调查认定并按最先最早原则处理", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "涂改责任查清，年龄认定依法依规更正。"}, {"n": "按涂改后年龄认定", "fx": {"perf": 0.3, "stable": -0.5}, "out": "违规认定被巡察发现，档案管理被通报。"}, {"n": "帮干部再次涂改掩盖", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "二次涂改被查实，档案员与干部双双被处理。"}]}, {"name": "职级并行晋升审核", "from": "县委组织部公务员科", "obj": "一级主任科员晋升审核", "facts": "符合年限者多职数少，老同志与年轻骨干竞争同一职数。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "量化评分公开排序", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "评分公开透明，未晋升者心服口服。"}, {"n": "论资排辈一刀切", "fx": {"perf": 0.3, "stable": -0.5}, "out": "年轻骨干积极性受挫，队伍活力下降。"}, {"n": "照顾关系户跳过排序", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "跳队被举报，晋升结果被撤销。"}]}, {"name": "公务员招录资格审查", "from": "市委组织部公务员科", "obj": "招录资格复审争议", "facts": "考生专业名称与目录相近但不一致，资格认定引发争议。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "按专业目录与课程比对认定", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "认定标准公开，后续招录统一口径。"}, {"n": "一律从严取消资格", "fx": {"perf": 0.3, "stable": -0.5}, "out": "考生行政复议，招录进度受影响。"}, {"n": "为特定考生放宽口径", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "放宽被其他考生举报，招录公平受质疑。"}]}, {"name": "人才引进待遇兑现", "from": "县委组织部人才办", "obj": "引进博士安家补贴拖欠", "facts": "3名引进人才补贴拖欠一年，其中1人考虑离职去高校。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "协调财政优先兑现并兑现承诺", "fx": {"metrics": {"biz": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "补贴到账，人才安心留下并牵头新项目。"}, {"n": "口头安抚等预算", "fx": {"perf": 0.3, "stable": -0.5}, "out": "人才流失，引进政策信誉受损。"}, {"n": "挪用人才专项资金", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "挪用被审计发现，人才办负责人被问责。"}]}, {"name": "干部兼职清理", "from": "市委组织部干部监督科", "obj": "领导干部企业兼职排查", "facts": "排查发现5名干部在协会企业兼职取酬，2人未报批。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "清理规范并追缴违规取酬", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "兼职全部清理，违规取酬上缴国库。"}, {"n": "补办报批手续了事", "fx": {"perf": 0.3, "stable": -0.5}, "out": "兼职取酬继续，巡察时被点名。"}, {"n": "瞒报兼职情况", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "瞒报被大数据比对识破，干部被处分。"}]}], "discipline": [{"name": "实名举报核查", "from": "县纪委监委信访室", "obj": "实名举报村干部截留补贴", "facts": "举报人实名反映并提供转账记录，要求反馈结果。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "快查快结并向举报人反馈", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "截留属实村干部被处分，补贴补发到户。"}, {"n": "转乡镇自行处理", "fx": {"perf": 0.3, "stable": -0.5}, "out": "乡镇护短拖延，举报人越级上访。"}, {"n": "泄露举报人信息", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "举报人遭报复，纪检干部被追责。"}]}, {"name": "容错纠错认定", "from": "县纪委监委案件审理室", "obj": "改革试点失误容错申请", "facts": "干部在招商试点中因政策理解偏差造成损失，无私利。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "按三个区分开来认定容错", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "容错认定通过，干部卸下包袱继续改革。"}, {"n": "一律追责问责", "fx": {"perf": 0.3, "stable": -0.5}, "out": "干部畏首畏尾，改革试点停滞。"}, {"n": "借容错之名包庇违纪", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "包庇被上级复查纠正，审理人员被约谈。"}]}, {"name": "吃空饷专项清理", "from": "县纪委监委党风政风室", "obj": "机关事业单位吃空饷排查", "facts": "大数据比对发现4人长期不上班领工资，其中1人已出国。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "清退追缴并追究单位责任", "fx": {"metrics": {"fiscal": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "空饷追回，单位负责人被问责，考勤制度重建。"}, {"n": "停发工资不追缴", "fx": {"perf": 0.3, "stable": -0.5}, "out": "已领空饷流失，群众质疑处理偏轻。"}, {"n": "帮吃空饷人员补考勤记录", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "造假记录被查实，相关人员被处分。"}]}, {"name": "违规经商办企业核查", "from": "市纪委监委监督检查室", "obj": "领导干部配偶经商核查", "facts": "干部配偶企业承接本单位项目，干部称已回避但签字记录存疑。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "调取审批记录核查回避真实性", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "回避造假查实，干部被处分项目重新招标。"}, {"n": "采信干部书面说明", "fx": {"perf": 0.3, "stable": -0.5}, "out": "说明与记录矛盾被巡察发现，监督失职被通报。"}, {"n": "提前通风让干部补手续", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "通风报信被查实，纪检干部被处理。"}]}, {"name": "巡察移交线索处置", "from": "县委巡察办移交", "obj": "巡察移交问题线索18件", "facts": "线索涉及工程招投标围标串标，时间跨度5年。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "分类处置重点线索提级办理", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "围标团伙被查，招投标制度漏洞堵上。"}, {"n": "全部转乡镇纪委", "fx": {"perf": 0.3, "stable": -0.5}, "out": "基层办案力量不足，线索久拖不结。"}, {"n": "选择性处置避重就轻", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "避重就轻被上级巡视发现，纪委被约谈。"}]}, {"name": "澄清正名工作", "from": "县纪委监委信访室", "obj": "不实举报澄清申请", "facts": "干部被恶意举报经核查不属实，提拔受影响要求澄清。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "召开澄清会并书面正名", "fx": {"stable": 1.2, "perf": 0.8, "exam": 0.4}, "out": "澄清正名后干部提拔程序恢复，诬告者被处理。"}, {"n": "核查不属实即结案", "fx": {"perf": 0.3, "stable": -0.5}, "out": "干部背着包袱工作，干事积极性受挫。"}, {"n": "以澄清之名打击举报人", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "正常举报人被打压，信访渠道信任受损。"}]}], "livelihood": [{"name": "低保错保漏保核查", "from": "县民政局社会救助科", "obj": "低保动态管理核查", "facts": "大数据比对发现错保11户漏保9户，群众反映优亲厚友。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "逐户核查清退错保补录漏保", "fx": {"metrics": {"welfare": 1.2}, "stable": 0.6, "perf": 0.8, "exam": 0.4}, "out": "错保清退漏保补录，名单公示接受监督。"}, {"n": "维持名单年底再调", "fx": {"perf": 0.3, "stable": -0.5}, "out": "错保继续领钱被曝光，民政公信力受损。"}, {"n": "村干部亲属继续吃低保", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "优亲厚友查实，村干部被处分。"}]}, {"name": "医保基金欺诈骗保核查", "from": "市医保局基金监管科", "obj": "定点药店串换药品线索", "facts": "数据分析显示某药店医保刷卡异常集中，疑串换保健品。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "飞行检查并暂停医保结算", "fx": {"metrics": {"welfare": 1.2}, "stable": 0.6, "perf": 0.8, "exam": 0.4}, "out": "查实串换追回基金，药店被解除协议。"}, {"n": "约谈提醒了事", "fx": {"perf": 0.3, "stable": -0.5}, "out": "串换继续，基金流失扩大。"}, {"n": "收好处费压下线索", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "监管人员被查，线索转纪委立案。"}]}, {"name": "学位预警与招生秩序", "from": "县教育局基础教育科", "obj": "城区小学学位紧张预警", "facts": "新建小区入住集中，片区小学超额招生压力大，家长焦虑。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "扩班与分流方案提前公示", "fx": {"metrics": {"welfare": 1.2}, "stable": 0.6, "perf": 0.8, "exam": 0.4}, "out": "新增学位900个，招生秩序平稳。"}, {"n": "超大班额硬塞", "fx": {"perf": 0.3, "stable": -0.5}, "out": "班额超标被家长投诉，教学质量下降。"}, {"n": "择校收费暗箱操作", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "收费被举报，校长被免职。"}]}, {"name": "养老机构安全检查", "from": "县民政局养老服务科", "obj": "民办养老机构消防隐患", "facts": "检查发现2家机构消防通道堵塞、夜间值班缺岗。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "限期整改并暂停收住新老人", "fx": {"metrics": {"security": 1.2}, "stable": 0.5, "perf": 0.8, "exam": 0.4}, "out": "整改验收合格恢复收住，家属放心。"}, {"n": "发整改通知不复查", "fx": {"perf": 0.3, "stable": -0.5}, "out": "隐患未除，消防部门检查时被挂牌。"}, {"n": "提前通知机构应付检查", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "应付检查被暗访曝光，民政干部被约谈。"}]}, {"name": "职业打假消费维权处置", "from": "县市场监管局消保科", "obj": "职业打假人集中投诉", "facts": "同一打假人就标签瑕疵投诉40家小商户索赔，商户叫苦。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "依法区分惩罚性赔偿适用情形", "fx": {"metrics": {"biz": 1.2}, "perf": 0.8, "exam": 0.4}, "out": "支持正当维权遏制恶意索赔，商户规范标签。"}, {"n": "一律支持索赔", "fx": {"perf": 0.3, "stable": -0.5}, "out": "小商户不堪其扰，营商环境受损。"}, {"n": "与打假人分成撤诉", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "分成被录音曝光，执法人员被立案。"}]}, {"name": "食品安全抽检不合格处置", "from": "县市场监管局食品科", "obj": "抽检不合格食品核查处置", "facts": "3批次食品添加剂超标，涉及2家本地生产企业。", "mats": ["来文与台账", "核查记录", "相关政策依据"], "options": [{"n": "责令召回并立案查处", "fx": {"metrics": {"security": 1.2}, "stable": 0.5, "perf": 0.8, "exam": 0.4}, "out": "问题食品召回销毁，企业整改后复检合格。"}, {"n": "只罚款不召回", "fx": {"perf": 0.3, "stable": -0.5}, "out": "问题食品继续流通，消费者投诉升级。"}, {"n": "帮企业改抽检结果", "fx": {"perf": 0.5, "risk": 1.6, "stable": -0.7}, "out": "改结果被上级复检识破，监管人员被处理。"}]}]};
  Object.keys(CASES_EXTRA).forEach(k=>{PS.CASES[k]=(PS.CASES[k]||[]).concat(CASES_EXTRA[k]);});
  PS.LINE_ORDER.forEach(k => { PS.LINES[k].cases = PS.CASES[k] || []; });

  /* 转 NPC 的岗位类别：没有完整业务循环，不开放给玩家 */
  PS.NPC_RE = /法院|检察院|宣传部|统战|政法委|人大|政协|总工会|团委|团县委|妇联|工商联|党校|融媒体|国企|国有企业|开发区|新区管委会|交通运输局|交通局|水利局|农业农村局|商务局|工信|工业和信息化|科技局|生态环境局|应急管理局|审计局|市场监督|统计局|司法局|退役军人|医疗保障局|医保局|城市管理局|城管|林业局|政务服务|投资促进|招商局|秘书长|党委办公室|县委办|市委办|政策研究室|改革委员会办公室|网信|编办|巡察办|直属机关工委|参事|调研员|专委|文联|科协|残联|红十字/;

  /* 按职务/单位文本判定业务线与建设权限。返回 null = NPC 岗位（不进任职池）。
     curLine：本机关/市局等泛称岗位继承当前业务线；当前已是 NPC 岗则泛称也关闭。 */
  PS.classifyText = function (title, org, sec, level, curLine) {
    const t = String(title || ''), o = String(org || ''), s = String(sec || '');
    const x = t + '|' + o + '|' + s;
    const lv = level || 0;
    const mk = (line, perm, role) => ({ line, perm: perm || PS.LINES[line].perm, role: role || PS.LINES[line].name });
    if (lv >= 10) return mk('local', 'decide', '中央层领导职务');
    if (/团县委|团市委|团省委|团区委|共青团|妇联|妇女联合会|总工会|工商联|工商业联合会|人民法院|人民检察院|法院|检察院|宣传部|统战部|统一战线|政法委|人大|政协|党校|融媒体/.test(x)) return null;
    if (/公安局|公安厅|公安部|派出所|警察|交警|刑侦|治安大队|禁毒/.test(x)) return mk('police', 'none', '公安岗');
    if (/纪委|纪检|监察|巡察组/.test(x) && !/巡察办/.test(x)) return mk('discipline', 'none', '纪检岗');
    if (/组织部|干部科|干部处|人才工作/.test(x)) return mk('org', 'none', '组织岗');
    if (/发展和改革|发改委|发改局/.test(x)) return mk('develop', 'approve', '发改岗');
    if (/自然资源|规划局|国土/.test(x)) return mk('resource', 'undertake', '自然资源岗');
    if (/住房和城乡|住建|建设局/.test(x)) return mk('housing', 'undertake', '住建岗');
    if (/财政局|财政厅|财政部|预算科/.test(x)) return mk('finance', 'undertake', '财政岗');
    if (/教育局|教育厅|教育部|卫生健康|卫健|民政局|民政厅|人力资源和社会保障|人社局|人社厅|信访局|就业/.test(x))
      return mk('livelihood', 'undertake', '民生岗');
    /* 地方主官与分管副职：decide */
    if (/党委书记|党工委书记|县委书记|区委书记|市委书记|省委书记|直辖市委书记/.test(t)) return mk('local', 'decide', '党委主官');
    if (/(^|[^副])(县长|区长|市长|省长|州长|旗长)$/.test(t) || /人民政府.*(县长|区长|市长|省长)/.test(x)) return mk('local', 'decide', '政府主官');
    if (/副县长|副区长|副市长|副省长|常务副|党委副书记|市委副书记|省委副书记|区委副书记|县委副书记/.test(t))
      return mk('local', 'decide', '分管副职');
    /* FIX1228B: 班子常委/委员归地方综合线,不得因异地泛称继承旧业务线 */
    if (/(省委|市委|县委|区委|州委|党委)常委/.test(t.replace(/^(异地|外省|邻县|邻市|挂职|交流)/, '')))
      return mk('local', 'decide', '党委常委');
    if (/乡镇长|乡长|镇长|街道办主任|街道办事处主任/.test(t)) return mk('local', 'organize', '乡镇主官');
    if (/副乡镇长|副乡长|副镇长|街道办副主任|乡镇党委委员|乡镇|街道/.test(x)) return mk('local', 'organize', '乡镇街道岗');
    if (/政府办公室|政府办/.test(x)) return mk('local', 'undertake', '政府办督办岗');
    if (PS.NPC_RE.test(x)) return null;
    /* 泛称岗位（本机关/市局/省厅/交流）：继承当前业务线，权限按该线 */
    if (/本机关|市局|省厅|省直|上级|交流|异地|外省|邻县|邻市|主任科员|副科长|科长|副局长|局长|副处长|处长|副厅长|厅长|部委|中央|部长|副部长|司长/.test(x)) {
      if (curLine && PS.LINES[curLine]) return mk(curLine, null, PS.LINES[curLine].name + '（本系统）');
      return null;
    }
    if (/人民政府|政府|党委|县委|区委|市委|省委/.test(x)) return mk('local', lv >= 3 ? 'decide' : 'organize', '地方党政岗');
    return null;
  };

  /* 当前玩家岗位判定：含虚职与老存档 NPC 岗的平滑处理标记 */
  PS.classify = function (g) {
    const p = (g && g.player) || {};
    const pos = p.position || {};
    const lv = p.level || 0;
    let c = null;
    if (p.sidelined) c = { line: 'local', perm: 'none', role: '虚职（人大/政协/参事）', virtual: true };
    else c = PS.classifyText(pos.title || pos.rankTitle || p.rankId, pos.org, pos.sec, lv, pos.line);
    if (!c) {
      /* 老存档在已被关闭的岗位上：保留当前任职到期，地图只读看本业务图层，
         考核/调岗时从九线任职池选岗，不报错不清档。 */
      c = { line: pos.line && PS.LINES[pos.line] ? pos.line : 'local', perm: 'none', role: '原岗位（已转NPC池）', legacy: true };
    }
    const def = PS.LINES[c.line];
    const quota = c.perm === 'organize' ? [0.05, 0.1, 0.3, 0.5, 0.8, 1.2, 2, 3, 5, 8][Math.min(9, lv)] : 0;
    return { line: c.line, lineName: def.name, perm: c.perm, permName: PS.PERM_NAME[c.perm], role: c.role,
      layers: def.layers, defaultLayer: def.def, quota, legacy: !!c.legacy, virtual: !!c.virtual,
      canBuild: c.perm === 'decide' || c.perm === 'organize', def };
  };

  /* 选岗器岗位标注：null 表示 NPC 岗，过滤掉 */
  PS.annotateJob = function (g, j) {
    const cur = PS.classify(g);
    const c = PS.classifyText(j.t || j.title, j.orgName || j.org, j.sec, j.level, cur.legacy ? null : cur.line);
    if (!c) return null;
    return Object.assign({}, j, { line: c.line, perm: c.perm, role: c.role });
  };

  /* 跨省/交流到任岗位：按原业务线在新省落一个任职池岗位 */
  PS.postForLine = function (line, level, prov, city, county) {
    const lv = Math.max(0, Math.min(9, level || 0));
    const area = lv >= 7 ? prov : lv >= 5 ? city : county;
    const T = {
      local: [['科员', county + '人民政府办公室'], ['副乡镇长', county + '乡镇人民政府'], ['乡镇长', county + '乡镇人民政府'],
        ['副县长（分管城建）', county + '人民政府'], ['县长', county + '人民政府'], ['副市长（分管城建）', city + '人民政府'],
        ['市长', city + '人民政府'], ['副省长（分管城建）', prov + '人民政府'], ['省长', prov + '人民政府'], ['省委书记', prov + '省委']],
      develop: ['科员', '副科长', '副局长', '副主任', '局长', '主任', '主任', '副主任', '副主任', '主任'],
      resource: ['科员', '副科长', '副局长', '局长', '副局长', '局长', '副厅长', '厅长', '副部长', '部长'],
      housing: ['科员', '副科长', '副局长', '局长', '副局长', '局长', '副厅长', '厅长', '副部长', '部长'],
      finance: ['科员', '预算科副科长', '副局长', '副局长', '局长', '局长', '副厅长', '厅长', '副部长', '部长'],
      police: ['民警', '副所长', '副局长', '副局长', '局长', '局长', '常务副厅长', '厅长', '副部长', '部长'],
      org: ['科员', '干部科副科长', '干部科科长', '副部长', '部长', '部长', '常务副部长', '组织部长', '副部长', '部长'],
      discipline: ['科员', '纪检监察室副主任', '纪检监察室主任', '副书记', '书记', '书记', '副书记', '书记', '副书记', '书记'],
      livelihood: ['科员', '副科长', '副局长', '局长', '副局长', '局长', '副厅长', '厅长', '副部长', '部长'],
    };
    const ORG = { develop: '发展和改革委员会', resource: '自然资源和规划局', housing: '住房和城乡建设局',
      finance: '财政局', police: '公安局', org: '组织部', discipline: '纪委监委', livelihood: '教育局' };
    if (line === 'local' || !T[line]) {
      const r = T.local[lv];
      return { title: r[0], org: r[1], sec: '综合科', line: 'local',
        perm: lv <= 2 ? 'organize' : 'decide' };
    }
    let org = area + ORG[line];
    if (lv >= 8) org = { develop: '国家发展和改革委员会', resource: '自然资源部', housing: '住房和城乡建设部',
      finance: '财政部', police: '公安部', org: '中央组织部', discipline: '中央纪委国家监委', livelihood: '教育部' }[line];
    else if (lv >= 6) org = prov + ORG[line].replace(/局$/, '厅').replace('发展和改革委员会', '发展和改革委员会');
    if (line === 'org' && lv >= 5 && lv < 8) org = (lv >= 7 ? prov + '省委组织部' : city + '市委组织部');
    if (line === 'discipline' && lv >= 4 && lv < 8) org = (lv >= 7 ? prov : lv >= 5 ? city : county) + '纪委监委';
    return { title: T[line][lv], org, sec: '综合科', line, perm: PS.LINES[line].perm };
  };

  /* 效果落点：办件/事件/地图本环节操作共用，数值真实落到指标与政绩 */
  PS.applyFx = function (g, fx) {
    const p = g.player; if (!p.metrics) p.metrics = {};
    const out = [];
    const num = (label, v, unit) => { if (v) out.push(label + (v > 0 ? '+' : '') + (Math.round(v * 10) / 10) + (unit || '')); };
    if (fx.perf) { p.perf = Math.max(0, Math.min(100, Math.round(((p.perf || 0) + fx.perf) * 10) / 10)); num('绩效', fx.perf); }
    if (fx.exam) { p.examPts = Math.max(0, Math.min(100, Math.round(((p.examPts || 50) + fx.exam) * 10) / 10)); num('考察评价', fx.exam); }
    if (fx.stable) { g.stable = clamp((g.stable || 80) + fx.stable, 0, 100); g.metrics = g.metrics || {}; g.metrics.stable = g.stable; num('稳定', fx.stable); }
    if (fx.finance) { const before = g.finance || 0; g.finance = Math.max(0, Math.round((before + fx.finance) * 100) / 100); num('财政', Math.round((g.finance - before) * 100) / 100, '亿'); }
    if (fx.energy) { p.energy = clamp((p.energy == null ? 80 : p.energy) + fx.energy, 0, 100); num('精力', fx.energy); }
    if (fx.risk) {
      p.riskLog = p.riskLog || [];
      p.riskLog.push({ kind: 'post', note: '岗位处置不当留下风险记录', v: fx.risk, date: g.year + '/' + g.month });
      num('风险', fx.risk);
    }
    if (fx.metrics) {
      const MN = { gdp: 'GDP', fiscal: '财政', welfare: '民生', eco: '生态', biz: '营商', security: '治安' };
      Object.keys(fx.metrics).forEach(k => {
        p.metrics[k] = clamp((p.metrics[k] == null ? 50 : p.metrics[k]) + fx.metrics[k], 0, 100);
        num(MN[k] || k, fx.metrics[k]);
      });
    }
    return out.join(' · ') || '已办结';
  };

  /* 任职池补充岗位：补齐九线在各职级的缺口（模板与 JOBS.POOL 同格式） */
  PS.EXTRA_POOL = {
    1: [
      { t: '自然资源局副科长', org: '自然资源局', sec: '规划科', note: '用地预审与三区三线核查' },
      { t: '住建局副科长', org: '住建局', sec: '建管科', note: '施工许可与质量巡查' },
      { t: '民政局副科长', org: '民政局', sec: '社会事务科', note: '养老与社会救助' },
      { t: '信访局副科长', org: '信访局', sec: '接访科', note: '接访与积案化解' },
    ],
    2: [
      { t: '自然资源局副局长', org: '自然资源局', sec: '规划科', note: '分管规划用地' },
      { t: '卫健委副主任', org: '卫健委', sec: '医政科', note: '医疗与公共卫生' },
      { t: '民政局局长', org: '民政局', sec: '办公室', note: '民生部门一把手' },
      { t: '组织部干部科科长', org: '组织部', sec: '干部科', note: '干部考察任免经办' },
      { t: '信访局局长', org: '信访局', sec: '办公室', note: '信访积案总协调' },
    ],
    3: [
      { t: '副县长（分管城建）', org: '区县政府', sec: '政府办', note: '分管住建/自然资源，可研究决定项目' },
      { t: '自然资源局局长', org: '自然资源局', sec: '办公室', note: '规划用地一把手' },
      { t: '教育局局长（副处）', org: '教育局', sec: '办公室', note: '学位与教师队伍' },
      { t: '民政局局长（副处）', org: '民政局', sec: '办公室', note: '养老救助一把手' },
      { t: '组织部副部长', org: '组织部', sec: '干部科', note: '分管干部工作' },
      { t: '市纪委副书记', org: '纪委', sec: '审查', note: '分管监督检查（正处级）' },
      { t: '县（区）委常委、纪委书记', org: '纪委', sec: '审查', note: '县级纪委一把手，常委、副处级，只能监督不能代建' },
    ],
    4: [
      { t: '发改局局长', org: '发改委', sec: '办公室', note: '立项审批一把手，只能批不能建' },
      { t: '财政局局长', org: '财政局', sec: '办公室', note: '管全县的钱' },
      { t: '公安局局长', org: '公安局', sec: '指挥中心', note: '治安一把手，无建设权限' },
      { t: '市自然资源局副局长', org: '市局', sec: '规划科', note: DIVL.city + '规划用地副职' },
      { t: '市住建局副局长', org: '市局', sec: '建管科', note: DIVL.city + '工程监管副职' },
      { t: '市教育局副局长', org: '市局', sec: '基础教育科', note: DIVL.city + '教育副职' },
      { t: '区委组织部长', org: '组织部', sec: '干部科', note: '管干部，无建设权限' },
    ],
    5: [
      { t: '副市长（分管城建）', org: '市政府', sec: '分管工作', note: '分管城建，可研究决定项目' },
      { t: '市自然资源局局长', org: '市局', sec: '办公室', note: '全市规划用地一把手' },
      { t: '市住建局局长', org: '市局', sec: '办公室', note: '全市工程监管一把手，不能替市长拍板' },
      { t: '市教育局局长', org: '市局', sec: '办公室', note: '全市教育一把手' },
      { t: '市卫健委主任', org: '市局', sec: '办公室', note: '全市医疗卫生一把手' },
    ],
    6: [
      { t: '省自然资源厅副厅长', org: '省直', sec: '规划处', note: DIVL.province + '规划用地副职' },
      { t: '省住建厅副厅长', org: '省直', sec: '建管处', note: DIVL.province + '工程监管副职' },
      { t: '省教育厅副厅长', org: '省直', sec: '基础教育处', note: DIVL.province + '教育副职' },
      { t: '省卫健委副主任', org: '省直', sec: '医政处', note: DIVL.province + '医疗卫生副职' },
      { t: '省委组织部常务副部长', org: '省委', sec: '干部处', note: '干部口常务' },
      { t: '省纪委副书记', org: '省委', sec: '审查', note: '监督口副职（正厅级，省纪委书记为省委常委、副部级）' },
      { t: '省公安厅常务副厅长', org: '省直', sec: '指挥中心', note: '公安常务，无建设权限' },
      { t: '省自然资源厅厅长', org: '省直', sec: '综合处', note: '全省规划用地一把手（正厅级）' },
      { t: '省住建厅厅长', org: '省直', sec: '综合处', note: '全省工程监管一把手（正厅级）' },
      { t: '省教育厅厅长', org: '省直', sec: '综合处', note: '全省教育一把手（正厅级）' },
      { t: '省卫健委主任', org: '省直', sec: '综合处', note: '全省医疗卫生一把手（正厅级）' },
      { t: '中央部委司长', org: '部委', sec: '综合司', note: '进京任职（正厅级）' },
    ],
    7: [
      { t: '副省长（分管城建）', org: '省政府', sec: '分管工作', note: '分管城建，可研究决定重大项目' },
      { t: '副省长兼公安厅长', org: '省政府', sec: '公安厅', note: '公安一把手，无建设权限' },
      /* 副部级中央岗位: 部委副职/中央纪委副书记(机构中央纪委国家监委,无内设室作任职机构) */
      { t: '国家发展和改革委员会副主任', org: '部委', sec: '', note: '立项审批，只能批不能建' },
      { t: '自然资源部副部长', org: '部委', sec: '', note: '规划用地承办' },
      { t: '住房和城乡建设部副部长', org: '部委', sec: '', note: '工程监管承办' },
      { t: '财政部副部长', org: '部委', sec: '', note: '预算与债务承办' },
      { t: '公安部副部长', org: '部委', sec: '', note: '公安承办，无建设权限' },
      { t: '中央组织部副部长', org: '部委', sec: '', note: '干部工作，无建设权限' },
      { t: '中央纪委副书记', org: '部委', sec: '', note: '监督执纪，直接领导为中央纪委书记，不能代建' },
      { t: '教育部副部长', org: '部委', sec: '', note: '教育民生承办' },
    ],
    8: [ /* 正部级: 部委正职。副部长/中央纪委副书记为副部级,在7层 */ 
      { t: '国家发展和改革委员会主任', org: '部委', sec: '', note: '宏观调控正职，只能批不能建' },
      { t: '财政部部长', org: '部委', sec: '', note: '财政正职' },
      { t: '公安部部长', org: '部委', sec: '', note: '公安正职，无建设权限' },
      { t: '教育部部长', org: '部委', sec: '', note: '教育正职' },
      { t: '自然资源部部长', org: '部委', sec: '', note: '规划用地正职' },
      { t: '住房和城乡建设部部长', org: '部委', sec: '', note: '工程监管正职' },
    ],
    9: [],
  };
})();

;
window.__bootWatch&&__bootWatch.stage(32,'正在下载并解析游戏文件 1.7/3.8 MB…');
;
window.__bootWatch&&__bootWatch.stage(48,'正在下载并解析游戏文件…');
;
/* ============================================================
   仕途 · 人际往来事件中心
   卡片式事件 · 冷却机制 · 多选项 · 真实官场人情
   ============================================================ */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const money = v => '¥' + Math.round(Math.abs(v)).toLocaleString('zh-CN');
  const W = v => (v >= 10000 ? (v / 10000).toFixed(0) + '万' : v + '万');

  const SC = {};
  window.SC = SC;

  /* ---------------- 事件库 ---------------- */
  /* cond: (g) => bool  条件；cd: 冷却月数 */
  SC.EVENTS = [
    {
      key: 'oldfriend', title: '老友求助', icon: '友', cd: 6,
      desc: '发小打来电话，说被卷进一场经济纠纷，让你跟有关部门"打个招呼"。',
      opts: [
        { n: '跟有关部门打招呼', cost: 0, risk: 26, fx: g => { addPts(g, 'exam', 4); } },
        { n: '帮他找律师（-5万）', cost: 5, risk: 2, fx: g => { addPts(g, 'rep', 2); } },
        { n: '一口回绝', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', 1); } },
      ],
    },
    {
      key: 'charity', title: '慈善募捐', icon: '慈', cd: 12,
      desc: '本地举办慈善募捐活动，捐得多了能提升声望，但私人账户也要出血。',
      opts: [
        { n: '捐100万，大出风头（-100万）', cost: 100, risk: 8, fx: g => { addPts(g, 'rep', 22); } },
        { n: '捐30万，做个表率（-30万）', cost: 30, risk: 1, fx: g => { addPts(g, 'rep', 9); } },
        { n: '意思一下，捐5万（-5万）', cost: 5, risk: 0, fx: g => { addPts(g, 'rep', 2); } },
      ],
    },
    {
      key: 'ally', title: '争取同僚支持', icon: '盟', cd: 4,
      desc: '储备池里有几位无阵营干部，可通过宴请、恳谈争取支持，成为你的核心团队成员。',
      opts: [
        { n: '设宴争取（-20万）', cost: 20, risk: 4, fx: g => { addFollower(g); addPts(g, 'exam', 5); } },
        { n: '恳谈交流（免费）', cost: 0, risk: 0, fx: g => { addPts(g, 'exam', 1.5); } },
        { n: '暂不争取', cost: 0, risk: 0, fx: g => {} },
      ],
    },
    {
      key: 'team', title: '团队恳谈', icon: '团', cd: 3,
      desc: '当前团队团结程度一般。可以找班子成员恳谈交流，加强沟通、凝聚共识。',
      opts: [
        { n: '逐个谈心（1 行动点）', cost: 0, ap: 1, risk: 0, fx: g => { addPts(g, 'perf', 3); g.player.teamSpirit = cl((g.player.teamSpirit || 50) + 10, 0, 100); } },
        { n: '开民主生活会', cost: 0, ap: 2, risk: 0, fx: g => { addPts(g, 'perf', 5); g.player.teamSpirit = cl((g.player.teamSpirit || 50) + 16, 0, 100); } },
      ],
    },
    {
      key: 'relative', title: '亲戚借钱', icon: '亲', cd: 8,
      cond: g => (g.player.level || 0) >= 2,
      desc: '表弟做生意周转不开，开口借 30 万，说年底就还。',
      opts: [
        { n: '借给他（-30万）', cost: 30, risk: 3, fx: g => { g.player.relativeDebt = (g.player.relativeDebt || 0) + 30; addPts(g, 'rep', 2); } },
        { n: '借 10 万意思一下（-10万）', cost: 10, risk: 1, fx: g => { addPts(g, 'rep', 1); } },
        { n: '说自己也紧张', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', -1); } },
      ],
    },
    {
      key: 'townfolk', title: '老乡聚会', icon: '乡', cd: 5,
      desc: '同乡会组织聚会，到场的既有老领导，也有在本地做生意的老板。',
      opts: [
        { n: '到场，坐主桌（-8万）', cost: 8, risk: 2, fx: g => { addPts(g, 'exam', 3); addPts(g, 'rep', 2); } },
        { n: '到场，随份子（-2万）', cost: 2, risk: 0, fx: g => { addPts(g, 'rep', 1); } },
        { n: '托词不去', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', -1); } },
      ],
    },
    {
      key: 'alumni', title: '校友返校', icon: '校', cd: 10,
      desc: '母校组织校友返校活动，同届里有几位已经在关键岗位上。',
      opts: [
        { n: '捐资助学（-50万）', cost: 50, risk: 1, fx: g => { addPts(g, 'rep', 12); addPts(g, 'exam', 4); } },
        { n: '低调参加', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', 2); } },
        { n: '不去', cost: 0, risk: 0, fx: g => {} },
      ],
    },
    {
      key: 'leader', title: '领导家有事', icon: '敬', cd: 6,
      desc: '分管领导的孩子结婚，办公室都在张罗着随份子。',
      opts: [
        { n: '随个大份子（-15万）', cost: 15, risk: 8, fx: g => { addPts(g, 'exam', 5); } /* 随份子不涨领导好感 */ },
        { n: '跟大家一样（-2万）', cost: 2, risk: 1, fx: g => { addPts(g, 'exam', 1); } },
        { n: '只发个消息', cost: 0, risk: 0, fx: g => { boostLeader(g, -2); } },
      ],
    },
    {
      key: 'boss', title: '企业家宴请', icon: '商', cd: 5,
      desc: '本地一位房地产老板托人约饭，说"只是认识一下，不谈事"。',
      opts: [
        { n: '赴宴（-0万）', cost: 0, risk: 20, fx: g => { g.player.netWorth += 15; addPts(g, 'exam', 2); } },
        { n: '婉拒，只收名片', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', 1); } },
        { n: '直接不见', cost: 0, risk: -3, fx: g => { addPts(g, 'rep', 2); } },
      ],
    },
    {
      key: 'media', title: '媒体专访', icon: '媒', cd: 8,
      desc: '省台记者想做一期"基层治理"专题，镜头对着你。',
      opts: [
        { n: '高调接受，讲成绩（-0万）', cost: 0, risk: 4, fx: g => { addPts(g, 'rep', 10); } },
        { n: '低调，多讲困难', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', 4); addPts(g, 'exam', 2); } },
        { n: '让副职去', cost: 0, risk: 0, fx: g => {} },
      ],
    },
    {
      key: 'subordinate', title: '下属送礼', icon: '礼', cd: 4,
      desc: '春节前，一位科长提着两盒茶叶上门，盒子里还有别的东西。',
      opts: [
        { n: '收下', cost: 0, gain: 8, risk: 18, fx: g => { g.player.netWorth += 8; } },
        { n: '只留茶叶，退回其余', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', 2); addPts(g, 'integ', 2); } },
        { n: '原样退回，批评一顿', cost: 0, risk: -4, fx: g => { addPts(g, 'rep', 4); addPts(g, 'integ', 4); } },
      ],
    },
    {
      key: 'retired', title: '探望老领导', icon: '老', cd: 9,
      desc: '退休的老书记住院了，当年提携过你。',
      opts: [
        { n: '亲自去医院（-3万）', cost: 3, risk: 0, fx: g => { addPts(g, 'exam', 3); addPts(g, 'rep', 2); } },
        { n: '托人送个果篮', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', 1); } },
        { n: '太忙，先记着', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', -2); } },
      ],
    },
    {
      key: 'banner', title: '群众送锦旗', icon: '旗', cd: 7,
      desc: '几位居民送来一面锦旗，说要感谢你把积水路修好了。',
      opts: [
        { n: '收下，挂办公室（-0万）', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', 5); } },
        { n: '让他们送给施工队', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', 8); } },
      ],
    },
    {
      key: 'letter', title: '匿名举报信', icon: '告', cd: 10,
      desc: '纪委收到一封匿名信，反映你在某项目上有问题，目前还在核实阶段。',
      opts: [
        { n: '主动说明情况', cost: 0, risk: -12, fx: g => { addPts(g, 'integ', 3); } },
        { n: '找人打听是谁写的', cost: 5, risk: 15, fx: g => { addPts(g, 'integ', -3); } },
        { n: '不动声色', cost: 0, risk: 5, fx: g => {} },
      ],
    },
    {
      key: 'classmate', title: '同学请托', icon: '同', cd: 7,
      desc: '大学室友来电话，说孩子想进市里的事业单位，问能不能"关注一下"。',
      opts: [
        { n: '答应帮忙（-8万）', cost: 8, risk: 16, fx: g => { addPts(g, 'rep', 3); } },
        { n: '让他孩子正常报考', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', 1); addPts(g, 'integ', 2); } },
        { n: '装作没听见', cost: 0, risk: 0, fx: g => { addPts(g, 'rep', -1); } },
      ],
    },
    {
      key: 'banquet', title: '企业座谈会', icon: '谈', cd: 6,
      desc: '你分管的行业要开座谈会，几家企业表示想"单独汇报"。',
      opts: [
        { n: '集体座谈，公开透明', cost: 0, risk: -2, fx: g => { addPts(g, 'perf', 2); addPts(g, 'rep', 2); } },
        { n: '挨个单独谈', cost: 0, risk: 12, fx: g => { addPts(g, 'perf', 4); } },
        { n: '让处室去办', cost: 0, risk: 0, fx: g => {} },
      ],
    },
  ];

  /* ---------------- 辅助 ---------------- */
  function addPts(g, kind, v) {
    const p = g.player;
    g.__lastFx = g.__lastFx || [];
    const nm = { exam: '考察分', perf: '绩效分', rep: '声望', integ: '廉洁' }[kind] || kind;
    if (v) g.__lastFx.push({ txt: nm + ' ' + (v > 0 ? '+' : '') + (Math.round(v * 10) / 10), col: v > 0 ? '#3f7d5c' : '#a5463e' });
    if (kind === 'exam') p.examPts = (p.examPts || 0) + v;
    else if (kind === 'perf') p.perf = (p.perf || 0) + v;
    else if (kind === 'rep') { p.rep = cl((p.rep || 60) + v, 0, 100); p.examPts = (p.examPts || 0) + v * 0.3; }
    else if (kind === 'integ') p.attrs.clean = cl((p.attrs.clean || 60) + v, 0, 100);
  }
  function boostLeader(g, v) {
    /* 唯一源 favorById[personId] 落盘; 送礼请托不涨好感(正值直接忽略只留线索) */
    if (v > 0) return;
    if (window.FAVOR2) { FAVOR2.addLeader(g, v, '人情往来失当', { cap: false }); return; }
    if (window.FAVOR && FAVOR.leaders) {
      const list = FAVOR.leaders(g);
      if (list && list[0] && list[0].personId) {
        g.favorById = g.favorById || {};
        g.favorById[list[0].personId] = cl((g.favorById[list[0].personId] || 50) + v, 0, 100);
      }
    }
  }
  function addFollower(g) {
    const p = g.player;
    p.followers = p.followers || [];
    const names = ['周立新', '陈海峰', '王静怡', '李国强', '张明远', '刘守成', '杨德昌', '赵振华', '孙志刚', '钱文博'];
    const avail = names.filter(n => !p.followers.some(x => x.name === n));
    if (avail.length) p.followers.push({ name: avail[0], at: (g.year || 0) + '/' + (g.month || 0), from: '无阵营干部', to: '核心团队' });
  }

  /* ---------------- 状态 ---------------- */
  SC.init = function (g) {
    g.socialState = g.socialState || {};
  };
  const monthIdx = g => (g.year || 2024) * 12 + (g.month || 1);

  SC.status = function (g, ev) {
    SC.init(g);
    if (ev.cond && !ev.cond(g)) return { state: 'locked', cd: 0 };
    const st = g.socialState[ev.key];
    if (!st) return { state: 'ready', cd: 0 };
    const passed = monthIdx(g) - (st.lastMonth || 0);
    if (passed < (ev.cd || 3)) return { state: 'cooldown', cd: (ev.cd || 3) - passed };
    return { state: 'ready', cd: 0 };
  };

  SC.exec = function (g, key, optIdx) {
    const ev = SC.EVENTS.find(e => e.key === key);
    if (!ev) return { ok: false, msg: '事件不存在' };
    const st = SC.status(g, ev);
    if (st.state === 'locked') return { ok: false, msg: '条件不满足' };
    if (st.state === 'cooldown') return { ok: false, msg: '冷却中（还有 ' + st.cd + ' 个月）' };
    const opt = ev.opts[optIdx];
    g.__lastFx = [];
    if (!opt) return { ok: false, msg: '选项不存在' };
    const p = g.player;
    if (opt.ap && (p.ap || 0) < opt.ap) return { ok: false, msg: '行动点不够' };
    if (opt.cost && (p.netWorth || 0) < opt.cost) return { ok: false, msg: '钱不够（需 ' + opt.cost + ' 万）' };
    if (opt.ap) p.ap -= opt.ap;
    if (opt.cost) p.netWorth -= opt.cost;
    if (opt.gain) p.netWorth += opt.gain;
    if (opt.risk && window.RISK) RISK.add(g, 'gift', ev.title + '：' + opt.n, opt.risk / 15);
    if (opt.fx) opt.fx(g);
    g.socialState[ev.key] = { lastMonth: monthIdx(g), count: ((g.socialState[ev.key] || {}).count || 0) + 1 };
    /* 记录真实效果 */
    const eff = [];
    if (opt.risk) eff.push({ txt: '风险 +' + opt.risk, col: '#a5463e' });
    if (opt.cost) eff.push({ txt: '支出 ' + opt.cost + ' 万', col: '#8a6a33' });
    if (opt.gain) eff.push({ txt: '收入 ' + opt.gain + ' 万', col: '#3f7d5c' });
    if (opt.ap) eff.push({ txt: '行动点 -' + opt.ap, col: '#7a7186' });
    if (g.__lastFx && g.__lastFx.length) g.__lastFx.forEach(x => eff.push(x));
    const effTxt = eff.map(x => x.txt).join(' · ');
    const effColor = (opt.risk && opt.risk >= 15) ? '#a5463e' : (eff.some(x => x.col === '#3f7d5c') ? '#3f7d5c' : '#7a7186');
    if (g.news) g.news.unshift({
      t: '【' + ev.title + '】' + opt.n,
      date: (g.year || '') + '/' + (g.month || ''),
      eff: effTxt || null, effColor,
      kind: opt.risk >= 15 ? 'bad' : 'info',
    });
    return { ok: true, ev, opt, eff: effTxt };
  };

  /* ---------------- 渲染 ---------------- */
  window.renderSocialCenter = function (g) {
    SC.init(g);
    const p = g.player;
    const lv = p.level || 0;

    const cards = SC.EVENTS.map(ev => {
      const st = SC.status(g, ev);
      const badge = st.state === 'ready'
        ? '<span class="tag" style="background:#e6f2e9;color:#3f7d5c">可执行</span>'
        : st.state === 'cooldown'
          ? '<span class="tag" style="background:#efedf1;color:#8b8592">冷却中（' + st.cd + '月）</span>'
          : '<span class="tag" style="background:#f4f4f4;color:#b0b0b0">未解锁</span>';
      const btns = ev.opts.map((o, i) => {
        const canAp = !o.ap || (p.ap || 0) >= o.ap;
        const canMoney = !o.cost || (p.netWorth || 0) >= o.cost;
        const ok = st.state === 'ready' && canAp && canMoney;
        return '<button data-social="' + ev.key + ':' + i + '" ' + (ok ? '' : 'disabled') + ' ' +
          'style="display:block;width:100%;text-align:left;margin-top:5px;padding:8px 12px;' +
          'border:1px solid ' + (o.risk >= 15 ? '#e0b8b2' : 'var(--line)') + ';' +
          'background:' + (o.risk >= 15 ? '#fff8f7' : '#fffdfa') + ';border-radius:9px;' +
          'font-size:12.5px;cursor:' + (ok ? 'pointer' : 'not-allowed') + ';opacity:' + (ok ? 1 : .45) + '">' +
          o.n + (o.risk >= 15 ? '<span style="color:#a5463e;font-size:11px"> · 风险大</span>' : '') + '</button>';
      }).join('');
      return '<div style="border:1px solid var(--line);border-radius:12px;padding:11px 13px;margin-bottom:9px;' +
        'background:' + (st.state === 'ready' ? '#fffdfa' : '#fbf9fc') + '">' +
        '<div style="display:flex;align-items:center;gap:7px;margin-bottom:5px">' +
          '<span class="ic" style="width:20px;height:20px;border-radius:6px;background:#f3edf8;color:#5b3b6f;' +
            'display:grid;place-items:center;font-size:11px">' + ev.icon + '</span>' +
          '<b style="font-size:13.5px;color:#5b3b6f">' + ev.title + '</b>' +
          '<span style="margin-left:auto">' + badge + '</span>' +
        '</div>' +
        '<div class="sm" style="color:#7a7186;line-height:1.65;margin-bottom:2px">' + ev.desc + '</div>' +
        btns +
      '</div>';
    }).join('');

    return '<div class="card">' +
      '<div class="ch"><span class="ic">往</span><h3>人际往来 · 事件中心</h3>' +
        '<span class="tail">声望 ' + Math.round(p.rep || 60) + ' · 净资产 ' + (p.netWorth || 0).toFixed(1) + ' 万</span></div>' +
      '<p class="sm dim" style="margin:0 0 10px">人情世故都在这里。不同选择影响声望、考察分、风险，有的要花钱，有的会留下隐患。</p>' +
      '<div style="max-height:64vh;overflow:auto;padding-right:4px">' + cards + '</div>' +
    '</div>';
  };
})();

;
window.__bootWatch&&__bootWatch.stage(35,'正在下载并解析游戏文件 1.8/3.8 MB…');
;
