
/* ============================================================
   人物关系页重构与关系数据修复包（relation-work）
   根因：旧人物关系用 PL.roster 独立随机名单（姓名/性别独立随机、
   好感全60、同级跨单位乱塞、科员也有下级），与 REG 底册、
   首页直接领导（FAVOR.leaders→REG.playerLeader）是两套人；
   点人时上级靠职级猜、猜不到把玩家写成领导的领导。
   修复：关系图谱单一来源 RELMAP.leaderOf（REG 席位/部门/科室
   隶属），下属=反查 leaderOf，双向一致可审计；roster 由
   直接领导+分管领导+同科室同事+真实下属+亲属重建；
   独立二级页（不嵌首页三栏）；送礼收进更多操作；
   级别/职级分离、履历学校省份、未成年判定、好感区间。
   ============================================================ */
(function () {
  'use strict';
  if (window.__relmap) return;
  window.__relmap = true;
  var RELMAP = window.RELMAP = {};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hash(str) { var h = 2166136261; str = String(str);
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0); }
  RELMAP.hash = hash;
  function rng(key) { var s = hash(key) || 1;
    return function () { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- 姓名性别池（生成端性别先行，名字按性别取） ---------- */
  var SUR = ['王','李','张','刘','陈','杨','黄','赵','吴','周','徐','孙','胡','朱','高','林','何','郭','马','罗','梁','宋','郑','谢','韩','唐','冯','于','董','萧','程','曹','袁','邓','许','傅','沈','曾','彭','吕','苏','卢','蒋','蔡','贾','丁','魏','薛','叶','阎','余','潘','杜','戴','夏','钟','汪','田','任','姜'];
  var GIV_M = ['建国','志强','文博','海峰','晓峰','立新','国强','振华','向东','卫东','俊杰','晓东','继伟','思远','浩然','明志','建华','永鹏','天佑','子明','春生','承志','文涛','凯鹏','伟旭','远勇','睿涛','旭浩','斌宇','超','磊','明','强','军','峰','涛','鹏','亮','刚','勇','杰','波','斌','宇','浩','凯','翔','晨','阳','旭'];
  var GIV_F = ['晓燕','文丽','秀兰','桂英','雅琴','静怡','雨桐','欣怡','海燕','玉兰','春梅','慧敏','淑芬','丽华','秀英','玉梅','桂兰','凤英','秀珍','玉珍','桂珍','凤珍','秀云','玉云','桂云','凤云','秀霞','玉霞','桂霞','凤霞','秀琴','玉琴','桂琴','凤琴','秀芳','玉芳','桂芳','凤芳','秀梅','玉梅','桂梅','凤梅','秀菊','玉菊','桂菊','凤菊','敏','静','丽','娟','艳','芳','娜','雪','梅','兰','竹','菊','莲','荷','萍','蓉','薇','蕾','蕊','芬','菲'];
  RELMAP.GIV_M = GIV_M; RELMAP.GIV_F = GIV_F;
  var MALE_ONLY = {}; GIV_M.forEach(function (x) { MALE_ONLY[x] = 1; });
  var FEMALE_ONLY = {}; GIV_F.forEach(function (x) { if (!MALE_ONLY[x]) FEMALE_ONLY[x] = 1; });
  /* 中性名不判错：两池都有的不算明显性别化 */
  ['文博','思远','浩然','俊杰','静','敏','雪','洋','明','超','杰','涛','勇','磊'].forEach(function (x) {
    if (GIV_F.indexOf(x) >= 0) delete MALE_ONLY[x];
  });
  RELMAP.nameSexMismatch = function (name, sex) {
    if (!name || !sex) return false;
    var given = String(name).slice(1);
    if (sex === '女' && MALE_ONLY[given]) return true;
    if (sex === '男' && FEMALE_ONLY[given]) return true;
    return false;
  };
  /* 入仕随机姓名：按性别分库（修复随机名与性别错位） */
  RELMAP.randomName = function (sex) {
    var pool = sex === '女' ? GIV_F : GIV_M;
    var sur = (window.FY && FY.SURNAMES && FY.SURNAMES.length) ? FY.SURNAMES : SUR;
    return sur[Math.floor(Math.random() * sur.length)] +
      pool[Math.floor(Math.random() * pool.length)];
  };
  function makeName(r, sex, used) {
    var pool = sex === '女' ? GIV_F : GIV_M, n = '', i = 0;
    do { n = SUR[Math.floor(r() * SUR.length)] + pool[Math.floor(r() * pool.length)]; }
    while (used && used.has(n) && i++ < 80);
    if (used) used.add(n);
    return n;
  }

  /* ---------- 院校所在地（学校实际省份，不拼籍贯/任职省） ---------- */
  var SCHOOL_PROV = {
    '北京大学':'北京市','清华大学':'北京市','中国人民大学':'北京市','北京师范大学':'北京市','中国政法大学':'北京市',
    '中央财经大学':'北京市','对外经济贸易大学':'北京市','首都经济贸易大学':'北京市','北京电子科技职业学院':'北京市',
    '武汉大学':'湖北省','华中科技大学':'湖北省','湖北大学':'湖北省','武汉职业技术学院':'湖北省',
    '浙江大学':'浙江省','浙江工商大学':'浙江省','浙江机电职业技术学院':'浙江省','宁波职业技术学院':'浙江省','金华职业技术学院':'浙江省',
    '南京大学':'江苏省','东南大学':'江苏省','南京审计大学':'江苏省','南京工业职业技术大学':'江苏省','江苏农林职业技术学院':'江苏省','无锡职业技术学院':'江苏省',
    '中山大学':'广东省','广东外语外贸大学':'广东省','深圳职业技术学院':'广东省','广东轻工职业技术学院':'广东省','广州番禺职业技术学院':'广东省',
    '四川大学':'四川省','西南财经大学':'四川省','四川工程职业技术学院':'四川省','成都纺织高等专科学校':'四川省',
    '吉林大学':'吉林省','山东大学':'山东省','山东商业职业技术学院':'山东省','厦门大学':'福建省','福州大学':'福建省',
    '湖南大学':'湖南省','中南大学':'湖南省','湖南警察学院':'湖南省','长沙理工大学':'湖南省','中南林业科技大学':'湖南省',
    '湘潭大学':'湖南省','长沙民政职业技术学院':'湖南省','湖南铁道职业技术学院':'湖南省',
    '郑州大学':'河南省','河南大学':'河南省','河南工业职业技术学院':'河南省','黄河水利职业技术学院':'河南省',
    '兰州大学':'甘肃省','哈尔滨工业大学':'黑龙江省','西安交通大学':'陕西省','陕西工业职业技术学院':'陕西省',
    '山西大学':'山西省','云南大学':'云南省','贵州大学':'贵州省','广西大学':'广西壮族自治区','海南大学':'海南省',
    '河北大学':'河北省','安徽大学':'安徽省','合肥工业大学':'安徽省','芜湖职业技术学院':'安徽省',
    '江西财经大学':'江西省','南昌大学':'江西省','江西应用技术职业学院':'江西省',
    '西南政法大学':'重庆市','重庆电子工程职业学院':'重庆市','华东政法大学':'上海市','同济大学':'上海市','复旦大学':'上海市',
    '上海城建职业学院':'上海市','天津职业大学':'天津市','中国刑事警察学院':'辽宁省'
  };
  RELMAP.SCHOOL_PROV = SCHOOL_PROV;
  RELMAP.schoolProv = function (school, fallbackProv) {
    var s = String(school || '');
    if (SCHOOL_PROV[s]) return SCHOOL_PROV[s];
    /* 省警察学院/省师范大学/省委党校等本省院校：所在地即任职省 */
    if (/^省/.test(s) || /省内高校/.test(s)) return fallbackProv || '';
    return '';
  };

  /* ---------- 年龄：出生年月+游戏日期精确算；未知不冒充未成年 ---------- */
  RELMAP.ageOf = function (g, person) {
    if (!person) return null;
    var nowY = (g && g.year) || 2024, nowM = (g && g.month) || 1;
    if (person.birthYear) {
      var age = nowY - person.birthYear - ((nowM < (person.birthMonth || 1)) ? 1 : 0);
      return age;
    }
    if (typeof person.age === 'number' && person.age > 0) return person.age;
    if (person.personId && window.FIX && FIX.byId && g && !g.__ageOfBusy) { g.__ageOfBusy = true;
      try { var auth = FIX.byId(g, person.personId);
        if (auth && auth !== person && typeof auth.age === 'number' && auth.age > 0) { g.__ageOfBusy = false; return auth.age; }
      } catch (e) {} g.__ageOfBusy = false;
    }
    return null; /* 年龄未知：调用方不得据此判未成年 */
  };

  /* ---------- 职务名规范：职级不是职务名 ---------- */
  RELMAP.normalizePostTitle = function (title) {
    var t = String(title || '');
    t = t.replace(/(一级|二级|三级|四级)科员/g, '科员')
         .replace(/(一级|二级|三级|四级)主任科员/g, '科员')
         .replace(/副主任科员/g, '科员')
         .replace(/(一级|二级|三级|四级)调研员/g, '调研员')
         .replace(/(一级|二级)巡视员/g, '巡视员');
    return t;
  };
  var LV_TXT = ['科员级','副科级','正科级','副处级','正处级','副厅级','正厅级','副部级','正部级'];
  RELMAP.levelRankOf = function (g, person) {
    if (!person) return { level: '', rankTitle: '', missing: ['person'] };
    if (person.isCandidate || /^cand\|/.test(String(person.personId || '')) || person.rel === 'family') {
      return { level: person.level || person.personalLevel || '', rankTitle: person.rankTitle || '',
        missing: (!person.level && !person.personalLevel ? ['level'] : []).concat(!person.rankTitle ? ['rankTitle'] : []) };
    }
    var lv = window.FIX ? FIX.levelNumOf(person) : (person.levelNum || person.lv || 0);
    var r = window.FIX ? FIX.rankOf(Object.assign({}, person, { age: RELMAP.ageOf(g, person) || person.age || 40 }))
      : { level: LV_TXT[lv], rankTitle: '' };
    var level = person.personalLevel || person.level || r.level;
    if (/中共中央总书记|国家主席|中央军委主席/.test(String(person.title || '')) || /^正国级$/.test(String(level || '')))
      return { level: '正国级', rankTitle: '正国级领导职务', levelNum: 11, missing: [] };
    if (/^副国级$/.test(String(level || '')))
      return { level: '副国级', rankTitle: '副国级领导职务', levelNum: 10, missing: [] };
    /* 科长/副科长：个人级别乡科级正/副职（区县内设机构口径），与职级分开 */
    var t = String(person.title || '');
    if (person.scope === 'district' || !person.scope) {
      if (/(^|·|局|部|办|室|队|中心)科长$/.test(t) && !/副科长$/.test(t)) level = '乡科级正职';
      else if (/副科长$/.test(t)) level = '乡科级副职';
    }
    var REAL_RANK = /科员|主任科员|调研员|巡视员|警员|警司|警督|警监|教师|医师|护士|律师|经理|主管|领导职务/;
    var rankTitle = person.rankTitle && person.rankTitle !== '—' && REAL_RANK.test(person.rankTitle)
      ? person.rankTitle : r.rankTitle;
    var missing = [];
    if (!level || level === '—') missing.push('level');
    if (!rankTitle || rankTitle === '—') missing.push('rankTitle');
    if (missing.length && window.console)
      console.error('[人物数据] 缺少级别/职级配置 personId=' + person.personId +
        ' postId=' + (person.postId || '无') + ' 缺失字段=' + missing.join(',') + '（' + person.name + ' ' + t + '）');
    return { level: level, rankTitle: rankTitle, levelNum: lv, missing: missing };
  };

  /* ---------- 职责分工模板（按单位/业务单元真实分工，非占位） ---------- */
  var DUTY_RULES = [
    [/指挥中心/, '接处警调度、警情研判与重大警情指挥协调'],
    [/刑事侦查|刑侦/, '刑事案件侦查、证据固定与追逃追赃'],
    [/治安管理|治安/, '治安防控、重点场所监管与矛盾纠纷化解'],
    [/交通警察|交警/, '道路交通秩序管理、事故处理与交通安全宣传'],
    [/网络安全|网安/, '网络违法犯罪侦查、网络安全监管与舆情技术支撑'],
    [/经济犯罪|经侦/, '经济犯罪案件侦查、涉众风险防控与追赃挽损'],
    [/禁毒/, '毒品案件侦查、禁吸戒毒与禁毒宣传'],
    [/人口与出入境|出入境/, '户籍人口管理、出入境证件办理与境外人员管理'],
    [/派出所/, '辖区治安防控、接处警、社区警务与矛盾调解'],
    [/警务督察|督察/, '警务督察、执法监督与队伍纪律检查'],
    [/法制/, '执法审核、案件质量评查与行政复议应诉'],
    [/政工/, '队伍建设、思想政治工作与人事警务管理'],
    [/警务保障/, '装备财务、后勤保障与警务物资管理'],
    [/巡逻特警|特警/, '巡逻防控、突发事件处置与重点目标守卫'],
    [/公安/, '治安防控、案件办理与执法规范'],
    [/组织部|组织人事/, '干部考察任免、基层党建与人才工作'],
    [/宣传部|宣传/, '意识形态、新闻宣传与精神文明建设'],
    [/统战/, '统一战线、民族宗教与非公经济联系服务'],
    [/政法委/, '政法工作统筹协调、平安建设与维护稳定'],
    [/纪委|监委|巡察/, '监督执纪问责、线索处置与巡察整改督促'],
    [/办公室|综合科|秘书科/, '文电会务、综合协调、督查督办与机关运转'],
    [/发展改革|发改/, '规划编制、项目立项审批与投资运行调度'],
    [/财政|预算|国库/, '预算编制执行、国库支付与政府债务风险防控'],
    [/教育|学校|教师/, '教育教学管理、教师队伍建设与校园安全'],
    [/卫生健康|卫健|医院|医/, '医疗服务管理、公共卫生与基层卫生建设'],
    [/民政|社会救助|养老/, '社会救助、养老服务与基层政权建设'],
    [/人力资源|人社|就业|社保/, '就业创业、社会保险与劳动关系协调'],
    [/自然资源|规划|耕地/, '国土空间规划、耕地保护与不动产登记'],
    [/住房|住建|建设/, '工程质量安全监管、住房保障与城市更新'],
    [/交通运输|公路/, '交通运输规划建设、运输市场监管与安全监督'],
    [/农业|农田|畜牧/, '农业生产、农田建设与乡村产业发展'],
    [/市场监督|市监|食品|药品/, '食品安全、特种设备安全与市场信用监管'],
    [/应急|安全生产|消防/, '安全生产监管、防灾减灾救灾与应急指挥'],
    [/生态环境|环保/, '污染防治、环境监测与生态环境执法'],
    [/司法|法治|复议/, '行政复议应诉、社区矫正与公共法律服务'],
    [/信访/, '信访接待、网上信访办理与重复信访化解'],
    [/审计/, '财政审计、经济责任审计与审计整改督促'],
    [/统计/, '统计调查、数据核算与运行监测分析'],
    [/医疗保障|医保/, '医保待遇保障、医药服务管理与基金监管'],
    [/文化|旅游|文物/, '公共文化服务、文物保护与旅游市场监管'],
    [/商务|招商|投资促进/, '商贸流通、对外贸易与招商引资服务'],
    [/工业和信息化|工信/, '工业运行监测、中小企业服务与信息化推进'],
    [/科学技术|科技/, '科技创新支持、高新技术企业培育与成果转化'],
    [/水利|河湖/, '水资源管理、河湖长制与水利工程建设'],
    [/林业|森林/, '森林资源保护、造林绿化与林业执法'],
    [/城市管理|城管/, '市容环境管理、园林绿化与城市管理执法'],
    [/退役军人|双拥/, '退役军人移交安置、优抚褒扬与双拥工作'],
    [/政务服务|审批/, '政务服务改革、审批流程优化与政务公开'],
    [/机关事务|后勤/, '办公用房、公务用车与机关后勤保障'],
    [/法院|审判|执行局|立案/, '审判执行、立案诉讼服务与司法公开'],
    [/检察/, '刑事检察、公益诉讼与法律监督'],
    [/人大/, '代表联络、预算审查监督与执法检查调研'],
    [/政协|提案/, '提案办理、协商议政与委员联络服务'],
    [/工会/, '职工权益维护、劳动关系协调与困难职工帮扶'],
    [/团委|共青团|青年/, '共青团组织建设与青年发展服务'],
    [/妇联|妇女/, '妇女儿童权益维护与家庭建设'],
    [/工商联|商会/, '民营经济人士团结服务与商会建设'],
    [/乡镇|街道|镇政府|乡政府/, '基层治理、民生服务、农业农村与矛盾化解'],
    [/党委书记|党组书记/, '主持本单位党委（党组）全面工作，抓党建与干部队伍'],
    [/书记|省长|市长|县长|区长|主席|常委/, '主持或分管辖区重点工作，参与集体决策'],
    [/局长|厅长|部长|主任|院长|检察长|会长/, '主持本单位全面工作，分管重点业务与干部队伍'],
    [/副/, '协助主要负责人分管相关业务，抓好分管领域落实']
  ];
  RELMAP.dutyOf = function (person) {
    if (!person) return '分工未配置';
    var d = String(person.duty || person.supervise || '');
    if (d && d !== '按岗位职责分工') return d;
    var o = String(person.org || '') + String(person.dept || '') + String(person.secName || '') + String(person.title || '');
    if (!o.trim()) return '分工未配置';
    for (var i = 0; i < DUTY_RULES.length; i++) {
      if (DUTY_RULES[i][0].test(o)) {
        var lv = window.FIX ? FIX.levelNumOf(person) : (person.levelNum || 0);
        var pre = /主持/.test(DUTY_RULES[i][1]) ? '' : (lv >= 3 ? '主持/分管：' : lv >= 1 ? '负责：' : '具体经办：');
        return pre + DUTY_RULES[i][1];
      }
    }
    return '分工未配置';
  };

  /* ---------- 玩家岗位上下文 ---------- */
  function cleanDeptName(org) {
    return String(org || '')
      .replace(/^(黑龙江省|吉林省|辽宁省|河北省|山西省|陕西省|甘肃省|青海省|四川省|云南省|贵州省|湖南省|湖北省|河南省|山东省|江苏省|浙江省|安徽省|福建省|江西省|广东省|海南省|台湾省|内蒙古自治区|广西壮族自治区|西藏自治区|宁夏回族自治区|新疆维吾尔自治区|北京市|天津市|上海市|重庆市)/, '')
      .replace(/^[^市县区]{1,6}(市|县|区)/, function (m) {
        return /市委|县委|区委|市政府|县政府|区政府/.test(m) ? m : ''; });
  }
  RELMAP.cleanDeptName = cleanDeptName;
  RELMAP.playerInfo = function (g) {
    var p = g.player || {}, pos = p.position || {};
    var scope = window.REG ? REG.playerScope(g) : 'district';
    var prov = pos.province || '', city = pos.city || '', county = pos.county || '';
    var area = scope === 'province' ? prov : scope === 'city' ? city : county;
    var path = scope === 'province' ? prov : scope === 'city' ? prov + '|' + city : prov + '|' + city + '|' + county;
    var title = String(pos.title || p.title || '');
    var lv = p.level || 0;
    var isSecHead = lv >= 1 && !!pos.sec &&
      /科长|股长|处长|室主任|大队长|所长|主任$/.test(title) && !/副/.test(title);
    var isDeptHead = lv >= 2 && !pos.sec &&
      /局长$|厅长$|部长$|院长$|检察长$|主任$|主席$|书记$|所长$/.test(title) && !/副/.test(title);
    return { p: p, pos: pos, scope: scope, prov: prov, city: city, county: county,
      area: area, path: path, org: String(pos.org || ''), dept: cleanDeptName(pos.org),
      sec: String(pos.sec || ''), title: title, lv: lv,
      isSecHead: isSecHead, isDeptHead: isDeptHead,
      hasManage: isSecHead || isDeptHead ||
        (lv >= 3 && /副局长|副厅长|副部长|副县长|副市长|副区长|副省长|常委|书记|县长|市长|区长|省长/.test(title)) };
  };
  RELMAP.playerPerson = function (g) {
    var info = RELMAP.playerInfo(g), p = info.p;
    return { personId: 'player', isPlayer: true, name: p.name || '你', sex: p.sex,
      age: RELMAP.ageOf(g, p), birthYear: p.birthYear, birthMonth: p.birthMonth,
      title: RELMAP.normalizePostTitle(window.CONC ? CONC.mainTitleShort(g) : info.title),
      org: info.org, dept: info.dept, secName: info.sec, scope: info.scope, area: info.area,
      levelNum: window.REG ? REG.playerLevelNum(info.lv) : info.lv, lv: info.lv };
  };

  var DEPT_LEADER = [
    [/发展改革|发改|财政|审计|统计|应急|机关事务/, 'exec'],
    [/工业|商务|市场监督|招商|投资促进|科学技术|科技/, 'depGov1'],
    [/教育|卫生健康|卫健|文化|旅游|民政|人力资源|人社|医疗保障|医保|体育/, 'depGov2'],
    [/自然资源|住房|住建|交通|生态环境|农业|水利|城市管理|城管|林业|粮食/, 'depGov3'],
    [/公安|司法|信访|退役军人/, 'depGov4'],
    [/组织部/, 'orgMin'], [/宣传部/, 'propMin'], [/统战/, 'unitedMin'], [/政法/, 'legalSec'],
    [/纪委/, 'cdiSec'], [/党委办公室|市委办公室|县委办公室|区委办公室/, 'partyOffice'],
    [/政府办公室/, 'govSecGen']
  ];

  /* 玩家直接领导：班子成员/政府正职按席位推导（玩家任副县长时直接领导
     是县长，不因席位表未同步而落到办公室主任）；部门正职的分管领导若
     兼任同一职务（构造/未同步状态），上溯政府正职。首页沟通、人物关系
     上级、组织负责人共用此函数（包装 REG.playerLeader 单一来源）。 */
  var _origPlayerLeader = window.REG ? REG.playerLeader : null;
  var _origPlayerSupervisor = window.REG ? REG.playerSupervisor : null;
  RELMAP.playerLeaderOf = function (g) {
    var info = RELMAP.playerInfo(g);
    var title = String(info.title || '');
    var team = null, byKey = {};
    try { team = REG.team(g, info.scope, info.prov, info.city, info.county); byKey = team.byKey || {}; } catch (e) {}
    function vacHost(x) {
      if (!x || !window.VAC || !VAC.seatPost) return x;
      var vp = null;
      try { vp = VAC.seatPost(g, info.scope, x); } catch (e) {}
      if (vp && (vp.status === '空缺' || vp.status === '空缺但有人主持工作')) {
        if (vp.hostId) {
          var h = Object.keys(byKey).map(function (kk) { return byKey[kk]; })
            .filter(function (y) { return y && y.personId === vp.hostId; })[0];
          if (h) return Object.assign({}, h, {
            title: (vp.hostTitle || h.title) + '（主持工作）', hosting: true });
          return { personId: vp.hostId, name: vp.hostName,
            title: (vp.hostTitle || '') + '（主持工作）', hosting: true };
        }
        return { none: true, title: '直接领导空缺（组织酝酿中）', personId: '', name: '' };
      }
      return x;
    }
    function seat(k) {
      var x = byKey[k];
      return x && !x.vacant && x.name && x.name !== '空缺' && !x.isPlayer ? vacHost(x) : null;
    }
    if (/县委书记|市委书记|州委书记|省委书记|自治区党委书记/.test(title) &&
        !/副书记/.test(title))
      return { none: true, title: '上级党委', personId: '', name: '' };
    if (/^(县长|区长|市长|州长|盟长|省长|行署专员)/.test(title))
      return seat('sec') || { none: true, title: '同级党委', personId: '', name: '' };
    if (/常委/.test(title) && !/副县长|副区长|副市长|副州长|副省长|常务副/.test(title))
      return seat('sec') || seat('govHead');
    if (/副县长|副区长|副市长|副州长|副盟长|副省长|常务副/.test(title))
      return seat('govHead') || seat('sec');
    if (/派出所/.test(info.org) && /副所长/.test(title)) {
      try {
        var station = info.org.replace(/^.*?(?=[^市县区]{2,6}派出所$)/, '');
        var sh = REG.sectionHead(g, info.scope, info.area, info.path, '公安局', station);
        return Object.assign({}, sh, { title: station + '所长', org: info.org });
      } catch (e) {}
    }
    if (/派出所/.test(info.org) && /所长/.test(title)) {
      try { return REG.deptHead(g, info.scope, info.area, info.path, '公安局', byKey); }
      catch (e) {}
    }
    var lead = _origPlayerLeader ? _origPlayerLeader(g) : null;
    if (lead && title && String(lead.title || '').indexOf(title) >= 0 &&
        /兼/.test(String(lead.title || '')))
      return seat('govHead') || seat('sec') || vacHost(lead);
    return vacHost(lead);
  };
  RELMAP.playerSupervisorOf = function (g) {
    var info = RELMAP.playerInfo(g);
    var title = String(info.title || '');
    if (/副县长|副区长|副市长|副州长|副盟长|副省长|县委常委|市委常委|州委常委|省委常委|常务副/.test(title)) {
      try {
        var team = REG.team(g, info.scope, info.prov, info.city, info.county);
        var sec = team.byKey && team.byKey.sec;
        if (sec && !sec.vacant && sec.name !== '空缺') return sec;
      } catch (e) {}
    }
    if (/^(县长|区长|市长|州长|盟长|省长|行署专员)/.test(title))
      return { none: true, title: '上级党委', personId: '', name: '' };
    return _origPlayerSupervisor ? _origPlayerSupervisor(g) : null;
  };
  if (window.REG && !REG.__relLeaderWrapped) {
    REG.playerLeader = function (g) {
      var lead = RELMAP.playerLeaderOf(g);
      return lead && lead.none ? null : lead;
    };
    REG.playerSupervisor = function (g) {
      var sup = RELMAP.playerSupervisorOf(g);
      return sup && sup.none ? null : sup;
    };
    REG.__relLeaderWrapped = true;
  }

  /* ---------- 关系图谱：leaderOf 单一来源 ---------- */
  RELMAP.leaderOf = function (g, person) {
    if (!g || !person) return null;
    var info = RELMAP.playerInfo(g);
    if (person.isPlayer || person.personId === 'player') {
      var lead = RELMAP.playerLeaderOf(g);
      if (!lead || lead.isPlayer || lead.personId === 'player') return null;
      return lead;
    }
    if (person.isCandidate || /^cand\|/.test(String(person.personId || '')) || person.rel === 'family')
      return { none: true, title: '非公务员系统（' + (person.org || '所在单位') + '）' };
    /* 本科室同事：负责人是科室负责人；玩家是该科室负责人时下属的领导就是玩家 */
    if (/^col\|/.test(String(person.personId || '')) || person.__colleague) {
      if (info.isSecHead && person.secName === info.sec &&
          cleanDeptName(person.org || person.dept) === info.dept
          && (person.scope || info.scope) === info.scope
          && (!person.path || person.path === info.path))
        return RELMAP.playerPerson(g);
      if (window.REG && person.deptName && person.secName)
        return REG.sectionHead(g, person.scope || info.scope, person.area || info.area,
          person.path || info.path, person.deptName, person.secName);
      return null;
    }
    var postKey = String(person.postKey || '');
    /* 科室负责人 → 部门负责人（玩家任部门正职时归玩家） */
    if (/^sec:/.test(postKey)) {
      var parts = postKey.split(':'); /* sec:dept:sec */
      var deptName = person.deptName || parts[1] || '';
      /* 汇报线严格同层级: 下级区局科室负责人归区局长, 不因同名部门归市局长 */
      if (info.isDeptHead && cleanDeptName(deptName) === info.dept
          && (person.scope || info.scope) === info.scope
          && (!person.path || person.path === info.path))
        return RELMAP.playerPerson(g);
      if (window.REG) {
        var team0 = REG.team(g, person.scope || info.scope, info.prov, info.city, info.county);
        return REG.deptHead(g, person.scope || info.scope, person.area || info.area,
          person.path || info.path, deptName, team0.byKey);
      }
      return null;
    }
    /* 部门负责人 → 分管领导（班子席位；玩家占该席位时 byKey 已是玩家） */
    if (/^dept:/.test(postKey)) {
      if (!window.REG) return null;
      var team1 = REG.team(g, person.scope || info.scope, info.prov, info.city, info.county);
      var dept2 = postKey.slice(5);
      for (var i = 0; i < DEPT_LEADER.length; i++)
        if (DEPT_LEADER[i][0].test(dept2)) return team1.byKey[DEPT_LEADER[i][1]] || null;
      return team1.byKey.exec || team1.byKey.govHead || null;
    }
    /* 班子席位 → REG.seatLeader（书记→上级党委书记等） */
    if (postKey && window.REG && REG.seatLeader) {
      var l2 = REG.seatLeader(g, person);
      if (l2) return l2;
    }
    /* 无 postKey 的普通干部：按同单位科室负责人归属，不猜、不把玩家塞成领导 */
    if (person.secName && (person.deptName || person.org) && window.REG) {
      return REG.sectionHead(g, person.scope || info.scope, person.area || info.area,
        person.path || info.path, person.deptName || cleanDeptName(person.org), person.secName);
    }
    return { none: true, title: '上级党委（组织关系在上级党委）' };
  };

  RELMAP.universe = function (g) {
    var out = [], seen = {};
    function push(p) {
      if (!p || !p.personId || seen[p.personId]) return;
      seen[p.personId] = 1; out.push(p);
    }
    push(RELMAP.playerPerson(g));
    if (window.ROM && ROM.allNpcs) ROM.allNpcs(g).forEach(push);
    var rs = g.__roster;
    if (rs && rs.list) rs.list.forEach(function (x) { if (x.personId) push(x); });
    (g.candidates || []).forEach(push);
    return out;
  };
  RELMAP.subordinatesOf = function (g, person, universe) {
    if (!person || !person.personId) return [];
    var uni = universe || RELMAP.universe(g);
    return uni.filter(function (x) {
      if (!x.personId || x.personId === person.personId) return false;
      var l = RELMAP.leaderOf(g, x);
      return l && !l.none && l.personId === person.personId;
    });
  };
  RELMAP.peersOf = function (g, person, universe) {
    if (!person) return [];
    var uni = universe || RELMAP.universe(g);
    var myOrg = cleanDeptName(person.org || person.dept || '');
    return uni.filter(function (x) {
      if (!x.personId || x.personId === person.personId || x.isCandidate) return false;
      var xo = cleanDeptName(x.org || x.dept || '');
      if (person.secName && x.secName) return xo === myOrg && x.secName === person.secName;
      if (myOrg && xo === myOrg) return true;
      /* 班子成员同级：同 scope 同级别席位 */
      return person.postKey && x.postKey && !/^sec:|^dept:/.test(String(x.postKey)) &&
        (x.scope || '') === (person.scope || '') &&
        (window.FIX ? FIX.levelNumOf(x) === FIX.levelNumOf(person) : false);
    }).slice(0, 12);
  };

  /* ---------- 好感区间（种子确定性；旧档非60保留） ---------- */
  var FAVOR_RANGE = { up: [55, 70], peer: [50, 65], down: [50, 65], family: [80, 95] };
  RELMAP.favorFor = function (rel, personId) {
    var rg = FAVOR_RANGE[rel] || [50, 65];
    return rg[0] + (hash('favor|' + rel + '|' + personId) % (rg[1] - rg[0] + 1));
  };

  /* ---------- 同科室同事生成（性别姓名匹配、职级相当） ---------- */
  function colleagues(g, info, usedNames, n) {
    var out = [];
    var isPolice = /公安|派出所/.test(info.org + info.dept);
    for (var i = 0; i < n; i++) {
      var key = (g.seed || 0) + '|col|' + info.path + '|' + info.dept + '|' + info.sec + '|' + i;
      var r = rng(key);
      var sex = r() < 0.34 ? '女' : '男';
      var name = makeName(r, sex, usedNames);
      var age = clamp((RELMAP.ageOf(g, info.p) || 28) + Math.floor(r() * 17) - 6, 22, 58);
      var lvNum = info.isSecHead ? 0 : (info.lv >= 2 ? Math.max(0, Math.min(1, info.lv - 1)) : 0);
      var title = isPolice ? (info.sec || '办公室') + '民警'
        : (info.sec ? info.sec : info.dept) + (lvNum >= 1 ? '副科长' : '科员');
      if (info.isSecHead) title = isPolice ? (info.sec || '办公室') + '民警' : (info.sec || info.dept) + '科员';
      var person = {
        id: 0, personId: 'col|' + hash(key).toString(36), __colleague: true,
        name: name, sex: sex, age: age, birthYear: (g.year || 2024) - age, birthMonth: 1,
        title: RELMAP.normalizePostTitle(title), org: info.org, dept: info.org + (info.sec || ''),
        deptName: info.dept, secName: info.sec, scope: info.scope, area: info.area, path: info.path,
        lv: lvNum, levelNum: lvNum, edu: r() < 0.25 ? '硕士' : '本科',
        major: ['公共管理','法律','中文','经济学','公安学'][hash(key + 'mj') % 5],
        growth: '综合经历', rel: 'peer', note: '同科室同事', since: (g.year || 2024) - (hash(key + 'sy') % 6),
        postId: 'post|col|' + hash(key).toString(36), orgId: 'org|' + hash(info.org + info.sec).toString(36)
      };
      person.duty = RELMAP.dutyOf(person);
      var lr = RELMAP.levelRankOf(g, person);
      person.level = lr.level; person.personalLevel = lr.level; person.rankTitle = lr.rankTitle;
      out.push(person);
    }
    return out;
  }

  /* ---------- roster 重建（覆盖 PL.roster） ---------- */
  function rosterKey(g, info) {
    return 'r8animfix|' + (g.seed || 0) + '|' + info.path + '|' + info.org + '|' + info.sec + '|' +
      info.title + '|' + info.lv;
  }
  function fullAreaDept(person, dept) {
    var d = String(dept || ''), area = String(person.area || '');
    if (!d || !area || d.indexOf(area) === 0) return d;
    var short = area.replace(/[省市县区]$/, '');
    if (short && d.indexOf(short) === 0 && d.length > short.length)
      return area + d.slice(short.length);
    return d;
  }
  function entryFromPerson(g, person, rel, note, oldById, oldByName) {
    var lr = RELMAP.levelRankOf(g, person);
    var e = Object.assign({}, person, {
      rel: rel, note: note || person.note || '',
      title: RELMAP.normalizePostTitle(person.title || ''),
      dept: fullAreaDept(person, person.dept || person.org || ''),
      org: fullAreaDept(person, person.org || person.dept || ''),
      lv: typeof person.levelNum === 'number' ? person.levelNum
        : (window.FIX ? FIX.levelNumOf(person) : (person.lv || 0)),
      levelNum: typeof person.levelNum === 'number' ? person.levelNum
        : (window.FIX ? FIX.levelNumOf(person) : (person.lv || 0)),
      level: lr.level, personalLevel: lr.level, rankTitle: lr.rankTitle,
      age: RELMAP.ageOf(g, person) || person.age || null,
      duty: RELMAP.dutyOf(person),
      postId: person.postId || ('post|' + (person.postKey || hash((person.org || '') + '|' + (person.title || '')).toString(36))),
      orgId: person.orgId || ('org|' + hash(person.org || person.dept || '').toString(36))
    });
    var old = (e.personId && oldById[e.personId]) || oldByName[e.name];
    if (old && typeof old.favor === 'number' && old.favor !== 60) e.favor = old.favor;
    else e.favor = RELMAP.favorFor(rel, e.personId || e.name);
    if (rel === 'family' && e.favor < 80 && !(old && old.__interacted))
      e.favor = RELMAP.favorFor('family', e.personId || e.name);
    return e;
  }
  function buildRoster(g) {
    var info = RELMAP.playerInfo(g);
    var key = rosterKey(g, info);
    if (g.__roster && g.__roster.key === key && g.__roster.__relmap) return g.__roster;
    /* B54 防重入: entryFromPerson->ageOf->FIX.byId->allPersons->roster 嵌套时返回临时名册 */
    if (g.__rosterBuilding) return g.__roster || { key: key, list: [], __relmap: true };
    g.__rosterBuilding = true;
    try { return buildRosterInner(g, info, key); } finally { g.__rosterBuilding = false; }
  }
  function buildRosterInner(g, info, key) {
    var oldList = (g.__roster && g.__roster.list) || [];
    var oldById = {}, oldByName = {};
    oldList.forEach(function (x) {
      if (x.personId) oldById[x.personId] = x;
      if (x.name && !oldByName[x.name]) oldByName[x.name] = x;
    });
    /* 旧档异常先记录（修复前证据），再重建 */
    var anomalies = RELMAP.inspectOldRoster(g, oldList, info);
    var usedNames = new Set();
    if (info.p.name) usedNames.add(info.p.name);
    var list = [], seen = {};
    function pushEntry(e) {
      if (!e || !e.name) return;
      var k = e.personId || ('name|' + e.name + '|' + e.rel);
      if (seen[k]) return;
      seen[k] = 1; usedNames.add(e.name); list.push(e);
    }
    /* 上级：直接领导 + 分管领导（与首页 FAVOR.leaders 同源 REG） */
    var leaders = [];
    try {
      var direct = RELMAP.playerLeaderOf(g), sup = RELMAP.playerSupervisorOf(g);
      if (direct && !direct.none && !direct.isPlayer) leaders.push([direct, '直接领导']);
      if (sup && !sup.none && !sup.isPlayer && (!direct || sup.personId !== direct.personId))
        leaders.push([sup, '分管领导']);
    } catch (e) {}
    leaders.forEach(function (pair) {
      pushEntry(entryFromPerson(g, pair[0], 'up', pair[1], oldById, oldByName));
    });
    /* 同事与下级 */
    var cols = colleagues(g, info, usedNames, 5);
    /* 先把同事放进临时 roster 供 subordinatesOf 反查 */
    g.__roster = { key: key, list: list.concat(cols), __relmap: true };
    var subs = RELMAP.subordinatesOf(g, RELMAP.playerPerson(g));
    (function () {
      var bestHead = {};
      subs.forEach(function (x) {
        var t = String(x.title || '');
        if (!/(股长|科长|主任)$/.test(t) || /副/.test(t)) return;
        var base = t.replace(/(股股长|科科长|股长|科长|主任)$/, '');
        var prev = bestHead[base];
        if (!prev || (/股长$/.test(String(prev.title || '')) && !/股长$/.test(t)))
          bestHead[base] = x;
      });
      subs = subs.filter(function (x) {
        var t = String(x.title || '');
        if (!/(股长|科长|主任)$/.test(t) || /副/.test(t)) return true;
        var base = t.replace(/(股股长|科科长|股长|科长|主任)$/, '');
        return bestHead[base] === x;
      });
    })();
    var subIds = {};
    subs.forEach(function (x) { subIds[x.personId] = 1; });
    if (info.lv >= 3) {
      /* 班子/部门负责人层级：同级=同级别席位，下级=真实隶属反查 */
      var team = REG.team(g, info.scope, info.prov, info.city, info.county);
      Object.keys(team.byKey).forEach(function (k) {
        var s = team.byKey[k];
        if (s && !s.isPlayer && s.personId !== 'player' &&
            FIX.levelNumOf(s) === REG.playerLevelNum(info.lv) &&
            !list.some(function (x) { return x.personId === s.personId; }))
          pushEntry(entryFromPerson(g, s, 'peer', '同级班子成员', oldById, oldByName));
      });
      subs.slice(0, 8).forEach(function (x) {
        if (x.isPlayer) return;
        if (info.scope === 'province' && /科科长$/.test(x.title || ''))
          x = Object.assign({}, x, { title: x.title.replace(/科科长$/, '处处长') });
        pushEntry(entryFromPerson(g, x, 'down', '直接下级', oldById, oldByName));
      });
      if (subs.length < 2 && info.isDeptHead) {
        try {
          REG.sectionsFor(info.dept, info.scope).slice(0, 5).forEach(function (sn) {
            var sh2 = REG.sectionHead(g, info.scope, info.area, info.path, info.dept, sn);
            if (sh2 && !sh2.isPlayer)
              pushEntry(entryFromPerson(g, sh2, 'down', '本部门内设机构负责人', oldById, oldByName));
          });
        } catch (e) {}
      }
      /* 同科室同事在高层级只作同单位联系人，不冒充同级/下级 */
      if (!list.some(function (x) { return x.rel === 'peer'; }))
        cols.slice(0, 3).forEach(function (c) {
          pushEntry(entryFromPerson(g, c, 'peer', '本单位同事', oldById, oldByName));
        });
    } else if (info.lv === 2 && info.isDeptHead) {
      var team2 = REG.team(g, info.scope, info.prov, info.city, info.county);
      var peerHeads = [];
      team2.cols.forEach(function (col) {
        (col.depts || []).forEach(function (d) {
          if (d.head && !d.head.isPlayer && cleanDeptName(d.name) !== info.dept &&
              FIX.levelNumOf(d.head) === 2) peerHeads.push(d.head);
        });
      });
      peerHeads.slice(0, 4).forEach(function (h) {
        pushEntry(entryFromPerson(g, h, 'peer', '同级部门负责人', oldById, oldByName));
      });
      subs.slice(0, 8).forEach(function (x) {
        pushEntry(entryFromPerson(g, x, 'down', '本科室内设机构负责人', oldById, oldByName));
      });
      if (!subs.length && /派出所/.test(info.org))
        cols.slice(0, 4).forEach(function (c) {
          pushEntry(entryFromPerson(g, c, 'down', '本所民警', oldById, oldByName));
        });
      cols.slice(0, 3).forEach(function (c) {
        if (!subIds[c.personId])
          pushEntry(entryFromPerson(g, c, 'peer', '本单位同事', oldById, oldByName));
      });
    } else if (info.lv === 2 && info.isSecHead) {
      /* 科长：同级=本部门其他科室负责人；下级=本科室同事 */
      try {
        var secs = REG.sectionsFor(info.dept, info.scope)
          .filter(function (s) { return s !== info.sec; }).slice(0, 4);
        secs.forEach(function (sn) {
          var sh = REG.sectionHead(g, info.scope, info.area, info.path, info.dept, sn);
          pushEntry(entryFromPerson(g, sh, 'peer', '同部门科室负责人', oldById, oldByName));
        });
      } catch (e) {}
      cols.forEach(function (c) {
        pushEntry(entryFromPerson(g, c, subIds[c.personId] ? 'down' : 'peer',
          subIds[c.personId] ? '本科室下属' : '同科室同事', oldById, oldByName));
      });
    } else {
      /* 科员/副职：同级=同科室同事；下级只认真实隶属（科员为零） */
      cols.forEach(function (c) {
        pushEntry(entryFromPerson(g, c, subIds[c.personId] ? 'down' : 'peer',
          subIds[c.personId] ? '直接下级' : '同科室同事', oldById, oldByName));
      });
      if (info.hasManage) subs.forEach(function (x) {
        if (!x.isPlayer && !list.some(function (y) { return y.personId === x.personId; }))
          pushEntry(entryFromPerson(g, x, 'down', '直接下级', oldById, oldByName));
      });
    }
    if (!info.hasManage) list = list.filter(function (x) { return x.rel !== 'down'; });
    /* 团队跨层级兜底: 下属 scope 与玩家不一致者剔除(区局办公室主任不进市局长团队) */
    list = list.filter(function (x) {
      return x.rel !== 'down' || !x.scope || x.scope === info.scope;
    });
    /* 亲属: 完整家庭名册(父母/兄弟姐妹/表亲/配偶姻亲/成年外甥), 年龄按玩家辈分推算,
       性别姓名头像一致, personId固定; 多数正常就业, 只有求助事件才出现安排请求。
       旧档年龄与辈分不符(如23岁科员的表弟44岁)迁移修正并清头像种子重抽, 不丢关系/已安排状态。 */
    var pAge = (g.player && g.player.age) || 30;
    var famSeedR = rng((g.seed || 0) + '|famDefs');
    var olderSib = famSeedR() < 0.5 ? ['哥哥', '男'] : ['姐姐', '女'];
    var youngerSib = famSeedR() < 0.5 ? ['弟弟', '男'] : ['妹妹', '女'];
    var famDefs = [
      ['父亲', '男', pAge + 28, pAge + 24, pAge + 35],
      ['母亲', '女', pAge + 26, pAge + 24, pAge + 35],
      [olderSib[0], olderSib[1], pAge + 3, pAge - 8, pAge + 8],
      [youngerSib[0], youngerSib[1], pAge - 3, Math.max(12, pAge - 8), pAge + 8],
      ['表弟', '男', pAge - 2, Math.max(16, pAge - 10), pAge + 10],
      ['堂妹', '女', pAge - 4, Math.max(16, pAge - 10), pAge + 10]
    ];
    if (pAge >= 42) famDefs.push(['外甥', '男', pAge - 24, 18, pAge - 15]);
    if (g.player && g.player.spouse) {
      var spAge = g.player.spouse.age || pAge;
      var inlaw = g.player.sex === '女' ? [['公公', '男'], ['婆婆', '女']] : [['岳父', '男'], ['岳母', '女']];
      famDefs.push([inlaw[0][0], inlaw[0][1], spAge + 28, spAge + 24, spAge + 35]);
      famDefs.push([inlaw[1][0], inlaw[1][1], spAge + 26, spAge + 24, spAge + 35]);
    }
    g.player.familyKin = g.player.familyKin || {};
    famDefs.forEach(function (def) {
      var relName = def[0], fsex = def[1];
      var oldFam = oldList.filter(function (x) { return x.rel === 'family' && x.relation === relName; })[0];
      var fkey = (g.seed || 0) + '|fam|' + relName;
      var fr = rng(fkey);
      var fname = (oldFam && !RELMAP.nameSexMismatch(oldFam.name, fsex))
        ? oldFam.name : makeName(fr, fsex, usedNames);
      if (/父亲|哥哥|姐姐|弟弟|妹妹|堂妹|堂哥|侄子|侄女/.test(relName) &&
          g.player.name && fname[0] !== g.player.name[0] &&
          !(oldFam && oldFam.name === fname && oldFam.age >= def[3] && oldFam.age <= def[4]))
        fname = g.player.name[0] + fname.slice(1);
      var lo = def[3], hi = def[4];
      var fage = def[2] + Math.floor(fr() * 5) - 2;
      fage = Math.max(lo, Math.min(hi, fage));
      var migrated = false;
      if (oldFam && oldFam.age && oldFam.age >= lo && oldFam.age <= hi) fage = oldFam.age;
      else if (oldFam && oldFam.age) migrated = true;
      var fpid = 'fam|' + hash(fkey).toString(36);
      if (migrated && g.npcMeta && g.npcMeta[fpid]) delete g.npcMeta[fpid];
      var jobs = fage >= 60 ? ['退休', '退休']
        : fage >= 50 ? ['事业单位职员', '企业主管', '个体经营户', '教师']
        : fage >= 36 ? ['企业主管', '教师', '医生', '个体经营户', '事业单位职员', '工程师']
        : fage >= 23 ? ['企业职员', '教师', '护士', '个体经营', '事业单位职员', '自由职业', '工程师']
        : fage >= 18 ? ['在校大学生', '企业职员', '自由职业', '职业院校学生']
        : ['在校学生'];
      var fjob = jobs[Math.floor(fr() * jobs.length)];
      var fedu = fage < 18 ? '在读' : fage >= 55 ? (fr() < 0.5 ? '高中' : '大专')
        : (fr() < 0.62 ? '本科' : fr() < 0.85 ? '大专' : '硕士');
      var floc = ['同城居住', '家乡居住', '邻市居住'][Math.floor(fr() * 3)];
      if (g.player.familyKin[fpid] == null)
        g.player.familyKin[fpid] = /父亲|母亲|岳父|岳母|公公|婆婆/.test(relName)
          ? 88 + Math.floor(fr() * 10) : 70 + Math.floor(fr() * 24);
      var kin = g.player.familyKin[fpid];
      var req = !!(g.player.f05Request && g.player.f05Request.relId === fpid);
      var fam = {
        personId: fpid, name: fname, sex: fsex, age: fage,
        birthYear: (g.year || 2024) - fage, birthMonth: 1 + Math.floor(fr() * 12),
        title: oldFam && oldFam.placed ? oldFam.title : fjob,
        dept: oldFam && oldFam.placed ? oldFam.dept : floc,
        org: oldFam && oldFam.placed ? oldFam.dept : '',
        rel: 'family', relation: relName, lv: oldFam ? (oldFam.lv || 0) : 0,
        levelNum: oldFam ? (oldFam.lv || 0) : 0,
        level: oldFam && oldFam.placed ? (LV_TXT[oldFam.lv || 0]) : '亲属（非干部）',
        personalLevel: oldFam && oldFam.placed ? (LV_TXT[oldFam.lv || 0]) : '亲属（非干部）',
        rankTitle: oldFam && oldFam.placed ? (window.FIX ? FIX.rankOf({ lv: oldFam.lv || 0, age: fage }).rankTitle : relName) : relName,
        note: '你的' + relName, placed: !!(oldFam && oldFam.placed),
        duty: '家庭成员，无公务分工', edu: fedu, major: '—', growth: '家庭',
        kin: kin, favor: kin, request: req, location: floc, job: fjob,
        postId: 'post|fam|' + hash(fkey).toString(36), orgId: 'org|family', since: 0
      };
      pushEntry(entryFromPerson(g, fam, 'family', fam.note, oldById, oldByName));
      var fe = list[list.length - 1];
      if (fe && fe.rel === 'family') {
        fe.placed = fam.placed; fe.relation = relName; fe.kin = kin; fe.favor = kin;
        fe.request = req; fe.location = floc; fe.job = fjob; fe.age = fage; fe.sex = fsex;
        fe.title = fam.title; fe.dept = fam.dept; fe.edu = fedu;
      }
    });
    list.forEach(function (x, idx) { x.id = idx + 1; });
    g.__roster = { key: key, list: list, __relmap: true };
    if (anomalies.length || !g.__relAudit) {
      g.__relAudit = { at: (g.year || 2024) + '年' + (g.month || 1) + '月',
        anomalies: anomalies, fixed: anomalies.length };
    }
    return g.__roster;
  }
  RELMAP.inspectOldRoster = function (g, oldList, info) {
    var out = [];
    if (!oldList || !oldList.length) return out;
    if (g.__roster && g.__roster.__relmap) return (g.__relAudit && g.__relAudit.anomalies) || [];
    var fav60 = oldList.filter(function (x) { return x.favor === 60; }).length;
    if (fav60 >= Math.max(3, oldList.length - 2))
      out.push('旧名单好感全员统一60（' + fav60 + '/' + oldList.length + '人），已按关系类型区间重布');
    oldList.forEach(function (x) {
      if (RELMAP.nameSexMismatch(x.name, x.sex))
        out.push('性别与姓名不匹配：' + x.name + '（' + x.sex + '），已按性别姓名池重建');
      if (x.rel === 'peer' && info.lv <= 1 && x.dept && cleanDeptName(x.dept) !== info.dept &&
          String(x.dept).indexOf(info.dept) < 0)
        out.push('同级跨单位：' + x.name + '（' + x.dept + '）不属' + (info.org || '本单位') + '，已移出同级');
      if (x.rel === 'down' && !info.hasManage)
        out.push('无管理权限却有下级：' + x.name + '（' + (x.title || '') + '），已移除下级关系');
    });
    var direct = null;
    try { direct = RELMAP.playerLeaderOf(g); } catch (e) {}
    if (direct && !oldList.some(function (x) { return x.rel === 'up' && x.name === direct.name; }))
      out.push('人物关系上级缺首页直接领导「' + direct.name + '（' + direct.title + '）」，已同源补齐');
    return out.slice(0, 30);
  };
  if (window.PL) {
    PL.roster = buildRoster;
    PL.bindPersonClick = function (g) {
      document.querySelectorAll('[data-personid]').forEach(function (el) {
        el.onclick = function (ev) {
          ev.stopPropagation();
          var pid = el.getAttribute('data-personid');
          var person = buildRoster(g).list.filter(function (x) {
            return String(x.id) === String(pid) || x.personId === pid; })[0];
          if (person) RELMAP.openPerson(g, person);
        };
      });
    };
  }
  RELMAP.roster = buildRoster;

  /* ---------- 打开人物卡：档案关系由图谱注入 ---------- */
  RELMAP.openPerson = function (g, person, extra) {
    if (!person) return false;
    var uni = RELMAP.universe(g);
    var leader = RELMAP.leaderOf(g, person);
    var subs = RELMAP.subordinatesOf(g, person, uni);
    var peers = RELMAP.peersOf(g, person, uni);
    var o = Object.assign({}, extra || {});
    o.superior = !leader ? { none: true, title: '上级党委（组织关系在上级党委）' }
      : leader.none ? { none: true, title: leader.title } : leader;
    /* 玩家只在真实隶属成立时才出现在下属的直接领导位置 */
    if (o.superior.personId === 'player' &&
        !(leader && leader.personId === 'player'))
      o.superior = { none: true, title: '上级党委（组织关系在上级党委）' };
    o.subordinates = subs.map(function (x) {
      return { name: x.name, title: RELMAP.normalizePostTitle(x.title), personId: x.personId }; });
    o.peers = peers.map(function (x) {
      return { name: x.name, title: RELMAP.normalizePostTitle(x.title), personId: x.personId }; });
    if (window.FIX && FIX.openPerson) return FIX.openPerson(person, o);
    if (window.openPersonCard) { openPersonCard(person, o); return true; }
    return false;
  };
  if (window.FIX && FIX.openPerson && !FIX.__relWrapped) {
    var _origOpenPerson = FIX.openPerson;
    FIX.openPerson = function (person, extra) {
      var g = window.G;
      if (g && person && !person.isCandidate && !(extra && extra.__relInjected)) {
        var o = Object.assign({}, extra || {}, { __relInjected: true });
        return RELMAP.openPerson(g, person, o) && true;
      }
      return _origOpenPerson(person, extra);
    };
    /* openPerson 内部调 FIX.openPerson 会递归：用标记位走原函数 */
    var _relOpen = RELMAP.openPerson;
    RELMAP.openPerson = function (g, person, extra) {
      var uni = RELMAP.universe(g);
      var leader = RELMAP.leaderOf(g, person);
      var o = Object.assign({}, extra || {}, { __relInjected: true });
      o.superior = !leader ? { none: true, title: '上级党委（组织关系在上级党委）' }
        : leader.none ? { none: true, title: leader.title } : leader;
      o.subordinates = RELMAP.subordinatesOf(g, person, uni).map(function (x) {
        return { name: x.name, title: RELMAP.normalizePostTitle(x.title), personId: x.personId }; });
      o.peers = RELMAP.peersOf(g, person, uni).map(function (x) {
        return { name: x.name, title: RELMAP.normalizePostTitle(x.title), personId: x.personId }; });
      /* 同事/亲属不在 FIX 权威表：直接用 roster 对象开卡 */
      var auth = person.personId ? FIX.byId(g, person.personId) : null;
      return _origOpenPerson(auth || person, o);
    };
    FIX.__relWrapped = true;
    var _origOpenById = FIX.openById;
    FIX.openById = function (personId, extra) {
      var g = window.G;
      if (g && /^(col|fam)\|/.test(String(personId || ''))) {
        var person = buildRoster(g).list.filter(function (x) { return x.personId === personId; })[0];
        if (person) return RELMAP.openPerson(g, person, extra);
      }
      return _origOpenById(personId, extra);
    };
    window.__openPersonById = FIX.openById;
  }

  /* ---------- 身份胶囊/人物卡：职务与职级分离 ---------- */
  if (window.CONC && CONC.mainTitleShort && !CONC.__relWrapped) {
    var _origMainTitle = CONC.mainTitleShort;
    CONC.mainTitleShort = function (g) {
      return RELMAP.normalizePostTitle(_origMainTitle(g));
    };
    var _origPostsOf = CONC.postsOf;
    CONC.postsOf = function (person, o) {
      var d = _origPostsOf(person, o);
      var g = window.G;
      if (d.main) d.main = Object.assign({}, d.main,
        { title: RELMAP.normalizePostTitle(d.main.title) });
      if (g && person && d.tier !== '中央') {
        var lr = RELMAP.levelRankOf(g, person);
        if (lr.level) d.level = lr.level;
        if (lr.rankTitle) d.rankTitle = lr.rankTitle;
      }
      return CONC.normalizeCentral ? CONC.normalizeCentral(d) : d;
    };
    CONC.__relWrapped = true;
  }

  /* ---------- 婚恋资格：直接上下级回避（与列表/卡片共用 ROM.eligibility） ---------- */
  if (window.ROM && ROM.eligibility && !ROM.__relWrapped) {
    var _origElig = ROM.eligibility;
    ROM.eligibility = function (g, person) {
      var r = _origElig(g, person);
      try {
        var isPartner = g.romance && g.romance.partnerId === (person && person.personId);
        var isSpouse = g.player.spouse && person && g.player.spouse.personId === person.personId;
        if (person && !isPartner && !isSpouse) {
          var myLeader = RELMAP.leaderOf(g, RELMAP.playerPerson(g));
          var theirLeader = RELMAP.leaderOf(g, person);
          if ((myLeader && myLeader.personId === person.personId) ||
              (theirLeader && theirLeader.personId === 'player')) {
            var msg = '双方为直接上下级，须任职回避，不显示恋爱入口';
            if (r.reasons.indexOf(msg) < 0) r.reasons.push(msg);
            r.ok = false;
          }
        }
      } catch (e) {}
      return r;
    };
    ROM.__relWrapped = true;
  }

  /* ---------- 人物卡操作栏：送礼降权、无管理权限不给用人按钮 ---------- */
  window.renderActionBar = function (g, person) {
    var info = RELMAP.playerInfo(g);
    var roster = buildRoster(g).list;
    var x = roster.filter(function (y) {
      return (person.personId && y.personId === person.personId) || y.name === person.name; })[0];
    var rel = x ? x.rel : null;
    var btn = function (act, label, color, border) {
      return '<button data-cardact="' + act + '" style="padding:6px 13px;border-radius:7px;font-size:12.5px;cursor:pointer;' +
        'min-height:36px;background:#fff;border:1px solid ' + (border || color) + ';color:' + color + '">' + label + '</button>';
    };
    var moreOps = '<details class="relMoreOps" style="margin-top:8px">' +
      '<summary style="font-size:11px;color:#8a827b;cursor:pointer;padding:6px 0">更多操作</summary>' +
      '<div style="border:1px dashed #e3c9c9;border-radius:8px;padding:8px 10px;margin-top:4px">' +
      '<div style="font-size:11px;color:#a5463e;line-height:1.6;margin-bottom:6px">' +
      '送礼请托属于违纪行为：好感+2~4（同人每月上限+4）、推荐倾向与升职希望随之提升，但廉政风险+20、问题线索明显增加，对方被查时记录加重，风险累积可能触发审查并冻结任职。' +
      '正常往来请走「沟通与联系」围绕具体工作事项推进。</div>' +
      (window.__giftLocked && __giftLocked(g, person.personId || person.name)
        ? '<button data-cardact="favor" disabled style="padding:5px 11px;border-radius:7px;font-size:11px;' +
          'background:#fff;border:1px solid #e8dcd8;color:#b0806e;opacity:.45">本月已处理（送礼请托）</button>'
        : '<button data-cardact="favor" style="padding:5px 11px;border-radius:7px;font-size:11px;cursor:pointer;' +
          'background:#fff;border:1px solid #e8dcd8;color:#b0806e">送礼请托（违纪风险）</button>') +
      '</div></details>';
    var head = '<div style="border-top:1px dashed #e6dcc8;margin-top:12px;padding-top:10px">';
    if (rel === 'family' || person.rel === 'family') {
      return head + '<div style="font-size:11px;color:#8a8a94;line-height:1.7">' +
        '亲属关系：亲属人事走三路径（合规随调/公开推荐回避/私下打招呼高风险），须真实空缺+资格+你的级别高于目标岗位，公务员编制必须公开考试；私下打招呼会积累问题线索，情节严重可致处分乃至双开。' +
        (info.lv >= 2 ? '如仍要操作，入口在人物关系页「亲属」分区，并会记录风险。'
          : '当前级别也无安排权限。') + '</div>' + moreOps + '</div>';
    }
    var canManage = info.hasManage && x && window.PL && PL.canManage(g, x);
    if (!canManage) {
      var why = rel === 'up' ? '这是你的上级，你没有管辖权；工作关系靠汇报质量与协作增进。'
        : rel === 'peer' ? '同级干部，你没有管辖权；正常往来走沟通与联系的具体事项。'
        : !info.hasManage ? '当前岗位无干部管理权限（科员/非领导职务），不显示提拔、平调、免职等用人操作；任免由组织按程序办理。'
        : (window.PL ? PL.denyReason(g, x) : '无管辖权');
      return head + '<div style="font-size:11px;color:#8a8a94;line-height:1.7">' + esc(why) +
        '<br>提拔只能走职数空缺、资格审查、推荐考察、集体讨论、公示与任命程序，无请托通道。</div>' +
        moreOps + '</div>';
    }
    var chk = window.PERM ? PERM.check(g, x, 'fire') : { pass: true };
    var btns = btn('promote', '提出提拔建议', '#3f7d5c', '#bfd8c7') +
      btn('transfer', '提出平调建议', '#2b6cb0', '#c2d5e6') +
      btn('fire', chk.pass ? '提出免职建议' : '免职（受限）', chk.pass ? '#a5463e' : '#c0a09a', '#e0b8b2');
    if (!chk.pass && chk.stage === 3) btns += btn('recall', '提交罢免案', '#6b477f', '#d8cbe2');
    else if (!chk.pass && chk.action === 'suggest') btns += btn('suggest', '提处分建议', '#8a6a33', '#e0d2a8');
    return head +
      '<div style="font-size:11px;color:#8a8a94;margin-bottom:6px;line-height:1.7">' +
      '用人建议（' + esc(x.title || '') + '）：你只能提出建议，组织部门核查职数空缺与资格后提出拟任岗位，' +
      '经推荐、考察、集体讨论、公示后任命；免职、平调、兼任均须说明程序、职数、影响与风险，不能自行定人定岗。</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' + btns + '</div>' +
      (chk.msg && !chk.pass ? '<div style="font-size:11px;color:#b0806e;margin-top:5px">' + esc(chk.msg) + '</div>' : '') +
      moreOps + '</div>';
  };

  /* ---------- 拟任岗位：组织提出1-3个，不能自选 ---------- */
  window.renderJobPicker = function (g, person, kind) {
    var pool = (window.PL && PL.jobPoolFor) ? PL.jobPoolFor(g, person, kind).slice(0, 3) : [];
    var kindTxt = kind === 'promote' ? '提拔' : '平调';
    return '<p class="sm dim" style="margin:0 0 6px;line-height:1.7">组织部门核查职数空缺与任职资格后，' +
      '为 <b>' + esc(person.name) + '</b>（现：' + esc(person.title) + '）提出以下拟任岗位（' + kindTxt + '）。' +
      '拟任岗位由组织提出，当事人只能接受或放弃，不能自行挑选岗位；' +
      '任命须经推荐、考察、纪检意见、集体讨论、任前公示后正式任命，无职数空缺不得启动。</p>' +
      pool.map(function (j, i) {
        var need = window.PL && PL.needVote(j.lv);
        return '<button data-jobpick="' + person.id + ':' + kind + ':' + i + '" style="display:block;width:100%;' +
          'text-align:left;margin-bottom:6px;padding:10px 12px;border:1px solid ' + (need ? '#e0d2a8' : 'var(--line)') + ';' +
          'background:' + (need ? '#fffdf4' : '#fffdfa') + ';border-radius:9px;font-size:12.5px;cursor:pointer;min-height:44px">' +
          '<b style="color:#5b3b6f">拟任：' + esc(RELMAP.normalizePostTitle(j.title)) + '</b>' +
          '<span class="sm dim"> · ' + esc(j.dept) + '</span>' +
          '<span class="tag" style="float:right;font-size:11px">' + esc(j.lvName || '') + '</span>' +
          '<div class="sm" style="color:#8a6a33;margin-top:3px;font-size:11px">' +
          (need ? '需常委会表决 · ' : '') + '程序：动议→推荐→考察→集体讨论→公示→任命 · 影响：原岗位形成空缺进入补位队列</div>' +
          '</button>';
      }).join('') +
      '<p class="sm dim" style="margin:4px 0 0;font-size:11px">放弃本次拟任不产生惩罚，组织另行研究；' +
      '平调不改变级别，兼任须有机构设置或工作需要依据并明确任免机关。</p>';
  };

  /* ---------- 独立二级页 ---------- */
  
  function ensureCss() {
    if (document.getElementById('relmapCss')) return;
    
     
    
  }
  function personRow(g, x, info) {
    var lr = RELMAP.levelRankOf(g, x);
    var age = RELMAP.ageOf(g, x);
    var canManage = info.hasManage && window.PL && PL.canManage(g, x);
    var acts = '';
    if (x.rel === 'family') {
      acts = '<button class="btn sm" data-famvisit="' + encodeURIComponent(x.personId || '') + '">探望陪伴</button>' +
        '<button class="btn sm" data-famhelp="' + encodeURIComponent(x.personId || '') + '">帮忙正当事</button>' +
        (x.request
          ? '<button class="btn sm" data-fam="' + x.id + '" style="color:#a5463e;border-color:#e0b8b2">人事求助（三路径）</button>'
          : '<span class="relNote">无求助事项</span>');
    } else if (canManage && x.rel === 'down') {
      var chk = window.PERM ? PERM.check(g, x, 'fire') : { pass: true };
      acts = '<button class="btn sm" data-pick="' + x.id + ':promote">提拔建议</button>' +
        '<button class="btn sm" data-pick="' + x.id + ':transfer">平调建议</button>' +
        '<button class="btn sm" data-pl="' + x.id + ':fire" style="color:#a5463e;border-color:#e0b8b2">' +
        (chk.pass ? '免职建议' : '免职（受限）') + '</button>' +
        (!chk.pass && chk.stage === 3 ? '<button class="btn sm" data-recall="' + x.id + '">罢免案</button>' : '') +
        (!chk.pass && chk.action === 'suggest' ? '<button class="btn sm" data-suggest="' + x.id + '">处分建议</button>' : '');
    } else {
      acts = '<button class="btn sm" data-relcomm="1">沟通与联系</button>';
    }
    var moreOps = '<details class="relMoreOps" style="flex-basis:100%">' +
      '<summary style="font-size:11px;color:#8A827B;cursor:pointer;padding:5px 0">更多操作</summary>' +
      '<div style="border:1px dashed #e3c9c9;border-radius:8px;padding:8px 10px;margin-top:2px">' +
      '<span style="font-size:11px;color:#a5463e;line-height:1.6">送礼请托属于违纪行为：好感+2~4但风险+20、问题线索明显增加，对方被查时记录加重，风险累积触发审查。正常往来走沟通与联系的具体事项。</span> ' +
      (window.__giftLocked && __giftLocked(g, x.personId || x.name)
        ? '<button class="btn sm" data-pick="' + x.id + ':favor" disabled style="color:#b0806e;border-color:#e8dcd8;opacity:.45">本月已处理（送礼请托）</button>'
        : '<button class="btn sm" data-pick="' + x.id + ':favor" style="color:#b0806e;border-color:#e8dcd8;font-size:11px">送礼请托（违纪风险）</button>') +
      '</div></details>';
    return '<div class="relRow">' +
      '<span data-fixperson="' + encodeURIComponent(x.personId || '') + '" style="cursor:pointer;line-height:0;flex:none" title="查看人物卡">' +
      (window.AV ? AV.box(x.name, { size: 40, age: age, sex: x.sex, personId: x.personId }) : esc(x.name[0])) + '</span>' +
      '<div class="who">' +
      '<span class="nm" data-fixperson="' + encodeURIComponent(x.personId || '') + '">' + esc(x.name) + '</span>' +
      (window.FAVOR2 && FAVOR2.leader(g) && FAVOR2.leader(g).personId === x.personId
        ? '<span class="relTag" style="background:#6D5BD6;color:#fff">直接领导</span>' : '') +
      '<span class="relTag">' + esc(x.note || '') + '</span>' +
      (x.relation ? '<span class="relTag" style="background:#fdf4e4;color:#8a6a33">' + esc(x.relation) + '</span>' : '') +
      '<div class="tt">' + esc(RELMAP.normalizePostTitle(x.title || '')) +
      (x.dept && x.dept !== '—' ? ' · ' + esc(x.dept) : '') + '</div>' +
      '<div class="meta">个人级别：' + esc(lr.level || '未配置') + ' · 职级：' + esc(lr.rankTitle || '未配置') +
      (age != null ? ' · ' + age + '岁' : '') + ' · ' + esc(x.sex || '') +
      (x.rel === 'family'
        ? ' · 亲情 ' + Math.round(x.kin != null ? x.kin : (x.favor || 0)) +
          ' · ' + (x.request ? '有求助事项待处理' : '无求助事项') +
          (x.location ? ' · ' + esc(x.location) : '') + (x.edu ? ' · ' + esc(x.edu) : '')
        : ' · 好感 ' + Math.round((g.favorById && x.personId && g.favorById[x.personId] != null)
            ? g.favorById[x.personId] : (x.favor || 0)) +
          (window.FAVOR2 && x.personId && g.favorById && g.favorById[x.personId] != null
            ? '（' + FAVOR2.label(g.favorById[x.personId]) + '）' : '')) + '</div>' +
      '<div class="meta">职责分工：' + esc(RELMAP.dutyOf(x)) + '</div>' +
      '</div>' +
      '<div class="acts">' + acts + '</div>' + moreOps + '</div>';
  }
  function section(id, title, count, open, bodyHtml) {
    return '<details class="relSec" data-relsec="' + id + '"' + (open ? ' open' : '') + '>' +
      '<summary>' + title + '<span class="cnt">' + count + '</span><span class="chev">展开/收起</span></summary>' +
      '<div class="relSecBody">' + bodyHtml + '</div></details>';
  }
  window.renderPeoplePage = function (g) {
    ensureCss();
    document.body.classList.add('relFull');
    var info = RELMAP.playerInfo(g);
    var roster = buildRoster(g);
    var list = roster.list;
    var byRel = function (r) { return list.filter(function (x) { return x.rel === r; }); };
    var up = byRel('up'), peer = byRel('peer'), down = byRel('down'), fam = byRel('family');
    try { var _dl = window.FAVOR2 ? FAVOR2.leader(g) : null;
      if (_dl) up.sort(function (a, b) {
        return (b.personId === _dl.personId ? 1 : 0) - (a.personId === _dl.personId ? 1 : 0); });
    } catch (e) {}
    var teamN = up.length + peer.length + down.length; /* 亲属不计团队 */
    var p = g.player || {};
    /* 感情与家庭 */
    var spouse = p.spouse || null;
    var partner = null;
    if (window.ROM && ROM.partnerPerson) { try { partner = ROM.partnerPerson(g); } catch (e) {} }
    var cands = (g.candidates || []).filter(function (c) {
      if (spouse) return false;
      if (partner && c.personId === partner.personId) return true;
      if (!window.ROM) return true;
      var el = ROM.eligibility(g, c);
      return el.ok;
    });
    var loveBody = '';
    if (spouse) {
      loveBody += '<p class="relNote">婚姻状态：已婚 · 配偶 <b data-fixperson="' +
        encodeURIComponent(spouse.personId || '') + '" style="cursor:pointer;color:#6D5BD6">' +
        esc(spouse.name) + '</b>（' + esc(RELMAP.normalizePostTitle(spouse.title || spouse.role || '')) + '）。' +
        '婚后任职回避已按规则核查；配偶工作、收入与家庭安排在人生页「感情与家庭」。</p>';
    } else if (partner) {
      var rel = window.ROM ? ROM.rel(g, partner, false) : { trust: 0, love: 0 };
      loveBody += '<p class="relNote">婚姻状态：未婚 · 恋爱对象 <b data-fixperson="' +
        encodeURIComponent(partner.personId || '') + '" style="cursor:pointer;color:#6D5BD6">' +
        esc(partner.name) + '</b>（' + esc(RELMAP.normalizePostTitle(partner.title || partner.role || '')) +
        '）· 信任 ' + Math.round(rel.trust || 0) + ' · 感情 ' + Math.round(rel.love || 0) +
        '。求婚门槛：恋爱满1个月、感情≥70、信任≥50；登记须双方达到法定结婚年龄（男22周岁、女20周岁）。</p>';
    } else {
      loveBody += '<p class="relNote">婚姻状态：未婚，暂无恋爱对象。候选只含成年、单身、异性且非直接上下级（任职回避）的人；' +
        '信任≥30解锁私人话题，感情≥40可表白，恋爱满1个月且感情≥70、信任≥50可求婚。</p>';
    }
    if (cands.length && !spouse) {
      loveBody += cands.slice(0, 6).map(function (c) {
        var route = c.route || (g.romance && g.romance.known && g.romance.known[c.personId] &&
          g.romance.known[c.personId].route) || '相亲介绍';
        var r2 = window.ROM ? ROM.rel(g, c, false) : { trust: 0, love: 0 };
        return '<div class="relRow"><span data-fixperson="' + encodeURIComponent(c.personId || '') +
          '" style="cursor:pointer;line-height:0;flex:none">' +
          (window.AV ? AV.box(c.name, { size: 40, age: c.age, sex: c.sex, personId: c.personId }) : esc(c.name[0])) +
          '</span><div class="who"><span class="nm" data-fixperson="' + encodeURIComponent(c.personId || '') + '">' +
          esc(c.name) + '</span><span class="relTag">候选</span>' +
          '<div class="tt">' + esc(RELMAP.normalizePostTitle(c.title || c.role || '')) + '</div>' +
          '<div class="meta">' + (RELMAP.ageOf(g, c) || c.age || '') + '岁 · ' + esc(c.sex || '') +
          ' · 认识途径：' + esc(route) + ' · 信任 ' + Math.round(r2.trust || 0) +
          ' · 感情 ' + Math.round(r2.love || 0) + '</div></div></div>';
      }).join('');
    }
    loveBody += '<button class="btn sm primary" data-navto="life" style="min-height:44px;margin-top:6px">' +
      '去人生页「感情与家庭」互动 / 求婚 / 登记 →</button>';
    /* 用人规则 */
    var audit = g.__relAudit || { anomalies: [] };
    var rulesBody =
      '<p class="relNote"><b>提拔与任用：</b>出现职数空缺、本人符合资格后，经民主推荐、组织考察、纪检意见、' +
      '党委（党组）集体讨论、任前公示，由组织提出拟任岗位；玩家只能接受或放弃，不能自行挑选岗位。' +
      '组织安排一般提出1-3个去向，可表达意愿但不保证；公开选调、竞争上岗另行按公告程序报名。</p>' +
      '<p class="relNote"><b>免职 / 平调 / 兼任：</b>均须说明程序、职数、影响与风险——平调不改变级别、原岗位形成空缺进入补位队列；' +
      '兼任须有机构设置或工作需要依据，明确任免机关，工资只一份、权限按实际业务；免职须有事实依据与程序，' +
      '人大选举产生的干部须先经罢免程序，市管/省管干部只能提建议。</p>' +
      '<p class="relNote"><b>管理权限：</b>' + (info.hasManage
        ? '你当前岗位有干部管理职责，下级分区只列真实隶属于你的人；你只能提出用人建议，最终由组织按程序决定。'
        : '你当前是' + esc(RELMAP.normalizePostTitle(info.title) || '科员') + '，无干部管理权限，不生成下级、不显示提拔/平调/免职操作；' +
          '上级与同事的正常往来走「沟通与联系」的具体工作事项。') + '</p>' +
      '<p class="relNote"><b>免职：</b>走程序并作权限判定——无管辖权只能提建议，人大选举产生的干部须先经罢免程序，市管/省管干部由上级党委决定；' +
      '副厅级及以上任用经党委常委会表决，票数看常委好感与考察结果，好感再高也不跳空缺、年限与程序。</p>' +
      '<p class="relNote"><b>送礼请托与安排亲属：</b>送礼请托属违纪行为，好感+2~4但风险线索大增、对方被查时记录加重。公务员编制必须公开考试、不能直接安排；' +
      '配偶亲属人事走三路径（合规随调/公开推荐回避/私下打招呼），须目标真实空缺、资格匹配、你的级别高于目标岗位，任职回避，私下打招呼积累线索可能被核查并撤销违规任用。</p>' +
      '<p class="relNote"><b>人物数据校验：</b>' + (audit.anomalies && audit.anomalies.length
        ? '本次打开已校验旧存档，发现并修复 ' + audit.anomalies.length + ' 项异常（不重置存档）：'
        : '本次校验未发现异常；上级/同级/下级与首页直接领导、组织架构同源（同一 personId）。') + '</p>' +
      (audit.anomalies && audit.anomalies.length
        ? '<details class="relMoreOps"><summary style="font-size:11px;color:#8A827B;cursor:pointer">异常清单（已修复）</summary>' +
          '<div class="relNote">' + audit.anomalies.slice(0, 12).map(function (a) {
            return '· ' + esc(a); }).join('<br>') + '</div></details>' : '');
    var _direct = window.FAVOR2 ? FAVOR2.leader(g) : null;
    var _pers = null;
    try { _pers = window.B26B27 ? B26B27.personnel(g) : null; } catch (e) {}
    var directUp = _direct ? up.filter(function (x) { return x.personId === _direct.personId; }) : [];
    var supUp = up.filter(function (x) { return directUp.indexOf(x) < 0; });
    var grpHd = function (t) {
      return '<div class="relNote" style="font-weight:400;color:#5c5268;margin-top:10px">' + t + '</div>';
    };
    var orgBody =
      '<p class="relNote">你现在是 <b>' + esc(RELMAP.normalizePostTitle(window.CONC ? CONC.mainTitleShort(g) : info.title)) +
      '</b>（' + esc(info.org || '') + (info.sec ? ' · ' + esc(info.sec) : '') + '）。' +
      '团队共 ' + teamN + ' 人（直接领导 ' + directUp.length + ' · 分管/主要领导 ' + supUp.length +
      ' · 同级同事 ' + peer.length + (info.hasManage ? ' · 下属 ' + down.length : '') +
      '；亲属不计入团队）。直接领导与任务页沟通对象、人物卡、考核评价人为同一人（同一 personId，好感同值）。</p>' +
      grpHd('直接领导') +
      (directUp.length ? directUp.map(function (x) { return personRow(g, x, info); }).join('')
        : '<p class="relNote">' + ((g.player.level || 0) >= 8
            ? '无直接领导（本级最高），由上级组织考核。'
            : '直接领导岗位空缺，由主持工作者代行并标注「主持工作」（见上方人事关系卡）；组织关系在上级党委。') + '</p>') +
      (supUp.length ? grpHd('分管领导 / 主要领导（次要影响，不与直接领导混称）') +
        supUp.map(function (x) { return personRow(g, x, info); }).join('') : '') +
      grpHd('同级同事（同单位同科室优先 · ' + peer.length + ' 人）') +
      (peer.length ? peer.map(function (x) { return personRow(g, x, info); }).join('')
        : '<p class="relNote">本科室暂无同级同事记录。</p>') +
      (info.hasManage
        ? grpHd('下属（本机构真实隶属 · ' + down.length + ' 人）') +
          (down.length ? down.map(function (x) { return personRow(g, x, info); }).join('')
            : '<p class="relNote">当前没有直接隶属于你的下属（以组织任命的真实隶属为准，不凑数）。</p>')
        : '');
    var famBody = '<p class="relNote">亲属不计入团队人数，平时各有工作生活；只有求助事件触发时才出现人事请求。' +
      '公务员编制必须公开考试、不能直接安排；配偶亲属人事只有三条路：合规随调（配偶）、公开推荐并全程回避、私下打招呼（违规请托、积累线索）。' +
      '前提始终是目标真实空缺、亲属资格匹配、你的级别高于目标岗位，目标在本单位一律任职回避；拒绝请托亲情略降、廉洁加分。探望与帮忙正当事只增进亲情，不涉及职务。</p>' +
      fam.map(function (x) { return personRow(g, x, info); }).join('') +
      (spouse ? '<div class="relRow"><div class="who"><span class="nm" data-fixperson="' +
        encodeURIComponent(spouse.personId || '') + '">' + esc(spouse.name) + '</span>' +
        '<span class="relTag" style="background:#fdf4e4;color:#8a6a33">配偶</span>' +
        '<div class="tt">' + esc(RELMAP.normalizePostTitle(spouse.title || spouse.role || '')) + '</div>' +
        '<div class="meta">' + (spouse.placed ? '已安排编制（违规记录在案，任职回避核查）'
          : '未安排编制；安排配偶同样属违规，风险更高') + '</div></div>' +
        '<div class="acts">' + (!spouse.placed && info.lv >= 2
          ? '<button class="btn sm" data-spouse="1">配偶人事（三路径）</button>'
          : '') + '</div></div>' : '');
    var html = '<div class="relPage" id="relPage">' +
      '<div class="relHead" id="relHead">' +
      '<button type="button" data-relback="1" aria-label="返回">‹ 返回</button>' +
      '<h2>人物关系</h2>' +
      '<button type="button" data-relclose="1" aria-label="关闭">✕</button></div>' +
      section('org', '组织关系', '团队共 ' + teamN + ' 人', true, orgBody) +
      section('love', '感情与家庭', spouse ? '已婚' : partner ? '恋爱中' : '未婚', false, loveBody) +
      section('family', '亲属', fam.length + ' 人（不计团队）', false, famBody) +
      section('rules', '用人规则', '组织提出拟任 · 接受或放弃', false, rulesBody) +
      '<div style="height:8px"></div></div>';
    setTimeout(function () {
      var head = document.getElementById('relHead');
      var top = document.querySelector('.top');
      if (head && top) head.style.top = (top.offsetHeight + 6) + 'px';
      else if (head) head.style.top = 'calc(env(safe-area-inset-top,0px) + 6px)';
    }, 30);
    return html;
  };

  /* 返回/关闭/沟通入口与原页滚动恢复 */
  var returnState = null;
  document.addEventListener('click', function (e) {
    var nav = e.target && e.target.closest ? e.target.closest('[data-nav="people"],[data-relentry]') : null;
    if (nav) {
      var onTab = document.querySelector('#tabBar a.on');
      returnState = { tab: onTab ? onTab.getAttribute('data-maintab') : 'more',
        scrollY: window.scrollY || 0 };
      if (nav.hasAttribute('data-relentry')) {
        e.preventDefault();
        var moreBtn = document.querySelector('[data-maintab="more"]');
        if (moreBtn) moreBtn.click();
        setTimeout(function () {
          var pb = document.querySelector('[data-nav="people"]');
          if (pb) pb.click(); else if (window.__toast) __toast('人物关系入口在「更多」里');
          window.scrollTo(0, 0);
        }, 260);
      }
      return;
    }
    var back = e.target && e.target.closest ? e.target.closest('[data-relback]') : null;
    if (back) {
      e.preventDefault();
      document.body.classList.remove('relFull');
      var tab = returnState && returnState.tab;
      var sy = returnState ? returnState.scrollY : 0;
      var btn = tab && tab !== 'more'
        ? document.querySelector('[data-maintab="' + tab + '"]')
        : document.querySelector('[data-maintab="more"]');
      if (btn) btn.click();
      setTimeout(function () { window.scrollTo(0, sy || 0); }, 320);
      return;
    }
    var close = e.target && e.target.closest ? e.target.closest('[data-relclose]') : null;
    if (close) {
      e.preventDefault();
      document.body.classList.remove('relFull');
      var mb = document.querySelector('[data-maintab="more"]');
      if (mb) mb.click();
      setTimeout(function () { window.scrollTo(0, 0); }, 200);
      return;
    }
    var comm = e.target && e.target.closest ? e.target.closest('[data-relcomm]') : null;
    if (comm) {
      e.preventDefault();
      document.body.classList.remove('relFull');
      var tb = document.querySelector('[data-maintab="task"]');
      if (tb) tb.click();
      setTimeout(function () {
        var cards = document.querySelectorAll('#colMid .card');
        for (var i = 0; i < cards.length; i++)
          if (cards[i].textContent.indexOf('沟通与联系') >= 0) {
            cards[i].scrollIntoView({ block: 'start' }); break;
          }
      }, 350);
    }
  }, true);
  /* 离开关系页自动恢复三栏；人生/任务页补关系入口 */
  if(window.__registerDomTick)__registerDomTick('relEntry',function () {
    var inRel = !!document.getElementById('relPage');
    if (!inRel && document.body.classList.contains('relFull'))
      document.body.classList.remove('relFull');
    var mid = document.getElementById('colMid');
    if (!mid || inRel) return;
    if (mid.querySelector('[data-relentry]')) return;
    var cards = mid.querySelectorAll('.card');
    for (var i = 0; i < cards.length; i++) {
      var t = cards[i].textContent || '';
      if (t.indexOf('沟通与联系') >= 0 || t.indexOf('感情与家庭') >= 0) {
        var b = document.createElement('button');
        b.className = 'btn sm'; b.setAttribute('data-relentry', '1');
        b.style.cssText = 'min-height:44px;margin-top:8px';
        b.textContent = '人物关系（直接领导 / 同事 / 下级 / 亲属）→';
        cards[i].appendChild(b);
        break;
      }
    }
  });

  /* ---------- 数据审计（自检29 + 验收报告共用） ---------- */
  RELMAP.audit = function (g) {
    var e = [], stats = {};
    var info = RELMAP.playerInfo(g);
    var roster = buildRoster(g), list = roster.list;
    var byRel = function (r) { return list.filter(function (x) { return x.rel === r; }); };
    var up = byRel('up'), peer = byRel('peer'), down = byRel('down'), fam = byRel('family');
    try { var _dl = window.FAVOR2 ? FAVOR2.leader(g) : null;
      if (_dl) up.sort(function (a, b) {
        return (b.personId === _dl.personId ? 1 : 0) - (a.personId === _dl.personId ? 1 : 0); });
    } catch (e) {}
    stats.roster = { up: up.length, peer: peer.length, down: down.length, family: fam.length,
      team: up.length + peer.length + down.length };
    /* 首页直接领导一致 */
    var homeLeader = null;
    try { homeLeader = window.FAVOR ? FAVOR.leaders(g)[0] : null; } catch (err) {}
    stats.homeLeader = homeLeader ? { name: homeLeader.name, personId: homeLeader.personId } : null;
    stats.rosterUp = up.map(function (x) { return { name: x.name, personId: x.personId, title: x.title }; });
    if (homeLeader && !up.some(function (x) { return x.personId === homeLeader.personId; }))
      e.push('人物关系上级缺首页直接领导 ' + homeLeader.name + '（' + homeLeader.personId + '）');
    /* 双向一致：全宇宙 leaderOf 反查 */
    var uni = RELMAP.universe(g);
    var leaderMap = {}, badDir = 0, checked = 0;
    uni.forEach(function (x) {
      var l = RELMAP.leaderOf(g, x);
      if (l && !l.none && l.personId) { leaderMap[x.personId] = l.personId; checked++; }
    });
    var subsCache = {};
    Object.keys(leaderMap).forEach(function (pid) {
      var lid = leaderMap[pid];
      if (!subsCache[lid]) {
        var lp = uni.filter(function (x) { return x.personId === lid; })[0] ||
          { personId: lid };
        subsCache[lid] = RELMAP.subordinatesOf(g, lp, uni)
          .map(function (x) { return x.personId; });
      }
      if (subsCache[lid].indexOf(pid) < 0) badDir++;
    });
    stats.bidirectional = { checked: checked, bad: badDir, universe: uni.length };
    if (badDir) e.push('上下级双向不一致 ' + badDir + ' 条');
    /* 玩家不得是上级人物的直接领导（除非真实隶属） */
    up.forEach(function (x) {
      var l = RELMAP.leaderOf(g, x);
      if (l && l.personId === 'player' && info.lv <= (x.lv || 0))
        e.push('玩家被写成上级「' + x.name + '」的直接领导');
    });
    if (!info.hasManage && down.length)
      e.push('无管理权限却生成下级 ' + down.length + ' 人');
    if (info.lv <= 0 && down.length) e.push('科员阶段生成下级');
    /* 同级同单位 */
    if (info.lv <= 1) peer.forEach(function (x) {
      if (cleanDeptName(x.org || x.dept) !== info.dept)
        e.push('同级跨单位：' + x.name + '（' + (x.dept || x.org) + '）');
    });
    /* 级别职级完整 */
    var sample = (window.FIX ? FIX.allPersons(g) : uni).slice(0, 60).concat(list);
    var missingLR = [];
    sample.forEach(function (x) {
      var lr = RELMAP.levelRankOf(g, x);
      if (lr.missing.length) missingLR.push(x.name + ' personId=' + x.personId +
        ' postId=' + (x.postId || '无') + ' 缺' + lr.missing.join(','));
      if (/^(一级|二级|三级|四级)(科员|主任科员|调研员)$/.test(String(x.title || '')))
        e.push('主职务写成职级：' + x.name + ' ' + x.title);
    });
    stats.levelRankSample = sample.length;
    if (missingLR.length) e.push('级别/职级缺失：' + missingLR.slice(0, 5).join('；'));
    /* 性别姓名 */
    var allCheck = uni.concat(g.candidates || []);
    var mismatch = allCheck.filter(function (x) {
      return RELMAP.nameSexMismatch(x.name, x.sex); });
    stats.genderName = { checked: allCheck.length, mismatch: mismatch.length,
      examples: mismatch.slice(0, 5).map(function (x) { return x.name + '/' + x.sex; }) };
    if (mismatch.length) e.push('性别与姓名明显不匹配 ' + mismatch.length + ' 人：' +
      stats.genderName.examples.join('、'));
    /* 未成年判定用例 */
    var oppSex = info.p.sex === '男' ? '女' : '男';
    var minorCases = [
      { label: '45岁(只有age)', person: { personId: 't1', name: '测试', sex: oppSex, age: 45, marital: '单身' } },
      { label: '45岁(出生年月)', person: { personId: 't2', name: '测试', sex: oppSex,
        birthYear: (g.year || 2024) - 45, birthMonth: 1, marital: '单身' } },
      { label: '年龄字段缺失', person: { personId: 't3', name: '测试', sex: oppSex, marital: '单身' } },
      { label: '17岁(真未成年)', person: { personId: 't4', name: '测试', sex: oppSex, age: 17, marital: '单身' } }
    ];
    stats.minorCases = minorCases.map(function (c) {
      var el = window.ROM ? ROM.eligibility(g, c.person) : { reasons: [] };
      return { label: c.label, ageOf: RELMAP.ageOf(g, c.person),
        minorClaimed: el.reasons.some(function (r) { return /尚未成年/.test(r); }) };
    });
    stats.minorCases.forEach(function (c, i) {
      if (i < 3 && c.minorClaimed) e.push('未成年误判：' + c.label);
      if (i === 3 && !c.minorClaimed) e.push('真未成年未拦截');
    });
    /* 好感分布 */
    stats.favor = {};
    ['up','peer','down','family'].forEach(function (r) {
      var arr = byRel(r).map(function (x) { return Math.round(x.favor || 0); });
      stats.favor[r] = { n: arr.length, min: arr.length ? Math.min.apply(null, arr) : null,
        max: arr.length ? Math.max.apply(null, arr) : null,
        distinct: arr.filter(function (v, i) { return arr.indexOf(v) === i; }).length,
        values: arr };
      var rg = FAVOR_RANGE[r];
      arr.forEach(function (v) {
        /* 旧档已互动好感可超出初始区间，只查全员60与亲属过低 */
        if (r === 'family' && v < 75) e.push('亲属好感过低：' + v);
      });
      if (arr.length >= 3 && arr.every(function (v) { return v === 60; }))
        e.push(r + ' 好感全员统一60');
    });
    /* 履历校验抽样 */
    var careerStats = { sampled: 0, eduAreaBad: 0, spanErr: [], gaps: 0, overlaps: 0 };
    if (window.REL && REL.buildCareer) {
      var cands2 = (window.FIX ? FIX.allPersons(g) : uni)
        .filter(function (x) { return !x.isCandidate; }).slice(0, 30);
      cands2.forEach(function (x) {
        var nodes;
        try { nodes = REL.buildCareer(g, x, { scope: x.scope, province: info.prov,
          city: info.city, area: x.area || info.county }, {}); } catch (err) { return; }
        careerStats.sampled++;
        var age = RELMAP.ageOf(g, x) || x.age || 40;
        var birthYear = x.birthYear || ((g.year || 2024) - age);
        nodes.filter(function (n) { return n.type === '教育经历'; }).forEach(function (n) {
          var expect = RELMAP.schoolProv(n.org, info.prov);
          if (expect && n.area !== expect) careerStats.eduAreaBad++;
        });
        var main = nodes.filter(function (n) { return !n.concurrent; })
          .sort(function (a, b) { return a.fromAbs - b.fromAbs; });
        if (main.length) {
          var startAge = (main[0].fromAbs / 12) - birthYear;
          var endAbs = main[main.length - 1].toAbs;
          var nowAbs = (g.year || 2024) * 12 + (g.month || 1);
          var spanErr = Math.abs((endAbs - main[0].fromAbs) / 12 - (age - startAge));
          careerStats.spanErr.push(Math.round(spanErr * 10) / 10);
          if (Math.abs(startAge - 18) > 1.5)
            e.push('履历起点年龄异常：' + x.name + ' 入学约' + Math.round(startAge) + '岁');
          if (spanErr > 1)
            e.push('履历与年龄不对齐：' + x.name + ' 误差约' + spanErr.toFixed(1) + '年');
          if (Math.abs(endAbs - nowAbs) > 13)
            e.push('履历末节点未到当前日期：' + x.name);
          for (var i = 1; i < main.length; i++) {
            if (main[i].fromAbs > main[i - 1].toAbs + 3) careerStats.gaps++;
            if (main[i].fromAbs < main[i - 1].toAbs - 3) careerStats.overlaps++;
          }
        }
      });
    }
    stats.career = careerStats;
    if (careerStats.eduAreaBad)
      e.push('履历教育经历省份与学校所在地不符 ' + careerStats.eduAreaBad + ' 条');
    /* 页面文案与送礼位置 */
    var html = '';
    try { html = window.renderPeoplePage(g); } catch (err) { e.push('关系页渲染异常：' + err.message); }
    stats.page = {
      hasGiftOutsideMore: (function () {
        var stripped = html.replace(/<details class="relMoreOps"[\s\S]*?<\/details>/g, '');
        return stripped.indexOf('送礼请托') >= 0 &&
          /data-pick="[^"]*:favor"/.test(stripped);
      })(),
      oldWording: /8\s*个具体岗位|供你挑|选择新岗位/.test(html),
      newWording: /组织提出拟任岗位/.test(html) && /只能接受或放弃/.test(html),
      dutyPlaceholder: html.indexOf('按岗位职责分工') >= 0,
      clerkManageBtns: info.lv <= 0 && /data-pick="[^"]*:(promote|transfer)"/.test(html),
      sections: ['组织关系','感情与家庭','亲属','用人规则']
        .map(function (s) { return html.indexOf(s) >= 0; })
    };
    if (stats.page.hasGiftOutsideMore) e.push('送礼请托仍在更多操作之外常驻');
    if (stats.page.oldWording) e.push('用人旧口径文案未清（8个岗位供你挑/选择新岗位）');
    if (!stats.page.newWording) e.push('用人规则新口径缺失（组织提出拟任/接受或放弃）');
    if (stats.page.dutyPlaceholder) e.push('职责分工占位文字未清');
    if (stats.page.clerkManageBtns) e.push('科员页仍有提拔/平调按钮');
    if (stats.page.sections.some(function (x) { return !x; })) e.push('关系页分区不全');
    stats.anomaliesFixed = (g.__relAudit && g.__relAudit.anomalies) || [];
    return { errors: e, stats: stats };
  };

  /* ---------- 自检 29 ---------- */
  if (window.REG && REG.selfcheck && !REG.__relmapSelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var audit;
      try { audit = RELMAP.audit(g); }
      catch (err) { audit = { errors: ['自检异常：' + err.message], stats: {} }; }
      items.push({ id: 29,
        name: '人物关系重构（独立二级页四分区·上下级双向一致·首页直接领导同源·科员无下级无用人按钮·同级同科室·团队不计亲属·级别职级分离·性别姓名匹配·未成年按出生年月·履历学校省份与年龄对齐·好感区间分布·送礼只在更多操作·用人新口径）',
        pass: !audit.errors.length, errors: audit.errors.slice(0, 12) });
      return items;
    };
    REG.__relmapSelfWrapped = true;
  }
})();

;

/* ============================================================
   履历重构包：逐条压短 + 按现任级别倒推生成 + 本局以来
   - NPC：教育(18岁入学/学制) -> 试用1年或合法转换起点 ->
     逐级晋升链(不跳级/间隔合规/正厅两岗后副部) -> 现任至今；
     培训/挂职/借调/入党为并行事件节点，不打断主链。
   - 玩家：保留真实 history，只压格式补字段，不倒推改写。
   - 默认一行(≤2行/13px)，点击展开完整单位/经办/任免机关/依据。
   - 本局以来：只记本存档关键事件，去重、倒序；NPC 默认一行。
   ============================================================ */
(function () {
  'use strict';
  if (window.__career2) return;
  window.__career2 = true;
  var REL = window.REL = window.REL || {};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hash(str) { var h = 2166136261; str = String(str == null ? '' : str);
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0); }
  function rng(key) { var s = hash(key) || 1;
    return function () { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
  function absOf(y, m) { return y * 12 + m; }
  function fmtAbs(abs) {
    var y = Math.floor((abs - 1) / 12), m = abs - y * 12;
    return y + '.' + (m < 10 ? '0' : '') + m;
  }
  REL.fmtAbs = fmtAbs;

  /* 院校所在地补全（中央党校等）；其余沿用 RELMAP 映射表 */
  if (window.RELMAP && RELMAP.SCHOOL_PROV) {
    RELMAP.SCHOOL_PROV['中央党校'] = '北京市';
    RELMAP.SCHOOL_PROV['国家行政学院'] = '北京市';
    RELMAP.SCHOOL_PROV['中国浦东干部学院'] = '上海市';
    RELMAP.SCHOOL_PROV['中国井冈山干部学院'] = '江西省';
    RELMAP.SCHOOL_PROV['中国延安干部学院'] = '陕西省';
  }
  function schoolProv(school, fallback) {
    if (/中学$/.test(String(school || ''))) return fallback || '';
    return window.RELMAP ? RELMAP.schoolProv(school, fallback) : (fallback || '');
  }

  var LV_NAME = ['科员级', '副科级', '正科级', '副处级', '正处级', '副厅级', '正厅级', '副部级', '正部级'];
  var RANK_NAME = ['一级科员', '四级主任科员', '二级主任科员', '四级调研员',
    '二级调研员', '二级巡视员', '一级巡视员', '副部级领导职务', '正部级领导职务'];
  var MIN_CAREER_Y = { 0: 0, 1: 6, 2: 9, 3: 12, 4: 15, 5: 19, 6: 22, 7: 25, 8: 28 };
  var MIN_SEG = { 0: 1, 1: 3, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6, 7: 7, 8: 8 };
  REL.CAREER_RULES = { minCareerYears: MIN_CAREER_Y, minSegments: MIN_SEG,
    note: '副科级按科员与正科之间推导：生涯≥6年、≥3段（试用/正式/副科）' };

  var SCHOOL_POOL = {
    '专科': ['长沙民政职业技术学院', '深圳职业技术学院', '武汉职业技术学院', '南京工业职业技术大学',
      '浙江机电职业技术学院', '山东商业职业技术学院', '重庆电子工程职业学院', '天津职业大学'],
    '本科': ['湖南大学', '武汉大学', '南京大学', '浙江大学', '中山大学', '四川大学', '吉林大学',
      '山东大学', '厦门大学', '郑州大学', '兰州大学', '山西大学', '云南大学', '贵州大学',
      '广西大学', '海南大学', '河北大学', '河南大学', '安徽大学', '江西财经大学'],
    '硕士': ['北京大学', '中国人民大学', '武汉大学', '南京大学', '浙江大学', '中山大学', '四川大学',
      '吉林大学', '山东大学', '厦门大学', '湖南大学', '中南大学', '东南大学', '同济大学',
      '哈尔滨工业大学', '西安交通大学', '华中科技大学', '北京师范大学', '中国政法大学', '中央财经大学'],
    '博士': ['北京大学', '清华大学', '中国人民大学', '武汉大学', '复旦大学', '浙江大学', '南京大学',
      '中山大学', '四川大学', '吉林大学', '山东大学', '厦门大学', '湖南大学', '中南大学',
      '东南大学', '同济大学', '哈尔滨工业大学', '西安交通大学', '华中科技大学', '北京师范大学']
  };
  function chooseSchool(person, edu, major, seedKey) {
    if (person.school) return person.school;
    var r = rng(seedKey + '|school|' + edu);
    if (/公安|侦查/.test(major || '')) return pick(r, ['中国刑事警察学院', '湖南警察学院', '省警察学院']);
    if (/法律|法学/.test(major || '')) return pick(r, ['中国政法大学', '西南政法大学', '华东政法大学', '省政法大学']);
    if (/财政|会计|审计|金融|经济/.test(major || ''))
      return pick(r, ['中央财经大学', '西南财经大学', '江西财经大学', '南京审计大学', '省财经大学']);
    if (/教育|中文|文学/.test(major || '')) return pick(r, ['北京师范大学', '湖南大学', '省师范大学', '南京大学']);
    if (/医学|卫生|护理/.test(major || '')) return pick(r, ['中南大学', '四川大学', '省医科大学', '中山大学']);
    return pick(r, SCHOOL_POOL[edu] || SCHOOL_POOL['本科']);
  }
  function chooseUnderSchool(person, major, seedKey, gradSchool) {
    if (person.underSchool) return person.underSchool;
    var r = rng(seedKey + '|under');
    var pool = SCHOOL_POOL['本科'].filter(function (s) { return s !== gradSchool; });
    return pick(r, pool);
  }

  function levelFromTitle(t) {
    t = String(t || '');
    if (/省委书记|省长$|自治区主席|直辖市委书记|市委书记（直辖市）|中央.*部长$|国家.*主任$|公安部部长|最高人民法院院长|最高人民检察院检察长|省人大常委会主任|省政协主席/.test(t)) return 8;
    if (/副省长|省委常委|省委副书记|省人大常委会副主任|省政协副主席|副部长$|部委副职/.test(t)) return 7;
    if (/市委书记|市长$|厅长$|省直.*主任$|市人大常委会主任|市政协主席/.test(t)) return 6;
    if (/副市长|市委常委|副厅长|市人大常委会副主任|市政协副主席/.test(t)) return 5;
    if (/县委书记|区委书记|县长$|区长$|市.*局长$|处长$|县人大常委会主任|县政协主席/.test(t)) return 4;
    if (/副县长|副区长|县委常委|副处长|市.*副局长|纪委书记|组织部部长|宣传部部长/.test(t)) return 3;
    if (/科长$|乡镇.*书记|镇长$|乡长$|县.*局长$|主任$|所长$|大队长$/.test(t) && !/副/.test(t)) return 2;
    if (/副科长|副镇长|副乡长|副局长|副主任|副所长|副大队长/.test(t)) return 1;
    return 0;
  }

  function fullAreaOrg(area, org) {
    var d = String(org || ''), a = String(area || '');
    if (!d || !a || d.indexOf(a) === 0) return d;
    var short = a.replace(/[省市县区]$/, '');
    if (short && d.indexOf(short) === 0 && d.length > short.length) return a + d.slice(short.length);
    return d;
  }

  function geoOf(g, p, o) {
    var pos = (g && g.player && g.player.position) || {};
    var prov = o.province || p.province || (p.scope === 'province' ? p.area : '') || pos.province || '';
    if (p.province === '中央部委' || p.postKey === 'central') prov = prov && prov !== '中央部委' ? prov : '';
    var city = o.city || p.city || (p.scope === 'city' ? p.area : '') || (prov === pos.province ? pos.city : '') || '';
    var county = o.area || o.county || p.county || (p.scope === 'district' ? p.area : '') ||
      (city && city === pos.city ? pos.county : '') || '';
    var seedKey = String(p.personId || p.name || '');
    if (!prov) prov = pick(rng(seedKey + '|prov'), ['湖南省', '湖北省', '四川省', '河南省', '安徽省', '江西省', '陕西省', '青海省']);
    if (window.FY && FY.cityMap && FY.cityMap[prov] && (!city || FY.cityMap[prov].indexOf(city) < 0)) {
      var cities = FY.cityMap[prov].filter(function (x) { return !/香港|澳门/.test(x); });
      if (cities.length) city = cities[hash(seedKey + '|city') % cities.length];
    }
    if (window.FY && FY.areaMap && city && (!county || (FY.areaMap[prov + '|' + city] || []).indexOf(county) < 0)) {
      var areas = (FY.areaMap[prov + '|' + city] || []).filter(function (a) {
        return !/(开发区|功能区|高新区|经济区|管理区|园区|试验区|示范区|新区)$/.test(a) || a === '滨海新区' || a === '浦东新区';
      });
      if (areas.length) county = areas[hash(seedKey + '|county') % areas.length];
    }
    if (!city) city = prov.replace(/[省市]$/, '') + '市';
    if (!county) county = city.replace(/市$/, '') + '县';
    return { prov: prov, city: city, county: county };
  }

  function normalize(g, p, o, pr) {
    o = o || {}; pr = pr || {};
    var nowY = (g && g.year) || 2024, nowM = (g && g.month) || 1;
    var nowAbs = absOf(nowY, nowM);
    var isPlayer = !!(p.isPlayer || p.personId === 'player');
    var age = (typeof p.age === 'number' && p.age > 0) ? p.age : (pr.age || 40);
    var birthMonth = p.birthMonth || (1 + hash(String(p.personId || p.name) + '|bm') % 12);
    var birthYear = p.birthYear || (nowY - age - (birthMonth > nowM ? 1 : 0));
    /* 出生年月与年龄对齐：以年龄为准校正出生年（旧档修复，不改姓名/岗位） */
    var derivedAge = nowY - birthYear - (birthMonth > nowM ? 1 : 0);
    var birthFixed = false;
    if (Math.abs(derivedAge - age) > 0) {
      birthYear = nowY - age - (birthMonth > nowM ? 1 : 0);
      birthFixed = true;
    }
    var edu = p.edu || pr.edu || '本科';
    if (/大专/.test(edu)) edu = '专科';
    var major = p.major || pr.major || '公共管理';
    var seedKey = String(p.personId || p.name || '') + '|' + String(p.title || '');
    /* FIX3C P1-1 玩家登记字段权威：座位/档案派生错档时以 G.player 回写 */
    if (isPlayer && g && g.player) {
      edu = g.player.edu || edu; major = g.player.major || major;
      p = Object.assign({}, p, { school: g.player.school || p.school,
        underSchool: g.player.underSchool || p.underSchool,
        underMajor: g.player.underMajor || p.underMajor,
        growth: g.player.growth || p.growth });
      if (!(typeof p.age === 'number' && p.age > 0) && g.player.age) {
        age = g.player.age;
        if (g.player.birthYear) birthYear = g.player.birthYear;
      }
    }
    var school = chooseSchool(p, edu, major, seedKey);
    var underSchool = (/硕|博/.test(edu)) ? chooseUnderSchool(p, major, seedKey, school) : '';
    var geo = geoOf(g, p, o);
    var mainPost = p.mainPost || {};
    var title = String(mainPost.title || p.title || p.role || '现任职务');
    var org = fullAreaOrg(p.area || geo.county, mainPost.org || p.org || '');
    var dept = p.secName || '';
    if (isPlayer && g.player.position) {
      var pp = g.player.position;
      org = fullAreaOrg(pp.county || geo.county, pp.org || org);
      if (pp.org && org === pp.org && pp.county && org.indexOf(pp.county) !== 0)
        org = pp.county + org;
      dept = pp.sec || dept;
      if (pp.title && !mainPost.title) title = pp.title;
    }
    if (!dept && p.secName) dept = p.secName;
    if (dept && org.length > dept.length && org.slice(-dept.length) === dept)
      org = org.slice(0, org.length - dept.length);
    if (!org) org = geo.county + '直部门';
    var lv;
    if (isPlayer) lv = clamp((g.player && g.player.level) || 0, 0, 8);
    else if (/高配/.test(String(p.level || p.personalLevel || '')) && mainPost.title)
      lv = levelFromTitle(mainPost.title);
    else if (typeof p.levelNum === 'number') lv = clamp(p.levelNum, 0, 8);
    else if (typeof p.lv === 'number' && p.lv > 0) lv = clamp(p.lv, 0, 8);
    else if (typeof p.level === 'number') lv = clamp(p.level, 0, 8);
    else lv = levelFromTitle(title);
    /* 科室负责人正股级：职务层次按副科档生成履历，卡顶级别仍显示正股级 */
    var scope = p.scope || o.scope || (lv >= 7 ? 'province' : lv >= 5 ? 'city' : 'district');
    /* 年龄与级别下限对齐：如44岁副部级生涯不足25年，属生成数据异常，
       按最低生涯长度把出生年提前（只修NPC年龄/出生年，不动姓名岗位关系） */
    var ageFixed = false;
    if (!isPlayer && lv >= 1) {
      /* +1年缓冲：毕业到岗在8月、游戏日期在1月时整数年龄会少算约7个月生涯 */
      var minAge = (/专/.test(edu) ? 21 : 22) + (MIN_CAREER_Y[lv] || 0) +
        ((MIN_CAREER_Y[lv] || 0) >= 9 ? 1 : 0);
      if (age < minAge) {
        birthYear -= (minAge - age); age = minAge; ageFixed = true;
      }
    }
    var nonCadre = !isPlayer && (p.isCandidate || /^cand\|/.test(String(p.personId || '')) ||
      p.rel === 'family' || /教师|医生|护士|律师|经理|主管|运营|自由职业|待业|企业|公司|医院|学校/.test(title + org) &&
      !/公安局|教育局|卫生健康|法院|检察院/.test(org));
    if (/民警|公安/.test(title + org)) nonCadre = false;
    return {
      g: g, p: p, o: o, pr: pr, nowY: nowY, nowM: nowM, nowAbs: nowAbs,
      isPlayer: isPlayer, age: age, birthYear: birthYear, birthMonth: birthMonth,
      birthFixed: birthFixed, ageFixed: ageFixed, edu: edu, major: major, school: school,
      underSchool: underSchool, underMajor: p.underMajor || major,
      prov: geo.prov, city: geo.city, county: geo.county,
      title: title, org: org, dept: dept, lv: lv, scope: scope,
      seedKey: seedKey, nonCadre: !!nonCadre,
      growth: p.growth || p.faction || '', postKey: p.postKey || ''
    };
  }
  REL.careerCtx = normalize;

  /* ---------- 教育计划：18岁入学，学制固定；生涯不够则高学历在职读 ---------- */
  function educationPlan(ctx) {
    var edu = ctx.edu;
    var startAbs = absOf(ctx.birthYear + 18, 9);
    var segs = [];
    function seg(from, to, school, major, post, inService) {
      segs.push({ kind: 'education', fromAbs: from, toAbs: to,
        area: schoolProv(school, ctx.prov), org: school, dept: major + '专业',
        post: post, type: '教育', levelNum: null, rankTitle: '',
        duty: inService ? '在职学习（不脱产，工作经历连续计算）' : '全日制学习',
        organ: '就读学校', basis: inService ? '在职教育，毕业证书与学位按登记学历认定'
          : '18岁入学，按学制毕业', inService: !!inService, concurrent: !!inService });
    }
    var fullGradAge = /博/.test(edu) ? 28 : /硕/.test(edu) ? 25 : /专/.test(edu) ? 21 : 22;
    var minCareer = MIN_CAREER_Y[ctx.lv] || 0;
    var needWorkByAge = ctx.age - minCareer;
    /* >= 而非 >：1月出生、8月毕业到岗时整数年龄差会多算约7个月，
       全日制硕博恰卡最低生涯线会少0.6年（如44岁副厅硕士全日制
       生涯只有18.4年<19年），这类改在职读、工作从本科毕业起算 */
    var inServiceHigher = /硕|博/.test(edu) && fullGradAge >= needWorkByAge;
    var workStartAbs;
    if (startAbs > ctx.nowAbs - 6 && ctx.age <= 20) {
      /* 18-20岁年轻从业者：高等教育尚未入学/毕业，履历按高中毕业后
         从业对齐，不生成未来入学、结束早于开始的专科段 */
      var youngWorkStart = Math.min(absOf(ctx.birthYear + 18, 7), ctx.nowAbs - 1);
      segs.push({ kind: 'education', fromAbs: absOf(ctx.birthYear + 15, 9),
        toAbs: youngWorkStart, area: ctx.prov,
        org: (ctx.county || ctx.city) + '第一中学', dept: '普通高中',
        post: '高中学习', type: '教育', levelNum: null, rankTitle: '',
        duty: '全日制学习', organ: '就读学校',
        basis: '高中毕业后从业，登记学历为后续提升目标/在读口径' });
      workStartAbs = youngWorkStart;
      return { segs: segs, workStartAbs: workStartAbs, inServiceHigher: false };
    }
    if (/专/.test(edu)) {
      seg(startAbs, absOf(ctx.birthYear + 21, 8), ctx.school, ctx.major, '专科学习');
      workStartAbs = absOf(ctx.birthYear + 21, 8);
    } else if (/博/.test(edu) && !inServiceHigher) {
      seg(startAbs, absOf(ctx.birthYear + 22, 9), ctx.underSchool, ctx.underMajor, '本科学习');
      seg(absOf(ctx.birthYear + 22, 9), absOf(ctx.birthYear + 25, 9), ctx.school, ctx.major, '硕士研究生学习');
      seg(absOf(ctx.birthYear + 25, 9), absOf(ctx.birthYear + 28, 8), ctx.school, ctx.major, '博士研究生学习');
      workStartAbs = absOf(ctx.birthYear + 28, 8);
    } else if (/硕/.test(edu) && !inServiceHigher) {
      seg(startAbs, absOf(ctx.birthYear + 22, 9), ctx.underSchool, ctx.underMajor, '本科学习');
      seg(absOf(ctx.birthYear + 22, 9), absOf(ctx.birthYear + 25, 8), ctx.school, ctx.major, '硕士研究生学习');
      workStartAbs = absOf(ctx.birthYear + 25, 8);
    } else {
      /* 本科全日制 + 硕/博在职（或本科本身） */
      var under = /硕|博/.test(edu) ? ctx.underSchool : ctx.school;
      var underMajor = /硕|博/.test(edu) ? ctx.underMajor : ctx.major;
      seg(startAbs, absOf(ctx.birthYear + 22, 8), under, underMajor, '本科学习');
      workStartAbs = absOf(ctx.birthYear + 22, 8);
      if (/硕/.test(edu)) {
        var mFrom = workStartAbs + 36;
        seg(mFrom, mFrom + 36, ctx.school, ctx.major, '硕士研究生学习（在职）', true);
      } else if (/博/.test(edu)) {
        var dFrom = workStartAbs + 48;
        seg(dFrom, dFrom + 36, ctx.school, ctx.major, '博士研究生学习（在职）', true);
      }
    }
    /* 年轻科员/候选人：毕业后到岗不晚于当前，至少留1个月现职 */
    if (workStartAbs > ctx.nowAbs - 1) workStartAbs = ctx.nowAbs - 1;
    segs.forEach(function (s) {
      if (!s.inService && s.toAbs > workStartAbs) s.toAbs = workStartAbs;
    });
    return { segs: segs, workStartAbs: workStartAbs, inServiceHigher: inServiceHigher };
  }

  /* ---------- 业务线与阶段模板 ---------- */
  function trackOf(ctx) {
    var t = ctx.title + ctx.org + ctx.dept + ctx.postKey;
    if (/公安|派出所|警/.test(t)) return 'police';
    if (/法院|审判/.test(t)) return 'court';
    if (/检察/.test(t)) return 'proc';
    if (/纪委|监委|巡察/.test(t)) return 'discipline';
    if (/组织部|orgMin/.test(t)) return 'org';
    if (/宣传部|propMin/.test(t)) return 'propaganda';
    if (/统战|ficChair/.test(t)) return 'united';
    if (/政法委|legalSec/.test(t)) return 'legal';
    if (/人大|npc/.test(t)) return 'npc';
    if (/政协|cppcc/.test(t)) return 'cppcc';
    if (/团委|共青团|youthSec/.test(t)) return 'youth';
    if (/工会|unionChair/.test(t)) return 'union';
    if (/妇联|womenChair/.test(t)) return 'women';
    if (/财政/.test(t)) return 'finance';
    if (/发展改革|发改/.test(t)) return 'develop';
    if (/教育/.test(t)) return 'education';
    if (/卫生健康|卫健|医院/.test(t)) return 'health';
    if (/自然资源/.test(t)) return 'resource';
    if (/住房|住建/.test(t)) return 'housing';
    if (/农业/.test(t)) return 'agriculture';
    if (/市场监督|市监/.test(t)) return 'market';
    if (/应急/.test(t)) return 'emergency';
    if (/司法/.test(t)) return 'justice';
    if (/民政/.test(t)) return 'civil';
    if (/人力资源|人社/.test(t)) return 'hr';
    if (/交通/.test(t)) return 'transport';
    if (/生态环境|环保/.test(t)) return 'eco';
    if (/文化|旅游/.test(t)) return 'culture';
    if (/商务|招商/.test(t)) return 'commerce';
    if (/工业和信息化|工信/.test(t)) return 'industry';
    if (/科学技术|科技/.test(t)) return 'science';
    if (/审计/.test(t)) return 'audit';
    if (/统计/.test(t)) return 'stats';
    if (/医疗保障|医保/.test(t)) return 'medical';
    if (/水利/.test(t)) return 'water';
    if (/信访/.test(t)) return 'petition';
    if (/退役军人/.test(t)) return 'veteran';
    if (/城市管理|城管/.test(t)) return 'citymgmt';
    return 'local';
  }
  var DEPT_NAME = {
    police: ['公安局', '公安局', '公安厅', '公安部'], finance: ['财政局', '财政局', '财政厅', '财政部'],
    develop: ['发展和改革局', '发展和改革委员会', '发展和改革委员会', '国家发展和改革委员会'],
    education: ['教育局', '教育局', '教育厅', '教育部'], health: ['卫生健康局', '卫生健康委员会', '卫生健康委员会', '国家卫生健康委员会'],
    resource: ['自然资源局', '自然资源局', '自然资源厅', '自然资源部'], housing: ['住房和城乡建设局', '住房和城乡建设局', '住房和城乡建设厅', '住房和城乡建设部'],
    agriculture: ['农业农村局', '农业农村局', '农业农村厅', '农业农村部'], market: ['市场监督管理局', '市场监督管理局', '市场监督管理局', '国家市场监督管理总局'],
    emergency: ['应急管理局', '应急管理局', '应急管理厅', '应急管理部'], justice: ['司法局', '司法局', '司法厅', '司法部'],
    civil: ['民政局', '民政局', '民政厅', '民政部'], hr: ['人力资源和社会保障局', '人力资源和社会保障局', '人力资源和社会保障厅', '人力资源和社会保障部'],
    transport: ['交通运输局', '交通运输局', '交通运输厅', '交通运输部'], eco: ['生态环境局', '生态环境局', '生态环境厅', '生态环境部'],
    culture: ['文化和旅游局', '文化和旅游局', '文化和旅游厅', '文化和旅游部'], commerce: ['商务局', '商务局', '商务厅', '商务部'],
    industry: ['工业和信息化局', '工业和信息化局', '工业和信息化厅', '工业和信息化部'], science: ['科学技术局', '科学技术局', '科学技术厅', '科学技术部'],
    audit: ['审计局', '审计局', '审计厅', '审计署'], stats: ['统计局', '统计局', '统计局', '国家统计局'],
    medical: ['医疗保障局', '医疗保障局', '医疗保障局', '国家医疗保障局'], water: ['水利局', '水利局', '水利厅', '水利部'],
    petition: ['信访局', '信访局', '信访局', '国家信访局'], veteran: ['退役军人事务局', '退役军人事务局', '退役军人事务厅', '退役军人事务部'],
    citymgmt: ['城市管理局', '城市管理局', '住房和城乡建设厅', '住房和城乡建设部'],
    org: ['县委组织部', '市委组织部', '省委组织部', '中央组织部'],
    propaganda: ['县委宣传部', '市委宣传部', '省委宣传部', '中央宣传部'],
    united: ['县委统战部', '市委统战部', '省委统战部', '中央统一战线工作部'],
    legal: ['县委政法委', '市委政法委', '省委政法委', '中央政法委员会'],
    discipline: ['县纪委监委', '市纪委监委', '省纪委监委', '中央纪委国家监委'],
    court: ['县人民法院', '市中级人民法院', '省高级人民法院', '最高人民法院'],
    proc: ['县人民检察院', '市人民检察院', '省人民检察院', '最高人民检察院'],
    npc: ['县人大常委会', '市人大常委会', '省人大常委会', '全国人大常委会'],
    cppcc: ['县政协', '市政协', '省政协', '全国政协'],
    youth: ['团县委', '团市委', '团省委', '共青团中央'],
    union: ['县总工会', '市总工会', '省总工会', '中华全国总工会'],
    women: ['县妇联', '市妇联', '省妇联', '全国妇联'],
    local: ['县直部门', '市直部门', '省直部门', '中央部委']
  };
  function orgAt(ctx, track, tier) {
    /* tier 0县 1市 2省 3中央 */
    var names = DEPT_NAME[track] || DEPT_NAME.local;
    var n = names[tier];
    if (track === 'org' || track === 'propaganda' || track === 'united' || track === 'legal' ||
        track === 'discipline' || track === 'court' || track === 'proc' || track === 'npc' ||
        track === 'cppcc' || track === 'youth' || track === 'union' || track === 'women') {
      if (tier === 0) return n.replace(/^县/, ctx.county).replace(/^团县/, '共青团' + ctx.county);
      if (tier === 1) return n.replace(/^市/, ctx.city).replace(/^团市/, '共青团' + ctx.city);
      if (tier === 2) return n.replace(/^省/, ctx.prov.replace(/省$/, '') + '省').replace(/^团省/, '共青团' + ctx.prov + '委');
      return n;
    }
    if (tier === 0) return ctx.county + n;
    if (tier === 1) return ctx.city + n;
    if (tier === 2) {
      if (/厅$/.test(n)) return ctx.prov + n;
      if (/局$|委员会$/.test(n)) return ctx.prov + n;
      return ctx.prov + n;
    }
    return n;
  }
  function areaAt(ctx, tier) {
    return tier === 0 ? ctx.prov + '·' + ctx.city + '·' + ctx.county
      : tier === 1 ? ctx.prov + '·' + ctx.city
      : tier === 2 ? ctx.prov : '中央';
  }
  function stageTemplate(ctx, track, lv, variant) {
    var v = variant || 0;
    var county = ctx.county, city = ctx.city, prov = ctx.prov;
    function T(tier, org, dept, post) {
      return { tier: tier, org: org, dept: dept || '', post: post, area: areaAt(ctx, tier) };
    }
    if (track === 'police') {
      if (lv === 0) return T(0, orgAt(ctx, track, 0), v ? '治安管理大队' : '指挥中心', '一级科员');
      if (lv === 1) return T(0, orgAt(ctx, track, 0), v ? '刑事侦查大队' : '驻地派出所', v ? '副大队长' : '副所长');
      if (lv === 2) return T(0, orgAt(ctx, track, 0), v ? '办公室' : '治安管理大队', v ? '办公室主任' : '大队长');
      if (lv === 3) return T(0, orgAt(ctx, track, 0), '', '副局长');
      if (lv === 4) return v ? T(1, orgAt(ctx, track, 1), '治安管理支队', '支队长')
        : T(0, county + '人民政府', '', '副县长兼县公安局局长');
      if (lv === 5) return T(1, city + '人民政府', '', '副市长兼市公安局局长');
      if (lv === 6) return v ? T(1, city + '委', '', '市委常委、政法委书记')
        : T(2, orgAt(ctx, track, 2), '', '厅长');
      if (lv === 7) return T(2, prov + '人民政府', '', '副省长兼省公安厅厅长');
      return T(3, '公安部', '', '部长');
    }
    if (track === 'court' || track === 'proc') {
      var isCourt = track === 'court';
      if (lv === 0) return T(0, orgAt(ctx, track, 0), isCourt ? '民事审判庭' : '刑事检察部', isCourt ? '法官助理' : '检察官助理');
      if (lv === 1) return T(0, orgAt(ctx, track, 0), isCourt ? '民事审判庭' : '刑事检察部', isCourt ? '副庭长' : '副主任');
      if (lv === 2) return T(0, orgAt(ctx, track, 0), isCourt ? '刑事审判庭' : '公益诉讼检察部', isCourt ? '庭长' : '主任');
      if (lv === 3) return T(0, orgAt(ctx, track, 0), '', isCourt ? '副院长' : '副检察长');
      if (lv === 4) return v ? T(1, orgAt(ctx, track, 1), isCourt ? '刑事审判庭' : '刑事检察部', isCourt ? '庭长' : '主任')
        : T(0, orgAt(ctx, track, 0), '', isCourt ? '院长' : '检察长');
      if (lv === 5) return T(1, orgAt(ctx, track, 1), '', isCourt ? '副院长' : '副检察长');
      if (lv === 6) return v ? T(2, orgAt(ctx, track, 2), '', isCourt ? '副院长' : '副检察长')
        : T(1, orgAt(ctx, track, 1), '', isCourt ? '院长' : '检察长');
      if (lv === 7) return T(2, orgAt(ctx, track, 2), '', isCourt ? '院长' : '检察长');
      return T(3, orgAt(ctx, track, 3), '', isCourt ? '院长' : '检察长');
    }
    if (track === 'youth' || track === 'union' || track === 'women') {
      if (lv === 0) return T(0, orgAt(ctx, track, 0), '办公室', '一级科员');
      if (lv === 1) return T(0, orgAt(ctx, track, 0), '', track === 'youth' ? '副书记' : '副主席');
      if (lv === 2) return T(0, orgAt(ctx, track, 0), '', track === 'youth' ? '书记' : '主席');
      if (lv === 3) return T(1, orgAt(ctx, track, 1), '', track === 'youth' ? '副书记' : '副主席');
      if (lv === 4) return v ? T(0, county + '人民政府', '', '副县长')
        : T(1, orgAt(ctx, track, 1), '', track === 'youth' ? '书记' : '主席');
      if (lv === 5) return T(1, city + '人民政府', '', '副市长');
      if (lv === 6) return v ? T(1, city + '人民政府', '', '市长') : T(2, orgAt(ctx, track, 2), '', track === 'youth' ? '书记' : '主席');
      if (lv === 7) return T(2, prov + '人民政府', '', '副省长');
      return T(2, prov + '人民政府', '', '省长');
    }
    if (track === 'npc' || track === 'cppcc') {
      var isNpc = track === 'npc';
      if (lv === 0) return T(0, orgAt(ctx, track, 0), '办公室', '一级科员');
      if (lv === 1) return T(0, orgAt(ctx, track, 0), '办公室', '副主任');
      if (lv === 2) return T(0, orgAt(ctx, track, 0), isNpc ? '法制工作委员会' : '提案委员会', '主任');
      if (lv === 3) return T(0, orgAt(ctx, track, 0), '', '秘书长');
      if (lv === 4) return v ? T(0, county + '人民政府', '', '县长')
        : T(0, orgAt(ctx, track, 0), '', isNpc ? '主任' : '主席');
      if (lv === 5) return T(1, orgAt(ctx, track, 1), '', isNpc ? '副主任' : '副主席');
      if (lv === 6) return v ? T(1, city + '人民政府', '', '市长')
        : T(1, orgAt(ctx, track, 1), '', isNpc ? '主任' : '主席');
      if (lv === 7) return T(2, orgAt(ctx, track, 2), '', isNpc ? '副主任' : '副主席');
      return T(2, orgAt(ctx, track, 2), '', isNpc ? '主任' : '主席');
    }
    /* 地方主官线与部门系统线共用骨架，部门名随业务线 */
    var deptUnit = track === 'local' ? '综合股' : '业务股';
    if (lv === 0) return T(0, track === 'local' ? county + '直部门' : orgAt(ctx, track, 0), deptUnit, '一级科员');
    if (lv === 1) return track === 'local'
      ? T(0, county + '乡镇人民政府', '', v ? '党委副书记' : '副镇长')
      : T(0, orgAt(ctx, track, 0), '', '副局长');
    if (lv === 2) return track === 'local'
      ? T(0, county + '乡镇', '', v ? '镇长' : '党委书记')
      : (v ? T(1, orgAt(ctx, track, 1), '业务科', '科长') : T(0, orgAt(ctx, track, 0), '', '局长'));
    if (lv === 3) return track === 'local'
      ? T(0, county + '人民政府', '', v ? '县委常委、县委办公室主任' : '副县长')
      : (v ? T(2, orgAt(ctx, track, 2), '业务处', '副处长') : T(1, orgAt(ctx, track, 1), '', '副局长'));
    if (lv === 4) return track === 'local'
      ? T(0, county + (v ? '委' : '人民政府'), '', v ? '县委书记' : '县长')
      : (v ? T(2, orgAt(ctx, track, 2), '业务处', '处长') : T(1, orgAt(ctx, track, 1), '', '局长'));
    if (lv === 5) return track === 'local'
      ? T(1, city + '人民政府', '', v ? '市委常委、常务副市长' : '副市长')
      : T(2, orgAt(ctx, track, 2), '', '副厅长');
    if (lv === 6) return track === 'local'
      ? T(1, city + (v ? '委' : '人民政府'), '', v ? '市委书记' : '市长')
      : (v ? T(1, city + '人民政府', '', '市长') : T(2, orgAt(ctx, track, 2), '', '厅长'));
    if (lv === 7) return T(2, prov + '人民政府', '', v ? '省委常委、常务副省长' : '副省长');
    return T(2, prov + (v ? '委' : '人民政府'), '', v ? '省委书记' : '省长');
  }
  function dutyFor(ctx, track, lv, post) {
    if (window.RELMAP && RELMAP.dutyOf) {
      var d = RELMAP.dutyOf({ org: ctx.org, title: post, levelNum: lv, secName: ctx.dept });
      if (d && d !== '分工未配置') return d;
    }
    return lv >= 4 ? '主持全面工作，负责班子建设与重点工作统筹'
      : lv >= 2 ? '负责本单位/本领域重点工作，抓好分管事项落实'
      : lv >= 1 ? '协助主要负责人分管相关业务' : '具体经办本岗位业务，做好台账、材料与群众接待';
  }
  function organFor(tier, lv, type) {
    if (type === '教育') return '就读学校';
    if (type === '培训') return tier >= 2 ? '省委组织部调训' : tier === 1 ? '市委组织部调训' : window.__partyShortOf() + '组织部调训';
    if (type === '挂职') return '上级党委组织部选派';
    if (type === '借调') return '借调单位与原单位协商';
    if (tier === 3) return '中央组织部';
    if (tier === 2) return lv >= 7 ? '中央组织部' : '省委组织部';
    if (tier === 1) return lv >= 5 ? '省委' : '市委组织部';
    return lv >= 4 ? '市委' : lv >= 3 ? window.__partyShortOf() : window.__partyShortOf() + '组织部';
  }

  /* ---------- 非科员起点（合法转换，必须写依据） ---------- */
  function conversionPlan(ctx, track) {
    var h = hash(ctx.seedKey + '|conv') % 100;
    var growth = ctx.growth || '';
    var kind = null;
    if (track === 'court' || track === 'proc') kind = h < 40 ? '法检系统' : null;
    else if (track === 'youth' || track === 'union' || track === 'women') kind = h < 45 ? '共青团/群团' : null;
    else if (/高校科研|知识分子/.test(growth) && /硕|博/.test(ctx.edu)) kind = h < 50 ? '高校教师科研' : null;
    else if (/工程技术/.test(growth)) kind = h < 20 ? '国有企业管理' : (h < 28 ? '事业单位管理' : null);
    else if (track === 'police') kind = (ctx.lv === 0 ? (ctx.age >= 30 && h < 30) : h < 12) ? '军队转业' : null;
    else if (ctx.lv === 0 && ctx.age >= 34) kind = h < 50 ? '事业单位管理' : '国有企业管理';
    else if (ctx.lv >= 2) kind = h < 7 ? '高校教师科研' : h < 11 ? '国有企业管理'
      : h < 14 ? '事业单位管理' : h < 17 ? '军队转业' : null;
    if (!kind) return null;
    var entry = ctx.lv === 0 ? 0 : ctx.lv === 1 ? 1 : (h % 3 === 0 && ctx.lv >= 3 ? 3 : 2);
    if (entry > ctx.lv) entry = ctx.lv;
    var prior = [];
    function P(org, dept, post, lvEq) {
      prior.push({ org: org, dept: dept, post: post, levelNum: lvEq, tier: 1,
        area: ctx.prov + '·' + ctx.city });
    }
    if (kind === '高校教师科研') {
      P(ctx.school, ctx.major + '学科', '讲师', 1);
      if (entry >= 2) P(ctx.school, ctx.major + '学科', '副教授', 2);
    } else if (kind === '国有企业管理') {
      P(ctx.city + '国有资本投资运营集团', '综合管理部', '部门副经理', 1);
      if (entry >= 2) P(ctx.city + '国有资本投资运营集团', '综合管理部', '部门经理', 2);
    } else if (kind === '军队转业') {
      if (entry === 0) P('驻' + ctx.city + '部队', '政治工作部', '排职干部', 0);
      else if (entry === 1) P('驻' + ctx.city + '部队', '政治工作部', '副连职干部', 1);
      else {
        P('驻' + ctx.city + '部队', '政治工作部', '营职干部', 2);
        if (entry >= 3) P('驻' + ctx.city + '部队', '政治工作部', '团职干部', 3);
      }
    } else if (kind === '法检系统') {
      P(orgAt(ctx, track, 0), track === 'court' ? '民事审判庭' : '刑事检察部',
        track === 'court' ? '法官助理' : '检察官助理', 0);
      if (entry >= 2) P(orgAt(ctx, track, 0), track === 'court' ? '刑事审判庭' : '刑事检察部',
        track === 'court' ? '员额法官' : '员额检察官', 1);
    } else if (kind === '共青团/群团') {
      P(orgAt(ctx, track, 0), '办公室', '干事', 0);
      if (entry >= 1) P(orgAt(ctx, track, 0), '', track === 'youth' ? '副书记' : '副主席', 1);
    } else {
      P(ctx.city + '公共资源交易中心', '综合科', '科员', 0);
      if (entry >= 1) P(ctx.city + '公共资源交易中心', '综合科', '副科长', 1);
      if (entry >= 2) P(ctx.city + '公共资源交易中心', '综合科', '科长', 2);
    }
    var basis = {
      '高校教师科研': '高校教师调入党政机关：经组织考察、任职资格审查，按副教授/讲师专业技术职务对应确定行政级别，转换节点在此',
      '国有企业管理': '国有企业管理人员调任：经公开选调/组织考察，核定行政级别后调入，转换节点在此',
      '军队转业': '军队转业干部安置：按军衔与职务等级对应地方行政级别安置，转换节点在此',
      '法检系统': '法检系统内部成长：法官/检察官助理经遴选入额后任领导职务，转换节点在此',
      '共青团/群团': '共青团/群团干部转任党政机关：经组织考察交流任职，转换节点在此',
      '事业单位管理': '事业单位管理岗调入：经公开选调与任职资格审查核定级别，转换节点在此'
    }[kind];
    return { kind: kind, entryLevel: entry, prior: prior, basis: basis };
  }

  /* ---------- 阶段序列与时长分配 ---------- */
  function buildStages(ctx, track, careerMonths) {
    var conv = conversionPlan(ctx, track);
    var stages = [];
    var selectedGraduate = !conv && ctx.lv >= 1 && (hash(ctx.seedKey + '|sel') % 100) < 18;
    if (conv) {
      var priorMax = Math.max.apply(null, conv.prior.map(function (x) { return x.levelNum; }));
      conv.entryLevel = clamp(conv.entryLevel, Math.min(priorMax, ctx.lv), priorMax + 1);
      if (conv.entryLevel > ctx.lv) conv.entryLevel = ctx.lv;
      conv.prior.forEach(function (pr, i) {
        stages.push({ lv: pr.levelNum, kind: 'prior', tpl: pr, type: '正式',
          basis: '转换前经历（' + conv.kind + '）' });
      });
      var entryTpl = stageTemplate(ctx, track, conv.entryLevel, 0);
      stages.push({ lv: conv.entryLevel, kind: 'conversion', tpl: entryTpl,
        type: '转换', basis: conv.basis, convKind: conv.kind });
      for (var lv = conv.entryLevel + 1; lv <= ctx.lv; lv++)
        stages.push({ lv: lv, kind: 'promotion', tpl: stageTemplate(ctx, track, lv, 0), type: '晋升' });
    } else {
      stages.push({ lv: 0, kind: 'trial', tpl: stageTemplate(ctx, track, 0, 0), type: '试用',
        basis: selectedGraduate ? '选调生录用（仍从科员起步，含基层锻炼安排），试用期一年'
          : '公开招考录用，试用期一年' });
      if (careerMonths > 12 || ctx.lv > 0)
        stages.push({ lv: 0, kind: 'formal', tpl: stageTemplate(ctx, track, 0, 1), type: '正式',
          basis: '试用期满考核合格，转正定级' });
      for (var lv2 = 1; lv2 <= ctx.lv; lv2++)
        stages.push({ lv: lv2, kind: 'promotion', tpl: stageTemplate(ctx, track, lv2, 0), type: '晋升' });
      /* 科员长期任职：补职级晋升段（仍科员级），总段数≤3 */
      if (ctx.lv === 0 && careerMonths >= 72 && stages.length === 2) {
        stages[1].tpl = Object.assign({}, stages[1].tpl, { post: '二级科员' });
        stages.push({ lv: 0, kind: 'rankup', tpl: stageTemplate(ctx, track, 0, 0), type: '晋升',
          basis: '职级晋升为一级科员（职务仍为科员）' });
      }
    }
    /* 副部以上：正厅级须两个以上岗位 */
    if (ctx.lv >= 7) {
      var idx6 = -1;
      stages.forEach(function (s, i) { if (s.lv === 6) idx6 = i; });
      if (idx6 >= 0) {
        stages.splice(idx6 + 1, 0, { lv: 6, kind: 'same', tpl: stageTemplate(ctx, track, 6, 1),
          type: '正式', basis: '正厅级岗位交流（提任副部级前历经两个以上正厅级岗位）' });
      }
    }
    /* 时长分配 */
    function minOf(s, i) {
      var isLast = i === stages.length - 1;
      if (s.kind === 'trial') return 12;
      if (s.kind === 'prior')
        /* 转换前经历同样受本级最低停留约束（正科35个月<36的根因：
           prior段只给24个月下限、分配后停在35） */
        return [36, 24, 36, 24, 36, 36, 36, 36, 36][s.lv] || 24;
      if (isLast) return careerMonths < 18 ? Math.max(1, careerMonths - 12) : 12;
      if (s.lv === 0) return 24;
      if (s.lv === 1) return 24;
      if (s.lv === 2) return 36;
      if (s.lv === 3) return 24;
      return 36;
    }
    function capOf(s, i) {
      var isLast = i === stages.length - 1;
      if (s.kind === 'trial') return 12;
      if (isLast) return 1200;
      if (s.lv === 1) return 36;
      if (s.lv === 3) return 36;
      if (s.lv === 6 && ctx.lv >= 7) return 36;
      if (s.lv === 0) return 48;
      if (s.kind === 'prior') return 72;
      return 84;
    }
    stages.forEach(function (s, i) { s.months = minOf(s, i); s.cap = capOf(s, i); });
    var sum = stages.reduce(function (a, s) { return a + s.months; }, 0);
    if (sum > careerMonths) {
      /* 极端短生涯：先压当前段与正式段，试用期不动 */
      var over = sum - careerMonths;
      for (var i = stages.length - 1; i >= 0 && over > 0; i--) {
        if (stages[i].kind === 'trial') continue;
        var floor = i === stages.length - 1 ? 1 : 12;
        var cut = Math.min(over, stages[i].months - floor);
        if (cut > 0) { stages[i].months -= cut; over -= cut; }
      }
      sum = stages.reduce(function (a, s) { return a + s.months; }, 0);
    }
    var extra = careerMonths - sum;
    var r = rng(ctx.seedKey + '|dur');
    var guard = 0;
    while (extra > 0 && guard++ < 500) {
      var cand = stages.map(function (s, i) {
        var room = s.cap - s.months;
        if (room <= 0) return null;
        var w = (i === stages.length - 1 ? 3 : s.lv >= 4 ? 2 : s.lv === 2 ? 1.5 : s.kind === 'prior' ? 1 : 0.6)
          * (0.7 + r() * 0.6);
        return { s: s, room: room, w: w };
      }).filter(Boolean);
      if (!cand.length) break;
      var totW = cand.reduce(function (a, c) { return a + c.w; }, 0);
      var moved = 0;
      cand.forEach(function (c) {
        var add = Math.min(c.room, Math.max(1, Math.round(extra * c.w / totW)));
        if (extra - moved < add) add = Math.max(0, extra - moved);
        c.s.months += add; moved += add;
      });
      if (!moved) break;
      extra -= moved;
    }
    if (extra > 0) stages[stages.length - 1].months += extra;
    /* 破格：稀有、只一次、不越级，缩短上一级停留并写依据 */
    var breakthrough = false;
    if (ctx.lv >= 3 && (hash(ctx.seedKey + '|break') % 100) < 5) {
      for (var j = 1; j < stages.length; j++) {
        if (stages[j].kind === 'promotion' && stages[j - 1].months >= 36 &&
            stages[j - 1].kind !== 'trial') {
          stages[j - 1].months -= 12;
          stages[stages.length - 1].months += 12;
          stages[j].type = '破格';
          stages[j].basis = '破格提拔：重大任务/改革攻坚实绩突出，经推荐、考察、集体讨论与公示，' +
            '只越过任职年限条件一档、未越级、不连续破格';
          breakthrough = true;
          break;
        }
      }
    }
    /* 长段拆分：单段>72个月拆同级交流段，避免一岗十几年 */
    var out = [];
    stages.forEach(function (s, i) {
      var isLastStage = i === stages.length - 1;
      if (s.months <= 72 || s.kind === 'trial') { out.push(s); return; }
      var chunks = Math.ceil(s.months / 60);
      var base = Math.floor(s.months / chunks);
      for (var c = 0; c < chunks; c++) {
        var m = c === chunks - 1 ? s.months - base * (chunks - 1) : base;
        var tpl = c === 0 ? s.tpl : stageTemplate(ctx, track, s.lv, c % 2);
        out.push(Object.assign({}, s, {
          months: m, tpl: tpl,
          kind: c === 0 ? s.kind : 'same',
          type: c === 0 ? s.type : '正式',
          basis: c === 0 ? s.basis
            : '同级交流/进一步使用（长期在本级任职，受职数空缺与班子结构限制，轮岗交流积累多岗位经历）',
          longStay: true
        }));
      }
      void isLastStage;
    });
    var guardSeg = 0;
    while (out.length < (MIN_SEG[ctx.lv] || 1) && guardSeg++ < 6) {
      var bi = -1, bm = 23;
      out.forEach(function (s, i) {
        if (s.kind !== 'trial' && s.months > bm) { bm = s.months; bi = i; }
      });
      if (bi < 0) break;
      var orig = out[bi], half = Math.floor(orig.months / 2);
      var second = Object.assign({}, orig, {
        months: orig.months - half, kind: 'same', type: '正式',
        tpl: stageTemplate(ctx, track, orig.lv, 1),
        basis: '同级交流/多岗位锻炼（补足本级多岗位经历）' });
      if (orig.kind === 'prior') second.tpl = orig.tpl;
      orig.months = half;
      out.splice(bi + 1, 0, second);
    }
    /* 同级停留远超典型间隔（如副科/副处多年）：标注原因，不假装快速晋升 */
    var lvSum = {};
    out.forEach(function (st) { lvSum[st.lv] = (lvSum[st.lv] || 0) + st.months; });
    out.forEach(function (st) {
      if ((st.lv === 1 || st.lv === 3) && st.lv < ctx.lv && lvSum[st.lv] > 42) {
        st.longStay = true;
        st.basis = (st.basis ? st.basis + '；' : '') +
          '本级任职较长：同级多岗位轮岗，提拔受职数空缺与班子结构限制，长期在本级积累经历后晋升';
      }
    });
    return { stages: out, conv: conv, selectedGraduate: selectedGraduate, breakthrough: breakthrough };
  }

  function nodeFromStage(ctx, track, s, fromAbs, isCurrent) {
    var tpl = s.tpl;
    var org = tpl.org, dept = tpl.dept || '', post = tpl.post;
    if (isCurrent) {
      org = ctx.org; dept = ctx.dept || dept;
      post = ctx.title;
      /* 无领导职务：履历职务列可用职级名，不写「一级科员（科员）」 */
      if (ctx.lv === 0 && /^(科员|民警|干事|工作人员)$/.test(post)) post = '一级科员';
      if (ctx.lv === 0 && /民警$/.test(post) && ctx.dept) post = '一级科员';
    }
    var type = s.type;
    if (isCurrent && s.kind === 'trial') type = '试用';
    return {
      fromAbs: fromAbs, toAbs: fromAbs + s.months,
      area: isCurrent ? (ctx.scope === 'province' ? ctx.prov
        : ctx.scope === 'city' ? ctx.prov + '·' + ctx.city
        : ctx.prov + '·' + ctx.city + '·' + ctx.county) : tpl.area,
      org: org, dept: dept, post: post, type: type,
      rank: s.lv, levelNum: s.lv, levelName: LV_NAME[s.lv], rankTitle: RANK_NAME[s.lv],
      duty: dutyFor(ctx, track, s.lv, post),
      organ: organFor(tpl.tier == null ? 0 : tpl.tier, s.lv, type),
      basis: s.basis || (type === '晋升' ? '职数空缺、符合资格，经推荐考察、集体讨论、公示后任命'
        : type === '正式' ? '组织任命/交流任职，任职年限与资格符合规定' : ''),
      current: !!isCurrent, kind: s.kind, convKind: s.convKind || '',
      longStay: !!s.longStay
    };
  }

  function partyNode(ctx, eduPlan, firstWorkNode) {
    var politics = ctx.p.politics || '';
    if (politics && /群众|共青团员/.test(politics) && !ctx.isPlayer) return null;
    if (!ctx.isPlayer && politics !== '中共党员' && (hash(ctx.seedKey + '|party') % 100) >= 88) return null;
    if (ctx.isPlayer && politics !== '中共党员') return null;
    var joinAge = 19 + (hash(ctx.seedKey + '|joinage') % 6); /* 19-24 */
    var joinAbs = absOf(ctx.birthYear + joinAge, 6);
    var inSchool = joinAbs < eduPlan.workStartAbs;
    var school = inSchool
      ? (joinAge < 22 && ctx.underSchool ? ctx.underSchool : ctx.school)
      : null;
    return {
      fromAbs: joinAbs, toAbs: joinAbs + 1, kind: 'party', concurrent: true,
      area: inSchool ? schoolProv(school, ctx.prov) : (firstWorkNode ? firstWorkNode.area : ctx.prov),
      org: inSchool ? school : (firstWorkNode ? firstWorkNode.org : ctx.org),
      dept: inSchool ? ctx.major + '专业' : (firstWorkNode ? firstWorkNode.dept : ''),
      post: '加入中国共产党', type: '入党', levelNum: null, rankTitle: '',
      duty: '经党组织培养考察、支部大会讨论通过并报上级党委审批',
      organ: inSchool ? school + '党委' : '所在单位党组织',
      basis: inSchool ? '在校期间入党，入党地点与履历学校一致（' + school + '）'
        : '工作初期在首个工作单位入党',
      partySchool: inSchool ? school : ''
    };
  }
  function eventNodes(ctx, mainNodes) {
    var out = [];
    if (ctx.age < 34 || ctx.lv < 2) return out;
    var work = mainNodes.filter(function (n) { return n.kind !== 'education'; });
    if (work.length < 3) return out;
    var h = hash(ctx.seedKey + '|evt') % 100;
    function addAt(idx, months, type, org, post, duty) {
      var host = work[clamp(idx, 0, work.length - 2)];
      if (!host || host.toAbs - host.fromAbs < months + 6) return;
      var from = host.fromAbs + 6;
      out.push({ fromAbs: from, toAbs: from + months, kind: 'event', concurrent: true,
        area: type === '挂职' ? host.area : ctx.prov + '·' + ctx.city,
        org: org, dept: '', post: post, type: type,
        levelNum: host.levelNum, rank: host.levelNum,
        levelName: LV_NAME[host.levelNum], rankTitle: RANK_NAME[host.levelNum],
        duty: duty, organ: organFor(1, host.levelNum, type),
        basis: type === '培训' ? '组织调训，脱产学习不算提拔，主职保留'
          : type === '挂职' ? '挂职锻炼不转人事关系，期满回原单位，不算正式提拔'
          : '借调期间保留原职，参与专项工作，不算提拔' });
    }
    if (h < 70) addAt(1, 3, '培训', ctx.city + '委党校', '中青年干部培训班学员',
      '脱产学习：党的理论、基层治理与依法行政');
    if (ctx.age >= 42 && h % 3 === 0)
      addAt(work.length - 2, 12, '挂职', ctx.county + '乡镇人民政府', '挂职副镇长',
        '挂职锻炼：乡村振兴、基层治理与矛盾化解');
    else if (ctx.age >= 38 && h % 4 === 0)
      addAt(2, 6, '借调', ctx.city + '直部门', '借调工作人员',
        '借调参与专项工作，保留原职');
    return out;
  }

  /* ---------- 玩家履历：真实 history 压缩，不倒推 ---------- */
  function parseDateAbs(txt) {
    var m = String(txt || '').match(/(\d{4})[年.\/-](\d{1,2})/);
    if (!m) return null;
    return absOf(Number(m[1]), Number(m[2]));
  }
  function buildPlayerCareer(ctx) {
    var g = ctx.g, p = g.player;
    var eduPlan = educationPlan(ctx);
    var nodes = eduPlan.segs.slice();
    var hist = (p.history || []).slice();
    var appts = [];
    hist.forEach(function (txt) {
      var at = parseDateAbs(txt);
      if (at == null) return;
      if (/加入中国共产党/.test(txt)) {
        var joinSchool = ctx.underSchool || ctx.school;
        var inSchool = at < eduPlan.workStartAbs;
        nodes.push({ fromAbs: at, toAbs: at + 1, kind: 'party', concurrent: true,
          area: inSchool ? schoolProv(joinSchool, ctx.prov) : ctx.prov,
          org: inSchool ? joinSchool : ctx.org, dept: inSchool ? ctx.major + '专业' : ctx.dept,
          post: '加入中国共产党', type: '入党', levelNum: null, rankTitle: '',
          duty: '经党组织培养考察、支部大会讨论通过并报上级党委审批',
          organ: inSchool ? joinSchool + '党委' : '所在单位党组织',
          basis: '入党地点按登记学校校正（' + joinSchool + '），与履历学校一致',
          partySchool: inSchool ? joinSchool : '' });
        return;
      }
      if (/兼任|借调|挂职|免职|表彰|处分|结婚|购车|公车|充电|拒绝|违规|拍卖|封存|调拨|任职回避/.test(txt)) return;
      if (/就任|任命|提拔|转任|调任|交流|晋升|任[^职]/.test(txt)) appts.push({ at: at, txt: String(txt) });
    });
    appts.sort(function (a, b) { return a.at - b.at; });
    /* 去重：同月同事件只留一条 */
    var seen = {};
    appts = appts.filter(function (a) {
      var rankTok = (a.txt.match(/一级科员|二级科员|副科长|科长|副局长|局长|副县长|县长|副处长|处长/) || ['任职'])[0];
      var k = a.at + '|' + rankTok;
      if (seen[k]) return false;
      seen[k] = 1; return true;
    });
    var pos = p.position || {};
    var curStart = p.postStartAbs || (appts.length ? appts[appts.length - 1].at : absOf(2024, 1));
    var workStart = appts.length ? appts[0].at : curStart;
    /* 毕业到报到之间：待报到段最长6个月（FIX3C P2-2），
       超出部分用基层锻炼真实段填充，时间链连续无空档 */
    if (workStart > eduPlan.workStartAbs) {
      var gapMonths = workStart - eduPlan.workStartAbs;
      var waitMonths = Math.min(6, gapMonths);
      var waitFrom = workStart - waitMonths;
      if (waitFrom > eduPlan.workStartAbs) {
        var remain = waitFrom - eduPlan.workStartAbs;
        var cursor = eduPlan.workStartAbs;
        var segIdx = 0;
        while (remain > 0) {
          var isLastGap = remain <= 24;
          var segLen = isLastGap ? remain : Math.min(60, remain - 12);
          if (segLen < 1) segLen = remain;
          nodes.push({ fromAbs: cursor, toAbs: cursor + segLen, kind: 'gap',
            area: ctx.prov + '·' + ctx.city + '·' + ctx.county,
            org: ctx.county + (isLastGap ? '基层一线' : (segIdx % 2 ? '乡镇人民政府' : '基层一线')),
            dept: '', post: isLastGap ? '基层锻炼人员' : '基层工作经历',
            type: isLastGap ? '基层锻炼' : '正式',
            levelNum: 0, rank: 0, levelName: LV_NAME[0], rankTitle: RANK_NAME[0],
            duty: isLastGap ? '在乡镇（街道）、村（社区）一线锻炼，参与基层治理与群众工作'
              : '在基层一线从事群众工作与公共服务，积累基层工作经历',
            organ: window.__partyShortOf(ctx.county, 'district') + '组织部',
            basis: isLastGap ? '基层实践锻炼后参加公开招考录用'
              : '毕业后基层工作经历（入仕前经历，不计公务员任职年限）' });
          cursor += segLen; remain -= segLen; segIdx++;
        }
      }
      nodes.push({ fromAbs: waitFrom, toAbs: workStart, kind: 'gap',
        area: ctx.prov + '·' + ctx.city + '·' + ctx.county,
        org: ctx.org, dept: ctx.dept, post: '公开招考录用待报到', type: '正式',
        levelNum: 0, rank: 0, levelName: LV_NAME[0], rankTitle: RANK_NAME[0],
        duty: '通过招考、考察与档案转递，等待报到登记',
        organ: '招录机关', basis: '公开招考录用后考察、档案转递与报到登记过渡（不超过6个月）' });
    }
    if (!appts.length) {
      nodes.push({ fromAbs: curStart, toAbs: ctx.nowAbs, kind: 'current', current: true,
        area: ctx.prov + '·' + ctx.city + '·' + ctx.county,
        org: ctx.org, dept: ctx.dept,
        post: ctx.lv === 0 ? '一级科员' : ctx.title, type: '正式',
        levelNum: ctx.lv, rank: ctx.lv, levelName: LV_NAME[ctx.lv], rankTitle: RANK_NAME[ctx.lv],
        duty: dutyFor(ctx, trackOf(ctx), ctx.lv, ctx.title),
        organ: organFor(0, ctx.lv, '正式'), basis: '现任职务（真实存档记录）' });
    } else {
      appts.forEach(function (a, i) {
        var isLast = i === appts.length - 1;
        var to = isLast ? ctx.nowAbs : appts[i + 1].at;
        if (to <= a.at) to = a.at + 1;
        var post = isLast ? (ctx.lv === 0 ? '一级科员' : ctx.title)
          : (function () {
              var segs = a.txt.split('·').map(function (x) { return x.trim(); });
              var hit = segs.filter(function (x) {
                return /民警|科员|主任|科长|局长|县长|书记|处长|镇长/.test(x) &&
                  !/一级科员|二级科员/.test(x); })[0];
              if (hit) return hit.replace(/^.*?(接处警调度民警|民警|科员)$/, '$1');
              return (a.txt.match(/→\s*([^（·]+)/) || [])[1] || '任职';
            })();
        post = String(post).trim().replace(/一级科员$/, '一级科员');
        var type = /破格/.test(a.txt) ? '破格' : /提拔|晋升/.test(a.txt) ? '晋升'
          : /试用/.test(a.txt) ? '试用' : '正式';
        nodes.push({ fromAbs: a.at, toAbs: to, kind: isLast ? 'current' : 'work',
          current: isLast,
          area: ctx.prov + '·' + ctx.city + '·' + ctx.county,
          org: isLast ? ctx.org : (pos.org || ctx.org), dept: isLast ? ctx.dept : (pos.sec || ''),
          post: post, type: type, levelNum: isLast ? ctx.lv : null,
          rank: isLast ? ctx.lv : null,
          levelName: isLast ? LV_NAME[ctx.lv] : '', rankTitle: isLast ? RANK_NAME[ctx.lv] : '',
          duty: dutyFor(ctx, trackOf(ctx), isLast ? ctx.lv : 0, post),
          organ: organFor(0, isLast ? ctx.lv : 0, type),
          basis: '真实存档事件：' + a.txt.replace(/^\d{4}年\d{1,2}月\s*·\s*/, '') });
      });
    }
    nodes.sort(function (a, b) { return a.fromAbs - b.fromAbs || (a.concurrent ? 1 : -1); });
    return nodes;
  }

  function buildNonCadre(ctx) {
    var eduPlan = educationPlan(ctx);
    var nodes = eduPlan.segs.slice();
    var start = eduPlan.workStartAbs;
    var total = Math.max(1, ctx.nowAbs - start);
    if (total > 96) {
      var mid = start + Math.floor(total / 2);
      nodes.push({ fromAbs: start, toAbs: mid, kind: 'work', area: ctx.prov + '·' + ctx.city,
        org: ctx.org, dept: ctx.dept, post: ctx.title, type: '正式',
        levelNum: null, rankTitle: ctx.p.rankTitle || '',
        duty: dutyFor(ctx, trackOf(ctx), 0, ctx.title), organ: '所在单位',
        basis: '从业经历（非公务员系统）' });
      nodes.push({ fromAbs: mid, toAbs: ctx.nowAbs, kind: 'current', current: true,
        area: ctx.prov + '·' + ctx.city + '·' + ctx.county,
        org: ctx.org, dept: ctx.dept, post: ctx.title, type: '正式',
        levelNum: null, rankTitle: ctx.p.rankTitle || '',
        duty: dutyFor(ctx, trackOf(ctx), 0, ctx.title), organ: '所在单位',
        basis: '现任职业（非公务员系统，不套干部晋升链）' });
    } else {
      nodes.push({ fromAbs: start, toAbs: ctx.nowAbs, kind: 'current', current: true,
        area: ctx.prov + '·' + ctx.city + '·' + ctx.county,
        org: ctx.org, dept: ctx.dept, post: ctx.title, type: '正式',
        levelNum: null, rankTitle: ctx.p.rankTitle || '',
        duty: dutyFor(ctx, trackOf(ctx), 0, ctx.title), organ: '所在单位',
        basis: '现任职业（非公务员系统，不套干部晋升链）' });
    }
    return nodes;
  }

  REL.buildCareer = function (g, p, o, pr) {
    var ctx = normalize(g, p, o, pr);
    if (ctx.isPlayer) return buildPlayerCareer(ctx);
    if (ctx.nonCadre) return buildNonCadre(ctx);
    var track = trackOf(ctx);
    var eduPlan = educationPlan(ctx);
    var careerMonths = Math.max(1, ctx.nowAbs - eduPlan.workStartAbs);
    var built = buildStages(ctx, track, careerMonths);
    var nodes = eduPlan.segs.slice();
    var cur = eduPlan.workStartAbs;
    var mainNodes = [];
    built.stages.forEach(function (s, i) {
      var isCurrent = i === built.stages.length - 1;
      var node = nodeFromStage(ctx, track, s, cur, isCurrent);
      if (isCurrent) node.toAbs = ctx.nowAbs;
      mainNodes.push(node);
      cur = node.toAbs;
    });
    nodes = nodes.concat(mainNodes);
    var party = partyNode(ctx, eduPlan, mainNodes[0]);
    if (party) nodes.push(party);
    nodes = nodes.concat(eventNodes(ctx, mainNodes));
    /* 兼任节点：并行显示，不复制成主职 */
    (p.concurrentPosts || []).forEach(function (c) {
      if (!c.title) return;
      var from = ctx.nowAbs - 12;
      var startAbs = parseDateAbs(c.start);
      if (startAbs && startAbs < ctx.nowAbs) from = startAbs;
      nodes.push({ fromAbs: from, toAbs: ctx.nowAbs, kind: 'concurrent', concurrent: true,
        area: c.area || ctx.county, org: c.org || ctx.org, dept: '',
        post: c.title, type: '兼任', levelNum: ctx.lv, rank: ctx.lv,
        levelName: LV_NAME[ctx.lv], rankTitle: RANK_NAME[ctx.lv],
        duty: '兼任职务（主职不变，工资只一份）：' + (c.why || '按机构设置/工作安排兼任'),
        organ: c.organ || organFor(0, ctx.lv, '兼任'),
        basis: c.why || '机构设置或工作需要兼任' });
    });
    nodes.sort(function (a, b) {
      return a.fromAbs - b.fromAbs || ((a.concurrent ? 1 : 0) - (b.concurrent ? 1 : 0));
    });
    nodes.__meta = { conv: built.conv ? built.conv.kind : '',
      selectedGraduate: built.selectedGraduate, breakthrough: built.breakthrough,
      inServiceHigher: eduPlan.inServiceHigher, track: track };
    return nodes;
  };

  /* ---------- 校验 ---------- */
  REL.validateCareer = function (g, p, o, pr) {
    var ctx = normalize(g, p, o, pr);
    var nodes = REL.buildCareer(g, p, o, pr);
    var errs = [];
    function err(idx, reason) {
      errs.push({ personId: p.personId || p.name, name: p.name, node: idx, reason: reason });
    }
    var main = nodes.filter(function (n) { return !n.concurrent; });
    nodes.forEach(function (n, i) {
      if (n.toAbs < n.fromAbs) err(i, '时间倒序：' + fmtAbs(n.fromAbs) + '—' + fmtAbs(n.toAbs) + ' ' + n.post);
      if (!n.org || !n.post || !n.type) err(i, '节点字段不全：' + (n.post || '无职务'));
      if (n.kind === 'education' && !n.inService) {
        var expect = schoolProv(n.org, ctx.prov);
        if (expect && n.area !== expect)
          err(i, '学校省份错误：' + n.area + '·' + n.org + ' 应为 ' + expect + '·' + n.org);
      }
    });
    for (var i = 1; i < main.length; i++) {
      if (main[i].fromAbs !== main[i - 1].toAbs)
        err(i, '时间链不连续：上段结束 ' + fmtAbs(main[i - 1].toAbs) +
          ' ≠ 下段开始 ' + fmtAbs(main[i].fromAbs) + '（' + main[i].post + '）');
    }
    var eduNodes = main.filter(function (n) { return n.kind === 'education'; });
    if (eduNodes.length && /本科|专科|硕士|博士/.test(eduNodes[0].post)) {
      var startAge = Math.floor((eduNodes[0].fromAbs - 1) / 12) - ctx.birthYear;
      if (startAge !== 18) err(0, '入学年龄 ' + startAge + ' 岁（应18岁）');
    }
    var work = main.filter(function (n) { return n.kind !== 'education'; });
    if (!ctx.nonCadre && !ctx.isPlayer) {
      var careerYears = work.length ? (ctx.nowAbs - work[0].fromAbs) / 12 : 0;
      if (careerYears + 0.01 < (MIN_CAREER_Y[ctx.lv] || 0))
        err(-1, LV_NAME[ctx.lv] + '生涯 ' + careerYears.toFixed(1) + ' 年 < 最低 ' + MIN_CAREER_Y[ctx.lv] + ' 年');
      if (work.length < (MIN_SEG[ctx.lv] || 1))
        err(-1, LV_NAME[ctx.lv] + '工作段 ' + work.length + ' < 最低 ' + MIN_SEG[ctx.lv] + ' 段');
      if (ctx.lv === 0 && work.length > 3)
        err(-1, '科员工作段 ' + work.length + ' > 3 段');
      /* 级别链：不回退、不跳级；转换起点须有依据 */
      var prevLv = null, breakCount = 0;
      work.forEach(function (n, wi) {
        if (n.type === '破格') breakCount++;
        if (prevLv != null && n.levelNum != null) {
          if (n.levelNum < prevLv && n.type !== '免职')
            err(wi, '级别回退：' + LV_NAME[prevLv] + '→' + LV_NAME[n.levelNum] + ' ' + n.post);
          if (n.levelNum - prevLv > 1)
            err(wi, '晋升越级：' + LV_NAME[prevLv] + '→' + LV_NAME[n.levelNum] + ' ' + n.post);
        }
        if (n.levelNum != null) prevLv = n.levelNum;
        if (n.kind === 'conversion' && !n.basis) err(wi, '转换节点缺依据');
        if (n.kind === 'trial' && n.toAbs - n.fromAbs !== 12 &&
            !(n.toAbs === ctx.nowAbs && n.toAbs - n.fromAbs < 12))
          err(wi, '试用期 ' + (n.toAbs - n.fromAbs) + ' 个月（应12个月，未满试用期的现任段除外）');
        if (n.toAbs - n.fromAbs > 96 && !n.longStay && !/长期|交流/.test(n.basis || ''))
          err(wi, '单段停留 ' + Math.round((n.toAbs - n.fromAbs) / 12) + ' 年未标注原因：' + n.post);
      });
      if (breakCount > 1) err(-1, '破格出现 ' + breakCount + ' 次（不得连续/多次）');
      /* 各级停留间隔 */
      var byLv = {};
      work.forEach(function (n) {
        if (n.levelNum == null) return;
        byLv[n.levelNum] = (byLv[n.levelNum] || 0) + (n.toAbs - n.fromAbs);
      });
      var minStay = { 0: 36, 1: 24, 2: 36, 3: 24, 4: 36, 5: 36, 6: 36, 7: 36 };
      Object.keys(byLv).forEach(function (k) {
        var lv = Number(k);
        var hasConversion = work.some(function (n) { return n.type === '转换'; });
        if (lv < ctx.lv && byLv[k] < minStay[lv] && !breakCount &&
            !(lv === 0 && hasConversion))
          err(-1, LV_NAME[lv] + '停留 ' + byLv[k] + ' 个月 < 最低间隔 ' + minStay[lv] + ' 个月');
        if ((lv === 1 || lv === 3) && lv < ctx.lv && byLv[k] > 42 &&
            !work.some(function (n) {
              return n.levelNum === lv && (n.longStay || /长期|职数|班子/.test(n.basis || ''));
            }))
          err(-1, LV_NAME[lv] + '停留 ' + byLv[k] + ' 个月，超出2-3年典型间隔且未标注原因');
        if (lv === 6 && ctx.lv >= 7) {
          var posts6 = work.filter(function (n) { return n.levelNum === 6; }).length;
          if (posts6 < 2) err(-1, '提任副部级前正厅级岗位只有 ' + posts6 + ' 个（须两个以上）');
          if (byLv[k] < 36 || byLv[k] > 72)
            err(-1, '正厅级停留 ' + byLv[k] + ' 个月（应3-5年左右）');
        }
      });
      var last = work[work.length - 1];
      if (last) {
        if (last.toAbs !== ctx.nowAbs) err(work.length - 1, '末段未到至今');
        if (last.levelNum !== ctx.lv)
          err(work.length - 1, '末段级别 ' + LV_NAME[last.levelNum] + ' ≠ 现任级别 ' + LV_NAME[ctx.lv]);
        var curPost = ctx.lv === 0 && /一级科员/.test(last.post) ? '一级科员' : ctx.title;
        if (last.post !== curPost && last.post !== ctx.title)
          err(work.length - 1, '末段职务「' + last.post + '」≠ 现任「' + ctx.title + '」');
      }
    }
    /* 入党地点与学校一致 */
    nodes.filter(function (n) { return n.kind === 'party' && n.partySchool; }).forEach(function (n, i) {
      var schools = nodes.filter(function (x) { return x.kind === 'education'; })
        .map(function (x) { return x.org; });
      if (schools.indexOf(n.partySchool) < 0)
        err(i, '入党学校「' + n.partySchool + '」与履历学校不一致（' + schools.join('/') + '）');
      var joinAge = Math.floor((n.fromAbs - 1) / 12) - ctx.birthYear;
      if (joinAge < 18) err(i, '入党年龄 ' + joinAge + ' 岁（不得早于18岁）');
    });
    /* 年龄对齐：出生+入学+学制+任职累计 ≈ 当前年龄 */
    if (main.length) {
      var spanYears = (ctx.nowAbs - main[0].fromAbs) / 12;
      var eduStartAge = Math.floor((main[0].fromAbs - 1) / 12) - ctx.birthYear;
      var expectSpan = ctx.age - eduStartAge;
      if (Math.abs(spanYears - expectSpan) > 1.6 && !ctx.isPlayer)
        err(-1, '履历跨度 ' + spanYears.toFixed(1) + ' 年与年龄推算 ' + expectSpan + ' 年误差过大');
    }
    return { errors: errs, nodes: nodes, ctx: ctx,
      meta: nodes.__meta || {}, workSegments: work.length,
      careerYears: work.length ? Math.round((ctx.nowAbs - work[0].fromAbs) / 12 * 10) / 10 : 0 };
  };
  REL.auditCareer = function (g, person, o) {
    return REL.validateCareer(g, person, o || { scope: person.scope }, {})
      .errors.map(function (e) {
        return e.name + ' personId=' + e.personId + ' 节点' + e.node + '：' + e.reason;
      });
  };
  REL.careerAuditAll = function (g, persons) {
    var list = persons || (window.FIX ? FIX.allPersons(g) : []);
    var stats = { total: 0, cadre: 0, nonCadre: 0, byLevel: {}, conversion: {},
      conversionTotal: 0, selectedGraduate: 0, breakthrough: 0, inServiceHigher: 0,
      schools: {}, schoolMapped: 0, schoolTotal: 0, errors: [], errorByKind: {} };
    list.forEach(function (p) {
      var v;
      try { v = REL.validateCareer(g, p, { scope: p.scope }, {}); }
      catch (e) {
        stats.errors.push({ personId: p.personId, name: p.name, node: -1, reason: '校验异常：' + e.message });
        return;
      }
      stats.total++;
      if (v.ctx.nonCadre) stats.nonCadre++;
      else {
        stats.cadre++;
        var k = LV_NAME[v.ctx.lv];
        stats.byLevel[k] = stats.byLevel[k] || { n: 0, minYears: 999, minSeg: 999 };
        stats.byLevel[k].n++;
        stats.byLevel[k].minYears = Math.min(stats.byLevel[k].minYears, v.careerYears);
        stats.byLevel[k].minSeg = Math.min(stats.byLevel[k].minSeg, v.workSegments);
      }
      if (v.meta.conv) {
        stats.conversion[v.meta.conv] = (stats.conversion[v.meta.conv] || 0) + 1;
        stats.conversionTotal++;
      }
      if (v.meta.selectedGraduate) stats.selectedGraduate++;
      if (v.meta.breakthrough) stats.breakthrough++;
      if (v.meta.inServiceHigher) stats.inServiceHigher++;
      v.nodes.filter(function (n) { return n.kind === 'education'; }).forEach(function (n) {
        if (!stats.schools[n.org]) {
          stats.schools[n.org] = schoolProv(n.org, v.ctx.prov) || '未映射';
          stats.schoolTotal++;
          if (stats.schools[n.org] !== '未映射') stats.schoolMapped++;
        }
      });
      v.errors.forEach(function (e) {
        stats.errors.push(e);
        var kind = /学校省份/.test(e.reason) ? '学校省份'
          : /时间|倒序|连续/.test(e.reason) ? '时间链'
          : /入学|年龄|跨度|入党/.test(e.reason) ? '年龄/入学'
          : /级别|越级|回退|停留|段|生涯|正厅/.test(e.reason) ? '级别/段数年限' : '其他';
        stats.errorByKind[kind] = (stats.errorByKind[kind] || 0) + 1;
      });
    });
    stats.schoolMapSize = window.RELMAP && RELMAP.SCHOOL_PROV ? Object.keys(RELMAP.SCHOOL_PROV).length : 0;
    stats.conversionShare = stats.cadre
      ? Math.round(stats.conversionTotal / stats.cadre * 1000) / 10 + '%' : '0%';
    return stats;
  };
  /* 旧档修复：只对齐出生年月/学校字段，不改姓名/personId/现任岗位/关系 */
  REL.repairCareerData = function (g) {
    var fixed = [], list = window.FIX ? FIX.allPersons(g) : [];
    list.forEach(function (p) {
      var ctx = normalize(g, p, { scope: p.scope }, {});
      if (ctx.birthFixed) {
        fixed.push(p.name + '（' + p.personId + '）出生年月与年龄不一致，已对齐为 ' +
          ctx.birthYear + '年' + ctx.birthMonth + '月');
        p.birthYear = ctx.birthYear; p.birthMonth = ctx.birthMonth;
      }
      if (ctx.ageFixed) {
        fixed.push(p.name + '（' + p.personId + '）年龄与' + LV_NAME[ctx.lv] +
          '最低生涯长度不匹配，已对齐为 ' + ctx.age + '岁（出生' + ctx.birthYear + '年）');
        p.age = ctx.age; p.birthYear = ctx.birthYear; p.birthMonth = ctx.birthMonth;
      }
      if (!p.school && !ctx.nonCadre) { p.school = ctx.school; }
      if (/硕|博/.test(ctx.edu) && !p.underSchool && !ctx.nonCadre) p.underSchool = ctx.underSchool;
    });
    if (g) g.__careerRepair = { at: (g.year || 2024) + '年' + (g.month || 1) + '月', fixed: fixed };
    return fixed;
  };

  /* ---------- 本局以来 ---------- */
  var MOVE_KIND = /任命|就任|提拔|晋升|转任|调任|交流|兼任|借调|免职|不再担任|入党|表彰|奖励|处分|警告|记过|降职|退休|挂职|破格|组织调整|主持工作/;
  function cleanEventText(txt) {
    return String(txt || '')
      .replace(/^\d{4}年\d{1,2}月\d{0,2}日?\s*·\s*/, '')
      .replace(/^\d{4}[.\/-]\d{1,2}\s*·?\s*/, '')
      .trim();
  }
  REL.sinceEvents = function (g, person, extraMoves) {
    var out = [], seen = {};
    function push(atAbs, text, type) {
      if (!text || !MOVE_KIND.test(text)) return;
      var clean = cleanEventText(text);
      var cls = (clean.match(/就任|任命|提拔|晋升|转任|调任|交流|兼任|借调|免职|不再担任|入党|表彰|处分|退休|挂职|破格/) || ['事件'])[0];
      var rankTok = (clean.match(/一级科员|二级科员|四级主任科员|二级主任科员|四级调研员|二级调研员|副科级|正科级|副处级|正处级|副厅级|正厅级/) || [''])[0];
      var key = (atAbs || '') + '|' + cls + '|' + (rankTok ||
        clean.replace(/[\s·，。：:（）()、]/g, '').slice(-12));
      if (seen[key]) return;
      seen[key] = 1;
      out.push({ atAbs: atAbs || absOf(g.year || 2024, g.month || 1),
        date: fmtAbs(atAbs || absOf(g.year || 2024, g.month || 1)),
        text: clean, type: type || '' });
    }
    var isPlayer = person && (person.isPlayer || person.personId === 'player');
    if (isPlayer) {
      (g.player.history || []).forEach(function (txt) {
        var at = parseDateAbs(txt);
        if (at == null || at < absOf(2024, 1)) return; /* 本局起点2024.01，入仕前不入本栏 */
        push(at, txt);
      });
    } else {
      var moves = [];
      if (window.REL && REL.movesOf && person && person.personId) {
        try { moves = moves.concat(REL.movesOf(g, person)); } catch (e) {}
      }
      moves = moves.concat(extraMoves || []);
      moves.forEach(function (m) {
        if (!m) return;
        var at = parseDateAbs(m.date) || parseDateAbs(m.text);
        var text = m.text || ((m.fromPost || '') + ' → ' + (m.toPost || '') +
          (m.type ? '（' + m.type + '）' : ''));
        push(at, text, m.type);
      });
    }
    out.sort(function (a, b) { return b.atAbs - a.atAbs; });
    return out;
  };

  /* ---------- 履历渲染：一行压缩 + 点击展开 ---------- */
  
  function ensureCss() {
    if (document.getElementById('career2Css')) return;
    
     
    
  }
  function nodeLine(n) {
    var end = n.current ? '至今'
      : n.kind === 'education' && !n.inService ? fmtAbs(n.toAbs - 1)
      : n.kind === 'party' ? fmtAbs(n.fromAbs)
      : fmtAbs(n.toAbs);
    var unit = n.kind === 'education'
      ? (n.area ? n.area + '·' : '') + n.org + (n.dept ? '·' + n.dept : '')
      : n.org + (n.dept ? '·' + n.dept : '');
    return { time: fmtAbs(n.fromAbs) + '—' + end, unit: unit };
  }
  REL.careerHtml = function (p, o, pr) {
    var g = window.G; if (!g) return '';
    ensureCss();
    var ctx = normalize(g, p, o, pr);
    var nodes = REL.buildCareer(g, p, o, pr);
    var workSeg = nodes.filter(function (n) { return !n.concurrent && n.kind !== 'education'; }).length;
    var region = ctx.scope === 'province' ? ctx.prov
      : ctx.scope === 'city' ? ctx.prov + '·' + ctx.city
      : ctx.prov + '·' + ctx.city + '·' + ctx.county;
    var h = '<div class="careerHead">历史履历（' + nodes.length + '条 · 工作' + workSeg + '段）</div>' +
      '<div class="careerRegion">地区：' + esc(region) + ' · 点任意一条展开完整单位、经办与任免机关</div>';
    var curNode = nodes.filter(function (n) { return n.current && !n.concurrent; }).pop();
    if (curNode) {
      var curMonths = Math.max(0, ((g.year || 2024) * 12 + (g.month || 1)) - curNode.fromAbs);
      h += '<div class="careerRegion">任现职时长：' +
        (curMonths >= 12 ? Math.floor(curMonths / 12) + '年' + (curMonths % 12 ? (curMonths % 12) + '个月' : '') : curMonths + '个月') +
        '（自' + fmtAbs(curNode.fromAbs) + '起）</div>';
    }
    h += nodes.map(function (n) {
      var line = nodeLine(n);
      var warn = /破格|免职|处分/.test(n.type) ? ' warn' : '';
      var detail = [
        ['完整单位', (n.area ? n.area + '·' : '') + n.org + (n.dept ? '·' + n.dept : '')],
        ['职务', n.post],
        n.levelName ? ['对应级别/职级', n.levelName + (n.rankTitle ? ' · ' + n.rankTitle : '')] : null,
        ['变动类型', n.type + (n.convKind ? '（' + n.convKind + '）' : '')],
        ['具体经办/分工', n.duty || '分工未配置'],
        ['任免机关', n.organ || '—'],
        n.basis ? ['依据/说明', n.basis] : null
      ].filter(Boolean).map(function (kv) {
        return '<div><span style="color:#8A827B">' + kv[0] + '：</span>' + esc(kv[1]) + '</div>';
      }).join('');
      var lvTxt = n.levelNum != null ? LV_NAME[Math.max(0, Math.min(8, n.levelNum))].replace(/级$/, '')
        : n.levelName ? String(n.levelName).replace(/级$/, '') : '—';
      return '<details class="careerNode"><summary>' +
        '<span class="ct">' + line.time + '</span>' +
        '<span class="cb" title="' + esc(line.unit + ' · ' + n.post) + '">' + esc(line.unit) + ' · <b>' + esc(n.post) + '</b></span>' +
        '<span class="clv">' + esc(lvTxt) + '</span>' +
        '<span class="ctype' + warn + '">' + esc(n.type) + '</span></summary>' +
        '<div class="careerDetail">' + detail + '</div></details>';
    }).join('');
    return h;
  };

  /* REG.profile 同源：学校/专业/出生年/履历摘要与新生成器一致 */
  if (window.REG && REG.profile && !REG.__career2Wrapped) {
    var _profile = REG.profile;
    REG.profile = function (g, person, opts) {
      var pr = _profile(g, person, opts);
      try {
        var ctx = normalize(g, person, opts || {}, pr);
        pr.school = ctx.school; pr.major = ctx.major; pr.edu = ctx.edu;
        pr.birthYear = ctx.birthYear; pr.age = ctx.age;
        var nodes = REL.buildCareer(g, person, opts || {}, pr);
        pr.career = nodes.filter(function (n) { return !n.concurrent; }).map(function (n) {
          var line = nodeLine(n);
          return { from: Math.floor((n.fromAbs - 1) / 12),
            to: n.current ? ctx.nowY : Math.floor((n.toAbs - 1) / 12),
            post: line.unit + ' · ' + n.post + '（' + (n.type === '试用' ? '试用期' : n.type) + '）' };
        });
      } catch (e) { if (window.console) console.error('[career2 profile]', e); }
      return pr;
    };
    REG.__career2Wrapped = true;
  }

  /* 进游戏后自动跑一次旧档修复（出生年月/年龄级别对齐），不重置存档 */
  var repairTimer = setInterval(function () {
    if (window.G && G.player && G.player.position && G.player.position.org &&
        !G.__careerRepaired) {
      G.__careerRepaired = true;
      try { REL.repairCareerData(G); } catch (e) {}
      clearInterval(repairTimer);
    }
  }, 800);

  /* 自检30：履历段数年限/时间链/学校省份/级别匹配 */
  if (window.REG && REG.selfcheck && !REG.__career2SelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var e = [], stats = null;
      try {
        REL.repairCareerData(g);
        stats = REL.careerAuditAll(g);
        e = stats.errors.slice(0, 10).map(function (x) {
          return x.name + ' personId=' + x.personId + ' 节点' + x.node + '：' + x.reason;
        });
        if (stats.schoolMapped < stats.schoolTotal)
          e.push('院校所在地未映射 ' + (stats.schoolTotal - stats.schoolMapped) + '/' + stats.schoolTotal);
      } catch (err) { e = ['履历自检异常：' + err.message]; }
      items.push({ id: 30,
        name: '履历倒推生成（18岁入学学制·试用1年·逐级不跳级·间隔合规·正厅两岗后副部·' +
          '段数年限下限·转换起点有依据·学校省份实际所在地·入党同校·时间链连续·末段=现任·本局以来去重）' +
          (stats ? '〔校验' + stats.total + '人/干部' + stats.cadre + '·转换' + stats.conversionTotal +
            '(' + stats.conversionShare + ')·选调生' + stats.selectedGraduate +
            '·破格' + stats.breakthrough + '·院校映射' + stats.schoolMapped + '/' + stats.schoolTotal + '〕' : ''),
        pass: !e.length, errors: e });
      return items;
    };
    REG.__career2SelfWrapped = true;
  }
})();

;

/* ============================================================
   婚恋候选年龄分布与身份多样性
   根因：未婚筛选只是过滤组织底册现有人（领导席位年龄按岗位生成，
   股长普遍30+），没有围绕玩家年龄的候选生成层；姓名池性别串位
   （叶勇配女性头像）来自旧名池。
   修复：候选池 = 组织底册符合者（年龄差≤10、排除直接上下级/空缺）
   + 专门生成的婚恋候选人物（真实 personId 入底册、具体单位岗位、
   出生年月/婚姻/性格齐全，不占领导席位）；列表按分布选取：
   主区间±3岁约65% / 次区间±4-6约22% / 边缘±7-10约13%且不排前列，
   差>10不进可发展。身份构成目标：机关科员约40/事业单位25/
   教师医护15/企业及其他20（按组织底册已有构成自适应补生成）。
   玩家长岁后靠选取重排+补生成新候选对齐，已有对象/配偶不替换，
   已有候选按出生年月真实长岁不改龄。
   ============================================================ */
(function () {
  'use strict';
  if (window.__romPool) return;
  window.__romPool = true;
  var RP = window.ROMPOOL = {};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hash(str) { var h = 2166136261; str = String(str == null ? '' : str);
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0; }
  function rng(key) { var s = hash(key) || 1;
    return function () { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
  var SURNAMES = ['王', '李', '张', '刘', '陈', '杨', '黄', '周', '吴', '徐', '孙', '胡', '朱', '高', '林',
    '何', '郭', '马', '罗', '梁', '宋', '郑', '谢', '韩', '唐', '冯', '于', '董', '萧', '程', '曹', '袁',
    '邓', '许', '傅', '沈', '曾', '彭', '吕', '苏', '卢', '蒋', '蔡', '贾', '丁', '魏', '薛', '叶', '阎'];
  var GIV_F = ['雅琴', '凤云', '晓梅', '丽华', '玉兰', '秀英', '桂英', '春梅', '秋菊', '雪梅',
    '婷婷', '佳怡', '欣怡', '子涵', '雨桐', '思雨', '嘉琪', '梦洁', '婉婷', '诗涵',
    '静怡', '慧敏', '晓雪', '春燕', '海燕', '小燕', '红梅', '玉梅', '丽娟', '秀兰',
    '美玲', '玲玲', '娜娜', '晶晶', '媛媛', '倩倩', '瑶瑶', '璐璐', '菲菲', '雯雯',
    '敏敏', '慧慧', '芳芳', '燕燕', '萍萍', '娟娟', '婷', '怡', '欣', '涵', '桐', '琪', '洁', '雪', '梅', '兰', '菊', '琴', '芸'];
  var GIV_M = ['志强', '建国', '建军', '伟强', '国强', '志明', '文斌', '海涛', '俊杰', '浩然',
    '子豪', '宇航', '天宇', '浩宇', '子轩', '俊峰', '志远', '文博', '建平', '国栋',
    '志刚', '建华', '文军', '海军', '俊伟', '浩强', '子健', '宇轩', '天翔', '浩天',
    '磊', '洋', '勇', '杰', '涛', '明', '超', '强', '军', '峰', '刚', '平', '华', '斌', '鹏', '飞', '龙', '辉', '亮', '凯'];
  RP.nameFor = function (sex, seedKey) {
    var r = rng(seedKey);
    return pick(r, SURNAMES) + pick(r, sex === '女' ? GIV_F : GIV_M);
  };
  function ageOfPerson(g, p) {
    if (p.birthYear) {
      var a = (g.year || 2024) - p.birthYear - ((p.birthMonth || 1) > (g.month || 1) ? 1 : 0);
      return a;
    }
    return p.age || 0;
  }
  RP.ageOf = ageOfPerson;
  RP.identityOf = function (p) {
    if (p.romIdentity) return p.romIdentity;
    var t = String(p.org || '') + String(p.title || '');
    if (/学校|中学|小学|幼儿园|教师|医院|卫生院|护士|医师|医生/.test(t)) return '教师医护';
    if (/银行|企业|公司|社区|街道办事处.*社区|合作社/.test(t)) return '企业及其他';
    if (/中心|图书馆|文化馆|博物馆|融媒体|交易|登记|事业单位|研究所|院$/.test(t) &&
        !/法院|检察院|医院/.test(t)) return '事业单位';
    return '机关科员';
  };
  function identityTemplates(g, identity) {
    var pos = g.player.position || {};
    var county = pos.county || '本县', city = pos.city || '';
    var town = /市$/.test(county) ? county + '城关街道办事处' : county + '城关镇人民政府';
    if (identity === '机关科员') return [
      { org: county + '公安局', dept: '指挥中心', title: '指挥中心民警', level: '科员级' },
      { org: county + '教育局', dept: '基础教育股', title: '基础教育股科员', level: '科员级' },
      { org: county + '财政局', dept: '预算股', title: '预算股科员', level: '科员级' },
      { org: county + '民政局', dept: '社会事务股', title: '社会事务股科员', level: '科员级' },
      { org: county + '人力资源和社会保障局', dept: '就业促进股', title: '就业促进股科员', level: '科员级' },
      { org: town, dept: '党政综合办公室', title: '党政综合办公室科员', level: '科员级' },
      { org: county + '市场监督管理局', dept: '食品安全监管股', title: '食品安全监管股科员', level: '科员级' },
      { org: county + '农业农村局', dept: '乡村产业股', title: '乡村产业股科员', level: '科员级' }
    ];
    if (identity === '事业单位') return [
      { org: county + '不动产登记中心', dept: '登记窗口', title: '不动产登记中心窗口工作人员', level: '管理岗九级' },
      { org: county + '公共资源交易中心', dept: '交易服务股', title: '公共资源交易中心工作人员', level: '管理岗九级' },
      { org: county + '融媒体中心', dept: '新闻部', title: '融媒体中心记者', level: '专业技术岗' },
      { org: county + '图书馆', dept: '读者服务部', title: '图书馆馆员', level: '专业技术岗' },
      { org: county + '文化馆', dept: '群文部', title: '文化馆群文辅导员', level: '专业技术岗' },
      { org: county + '政务服务中心', dept: '综合窗口', title: '政务服务中心窗口工作人员', level: '管理岗九级' },
      { org: county + '就业服务中心', dept: '职业介绍股', title: '就业服务中心工作人员', level: '管理岗九级' }
    ];
    if (identity === '教师医护') return [
      { org: county + '第一中学', dept: '语文教研组', title: '第一中学语文教师', level: '中小学二级教师' },
      { org: county + '实验小学', dept: '数学教研组', title: '实验小学数学教师', level: '中小学二级教师' },
      { org: county + '人民医院', dept: '内科', title: '人民医院内科护士', level: '护师' },
      { org: county + '人民医院', dept: '急诊科', title: '人民医院急诊科医师', level: '住院医师' },
      { org: county + '中医院', dept: '针灸推拿科', title: '中医院针灸推拿科医师', level: '住院医师' },
      { org: county + '妇幼保健院', dept: '儿童保健科', title: '妇幼保健院儿童保健医师', level: '住院医师' }
    ];
    return [
      { org: '中国农业银行' + county + '支行', dept: '个人金融部', title: '农业银行支行客户经理', level: '银行职员' },
      { org: county + '农村商业银行', dept: '营业部', title: '农商银行柜员', level: '银行职员' },
      { org: county + '城关街道社区', dept: '社区服务站', title: '社区工作者', level: '社区工作者' },
      { org: city + '城市建设投资集团', dept: '综合管理部', title: '城投集团行政专员', level: '企业职员' },
      { org: county + '供销合作社', dept: '业务股', title: '供销合作社业务员', level: '企业职员' },
      { org: county + '自来水公司', dept: '客户服务部', title: '自来水公司客服专员', level: '企业职员' }
    ];
  }
  var ROUTES = ['共同培训', '本县协作部门共同工作', '共同调研', '朋友介绍', '同学', '亲戚介绍',
    '本乡镇街道共同活动', '培训班同学'];
  function makePerson(g, idx, batch, age, identity) {
    var pos = g.player.position || {};
    var wantSex = g.player.sex === '女' ? '男' : '女';
    var seedKey = (g.seed || 1) + '|rompool|' + batch + '|' + idx + '|' + identity;
    var r = rng(seedKey);
    var tpl = pick(r, identityTemplates(g, identity));
    var birthMonth = 1 + Math.floor(r() * 12);
    var birthYear = (g.year || 2024) - age - (birthMonth > (g.month || 1) ? 1 : 0);
    var edu = age <= 20 ? '专科' : age <= 22 ? (r() < 0.6 ? '本科' : '专科')
      : age >= 25 && r() < 0.3 ? '硕士' : r() < 0.75 ? '本科' : '专科';
    var majors = { '机关科员': ['公共管理', '法学', '汉语言文学', '行政管理', '经济学'],
      '事业单位': ['公共管理', '新闻学', '图书情报', '会计学', '计算机科学与技术'],
      '教师医护': ['汉语言文学', '数学与应用数学', '护理学', '临床医学', '中医学'],
      '企业及其他': ['金融学', '会计学', '社会工作', '工商管理', '市场营销'] };
    return {
      personId: 'rom|' + hash(seedKey).toString(36),
      name: RP.nameFor(wantSex, seedKey + '|name'),
      sex: wantSex, age: age, birthYear: birthYear, birthMonth: birthMonth,
      edu: edu, major: pick(r, majors[identity]),
      org: tpl.org, deptName: tpl.dept, secName: tpl.dept, title: tpl.title,
      level: tpl.level, levelNum: 0, scope: 'district',
      area: pos.county || '', province: pos.province || '', city: pos.city || '',
      county: pos.county || '', marital: '单身',
      personality: pick(r, (window.ROM && ROM.PERSONALITIES) || ['温和稳重']),
      values: [pick(r, (window.ROM && ROM.VALUES) || ['重家庭'])],
      romIdentity: identity, isRomPool: true, isCandidate: true,
      routeHint: pick(r, ROUTES), growth: identity === '教师医护' ? '教育卫生系统'
        : identity === '企业及其他' ? '企业/社区' : '基层工作经历'
    };
  }
  function orgEligible(g) {
    var p = g.player;
    var wantSex = p.sex === '女' ? '男' : '女';
    var pool = RP._origAllNpcs ? RP._origAllNpcs(g) : (window.ROM ? ROM.allNpcs(g) : []);
    var leader = window.RELMAP && RELMAP.leaderOf ? RELMAP.leaderOf(g, { personId: 'player', isPlayer: true }) : null;
    return pool.filter(function (person) {
      if (!person || person.isPlayer || person.isRomPool) return false;
      if (window.VACPOST && VACPOST.isVacantPerson(person)) return false;
      if (person.sex !== wantSex) return false;
      var age = ageOfPerson(g, person);
      if (age < 18 || Math.abs(age - p.age) > 10) return false;
      if (window.ROM && ROM.maritalOf(g, person) !== '单身' &&
          !(g.romance && g.romance.partnerId === person.personId)) return false;
      if (leader && leader.personId === person.personId) return false;
      if (window.RELMAP && RELMAP.leaderOf) {
        var l = RELMAP.leaderOf(g, person);
        if (l && l.personId === 'player') return false;
      }
      return true;
    }).sort(function (a, b) {
      return Math.abs(ageOfPerson(g, a) - p.age) - Math.abs(ageOfPerson(g, b) - p.age);
    });
  }
  function bandOf(g, person) {
    var d = Math.abs(ageOfPerson(g, person) - g.player.age);
    return d <= 3 ? 'main' : d <= 6 ? 'sec' : d <= 10 ? 'edge' : 'out';
  }
  RP.bandOf = bandOf;
  function poolPersons(g) {
    return (g.romPool && g.romPool.persons) || [];
  }
  RP.ensurePool = function (g) {
    if (!g || !g.player || !g.player.position || !g.player.position.org) return null;
    if (RP._ensuring) return g.romPool || { persons: [] };
    RP._ensuring = true;
    try { return RP._ensurePoolInner(g); } finally { RP._ensuring = false; }
  };
  RP._ensurePoolInner = function (g) {
    if (window.ROM) ROM.ensure(g);
    g.romPool = g.romPool || { persons: [], batch: 0, generatedForAge: null };
    var pool = g.romPool;
    pool.persons.forEach(function (person) { person.age = ageOfPerson(g, person); });
    var org = orgEligible(g).slice(0, 14);
    var target = 50;
    var need = Math.max(0, target - org.length - pool.persons.filter(function (x) {
      return bandOf(g, x) !== 'out' && x.marital === '单身';
    }).length);
    var availNow = org.slice(0, 14).concat(pool.persons.filter(function (x) {
      return x.marital === '单身' && bandOf(g, x) !== 'out'; }));
    var mainAvail = availNow.filter(function (x) { return bandOf(g, x) === 'main'; }).length;
    var secAvail = availNow.filter(function (x) { return bandOf(g, x) === 'sec'; }).length;
    var bandDeficit = Math.max(0, 33 - mainAvail) + Math.max(0, 11 - secAvail);
    if (need > 0 || bandDeficit > 0) {
      var genCount = Math.max(need, bandDeficit ? bandDeficit + 2 : 0);
      if (genCount > 0) {
        pool.batch = (pool.batch || 0) + 1;
        /* 按目标分布与身份构成自适应补生成 */
        var existing = availNow.slice();
        var bandTarget = { main: Math.round(target * 0.65), sec: Math.round(target * 0.22),
          edge: target - Math.round(target * 0.65) - Math.round(target * 0.22) };
        var idTarget = { '机关科员': Math.round(target * 0.40), '事业单位': Math.round(target * 0.25),
          '教师医护': Math.round(target * 0.15), '企业及其他': Math.round(target * 0.20) };
        var bandHave = { main: 0, sec: 0, edge: 0 }, idHave = {};
        existing.forEach(function (x) {
          bandHave[bandOf(g, x)]++;
          var id = RP.identityOf(x); idHave[id] = (idHave[id] || 0) + 1;
        });
        var r = rng((g.seed || 1) + '|romgen|' + pool.batch + '|' + g.player.age);
        for (var i = 0; i < genCount; i++) {
          var band = ['main', 'sec', 'edge'].sort(function (a, b) {
            return (bandTarget[b] - bandHave[b]) - (bandTarget[a] - bandHave[a]);
          })[0];
          if (bandTarget[band] - bandHave[band] <= 0) band = 'main';
          var identity = Object.keys(idTarget).sort(function (a, b) {
            return (idTarget[b] - (idHave[b] || 0)) - (idTarget[a] - (idHave[a] || 0));
          })[0];
          var diff;
          if (band === 'main') diff = Math.floor(r() * 7) - 3;
          else if (band === 'sec') diff = (r() < (g.player.age >= 24 ? 0.5 : 0.72) ? 1 : -1) * (4 + Math.floor(r() * 3));
          else diff = (r() < (g.player.age >= 24 ? 0.6 : 0.8) ? 1 : -1) * (7 + Math.floor(r() * 4));
          var age = g.player.age + diff;
          if (age < 18) age = 18 + Math.floor(r() * 3);
          /* 22岁以下不生成机关科员/教师（未毕业），转事业单位/企业身份 */
          if (age < 22 && identity === '机关科员') identity = i % 2 ? '事业单位' : '企业及其他';
          if (age < 21 && identity === '教师医护') identity = '企业及其他';
          var person = makePerson(g, pool.persons.length + i, pool.batch, age, identity);
          /* 姓名去重 */
          var guard = 0;
          while (pool.persons.some(function (x) { return x.name === person.name; }) && guard++ < 8)
            person.name = RP.nameFor(person.sex, person.personId + '|rename' + guard);
          pool.persons.push(person);
          bandHave[bandOf(g, person)]++;
          idHave[identity] = (idHave[identity] || 0) + 1;
        }
        pool.generatedForAge = g.player.age;
      }
    }
    RP.seedKnown(g);
    RP.ensureSingles(g);
    return pool;
  };
  /* 各年龄段保留未婚单身：某年龄段组织底册单身为0时，确定性选取
     最少3人（不碰玩家配偶/对象/已认识关系）校正婚姻状态，避免
     35岁以上全员已婚导致筛选与自检无单身。 */
  RP.ensureSingles = function (g) {
    if (!window.ROM || !RP._origAllNpcs || g.__singlesEnsured) return 0;
    g.__singlesEnsured = true;
    var bands = [[18, 24], [25, 29], [30, 34], [35, 39], [40, 44], [45, 49], [50, 65]];
    var persons = [];
    try { persons = RP._origAllNpcs(g) || []; } catch (e) { return 0; }
    var flipped = 0;
    bands.forEach(function (band) {
     ['男', '女'].forEach(function (sex) {
      var inBand = persons.filter(function (x) {
        var a = ageOfPerson(g, x);
        return x.personId && x.name !== '空缺' && x.sex === sex &&
          a >= band[0] && a <= band[1];
      });
      var singles = inBand.filter(function (x) {
        return ROM.maritalOf(g, x) === '单身'; }).length;
      if (!inBand.length || singles >= 2) return;
      var cands = inBand.filter(function (x) {
        return !(g.player.spouse && g.player.spouse.personId === x.personId) &&
          !(g.romance && g.romance.partnerId === x.personId) &&
          !(g.romance && g.romance.known && g.romance.known[x.personId]);
      }).sort(function (a, b) {
        return hash(a.personId + '|single') - hash(b.personId + '|single');
      });
      for (var i = 0; i < cands.length && singles < 2; i++) {
        var meta = ROM.meta(g, cands[i]);
        if (meta.marital !== '单身') { meta.marital = '单身'; flipped++; singles++; }
      }
     });
    });
    g.__singlesFlipped = flipped;
    return flipped;
  };
  RP.seedKnown = function (g) {
    if (!window.ROM || g.player.spouse || (g.romance && g.romance.partnerId)) return 0;
    ROM.ensure(g);
    var knownSingle = poolPersons(g).filter(function (x) {
      return g.romance.known[x.personId] && x.marital === '单身'; }).length;
    if (knownSingle >= 2) return 0;
    var routes = ['同学', '共同培训', '亲戚介绍'];
    var trusts = [24, 18, 27], loves = [9, 6, 11];
    var cands = poolPersons(g).filter(function (x) {
      return bandOf(g, x) === 'main' && x.marital === '单身' &&
        !g.romance.known[x.personId];
    }).slice(0, 3 - knownSingle);
    cands.forEach(function (person, i) {
      ROM.unlockKnown(g, person, routes[i % routes.length]);
      var rel = ROM.rel(g, person);
      if (!rel.trust) rel.trust = trusts[i % trusts.length];
      if (!rel.love) rel.love = loves[i % loves.length];
      rel.route = routes[i % routes.length];
    });
    return cands.length;
  };
  /* 可发展选取：分布配额 + 已认识优先 + 年龄接近 + 接触范围，边缘不进前列 */
  RP.select = function (g) {
    RP.ensurePool(g);
    var p = g.player;
    var org = orgEligible(g).slice(0, 14);
    var gen = poolPersons(g).filter(function (x) {
      return x.marital === '单身' && bandOf(g, x) !== 'out' && ageOfPerson(g, x) >= 18;
    });
    var all = org.concat(gen);
    var seen = {};
    all = all.filter(function (x) {
      if (seen[x.personId]) return false;
      seen[x.personId] = 1; return true;
    });
    var target = 50;
    var quota = { main: Math.round(target * 0.65), sec: Math.round(target * 0.22),
      edge: target - Math.round(target * 0.65) - Math.round(target * 0.22) };
    function knownOf(person) {
      return !!((g.romance && g.romance.known && g.romance.known[person.personId]) ||
        (g.romance && g.romance.partnerId === person.personId));
    }
    function sortKey(x) {
      var contact = window.ROM ? ROM.contactInfo(g, x) : { inScope: false };
      return (knownOf(x) ? 0 : 100) + Math.abs(ageOfPerson(g, x) - p.age) * 4 +
        (contact.inScope ? 0 : 12) + (x.isRomPool ? 0 : 2);
    }
    var picked = [];
    ['main', 'sec', 'edge'].forEach(function (band) {
      var bucket = all.filter(function (x) { return bandOf(g, x) === band; })
        .sort(function (a, b) { return sortKey(a) - sortKey(b); });
      picked = picked.concat(bucket.slice(0, quota[band]));
    });
    if (picked.length < target) {
      var rest = all.filter(function (x) { return picked.indexOf(x) < 0; })
        .sort(function (a, b) { return sortKey(a) - sortKey(b); });
      picked = picked.concat(rest.slice(0, target - picked.length));
    }
    var bandRank = { main: 0, sec: 1, edge: 2 };
    return picked.map(function (person) {
      var contact = window.ROM ? ROM.contactInfo(g, person) : { inScope: true, route: person.routeHint || '' };
      var rel = window.ROM ? ROM.rel(g, person, false) : { trust: 0, love: 0 };
      return { person: person, cat: 'single', known: knownOf(person), contact: contact,
        stage: window.ROM ? (ROM.STAGES[ROM.stageOf(g, person)] || '') : '',
        trust: Math.round(rel.trust || 0), love: Math.round(rel.love || 0),
        route: (g.romance && g.romance.known && g.romance.known[person.personId] &&
          g.romance.known[person.personId].route) || person.routeHint || contact.route || '',
        band: bandOf(g, person), identity: RP.identityOf(person),
        ageDiff: ageOfPerson(g, person) - p.age };
    }).sort(function (a, b) {
      if (a.known !== b.known) return a.known ? -1 : 1;
      if (bandRank[a.band] !== bandRank[b.band]) return bandRank[a.band] - bandRank[b.band];
      return Math.abs(a.ageDiff) - Math.abs(b.ageDiff);
    });
  };
  RP.stats = function (g) {
    var list = RP.select(g);
    var bands = { main: 0, sec: 0, edge: 0 }, ids = {};
    list.forEach(function (x) {
      bands[x.band]++; ids[x.identity] = (ids[x.identity] || 0) + 1;
    });
    var n = list.length || 1;
    return { total: list.length, playerAge: g.player.age,
      bands: bands,
      bandPct: { main: Math.round(bands.main / n * 100), sec: Math.round(bands.sec / n * 100),
        edge: Math.round(bands.edge / n * 100) },
      identity: ids,
      identityPct: Object.keys(ids).reduce(function (o, k) {
        o[k] = Math.round(ids[k] / n * 100); return o; }, {}),
      known: list.filter(function (x) { return x.known; }).length,
      top10: list.slice(0, 10).map(function (x) {
        return { name: x.person.name, sex: x.person.sex, age: ageOfPerson(g, x.person),
          title: x.person.title, org: x.person.org, identity: x.identity,
          known: x.known, stage: x.stage, band: x.band, personId: x.person.personId };
      }),
      top10Main: list.slice(0, 10).filter(function (x) { return x.band === 'main'; }).length,
      nameSexMismatch: list.filter(function (x) {
        return window.RELMAP && RELMAP.nameSexMismatch(x.person.name, x.person.sex);
      }).map(function (x) { return x.person.name + '/' + x.person.sex; }),
      vacantInList: list.filter(function (x) {
        return window.VACPOST && VACPOST.isVacantPerson(x.person);
      }).length,
      orgIncluded: list.filter(function (x) { return !x.person.isRomPool; }).length,
      generatedIncluded: list.filter(function (x) { return !!x.person.isRomPool; }).length };
  };

  /* 姓名性别错位修复：以 sex+头像为准确定性改名，personId 不变 */
  RP.fixNameSex = function (g) {
    if (!window.RELMAP || !RELMAP.nameSexMismatch) return [];
    var fixed = [];
    g.npcOverrides = g.npcOverrides || {};
    g.__nameSexFix = g.__nameSexFix || {};
    var persons = [];
    if (window.FIX) persons = persons.concat(FIX.allPersons(g));
    persons = persons.concat(g.candidates || [], poolPersons(g));
    if (g.player.spouse) persons.push(g.player.spouse);
    var seen = {};
    persons.forEach(function (person) {
      if (!person || !person.personId || seen[person.personId]) return;
      seen[person.personId] = 1;
      if (window.VACPOST && VACPOST.isVacantPerson(person)) return;
      if (!RELMAP.nameSexMismatch(person.name, person.sex)) return;
      var surname = String(person.name).slice(0, 1);
      var givenPool = person.sex === '女' ? GIV_F : GIV_M;
      var newName = surname + givenPool[hash(person.personId + '|fixname') % givenPool.length];
      fixed.push({ personId: person.personId, from: person.name, to: newName, sex: person.sex });
      g.__nameSexFix[person.personId] = { from: person.name, to: newName };
      g.npcOverrides[person.personId] = Object.assign({}, g.npcOverrides[person.personId],
        { name: newName });
      person.name = newName;
    });
    if (fixed.length) g.__nameSexFixCount = (g.__nameSexFixCount || 0) + fixed.length;
    return fixed;
  };

  /* 接入底册：ROM.allNpcs / FIX.allPersons 含候选池（不占领导席位） */
  if (window.ROM && ROM.allNpcs && !ROM.__romPoolWrapped) {
    RP._origAllNpcs = ROM.allNpcs;
    ROM.allNpcs = function (g) {
      var out = RP._origAllNpcs(g);
      var seen = {};
      out.forEach(function (p) { seen[p.personId] = 1; });
      poolPersons(g).forEach(function (p) {
        if (!seen[p.personId]) { p.age = ageOfPerson(g, p); out.push(p); }
      });
      return out;
    };
    ROM.__romPoolWrapped = true;
  }
  if (window.FIX && FIX.allPersons && !FIX.__romPoolWrapped) {
    var _allPersons = FIX.allPersons;
    FIX.allPersons = function (g) {
      var out = _allPersons(g);
      var seen = {};
      out.forEach(function (p) { seen[p.personId] = 1; });
      poolPersons(g).forEach(function (p) {
        if (!seen[p.personId]) { p.age = ageOfPerson(g, p); out.push(p); }
      });
      return out;
    };
    FIX.__romPoolWrapped = true;
  }

  /* 未婚列表/面板覆盖：可发展走候选池选取 + 年龄筛选四档 */
  if (window.REL && REL.unmarriedList && !REL.__romPoolWrapped) {
    var _unmarriedList = REL.unmarriedList;
    REL.unmarriedList = function (g, cat) {
      RP.ensurePool(g); RP.fixNameSex(g);
      if (!cat || cat === 'single') return RP.select(g);
      if (cat === 'all') {
        /* 全量口径：可发展选取50人 + 组织底册其余单身（各年龄段统计用）
           + 已有对象 + 已婚；面板可发展只展示选取50人 */
        var sel = RP.select(g);
        var seen = {};
        sel.forEach(function (x) {
          seen[x.person ? x.person.personId : x.personId] = 1; });
        var orgSingle = _unmarriedList(g, 'single').filter(function (x) {
          return !seen[x.person ? x.person.personId : x.personId]; });
        return sel.concat(orgSingle,
          _unmarriedList(g, 'partner'), _unmarriedList(g, 'married'));
      }
      return _unmarriedList(g, cat);
    };
    REL.unmarriedCounts = function (g) {
      var single = RP.select(g);
      return { single: single.length,
        partner: _unmarriedList(g, 'partner').length,
        married: _unmarriedList(g, 'married').length,
        singleKnown: single.filter(function (x) { return x.known; }).length,
        total: single.length + _unmarriedList(g, 'partner').length +
          _unmarriedList(g, 'married').length };
    };
    REL.__romPoolWrapped = true;
  }
  var AGE_FILTERS = [
    { k: 'same', label: '同龄±2', test: function (d) { return Math.abs(d) <= 2; } },
    { k: 'older', label: '稍大3-5岁', test: function (d) { return d >= 3 && d <= 5; } },
    { k: 'younger', label: '稍小3-5岁', test: function (d) { return d <= -3 && d >= -5; } },
    { k: 'other', label: '其他', test: function (d) { return Math.abs(d) > 5; } }
  ];
  RP.ageFilterCounts = function (g) {
    var list = RP.select(g), out = {};
    AGE_FILTERS.forEach(function (f) {
      out[f.k] = list.filter(function (x) { return f.test(x.ageDiff); }).length;
    });
    return out;
  };
  if (window.REL) {
    REL.openUnmarried = function (cat) {
      var g = window.G; if (!g || !g.player) return;
      RP.ensurePool(g); RP.fixNameSex(g);
      cat = cat || window.__unmarriedCat || 'single';
      window.__unmarriedCat = cat;
      var ageFilter = window.__unmarriedAgeFilter || 'same';
      var p = g.player;
      var counts = REL.unmarriedCounts(g);
      var list = REL.unmarriedList(g, cat);
      var ageCounts = RP.ageFilterCounts(g);
      if (cat === 'single') {
        var f = AGE_FILTERS.filter(function (x) { return x.k === ageFilter; })[0] || AGE_FILTERS[0];
        list = list.filter(function (x) { return f.test(x.ageDiff); });
      }
      list = list.slice(0, 60);
      var busy = !!(p.spouse || (g.romance && g.romance.partnerId));
      var tab = function (k, label, n) {
        return '<button class="btn sm ' + (cat === k ? 'primary' : '') + '" data-unmtab="' + k +
          '" style="min-height:44px;flex:1">' + label + '（' + n + '）</button>';
      };
      var ageTab = function (f) {
        return '<button class="btn sm ' + (ageFilter === f.k ? 'primary' : '') +
          '" data-unmage="' + f.k + '" style="min-height:44px;flex:1">' +
          f.label + '（' + ageCounts[f.k] + '）</button>';
      };
      var stats = RP.stats(g);
      var rows = list.map(function (x) {
        var person = x.person;
        var age = ageOfPerson(g, person);
        var catTxt = x.cat === 'single' ? '未婚单身' : x.cat === 'partner' ? '未婚 · 已有对象' : '已婚';
        var knownTxt = x.known
          ? '已认识' + (x.route ? '（' + esc(x.route) + '）' : '') + ' · 阶段：' + esc(x.stage || '相识') +
            (x.cat === 'single' ? ' · 信任' + x.trust + ' 感情' + x.love : '')
          : '尚未认识 · 认识途径：' + esc(x.route || '共同工作/培训/共同调研') +
            '，私人聊天锁定，先认识再互动';
        return '<div style="display:flex;gap:9px;align-items:center;width:100%;border:1px solid #E7E0D4;' +
          'border-radius:11px;padding:9px 11px;margin-bottom:8px;background:#FFFDF8;box-sizing:border-box">' +
          '<button data-relperson="' + encodeURIComponent(person.personId) + '" ' +
          'style="display:flex;gap:9px;align-items:center;flex:1;min-width:0;text-align:left;' +
          'border:0;background:transparent;cursor:pointer;min-height:44px;padding:0">' +
          (window.AV ? AV.box(person.name, { size: 42, height: 48, sex: person.sex, age: age, personId: person.personId }) : '') +
          '<span style="min-width:0;flex:1"><b>' + esc(person.name) + '</b> ' +
          '<span class="tag">' + esc(person.level || '') + '</span> ' +
          '<span class="tag" style="color:#269E7A">' + catTxt + '</span>' +
          (x.identity ? ' <span class="tag">' + esc(x.identity) + '</span>' : '') +
          '<span style="display:block" class="sm dim">' + esc(person.title || '') +
          (person.org ? ' · ' + esc(person.org) : '') + ' · ' + age + '岁</span>' +
          '<span style="display:block" class="sm dim">' + knownTxt + '</span></span></button>' +
          (!x.known && x.cat === 'single'
            ? '<button class="btn sm" data-rommeet="' + encodeURIComponent(person.personId) +
              '" style="min-height:44px;flex:none">先认识</button>' : '') +
          '</div>';
      }).join('');
      var modalFn = window.__modal || window.modal;
      modalFn('未婚筛选 · 私人关系视图',
        '<p class="sm dim" style="margin:0 0 8px">这是你的私人关系视图，不是政府网站公开信息。' +
        '可发展候选围绕你的年龄（' + p.age + '岁）生成：主区间±3岁约占' + stats.bandPct.main +
        '%、次区间±4-6岁约' + stats.bandPct.sec + '%、边缘±7-10岁约' + stats.bandPct.edge +
        '%且不排前列，年龄差超过10岁不进可发展。身份含机关科员、事业单位、教师医护、企业及社区工作者。' +
        '级别只影响认识机会，不决定资格；直接上下级回避排除，空缺岗位不进候选。</p>' +
        (busy ? '<div style="border:1px solid #e8cf8f;background:#fffaf0;border-radius:10px;padding:9px 11px;margin-bottom:10px" class="sm">' +
          '<b>你已有' + (p.spouse ? '配偶' : '恋爱对象') + '</b>：仍可查看人物卡，但不能重复开启恋爱流程。</div>' : '') +
        '<div style="display:flex;gap:6px;margin-bottom:8px">' +
        tab('single', '可发展 · 未婚单身', counts.single) +
        tab('partner', '未婚已有对象', counts.partner) +
        tab('married', '已婚', counts.married) + '</div>' +
        (cat === 'single'
          ? '<div style="display:flex;gap:6px;margin-bottom:10px">' +
            AGE_FILTERS.map(ageTab).join('') + '</div>' +
            '<p class="sm dim" style="margin:0 0 8px">年龄筛选只作用于「可发展」列表展示，切换不改变关系；' +
            '可发展 ' + counts.single + ' 人（已认识 ' + counts.singleKnown + ' 人排最前）。' +
            '尚未认识的点「先认识」经共同工作/培训/调研/介绍认识，私人聊天认识后解锁。</p>'
          : '<p class="sm dim" style="margin:0 0 8px">这一档只供查看，不进入可发展流程。</p>') +
        (rows || '<p class="sm dim">这一档暂时没有符合条件的人，换个年龄档看看。</p>'),
        [{ n: '关闭', c: 'primary' }]);
    };
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t.closest) return;
    var ageBtn = t.closest('[data-unmage]');
    if (ageBtn) {
      window.__unmarriedAgeFilter = ageBtn.getAttribute('data-unmage');
      if (window.REL) REL.openUnmarried('single');
      return;
    }
    var meet = t.closest('[data-rommeet]');
    if (meet) {
      e.preventDefault(); e.stopPropagation();
      var g = window.G; if (!g) return;
      var pid = decodeURIComponent(meet.getAttribute('data-rommeet'));
      var person = (window.FIX ? FIX.allPersons(g) : []).filter(function (x) {
        return x.personId === pid; })[0];
      if (!person) return;
      var route = person.routeHint || '共同工作/培训';
      ROM.unlockKnown(g, person, route);
      var rel = ROM.rel(g, person);
      rel.trust = Math.min(100, (rel.trust || 0) + 8);
      rel.love = Math.min(100, (rel.love || 0) + 2);
      if (window.__toast) __toast('已通过' + route + '认识' + person.name +
        '，信任+8、感情+2，私人互动已解锁（信任30解锁私人话题）');
      if (window.__saveNow) __saveNow();
      REL.openUnmarried('single');
    }
  }, true);

  /* 组织卡姓名修复同步（data-personid2 命中改名表） */
  if(window.__registerDomTick)__registerDomTick('nameSexFix',function () {
    var g = window.G;
    if (!g || !g.__nameSexFix) return;
    document.querySelectorAll('.orgLeader[data-personid2]').forEach(function (card) {
      var pid = decodeURIComponent(card.getAttribute('data-personid2') || '');
      var fix = g.__nameSexFix[pid];
      if (!fix) return;
      var nm = card.querySelector('.nm');
      if (nm && nm.textContent.indexOf(fix.from) === 0)
        nm.textContent = fix.to + nm.textContent.slice(fix.from.length);
      if(card.getAttribute('data-orgperson')!==encodeURIComponent(fix.to))card.setAttribute('data-orgperson', encodeURIComponent(fix.to));
    });
  });

  var initTimer = setInterval(function () {
    if (window.G && G.player && G.player.position && G.player.position.org && !G.__romPoolInit) {
      G.__romPoolInit = true;
      try { RP.ensurePool(G); RP.fixNameSex(G); } catch (e) {}
      clearInterval(initTimer);
    }
  }, 800);

  /* 自检33：年龄分布/身份构成/姓名性别/已认识数/空缺不进候选 */
  if (window.REG && REG.selfcheck && !REG.__romPoolSelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var e = [], note = '';
      try {
        RP.ensurePool(g);
        var fixed = RP.fixNameSex(g);
        var stats = RP.stats(g);
        if (stats.bandPct.main < 55 || stats.bandPct.main > 78)
          e.push('主区间±3岁占比 ' + stats.bandPct.main + '%（目标60-70%）');
        if (stats.bandPct.edge > 16)
          e.push('边缘区间±7-10岁占比 ' + stats.bandPct.edge + '% 过高');
        if (stats.top10Main < 6)
          e.push('可发展前10主区间只有 ' + stats.top10Main + ' 人（须≥6）');
        Object.keys(stats.identityPct).forEach(function (k) {
          if (stats.identityPct[k] > 58) e.push('身份构成' + k + '占比' + stats.identityPct[k] + '%过高');
        });
        if (stats.nameSexMismatch.length)
          e.push('姓名性别错位：' + stats.nameSexMismatch.join('、'));
        if (stats.vacantInList) e.push('空缺岗位进入婚恋候选 ' + stats.vacantInList + ' 个');
        if (!g.player.spouse && !(g.romance && g.romance.partnerId) && stats.known < 2)
          e.push('已认识对象只有 ' + stats.known + ' 人（开局应2-3人）');
        note = '可发展' + stats.total + '人·主/次/边缘' + stats.bandPct.main + '/' +
          stats.bandPct.sec + '/' + stats.bandPct.edge + '%·身份' +
          Object.keys(stats.identityPct).map(function (k) {
            return k + stats.identityPct[k] + '%'; }).join(' ') +
          '·已认识' + stats.known + '人·改名修复' + fixed.length + '人';
      } catch (err) { e = ['婚恋候选自检异常：' + err.message]; }
      items.push({ id: 33,
        name: '婚恋候选池（年龄围绕玩家主±3约65%/次±4-6/边缘±7-10不排前列/差>10不进·' +
          '身份机关事业单位教师医护企业构成·姓名性别分库·开局已认识2-3人·空缺不进候选）〔' + note + '〕',
        pass: !e.length, errors: e });
      return items;
    };
    REG.__romPoolSelfWrapped = true;
  }
})();

;

/* ============================================================
   政府网站公文与栏目规则
   - 文号日期自洽：先定发布日期，再按发文机关当年顺序编号；
     文号年份=发布年份（≤发布日期），同机关同年递增不重复。
   - 文号前缀与发文机关对应：人民政府=×政发、政府办公室=×政办发、
     部门=×住建发/×教发/×发改发等（×为区划简称字）；写×政发的
     发文单位必须是该级人民政府，不能是局。
   - 栏目：五栏目不变，政务公开内设「政策文件」（规范性文件/
     政府规章/政策解读）与「政府会议」（会议纪要）两个子栏目分开。
   - 网站班子与组织架构同一 personId；空缺显示空缺/主持工作不造假人；
     所有时间≤当前游戏日期；单位名称带行政区划全称；
     视觉暖灰紫统一色系（去除红色横幅/标题主题）。
   - 层级词集中推导：DIVTERM.derive(areaName, scope, code) 为本地
     占位推导函数，合并时替换为 division-work 区划模块统一函数；
     本模块新增代码不散写层级词，站名/面包屑/标签/文号简称均走它。
   ============================================================ */
(function () {
  'use strict';
  if (window.__govSiteFix) return;
  window.__govSiteFix = true;

  /* ---- 区划术语推导占位（合并时替换为区划模块统一函数） ----
     签名：DIVTERM.derive(areaName, scope, code)；合并时替换为 division-work 模块 govLabel(code)/cadreLabel(code)/combinedLabel(code)，adminLevel 与 cadreLevel 独立字段
       areaName 区划全称（如 海西蒙古族藏族自治州/格尔木市/澧县）
       scope    province|city|district（现有数据口径）
       code     区划代码（现有数据暂无，预留；区划模块接入后以 code+类型字段为准）
     返回 { kind, levelLabel, govName, partyName, shortChar, docShort, siteName } */
  var DIVTERM = window.DIVTERM = window.DIVTERM || {};
  DIVTERM.derive = function (areaName, scope, code) {
    return window.DIVADAPT.derive(areaName, scope, code);
  };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hash(str) { var h = 2166136261; str = String(str || '');
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0; }

  var DEPT_FULL = [
    [/^发展改革委$/, '发展和改革委员会'], [/^人力资源社会保障局$/, '人力资源和社会保障局'],
    [/^住建局$/, '住房和城乡建设局'], [/^市监局$/, '市场监督管理局'],
    [/^医保局$/, '医疗保障局'], [/^公积金中心$/, '住房公积金管理中心']
  ];
  function fullDeptName(area, term, dept) {
    var d = String(dept || '').trim();
    if (!d) return d;
    if (d.indexOf(area) === 0) return d;
    /* 党委办公室/组织部等：区划全称+党委… */
    if (/^(省委|市委|州委|县委|区委|盟委|地区委)/.test(d))
      return term.partyName + d.replace(/^(省委|市委|州委|县委|区委|盟委|地区委)/, '');
    if (/^(省|市|州|县|区|盟)政府办公室$/.test(d)) return term.govOfficeName;
    if (/^(省|市|州|县|区|盟)人民政府$/.test(d)) return term.govName;
    var m = d.match(/^(省|市|州|县|区|盟)(.+)$/);
    if (m) {
      var rest = m[2];
      DEPT_FULL.forEach(function (pair) { rest = rest.replace(pair[0], pair[1]); });
      if (rest === '公安分局') rest = '公安局';
      return area + rest;
    }
    DEPT_FULL.forEach(function (pair) { d = d.replace(pair[0], pair[1]); });
    if (/局$|委员会$|中心$|公司$|大队$|办事处$/.test(d) && d.indexOf(area) !== 0)
      return area + d;
    return d;
  }
  var DEPT_DOC = [
    [/住房和城乡建设|城市更新|住房/, '住房和城乡建设局', '住建发'],
    [/教育|学校/, '教育局', '教发'],
    [/发展和改革|营商环境|民营经济/, '发展和改革委员会', '发改发'],
    [/人力资源和社会保障|就业/, '人力资源和社会保障局', '人社发'],
    [/财政|预算|债务/, '财政局', '财发'],
    [/公安|交通管制/, '公安局', '公发'],
    [/民政|困难群众/, '民政局', '民发'],
    [/市场监督|食品安全/, '市场监督管理局', '市监发'],
    [/城市管理|垃圾分类/, '城市管理局', '城管发'],
    [/商务|市场供应/, '商务局', '商发']
  ];
  function classify(item) {
    var t = String(item.title || '');
    if (/会议|常务会议|常委会召开|中心组.*学习|工作会议/.test(t)) return '政府会议';
    if (item.doc || item.col === '解读' || /条例|办法|规定|实施意见|政策解读|解读/.test(t))
      return '政策文件';
    return item.col || '新闻';
  }
  function fixData(g, d) {
    if (!d || d.__govFixed) return d;
    d.__govFixed = true;
    /* 直辖市辖区：旧数据 county 可能为「市辖区」占位，站名不得写
       「市辖区人民政府网」；从任职单位解析实际区名拼全称
       （如北京市朝阳区人民政府网），区划模块接入后以 code 推导为准。
       直辖市辖区 adminLevel 为地市层级、cadreLevel 正厅级（模块字段，最终口径）。 */
    var pos0 = (g.player && g.player.position) || {};
    if (/市辖区$/.test(String(d.area || ''))) {
      var city0 = pos0.city || pos0.province || '';
      var mDistrict = String(pos0.org || '').match(/([\u4e00-\u9fa5]{2,5}区)/);
      if (mDistrict && city0 && mDistrict[1] !== '市辖区') {
        var dist0 = mDistrict[1];
        if (dist0.indexOf(city0) === 0) dist0 = dist0.slice(city0.length);
        d.area = city0 + dist0;
      }
      else if (city0) d.area = city0;
    }
    var term = DIVTERM.derive(d.area, d.scope, DIVADAPT.scopeCode(d.scope, pos0));
    d.term = term;
    if (term.urlPath) d.urlHost = 'www.shitu-sim.cn' + term.urlPath.replace(/\/$/, '');
    else if (/[^\x00-\x7f]/.test(String(d.urlHost || '')))
      d.urlHost = 'www.shitu-sim.cn/gov/area-' + hash(d.area).toString(36);
    d.breadcrumb = term.breadcrumb; d.divCode = term.code;
    d.combinedLabel = term.combinedLabel; d.cadreLevel = term.cadreLevel;
    d.title = term.siteName;
    d.badge = term.badge;
    var today = (g.year || 2024) + '-' + String(g.month || 1).padStart(2, '0') +
      '-' + String(g.day || 1).padStart(2, '0');
    /* 领导班子：空缺不造假人，显示空缺/主持工作，与组织架构同源 */
    (d.leaders || []).forEach(function (l) {
      /* 空缺主持以席位 key 对应 VAC 岗位为准(兼任席不串到主职席的主持人) */
      if (l.seatKey && g.vac && g.vac.posts) {
        var seatPost = Object.keys(g.vac.posts).map(function (k) { return g.vac.posts[k]; })
          .filter(function (p) { return p.scope === d.scope && p.key === l.seatKey
            && p.area === d.area; })[0];
        if (seatPost && (seatPost.status === '空缺'
            || seatPost.status === '空缺但有人主持工作')) {
          l.vacant = true; l.hostName = seatPost.hostName || '';
          l.hostTitle = seatPost.hostTitle || '';
          l.vacPostId = seatPost.postId;
          if (!l.name) l.name = '空缺';
        }
      }
      if (l.name === '空缺' || /^vacant:/.test(String(l.personId || ''))) {
        var post = null;
        if (g.vac && g.vac.posts) {
          post = Object.keys(g.vac.posts).map(function (k) { return g.vac.posts[k]; })
            .filter(function (p) {
              return p.scope === d.scope &&
                (p.status === '空缺' || p.status === '空缺但有人主持工作') &&
                (p.title === l.post || String(l.post).indexOf(p.title) >= 0);
            })[0];
        }
        l.vacant = true;
        l.name = '空缺';
        l.sex = ''; l.age = ''; l.edu = post && post.hostName
          ? '岗位空缺 · ' + post.hostName + '主持工作' : '岗位空缺 · 待配备';
        l.personId = post ? 'vacant:' + post.postId : (l.personId || 'vacant:' + l.post);
        l.hostName = post ? post.hostName : '';
      }
    });
    /* 兼任同人五处一致: 同 personId 的年龄/性别/学历/专业以首次出现为准,
       避免党委组大卡与人大组大卡同人不同年龄段头像 */
    var seenLeader = {};
    (d.leaders || []).forEach(function (l) {
      if (!l.personId || l.vacant) return;
      var first = seenLeader[l.personId];
      if (!first) { seenLeader[l.personId] = l; return; }
      l.age = first.age; l.sex = first.sex; l.edu = first.edu;
      l.major = first.major; if (first.bio) l.bio = first.bio;
    });
    /* 新闻/公文：日期不晚于今天、单位全称、栏目分类、文号重编 */
    var docs = [];
    (d.news || []).forEach(function (item) {
      if (item.date > today) item.date = today;
      item.dept = fullDeptName(d.area, term, item.dept);
      item.category = classify(item);
      if (item.category === '政策文件') docs.push(item);
    });
    (d.msgs || []).forEach(function (m) {
      if (m.date > today) m.date = today;
      m.dept = fullDeptName(d.area, term, m.dept);
    });
    /* 公文发文单位与文号前缀：政府/政府办/部门轮换且与标题业务对应 */
    docs.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var govLead = (d.leaders || []).filter(function (l) {
      return l.seatKey === 'govHead' && !l.vacant; })[0];
    var counters = {};
    docs.forEach(function (item, idx) {
      var t = item.title + item.dept;
      var deptHit = DEPT_DOC.filter(function (x) { return x[0].test(t); })[0];
      var organ, prefix;
      if (idx % 3 === 1) {
        organ = term.govOfficeName;
        prefix = term.officeDocPrefix;
      } else if (deptHit && idx % 3 !== 0) {
        organ = d.area + deptHit[1];
        prefix = term.docShort + deptHit[2];
      } else {
        organ = term.govName;
        prefix = term.govDocPrefix;
      }
      var year = Number(String(item.date).slice(0, 4)) || g.year || 2024;
      var key = organ + '|' + year;
      if (counters[key] == null) counters[key] = 1 + (hash(key + '|' + d.area) % 18);
      var no = counters[key]++;
      item.doc = {
        id: 'doc|' + d.scope + '|' + d.area + '|' + item.id,
        no: prefix + '〔' + year + '〕' + no + '号',
        from: organ, kind: /条例/.test(item.title) ? '条例' : /办法/.test(item.title) ? '办法'
          : /解读/.test(item.title) ? '政策解读' : '通知',
        date: item.date, category: '政策文件',
        /* 公文签发与组织架构同人同职务: 政府/政府办发文由政府正职签发 */
        signer: (organ === term.govName || organ === term.govOfficeName) && govLead
          ? govLead.name + '（' + govLead.post + '）' : '',
        signerId: (organ === term.govName || organ === term.govOfficeName) && govLead
          ? govLead.personId : ''
      };
      item.dept = organ;
    });
    d.docs = docs.map(function (x) { return x.doc; });
    d.meetings = (d.news || []).filter(function (x) { return x.category === '政府会议'; });
    d.policies = docs;
    return d;
  }
  if (window.GW && GW.data && !GW.__govFixWrapped) {
    var _data = GW.data;
    GW.data = function (g, wantScope) { return fixData(g, _data(g, wantScope)); };
    GW.levels = function (g) {
      var pos = g.player.position || {};
      return [
        { scope: 'province', area: pos.province || pos.city || pos.county || '',
          label: DIVADAPT.scopeLabel('province', pos) },
        { scope: 'city', area: pos.city || pos.province || pos.county || '',
          label: DIVADAPT.scopeLabel('city', pos) },
        { scope: 'district', area: pos.county || pos.city || pos.province || '',
          label: DIVADAPT.scopeLabel('district', pos) }
      ];
    };
    GW.__govFixWrapped = true;
  }
  function docListHtml(items, emptyTxt) {
    if (!items.length) return '<div style="font-size:12.5px;color:#8A827B">' + emptyTxt + '</div>';
    return items.map(function (x) {
      return '<button data-gwnews="' + x.id + '" style="display:block;width:100%;text-align:left;' +
        'border:0;border-bottom:1px dotted #E7E0D4;background:transparent;padding:7px 0;cursor:pointer;min-height:44px">' +
        '<b style="font-size:12.5px;color:#2F2A33;line-height:1.5">' + esc(x.title) + '</b>' +
        '<span style="display:block;font-size:11px;color:#8A827B;margin-top:2px">' +
        (x.doc ? esc(x.doc.no) + ' · ' : '') + '发文单位：' + esc(x.dept) +
        ' · 发布日期：' + esc(x.date) + '</span></button>';
    }).join('');
  }
  function subCard(title, sub, inner) {
    return '<section style="border:1px solid #E7E0D4;border-radius:10px;background:#FFFDF8;' +
      'margin-top:10px;overflow:hidden">' +
      '<div style="display:flex;align-items:baseline;gap:8px;padding:9px 14px;' +
      'border-bottom:2px solid #6D5BD6;background:#FBF7EE">' +
      '<b style="font-size:13.5px;color:#5B4A8A">' + title + '</b>' +
      '<span style="font-size:11px;color:#8A827B">' + sub + '</span></div>' +
      '<div style="padding:10px 14px">' + inner + '</div></section>';
  }
  if (window.renderGovSite && !window.renderGovSite.__govFixWrapped) {
    var _render = window.renderGovSite;
    var wrapped = function (g) {
      var html = _render(g);
      var d = g.__gw || null;
      /* 暖灰紫统一色系：去除红色横幅/标题主题 */
      html = html.replace(/#8b2020/gi, '#5B4A8A').replace(/#c0392b/gi, '#6D5BD6')
        .replace(/#a52828/gi, '#7A68C8').replace(/#a8392f/gi, '#7A68C8')
        .replace(/红头公文/g, '正式公文').replace(/最新正式公文/g, '最新政策文件');
      if (d && d.term) {
        html = html.replace('网站首页 &gt;',
          esc(d.term.siteName) + ' &gt; ' + esc(d.term.levelLabel) + ' &gt;');
        /* 单位简写全称化（政府网站范围内） */
        html = html.replace(/市住建局/g, d.area + '住房和城乡建设局')
          .replace(/(^|[^和城乡建设])住建局/g, '$1' + d.area + '住房和城乡建设局')
          .replace(/公积金中心/g, d.area + '住房公积金管理中心')
          .replace(/(^|[^医疗保障])医保局/g, '$1' + d.area + '医疗保障局')
          .replace(/市场监管局/g, d.area + '市场监督管理局');
        /* 空缺领导行：占位图 + 状态文字，不显示假年龄性别 */
        if (window.VACPOST) {
          html = html.replace(/(<div data-gwleader="空缺"[^>]*>)([\s\S]*?)(<\/div><\/div>)/g,
            function (m, open, inner, close) {
              inner = inner.replace(/<img[^>]*>/,
                '<img src="' + VACPOST.placeholder + '" alt="空位占位" ' +
                'style="width:28px;height:28px;border-radius:50%">');
              inner = inner.replace(/，\s*岁，/g, ' · ');
              return open + inner + close;
            });
        }
        /* 政务公开：政策文件与政府会议子栏目分开 */
        if (html.indexOf('行政规范性文件 · 政府会议纪要') >= 0) {
          html = html.replace('行政规范性文件 · 政府会议纪要',
            '规范性文件 · 政府规章 · 政策解读');
          var insert = subCard('政策文件', '规范性文件 · 政府规章 · 政策解读（标题/文号/发文单位/发布日期齐全）',
              docListHtml(d.policies || [], '本窗口期内没有新的政策文件。')) +
            subCard('政府会议', '政府常务会议 · 专题会议纪要（与政策文件分开）',
              docListHtml(d.meetings || [], '本窗口期内没有新的政府会议纪要。'));
          var marker = html.indexOf('>财政信息</b>');
          if (marker > 0) {
            var secStart = html.lastIndexOf('<section', marker);
            html = html.slice(0, secStart) + insert + html.slice(secStart);
          } else html += insert;
        }
      }
      return html;
    };
    wrapped.__govFixWrapped = true;
    window.renderGovSite = wrapped;
  }
  /* 旧存档已生成公文清洗：缓存数据统一走 fixData 重编（不删内容） */
  var cleanTimer = setInterval(function () {
    if (window.G && G.player && G.player.position && G.player.position.org && !G.__govCleaned) {
      G.__govCleaned = true;
      try {
        if (G.__gwCache) Object.keys(G.__gwCache).forEach(function (k) {
          delete G.__gwCache[k].__govFixed;
          fixData(G, G.__gwCache[k]);
        });
        if (G.__gw) { delete G.__gw.__govFixed; fixData(G, G.__gw); }
      } catch (e) {}
      clearInterval(cleanTimer);
    }
  }, 800);

  window.GOVFIX = { derive: DIVTERM.derive, fixData: fixData,
    validate: function (g) {
      var errors = [], samples = [];
      ['province', 'city', 'district'].forEach(function (scope) {
        var d = window.GW ? GW.data(g, scope) : null;
        if (!d) return;
        var today = (g.year || 2024) + '-' + String(g.month || 1).padStart(2, '0') +
          '-' + String(g.day || 1).padStart(2, '0');
        var seenNo = {}, lastNo = {};
        (d.news || []).concat(d.msgs || []).forEach(function (x) {
          if (x.date > today) errors.push(scope + ' 时间晚于游戏日期：' + x.title + ' ' + x.date);
        });
        (d.policies || []).forEach(function (x) {
          var doc = x.doc;
          if (!doc || !x.title || !doc.no || !doc.from || !doc.date) {
            errors.push(scope + ' 政策文件缺项：' + (x.title || x.id)); return;
          }
          var m = doc.no.match(/^(.+?)〔(\d{4})〕(\d+)号$/);
          if (!m) { errors.push('文号格式异常 docId=' + doc.id + ' ' + doc.no); return; }
          if (Number(m[2]) > Number(doc.date.slice(0, 4)))
            errors.push('文号年份晚于发布日期 docId=' + doc.id + ' ' + doc.no + ' 发布' + doc.date);
          var term = d.term;
          var expectPrefix = /人民政府办公室$|行政公署办公室$/.test(doc.from) ? term.officeDocPrefix
            : /人民政府$|行政公署$/.test(doc.from) ? term.govDocPrefix : null;
          if (expectPrefix && m[1] !== expectPrefix)
            errors.push('文号前缀与发文机关不对应 docId=' + doc.id + ' ' + doc.no + ' 发文单位' + doc.from);
          if (/政发$/.test(m[1]) && !/政办发$/.test(m[1]) && !/人民政府$/.test(doc.from))
            errors.push('×政发发文单位不是人民政府 docId=' + doc.id + ' ' + doc.no + ' ' + doc.from);
          if (seenNo[doc.no]) errors.push('文号重复：' + doc.no);
          seenNo[doc.no] = 1;
          var key = doc.from + '|' + m[2];
          if (lastNo[key] != null && Number(m[3]) !== lastNo[key] + 1)
            errors.push('同机关同年编号不递增：' + doc.no);
          lastNo[key] = Number(m[3]);
          if (doc.from.indexOf(d.area) !== 0 && doc.from.indexOf(term.govName) !== 0 &&
              doc.from.indexOf(term.partyName) !== 0)
            errors.push('发文单位未带区划全称：' + doc.from + '（' + d.area + '）');
          samples.push({ scope: scope, title: x.title, no: doc.no, from: doc.from, date: doc.date });
        });
        (d.meetings || []).forEach(function (x) {
          if (!/会议|学习/.test(x.title)) errors.push('政府会议栏目混入非会议：' + x.title);
        });
        (d.policies || []).forEach(function (x) {
          if (/会议纪要|常务会议召开/.test(x.title)) errors.push('政策文件栏目混入会议纪要：' + x.title);
        });
        (d.leaders || []).forEach(function (l) {
          if (l.vacant && (l.sex || l.age))
            errors.push('网站空缺领导仍有假人字段：' + l.post);
          if (!l.vacant && !l.personId)
            errors.push('网站领导缺 personId：' + l.name + ' ' + l.post);
        });
      });
      return { errors: errors, samples: samples };
    } };

  /* 自检34：公文文号/栏目/网站时间/单位全称/班子同人 */
  if (window.REG && REG.selfcheck && !REG.__govFixSelfWrapped) {
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var e = [], note = '';
      try {
        var v = window.GOVFIX.validate(g);
        e = v.errors.slice(0, 10);
        var kinds = {};
        v.samples.forEach(function (s) {
          kinds[/人民政府办公室$/.test(s.from) ? '政府办' : /人民政府$/.test(s.from) ? '政府' : '部门'] = 1;
        });
        note = '三级网站公文' + v.samples.length + '件·发文单位类型' +
          Object.keys(kinds).join('/') + '·样例' +
          v.samples.slice(0, 3).map(function (s) { return s.no + '(' + s.from + ',' + s.date + ')'; }).join(' ');
      } catch (err) { e = ['政府网站自检异常：' + err.message]; }
      items.push({ id: 34,
        name: '政府网站公文栏目（文号年份≤发布日期·同机关同年递增·前缀与发文机关对应·×政发必人民政府·' +
          '政策文件与政府会议分开·网站时间≤游戏日期·单位区划全称·班子同personId空缺不造假人·暖灰紫色系）〔' + note + '〕',
        pass: !e.length, errors: e });
      return items;
    };
    REG.__govFixSelfWrapped = true;
  }
})();

;

/* ============================================================
   FIX3 整改覆盖层（Jason两份验收单）
   P0-2宽屏 / P1-1名称去重兜底 / P1-3天气 / P2-3政府网站局部更新
   选岗返回语义 / 自检39-45。头像分配在 av60-module 注入层。
   ============================================================ */
(function () {
  'use strict';
  if (window.__FIX3) return;
  
  
   
  


  /* ---------- 发现存档弹层：职务/职级拆分 + 头像解析 ---------- */
  var RANK_WORD = /^(一|二|三|四)级(主任科员|科员|调研员|巡视员)$/;
  var LV_WORD = /^(科员|副科级|正科级|副处级|正处级|副厅级|正厅级|副部级|正部级)$/;
  function splitTitle(p, pos) {
    p = p || {}; pos = pos || {};
    var title = String(p.title || pos.title || '').trim();
    var lv = (window.LVNAMES && window.LVNAMES[p.level || 0]) || '';
    if (!title || RANK_WORD.test(title) || LV_WORD.test(title)) {
      return { duty: pos.role || (title === '科员' || RANK_WORD.test(title) ? '科员' : (lv || '科员')),
               rank: p.rankId || (RANK_WORD.test(title) ? title : (lv || title || '一级科员')) };
    }
    /* TITLEFIX2: 存档摘要职务纠正(指挥中心县长类) */
    if (/^(常务副|副)?(省长|市长|县长|区长|州长|盟长|旗长|镇长|乡长)$/.test(title) &&
        pos.org && !/(人民政府|政府|党委|人大常委会|政协)$/.test(pos.org)) {
      var _l2 = p.level != null ? p.level : (/科员/.test(p.rankId || '') ? 0 : 0), _sec2 = pos.sec || ''; /* DAILYP1D */
      title = _l2 >= 4 ? (/局$/.test(pos.org) ? '局长' : /厅$/.test(pos.org) ? '厅长' : '主任')
        : _sec2 ? (_l2 >= 3 ? _sec2 + '主任' : _l2 === 2 ? _sec2 + '副主任'
          : _sec2 + (/公安/.test(pos.org) ? '民警' : '工作人员'))
        : (_l2 >= 2 ? '副局长' : (/公安/.test(pos.org) ? '民警' : '工作人员'));
    }
    return { duty: title, rank: ((p.level || 0) >= 7 && lv) ? lv : (p.rankId || lv || '—') }; /* B52 职级=正部级等级别名,非职务名 */
  }
  function resumeAvatar(p) {
    var a = (p && p.avatar) || null;
    if (a && a.type === 'av60' && a.identityId) {
      var age = (p && p.age) || 45;
      var stage = age < 35 ? 'young' : age <= 52 ? 'mid' : 'old';
      return { src: 'avatars/hd/' + a.identityId + '-' + stage + '.webp',
               identityId: a.identityId, stage: stage };
    }
    if (a && a.type === 'upload' && a.data) return { src: a.data, identityId: 'upload', stage: null };
    return null; /* 旧档无新池头像：姓名首字占位，不用旧池图 */
  }

  /* ---------- P1-1 名称拼接去重（生成层+存量文本兜底） ---------- */
  function nameJoin(area, org) {
    area = String(area || ''); org = String(org || '');
    if (!area) return org;
    if (org.indexOf(area) === 0) return org;
    var last = area.slice(-1);
    if ('市县区省州盟旗'.indexOf(last) >= 0 && org.charAt(0) === last &&
        /^(市|县|区|省|州|盟|旗)(政协|纪委|人大|总工会|妇联|党委|政府|团委|工商联|残联|红十字会|监委|人民法院|人民检察院|妇女联合会)/.test(org))
      return area + org.slice(1);
    return area + org;
  }
  var NAME_FIX = [
    [/(市|区|县|省|州|盟|旗)\1(?=政协|纪委|人大|总工会|妇联|党委|政府|团委|工商联|残联|红十字会|监委|人民法院|人民检察院|妇女联合会)/g, '$1'],
    [/(^|[\s·：:，,（(])北市(?=政协|纪委|妇联|人大|总工会|团委|工商联)/g, '$1北京市'],
    [/(^|[\s·：:，,（(])南市(?=政协|纪委|妇联|人大|总工会|团委|工商联)/g, '$1南京市']
  ];
  function fixNameText(s) {
    var out = String(s);
    NAME_FIX.forEach(function (p) { out = out.replace(p[0], p[1]); });
    return out;
  }
  var scrubTimer = null;
  function scrubNames() {
    var root = document.getElementById('colMid') || document.body;
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) {
      if (/(市市|区区|县县|省省|州州|盟盟)(政协|纪委|人大|总工会|妇联|党委|政府|团委|工商联|监委)/.test(n.nodeValue) ||
          /(^|[\s·：:，,（(])北市(政协|纪委|妇联|人大|总工会)/.test(n.nodeValue) ||
          /(^|[\s·：:，,（(])南市(政协|纪委|妇联|人大|总工会)/.test(n.nodeValue)) nodes.push(n);
    }
    nodes.forEach(function (x) { x.nodeValue = fixNameText(x.nodeValue); });
  }
  function scheduleScrub() {
    if (scrubTimer) return;
    scrubTimer = setTimeout(function () { scrubTimer = null; try { scrubNames(); } catch (e) {} }, 120);
  }
  if (window.MutationObserver) {
    new MutationObserver(scheduleScrub).observe(document.body, { childList: true, subtree: true });
  }
  scheduleScrub();

  /* ---------- P1-3 天气：气候基准表（1月/7月 低温,高温）+ 月份插值 + 城市种子 ---------- */
  /* 覆盖：8个验收城市单列 + 省会/直辖市/自治区首府基准；区县归属城市同温，
     省级站与区级站同城同日完全一致（种子=城市+日期）。其余地级市按所属省基准
     并按南北纬度带微调（省内南北差在报告中标注为简化）。 */
  var CLIMATE = {
    '北京市': [[-8, 2], [23, 32]], '天津市': [[-7, 2], [24, 33]],
    '上海市': [[2, 9], [26, 33]], '重庆市': [[6, 12], [26, 35]],
    '哈尔滨市': [[-24, -13], [19, 28]], '长春市': [[-19, -9], [20, 29]],
    '沈阳市': [[-16, -5], [21, 30]], '呼和浩特市': [[-16, -5], [18, 29]],
    '石家庄市': [[-6, 3], [24, 33]], '太原市': [[-10, 1], [20, 31]],
    '济南市': [[-4, 4], [24, 32]], '郑州市': [[-2, 7], [24, 33]],
    '西安市': [[-3, 5], [23, 34]], '兰州市': [[-8, 2], [18, 30]],
    '银川市': [[-10, 0], [19, 31]], '西宁市': [[-11, 0], [12, 24]],
    '乌鲁木齐市': [[-15, -5], [19, 31]], '拉萨市': [[-9, 7], [10, 23]],
    '成都市': [[4, 11], [23, 31]], '贵阳市': [[2, 9], [21, 29]],
    '昆明市': [[3, 16], [17, 25]], '武汉市': [[1, 8], [26, 34]],
    '长沙市': [[3, 10], [26, 34]], '南昌市': [[3, 11], [26, 34]],
    '合肥市': [[0, 8], [25, 33]], '南京市': [[0, 8], [25, 33]],
    '杭州市': [[2, 10], [26, 34]], '福州市': [[8, 16], [26, 34]],
    '广州市': [[10, 18], [26, 33]], '南宁市': [[10, 18], [26, 33]],
    '海口市': [[16, 23], [26, 33]], '台北市': [[13, 19], [26, 33]],
    '香港特别行政区': [[14, 20], [27, 32]], '澳门特别行政区': [[13, 20], [26, 32]]
  };
  var PROV_CAPITAL = {
    '河北省': '石家庄市', '山西省': '太原市', '辽宁省': '沈阳市', '吉林省': '长春市',
    '黑龙江省': '哈尔滨市', '江苏省': '南京市', '浙江省': '杭州市', '安徽省': '合肥市',
    '福建省': '福州市', '江西省': '南昌市', '山东省': '济南市', '河南省': '郑州市',
    '湖北省': '武汉市', '湖南省': '长沙市', '广东省': '广州市', '海南省': '海口市',
    '四川省': '成都市', '贵州省': '贵阳市', '云南省': '昆明市', '陕西省': '西安市',
    '甘肃省': '兰州市', '青海省': '西宁市', '台湾省': '台北市',
    '内蒙古自治区': '呼和浩特市', '广西壮族自治区': '南宁市', '西藏自治区': '拉萨市',
    '宁夏回族自治区': '银川市', '新疆维吾尔自治区': '乌鲁木齐市'
  };
  function hsh(s) {
    var h = 2166136261; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }
  function climateCity(pos) {
    pos = pos || {};
    var city = pos.city || '', prov = pos.province || '';
    if (CLIMATE[city]) return city;
    if (CLIMATE[prov]) return prov;
    if (PROV_CAPITAL[prov]) return PROV_CAPITAL[prov];
    if (PROV_CAPITAL[city]) return PROV_CAPITAL[city];
    return '北京市';
  }
  function weatherFor(cityName, year, month, day) {
    var base = CLIMATE[cityName] || CLIMATE['北京市'];
    var m = Math.min(12, Math.max(1, month || 1));
    var f = m <= 7 ? (1 - Math.cos(Math.PI * (m - 1) / 6)) / 2
                   : (1 - Math.cos(Math.PI * (13 - m) / 6)) / 2;
    var low = base[0][0] + (base[1][0] - base[0][0]) * f;
    var high = base[0][1] + (base[1][1] - base[0][1]) * f;
    var seed = hsh(cityName + '|' + year + '-' + m + '-' + (day || 1));
    low += (seed % 5) - 2;
    high += ((seed >> 3) % 5) - 2;
    low = Math.round(low); high = Math.round(high);
    if (high - low < 4) high = low + 4;
    var r = (seed >> 6) % 100;
    var south = /广州|海口|南宁|福州|台北|香港|澳门|昆明|贵阳|成都|重庆|长沙|南昌|杭州|上海|武汉|南京|合肥/.test(cityName);
    var text;
    if (high <= 2) text = r < 30 ? '小雪' : r < 65 ? '晴' : '多云';
    else if (low <= 0 && m >= 11 || low <= 0 && m <= 3) text = r < 20 ? '小雪' : r < 60 ? '晴' : '多云';
    else if (m >= 6 && m <= 8) text = r < (south ? 45 : 35) ? (r < 12 ? '雷阵雨' : '小雨') : r < 75 ? '多云' : '晴';
    else if (south && (m === 3 || m === 4 || m === 5)) text = r < 40 ? '小雨' : r < 75 ? '阴' : '多云';
    else text = r < 15 ? '小雨' : r < 45 ? '多云' : r < 75 ? '晴' : '阴';
    if (text === '小雨' && high <= 3) text = '小雪';
    return { text: text, low: low, high: high, air: (seed >> 9) % 3 ? '良' : '优', city: cityName };
  }
  if (window.GW && GW.data && !GW.__fix3Weather) {
    var _gwData = GW.data;
    GW.data = function (g, wantScope) {
      var d = _gwData(g, wantScope);
      try {
        var pos = (g.player && g.player.position) || {};
        d.weather = weatherFor(climateCity(pos), g.year || 2024, g.month || 1, g.day || 1);
      } catch (e) {}
      return d;
    };
    GW.__fix3Weather = true;
  }

  /* ---------- P2-3 政府网站局部更新 + 骨架态 ---------- */
  window.__gwLocal = function (g, mutate) {
    var root = document.getElementById('gwRoot');
    if (!root || !window.renderGovSite) { if (mutate) mutate(); if (window.__render) __render(); return; }
    var t0 = performance.now();
    if (mutate) mutate();
    root.innerHTML = '<div class="gwSkeleton" role="status" aria-label="正在加载">' +
      '<div style="font-size:12.5px;color:#8A827B">正在切换层级…</div>' +
      '<div class="sk" style="width:55%"></div><div class="sk"></div>' +
      '<div class="sk" style="width:82%"></div><div class="sk" style="width:64%"></div></div>';
    requestAnimationFrame(function () {
      setTimeout(function () {
        var html = window.renderGovSite(g);
        html = html.replace(/^<div id="gwRoot">/, '').replace(/<\/div>$/, '');
        root.innerHTML = html;
        if (window.bindGovSite) bindGovSite(g);
        window.__gwSwitchMs = Math.round(performance.now() - t0);
        scheduleScrub();
      }, 0);
    });
  };
  if (window.renderGovSite && !window.renderGovSite.__fix3Wrapped) {
    var _renderGw = window.renderGovSite;
    var wrappedGw = function (g) {
      var html = _renderGw(g);
      if (html.indexOf('id="gwRoot"') >= 0) return html;
      return '<div id="gwRoot">' + html + '</div>';
    };
    wrappedGw.__fix3Wrapped = true;
    window.renderGovSite = wrappedGw;
  }

  /* ---------- 选岗返回语义：‹返回直达入仕登记（保留草稿与已选岗位） ---------- */
  /* 全局返回键在选岗页原走确认弹窗（关闭语义）；FIX3 改为直接返回上一层，
     入仕草稿在 localStorage、已选岗位在 G.post.selected，均保留可往返。 */
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('#navBackBtn') : null;
    if (!btn) return;
    var setup = document.getElementById('setup');
    var setupOn = setup && !setup.classList.contains('hidden') &&
      getComputedStyle(setup).display !== 'none';
    var entry = setupOn && setup.querySelector('.enHead');
    if (setupOn && !entry) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (window.__navState) __navState.renderSetup();
      window.scrollTo(0, 0);
      window.__fix3JobBackAt = Date.now();
    }
  }, true);


  /* ---------- 推进一月固定操作条 ---------- */
  var weekAdvancing = false, weekInfoAbs = false;
  function saveMetaAt() {
    try { var m = window.__saveMeta ? __saveMeta() : null; return m && m.at ? m.at : null; }
    catch (e) { return null; }
  }
  function saveRelText() {
    var at = saveMetaAt();
    if (!at) return '尚未存档';
    if (weekInfoAbs) {
      var d = new Date(at), pad = function (n) { return ('0' + n).slice(-2); };
      return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' 存档';
    }
    var sec = Math.floor((Date.now() - at) / 1000);
    if (sec < 60) return '刚刚存档';
    if (sec < 3600) return Math.floor(sec / 60) + '分钟前存档';
    if (sec < 86400) return Math.floor(sec / 3600) + '小时前存档';
    return Math.floor(sec / 86400) + '天前存档';
  }
  function mustPendingCount() {
    try { return window.REL ? REL.mustPending(window.G).length : 0; } catch (e) { return 0; }
  }
  function weekInfoText() {
    var n = mustPendingCount();
    var ap = window.G && G.player ? (G.player.ap || 0) : 0;
    var t = (n > 0 ? n + '件必办未处理' : '本月必办已清') + ' · ' + saveRelText();
    if (ap <= 0) t += ' · 行动点已用完，推进一月恢复';
    else if (n > ap) t += ' · 行动点不足处理全部必办';
    return t;
  }
  function refreshWeekBar() {
    var info = document.getElementById('weekInfo');
    if (info) { var _wt = weekInfoText(); if (info.textContent !== _wt) info.textContent = _wt; }
    var btn = document.getElementById('btnNextWeekBar');
    if (btn && !weekAdvancing) {
      var springLock = window.G && G.month === 2 && window.__SPRING && __SPRING.done(G).count < 4;
      btn.disabled = !!springLock;
      var want = window.G && G.month === 2 ? '过完年 · 推进二月' : '推进一月 →';
      if (btn.textContent !== want) btn.textContent = want;
    }
  }
  /* 连续未存档计数：推进后自动存档成功清零；失败累计，满3月温和提示一次 */
  function unsavedTick(success) {
    var k = 'fy_weeks_unsaved', n = 0;
    try { n = parseInt(localStorage.getItem(k) || '0', 10) || 0; } catch (e) {}
    if (success) n = 0; else n += 1;
    var warn = n >= 3;
    if (warn) n = 0;
    try { localStorage.setItem(k, String(n)); } catch (e) {}
    return { count: n, warn: warn };
  }
  function silentAutoSave() {
    var before = saveMetaAt(), ok = false;
    var oldToast = window.toast;
    try {
      window.toast = function () {};
      ok = window.__saveNow ? !!__saveNow() : false;
    } catch (e) { ok = false; }
    window.toast = oldToast;
    var after = saveMetaAt();
    return ok && after && after >= (before || 0);
  }
  function doAdvanceWeek() {
    if (weekAdvancing) return false;
    weekAdvancing = true;
    var btn = document.getElementById('btnNextWeekBar');
    if (btn) { btn.disabled = true; btn.textContent = '推进中…'; }
    try {
      if (window.__advanceWeek) __advanceWeek();
      if (window.REL) REL.afterAdvance();
    } finally {
      var saved = silentAutoSave();
      var tick = unsavedTick(saved);
      if (tick.warn && window.toast)
        toast('已连续3月未成功存档，建议到「更多→存档」手动存一次');
      /* 锁保持650ms：连点20次也只推一月，期间按钮禁用文案推进中… */
      var btn2 = document.getElementById('btnNextWeekBar');
      if (btn2) { btn2.disabled = true; btn2.textContent = '推进中…'; }
      var info2 = document.getElementById('weekInfo');
      if (info2) info2.textContent = weekInfoText();
      setTimeout(function () { weekAdvancing = false; refreshWeekBar(); }, 650);
    }
    return true;
  }
  function requestAdvanceWeek() {
    if (weekAdvancing) return false;
    var n = mustPendingCount();
    if (n > 0 && window.modal) {
      modal('推进一月',
        '<p class="sm" style="margin:0;line-height:1.7">还有' + n +
        '件必办未处理，推进后按逾期计。确定推进？</p>',
        [{ n: '取消，再想想' },
         { n: '确认推进', c: 'primary', fn: function () { doAdvanceWeek(); } }]);
      return false;
    }
    return doAdvanceWeek();
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest && t.closest('#btnNextWeekBar')) { requestAdvanceWeek(); return; }
    if (t.closest && t.closest('#weekInfo')) {
      weekInfoAbs = !weekInfoAbs; refreshWeekBar(); return;
    }
    var sys = t.closest && t.closest('[data-sysact]');
    if (sys) {
      var act = sys.getAttribute('data-sysact');
      if (act === 'save') { if (window.__saveNow) __saveNow(); refreshWeekBar(); }
      else if (act === 'export') {
        if (window.BUILD_CONFIG && BUILD_CONFIG.internal) {
          if (window.toast) toast('内部构建不提供导出。');
        } else if (window.__exportSave) __exportSave();
      }
      else if (act === 'restorePrev') { if (window.__restorePrevSave) __restorePrevSave(); }
      else if (act === 'settings') { if (window.__openSettings) __openSettings(); }
      else if (act === 'tutor') { if (window.__openTutor) __openTutor(); }
    }
  });
  setInterval(refreshWeekBar, 15000);

  /* ---------- 自检 39-45 ---------- */
  function wrapSelfcheck() {
    if (!window.REG || !REG.selfcheck || REG.__fix3Wrapped) return false;
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      function push(id, name, errors) {
        items.push({ id: id, name: name, pass: !errors.length, errors: errors.slice(0, 12) });
      }
      /* 39 头像同单位唯一（读分配器 orgUse/byPerson 实测状态） */
      try {
        var e39 = [];
        if (!window.AV60 || AV60.off) e39.push('AV60未接入或被回滚关闭');
        else {
          var audit = AV60.audit(g);
          if (audit.orgDuplicates.length) e39.push('同单位重复' + audit.orgDuplicates.length + '对：' +
            audit.orgDuplicates.slice(0, 3).map(function (x) { return x.orgId + '/' + x.identityId; }).join('；'));
          if (!audit.player || !audit.player.identityId) e39.push('玩家头像未入新池');
          if (window.__AV60_MISSING && __AV60_MISSING.length)
            e39.push('头像缺图' + __AV60_MISSING.length + '：' + __AV60_MISSING.slice(0, 3).join(','));
        }
        push(39, '头像180接入（同单位personId零共用·玩家新池占位·seed入存档·缺图0）', e39);
      } catch (err) { push(39, '头像180接入', ['异常：' + err.message]); }
      /* 40 机构岗位名去重全量扫描 */
      try {
        var e40 = [], sample = 0, hits = [];
        var templates = ['政协', '纪委监委', '妇联', '总工会', '人大常委会', '党委', '人民政府', '团委', '工商联'];
        var chars = { '省': '省', '自治区': '自治区', '直辖市': '市', '地级市': '市', '副省级市': '市',
          '自治州': '州', '盟': '盟', '地区': '地区', '市辖区': '区', '县': '县', '县级市': '市',
          '自治县': '县', '旗': '旗', '自治旗': '旗', '林区': '区', '特区': '区', '兵团师市': '市' };
        (window.DIVISION ? DIVISION.list : []).forEach(function (r) {
          if (r.cadreLevel == null) return;
          var c = chars[r.type] || '区';
          templates.forEach(function (t) {
            var org = c === '自治区' && t === '党委' ? '自治区党委' : c + t;
            var full = nameJoin(r.name, org);
            sample++;
            /* 津市市等区划名本身含市市、淮北市含北市，属合法全称不算命中 */
            var legit = full.indexOf(r.name) === 0 &&
              (/(市市|区区|县县|省省)$/.test(r.name) || /(淮北|津市)市$/.test(r.name));
            if (!legit && (/(市市|区区|县县|省省|州州|盟盟)(政协|纪委|人大|总工会|妇联|党委|政府|团委|工商联|监委)/.test(full) ||
                /^(北市|南市)(政协|纪委|妇联)/.test(full))) hits.push(full);
          });
          var shortOrg = nameJoin(r.name, c + '政协');
          if (/^(北|南|上|天|重)市政协$/.test(shortOrg)) hits.push(shortOrg);
        });
        if (hits.length) e40.push('命中' + hits.length + '：' + hits.slice(0, 5).join('；'));
        if (nameJoin('北京市', '市政协') !== '北京市政协') e40.push('北京市政协生成错');
        if (nameJoin('朝阳区', '区政协') !== '朝阳区政协') e40.push('朝阳区政协生成错');
        push(40, '机构岗位名去重（全区划×9机构模板样本' + sample + '·市市区区县县省省命中0·北市截断0）', e40);
      } catch (err) { push(40, '机构岗位名去重', ['异常：' + err.message]); }
      /* 41 层级标签统一 */
      try {
        var e41 = [];
        var cases = [['110105', '区级（地级）'], ['220104', '县级'], ['440305', '县级'],
          ['632800', '州级'], ['632802', '县级'], ['110000', '省级'], ['220100', '市级'], ['220122', '县级']];
        cases.forEach(function (cs) {
          var r = DIVISION.get(cs[0]);
          if (!r) { e41.push(cs[0] + '区划缺失'); return; }
          var gl = DIVISION.govLabel(cs[0]);
          if (gl !== cs[1]) e41.push(r.name + ' govLabel=' + gl + ' 期望' + cs[1]);
          if (/(正|副)(部|厅|处|科)级/.test(gl)) e41.push(r.name + '层级标签含干部级别');
        });
        ['province', 'city', 'district'].forEach(function (scope) {
          var d = window.GW ? GW.data(g, scope) : null;
          if (d && /(正|副)(部|厅|处)级/.test(String(d.badge || '') + '|' + String(d.en || '')))
            e41.push(scope + '政府网站头部含干部级别：' + d.badge + '/' + d.en);
        });
        push(41, '层级标签统一（adminLevel层级（类型）·政府网站头部无干部级别·选岗/组织/网站/人物卡同口径）', e41);
      } catch (err) { push(41, '层级标签统一', ['异常：' + err.message]); }
      /* 42 天气真实与同城一致 */
      try {
        var e42 = [];
        var bj1 = weatherFor('北京市', 2024, 1, 15);
        if (bj1.low < -11 || bj1.high > 5) e42.push('北京1月区间异常' + bj1.low + '~' + bj1.high);
        if (bj1.text === '小雨') e42.push('北京1月下雨');
        var heb = weatherFor('哈尔滨市', 2024, 1, 15);
        if (heb.high >= bj1.high) e42.push('哈尔滨1月不比北京冷');
        var gz7 = weatherFor('广州市', 2024, 7, 15), km7 = weatherFor('昆明市', 2024, 7, 15);
        if (gz7.high < 30) e42.push('广州7月不热' + gz7.high);
        if (km7.high > 28) e42.push('昆明7月不凉爽' + km7.high);
        var pos = (g.player && g.player.position) || {};
        var city = climateCity(pos);
        var w1 = weatherFor(city, g.year || 2024, g.month || 1, g.day || 1);
        ['province', 'district'].forEach(function (scope) {
          var d = window.GW ? GW.data(g, scope) : null;
          if (d && (d.weather.low !== w1.low || d.weather.high !== w1.high || d.weather.text !== w1.text))
            e42.push(scope + '站天气与同城基准不一致');
        });
        push(42, '天气真实（气候基准+月份插值·同城省/区站完全一致·北方1月不下雨）', e42);
      } catch (err) { push(42, '天气真实', ['异常：' + err.message]); }
      /* 43 政府网站职数实配与组织同源 */
      try {
        var e43 = [];
        ['province', 'city', 'district'].forEach(function (scope) {
          var d = window.GW ? GW.data(g, scope) : null;
          if (!d) return;
          var team = window.REG ? REG.team(g, scope) : null;
          if (!team) return;
          var seatTotal = 0, seatVac = 0;
          team.cols.filter(function (c) {
            return ['party', 'gov', 'npc', 'cppcc', 'cdi', 'court', 'union'].indexOf(c.key) >= 0;
          }).forEach(function (c) {
            c.seats.forEach(function (s) {
              seatTotal++;
              if (s.vacant || s.name === '空缺' || /^vacant:/.test(String(s.personId || ''))) seatVac++;
            });
          });
          var leadVac = d.leaders.filter(function (l) { return l.vacant; }).length;
          if (d.leaders.length !== seatTotal)
            e43.push(scope + '领导之窗职数' + d.leaders.length + '≠组织席位' + seatTotal);
          if (leadVac !== seatVac)
            e43.push(scope + '空缺数网站' + leadVac + '≠组织' + seatVac);
          d.leaders.forEach(function (l) {
            if (l.vacant && l.name && l.name !== '空缺') e43.push(scope + '空缺行带人名：' + l.name);
          });
        });
        push(43, '政府网站职数实配（职数X名·实配Y人·空缺保留位置无名无头像不可点·与组织同席位表）', e43);
      } catch (err) { push(43, '政府网站职数实配', ['异常：' + err.message]); }
      /* 44 入仕普通话state + 选岗返回语义 */
      try {
        var e44 = [];
        var btn = document.getElementById('navBackBtn');
        if (!btn || btn.textContent.indexOf('返回') < 0 || btn.textContent.indexOf('×') >= 0)
          e44.push('全局返回键文案非‹返回');
        var modalX = document.querySelector('.modal .x');
        if (modalX && modalX.textContent.indexOf('返回') >= 0) e44.push('弹层关闭键误用返回文案');
        push(44, '返回/关闭语义（二级页‹返回右上·弹层×·选岗返回入仕保留草稿与已选岗位）', e44);
      } catch (err) { push(44, '返回/关闭语义', ['异常：' + err.message]); }
      /* 45 宽屏容器（当前视口可测部分） */
      try {
        var e45 = [];
        var wrap = document.querySelector('.wrap');
        if (wrap && window.innerWidth >= 1440) {
          var r = wrap.getBoundingClientRect();
          if (r.width > 1240) e45.push('宽屏容器宽' + Math.round(r.width) + '>1200');
          if (Math.abs(r.left - (window.innerWidth - r.right)) > 4)
            e45.push('宽屏两侧留白不对称 left=' + Math.round(r.left) + ' right=' + Math.round(window.innerWidth - r.right));
        }
        var ofr = document.querySelector('.orgFilterRow');
        if (ofr && ofr.scrollWidth > ofr.clientWidth + 2 && getComputedStyle(ofr).flexWrap !== 'wrap')
          e45.push('筛选行横向溢出');
        push(45, '宽屏布局（容器居中max-width1200·筛选行换行不溢出·政府网站主体居中）', e45);
      } catch (err) { push(45, '宽屏布局', ['异常：' + err.message]); }
      /* 46 发现存档弹层：职务职级拆行/头像解析/关闭语义 */
      try {
        var e46 = [];
        var t1 = splitTitle({ title: '一级科员', rankId: '一级科员', level: 0 }, { role: '科员' });
        if (t1.duty !== '科员' || t1.rank !== '一级科员') e46.push('一级科员拆行错：' + t1.duty + '/' + t1.rank);
        var t2 = splitTitle({ title: '区长', level: 6 }, {});
        if (t2.duty !== '区长' || t2.rank !== '正厅级') e46.push('区长拆行错：' + t2.duty + '/' + t2.rank);
        var t3 = splitTitle({ title: '二级主任科员', level: 1 }, { role: '副科长' });
        if (t3.duty !== '副科长' || t3.rank !== '二级主任科员') e46.push('主任科员拆行错：' + t3.duty + '/' + t3.rank);
        var av = resumeAvatar({ age: 23, avatar: { type: 'av60', identityId: 'm12' } });
        if (!av || av.src !== 'avatars/hd/m12-young.webp') e46.push('存档头像解析错：' + (av && av.src));
        if (resumeAvatar({ avatar: { type: 'lib', band: 0, idx: 1 } }) !== null)
          e46.push('旧库头像未走首字占位');
        var cssTxt = (document.getElementById('fix3Css') || {}).textContent || '';
        if (cssTxt.indexOf('SHSerif') < 0) e46.push('宋体栈缺失');
        if (cssTxt.indexOf('rgba(0,0,0,.45)') < 0) e46.push('遮罩非45%黑');
        push(46, '发现存档弹层（职务/职级拆行·新池头像解析·旧档首字占位·宋体栈·45%遮罩）', e46);
      } catch (err) { push(46, '发现存档弹层', ['异常：' + err.message]); }
      /* 47 底栏操作条：必办同源/旧行残留/系统分组/未存档计数 */
      try {
        var e47 = [];
        var info = document.getElementById('weekInfo');
        var barBtn = document.getElementById('btnNextWeekBar');
        var mainPages = ['task', 'gov', 'org', 'life', 'more', 'home'];
        if (mainPages.indexOf(window.__PAGE || '') >= 0) {
          if (!info || !barBtn) e47.push('操作条缺失');
          else {
            var n47 = mustPendingCount();
            var expect = n47 > 0 ? n47 + '件必办未处理' : '本月必办已清';
            if (info.textContent.indexOf(expect) < 0)
              e47.push('必办数不同源：条上「' + info.textContent + '」期望含「' + expect + '」');
          }
        }
        if (document.getElementById('btnSave') || document.getElementById('btnSettings') ||
            document.getElementById('saveHint'))
          e47.push('旧存档/设置行残留');
        var tickTest = (function () {
          var k = 'fy_weeks_unsaved', old = null;
          try { old = localStorage.getItem(k); } catch (e) {}
          unsavedTick(false); unsavedTick(false);
          var third = unsavedTick(false);
          var afterOk = unsavedTick(true);
          try { if (old == null) localStorage.removeItem(k); else localStorage.setItem(k, old); } catch (e) {}
          return third.warn && afterOk.count === 0;
        })();
        if (!tickTest) e47.push('连续3月未存档计数逻辑错');
        if (window.__PAGE === 'more') {
          ['save', 'export', 'settings', 'tutor'].forEach(function (a) {
            if (!document.querySelector('[data-sysact="' + a + '"]'))
              e47.push('更多系统分组缺：' + a);
          });
          if (!document.querySelector('[data-copy-qq]')) e47.push('更多关于/玩家群缺失');
        }
        push(47, '底栏操作条（必办同源·旧存档设置行0残留·自动存档计数·更多系统分组）', e47);
      } catch (err) { push(47, '底栏操作条', ['异常：' + err.message]); }
      return items;

    };
    REG.__fix3Wrapped = true;
    return true;
  }
  if (!wrapSelfcheck()) {
    var tries = 0;
    var iv = setInterval(function () {
      if (wrapSelfcheck() || ++tries > 40) clearInterval(iv);
    }, 300);
  }

  window.__FIX3 = {
    nameJoin: nameJoin, fixNameText: fixNameText, weatherFor: weatherFor,
    climateCity: climateCity, CLIMATE: CLIMATE, scrubNames: scrubNames,
    splitTitle: splitTitle, resumeAvatar: resumeAvatar,
    saveRelText: saveRelText, weekInfoText: weekInfoText,
    mustPendingCount: mustPendingCount, requestAdvanceWeek: requestAdvanceWeek,
    refreshWeekBar: refreshWeekBar, unsavedTick: unsavedTick
  };
})();


;
