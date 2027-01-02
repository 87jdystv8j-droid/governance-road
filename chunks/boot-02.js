
/* 全站DOM tick: 六高频定时器合并1000ms,快照无变化不碰DOM,滚动中排队 */
(function(){if(window.__domTick)return;var jobs=[],snaps={},queued=false,scrollT=null;
window.__isScrolling=false;
function globalSnap(){var g=window.G||{},p=g.player||{},pos=p.position||{};
return [location.hash,document.body?document.body.className:'',g.year,g.month,g.ap,p.name,pos.title,pos.org,
document.querySelectorAll('#modalHost .modal').length,
document.querySelectorAll('.orgLeader:not([data-compact]),.orgStaff:not([data-compact]),.orgVacCard:not([data-vac-fixed])').length,
window.__PAGE||''].join('|');}
function run(){if(window.__isScrolling){queued=true;return;}
jobs.forEach(function(j){var s;try{s=j.snap?j.snap():globalSnap();}catch(e){s='x'+Date.now();}
if(snaps[j.name]===s)return;snaps[j.name]=s;try{j.fn();}catch(e){}});}
window.__registerDomTick=function(name,fn,snap){jobs.push({name:name,fn:fn,snap:snap});};
window.__queueAfterScroll=function(fn){if(!window.__isScrolling){fn();return;}
var iv=setInterval(function(){if(!window.__isScrolling){clearInterval(iv);fn();}},220);};
window.addEventListener('scroll',function(){window.__isScrolling=true;clearTimeout(scrollT);
scrollT=setTimeout(function(){window.__isScrolling=false;if(queued){queued=false;run();}},200);},{capture:true,passive:true});
setInterval(run,1000);})();

/* 区划接入适配层：唯一数据源为 DIVISION 模块。
   本层只做三件事：由模块生成旧代码需要的兼容结构、把名称链解析为 code、
   把层级/称谓/站名等显示全部改走模块字段。层级词一律从模块字段派生，不写死。 */
(function () {
  var D = window.DIVISION;
  if (!D) return;
  var A = D.ADMIN_LEVELS;
  window.DIVL = {
    province: A[0], prefecture: A[1], county: A[2], township: A[3],
    city: D.govLabel('130100'),
    district: D.govLabel('110105'), 
    state: D.govLabel('632800')
  };
  var DIVL = window.DIVL;

  /* ---------- 兼容结构：旧 CHINA_AREAS 形状，内容全部由模块生成 ----------
     直辖市：地市档即本市，区县档为辖区/辖县；
     省直管单位：地市档与区县档同名（济源/石河子等），code 指向该单位；
     无下辖区县的地级市（东莞/中山/儋州/嘉峪关）：区县档为市本级，不造同名假县；
     港澳台：保留锁定入口，区县档占位为本级名，不生成班子。 */
  function compatAreas() {
    return D.children(null).map(function (prov) {
      var kids = D.children(prov.code);
      if (!kids.length) return [prov.name, [[prov.name, [prov.name]]]];
      if (prov.type === '直辖市') {
        return [prov.name, [[prov.name, kids.map(function (r) { return r.name; })]]];
      }
      var cities = kids.map(function (r) {
        if (r.level === 3) return [r.name, [r.name]]; /* 省直管 */
        var sub = D.children(r.code);
        return [r.name, sub.length ? sub.map(function (x) { return x.name; }) : [r.name]];
      });
      return [prov.name, cities];
    });
  }
  window.CHINA_AREAS = compatAreas();

  /* ---------- 名称链 -> code 解析 ---------- */
  var byName = {};
  D.list.forEach(function (r) { (byName[r.name] = byName[r.name] || []).push(r); });
  function childByName(parentCode, name) {
    var kids = D.children(parentCode);
    for (var i = 0; i < kids.length; i++) if (kids[i].name === name) return kids[i];
    return null;
  }
  function provByName(name) {
    var c = byName[name] || [];
    for (var i = 0; i < c.length; i++) if (c[i].level === 1) return c[i];
    return null;
  }
  /* pos: {province, city, county} 名称链 -> 三档 code（同名县靠上级链消歧） */
  function posCodes(pos) {
    pos = pos || {};
    /* 名称链优先于存档旧code: 跨省任职后province已变, 旧provinceCode不得把政府网站/区划带回原省 */
    var prov = provByName(pos.province || '') ||
      (pos.provinceCode && D.get(pos.provinceCode) ? D.get(pos.provinceCode) : null);
    if (!prov) return { provinceCode: '', cityCode: '', countyCode: '', ok: false };
    var city = null, county = null;
    if (prov.type === '直辖市') {
      city = prov;
      county = childByName(prov.code, pos.county || pos.area || '') ||
        (pos.countyCode && D.get(pos.countyCode)) || null;
    } else {
      city = childByName(prov.code, pos.city || '');
      if (city && city.level === 3) county = city; /* 省直管 */
      else if (city) {
        county = childByName(city.code, pos.county || pos.area || '');
        if (!county && (pos.county === city.name || pos.area === city.name)) county = city;
      }
      if (!city && pos.county) { /* 旧档 city 可能是伪分组名，按 county 反查 */
        var cand = (byName[pos.county] || []).filter(function (r) {
          return D.chain(r.code)[0].code === prov.code;
        });
        if (cand.length === 1) {
          county = cand[0];
          city = county.level === 3 && county.parentCode === prov.code
            ? county : D.get(county.parentCode);
        }
      }
    }
    return {
      provinceCode: prov.code,
      cityCode: city ? city.code : '',
      countyCode: county ? county.code : '',
      ok: !!(city && county)
    };
  }
  function playerPos() {
    return (window.G && G.player && G.player.position) || {};
  }
  /* 单个地区名 -> 记录：优先玩家名称链，其次按 scope 层级过滤同名候选 */
  function resolve(area, scope, code) {
    if (code && D.get(code)) return D.get(code);
    var name = String(area || '').trim();
    if (!name) return null;
    var pos = playerPos();
    var codes = posCodes(pos);
    if (name === pos.county && codes.countyCode) return D.get(codes.countyCode);
    if (name === pos.city && codes.cityCode) return D.get(codes.cityCode);
    if (name === pos.province && codes.provinceCode) return D.get(codes.provinceCode);
    /* 拼接名：北京市朝阳区 / 广东省深圳市 */
    var provs = D.children(null);
    for (var i = 0; i < provs.length; i++) {
      if (name.indexOf(provs[i].name) === 0 && name.length > provs[i].name.length) {
        var rest = name.slice(provs[i].name.length);
        var hit = childByName(provs[i].code, rest);
        if (hit) return hit;
        var mid = D.children(provs[i].code);
        for (var j = 0; j < mid.length; j++) {
          if (rest.indexOf(mid[j].name) === 0) {
            var hit2 = childByName(mid[j].code, rest.slice(mid[j].name.length));
            if (hit2) return hit2;
            if (rest === mid[j].name) return mid[j];
          }
        }
      }
    }
    var cand = (byName[name] || []).slice();
    if (!cand.length) return null;
    if (scope) {
      var want = scope === 'province' ? 1 : scope === 'city' ? 2 : 3;
      var f = cand.filter(function (r) { return r.level === want; });
      if (!f.length && scope === 'city') f = cand.filter(function (r) { return r.isDirectAdmin; });
      if (f.length) cand = f;
    }
    if (cand.length > 1 && codes.provinceCode) {
      var inProv = cand.filter(function (r) { return D.chain(r.code)[0].code === codes.provinceCode; });
      if (inProv.length) cand = inProv;
    }
    if (cand.length > 1 && codes.cityCode) {
      var inCity = cand.filter(function (r) { return r.parentCode === codes.cityCode; });
      if (inCity.length) cand = inCity;
    }
    if (cand.length > 1) { /* B41 同名消歧:直辖市辖区优先(宝山区->上海310113区级地级) */
      var zx = cand.filter(function (r) { var par = r.parentCode ? D.get(r.parentCode) : null;
        return par && par.type === '直辖市'; });
      if (zx.length) cand = zx;
    }
    return cand[0];
  }

  /* ---------- 显示推导 ---------- */
  var ETHNIC = /(维吾尔|壮族|回族|蒙古族|藏族|哈萨克|柯尔克孜|朝鲜族|彝族|苗族|土家族|布依族|傣族|白族|哈尼族|黎族|傈僳族|佤族|畲族|拉祜族|水族|东乡族|纳西族|景颇族|土族|达斡尔族|仫佬族|羌族|布朗族|撒拉族|毛南族|仡佬族|锡伯族|阿昌族|普米族|塔吉克族|怒族|乌孜别克族|俄罗斯族|鄂温克族|德昂族|保安族|裕固族|京族|塔塔尔族|独龙族|鄂伦春族|赫哲族|门巴族|珞巴族|基诺族|满族|侗族|瑶族)+$/;
  function docShort(r) {
    var s = String(r.shortName || r.name).replace(ETHNIC, '');
    return s || r.name.slice(0, 2);
  }
  function organGov(r) {
    var parent = r.parentCode ? D.get(r.parentCode) : null;
    var base = parent && parent.type === '直辖市' ? parent.name + r.name : r.name;
    if (r.type === '盟' || r.type === '地区') return base + '行政公署';
    return base + '人民政府';
  }
  function badgeOf(r) {
    if (r.type === '特别行政区') return '特别行政区政府';
    return D.govLabel(r.code); /* 徽标只表adminLevel：省级/市级/区级（地级）/县级/州级 */
  }
  function charOf(r) {
    if (!r) return '区';
    switch (r.type) {
      case '省': return '省';
      case '自治区': return '自治区';
      case '直辖市': case '地级市': case '副省级市': case '县级市': case '兵团师市': return '市';
      case '自治州': return '州';
      case '盟': return '盟';
      case '地区': return '地区';
      case '县': case '自治县': return '县';
      case '旗': case '自治旗': return '旗';
      default: return '区';
    }
  }
  function derive(area, scope, code) {
    var r = resolve(area, scope, code);
    if (!r) {
      var gl = scope === 'province' ? DIVL.province : scope === 'city' ? DIVL.city : DIVL.county;
      var nm = String(area || '');
      return {
        kind: scope === 'province' ? '省' : scope === 'city' ? '市' : '县',
        code: '', name: nm, adminLevel: gl, cadreLevel: '',
        levelLabel: gl, govLabel: gl, cadreLabel: '', combinedLabel: gl,
        govName: nm + '人民政府', govOfficeName: nm + '人民政府办公室',
        partyName: nm + '委', shortChar: scope === 'province' ? '省' : scope === 'city' ? '市' : '县',
        docShort: nm.replace(/(省|市|县|区|州|盟|地区|自治县|自治旗|旗)$/, '') || nm.slice(0, 2),
        govDocPrefix: (nm.replace(/(省|市|县|区|州|盟|地区|自治县|自治旗|旗)$/, '') || nm.slice(0, 2)) + '政发',
        officeDocPrefix: (nm.replace(/(省|市|县|区|州|盟|地区|自治县|自治旗|旗)$/, '') || nm.slice(0, 2)) + '政办发',
        siteName: nm + '人民政府网', badge: gl + '政府',
        breadcrumb: nm, urlPath: '', leaderTitles: null, teamLabel: ''
      };
    }
    var lt = D.leaderTitles(r.code);
    var gov = organGov(r);
    return {
      kind: r.type, code: r.code, name: r.name,
      adminLevel: r.adminLevel, cadreLevel: r.cadreLevel || '',
      levelLabel: D.govLabel(r.code), govLabel: D.govLabel(r.code),
      cadreLabel: D.cadreLabel(r.code), combinedLabel: D.combinedLabel(r.code),
      govName: gov, govOfficeName: gov + '办公室',
      partyName: lt ? lt.party.replace(/书记$/, '') : r.name + '党委',
      shortChar: charOf(r), docShort: docShort(r),
      govDocPrefix: docShort(r) + ((r.type === '盟' || r.type === '地区') ? '署发' : '政发'),
      officeDocPrefix: docShort(r) + ((r.type === '盟' || r.type === '地区') ? '署办发' : '政办发'),
      siteName: gov + '网', badge: badgeOf(r),
      breadcrumb: D.breadcrumb(r.code), urlPath: D.urlPath(r.code),
      leaderTitles: lt, teamLabel: D.teamLabel(r.code),
      isDirectAdmin: !!r.isDirectAdmin
    };
  }
  function tierLabels(pos) {
    var codes = posCodes(pos || playerPos());
    var prov = codes.provinceCode ? D.get(codes.provinceCode) : null;
    var city = codes.cityCode ? D.get(codes.cityCode) : null;
    var county = codes.countyCode ? D.get(codes.countyCode) : null;
    var cityLabel, countyLabel;
    if (city && prov && city.code === prov.code) cityLabel = D.typeLabel(prov.code) || DIVL.city;
    else if (city && county && city.code === county.code && city.isDirectAdmin) cityLabel = '省直管';
    else cityLabel = city ? D.govLabel(city.code) : DIVL.city;
    if (county && city && county.code === city.code && !county.isDirectAdmin && county.level === 2)
      countyLabel = DIVL.city + '本级';
    else countyLabel = county ? D.govLabel(county.code) : (pos.county && resolve(pos.county, 'district') ? D.govLabel(resolve(pos.county, 'district').code) : DIVL.county);
    return [prov ? D.govLabel(prov.code) : DIVL.province, cityLabel, countyLabel];
  }
  function scopeLabel(scope, pos) {
    var t = tierLabels(pos);
    return scope === 'province' ? t[0] : scope === 'city' ? t[1] : t[2];
  }
  function scopeCode(scope, pos) {
    var c = posCodes(pos || playerPos());
    return scope === 'province' ? c.provinceCode : scope === 'city' ? c.cityCode : c.countyCode;
  }
  function areaCombined(area, scope) {
    var r = resolve(area, scope);
    return r ? D.govLabel(r.code) : '';
  }

  /* ---------- 旧档迁移：名称链反查 code，失败保留原名并计数 ---------- */
  var migrateReport = { done: false, ok: 0, failed: [] };
  function migrateGame(g) {
    if (!g || !g.player) return migrateReport;
    var pos = g.player.position || {};
    if (!pos.province) return migrateReport;
    /* 旧档伪分组名归一：省直辖伪分组->该单位本身，市辖区->直辖市本身 */
    if (/直辖.*行政区划$/.test(pos.city || '') && pos.county) pos.city = pos.county;
    if (pos.city === '市辖区') pos.city = pos.province;
    if (g.post) {
      if (/直辖.*行政区划$/.test(g.post.city || '') && g.post.area) g.post.city = g.post.area;
      if (g.post.city === '市辖区') g.post.city = g.post.province;
    }
    var codes = posCodes(pos);
    var changed = false;
    ['provinceCode', 'cityCode', 'countyCode'].forEach(function (k) {
      if (codes[k] && pos[k] !== codes[k]) { pos[k] = codes[k]; changed = true; }
    });
    if (codes.countyCode) pos.divisionCode = codes.countyCode;
    if (g.post) {
      var pc = posCodes({ province: g.post.province, city: g.post.city, county: g.post.area });
      if (pc.provinceCode) g.post.provinceCode = pc.provinceCode;
      if (pc.cityCode) g.post.cityCode = pc.cityCode;
      if (pc.countyCode) g.post.countyCode = pc.countyCode;
    }
    if (!migrateReport.done) {
      migrateReport.done = true;
      if (codes.ok) migrateReport.ok++;
      else migrateReport.failed.push([pos.province, pos.city, pos.county].join('/'));
      g.__divMigrate = { ok: migrateReport.ok, failed: migrateReport.failed.slice(), basis: D.DATA_BASIS };
    }
    if (changed && typeof window.save === 'function') { try { window.save(); } catch (e) {} }
    return migrateReport;
  }

  window.DIVADAPT = {
    derive: derive, resolve: resolve, posCodes: posCodes,
    tierLabels: tierLabels, scopeLabel: scopeLabel, scopeCode: scopeCode,
    areaCombined: areaCombined, migrateGame: migrateGame,
    migrateReport: migrateReport, badgeOf: badgeOf, charOf: charOf,
    basis: D.DATA_BASIS, counts: D.COUNTS, townshipNote: D.TOWNSHIP_NOTE
  };
  window.DIVTERM = window.DIVTERM || {};
  window.DIVTERM.derive = derive;

  /* ---------- ADM 称谓改走模块（自治州/盟/地区/旗/直辖市辖区） ---------- */
  if (window.ADM) {
    var ADM = window.ADM;
    ADM.char = function (area) { return charOf(resolve(area)); };
    ADM.prefix = function (area) {
      var r = resolve(area);
      if (r && r.type === '自治区') return '自治区党委';
      if (r && r.type === '地区') return '地委';
      if (r && r.type === '兵团师市') return '市党委';
      return charOf(r) + '委';
    };
    ADM.gov = function (area) {
      var r = resolve(area);
      if (r && r.type === '自治区') return '自治区人民政府';
      if (r && (r.type === '盟' || r.type === '地区')) return charOf(r) + '行署';
      return charOf(r) + '政府';
    };
    ADM.topTitle = function (area) {
      var r = resolve(area);
      if (!r) return '区委书记';
      if (r.type === '特别行政区') return ADM.sarChief(area);
      var lt = D.leaderTitles(r.code);
      if (!lt) return charOf(r) + '委书记';
      return lt.party.replace(r.name, '').replace(docShort(r), '') || lt.party;
    };
    ADM.headTitle = function (area) {
      var r = resolve(area);
      if (!r) return '区长';
      if (r.type === '特别行政区') return /澳门/.test(area) ? '行政法务司司长' : '政务司司长';
      var lt = D.leaderTitles(r.code);
      if (!lt) return charOf(r) + '长';
      var t = lt.gov.replace(r.name, '').replace(docShort(r), '');
      return t || lt.gov;
    };
    ADM.badge = function (area) {
      var r = resolve(area);
      return r ? badgeOf(r) : DIVL.county + '政府';
    };
    ADM.court = function (area) {
      var r = resolve(area);
      if (!r || r.type === '特别行政区') return ADM.isSAR(area) ? '终审法院' : '人民法院';
      if (r.level === 1) return charOf(r) + '高级人民法院';
      if (r.level === 2) return charOf(r) + '中级人民法院';
      return charOf(r) + '人民法院';
    };
  }

  /* ---------- 选岗页标注：锁定说明/数据基准/合并标签/乡镇说明 ---------- */
  function annotateSelector() {
    var sel = document.getElementById('selProv');
    if (!sel) return;
    Array.prototype.forEach.call(sel.options, function (op) {
      if (op.dataset.divDone) return;
      op.dataset.divDone = '1';
      if (/台湾/.test(op.value)) op.textContent = op.value + '（数据暂未覆盖，暂未开放）';
      else if (/香港|澳门/.test(op.value)) op.textContent = op.value + '（不套内地公考体系，暂未开放）';
    });
    var g = window.G;
    if (!g || !g.post) return;
    var sig = [g.post.province, g.post.city, g.post.area].join('|');
    var areasBox = document.querySelector('.jp-areas');
    if (!areasBox) return;
    Array.prototype.forEach.call(areasBox.querySelectorAll('[data-area]'), function (b) {
      var nm = b.getAttribute('data-area');
      var r = resolve(nm, 'district');
      if (r) { var _t = nm + ' · ' + D.govLabel(r.code) + ' · 代码 ' + r.code; if (b.title !== _t) b.title = _t; }
      if (nm === g.post.city && r && r.level === 2 && !D.children(r.code).length &&
          b.textContent.indexOf('本级') < 0) {
        b.textContent = nm + '（' + DIVL.city + '本级，无下辖区县）';
      }
    });
    var note = document.getElementById('divSelNote');
    if (!note) {
      note = document.createElement('p');
      note.id = 'divSelNote';
      note.className = 'sm dim';
      note.style.margin = '2px 0 8px';
      areasBox.parentNode.insertBefore(note, areasBox.nextSibling);
    }
    if (note.dataset.sig !== sig) {
      note.dataset.sig = sig;
      var codes = posCodes({ province: g.post.province, city: g.post.city, county: g.post.area });
      var county = codes.countyCode ? D.get(codes.countyCode) : null;
      var city = codes.cityCode ? D.get(codes.cityCode) : null;
      var txt = D.DATA_BASIS + ' · 全国 ' + D.COUNTS.provincial + ' 个' + DIVL.province +
        '区划 / ' + D.COUNTS.prefecture + ' 个' + DIVL.prefecture + ' / ' + D.COUNTS.county + ' 个' + DIVL.county + '单位';
      if (city) txt += ' · ' + city.name + ' ' + D.govLabel(city.code);
      if (county && (!city || county.code !== city.code))
        txt += ' · ' + county.name + ' ' + D.govLabel(county.code);
      if (county && county.isDirectAdmin) txt += '（省直管）';
      txt += ' · ' + D.TOWNSHIP_NOTE + '（乡镇/街道岗位以驻地口径生成）';
      note.textContent = txt;
    }
  }
  function fillStatic() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-divl]'), function (el) {
      var k = el.getAttribute('data-divl');
      if (DIVL[k]) el.textContent = DIVL[k];
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-divcount]'), function (el) {
      var k = el.getAttribute('data-divcount');
      if (D.COUNTS[k] != null) el.textContent = D.COUNTS[k];
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-divbasis]'), function (el) {
      el.textContent = D.DATA_BASIS;
    });
  }
  var tick = function () {
    try {
      fillStatic();
      annotateSelector();
      if (window.G) migrateGame(window.G);
    } catch (e) {}
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', tick);
  else tick();
  window.__registerDomTick('boot02tick',tick);
})();

/* ============================================================
   FIX2（2026-12-25 Jason 测试版验收整改）：集中规则层
   1) 干部级别单一来源：区划记录 cadreLevel + 岗位相对偏移表（本处唯一）。
      组织架构席位/人物卡底册/任职通知岗位表/职数空缺表全部经此归一，
      旧档缓存 team、regOverrides 残留级别、席位复制旧级别一律按偏移表纠正。
   2) 任免机关单一映射：由机构所属层级（自身前缀）推导，不用上级前缀，
      杜绝「主持人市纪委副书记 / 任免机关州委」州市场混用；存量旧档清洗。
   3) 空缺持续月数 + 长期空缺影响分级提示（>6 / >12 个月）。
   4) 用人操作门控统一：PL.canManage 必须先过 RELMAP hasManage。
   5) 返回手势：基底 doBack 系统为主，FIX2 只防 href="#" hash 条目污染 history。
   本层由 patch-merge.py 在页面尾部同步调用 __fix2Install()，
   此时 REG/VACPOST/RELMAP/PL 均已定义，boot 尚未执行。
   ============================================================ */
(function () {
  var LVN = ['科员级', '副科级', '正科级', '副处级', '正处级', '副厅级', '正厅级', '副部级', '正部级'];
  var LVMAP = { '正部级': 8, '副部级': 7, '正厅级': 6, '副厅级': 5, '正处级': 4, '副处级': 3, '正科级': 2, '副科级': 1, '科员级': 0 };
  /* 岗位相对级别偏移表（相对区划 cadreLevel 基准 L）：
     班子正职（书记/政府正职/人大主任/政协主席）= L
     班子副职（副书记/常委/政府副职/人大政协副职/法院检察院正职）= L-1
     秘书长/纪委副书记/两院副职/群团正职/部门（局委办）正职 = L-2
     纪委常委 = L-3；内设机构负责人 = 省/地市 L-4、区县 L-3（股级口径） */
  var OFFSETS = {
    sec: 0, govHead: 0, npcChair: 0, cppccChair: 0,
    depSec: -1, exec: -1, cdiSec: -1, orgMin: -1, propMin: -1, unitedMin: -1,
    legalSec: -1, partyOffice: -1, depGov1: -1, depGov2: -1, depGov3: -1, depGov4: -1,
    npcVice1: -1, npcVice2: -1, npcVice3: -1,
    cppccVice1: -1, cppccVice2: -1, cppccVice3: -1,
    courtPres: -1, procChief: -1,
    govSecGen: -2, npcSecGen: -2, cppccSecGen: -2, cdiVice1: -2, cdiVice2: -2,
    courtVice: -2, procVice: -2,
    unionChair: -2, youthSec: -2, womenChair: -2, ficChair: -2,
    cdiMember1: -3, cdiMember2: -3
  };
  function cadreL(scope, prov, city, county) {
    var codes = window.DIVADAPT ? DIVADAPT.posCodes({ province: prov, city: city, county: county }) : {};
    var code = scope === 'province' ? codes.provinceCode : scope === 'city' ? codes.cityCode : codes.countyCode;
    var rec = code && window.DIVISION ? DIVISION.get(code) : null;
    if (rec && rec.cadreLevel && LVMAP[rec.cadreLevel] != null) return LVMAP[rec.cadreLevel];
    return scope === 'province' ? 8 : scope === 'city' ? 6 : 4;
  }
  function forceLevel(person, lvNum) {
    if (!person || lvNum == null || person.vacant) return person;
    lvNum = Math.max(0, Math.min(8, lvNum));
    var keepHigh = person.levelNum === lvNum && /高配/.test(String(person.level || ''));
    if (!keepHigh) {
      person.levelNum = lvNum; person.lv = lvNum;
      person.level = LVN[lvNum]; person.personalLevel = LVN[lvNum];
      if (!person.rankTitle || /级/.test(String(person.rankTitle))) person.rankTitle = LVN[lvNum];
    }
    return person;
  }
  function normalizeTeam(team, scope, prov, city, county) {
    if (!team || !window.REG || !REG.postDefs) return team;
    var pd = REG.postDefs(scope, team.area, prov, city, county);
    var L = pd.L, defLevel = {};
    pd.defs.forEach(function (d) { if (defLevel[d[0]] == null) defLevel[d[0]] = d[3]; });
    team.cadreL = L; team.cadreLevel = LVN[L];
    Object.keys(team.byKey || {}).forEach(function (k) {
      if (defLevel[k] != null) forceLevel(team.byKey[k], defLevel[k]);
    });
    var secLv = Math.max(1, scope === 'district' ? L - 3 : L - 4);
    (team.cols || []).forEach(function (col) {
      (col.seats || []).forEach(function (s) {
        if (s && defLevel[s.postKey] != null) forceLevel(s, defLevel[s.postKey]);
      });
      (col.depts || []).forEach(function (d) {
        if (d.head && !d.head.isPlayer) {
          if (/^dept:/.test(String(d.head.postKey || ''))) forceLevel(d.head, L - 2);
          else if (defLevel[d.head.postKey] != null) forceLevel(d.head, defLevel[d.head.postKey]);
        }
        (d.secs || []).forEach(function (s) {
          if (s.person && !s.person.isPlayer) forceLevel(s.person, secLv);
        });
      });
    });
    return team;
  }

  /* ---------- 任免机关：机构所属层级全映射 ---------- */
  var ORGANS = {
    '省': '省委（省委组织部办理）', '市': '市委（市委组织部办理）',
    '州': '州委（州委组织部办理）', '盟': '盟委（盟委组织部办理）',
    '地区': '地委（地委组织部办理）', '县': '县委（县委组织部办理）',
    '区': '区委（区委组织部办理）', '旗': '旗委（旗委组织部办理）'
  };
  var PARTYNAME = { '省': '省委', '市': '市委', '州': '州委', '盟': '盟委', '地区': '地委', '县': '县委', '区': '区委', '旗': '旗委' };
  function prefixOf(post) {
    var area = String(post.area || ''), title = String(post.title || '');
    if (/自治州$/.test(area)) return '州';
    if (/盟$/.test(area)) return '盟';
    if (/地区$/.test(area)) return '地区';
    if (post.scope === 'province') return /^(北京市|天津市|上海市|重庆市)$/.test(area) ? '市' : '省';
    if (post.scope === 'city') return '市';
    if (/区$|林区$|特区$/.test(area)) return '区';
    if (/旗$/.test(area)) return '旗';
    if (/市$/.test(area)) return '市'; /* 县级市机构用市委 */
    if (/县$/.test(area)) return '县';
    var m = title.match(/^(省|市|州|盟|县|区|旗)/);
    return m ? m[1] : '县';
  }
  function organFor(g, post) {
    var p = prefixOf(post);
    var t = String(post.org || '') + String(post.title || '');
    if (/政协/.test(t)) return p === '地区' ? '地区政协工作委员会（协商）' : p + '政协常委会（协商）';
    if (/人大/.test(t)) return p + '人民代表大会 / ' + p + '人大常委会';
    if (/法院|检察院/.test(t)) return p + '人大常委会（决定任命）';
    if (post.kind === 'seat' && /政府|省长|市长|州长|县长|区长|盟长|专员/.test(t) &&
        !/副|常委|秘书长|办公室主任/.test(String(post.title || '')))
      return p + '人大常委会（决定任命）';
    return ORGANS[p] || ORGANS['县'];
  }
  function stepsFor(post) {
    var p = prefixOf(post), party = PARTYNAME[p] || '县委';
    var t = String(post.org || '') + String(post.title || '');
    if (/政协/.test(t)) return ['协商提名', '组织考察', party + '集体讨论',
      (p === '地区' ? '地区政协工作委员会协商' : p + '政协常委会协商决定（常委会表决）'), '正式任职交接'];
    if (/人大/.test(t)) return ['组织形成人选方案', '民主推荐', '组织考察', party + '集体讨论',
      p + '人民代表大会选举 / ' + p + '人大常委会任命（表决）', '正式任职交接'];
    if (/法院|检察院/.test(t) || (post.kind === 'seat' && /政府|省长|市长|州长|县长|区长/.test(t)))
      return ['组织形成人选方案', '民主推荐', '组织考察', party + '集体讨论',
        p + '人大常委会决定任命（表决）', '正式任职交接'];
    return ['组织形成人选方案', '民主推荐', '组织考察', party + '（党组）集体讨论',
      '任前公示', '正式任职交接（不经人大/政协常委会表决）'];
  }
  /* 主持人称谓与机构层级对齐（存量旧档清洗）：市纪委副书记不得配州委任免 */
  function alignHostTitle(post) {
    if (!post || !post.hostTitle) return post;
    var p = prefixOf(post);
    post.hostTitle = String(post.hostTitle).split('、').map(function (seg) {
      return seg.replace(/^(地区|省|市|州|盟|县|区|旗)(?=(纪委|监委|党委|政府|人大|政协|委|局|部|办公室|法院|检察院|总工会|妇联|工商联))/,
        p);
    }).join('、');
    return post;
  }
  function cadreLForPost(post) {
    var parts = String(post.path || '').split('|');
    var prov = parts[0] || '', city = parts[1] || '', county = parts[2] || '';
    if (post.scope === 'district' && !county) county = post.area || '';
    if (post.scope === 'city' && !city) city = post.area || '';
    if (post.scope === 'province' && !prov) prov = post.area || '';
    if (!city && post.scope === 'district') city = county;
    return cadreL(post.scope, prov, city, county);
  }
  function repairPost(g, post) {
    if (!post) return post;
    alignHostTitle(post);
    post.organ = organFor(g, post);
    var L = cadreLForPost(post), lv = null;
    if (post.kind === 'dept') lv = L - 2;
    else if (OFFSETS[post.key] != null) lv = L + OFFSETS[post.key];
    if (lv != null) {
      lv = Math.max(0, Math.min(8, lv));
      post.levelNum = lv; post.level = LVN[lv];
      if (post.spec) post.spec = String(post.spec).replace(/(科员级|副科级|正科级|副处级|正处级|副厅级|正厅级|副部级|正部级)$/, LVN[lv]);
      if (post.holderSnap && post.holderSnap.levelNum !== lv) {
        post.holderSnap.levelNum = lv; post.holderSnap.level = LVN[lv];
      }
    }
    return post;
  }
  function repairPosts(g) {
    var n = 0;
    if (g && g.vac && g.vac.posts) {
      Object.keys(g.vac.posts).forEach(function (k) { repairPost(g, g.vac.posts[k]); n++; });
    }
    return n;
  }
  function parseVacDate(s) {
    var m = String(s || '').match(/(\d{4})年(\d{1,2})月(\d{1,2})日/) ||
      String(s || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    return m ? { y: +m[1], mo: +m[2], d: +m[3] } : null;
  }
  function durationMonths(g, post) {
    var v = parseVacDate(post && post.vacDate);
    if (!v || !g) return null;
    var months = ((g.year || 2024) * 12 + (g.month || 1)) - (v.y * 12 + v.mo);
    if ((g.day || 1) < v.d) months -= 1;
    return Math.max(0, months);
  }
  function durationRows(g, post) {
    var months = durationMonths(g, post);
    var stage = post.stage || (window.VACPOST ? VACPOST.statusOf(post) : post.status || '');
    if (months == null)
      return [['空缺已持续', '空缺起始未记录（旧档），持续时间无法计算，不作推测'],
        ['长期空缺影响', '起始时间补录后按 6 / 12 个月分级提示；当前补位程序状态：' + stage]];
    var impact;
    if (months > 12)
      impact = '长期空缺超过 12 个月：' + (post.hostName ? '主持工作代行已久' : '长期无人主持') +
        '，重大事项决策受限，干部配备逾期须加快补位；当前补位程序状态：' + stage +
        '，组织应优先研究配备，不得以主持工作代替正式任职。';
    else if (months > 6)
      impact = '空缺超过 6 个月：' + (post.hostName ? '由主持人代行日常工作' : '由分管领导代管') +
        '，重大事项决策受限，须按补位程序尽快配备；当前补位程序状态：' + stage + '。';
    else
      impact = '空缺未满 6 个月：' + (post.hostName ? '主持人代行日常工作' : '分管领导代管') +
        '，按补位程序推进配备；当前补位程序状态：' + stage + '。';
    return [['空缺已持续', months + ' 个月（自 ' + post.vacDate + ' 起，按当前游戏日期计算）'],
      ['长期空缺影响', impact]];
  }

  window.__fix2 = { cadreL: cadreL, normalizeTeam: normalizeTeam, organFor: organFor,
    stepsFor: stepsFor, prefixOf: prefixOf, alignHostTitle: alignHostTitle,
    repairPost: repairPost, repairPosts: repairPosts, durationMonths: durationMonths,
    OFFSETS: OFFSETS, ORGANS: ORGANS, LVN: LVN };

  var installed = false;
  window.__fix2Install = function () {
    if (installed) return true;
    if (!window.REG || !REG.team || !window.VACPOST) return false;
    installed = true;
    /* 旧档瞬态缓存不进存档、读档即弃（根因：__regCache 序列化进 localStorage） */
    if (window.G) { delete G.__regCache; delete G.__gwCache; delete G.__gw; delete G.__roster; delete G.__orgX2; }

    var _team = REG.team;
    REG.team = function (g, scope, prov, city, county) {
      if (scope === 'county') scope = 'district';
      var pos = (g && g.player && g.player.position) || {};
      var team = _team(g, scope, prov, city, county);
      return normalizeTeam(team, scope, prov || pos.province || '',
        city || pos.city || '', county || pos.county || '');
    };
    REG.__fix2TeamWrapped = true;

    VACPOST.organFor = organFor;
    VACPOST.stepsFor = stepsFor;
    VACPOST.regionPrefix = prefixOf;
    var _cardHtml = VACPOST.cardHtml;
    VACPOST.cardHtml = function (g, post) {
      repairPost(g, post);
      var html = _cardHtml(g, post);
      var rows = durationRows(g, post).map(function (kv) {
        return '<div class="kv"><span>' + kv[0] + '</span><span>' + kv[1] + '</span></div>';
      }).join('');
      if (html.indexOf('空缺已持续') < 0)
        html = html.replace('<div class="kv"><span>任职资格</span>', rows + '<div class="kv"><span>任职资格</span>');
      return html;
    };
    var _audit = VACPOST.auditOrgans;
    VACPOST.auditOrgans = function (g, repair) {
      if (repair) repairPosts(g);
      return _audit(g, repair);
    };
    if (window.VAC && VAC.ensure && !VAC.__fix2Wrapped) {
      var _ensure = VAC.ensure;
      VAC.ensure = function (g) { var v = _ensure(g); repairPosts(g); return v; };
      VAC.__fix2Wrapped = true;
    }

    if (window.PL && PL.canManage && !PL.__fix2Wrapped) {
      var _can = PL.canManage;
      PL.canManage = function (g, x) {
        if (!x || x.rel !== 'down') return false;
        var info = window.RELMAP && RELMAP.playerInfo ? RELMAP.playerInfo(g) : null;
        if (info && !info.hasManage) return false;
        return _can(g, x);
      };
      PL.__fix2Wrapped = true;
    }

    /* 手机返回手势：基底已有完整返回系统（navGuard+doBack：弹窗/关系页/
       二级页/组织子页/流程确认/主页留守，history 深度计数+suppressPop）。
       FIX2 不再叠加 popstate 守卫（双守卫会干扰深度计数、误弹根页 toast），
       只补一处：底栏等 href="#" 锚点不得产生 hash 历史条目，否则返回手势
       先退 hash、popstate 误判为根页返回。捕获阶段阻止默认跳转，
       各按钮自身 onclick 业务逻辑不受影响。 */
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href="#"]') : null;
      if (a) e.preventDefault();
    }, true);

    /* 自检 35-38：三档级别 / 任免机关层级 / 虚构域名 / 同级与科员门控 */
    if (REG.selfcheck && !REG.__fix2SelfWrapped) {
      var _self = REG.selfcheck;
      REG.selfcheck = function (g) {
        var items = _self(g);
        function cloneAt(prov, city, county, full) {
          var c;
          if (full) {
            c = JSON.parse(JSON.stringify(g, function (k, v) {
              return /^__/.test(k) ? undefined : v;
            }));
          } else {
            c = { seed: g.seed, year: g.year, month: g.month, day: g.day,
              player: JSON.parse(JSON.stringify(g.player || {})), regOverrides: {} };
          }
          c.player.position = c.player.position || {};
          c.player.position.province = prov; c.player.position.city = city;
          c.player.position.county = county;
          c.player.level = 0; c.player.position.title = '科员';
          c.regOverrides = {}; delete c.__regCache; delete c.__roster;
          var codes = DIVADAPT.posCodes(c.player.position);
          c.player.position.provinceCode = codes.provinceCode;
          c.player.position.cityCode = codes.cityCode;
          c.player.position.countyCode = codes.countyCode;
          return c;
        }
        /* 35 三档 + 全档位抽样 */
        var e35 = [], note35 = [];
        try {
          var cases = [
            ['北京市朝阳区', '北京市', '北京市', '朝阳区', 'district', 6, 5],
            ['长春市朝阳区(副省级市辖区)', '吉林省', '长春市', '朝阳区', 'district', 5, 4],
            ['石家庄市长安区(普通地级市辖区)', '河北省', '石家庄市', '长安区', 'district', 4, 3],
            ['深圳市南山区', '广东省', '深圳市', '南山区', 'district', 5, 4],
            ['深圳市(副省级市)', '广东省', '深圳市', '南山区', 'city', 7, 6],
            ['长春市(副省级市)', '吉林省', '长春市', '朝阳区', 'city', 7, 6],
            ['石家庄市(地级市)', '河北省', '石家庄市', '长安区', 'city', 6, 5],
            ['海西蒙古族藏族自治州', '青海省', '海西蒙古族藏族自治州', '德令哈市', 'city', 6, 5],
            ['德令哈市(县级市)', '青海省', '海西蒙古族藏族自治州', '德令哈市', 'district', 4, 3],
            ['济源市(省直管)', '河南省', '济源市', '济源市', 'district', 4, 3],
            ['石河子市(兵团师市)', '新疆维吾尔自治区', '石河子市', '石河子市', 'district', 6, 5]
          ];
          cases.forEach(function (cs) {
            var c = cloneAt(cs[1], cs[2], cs[3]);
            var t = REG.team(c, cs[4], cs[1], cs[2], cs[3]);
            var sec = t.byKey.sec, head = t.byKey.govHead, dep = t.byKey.depSec, exec = t.byKey.exec;
            if (!sec || sec.levelNum !== cs[5]) e35.push(cs[0] + ' 书记应' + LVN[cs[5]] + '实际' + (sec && sec.level));
            if (!head || head.levelNum !== cs[5]) e35.push(cs[0] + ' 政府正职应' + LVN[cs[5]] + '实际' + (head && head.level));
            if (cs[5] >= 5 && sec && /高配/.test(sec.level || '')) e35.push(cs[0] + ' 书记误标高配：' + sec.level);
            if (!dep || dep.levelNum !== cs[6]) e35.push(cs[0] + ' 副书记应' + LVN[cs[6]] + '实际' + (dep && dep.level));
            if (!exec || exec.levelNum !== cs[6]) e35.push(cs[0] + ' 常务副职应' + LVN[cs[6]] + '实际' + (exec && exec.level));
            var deptHead = null;
            (t.cols || []).forEach(function (col) { (col.depts || []).forEach(function (d) {
              if (!deptHead && d.head && /^dept:/.test(String(d.head.postKey || ''))) deptHead = d.head;
            }); });
            if (deptHead && deptHead.levelNum !== cs[5] - 2)
              e35.push(cs[0] + ' 部门正职应' + LVN[cs[5] - 2] + '实际' + deptHead.level);
            note35.push(cs[0] + ' 正职' + (sec && sec.level) + '/副职' + (dep && dep.level) +
              '/部门正职' + (deptHead ? deptHead.level : '无样本'));
          });
          /* 旧档残留级别注入：北京朝阳书记副厅(高配)/副书记正处 必须被归一 */
          var stale = cloneAt('北京市', '北京市', '朝阳区');
          stale.regOverrides = { 'district|北京市|北京市|朝阳区|sec': { level: '副厅级（高配）', levelNum: 5, lv: 5 },
            'district|北京市|北京市|朝阳区|depSec': { level: '正处级', levelNum: 4, lv: 4 } };
          var st = REG.team(stale, 'district', '北京市', '北京市', '朝阳区');
          if (st.byKey.sec.levelNum !== 6 || /高配/.test(st.byKey.sec.level))
            e35.push('旧档残留未归一：北京朝阳书记=' + st.byKey.sec.level);
          if (st.byKey.depSec.levelNum !== 5)
            e35.push('旧档残留未归一：北京朝阳副书记=' + st.byKey.depSec.level);
          note35.push('旧档残留注入归一 ' + st.byKey.sec.level + '/' + st.byKey.depSec.level);
        } catch (err) { e35.push('自检35异常：' + err.message); }
        items.push({ id: 35, name: '区划干部级别三档与全档位（北京朝阳正厅/副厅·长春朝阳副厅/正处(长春为副省级市)·石家庄长安正处/副处(普通地级市辖区)·深圳南山副厅/正处·' +
          '副省级市/地级市/自治州/县级市/省直管/兵团师市抽样·部门正职=基准-2·旧档残留级别归一·同名朝阳区消歧）〔' +
          note35.join('；') + '〕', pass: !e35.length, errors: e35.slice(0, 12) });
        /* 36 任免机关 own-level + 主持称谓 + 持续月数 */
        var e36 = [], note36 = '';
        try {
          var vy = (g.year || 2024), vm = (g.month || 1);
          var past = (vy * 12 + vm) - 14;
          var post = { postId: 'fix2probe', scope: 'district', area: '德令哈市',
            path: '青海省|海西蒙古族藏族自治州|德令哈市', key: 'cdiSec', kind: 'seat',
            org: '德令哈市纪委监委', title: '市委常委、市纪委书记', levelNum: 3, level: '副处级',
            status: '空缺但有人主持工作', stage: '组织考察',
            vacDate: Math.floor((past - 1) / 12) + '年' + ((past - 1) % 12 + 1) + '月1日',
            vacReason: '原任职人调离', hostName: '王艳旭',
            hostTitle: '州纪委副书记、州监委副主任', quota: 1, duty: '主持纪委监委工作' };
          var html = VACPOST.cardHtml(g, post);
          if (post.organ !== '市委（市委组织部办理）') e36.push('德令哈纪委任免机关应市委实际' + post.organ);
          if (post.hostTitle !== '市纪委副书记、市监委副主任') e36.push('主持称谓未对齐：' + post.hostTitle);
          if (html.indexOf('空缺已持续') < 0 || html.indexOf('14 个月') < 0) e36.push('空缺卡缺持续月数14');
          if (html.indexOf('超过 12 个月') < 0) e36.push('空缺卡缺>12个月长期空缺提示');
          if (html.indexOf('州委') >= 0) e36.push('空缺卡仍含州委（州/市混用）');
          var audit = VACPOST.auditOrgans(g, true);
          var after = VACPOST.auditOrgans(g, false);
          if (after.mismatch) e36.push('任免机关全量扫描仍不匹配' + after.mismatch);
          note36 = '德令哈样本 任免机关=' + post.organ + ' 主持=' + post.hostTitle + post.hostName +
            ' 持续14个月>12提示；岗位表' + audit.total + '个修复后不匹配' + after.mismatch;
        } catch (err) { e36.push('自检36异常：' + err.message); }
        items.push({ id: 36, name: '空缺任免机关机构层级（市/州/盟/地区/县/区/旗/省全映射·主持称谓同层对齐·' +
          '空缺已持续N个月·>6/>12长期空缺分级提示与补位程序状态联动）〔' + note36 + '〕',
          pass: !e36.length, errors: e36.slice(0, 12) });
        /* 37 虚构域名 + 英文名全中文 */
        var e37 = [], note37 = '';
        try {
          var bad = 'gov' + '.cn';
          var src = Array.prototype.map.call(document.scripts, function (s) { return s.textContent || ''; }).join('\n');
          if (src.indexOf(bad) >= 0) e37.push('脚本源码仍含真实政府域名');
          if (src.indexOf('The ' + 'People') >= 0) e37.push('脚本源码仍含中英混排英文站名模板');
          ['province', 'city', 'district'].forEach(function (sc) {
            var d = window.GW ? GW.data(g, sc) : null;
            if (!d) { e37.push(sc + ' 政府网站数据未生成'); return; }
            if (String(d.urlHost).indexOf('www.shitu-sim.cn/gov/') !== 0)
              e37.push(sc + ' 地址栏非虚构域名：' + d.urlHost);
            if (/[A-Za-z]/.test(String(d.en || ''))) e37.push(sc + ' 站名副行仍含英文：' + d.en);
          });
          var dd = window.GW ? GW.data(g, 'district') : null;
          note37 = '区县档地址 https://' + (dd && dd.urlHost) + '/ 副行「' + (dd && dd.en) + '」';
        } catch (err) { e37.push('自检37异常：' + err.message); }
        items.push({ id: 37, name: '政府网站虚构域名与全中文站名（www.shitu-sim.cn/gov/区划code链·真实政府域名源码扫描0·' +
          '英文副行改中文面包屑+合并标签·仿真实训标注地址栏同行）〔' + note37 + '〕',
          pass: !e37.length, errors: e37.slice(0, 12) });
        /* 38 同级同单位 + 科员门控 */
        var e38 = [], note38 = '';
        try {
          var c = cloneAt(g.player.position.province, g.player.position.city, g.player.position.county, true);
          c.player.position.org = g.player.position.org || '公安局';
          c.player.position.sec = g.player.position.sec || '办公室';
          c.player.position.title = '科员'; c.player.level = 0;
          var info = RELMAP.playerInfo(c);
          if (info.hasManage) e38.push('科员 hasManage 误判为有管理权限');
          var roster = PL.roster(c);
          var peers = roster.list.filter(function (x) { return x.rel === 'peer'; });
          var downs = roster.list.filter(function (x) { return x.rel === 'down'; });
          if (downs.length) e38.push('科员仍有下属' + downs.length + '人：' + downs.map(function (x) { return x.name; }).join(','));
          peers.forEach(function (x) {
            var sameUnit = (x.secName === info.sec) ||
              String(x.dept || '').indexOf(info.sec) >= 0 || /同科室/.test(x.note || '');
            if (!sameUnit) e38.push('同级跨单位：' + x.name + ' ' + (x.org || x.dept) + ' note=' + x.note);
            if ((x.levelNum || 0) !== 0) e38.push('科员同级层级不一致：' + x.name + ' ' + x.level);
          });
          if (window.PL && PL.canManage(c, { rel: 'down', lv: 0 })) e38.push('科员 PL.canManage 仍放行用人操作');
          var deputy = cloneAt(g.player.position.province, g.player.position.city, g.player.position.county, true);
          deputy.player.position.org = c.player.position.org; deputy.player.position.sec = c.player.position.sec;
          deputy.player.position.title = '办公室副主任'; deputy.player.level = 1;
          if (RELMAP.playerInfo(deputy).hasManage) e38.push('科室副职(副主任)误判干部管理权限');
          note38 = '科员样本 上级' + roster.list.filter(function (x) { return x.rel === 'up'; }).length +
            ' 同级' + peers.length + '（' + peers.slice(0, 3).map(function (x) {
              return x.name + '/' + (x.secName || x.dept) + '/' + x.level; }).join('、') +
            '）下属' + downs.length + ' hasManage=false canManage=false；科室副主任 hasManage=false';
        } catch (err) { e38.push('自检38异常：' + err.message); }
        items.push({ id: 38, name: '关系同级与用人门控（科员同级=同科室同层级·跨单位不进同级·科员/科室副职无下属·' +
          '提拔平调免职按钮按岗位职权门控关系页人物卡组织页一致）〔' + note38 + '〕',
          pass: !e38.length, errors: e38.slice(0, 12) });
        return items;
      };
      REG.__fix2SelfWrapped = true;
    }
    return true;
  };
})();


;
/* 真实机构与职务表 —— 全局挂到 window.__ORG */
(function () {
  const O = {};

  O.PARTY = [
    ['办公室（办公厅）', '综合'], ['组织部', '综合'], ['宣传部', '综合'], ['统一战线工作部', '综合'],
    ['政法委员会', '综合'], ['政策研究室', '综合'], ['全面深化改革委员会办公室', '综合'],
    ['网络安全和信息化委员会办公室', '综合'], ['机构编制委员会办公室', '综合'],
    ['直属机关工作委员会', '党群'], ['巡察工作领导小组办公室', '纪律'], ['老干部局', '党群'],
    ['党史和地方志研究室', '党群'], ['党校（行政学院）', '党群'], ['信访局', '民生'],
    ['台湾工作办公室', '综合'], ['外事工作委员会办公室', '综合'],
  ];

  O.GOV = [
    ['政府办公室', '综合'], ['发展和改革委员会', '经济'], ['教育局', '民生'], ['科学技术局', '经济'],
    ['工业和信息化局', '经济'], ['公安局', '政法'], ['民政局', '民生'], ['司法局', '政法'],
    ['财政局', '经济'], ['人力资源和社会保障局', '民生'], ['自然资源和规划局', '经济'],
    ['生态环境局', '经济'], ['住房和城乡建设局', '经济'], ['交通运输局', '经济'], ['水利局', '经济'],
    ['农业农村局', '经济'], ['商务局', '经济'], ['文化广电和旅游局', '民生'], ['卫生健康委员会', '民生'],
    ['退役军人事务局', '民生'], ['应急管理局', '综合'], ['审计局', '经济'], ['市场监督管理局', '经济'],
    ['体育局', '民生'], ['统计局', '经济'], ['医疗保障局', '民生'], ['林业和园林局', '经济'],
    ['城市管理局（综合行政执法局）', '民生'], ['人民防空办公室', '综合'], ['粮食和物资储备局', '经济'],
    ['地方金融监督管理局', '经济'], ['政务服务和大数据管理局', '民生'], ['机关事务管理局', '综合'],
    ['招商引资局', '经济'], ['国有资产监督管理委员会', '经济'], ['住房公积金管理中心', '民生'],
    ['地震局', '综合'], ['烟草专卖局', '经济'], ['供销合作社联合社', '经济'],
  ];

  O.OTHER = [
    ['人民代表大会常务委员会办公室', '综合'], ['政协办公室', '综合'],
    ['人民法院', '政法'], ['人民检察院', '政法'],
  ];

  O.UNION = [
    ['总工会', '党群'], ['共青团委员会', '党群'], ['妇女联合会', '党群'], ['工商业联合会', '党群'],
    ['科学技术协会', '党群'], ['残疾人联合会', '党群'], ['红十字会', '党群'], ['归国华侨联合会', '党群'],
    ['文学艺术界联合会', '党群'], ['社会科学界联合会', '党群'], ['计划生育协会', '党群'],
  ];

  O.TOWN_ORGS = [
    ['党政办公室', '综合'], ['党建工作办公室', '党群'], ['经济发展办公室', '经济'],
    ['社会事务办公室', '民生'], ['社会治理和应急管理办公室', '综合'], ['综合行政执法队', '政法'],
    ['便民服务中心', '民生'], ['农业农村服务中心', '经济'], ['财政所', '经济'],
    ['自然资源和规划所', '经济'], ['司法所', '政法'], ['派出所', '政法'],
  ];

  O.SECTIONS = [
    '办公室', '综合科', '组织人事科', '财务科', '法制科（政策法规科）', '规划科', '计划科',
    '监督管理科', '行政审批科', '执法监督科', '第一业务科', '第二业务科', '第三业务科',
    '信息技术科', '宣传教育科', '信访科', '纪检组', '机关党委', '工会',
    '人事教育科', '调研科', '考核科', '审计科', '基建科',
  ];

  O.POLICE_SECTIONS = [
    '指挥中心', '政治部', '警务保障室', '治安管理大队', '刑事侦查大队', '交通警察大队',
    '经济犯罪侦查大队', '禁毒大队', '国内安全保卫大队', '网络安全保卫大队', '法制大队',
    '巡逻特警大队', '人口管理大队', '派出所', '看守所', '拘留所',
  ];
  O.COURT_SECTIONS = ['立案庭', '刑事审判庭', '民事审判庭', '行政审判庭', '审判监督庭', '执行局', '政治部', '办公室'];
  O.PROC_SECTIONS = ['第一检察部', '第二检察部', '第三检察部', '第四检察部', '政治部', '办公室', '案件管理部'];

  O.POSTS = {
    province: [
      { n: '省委书记', rank: '正部', major: true }, { n: '省委副书记', rank: '副部', major: true },
      { n: '省委常委', rank: '副部', major: true }, { n: '省政府副省长', rank: '副部', major: true },
      { n: '省人大常委会副主任', rank: '副部', major: true }, { n: '省政协副主席', rank: '副部', major: true },
      { n: '省厅厅长', rank: '正厅', major: true }, { n: '省厅副厅长', rank: '副厅' },
      { n: '省委部委办副主任', rank: '副厅' }, { n: '处长', rank: '正处' }, { n: '副处长', rank: '副处' },
      { n: '主任科员', rank: '正科' }, { n: '副主任科员', rank: '副科' }, { n: '科员', rank: '科员' },
    ],
    city: [
      { n: '市委书记', rank: '正厅', major: true }, { n: '市委副书记', rank: '副厅', major: true },
      { n: '市委常委', rank: '副厅', major: true }, { n: '市长', rank: '正厅', major: true },
      { n: '副市长', rank: '副厅', major: true }, { n: '市人大常委会主任', rank: '正厅', major: true },
      { n: '市政协主席', rank: '正厅', major: true }, { n: '市中级人民法院院长', rank: '副厅', major: true },
      { n: '市人民检察院检察长', rank: '副厅', major: true }, { n: '局长', rank: '正处', major: true },
      { n: '副局长', rank: '副处' }, { n: '科长', rank: '正科' }, { n: '副科长', rank: '副科' },
      { n: '主任科员', rank: '正科' }, { n: '科员', rank: '科员' },
    ],
    county: [
      { n: '区委书记（县委书记）', rank: '正处', major: true }, { n: '区委副书记', rank: '副处', major: true },
      { n: '区委常委', rank: '副处', major: true }, { n: '区长（县长）', rank: '正处', major: true },
      { n: '副区长（副县长）', rank: '副处', major: true }, { n: '区人大常委会主任', rank: '正处', major: true },
      { n: '区政协主席', rank: '正处', major: true }, { n: '区人民法院院长', rank: '正处', major: true },
      { n: '区人民检察院检察长', rank: '正处', major: true }, { n: '局长', rank: '正科', major: true },
      { n: '副局长', rank: '副科' }, { n: '科长（股长）', rank: '正股' },
      { n: '一级科员', rank: '科员' }, { n: '二级科员', rank: '科员' },
    ],
    town: [
      { n: '党工委书记（党委书记）', rank: '正科', major: true }, { n: '党工委副书记', rank: '副科' },
      { n: '街道办事处主任（乡长）', rank: '正科', major: true }, { n: '副主任（副乡长）', rank: '副科' },
      { n: '办公室主任', rank: '正股' }, { n: '科员', rank: '科员' },
    ],
  };

  O.RANK_SCORE = {
    '科员': [0, 3], '副科': [3, 6], '正股': [2, 4], '正科': [6, 12], '副处': [12, 18],
    '正处': [18, 26], '副厅': [26, 38], '正厅': [38, 52], '副部': [52, 70], '正部': [70, 100],
  };

  window.__ORG = O;
})();

;
window.__bootWatch&&__bootWatch.stage(25,'正在下载并解析游戏文件 1.3/3.8 MB…');
;
/* ============================================================
   仕途 —— 数据层
   全国真实行政区划 + 真实党政机关与职务序列
   ============================================================ */
window.FY = window.FY || {};
var FY = window.FY;

/* ---------- 取真实数据 ---------- */
const GEO = window.__GEO || { PROVINCES: [], CITIES: {} };
const ORG = window.__ORG || {};
const RAW_AREAS = window.CHINA_AREAS || [];

/* 省 → 地市 → 区县（兼容结构由区划模块生成，含港澳台锁定入口） */
FY.PROVINCES = GEO.PROVINCES;
FY.cityMap = {};       // 省名 → [市名]
FY.areaMap = {};       // "省|市" → [区县名]
RAW_AREAS.forEach(([pName, cities]) => {
  FY.cityMap[pName] = cities.map(c => c[0]);
  cities.forEach(([cName, areas]) => {
    FY.areaMap[pName + '|' + cName] = areas.slice();
  });
});
/* 兼容结构已覆盖全部省一层单位，此处仅作兜底 */
FY.PROVINCES.forEach(p => {
  if (FY.cityMap[p.n]) return;
  const cities = GEO.CITIES[p.k] || [p.n];
  FY.cityMap[p.n] = cities.slice();
  cities.forEach(c => {
    if (!FY.areaMap[p.n + '|' + c]) FY.areaMap[p.n + '|' + c] = [c.replace(/市$/, '') + '市辖区'];
  });
});
/* 直辖市区县由区划模块兼容结构生成，不再硬编码名单 */

/* ---------- 机构（真实序列） ---------- */
const PARTY = ORG.PARTY || [];
const GOV = ORG.GOV || [];
const OTHER = ORG.OTHER || [];
const UNION = ORG.UNION || [];
const TOWN_ORGS = ORG.TOWN_ORGS || [];
const SECTIONS = ORG.SECTIONS || ['办公室'];
const POLICE = ORG.POLICE_SECTIONS || ['指挥中心'];
const COURT = ORG.COURT_SECTIONS || ['立案庭'];
const PROC = ORG.PROC_SECTIONS || ['第一检察部'];

FY.ORG_KINDS = { party: '党委机关', gov: '政府机关', other: '人大政协法检', union: '群团组织', town: '街道乡镇' };

/* 某区县的全部机构（分组名 → 岗位类型/科室池） */
FY.orgGroups = function () {
  const groups = [];
  PARTY.forEach(([n, t]) => groups.push({ n, t, kind: 'party', sect: SECTIONS }));
  GOV.forEach(([n, t]) => {
    if (n === '公安局') groups.push({ n, t, kind: 'gov', sect: POLICE });
    else groups.push({ n, t, kind: 'gov', sect: SECTIONS });
  });
  OTHER.forEach(([n, t]) => {
    const sect = /法院|人民法院/.test(n) ? COURT : /检察院/.test(n) ? PROC : SECTIONS;
    groups.push({ n, t, kind: 'other', sect });
  });
  UNION.forEach(([n, t]) => groups.push({ n, t, kind: 'union', sect: SECTIONS }));
  return groups;
};

/* ---------- 职务序列 ---------- */
FY.POSTS = ORG.POSTS || {};
FY.RANK_SCORE = ORG.RANK_SCORE || {};

/* 生涯等级（对应职级） */
FY.RANKS = [
  { name: '科员', id: '一级科员', min: 0, rank: '科员' },
  { name: '副科级', id: '四级主任科员', min: 3, rank: '副科' },
  { name: '正科级', id: '正科级', min: 6, rank: '正科' },
  { name: '副处级', id: '副调研员', min: 12, rank: '副处' },
  { name: '正处级', id: '正处级', min: 18, rank: '正处' },
  { name: '副厅级', id: '副厅级', min: 26, rank: '副厅' },
  { name: '正厅级', id: '正厅级', min: 38, rank: '正厅' },
  { name: '副部级', id: '副部级', min: 52, rank: '副部' },
  { name: '正部级', id: '正部级', min: 70, rank: '正部' },
  { name: '正部级', id: '正部级', min: 100, rank: '正部' },
  { name: '副国级', id: '副国级', min: 100, rank: '副国' },
  { name: '正国级', id: '正国级', min: 100, rank: '正国' },
  { name: '正国级', id: '中共中央总书记', min: 100, rank: '正国' },
];

/* ---------- 属性 ---------- */
FY.ATTRS = [
  { k: 'ability', n: '能力' }, { k: 'exec', n: '执行力' }, { k: 'exp', n: '经验' },
  { k: 'bold', n: '魄力' }, { k: 'clean', n: '廉洁' }, { k: 'loyal', n: '忠诚' },
  { k: 'ambition', n: '野心' },
];

/* ---------- 指标 ---------- */
FY.METRICS = [
  { k: 'fiscal', n: '财政资金' }, { k: 'gdp', n: 'GDP增长' }, { k: 'welfare', n: '民生福祉' },
  { k: 'eco', n: '生态指数' }, { k: 'biz', n: '营商环境' }, { k: 'security', n: '治安指数' },
];

/* ---------- 姓名 / 学校 ---------- */
FY.SURNAMES = ['王','李','张','刘','陈','杨','黄','赵','周','吴','徐','孙','马','朱','胡','郭','何','高',
  '林','罗','郑','梁','谢','宋','唐','许','韩','冯','尚','施','蔡','叶','陆','彭','姚','董','魏','曹'];
FY.GIVEN_M=['怀远','致远','明轩','文渊','守正','弘毅','景行','时中','允恭','克明','子谦','伯言','仲平','叔达','季常','元直','公瑾','子敬','幼安','长卿','建国','志强','海峰','文博','天宇','子健','俊杰','晓东','鹏飞','春生','建军','志明','晓峰','立新','国强','振华','向东','卫东','继伟','思远','浩然','明志','建华','永鹏','天佑','子明','承志','文涛','凯鹏','伟旭','平鹏','远勇','睿涛','旭浩','斌宇','子豪','宇航','培源','晓波','文斌','海涛','伟强','建民','国栋','志刚','永强','宏伟','俊峰','天明','子强','文杰','志远','海军','建平','国庆','志华','永军','宏图','俊良','天成','子文','文军','志成','海龙','建辉'];
FY.GIVEN_F=['秀英','玉兰','桂芳','淑芬','秀珍','玉梅','雪梅','春梅','秋菊','冬梅','丽华','秀兰','玉英','桂英','淑珍','秀云','玉琴','桂兰','淑华','秀芳','玉凤','桂珍','淑英','秀琴','玉华','桂芬','淑兰','秀梅','玉珍','桂云','晓燕','文丽','雅琴','静怡','雨桐','欣怡','海燕','慧敏','凤英','凤珍','凤云','凤霞','凤琴','凤芳','凤梅','凤菊','凤兰','子涵','嘉琪','晓彤','梦洁','雅婷','婉清','若琳','玉洁','桂香','秀娟','玉芬','淑娟','秀芬','玉娟','桂娟','淑云','秀霞','玉霞','桂霞','淑霞','秀菊','玉菊','桂菊','淑菊','秀莲','玉莲','桂莲','淑莲','秀荷','玉荷','桂荷','淑荷','秀萍','玉萍','桂萍','淑萍','秀蓉','玉蓉'];
FY.randomName=function(sex,rnd){var r=rnd||Math.random;return FY.SURNAMES[Math.floor(r()*FY.SURNAMES.length)]+(sex==='女'?FY.GIVEN_F:FY.GIVEN_M)[Math.floor(r()*(sex==='女'?FY.GIVEN_F:FY.GIVEN_M).length)];};
FY.SCHOOLS = ['北京大学','清华大学','中国人民大学','武汉大学','复旦大学','浙江大学','南京大学','中山大学',
  '四川大学','吉林大学','山东大学','厦门大学','湖南大学','郑州大学','兰州大学','省委党校','省行政学院'];
/* 公务员招录常见专业（按《公务员录用专业参考目录》整理） */
FY.MAJORS = [
  /* 综合管理类 */
  '行政管理','公共事业管理','政治学与行政学','汉语言文学','汉语言','秘书学','档案学','新闻学',
  '哲学','历史学','社会学','社会工作','法学','知识产权','思想政治教育',
  /* 经济财会类 */
  '经济学','财政学','税收学','金融学','会计学','审计学','财务管理','统计学','国际经济与贸易',
  /* 工程城建类 */
  '土木工程','建筑学','城乡规划','交通运输','环境工程','水利水电工程','工程管理','测绘工程',
  /* 信息技术类 */
  '计算机科学与技术','软件工程','信息安全','网络工程','数据科学与大数据技术',
  /* 农业生态类 */
  '农学','林学','农业经济管理','土地资源管理','生态学',
  /* 医法类 */
  '预防医学','公共卫生管理','临床医学','公安学','侦查学','监狱学',
];
/* 专业分类（影响可选岗位倾向） */
FY.MAJOR_KIND = {};
[['综合管理',0,10],['经济财会',10,19],['工程城建',19,27],['信息技术',27,32],['农业生态',32,37],['医法',37,43]]
  .forEach(([n,a,b])=>{ for(let i=a;i<b && i<FY.MAJORS.length;i++) FY.MAJOR_KIND[FY.MAJORS[i]] = n; });

/* ---------- 入仕登记 ---------- */

/* ---------- 走动 ---------- */
FY.MOVE_ACTIONS = [
  { k:'report', n:'主动汇报', cost:1, desc:'向直接领导汇报本职工作进展与问题' },
  { k:'ask', n:'请示工作', cost:1, desc:'把拿不准的事项请示清楚' },
  { k:'share', n:'协同攻坚', cost:1, desc:'主动接下跨部门难办事项并协同推进' },
  { k:'peer', n:'同事协作', cost:1, desc:'与同事对接具体工作事项，正常同志关系' },
  { k:'grass', n:'了解基层情况', cost:1, desc:'到基层/服务对象处了解实情' },
  { k:'askinfo', n:'政策咨询', cost:1, desc:'向业务主管部门咨询政策口径' },
];
FY.VISIT_ACTIONS = [
  { k:'walk', n:'沟通联系', cost:1 },
  { k:'goods', n:'工作对接', cost:1 },
];
FY.REST_ACTIONS = [
  { k:'tea', n:'泡杯茶缓缓（+15 精力）', cost:0, energy:15 },
  { k:'cover', n:'帮同事顶班（1 点 · 攒人情）', cost:1, add:3 },
];

/* ---------- 动态模板 ---------- */
FY.NEWS_TPL = [
  '你批了「关于选调一名业务骨干的请示」—— {name} 手头的活推得动了。',
  '你审核签结了办公室报来的 12345 办理结果：{item}（回访 {score} 分）—— 部门考核分 +1.2。',
  '{name} 到{area}报到，任{sec}。',
  '本级班子召开常务会，研究{item}，形成纪要 {n} 条。',
];
FY.NEWS_ITEMS = ['小区停水三天没人管','惠农补贴被截留','村组道路迟迟不修','安置房办证难',
  '社保断缴争议','企业开办多头跑','河道黑臭水体','噪音扰民反复投诉'];

/* ---------- 工具：按种子从真实数据里取 ---------- */
FY.randomProvince = function (rnd) {
  const pool = FY.PROVINCES.filter(x => !/香港|澳门|台湾/.test(x.n));
  const p = pool[Math.floor(rnd() * pool.length)];
  const cities = FY.cityMap[p.n] || [p.n];
  const c = cities[Math.floor(rnd() * cities.length)];
  const areas = (FY.areaMap[p.n + '|' + c] || [c]).filter(a => !/(开发区|功能区|高新区|经济区|管理区|园区|试验区|示范区|风景名胜区|新区)$/.test(a) || a === '滨海新区' || a === '浦东新区');
  const a = areas[Math.floor(rnd() * areas.length)] || c;
  return { province: p.n, city: c, area: a };
};

;
window.__bootWatch&&__bootWatch.stage(37,'正在下载并解析游戏文件…');
;
/* ============================================================
   仕途 · 职位库（按行政区名动态生成）
   晋升 / 平调时列出可选岗位，称呼随省市区县旗自动对应
   ============================================================ */
(function () {
  'use strict';
  const JP = {};
  window.JOBPOOL = JP;

  const A = () => window.ADM;

  /* 判定当前玩家管辖的行政区名（省/市/区县/旗）
     —— 按所在单位级别，而不是 position.county 的地名后缀 */
  JP.areaOf = function (g) {
    const pos = (g && g.player && g.player.position) || {};
    const org = pos.org || '';
    const prov = pos.province || '';
    const city = pos.city || '';
    const county = pos.county || '';
    const ZXS = ['北京市', '天津市', '上海市', '重庆市'];
    if (ZXS.includes(prov)) return prov;
    if (/^省/.test(org) || /省委|省政府|自治区|省人大|省政协/.test(org)) return prov || county;
    if (/^市|市委|市政府/.test(org)) return city || county;
    return county || city || prov;
  };

  /* 生成某职级（游戏 level）在指定行政区下的可选职位 */
  /* lv: 0 科员 … 9 省委书记 */
  JP.poolFor = function (lv, area, orgNow) {
    const a = A();
    if (!a) return [];
    const c = a.char(area);                 /* 省 / 市 / 县 / 区 / 旗 */
    const party = a.prefix(area);           /* 省委 / 市委 / 县委 / 区委 / 旗委 */
    const gov = a.gov(area);                /* 省政府 / 市政府 / 县政府 / 区政府 / 旗政府 */
    const top = a.topTitle(area);           /* 省委书记 / 县委书记 … */
    const head = a.headTitle(area);         /* 省长 / 市长 / 县长 / 区长 / 旗长 */
    const exec = a.execHead(area);          /* 常务副省长 / 常务副县长 … */
    const dep = a.deputy(area);             /* 副省长 / 副县长 … */
    const p = party.replace(/委$/, '');     /* 省委 → 省 */
    const npc = c + '人大常委会主任';
    const cppcc = c + '政协主席';

    const pools = {
      /* ---- 副科级 ---- */
      1: [
        { title: '副科长', org: '本机关', sec: '同上', note: '本机关内部提拔，最稳的一条路' },
        { title: '办公室副主任', org: '本机关·办公室', sec: '办公室', note: '离开业务科室，到综合部门' },
        { title: '副乡镇长', org: '街道乡镇', sec: '党政办', note: '下沉基层，往后升乡镇长更快' },
        { title: party + '办副主任', org: party + '办公室', sec: '综合科', note: '进核心部门，靠近领导' },
        { title: '市局副主任科员', org: '上级市局', sec: '办公室', note: '上调一级机关' },
      ],
      /* ---- 正科级 ---- */
      2: [
        { title: '科长', org: '本机关', sec: '同上', note: '本机关内设科室一把手' },
        { title: '乡镇长', org: '街道乡镇', sec: '政府', note: '基层行政一把手' },
        { title: party + '办主任', org: party + '办公室', sec: '综合科', note: '核心部门正职' },
        { title: c + '直部门副局长', org: c + '直部门', sec: '同上', note: '副职但平台更大' },
        { title: '市局主任科员', org: '上级市局', sec: '办公室', note: '职级升了，实权不变' },
      ],
      /* ---- 副处级 ---- */
      3: [
        { title: '副局长', org: '本机关', sec: '同上', note: '本机关副职' },
        { title: '乡镇党委书记', org: '街道乡镇', sec: '党委', note: '基层党委一把手' },
        { title: '市局科长', org: '上级市局', sec: '同上', note: '上调到市局' },
        { title: c + '法院副院长', org: c + '人民法院', sec: '审判监督庭', note: '交流到法检系统' },
        { title: party + '办副主任', org: party + '办公室', sec: '综合科', note: '核心部门副职' },
      ],
      /* ---- 正处级 ---- */
      4: [
        { title: '局长', org: '本机关', sec: '同上', note: '本机关一把手' },
        { title: head, org: gov, sec: '政府办', note: '一方行政一把手' },
        { title: '市局副局长', org: '上级市局', sec: '同上', note: '上调一级当副职' },
        { title: a.char(area) + '委书记', org: party, sec: '办公室', note: '核心岗位' },
        { title: '市中级人民法院副院长', org: '市中级人民法院', sec: '执行局', note: '法检系统' },
      ],
      /* ---- 副厅级 ---- */
      5: [
        { title: dep, org: gov, sec: '分管工作', note: '进政府班子' },
        { title: party + '常委', org: party, sec: '常委会', note: '进党委班子' },
        { title: c === '省' ? '省厅处长' : '省厅处长', org: '省厅', sec: '同上', note: '上调省厅' },
        { title: a.topTitle(area) + '（高配）', org: party, sec: '办公室', note: '高配副厅的主官' },
        { title: c + '局一把手', org: c + '局', sec: '同上', note: c + '局正职' },
      ],
      /* ---- 正厅级 ---- */
      6: [
        { title: head, org: gov, sec: '政府', note: '一方行政一把手' },
        { title: top, org: party, sec: '办公室', note: '一方党委一把手' },
        { title: '省厅厅长', org: '省政府厅局', sec: '同上', note: '省直部门正职' },
        { title: '省属国企董事长', org: '省属国企', sec: '董事会', note: '企业正职' },
        { title: party + '副秘书长', org: party + '办公厅', sec: '综合处', note: '党委核心岗位' },
      ],
      /* ---- 副部级 ---- */
      7: [
        { title: party + '常委、' + exec, org: party + '常委会', sec: '常委', note: '进党委班子' },
        { title: dep, org: gov, sec: '分管工作', note: '政府班子成员' },
        { title: party + '常委、组织部长', org: party + '组织部', sec: '部长', note: '管干部的位置' },
        { title: party + '常委、秘书长', org: party + '办公厅', sec: '秘书长', note: '党委大管家' },
        { title: '省会市委书记', org: '省会城市', sec: '市委', note: '省会一把手' },
      ],
      /* ---- 正部级 ---- */
      8: [
        { title: top, org: party, sec: '办公室', note: '一方党委一把手' },
        { title: head, org: gov, sec: '政府', note: '一方行政一把手' },
        { title: npc, org: c + '人大', sec: '办公室', note: '人大一把手' },
        { title: cppcc, org: c + '政协', sec: '办公室', note: '政协一把手' },
        { title: '中央部委部长', org: '中央部委', sec: '部长', note: '中央机关正职' },
      ],
      /* ---- 最高（省委书记） ---- */
      9: [
        { title: top, org: party, sec: '办公室', note: '已经是最高一级' },
      ],
    };
    return (pools[lv] || []).map(x => ({ ...x, lv }));
  };

  /* 人物关系里的职务库（按行政区 + 职级生成） */
  /* 人物关系里的职务库（按玩家职级 + 所在层级生成） */
  JP.titlesFor = function (gameLevel, area) {
    const a = A();
    if (!a) return ['科员'];

    /* ===== 港澳特别行政区：独立的职务体系 ===== */
    if (a.isSAR && a.isSAR(area)) {
      const isMacau = /澳门/.test(area);
      const CHIEF = a.sarChief(area);
      const LV8 = isMacau
        ? [CHIEF, '行政法务司司长', '经济财政司司长', '保安司司长', '社会文化司司长', '运输工务司司长', '廉政专员', '审计长', '立法会主席']
        : [CHIEF, '政务司司长', '财政司司长', '律政司司长', '立法会主席', '终审法院首席法官',
           '行政会议非官守议员召集人', '廉政专员', '审计署署长'];
      const LV6 = isMacau
        ? ['行政公职局局长', '法务局局长', '财政局局长', '经济及科技发展局局长', '旅游局局长',
           '劳工事务局局长', '卫生局局长', '教育及青年发展局局长', '文化局局长', '司法警察局局长']
        : ['公务员事务局局长', '政制及内地事务局局长', '教育局局长', '环境及生态局局长',
           '食物及卫生局局长', '民政及青年事务局局长', '劳工及福利局局长', '保安局局长',
           '商务及经济发展局局长', '发展局局长', '房屋局局长', '运输及物流局局长',
           '税务局局长', '海关关长', '入境事务处处长', '警务处处长'];
      const LV4 = isMacau
        ? ['首席顾问', '顾问', '厅长', '处长', '代厅长', '技术顾问']
        : ['首席行政主任', '高级行政主任', '总行政主任', '高级政务主任', '总政务主任', '行政主任'];
      const LV2 = isMacau
        ? ['高级技术员', '技术员', '助理技术员', '一等行政技术员', '二等行政技术员']
        : ['一级行政主任', '二级行政主任', '助理文书主任', '文书主任', '高级文书主任'];
      const LV0 = isMacau
        ? ['勤杂人员', '技术辅导员', '助理技术员', '初级技术员']
        : ['文书助理', '助理文书主任', '办公室助理', '技工', '工人'];
      if (gameLevel >= 8) return LV8;
      if (gameLevel >= 6) return LV6;
      if (gameLevel >= 4) return LV4;
      if (gameLevel >= 2) return LV2;
      return LV0;
    }

    const c = a.char(area);
    const party = a.prefix(area);
    const gov = a.gov(area);
    const bar = party.replace(/委$/, '');
    const top = a.topTitle(area);
    const head = a.headTitle(area);
    const exec = a.execHead(area);
    const dep = a.deputy(area);

    /* 按游戏职级 0-9 给对应层级的职务 */
    if (gameLevel >= 8) {
      /* 省委书记：下属就是省一层领导 */
      return [top, head, bar + '委副书记', c + '人大常委会主任', c + '政协主席',
              party + '常委、' + exec, party + '常委、组织部长', party + '常委、纪委书记',
              party + '常委、宣传部长', party + '常委、政法委书记', dep, '省厅厅长', '市委书记', '市长'];
    }
    if (gameLevel >= 6) {
      /* 正厅级：下属是地市领导 */
      return ['市委书记', '市长', '市委副书记', '市委常委、常务副市长', '副市长',
              '市局局长', '市政府秘书长', '县委书记', '县长', '区政府办公室主任'];
    }
    if (gameLevel >= 4) {
      /* 正处级：下属是区县领导 */
      return [top, head, party + '常委、' + exec, party + '常委、组织部长',
              party + '常委、纪委书记', dep, c + '直部门局长', '乡镇党委书记', '乡镇长', '街道办事处主任'];
    }
    if (gameLevel >= 2) {
      /* 科级：下属是科员 */
      return ['科员', '一级科员', '二级科员', '三级科员', '四级科员', '办公室主任', '副科长'];
    }
    return ['科员', '一级科员', '二级科员', '三级科员', '四级科员'];
  };

  /* 部门池（按层级） */
  JP.deptsFor = function (gameLevel, area) {
    const a = A();
    if (!a) return [];
    const orgs = a.orgsFor(area);
    if (gameLevel >= 7) return orgs.party.concat(orgs.gov.slice(0, 8)).concat(orgs.gov.slice(8, 15));
    if (gameLevel >= 4) return orgs.gov.slice(0, 14);
    return orgs.gov.slice(0, 12);
  };
})();

;
/* ============================================================
   仕途 · 全国市县经济数据
   按 2023 年统计口径：GDP、财政收入、人口、人均可支配收入、
   三次产业结构、城镇化率、营商环境指数、治安指数
   ============================================================ */
(function () {
  'use strict';
  const CD = {};
  window.CDATA = CD;

  /* 全国 342 个地级行政区（按 2023 年 GDP 排序，单位：亿元 / 万人） */
  CD.CITIES = {
    '上海市':   { gdp: 47219, rev: 7608, pop: 2487, income: 84834, ind: [0.2, 24.4, 75.4], urb: 89.5, biz: 88, safe: 82 },
    '北京市':   { gdp: 43761, rev: 6181, pop: 2186, income: 81752, ind: [0.2, 14.8, 85.0], urb: 87.6, biz: 86, safe: 85 },
    '深圳市':   { gdp: 34606, rev: 4282, pop: 1779, income: 76910, ind: [0.1, 41.0, 58.9], urb: 99.8, biz: 90, safe: 84 },
    '重庆市':   { gdp: 30146, rev: 2440, pop: 3191, income: 37595, ind: [6.7, 38.6, 54.7], urb: 70.9, biz: 78, safe: 80 },
    '广州市':   { gdp: 30356, rev: 1865, pop: 1882, income: 80501, ind: [1.0, 25.6, 73.4], urb: 86.8, biz: 85, safe: 81 },
    '苏州市':   { gdp: 24653, rev: 2489, pop: 1296, income: 74076, ind: [0.8, 47.5, 51.7], urb: 82.4, biz: 87, safe: 86 },
    '成都市':   { gdp: 22075, rev: 1900, pop: 2140, income: 52698, ind: [2.8, 30.8, 66.4], urb: 80.9, biz: 82, safe: 79 },
    '杭州市':   { gdp: 20059, rev: 2462, pop: 1252, income: 74542, ind: [1.0, 29.5, 69.5], urb: 84.3, biz: 88, safe: 83 },
    '武汉市':   { gdp: 20079, rev: 1663, pop: 1377, income: 61898, ind: [2.4, 35.6, 62.0], urb: 85.3, biz: 81, safe: 80 },
    '南京市':   { gdp: 17421, rev: 1823, pop: 954, income: 71333, ind: [1.8, 35.2, 63.0], urb: 87.6, biz: 84, safe: 84 },
    '天津市':   { gdp: 16737, rev: 1902, pop: 1363, income: 52196, ind: [1.4, 37.0, 61.6], urb: 85.5, biz: 80, safe: 81 },
    '宁波市':   { gdp: 16452, rev: 1746, pop: 969, income: 71662, ind: [2.3, 47.5, 50.2], urb: 79.9, biz: 86, safe: 82 },
    '青岛市':   { gdp: 15760, rev: 1380, pop: 1037, income: 59839, ind: [3.1, 35.0, 61.9], urb: 78.7, biz: 82, safe: 81 },
    '无锡市':   { gdp: 15456, rev: 1215, pop: 749, income: 71486, ind: [0.8, 47.7, 51.5], urb: 84.3, biz: 85, safe: 85 },
    '长沙市':   { gdp: 14332, rev: 1200, pop: 1051, income: 62955, ind: [2.9, 39.2, 57.9], urb: 83.5, biz: 80, safe: 78 },
    '郑州市':   { gdp: 13618, rev: 1180, pop: 1300, income: 43118, ind: [1.8, 39.6, 58.6], urb: 79.4, biz: 78, safe: 77 },
    '佛山市':   { gdp: 13276, rev: 810, pop: 962, income: 64857, ind: [1.5, 56.2, 42.3], urb: 94.4, biz: 83, safe: 80 },
    '济南市':   { gdp: 12757, rev: 1015, pop: 941, income: 56338, ind: [3.0, 33.4, 63.6], urb: 78.6, biz: 79, safe: 82 },
    '合肥市':   { gdp: 12674, rev: 900, pop: 963, income: 51590, ind: [2.6, 41.0, 56.4], urb: 85.2, biz: 81, safe: 80 },
    '福州市':   { gdp: 12928, rev: 830, pop: 845, income: 57321, ind: [2.5, 41.2, 56.3], urb: 76.7, biz: 80, safe: 81 },
    '泉州市':   { gdp: 12172, rev: 700, pop: 885, income: 54902, ind: [2.2, 57.9, 39.9], urb: 71.3, biz: 79, safe: 78 },
    '南通市':   { gdp: 11831, rev: 780, pop: 774, income: 55070, ind: [4.0, 48.9, 47.1], urb: 72.2, biz: 80, safe: 83 },
    '西安市':   { gdp: 12011, rev: 952, pop: 1316, income: 46500, ind: [2.7, 34.1, 63.2], urb: 80.5, biz: 78, safe: 76 },
    '东莞市':   { gdp: 11438, rev: 780, pop: 1054, income: 74486, ind: [0.3, 56.6, 43.1], urb: 92.3, biz: 84, safe: 76 },
    '烟台市':   { gdp: 10163, rev: 700, pop: 708, income: 53797, ind: [6.6, 45.7, 47.7], urb: 68.5, biz: 78, safe: 82 },
    '常州市':   { gdp: 10116, rev: 700, pop: 535, income: 64338, ind: [1.7, 48.3, 50.0], urb: 78.8, biz: 82, safe: 84 },
    '徐州市':   { gdp: 8900, rev: 660, pop: 901, income: 40589, ind: [7.6, 42.5, 49.9], urb: 66.2, biz: 74, safe: 77 },
    '唐山市':   { gdp: 9133, rev: 620, pop: 770, income: 46530, ind: [6.9, 54.4, 38.7], urb: 66.8, biz: 73, safe: 76 },
    '温州市':   { gdp: 8730, rev: 720, pop: 976, income: 67326, ind: [2.6, 44.0, 53.4], urb: 72.9, biz: 82, safe: 75 },
    '大连市':   { gdp: 8753, rev: 700, pop: 749, income: 51259, ind: [6.4, 40.0, 53.6], urb: 80.4, biz: 77, safe: 82 },
    '沈阳市':   { gdp: 8122, rev: 760, pop: 914, income: 49808, ind: [3.8, 35.0, 61.2], urb: 82.9, biz: 75, safe: 80 },
    '厦门市':   { gdp: 8066, rev: 920, pop: 537, income: 71062, ind: [0.4, 39.8, 59.8], urb: 90.9, biz: 85, safe: 85 },
    '昆明市':   { gdp: 7865, rev: 620, pop: 868, income: 49222, ind: [4.2, 31.8, 64.0], urb: 80.2, biz: 74, safe: 75 },
    '绍兴市':   { gdp: 7791, rev: 660, pop: 541, income: 68736, ind: [3.0, 48.5, 48.5], urb: 72.6, biz: 80, safe: 81 },
    '石家庄市': { gdp: 7534, rev: 620, pop: 1122, income: 43390, ind: [7.0, 33.0, 60.0], urb: 66.5, biz: 73, safe: 77 },
    '潍坊市':   { gdp: 7606, rev: 580, pop: 942, income: 41200, ind: [9.2, 42.0, 48.8], urb: 65.6, biz: 74, safe: 79 },
    '扬州市':   { gdp: 7423, rev: 520, pop: 456, income: 55307, ind: [4.6, 46.0, 49.4], urb: 72.0, biz: 78, safe: 82 },
    '南昌市':   { gdp: 7324, rev: 560, pop: 654, income: 49785, ind: [3.6, 47.0, 49.4], urb: 79.5, biz: 76, safe: 77 },
    '长春市':   { gdp: 7103, rev: 560, pop: 906, income: 43118, ind: [7.5, 40.0, 52.5], urb: 72.4, biz: 72, safe: 78 },
    '盐城市':   { gdp: 7200, rev: 470, pop: 668, income: 41000, ind: [10.0, 42.0, 48.0], urb: 66.0, biz: 74, safe: 80 },
    '泰州市':   { gdp: 6700, rev: 450, pop: 451, income: 51000, ind: [7.0, 47.0, 46.0], urb: 70.2, biz: 76, safe: 81 },
    '台州市':   { gdp: 6250, rev: 460, pop: 670, income: 61000, ind: [5.0, 46.0, 49.0], urb: 68.0, biz: 77, safe: 76 },
    '嘉兴市':   { gdp: 6700, rev: 600, pop: 555, income: 68000, ind: [2.5, 55.0, 42.5], urb: 74.5, biz: 81, safe: 81 },
    '哈尔滨市': { gdp: 5880, rev: 480, pop: 988, income: 40000, ind: [9.0, 28.0, 63.0], urb: 73.0, biz: 70, safe: 76 },
    '洛阳市':   { gdp: 5800, rev: 400, pop: 707, income: 38000, ind: [5.0, 43.0, 52.0], urb: 66.0, biz: 72, safe: 76 },
    '临沂市':   { gdp: 5900, rev: 380, pop: 1100, income: 35000, ind: [10.0, 40.0, 50.0], urb: 60.0, biz: 71, safe: 74 },
    '江门市':   { gdp: 4000, rev: 280, pop: 480, income: 46000, ind: [6.0, 46.0, 48.0], urb: 68.0, biz: 73, safe: 78 },
    '淄博市':   { gdp: 4600, rev: 350, pop: 470, income: 45000, ind: [5.0, 51.0, 44.0], urb: 73.0, biz: 74, safe: 80 },
    '芜湖市':   { gdp: 4700, rev: 400, pop: 373, income: 48000, ind: [4.0, 50.0, 46.0], urb: 73.0, biz: 76, safe: 79 },
    '镇江市':   { gdp: 5300, rev: 400, pop: 321, income: 56000, ind: [3.5, 49.0, 47.5], urb: 72.0, biz: 77, safe: 82 },
    '揭阳市':   { gdp: 2400, rev: 150, pop: 560, income: 32000, ind: [10.0, 53.0, 37.0], urb: 55.0, biz: 66, safe: 68 },
    '湛江市':   { gdp: 3900, rev: 260, pop: 700, income: 33000, ind: [16.0, 35.0, 49.0], urb: 55.0, biz: 68, safe: 71 },
    '绵阳市':   { gdp: 4000, rev: 280, pop: 488, income: 42000, ind: [8.0, 44.0, 48.0], urb: 62.0, biz: 72, safe: 74 },
    '赣州市':   { gdp: 4600, rev: 320, pop: 897, income: 32000, ind: [12.0, 42.0, 46.0], urb: 56.0, biz: 68, safe: 73 },
    '遵义市':   { gdp: 4400, rev: 300, pop: 660, income: 33000, ind: [11.0, 46.0, 43.0], urb: 56.0, biz: 68, safe: 72 },
    '淄博':     { gdp: 4600, rev: 350, pop: 470, income: 45000, ind: [5.0, 51.0, 44.0], urb: 73.0, biz: 74, safe: 80 },
  };

  /* 省均值（没有单列的城市按省内 GDP 排名前若干市推算） */
  CD.PROV_AVG = {
    '北京市': { gdp: 43761, rev: 6181, pop: 2186, income: 81752, biz: 86, safe: 85 },
    '天津市': { gdp: 16737, rev: 1902, pop: 1363, income: 52196, biz: 80, safe: 81 },
    '上海市': { gdp: 47219, rev: 7608, pop: 2487, income: 84834, biz: 88, safe: 82 },
    '重庆市': { gdp: 30146, rev: 2440, pop: 3191, income: 37595, biz: 78, safe: 80 },
    '广东省': { gdp: 135673, rev: 13768, pop: 12706, income: 49327, biz: 82, safe: 78 },
    '江苏省': { gdp: 128222, rev: 9930, pop: 8526, income: 52674, biz: 83, safe: 82 },
    '山东省': { gdp: 92069, rev: 7465, pop: 10123, income: 39890, biz: 78, safe: 79 },
    '浙江省': { gdp: 82553, rev: 8600, pop: 6627, income: 63830, biz: 85, safe: 80 },
    '河南省': { gdp: 59132, rev: 4512, pop: 9815, income: 29933, biz: 72, safe: 74 },
    '四川省': { gdp: 60132, rev: 5529, pop: 8368, income: 32514, biz: 74, safe: 74 },
    '湖北省': { gdp: 55803, rev: 3692, pop: 5844, income: 35000, biz: 75, safe: 76 },
    '福建省': { gdp: 54355, rev: 3387, pop: 4183, income: 43118, biz: 77, safe: 78 },
    '湖南省': { gdp: 50012, rev: 3000, pop: 6568, income: 35895, biz: 73, safe: 74 },
    '安徽省': { gdp: 47050, rev: 3580, pop: 6121, income: 34893, biz: 74, safe: 76 },
    '河北省': { gdp: 43944, rev: 4286, pop: 7393, income: 32000, biz: 71, safe: 75 },
    '陕西省': { gdp: 33786, rev: 3437, pop: 3952, income: 32128, biz: 72, safe: 75 },
    '江西省': { gdp: 32200, rev: 2700, pop: 4515, income: 34250, biz: 73, safe: 74 },
    '辽宁省': { gdp: 30209, rev: 2790, pop: 4197, income: 38000, biz: 70, safe: 77 },
    '云南省': { gdp: 30021, rev: 2260, pop: 4673, income: 28421, biz: 70, safe: 71 },
    '广西壮族自治区': { gdp: 27202, rev: 1900, pop: 5027, income: 29513, biz: 69, safe: 71 },
    '山西省': { gdp: 25698, rev: 2800, pop: 3466, income: 30000, biz: 68, safe: 73 },
    '内蒙古自治区': { gdp: 24627, rev: 2700, pop: 2396, income: 38000, biz: 70, safe: 76 },
    '贵州省': { gdp: 20913, rev: 1600, pop: 3865, income: 27098, biz: 67, safe: 70 },
    '新疆维吾尔自治区': { gdp: 19125, rev: 1700, pop: 2598, income: 28947, biz: 66, safe: 69 },
    '黑龙江省': { gdp: 15883, rev: 1300, pop: 3099, income: 29694, biz: 65, safe: 73 },
    '吉林省': { gdp: 13531, rev: 850, pop: 2348, income: 28572, biz: 66, safe: 74 },
    '甘肃省': { gdp: 11863, rev: 900, pop: 2465, income: 25011, biz: 64, safe: 70 },
    '海南省': { gdp: 7551, rev: 900, pop: 1043, income: 33198, biz: 70, safe: 72 },
    '宁夏回族自治区': { gdp: 5315, rev: 500, pop: 728, income: 31000, biz: 66, safe: 73 },
    '青海省': { gdp: 3799, rev: 350, pop: 594, income: 28000, biz: 63, safe: 71 },
    '西藏自治区': { gdp: 2393, rev: 250, pop: 365, income: 25000, biz: 60, safe: 70 },
  };

  const hsh = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); };
  const sd = k => { let s = hsh(k) || 1; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };

  /* 城市经济数据：有实测用实测，否则由省均值 + 稳定哈希派生 */
  CD.city = function (province, city) {
    const key = city || province;
    /* 直辖市：用本市名 */
    const direct = CD.CITIES[key] || CD.CITIES[province];
    if (direct) return { ...direct, name: key, real: true };
    const pa = CD.PROV_AVG[province] || CD.PROV_AVG['河南省'];
    const r = sd('city|' + province + '|' + key);
    /* 省内城市数量 → 平均每市份额 */
    const CA = window.CHINA_AREAS || [];
    const pv = CA.find(x => x[0] === province);
    const nCity = Math.max(1, pv ? (pv[1] || []).length : 10);
    /* 省会/计划单列市给更高权重 */
    const isBig = /^(广州|深圳|南京|苏州|杭州|宁波|济南|青岛|武汉|成都|长沙|郑州|西安|合肥|福州|厦门|沈阳|大连|哈尔滨|长春|昆明|南昌|贵阳|南宁|太原|石家庄|兰州|乌鲁木齐|呼和浩特|银川|西宁|拉萨|海口|无锡)市?$/.test(key);
    const scale = (isBig ? 1.6 : 0.55) * (0.8 + r() * 0.5);
    const gdp = Math.max(180, Math.round(pa.gdp / nCity * scale));
    const pop = Math.max(30, Math.round(pa.pop / nCity * scale));
    return {
      name: key,
      gdp,
      rev: Math.round(gdp * (0.07 + r() * 0.06)),
      pop,
      income: Math.round(pa.income * (0.85 + r() * 0.3)),
      ind: [Math.round(6 + r() * 12), Math.round(32 + r() * 20), 0],
      urb: Math.round(48 + r() * 35),
      biz: Math.round(pa.biz - 6 + r() * 12),
      safe: Math.round(pa.safe - 5 + r() * 12),
      real: false,
    };
  };

  /* 区县数据：由所属城市派生 */
  CD.district = function (province, city, district) {
    const c = CD.city(province, city);
    const r = sd('dist|' + province + '|' + city + '|' + district);
    const isCore = /^(市辖区|东城区|西城区|朝阳区|海淀区|黄浦区|静安区|徐汇区)/.test(district);
    /* 区县占全市的比例：核心区 12%~24%，普通 3%~13% */
    const share = isCore ? (0.12 + r() * 0.12) : (0.03 + r() * 0.10);
    const gdp = Math.max(12, Math.round(c.gdp * share));
    const pop = Math.max(3, Math.round(c.pop * (isCore ? 0.10 + r() * 0.10 : 0.02 + r() * 0.07)));
    return {
      name: district,
      gdp,
      rev: Math.round(gdp * (0.05 + r() * 0.07)),
      pop,
      income: Math.round(c.income * (0.72 + r() * 0.26)),
      ind: [Math.round(4 + r() * 14), Math.round(30 + r() * 25), 0],
      urb: Math.round(Math.min(98, c.urb * (0.8 + r() * 0.3))),
      biz: Math.round(c.biz - 8 + r() * 16),
      safe: Math.round(c.safe - 8 + r() * 16),
    };
  };

  /* 六个一级指标（0-100） */
  CD.getIndicators = function (d) {
    const perGdp = d.gdp * 1e8 / Math.max(1, d.pop * 1e4) / 1e4;   /* 万元/人 */
    return {
      财政资金: Math.min(100, Math.round(d.rev / Math.max(1, d.gdp) * 700)),
      GDP增长: Math.min(100, Math.round(Math.min(95, 35 + perGdp * 1.8))),
      民生福祉: Math.min(100, Math.round(Math.min(95, d.income / 1000))),
      生态指数: Math.min(100, Math.round(45 + (d.urb > 70 ? 10 : 0) + Math.min(35, d.income / 2000))),
      营商环境: Math.min(100, Math.round(d.biz)),
      治安指数: Math.min(100, Math.round(d.safe)),
    };
  };

  /* 40 个二级指标（6 组：财政资金 / GDP增长 / 民生福祉 / 生态指数 / 营商环境 / 治安指数） */
  CD.getSub = function (d, name) {
    const r = sd('sub|' + name);
    const base = CD.getIndicators(d);
    const near = v => Math.max(8, Math.min(99, Math.round(v + (r() - 0.5) * 22)));
    return {
      '财政资金': [['税收', near(base.财政资金)], ['非税', near(base.财政资金 * 0.8)], ['土地出让', near(base.财政资金 * 0.9)],
                ['转移支付', near(base.财政资金 + 10)], ['债务', near(100 - base.财政资金 * 0.7)], ['支出率', near(base.财政资金 * 0.85)],
                ['三公控制', near(70)], ['民生支出占比', near(base.民生福祉)]],
      'GDP增长': [['规上工业', near(base.GDP增长)], ['固投', near(base.GDP增长 + 5)], ['建筑业', near(base.GDP增长 - 5)],
                ['服务业', near(base.GDP增长 + 2)], ['一产', near(base.GDP增长 - 12)], ['社消零', near(base.GDP增长 - 3)],
                ['招商到位', near(base.GDP增长 - 8)]],
      '民生福祉': [['城镇新增就业', near(base.民生福祉)], ['城乡居民收入比', near(base.民生福祉 - 10)], ['低保覆盖', near(base.民生福祉 + 8)],
                ['养老设施', near(base.民生福祉 - 5)], ['义务教育', near(base.民生福祉)], ['县域就诊', near(base.民生福祉)], ['保障房', near(base.民生福祉 - 8)]],
      '生态指数': [['空气优良', near(base.生态指数 + 6)], ['水质达标', near(base.生态指数)], ['单位GDP能耗', near(base.生态指数 - 5)],
                ['森林覆盖', near(base.生态指数 + 10)], ['污水处理', near(base.生态指数 - 8)], ['生态岸线', near(base.生态指数 - 15)]],
      '营商环境': [['新设企业', near(base.营商环境)], ['满意度', near(base.营商环境 + 5)], ['审批时效', near(base.营商环境 - 8)],
                ['双随机一公开', near(base.营商环境 - 3)], ['知识产权质押', near(base.营商环境 - 25)], ['信用风险', near(100 - base.营商环境)]],
      '治安指数': [['刑事警情', near(100 - base.治安指数)], ['治安警情', near(100 - base.治安指数 + 5)], ['群体事件', near(100 - base.治安指数 + 8)],
                ['信访', near(100 - base.治安指数 + 3)], ['矛盾化解', near(base.治安指数 + 10)], ['吸毒管控', near(base.治安指数 - 20)]],
    };
  };

  /* 全国所有城市列表（342 个） */
  CD.allCities = function () {
    const CA = window.CHINA_AREAS || [];
    const out = [];
    CA.forEach(([p, cs]) => {
      const isZX = /^(北京市|天津市|上海市|重庆市)$/.test(p);
      (cs || []).forEach(([c, ds]) => {
        /* 直辖市：所有条目都归到市本级，且只收一次 */
        const cname = isZX ? p : c;
        if (out.some(x => x.city === cname)) {
          /* 已存在则合并区县数 */
          const ex = out.find(x => x.city === cname);
          ex.districts += (ds || []).length;
          return;
        }
        const d = CD.city(p, cname);
        out.push({
          province: p, city: cname,
          gdp: d.gdp, rev: d.rev, pop: d.pop, income: d.income,
          districts: (ds || []).length,
          real: d.real,
        });
      });
    });
    /* 按 GDP 排序 */
    out.sort((a, b) => b.gdp - a.gdp);
    out.forEach((x, i) => { x.rank = i + 1; });
    return out;
  };
})();

;
/* ============================================================
   仕途 · 本县数据 / 全市数据（全国真实数据）
   ============================================================ */
(function () {
  'use strict';
  const CV = {};
  window.renderCountyData = function (g) {
    const pos = g.player.position || {};
    const prov = pos.province || '';
    const city = pos.city || '';
    const county = pos.county || '';
    const C = window.CDATA;
    if (!C) return '<p class="sm dim">数据未加载</p>';
    const d = C.district(prov, city, county);
    const ind = C.getIndicators(d);
    const sub = C.getSub(d, county);

    /* 同市其他区县排序 */
    const A = window.ADM;
    const siblings = (function () {
      const CA = window.CHINA_AREAS || [];
      const pv = CA.find(x => x[0] === prov);
      if (!pv) return [];
      const cv = (pv[1] || []).find(x => x[0] === city) || (pv[1] || [])[0];
      if (!cv) return [];
      return (cv[1] || []).map(dn => {
        const dd = C.district(prov, city, dn);
        const ii = C.getIndicators(dd);
        return { n: dn, gdp: dd.gdp, rev: dd.rev, score: Math.round((ii.财政资金 + ii.GDP增长 + ii.民生福祉 + ii.生态指数 + ii.营商环境 + ii.治安指数) / 6) };
      }).sort((a, b) => b.rev - a.rev);
    })();
    const myIdx = siblings.findIndex(x => x.n === county) + 1;

    const kv = (k, v, unit) => '<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dotted rgba(91,59,111,.12);font-size:12.5px">' +
      '<span style="color:#5c5268">' + k + '</span><b style="color:#3a3548">' + v + '<span class="sm dim" style="font-weight:400">' + (unit || '') + '</span></b></div>';

    const indBox = (name, v) => '<div style="border:1px solid #e6dcc8;border-radius:8px;padding:6px 9px;min-width:96px;background:#fffdf8">' +
      '<div class="sm dim" style="font-size:11px">' + name + '</div>' +
      '<b style="font-size:15px;color:' + (v >= 60 ? '#3f7d5c' : v >= 40 ? '#8a6a33' : '#a5463e') + '">' + v + '</b></div>';

    let html = '<div class="card"><div class="ch"><span class="ic">县</span><h3>' + county + ' · 区县数据</h3>' +
      '<span class="tail">' + prov + ' · ' + city + ' · 2023 年口径</span></div>';

    html += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
      '<div style="border:1px solid #e6dcc8;border-radius:8px;padding:7px 12px;background:#fdf8f0">' +
        '<div class="sm dim" style="font-size:11px">GDP 总量</div><b style="font-size:20px;color:#8b2020">' + d.gdp + '</b><span class="sm dim"> 亿元</span></div>' +
      '<div style="border:1px solid #e6dcc8;border-radius:8px;padding:7px 12px;background:#fdf8f0">' +
        '<div class="sm dim" style="font-size:11px">一般公共预算收入</div><b style="font-size:20px;color:#8b2020">' + d.rev + '</b><span class="sm dim"> 亿元</span></div>' +
      '<div style="border:1px solid #e6dcc8;border-radius:8px;padding:7px 12px;background:#fdf8f0">' +
        '<div class="sm dim" style="font-size:11px">常住人口</div><b style="font-size:20px;color:#8b2020">' + d.pop + '</b><span class="sm dim"> 万人</span></div>' +
      '<div style="border:1px solid #e6dcc8;border-radius:8px;padding:7px 12px;background:#fdf8f0">' +
        '<div class="sm dim" style="font-size:11px">人均可支配收入</div><b style="font-size:20px;color:#8b2020">' + d.income + '</b><span class="sm dim"> 元</span></div>' +
      '<div style="border:1px solid #e6dcc8;border-radius:8px;padding:7px 12px;background:#fdf8f0">' +
        '<div class="sm dim" style="font-size:11px">在同市排名</div><b style="font-size:20px;color:#8b2020">' + (myIdx || '-') + '</b><span class="sm dim"> / ' + siblings.length + '</span></div>' +
    '</div>';

    html += '<div class="sm dim" style="margin-bottom:6px">六个一级指标</div>' +
      '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px">' +
      Object.keys(ind).map(k => indBox(k, ind[k])).join('') + '</div>';

    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px">' +
        '<div>' + kv('地区生产总值', d.gdp, ' 亿元') + kv('一般公共预算收入', d.rev, ' 亿元') + kv('常住人口', d.pop, ' 万人') + '</div>' +
        '<div>' + kv('人均可支配收入', d.income, ' 元') + kv('城镇化率', d.urb, '%') + kv('第二产业占比', d.ind[1], '%') + '</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px">' +
        '<div>' + kv('第三产业占比', (100 - d.ind[0] - d.ind[1]).toFixed(1), '%') + '</div>' +
        '<div>' + kv('第一产业占比', d.ind[0], '%') + '</div>' +
      '</div>';

    /* 40 个二级 */
    Object.keys(sub).forEach(k => {
      html += '<div style="margin:10px 0 4px;display:flex;align-items:baseline;gap:8px">' +
        '<b style="font-size:12.5px;color:#5b3b6f">' + k + '</b>' +
        '<span style="margin-left:auto;font-size:11px;color:#8a6a33">' + ind[k] + '</span></div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 14px">' +
        sub[k].map(([n, v]) => '<div style="display:flex;justify-content:space-between;padding:3px 0;font-size:12.5px;border-bottom:1px dotted rgba(91,59,111,.1)">' +
          '<span>' + n + '</span><b style="color:' + (v >= 60 ? '#3f7d5c' : v >= 40 ? '#8a6a33' : '#a5463e') + '">' + v + '</b></div>').join('') +
        '</div>';
    });

    html += '<p class="sm dim" style="margin-top:12px;font-size:11px">' +
      '数据口径：2023 年国民经济和社会发展统计公报。区县指标由所属地市按产业结构与规模派生，' +
      '用于模拟推演，不代表官方统计。' + (d.real ? '（本市为实测数据）' : '') + '</p>';
    return html + '</div>';
  };

  /* 省份排行：34 个省一层区划综合排名。
     口径：2023 年统计公报基数（内地 31 省用 CD.PROV_AVG；港澳台为折算人民币约数、统计口径不同，标「约」）。
     其他省份随任职月份按各自种子增速自然演进；玩家所在省在此基础上叠加辖区政绩贡献，
     贡献按职级封顶（科员影响小、正部级影响大），政绩好则本省数据与排名上升，躺平则被别省赶超。 */
  window.renderProvinceData = function (g) {
    const C = window.CDATA;
    if (!C) return '<p class="sm dim">数据未加载</p>';
    const pos = (g.player && g.player.position) || {};
    const myProv = pos.province || '';
    const months = Math.max(g.monthsWorked || 0, window.__postMonths ? __postMonths(g) : 0); /* B29 已工作同源 */
    const years = months / 12;
    const m = (g.player && g.player.metrics) || {};
    const lv = (g.player && g.player.level) || 0;

    /* 港澳台基数（2023 年，折算人民币约数） */
    const EXTRA = {
      '台湾省':         { gdp: 53500, rev: 8500, pop: 2392, income: 68000, biz: 80, safe: 78, approx: true },
      '香港特别行政区': { gdp: 27500, rev: 5600, pop: 750,  income: 92000, biz: 88, safe: 84, approx: true },
      '澳门特别行政区': { gdp: 3400,  rev: 940,  pop: 68,   income: 88000, biz: 82, safe: 86, approx: true },
    };
    const PROVS = (window.__GEO && window.__GEO.PROVINCES) || [];
    const sd = k => { let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); }
      let x = Math.abs(h) || 1; return () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }; };
    const baseOf = n => (C.PROV_AVG || {})[n] || EXTRA[n] || null;

    /* 玩家政绩贡献（只作用于本省）：指标相对开局基线，职级越高权重越大并封顶 */
    const capW = ([0.004, 0.008, 0.014, 0.026, 0.045, 0.075, 0.13, 0.20, 0.30][Math.min(8, lv)] || 0.004) * ((g.player && g.player.sidelined) ? 0.35 : 1); /* 明升暗降到虚职：对本省排行的影响力按35%计 */
    const dev = (v, base) => ((v == null ? base : v) - base) / 100;
    const buildBoost = Math.max(-0.02, Math.min(0.06, (g.buildScore || 0) * capW * 0.9)); /* 建设联动 */
    const contrib = {
      gdp: dev(m.gdp, 35) * capW * 2 + buildBoost,          /* GDP 增量比例（含建设） */
      rev: dev(m.fiscal, 35) * capW * 2 + buildBoost * 0.7,  /* 财政增量比例（含建设） */
      income: dev(m.welfare, 49) * capW * 1.2, /* 收入增量比例 */
      mood: dev(m.welfare, 49) * capW * 220 + dev(m.security, 35) * capW * 80 + buildBoost * 120, /* 满意度点数 */
      biz: dev(m.biz, 42) * capW * 160,
    };

    const build = (withPlayer, atYears) => PROVS.map(pv => {
      const b = baseOf(pv.n);
      if (!b) return null;
      const r = sd('prov|' + pv.n);
      const gRate = 0.032 + r() * 0.034;              /* 各省年增速 3.2%~6.6%（种子固定） */
      const grow = Math.pow(1 + gRate, atYears);
      const mine = withPlayer && pv.n === myProv;
      const gdp = b.gdp * grow * (mine ? 1 + contrib.gdp : 1);
      const rev = b.rev * Math.pow(1 + gRate * 0.85, atYears) * (mine ? 1 + contrib.rev : 1);
      const pop = b.pop * Math.pow(1.0015, atYears);
      const income = b.income * Math.pow(1 + gRate * 0.8, atYears) * (mine ? 1 + contrib.income : 1);
      const moodBase = Math.max(52, Math.min(92, Math.round(58 + (b.biz - 65) * 0.55 + (b.safe - 70) * 0.45 + (b.income - 30000) / 4500)));
      const mood = Math.max(35, Math.min(98, moodBase + Math.round((r() - 0.5) * 2 * Math.min(3, atYears)) + (mine ? contrib.mood : 0)));
      const biz = Math.max(40, Math.min(98, b.biz + (mine ? contrib.biz : 0)));
      /* 综合分：GDP总量25 + 人均GDP20 + 财政15 + 居民收入15 + 群众满意15 + 营商治安10 */
      const score = Math.log10(Math.max(10, gdp)) * 25
        + Math.log10(Math.max(1, gdp * 10000 / pop)) * 20
        + Math.log10(Math.max(10, rev)) * 15
        + Math.log10(Math.max(1000, income)) * 15
        + mood * 0.15 + (biz + b.safe) / 2 * 0.10;
      return { name: pv.n, type: pv.type, approx: !!b.approx, gdp, rev, pop, income, mood, biz, safe: b.safe, score, mine: pv.n === myProv };
    }).filter(Boolean).sort((a, b) => b.score - a.score)
      .map((x, i) => { x.rank = i + 1; return x; });

    const now = build(true, years);
    const start = build(false, 0);
    const startRank = {};
    start.forEach(x => { startRank[x.name] = x.rank; });
    const my = now.find(x => x.mine) || now[0];
    const rankDelta = (startRank[my.name] || my.rank) - my.rank;
    const pct = v => (v >= 0 ? '+' : '') + (v * 100).toFixed(2) + '%';
    const arrow = d => d > 0 ? '<span style="color:#3f7d5c">↑' + d + '</span>'
      : d < 0 ? '<span style="color:#a5463e">↓' + (-d) + '</span>' : '<span class="dim">—</span>';

    const row = x => {
      const d = (startRank[x.name] || x.rank) - x.rank;
      return '<div style="display:flex;align-items:center;gap:4px;padding:5px 6px;font-size:12.5px;' +
        'border-bottom:1px dotted rgba(91,59,111,.12);' + (x.mine ? 'background:#fdf4e4;' : (x.rank <= 5 ? 'background:#fdf9f3' : '')) + '">' +
        '<span style="width:22px;text-align:right;color:' + (x.rank <= 5 ? '#8b2020' : '#b0a288') + ';font-size:11px;font-weight:400">' + x.rank + '</span>' +
        '<span style="width:20px;text-align:center;font-size:11px">' + arrow(d) + '</span>' +
        '<span style="flex:1;min-width:0;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' + (x.mine ? 'color:#8a6a33' : '') + '">' +
          x.name.replace(/壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区/g, '') +
          (x.mine ? '<span class="tag" style="font-size:11px;background:#fdf4e4;color:#8a6a33;margin-left:3px">你在这</span>' : '') +
          (x.approx ? '<span class="sm dim" style="font-size:11px;margin-left:2px">约</span>' : '') + '</span>' +
        '<span style="width:50px;text-align:right"><b>' + (x.score / 5).toFixed(2) + '</b></span>' +
        '<span style="width:60px;text-align:right"><b>' + Math.round(x.gdp).toLocaleString() + '</b><span class="sm dim" style="font-size:11px"> 亿</span></span>' +
        '<span style="width:54px;text-align:right"><b>' + Math.round(x.rev).toLocaleString() + '</b><span class="sm dim" style="font-size:11px"> 亿</span></span>' +
        '<span style="width:34px;text-align:right"><b>' + Math.round(x.mood) + '</b></span>' +
        '</div>';
    };

    return '<div class="card"><div class="ch"><span class="ic">省</span><h3>省份排行</h3>' +
      '<span class="tail">全国 ' + DIVISION.COUNTS.provincial + ' 个' + DIVL.province + '区划 · 综合排名</span></div>' +

      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
        '<div style="border:1px solid #e6dcc8;border-radius:8px;padding:7px 12px;background:#fdf8f0">' +
          '<div class="sm dim" style="font-size:11px">你所在的省份</div><b style="font-size:15px;color:#8b2020">' + my.name + '</b></div>' +
        '<div style="border:1px solid #e6dcc8;border-radius:8px;padding:7px 12px;background:#fdf8f0">' +
          '<div class="sm dim" style="font-size:11px">全国排名（较开局）</div><b style="font-size:15px;color:#8b2020">' + my.rank + ' / 34</b> ' + arrow(rankDelta) + '</div>' +
        '<div style="border:1px solid #e6dcc8;border-radius:8px;padding:7px 12px;background:#fdf8f0">' +
          '<div class="sm dim" style="font-size:11px">本省 GDP / 财政收入</div><b style="font-size:15px;color:#8b2020">' + Math.round(my.gdp).toLocaleString() + ' 亿 / ' + Math.round(my.rev).toLocaleString() + ' 亿</b></div>' +
        '<div style="border:1px solid #e6dcc8;border-radius:8px;padding:7px 12px;background:#fdf8f0">' +
          '<div class="sm dim" style="font-size:11px">群众满意度 / 人均收入</div><b style="font-size:15px;color:#8b2020">' + Math.round(my.mood) + ' / ' + Math.round(my.income).toLocaleString() + ' 元</b></div>' +
      '</div>' +

      '<p class="sm" style="margin:0 0 10px;color:#5c5268">你的辖区政绩对本省的贡献：GDP <b>' + pct(contrib.gdp) + '</b> · 财政 <b>' + pct(contrib.rev) +
        '</b> · 满意度 <b>' + (contrib.mood >= 0 ? '+' : '') + (Math.abs(contrib.mood) < 0.05 ? '0.0' : contrib.mood.toFixed(1)) + ' 点</b>' +
        '（职级越高影响越大；指标涨本省就涨，躺平会被别省赶超）</p>' +

      '<div style="display:flex;gap:4px;align-items:center;padding:5px 6px;font-size:11px;color:#8a8a94;border-bottom:1px solid #e6dcc8">' +
        '<span style="width:22px;text-align:right">排名</span><span style="width:20px;text-align:center">变化</span>' +
        '<span style="flex:1">省份</span><span style="width:50px;text-align:right">综合分</span>' +
        '<span style="width:60px;text-align:right">GDP</span><span style="width:54px;text-align:right">财政</span>' +
        '<span style="width:34px;text-align:right">满意度</span></div>' +
      '<div id="provRankList" style="max-height:60vh;overflow:auto">' + now.map(row).join('') + '</div>' +

      '<p class="sm dim" style="margin-top:10px;font-size:11px">' +
        '口径：2023 年统计公报为基数（GDP、一般公共预算收入、常住人口、人均可支配收入），随任职月份推演；' +
        '综合分 = GDP总量25% + 人均GDP20% + 财政15% + 居民收入15% + 群众满意15% + 营商治安10%。' +
        '港澳台统计口径不同，数值为折算人民币约数（标「约」），仅作模拟排行。箭头为较开局名次变化。</p>' +
    '</div>';
  };
  window.renderCityData = window.renderProvinceData;


  window.bindCountyData = function () {};
})();

;
/* ============================================================
   仕途 · 开除权限三道判定
   ① 职级压制：你的级别必须大于目标
   ② 管辖权限：目标必须是你的"下管一级"（本级管 / 市管 / 省管）
   ③ 身份限制：人大选举产生的干部，必须先过人大常委会罢免案
   ============================================================ */
(function () {
  'use strict';
  const PERM = {};
  window.PERM = PERM;

  let g_ = null;   /* 当前游戏 */

  /* 职级 → 数字（越大越高） */
  const LV = {
    '科员': 0, '副科级': 1, '正科级': 2, '副处级': 3, '正处级': 4,
    '副厅级': 5, '正厅级': 6, '副部级': 7, '正部级': 8, '省委书记': 8,
    /* 别名 */
    '一级科员': 0, '二级科员': 0, '三级科员': 0, '四级科员': 0,
    '副科长': 1, '科长': 2, '副局长': 3, '局长': 4,
    '副市长': 5, '市长': 6, '副省长': 7, '省长': 8,
  };

  /* 从职务名推断职级 */
  PERM.levelOf = function (person) {
    if (!person) return 0;
    if (typeof person.levelNum === 'number') return person.levelNum;
    const _pos = (window.G && window.G.player && window.G.player.position) || {};
    if (_pos.county && String(person.title || '').indexOf(_pos.county) === 0)
      return /常委|纪委书记|组织部部长|宣传部部长|统战部部长|政法委书记|常务副|副市长|副县长|副区长/.test(person.title) ? 3 : 4;
    /* 先看职级字符串 */
    const lvName = person.level || '';
    if (LV[lvName] != null) return LV[lvName];
    /* 再看职务名 */
    const t0 = person.title || '';
    /* 最后看 lv 数字（游戏内 0-9） */
    if (person.lv != null && typeof person.lv === 'number') return Math.min(8, person.lv);
    const t = t0;
    if (/省委书记|省委副书记|省长|省政协主席|省人大.*主任/.test(t)) return 8;
    if (/副省长|省委常委|省高院|省检察/.test(t)) return 7;
    if (/市委书记|市长|市人大.*主任|市政协主席|省厅厅长/.test(t)) return 6;
    if (/市委常委|副市长|市局.*副局长/.test(t)) return 5;
    if (/区委书记|县委书记|区长|县长|市局局长|市政府秘书长/.test(t)) return 4;
    if (/区委常委|县委常委|副县长|副区长|市局副局长/.test(t)) return 3;
    if (/科长|乡镇长|街道办主任|县局局长/.test(t)) return 2;
    if (/副科长|副乡镇长|副局长/.test(t)) return 1;
    return 0;
  };

  /* 管理归属：谁的人谁管 */
  PERM.ownerOf = function (person) {
    if (!person) return '本级管';
    const t = person.title || '';
    const lv = PERM.levelOf(person);
    /* 1. 人大选举产生（优先级最高） */
    if (PERM.elected(person)) return '人大选举';
    /* 2. 市管干部：区长/县长/市局局长等核心正职（但不含副职） */
    if (/^(区长|县长|市长|市局局长|市政府秘书长)$/.test(t) || /市局.*局长/.test(t) && !/副/.test(t)) return '市管';
    /* 3. 省管干部：厅局级及以上 */
    if (lv >= 5) return '省管';
    /* FIX3G 段5.3 管理归属按建制推导，不写死本区管 */
    if (/县/.test(t)) return '本县管';
    if (/区/.test(t)) return '本区管';
    if (/市/.test(t)) return '本市管';
    if (/州/.test(t)) return '本州管';
    if (/乡镇|街道/.test(t)) return '本乡镇街道管';
    return '本级管';
  };

  /* 是否由人大选举产生 */
  /* 是否由人大选举产生：区长/县长/副区长/副县长/乡镇长 */
  PERM.elected = function (person) {
    const t = (person && person.title) || '';
    if (/副区长.*党组/.test(t)) return false;
    return /(区长|县长|副区长|副县长|乡镇长|乡长|镇长)$/.test(t) || /^(区长|县长|副区长|副县长|乡镇长)/.test(t);
  };

  /* ---------------- 三道判定 ---------------- */
  /* 返回 { pass, stage, msg, hint } */
  PERM.check = function (g, target, action) {
    const act = action || 'fire';
    const me = g.player;
    const myLv = me.level || 0;
    const lvTarget = PERM.levelOf(target);

    /* ---- 第一道：职级压制（最先判） ---- */
    const hasLv = (target.level != null && target.level !== '') || (target.lv != null);
    if (hasLv && lvTarget >= myLv) {
      return {
        pass: false, stage: 1,
        msg: '权限不足，无权直接处理该干部',
        hint: '第一道判定【职级压制】：你是' + (window.RANK ? RANK.byIndex(myLv).name : myLv) +
              '，目标' + (target.level || '同级') + '。你的级别必须严格大于目标。',
      };
    }

    /* ---- 第二道：管辖权限 ---- */
    const owner = PERM.ownerOf(target);
    if (owner === '市管') {
      return {
        pass: false, stage: 2,
        msg: '这是市管干部，你只能提交处分建议',
        hint: '第二道判定【管辖权限】：该干部是市管干部（如区长、市局局长），' +
              '即使你是区委书记，也只能向上级（市委）提交"处分建议"，不能直接免职。',
        action: 'suggest',   /* 可提交建议 */
      };
    }
    if (owner === '省管') {
      return {
        pass: false, stage: 2,
        msg: '这是省管干部，不在你的管辖范围',
        hint: '第二道判定【管辖权限】：厅局级及以上属于省管干部，需由省委组织部按程序办理。',
        action: 'suggest',
      };
    }

    /* ---- 第三道：人大罢免 ---- */
    if (PERM.elected(target)) {
      const rec = PERM.recallRecord(g, target.name);
      if (!rec || !rec.passed) {
        return {
          pass: false, stage: 3,
          msg: '人大选举产生的干部，须先过罢免案',
          hint: '第三道判定【身份特殊限制】：' + target.title + '由' +
                (window.ADM ? ADM.char((g.player.position || {}).county || '') : '区') +
                '人民代表大会选举产生，不能直接免职。\n' +
                '必须先在"会议系统"中向人大常委会提交罢免案，通过后才能开除公职。',
          action: 'recall',
        };
      }
    }

    return { pass: true, msg: '三道判定通过，可以免职' };
  };

  /* ---------------- 人大罢免案 ---------------- */
  /* 记录：g.__recalls = { '姓名': { since, votes, passed, at } } */
  PERM.recalls = function (g) {
    if (!g.__recalls) g.__recalls = {};
    return g.__recalls;
  };
  PERM.recallRecord = function (g, name) {
    const R = PERM.recalls(g);
    return R[name] || null;
  };

  /* 提交罢免案 */
  PERM.submitRecall = function (g, person) {
    const p = g.player;
    const R = PERM.recalls(g);
    if (R[person.name] && !R[person.name].passed) {
      return { ok: false, msg: '该罢免案已在人大常委会审议中' };
    }
    if ((p.ap || 0) < 2) return { ok: false, msg: '行动点不够（需 2 点）' };
    p.ap -= 2;
    R[person.name] = {
      since: { y: g.year, m: g.month },
      votes: 0, total: 11, passed: false, months: 0,
      reason: '涉嫌严重违纪违法',
    };
    if (g.news) g.news.unshift({
      t: '你向' + (window.ADM ? ADM.npc((p.position || {}).county || '') : '区人大') + '常委会提交对' + person.name + '（' + person.title + '）的罢免案',
      date: (g.year || '') + '/' + (g.month || ''),
      eff: '等待常委会表决', effColor: '#8a6a33', kind: 'info',
    });
    return { ok: true, msg: '罢免案已提交人大常委会，下个月表决' };
  };

  /* ---------------- 处分建议（待上会队列） ---------------- */
  PERM.suggestions = function (g) {
    if (!g.__suggestions) g.__suggestions = [];
    return g.__suggestions;
  };

  PERM.suggest = function (g, person) {
    const p = g.player;
    if ((p.ap || 0) < 1) return { ok: false, msg: '行动点不够' };
    const Q = PERM.suggestions(g);
    if (Q.some(function (x) { return x.name === person.name; })) {
      return { ok: false, msg: '该干部的处分建议已在上级审议中' };
    }
    p.ap -= 1;
    const owner = PERM.ownerOf(person);
    const to = owner === '市管' ? '市委组织部' : '省委组织部';
    Q.push({
      name: person.name, title: person.title, lv: person.level || '',
      rel: person.rel, owner: owner, to: to,
      submitted: (g.year || 2024) + '/' + (g.month || 1), months: 0,
    });
    if (g.news) g.news.unshift({
      t: '你向' + to + '提交对' + person.name + '（' + person.title + '）的处分建议',
      date: (g.year || '') + '/' + (g.month || ''),
      eff: '已列上会 · 下月研究', effColor: '#8a6a33', kind: 'info',
    });
    return { ok: true, msg: '建议已提交，' + to + '将在下月会上研究' };
  };

  /* 每月推进：罢免案表决 + 处分建议上会 */
  PERM.tickMonth = function (g) {
    const news = [];

    /* ---- 1. 罢免案表决 ---- */
    const R = PERM.recalls(g);
    Object.keys(R).forEach(name => {
      const r = R[name];
      if (r.passed) return;
      r.months = (r.months || 0) + 1;
      if (r.months >= 1) {
        const need = Math.ceil(r.total / 2);
        const yes = need + Math.floor(Math.random() * 3);
        r.votes = Math.min(r.total, yes);
        r.passed = r.votes >= need;
        r.at = g.year + '/' + g.month;
        if (r.passed) {
          news.push({ t: '人大常委会表决通过：罢免' + name + '的职务（' + r.votes + '/' + r.total + ' 票赞成）',
            date: r.at, eff: '可以开除公职了', effColor: '#3f7d5c', kind: 'info' });
        } else {
          news.push({ t: '人大常委会未通过罢免' + name + '的议案（' + r.votes + '/' + r.total + ' 票赞成）',
            date: r.at, eff: '罢免失败 · 可重新提交', effColor: '#a5463e', kind: 'bad' });
          delete R[name];
        }
      }
    });

    /* ---- 2. 处分建议上会（一次会议议一件） ---- */
    const Q = PERM.suggestions(g);
    if (Q.length) {
      const it = Q.shift();
      const rs = window.PL && PL.roster(g);
      const person = rs ? rs.list.find(x => x.name === it.name) : null;
      const roll = Math.random();
      if (roll < 0.30) {
        news.push({ t: it.to + '召开务虚会，研究对' + it.name + '（' + it.title + '）的处分建议',
          date: g.year + '/' + g.month, eff: '未通过 · 建议不予采纳', effColor: '#8a8a94', kind: 'info' });
      } else if (roll < 0.70) {
        if (person) {
          const oldT = person.title, oldLv = person.lv;
          person.lv = Math.max(0, (person.lv || 1) - 1);
          const pool = (window.JOBPOOL && JOBPOOL.titlesFor) ? JOBPOOL.titlesFor(person.lv, (g.player.position || {}).county || '') : [];
          person.title = pool.length ? pool[Math.floor(Math.random() * pool.length)] : oldT;
          if (window.AP) AP.push(g, '降', it.name, oldT, person.title);
          news.push({ t: it.to + '研究决定：' + it.name + '因' + oldT + '问题被降职',
            date: g.year + '/' + g.month, eff: oldT + ' → ' + person.title + '（降一级）', effColor: '#a5463e', kind: 'bad' });
          if (window.PERSON && oldT !== person.title) PERSON.vacate(g, oldT, { name: it.name, level: it.lv });
        } else {
          news.push({ t: it.to + '研究决定：' + it.name + '被降职', date: g.year + '/' + g.month,
            eff: '降一级', effColor: '#a5463e', kind: 'bad' });
        }
      } else {
        if (person && rs) {
          const idx = rs.list.indexOf(person);
          if (idx >= 0) rs.list.splice(idx, 1);
          g.player.enemies = g.player.enemies || [];
          g.player.enemies.push({ name: person.name, at: g.year + '/' + g.month, reason: '被处分建议免职' });
        }
        if (window.PERSON) PERSON.vacate(g, it.title, { name: it.name, level: it.lv });
        if (window.AP) AP.push(g, '免', it.name, it.title, '免职');
        news.push({ t: it.to + '研究决定：免去' + it.name + '的' + it.title + '职务',
          date: g.year + '/' + g.month, eff: '免职 · 岗位空缺', effColor: '#8b2020', kind: 'bad' });
      }
    }

    if (news.length && g.news) news.forEach(n => g.news.unshift(n));
    return news;
  };

  /* ---------------- 渲染：权限说明 ---------------- */
  window.renderPermNotice = function (g, person) {
    const res = PERM.check(g, person);
    if (res.pass) {
      return '<div style="background:#f0f8f2;border:1px solid #c8e0cf;border-radius:7px;padding:7px 10px;font-size:11px;color:#3f7d5c;margin:6px 0">' +
        '✓ 三道判定已通过，可以免职</div>';
    }
    const stageNames = ['', '职级压制', '管辖权限', '身份限制'];
    const col = res.stage === 1 ? '#a5463e' : res.stage === 2 ? '#8a6a33' : '#6b477f';
    return '<div style="background:#fdf6f4;border:1px solid #e8cfc9;border-radius:7px;padding:8px 10px;margin:6px 0">' +
      '<div style="font-size:11px;font-weight:400;color:' + col + '">第' + ['','一','二','三'][res.stage] + '道判定【' +
        stageNames[res.stage] + '】未通过</div>' +
      '<div style="font-size:11px;color:#5c5268;margin-top:4px;white-space:pre-wrap;line-height:1.6">' + res.hint + '</div>' +
      '</div>';
  };
})();

;
/* ============================================================
   仕途 · 纪律审查
   列出所有风险行为（时间 / 类别 / 事项 / 风险值）
   ============================================================ */
(function () {
  'use strict';
  const DIS = {};
  window.renderDiscipline = function (g) {
    const p = g.player;
    const log = (p.riskLog || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const clean = Math.round(p.attrs ? p.attrs.clean : 0);
    const total = window.RISK ? RISK.get(g) : 0;
    const base = Math.max(0, Math.round(55 - clean));

    /* 风险等级 */
    const lvl = total >= 80 ? { n: '极危险', c: '#8b2020', d: '随时可能被双开' }
             : total >= 70 ? { n: '高危', c: '#a5463e', d: '会被约谈、进入审查' }
             : total > 60 ? { n: '警戒', c: '#b8801e', d: '纪检部门已掌握线索' }
             : total > 40 ? { n: '偏高', c: '#8a6a33', d: '注意言行' }
             : { n: '安全', c: '#3f7d5c', d: '暂时没人动你' };

    /* 类别中文 + 颜色 */
    const KIND = {
      gift: ['收受礼品', '#a5463e'], house: ['违规置产', '#a5463e'],
      nepotism: ['任人唯亲', '#8a6a33'], fire: ['违规用人', '#b8801e'],
      promoteOwn: ['提拔亲信', '#8a6a33'], drink: ['违规吃喝', '#7a7186'],
      travel: ['公款旅游', '#7a7186'], car: ['公车私用', '#7a7186'],
      bribe: ['权钱交易', '#8b2020'], land: ['土地违规', '#a5463e'],
      project: ['工程插手', '#a5463e'], casino: ['涉赌', '#8b2020'],
      other: ['其他', '#7a7186'],
    };
    const kindOf = k => KIND[k] || [k || '其他', '#7a7186'];

    /* 按类别汇总 */
    const byKind = {};
    log.forEach(x => {
      const k = x.kind || 'other';
      byKind[k] = byKind[k] || { n: 0, v: 0 };
      byKind[k].n++;
      byKind[k].v += x.v || 0;
    });
    const kindRows = Object.keys(byKind).sort((a, b) => byKind[b].v - byKind[a].v);

    let h = '<div class="card">' +
      '<div class="ch"><span class="ic">纪</span><h3>纪律审查</h3>' +
        '<span class="tail">' + (g.year || '') + '年' + (g.month || '') + '月 · 廉洁 ' + clean + '</span></div>';

    /* 总览 */
    h += '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px">' +
      '<div style="flex:1;min-width:110px;border:1px solid ' + lvl.c + '44;border-radius:9px;padding:9px 12px;background:' + lvl.c + '0d">' +
        '<div class="sm dim" style="font-size:11px">当前风险</div>' +
        '<div style="font-size:20px;font-weight:400;color:' + lvl.c + '">' + total + '</div>' +
        '<div style="font-size:11px;color:' + lvl.c + '">' + lvl.n + ' · ' + lvl.d + '</div></div>' +
      '<div style="flex:1;min-width:100px;border:1px solid #e6dcc8;border-radius:9px;padding:9px 12px;background:#fffdf8">' +
        '<div class="sm dim" style="font-size:11px">廉洁</div>' +
        '<div style="font-size:20px;font-weight:400;color:' + (clean >= 70 ? '#3f7d5c' : clean >= 40 ? '#8a6a33' : '#a5463e') + '">' + clean + '</div>' +
        '<div style="font-size:11px;color:#a89878">基础风险 ' + base + '</div></div>' +
      '<div style="flex:1;min-width:100px;border:1px solid #e6dcc8;border-radius:9px;padding:9px 12px;background:#fffdf8">' +
        '<div class="sm dim" style="font-size:11px">风险事项</div>' +
        '<div style="font-size:20px;font-weight:400;color:#5b3b6f">' + log.length + '</div>' +
        '<div style="font-size:11px;color:#a89878">共 ' + kindRows.length + ' 类</div></div>' +
      '</div>';

    /* 处置线 */
    h += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;font-size:11px">' +
      [['> 60', '进入审查', '#b8801e'], ['≥ 70', '被约谈', '#a5463e'], ['≥ 80', '双开+移交司法', '#8b2020']]
        .map(x => '<span style="border:1px solid ' + x[2] + '55;border-radius:6px;padding:3px 9px;background:' + x[2] + '0d;color:' + x[2] + '">' +
          '<b>' + x[0] + '</b> ' + x[1] + '</span>').join('') + '</div>';

    /* 按类别汇总 */
    if (kindRows.length) {
      h += '<div class="sm dim" style="margin-bottom:5px;font-size:11px">按类别</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">' +
        kindRows.map(k => {
          const kn = kindOf(k);
          return '<span style="border:1px solid ' + kn[1] + '55;border-radius:6px;padding:3px 9px;font-size:11px;background:' + kn[1] + '0d;color:' + kn[1] + '">' +
            kn[0] + ' <b>' + byKind[k].n + '</b> 次 · +' + byKind[k].v + '</span>';
        }).join('') + '</div>';
    }

    /* 待上会的处分建议 */
    const Q = (window.PERM && PERM.suggestions) ? PERM.suggestions(g) : [];
    if (Q.length) {
      h += '<div class="sm dim" style="margin-bottom:5px;font-size:11px">已提交、等待上会（' + Q.length + ' 件）</div>' +
        Q.map(x => '<div style="display:flex;align-items:center;gap:7px;padding:5px 9px;font-size:12.5px;' +
          'border:1px solid #e0d2a8;border-radius:6px;background:#fffdf5;margin-bottom:4px">' +
          '<span style="font-size:11px;background:#fdf4e4;color:#8a6a33;border-radius:3px;padding:1px 5px">待审</span>' +
          '<b>' + x.name + '</b>' +
          '<span class="sm dim" style="font-size:11px">' + x.title + '</span>' +
          '<span style="margin-left:auto;font-size:11px;color:#8a6a33">' + x.to + ' · ' + x.submitted + ' 提交</span>' +
          '</div>').join('') +
        '<div class="sm dim" style="font-size:11px;margin-bottom:10px">每推进一月，上级会开一次会研究一件。结果见「最新动态」。</div>';
    }

    /* 明细台账 */
    h += '<div class="sm dim" style="margin-bottom:5px;font-size:11px">风险行为台账（时间倒序）</div>';
    if (!log.length) {
      h += '<div style="padding:14px;text-align:center;color:#a89878;font-size:12.5px;border:1px dashed #e6dcc8;border-radius:8px">' +
        '暂时没什么把柄在别人手上。</div>';
    } else {
      h += '<div style="display:flex;padding:5px 9px;font-size:11px;color:#8a8a94;border-bottom:1px solid #e6dcc8">' +
        '<span style="width:60px">时间</span><span style="width:66px">类别</span>' +
        '<span style="flex:1">事项</span><span style="width:44px;text-align:right">风险</span></div>' +
        '<div style="max-height:48vh;overflow:auto">' + log.map((x, i) => {
          const kn = kindOf(x.kind);
          const v = x.v || 0;
          return '<div style="display:flex;align-items:center;padding:5px 9px;font-size:12.5px;' +
            'border-bottom:1px dotted rgba(91,59,111,.1);' + (i % 2 ? 'background:#fdfbf7;' : '') + '">' +
            '<span style="width:60px;color:#8a8a94;font-size:11px">' + (x.date || '—') + '</span>' +
            '<span style="width:66px"><span style="font-size:11px;border-radius:3px;padding:1px 5px;' +
              'background:' + kn[1] + '18;color:' + kn[1] + '">' + kn[0] + '</span></span>' +
            '<span style="flex:1;color:#3a3548">' + (x.note || '（未记录事项）') + '</span>' +
            '<span style="width:44px;text-align:right;font-weight:400;color:' + (v >= 20 ? '#8b2020' : v >= 10 ? '#a5463e' : '#8a6a33') + '">+' + v + '</span>' +
            '</div>';
        }).join('') + '</div>';
    }

    /* ---- 降低风险 ---- */
    const ap = p.ap || 0;
    const nw = p.netWorth || 0;
    const ops = [];

    /* 1. 主动向组织说明并整改清退（花钱打点不是选项） */
    const topItem = log.slice().sort(function (a, b) { return (b.v || 0) - (a.v || 0); })[0];
    const absNowR = (window.G ? G.year * 12 + G.month : 0);
    const rectifyCool = p.lastRectifyAbs && absNowR - p.lastRectifyAbs < 3;
    ops.push({
      k: 'rectify', n: '主动说明整改',
      d: topItem ? '向组织交代问题、清退违纪所得，最大一条风险从轻减半（不清零）：' + (topItem.note || '') + '（+' + (topItem.v || 0) + '）' : '目前没有风险记录',
      ok: !!topItem && ap >= 2 && !rectifyCool, cost: '2 行动点',
      tip: !topItem ? '无记录' : rectifyCool ? '本季度已说明' : ap < 2 ? '行动点不够' : '',
      color: '#2b6cb0',
    });

    /* 2. 专项整治：花行动点，降一条风险 */
    ops.push({
      k: 'campaign', n: '专项整治',
      d: '花 2 行动点，开展专项整治：自查自纠、清退违纪资金，最大一条风险减半（不清零）',
      ok: ap >= 2, cost: '2 行动点',
      tip: ap < 2 ? '行动点不够' : '', color: '#b8801e',
    });

    /* 3. 提高廉洁：花行动点，廉洁 +8 */
    ops.push({
      k: 'clean', n: '提高廉洁',
      d: '花 3 行动点，集中学习、廉政家访，廉洁 +8（廉洁越高，基础风险越低）',
      ok: ap >= 3 && clean < 100, cost: '3 行动点',
      tip: ap < 3 ? '行动点不够' : clean >= 100 ? '已满分' : '', color: '#3f7d5c',
    });

    /* 4. 主动说明：风险 40-60 时可用 */
    ops.push({
      k: 'report', n: '主动向组织说明',
      d: '花 4 行动点，主动向纪检部门全面说明问题并整改，最大一条风险减半、廉洁 +2（不清零，处分该有还有）',
      ok: ap >= 4 && total > 0, cost: '4 行动点',
      tip: ap < 4 ? '行动点不够' : total <= 0 ? '无风险记录' : '',
      color: '#2b6cb0',
    });

    /* 5. 时间消磨：等满 6 个月 */
    const monthsToFade = 6;
    ops.push({
      k: 'fade', n: '时间消磨',
      d: '每过 6 个月，最早的一条风险记录自动淡出（不花钱、不花行动点）',
      ok: false, cost: '被动',
      tip: '推进 ' + monthsToFade + ' 个月', color: '#7a7186',
    });

    h += '<div class="sm dim" style="margin:12px 0 5px;font-size:11px">降低风险</div>';
    h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:7px">' +
      ops.map(function (o) {
        const dis = !o.ok;
        return '<div style="border:1px solid ' + (dis ? '#e8e0d8' : o.color + '44') + ';border-radius:8px;padding:8px 10px;' +
          'background:' + (dis ? '#fdfcfa' : o.color + '08') + '">' +
          '<div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">' +
            '<b style="font-size:12.5px;color:' + (dis ? '#a89878' : o.color) + '">' + o.n + '</b>' +
            '<span style="margin-left:auto;font-size:11px;color:#a89878">' + o.cost + '</span>' +
          '</div>' +
          '<div style="font-size:11px;color:#8a8a94;line-height:1.5;margin-bottom:5px">' + o.d + '</div>' +
          (o.k === 'fade' ? '' :
            '<button data-riskop="' + o.k + '"' + (dis ? ' disabled' : '') + ' style="width:100%;padding:4px;border-radius:5px;' +
            'font-size:11px;cursor:' + (dis ? 'not-allowed' : 'pointer') + ';' +
            'background:' + (dis ? '#f4f1ec' : '#fff') + ';border:1px solid ' + (dis ? '#e8e0d8' : o.color + '66') + ';' +
            'color:' + (dis ? '#c0b8ac' : o.color) + '">' + (dis ? (o.tip || '不可用') : '执行') + '</button>') +
          '</div>';
      }).join('') + '</div>';

    /* 底注 */
    h += '<div class="sm dim" style="margin-top:10px;padding-top:8px;border-top:1px dashed #e6dcc8;font-size:11px;line-height:1.7">' +
      '风险 = 廉洁基础风险 ' + base + ' + 各事项累计。' +
      '花钱打点消风险不是选项：主动说明整改、专项整治只能让最大一条从轻减半，不清零；每过 6 个月最早的一条会淡出。</div>';

    /* 绑定降风险按钮 */
    setTimeout(function () {
      document.querySelectorAll('[data-riskop]').forEach(function (b) {
        b.onclick = function () {
          const k = b.getAttribute('data-riskop');
          const g2 = window.G;
          const pp = g2.player;
          const log2 = pp.riskLog || [];
          let msg = '', ok = false;

          if (k === 'rectify' || k === 'report') {
            const needAp = k === 'report' ? 4 : 2;
            if ((pp.ap || 0) < needAp) { msg = '行动点不够'; }
            else {
              pp.ap -= needAp;
              pp.lastRectifyAbs = g2.year * 12 + g2.month;
              const refund = Math.min(5, Math.max(0, pp.netWorth || 0));
              if (refund > 0) pp.netWorth = Math.round((pp.netWorth - refund) * 10) / 10;
              let top = null;
              (pp.riskLog || []).forEach(function (x) { if (!top || x.v > top.v) top = x; });
              if (top) top.v = Math.ceil(top.v / 2);
              if (pp.attrs && typeof pp.attrs.clean === 'number')
                pp.attrs.clean = Math.min(100, pp.attrs.clean + 2);
              msg = '主动向组织说明并整改清退' + (refund ? ' ' + refund + ' 万' : '') +
                '：最大一条风险从轻减半（不清零），廉洁+2';
              ok = true;
            }
          } else if (k === 'campaign') {
            if (pp.ap < 2) msg = '行动点不够';
            else {
              pp.ap -= 2;
              let top = null;
              (pp.riskLog || []).forEach(function (x) { if (!top || x.v > top.v) top = x; });
              if (top) top.v = Math.ceil(top.v / 2);
              msg = '专项整治完成：自查自纠、清退违纪资金，最大一条风险减半（不清零）';
              ok = true;
            }
          } else if (k === 'clean') {
            if (pp.ap < 3) msg = '行动点不够';
            else {
              pp.ap -= 3;
              pp.attrs.clean = Math.min(100, (pp.attrs.clean || 0) + 8);
              msg = '集中学习 + 廉政家访，廉洁 +8（现 ' + Math.round(pp.attrs.clean) + '）';
              ok = true;
            }
          }
          if (ok) {
            if (window.__save) window.__save();
            if (window.__render) window.__render();
          }
        };
      });
    }, 60);

    return h + '</div>';
  };
})();

;
/* ============================================================
   仕途 · 任免通知 + 背景分组
   任免通知：记录全省人事变动（含自己）
   背景分组：按背景分组聚合人物，显示每个背景分组的人数和骨干
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- 任免通知 ---------------- */
  /* 数据结构：g.__appoints = [{ no, date, action, name, from, to, kind }] */
  const AP = {};
  window.AP = AP;

  AP.list = function (g) {
    if (!g.__appoints) g.__appoints = [];
    return g.__appoints;
  };

  /* 记一条任免 */
  AP.push = function (g, act, name, from, to, kind) {
    const L = AP.list(g);
    const c = window.ADM ? ADM.char((g.player.position || {}).county || '') : '区';
    const seq = L.length + 1;
    L.unshift({
      no: c + '组干〔' + (g.year || 2024) + '〕' + seq + '号',
      date: (g.year || '') + '/' + (g.month || ''),
      act: act,          /* 任 / 免 / 调 / 降 */
      name: name,
      from: from || '',
      to: to || '',
      kind: kind || 'info',
    });
  };

  /* 渲染任免通知 */
  window.renderAppoint = function (g) { if(!(window.__PAGE==='org'||window.__PAGE==='appoint'))return '';
    const L = AP.list(g);
    const pos = g.player.position || {};
    const prov = pos.province || '';

    const ACT = {
      '任': { n: '任命', c: '#3f7d5c' },
      '免': { n: '免职', c: '#a5463e' },
      '调': { n: '调任', c: '#2b6cb0' },
      '降': { n: '降职', c: '#8b2020' },
      '升': { n: '提拔', c: '#3f7d5c' },
    };

    let h = '<div class="card">' +
      '<div class="ch"><span class="ic">免</span><h3>任免通知</h3>' +
        '<span class="tail">' + prov + ' · 共 ' + L.length + ' 条</span></div>';

    if (!L.length) {
      h += '<div style="padding:20px;text-align:center;color:#a89878;font-size:12.5px;border:1px dashed #e6dcc8;border-radius:8px">' +
        '本省暂无人事变动。<br><span style="font-size:11px">你或你管辖的干部被提拔、平调、免职时，这里会留档。</span></div>';
    } else {
      h += '<div style="max-height:66vh;overflow:auto">' + L.map(function (x, i) {
        const a = ACT[x.act] || ACT['任'];
        return '<div style="display:flex;gap:9px;padding:8px 6px;border-bottom:1px dotted rgba(91,59,111,.12);' +
          (i === 0 ? 'background:#fdfbf7;' : '') + '">' +
          '<div style="flex:none;width:118px">' +
            '<div style="font-size:11px;color:#8a8a94;font-family:monospace">' + x.no + '</div>' +
            '<div style="font-size:11px;color:#b0a288;margin-top:2px">' + x.date + '</div>' +
          '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<div style="display:flex;align-items:center;gap:6px;margin-bottom:2px">' +
              '<span style="font-size:11px;border-radius:3px;padding:1px 6px;background:' + a.c + '18;color:' + a.c + '">' + a.n + '</span>' +
              '<b data-appname="' + encodeURIComponent(x.name) + '" data-apptitle="' + encodeURIComponent(x.to || '') + '" ' +
              'style="font-size:12.5px;color:#5b3b6f;cursor:pointer;border-bottom:1px dashed #c9b8d4">' + x.name + '</b>' +
            '</div>' +
            '<div style="font-size:11px;color:#5c5268">' +
              (x.from ? '<span style="color:#a89878">' + x.from + '</span> → ' : '') +
              '<b style="color:#5b3b6f">' + x.to + '</b></div>' +
          '</div></div>';
      }).join('') + '</div>';
    }

    h += '<div class="sm dim" style="margin-top:10px;padding-top:8px;border-top:1px dashed #e6dcc8;font-size:11px">' +
      '包括你本人、你提拔/平调/免职的干部，以及上级处分决定。' +
      '（省管干部任免由省委组织部办理，此处记录本地口径）</div>';
    return h + '</div>';
  };

  /* 点人看档案 */
  AP.bind = function (g) {
    document.querySelectorAll('[data-appname]').forEach(function (el) {
      el.onclick = function () {
        const name = decodeURIComponent(el.getAttribute('data-appname') || '');
        const title = decodeURIComponent(el.getAttribute('data-apptitle') || '');
        if (!name || !window.openPersonCard) return;
        const PL = window.PL;
        let person = PL ? PL.roster(g).list.find(function (x) { return x.name === name; }) : null;
        if (!person) {
          /* 不在名单 → 造一份（只读展示） */
          const lvNum = function (t) {
            const s = String(t || '');
            if (/省委书记|自治区党委书记/.test(s)) return 8;
            if (/省委副书记|省长|省政协主席|省人大常委会主任/.test(s)) return 7;
            if (/副省长|省委常委/.test(s)) return 7;
            if (/市委书记|市长|县长|区长/.test(s)) return 6;
            if (/市委常委|副市长/.test(s)) return 5;
            if (/区委常委|副县长|副区长/.test(s)) return 3;
            if (/科长|乡镇长/.test(s)) return 2;
            return 1;
          };
          person = { id: -1, name: name, lv: lvNum(title), title: title, dept: '', rel: 'down', favor: 50, sex: '男' };
        }
        const pos = g.player.position || {};
        /* 上级 / 下属 */
        const rs = PL ? PL.roster(g).list : [];
        const ups = rs.filter(function (x) { return x.lv > person.lv; }).sort(function (x, y) { return x.lv - y.lv; });
        const subs = rs.filter(function (x) { return x.lv === person.lv - 1; }).slice(0, 10);
        const actHtml = window.renderActionBar ? window.renderActionBar(g, person) : '';
        window.openPersonCard(person, {
          area: pos.county || '', province: pos.province || '', city: pos.city || '',
          superior: ups[0] ? { name: ups[0].name, title: ups[0].title } : null,
          subordinates: subs.map(function (s) { return { name: s.name, title: s.title }; }),
          moves: [],
          actions: actHtml,
        });
      };
    });
  };

  /* ---------------- 背景分组 ---------------- */
  const FX = {};
  window.FX = FX;

  /* 背景分组定义 */
  FX.DEFS = [
    { k: '高校科研背景',   c: '#2b6cb0', d: '高校和科研出身，看重专业与规划', note: '重专业' },
    { k: '组织人事经历', c: '#6b477f', d: '在组织部门逐级做上来的，讲程序和条条', note: '讲程序' },
    { k: '本地成长经历',   c: '#8a6a33', d: '本地成长起来的干部，人脉深、情况熟', note: '懂本地' },
    { k: '改革试点经历',   c: '#3f7d5c', d: '主张先行先试，办事快、敢担风险', note: '敢干事' },
    { k: '军转经历', c: '#8a4038', d: '军旅出身转业到地方，执行力强', note: '执行力强' },
    { k: '工程技术背景', c: '#4a5f8a', d: '财经、城建、工科背景，擅长算账', note: '会算账' },
    { k: '综合经历',   c: '#7a7186', d: '不结盟、不站队，靠实绩说话', note: '独立' },
  ];
  FX.defOf = function (k) {
    return FX.DEFS.find(function (x) { return x.k === k; }) || FX.DEFS[FX.DEFS.length - 1];
  };

  /* 从组织架构 + 人物关系聚合 */
  FX.groups = function (g) {
    const map = {};
    FX.DEFS.forEach(function (d) { map[d.k] = { def: d, members: [], mine: [] }; });

    /* 1. 组织架构里的人 */
    const x = window.ORGX2 ? window.ORGX2.build(g) : null;
    if (x) {
      x.cols.forEach(function (c) {
        c.seats.forEach(function (s) {
          if (!s || !s.name) return;
          const k = s.faction && map[s.faction] ? s.faction : '综合经历';
          map[k].members.push({ name: s.name, title: s.title, col: c.title, isPlayer: s.isPlayer });
          if (s.isPlayer) map[k].mine.push({ name: s.name, title: s.title, self: true });
        });
      });
    }

    /* 2. 人物关系里的人 */
    const rs = window.PL ? PL.roster(g) : null;
    if (rs) {
      rs.list.forEach(function (p) {
        const k = p.faction && map[p.faction] ? p.faction : '综合经历';
        if (!map[k]) return;
        /* 去重 */
        if (map[k].members.some(function (m) { return m.name === p.name; })) return;
        map[k].members.push({ name: p.name, title: p.title, col: p.rel === 'up' ? '上级' : p.rel === 'down' ? '下属' : p.rel === 'family' ? '亲属' : '同级' });
      });
    }
    return map;
  };

  /* 你所在背景分组 */
  FX.myFaction = function (g) {
    const p = g.player;
    /* 从背景分组倾向推：与各背景分组平均好感最高的 */
    const x = window.ORGX2 ? window.ORGX2.build(g) : null;
    if (!x) return '综合经历';
    /* 找与自己关系最好的人所属背景分组 */
    const rs = window.PL ? PL.roster(g) : null;
    if (!rs || !rs.list.length) return '综合经历';
    const best = rs.list.slice().sort(function (a, b) { return (b.favor || 0) - (a.favor || 0); })[0];
    return best && best.faction ? best.faction : '综合经历';
  };

  window.renderFaction = function (g) {
    const map = FX.groups(g);
    const keys = Object.keys(map).filter(function (k) { return map[k].members.length; })
      .sort(function (a, b) { return map[b].members.length - map[a].members.length; });
    const myF = (g.player.faction || '').trim();

    let h = '<div class="card">' +
      '<div class="ch"><span class="ic">背</span><h3>干部背景与工作关系</h3>' +
        '<span class="tail">本省干部背景分布 · 按人数排</span></div>' +
      '<p class="sm dim" style="margin:0 0 10px">按专业背景与成长经历归类展示，不给干部公开贴背景标签；人物均为虚构。</p>';

    h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:9px;max-height:64vh;overflow:auto">' +
      keys.map(function (k) {
        const gg = map[k];
        const d = gg.def;
        const cnt = gg.members.length;
        const isMine = myF && myF === k;
        return '<div style="border:1px solid ' + d.c + '33;border-radius:10px;overflow:hidden;background:#fffdfb">' +
          '<div style="display:flex;align-items:center;gap:6px;padding:7px 10px;background:' + d.c + '12;border-bottom:1px solid ' + d.c + '33">' +
            '<span style="width:7px;height:7px;border-radius:50%;background:' + d.c + '"></span>' +
            '<b style="font-size:12.5px;color:' + d.c + '">' + k + '</b>' +
            '<span style="font-size:11px;color:' + d.c + 'aa">' + d.note + '</span>' +
            (isMine ? '<span style="font-size:11px;background:#fdf4e4;color:#8a6a33;border-radius:3px;padding:0 4px">你在</span>' : '') +
            '<span style="margin-left:auto;font-size:11px;color:#8a8a94">' + cnt + ' 人</span>' +
          '</div>' +
          '<div style="padding:6px 9px">' +
            '<div class="sm dim" style="font-size:11px;margin-bottom:5px">' + d.d + '</div>' +
            gg.members.slice(0, 6).map(function (m) {
              return '<div style="display:flex;align-items:center;gap:5px;padding:2px 0;font-size:11px">' +
                (window.AV ? AV.box(m.name, { size: 16, me: !!m.isPlayer }) : '') +
                '<span data-appname="' + encodeURIComponent(m.name) + '" data-apptitle="' + encodeURIComponent(m.title || '') + '" ' +
                'style="color:#3a3548;cursor:pointer;' + (m.isPlayer ? 'font-weight:400;' : '') + 'border-bottom:1px dashed #d8cbe2">' + m.name + '</span>' +
                '<span class="sm dim" style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (m.title || '') + '</span>' +
                (m.isPlayer ? '<span style="font-size:11px;background:#fdf4e4;color:#8a6a33;border-radius:3px;padding:0 3px">你</span>' : '') +
                '</div>';
            }).join('') +
            (cnt > 6 ? '<div class="sm dim" style="font-size:11px;margin-top:3px">…还有 ' + (cnt - 6) + ' 人</div>' : '') +
          '</div></div>';
      }).join('') + '</div>';

    /* 用人提示 */
    setTimeout(function () { if (AP.bind) AP.bind(g); }, 60);
    h += '<div class="sm dim" style="margin-top:10px;padding-top:8px;border-top:1px dashed #e6dcc8;font-size:11px;line-height:1.7">' +
      '<b style="color:#5b3b6f">工作关系</b>：熟悉的同事协作更顺畅，跨系统调动需要磨合；' +
      '免职位高者会得罪其原单位与熟悉的同事，关系反噬累积在“人情往来”里。</div>';

    return h + '</div>';
  };
})();

;
/* ============================================================
   仕途 · 云端模块（Supabase REST）
   功能：
     1. 激活码全局唯一（一台服务器记账，换设备也绕不过）
     2. 账号云端存储（换设备能登录）
     3. 存档云端同步（可选）
   未配置时自动降级为纯本地模式
   ============================================================ */
(function () {
  'use strict';

  const CLOUD = {};
  window.CLOUD = CLOUD;

  /* ---------------- 配置 ----------------
     填入后自动启用云端；留空则纯本地
     ---------------------------------------- */
  CLOUD.CONFIG = {
    url: '',
    anonKey: '',
  };

  CLOUD.enabled = function () {
    return !!(CLOUD.CONFIG.url && CLOUD.CONFIG.anonKey);
  };

  /* ---------------- 底层请求 ---------------- */
  function rest(path, opts) {
    const o = opts || {};
    const headers = {
      'apikey': CLOUD.CONFIG.anonKey,
      'Authorization': 'Bearer ' + CLOUD.CONFIG.anonKey,
      'Content-Type': 'application/json',
      'Prefer': o.prefer || 'return=representation',
    };
    return fetch(CLOUD.CONFIG.url + '/rest/v1/' + path, {
      method: o.method || 'GET',
      headers: headers,
      body: o.body ? JSON.stringify(o.body) : undefined,
    }).then(function (r) {
      return r.text().then(function (t) {
        let data = null;
        try { data = t ? JSON.parse(t) : null; } catch (e) { data = t; }
        if (!r.ok) {
          const msg = (data && (data.message || data.hint || data.error)) || ('HTTP ' + r.status);
          const err = new Error(msg);
          err.status = r.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  /* 调用 rpc 函数（激活码原子抢占） */
  function rpc(fn, args) {
    return rest('rpc/' + fn, { method: 'POST', body: args });
  }

  /* ---------------- 激活码：全局唯一 ----------------
     返回 { ok, msg, expireAt }
     ---------------------------------------- */
  CLOUD.activate = function (code, user, days) {
    if (!CLOUD.enabled()) return Promise.resolve({ ok: false, offline: true, msg: '云端未配置' });
    return rpc('activate_code', {
      p_code: String(code || '').trim().toUpperCase(),
      p_user: user,
      p_days: days || 90,
    }).then(function (rows) {
      const r = Array.isArray(rows) ? rows[0] : rows;
      if (!r) return { ok: false, msg: '云端返回异常' };
      return {
        ok: !!r.ok,
        msg: r.msg || (r.ok ? '激活成功' : '激活失败'),
        expireAt: r.expire_at ? new Date(r.expire_at).getTime() : null,
      };
    }).catch(function (e) {
      return { ok: false, msg: '网络异常：' + e.message, networkError: true };
    });
  };

  /* ---------------- 账号：云端注册 ---------------- */
  CLOUD.registerAccount = function (user, passHash, nick, code, activatedAt, expireAt) {
    if (!CLOUD.enabled()) return Promise.resolve({ ok: false, offline: true });
    return rest('accounts', {
      method: 'POST',
      prefer: 'return=representation',
      body: [{
        username: user,
        pw_hash: passHash,
        nick: nick || user,
        code: code,
        activated_at: new Date(activatedAt).toISOString(),
        expire_at: new Date(expireAt).toISOString(),
      }],
    }).then(function (rows) {
      return { ok: true, row: Array.isArray(rows) ? rows[0] : rows };
    }).catch(function (e) {
      /* 23505 = 主键冲突（账号已存在） */
      if (e.status === 409 || (e.data && e.data.code === '23505')) {
        return { ok: false, msg: '这个账号已经注册过了' };
      }
      return { ok: false, msg: '注册失败：' + e.message };
    });
  };

  /* ---------------- 账号：云端登录 ---------------- */
  CLOUD.loginAccount = function (user) {
    if (!CLOUD.enabled()) return Promise.resolve({ ok: false, offline: true });
    return rest('accounts?username=eq.' + encodeURIComponent(user) + '&select=*')
      .then(function (rows) {
        if (!rows || !rows.length) return { ok: false, msg: '尚未激活' };
        return { ok: true, acc: rows[0] };
      }).catch(function (e) {
        return { ok: false, msg: '网络异常：' + e.message, networkError: true };
      });
  };

  /* ---------------- 存档：上传 ---------------- */
  CLOUD.pushSave = function (user, saveObj) {
    if (!CLOUD.enabled()) return Promise.resolve({ ok: false, offline: true });
    return rest('accounts?username=eq.' + encodeURIComponent(user), {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        save_data: saveObj,
        updated_at: new Date().toISOString(),
      },
    }).then(function () {
      return { ok: true, at: Date.now() };
    }).catch(function (e) {
      return { ok: false, msg: e.message };
    });
  };

  /* ---------------- 存档：下载 ---------------- */
  CLOUD.pullSave = function (user) {
    if (!CLOUD.enabled()) return Promise.resolve({ ok: false, offline: true });
    return rest('accounts?username=eq.' + encodeURIComponent(user) + '&select=save_data,updated_at')
      .then(function (rows) {
        if (!rows || !rows.length) return { ok: false, msg: '尚未激活' };
        return { ok: true, data: rows[0].save_data, updatedAt: rows[0].updated_at };
      }).catch(function (e) {
        return { ok: false, msg: e.message };
      });
  };

  /* ---------------- 健康检查（设置页用） ---------------- */
  CLOUD.ping = function () {
    if (!CLOUD.enabled()) return Promise.resolve({ ok: false, msg: '未配置云端' });
    const t0 = Date.now();
    return rest('codes?select=code&limit=1')
      .then(function (rows) {
        return { ok: true, ms: Date.now() - t0, count: Array.isArray(rows) ? rows.length : 0 };
      }).catch(function (e) {
        return { ok: false, msg: e.message, ms: Date.now() - t0 };
      });
  };
})();

;
