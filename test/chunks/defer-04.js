/* ============================================================
   仕途 · 统一人物底册（返工底座）
   省/市/县三级班子、部门负责人、内设科室负责人全部由
   seed + 地区路径 + 岗位键确定性生成，同一 personId 全站共用：
   组织架构 / 人物卡 / 直接领导 / 政府网站 / 排行榜 / 新闻 / 任免。
   唯一岗位（书记/政府正职/纪委书记等）全局一席，党委列与
   行政列/纪委列引用同一人，不再各页面随机造人。
   ============================================================ */
(function () {
  'use strict';
  const REG = {};
  window.REG = REG;

  const SUR = ['王','李','张','刘','陈','杨','黄','赵','吴','周','徐','孙','胡','朱','高','林','何','郭','马','罗','梁','宋','郑','谢','韩','唐','冯','于','董','萧','程','曹','袁','邓','许','傅','沈','曾','彭','吕','苏','卢','蒋','蔡','贾','丁','魏','薛','叶','阎','余','潘','杜','戴','夏','钟','汪','田','任','姜'];
  const GIV_M = ['建国','志强','文博','海峰','晓峰','立新','国强','振华','向东','卫东','俊杰','晓东','继伟','思远','浩然','明志','建华','永鹏','天佑','子明','春生','承志','文涛','凯鹏','伟旭','平鹏','远勇','睿涛','旭浩','斌宇','超','磊','明','强','军','峰','涛','鹏','亮','刚','勇','杰','波','斌','宇','浩','凯','翔','晨','阳','旭','东','南','西','北','山','海','江','河','林','森','石','岩','松','柏','青','云','天','宇','文','武','斌','哲','睿','智','聪','明','达','通','顺','昌','盛','兴','旺','发','达','宏','伟','壮','志','凌','云'];
  const GIV_F = ['晓燕','文丽','秀兰','桂英','雅琴','静怡','雨桐','欣怡','海燕','玉兰','春梅','慧敏','淑芬','丽华','秀英','玉梅','桂兰','凤英','秀珍','玉珍','桂珍','凤珍','秀云','玉云','桂云','凤云','秀霞','玉霞','桂霞','凤霞','秀琴','玉琴','桂琴','凤琴','秀芳','玉芳','桂芳','凤芳','秀梅','玉梅','桂梅','凤梅','秀菊','玉菊','桂菊','凤菊','秀兰','玉兰','桂兰','凤兰','敏','静','丽','娟','艳','芳','娜','敏','静','艳','雪','梅','兰','竹','菊','莲','荷','萍','蓉','薇','蕾','蕊','芬','芳','菲','萍','蓉','薇','蕾','蕊'];
  const SCHOOLS = ['北京大学','清华大学','中国人民大学','武汉大学','复旦大学','浙江大学','南京大学','中山大学','四川大学','吉林大学','山东大学','厦门大学','湖南大学','郑州大学','兰州大学','哈尔滨工业大学','西安交通大学','华中科技大学','省委党校','省行政学院'];
  const GROWTH = ['高校科研背景','组织人事经历','本地成长经历','改革试点经历','军转经历','工程技术背景','综合经历'];

  REG.hash = function (s) {
    let h = 2166136261;
    s = String(s);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  };
  REG.rng = function (key) {
    let s = REG.hash(key) || 1;
    return function () { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  };
  const pk = (r, a) => a[Math.floor(r() * a.length)];
  REG.levelName = function (n) {
    return ['科员','副科级','正科级','副处级','正处级','副厅级','正厅级','副部级','正部级','正部级','副国级','正国级','正国级'][Math.max(0, Math.min(12, n || 0))];
  };
  REG.playerLevelNum = function (lv) { return [0,1,2,3,4,5,6,7,8,8,9,10,10][Math.max(0, Math.min(12, lv || 0))]; };

  /* ---------- 地区称呼 ---------- */
  function areaInfo(scope, area) {
    area = String(area || '');
    let c, party, gov, head, exec, dep, npc, cppcc, cdi, court, proc, union, youth, women, fic;
    if (/自治区$/.test(area) && scope === 'province') {
      c = '自治区'; party = '自治区党委'; gov = '自治区人民政府'; head = '主席';
      npc = '自治区人大常委会'; cppcc = '自治区政协'; cdi = '自治区纪委';
      court = '自治区高级人民法院'; proc = '自治区人民检察院';
      union = '自治区总工会'; youth = '团自治区委'; women = '自治区妇联'; fic = '自治区工商联';
    } else if (/自治州$|州$/.test(area) && scope === 'city') {
      c = '州'; party = '州委'; gov = '州人民政府'; head = '州长';
      npc = '州人大常委会'; cppcc = '州政协'; cdi = '州纪委';
      court = '州中级人民法院'; proc = '州人民检察院';
      union = '州总工会'; youth = '团州委'; women = '州妇联'; fic = '州工商联';
    } else if (/盟$/.test(area) && scope === 'city') {
      c = '盟'; party = '盟委'; gov = '盟行政公署'; head = '盟长';
      npc = '盟人大工委'; cppcc = '盟政协工委'; cdi = '盟纪委';
      court = '盟中级人民法院'; proc = '盟检察分院';
      union = '盟工会'; youth = '团盟委'; women = '盟妇联'; fic = '盟工商联';
    } else if (/地区$/.test(area) && scope === 'city') {
      c = '地区'; party = '地委'; gov = '地区行政公署'; head = '行署专员'; exec = '常务副专员'; dep = '副专员';
      npc = '地区人大工委'; cppcc = '地区政协工委'; cdi = '地纪委';
      court = '地区中级人民法院'; proc = '地区检察分院';
      union = '地区工会'; youth = '团地委'; women = '地区妇联'; fic = '地区工商联';
    } else if (window.DIVADAPT && (DIVADAPT.resolve(area, scope) || {}).type === '兵团师市') {
      c = '市'; party = '市党委'; gov = '市人民政府'; head = '市长（师长）';
      exec = '常务副市长'; dep = '副市长';
      npc = '市人大常委会'; cppcc = '市政协'; cdi = '市纪委';
      court = '市中级人民法院'; proc = '市人民检察院';
      union = '市总工会'; youth = '团市委'; women = '市妇联'; fic = '市工商联';
    } else {
      c = window.ADM ? window.ADM.char(area) : (scope === 'province' ? '省' : scope === 'city' ? '市' : '县');
      if (scope === 'province' && /市$/.test(area)) c = '市'; /* 直辖市 */
      /* CENTRALFIX scope称呼收口 */
      if (scope === 'province' && !/^(省|市|自治区)$/.test(c)) c = /市$/.test(area) ? '市' : '省';
      if (scope === 'city' && !/^(市|州|盟|地区)$/.test(c)) c = '市';
      if (scope === 'district' && /^(省|自治区)$/.test(c)) c = /区$/.test(area) ? '区' : '县';
      party = c + '委'; gov = c + '人民政府';
      head = c === '省' ? '省长' : c + '长';
      npc = c + '人大常委会'; cppcc = c + '政协'; cdi = c + '纪委';
      court = scope === 'province' ? c + '高级人民法院' : scope === 'city' ? c + '中级人民法院' : c + '人民法院';
      proc = c + '人民检察院';
      union = c + '总工会'; youth = '团' + c + '委'; women = c + '妇联'; fic = c + '工商联';
    }
    exec = exec || ('常务副' + head); dep = dep || ('副' + head);
    const short = area.replace(/(特别行政区|自治区|自治州|自治县|自治旗|省|市|县|区|旗|州|盟|地区)$/, '')
      .replace(/(蒙古族|回族|维吾尔|壮族|藏族|朝鲜族|土家族|苗族|彝族|哈尼族|傣族|黎族|傈僳族|佤族|畲族|高山族|拉祜族|水族|东乡族|纳西族|景颇族|柯尔克孜|土族|达斡尔族|仫佬族|羌族|布朗族|撒拉族|毛南族|仡佬族|锡伯族|阿昌族|普米族|塔吉克|怒族|乌孜别克|俄罗斯|鄂温克|德昂|保安|裕固|京族|塔塔尔|独龙|鄂伦春|赫哲|门巴|珞巴|基诺)/g, '');
    return { scope, area, c, party, gov, head, exec, dep, npc, cppcc, cdi, court, proc, union, youth, women, fic,
      short,
      partyOrg: short + party, govOrg: area + '人民政府', npcOrg: short + npc,
      cppccOrg: short + cppcc, cdiOrg: short + cdi + '监委',
      courtOrg: short + court, procOrg: short + proc, unionOrg: short + union };
  }
  REG.areaInfo = areaInfo;

  /* ---------- 班子岗位定义（唯一岗位一席） ---------- */
  function postDefs(scope, area, prov, city, county) {
    const A = areaInfo(scope, area);
    const _codes = window.DIVADAPT ? DIVADAPT.posCodes({ province: prov, city: city, county: county }) : {};
    const _code = scope === 'province' ? _codes.provinceCode : scope === 'city' ? _codes.cityCode : _codes.countyCode;
    const _cadre = _code && window.DIVISION && DIVISION.get(_code) ? DIVISION.get(_code).cadreLevel : null;
    const _lvMap = { '正部级': 8, '副部级': 7, '正厅级': 6, '副厅级': 5, '正处级': 4, '副处级': 3, '正科级': 2, '副科级': 1 };
    const L = _cadre && _lvMap[_cadre] != null ? _lvMap[_cadre] : scope === 'province' ? 8 : scope === 'city' ? 6 : 4;
    const policeHead = scope === 'province' ? '省公安厅厅长' : A.c + '公安局局长';
    const legalPoliceDefs = REG.hash(scope + '|' + area + '|legalpolice') % 3 === 0;
    const D = [
      /* key, col, title, levelNum, duty, org, majorPool */
      ['sec', 'party', A.party + '书记', L, '主持' + A.party + '全面工作', A.partyOrg, ['公共管理','法律','政治学','经济学']],
      ['govHead', 'party', A.party + '副书记、' + A.head, L, '主持' + A.gov + '全面工作，分管审计工作', A.govOrg, ['经济学','公共管理','财政金融','工程技术']],
      ['depSec', 'party', A.party + '副书记（专职）', L - 1, '协助书记抓党的建设，分管组织、宣传、统战、政法、群团工作', A.partyOrg, ['公共管理','法律','中文']],
      ['exec', 'party', A.party + '常委、' + A.gov + A.exec, L - 1, '协助' + A.head + '主持政府日常工作，分管发展改革、财政、应急管理、统计、机关事务', A.govOrg, ['经济学','财政金融','公共管理']],
      ['cdiSec', 'party', A.party + '常委、' + A.cdi + '书记', L - 1, '主持' + A.cdi + '监委全面工作，负责纪检监察、巡察工作', A.cdiOrg, ['法律','公共管理','中文']],
      ['orgMin', 'party', A.party + '常委、' + A.party + '组织部部长', L - 1, '主持' + A.party + '组织部全面工作，负责干部、组织、人才、公务员管理', A.partyOrg + '组织部', ['公共管理','法律','中文']],
      ['propMin', 'party', A.party + '常委、' + A.party + '宣传部部长', L - 1, '主持' + A.party + '宣传部全面工作，负责意识形态、新闻宣传、精神文明建设', A.partyOrg + '宣传部', ['中文','新闻传播','公共管理']],
      ['unitedMin', 'party', A.party + '常委、' + A.party + '统战部部长', L - 1, '主持' + A.party + '统战部全面工作，负责统一战线、民族宗教工作，联系工商联', A.partyOrg + '统一战线工作部', ['公共管理','中文','法律']],
      ['legalSec', 'party', A.party + '常委、' + A.party + '政法委书记', L - 1, '主持' + A.party + '政法委全面工作，负责政法工作统筹协调、平安建设、维护稳定', A.partyOrg + '政法委员会', ['法律','公共管理']],
      ['partyOffice', 'party', scope === 'district' ? A.party + '常委、' + A.party + '办公室主任' : A.party + '常委、' + A.party + '秘书长', L - 1,
        '主持' + A.party + '办公室全面工作，负责文秘、机要、保密、督查、机关运转', A.partyOrg + '办公室', ['中文','公共管理','秘书学']],
      ['depGov1', 'party', A.party + '常委、' + A.gov + A.dep, L - 1, '分管工业和信息化、商务、市场监督管理、招商引资工作', A.govOrg, ['经济学','工程技术','公共管理']],
      ['govHead', 'gov', A.head, L, '主持' + A.gov + '全面工作，分管审计工作', A.govOrg, []],
      ['exec', 'gov', A.gov + A.exec, L - 1, '协助' + A.head + '主持政府日常工作，分管发展改革、财政、应急管理、统计、机关事务', A.govOrg, []],
      ['depGov1', 'gov', A.gov + A.dep, L - 1, '分管工业和信息化、商务、市场监督管理、招商引资工作', A.govOrg, ['经济学','工程技术','公共管理']],
      ['depGov2', 'gov', A.gov + A.dep, L - 1, '分管教育、卫生健康、文化和旅游、民政、人力资源和社会保障、医疗保障工作', A.govOrg, ['教育','医学','公共管理']],
      ['depGov3', 'gov', A.gov + A.dep, L - 1, '分管自然资源、住房城乡建设、交通运输、生态环境、农业农村、水利工作', A.govOrg, ['工程技术','农林','公共管理']],
      ['depGov4', 'gov', legalPoliceDefs ? A.gov + A.dep : A.gov + A.dep + '兼' + policeHead, L - 1,
        legalPoliceDefs ? '分管公安、司法、信访、退役军人事务工作（公安机关主要负责人由政法委书记兼任）'
          : '分管公安、司法、信访、退役军人事务工作，主持' + policeHead.replace(/厅长$|局长$/, '') + '全面工作',
        A.govOrg, ['公安学','法律','公共管理']],
      ['govSecGen', scope === 'district' ? 'govOffice' : 'gov', scope === 'district' ? A.c + '政府办公室主任' : A.c + '政府秘书长' /* B37 区政府办主任不入班子席 */, scope === 'province' ? 7 : L - 2,
        '主持' + A.gov + '办公室全面工作，负责政务协调、文秘、督查、政务公开', A.govOrg + '办公室', ['中文','公共管理']],
      ['npcChair', 'npc', A.npc + '主任', L, '主持' + A.npc + '全面工作', A.npcOrg, ['法律','公共管理','经济学']],
      ['npcVice1', 'npc', A.npc + '副主任', L - 1, '分管人大财政经济、预算审查相关工作委员会工作', A.npcOrg, ['经济学','财政金融']],
      ['npcVice2', 'npc', A.npc + '副主任', L - 1, '分管人大教育科学文化卫生、代表工作相关工作委员会工作', A.npcOrg, ['教育','公共管理']],
      ['npcVice3', 'npc', A.npc + '副主任', L - 1, '分管人大监察司法、法制相关工作委员会工作', A.npcOrg, ['法律']],
      ['npcSecGen', 'npc', A.npc + '秘书长', L - 2, '主持' + A.npc + '办公室工作，负责机关运转与会务保障', A.npcOrg + '办公室', ['中文','公共管理']],
      ['cppccChair', 'cppcc', A.cppcc + '主席', L, '主持' + A.cppcc + '全面工作', A.cppccOrg, ['公共管理','经济学','中文']],
      ['cppccVice1', 'cppcc', A.cppcc + '副主席', L - 1, '分管政协经济、农业农村相关专门委员会工作', A.cppccOrg, ['经济学','农林']],
      ['cppccVice2', 'cppcc', A.cppcc + '副主席', L - 1, '分管政协教科文卫体、文史学习相关专门委员会工作', A.cppccOrg, ['教育','医学','中文']],
      ['cppccVice3', 'cppcc', A.cppcc + '副主席', L - 1, '分管政协提案、社会法制相关专门委员会工作', A.cppccOrg, ['法律','公共管理']],
      ['cppccSecGen', 'cppcc', A.cppcc + '秘书长', L - 2, '主持' + A.cppcc + '办公室工作，负责机关运转与委员联络', A.cppccOrg + '办公室', ['中文','公共管理']],
      ['cdiSec', 'cdi', A.cdi + '书记、' + A.c + '监委主任', L - 1, '主持' + A.cdi + '监委全面工作，负责纪检监察、巡察工作', A.cdiOrg, []],
      ['cdiVice1', 'cdi', A.cdi + '副书记、' + A.c + '监委副主任', L - 2, '协助纪委书记分管监督检查、巡察相关工作', A.cdiOrg, ['法律','公共管理']],
      ['cdiVice2', 'cdi', A.cdi + '副书记、' + A.c + '监委副主任', L - 2, '协助纪委书记分管审查调查、案件审理相关工作', A.cdiOrg, ['法律','审计']],
      ['cdiMember1', 'cdi', A.cdi + '常委、' + A.c + '监委委员', L - 3, '分管党风政风监督、信访举报相关工作', A.cdiOrg, ['法律','中文']],
      ['cdiMember2', 'cdi', A.cdi + '常委、' + A.c + '监委委员', L - 3, '分管案件监督管理、纪检监察干部监督相关工作', A.cdiOrg, ['法律','公共管理']],
      ['courtPres', 'court', A.court + '院长', L - 1, '主持' + A.court + '全面工作', A.courtOrg, ['法律']],
      ['procChief', 'court', A.proc + '检察长', L - 1, '主持' + A.proc + '全面工作', A.procOrg, ['法律']],
      ['courtVice', 'court', A.court + '副院长', L - 2, '分管审判业务、执行相关工作', A.courtOrg, ['法律']],
      ['procVice', 'court', A.proc + '副检察长', L - 2, '分管刑事检察、公益诉讼相关工作', A.procOrg, ['法律']],
      ['unionChair', 'union', A.union + '主席', L - 2, '主持' + A.union + '全面工作，负责职工权益维护、劳动关系协调', A.unionOrg, ['公共管理','法律']],
      ['youthSec', 'union', A.youth + '书记', L - 2, '主持' + A.youth + '全面工作，负责共青团、青年工作', A.short + A.youth, ['公共管理','中文','教育']],
      ['womenChair', 'union', A.women + '主席', L - 2, '主持' + A.women + '全面工作，负责妇女儿童权益维护、家庭建设', A.short + A.women, ['公共管理','教育','中文']],
      ['ficChair', 'union', A.fic + '主席', L - 2, '主持' + A.fic + '全面工作，负责民营经济人士团结服务、商会建设', A.short + A.fic, ['经济学','公共管理']],
    ];
    return { A, L, defs: D };
  }
  REG.postDefs = postDefs;

  const FEMALE_POSTS = { depGov2: 1, propMin: 1, npcVice2: 1, cppccVice2: 1, womenChair: 1 };
  function makePerson(g, scope, path, area, def, usedNames) {
    const key = (g.seed || 0) + '|' + path + '|' + def[0];
    const personId = 'p' + REG.hash(key).toString(36);
    let name = '', sex = '男', r = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      r = REG.rng(key + '|' + attempt);
      sex = FEMALE_POSTS[def[0]] ? '女' : (r() < 0.22 ? '女' : '男');
      name = pk(r, SUR) + pk(r, sex === '女' ? GIV_F : GIV_M);
      if (!usedNames.has(name)) break;
    }
    usedNames.add(name);
    const lvNum = def[3];
    const ageBase = { 8: [56, 62], 7: [52, 58], 6: [50, 57], 5: [47, 54], 4: [44, 51], 3: [40, 48], 2: [36, 45], 1: [32, 42], 0: [24, 35] }[lvNum] || [40, 55];
    const age = ageBase[0] + Math.floor(r() * (ageBase[1] - ageBase[0] + 1));
    const edu = lvNum >= 6 ? pk(r, ['硕士','硕士','博士','本科']) : lvNum >= 4 ? pk(r, ['本科','本科','硕士','博士']) : pk(r, ['本科','本科','本科','硕士']);
    const majors = (def[6] && def[6].length) ? def[6] : ['公共管理','法律','经济学','中文'];
    return {
      personId, postKey: def[0], name, sex, age, edu,
      major: pk(r, majors), growth: pk(r, GROWTH),
      title: def[2], level: REG.levelName(lvNum), lv: lvNum, levelNum: lvNum,
      duty: def[4], supervise: def[4], org: def[5],
      scope, area, path, faction: pk(r, GROWTH),
    };
  }

  /* ---------- 正式兼任模型（玩家 NPC 同规则，只来自规则表） ---------- */
  function concRecord(title, org, area, organ, preside, why) {
    var _h = REG.hash(String(area) + '|' + String(title)); /* B42 兼任任职时间确定性 */
    var _start = (2021 + (_h % 3)) + '年' + (1 + (_h % 12)) + '月';
    return { title, org, area, start: _start, end: '', organ, preside: !!preside, why: why || '' };
  }
  /* 兼任矩阵口径: 省级书记默认兼人大常委会主任; 地级市多数兼(seed约3/4),
     少数专职人大主任并写明; 县级通常不兼,专职正处人大主任,不一刀切。
     统战部长兼政协副主席为常见安排(seed约3/4,席位同人)。 */
  function secNpcMode(scope, area) {
    if (scope === 'province') return 'concurrent';
    if (scope === 'district') return 'dedicated';
    return REG.hash('secnpc|city|' + area) % 4 !== 0 ? 'concurrent' : 'dedicated';
  }
  function unitedCppcc(scope, area) {
    return REG.hash('unitedcppcc|' + scope + '|' + area) % 4 !== 0;
  }
  REG.secNpcMode = secNpcMode;
  REG.unitedCppcc = unitedCppcc;
  function attachPosts(person, def, A, scope, area) {
    const key = def[0], c = A.c;
    const organParty = A.party;
    const organNpc = /工委$/.test(A.npc) ? A.npc : A.npc + '常委会';
    let main = def[2], conc = [];
    /* FIX3I 兼任全量派生：常委为班子主职、部门/政府职务为兼任独立数组，
       不再把复合职务全塞职务行（旧版 conc=常委被标题含常委去重过滤，兼任行消失）。
       职务行=中央状态+主职全称，兼任行=兼任{全称}；人物卡/含权量/政府网站同读此数组。 */
    const govShort = A.c === '盟' ? '盟行政公署' : A.c === '地区' ? '地区行政公署' : A.c + '政府';
    const supTitle = A.c + '监察委员会主任';
    const legalPolice = REG.hash(scope + '|' + area + '|legalpolice') % 3 === 0;
    const seedPick = (tag, mod) => REG.hash(scope + '|' + area + '|' + tag) % mod === 0;
    if (key === 'sec') {
      main = A.party + '书记';
      conc = [];
      if (secNpcMode(scope, area) === 'concurrent') {
        conc.push(concRecord(A.npc + '主任', A.npcOrg, area, A.c + '人民代表大会', true,
          '党委书记兼任人大常委会主任（同一人双职务；新任书记先任党委书记，经下一次人民代表大会选举后兼任主任，选举前由人大常委会副主任主持工作）'));
        conc.push(concRecord(A.npc + '党组书记', A.npcOrg, area, organParty, true,
          '人大常委会主任兼任人大常委会党组书记'));
      }
      if (scope === 'city') conc.push(concRecord(A.short + '军分区党委第一书记', A.short + '军分区', area, '上级党委', false, '市委书记兼任军分区党委第一书记（党管武装）'));
      else if (scope === 'district') conc.push(concRecord(area + '人民武装部党委第一书记', area + '人民武装部', area, '上级党委', false, '区县党委书记兼任人武部党委第一书记（党管武装）'));
    } else if (key === 'govHead') {
      main = A.party + '副书记、' + A.head;
      conc = [concRecord(govShort + '党组书记', A.govOrg, area, organParty, true, '政府正职兼任政府党组书记（班子设置）')];
    } else if (key === 'depSec') {
      main = A.party + '副书记（专职）';
      conc = [concRecord(A.party + '党校校长', A.partyOrg + '党校', area, organParty, true, '专职副书记兼任同级党委党校校长（常见班子分工）')];
    } else if (key === 'exec') {
      main = A.party + '常委';
      conc = [concRecord(govShort + A.exec, A.govOrg, area, organNpc, false, '常委兼任政府常务副职，主持政府日常工作'),
              concRecord(govShort + '党组副书记', A.govOrg, area, organParty, false, '常务副职兼任政府党组副书记')];
    } else if (key === 'depGov1') {
      main = A.party + '常委';
      conc = [concRecord(govShort + A.dep, A.govOrg, area, organNpc, false, '常委兼任政府副职，分管工业商务等工作'),
              concRecord(govShort + '党组成员', A.govOrg, area, organParty, false, '政府副职为政府党组成员')];
    } else if (key === 'cdiSec') {
      main = A.party + '常委';
      conc = [concRecord(A.cdi + '书记', A.cdiOrg, area, organParty, true, '常委兼任纪委书记，主持纪委监委全面工作'),
              concRecord(supTitle, A.cdiOrg, area, organNpc, true, '纪委监委合署办公，纪委书记兼任监察委员会主任（机构设置）')];
    } else if (['orgMin','propMin','unitedMin','legalSec','partyOffice'].includes(key)) {
      const deptTitle = def[2].replace(/^[^、]*常委、/, '');
      main = A.party + '常委';
      conc = [concRecord(deptTitle, def[5], area, organParty, true, '党委常委兼任党委工作部门主要负责人')];
      if (key === 'legalSec' && legalPolice) {
        const polOrg = scope === 'province' ? '省公安厅' : A.c + '公安局';
        const polHead = scope === 'province' ? '省公安厅厅长' : A.c + '公安局局长';
        conc.push(concRecord(polHead, polOrg, area, organNpc, true,
          '政法委书记兼任公安机关主要负责人（部分地区安排；此时政府副职只分管公安、不再兼任公安厅长/局长，两职互斥不重复配备）'));
        conc.push(concRecord(polOrg + '党委书记', polOrg, area, organParty, true,
          '政法委书记兼任公安机关党委书记'));
      }
      if (key === 'propMin') conc.push(concRecord(A.c + '文明办主任', A.partyOrg + '宣传部', area, organParty, true,
        '宣传部部长兼任文明办主任（精神文明建设办公室与宣传部合署/加挂，常见班子分工）'));
      if (key === 'unitedMin') {
        if (unitedCppcc(scope, area)) conc.push(concRecord(A.cppcc + '副主席', A.cppccOrg, area,
          A.c + '政协常委会（协商）', false, '统战部部长兼任政协副主席（常见安排，政协副主席席位与统战部部长同一人）'));
        conc.push(concRecord(A.fic + '党组书记', A.short + A.fic, area, organParty, false, '统战部部长兼任工商联党组书记（常见安排）'));
      }
    } else if (key === 'depGov2' || key === 'depGov3') {
      main = govShort + A.dep;
      conc = [concRecord(govShort + '党组成员', A.govOrg, area, organParty, false, '政府副职为政府党组成员')];
    } else if (key === 'depGov4') {
      main = govShort + A.dep;
      const pol = scope === 'province' ? '省公安厅厅长' : A.c + '公安局局长';
      const polOrg = scope === 'province' ? '省公安厅' : A.c + '公安局';
      if (legalPolice) {
        conc = [concRecord(govShort + '党组成员', A.govOrg, area, organParty, false,
          '政府副职分管公安、司法工作并为政府党组成员（公安机关主要负责人由政法委书记兼任，本职不再兼任厅长/局长）')];
      } else {
        conc = [concRecord(pol, polOrg, area, organNpc, true, '政府副职分管公安并兼任公安机关主要负责人（特殊工作安排）')];
        conc.push(concRecord(polOrg.replace(/^(省|市|县|区)/, '') + '党委书记', polOrg, area, organParty, true, '公安机关主要负责人兼任党委书记'));
      }
    } else if (key === 'govSecGen') {
      main = def[2];
      conc = scope === 'district'
        ? [concRecord(govShort + '党组成员', A.govOrg, area, organParty, false, '政府办公室主任为政府党组成员（种子安排）')]
        : [concRecord(A.gov + '办公厅主任', A.govOrg + '办公厅', area, organParty, true, '政府秘书长兼任政府办公厅主任（机构设置）'),
           concRecord(govShort + '党组成员', A.govOrg, area, organParty, false, '政府秘书长为政府党组成员')];
      if (scope === 'district' && !seedPick('govsecgen', 2)) conc = [];
    } else if (key === 'npcChair') {
      main = A.npc + '主任';
      const dedicated = secNpcMode(scope, area) === 'dedicated';
      person.npcArrangement = dedicated ? '专职配备' : '由党委书记兼任'; /* B38 删开发注释式分工说明 */
      conc = [concRecord(A.npc + '党组书记', A.npcOrg, area, organParty, true,
        '人大常委会主任兼任人大常委会党组书记' + (dedicated ? '；' + person.npcArrangement : ''))];
    } else if (['npcVice1','npcVice2','npcVice3'].includes(key)) {
      main = A.npc + '副主任';
      const comm = { npcVice1: '财政经济委员会主任', npcVice2: '教育科学文化卫生委员会主任', npcVice3: '监察司法委员会主任' }[key];
      conc = seedPick(key + 'comm', 2)
        ? [concRecord(A.npc + comm, A.npcOrg, area, organNpc, true, '人大常委会副主任兼任专门委员会主任（种子轮换）')] : [];
    } else if (key === 'npcSecGen') {
      main = A.npc + '秘书长';
      conc = [concRecord(A.npc + '办公厅主任', A.npcOrg + '办公厅', area, organParty, true, '人大常委会秘书长兼任办公厅主任')];
    } else if (key === 'cppccChair') {
      main = A.cppcc + '主席';
      conc = [concRecord(A.cppcc + '党组书记', A.cppccOrg, area, organParty, true, '政协主席兼任政协党组书记')];
    } else if (['cppccVice1','cppccVice2','cppccVice3'].includes(key)) {
      main = A.cppcc + '副主席';
      const comm = { cppccVice1: '经济委员会主任', cppccVice2: '教科文卫体委员会主任', cppccVice3: '提案委员会主任' }[key];
      conc = seedPick(key + 'comm', 2)
        ? [concRecord(A.cppcc + comm, A.cppccOrg, area, organParty, true, '政协副主席兼任专门委员会主任（种子轮换）')] : [];
    } else if (key === 'cppccSecGen') {
      main = A.cppcc + '秘书长';
      conc = [concRecord(A.cppcc + '办公厅主任', A.cppccOrg + '办公厅', area, organParty, true, '政协秘书长兼任办公厅主任')];
    } else if (key === 'cdiVice1' || key === 'cdiVice2') {
      main = A.cdi + '副书记';
      conc = [concRecord(A.c + '监察委员会副主任', A.cdiOrg, area, organNpc, false, '纪委副书记兼任监察委员会副主任（合署办公）')];
    } else if (key === 'cdiMember1' || key === 'cdiMember2') {
      main = A.cdi + '常委';
      conc = [concRecord(A.c + '监察委员会委员', A.cdiOrg, area, organNpc, false, '纪委常委兼任监察委员会委员（合署办公）')];
    } else if (key === 'courtPres') {
      main = A.court + '院长';
      conc = [concRecord(A.court + '党组书记', A.courtOrg, area, organParty, true, '法院院长兼任法院党组书记')];
    } else if (key === 'procChief') {
      main = A.proc + '检察长';
      conc = [concRecord(A.proc + '党组书记', A.procOrg, area, organParty, true, '检察长兼任检察院党组书记')];
    } else if (key === 'courtVice') {
      main = A.court + '副院长';
      conc = seedPick('courtvice', 2) ? [concRecord(A.court + '党组成员', A.courtOrg, area, organParty, false, '副院长为法院党组成员（种子安排）')] : [];
    } else if (key === 'procVice') {
      main = A.proc + '副检察长';
      conc = seedPick('procvice', 2) ? [concRecord(A.proc + '党组成员', A.procOrg, area, organParty, false, '副检察长为检察院党组成员（种子安排）')] : [];
    } else if (key === 'unionChair') {
      main = A.union + '主席';
      conc = [concRecord(A.union + '党组书记', A.unionOrg, area, organParty, true, '总工会主席兼任总工会党组书记')];
    } else if (key === 'youthSec') {
      main = A.youth + '书记';
      conc = [concRecord(A.youth + '党组书记', A.short + A.youth, area, organParty, true, '团委书记兼任团委党组书记')];
    } else if (key === 'womenChair') {
      main = A.women + '主席';
      conc = [concRecord(A.women + '党组书记', A.short + A.women, area, organParty, true, '妇联主席兼任妇联党组书记')];
    } else if (key === 'ficChair') {
      main = A.fic + '主席';
      conc = true ? [] : /* 工商联党组书记由统战部部长兼任，主席不再重复兼 */
        [concRecord(A.fic + '党组书记', A.short + A.fic, area, organParty, true, '工商联主席兼任工商联党组书记（未由统战部部长兼任时）')];
    }
    /* FIX3G 中央状态独立字段（不塞职务字符串）：省级正职中央委员；
       副部级常委/副职以中央候补委员为主、个别中央委员由 personId 种子决定；
       市县级无。省委书记默认兼任省军区党委第一书记（直辖市为卫戍区/警备区）。 */
    person.centralStatus = '';
    if (scope === 'province') {
      if (key === 'sec' || key === 'govHead') person.centralStatus = '中央委员';
      else if (key === 'depSec') person.centralStatus = '中央候补委员'; /* B33 仅少数:书记/政府正职中委,专职副书记候补,其余不挂 */
      if (key === 'sec') {
        var _mil = { '北京市': '北京卫戍区党委第一书记', '天津市': '天津警备区党委第一书记',
          '上海市': '上海警备区党委第一书记', '重庆市': '重庆警备区党委第一书记' }[area]
          || (A.short + (/自治区$/.test(area) ? '军区党委第一书记' : '省军区党委第一书记'));
        conc.push(concRecord(_mil, _mil.replace(/党委第一书记$/, ''), area, '上级党委', false,
          '省委书记兼任省军区党委第一书记（党管武装）'));
      }
    }
    person.mainPost = { title: main, org: def[5], area, start: '现任', end: '',
      organ: key === 'sec' ? '上级党委' : ['govHead','depGov1','depGov2','depGov3','depGov4','exec'].includes(key) ? organNpc : organParty,
      preside: !/副|常委/.test(main) };
    person.concurrentPosts = conc;
    person.rankTitle = person.level;
    person.personalLevel = person.level;
    person.area = area;
    person.scope = scope;
    return person;
  }
  REG.attachPosts = attachPosts;

  /* 玩家是否正占某个班子席位 */
  function playerPostKey(g, scope, area) {
    const p = g.player || {}, pos = p.position || {};
    const title = String(pos.title || p.title || '');
    const lvNum = REG.playerLevelNum(p.level || 0);
    const L = window.__fix2 ? __fix2.cadreL(scope, pos.province, pos.city, pos.county)
      : scope === 'province' ? 8 : scope === 'city' ? 6 : 4;
    const inArea = scope === 'province' ? pos.province === area
      : scope === 'city' ? pos.city === area : pos.county === area;
    if (!inArea) return null;
    const A = areaInfo(scope, area);
    if (lvNum === L && title.indexOf(A.party + '书记') >= 0) return 'sec';
    if (lvNum === L && (title === A.head || title.indexOf(A.gov + A.head) >= 0 || title.indexOf('人民政府' + A.head) >= 0)) return 'govHead';
    if (lvNum === L && title.indexOf('人大常委会主任') >= 0) return 'npcChair';
    if (lvNum === L && title.indexOf('政协主席') >= 0) return 'cppccChair';
    if (lvNum === L - 1 && title.indexOf('纪委书记') >= 0) return 'cdiSec';
    if (lvNum === L - 1 && title.indexOf('组织部部长') >= 0) return 'orgMin';
    if (lvNum === L - 1 && title.indexOf(A.exec) >= 0) return 'exec';
    if (lvNum === L - 1 && /副书记/.test(title) && title.indexOf(A.head) < 0) return 'depSec';
    /* 政府副职玩家必须入班子/政府网站: 常委副职depGov1, 普通副职depGov2 */
    if (lvNum === L - 1 && /副省长|副市长|副区长|副县长|副州长|副盟长|副旗长/.test(title)
        && title.indexOf('常务') < 0)
      return /常委/.test(title) ? 'depGov1' : 'depGov2';
    if (lvNum === L - 1 && /人大常委会副主任/.test(title)) return 'npcVice1';
    if (lvNum === L - 1 && /政协副主席/.test(title)) return 'cppccVice1';
    return null;
  }

  /* ---------- 三级班子（唯一底册） ---------- */
  REG.team = function (g, scope, prov, city, county) {
    if (scope === 'county') scope = 'district';
    const pos = (g.player && g.player.position) || {};
    prov = prov || pos.province || ''; city = city || pos.city || ''; county = county || pos.county || '';
    /* CENTRALFIX 区划自愈: 中央任职/验收直达后名称被清或错位, 按code链爬回真实省市县,
       绝不让province scope配区县名(区委常委副部级/中央候补拼区常委根源) */
    try {
      var _D = window.DIVISION;
      var _chain = function (code) { return (_D && code && _D.get(code)) ? _D.chain(code) : null; };
      var _ch = _chain(pos.countyCode) || _chain(pos.cityCode) || _chain(pos.provinceCode);
      if (_ch && _ch.length) {
        if (!prov || (_D.resolve ? false : false)) prov = _ch[0].name;
        if (_ch[0] && /区$|县$|旗$/.test(prov) && _ch[0].level === 1) prov = _ch[0].name;
        if (!city && _ch[1]) city = _ch[1].name;
        if (!county && _ch[2]) county = _ch[2].name;
        if (!city) city = prov;
        if (!county) county = city;
      }
      if (!prov) { prov = '北京市'; city = city || '北京市'; county = county || '东城区'; }
      if (!city) city = prov;
      if (!county) county = city;
    } catch (e) {}
    const area = scope === 'province' ? prov : scope === 'city' ? city : county;
    const path = scope === 'province' ? prov : scope === 'city' ? prov + '|' + city
      : (city && county === city) ? prov + '|' + city : prov + '|' + city + '|' + county;
    const _vacFp = (g.vac && g.vac.posts) ? Object.values(g.vac.posts)
      .filter(x => x.scope === scope && x.path === path)
      .map(x => x.key + ':' + x.status + ':' + (x.holderId || '') + ':' + (x.hostId || '')).join(';') : '';
    const cacheKey = 'reg|' + (g.seed || 0) + '|' + scope + '|' + path + '|' + ((g.player && g.player.level) || 0) + '|' + (pos.title || '') + '|' + (pos.org || '') + '|' + ((g.player && g.player.concurrent) || []).map(c => c.title || '').join('/') + '|' + _vacFp;
    g.__regCache = g.__regCache || {};
    if (g.__regCache[cacheKey]) return g.__regCache[cacheKey];

    const { A, defs } = postDefs(scope, area, prov, city, county);
    const byKey = {};
    const usedNames = new Set();
    if (g.player && g.player.name) usedNames.add(g.player.name);
    /* 先按岗位键造人（同一岗位只造一次），再组列引用；主职+兼任同一 personId */
    defs.forEach(def => {
      if (!byKey[def[0]]) byKey[def[0]] = attachPosts(makePerson(g, scope, path, area, def, usedNames), def, A, scope, area);
    });
    /* 高配兼任：部分县委书记兼市人大常委会副主任（同一人出现在市人大列） */
    if (scope === 'city' && county) {
      const dTeam0 = REG.team(g, 'district', prov, city, county);
      const sec0 = dTeam0.byKey.sec;
      const playerHigh = sec0 && sec0.isPlayer && ((g.player && g.player.concurrent) || [])
        .some(c => /人大常委会副主任/.test(c.title || ''));
      if (playerHigh) {
        const npcA0 = areaInfo('city', city);
        byKey.npcVice3 = Object.assign({}, sec0, {
          postKey: 'npcVice3', title: npcA0.npc + '副主任', org: npcA0.npcOrg,
          level: '副厅级（高配）', personalLevel: '副厅级（高配）', levelNum: 5, lv: 5,
          mainPost: { title: (g.player.position || {}).title || sec0.title, org: (g.player.position || {}).org || sec0.org,
            area: county, start: '现任', end: '', organ: '市委', preside: true },
          concurrentPosts: (g.player.concurrent || []).slice(),
          duty: '分管人大监察司法、法制相关工作委员会工作（兼任）',
          supervise: '分管人大监察司法、法制相关工作委员会工作（兼任）',
        });
      }
    }
    if (scope === 'city' && county && REG.hash((g.seed || 0) + '|high|' + prov + '|' + city + '|' + county) % 3 === 0) {
      const dTeam = REG.team(g, 'district', prov, city, county);
      const sec = dTeam.byKey.sec;
      if (sec && !sec.isPlayer && sec.levelNum === 4) {
        const npcA = areaInfo('city', city);
        byKey.npcVice3 = Object.assign({}, sec, {
          postKey: 'npcVice3', title: npcA.npc + '副主任', org: npcA.npcOrg,
          level: '副厅级（高配）', personalLevel: '副厅级（高配）', levelNum: 5, lv: 5,
          mainPost: { title: sec.mainPost ? sec.mainPost.title : sec.title, org: sec.org, area: county,
            start: '现任', end: '', organ: '市委', preside: true },
          concurrentPosts: [concRecord(npcA.npc + '副主任', npcA.npcOrg, city, '市人民代表大会', false,
            '区县党委书记高配兼任市人大常委会副主任，个人级别副厅级高配，主职仍为区县党委书记')],
          duty: '分管人大监察司法、法制相关工作委员会工作（兼任）',
          supervise: '分管人大监察司法、法制相关工作委员会工作（兼任）',
        });
      }
    }
    if (scope === 'district' && REG.hash((g.seed || 0) + '|high|' + prov + '|' + city + '|' + county) % 3 === 0
        && byKey.sec && !byKey.sec.isPlayer && byKey.sec.levelNum === 4) {
      const npcA = areaInfo('city', city);
      byKey.sec = Object.assign({}, byKey.sec, {
        level: '副厅级（高配）', personalLevel: '副厅级（高配）',
        concurrentPosts: [concRecord(npcA.npc + '副主任', npcA.npcOrg, city, '市人民代表大会', false,
          '区县党委书记高配兼任市人大常委会副主任，个人级别副厅级高配，主职仍为区县党委书记')],
      });
    }
    /* 玩家占席：所有列同步为玩家本人 */
    const pk2 = playerPostKey(g, scope, area);
    if (pk2 && byKey[pk2]) {
      const p = g.player;
      byKey[pk2] = Object.assign({}, byKey[pk2], {
        personId: 'player', name: p.name || '你', age: p.age, sex: p.sex, edu: p.edu,
        major: p.major || byKey[pk2].major, isPlayer: true, supervise: byKey[pk2].duty,
        concurrentPosts: (window.CONC && CONC.playerConcurrent(g).length)
          ? CONC.playerConcurrent(g) : (byKey[pk2].concurrentPosts || []),
        mainPost: { title: (p.position && p.position.title) || byKey[pk2].title,
          org: (p.position && p.position.org) || byKey[pk2].org, area, start: '现任', end: '',
          organ: (window.__FIX3B ? __FIX3B.organFallback() : '中共地方党委'), preside: true },
      });
    }
    /* 空缺补位覆盖（玩家提名/上级任命后写入） */
    const overrides = g.regOverrides || {};
    Object.keys(overrides).forEach(k => {
      const parts = k.split('|');
      if (parts[0] === scope && parts[1] === path && byKey[parts[2]] && !byKey[parts[2]].isPlayer) {
        byKey[parts[2]] = Object.assign({}, byKey[parts[2]], overrides[k]);
      }
    });

    /* 兼任席同人收口: 书记兼人大主任、统战部长兼政协副主席席位引用同一人,
       组织/政府网站/人物卡/空缺五处同 personId,不再各造一人。玩家占任一席时双席同为玩家。 */
    if (secNpcMode(scope, area) === 'concurrent' && byKey.sec && byKey.npcChair) {
      if (byKey.npcChair.isPlayer && !byKey.sec.isPlayer) {
        const pp = g.player || {};
        const concP = (byKey.npcChair.concurrentPosts || []).slice();
        if (!concP.some(c => /人大常委会主任/.test(c.title || '')))
          concP.unshift(concRecord(A.npc + '主任', A.npcOrg, area, A.c + '人民代表大会', true,
            '党委书记兼任人大常委会主任（经人民代表大会选举）'));
        byKey.sec = Object.assign({}, byKey.npcChair, {
          postKey: 'sec', title: A.party + '书记', org: A.partyOrg,
          mainPost: { title: A.party + '书记', org: A.partyOrg, area, start: '现任', end: '',
            organ: '上级党委', preside: true },
          concurrentPosts: concP,
          duty: '主持' + A.party + '全面工作', supervise: '主持' + A.party + '全面工作',
        });
        void pp;
      }
      byKey.npcChair = byKey.sec;
      if (byKey.sec.isPlayer
          && !(byKey.sec.concurrentPosts || []).some(c => /人大常委会主任/.test(c.title || ''))) {
        const npcPost = g.vac && g.vac.posts
          && g.vac.posts[scope + '|' + path + '|npcChair'];
        const pending = npcPost && (npcPost.status === '空缺'
          || npcPost.status === '空缺但有人主持工作');
        if (!pending) {
          byKey.sec = Object.assign({}, byKey.sec, {
            concurrentPosts: [concRecord(A.npc + '主任', A.npcOrg, area,
              A.c + '人民代表大会', true, '党委书记兼任人大常委会主任（经人民代表大会选举）')]
              .concat(byKey.sec.concurrentPosts || []),
          });
          byKey.npcChair = byKey.sec;
        }
      }
    }
    if (unitedCppcc(scope, area) && byKey.unitedMin && byKey.cppccVice3
        && !byKey.cppccVice3.isPlayer) {
      byKey.cppccVice3 = byKey.unitedMin;
    }
    const colMeta = {
      party: ['党委系统', A.party, A.party + '常委', '#c0392b'],
      gov: ['行政系统', A.gov, A.gov + '班子', '#2b6cb0'],
      npc: ['人大', A.npc.replace(/常委会$/, ''), A.npc, '#6b477f'],
      cppcc: ['政协', A.cppcc, A.cppcc + '班子', '#3f7d5c'],
      cdi: ['纪委监委', A.cdi + '监委', A.cdi + '监委班子', '#8a4038'],
      court: ['两院', A.c + '两院', A.c + '两院班子', '#4a5f8a'],
      union: ['群团', A.c + '群团', A.c + '群团组织', '#7a5a96'],
    };
    const cols = Object.keys(colMeta).map(ck => ({
      key: ck, sys: colMeta[ck][0], title: colMeta[ck][1], seatLabel: colMeta[ck][2], color: colMeta[ck][3],
      seats: defs.filter(d => d[1] === ck).map(d => {
        const person = byKey[d[0]];
        const concSeat = (ck === 'party' && ['govHead','exec','cdiSec','depGov1'].includes(d[0]))
          || (ck === 'npc' && d[0] === 'npcChair' && person.mainPost && /书记/.test(person.mainPost.title || ''))
          || (ck === 'cppcc' && d[0] === 'cppccVice3' && person.mainPost && /统战/.test(person.mainPost.title || '')
              || (person.concurrentPosts || []).some(c => /统战部部长/.test(c.title || '')))
          || (ck === 'npc' && d[0] === 'npcVice3' && person.mainPost && person.mainPost.area !== area);
        const seatDuty = d[4]; /* B38 */
        return Object.assign({}, person, { title: d[2], duty: seatDuty, supervise: seatDuty, org: d[5], seatCol: ck,
          postKey: d[0], seatKey: d[0], seatTitle: d[2],
          seatRole: concSeat ? '兼任' : '主职',
          concCount: (person.concurrentPosts || []).length });
      }),
      depts: REG.deptsFor(g, scope, area, path, ck, byKey),
    }));
    const team = { scope, area, path, A, byKey, cols };
    g.__regCache[cacheKey] = team;
    return team;
  };

  /* ---------- 内设机构与科室 ---------- */
  const SECTION_TPL = [
    [/组织部/, ['办公室','干部工作','干部监督','公务员管理','基层党建','人才工作','干部教育']],
    [/宣传部/, ['办公室','理论科','新闻科','宣传教育科','精神文明建设科']],
    [/统一战线|统战部/, ['办公室','党派科','民族宗教科','非公经济科','港澳台侨科']],
    [/政法委/, ['办公室','综治科','执法监督科','维稳科','法治建设科']],
    [/纪委/, ['办公室','党风政风监督室','案件监督管理室','第一纪检监察室','第二纪检监察室','审查调查室','案件审理室','信访室']],
    [/发展改革|发改/, ['办公室','综合科','投资科','产业科','价格科','项目审批科']],
    [/教育/, ['办公室','基础教育科','教师工作科','校外培训监管科','学校安全科']],
    [/公安厅/, ['指挥中心','政治部','人事处','治安管理总队','刑事侦查总队','交通警察总队','经济犯罪侦查总队','法制总队','警务保障处']],
    [/公安/, ['指挥中心','办公室','政工室','警务督察大队','法制大队','刑事侦查大队','治安管理大队','经济犯罪侦查大队','交通警察大队','巡逻特警大队','网络安全保卫大队','禁毒大队','人口与出入境管理大队','警务保障室','驻地派出所']],
    [/财政/, ['办公室','预算科','国库科','综合科','债务管理科','绩效评价科','监督检查科']],
    [/人力资源|人社/, ['办公室','就业促进科','事业单位人事管理科','工资福利科','社会保险科','劳动关系科']],
    [/自然资源/, ['办公室','国土空间规划科','耕地保护科','用途管制科','确权登记科','执法监察科']],
    [/生态环境/, ['办公室','综合科','水生态环境科','大气环境科','土壤生态环境科','执法监督科']],
    [/住房和城乡|住建/, ['办公室','建筑市场监管科','住房保障科','城乡建设科','工程质量安全监管科','房地产市场监管科']],
    [/交通运输/, ['办公室','综合规划科','公路科','运输管理科','安全监督科']],
    [/水利/, ['办公室','水资源科','河湖管理科','水利工程建设科','水旱灾害防御科']],
    [/农业农村/, ['办公室','政策法规科','种植业科','畜牧兽医科','农田建设科','乡村产业科','农村社会事业科']],
    [/商务/, ['办公室','市场运行科','对外贸易科','招商引资科','电子商务科']],
    [/文化|旅游/, ['办公室','公共服务科','文物科','旅游产业科','市场管理科']],
    [/卫生健康|卫健/, ['办公室','医政科','疾病预防控制科','基层卫生科','妇幼健康科','综合监督科']],
    [/民政/, ['办公室','社会救助科','养老服务科','基层政权建设科','社会事务科']],
    [/司法/, ['办公室','法治调研科','行政复议科','社区矫正科','普法与依法治理科']],
    [/应急/, ['办公室','综合协调科','安全生产综合监管科','火灾防治科','防汛抗旱科']],
    [/审计/, ['办公室','财政审计科','经济责任审计科','固定资产投资审计科']],
    [/市场监督/, ['办公室','登记注册科','食品生产监管科','药品监管科','质量发展科','执法稽查科']],
    [/统计/, ['办公室','综合科','工业统计科','农业农村统计科','人口就业统计科']],
    [/医疗保障|医保/, ['办公室','待遇保障科','医药服务管理科','基金监管科']],
    [/城市管理|城管/, ['办公室','市容管理科','环境卫生科','园林绿化科','执法监督科']],
    [/林业/, ['办公室','森林资源管理科','造林绿化科','自然保护地管理科','森林防火科']],
    [/政务服务/, ['办公室','审批改革科','政务公开科','数据资源科']],
    [/信访/, ['办公室','接访科','办信科','督查科','复查复核科']],
    [/人民法院|法院/, ['立案庭','刑事审判庭','民事审判庭','行政审判庭','执行局','政治部','办公室']],
    [/人民检察院|检察院/, ['第一检察部','第二检察部','第三检察部','第四检察部','案件管理部','政治部','办公室']],
    [/人大/, ['办公室','财政经济工作委员会','监察司法工作委员会','教育科学文化卫生工作委员会','代表工作委员会']],
    [/政协/, ['办公室','提案委员会','经济委员会','教科文卫体委员会','社会法制委员会']],
    [/总工会|工会/, ['办公室','组织部','权益保障部','经济技术部','女职工部']],
    [/团.*委|共青团/, ['办公室','组织部','宣传部','青年发展部','基层组织建设部']],
    [/妇联|妇女联合会/, ['办公室','组织部','宣传部','妇女发展部','权益部']],
    [/工商联|工商业联合会/, ['办公室','会员部','经济服务部','宣传教育部']],
    [/党委办公室|市委办公室|县委办公室|区委办公室|省委办公室/, ['秘书科','综合科','机要科','保密科','督查科','行政科']],
    [/政府办公室/, ['秘书科','综合科','督查科','政务公开科','机关事务科']],
    [/巡察/, ['办公室','巡察一科','巡察二科','整改督查科']],
    [/机构编制|编办/, ['办公室','行政机构编制科','事业机构编制科','监督检查科']],
    [/网络安全|网信/, ['办公室','网络传播科','网络安全科','信息化科']],
    [/政策研究/, ['办公室','综合科','经济研究科','社会研究科']],
    [/直属机关/, ['办公室','组织科','宣传科','纪检监察工委']],
    [/党校/, ['办公室','教务科','培训科','科研科']],
    [/招商|投资促进/, ['办公室','项目科','产业招商科','营商环境科']],
    [/工业和信息化|工信/, ['办公室','运行监测科','产业政策科','中小企业科','信息化科']],
    [/科学技术|科技局|科技厅/, ['办公室','高新技术科','农村科技科','成果转化科']],
    [/退役军人/, ['办公室','移交安置科','优抚科','双拥工作科']],
    [/机关事务/, ['办公室','公务用车管理科','办公用房管理科','后勤保障科']],
  ];
  REG.sectionsFor = function (deptName, scope) {
    const name = String(deptName || '');
    let list = null;
    for (const [re, secs] of SECTION_TPL) { if (re.test(name)) { list = secs.slice(); break; } }
    if (!list) list = ['办公室','综合科','业务一科','业务二科','政策法规科'];
    /* 层级后缀：省一层处、地市科、区县股（室/庭/部/大队/委员会不改） */
    return list.map(s => {
      if (/室$|庭$|大队$|总队$|委员会$|指挥中心$|政治部$|执行局$|检察部$/.test(s)) return s;
      if (/部$/.test(s) && /工会|团|妇联|工商联/.test(name)) return s;
      if (scope === 'province') return /科$/.test(s) ? s.replace(/科$/, '处')
        : /(处|室|局|中心)$/.test(s) ? s : s + '处';
      if (scope === 'district') return /科$/.test(s) ? s.replace(/科$/, '股')
        : /(股|室|所|队|中心)$/.test(s) ? s : s + '股';
      return /(科|室|所|队|中心)$/.test(s) ? s : s + '科';
    });
  };
  function sectionHeadTitle(sec, scope) {
    if (/室$/.test(sec)) return sec + '主任';
    if (/庭$/.test(sec)) return sec + '庭长';
    if (/总队$/.test(sec)) return sec + '总队长';
    if (/大队$/.test(sec)) return sec + '大队长';
    if (/检察部$/.test(sec)) return sec + '主任';
    if (/委员会$/.test(sec)) return sec + '主任';
    if (/指挥中心$/.test(sec)) return sec + '主任';
    if (/政治部$/.test(sec)) return sec + '主任';
    if (/执行局$/.test(sec)) return sec + '局长';
    if (/办公室$/.test(sec)) return sec + '主任';
    if (/处$/.test(sec)) return sec + '处长';
    if (/股$/.test(sec)) return sec + '股长';
    if (/部$/.test(sec) && sec.length > 3) return sec + '部长';
    if (/派出所$/.test(sec)) return sec + '所长'; /* B40 */
    if (/科$/.test(sec)) return sec + '科长';
    return sec + '负责人'; /* B40 禁科科长 */
  }
  function deptOrgName(A, n) { if (!A || !n) return n || ''; if (n.indexOf(A.area) === 0 || n.indexOf(A.short) === 0) return n; return (/^(县|区|市|省|州|盟|旗|团|镇|乡|街道)/.test(n) ? A.short : A.area) + n; }
  function deptHeadSuffix(deptName, scope) {
    const n = String(deptName || '');
    if (/办事处$|街道$/.test(n)) return '主任';
    if (/镇人民政府$|镇政府$/.test(n)) return '镇长';
    if (/乡人民政府$|乡政府$/.test(n)) return '乡长';
    if (/委员会$/.test(n)) return '主任';
    if (/办公室$/.test(n)) return '主任';
    if (/部$/.test(n)) return '部长';
    if (/厅$/.test(n)) return '厅长';
    if (/局$/.test(n)) return '局长';
    if (/院$/.test(n)) return '院长';
    if (/会$/.test(n)) return '主席';
    if (/中心$/.test(n)) return '主任';
    if (/室$/.test(n)) return '主任';
    return scope === 'province' ? '厅长' : '局长';
  }
  /* 部门负责人：班子成员兼任的引用同一人，其余确定性生成 */
  REG.deptHead = function (g, scope, area, path, deptName, byKey) {
    const A = areaInfo(scope, area);
    const n = String(deptName || '');
    const _ov = g.regOverrides && g.regOverrides[scope + '|' + path + '|dept:' + n];
    if (_ov && _ov.personId && _ov.name) { /* LONGTASK1229 无名覆盖不采用 */
      return Object.assign({}, _ov, { deptRole: '主职',
        deptTitle: n + deptHeadSuffix(n, scope),
        mainPost: _ov.mainPost || { title: n + deptHeadSuffix(n, scope), org: deptOrgName(A, n),
          area, start: '现任', end: '', organ: '同级党委', preside: true },
        concurrentPosts: _ov.concurrentPosts || [] });
    }
    const seatMap = [
      [/组织部$/, 'orgMin'], [/宣传部$/, 'propMin'], [/统一战线工作部$|统战部$/, 'unitedMin'],
      [/政法委员会$/, 'legalSec'], [/纪委监委$/, 'cdiSec'],
      [/党委办公室$|党委办公厅$|委办公厅$|市委办公室$|县委办公室$|区委办公室$|省委办公室$/, 'partyOffice'],
      [/政府办公室$|政府办公厅$/, 'govSecGen'], [/公安局$|公安厅$/, 'depGov4'],
      [/人大常委会办公室$|人大常委会办公厅$/, 'npcSecGen'], [/政协办公室$|政协办公厅$/, 'cppccSecGen'],
      [/人民法院$/, 'courtPres'], [/人民检察院$/, 'procChief'],
      [/总工会$/, 'unionChair'], [/团.*委$/, 'youthSec'], [/妇联$|妇女联合会$/, 'womenChair'],
      [/工商联$|工商业联合会$/, 'ficChair'],
    ];
    /* 政法委书记兼公安局长地区: 公安机关负责人是政法委书记同一人,不是政府副职 */
    if (/公安局$|公安厅$/.test(n) && byKey && byKey.legalSec
        && (byKey.legalSec.concurrentPosts || []).some(c => /公安(厅厅长|局局长)$/.test(c.title || ''))) {
      const head = byKey.legalSec;
      return Object.assign({}, head, { deptRole: '兼任', deptTitle: n + deptHeadSuffix(n, scope) });
    }
    for (const [re, k] of seatMap) {
      if (re.test(n) && byKey && byKey[k]) {
        const head = byKey[k];
        return Object.assign({}, head, { deptRole: head.mainPost && head.mainPost.org !== deptOrgName(A, n)
          && !String(head.mainPost.title).includes(n.replace(/^(省|市|县|区)/, '')) ? '兼任' : '主职',
          deptTitle: n + deptHeadSuffix(n, scope) });
      }
    }
    const lvNum = Math.max(0, (window.__fix2 ? __fix2.cadreL(scope, (g.player.position || {}).province, (g.player.position || {}).city, (g.player.position || {}).county) : scope === 'province' ? 8 : scope === 'city' ? 6 : 4) - 2);
    const def = ['dept:' + n, '', n + deptHeadSuffix(n, scope), lvNum,
      '主持' + n + '全面工作', deptOrgName(A, n), ['公共管理','法律','经济学','工程技术','中文']];
    const person = makePerson(g, scope, path, area, def, new Set());
    /* FIX3I 乡镇班子兼任：乡镇党委书记兼人武部长、乡镇长兼党委副书记、
       街道党工委书记/办事处主任互兼副职、乡镇纪委书记兼监察办公室主任 */
    const townMap = {
      '乡镇党委': ['乡镇党委书记', '乡镇人民武装部部长'],
      '乡镇人民政府': ['乡镇长', '乡镇党委副书记'],
      '街道党工委': ['街道党工委书记', '街道人大工委主任'],
      '街道办事处': ['街道办事处主任', '街道党工委副书记'],
      '街道纪工委': ['街道纪工委书记', '街道监察办公室主任'],
      '街道人大工委': ['街道人大工委主任', '街道党工委副书记'],
    };
    if (townMap[n]) {
      person.title = townMap[n][0]; person.deptTitle = townMap[n][0];
      person.mainPost = { title: townMap[n][0], org: deptOrgName(A, n), area, start: '现任', end: '',
        organ: window.__partyShortOf(area, scope), preside: true };
      person.concurrentPosts = [concRecord(townMap[n][1], deptOrgName(A, n), area,
        window.__partyShortOf(area, scope), false, '乡镇（街道）班子成员兼任（基层班子设置）')];
      person.rankTitle = person.level; person.personalLevel = person.level;
      person.area = area; person.scope = scope; person.deptRole = '主职';
      return person;
    }
    person.mainPost = { title: def[2], org: deptOrgName(A, n), area, start: '现任', end: '',
      organ: window.__partyShortOf(area, scope), preside: true };
    person.concurrentPosts = /(局|厅|委员会)$/.test(n)
      ? [concRecord(n + (/公安/.test(n) ? '党委书记' : '党组书记'), deptOrgName(A, n), area,
          window.__partyShortOf(area, scope), true,
          '部门主要负责人兼任本部门' + (/公安/.test(n) ? '党委书记' : '党组书记') + '（机构设置；个别部门分任）')]
      : [];
    person.rankTitle = person.level; person.personalLevel = person.level;
    person.area = area; person.scope = scope; person.deptRole = '主职';
    person.deptTitle = def[2];
    return person;
  };
  REG.sectionHead = function (g, scope, area, path, deptName, secName) {
    const _baseL = window.__fix2 ? __fix2.cadreL(scope, (g.player.position || {}).province, (g.player.position || {}).city, (g.player.position || {}).county) : scope === 'province' ? 8 : scope === 'city' ? 6 : 4;
    const lvNum = Math.max(1, scope === 'district' ? _baseL - 3 : _baseL - 4);
    const level = scope === 'district' && _baseL <= 4 ? '正股级' : REG.levelName(lvNum);
    const def = ['sec:' + deptName + ':' + secName, '', sectionHeadTitle(secName, scope), lvNum,
      '主持' + secName + '全面工作', areaInfo(scope, area).short + deptName + secName,
      ['公共管理','法律','中文','经济学']];
    const person = makePerson(g, scope, path, area, def, new Set());
    person.level = level;
    person.mainPost = { title: def[2], org: areaInfo(scope, area).short + deptName + secName, area,
      start: '现任', end: '', organ: '本部门党组（党委）', preside: true };
    /* 内设兼任唯一性: 办公室副主任每机构只一人(种子在内设中选定), 其余兼机关党委委员(多席) */
    const _secsAll = REG.sectionsFor(deptName, scope).filter(x => x !== '办公室');
    const _officeDep = _secsAll.length
      ? _secsAll[REG.hash(scope + '|' + area + '|' + deptName + '|officedep') % _secsAll.length] : '';
    person.concurrentPosts = secName === _officeDep
      ? [concRecord(deptName + '办公室副主任', areaInfo(scope, area).short + deptName, area,
          '本部门党组（党委）', false, '内设机构负责人兼任办公室副主任（每机构唯一一人）')]
      : REG.hash(scope + '|' + area + '|' + deptName + '|' + secName + '|secconc') % 4 === 0
      ? [concRecord(deptName + '机关党委委员', areaInfo(scope, area).short + deptName, area,
          '本部门党组（党委）', false, '内设机构负责人兼任机关党委委员（多席）')] : [];
    person.rankTitle = level; person.personalLevel = level;
    person.area = area; person.scope = scope;
    person.deptName = deptName; person.secName = secName;
    return person;
  };
  function deputyTitleOf(deptName) {
    const n = String(deptName || '');
    if (/党委办公室$|办公厅$|政府办公室$|人大常委会办公室$|政协办公室$/.test(n)) return '副秘书长';
    if (/人民法院$/.test(n)) return '副院长';
    if (/人民检察院$/.test(n)) return '副检察长';
    if (/部$/.test(n)) return '副部长';
    if (/厅$/.test(n)) return '副厅长';
    if (/局$/.test(n)) return '副局长';
    if (/会$/.test(n)) return '副主席';
    return '副主任';
  }
  REG.deputyTitleOf = deputyTitleOf;
  REG.deptDeputies = function (g, scope, area, path, deptName, head) {
    const A = areaInfo(scope, area);
    const baseL = head && head.levelNum != null ? head.levelNum
      : Math.max(0, (scope === 'province' ? 8 : scope === 'city' ? 6 : 4) - 2);
    const lvNum = Math.max(0, baseL - 1);
    const cnt = scope === 'province' ? 3 : scope === 'city' ? 2 + (REG.hash(area + deptName) % 2) : 2;
    const t = deputyTitleOf(deptName);
    const out = [];
    for (let i = 0; i < cnt; i++) {
      const def = ['deptdep:' + deptName + ':' + i, '', deptName + t, lvNum,
        '协助' + deptName + '主要负责人分管相关工作', A.short + deptName,
        ['公共管理', '法律', '经济学', '中文']];
      const person = makePerson(g, scope, path, area, def, new Set());
      person.mainPost = { title: deptName + t, org: A.short + deptName, area, start: '现任',
        end: '', organ: '同级党委', preside: false };
      person.concurrentPosts = (t === '副秘书长' && i === 0)
        ? [concRecord(deptName.replace(/党委办公室$/, '办公厅') + '主任', A.short + deptName, area,
            '同级党委', true, '副秘书长兼任办公厅主任（秘书长空缺时主持日常工作顺位第一）')] : [];
      person.rankTitle = person.level; person.personalLevel = person.level;
      person.area = area; person.scope = scope; person.deptName = deptName;
      person.deputyOf = deptName; person.deputyIdx = i;
      out.push(person);
    }
    return out;
  };
  REG.secDeputies = function (g, scope, area, path, deptName, secName, secHead) {
    const A = areaInfo(scope, area);
    const post = String((secHead && secHead.title) || '').replace(secName, '') || '主任';
    const depPost = post.replace(/^(主任|处长|科长|股长|庭长|总队长|大队长|部长|局长)$/, '副$1');
    const lvNum = Math.max(0, ((secHead && secHead.levelNum) || 2) - 1);
    const cnt = 1 + (REG.hash(scope + '|' + area + '|' + deptName + '|' + secName + '|secdep') % 2);
    const out = [];
    for (let i = 0; i < cnt; i++) {
      const def = ['secdep:' + deptName + ':' + secName + ':' + i, '', secName + depPost, lvNum,
        '协助' + secName + '主要负责人分管相关工作', A.short + deptName + secName,
        ['公共管理', '法律', '中文', '经济学']];
      const person = makePerson(g, scope, path, area, def, new Set());
      person.mainPost = { title: secName + depPost, org: A.short + deptName + secName, area,
        start: '现任', end: '', organ: '本部门党组（党委）', preside: false };
      person.concurrentPosts = [];
      person.rankTitle = person.level; person.personalLevel = person.level;
      person.area = area; person.scope = scope;
      person.deptName = deptName; person.secName = secName;
      out.push(person);
    }
    return out;
  };
  REG.deptsFor = function (g, scope, area, path, colKey, byKey) {
    const A = areaInfo(scope, area);
    const orgs = window.ADM ? window.ADM.orgsFor(area) : {};
    let names = (orgs[colKey] || []).filter(function (n) { return n && String(n).trim(); }).slice(); /* B40 空机构框名过滤 */
    if (colKey === 'union' && scope === 'district') names = names.concat(orgs.town || []);
    const pos = (g.player && g.player.position) || {};
    return names.map(name => {
      const head = REG.deptHead(g, scope, area, path, name, byKey);
      let secs = REG.sectionsFor(name, scope);
      /* 玩家只出现在本人层级机构: 层级与属地双校验, 防县公安局后缀匹配上市公安局 */
      const _pScope = playerScope(g);
      const _pArea = _pScope === 'province' ? pos.province
        : _pScope === 'city' ? pos.city : pos.county;
      const mine = scope === _pScope && area === _pArea && (pos.org === name || (pos.org && name.length >= 3 &&
        (pos.org.endsWith(name) || name.endsWith(pos.org.replace(/^(省|市|县|区)/, '')))));
      if (mine && pos.sec && secs.indexOf(pos.sec) < 0) secs = [pos.sec].concat(secs);
      return {
        name, head, mine: !!mine, staff: secs.length,
        deputies: REG.deptDeputies(g, scope, area, path, name, head),
        secs: secs.map(sn => {
          const sh = REG.sectionHead(g, scope, area, path, name, sn);
          const isPlayerHead = mine && pos.sec === sn && /科长|股长|处长|主任/.test(String(pos.title || '')) && (g.player.level || 0) >= 1;
          return {
            name: sn,
            head: isPlayerHead ? (g.player.name || '你') : sh.name,
            personId: isPlayerHead ? 'player' : sh.personId,
            post: sh.title.replace(sn, '') || '负责人',
            title: sh.title, rank: sh.level, person: isPlayerHead ? Object.assign({}, sh, { personId: 'player', name: g.player.name, isPlayer: true, age: g.player.age, sex: g.player.sex, edu: g.player.edu, major: g.player.major || sh.major }) : sh,
          deputies: REG.secDeputies(g, scope, area, path, name, sn, sh) };
        }),
      };
    });
  };

  /* ---------- 直接领导 / 分管领导 ---------- */
  const SEAT_LEADER = {
    govHead: 'sec', depSec: 'sec', exec: 'govHead', cdiSec: 'sec', orgMin: 'sec',
    propMin: 'sec', unitedMin: 'sec', legalSec: 'sec', partyOffice: 'sec',
    depGov1: 'govHead', depGov2: 'govHead', depGov3: 'govHead', depGov4: 'govHead',
    govSecGen: 'exec', npcChair: 'sec', npcVice1: 'npcChair', npcVice2: 'npcChair',
    npcVice3: 'npcChair', npcSecGen: 'npcChair', cppccChair: 'sec', cppccVice1: 'cppccChair',
    cppccVice2: 'cppccChair', cppccVice3: 'cppccChair', cppccSecGen: 'cppccChair',
    cdiVice1: 'cdiSec', cdiVice2: 'cdiSec', cdiMember1: 'cdiSec', cdiMember2: 'cdiSec',
    courtVice: 'courtPres', procVice: 'procChief',
    unionChair: 'depSec', youthSec: 'depSec', womenChair: 'depSec', ficChair: 'depSec',
  };
  REG.seatLeader = function (g, person) {
    if (!person) return null;
    const pos = (g.player && g.player.position) || {};
    const prov = pos.province || '', city = pos.city || '', county = pos.county || '';
    /* 书记的直接领导是上级党委书记（县→市→省），省委书记组织关系在中央 */
    if (person.postKey === 'sec') {
      if (person.scope === 'district') return REG.team(g, city && county === city ? 'province' : 'city', prov, city, county).byKey.sec;
      if (person.scope === 'city') return REG.team(g, 'province', prov, city, county).byKey.sec;
      return { personId: 'central', name: '中央', title: '组织关系在中央', level: '正部级', none: true };
    }
    if (person.postKey === 'courtPres') {
      if (person.scope === 'district') return REG.team(g, city && county === city ? 'province' : 'city', prov, city, county).byKey.courtPres;
      if (person.scope === 'city') return REG.team(g, 'province', prov, city, county).byKey.courtPres;
      return REG.team(g, 'province', prov, city, county).byKey.sec;
    }
    if (person.postKey === 'procChief') {
      if (person.scope === 'district') return REG.team(g, city && county === city ? 'province' : 'city', prov, city, county).byKey.procChief;
      if (person.scope === 'city') return REG.team(g, 'province', prov, city, county).byKey.procChief;
      return REG.team(g, 'province', prov, city, county).byKey.sec;
    }
    const lk = SEAT_LEADER[person.postKey];
    if (lk) {
      const team = REG.team(g, person.scope, prov, city, county);
      const lead = team.byKey[lk] || null;
      /* 书记兼人大主任: 人大主任席的领导不能是本人,按书记口径报上级党委 */
      if (lead && person.personId && lead.personId === person.personId)
        return REG.seatLeader(g, Object.assign({}, person, { postKey: 'sec' }));
      return lead;
    }
    return null;
  };
  function playerScope(g) {
    const p = g.player || {}, pos = p.position || {};
    const org = String(pos.org || ''), title = String(pos.title || '');
    /* 单位名以属地开头最可靠: 宁县公安局→区县, XX市公安局→市, XX省公安厅→省 */
    if (pos.county && org.indexOf(pos.county) === 0) return 'district';
    if (pos.city && pos.city !== pos.county && org.indexOf(pos.city) === 0) return 'city';
    if (pos.province && org.indexOf(pos.province) === 0) return 'province';
    if (/省委|省政府|省人大|省政协|省纪委|省厅|省直|自治区|中央|部委/.test(org + title)) return 'province';
    if (pos.province && org.indexOf(pos.province) === 0 && /(厅|局|委员会|部|院|办)$/.test(org)) return 'province';
    if (/^中共[^市县区]{2,6}省委/.test(org)) return 'province';
    if (/^市|市委|市政府|市局|州委|州政府|盟委|盟行署|地委|行署/.test(org)) return 'city';
    if ((p.level || 0) >= 7) return 'province';
    if ((p.level || 0) >= 5) return 'city';
    return 'district';
  }
  REG.playerScope = playerScope;
  const DEPT_LEADER = [
    [/发展改革|发改|财政|审计|统计|应急|机关事务/, 'exec'],
    [/工业|商务|市场监督|招商|投资促进|科学技术|科技/, 'depGov1'],
    [/教育|卫生健康|卫健|文化|旅游|民政|人力资源|人社|医疗保障|医保|体育/, 'depGov2'],
    [/自然资源|住房|住建|交通|生态环境|农业|水利|城市管理|城管|林业|粮食/, 'depGov3'],
    [/公安|司法|信访|退役军人/, 'depGov4'],
    [/组织部/, 'orgMin'], [/宣传部/, 'propMin'], [/统战/, 'unitedMin'], [/政法/, 'legalSec'],
    [/纪委/, 'cdiSec'], [/党委办公室|市委办公室|县委办公室|区委办公室/, 'partyOffice'],
    [/政府办公室/, 'govSecGen'],
  ];
  REG.playerLeader = function (g) {
    const p = g.player || {}, pos = p.position || {};
    /* 中央岗位: 直接领导为本机关正职,不套省市班子 */
    const _ct = String(pos.title || ''), _co = String(pos.org || pos.unitNow || '');
    if (/中央纪委副书记/.test(_ct) || (/中央纪委国家监委/.test(_co) && (p.level || 0) >= 7)) {
      const r = REG.rng('central-cdi|' + (g.seed || 1));
      const surn = ['沈','顾','陆','程','韩','罗','郑','梁'];
      const giv = ['正平','克俭','守正','明哲','建章','怀瑾'];
      return { personId: 'central|cdi-secretary', name: surn[Math.floor(r() * surn.length)] + giv[Math.floor(r() * giv.length)],
        title: '中央纪委书记、国家监委主任', org: '中央纪委国家监委', level: 8, postKey: 'centralLeader', scope: 'central' };
    }
    if (/副部长$|副主任$/.test(_ct) && /部$|委员会$|中央/.test(_co) && (p.level || 0) >= 7) {
      const r = REG.rng('central-min|' + _co + '|' + (g.seed || 1));
      const surn = ['沈','顾','陆','程','韩','罗','郑','梁'];
      const giv = ['正平','克俭','守正','明哲','建章','怀瑾'];
      return { personId: 'central|minister|' + _co, name: surn[Math.floor(r() * surn.length)] + giv[Math.floor(r() * giv.length)],
        title: _co + (/委员会$/.test(_co) ? '主任' : '部长'), org: _co, level: 8, postKey: 'centralLeader', scope: 'central' };
    }
    const prov = pos.province || '', city = pos.city || '', county = pos.county || '';
    const scope = playerScope(g);
    const area = scope === 'province' ? prov : scope === 'city' ? city : county;
    const path = scope === 'province' ? prov : scope === 'city' ? prov + '|' + city : prov + '|' + city + '|' + county;
    const team = REG.team(g, scope, prov, city, county);
    const title = String(pos.title || p.title || '');
    const org = String(pos.org || '');
    const lv = p.level || 0;
    /* 班子席位玩家 */
    const pk2 = playerPostKey(g, scope, area);
    if (pk2) {
      const me = Object.assign({}, team.byKey[pk2], { postKey: pk2, scope });
      return REG.seatLeader(g, me);
    }
    const deptName = org.replace(/^(黑龙江省|吉林省|辽宁省|河北省|山西省|陕西省|甘肃省|青海省|四川省|云南省|贵州省|湖南省|湖北省|河南省|山东省|江苏省|浙江省|安徽省|福建省|江西省|广东省|海南省|台湾省|内蒙古自治区|广西壮族自治区|西藏自治区|宁夏回族自治区|新疆维吾尔自治区|北京市|天津市|上海市|重庆市)/, '')
      .replace(/^[\u4e00-\u9fa5]{2,5}?(?=(?:市委|县委|区委|市政府|县政府|区政府|市人大|县人大|区人大|市政协|县政协|区政协))/, '')
      .replace(/^[^市县区]{1,6}(市|县|区)/, function (m) { return /市委|县委|区委|市政府|县政府|区政府/.test(m) ? m : ''; });
    const cleanDept = deptName || org;
    const isDeptDeputy = /副局长$|副厅长$|副部长$|副院长$|副检察长$/.test(title) && lv >= 2;
    if (isDeptDeputy) {
      /* 部门副职的直接领导是部门正职（分管科室只是分工，不是上级） */
      return REG.deptHead(g, scope, area, path, cleanDept, team.byKey);
    }
    const isDeptHead = ((/局长$|厅长$|部长$|院长$|检察长$/.test(title) && !/^副/.test(title)) ||
      (/主任$|主席$|书记$/.test(title) && !pos.sec)) && lv >= 2;
    const isSectionDeputy = /^副/.test(title) && !!pos.sec && /科长|股长|处长|主任/.test(title);
    const isSectionHead = !isSectionDeputy && ((/科长$|股长$|处长$|室主任$/.test(title) && !/^副/.test(title)) || (lv >= 1 && /主任$/.test(title) && !/^副/.test(title) && !!pos.sec));
    if (isDeptHead) {
      for (const [re, k] of DEPT_LEADER) if (re.test(cleanDept + org)) return team.byKey[k];
      return team.byKey.exec || team.byKey.govHead;
    }
    if (isSectionHead) {
      return REG.deptHead(g, scope, area, path, cleanDept, team.byKey);
    }
    /* 科员/工作人员：本科室负责人 */
    const secName = pos.sec || '办公室';
    return REG.sectionHead(g, scope, area, path, cleanDept, secName);
  };
  REG.playerSupervisor = function (g) {
    const p = g.player || {}, pos = p.position || {};
    const prov = pos.province || '', city = pos.city || '', county = pos.county || '';
    const scope = playerScope(g);
    const area = scope === 'province' ? prov : scope === 'city' ? city : county;
    const path = scope === 'province' ? prov : scope === 'city' ? prov + '|' + city : prov + '|' + city + '|' + county;
    const team = REG.team(g, scope, prov, city, county);
    const leader = REG.playerLeader(g);
    /* 分管领导 = 直接领导的上一级（科室负责人→部门负责人→分管副职/部长） */
    if (leader && /^sec:/.test(String(leader.postKey || ''))) {
      const org = String(pos.org || '');
      const cleanDept = org.replace(/^[\u4e00-\u9fa5]{2,5}?(?=(?:市委|县委|区委|市政府|县政府|区政府))/, '')
        .replace(/^[^市县区]{1,6}(市|县|区)/, function (m) { return /市委|县委|区委|市政府|县政府|区政府/.test(m) ? m : ''; }) || org;
      return REG.deptHead(g, scope, area, path, cleanDept, team.byKey);
    }
    if (leader && leader.postKey && SEAT_LEADER[leader.postKey]) return REG.seatLeader(g, leader);
    if (leader && /^dept:/.test(String(leader.postKey || ''))) {
      for (const [re, k] of DEPT_LEADER) if (re.test(String(pos.org || ''))) return team.byKey[k];
      return team.byKey.exec;
    }
    return team.byKey.depSec || team.byKey.sec;
  };

  /* ---------- 履历（地名嵌套正确、时间连续、级别匹配） ---------- */
  REG.profile = function (g, person, opts) {
    const o = opts || {};
    const nowY = (g && g.year) || 2024;
    const age = person.age || o.age || 45;
    const birthYear = nowY - age;
    const edu = person.edu || o.edu || '本科';
    const r = REG.rng('prof|' + (person.personId || person.name));
    const school = pk(r, SCHOOLS);
    const major = person.major || pk(r, ['公共管理','法律','经济学','中文','财政金融','工程技术']);
    const gradYear = birthYear + (/博/.test(edu) ? 28 : /硕/.test(edu) ? 25 : /专/.test(edu) ? 21 : 22);
    const pos = (g && g.player && g.player.position) || {};
    const prov = o.province || pos.province || '';
    let city = o.city || pos.city || '';
    let county = o.area || o.county || pos.county || '';
    /* 省一层人物补一个真实地市/区县作基层经历，地名层级嵌套正确 */
    if (person.scope === 'province' && window.FY && FY.cityMap && FY.cityMap[prov]) {
      const cities = FY.cityMap[prov].filter(x => !/香港|澳门/.test(x));
      if (cities.length) city = cities[REG.hash(person.personId + 'city') % cities.length];
    }
    if ((person.scope === 'province' || person.scope === 'city') && window.FY && FY.areaMap && city) {
      const areas = (FY.areaMap[prov + '|' + city] || []).filter(a => !/(开发区|功能区|高新区|经济区|管理区|园区|试验区|示范区|新区)$/.test(a) || a === '滨海新区' || a === '浦东新区');
      if (areas.length) county = areas[REG.hash(person.personId + 'county') % areas.length];
    }
    const P = prov ? prov + '·' : '';
    const C = city || '本市', K = county || '本县';
    const lvNum = person.levelNum != null ? person.levelNum : (person.lv || 4);
    const curTitle = person.title || o.curTitle || '现任职务';
    const curOrg = person.org || '';
    let steps = [];
    if (person.scope === 'province' && lvNum <= 6) {
      /* 省直部门干部履历：省直科员逐级到处长/副厅长，不套县市主官路线 */
      steps = [P + '省直部门科员（试用期一年）'];
      if (lvNum >= 1) steps.push(P + '省直部门副主任科员');
      if (lvNum >= 2) steps.push(P + '省直部门主任科员');
      if (lvNum >= 3) steps.push(P + '省直部门副处长');
      if (lvNum >= 4) steps.push(P + '省直部门处长');
      if (lvNum >= 5) steps.push(P + '省直部门副厅长');
      if (lvNum >= 6) steps.push(P + '省直部门厅长');
    } else if (person.scope === 'city' && lvNum <= 4) {
      steps = [P + C + '市直部门科员（试用期一年）'];
      if (lvNum >= 1) steps.push(P + C + '市直部门副科长');
      if (lvNum >= 2) steps.push(P + C + '市直部门科长');
      if (lvNum >= 3) steps.push(P + C + '市直部门副局长');
      if (lvNum >= 4) steps.push(P + C + '市直部门局长');
    } else if (person.scope === 'province' || lvNum >= 7) {
      steps = [
        P + '省直部门科员', P + C + '副市长', P + C + '市长',
        lvNum >= 8 ? P + '副省长' : P + '省直部门正职',
      ];
      if (/书记/.test(curTitle) && lvNum >= 8) steps[3] = P + '省委副书记、省长';
      if (/省长|主席/.test(curTitle) && lvNum >= 8) steps[3] = P + '省委常委、常务副省长';
    } else if (person.scope === 'city' || lvNum >= 5) {
      steps = [
        P + C + '市直部门科员', P + C + '·' + K + '副县长',
        lvNum >= 6 ? P + C + '·' + K + '县委书记' : P + C + '市直部门副职',
        lvNum >= 6 ? P + C + '市委副书记' : P + C + '·' + K + '县长',
      ];
      if (/市长/.test(curTitle)) steps[3] = P + C + '常务副市长';
      if (/纪委|组织部|宣传部|统战|政法/.test(curTitle)) steps[3] = P + C + '市直部门正职';
    } else if (lvNum >= 4) {
      steps = [
        P + C + '·' + K + '县直部门科员', P + C + '·' + K + '乡镇副镇长',
        P + C + '·' + K + '乡镇党委书记', P + C + '·' + K + '县直部门正职',
      ];
    } else if (lvNum === 3) {
      steps = [
        P + C + '·' + K + '县直部门科员', P + C + '·' + K + '县直部门副科长',
        P + C + '·' + K + '乡镇党委副书记',
      ];
    } else if (lvNum === 2) {
      steps = [P + C + '·' + K + '县直部门科员', P + C + '·' + K + '县直部门副科长'];
    } else {
      steps = [P + C + '·' + K + '县直部门科员'];
    }
    /* 去掉与现职重复的台阶 */
    steps = steps.filter(s => s.indexOf(curTitle.replace(/（专职）/, '')) < 0 || /副/.test(s) !== /副/.test(curTitle));
    const career = [];
    if (/博/.test(edu)) {
      career.push({ from: birthYear + 22, to: birthYear + 25, post: school + major + '专业硕士研究生学习' });
      career.push({ from: birthYear + 25, to: birthYear + 28, post: school + major + '专业博士研究生学习' });
    } else if (/硕/.test(edu)) {
      career.push({ from: birthYear + 18, to: birthYear + 22, post: school + major + '专业本科学习' });
      career.push({ from: birthYear + 22, to: birthYear + 25, post: school + major + '专业硕士研究生学习' });
    } else {
      career.push({ from: birthYear + 18, to: gradYear, post: school + major + '专业' + (/专/.test(edu) ? '专科' : '本科') + '学习' });
    }
    const workYears = Math.max(1, nowY - gradYear);
    const tenureNow = 1 + (REG.hash(person.personId + 'tenure') % 4);
    const nSeg = steps.length + 1;
    let remain = Math.max(nSeg, workYears - tenureNow);
    const durs = steps.map((s, i) => {
      if (i === steps.length - 1) return Math.max(1, remain);
      const d = Math.max(1, Math.round(remain / (steps.length - i) * (0.8 + r() * 0.5)));
      remain -= d;
      return d;
    });
    let y = gradYear;
    steps.forEach((s, i) => {
      /* 新录用公务员试用期一年，固定不拉长 */
      const dur = /试用期/.test(s) ? 1 : durs[i];
      const to = Math.min(nowY - tenureNow, y + dur);
      career.push({ from: y, to: Math.max(y + 1, to), post: s });
      y = Math.max(y + 1, to);
    });
    const curStart = Math.max(y, nowY - tenureNow);
    if (career.length && career[career.length - 1].to > curStart) career[career.length - 1].to = curStart;
    career.push({ from: curStart, to: nowY, post: (curOrg ? curOrg + ' ' : '') + curTitle + '（至今）' });
    for (let i = 1; i < career.length; i++) {
      if (career[i].from < career[i - 1].to) career[i].from = career[i - 1].to;
      if (career[i].to < career[i].from) career[i].to = career[i].from;
    }
    career[career.length - 1].to = nowY;
    return {
      name: person.name, school, major, edu, birthYear, age,
      cap: 45 + Math.floor(r() * 45), exec: 42 + Math.floor(r() * 48),
      eq: 38 + Math.floor(r() * 58), stress: 35 + Math.floor(r() * 60),
      body: 40 + Math.floor(r() * 55), look: 40 + Math.floor(r() * 55),
      personality: pk(r, ['独立理性','务实现实','温和协调','沉毅果断','机敏善言','严谨细致','豁达开朗','内敛深沉']),
      family: pk(r, ['乡村普通家庭','城镇工薪家庭','干部家庭','知识分子家庭','个体经营者家庭']),
      traits: [pk(r, ['稳得住','话不多但准','认死理','记性好','爱加班','护下属','急性子','好说话'])],
      career, note: '',
    };
  };

  /* ---------- 采购/建设权限（与主界面共用口径） ---------- */
  REG.canProcure = function (g) {
    const pc = window.POSTSYS ? POSTSYS.classify(g) : { perm: 'none', line: 'local' };
    const lv = (g.player && g.player.level) || 0;
    /* 公务用车/充电设施采购决定权：地方主官/分管副职（副处以上）研究决定，
       机关事务承办、财政预算审核、发改立项备案；其他岗位只能查看台账/申请派车 */
    return pc.perm === 'decide' && lv >= 3 && !g.player.sidelined;
  };
  REG.retainedCount = function () {
    if (!window.JOBS || !window.POSTSYS) return 0;
    const lines = POSTSYS.LINE_ORDER;
    const fakeG = line => ({ seed: 1, player: { level: 0, position: { province: '黑龙江省', city: '佳木斯市', county: '抚远市', org: '抚远市委组织部', sec: '监督管理科', title: '科员', line } } });
    let kept = 0;
    /* DAILYP1A: 8/9层同为正部级岗位层,buildJobPool合并去重;计数同口径,
       同规范化职务名(如中央部委部长两层各一份)只计一次,总数160 */
    const seenTop = new Set();
    const normT = t => String(t || '').replace(/（高配）|（副部级）|（正部级）/g, '').trim();
    for (let lv = 1; lv <= 9; lv++) {
      const pool = (JOBS.POOL[lv] || []).concat(POSTSYS.EXTRA_POOL[lv] || []);
      pool.forEach(j => {
        const k = lv >= 8 ? normT(j.t || j.title) : null;
        if (k && seenTop.has(k)) return;
        if (lines.some(l => POSTSYS.annotateJob(fakeG(l), Object.assign({ level: lv }, j)))) {
          kept++;
          if (k) seenTop.add(k);
        }
      });
    }
    return kept;
  };
  REG.syncJobCount = function () {
    const n = REG.retainedCount();
    if (!n) return 0;
    window.JOBPOOL_CONFIG = window.JOBPOOL_CONFIG || {};
    window.JOBPOOL_CONFIG.retainedPosts = n;
    const e = document.getElementById('showJobCount');
    if (e) e.textContent = n;
    const e2 = document.getElementById('showEntryCount');
    if (e2 && window.ENTRYJOBS) e2.textContent = ENTRYJOBS.entryCount();
    window.JOBPOOL_CONFIG.entryPosts = window.ENTRYJOBS ? ENTRYJOBS.entryCount() : 0;
    return n;
  };

  /* ---------- 老存档迁移/修复 ---------- */
  function parseDate(s) {
    const m = String(s || '').match(/(\d{4})[年\/-](\d{1,2})(?:[月\/-](\d{1,2}))?/);
    if (!m) return null;
    return { y: +m[1], mo: +m[2], d: +(m[3] || 1) };
  }
  /* DAILYP1B: level为权威级别,rank/rankId残留(如一级科员)不得压过level。
     加载迁移与渲染前调用;rankId仅当其为职级词时同步(职务名形态不覆盖)。 */
  REG.syncRank = function (g) {
    const p = g && g.player;
    if (!p || typeof p.level !== 'number' || !isFinite(p.level)) return false;
    const lv = Math.max(0, Math.min(12, Math.round(p.level)));
    const NAMES = ['科员', '副科级', '正科级', '副处级', '正处级', '副厅级', '正厅级', '副部级', '正部级', '正部级', '副国级', '正国级', '正国级'];
    const IDS = ['一级科员', '四级主任科员', '二级主任科员', '四级调研员', '二级调研员',
      '二级巡视员', '一级巡视员', '副部级领导职务', '正部级领导职务', '正部级领导职务', '副国级领导职务', '正国级领导职务', '正国级领导职务'];
    let changed = false;
    if (p.rank !== NAMES[lv]) { p.rank = NAMES[lv]; changed = true; }
    if (/科员|主任科员|调研员|巡视员|领导职务/.test(String(p.rankId || '')) && p.rankId !== IDS[lv]) {
      p.rankId = IDS[lv]; changed = true;
    }
    return changed;
  };
  REG.migrate = function (g) {
    if (!g || !g.player) return g;
    const fixed = [];
    const p = g.player;
    if (REG.syncRank(g)) fixed.push('职级已按现级别同步（清除残留职级）');
    p.attrs = p.attrs || { ability: 52, exec: 50, exp: 20, bold: 48, clean: 70, loyal: 52, ambition: 55 };
    p.metrics = p.metrics || { fiscal: 32, gdp: 28, welfare: 49, eco: 53, biz: 40, security: 31 };
    g.metrics = g.metrics || { stable: g.stable || 80, gdp: 50, livelihood: 50 };
    if (!isFinite(g.finance) || g.finance < 0) {
      g.finance = Math.round((3 + (p.level || 0) * 1.5) * 100) / 100;
      fixed.push('财政余额负数已校正为 ' + g.finance + ' 亿（唯一数据源）');
    }
    /* 未来动态/工资清理改期 + 去重 */
    const today = { y: g.year || 2024, mo: g.month || 1, d: g.day || 1 };
    const isFuture = dt => dt && (dt.y > today.y || (dt.y === today.y && (dt.mo > today.mo || (dt.mo === today.mo && dt.d > today.d))));
    if (Array.isArray(g.news)) {
      const seen = new Set(); let fut = 0, dup = 0;
      g.news = g.news.filter(n => {
        const dt = parseDate(n.date);
        if (isFuture(dt)) { n.date = today.y + '/' + today.mo + '/' + today.d; fut++; }
        const k = n.t + '|' + n.date;
        if (seen.has(k)) { dup++; return false; }
        seen.add(k); return true;
      });
      if (fut) fixed.push('未来日期动态 ' + fut + ' 条已改期到当前游戏日期');
      if (dup) fixed.push('重复动态 ' + dup + ' 条已去重');
    }
    if (Array.isArray(p.salaryLog)) {
      const before = p.salaryLog.length;
      p.salaryLog = p.salaryLog.filter(x => !isFuture(parseDate(x.date)));
      if (p.salaryLog.length !== before) fixed.push('未来工资记录已清理');
    }
    /* 旧领导好感按岗位映射到新底册直接领导/分管领导 */
    g.favorById = g.favorById || {};
    if (g.leaderCache && g.leaderCache.list && p.position) {
      try {
        const direct = REG.playerLeader(g), sup = REG.playerSupervisor(g);
        const old = g.leaderCache.list;
        /* B27: 旧领导好感归档，不映射继承给新直接领导/分管领导 */
        g.leaderArchive = g.leaderArchive || [];
        old.forEach(function (o) { if (o && o.name) g.leaderArchive.unshift({ name: o.name,
          title: o.title || '', favor: o.favor, date: '旧存档迁移',
          note: '旧领导关系归档：可作推荐评价参考，不再决定现任考核' }); });
        fixed.push('旧领导好感已归档（不继承给新领导，新领导中性起算）');
      } catch (e) {}
      delete g.leaderCache;
    }
    /* 旧缓存全部失效，按底册重建（玩家岗位与关系保留） */
    delete g.__orgX2; delete g.__gwCache; delete g.__gw; delete g.__rankV; delete g.__regCache;
    g.gwReply = g.gwReply || {};
    g.regOverrides = g.regOverrides || {};
    if (p.tasks) p.tasks.forEach((t, i) => { if (t.routine == null) t.routine = i < 2; });
    g.__migrateReport = fixed;
    return g;
  };

  /* ---------- 自动检查（自检页与无头测试共用，只读） ---------- */
  REG.audit = function (g) {
    const errors = [];
    const pos = (g.player && g.player.position) || {};
    const prov = pos.province || '', city = pos.city || '', county = pos.county || '';
    const teams = {
      province: REG.team(g, 'province', prov, city, county),
      city: REG.team(g, 'city', prov, city, county),
      district: REG.team(g, 'district', prov, city, county),
    };
    Object.keys(teams).forEach(scope => {
      const t = teams[scope];
      const seenPost = {}, seenPerson = {};
      t.cols.forEach(col => col.seats.forEach(s => {
        if (seenPost[s.postKey] && seenPost[s.postKey] !== s.personId)
          errors.push(scope + ' 唯一岗位 ' + s.postKey + ' 出现两名不同的人');
        seenPost[s.postKey] = s.personId;
        if (seenPerson[s.personId] && seenPerson[s.personId] !== s.postKey)
          errors.push(scope + ' 同一人 ' + s.name + ' 同时占 ' + seenPerson[s.personId] + ' 与 ' + s.postKey);
        seenPerson[s.personId] = s.postKey;
        /* 分工制度：党委常委（除政府正职/常务）/纪委/人大/政协/法检/群团不得分管政府组成部门 */
        const govDept = /分管[^，。]*(公安局|司法局|财政局|教育局|住建局|自然资源局|市场监督管理局|人社局|农业农村局|交通运输局|卫生健康)/;
        if (['sec','depSec','cdiSec','orgMin','propMin','unitedMin','legalSec','partyOffice',
             'npcChair','cppccChair','courtPres','procChief','unionChair','youthSec','womenChair','ficChair'].includes(s.postKey)
            && govDept.test(s.duty || ''))
          errors.push(scope + ' ' + s.title + ' 分工越界：' + s.duty);
        if (s.levelNum > 8) errors.push(scope + ' ' + s.title + ' 级别超过正部级');
      }));
      /* 县级市委书记正处、省委书记正部等机构规格 */
      const _ec = DIVADAPT.posCodes({ province: prov, city: city, county: county });
      const _ecode = scope === 'province' ? _ec.provinceCode : scope === 'city' ? _ec.cityCode : _ec.countyCode;
      const _ecadre = _ecode && DIVISION.get(_ecode) ? DIVISION.get(_ecode).cadreLevel : null;
      const expectTop = { '正部级': 8, '副部级': 7, '正厅级': 6, '副厅级': 5, '正处级': 4 }[_ecadre] || (scope === 'province' ? 8 : scope === 'city' ? 6 : 4);
      if (t.byKey.sec.levelNum !== expectTop) errors.push(scope + ' 党委书记级别应为 ' + REG.levelName(expectTop) + '，实际 ' + t.byKey.sec.level);
      if (t.byKey.govHead.levelNum !== expectTop) errors.push(scope + ' 政府正职级别应为 ' + REG.levelName(expectTop) + '，实际 ' + t.byKey.govHead.level);
    });
    /* 直接领导链：县级市委书记→地市市委书记→省委书记 */
    const dLeader = REG.seatLeader(g, teams.district.byKey.sec);
    if (!dLeader || dLeader.personId !== (city && county === city ? teams.province : teams.city).byKey.sec.personId)
      errors.push('区县党委书记直接领导不是地市党委书记');
    const cLeader = REG.seatLeader(g, teams.city.byKey.sec);
    if (!cLeader || cLeader.personId !== teams.province.byKey.sec.personId)
      errors.push('地市党委书记直接领导不是省委书记');
    return { teams, errors };
  };

  REG.selfcheck = function (g) {
    const items = [];
    const add = (id, name, errors) => items.push({ id, name, pass: !errors.length, errors });
    const pos = (g.player && g.player.position) || {};
    const audit = REG.audit(g);
    add(1, '唯一职务重复任职', audit.errors.filter(e => /唯一岗位|同时占|级别/.test(e)));
    /* 2 跨页面同 personId */
    const e2 = [];
    try {
      if (window.GW) {
        ['province','city','district'].forEach(scope => {
          const d = GW.data(g, scope);
          const team = audit.teams[scope];
          (d.leaders || []).forEach(l => {
            if (l.vacant) {
              if (l.personId || l.name) e2.push(scope + ' 政府网站空缺位 ' + l.post + ' 仍带假人物');
              return;
            }
            if (!l.personId) { e2.push(scope + ' 政府网站领导 ' + l.post + ' 无 personId'); return; }
            const seat = team.byKey[l.postKey];
            if (!seat || seat.personId !== l.personId)
              e2.push(scope + ' 政府网站 ' + l.post + ' ' + l.name + ' 与底册不一致');
          });
        });
      }
      if (window.RANKV) {
        const list = RANKV.build(g.seed, g);
        const hlSec = list.find(x => x.province === pos.province && /书记/.test(x.post) && x.postKey === 'sec');
        const hlGov = list.find(x => x.province === pos.province && x.postKey === 'govHead');
        if (hlSec && hlSec.personId !== audit.teams.province.byKey.sec.personId)
          e2.push('排行榜本省党委书记与底册不一致：' + hlSec.name + ' vs ' + audit.teams.province.byKey.sec.name);
        if (hlGov && hlGov.personId !== audit.teams.province.byKey.govHead.personId)
          e2.push('排行榜本省政府正职与底册不一致');
        if (list.some(x => /正国|副国|国家级正职|国家级副职/.test(x.post + x.tierName)))
          e2.push('排行榜仍有正国/副国层级');
      }
      const direct = REG.playerLeader(g);
      if ((g.player.level || 0) === 0 && direct && /办公室主任/.test(direct.title || '') && !/办公室/.test(pos.sec || ''))
        e2.push('科员直接领导仍是办公室主任：' + direct.name + ' ' + direct.title);
    } catch (err) { e2.push('跨页面检查异常：' + err.message); }
    add(2, '人物卡/组织架构/排行榜/政府网站同 personId', e2);
    /* 3 日期 */
    const e3 = [];
    const today = { y: g.year || 2024, mo: g.month || 1, d: g.day || 1 };
    const fut = s => { const dt = parseDate(s); return dt && (dt.y > today.y || (dt.y === today.y && (dt.mo > today.mo || (dt.mo === today.mo && dt.d > today.d)))); };
    (g.news || []).forEach(n => { if (fut(n.date)) e3.push('未来动态：' + n.date + ' ' + String(n.t).slice(0, 24)); });
    ((g.player && g.player.salaryLog) || []).forEach(x => { if (fut(x.date)) e3.push('未来工资记录：' + x.date); });
    try {
      if (window.GW) ['province','city','district'].forEach(scope => {
        const d = GW.data(g, scope);
        (d.news || []).forEach(n => { if (fut(n.date)) e3.push(scope + ' 政府网站未来新闻：' + n.date + ' ' + n.title); });
        (d.msgs || []).forEach(m => {
          if (fut(m.date)) e3.push(scope + ' 政府网站未来留言：' + m.date + ' ' + m.title);
          if (m.status === '已办结' && !(m.reply && m.reply.length >= 12)) e3.push(scope + ' 留言已办结但无办理结果：' + m.title);
        });
        const seenT = new Set();
        (d.news || []).forEach(n => { const k = n.title + '|' + n.date; if (seenT.has(k)) e3.push(scope + ' 政府网站通知重复：' + n.title); seenT.add(k); });
      });
    } catch (err) { e3.push('日期检查异常：' + err.message); }
    add(3, '未来新闻/留言/工资日期', e3.slice(0, 20));
    /* 4 数据口径 */
    const e4 = [];
    if (!isFinite(g.finance) || g.finance < 0) e4.push('财政余额异常：' + g.finance);
    try {
      if (window.__coreData) {
        const cd = window.__coreData();
        if (Math.abs(cd.balance - g.finance) > 0.001) e4.push('核心数据财政余额与底部不一致：' + cd.balance + ' vs ' + g.finance);
        if (!cd.label) e4.push('核心数据未标注统计口径');
      }
    } catch (err) { e4.push('数据口径检查异常：' + err.message); }
    add(4, '各页面财政/人口/GDP 口径一致', e4);
    /* 5 任务事务性（克隆模拟，不改存档） */
    const e5 = [];
    try {
      const clone = JSON.parse(JSON.stringify(g));
      delete clone.metrics; delete clone.player.metrics;
      clone.player.ap = 6;
      if (!clone.player.tasks || !clone.player.tasks.length) TASK.init(clone, clone.player.level || 0);
      clone.player.tasks.forEach(t => {
        t.done = 0;
        const apBefore = clone.player.ap, examBefore = clone.player.examPts || 0;
        const r = TASK.run(clone, t.id);
        if (!r.ok) { e5.push('任务 ' + t.name + ' 执行失败：' + r.msg); return; }
        if (clone.player.ap !== apBefore - t.ap) e5.push('任务 ' + t.name + ' 行动点扣减不一致');
        if (t.done !== 1) e5.push('任务 ' + t.name + ' 进度未同步：done=' + t.done);
        if ((clone.player.examPts || 0) < examBefore) e5.push('任务 ' + t.name + ' 考察分异常回退');
      });
      /* 异常回滚：构造必崩奖励，确认不扣点不推进 */
      const c2 = JSON.parse(JSON.stringify(g));
      c2.player.ap = 6;
      c2.player.tasks = [{ id: 0, name: '异常注入任务', need: 2, done: 0, ap: 1, unit: '件', reward: { exam: 4, __boom: 1 }, routine: true }];
      const apB = c2.player.ap;
      const r2 = TASK.run(c2, 0);
      if (r2.ok && c2.player.tasks[0].done !== 1) e5.push('异常注入任务进度不一致');
      if (!r2.ok && (c2.player.ap !== apB || c2.player.tasks[0].done !== 0)) e5.push('任务异常后半执行：行动点/进度未回滚');
    } catch (err) { e5.push('任务事务检查异常：' + err.message); }
    add(5, '任务报错/重复扣点/半执行', e5);
    /* 6 可玩岗位完整循环 */
    const e6 = [];
    try {
      POSTSYS.LINE_ORDER.forEach(k => {
        const L = POSTSYS.LINES[k];
        if (!L.tasks || L.tasks.length < 4) e6.push(L.name + ' 专属办件不足 4 项');
        if (!L.events || L.events.length < 2) e6.push(L.name + ' 专属事件不足 2 项');
        if (!L.kpi || !L.kpi.length) e6.push(L.name + ' 无考核指标');
        if (!L.risk) e6.push(L.name + ' 无专属风险');
        if (!L.promo) e6.push(L.name + ' 无晋升去向');
        if (!L.perm) e6.push(L.name + ' 无建设权限定义');
        (L.cases || []).forEach((cs, i) => {
          if (!cs.from || !cs.facts || !cs.options || cs.options.length < 2)
            e6.push(L.name + ' 办件 ' + (i + 1) + ' 详情不完整（来文/案情/选项）');
        });
        if (!L.cases || L.cases.length < 4) e6.push(L.name + ' 办件详情不足 4 件');
      });
      const retained = REG.retainedCount();
      const cfg = window.JOBPOOL_CONFIG && window.JOBPOOL_CONFIG.retainedPosts;
      if (cfg !== retained) e6.push('激活页岗位数 ' + cfg + ' 与实际保留岗位 ' + retained + ' 不一致');
    } catch (err) { e6.push('岗位完整性检查异常：' + err.message); }
    add(6, '每可玩岗位专属办件/事件/考核/风险/晋升去向', e6);
    /* 7 非建设岗位越权 */
    const e7 = [];
    try {
      ['org','police','discipline'].forEach(line => {
        const fake = JSON.parse(JSON.stringify(g));
        fake.player.level = 4;
        fake.player.position = Object.assign({}, pos, {
          org: line === 'org' ? '市委组织部' : line === 'police' ? '市公安局' : '市纪委监委',
          sec: '综合科', title: line === 'org' ? '组织部部长' : line === 'police' ? '公安局局长' : '纪委书记', line,
        });
        const pc = POSTSYS.classify(fake);
        if (pc.canBuild || pc.perm !== 'none') e7.push(POSTSYS.LINES[line].name + ' 建设权限应为 none，实际 ' + pc.perm);
        if (window.GOV_SCOPE && GOV_SCOPE(fake).canBuild) e7.push(POSTSYS.LINES[line].name + ' 地图 canBuild 为真');
        if (REG.canProcure(fake)) e7.push(POSTSYS.LINES[line].name + ' 误判有采购决定权');
      });
      const clerk = JSON.parse(JSON.stringify(g));
      clerk.player.level = 0;
      clerk.player.position = Object.assign({}, pos, { org: '市委组织部', sec: '监督管理科', title: '科员', line: 'org' });
      if (REG.canProcure(clerk)) e7.push('组织部科员误判有采购/充电设施决定权');
    } catch (err) { e7.push('权限检查异常：' + err.message); }
    add(7, '非建设岗位越权建设/采购', e7);
    /* 8 手机横向溢出 */
    const e8 = [];
    try {
      const sw = document.documentElement.scrollWidth, iw = window.innerWidth;
      if (sw > iw + 1) e8.push('横向溢出：scrollWidth=' + sw + ' > innerWidth=' + iw);
    } catch (err) { e8.push('溢出检查异常：' + err.message); }
    add(8, '手机横向溢出（390px）', e8);
    /* 9-12 兼任/机构层级/顶部职务/结婚年龄（CONC 增补） */
    const extra = window.CONC && CONC.auditExtra ? CONC.auditExtra(g) : { 9: [], 10: [], 11: [], 12: [] };
    add(9, '机构名层级模板/人物字段单一数据源', extra[9] || []);
    add(10, '兼任兼容性与唯一岗位', extra[10] || []);
    add(11, '顶部职务一致/试用期一年', extra[11] || []);
    add(12, '结婚法定年龄/候选相称', extra[12] || []);
    add(13, '感情家庭/NPC婚姻持久化/任职回避', extra[13] || []);
    add(14, '开局选岗扩充（公安单元/岗位数/单元闭环/无编造地名/选岗几何）',
      window.ENTRYJOBS ? ENTRYJOBS.auditSelf(g) : ['ENTRYJOBS 模块未加载']);
    return items;
  };
  REG.openSelfCheck = function (g) {
    const items = REG.selfcheck(g);
    const fails = items.filter(x => !x.pass);
    const html = '<p class="sm dim" style="margin:0 0 10px">只读诊断：不绕激活、不改存档、不给岗位/卡密。' +
      '当前场景：' + ((g.player.position || {}).province || '') + '·' + ((g.player.position || {}).city || '') + '·' +
      ((g.player.position || {}).county || '') + ' ' + ((g.player.position || {}).org || '') + ' ' +
      ((g.player.position || {}).title || '') + '，游戏日期 ' + g.year + '-' + g.month + '-' + g.day + '。</p>' +
      (fails.length
        ? '<div style="border:1px solid #e0b8b2;background:#fff8f7;border-radius:10px;padding:10px 12px;margin-bottom:10px">' +
          '<b style="color:#a5463e">错误清单（' + fails.length + ' 项未通过）</b>' +
          fails.map(f => '<div style="margin-top:6px;font-size:12.5px"><b>' + f.id + '. ' + f.name + '</b>' +
            f.errors.map(e => '<div style="color:#7a3a34;margin-left:14px">· ' + e + '</div>').join('') + '</div>').join('') + '</div>'
        : '<div style="border:1px solid #9fc4a9;background:#f2f9f4;border-radius:10px;padding:10px 12px;margin-bottom:10px;color:#2f6b45"><b>' + items.length + ' 项自检全部通过。</b></div>') +
      items.map(x => '<div style="display:flex;gap:8px;padding:6px 0;border-bottom:1px dotted var(--line);font-size:13.5px">' +
        '<span style="color:' + (x.pass ? '#269E7A' : '#E45761') + ';font-weight:400">' + (x.pass ? '✓' : '✕') + '</span>' +
        '<span>' + x.id + '. ' + x.name + (x.pass ? '' : '（' + x.errors.length + ' 条错误）') + '</span></div>').join('');
    if (window.__modal) window.__modal('开发自检（只读）', html, [{ n: '关闭', c: 'primary' }]);
    else if (window.modal) window.modal('开发自检（只读）', html, [{ n: '关闭', c: 'primary' }]);
    return items;
  };
  /* 设置页连点版本号进入自检（测试模式） */
  let verClicks = 0, verTimer = null;
  document.addEventListener('click', function (e) {
    if (!e.target || e.target.id !== 'setVersion') return;
    verClicks++;
    clearTimeout(verTimer);
    verTimer = setTimeout(() => { verClicks = 0; }, 2500);
    if (verClicks >= 5) {
      verClicks = 0;
      if (window.G) REG.openSelfCheck(window.G);
    }
  });
  if (document.readyState !== 'loading') REG.syncJobCount();
  else document.addEventListener('DOMContentLoaded', () => REG.syncJobCount());
})();

;
/* ============================================================
   仕途 · 组织架构（照搬参考站四列结构）
   四列：党委系统 / 行政系统 / 人大 / 政协
   每列：主席 → 席位卡（头像+姓名+职务+分管+职级） → 下设机构
   ============================================================ */
(function () {
  'use strict';
  const OX = {};
  window.__orgOpen = window.__orgOpen || {};
  window.ORGX2 = OX;

  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const hsh = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); };
  const sd = k => { let s = hsh(k) || 1; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };

  const SUR = ['高','崔','丁','赵','唐','沈','郭','曹','周','肖','林','罗','李','王','张','刘','陈','杨','黄','吴','徐','孙','马','朱'];
  const GIV = ['彬刚','平鹏','远勇','睿涛','旭浩','斌宇','凯鹏','伟旭','文涛','丹欣','超','磊','嘉','明志','建华','国强','海峰','志明'];
  const FACTION = ['高校科研背景', '组织人事经历', '综合经历', '改革试点经历', '本地成长经历', '军转经历', '工程技术背景'];
  const MAJOR = ['工程技术', '农林', '经济', '法律', '公共管理', '教育', '医学', '中文', '计算机', '财政金融'];
  const GROWTH = ['基层经历', '机关经历', '国企经历', '乡镇经历', '企业经历', '高校经历'];
  const EDU = ['本科', '硕士', '博士'];


  /* 用 window 上的全局变量，避免闭包内变量在重建时读不到 */

  /* ---------------- 建四列数据 ---------------- */
  OX.build = function (g, forceScope) {
    /* 唯一人物底册：组织架构直接引用 REG.team，与人物卡/直接领导/
       政府网站/排行榜/新闻同一 personId，不再各页面随机造人。
       唯一岗位（书记/政府正职/纪委书记等）党委列与行政列/纪委列同一人。 */
    const p = g.player;
    const lv = p.level || 0;
    const auto = lv >= 7 ? 'province' : lv >= 5 ? 'city' : 'district';
    const scope = forceScope || window.__orgViewScope || auto;
    const team = REG.team(g, scope);
    const out = { key: 'reg|' + scope + '|' + team.path, scope, area: team.area,
      cols: team.cols, byKey: team.byKey, A: team.A };
    g.__orgX2 = out;
    return out;
  };

  /* ---------------- 渲染 ---------------- */
  OX.render = function (g) {
    let x = OX.build(g);
    if (!x) return '<p class="sm dim">组织架构未加载</p>';
    const _tl = DIVADAPT.tierLabels(g.player.position || {});
    const lvNames = { province: _tl[0], city: _tl[1], district: _tl[2] };
    const cnt = x.cols.reduce((a, c) => a + c.seats.length + c.depts.length, 0);
    window.__orgUnmarried = function (g, s) {
    if (!s || s.vacant || !s.name) return false;
    if (s.isPlayer || s.personId === 'player') return false;
    var _psex = (g.player && g.player.sex) || '男';
    var _want = _psex === '女' ? '男' : '女';
    if (s.sex && s.sex !== _want) return false;
    if (!s.sex) return false;
    if (!window.ROM || !ROM.maritalOf) return false;
    return ROM.maritalOf(g, s) === '单身';
  };
    const head =
      '<div class="orgAreaFull" style="padding:7px 12px;margin-bottom:6px;border:1px solid #E7E0D4;border-radius:12px;background:#FBF7EE">' +
      '<div style="font-size:17px;font-weight:400;color:#2F2A33;line-height:1.3">' + esc(x.area || '') + '</div>' +
      '<div style="font-size:12.5px;color:#8A827B;margin-top:2px">' +
      (window.__vacView ? '岗位动态' : window.__orgTable ? '含权量表' : '组织架构') +
      ' · 点‹返回回组织架构</div></div>' +
      '<div class="orgFilter" id="orgFilter">' +
        '<div class="orgCrumbRow"><button type="button" class="orgBackBtn" data-orgback="1" aria-label="返回上一级">‹ 返回</button>' +
        '<div class="orgPath"><b>组织架构</b> / ' + esc(x.area || '') + ' / ' +
        (window.__vacView ? '岗位动态' : window.__orgTable ? '含权量表' : '全部') + '</div>' +
        '<button type="button" class="orgCloseBtn" data-orgclose="1" aria-label="关闭组织架构回任务页">✕</button></div>' +
        '<div class="orgFilterRow">' +
          DIVADAPT.tierLabels(g.player.position || {}).map((n, i) =>
            '<button class="btn sm ' + (x.scope === ['province','city','district'][i] ? 'primary' : '') + '" ' +
            'data-orglvv="' + ['province','city','district'][i] + '">' + n + '</button>').join('') +
          '<button class="btn sm ' + (!window.__orgViewScope ? 'primary' : '') + '" data-orglvv="auto">跟随职级</button>' +
          '<button class="btn sm" data-unmarried="1" style="margin-left:auto;min-height:44px" title="私人关系视图，政府网站不出现">未婚</button>' +
        '</div>' +
      '</div>';

    if (window.__vacView && window.VAC) return head + VAC.page(g);
    /* ---- 含权量表模式 ---- */
    if (window.__orgTable) {
      const rows = [];
      x.cols.forEach(col => {
        col.seats.forEach(s => rows.push({ seat: s.title, level: s.level, col: col.title, name: s.name, pid: s.personId }));
        col.depts.forEach(dp => { if (dp.head) rows.push({ seat: dp.name + '·负责人', level: dp.head.level || '', col: col.title, name: dp.head.name, pid: dp.head.personId });
          dp.secs.forEach(sc => rows.push({ seat: dp.name + '·' + sc.name, level: sc.rank, col: col.title, name: sc.head, pid: sc.person && sc.person.personId })); });
      });
      rows.sort((a, b) => (b.level.length - a.level.length));
      const lvWeight = { '正部级': 100, '副部级': 85, '正厅级': 70, '副厅级': 58, '正处级': 45, '副处级': 33, '正科级': 22, '副科级': 14, '科员': 6 };
      return '<div class="card">' +
        '<div class="ch"><span class="ic">构</span><h3>含权量表</h3>' +
          '<span class="tail">' + x.area + ' · 按职务名 + 职级 + 类别列一张表</span></div>' +
        '<div style="display:flex;align-items:center;gap:6px;margin-bottom:10px">' +
          '<button class="btn sm primary" data-orgtable="1" style="font-size:11px">返回组织架构</button>' +
          '<span class="sm dim" style="font-size:11px">共 ' + rows.length + ' 个岗位</span></div>' +
        '<div style="display:flex;padding:5px 9px;font-size:11px;color:#8a8a94;border-bottom:1px solid #e6dcc8">' +
          '<span style="flex:1">职务名</span><span style="width:96px">职级</span>' +
          '<span style="width:64px">权重</span><span style="width:90px">所属</span><span style="width:70px">在任</span></div>' +
        '<div style="max-height:60vh;overflow:auto">' + rows.map(rw => {
          const w = lvWeight[rw.level] || 6;
          return '<div style="display:flex;align-items:center;padding:3px 9px;font-size:11px;border-bottom:1px dotted rgba(91,59,111,.1)">' +
            '<span style="flex:1;color:#3a3548">' + rw.seat + '</span>' +
            '<span style="width:96px;color:#5b3b6f">' + rw.level + '</span>' +
            '<span style="width:64px;color:' + (w >= 70 ? '#8b2020' : w >= 40 ? '#8a6a33' : '#7a7186') + ';font-weight:400">' + w + '</span>' +
            '<span style="width:90px;color:#7a7186;font-size:11px">' + rw.col + '</span>' +
            '<span style="width:70px">' + (rw.pid ? '<b data-relperson="' + encodeURIComponent(rw.pid) + '" style="color:#6C5CE7;cursor:pointer;text-decoration:underline dotted">' + rw.name + '</b>' : rw.name) + '</span></div>';
        }).join('') + '</div></div>';
    }

    const colHtml = x.cols.map(col => {
      const isMine = col.depts.some(d => d.mine);
      /* 席位卡：只留关键信息，完整分工/兼任/学历/履历在人物卡 */
      const shortTitle = t => String(t || '')
        .replace(/中央委员、|中央候补委员、/g, '')
        .replace(/[^、]*委常委、/g, '')
        .replace(/、党组成员/g, '')
        .replace(/兼[^、]*政府(省长|市长|县长|区长)/g, '、$1')
        .replace(/、党组书记/g, '')
        .trim();
      const usedAv = new Set();
      const seatCard = s => {
        const vacPost = window.VAC ? VAC.seatPost(g, x.scope, s) : null;
        const vac = (vacPost && (vacPost.status === '空缺' || vacPost.status === '空缺但有人主持工作')) ||
          (window.PERSON && window.PERSON.vacancies(g)[window.PERSON.vacKey(g, s.title)]) ||
          (g.vacancy && g.vacancy.job && g.vacancy.job.title === s.title);
        if (vac) {
          const vp = (vacPost && (vacPost.status === '空缺' || vacPost.status === '空缺但有人主持工作')) ? vacPost : null;
          return '<button class="orgCard orgVac" data-orgvac="' + encodeURIComponent(vp ? vp.postId : s.title) + '">' +
            '<span style="width:48px;height:56px;border-radius:8px;border:1px dashed #C9CDD6;display:grid;place-items:center;color:var(--warning);font-weight:400;font-size:13.5px;flex:none;background:#fffdf5">空缺</span>' +
            '<span style="min-width:0;flex:1"><span style="display:flex;gap:6px;align-items:center">' +
              '<span class="nm">空缺</span><span class="lv">' + s.level + '</span></span>' +
              '<span class="tt">' + shortTitle(s.title) + ' <span class="orgVacTag">空缺</span></span>' + /* B39 */
              '<span class="sub">' + (vp ? ('空缺于 ' + vp.vacDate + ' · ' + vp.vacReason +
                (vp.hostName ? '<br>由' + vp.hostTitle + vp.hostName + '主持工作（非正式任职）' : '') +
                '<br>点看岗位职责与任职资格') : '职数空缺 · 点看岗位信息') + '</span></span></button>';
        }
        let avIdx = window.AV && AV.idxOf ? AV.idxOf(s.name) : 0;
        const bandKey = (s.sex || '') + ':' + (s.age < 40 ? 0 : s.age < 55 ? 1 : 2) + ':';
        let guard = 0;
        while (usedAv.has(bandKey + avIdx) && guard++ < 6) avIdx = (avIdx + 1) % 6;
        usedAv.add(bandKey + avIdx);
        return '<button class="orgCard' + (s.isPlayer ? ' sel isPlayerCard' : '') + '" data-orgperson="' + encodeURIComponent(s.name) +
          '" data-title="' + encodeURIComponent(s.title) + '" data-avidx="' + avIdx + '">' +
          (window.AV ? AV.box(s.name, { size: 48, height: 56, sex: s.sex, age: s.age, idx: avIdx, me: !!s.isPlayer }) : '') +
          '<span style="min-width:0;flex:1">' +
            '<span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
              '<span class="nm">' + s.name + (s.isPlayer ? '<span class="youBadge">你</span>' : '') + '</span>' +
              '<span class="lv">' + s.level + '</span>' +
              (s.seatRole === '兼任' ? '<span class="lv" style="background:#fdf0e8;color:#a5463e">兼任</span>' : '') +
              (s.isPlayer ? '<span class="lv" style="background:var(--primary-light);color:var(--primary)">主职' +
                (s.concurrentPosts && s.concurrentPosts.length ? ' · 兼任：' + s.concurrentPosts.map(c => c.title).join('、') : '') + '</span>'
                : '') +
              '</span>' +
            '<span class="tt">' + shortTitle(s.title) + '</span>' +
            '<span class="sub">' + s.age + '岁 · ' + (s.major || '公共管理') + '专业' + (window.ROM ? ROM.seatTag(g, s) : '') + '</span>' +
          '</span></button>';
      };
      col.__seatsView = col.seats.slice();

      /* 机构卡 */
      const deptCard = d => {
        const k = col.key + '|' + d.name;
        const opened = window.__orgOpen[k];
        return '<div data-orgdeptwrap="1" style="border:1px solid #e8e0d0;border-radius:8px;background:#fffdfa;overflow:hidden;' +
          (d.mine ? 'border-color:#e0c37a;background:#fffbf0;' : '') + '">' +
          '<div data-orgdept="' + k + '" style="display:flex;align-items:center;gap:5px;padding:5px 8px;cursor:pointer;font-size:11px">' +
            '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;' +
              (d.mine ? 'font-weight:400;color:#8a6a33' : '') + '">' + d.name + '</span>' +
            (d.mine ? '<span style="font-size:11px;background:#fdf4e4;color:#8a6a33;border-radius:3px;padding:0 3px">你在这</span>' : '') +
            (d.head ? '<span data-depthead="' + encodeURIComponent(d.head.name) + '" data-deptname="' + encodeURIComponent(d.name) +
              '" title="点开负责人人物卡" style="display:inline-flex;align-items:center;gap:3px;font-size:11px;color:#6C5CE7;cursor:pointer;flex:none;max-width:52%;overflow:hidden;white-space:nowrap;min-height:32px">' +
              (window.AV ? AV.box(d.head.name, { size: 20, height: 23, sex: d.head.sex, age: d.head.age, personId: d.head.personId }) : '') +
              '<span style="text-decoration:underline dotted">负责人 ' + d.head.name +
              (d.head.deptRole === '兼任' ? '（兼任）' : '') + (d.head.isPlayer ? '（你·主职）' : '') + '</span></span>' : '') +
            '<span style="font-size:11px;color:#a89878;flex:none">内设 ' + d.secs.length + '</span>' +
            '<span style="font-size:11px;color:#8a8a94;flex:none">' + (opened ? '收起' : '展开') + '</span>' +
          '</div>' +
          (opened ? '<div style="padding:0 8px 6px 16px">' + d.secs.map(s =>
            '<button data-orgsecperson="' + encodeURIComponent(s.head) + '" data-secname="' + encodeURIComponent(s.name) + '" ' +
              'data-sectitle="' + encodeURIComponent(d.name + '·' + s.name + '·' + s.post) + '" ' +
              'style="display:flex;align-items:center;gap:4px;padding:2px 0;font-size:11px;border:0;border-top:1px dotted #efe7d6;' +
              'background:transparent;width:100%;text-align:left;cursor:pointer">' +
              '<span style="color:#b9a6cc">└</span>' +
              (window.AV ? AV.box(s.head, { size: 20, height: 23 }) : '') +
              '<span style="color:#5b3b6f">' + s.head + '</span>' +
              '<span style="color:#a89878">' + s.post + '</span>' +
              '<span style="color:#3a3548">' + s.name + '</span>' +
              '<span style="margin-left:auto;color:#b0a288">' + s.rank + '</span>' +
            '</button>').join('') + '</div>' : '') +
        '</div>';
      };

      const collapsed = window.__orgSecClosed && window.__orgSecClosed[col.key];
      return '<section>' +
        '<div class="orgSecHd" data-orgsec="' + col.key + '">' +
          '<b>' + col.title + '</b><span class="cnt">' + col.sys + ' · ' + (col.seatLabel || '') +
          ' ' + col.seats.length + ' 人 · 下设 ' + col.depts.length + ' 个机构</span>' +
          (isMine ? '<span class="lv" style="font-size:11px;background:var(--primary-light);color:var(--primary);border-radius:6px;padding:1px 6px">你在这条线上</span>' : '') +
          '<span style="margin-left:auto;color:var(--text-sub)">' + (collapsed ? '展开' : '折叠') + '</span></div>' +
        (collapsed ? '' :
          '<div class="orgGrid">' + (col.__seatsView || col.seats).map(seatCard).join('') + '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;margin:10px 0 5px">' +
            '<span class="sm dim">下设机构（点机构展开内设科室）</span>' +
            '<button data-orgall="' + col.key + '" class="btn sm" style="margin-left:auto;min-height:36px">全部展开/收起</button>' +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:4px">' + col.depts.map(deptCard).join('') + '</div>') +
      '</section>';
    }).join('');

    return '<div class="card">' +
      '<div class="ch"><span class="ic">构</span><h3>组织架构</h3>' +
        '<span class="tail">' + g.year + '年' + g.month + '月' + g.day + '日 · ' + x.area +
          ' · ' + (x.scope === 'province' ? '省委 · 省政府 · 省人大 · 省政协 · 省纪委监委 · 两院'
                : x.scope === 'city' ? '市委 · 市政府 · 市人大 · 市政协 · 纪委监委 · 两院'
                : '四大班子 · 纪委监委 · 两院 · 群团 · 街镇') + '</span></div>' +
      head +
      '<div style="padding:0 2px">' + colHtml + '</div>' +
    '</div>';
  };

  /* ---------------- 绑定 ---------------- */
  OX.bind = function (g) {
    if (!window.__orgDelegated) {
      window.__orgDelegated = true;
      document.addEventListener('click', function (e) {
        var el = e.target && e.target.closest
          ? e.target.closest('[data-orgperson],[data-orgsecperson],[data-orgdept],[data-orgall]')
          : null;
        if (!el || el.onclick || !window.G) return;
        OX.bind(window.G);
        if (el.onclick) {
          e.preventDefault(); e.stopPropagation();
          el.onclick.call(el, e);
        }
      }, true);
    }
    document.querySelectorAll('[data-orglvv]').forEach(b => b.onclick = () => {
      const v = b.dataset.orglvv;
      window.__orgViewScope = v === 'auto' ? null : v;
      window.__orgOpen = {};
      g.__orgX2 = null;
      g.__orgX = null;
      window.__render && window.__render();
    });
    document.querySelectorAll('[data-orgdept]').forEach(b => b.onclick = () => {
      const k = b.dataset.orgdept;
      window.__orgOpen[k] = !window.__orgOpen[k];
      window.__render && window.__render();
    });
    document.querySelectorAll('[data-orgall]').forEach(b => b.onclick = () => {
      const ck = b.dataset.orgall;
      const x = OX.build(g);
      const col = x.cols.find(c => c.key === ck);
      if (!col) return;
      const allOpen = col.depts.every(d => window.__orgOpen[ck + '|' + d.name]);
      col.depts.forEach(d => { window.__orgOpen[ck + '|' + d.name] = !allOpen; });
      window.__render && window.__render();
    });
    document.querySelectorAll('[data-orgperson]').forEach(b => b.onclick = function () {
      const name = decodeURIComponent(b.dataset.orgperson || '');
      const title = b.getAttribute('data-title') ? decodeURIComponent(b.getAttribute('data-title')) : '';
      const x = OX.build(g);
      let found = null;
      if (x) x.cols.forEach(c => c.seats.forEach(s => {
        if (!found && s.name === name && (!title || s.title === title)) found = s;
      }));
      if (x) x.cols.forEach(c => c.seats.forEach(s => { if (!found && s.name === name) found = s; }));
      if (!found) { if (window.__toast) __toast('未找到「' + name + '」的人物档案'); return; }
      const actHtml = window.renderActionBar ? renderActionBar(g, found) : '';

      /* 直接领导/下属：统一底册岗位链（县级市→地市→省），不按职级猜 */
      let superior = null, subs = [];
      try {
        const lead = REG.seatLeader(g, found);
        if (lead) superior = lead.none ? { none: true, title: lead.title } : lead;
        if (x) x.cols.forEach(c => c.seats.forEach(s2 => {
          if (s2.personId === found.personId) return;
          const l2 = REG.seatLeader(g, s2);
          if (l2 && l2.personId === found.personId && !subs.some(u => u.personId === s2.personId))
            subs.push({ name: s2.name, title: s2.title, personId: s2.personId });
        }));
      } catch (e) {}
      if (!superior) superior = { none: true, title: '上级党委（组织关系在上级党委）' };

            if (window.openPersonCard) window.openPersonCard(found, {
        area: x ? x.area : '', scope: x ? x.scope : '', province: (g.player.position || {}).province || '',
        city: (g.player.position || {}).city || '', moves: [],
        archivePlace: window.__archivePlaceOf(x ? x.area : '', x ? x.scope : ''),
        orgRelation: window.__partyShortOf(x ? x.area : '', x ? x.scope : ''),
        superior: superior, subordinates: subs.slice(0, 10),
        actions: actHtml,
        onAction: function (act, per) {
          if (window.ROM && ROM.guardPersonnel(g, found, act)) return;
          window.__closeModal && window.__closeModal();
          if (act === 'promote' || act === 'transfer') { window.__openJobPicker && window.__openJobPicker(per.id, act, { name: per.name, title: per.title, dept: per.title, faction: per.faction, sex: per.sex }); }
          else if (act === 'fire') { window.__doFire && window.__doFire(per.id, { name: per.name, title: per.title, faction: per.faction, sex: per.sex }); }
          else if (act === 'recall') { window.__doRecall && window.__doRecall(per.id, { name: per.name, title: per.title, faction: per.faction, sex: per.sex }); }
          else if (act === 'suggest') { window.__doSuggest && window.__doSuggest(per.id, { name: per.name, title: per.title, faction: per.faction, sex: per.sex }); }
        },
      });
    });
    /* 内设科室人员 → 档案卡 */
    document.querySelectorAll('[data-orgsecperson]').forEach(b => b.onclick = function (ev) {
      ev.stopPropagation();
      const name = decodeURIComponent(b.getAttribute('data-orgsecperson') || '');
      const secName = b.getAttribute('data-secname') ? decodeURIComponent(b.getAttribute('data-secname')) : '';
      const title = b.getAttribute('data-sectitle') ? decodeURIComponent(b.getAttribute('data-sectitle')) : '';
      /* 内设科室负责人：底册同一人；直接领导 = 本部门负责人 */
      const pos3 = g.player.position || {};
      const county3 = pos3.county || '', city3 = pos3.city || '', prov3 = pos3.province || '';
      let person = null, superior2 = null, subs2 = [];
      const xx = OX.build(g);
      if (xx) xx.cols.forEach(c => c.depts.forEach(d => {
        d.secs.forEach(sc => {
          if (!person && sc.head === name && (!secName || sc.name === secName)) {
            person = Object.assign({}, sc.person, { title: d.name + '·' + sc.title, supervise: '主持' + sc.name + '全面工作' });
            superior2 = d.head;
            subs2 = d.secs.filter(o => o.head !== name).slice(0, 8)
              .map(o => ({ name: o.head, title: d.name + '·' + o.title }));
          }
        });
      }));
      if (!person) { var _same = (window.FIX ? FIX.byName(g, name, title) : null); person = _same || { name: name, title: title, lv: 1, levelNum: 1, level: '副科级', edu: '本科', growth: '综合经历', faction: '综合经历', supervise: '', isStaff: true, __unknownIdentity: true }; }
      if (!superior2) superior2 = { none: true, title: '本部门负责人' };
      const scope3 = xx ? xx.scope : 'district';
      const area3 = xx ? xx.area : county3;
      person.area = area3; person.scope = scope3;
      /* 分管下属只限本机构隶属：本科室副职与干部，不混其他机构人员 */
      subs2 = [{ name: '本科室副职', title: (person.secName || secName) + '副职（本机构）' },
               { name: '本科室干部', title: (person.secName || secName) + '一级主任科员（本机构）' }];
      const actHtml2 = window.renderActionBar ? window.renderActionBar(g, person) : '';
      if (window.openPersonCard) window.openPersonCard(person, {
        area: area3, scope: scope3, province: prov3, city: city3,
        archivePlace: window.__archivePlaceOf(area3, scope3),
        orgRelation: window.__partyShortOf(area3, scope3),
        superior: superior2.none ? superior2 : { name: superior2.name,
          title: superior2.deptTitle || superior2.title, personId: superior2.personId },
        subordinates: subs2,
        moves: [],
        actions: actHtml2,
        onAction: function (act, per) {
          if (window.ROM && ROM.guardPersonnel(g, person, act)) return;
          window.__closeModal && window.__closeModal();
          const info = { name: per.name, title: per.title, faction: per.faction, sex: per.sex };
          if (act === 'promote' || act === 'transfer') { window.__openJobPicker && window.__openJobPicker(per.id, act, info); }
          else if (act === 'fire') { window.__doFire && window.__doFire(per.id, info); }
          else if (act === 'recall') { window.__doRecall && window.__doRecall(per.id, info); }
          else if (act === 'suggest') { window.__doSuggest && window.__doSuggest(per.id, info); }
        },
      });
    });
    document.querySelectorAll('[data-orgsec]').forEach(b => b.onclick = () => {
      window.__orgSecClosed = window.__orgSecClosed || {};
      window.__orgSecClosed[b.dataset.orgsec] = !window.__orgSecClosed[b.dataset.orgsec];
      window.__render && window.__render();
    });
    document.querySelectorAll('[data-orgvac]').forEach(b => b.onclick = () => {
      const t = decodeURIComponent(b.dataset.orgvac || '');
      const vac = g.vacancy;
      const body = vac && vac.job && vac.job.title === t
        ? '<p><b>' + vac.job.unit + '「' + (vac.job.title||vac.job.t||'副科级岗位') + '」</b>职数空缺（' + vac.reason + '）。</p>' +
          '<p class="sm dim">空缺岗位来自组织架构出缺（退休/调离/新设），不生成假人。符合八项条件者可经民主推荐、资格审查、组织考察、纪检意见、集体讨论、任前公示后任职；竞争者：' + vac.competitor.name + '。去「任务」页考核与晋升资格卡查看条件清单。</p>'
        : '<p><b>「' + t + '」</b>当前空缺。</p><p class="sm dim">职数空缺单独显示，不生成假人；任职须走完整程序。</p>';
      if (window.__modal) window.__modal('空缺岗位', body, [{ n: '知道了', c: 'primary' }]);
      else if (window.modal) modal('空缺岗位', body, [{ n: '知道了', c: 'primary' }]);
    });
    /* 含权量表切换 */
    document.querySelectorAll('[data-orgtable]').forEach(b => b.onclick = () => {
      window.__orgTable = !window.__orgTable;
      window.__render && window.__render();
    });
    if (window.bindVacancy) window.bindVacancy(g);
  };

  /* 兼容旧接口 */
  window.renderOrgPage = function (g) { return OX.render(g); };
  window.bindOrgPage = function (g) { OX.bind(g); };
})();

;
/* ============================================================
   仕途 · 政府网站（政府门户站）
   5 个栏目：首页 / 新闻中心 / 政务公开 / 政务服务 / 政民互动
   ============================================================ */
(function () {
  'use strict';
  const GW = {};
  window.GW = GW;

  const SUR = ['高','崔','丁','赵','唐','沈','郭','曹','周','肖','林','罗','李','王','张','刘','陈','杨','黄','吴'];
  const GIV = ['彬刚','平鹏','远勇','睿涛','旭浩','斌宇','凯鹏','伟旭','文涛','丹欣','超','磊','嘉','明志','建华'];
  const hsh = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); };
  const sd = k => { let s = hsh(k) || 1; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };
  const pk = (r, a) => a[Math.floor(r() * a.length)];

  const NAV = ['首页', '新闻中心', '政务公开', '政务服务', '政民互动'];

  /* 新闻库模板 */
  const NEWS = {
    要闻: [
      ['{P}委常委会召开会议 研究部署重点工作', '{C}办公室', '传达学习上级有关会议精神，研究{W}贯彻落实意见', 'red'],
      ['{P}人民政府常务会议听取经济运行情况汇报', '{C}办公室', '会议要求抓好稳增长各项政策落地，确保完成全年目标任务', 'red'],
      ['{P}委理论学习中心组举行集体学习', '{C}办公室', '围绕推动高质量发展开展专题研讨', 'red'],
      ['{P}召开安全生产工作会议', '{C}办公室', '部署重点行业领域风险隐患排查整治', 'red'],
    ],
    通知: [
      ['{P}{Q}城区部分路段实施临时交通管制', '{P}公安分局', '因管道施工，部分路段实行单向通行，请合理安排出行', 'blue'],
      ['{P}{Q}政务服务中心窗口调整公告', '{P}政务服务中心', '优化窗口设置，部分事项办理窗口调整，请留意', 'blue'],
      ['供电公司停电公告：部分区域计划停电', '{P}供电公司', '因线路检修，部分区域计划停电，请提前做好准备', 'blue'],
      ['{P}人民政府公报（本年第 12 期）', '{P}政府办公室', '本期收录政策文件 6 件、人事任免 2 件', 'blue'],
    ],
    公示: [
      ['关于公开征求《促进民营经济高质量发展实施意见》意见的公告', '{P}发展改革委', '反馈意见截止时间为公告发布后 30 日', 'gold'],
      ['关于公开征求《生活垃圾分类管理办法实施方案》意见的公告', '{P}城市管理局', '任何单位和个人均可提出意见建议', 'gold'],
      ['{P}干部任前公示', '{C}组织部', '对拟任职干部进行公示，公示期 5 个工作日', 'gold'],
      ['{P}机关事业单位公开招聘拟聘用人员公示', '{P}人力资源社会保障局', '公示期为 7 个工作日', 'gold'],
    ],
    领导活动: [
      ['主要领导调研重点项目建设情况', '{P}政府办公室', '实地察看项目进度，协调解决具体问题', 'gray'],
      ['分管领导走访慰问困难群众', '{P}民政局', '送去慰问品，详细了解生活状况', 'gray'],
      ['领导带队检查节前市场供应', '{P}商务局', '要求保障市场供应充足、价格稳定', 'gray'],
    ],
    财政: [
      ['{P}本年度财政预算执行情况', '{P}财政局', '一般公共预算收入同比增长，重点支出保障有力', 'green'],
      ['{P}本级政府性基金收支情况', '{P}财政局', '按规定公开政府性基金预算执行情况', 'green'],
      ['{P}地方政府债务限额及余额情况', '{P}财政局', '债务风险总体可控', 'green'],
    ],
    解读: [
      ['《优化营商环境条例》政策解读', '{P}发展改革委', '从准入、审批、监管等方面逐条解读', 'green'],
      ['关于稳就业政策措施的解读', '{P}人力资源社会保障局', '介绍就业补贴、技能培训等配套措施', 'green'],
      ['《城市更新管理办法》解读', '{P}住房和城乡建设局', '明确城市更新的范围、程序与资金保障', 'green'],
    ],
  };

  /* 政务服务事项 */
  const AFFAIRS = [
    { entry: '个人办事', items: [['社保卡申领', '即办'], ['住房公积金提取', '承诺'], ['居住证办理', '即办'], ['老年优待证', '即办'], ['户口迁移审批', '承诺']] },
    { entry: '企业办事', items: [['营业执照办理', '即办'], ['食品经营许可', '承诺'], ['建设项目环评审批', '承诺'], ['税务开业登记', '即办']] },
    { entry: '一件事一次办', items: [['新生儿出生一件事', '即办'], ['企业开办一件事', '承诺'], ['退休一件事', '即办']] },
  ];

  /* 生成政府网站数据 */
  GW.data = function (g, wantScope) {
    const pos = g.player.position || {};
    const lv = g.player.level || 0;
    /* ---- 层级判定：看所在单位是哪一级，而不是看地名后缀 ---- */
    const orgName = pos.org || '';
    const prov = pos.province || '';
    const city = pos.city || '';
    const county = pos.county || '';

    /* 单位名里带省/省委→省一层；带市/州/盟→地市；否则区县 */
    const isProvOrg = /^省/.test(orgName) || /省委|省政府|自治区|省人大|省政协/.test(orgName);
    const isCityOrg = /^市|市委|市政府/.test(orgName);
    let playerScope = isProvOrg ? 'province' : isCityOrg ? 'city' : 'district';
    /* 直辖市：province 字段就是北京市/上海市，地市档即本市 */
    const ZXS = ['北京市', '天津市', '上海市', '重庆市'];
    if (ZXS.includes(prov) && (!county || county === prov)) playerScope = 'city';
    /* 三级切换：省 → 市 → 区县，按玩家所在地生成 */
    const scope = ['province','city','district'].includes(wantScope) ? wantScope : playerScope;

    /* 该级对应的行政区名：省 → 广东省；市 → 广州市；区县 → 越秀区 */
    const area = scope === 'province' ? (prov || city || county || '本省')
               : scope === 'city' ? (city || prov || county || '本市')
               : (county || city || prov || '本区');

    if (window.VAC && VAC.ensure) { try { VAC.ensure(g); } catch (e) {} }
    const vacSig = g.vac ? Object.keys(g.vac.posts).filter(k => {
      const pp = g.vac.posts[k];
      return pp.scope === scope && (pp.status === '空缺' || pp.status === '空缺但有人主持工作');
    }).sort().join(',') : '';
    const key = 'gw8fix3i|' + (g.seed || 0) + '|' + area + '|' + scope + '|' + (g.year||2024) + '-' + (g.month||1) + '-' + (g.day||1) + '|' + (pos.title || '') + '|' + lv + '|' + vacSig;
    g.__gwCache = g.__gwCache || {};
    if (g.__gwCache[key]) { g.__gw = g.__gwCache[key]; return g.__gw; }

    const r = sd(key);
    const areaClean = area.replace(/[省市]$|自治区$|特别行政区$/, '').replace(/壮族|回族|维吾尔/g, '');
    /* 英文地名：去区/县后缀 */
    const pfx = scope === 'province' ? '省' : scope === 'city' ? '市' : (window.ADM ? window.ADM.char(area) : '区');
    const org = (scope === playerScope && orgName) || (pfx + '政府办公室');

    /* 站名：广东省人民政府网 / 广州市人民政府网 / 越秀区人民政府网 */
    const suf = scope === 'province'
      ? (/自治区$/.test(area) ? '人民政府网' : /市$/.test(area) ? '人民政府网' : '人民政府网')
      : scope === 'city' ? '人民政府网' : '人民政府网';
    const title = area + suf;
    /* 站名副行全中文：面包屑 + admin/cadre 合并标签（不做中英混排） */
    const _enTerm = window.DIVADAPT ? DIVADAPT.derive(area, scope, DIVADAPT.scopeCode(scope, pos)) : null;
    const en = _enTerm ? (_enTerm.breadcrumb + ' · ' + _enTerm.govLabel) : area;
    /* 徽标 */
    const badge = window.ADM ? window.ADM.badge(area) : DIVL.county + '政府';
    /* 地址栏虚构域名：www.shitu-sim.cn/gov/<区划code链>/，由 DIVISION.urlPath(code) 生成；禁用任何真实政府门户域名 */
    const urlHost = 'www.shitu-sim.cn/gov/' + (window.DIVADAPT ? DIVADAPT.scopeCode(scope, pos) : 'area');

    /* 统一游戏时钟：所有新闻/留言日期不晚于当前游戏日期 */
    const todayMs = Date.UTC(g.year || 2024, (g.month || 1) - 1, g.day || 1);
    const fmtDate = ms => { const d = new Date(ms);
      return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); };
    const daysAgo = n => fmtDate(todayMs - n * 86400000);
    /* 领导名单从唯一人物底册读取（与组织架构同一 personId） */
    const team = (typeof REG !== 'undefined') ? REG.team(g, scope) : null;
    const secP = team ? team.byKey.sec : null;
    const govP = team ? team.byKey.govHead : null;
    const execP = team ? team.byKey.exec : null;

    /* 新闻：模板不重复抽取（去重），日期在最近 14 天内 */
    const news = [];
    let nid = 0;
    const usedTpl = new Set();
    const mkNews = (col, list, count) => {
      const pool = list.filter(x => !usedTpl.has(x[0]));
      for (let i = 0; i < count && pool.length; i++) {
        const idx = Math.floor(r() * pool.length);
        const [tpl, deptTpl, lead, tag] = pool.splice(idx, 1)[0];
        usedTpl.add(tpl);
        const _term = window.DIVADAPT ? DIVADAPT.derive(area, scope) : null;
        const ch = _term ? _term.shortChar : (scope === 'province' ? '省' : scope === 'city' ? '市' : '区');
        const cw = _term ? _term.partyName : (scope === 'province' ? '省委' : scope === 'city' ? '市委' : '区委');
        let t = tpl.split('{P}').join(ch).split('{C}').join(cw).split('{Q}').join('').split('{W}').join(window.__woTerm ? __woTerm(area, scope) : '我' + ch);
        if (_term) t = t.split(ch + '人民政府').join(_term.govName).split(ch + '政府办公室').join(_term.govOfficeName);
        /* 领导活动引用底册姓名，不另造领导;署名职务全称与组织架构一致(兼任合并) */
        const fullT = (pp) => {
          if (!pp) return '';
          const main = (pp.mainPost && pp.mainPost.title) || pp.title || '';
          const npcC = (pp.concurrentPosts || []).map(x => x.title)
            .filter(x => /人大常委会主任/.test(x || ''))[0];
          return npcC && /书记/.test(main) ? main + '、' + npcC : main;
        };
        if (secP) t = t.replace('主要领导', secP.name + '（' + fullT(secP) + '）');
        if (execP) t = t.replace('分管领导', execP.name + '（' + fullT(execP) + '）');
        if (/^领导带队/.test(t) && govP) t = t.replace('领导带队', govP.name + '（' + fullT(govP) + '）带队');
        news.push({
          id: ++nid, col, tag, title: t,
          dept: deptTpl.split('{P}').join(ch).split('{C}').join(cw).split(ch + '人民政府').join(_term ? _term.govName : ch + '人民政府').split(ch + '政府办公室').join(_term ? _term.govOfficeName : ch + '政府办公室'),
          _p: true,
          date: daysAgo(Math.floor(r() * 14)),
          lead: String(lead).split('{W}').join(window.__woTerm ? __woTerm(area, scope) : '我' + ch),
          kind: tag === 'red' ? 'red' : tag === 'blue' ? 'blue' : tag === 'gold' ? 'gold' : tag === 'green' ? 'green' : 'gray',
          body: [lead, '会议强调，要认真贯彻落实上级决策部署，结合本地实际抓好落实，确保各项任务落地见效。', '会议还研究了其他事项。'],
          doc: /条例|办法|实施意见|规定/.test(t) ? { no: (area.replace(/[区县]$/, '')) + '政发〔' + (g.year || 2024) + '〕' + (1 + Math.floor(r() * 40)) + '号', from: pfx + '人民政府', kind: pk(r, ['通知', '办法', '意见', '通告']),
            signer: govP ? govP.name + '（' + fullT(govP) + '）' : '', signerId: govP ? govP.personId : '' } : null,
        });
      }
    };
    mkNews('要闻', NEWS.要闻, 4);
    mkNews('公告', NEWS.通知, 4);
    mkNews('公示', NEWS.公示, 4);
    mkNews('要闻', NEWS.领导活动, 3);
    mkNews('财政', NEWS.财政, 3);
    mkNews('解读', NEWS.解读, 3);
    news.sort((a, b) => (a.date < b.date ? 1 : -1));

    /* 领导之窗：四套班子全部来自底册，党委/政府/人大/政协同一人引用 */
    const leaders = [];
    if (team) {
      const groupOf = { party: '党委领导', gov: '政府领导', npc: '人大领导', cppcc: '政协领导', cdi: '纪委监委领导', court: '两院领导', union: '群团领导' };
      team.cols.filter(c => groupOf[c.key]).forEach(c => {
        c.seats.forEach(seat => {
          const vp = window.VAC && VAC.seatPost ? VAC.seatPost(g, scope, seat) : null;
          const isVac = !seat.isPlayer && (!!(vp && (vp.status === '空缺' || vp.status === '空缺但有人主持工作'))
            || seat.vacant || seat.name === '空缺' || /^vacant:/.test(String(seat.personId || '')));
          const concTitles = (seat.concurrentPosts || []).map(x => x.title).filter(Boolean);
          const mainTitle = (seat.mainPost && seat.mainPost.title) || seat.title;
          const npcConc = concTitles.filter(x => /人大常委会主任/.test(x))[0];
          const postFull = (seat.centralStatus ? seat.centralStatus + '、' : '') + mainTitle
            + (npcConc && /书记/.test(mainTitle) ? '、' + npcConc : '');
          leaders.push({
            group: groupOf[c.key],
            post: isVac ? (seat.seatTitle || seat.title) : postFull,
            seatTitle: seat.seatTitle || seat.title, seatKey: seat.seatKey || seat.postKey,
            conc: concTitles.filter(x => !(npcConc && /书记/.test(mainTitle) && x === npcConc)),
            name: isVac ? '' : seat.name,
            sex: isVac ? '' : seat.sex, age: isVac ? 0 : seat.age,
            edu: isVac ? '' : seat.edu, duty: seat.duty,
            personId: isVac ? '' : seat.personId, postKey: seat.postKey, level: seat.level,
            vacant: isVac, vacPostId: vp ? vp.postId : '',
            hostName: vp ? vp.hostName : '', hostTitle: vp ? vp.hostTitle : '',
            vacDate: vp ? vp.vacDate : '', vacReason: vp ? vp.vacReason : '',
            levelNum: seat.levelNum, scope, growth: isVac ? '' : seat.growth, major: isVac ? '' : seat.major,
            supervise: seat.duty, isPlayer: !!seat.isPlayer,
            mainPost: seat.mainPost || null, concurrentPosts: seat.concurrentPosts || [],
            centralStatus: seat.centralStatus || '',
          });
        });
      });
    }

    /* 政务服务事项 */
    const affairs = AFFAIRS.map(a => ({ entry: a.entry, items: a.items.map(([n, kind]) => ({ name: n, kind })) }));

    /* 政民互动：留言按类别交对应部门，答复与问题对应；
       已办结必有办理结果；玩家在政务办件中处理后写回 g.gwReply 同步显示 */
    const MSG_POOL = [
      { title: '建议增设公交线路（城南新区至高铁站）', dept: '交通运输局', line: 'livelihood',
        done: '经现场踏勘，已于本月开通公交专线 1 条，首末班 6:30—21:00，高峰间隔 12 分钟，站牌与线路图已同步更新。',
        doing: '已交交通运输局踏勘线路与客流测算，承诺 10 个工作日内答复是否开通及班次安排。' },
      { title: '反映老旧小区改造后管网仍堵塞', dept: '住房和城乡建设局', line: 'housing',
        done: '施工单位已对 3 号楼至 5 号楼污水管网二次疏通并更换破损检查井盖，住建局复验合格，质保期内同类问题免费维修。',
        doing: '已交住建局核查改造验收记录，承诺 7 个工作日内现场复验并答复整改结果。' },
      { title: '反映夜间施工扰民问题', dept: '城市管理局', line: 'housing',
        done: '执法人员夜间巡查查实工地超时施工，已责令停工整改并处罚，施工单位承诺 22 时后停止产生噪声作业，举报人回访表示满意。',
        doing: '已交城管执法大队夜间巡查取证，承诺 5 个工作日内答复查处结果。' },
      { title: '咨询住房公积金提取流程', dept: '住房公积金管理中心', line: 'livelihood',
        done: '已电话答复：租房提取可通过手机 App 办理，需身份证、银行卡及无房证明，审核通过后 3 个工作日到账；线下窗口地址与材料清单已短信发送。',
        doing: '已转公积金中心业务科，承诺 3 个工作日内电话答复办理流程与材料清单。' },
      { title: '建议优化路口红绿灯配时', dept: '公安局交通警察大队', line: 'police',
        done: '交管大队已实测早晚高峰流量，绿灯时长由 35 秒调整为 50 秒并增设左转待转区，通行效率提升约两成。',
        doing: '已交交管大队实测流量，承诺 10 个工作日内答复配时优化方案。' },
      { title: '反映小区停车难、消防通道被占', dept: '街道办事处会同消防救援大队', line: 'local',
        done: '已清理占用消防通道车辆 14 辆并划设禁停标线，小区新增共享停车位 36 个，物业建立夜间巡查制度。',
        doing: '已交属地街道联合消防大队核查，承诺 7 个工作日内答复整治与增位方案。' },
      { title: '咨询新生儿医保参保办理', dept: '医疗保障局', line: 'livelihood',
        done: '已答复：新生儿出生 90 天内凭出生证明、户口簿到医保窗口或线上办理参保，待遇自出生之日起享受，所需材料已一次性告知。',
        doing: '已转医保局参保科，承诺 3 个工作日内答复参保时限与材料。' },
      { title: '反映农贸市场缺斤短两', dept: '市场监督管理局', line: 'livelihood',
        done: '市场监管局突击检查电子秤 42 台，查扣作弊秤 2 台并处罚，市场公平秤已校准公示，摊主签订诚信经营承诺书。',
        doing: '已交市场监管局计量科检查，承诺 5 个工作日内答复检查结果。' },
    ];
    const msgs = [];
    const msgPool = MSG_POOL.slice();
    for (let i = 0; i < 6 && msgPool.length; i++) {
      const m = msgPool.splice(Math.floor(r() * msgPool.length), 1)[0];
      const id = scope + '|' + area + '|' + m.title;
      const playerReply = g.gwReply && g.gwReply[id];
      const status = playerReply ? '已办结' : (i < 3 ? '已办结' : i < 5 ? '办理中' : '已受理');
      msgs.push({
        id, title: m.title, dept: m.dept, line: m.line,
        from: pk(r, ['王先生', '李女士', '张先生', '刘女士', '陈先生', '赵女士']),
        date: daysAgo(2 + Math.floor(r() * 45)),
        status,
        reply: playerReply || (status === '已办结' ? m.done : m.doing), doneText: m.done,
      });
    }
    msgs.sort((a, b) => (a.date < b.date ? 1 : -1));

    g.__gw = {
      key, scope, playerScope, area, pfx, org, title, en, badge, urlHost,
      weather: { text: pk(r, ['多云', '晴', '小雨', '阴']), low: 2 + Math.floor(r() * 8), high: 8 + Math.floor(r() * 12), air: pk(r, ['优', '良']) },
      news, leaders, affairs, msgs,
    };
    g.__gwCache[key] = g.__gw;
    return g.__gw;
  };

  /* 三级入口：省 → 市 → 区县 */
  GW.levels = function (g) {
    const pos = g.player.position || {};
    return [
      { scope: 'province', label: DIVADAPT.scopeLabel('province', pos), area: pos.province || pos.city || pos.county || '本省' },
      { scope: 'city', label: DIVADAPT.scopeLabel('city', pos), area: pos.city || pos.province || pos.county || '本市' },
      { scope: 'district', label: DIVADAPT.scopeLabel('district', pos), area: pos.county || pos.city || pos.province || '本区' },
    ];
  };

  /* ---------------- 渲染 ---------------- */
  const cur = { tab: '首页', detail: null, search: null, scope: null };

  window.renderGovSite = function (g) {
    const d = GW.data(g, cur.scope);
    cur.scope = d.scope;
    const W = d.weather;
    const switcher = '<div style="display:flex;gap:6px;margin-bottom:10px" role="tablist" aria-label="政府网站层级">' +
      GW.levels(g).map(x => '<button data-gwscope="' + x.scope + '" style="flex:1;min-width:0;border:1px solid ' +
        (cur.scope === x.scope ? '#8b2020' : '#e0d6c2') + ';background:' + (cur.scope === x.scope ? '#8b2020' : '#fffdf8') +
        ';color:' + (cur.scope === x.scope ? '#fff' : '#6b5f4a') + ';border-radius:8px;padding:8px 4px;font-size:12.5px;cursor:pointer;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
        x.label.split('（')[0] + ' · ' + (x.area.length > 5 ? DIVADAPT.derive(x.area, x.scope).docShort : x.area) + '</button>').join('') + '</div>';

    const head = switcher +
      '<div style="border-radius:12px;overflow:hidden;border:1px solid #d9ccb0;background:#fffdf8">' +
        /* 浏览器条 */
        '<div style="display:flex;align-items:center;gap:6px;padding:7px 8px;background:#f2ede1;border-bottom:1px solid #e0d6c2">' +
          '<span style="font-size:11px;color:#8a7a5c">‹</span>' +
          '<span style="font-size:11px;color:#8a7a5c">⟳</span>' +
          '<span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px;letter-spacing:-.2px;color:#6b5f4a;background:#fffdf8;border:1px solid #e0d6c2;' +
            'border-radius:5px;padding:2px 9px">' + d.urlHost + '/</span>' +
          '<span style="font-size:11px;color:#8a6a33;font-weight:400;white-space:nowrap;flex:none">仿真实训 · 非真实政府网站</span>' +
        '</div>' +
        /* 站头 */
        '<div class="gwHead" style="display:flex;align-items:center;gap:12px;padding:14px 18px;background:linear-gradient(180deg,#fffdf8,#fbf7ee)">' +
          '<span style="width:34px;height:34px;border-radius:50%;background:#c0392b;color:#fff;' +
            'display:grid;place-items:center;font-size:17px">★</span>' +
          '<div>' +
            '<b class="gwTitle" style="font-size:20px;color:#8b2020;letter-spacing:1px;white-space:nowrap">' + d.title + '</b>' +
            '<div style="font-size:11px;color:#a89878;letter-spacing:.4px">' + d.en + '</div>' +
          '</div>' +
          '<span style="font-size:11px;color:#8a7a5c;background:#f2ede1;border:1px solid #e0d6c2;' +
            'border-radius:4px;padding:1px 7px">' + d.badge + '</span>' +
          '<div class="gwWeather" style="margin-left:auto;text-align:right;font-size:11px;color:#7a6d55;line-height:1.7">' +
            g.year + '年' + g.month + '月 · ' + d.area + ' ' + W.text + ' ' + W.low + '℃~' + W.high + '℃ · 空气' + W.air +
          '</div>' +
        '</div>' +
        /* 导航 */
        '<div style="display:flex;gap:2px;padding:0 18px;background:#8b2020">' +
          NAV.map(n => '<button data-gwtab="' + n + '" style="border:0;background:' + (cur.tab === n ? '#a52828' : 'transparent') + ';' +
            'color:#fff;font-size:12.5px;padding:9px 16px;cursor:pointer;font-weight:400;' +
            (cur.tab === n ? 'border-bottom:2px solid #f0c96a' : '') + '">' + n + '</button>').join('') +
        '</div>' +
        /* 面包屑 */
        '<div style="padding:7px 18px;font-size:11px;color:#9a8c72;background:#fbf7ee;border-bottom:1px solid #efe7d6">' +
          '网站首页 &gt; ' + (cur.detail ? '正文' : cur.tab) +
        '</div>' +
      '</div>';

    /* 卡片工具 */
    const card = (title, sub, inner, wide) =>
      '<section style="border:1px solid #e6dcc8;border-radius:10px;background:#fffdf8;margin-top:10px;' +
      (wide ? '' : '') + 'overflow:hidden">' +
        '<div style="display:flex;align-items:baseline;gap:8px;padding:9px 14px;border-bottom:2px solid #8b2020;background:#fdf9f0">' +
          '<b style="font-size:13.5px;color:#8b2020">' + title + '</b>' +
          '<span style="font-size:11px;color:#a89878">' + (sub || '') + '</span>' +
        '</div>' +
        '<div style="padding:10px 14px">' + inner + '</div>' +
      '</section>';

    const list = (items, n) => '<div>' + items.slice(0, n || 6).map(x =>
      '<button data-gwnews="' + x.id + '" style="display:flex;align-items:center;gap:8px;width:100%;' +
        'text-align:left;border:0;border-bottom:1px dotted #e6dcc8;background:transparent;padding:6px 0;' +
        'font-size:12.5px;color:#3a3529;cursor:pointer">' +
        '<span style="width:5px;height:5px;border-radius:50%;background:' + chipColor(x.kind) + ';flex:none"></span>' +
        '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + x.title + '</span>' +
        '<span style="font-size:11px;color:#b0a288;flex:none">' + x.date.slice(5) + '</span>' +
      '</button>').join('') + '</div>';

    const chipColor = k => ({ red: '#c0392b', blue: '#2b6cb0', gold: '#b8860b', green: '#3f7d5c', purple: '#6b477f', gray: '#8a8a8a' })[k] || '#8a8a8a';

    /* 详情页 */
    if (cur.detail) {
      const it = d.news.find(x => x.id === cur.detail);
      if (it) {
        return head.replace('</div></div>', '</div></div>') +
          '<div style="margin-top:10px">' + card('正文', '权威发布',
            '<button data-gwback="1" style="border:1px solid #e0d6c2;background:#fff;border-radius:6px;' +
              'padding:3px 12px;font-size:12.5px;cursor:pointer;margin-bottom:10px;color:#6b5f4a">‹ 返回列表</button>' +
            '<h1 style="font-size:17px;color:#3a3529;margin:6px 0 8px;line-height:1.5">' + it.title + '</h1>' +
            '<div style="font-size:11px;color:#9a8c72;margin-bottom:10px">发文单位：' + it.dept + ' · ' + it.date + ' · 栏目：要闻/' + it.col + '</div>' +
            (it.doc ? '<div style="border:1px solid #e8c9c4;background:#fdf6f5;border-radius:7px;padding:8px 12px;margin-bottom:12px">' +
              '<span style="font-size:11px;background:#c0392b;color:#fff;border-radius:3px;padding:1px 5px">红头公文</span> ' +
              '<b style="font-size:12.5px;color:#8b2020">' + it.doc.no + '</b>' +
              '<div style="font-size:11px;color:#9a8c72;margin-top:3px">发布日期 ' + it.date +
                ' · 发文单位 ' + it.doc.from + ' · 文种 ' + it.doc.kind + '</div></div>' : '') +
            it.body.map(p => '<p style="font-size:12.5px;line-height:2;color:#3a3529;text-indent:2em;margin:0 0 8px">' + p + '</p>').join('') +
            '<div style="font-size:11px;color:#b0a288;border-top:1px dashed #e6dcc8;padding-top:8px;margin-top:10px">' +
              '本条信息已获全网重点推荐 · 由「' + d.title + '」发布 · 阅读完整原文请以正式文件为准。</div>'
          ) + '</div>';
      }
    }

    /* 首页 */
    if (cur.tab === '首页') {
      const lead = d.news.find(x => x.col === '要闻') || d.news[0];
      return head +
        '<div style="display:grid;grid-template-columns:1.35fr 1fr;gap:10px;margin-top:10px" class="gwGrid">' +
          card('头条', '权威时政 · 围绕中心 · 服务大局',
            '<button data-gwnews="' + (lead ? lead.id : '') + '" style="display:block;width:100%;text-align:left;' +
              'border:1px solid #e8d9b8;background:linear-gradient(180deg,#fffdf5,#fdf6e8);border-radius:9px;' +
              'padding:12px;cursor:pointer">' +
              '<span style="font-size:11px;background:#8b2020;color:#fff;border-radius:3px;padding:1px 6px">权威头条</span>' +
              '<span style="font-size:11px;color:#a89878;margin-left:7px">' + (lead ? lead.dept + ' · ' + lead.date : '') + '</span>' +
              '<b style="display:block;font-size:15px;color:#3a3529;margin:7px 0 5px;line-height:1.5">' + (lead ? lead.title : '暂无') + '</b>' +
              '<p style="font-size:12.5px;color:#7a6d55;line-height:1.7;margin:0">' + (lead ? lead.lead : '') + '</p>' +
              '<span style="font-size:11px;color:#b8860b;margin-top:6px;display:block">本条信息已获全网重点推荐 · 阅读全文 ›</span>' +
            '</button>') +
          card('通知公告', '停电 · 招聘 · 公示 · 征求意见',
            list(d.news.filter(x => x.col === '公告' || x.col === '公示'), 6)) +
        '</div>' +
        card('领导之窗', '党委 · 政府 · 人大 · 政协 · 纪委监委 · 两院 · 群团 · 点姓名看分工', renderLeaders(d), true);

    }

    /* 新闻中心 */
    if (cur.tab === '新闻中心') {
      const lead = d.news.find(x => x.col === '要闻');
      return head +
        '<div style="display:grid;grid-template-columns:1.35fr 1fr;gap:10px;margin-top:10px" class="gwGrid">' +
          card('头条', '权威时政 · 置顶头条',
            '<button data-gwnews="' + (lead ? lead.id : '') + '" style="display:block;width:100%;text-align:left;' +
              'border:1px solid #e8d9b8;background:linear-gradient(180deg,#fffdf5,#fdf6e8);border-radius:9px;padding:12px;cursor:pointer">' +
              '<span style="font-size:11px;background:#8b2020;color:#fff;border-radius:3px;padding:1px 6px">权威头条</span>' +
              '<b style="display:block;font-size:15px;color:#3a3529;margin:7px 0 5px">' + (lead ? lead.title : '') + '</b>' +
              '<p style="font-size:12.5px;color:#7a6d55;margin:0;line-height:1.7">' + (lead ? lead.lead : '') + '</p>' +
            '</button>') +
          card('今日要闻', '本窗口期内的全部要闻', list(d.news.filter(x => x.col === '要闻'), 12)) +
        '</div>' +
        card('领导活动', '调研 · 走访 · 慰问',
          list(d.news.filter(x => x.tag === '领导活动' || /调研|走访|检查/.test(x.title)), 6), true);
    }

    /* 政务公开 */
    if (cur.tab === '政务公开') {
      const doc = d.news.find(x => x.doc);
      return head +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px" class="gwGrid">' +
          card('政策文件', '行政规范性文件 · 政府会议纪要',
            doc ? '<button data-gwnews="' + doc.id + '" style="display:block;width:100%;text-align:left;' +
              'border:1px solid #e8c9c4;background:#fdf6f5;border-radius:9px;padding:11px;cursor:pointer">' +
              '<span style="font-size:11px;background:#c0392b;color:#fff;border-radius:3px;padding:1px 6px">最新红头公文</span> ' +
              '<b style="font-size:12.5px;color:#8b2020">' + doc.doc.no + '</b>' +
              '<div style="font-size:11px;color:#9a8c72;margin:5px 0">发布日期 ' + doc.date + ' · 发文单位 ' + doc.dept + '</div>' +
              '<b style="display:block;font-size:13.5px;color:#3a3529;line-height:1.5">' + doc.title + '</b>' +
              '<span style="font-size:11px;color:#b8860b;display:block;margin-top:5px">阅读红头公文全文 ›</span>' +
            '</button>' : '<div style="font-size:12.5px;color:#b0a288">本窗口期内没有新的红头公文。</div>') +
          card('公示公告', '干部任前公示 · 事项公示', list(d.news.filter(x => x.col === '公示'), 6)) +
        '</div>' +
        card('财政信息', '财政收支 · 预算执行', list(d.news.filter(x => x.col === '财政'), 5), true) +
        card('领导之窗', '党委 · 政府 · 人大 · 政协 · 纪委监委 · 两院 · 群团 · 点姓名看分工', renderLeaders(d), true);
    }

    /* 政务服务 */
    if (cur.tab === '政务服务') {
      return head +
        '<div style="margin-top:10px;border-radius:10px;padding:16px 18px;color:#fff;' +
          'background:linear-gradient(120deg,#8b2020,#a8392f)">' +
          '<b style="font-size:15px">' + d.area + '政务服务中心 · 一网通办大厅</b>' +
          '<div style="font-size:12.5px;opacity:.9;margin-top:5px">坚持以人民为中心，全面推进「一网通办、一次办成」，让政务服务更有温度。</div>' +
        '</div>' +
        card('一、办事服务', '共 ' + d.affairs.reduce((a, x) => a + x.items.length, 0) + ' 项标准化事项',
          d.affairs.map(a =>
            '<div style="margin-bottom:10px">' +
              '<div style="display:flex;align-items:baseline;gap:8px;margin-bottom:5px">' +
                '<b style="font-size:12.5px;color:#8b2020">' + a.entry + '</b>' +
                '<span style="font-size:11px;color:#a89878">民生直达 · 便民利企</span></div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
                a.items.map(i =>
                  '<div style="border:1px solid #e6dcc8;background:#fffdf8;border-radius:7px;padding:6px 10px;' +
                    'font-size:12.5px;color:#3a3529;min-width:150px">' +
                    '<div>' + i.name + '</div>' +
                    '<div style="margin-top:3px">' +
                      '<span style="font-size:11px;background:' + (i.kind === '即办' ? '#e6f2e9' : '#eef2f8') + ';' +
                        'color:' + (i.kind === '即办' ? '#3f7d5c' : '#2b6cb0') + ';border-radius:3px;padding:0 5px">' +
                        (i.kind === '即办' ? '即办件' : '承诺件') + '</span> ' +
                      '<span style="font-size:11px;background:#f2ede1;color:#8a7a5c;border-radius:3px;padding:0 5px">全程网办</span>' +
                    '</div></div>').join('') +
              '</div></div>').join(''), true);
    }

    /* 政民互动 */
    return head +
      card('我要留言', '倾听民声 · 汇聚民智',
        '<div style="font-size:12.5px;color:#7a6d55;margin-bottom:8px">' +
          '对政府工作有意见建议、遇到问题需要反映，可在此留言。办理结果一般在 5 个工作日内答复。</div>' +
        '<div style="display:flex;gap:6px">' +
          '<input placeholder="请输入您的留言内容" style="flex:1;padding:7px 11px;border:1px solid #e0d6c2;' +
            'border-radius:7px;font:inherit;font-size:12.5px;background:#fff">' +
          '<button data-gwsubmit="1" style="border:0;background:#8b2020;color:#fff;border-radius:7px;' +
            'padding:7px 18px;font-size:12.5px;cursor:pointer">提交</button>' +
        '</div>', true) +
      card('留言办理情况', '公开答复 · 接受监督',
        d.msgs.map(m =>
          '<div style="border-bottom:1px dotted #e6dcc8;padding:7px 0">' +
            '<div style="display:flex;align-items:center;gap:7px;font-size:12.5px;color:#3a3529">' +
              '<span style="flex:1">' + m.title + '</span>' +
              '<span style="font-size:11px;border-radius:3px;padding:0 5px;' +
                (m.status === '已办结' ? 'background:#e6f2e9;color:#3f7d5c' : m.status === '办理中' ? 'background:#fdf4e4;color:#8a6a33' : 'background:#eef2f8;color:#2b6cb0') + '">' + m.status + '</span>' +
              '<span style="font-size:11px;color:#b0a288">' + m.date + '</span>' +
            '</div>' +
            '<div style="font-size:11px;color:#7a6d55;margin-top:3px">留言人 ' + m.from + ' · 承办：' + (m.dept || '相关部门') + '<br>答复：' + m.reply + '</div>' +
          '</div>').join(''), true);
  };

  function renderLeaders(d) {
    return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px">' +
      d.leaders.reduce((acc, l) => {
        const gi = acc.find(x => x.group === l.group);
        if (gi) gi.items.push(l); else acc.push({ group: l.group, items: [l] });
        return acc;
      }, []).map(g =>
        '<div>' +
          '<div style="font-size:12.5px;font-weight:400;color:#8b2020;margin-bottom:5px">' + g.group +
            '<span style="font-weight:400;color:#a89878;font-size:11px"> 职数 ' + g.items.length + ' 名 · 实配 ' +
            g.items.filter(l => !l.vacant).length + ' 人' +
            (g.items.some(l => l.vacant) ? ' · 空缺 ' + g.items.filter(l => l.vacant).length + ' 名' : '') +
            '</span></div>' +
          g.items.map(l => l.vacant
            ? '<div style="display:flex;gap:7px;padding:5px 0;border-bottom:1px dotted #e6dcc8;opacity:.8">' +
              '<span style="width:28px;height:33px;border:1px dashed #C9CDD6;border-radius:7px;display:grid;place-items:center;color:#A97A2B;font-size:11px;font-weight:400;flex:none;background:#FFFDF3">空缺</span>' +
              '<div style="min-width:0;line-height:1.55"><div style="font-size:20px;font-weight:400;line-height:1.55;color:#8A827B">空缺</div>' +
              '<div style="font-size:15px;line-height:1.55;color:#8b2020">' + l.post + ' · 空缺待任用</div>' +
              '<div style="font-size:13.5px;line-height:1.55;color:#6F6479">职数空缺 · 待任用'
              + (l.hostName ? ' · ' + (l.hostTitle || '') + l.hostName + '主持工作' : '')
              + (l.vacDate ? ' · 空缺于' + l.vacDate : '') + '</div></div></div>'
            : '<div data-gwleader="' + l.name + '"' + (l.isPlayer ? ' class="isPlayerCard"' : '') +
              ' style="display:flex;gap:10px;padding:' + (l.isPlayer ? '10px 12px' : '8px 2px') +
              ';border-bottom:1px dotted #e6dcc8;cursor:pointer;line-height:1.55' +
              (l.isPlayer ? ';border:1.5px solid #6D5BD6;border-radius:10px;background:#F1EDFF;box-shadow:0 0 0 2px rgba(109,91,214,.16);margin:4px 0' : '') + '">' +
              (window.AV ? AV.box(l.name, { size: 36, sex: l.sex, age: l.age, me: !!l.isPlayer, personId: l.personId }) : l.name[0]) +
              '<div style="min-width:0">' +
                '<div class="gwNm" style="font-size:20px;font-weight:400;line-height:1.55;color:#3a3529">' + l.name +
                  (l.isPlayer ? '<span class="youBadge">你</span>' : '') + '</div>' +
                '<div class="gwPost" style="font-size:15px;line-height:1.55;color:#8b2020">' + l.post + '</div>' +
                ((l.conc && l.conc.length)
                  ? '<div class="gwConc" style="font-size:13.5px;line-height:1.55;color:#5B5B5B">兼任' + l.conc.join('；兼任') + '</div>' : '') +
                '<div class="gwSub" style="font-size:13.5px;line-height:1.55;color:#6F6479">' + l.sex + '，' + l.age + ' 岁，' + l.edu + '</div>' +
              '</div></div>').join('') +
        '</div>').join('') +
    '</div>';
  }

  /* 绑定 */
  window.bindGovSite = function (g) {
    document.querySelectorAll('[data-gwscope]').forEach(e => e.onclick = () => {
      if (window.__gwLocal) __gwLocal(g, () => { cur.scope = e.dataset.gwscope; cur.detail = null; });
      else { cur.scope = e.dataset.gwscope; cur.detail = null; window.__render && window.__render(); }
    });
    document.querySelectorAll('[data-gwtab]').forEach(e => e.onclick = () => {
      if (window.__gwLocal) __gwLocal(g, () => { cur.tab = e.dataset.gwtab; cur.detail = null; });
      else { cur.tab = e.dataset.gwtab; cur.detail = null; window.__render && window.__render(); }
    });
    document.querySelectorAll('[data-gwnews]').forEach(e => e.onclick = () => {
      if (window.__gwLocal) __gwLocal(g, () => { cur.detail = Number(e.dataset.gwnews); });
      else { cur.detail = Number(e.dataset.gwnews); window.__render && window.__render(); }
    });
    document.querySelectorAll('[data-gwback]').forEach(e => e.onclick = () => {
      if (window.__gwLocal) __gwLocal(g, () => { cur.detail = null; });
      else { cur.detail = null; window.__render && window.__render(); }
    });
    document.querySelectorAll('[data-gwleader]').forEach(e => e.onclick = () => {
      const d2 = GW.data(g, cur.scope);
      const l = d2.leaders.find(x => x.name === e.dataset.gwleader);
      if (!l || !window.__openByName) return;
      let superior = null;
      try {
        const lead = REG.seatLeader(g, l);
        if (lead) superior = lead.none ? { none: true, title: lead.title } : lead;
      } catch (err) {}
      if (!superior) superior = { none: true, title: '上级党委' };
      const peers = d2.leaders.filter(x => x.group === l.group && x.personId !== l.personId)
        .map(x => ({ name: x.name, title: x.post }));
      const subs = d2.leaders.filter(x => x.group === l.group && x.levelNum === (l.levelNum || 0) - 1)
        .map(x => ({ name: x.name, title: x.post }));
      window.__openByName(l.name, l.post, {
        area: d2.area, superior: superior, peers: peers, subordinates: subs,
        person: Object.assign({}, l, { title: l.post }),
        archivePlace: d2.area + '党委组织部干部档案室',
        orgRelation: d2.area + '党委',
      });
    });
    document.querySelectorAll('[data-gwsubmit]').forEach(e => e.onclick = () => {
      window.__toast && window.__toast('留言已提交，等待办理');
    });
  };
})();

;
/* ============================================================
   仕途 · 招商引资 & 项目审批
   完整流程：洽谈意向 → 立项 → 审批 → 开工 → 竣工投产
   ============================================================ */
(function () {
  'use strict';
  const PROJ = {};
  window.PROJ = PROJ;

  const rnd = () => Math.random();
  const pick = a => a[Math.floor(rnd() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = n => {
    if (n >= 1e8) return (n / 1e8).toFixed(1) + ' 亿';
    if (n >= 1e4) return (n / 1e4).toFixed(0) + ' 万';
    return String(Math.round(n));
  };

  /* ---------------- 产业类型 ---------------- */
  PROJ.INDUSTRIES = [
    { k: 'manufacture', n: '先进制造', ic: '⚙', inv: [2, 30], land: [50, 400], jobs: [300, 3000], tax: 0.06, risk: 12, gdpK: 1.4,
      desc: '投资大、就业多、税收稳定，但环保压力也大' },
    { k: 'digital',    n: '数字经济', ic: '◈', inv: [1, 15], land: [10, 80],  jobs: [80, 600],  tax: 0.10, risk: 5,  gdpK: 1.8,
      desc: '轻资产、附加值高，最受上级欢迎' },
    { k: 'bio',        n: '生物医药', ic: '❋', inv: [3, 25], land: [40, 250], jobs: [150, 1500], tax: 0.11, risk: 8, gdpK: 1.7,
      desc: '周期长、门槛高，一旦落地就是政绩' },
    { k: 'newenergy',  n: '新能源',   ic: '☀', inv: [5, 60], land: [200, 1200], jobs: [200, 2000], tax: 0.07, risk: 15, gdpK: 1.5,
      desc: '用地需求极大，征地是难点' },
    { k: 'logistics',  n: '现代物流', ic: '⇄', inv: [1, 12], land: [100, 500], jobs: [200, 1200], tax: 0.05, risk: 6, gdpK: 1.2,
      desc: '见效快、风险低，但税收贡献一般' },
    { k: 'culture',    n: '文旅产业', ic: '❖', inv: [1, 20], land: [80, 400], jobs: [100, 900], tax: 0.04, risk: 7, gdpK: 1.1,
      desc: '带动消费和形象，见效慢' },
    { k: 'agri',       n: '现代农业', ic: '✦', inv: [0.5, 8], land: [300, 2000], jobs: [100, 800], tax: 0.02, risk: 4, gdpK: 0.9,
      desc: '税收低但是乡村振兴的硬指标' },
  ];

  /* ---------------- 企业名 ---------------- */
  const CORP_PRE = ['华', '中', '恒', '宏', '泰', '瑞', '鼎', '鑫', '立', '远', '天', '光', '金', '新', '创'];
  const CORP_MID = ['盛', '晟', '晟', '昌', '源', '通', '禾', '元', '拓', '越', '联', '科', '达', '图'];
  const CORP_SUF = ['集团', '控股', '实业', '科技', '产业', '投资', '发展', '股份'];

  PROJ.corpName = function (seed) {
    const h = Math.abs(Math.floor(seed * 9301 + 49297) % 233280);
    const a = CORP_PRE[h % CORP_PRE.length];
    const b = CORP_MID[(h >> 3) % CORP_MID.length];
    const c = CORP_SUF[(h >> 6) % CORP_SUF.length];
    return a + b + c;
  };

  /* ---------------- 生成一个意向项目 ---------------- */
  PROJ.makeIntention = function (g, lv) {
    const ind = pick(PROJ.INDUSTRIES);
    const seed = (g.seed || 1) + (g.month || 1) * 137 + (g.player.projects || []).length * 31 + Math.floor(rnd() * 9999);
    /* 职位越高，招到的项目越大 */
    const lvK = 0.45 + (lv || 0) * 0.16;  /* 处级约 1.1 倍，省一层约 1.9 倍 */
    const inv = (ind.inv[0] + rnd() * (ind.inv[1] - ind.inv[0])) * lvK;
    const land = Math.round((ind.land[0] + rnd() * (ind.land[1] - ind.land[0])) * lvK);
    const jobs = Math.round((ind.jobs[0] + rnd() * (ind.jobs[1] - ind.jobs[0])) * lvK);
    /* 税收：投资 × 税率 × 波动 */
    const tax = inv * 10000 * ind.tax * (0.7 + rnd() * 0.6);
    /* 谈判难度：投资越大越难搞 */
    const diff = clamp(Math.round(30 + inv * 2.2 + rnd() * 18), 22, 90);
    return {
      id: 'p' + Date.now().toString(36) + Math.floor(rnd() * 1000),
      corp: PROJ.corpName(seed),
      ind: ind.k,
      indName: ind.n,
      ic: ind.ic,
      inv: Math.round(inv * 10) / 10,      /* 亿元 */
      land,
      jobs,
      tax: Math.round(tax),                 /* 万元/年 */
      diff,
      stage: 'intent',                      /* intent → approved → building → done */
      months: 0,
      created: g.year + '年' + g.month + '月',
      note: '',
    };
  };

  /* ---------------- 项目阶段文案 ---------------- */
  PROJ.STAGES = {
    intent:   { n: '意向洽谈', c: '#8a6a33', d: '企业有投资意向，需你去谈' },
    approved: { n: '已立项',   c: '#2b6cb0', d: '已批立项，等开工' },
    building: { n: '建设中',   c: '#6b477f', d: '工地正在施工' },
    done:     { n: '已投产',   c: '#3f7d5c', d: '项目投产，开始贡献税收' },
    dead:     { n: '已黄了',   c: '#a5463e', d: '项目没谈成或中途退出' },
  };

  /* ---------------- 洽谈：花 1 行动点 + 2 万 ---------------- */
  PROJ.talk = function (g, projId) {
    const p = g.player;
    p.projects = p.projects || [];
    const pj = p.projects.find(x => x.id === projId);
    if (!pj) return { ok: false, msg: '找不到这个项目' };
    if (pj.stage !== 'intent') return { ok: false, msg: '这个项目已经谈过了' };
    if ((p.ap || 0) < 2) return { ok: false, msg: '行动点不够（需 2 点）' };
    if ((p.netWorth || 0) < 2) return { ok: false, msg: '接待经费不够（需 2 万）' };

    p.ap -= 2;
    p.netWorth -= 2;

    /* 成功率：考察分、能力、学历、是否有关系 */
    const base = 0.30
      + (p.attrs.ability || 50) / 500
      + (p.attrs.exec || 50) / 600
      + Math.min(p.exam || 0, 120) / 400;
    const rate = clamp(base * (1 - pj.diff / 150), 0.08, 0.85);
    const ok = rnd() < rate;

    if (ok) {
      pj.stage = 'approved';
      pj.note = '已立项，可推进开工';
      p.exam = (p.exam || 0) + 4 + Math.round(pj.inv);
      p.perf = (p.perf || 0) + 3;
      g.player.projLog = g.player.projLog || [];
      g.player.projLog.unshift({ d: g.year + '年' + g.month + '月', t: '签约 ' + pj.corp + ' · ' + pj.indName + '（投资 ' + pj.inv + ' 亿）' });
      if (g.player.projLog.length > 40) g.player.projLog.pop();
      return { ok: true, msg: '谈成了！' + pj.corp + ' 决定在我们这里投资 ' + pj.inv + ' 亿元', rate: Math.round(rate * 100) };
    }

    /* 失败：可能直接黄掉 */
    if (rnd() < 0.20) {
      pj.stage = 'dead';
      pj.note = '企业转投别处';
      return { ok: false, msg: '没谈成，' + pj.corp + ' 转投了邻市', rate: Math.round(rate * 100) };
    }
    pj.note = '意向还在，可以再谈一次';
    return { ok: false, msg: '这次没谈下来，但企业还没走，可以再试', rate: Math.round(rate * 100) };
  };

  /* ---------------- 审批开工：花 3 行动点 ---------------- */
  PROJ.approve = function (g, projId) {
    const p = g.player;
    const pj = (p.projects || []).find(x => x.id === projId);
    if (!pj) return { ok: false, msg: '找不到这个项目' };
    if (pj.stage !== 'approved') return { ok: false, msg: '这个项目现在不能开工' };
    if ((p.ap || 0) < 3) return { ok: false, msg: '行动点不够（需 3 点）' };

    /* 用地越大，审批越难（征地、环保） */
    const landDiff = pj.land > 500 ? 0.35 : pj.land > 200 ? 0.2 : 0.1;
    const riskAdd = Math.round(pj.land / 120);
    const ok = rnd() > landDiff;

    p.ap -= 3;

    if (ok) {
      pj.stage = 'building';
      pj.months = 0;
      /* 开工要担风险：征地、环保投诉 */
      if (riskAdd > 0) {
        p.riskLog = p.riskLog || [];
        p.riskLog.push({ v: riskAdd, note: pj.corp + ' 项目征地拆迁争议', date: g.year + '年' + g.month + '月', kind: 'land' });
      }
      if (window.CAREER) CAREER.fxToast('项目开工', pj.corp + ' 正式动工，进度条推进中', 'gold');
      return { ok: true, msg: '开工了！' + pj.corp + ' 项目正式动工' + (riskAdd ? '（征地风险 +' + riskAdd + '）' : '') };
    }
    pj.note = '审批卡在用地指标，可再推一次';
    return { ok: false, msg: '用地指标卡住了，项目还没能动工' };
  };

  /* ---------------- 每月推进 ----------------
     building 阶段经过 6~14 个月自动投产 */
  PROJ.tick = function (g) {
    const p = g.player;
    (p.projects || []).forEach(pj => {
      if (pj.stage !== 'building') return;
      pj.months++;
      const need = Math.round(6 + pj.land / 200);
      if (pj.months >= need) {
        pj.stage = 'done';
        pj.note = '已投产';
        p.projLog = p.projLog || [];
        p.projLog.unshift({ d: g.year + '年' + g.month + '月', t: pj.corp + ' 项目竣工投产，年税收 ' + fmt(pj.tax) });
        /* 政绩与 GDP */
        p.perf = (p.perf || 0) + 6 + Math.round(pj.inv / 2);
        g.metrics = g.metrics || {};
        g.metrics.gdp = (g.metrics.gdp || 0) + pj.inv * 0.8;
      }
    });
  };

  /* ---------------- 已投产项目的年税收合计（万元） ---------------- */
  PROJ.annualTax = function (g) {
    const p = g.player;
    return (p.projects || []).filter(x => x.stage === 'done').reduce((a, b) => a + (b.tax || 0), 0);
  };

  /* ---------------- 渲染 ---------------- */
  PROJ.render = function (g) {
    const p = g.player;
    p.projects = p.projects || [];
    const lv = p.level || 0;
    const canCreate = lv >= 3;
    const done = p.projects.filter(x => x.stage === 'done');
    const totalTax = PROJ.annualTax(g);
    const totalInv = done.reduce((a, b) => a + b.inv, 0);

    /* 顶部统计 */
    let head = '<div class="card">' +
      '<div class="ch"><span class="ic green">商</span><h3>招商引资与项目审批</h3>' +
      '<span class="tail">' + (canCreate ? '本级可自主招商' : '需正处级（市长/县委书记）以上') + '</span></div>';

    head += '<div class="row flex" style="gap:9px;margin-bottom:12px">' +
      '<div class="stat"><div class="lab">已投产项目</div><div class="val">' + done.length + ' <span class="sm dim">个</span></div></div>' +
      '<div class="stat"><div class="lab">累计投资</div><div class="val">' + totalInv.toFixed(1) + ' <span class="sm dim">亿</span></div></div>' +
      '<div class="stat"><div class="lab">年税收贡献</div><div class="val">' + fmt(totalTax) + ' <span class="sm dim">元</span></div></div>' +
      '</div>';

    if (!canCreate) {
      head += '<p class="sm dim" style="margin:0">招商引资需要一定职权。晋升到<b>正处级</b>（市长、县委书记）后即可主导项目。</p></div>';
      return head;
    }

    /* 洽谈按钮 */
    head += '<div style="display:flex;gap:7px;align-items:center;margin-bottom:12px;flex-wrap:wrap">' +
      '<button class="btn primary" data-proj-new="1" ' + ((p.ap || 0) < 1 ? 'disabled' : '') + '>＋ 接待一家意向企业（1 行动点）</button>' +
      '<span class="sm dim">找项目、谈投资，每谈成一个都是硬政绩</span></div>';

    /* 项目列表 */
    const active = p.projects.filter(x => x.stage !== 'dead');
    if (!active.length) {
      head += '<div style="text-align:center;padding:26px 0;color:#a89878">' +
        '<div style="font-size:20px;margin-bottom:8px">◇</div>' +
        '<div class="sm">还没有在谈的项目</div>' +
        '<div class="sm dim" style="margin-top:4px">点上面的按钮，接待一家意向企业</div></div></div>';
      return head;
    }

    head += active.map(pj => {
      const st = PROJ.STAGES[pj.stage] || PROJ.STAGES.intent;
      const ind = PROJ.INDUSTRIES.find(x => x.k === pj.ind) || {};
      let actions = '';
      if (pj.stage === 'intent') {
        actions = '<button class="btn sm primary" data-proj-talk="' + pj.id + '" ' + ((p.ap || 0) < 2 ? 'disabled' : '') + '>去谈（2 点 · 2 万）</button>';
      } else if (pj.stage === 'approved') {
        actions = '<button class="btn sm primary" data-proj-approve="' + pj.id + '" ' + ((p.ap || 0) < 3 ? 'disabled' : '') + '>推开工（3 点）</button>';
      } else if (pj.stage === 'building') {
        const need = Math.round(6 + pj.land / 200);
        const pct = Math.min(100, Math.round(pj.months / need * 100));
        actions = '<div style="min-width:110px"><div class="prog" style="height:5px"><i style="width:' + pct + '%"></i></div>' +
          '<div class="sm dim" style="margin-top:2px">工期 ' + pj.months + '/' + need + ' 月</div></div>';
      } else {
        actions = '<span class="tag" style="background:#e6f2e9;color:#3f7d5c">年税收 ' + fmt(pj.tax) + '</span>';
      }
      return '<div style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:8px;background:#fffdfa">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
          '<span style="font-size:17px;color:' + st.c + '">' + (pj.ic || '◇') + '</span>' +
          '<b style="font-size:13.5px">' + pj.corp + '</b>' +
          '<span class="tag" style="font-size:11px;background:#f3edf8;color:#6b477f">' + pj.indName + '</span>' +
          '<span class="tag" style="font-size:11px;background:' + st.c + '15;color:' + st.c + '">' + st.n + '</span>' +
          '<span style="margin-left:auto">' + actions + '</span>' +
        '</div>' +
        '<div style="display:flex;gap:14px;margin-top:6px;font-size:11px;color:#7a7186;flex-wrap:wrap">' +
          '<span>投资 <b style="color:#5b3b6f">' + pj.inv + '</b> 亿</span>' +
          '<span>用地 <b style="color:#5b3b6f">' + pj.land + '</b> 亩</span>' +
          '<span>就业 <b style="color:#5b3b6f">' + pj.jobs + '</b> 人</span>' +
          '<span>年税收 <b style="color:#3f7d5c">' + fmt(pj.tax) + '</b></span>' +
          '<span>难度 <b style="color:' + (pj.diff > 70 ? '#a5463e' : pj.diff > 50 ? '#8a6a33' : '#3f7d5c') + '">' + pj.diff + '</b></span>' +
        '</div>' +
        (ind.desc ? '<div class="sm dim" style="margin-top:4px;font-size:11px">' + ind.desc + '</div>' : '') +
        (pj.note ? '<div class="sm" style="margin-top:4px;font-size:11px;color:#8a6a33">' + pj.note + '</div>' : '') +
      '</div>';
    }).join('');

    head += '</div>';

    /* 项目日志 */
    if ((p.projLog || []).length) {
      head += '<div class="card">' +
        '<div class="ch"><span class="ic blue">记</span><h3>招商与项目台账</h3></div>' +
        p.projLog.slice(0, 12).map(x =>
          '<div style="display:flex;gap:8px;font-size:12.5px;padding:4px 0;border-bottom:1px dashed var(--line)">' +
          '<span class="dim" style="flex:none">' + x.d + '</span>' +
          '<span style="color:#5b3b6f">' + x.t + '</span></div>').join('') +
        '</div>';
    }
    return head;
  };

  /* ---------------- 绑定 ---------------- */
  PROJ.bind = function (g) {
    document.querySelectorAll('[data-proj-new]').forEach(el => {
      el.onclick = () => {
        const p = g.player;
        if ((p.ap || 0) < 1) { if (window.toast) toast('行动点不够'); return; }
        p.ap -= 1;
        p.projects = p.projects || [];
        const pj = PROJ.makeIntention(g, p.level || 0);
        p.projects.push(pj);
        if (window.toast) toast('接待了 ' + pj.corp + '，正在洽谈 ' + pj.indName + ' 项目');
        if (window.save) save();
        if (window.renderGame) renderGame();
      };
    });

    document.querySelectorAll('[data-proj-talk]').forEach(el => {
      el.onclick = () => {
        const r = PROJ.talk(g, el.dataset.projTalk);
        if (window.modal) {
          modal(r.ok ? '签约成功' : '谈判结果',
            '<div style="text-align:center;padding:10px 0">' +
            '<div style="font-size:15px;color:' + (r.ok ? '#3f7d5c' : '#a5463e') + ';margin-bottom:8px">' + r.msg + '</div>' +
            '<div class="sm dim">本次成功率 ' + (r.rate || 0) + '%</div></div>',
            [{ n: '知道了', c: 'primary' }]);
        }
        if (window.save) save();
        if (window.renderGame) renderGame();
      };
    });

    document.querySelectorAll('[data-proj-approve]').forEach(el => {
      el.onclick = () => {
        const r = PROJ.approve(g, el.dataset.projApprove);
        if (window.toast) toast(r.msg);
        if (window.save) save();
        if (window.renderGame) renderGame();
      };
    });
  };
})();

;
/* ============================================================
   仕途 · 政绩档案 & 人生里程碑
   把玩家做过的事按时间线整理，形成可回顾的履历
   ============================================================ */
(function () {
  'use strict';
  const ARCH = {};
  window.ARCH = ARCH;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------------- 里程碑定义 ---------------- */
  ARCH.MILESTONES = [
    { k: 'first_post',  n: '入仕',           d: '第一次上任',            lv: 0, ic: '仕' },
    { k: 'first_task',  n: '首件公文',       d: '完成第一个工作任务',     lv: 0, ic: '务' },
    { k: 'level1',      n: '副科级',         d: '第一次提拔',            lv: 1, ic: '升' },
    { k: 'level2',      n: '正科级',         d: '主政一个科室',          lv: 2, ic: '升' },
    { k: 'first_fire',  n: '首次免职',       d: '第一次免掉一个人',       lv: 2, ic: '免' },
    { k: 'level4',      n: '正处级',         d: '成为一方主官',          lv: 4, ic: '升' },
    { k: 'first_proj',  n: '首个招商项目',   d: '谈成第一个招商项目',     lv: 4, ic: '商' },
    { k: 'level6',      n: '副厅级',         d: '进入' + DIVL.city + '班子',          lv: 6, ic: '升' },
    { k: 'level8',      n: '副部级',         d: '成为' + DIVL.province + '领导',          lv: 8, ic: '升' },
    { k: 'level9',      n: '正部级',         d: '主政一省',              lv: 9, ic: '冠' },
    { k: 'proj10',      n: '招商十强',       d: '累计投产 10 个项目',     lv: 4, ic: '商' },
    { k: 'clean_year',  n: '清廉年',         d: '廉洁 85 以上满一年',     lv: 0, ic: '廉' },
    { k: 'risk_free',   n: '零风险',         d: '任职 5 年风险始终 0',    lv: 0, ic: '安' },
    { k: 'family',      n: '成家',           d: '结为配偶',              lv: 0, ic: '家' },
    { k: 'child',       n: '添丁',           d: '有孩子',                lv: 0, ic: '子' },
    { k: 'buy_car',     n: '提车',           d: '买了第一辆车',           lv: 0, ic: '车' },
    { k: 'house',       n: '安家',           d: '买了第一套房',           lv: 0, ic: '房' },
  ];

  /* ---------------- 计算已达成 ---------------- */
  ARCH.reached = function (g) {
    const p = g.player;
    const lv = p.level || 0;
    const projs = (p.projects || []).filter(x => x.stage === 'done');
    const m = {};
    ARCH.MILESTONES.forEach(x => { m[x.k] = false; });

    m.first_post = (p.history || []).length > 0;
    m.first_task = (p.monthsWorked || 0) > 0;
    m.level1 = lv >= 1;
    m.level2 = lv >= 2;
    m.level4 = lv >= 4;
    m.level6 = lv >= 6;
    m.level8 = lv >= 8;
    m.level9 = lv >= 9;
    m.first_fire = (p.enemies || []).length > 0;
    m.first_proj = projs.length > 0;
    m.proj10 = projs.length >= 10;
    m.clean_year = (p.attrs && p.attrs.clean >= 85);
    m.risk_free = (window.RISK ? RISK.get(g) : 0) === 0 && (p.monthsWorked || 0) >= 60;
    m.family = !!(p.spouse);
    m.child = !!((p.family && p.family.children && p.family.children.length));
    m.buy_car = (p.garage || []).length > 0;
    m.house = !!(p.house);
    return m;
  };

  ARCH.progress = function (g) {
    const r = ARCH.reached(g);
    const total = ARCH.MILESTONES.length;
    const done = ARCH.MILESTONES.filter(x => r[x.k]).length;
    return { done, total, pct: Math.round(done / total * 100), map: r };
  };

  /* ---------------- 时间线 ---------------- */
  ARCH.timeline = function (g) {
    const p = g.player;
    const items = [];

    /* 履历: 公车采购充电财政等工作记录不进履历;回避核查只留任免通知;
       破格依据已与任职记录合并,不重复长文 */
    if (window.__sanitizeResume) __sanitizeResume(g);
    (p.history || []).forEach(h => {
      const t = String(h || '');
      if (/公务用车|公车派车|充电设施|财政支出|车辆采购|采购入账|回避核查|破格提拔 · 依据/.test(t)) return;
      items.push({ t: t.replace(/undefined|null|NaN/g, '原任职务（旧档未记录）'), k: 'post', n: '任职' });
    });

    /* 任免通知 */
    if (window.AP && AP.list) {
      (AP.list(g) || []).forEach(x => {
        if (x.self) items.push({ t: '你被任命为 ' + x.post, k: 'appoint', n: '任免' });
      });
    }

    /* 项目台账 */
    (p.projLog || []).forEach(x => {
      items.push({ t: x.d + ' · ' + x.t, k: 'proj', n: '招商', date: x.d });
    });

    /* 风险事件 */
    (p.riskLog || []).forEach(x => {
      items.push({ t: x.date + ' · ' + x.note + '（风险 +' + x.v + '）', k: 'risk', n: '风险', date: x.date });
    });

    /* 工资记录（只取年终） */
    (p.salaryLog || []).slice(-6).forEach(x => {
      items.push({ t: x.date + ' · 工资到账 ¥' + Math.round(x.amount).toLocaleString('zh-CN'), k: 'money', n: '收入', date: x.date });
    });

    /* 按时间倒序（能解析日期的） */
    return items.reverse().slice(0, 60);
  };

  /* ---------------- 政绩统计 ---------------- */
  ARCH.stats = function (g) {
    const p = g.player;
    const projs = p.projects || [];
    const done = projs.filter(x => x.stage === 'done');
    const totalInv = done.reduce((a, b) => a + (b.inv || 0), 0);
    const totalTax = done.reduce((a, b) => a + (b.tax || 0), 0);
    const totalJobs = done.reduce((a, b) => a + (b.jobs || 0), 0);
    const taskDone = (p.taskLog || []).length || 0;

    return {
      months: p.monthsWorked || 0,
      tenure: p.tenureInLevel || 0,
      projects: done.length,
      invest: totalInv,
      tax: totalTax,
      jobs: totalJobs,
      tasks: taskDone,
      risk: window.RISK ? RISK.get(g) : 0,
      clean: Math.round((p.attrs && p.attrs.clean) || 0),
      exam: Math.round((p.exam || 0) * 10) / 10,
      perf: Math.round((p.perf || 0) * 10) / 10,
      netWorth: Math.round((p.netWorth || 0) * 10) / 10,
    };
  };

  /* ---------------- 渲染 ---------------- */
  ARCH.render = function (g) {
    const p = g.player;
    const lv = p.level || 0;
    const prog = ARCH.progress(g);
    const st = ARCH.stats(g);
    const tl = ARCH.timeline(g);
    const C = window.LVNAMES || [];
    const lvName = C[lv] || '科员';

    let html = '';

    /* 个人档案与考核详情（首页精简后完整资料在此与人物卡/人生页查看，同一底册） */
    html += '<div class="card"><div class="ch"><span class="ic green">档</span><h3>个人档案与考核</h3>' +
      '<span class="tail">' + (window.__tenureText ? __tenureText() : '') + '</span></div>' +
      '<div class="kv"><span>姓名 / 年龄 / 性别</span><span>' + p.name + ' · ' + p.age + '岁 · ' + p.sex + '</span></div>' +
      '<div class="kv"><span>民族 / 籍贯 / 政治面貌</span><span>' + (p.nation || '汉族') + ' · ' +
        (p.hometownProv ? p.hometownProv + '·' + (p.hometownCity || '') : '—') + ' · ' + (p.politics || '—') + '</span></div>' +
      '<div class="kv"><span>学历 / 专长 / 语言</span><span>' + p.edu + '·' + p.school + '·' + p.major + ' · ' +
        (p.specialty || '—') + ' · ' + (window.__langText ? __langText(p) : '普通话') + '</span></div>' +
      '<div class="kv"><span>职级</span><span>' + (p.rank || p.rankId || '科员') + '</span></div>' +
      '<div class="kv"><span>年度考核</span><span>' + ((p.evalYears || []).length
        ? p.evalYears.map(y => y.y + '年' + y.grade).join('、') : '尚无记录') + ' · 下次 ' + (g.year + 1) + '年1月</span></div>' +
      '<div class="kv"><span>平时考核</span><span>考察评价 ' + ((p.examPts || 0) >= 85 ? '优秀' : (p.examPts || 0) >= 70 ? '良好' : (p.examPts || 0) >= 55 ? '称职' : '待改进') + ' · 近三年 ' + ((p.evalYears || []).slice(-3).map(y => y.y + '年' + y.grade).join('、') || '暂无') + ' · 绩效 ' + Math.min(100, p.perf || 0).toFixed(1) +
        ' · 廉洁 ' + Math.round((p.attrs && p.attrs.clean) || 60) + ' · 风险 ' + st.risk + '</span></div>' +
      '<div class="kv"><span>晋升资格</span><span>八项条件+职数空缺单独核，见任务页「考核与晋升资格」；无统一届期，不自动升降</span></div>' +
      '</div>';

    /* 顶部：达成度 */
    html += '<div class="card">' +
      '<div class="ch"><span class="ic green">档</span><h3>政绩档案</h3>' +
      '<span class="tail">' + lvName + ' · 任职 ' + st.months + ' 个月</span></div>';

    html += '<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">' +
      '<div style="font-size:20px;font-weight:400;color:#5b3b6f;font-variant-numeric:tabular-nums">' + prog.done +
      '<span style="font-size:15px;color:#a89878">/' + prog.total + '</span></div>' +
      '<div style="flex:1">' +
        '<div class="prog" style="height:7px"><i style="width:' + prog.pct + '%;background:linear-gradient(90deg,#9a79bd,#5b3b6f)"></i></div>' +
        '<div class="sm dim" style="margin-top:3px">里程碑达成 ' + prog.pct + '%</div>' +
      '</div></div>';

    /* 关键数据 */
    html += '<div class="row flex" style="gap:8px;flex-wrap:wrap">' +
      '<div class="stat" style="flex:1 1 120px"><div class="lab">招商投产</div><div class="val">' + st.projects + ' <span class="sm dim">个</span></div></div>' +
      '<div class="stat" style="flex:1 1 120px"><div class="lab">累计投资</div><div class="val">' + st.invest.toFixed(1) + ' <span class="sm dim">亿</span></div></div>' +
      '<div class="stat" style="flex:1 1 120px"><div class="lab">带动就业</div><div class="val">' + st.jobs + ' <span class="sm dim">人</span></div></div>' +
      '<div class="stat" style="flex:1 1 120px"><div class="lab">廉洁</div><div class="val" style="color:' + (st.clean >= 70 ? '#3f7d5c' : st.clean >= 50 ? '#8a6a33' : '#a5463e') + '">' + st.clean + '</div></div>' +
      '<div class="stat" style="flex:1 1 120px"><div class="lab">风险</div><div class="val" style="color:' + (st.risk >= 70 ? '#a5463e' : st.risk >= 50 ? '#8a6a33' : '#3f7d5c') + '">' + st.risk + '</div></div>' +
      '<div class="stat" style="flex:1 1 120px"><div class="lab">净资产</div><div class="val">' + st.netWorth + ' <span class="sm dim">万</span></div></div>' +
      '</div>';
    html += '</div>';

    /* 里程碑 */
    html += '<div class="card">' +
      '<div class="ch"><span class="ic gold" style="background:#fdf4e4;color:#8a6a33">程</span><h3>人生里程碑</h3>' +
      '<span class="tail">' + prog.done + ' / ' + prog.total + '</span></div>';

    const reached = prog.map;
    html += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:7px">';
    ARCH.MILESTONES.forEach(x => {
      const got = reached[x.k];
      const need = x.lv > 0 && lv < x.lv;
      html += '<div style="border:1px solid ' + (got ? '#b8d9c4' : 'var(--line)') + ';' +
        'background:' + (got ? '#f2f9f4' : '#fffdfa') + ';border-radius:9px;padding:8px 9px;' +
        (need ? 'opacity:.45;' : '') + '">' +
        '<div style="display:flex;align-items:center;gap:5px">' +
          '<span style="width:17px;height:17px;border-radius:5px;display:grid;place-items:center;font-size:11px;flex:none;' +
            'background:' + (got ? '#4a8c5c' : '#efe8dc') + ';color:' + (got ? '#fff' : '#a89878') + '">' +
            (got ? '✓' : x.ic) + '</span>' +
          '<b style="font-size:12.5px;color:' + (got ? '#3f7d5c' : '#7a7186') + '">' + x.n + '</b>' +
        '</div>' +
        '<div style="font-size:11px;color:#a89878;margin-top:2px;line-height:1.4">' +
          (got ? x.d : (need ? '需 ' + (C[x.lv] || '') + ' 以上' : x.d)) + '</div>' +
      '</div>';
    });
    html += '</div></div>';

    /* 时间线 */
    if (tl.length) {
      html += '<div class="card">' +
        '<div class="ch"><span class="ic blue">线</span><h3>履历时间线</h3>' +
        '<span class="tail">最近 ' + tl.length + ' 条</span></div>';
      const KIND = {
        post: ['#6b477f', '任'],
        appoint: ['#2b6cb0', '免'],
        proj: ['#3f7d5c', '商'],
        risk: ['#a5463e', '险'],
        money: ['#8a6a33', '薪'],
      };
      html += '<div style="position:relative;padding-left:16px">' +
        '<div style="position:absolute;left:5px;top:4px;bottom:4px;width:1px;background:linear-gradient(180deg,#c9b8d8,transparent)"></div>' +
        tl.map(x => {
          const kc = KIND[x.k] || ['#7a7186', '记'];
          return '<div style="position:relative;padding:4px 0 8px">' +
            '<span style="position:absolute;left:-13px;top:6px;width:8px;height:8px;border-radius:50%;background:' + kc[0] + '"></span>' +
            '<div style="font-size:12.5px;line-height:1.5;color:#5b3b6f">' + x.t + '</div>' +
            '</div>';
        }).join('') +
        '</div></div>';
    } else {
      html += '<div class="card"><div class="ch"><span class="ic blue">线</span><h3>履历时间线</h3></div>' +
        '<p class="sm dim" style="margin:0">还没有记录。做任务、升职、招商都会记在这里。</p></div>';
    }

    return html;
  };

  /* ---------------- 绑定 ---------------- */
  ARCH.bind = function (g) {
    /* 纯展示，无需绑定 */
  };
})();

;
/* ============================================================
   仕途 · 职级与排行榜
   正部级 → 副部级 → 正厅级 → … → 科员（正式开放最高正部级）
   ============================================================ */
(function () {
  'use strict';
  const RK = {};
  window.RANKV = RK;

  /* ---------------- 排行榜层级：正式开放最高正部级 ----------------
     只列正部级与副部级，不设国家级正职/副职层级。 */
  RK.ALL_TIERS_FULL = [
    { id: 'prov1', level: 8, name: '正部级', short: '正部级', power: 90, color: '#a8392f',
      desc: DIVL.province + '党委书记、政府正职、人大主任、政协主席、中央部委正职',
      posts: ['省委书记', '省人大常委会主任', '省长', '省政协主席', '中央部委正职'] },
    { id: 'prov2', level: 7, name: '副部级', short: '副部级', power: 84, color: '#b04a38',
      desc: '省委常委、副省长、中央部委副职',
      posts: ['省委副书记', '常务副省长', '省委常委', '副省长'] },
  ];
  RK.TIERS = RK.ALL_TIERS_FULL.slice();

  RK.tierOf = lv => RK.TIERS.find(t => t.level === lv) || RK.TIERS[RK.TIERS.length - 1];
  RK.byLevelOrLowest = lv => RK.TIERS.find(t => t.level === lv) || RK.TIERS[RK.TIERS.length - 1];
  RK.tierByName = n => RK.TIERS.find(t => t.name === n || t.short === n);

  /* 游戏职级（0-9） → 排行榜职级 */
  /* 游戏职级 0-9 → 排行榜职级 3-11
     0 科员→3、1 副科→4、2 正科→5、3 副处→6、4 正处→7
     5 副厅→8、6 正厅→9、7 副部→10、8 正部→11、9 省委书记→11 */
  /* 游戏 0-9 → 三档职级：0-6 一律算正部级以下（归入正部级展示），7-8 正部级，9 正部级 */
  /* 游戏职级 0-9 → 排行榜职级标签 + 权力分 */
  RK.GAME_LV = [
    { lv: 0, name: '科员',     short: '科员',   power: 6  },
    { lv: 1, name: '副科级',   short: '副科',   power: 14 },
    { lv: 2, name: '正科级',   short: '正科',   power: 22 },
    { lv: 3, name: '副处级',   short: '副处',   power: 33 },
    { lv: 4, name: '正处级',   short: '正处',   power: 45 },
    { lv: 5, name: '副厅级',   short: '副厅',   power: 58 },
    { lv: 6, name: '正厅级',   short: '正厅',   power: 70 },
    { lv: 7, name: '副部级',   short: '副部',   power: 85 },
    { lv: 8, name: '正部级',   short: '正部',   power: 90 },
    { lv: 9, name: '正部级', short: '正部', power: 95 },
  ];
  RK.gameToTier = function (gameLevel) {
    const lv = Math.max(0, Math.min(9, Math.round(gameLevel || 0)));
    return RK.GAME_LV[lv].lv;
  };
  RK.lvInfo = function (gameLevel) {
    const lv = Math.max(0, Math.min(9, Math.round(gameLevel || 0)));
    return RK.GAME_LV[lv];
  };

  /* ---------------- 生成全国干部 ---------------- */
  const SUR = ['高','崔','丁','赵','唐','沈','郭','曹','周','肖','谢','林','罗','李','王','张','刘','陈','杨','黄','吴','徐','孙','马','朱','胡','何','宋','许','韩'];
  const GIV = ['彬刚','平鹏','远勇','睿涛','旭浩','斌宇','凯鹏','伟旭','文涛','丹欣','超','磊','嘉','明志','建华','国强','海峰','志明','建军','文博','承志','向东','卫东','俊杰','晓东'];

  const hsh = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); };
  const sd = k => { let s = hsh(k) || 1; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };
  const pk = (r, a) => a[Math.floor(r() * a.length)];

  /* 31 个内地省一层行政区（按经济权重排实权） */
  const PROV = [
    ['广东省', 1.85], ['江苏省', 1.72], ['山东省', 1.65], ['浙江省', 1.58], ['河南省', 1.42],
    ['四川省', 1.35], ['湖北省', 1.28], ['福建省', 1.22], ['湖南省', 1.18], ['安徽省', 1.15],
    ['上海市', 1.48], ['北京市', 1.45], ['重庆市', 1.10], ['河北省', 1.05], ['陕西省', 1.00],
    ['江西省', 0.96], ['辽宁省', 0.94], ['云南省', 0.92], ['广西壮族自治区', 0.90], ['山西省', 0.86],
    ['内蒙古自治区', 0.84], ['贵州省', 0.82], ['新疆维吾尔自治区', 0.80], ['天津市', 0.78],
    ['黑龙江省', 0.76], ['吉林省', 0.74], ['甘肃省', 0.66], ['海南省', 0.60],
    ['宁夏回族自治区', 0.46], ['青海省', 0.42], ['西藏自治区', 0.40],
  ];

  /* 生成全国干部名录：各省书记/政府正职/人大主任/政协主席与常委副职
     全部来自统一人物底册（本省与组织架构同一 personId）；
     中央部委正职按正部级列入，姓名虚构确定性生成。 */
  const CENTRAL_POSTS = ['国家发展和改革委员会主任', '教育部部长', '科学技术部部长',
    '工业和信息化部部长', '公安部部长', '民政部部长', '司法部部长', '财政部部长',
    '人力资源和社会保障部部长', '自然资源部部长', '生态环境部部长', '住房和城乡建设部部长',
    '交通运输部部长', '水利部部长', '农业农村部部长', '商务部部长', '文化和旅游部部长',
    '国家卫生健康委员会主任', '退役军人事务部部长', '应急管理部部长', '中国人民银行行长',
    '审计署审计长', '中央组织部部长', '中央宣传部部长', '中央统一战线工作部部长'];
  RK.build = function (seed, g) {
    const r = sd('rankv|' + (seed || 1));
    const list = [];
    let id = 0;
    const usedNames = new Set();
    const nm = () => { let n, gd = 0; do { n = pk(r, SUR) + pk(r, GIV); } while (usedNames.has(n) && gd++ < 999); usedNames.add(n); return n; };
    const t1 = RK.ALL_TIERS_FULL[0], t2 = RK.ALL_TIERS_FULL[1];
    const pos = (g && g.player && g.player.position) || {};
    const TOP = [['sec', 0], ['npcChair', 1], ['govHead', 2], ['cppccChair', 3]];
    const VICE = ['depSec', 'exec', 'cdiSec', 'orgMin', 'propMin', 'unitedMin', 'legalSec', 'partyOffice', 'depGov1', 'depGov2', 'depGov3', 'depGov4'];
    PROV.forEach(([prov, w]) => {
      let team = null;
      if (typeof REG !== 'undefined') {
        if (g && pos.province === prov) team = REG.team(g, 'province');
        else team = REG.team({ seed: (g && g.seed) || seed || 1,
          player: { name: '', level: 0, position: { province: prov, city: '', county: '', org: '', title: '' } },
          regOverrides: {} }, 'province', prov, '', '');
      }
      if (!team) return;
      TOP.forEach(([k, ord]) => {
        const seat = team.byKey[k]; if (!seat) return;
        usedNames.add(seat.name);
        list.push({ id: ++id, tier: t1.id, level: 8, tierName: t1.name, power: t1.power,
          post: seat.title, name: seat.isPlayer ? seat.name + '（你）' : seat.name,
          age: seat.age, sex: seat.sex, edu: seat.edu, faction: seat.growth,
          province: prov, weight: w, fixOrder: ord, order: ord,
          postKey: k, personId: seat.personId, me: !!seat.isPlayer });
      });
      VICE.forEach((k, i) => {
        const seat = team.byKey[k]; if (!seat) return;
        usedNames.add(seat.name);
        list.push({ id: ++id, tier: t2.id, level: 7, tierName: t2.name, power: t2.power,
          post: seat.title, name: seat.isPlayer ? seat.name + '（你）' : seat.name,
          age: seat.age, sex: seat.sex, edu: seat.edu, faction: seat.growth,
          province: prov, weight: w, fixOrder: 10 + i, order: 10 + i,
          postKey: k, personId: seat.personId, me: !!seat.isPlayer });
      });
    });
    CENTRAL_POSTS.forEach((post, i) => {
      list.push({ id: ++id, tier: t1.id, level: 8, tierName: t1.name, power: t1.power,
        post, name: nm(), age: 54 + Math.floor(r() * 9), sex: r() < 0.85 ? '男' : '女',
        edu: pk(r, ['硕士', '博士', '本科']),
        faction: pk(r, ['高校科研背景', '组织人事经历', '综合经历', '改革试点经历', '工程技术背景']),
        province: '中央部委', weight: 1.2, fixOrder: 4 + (i % 5), order: 4 + (i % 5),
        postKey: 'central', personId: 'central|' + post });
    });
    list.forEach(x => {
      x.score = x.power * 1000 - (x.fixOrder || 0) * 10 + (x.weight || 0);
    });
    list.sort((a, b) => b.score - a.score);
    list.forEach((x, i) => x.rank = i + 1);
    return list;
  };

  /* ---------------- 渲染 ---------------- */
  const state = { filter: 'all', prov: '' };

  window.renderRankPage = function (g) {
    const p = g.player;
    const key = 'rankv3|' + (g.seed || 0) + '|' + (p.level || 0) + '|' + ((p.position || {}).title || '') + '|' + ((p.position || {}).province || '');
    if (!g.__rankV || g.__rankV.key !== key) {
      g.__rankV = { key, list: RK.build(g.seed, g) };
    }
    let all = g.__rankV.list.slice();
    if ((p.level || 0) >= 8 && window.CENTRAL) { /* CENTRAL2 排行榜扩中央层 */
      const seen = {};
      CENTRAL.roster(g).filter(r => r.level >= 10 && !r.isPlayer).forEach(r => {
        if (seen[r.personId]) return; seen[r.personId] = 1;
        const pw = r.level === 12 ? 100 : r.level === 11 ? 99 : 98;
        all.push({ id: 'c|' + r.personId, tier: 'central' + r.level, level: r.level,
          tierName: r.levelName, power: pw, post: r.title +
            (r.concurrentTitles && r.concurrentTitles.length ? '，兼任' + r.concurrentTitles.join('、') : ''),
          name: r.name, age: r.age, faction: '中央', me: false, personId: r.personId,
          province: '', weight: 1, order: 12 - r.level, score: pw * 1000 - (12 - r.level) });
      });
    }

    /* 插入玩家：副部级及以上进榜；本省班子席位已在底册名单中则不重复插入 */
    const gameLv = p.level || 0;
    const mi = RK.lvInfo(gameLv);
    const pos = p.position || {};
    const myPost = (pos.title || p.title || mi.name);
    const alreadyIn = all.some(x => x.me);
    const eligible = gameLv >= 7 && !alreadyIn;
    const me = eligible ? {
      id: 0, tier: gameLv >= 10 ? 'central' + gameLv : gameLv >= 8 ? 'prov1' : 'prov2',
      level: gameLv >= 10 ? gameLv : gameLv >= 8 ? 8 : 7,
      tierName: gameLv >= 11 ? '正国级' : gameLv === 10 ? '副国级' : gameLv >= 8 ? '正部级' : '副部级',
      power: mi.power, post: myPost, name: (p.name || '你') + '（你）',
      age: p.age, faction: '综合经历', me: true, personId: 'player',
      province: pos.province || '', weight: 1,
    } : (alreadyIn ? all.find(x => x.me) : null);
    if (me) {
      me.order = 5;
      me.score = me.power * 1000 - 5;
    }
    if (me && !alreadyIn) all = all.concat([me]);
    all.sort((a, b) => b.score - a.score || (b.me ? 1 : -1));
    all.forEach((x, i) => x.rank = i + 1);
    const meRow = all.find(x => x.me);
    const myRank = meRow ? meRow.rank : 0;
    const total = all.length;

    /* 筛选 */
    let shown = all;
    if (state.filter === 'prov' && state.prov) shown = all.filter(x => x.province === state.prov || x.me);
    if (state.filter === 'top') shown = all.slice(0, 60);
    if (state.filter === 'near') {
      const idx = all.findIndex(x => x.me);
      if (idx >= 0) shown = all.slice(Math.max(0, idx - 15), idx + 16);
      else shown = all.slice(-30);   /* 不在榜 → 看最后 30 名（最接近副部级的） */
    }

    /* 按职级分组 */
    const groups = [];
    let last = '';
    shown.forEach(x => {
      if (x.tier !== last) { groups.push({ tier: x.tier, level: x.level, rows: [] }); last = x.tier; }
      
      groups[groups.length - 1].rows.push(x);
    });

    const tierMeta = function (id) {
      if (id === 'mine') {
        const mi2 = RK.lvInfo(p.level || 0);
        return { id: 'mine', level: mi2.lv, name: mi2.name, short: mi2.short,
                 power: mi2.power, color: '#8a6a33', posts: [mi2.name] };
      }
      if (/^central1[012]$/.test(id)) { const L = +id.slice(7);
        return { id, level: L, name: L === 12 ? '中共中央总书记' : L === 11 ? '正国级' : '副国级',
          short: L === 12 ? '总书记' : L === 11 ? '正国' : '副国',
          power: L === 12 ? 100 : L === 11 ? 99 : 98, color: '#8a2f2b',
          posts: L === 12 ? ['中共中央总书记'] : L === 11 ? ['政治局常委', '国务院总理'] : ['政治局委员', '副总理'] }; }
      return RK.TIERS.find(t => t.id === id) || RK.TIERS[0];
    };

    const row = x => {
      const tm = tierMeta(x.tier);
      return '<div style="display:flex;align-items:center;gap:7px;padding:5px 9px;font-size:12.5px;' +
        'border-bottom:1px dotted rgba(91,59,111,.12);' + (x.me ? 'background:#fdf4e4;' : '') + '">' +
        '<span style="width:36px;text-align:right;color:#b0a288;font-size:11px;flex:none">' + x.rank + '</span>' +
        (window.AV ? AV.box(x.name, { size: 22, age: x.age, sex: x.sex, me: !!x.me, personId: x.personId }) : '') +
        '<span style="min-width:64px;font-weight:400;' + (x.me ? 'color:#8a6a33' : 'color:#3a3548') + '">' + x.name +
          (x.me ? '<span class="tag" style="font-size:11px;background:#fdf4e4;color:#8a6a33;margin-left:3px">你</span>' : '') + '</span>' +
        '<span style="flex:1;color:#3a3548;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + x.post + '</span>' +
        (x.province ? '<span class="sm dim" style="font-size:11px;flex:none">' + x.province.replace(/省$|市$|自治区$|壮族|回族|维吾尔/g, '') + '</span>' : '') +
        '<span style="width:48px;text-align:right;font-size:11px;color:' + tm.color + ';font-weight:400;flex:none">' + x.power + '</span>' +
        '</div>';
    };

    const head =
      '<div class="ch"><span class="ic">榜</span><h3>全国干部排行榜</h3>' +
        '<span class="tail">' + (gameLv >= 11 ? '总书记 · 正国级 · 副国级 · ' : gameLv >= 10 ? '正国级 · 副国级 · ' : gameLv >= 8 ? '副国级 · ' : '') +
        '正部级 · 副部级 · 共 ' + total + ' 人</span></div>' +

      /* 我的位置 */
      (me
        ? '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 12px;border-radius:10px;' +
            'background:linear-gradient(100deg,#fdf4e4,#f7eef8);border:1px solid #e8dcc4;margin-bottom:10px">' +
            '<div style="text-align:center"><div style="font-size:20px;font-weight:400;color:#8a6a33">' + myRank + '</div>' +
              '<div class="sm dim" style="font-size:11px">全国排名</div></div>' +
            '<div style="width:1px;height:32px;background:#e0d6c2"></div>' +
            '<div><div style="font-size:13.5px;font-weight:400;color:#5b3b6f">' + myPost + '</div>' +
              '<div class="sm dim">' + mi.name + ' · 权力分 ' + mi.power + ' · 超过全国 ' +
                Math.round((1 - myRank / total) * 100) + '% 的干部</div></div>' +
          '</div>'
        : '<div style="padding:10px 12px;border-radius:10px;background:#faf8fc;border:1px solid #e6dcc8;margin-bottom:10px">' +
            '<div style="font-size:12.5px;font-weight:400;color:#7a7186">你不在这个榜单里</div>' +
            '<div class="sm dim" style="font-size:11px;margin-top:3px">' +
              '本榜列正部级、副部级两个层级。你当前是 <b style="color:#5b3b6f">' + mi.name + '</b>' +
              '（' + myPost + ' · 权力分 ' + mi.power + '），' +
              '距副部级还差 <b style="color:#a5463e">' + Math.max(0, 7 - gameLv) + ' 级</b>。</div>' +
          '</div>') +

      /* 筛选 */
      '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px">' +
        [['all', '全部'], ['top', '前 60 名'], ['near', '我附近']].map(([k, n]) =>
          '<button data-rkfilter="' + k + '" style="border:1px solid ' + (state.filter === k ? '#8a6a33' : '#ddd') + ';' +
            'background:' + (state.filter === k ? '#8a6a33' : '#fff') + ';color:' + (state.filter === k ? '#fff' : '#666') + ';' +
            'border-radius:6px;padding:3px 11px;font-size:11px;cursor:pointer">' + n + '</button>').join('') +
        '<select data-rkprov style="margin-left:6px;padding:3px 8px;border:1px solid #ddd;border-radius:6px;font-size:11px;background:#fff">' +
          '<option value="">按省份筛选</option>' +
          PROV.map(([n]) => '<option value="' + n + '"' + (state.prov === n ? ' selected' : '') + '>' + n + '</option>').join('') +
        '</select>' +
      '</div>';

    /* 职级阶梯图例 */
    const ladder = '<div style="display:flex;gap:3px;flex-wrap:wrap;margin-bottom:10px;font-size:11px">' +
      RK.TIERS.map(t =>
        '<span style="background:' + t.color + '1a;color:' + t.color + ';border-radius:4px;padding:2px 7px">' +
          t.short + '</span>').join('') + '</div>';

    const body = groups.map(gr => {
      const tm = tierMeta(gr.tier);
      return '<div style="margin-bottom:9px">' +
        '<div style="display:flex;align-items:center;gap:7px;padding:6px 9px;border-radius:7px 7px 0 0;' +
          'background:' + tm.color + '14;border-left:3px solid ' + tm.color + '">' +
          '<b style="color:' + tm.color + ';font-size:12.5px">' + tm.name + '</b>' +
          '<span class="sm dim" style="font-size:11px">' + tm.posts.slice(0, 3).join(' / ') +
            (tm.posts.length > 3 ? ' 等' : '') + '</span>' +
          '<span style="margin-left:auto;font-size:11px;color:#7a7186">' + gr.rows.length + ' 人 · 权力分 ' + tm.power + '</span>' +
        '</div>' +
        '<div style="border:1px solid ' + tm.color + '22;border-top:0;border-radius:0 0 7px 7px;overflow:hidden;background:#fffdfb">' +
          gr.rows.map(row).join('') + '</div></div>';
    }).join('');

    return '<div class="card">' + head + ladder +
      '<div id="rankList" style="max-height:62vh;overflow:auto;padding-right:4px">' + body + '</div>' +
    '</div>';
  };

  window.bindRankPage = function (g) {
    document.querySelectorAll('[data-rkfilter]').forEach(e => e.onclick = () => {
      state.filter = e.dataset.rkfilter;
      if (state.filter !== 'prov') state.prov = '';
      window.__render && window.__render();
    });
    document.querySelectorAll('[data-rkprov]').forEach(e => e.onchange = () => {
      state.prov = e.value;
      state.filter = e.value ? 'prov' : 'all';
      window.__render && window.__render();
    });
  };
})();

;
/* ============================================================
   仕途 · 兼任 / 提拔规则 / 顶部职务 / 豪车性质 / 结婚年龄
   玩家与 NPC 同一套兼任规则；兼任只来自规则表（高配/交流/
   机构改革/特殊安排），不随机拼岗位；工资只一份，权限按
   实际岗位业务判断，不叠加权力分。
   ============================================================ */
(function () {
  'use strict';
  const CONC = {};
  window.CONC = CONC;
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const absM = g => (g.year || 2024) * 12 + (g.month || 1);
  const dateTxt = g => (g.year || 2024) + '年' + (g.month || 1) + '月';
  function toast(m) { if (window.__toast) window.__toast(m); }
  function saveRender() { if (window.__render) window.__render(); if (window.__saveSoon) __saveSoon(); else if (window.__save) window.__save(); }
  function addRisk(g, v, note) {
    const p = g.player; p.riskLog = p.riskLog || [];
    p.riskLog.push({ kind: 'lux', note, v, date: g.year + '/' + g.month });
    if (p.attrs && typeof p.attrs.clean === 'number')
      p.attrs.clean = Math.max(0, Math.min(100, p.attrs.clean + (v > 0 ? -Math.ceil(v / 5) : 2)));
  }
  function news(g, t) {
    g.news = g.news || [];
    g.news.unshift({ t, date: g.year + '/' + g.month + '/' + (g.day || 1), kind: 'info' });
    if (g.news.length > 80) g.news.length = 80;
  }

  /* ---------- 玩家主职/兼任 ---------- */
  CONC.playerConcurrent = function (g) {
    const p = g.player || {};
    if (!Array.isArray(p.concurrent)) p.concurrent = [];
    return p.concurrent.filter(c => c && !c.ended);
  };
  CONC.mainTitleShort = function (g) {
    const p = g.player || {}, pos = p.position || {};
    let title = String(pos.title || p.title || p.rank || '科员');
    const org = String(pos.org || ''), sec = String(pos.sec || '');
    /* 去掉职务里重复的机构前缀，再拼机构+内设+职务，避免只显示“科员” */
    let t = title;
    if (org && t.indexOf(org) === 0) t = t.slice(org.length);
    if (t.length > 2) t = t.replace(/^(省|市|县|区|乡镇|街道)/, function (m) {
      return /^(省委|市委|县委|区委|省政府|市政府|县政府|区政府)/.test(title) ? m : '';
    });
    const isStaff = /科员|工作人员|办事员/.test(t);
    const isSecHead = /科长|股长|处长|室主任|主任$/.test(t) && sec && t.indexOf(sec) < 0;
    let main;
    if (/书记$|省长$|市长$|县长$|区长$|副省长|副市长|副县长|副区长|常委/.test(title) && !org)
      main = title;
    else if (isStaff) main = (org || pos.county || '') + sec + t;
    else if (isSecHead) main = (org || '') + sec + t;
    else if (org && t && title.indexOf(org) < 0 && !/书记|省长|市长|县长|区长|常委|副省长|副市长|副县长|副区长/.test(t))
      main = org + t;
    else main = title;
    return main.replace(/·/g, '') || title;
  };
  CONC.topTitle = function (g) {
    const conc = CONC.playerConcurrent(g);
    let s = CONC.mainTitleShort(g);
    if (conc.length) s += '，兼任' + conc.map(c => c.title).join('、兼任');
    return s;
  };
  CONC.profileConcText = function (g) {
    const conc = CONC.playerConcurrent(g);
    if (!conc.length) return '';
    return ' · 兼任：' + conc.map(c => c.title).join('、');
  };
  CONC.syncTop = function (g) {
    const btn = document.getElementById('btnMyPost');
    if (!btn || !g || !g.player) return;
    const conc = CONC.playerConcurrent(g);
    btn.innerHTML = '<span class="myPostTxt">' + esc(CONC.topTitle(g)) + '</span>';
    btn.title = '本人职务：' + CONC.topTitle(g) + '（点击打开人物卡）';
    btn.onclick = () => CONC.openPlayerCard(g);
  };
  CONC.openPlayerCard = function (g) {
    const p = g.player, pos = p.position || {};
    const scope = window.REG && REG.playerScope ? REG.playerScope(g) : 'district';
    const area = scope === 'province' ? pos.province : scope === 'city' ? pos.city : pos.county;
    const archive = window.__archivePlaceOf(area, scope);
    let superior = null;
    try { superior = window.REG ? REG.playerLeader(g) : null; } catch (e) {}
    const person = {
      personId: 'player', isPlayer: true, name: p.name, sex: p.sex, age: p.age,
      edu: p.edu, school: p.school, major: p.major, underSchool: p.underSchool,
      underMajor: p.underMajor, title: CONC.mainTitleShort(g),
      level: (p.highRank ? p.highRank : (/级$/.test(p.rank || '') ? p.rank : (p.rank || '') + '级')),
      levelNum: Math.min(8, p.level || 0), scope, area,
      org: pos.org || '', duty: '主职务职责按岗位业务线考核；兼任职务按兼任岗位业务履职，工资只按主职一份发放。',
      growth: p.growth || '综合经历',
    };
    if (window.openPersonCard) window.openPersonCard(person, {
      area, province: pos.province || '', city: pos.city || '', scope,
      superior: superior && !superior.none ? superior : { none: true, title: (superior && superior.title) || '上级党委' },
      subordinates: [], peers: [], moves: (p.history || []).slice(-8).map(h => ({ date: '', text: h })),
      archivePlace: archive,
      orgRelation: window.__partyShortOf(area, scope),
    });
  };

  /* 兼任规则表：新主职 -> 应配兼任（高配/机构设置/特殊安排） */
  CONC.concForJob = function (g, j) {
    const p = g.player, pos = p.position || {};
    const title = String(j.t || j.title || ''), org = String(j.orgName || j.org || j.unit || '');
    const area = j.area || pos.county || pos.city || pos.province || '';
    const out = [];
    const add = (t, o, organ, preside, line, why) =>
      out.push({ title: t, org: o, area, start: dateTxt(g), end: '', organ, preside: !!preside, line: line || '', why: why || '' });
    const c = /省/.test(title + org) && (j.level || 0) >= 7 ? '省'
      : /县|区/.test(area) && (j.level || 0) <= 4 ? (area.replace(/.*(县|区|市)$/, '$1') === '市' ? '市' : area.slice(-1))
      : '市';
    if (/^副(省长|市长|县长|区长)$/.test(title) && (j.line === 'police' || /公安/.test(org + title))) {
      const pol = c === '省' ? '省公安厅厅长' : c + '公安局局长';
      add(pol, c === '省' ? '省公安厅' : c + '公安局', c + '人大常委会', true, 'police', '政府副职分管公安并兼任公安机关主要负责人（特殊工作安排）');
    }
    if (/纪委书记$/.test(title) && !/副/.test(title)) {
      add(c + '监察委员会主任', c + '纪委监委', c + '人大常委会', true, 'discipline', '纪委监委合署办公，纪委书记兼任监察委员会主任（机构设置）');
    }
    /* FIX3I 玩家兼任与NPC同规则：常委兼部门、政府副职党组、专职副书记党校、书记军区 */
    var deptConc = title.match(/常委、(.+?(?:组织部部长|宣传部部长|统战部部长|政法委书记|秘书长|办公室主任))$/);
    if (deptConc) add(deptConc[1], org, '同级党委', true, j.line || 'party', '党委常委兼任党委工作部门主要负责人');
    if (/常务副(省长|市长|县长|区长|州长)$/.test(title)) {
      add(c + '政府党组副书记', c + '人民政府', '同级党委', false, 'local', '常务副职兼任政府党组副书记');
      if (/常委/.test(title)) add('常务副' + title.match(/(省长|市长|县长|区长|州长)$/)[1], c + '人民政府', c + '人大常委会', false, 'local', '常委兼任政府常务副职');
    } else if (/^副(省长|市长|县长|区长|州长)$/.test(title) || /常委、副(省长|市长|县长|区长|州长)$/.test(title)) {
      add(c + '政府党组成员', c + '人民政府', '同级党委', false, 'local', '政府副职为政府党组成员');
      if (/常委/.test(title)) add(title.replace(/^.*常委、/, ''), c + '人民政府', c + '人大常委会', false, 'local', '常委兼任政府副职');
    }
    if (/副书记（专职）$|专职副书记$/.test(title)) {
      add(c + '委党校校长', c + '委党校', '同级党委', true, 'party', '专职副书记兼任同级党委党校校长');
    }
    if (/^(省委书记|市委书记|县委书记|区委书记)$/.test(title)) {
      add(c === '省' ? '省军区党委第一书记' : c === '市' ? '军分区党委第一书记' : '人民武装部党委第一书记',
        '军事机关', '上级党委', false, 'party', '党委书记兼任军事机关党委第一书记（党管武装）');
    }
    if (/(省长|市长|县长|区长|州长)$/.test(title) && !/副/.test(title)) {
      if (!/副书记/.test(title)) add(c + '委副书记', c + '委', '上级党委', false, 'local', '政府正职兼任同级党委副书记（班子设置）');
      add(c + '政府党组书记', c + '人民政府', '同级党委', true, 'local', '政府正职兼任政府党组书记');
    }
    if (/(局长|厅长)$/.test(title) && !/副|公安/.test(title) && (j.level || 0) >= 2) {
      add('党组书记', org, '同级党委', true, j.line || '', '部门主要负责人兼任党组书记（机构设置；个别部门分任）');
    }
    if (/公安局局长$|公安厅厅长$/.test(title) && !/副/.test(title)) {
      add('党委书记', org, '同级党委', true, 'police', '公安机关主要负责人兼任党委书记（机构设置）');
    }
    if (/(县委书记|区委书记)$/.test(title) && (j.level || 0) === 4) {
      /* 高配：政绩突出县委书记可兼市人大常委会副主任，个人级别高配副厅 */
      const merit = (p.examPts || 0) >= 68;
      if (merit) {
        add('市人大常委会副主任', '市人大常委会', '市人民代表大会', false, 'local',
          '县委书记高配兼任市人大常委会副主任，个人级别按副厅级高配，主职仍为县委书记');
        p.highRank = '副厅级（高配）';
      }
    }
    if (!/县委书记|区委书记/.test(title)) delete p.highRank;
    return out;
  };
  /* 主职变化：检查原兼任是否仍合适，不合适自动不再担任并留记录 */
  CONC.onTakeJob = function (g, j, from, ctx) {
    const p = g.player;
    const old = CONC.playerConcurrent(g);
    const fresh = CONC.concForJob(g, j);
    const freshTitles = fresh.map(c => c.title);
    old.forEach(c => {
      if (!freshTitles.includes(c.title)) {
        c.ended = true; c.end = dateTxt(g);
        p.history.push(dateTxt(g) + ' · 不再担任 · 免去兼任的' + c.title + '职务（主职务变化后原兼任不再适合，主职任免不受影响）');
        news(g, '任免：' + p.name + '不再担任兼任的' + c.title + '职务');
        if (window.CAREER && CAREER.record) {
          try {
            CAREER.record({ fromTitle: '兼任' + c.title, toTitle: '不再担任' + c.title,
              fromLevel: p.level || 0, toLevel: p.level || 0, mode: '不再担任' },
              '不再担任', [['级别变化', '级别未变，主职务不变'],
                ['岗位性质', '兼任职务免去，不等于免去主职务'],
                ['职责变化', '不再承担' + c.title + '职责'],
                ['平台变化', '主职平台不变'],
                ['安排原因', '主职务变化后原兼任与新岗位不再适合'],
                ['后续影响', '按新主职与新兼任考核']], '');
          } catch (e) {}
        }
      }
    });
    p.concurrent = fresh;
    fresh.forEach(c => {
      p.history.push(dateTxt(g) + ' · 兼任 · 任' + (j.t || j.title) + '，兼任' + c.title +
        '（' + c.org + '，任免机关：' + c.organ + '' /* B42 主持工作只用于空缺 */ + '；' + c.why + '）');
      news(g, '任免：' + p.name + '任' + (j.t || j.title) + '，兼任' + c.title);
    });
    if (ctx && ctx.breakBasis) CONC.onBreakDone(g, ctx);
    g.__regCache = {}; /* 兼任变化后底册重建，组织架构兼任席位同步 */
    CONC.syncTop(g);
  };
  CONC.effectiveLines = function (g) {
    const lines = [];
    try { if (window.POSTSYS) lines.push(POSTSYS.classify(g).line); } catch (e) {}
    CONC.playerConcurrent(g).forEach(c => { if (c.line && !lines.includes(c.line)) lines.push(c.line); });
    return lines;
  };

  /* ---------- 人物卡兼任栏目（第一屏） ---------- */
  CONC.centralOrgan = function (title) {
    title = String(title || '');
    if (/^(国家主席|国家副主席|中央军委主席)$/.test(title)) return '全国人民代表大会';
    if (/^中央军委(副主席|委员)$/.test(title)) return '全国人民代表大会常务委员会';
    if (/^(全国人大常委会委员长|全国人大常委会副委员长|全国人大常委会秘书长|国务院总理|国家监察委员会主任|最高人民法院院长|最高人民检察院检察长)$/.test(title)) return '全国人民代表大会';
    if (/^(国务院副总理|国务委员|国务院秘书长)$/.test(title)) return '全国人民代表大会常务委员会';
    if (/^(全国政协主席|全国政协副主席|全国政协秘书长|中国人民政治协商会议全国委员会主席)$/.test(title)) return '中国人民政治协商会议全国委员会';
    if (/^(中共中央总书记|中共中央政治局常委|中共中央政治局委员|中共中央书记处书记|中央纪委书记|中央纪委常务副书记|中央纪委副书记|中央纪律检查委员会书记)$/.test(title)) return '中共中央委员会';
    if (/^(中华全国总工会主席)$/.test(title)) return '中华全国总工会执行委员会';
    if (/^(共青团中央书记处第一书记)$/.test(title)) return '共青团中央委员会';
    if (/^(全国妇联主席)$/.test(title)) return '全国妇联执行委员会';
    if (/^(中国科协主席)$/.test(title)) return '中国科协全国委员会';
    if (/^(中国文联主席)$/.test(title)) return '中国文联全国委员会';
    if (/^(中国作协主席)$/.test(title)) return '中国作协全国委员会';
    if (/^(中国侨联主席)$/.test(title)) return '中国侨联全国委员会';
    if (/^(中国残联主席)$/.test(title)) return '中国残联主席团';
    if (/^(全国工商联主席)$/.test(title)) return '全国工商联执行委员会';
    if (/^(中国红十字会会长)$/.test(title)) return '中国红十字会理事会';
    if (/^(中央|中共中央)/.test(title)) return '中共中央委员会';
    if (/^(外交部|国防部|教育部|科学技术部|工业和信息化部|公安部|国家安全部|民政部|司法部|财政部|人力资源和社会保障部|自然资源部|生态环境部|住房和城乡建设部|交通运输部|水利部|农业农村部|商务部|文化和旅游部|退役军人事务部|应急管理部)部长$/.test(title)) return '全国人民代表大会常务委员会';
    if (/^(国家发展和改革委员会主任|国家民族事务委员会主任|国家卫生健康委员会主任|中国人民银行行长|审计署审计长)$/.test(title)) return '全国人民代表大会常务委员会';
    if (/^(国务院参事室主任)$/.test(title)) return '国务院';
    if (/(局长|署长|主席)$/.test(title)) return '国务院';
    return '';
  };
  CONC.normalizeCentral = function (d) {
    var top = /中共中央总书记|国家主席|中央军委主席|全国人民代表大会常务委员会委员长|国务院总理|全国政协主席/;
    var posts = [d.main].concat(d.conc || []);
    var central = posts.some(function (c) { return top.test(String(c.title || '')) || !!CONC.centralOrgan(c.title); })
      || /^(正国|副国)级/.test(String(d.level || ''));
    if (!central) return d;
    var isTop = posts.some(function (c) { return top.test(String(c.title || '')); });
    posts.forEach(function (c) {
      var organ = CONC.centralOrgan(c.title);
      if (organ || top.test(String(c.title || ''))) {
        c.area = '全国'; c.tier = '中央';
        if (top.test(String(c.title || ''))) c.level = '正国级';
        if (organ) c.organ = organ;
      }
    });
    d.area = '全国'; d.tier = '中央';
    if (isTop) { d.level = '正国级'; d.rankTitle = '正国级领导职务'; }
    else if (/^副国级$/.test(String(d.level || ''))) d.rankTitle = '副国级领导职务';
    return d;
  };
  CONC.postsOf = function (person, o) {
    o = o || {};
    if (person && (person.personId === 'player' || person.isPlayer) && window.G && window.G.player) {
      const g = window.G, p = g.player, pos = p.position || {};
      return CONC.normalizeCentral({
        main: { title: CONC.mainTitleShort(g), org: pos.org || '', area: person.area || pos.county || pos.city || pos.province || '',
          start: '', organ: (window.__FIX3B ? __FIX3B.organFor({ toOrg: pos.org || '', toTitle: pos.title || '', toLevel: p.level || 0, toProvince: pos.province, toCity: pos.city, toArea: pos.county }) : '中共地方党委组织部'), preside: /书记$|长$|主任$/.test(String(pos.title || '')) && !/副/.test(String(pos.title || '')) },
        conc: CONC.playerConcurrent(g),
        level: person.level || (/级$/.test(p.rank || '') ? p.rank : (p.rank || '') + '级'),
        rankTitle: p.rankId || pos.title || p.rank || '',
        area: person.area || pos.county || pos.city || pos.province || '',
      });
    }
    const main = person.mainPost || { title: person.title || '', org: person.org || '',
      area: person.area || o.area || '', start: person.startDate || '', organ: person.organ || (window.__FIX3B ? __FIX3B.organFallback() : '中共地方党委'), preside: !!person.preside };
    return CONC.normalizeCentral({
      main: Object.assign({}, main),
      conc: (person.concurrentPosts || []).map(function (c) { return Object.assign({}, c); }),
      level: person.level || '', rankTitle: person.rankTitle || person.level || '',
      area: person.area || o.area || main.area || '',
    });
  };
  CONC.cardHtml = function (person, o) {
    const d = CONC.postsOf(person, o);
    const row = (k, v) => '<div style="display:flex;gap:8px;padding:3px 0;font-size:12.5px;border-bottom:1px dotted rgba(91,59,111,.12)">' +
      '<span style="color:#8a8a94;flex:none;min-width:76px">' + k + '</span><span style="flex:1">' + v + '</span></div>';
    const fmt = (c, isConc) => (isConc
      ? '<span class="concTxt">' + esc(c.title) + '</span>'
      : '<span style="color:#2F2A33">' + esc(c.title) + '</span>') +
      (c.org ? '（' + esc(window.__fixOrgName ? __fixOrgName(c.org, c.area) : c.org) + (c.area ? ' · ' + esc(c.area) : '') + '）' : '') +
      '<span class="sm dim" style="display:block;font-size:11px">' +
      (c.start ? '任职 ' + esc(c.start) + ' 起' : '现任') + (c.end ? ' 至 ' + esc(c.end) : '') +
      ' · 任免机关：' + esc(c.organ || (window.__FIX3B ? __FIX3B.organFor({ toOrg: c.org, toTitle: c.title, toArea: c.area }) : '中共地方党委')) + '' +
      (c.why ? '<br>' + esc(c.why) : '') + '</span>';
    let h = '<div style="background:#FFFDF8;border:1px solid #E7E0D4;border-radius:10px;padding:8px 10px;margin-bottom:10px">';
    h += row('主职务', fmt(d.main));
    h += row('兼任职务', d.conc.length ? d.conc.map(c => fmt(c, true)).join('<div style="height:4px"></div>') : '<span class="sm dim">无兼任</span>');
    h += row('个人级别', esc(d.level || '—') + '　<span class="sm dim">职级：' + esc(d.rankTitle || '—') + '</span>');
    h += row('所在地区', esc(d.area || '—') + (d.tier ? ' · ' + esc(d.tier) : (DIVADAPT.areaCombined(d.area) ? ' · ' + esc(DIVADAPT.areaCombined(d.area)) : '')));
    if (d.conc.length) {
      h += row('兼任领导关系', d.conc.map(c =>
        '<span class="concTxt">' + esc(c.title) + '</span>：' + (/国家主席/.test(c.title) ? '受全国人民代表大会监督、对全国人民代表大会负责'
          : /中央军委主席/.test(c.title) ? '对全国人民代表大会及其常务委员会负责'
          : /中共中央总书记/.test(c.title) ? '由中共中央委员会选举、对中共中央委员会负责'
          : /监委/.test(c.title) ? '受同级党委与上级纪委监委双重领导'
          : /人大/.test(c.title) ? '向同级人民代表大会负责，受党委领导'
          : /公安/.test(c.title) ? '受同级政府与上级公安机关双重领导'
          : /党组|党委书记/.test(c.title) ? '受同级党委领导'
          : /副书记/.test(c.title) ? '受同级党委书记领导' : '受同级党委、政府领导')).join('<br>'));
      h += '<div class="sm dim" style="font-size:11px;margin-top:4px">兼任不叠加权力分与工资：工资只按主职一份发放，权限按各岗位实际业务判断；免去兼任不等于免去主职务。</div>';
    }
    h += '</div>';
    return h;
  };

  /* ---------- 提拔规则补充：动议/年龄参考/破格 ---------- */
  CONC.ageNote = function (g) {
    const p = g.player, lv = p.level || 0, age = p.age || 30;
    const typical = [24, 28, 32, 37, 42, 47, 51, 55, 58, 58][Math.min(9, lv)];
    if (age <= typical - 4) return '组织评价（参考）：年轻干部培养窗口，培养时间较充足；年龄小不跳过任职年限与组织程序。';
    if (age >= typical + 6) return '组织评价（参考）：年龄结构匹配度一般，但年龄较大不等于不能提拔，仍看实绩、考核与岗位需要；无全国统一年龄硬门槛。';
    return '组织评价（参考）：年龄结构匹配，培养时间较充足；年龄只作参考因素，不设正科满30/35/40岁之类硬门槛。';
  };
  CONC.breakBasis = function (g) {
    const p = g.player;
    const hist = p.history || [];
    const news = (g.news || []).map(n => typeof n === 'string' ? n : (n.t || n.text || ''));
    const findEv = re => {
      const h = hist.slice().reverse().find(x => re.test(String(x)));
      if (h) return String(h).replace(/^\d{4}年\d{1,2}月\s*·\s*/, '').slice(0, 42);
      const n = news.find(x => re.test(String(x)));
      return n ? String(n).slice(0, 42) : '';
    };
    const when = g.year + '年' + g.month + '月';
    const ev1 = findEv(/防汛|抢险|险情|应急处置|抗洪|救灾|事故处置|隐患整改/);
    if (ev1) return when + '组织调研认定：' + ev1 + '，处置果断、群众评价好，属工作特殊需要';
    const ev2 = findEv(/改革|试点|攻坚|招商|项目落地|债务化解|信访积案化解/);
    if (ev2 && ((p.perf || 0) >= 80 || (p.examPts || 0) >= 80))
      return when + '干部考察记录：' + ev2 + '，关键任务取得突破且考核群众评价突出，属特别优秀';
    if (p.growth === '边疆地区' || findEv(/边疆|艰苦|驻村|援藏|援疆/))
      return when + '组织部门核实：长期在艰苦边疆/基层一线工作，' + (findEv(/边疆|艰苦|驻村|援藏|援疆/) || '实绩记录在档') + '，属工作特殊需要';
    const ev3 = findEv(/表彰|记功|嘉奖|优秀公务员|先进个人/);
    if (ev3) return when + '依据表彰记录：' + ev3 + '，经组织考察属特别优秀干部';
    return '';
  };
  CONC.breakEligibility = function (g) {
    const p = g.player, lv = p.level || 0, abs = absM(g);
    const reasons = [];
    if (lv >= 8) reasons.push('正部级以上不再破格，须完整任期');
    if ((g.monthsWorked || 0) < 12) reasons.push('新录用试用期未满（试用期一年），不得破格');
    if ((p.tenureInLevel || 0) < 12) reasons.push('任现职极短（不足12个月），不得破格');
    if (p.clueFreezeUntil && abs < p.clueFreezeUntil) reasons.push('处分/线索影响期内，不得破格');
    if (window.RISK && RISK.get(g) >= 25) reasons.push('廉政风险偏高，不得破格');
    if ((p.breakCount || 0) >= 1) reasons.push('一生破格已达上限1次，不得再次破格');
    if (p.lastBreakAbs && abs - p.lastBreakAbs < 60) reasons.push('距上次破格不足5年，不得连续破格');
    const basis = CONC.breakBasis(g);
    if (!basis) reasons.push('无特别优秀/工作特殊需要的具体依据（重大险情、关键改革、艰苦地区实绩），不启动破格');
    return { ok: !reasons.length, reasons, basis };
  };
  CONC.monthly = function (g) {
    const p = g.player, abs = absM(g);
    /* 破格事件稀有触发：符合资格后每月小概率进入组织视野，不能刷政绩固定触发 */
    if (!g.breakPromoOffer && !g.breakPromoActive && !g.promoFlow) {
      const el = CONC.breakEligibility(g);
      if (el.ok && Math.random() < 0.08) {
        g.breakPromoOffer = { basis: el.basis, atAbs: abs, expiresAbs: abs + 6 };
        news(g, '组织部门在干部调研中关注到你的突出表现，拟按破格提拔程序研究（依据：' + el.basis + '）。仍须推荐、考察、集体讨论、公示。');
      }
    }
    if (g.breakPromoOffer && abs > g.breakPromoOffer.expiresAbs) g.breakPromoOffer = null;
    /* 豪车廉政风险情形低频出现 */
    if (!g.luxOffer && (p.level || 0) >= 3 && Math.random() < 0.10) {
      const kinds = ['enterprise', 'borrowBoss', 'reception'];
      g.luxOffer = { kind: kinds[Math.floor(Math.random() * kinds.length)], atAbs: abs };
    }
    if (g.luxOffer && abs - g.luxOffer.atAbs > 3) g.luxOffer = null;
  };
  CONC.startBreakPromo = function (g) {
    const el = CONC.breakEligibility(g);
    if (!el.ok) { toast('不能破格：' + el.reasons.join('；')); return false; }
    if (!g.breakPromoOffer) { toast('尚未触发破格提拔事件：特别优秀或工作特殊需要时组织才会启动，不能自行申请刷取'); return false; }
    g.breakPromoActive = { basis: g.breakPromoOffer.basis, atAbs: absM(g) };
    g.breakPromoOffer = null;
    if (window.__promo && __promo.makeVacancy) __promo.makeVacancy(true);
    news(g, '破格提拔程序启动：依据「' + g.breakPromoActive.basis + '」。破格一生仅1次、只破任职年限12个月，不越两级，仍走推荐、考察、集体讨论、公示、任职全程序。');
    toast('破格程序启动：去考核与晋升资格卡进入任职流程（年限只破12个月，其余条件照查）');
    saveRender();
    return true;
  };
  CONC.onBreakDone = function (g, ctx) {
    const p = g.player;
    p.breakCount = (p.breakCount || 0) + 1;
    p.lastBreakAbs = absM(g);
    g.breakPromoActive = null;
    /* 破格依据与任职记录合并一条(careerLog.breakBasis),不再单独push长文进history */
    const last = (g.careerLog || [])[0];
    if (last && !last.breakBasis) last.breakBasis = ctx.breakBasis || '';
  };
  CONC.promoExtraHtml = function (g) {
    const p = g.player;
    let h = '<p class="sm dim" style="margin:8px 0 0">组织动议可在任期内因岗位空缺、换届、交流、机构调整、重大工作需要启动，不只在固定节点检查一次；年度考核优秀、重大任务实绩、急难险重表现增加进入组织视野概率，只是推荐依据，不等于自动升职。任职年限不能被好感、送礼或一键任务替代。</p>' +
      '<p class="sm dim" style="margin:4px 0 0">' + esc(CONC.ageNote(g)) + '</p>';
    if (g.breakPromoActive) {
      h += '<div style="border:1px solid #e8cf8f;background:#fffaf0;border-radius:10px;padding:9px 11px;margin-top:8px">' +
        '<b>破格提拔程序已启动</b><div class="sm" style="margin-top:3px">依据：' + esc(g.breakPromoActive.basis) +
        '。一生仅1次、只破任职年限12个月，不越两级（已破格 ' + (p.breakCount || 0) + '/1 次）；推荐、考察、集体讨论、公示一步不少。</div></div>';
    } else if (g.breakPromoOffer) {
      h += '<div style="border:1px solid #e8cf8f;background:#fffaf0;border-radius:10px;padding:9px 11px;margin-top:8px">' +
        '<b>组织拟按破格提拔研究</b><div class="sm" style="margin:3px 0 7px">依据：' + esc(g.breakPromoOffer.basis) +
        '。破格事件少见，过期作废；启动后仍走完整程序。</div>' +
        '<button class="btn sm primary" data-breakpromo="1" style="min-height:44px">按程序启动破格提拔研究</button></div>';
    }
    return h;
  };

  /* ---------- 豪车：图鉴与私人市场（与公务采购严格区分） ---------- */
  CONC.LUX = [
    { id: 'benz_s', t: '奔驰S级', ver: 'S 450 L', price: 110, maint: 1.2, color: '#14181f', note: '私人豪华轿车，不得作公务配车' },
    { id: 'bmw7', t: '宝马7系', ver: '735Li', price: 95, maint: 1.1, color: '#1b2430', note: '私人豪华轿车，不得作公务配车' },
    { id: 'audi_a8', t: '奥迪A8', ver: 'A8L 55 TFSI', price: 90, maint: 1.05, color: '#10141a', note: '私人豪华轿车；公务超标遗留A6L另行处置' },
    { id: 'porsche_pan', t: '保时捷Panamera', ver: 'Panamera 2.9T', price: 120, maint: 1.4, color: '#3a3f47', note: '私人跑车系轿车，维护成本高' },
    { id: 'bentley', t: '宾利飞驰', ver: 'Flying Spur V8', price: 280, maint: 2.6, color: '#232a33', note: '超豪华私人车辆，收入不符必触发财产说明' },
    { id: 'rolls', t: '劳斯莱斯古斯特', ver: 'Ghost', price: 500, maint: 4.5, color: '#0d0f12', note: '超豪华私人车辆，绝非升官奖励或身份象征' },
  ];
  CONC.luxSvg = function (m) {
    return '<svg viewBox="0 0 320 120" style="width:100%;height:110px;display:block;background:linear-gradient(180deg,#eef1f5,#dde3ea)" role="img" aria-label="' + esc(m.t) + '示意图">' +
      '<path d="M18 84 L42 62 Q78 54 112 50 Q140 30 178 30 Q222 30 248 52 Q288 58 302 72 L304 84 Q304 92 294 92 L276 92 A20 20 0 0 0 236 92 L104 92 A20 20 0 0 0 64 92 L28 92 Q18 92 18 84 Z" fill="' + m.color + '"/>' +
      '<path d="M122 50 Q146 36 176 36 Q210 36 232 52 Z" fill="#9fb4c4" opacity=".85"/>' +
      '<circle cx="84" cy="92" r="15" fill="#22262c"/><circle cx="84" cy="92" r="7" fill="#c8cfd6"/>' +
      '<circle cx="256" cy="92" r="15" fill="#22262c"/><circle cx="256" cy="92" r="7" fill="#c8cfd6"/>' +
      '<text x="10" y="18" font-size="11" fill="#7a7e89">示意图（非实拍）</text></svg>';
  };
  CONC.legalAnnualIncome = function (g) {
    const p = g.player;
    let y = 0;
    try { if (window.EX && EX.salaryOf) y += EX.salaryOf(p.level || 0) * 12 / 10000; } catch (e) {}
    if (p.spouse && p.spouse.salary) y += p.spouse.salary * 12 / 10000;
    return Math.round(y * 10) / 10;
  };
  CONC.luxCheck = function (g, m) {
    const p = g.player;
    const net = p.netWorth || 0, debt = p.debt || 0, annual = CONC.legalAnnualIncome(g);
    const after = Math.round((net - m.price) * 10) / 10;
    const mismatch = m.price > net * 0.7 || (annual > 0 && m.price > annual * 6);
    return { net, debt, annual, after, mismatch,
      maintRatio: annual > 0 ? Math.round(m.maint * 12 / annual * 100) : 999 };
  };
  CONC.buyLux = function (g, id) {
    const m = CONC.LUX.find(x => x.id === id); if (!m) return;
    const p = g.player, chk = CONC.luxCheck(g, m);
    const body = '<p style="line-height:1.9;margin:0">私人购买<b>' + m.t + ' ' + m.ver + '</b>，车价 <b>' + m.price + ' 万元</b>，月维护约 ' + m.maint + ' 万元。<br>' +
      '家庭净资产 ' + chk.net.toFixed(1) + ' 万 · 合法年收入约 ' + chk.annual + ' 万（本人工资' + (p.spouse ? '+配偶收入' : '') + '）· 现有负债 ' + chk.debt + ' 万<br>' +
      '全款购后净资产 ' + chk.after + ' 万，维护费约占合法年收入 ' + chk.maintRatio + '%。' +
      (chk.mismatch ? '<br><b style="color:#a5463e">车价与合法收入/净资产明显不符：购买须作财产说明，可能触发审计关注与廉政风险，不得只扣钱了事。</b>' : '') +
      '<br><span class="sm dim">豪车只能私人购买并登记财产来源；不得用公务采购、不得接受企业长期提供、不得绑靓号，号牌按登记地随机核发普通号。升职不奖励豪车。</span></p>';
    const doBuy = (mode) => {
      p.privateCars = p.privateCars || [];
      let plate = '待登记';
      try { if (window.__carInfo && __carInfo.allocPlate) plate = __carInfo.allocPlate({ energy: '燃油' }); } catch (e) {}
      if (mode === 'loan') {
        const loan = Math.max(0, Math.round((m.price - Math.max(0, chk.net)) * 10) / 10);
        p.debt = Math.round(((p.debt || 0) + loan) * 10) / 10;
        p.netWorth = Math.max(0, Math.round((chk.net - m.price + loan) * 10) / 10);
        p.privateCars.push({ model: m.id, t: m.t, plate, price: m.price, maint: m.maint, date: dateTxt(g), source: '家庭储蓄+银行贷款' + loan + '万', loan });
        p.history.push(dateTxt(g) + ' · 私人购车 ' + m.t + '（' + plate + '，贷款' + loan + '万，月供与维护形成资金压力）');
        toast('已贷款购车：负债增至 ' + p.debt + ' 万，维护月支出 ' + m.maint + ' 万，量入为出');
      } else {
        p.netWorth = chk.after;
        p.privateCars.push({ model: m.id, t: m.t, plate, price: m.price, maint: m.maint, date: dateTxt(g),
          source: mode === 'explain' ? '财产说明：家庭储蓄与合法收入' : mode === 'violate' ? '来源说明不清' : '家庭储蓄与合法收入' });
        p.history.push(dateTxt(g) + ' · 私人购车 ' + m.t + '（' + plate + '，普通随机号牌，资金来源已登记）');
        if (mode === 'explain') {
          if (chk.net >= m.price * 1.5) toast('财产说明通过：储蓄与合法收入可覆盖车价，已登记备案');
          else { addRisk(g, 8, '豪车财产说明后审计关注：' + m.t); toast('已作财产说明，但审计仍关注收入与车价匹配度，廉政风险+8'); }
        } else if (mode === 'violate') {
          addRisk(g, 18, '违规购买与收入不符豪车：' + m.t);
          p.clueFreezeUntil = Math.max(p.clueFreezeUntil || 0, absM(g) + 6);
          g.seizedCars = g.seizedCars || [];
          g.seizedCars.push({ t: m.t, plate, price: m.price, state: '查扣', reason: '财产来源说明不清，纪检监察机关查扣核查' });
          p.privateCars.pop();
          toast('违规购买触发核查：车辆已被查扣，廉政风险+18，任职冻结6个月。涉案车辆走查扣→封存→评估→拍卖，所得上缴财政');
        } else toast('已私人购车 ' + m.t + '（' + plate + '），维护费每月自动支出');
      }
      saveRender();
    };
    const btns = [];
    if (chk.net >= m.price) {
      btns.push({ n: chk.mismatch ? '作财产说明后购买' : '说明资金来源并全款购买', c: 'primary',
        fn: () => doBuy(chk.mismatch ? 'explain' : 'cash') });
      if (chk.mismatch) btns.push({ n: '不说明来源强行购买（违规）', fn: () => doBuy('violate') });
    } else if (m.price <= Math.max(30, chk.net * 2.2)) {
      btns.push({ n: '贷款购买（负债+资金压力）', c: 'primary', fn: () => doBuy('loan') });
    } else {
      btns.push({ n: '资金明显不足，放弃', c: 'primary', fn: () => toast('净资产与合法收入远不足以购买' + m.t + '，银行亦不会批贷') });
    }
    btns.push({ n: '暂缓购买', fn: () => toast('已暂缓：豪车不是必需品，更不是身份证明') });
    if (window.__modal) window.__modal('私人购车 · 资金来源说明', body, btns);
  };
  CONC.luxEvent = function (g, accept) {
    const offer = g.luxOffer; if (!offer) return;
    const p = g.player;
    const names = { enterprise: '辖区企业长期提供一辆奔驰S级供你使用',
      borrowBoss: '老板把自己的宝马7系长期借给你开',
      reception: '接待办安排超标豪车专车接送你调研' };
    g.luxOffer = null;
    if (!accept) {
      if (p.attrs) p.attrs.clean = Math.min(100, (p.attrs.clean || 60) + 2);
      p.examPts = (p.examPts || 0) + 1;
      p.history.push(dateTxt(g) + ' · 拒绝' + names[offer.kind] + '，按规定使用公务用车平台车辆');
      news(g, '你拒绝了违规用车安排，廉洁评价上升');
      toast('已拒绝并登记：廉洁+2，考察分+1');
    } else {
      addRisk(g, 15, '违规接受豪车安排：' + names[offer.kind]);
      p.borrowedLux = { kind: offer.kind, since: dateTxt(g) };
      g.seizedCars = g.seizedCars || [];
      g.seizedCars.push({ t: offer.kind === 'borrowBoss' ? '宝马7系（企业车辆）' : '奔驰S级（企业车辆）',
        plate: '企业号牌', price: 100, state: '查扣', reason: '违规接受企业提供豪车，巡察发现后查扣核查' });
      p.history.push(dateTxt(g) + ' · 违规接受' + names[offer.kind] + '，巡察组已记录，车辆被查扣核查');
      news(g, '巡察发现违规用车线索，涉案豪车已被查扣');
      toast('违规接受：廉政风险+15，车辆查扣走封存→评估→拍卖流程，所得上缴财政不归个人');
    }
    saveRender();
  };
  CONC.seizeAdvance = function (g, i) {
    const car = (g.seizedCars || [])[i]; if (!car) return;
    const flow = ['查扣', '封存', '评估', '拍卖'];
    const idx = flow.indexOf(car.state);
    if (idx < 0 || idx >= flow.length - 1) {
      const income = Math.round(car.price * 0.4 * 10) / 10;
      g.finance = Math.round(((g.finance || 0) + income / 10000) * 10000) / 10000;
      g.seizedCars.splice(i, 1);
      g.player.history.push(dateTxt(g) + ' · 涉案豪车' + car.t + '拍卖处置，收入' + income + '万元上缴财政（不归个人）');
      toast('拍卖完成：' + income + ' 万元上缴财政，台账核销');
    } else {
      car.state = flow[idx + 1];
      toast('涉案车辆' + car.t + '已进入「' + car.state + '」环节');
    }
    saveRender();
  };
  CONC.luxHtml = function (g) {
    const p = g.player;
    const mine = p.privateCars || [], seized = g.seizedCars || [];
    const offerTxt = g.luxOffer ? { enterprise: '辖区一家企业提出长期提供奔驰S级供你使用，油费维修全包。',
      borrowBoss: '一位老板把自己的宝马7系钥匙送来，说“长期借你开，不用登记”。',
      reception: '接待办拟安排超标豪车专车接送你下乡调研，称“领导调研要有排面”。' }[g.luxOffer.kind] : '';
    return '<div class="ch" style="margin-top:16px"><span class="ic">豪</span><h3>豪车图鉴 · 私人车辆市场</h3>' +
      '<span class="tail">与公务采购严格区分 · 升职不奖励豪车</span></div>' +
      '<p class="sm dim" style="margin:0 0 10px">合规公务采购目录标准不变，领导级别越高公务车不越豪华。以下豪车只能私人购买：须检查家庭净资产、合法收入、负债与购后资金压力并登记资金来源；收入与车价明显不符触发财产说明、审计关注与廉政风险。接受企业长期提供豪车、借老板车、违规超标接待车都是廉政风险事件。涉案豪车走查扣→封存→评估→拍卖，所得上缴财政。超标遗留公务豪车只能封存、调拨合法用途或拍卖，无“特殊审批”变常规配车。号牌普通随机，不绑靓号。</p>' +
      (g.luxOffer ? '<div style="border:1px solid #e0b8b2;background:#fff8f7;border-radius:10px;padding:10px 12px;margin-bottom:10px">' +
        '<b>近期情形</b><div class="sm" style="margin:4px 0 8px">' + offerTxt + '</div>' +
        '<button class="btn sm primary" data-luxevent="refuse" style="min-height:44px">拒绝并登记</button> ' +
        '<button class="btn sm" data-luxevent="accept" style="min-height:44px;color:#a5463e">接受（违规风险）</button></div>' : '') +
      (mine.length ? '<div class="sm" style="margin-bottom:8px"><b>我的私人车辆</b>：' + mine.map(x =>
        x.t + '（' + x.plate + '，' + x.date + '购入，来源：' + x.source + '，月维护' + x.maint + '万）').join('；') + '</div>' : '') +
      (seized.length ? '<div style="border:1px solid var(--line);border-radius:10px;padding:9px 11px;margin-bottom:10px">' +
        '<b>涉案车辆处置台账</b>' + seized.map((x, i) =>
          '<div class="sm" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px"><span>' +
          x.t + '（' + x.plate + '）· 当前环节：<b>' + x.state + '</b> · ' + x.reason + '</span>' +
          '<button class="btn sm" data-luxseize="' + i + '" style="margin-left:auto;min-height:44px">' +
          (x.state === '拍卖' ? '完成拍卖（所得上缴财政）' : '推进到下一环节') + '</button></div>').join('') + '</div>' : '') +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">' +
      CONC.LUX.map(m => {
        const chk = CONC.luxCheck(g, m);
        return '<div style="border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fffdfa">' +
          CONC.luxSvg(m) +
          '<div style="padding:9px 11px"><div style="display:flex;gap:6px;flex-wrap:wrap"><b>' + m.t + '</b>' +
          '<span class="tag">私人车辆</span><span style="margin-left:auto;font-weight:400">' + m.price + ' 万</span></div>' +
          '<div class="sm dim" style="margin:3px 0">' + m.ver + ' · 月维护' + m.maint + '万<br>' + m.note +
          '<br>你的净资产 ' + chk.net.toFixed(1) + ' 万 · 合法年收入约 ' + chk.annual + ' 万' +
          (chk.mismatch ? '<br><span style="color:#a5463e">与收入明显不符：须财产说明/审计关注</span>' : '') + '</div>' +
          '<button class="btn sm" data-luxbuy="' + m.id + '" style="min-height:44px;width:100%">私人购买（查资金来源）</button>' +
          '</div></div>';
      }).join('') + '</div>';
  };

  /* ---------- 结婚法定年龄 ---------- */
  CONC.legalMarryAge = function (sex) { return sex === '女' ? 20 : 22; };
  CONC.marryWait = function (g) {
    const p = g.player, legal = CONC.legalMarryAge(p.sex);
    const birthY = p.birthYear || ((g.year || 2024) - (p.age || 0));
    const birthM = p.birthMonth || 1;
    const reachAbs = (birthY + legal) * 12 + birthM;
    const wait = reachAbs - absM(g);
    return { legal, ok: wait <= 0, waitMonths: Math.max(0, wait),
      reachTxt: (birthY + legal) + '年' + birthM + '月' };
  };

  /* ---------- 自检增补 ---------- */
  CONC.auditExtra = function (g) {
    const e9 = [], e10 = [], e11 = [], e12 = [];
    try {
      const pos = (g.player && g.player.position) || {};
      const prov = pos.province || '', city = pos.city || '', county = pos.county || '';
      if (window.ADM && ADM.orgsFor && prov) {
        const orgs = ADM.orgsFor(prov);
        (orgs.gov || []).forEach(n => {
          if (/^(教育局|科学技术局|工业和信息化局|公安局|民政局|司法局|财政局)$/.test(n))
            e9.push('省一层机构仍用区县名称：' + n);
        });
        (['北京市', '天津市', '上海市', '重庆市'].includes(prov)
          ? ['市公安局', '市教育委员会', '市科学技术委员会', '市经济和信息化局', '市发展和改革委员会']
          : ['省公安厅', '省教育厅', '省科学技术厅', '省工业和信息化厅', '省发展和改革委员会']).forEach(n => {
          if (!(orgs.gov || []).includes(n)) e9.push('省一层机构模板缺：' + n);
        });
      }
      if (window.REG) {
        const teamP = REG.team(g, 'province', prov, city, county);
        teamP.cols.forEach(col => col.depts.forEach(d => {
          if (/^(公安局|教育局|科学技术局|工业和信息化局)$/.test(d.name))
            e9.push('省一层组织架构出现区县机构名：' + d.name);
          d.secs.forEach(s => {
            if (/科$/.test(s.name) && !/纪检监察室|巡察/.test(s.name))
              e9.push('省一层内设机构仍用科级名称：' + d.name + '·' + s.name);
            const person = s.person || {};
            if (person.level && s.rank && person.level !== s.rank)
              e9.push('内设负责人级别冲突：' + d.name + s.name + ' 列表' + s.rank + ' 人物' + person.level);
            if (person.area && prov && person.area !== prov)
              e9.push('省一层人物地区不一致：' + person.name + ' 地区' + person.area);
          });
        }));
        /* 兼任兼容与唯一岗位 */
        ['province', 'city', 'district'].forEach(scope => {
          const t = REG.team(g, scope, prov, city, county);
          const seen = {};
          t.cols.forEach(col => col.seats.forEach(s => {
            if (seen[s.postKey] && seen[s.postKey] !== s.personId)
              e10.push(scope + ' 唯一岗位 ' + s.postKey + ' 两名不同的人');
            seen[s.postKey] = s.personId;
            (s.concurrentPosts || []).forEach(c => {
              if (c.area && s.area && c.area !== s.area && !/(市|州|盟)人大/.test(c.title))
                e10.push(scope + ' ' + s.name + ' 兼任跨地区不兼容：' + c.title + '（' + c.area + '）');
              if (/法院|检察院/.test(s.title) && /局长|厅长/.test(c.title) && /财政|发改|住建|自然资源/.test(c.org || ''))
                e10.push(scope + ' 法检人员兼任政府经济部门：' + s.name + ' 兼' + c.title);
            });
          }));
          const govHead = t.byKey.govHead, cdi = t.byKey.cdiSec;
          if (govHead && !/副书记/.test((govHead.mainPost || {}).title || govHead.title || '')
              && !(govHead.concurrentPosts || []).some(c => /副书记/.test(c.title)))
            e10.push(scope + ' 政府正职缺党委副书记记录');
          if (cdi && !(cdi.concurrentPosts || []).some(c => /监(察委员)?会主任/.test(c.title)))
            e10.push(scope + ' 纪委书记缺兼任监委主任记录');
        });
        const prof = REG.profile(g, { name: '校验员', age: 45, edu: '本科', levelNum: 4, lv: 4,
          scope: 'province', title: '省公安厅·人事处处长', personId: 'audit|sec', major: '公安学' },
          { province: prov, city, county });
        const trial = (prof.career || []).filter(c => /试用期/.test(c.post));
        trial.forEach(c => { if (c.to - c.from !== 1) e11.push('试用期不是1年：' + c.from + '—' + c.to + ' ' + c.post); });
        if ((prof.career || []).some(c => /县.*市场监督管理局/.test(c.post) && /省公安厅/.test(c.post)))
          e11.push('履历区县部门直跳省一层岗位未校验');
      }
      const top = CONC.topTitle(g);
      if (!top || /^(科员|副科|正科)$/.test(top)) e11.push('顶部职务只显示职级：' + top);
      const btn = document.getElementById('btnMyPost');
      if (btn && btn.textContent.replace(/\s/g, '').indexOf(top.replace(/\s/g, '').slice(0, 6)) < 0)
        e11.push('顶部职务与玩家主职不一致：按钮「' + btn.textContent.trim() + '」主职「' + top + '」');
      if (document.getElementById('btnRestart')) e11.push('顶部仍有「重开一局」占位');
      /* 结婚年龄 */
      const p = g.player, mw = CONC.marryWait(g);
      if (p.spouse && mw.waitMonths > 0 && !p.spouse.marriedBeforeLegalCheck)
        e12.push('未达法定结婚年龄已结婚');
      (g.candidates || []).forEach(c => {
        const legal = CONC.legalMarryAge(c.sex || (p.sex === '女' ? '男' : '女'));
        if (c.age < legal) e12.push('相亲候选未达法定年龄：' + c.name + ' ' + c.age + '岁');
        if (Math.abs(c.age - (p.age || 0)) > 8) e12.push('相亲候选年龄与玩家不相称：' + c.name + ' ' + c.age + '岁，玩家' + p.age + '岁');
      });
      if (!p.spouse && !(g.candidates || []).length) e12.push('未婚但相亲候选为空（应自动生成4名）');
    } catch (err) { e9.push('增补自检异常：' + err.message); }
    return { 9: e9, 10: e10, 11: e11, 12: e12, 13: (window.ROM && ROM.audit ? ROM.audit(g) : []) };
  };
})();

;
