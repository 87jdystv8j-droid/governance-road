/* ============================================================
   仕途 · 城市规划（Cities Skylines 风格）
   - 道路 = 线条网络，不是格子
   - 拖动批量建造（区域刷 + 道路拉线）
   - 完整城市数据：人口 / 失业率 / 月GDP / 财政 / 企业
   - 省一层显示所有市名标注
   ============================================================ */
(function () {
  'use strict';

  const $ = s => document.querySelector(s);
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const RN = lv => (window.RANK ? RANK.byIndex(lv).name : '科员');

  /* ---------------- 分区（面上刷） ---------------- */
  /* 用地分类（GB 50137-2011 · 按密度/产业细分） */
  const ZONE = {
    r1:  { code: 'R1', n: '一类居住（低密度）', c: '#ffe3d8', cost: 0.004, lv: 2, pop: 90,  far: 0.9, cat: '居住' },
    r2:  { code: 'R2', n: '二类居住（中密度）', c: '#ffd0bf', cost: 0.010, lv: 2, pop: 300, far: 1.8, cat: '居住' },
    r3:  { code: 'R3', n: '三类居住（高密度）', c: '#ffb69c', cost: 0.020, lv: 3, pop: 900, far: 3.2, cat: '居住' },
    b1:  { code: 'B1', n: '商业设施用地',       c: '#ffc94d', cost: 0.012, lv: 2, jobs: 160, tax: 1.0, cat: '商业' },
    b2:  { code: 'B2', n: '商务办公用地',       c: '#f5b942', cost: 0.018, lv: 3, jobs: 320, tax: 1.4, cat: '商业' },
    m1:  { code: 'M1', n: '一类工业（高新）',   c: '#c9b8e8', cost: 0.020, lv: 3, jobs: 180, tax: 1.6, eco: -0.5, cat: '工业' },
    m2:  { code: 'M2', n: '二类工业',           c: '#b8a6d9', cost: 0.015, lv: 2, jobs: 150, tax: 1.3, eco: -2.0, cat: '工业' },
    m3:  { code: 'M3', n: '三类工业（重工）',   c: '#9a86c4', cost: 0.025, lv: 3, jobs: 210, tax: 1.8, eco: -4.0, cat: '工业' },
    w:   { code: 'W',  n: '物流仓储用地',       c: '#d9c4a8', cost: 0.010, lv: 2, jobs: 90, tax: 0.8, cat: '物流' },
    a1:  { code: 'A1', n: '行政办公用地',       c: '#e8d5a8', cost: 0.015, lv: 3, jobs: 120, cat: '公共' },
    a3:  { code: 'A3', n: '教育科研用地',       c: '#8ecae6', cost: 0.010, lv: 2, edu: 2, jobs: 80, cat: '公共' },
    a5:  { code: 'A5', n: '医疗卫生用地',       c: '#a8e6cf', cost: 0.012, lv: 2, med: 2, jobs: 100, cat: '公共' },
    g1:  { code: 'G1', n: '公园绿地',           c: '#c3e88d', cost: 0.003, lv: 1, eco: 2, happy: 2, cat: '绿地' },
    g2:  { code: 'G2', n: '防护绿地',           c: '#a9d18a', cost: 0.002, lv: 1, eco: 1.5, cat: '绿地' },
    g3:  { code: 'G3', n: '广场用地',           c: '#e0d6c0', cost: 0.004, lv: 2, happy: 1, cat: '绿地' },
    e2:  { code: 'E2', n: '农林用地',           c: '#bfe0b0', cost: 0.002, lv: 1, eco: 1, cat: '绿地' },
  };
  const CATS = ['居住', '商业', '工业', '物流', '公共', '绿地'];

  /* 别名只在内部用，不进工具列表 */
  const ZONE_KEYS = ['r1','r2','r3','b1','b2','m1','m2','m3','w','a1','a3','a5','g1','g2','g3','e2'];

  /* 城市规模分级（2014 国务院《关于调整城市规模划分标准的通知》） */
  function cityScale(pop) {
    if (pop >= 10000000) return { n: '超大城市', up: '特大城市', need: 10000000 };
    if (pop >= 5000000)  return { n: '特大城市', up: '超大城市', need: 10000000 };
    if (pop >= 1000000)  return { n: '大城市',   up: '特大城市', need: 5000000 };
    if (pop >= 500000)   return { n: '中等城市', up: '大城市',   need: 1000000 };
    return { n: '小城市', up: '中等城市', need: 500000 };
  }

  /* ---------------- 线性设施（拉线） ---------------- */
  const LINE = {
    road:  { n: '道路',   c: '#f0d78c', w: 4,  cost: 0.003, lv: 1 },
    metro: { n: '地铁',   c: '#6a7fa8', w: 5,  cost: 0.06,  lv: 4 },
    expwy: { n: '高速',   c: '#d8b840', w: 6,  cost: 0.08,  lv: 5 },
    rail:  { n: '铁路',   c: '#3a3a3a', w: 5,  cost: 0.12,  lv: 7, tick: true },
    hsr:   { n: '高铁',   c: '#e05050', w: 5,  cost: 0.25,  lv: 6, tick: true },
  };

  /* 单点设施（点击放置） */
  const POINT = {
    water:   { n: '自来水厂', c: '#7fd0e8', cost: 0.30, lv: 3 },
    power:   { n: '变电站',   c: '#f0c060', cost: 0.40, lv: 3 },
    waste:   { n: '垃圾处理厂',c: '#c0b8a8', cost: 0.35, lv: 3 },
    fire:    { n: '消防站',   c: '#e88a7a', cost: 0.20, lv: 2 },
    airport: { n: '机场',     c: '#5d6f8c', cost: 1.20, lv: 6 },
    port:    { n: '港口码头', c: '#3a7ca5', cost: 0.90, lv: 6 },
    station: { n: '高铁站',   c: '#e05050', cost: 0.60, lv: 5 },
  };

  const TERRAIN = {
    water:  { n: '水域', c: '#a8d5e8' },
    forest: { n: '林地', c: '#9ed18a' },
    mtn:    { n: '山地', c: '#cfcfc0' },
    farm:   { n: '农田', c: '#dceeb5' },
    empty:  { n: '空地', c: '#f5f2ea' },
  };

  /* ---------------- 管辖范围 ---------------- */
  window.GOV_SCOPE = function (g) {
    const p = g.player;
    const pos = p.position || {};
    const lv = p.level || 0;
    const prov = pos.province || '某省';
    const city = pos.city || '某市';
    const county = pos.county || '某县';

    if (lv <= 1) return { key: 'county', name: county + '全境', w: 40, h: 26, lv, /* B59FIX */
      prov, city, county, canBuild: false, canDemolish: false, showsCities: false,
      areaText: prov + '·' + city + '·' + county + '（县级全境；缩放放大后下钻网格）',
      note: '你看的是县级：' + county + '全境（缩放下钻网格）；建设权限按岗位职责判定，不按职级解锁' };
    if (lv <= 2) return { key: 'county', name: county + '全境', w: 40, h: 26, lv,
      prov, city, county, canBuild: true, canDemolish: false, showsCities: false,
      areaText: prov + '·' + city + '·' + county + '（全县域规划）',
      note: '县域范围：建设权限按岗位职责判定（主官决策/发改审批/部门承办/无权限只读）' };
    if (lv <= 3) return { key: 'county2', name: county + '全境', w: 40, h: 26, lv,
      prov, city, county, canBuild: true, canDemolish: true, showsCities: false,
      areaText: prov + '·' + city + '·' + county + '（全县域）',
      note: '县域范围：征收拆迁等重大事项由主官决策、分管副职组织、部门承办' };
    /* 区县主官（县长/市长/县委书记，正处级）看本县全境，不看地市辖区 */
    if (lv === 4 && county && /^(市长|县长|区长|县委书记|区委书记|市委书记)$/.test(String(pos.title || ''))) {
      return { key: 'county2', name: county + '全境', w: 40, h: 26, lv,
        prov, city, county, canBuild: true, canDemolish: true, showsCities: false,
        areaText: prov + '·' + city + '·' + county + '（全县域）',
        note: '县域范围：重大事项由主官决策、分管副职组织、部门承办' };
    }
    if (lv <= 5 || (lv === 6 && /^(市长|市委书记)$/.test(String(pos.title || '')))) { /* B59FIX2 市级主官看市辖区 */
      const cs = (window.FY && FY.areaMap) ? (FY.areaMap[prov + '|' + city] || []) : [];
      return { key: 'city', name: city + '辖区', w: 56, h: 34, lv,
        prov, city, county, canBuild: true, canDemolish: true, showsCities: true,
        cities: cs, areaText: prov + '·' + city + '（下辖 ' + cs.length + ' 个区县）',
        note: '市域范围：规划与重大项目按岗位职责分工决策、审批、承办' };
    }
    const cs2 = (window.FY && FY.cityMap) ? (FY.cityMap[prov] || []) : [];
    return { key: 'prov', name: prov, w: 78, h: 46, lv,
      prov, city, county, canBuild: true, canDemolish: true, showsCities: true,
      cities: cs2, areaText: prov + '（下辖 ' + cs2.length + ' 个地级市）',
      note: '省域范围：重大基础设施按岗位职责与法定程序决策审批' };
  };

  /* 建设权限按岗位判定（POSTSYS），管辖范围大小仍按层级；禁止统一职级判断 */
  const govScopeBase = window.GOV_SCOPE;
  window.GOV_SCOPE = function (g) {
    const s = govScopeBase(g);
    const pc = window.POSTSYS ? POSTSYS.classify(g) : { perm: 'none', canBuild: false };
    s.perm = pc.perm; s.permName = pc.permName; s.line = pc.line; s.lineName = pc.lineName; s.role = pc.role; s.defaultLayer = pc.defaultLayer;
    s.quota = pc.quota || 0; s.legacy = !!pc.legacy; s.virtual = !!pc.virtual;
    s.canBuild = !!pc.canBuild; s.canDemolish = !!pc.canBuild;
    s.note = pc.legacy ? '原岗位已转NPC池：保留任职到期，地图只读'
      : pc.virtual ? '虚职无建设决策权，地图只读'
      : pc.perm === 'decide' ? '你当前是【可建设】：能选地建项目、作建设决策'
      : pc.perm === 'organize' ? '你当前是【可建设】：能在额度内（' + s.quota + '亿/月）选地组织小型项目、作建设决策'
      : pc.perm === 'approve' ? '你当前是【可审批】：能批项目立项、用地等审批事项，不能直接选地施工'
      : pc.perm === 'undertake' ? '你当前是【可承办】：能承办用地、许可、拨付等具体建设事务，不能替主官拍板'
      : '你当前无建设权限：建设页只读，不能建设、审批或承办';
    return s;
  };

  /* ---------------- 生成城市 ---------------- */
  function genCity(g, scope) {
    const seedStr = g.seed + '|' + scope.key + '|' + scope.prov + '|' + scope.city + '|' + scope.county;
    let s = 2166136261;
    for (let i = 0; i < seedStr.length; i++) { s ^= seedStr.charCodeAt(i); s = Math.imul(s, 16777619); }
    s = Math.abs(s);
    const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };

    const W = scope.w, H = scope.h;
    const terr = [], zone = [];
    const cx = W / 2, cy = H / 2;
    const riverY = x => cy + Math.sin(x / 5.5) * (H * 0.09) + (x - cx) * 0.09;

    /* 先算城市中心：省一层/地市每个市区一个城区 */
    const labels = [];
    const centers = [];
    if (scope.showsCities && scope.cities && scope.cities.length) {
      const n = scope.cities.length;
      const cols = Math.ceil(Math.sqrt(n * 1.5));
      const rows = Math.ceil(n / cols);
      for (let i = 0; i < n; i++) {
        const col = i % cols, row = Math.floor(i / cols);
        const lx = 6 + col * ((W - 12) / Math.max(1, cols - 1)) + (r() - 0.5) * 2.5;
        const ly = 6 + row * ((H - 12) / Math.max(1, rows - 1 || 1)) + (r() - 0.5) * 2;
        const cx2 = Math.round(lx), cy2 = Math.round(ly);
        const rad = 5.0 + r() * 2.4; /* MAP_DENSITY_V2 */
        labels.push({ x: cx2, y: cy2, t: scope.cities[i], rad });
        centers.push({ x: cx2, y: cy2, rad });
      }
    } else {
      centers.push({ x: Math.round(cx), y: Math.round(cy), rad: Math.min(W, H) * 0.38 }); /* MAP_DENSITY_V2 */
    }

    const line = [];   /* 三区三线：urban 城镇开发边界 / farmP 永久基本农田 / eco 生态保护红线 / other 一般区域 */
    for (let y = 0; y < H; y++) {
      const tr = [], zr = [], ln = [];
      for (let x = 0; x < W; x++) {
        /* 与最近城市中心的距离 */
        let best = 1e9, bc = null;
        for (const cn of centers) {
          const dd = Math.hypot(x - cn.x, y - cn.y) / cn.rad;
          if (dd < best) { best = dd; bc = cn; }
        }
        let t = 'empty';
        if (best > 1.5) t = r() < 0.55 ? 'forest' : r() < 0.9 ? 'farm' : 'mtn';
        else if (best > 1.05) t = r() < 0.38 ? 'forest' : r() < 0.72 ? 'farm' : 'empty';
        if (Math.abs(y - riverY(x)) < 1.45 && x > 2 && x < W - 2 && best > 0.38) t = 'water'; /* MAP_DENSITY_V2 河道加宽 */
        tr.push(t);
        /* 城区：建成区摊大但单格占用递减，绿地公园穿插留白（MAP_DENSITY_V2） */
        let z = null;
        if (t === 'empty' && best < 0.92) {
          const builtP = best < 0.3 ? 0.95 : best < 0.6 ? 0.86 : 0.64;
          if (r() > builtP) {
            const gr = r();
            z = gr < 0.35 ? 'g2' : gr < 0.55 ? 'g1' : gr < 0.65 ? 'g3' : null;
          } else {
            /* MAP_ZONING_V1 功能分区扇区聚集 */
            const dx = x - bc.x, dy = y - bc.y;
            const ang = Math.atan2(dy, dx); /* 0=东, PI/2=南 */
            const rr = r();
            const sector = (a0, a1) => ang >= a0 && ang < a1;
            const nearBoundary = [ -2.36, -1.57, -0.79, 0, 0.79, 1.57, 2.36 ]
              .some(b => Math.abs(ang - b) < 0.07);
            if (best < 0.22) { /* 行政区: 中心机关+广场绿地 */
              z = rr < 0.42 ? 'a1' : rr < 0.58 ? 'g3' : rr < 0.72 ? 'g1' : rr < 0.86 ? 'b1' : 'a5';
            } else if (nearBoundary && best > 0.35 && rr < 0.55) {
              z = 'g2'; /* 生态绿带分隔各功能区 */
            } else if (sector(0.35, 1.45) && best > 0.5) { /* 工业区: 东南下风向,远离居住 */
              z = rr < 0.52 ? 'm2' : rr < 0.72 ? 'm1' : rr < 0.84 ? 'g2' : rr < 0.93 ? 'w' : 'r2';
            } else if (sector(-0.7, 0.35)) { /* 商业区+医疗: 东侧近中心 */
              z = rr < 0.5 ? 'b1' : rr < 0.62 ? 'w' : rr < 0.74 ? 'a5' : rr < 0.86 ? 'r2' : 'g1';
            } else if (sector(-2.4, -0.7)) { /* 居住区: 北/西北 */
              z = rr < 0.58 ? 'r2' : rr < 0.72 ? 'r1' : rr < 0.84 ? 'g1' : rr < 0.93 ? 'b1' : 'a3';
            } else if (sector(1.45, 2.6)) { /* 文教区: 西南 */
              z = rr < 0.42 ? 'a3' : rr < 0.62 ? 'r2' : rr < 0.78 ? 'g1' : rr < 0.9 ? 'g3' : 'b1';
            } else { /* 西侧居住/生态过渡, 工业不进西侧上风向 */
              z = rr < 0.45 ? 'r2' : rr < 0.65 ? 'g1' : rr < 0.8 ? 'g2' : rr < 0.92 ? 'r1' : 'e2';
            }
            if (best > 0.8 && (z === 'a1' || z === 'a5')) z = 'g2';
          }
          /* 同类防扎堆：左/上邻格已有两格同类非绿地，改绿地或住宅间隔 */
          if (z && !/^(g1|g2|g3|e2)$/.test(z)) {
            const nb = [zr[x - 1], zone[y - 1] && zone[y - 1][x],
              zone[y - 1] && zone[y - 1][x - 1], zone[y - 1] && zone[y - 1][x + 1]];
            if (nb.filter(v => v === z).length >= 2) z = r() < 0.6 ? 'g2' : 'r2';
          }
        }
        zr.push(z);
        /* 三区三线判定 */
        let lc = 'other';
        if (best <= 0.92 || z) lc = 'urban'; /* MAP_DENSITY_V2 */                       /* 城镇开发边界内 */
        else if (t === 'water' || t === 'mtn') lc = 'eco';         /* 生态保护红线 */
        else if (t === 'forest') lc = r() < 0.55 ? 'eco' : 'other'; /* 一半林地划入红线 */
        else if (t === 'farm') lc = r() < 0.62 ? 'farmP' : 'other'; /* 大部分是永久基本农田 */
        ln.push(lc);
      }
      terr.push(tr); zone.push(zr); line.push(ln);
    }

    /* 初始路网：每个城区一条横纵主干（线条） */
    const roads = [];
    centers.forEach(cn => {
      const my = Math.round(cn.y), mx = Math.round(cn.x);
      const h = [], v = [];
      for (let x = Math.max(1, mx - Math.round(cn.rad * 1.6)); x <= Math.min(W - 2, mx + Math.round(cn.rad * 1.6)); x++) {
        if (terr[my] && terr[my][x] !== 'water') h.push([x, my]); else if (h.length) { roads.push(h.slice()); h.length = 0; }
      }
      if (h.length) roads.push(h);
      for (let y = Math.max(1, my - Math.round(cn.rad * 1.3)); y <= Math.min(H - 2, my + Math.round(cn.rad * 1.3)); y++) {
        if (terr[y] && terr[y][mx] !== 'water') v.push([mx, y]); else if (v.length) { roads.push(v.slice()); v.length = 0; }
      }
      if (v.length) roads.push(v);
    });
    if (!roads.length) { const tmp = []; for (let x = 2; x < W - 2; x++) tmp.push([x, Math.round(cy)]); roads.push(tmp); }

    /* 机关用地：横排3格，上下以广场/绿地间隔，不再满格扎堆（MAP_DENSITY_V2） */
    for (let dx = -1; dx <= 1; dx++) {
      const y = Math.round(cy) - 2, x = Math.round(cx) + dx;
      if (zone[y] && zone[y][x] !== undefined && terr[y][x] !== 'water') zone[y][x] = 'a1';
      for (const dy of [-1, 1]) {
        const yy = y + dy;
        if (zone[yy] && zone[yy][x] !== undefined && terr[yy][x] !== 'water' && zone[yy][x] === 'a1')
          zone[yy][x] = dx === 0 ? 'g3' : 'g1';
      }
    }

    /* 2×2 小地块占用递减（MAP_DENSITY_V2）：不再四小块全塞满建筑 */
    const makeSub = (z, x, y) => {
      if (!z) return [null, null, null, null];
      if (/^(g1|g2|g3|e2)$/.test(z)) return [z, z, z, z]; /* 绿地整格 */
      let best = 1e9;
      for (const cn of centers) best = Math.min(best, Math.hypot(x - cn.x, y - cn.y) / cn.rad);
      const landmark = /^(a1|a3|a5)$/.test(z);
      const n = landmark ? (best < 0.45 ? 3 : 2)
        : best < 0.65 ? 3 : 2;
      const pats = { 1: [[0], [1], [2], [3]], 2: [[0, 3], [1, 2]], 3: [[0, 1, 3], [0, 2, 3], [1, 2, 3], [0, 1, 2]] };
      const pat = pats[n][(x * 3 + y * 5) % pats[n].length];
      return [0, 1, 2, 3].map(si => pat.includes(si) ? z : (r() < 0.1 ? 'g2' : null));
    };
    const city = {
      W, H, terr, zone, line, roads, labels,
      sub: zone.map((row, y) => row.map((z, x) => makeSub(z, x, y))), /* 2×2 小地块 */
      points: [],   /* {x,y,si,kind} */
      lines: [],
      history: [],
      name: scope.name, scopeKey: scope.key,
    };
    return ensureVacancy(city);
  }

  /* ---------------- 城市数据统计 ---------------- */
  function cityStats(g) {
    const c = g.townGrid;
    const cnt = {};
    Object.keys(ZONE).forEach(k => cnt[k] = 0);
    ['r1','r2','r3','b1','b2','m1','m2','m3','w','a1','a3','a5','g1','g2','g3','e2'].forEach(k => cnt[k] = cnt[k] || 0);
    if (c.sub) c.sub.forEach(r => r.forEach(subs => (subs || []).forEach(z => { if (z && cnt[z] !== undefined) cnt[z] += 0.25; })));
    else c.zone.forEach(r => r.forEach(z => { if (z && cnt[z] !== undefined) cnt[z]++; }));
    let emptyTiles = 0, usableEmpty = 0;
    for (let yy = 0; yy < c.H; yy++) for (let xx = 0; xx < c.W; xx++) {
      const subs2 = c.sub ? c.sub[yy][xx] : [c.zone[yy][xx]];
      if (c.terr[yy][xx] === 'empty' && !(subs2 || []).some(Boolean)) {
        emptyTiles++;
        const lc2 = (c.line && c.line[yy] && c.line[yy][xx]) || 'other';
        if (lc2 !== 'eco' && lc2 !== 'farmP') usableEmpty++;
      }
    }
    const emptyPct = emptyTiles / Math.max(1, c.W * c.H) * 100;
    const res = (cnt.r1||0) + (cnt.r2||0) + (cnt.r3||0);
    const com = (cnt.b1||0) + (cnt.b2||0);
    const ind = (cnt.m1||0) + (cnt.m2||0) + (cnt.m3||0);
    const green = (cnt.g1||0) + (cnt.g2||0) + (cnt.g3||0);
    const edu = cnt.a3||0, med = cnt.a5||0, gov = cnt.a1||0, logi = cnt.w||0, util = cnt.e2||0;

    let roadLen = 0, railLen = 0, metroLen = 0, expLen = 0;
    c.roads.forEach(line => {
      for (let i = 1; i < line.length; i++) {
        const [x1, y1] = line[i - 1], [x2, y2] = line[i];
        roadLen += Math.hypot(x2 - x1, y2 - y1);
      }
    });
    (c.lines || []).forEach(L => {
      if (L.kind === 'rail' || L.kind === 'hsr') railLen += L.pts.length;
      if (L.kind === 'metro') metroLen += L.pts.length;
      if (L.kind === 'expwy') expLen += L.pts.length;
    });

    /* 每格 200m × 200m = 4 公顷 = 0.04 km² */
    const scope0x = window.GOV_SCOPE(g);
    const TILE_KM2 = { dept: 0.04, county: 0.25, county2: 0.25, city: 1.0, prov: 4.0 }[scope0x.key] || 0.04;
    const TILE_M = { dept: 200, county: 500, county2: 500, city: 1000, prov: 2000 }[scope0x.key] || 200;
    const built = res + com + ind + edu + med + gov + logi + util + green + Math.round(roadLen * 0.35);
    const landKm2 = built * TILE_KM2;
    g.townGrid.__tileM = TILE_M;
    const landHa = landKm2 * 100;

    const scope0 = window.GOV_SCOPE(g);
    const POP_MULT = { dept: 1, county: 30, county2: 30, city: 120, prov: 450 }[scope0.key] || 1;
    const popRaw = (cnt.r1||0) * ZONE.r1.pop + (cnt.r2||0) * ZONE.r2.pop + (cnt.r3||0) * ZONE.r3.pop;
    const pop = Math.round(popRaw * POP_MULT);
    const jobsRaw = (cnt.b1||0)*ZONE.b1.jobs + (cnt.b2||0)*ZONE.b2.jobs
      + (cnt.m1||0)*ZONE.m1.jobs + (cnt.m2||0)*ZONE.m2.jobs + (cnt.m3||0)*ZONE.m3.jobs
      + (cnt.a1||0)*ZONE.a1.jobs + (cnt.a3||0)*ZONE.a3.jobs + (cnt.a5||0)*ZONE.a5.jobs
      + (cnt.w||0)*ZONE.w.jobs;
    const jobs = Math.round(jobsRaw * POP_MULT);
    const labor = pop * 0.62;
    const unemp = labor > 0 ? cl((labor - jobs) / labor * 100, 0, 45) : 0;
    const gdp = (com * 0.05 + ind * 0.11 + res * 0.02 + gov * 0.01 + logi * 0.04 +
      (roadLen + expLen) * 0.004 + railLen * 0.01);
    const revenue = gdp * 10000 * 0.042;
    const expense = 120 + (roadLen + expLen + railLen) * 1.6 + built * 0.6 + (c.points || []).length * 30;
    const firms = com * 4 + ind * 7 + logi * 3;

    /* ===== 中国规划标准指标 ===== */
    const greenRate = built > 0 ? green / built * 100 : 0;
    const resRate = built > 0 ? res / built * 100 : 0;
    const indRate = built > 0 ? ind / built * 100 : 0;
    const roadRate = built > 0 ? Math.round(roadLen * 0.35) / built * 100 : 0;
    const perCapitaLand = pop > 0 ? landHa * 10000 / pop : 0;
    const scale = cityScale(pop);

    /* 公共服务覆盖率（按建成区规模，规模无关） */
    const eduNeed = Math.max(1, built / 15);
    const medNeed = Math.max(1, built / 20);
    const eduCov = cl(edu / eduNeed * 100, 0, 100);
    const medCov = cl(med / medNeed * 100, 0, 100);

    /* 公园绿地占建设用地比例（国标 ≥5%） */
    const parkRate = built > 0 ? (cnt.g1 || 0) / built * 100 : 0;
    const parkArea = (cnt.g1 || 0) * TILE_KM2 * 1000000;
    const parkPerCap = pop > 0 ? parkArea / pop : 0;
    const parkCov = cl(parkRate / 5 * 100, 0, 100);

    /* 生态：林地水面占比 + 工业扣分 */
    const eco = cl(45 + green / Math.max(1, built) * 120 - ind / Math.max(1, built) * 80, 0, 100);

    /* 宜居：绿地率 30% 满分 + 就业 + 公共服务 - 工业污染 */
    const happy = cl(
      30
      + Math.min(30, greenRate / 30 * 30)
      + (unemp < 5 ? 15 : unemp < 10 ? 9 : unemp < 20 ? 4 : 0)
      + Math.min(25, (eduCov + medCov) / 2 * 0.25)
      - Math.max(0, indRate - 25) * 0.8
      , 0, 100);

    /* ===== 三区三线统计 ===== */
    let urbanCnt = 0, farmPCnt = 0, ecoCnt = 0, otherCnt = 0, occupy = c.occupy || 0;
    (c.line || []).forEach(row => row.forEach(l => {
      if (l === 'urban') urbanCnt++;
      else if (l === 'farmP') farmPCnt++;
      else if (l === 'eco') ecoCnt++;
      else otherCnt++;
    }));
    const totalTile = c.W * c.H;
    const urbanPct = urbanCnt / totalTile * 100;
    const farmPPct = farmPCnt / totalTile * 100;
    const ecoPct = ecoCnt / totalTile * 100;
    const occupyRate = occupy / Math.max(1, built) * 100;

    /* ===== 扩展指标 ===== */
    const builtSafe = Math.max(1, built);
    const popDensity = landKm2 > 0 ? pop / landKm2 : 0;              /* 人/km² */
    const urbanRate = cl(30 + (res + com + ind + gov) / builtSafe * 100, 0, 99);  /* 城镇化率 */
    const aging = cl(12 + (1 - eduCov / 100) * 8 + unemp * 0.1, 5, 40);           /* 老龄化率 */
    const migrant = cl((com + ind) / builtSafe * 100 * 0.8, 0, 60);               /* 外来人口占比 */
    /* 三次产业（按用地与产值推算） */
    const p1 = cl(100 - (com + ind) / builtSafe * 140, 0.5, 40);                   /* 一产占比 */
    const p2 = cl(ind / builtSafe * 130, 5, 65);                                   /* 二产占比 */
    const p3 = cl(100 - p1 - p2, 10, 80);                                          /* 三产占比 */
    /* 财政细项 */
    const landRevenue = res * 0.0015 + com * 0.002;                                /* 土地出让金 亿 */
    const landWan = landRevenue * 10000;
    const landDepend = (revenue + landWan) > 0 ? cl(landWan / (revenue + landWan) * 100, 0, 95) : 0;
    const transfer = Math.round(gdp * 10000 * 0.08);                               /* 年度转移支付 万 */
    const taxRate = cl(6 + (com + ind) / builtSafe * 20, 3, 30);
    /* 居民收入 */
    const income = Math.round(28000 + gdp * 10000 * 0.0009 + (1 - unemp / 100) * 12000);
    /* 生态环境 */
    const aqi = Math.round(cl(120 - green / builtSafe * 200 + ind / builtSafe * 120, 15, 180));
    const waterQ = Math.round(cl(40 + green / builtSafe * 160 - ind / builtSafe * 60, 20, 100));
    const noise = Math.round(cl(45 + (roadLen + expLen) / builtSafe * 30, 35, 75));
    const greenCover = cl(greenRate * 1.6, 0, 60);
    /* 治安 */
    const crime = Math.round(built * 0.35 + pop / 20000 * (1 - (happy / 100)) * 40);
    const petition = Math.round((1 - happy / 100) * built * 0.8 + unemp * 1.5);
    const order = cl(happy * 0.9 + 10, 0, 100);
    /* 财政景气 */
    const balance = revenue - expense;
    const debtRate = cl(60 - balance / Math.max(1, revenue) * 40, 0, 100);
    /* 房屋与财政 */
    const housingCap = Math.round(res * 6);                      /* B59FIX 每格住宅6套,套数取整 */
    const housingOcc = Math.min(housingCap, Math.max(0, Math.round(pop / 3.2)));
    const vacancy = housingCap > 0 ? (1 - housingOcc / housingCap) * 100 : 0;
    const rateNow = g.taxRate || 2;                              /* 税率 % */
    const budget = Math.round((revenue - expense) * 12);         /* 年度预算 万 */
    const landArea = c.W * c.H * TILE_KM2;                       /* 总面积 km² */

    return { res, com, ind, green, edu, med, gov, logi, util, emptyTiles, usableEmpty, emptyPct,
      built: builtSafe, popDensity, urbanRate, aging, migrant, p1, p2, p3,
      urbanCnt, farmPCnt, ecoCnt, otherCnt, urbanPct, farmPPct, ecoPct, occupy, occupyRate,
      housingCap, housingOcc, vacancy, rateNow, budget, landArea,
      landRevenue, landDepend, transfer, taxRate, income,
      aqi, waterQ, noise, greenCover, crime, petition, order, balance, debtRate,
      roadLen: Math.round(roadLen), railLen: Math.round(railLen),
      metroLen: Math.round(metroLen), expLen: Math.round(expLen),
      pop, jobs, unemp, gdp, revenue, expense, eco, happy, firms,
      built, landKm2, landHa, perCapitaLand, greenRate, resRate, indRate, roadRate,
      scale, cnt, eduCov, medCov, parkCov, parkPerCap, parkRate, eduNeed, medNeed };
  }

  /* 财政收入回路：推进一月按城市月结余整月入账。
     结余口径 = cityStats 月财政收入-月财政支出（万元→亿元）；没打开过规划图时按本市财政收入粗估。
     防刷爆：每月入账封顶 4.8 亿、财政余额封顶 max(6, 3+月结余×18) 且不超过 60 亿；结余为负只扣到 0，不再变负数。 */
  window.__financeTick = function (g) {
    try {
      let balYi;
      if (g.townGrid && g.townGrid.zone) balYi = cityStats(g).balance / 10000;
      else balYi = Math.max(0.06, (((g.city && g.city.fiscal) || 12) / 12) * 0.18);
      const monthly = cl(balYi, -1.0, 4.8); /* 月推进: 整月结余一次入账(原每月1/4, 封顶x4) */
      const cap = Math.max(6, Math.min(60, 3 + Math.max(0, balYi) * 18));
      const cur = (isFinite(g.finance) && g.finance > 0) ? g.finance : 0;
      let next = cur + monthly;
      if (monthly > 0) next = Math.min(next, Math.max(cap, cur)); /* 已超封顶（如演示档）不砍、也不再涨 */
      g.finance = Math.round(cl(next, 0, 999) * 100) / 100;
      return { balYi: Math.round(balYi * 10000) / 10000, monthly: Math.round(monthly * 10000) / 10000, cap: Math.round(cap * 100) / 100, finance: g.finance };
    } catch (e) { return null; }
  };

  /* ---------------- 视图状态 ---------------- */
  let view = { ox: 0, oy: 0, size: 14, init: false };
  window.__mapView = function () { return { ox: view.ox, oy: view.oy, size: view.size, init: view.init }; }; /* MAPDASH-QA */
  let curTool = null, curKind = null;   /* kind: 'zone' | 'line' | 'point' | 'demolish' */
  let drag = null;   /* {sx,sy,cx,cy,active} */

  window.setCityTool = function (tool, kind) { curTool = tool; curKind = kind; };

  /* ---------------- 主界面 ---------------- */
  /* 全国视图 */
  let nationMode = false;
  window.__setNationMode = function (v) { nationMode = !!v; };

  function renderNation(g) {
    const p = g.player;
    const lv = p.level || 0;
    const pos = p.position || {};
    const myProv = (pos.province || '').replace(/(省|市|自治区|特别行政区)$/, '');
    const st = cityStats(g);
    const money2 = v => v >= 10000 ? (v / 10000).toFixed(2) + '亿' : Math.round(v) + '万';

    return '<div class="card" style="padding:0;overflow:hidden">' +
      '<div style="display:flex;gap:12px;align-items:center;padding:8px 14px;border-bottom:1px solid var(--line);flex-wrap:wrap;background:#fffdf8;font-size:12.5px">' +
        '<span style="color:#8a6a33"><b>全国视图</b> · ' + RN(lv) + '</span>' +
        '<span>' + g.year + '.' + String(g.month).padStart(2,'0') + '</span>' +
        '<span>财政 <b style="color:#3f7d5c">' + money2((g.finance||0)*10000) + '</b></span>' +
        '<span>人口 <b>' + (st.pop/10000).toFixed(2) + '万</b></span>' +
        '<span>GDP <b style="color:#a5463e">' + st.gdp.toFixed(2) + '亿</b></span>' +
        '<button class="btn sm" id="btnBackProv" style="margin-left:auto">← 回到 ' + (pos.province || '本省') + ' 规划</button>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:minmax(0,1fr) 250px">' +
        '<div style="position:relative;background:#f7f4fb;padding:8px">' +
          '<canvas id="nationCanvas" style="width:100%;height:560px;display:block;cursor:pointer;border-radius:8px"></canvas>' +
          '<div id="nationTip" style="position:absolute;left:16px;top:14px;background:rgba(255,253,250,.96);' +
            'border:1px solid var(--line);border-radius:8px;padding:4px 10px;font-size:12.5px;color:#5c5268">' +
            '点省份查看详情</div>' +
        '</div>' +
        '<div id="nationSide" style="border-left:1px solid var(--line);padding:10px;font-size:12.5px;overflow:auto;max-height:580px">' +
          '<b style="color:var(--plum)">全国 ' + DIVISION.COUNTS.provincial + ' 个' + DIVL.province + '行政区</b>' +
          '<p class="sm dim" style="margin:6px 0">点地图上的省份，查看该省下辖市与干部情况。</p>' +
        '</div>' +
      '</div></div>';
  }

  /* ============================================================
     地图与手机操作基础改造 + 按岗位权限显示
     - 手势分开：单指拖动只平移、双指缩放、单击选中、长按开建设菜单；
       建设三步：选中 → 选择项目 → 确认，拖动绝不施工不扣钱。
     - 工具底部抽屉（收起/半开/全开），不再浮在地图上；全屏建设模式
       （页面内全屏，记住状态）；缩略图右下角可收起。
     - 大地块 2×2 小地块为最小建设单位（c.sub，老存档从 zone 迁移，
       统计按 0.25 权重，buildScore/GDP/财政/排行/考核口径不断）。
     - 权限按岗位：decide/organize 才有建设抽屉（organize 有月额度）；
       approve 显示立项审批/否决；undertake 显示本环节操作；
       none 不显示任何建设按钮，只看本业务图层 + 移交/监督类操作。
     ============================================================ */
  const plan = { layer: null, otherLayer: false, lineKey: '', sel: null, tool: null, op: null,
    preview: null, roadStart: null, drawer: 'half', cat: 'land', minimap: true, undo: [] };
  window.__planState = plan;
  plan.b63 = { red: true, road: true, legend: false };
  try { Object.assign(plan.b63, JSON.parse(localStorage.getItem('b63map') || '{}')); } catch (e) {} /* B63S1 */

  const PLAN_CATS = [['safety','公共安全'],['admin','行政'],['road','道路'],['land','土地规划'],['power','电力'],['water','供水'],['env','环境'],['transport','交通'],['edu','教育'],['med','医疗'],['park','公园'],['project','工程']];
  const PLAN_CAT_TOOLS = {
    safety:[['point','fire']], admin:[['zone','a1']],
    road:[['line','road'],['line','metro'],['line','expwy'],['line','rail'],['line','hsr']],
    land:[['zone','r1'],['zone','r2'],['zone','r3'],['zone','b1'],['zone','b2'],['zone','m1'],['zone','m2'],['zone','m3'],['zone','w']],
    power:[['point','power']], water:[['point','water']],
    env:[['point','waste'],['zone','g2'],['zone','e2']],
    transport:[['point','station'],['point','airport'],['point','port'],['line','metro']],
    edu:[['zone','a3']], med:[['zone','a5']],
    park:[['zone','g1'],['zone','g3']],
    project:[['demolish','demolish'],['zone','m3'],['zone','w']] };
  function planTools(cat, scope) {
    const org = scope.perm === 'organize';
    const orgKeys = ['r1', 'r2', 'b1', 'a1', 'a3', 'a5', 'g1', 'g3'];
    const big = scope.key === 'city' || scope.key === 'prov';
    const prov = scope.key === 'prov';
    return (PLAN_CAT_TOOLS[cat] || PLAN_CAT_TOOLS.land)
      .filter(function (t) {
        const kind = t[0], key = t[1];
        if (org) return kind === 'zone' && orgKeys.includes(key);
        if (key === 'metro' || key === 'expwy' || key === 'station') return big;
        if (key === 'rail' || key === 'hsr' || key === 'airport' || key === 'port') return prov;
        return true;
      })
      .map(function (t) { return { kind: t[0], key: t[1] }; });
  }
  function toolDef(tool) {
    if (!tool) return null;
    const DURK = { r3:6,b2:6,m1:6,m2:6,m3:8,a3:6,a5:6,g1:3,g2:3,g3:3,e2:3,
      water:10,power:10,waste:10,fire:8,airport:20,port:16,station:16 };
    const FXK = { r1:'居住人口',r2:'居住人口',r3:'居住人口',b1:'商业就业与税收',b2:'商务就业与税收',
      m1:'高新产业与税收',m2:'工业就业与税收',m3:'重工产值（生态承压）',w:'物流就业与税收',
      a1:'行政办公与就业',a3:'教育覆盖与就业',a5:'医疗覆盖与就业',g1:'宜居与生态',g2:'生态防护',
      g3:'宜居与公共活动',e2:'生态与农业',water:'供水保障',power:'电力保障',waste:'环境卫生',
      fire:'治安与消防覆盖',airport:'航空通达与商业',port:'港口物流与商业',station:'高铁通达与商业',
      road:'路网通达与地价',metro:'轨道交通通达',expwy:'对外交通与物流',rail:'铁路货运通达',hsr:'高铁通达' };
    if (tool.kind === 'zone') { const z = ZONE[tool.key];
      return { name: z.n, cost: z.cost / 4, maintain: z.cost * 10000 * 0.002 / 4, area: '1个小地块（大地块1/4）', color: z.c,
        dur: '约' + Math.max(1, Math.round((DURK[tool.key] || 4) / 4)) + '个月', effect: FXK[tool.key] || '辖区发展' }; }
    if (tool.kind === 'point') { const d = POINT[tool.key];
      return { name: d.n, cost: d.cost, maintain: d.cost * 10000 * 0.002, area: '1个小地块', color: d.c,
        dur: '约' + Math.max(1, Math.round((DURK[tool.key] || 8) / 4)) + '个月', effect: FXK[tool.key] || '公共服务保障' }; }
    if (tool.kind === 'line') { const d = LINE[tool.key];
      return { name: d.n, cost: d.cost, maintain: d.cost * 10000 * 0.002, area: '按长度（每格）', color: d.c, perTile: true,
        dur: '按长度', effect: FXK[tool.key] || '交通通达' }; }
    return { name: '拆迁', cost: 0.0005, maintain: 0, area: '1个小地块', color: '#e8b4ae', dur: '即时', effect: '腾退土地再开发' };
  }
  /* 本环节/业务操作（approve 走立项清单，其余选操作→点地块→确认） */
  const PLAN_OPS = {
    resource: [
      { id: 'prescreen', n: '用地预审', target: 'empty', cost: 0.002, fx: { perf: .7, metrics: { eco: .6 } }, desc: '核三区三线与规划符合性' },
      { id: 'comp', n: '征地补偿审核', target: 'farmforest', cost: 0.003, fx: { stable: .9, perf: .6 }, desc: '逐户核面积与补偿标准' },
      { id: 'redline', n: '三区三线核查', target: 'any', cost: 0.001, fx: { perf: .6, metrics: { eco: .8 } }, desc: '红线内建设活动排查' }],
    housing: [
      { id: 'permit', n: '施工许可核发', target: 'built', cost: 0.001, fx: { perf: .8, metrics: { biz: .6 } }, desc: '核图纸审查与资金到位（监管环节，不拍板立项）' },
      { id: 'inspect', n: '质量安全检查', target: 'built', cost: 0.001, fx: { perf: .7, stable: .7 }, desc: '查脚手架、深基坑、塔吊' },
      { id: 'oldtown', n: '老旧小区改造督办', target: 'residential', cost: 0.004, fx: { metrics: { welfare: 1.2 }, stable: .6 }, desc: '管网、加装电梯、停车位' }],
    finance: [
      { id: 'pay', n: '资金拨付审核', target: 'built', cost: 0, fx: { perf: .7, metrics: { fiscal: .7 } }, desc: '对进度、对合同、对验收' },
      { id: 'debt', n: '债务风险排查', target: 'any', cost: 0, fx: { metrics: { fiscal: 1.2 }, exam: .5 }, desc: '隐性债务逐笔登记' },
      { id: 'perfeval', n: '项目绩效评价', target: 'built', cost: 0, fx: { perf: .6, metrics: { fiscal: .8 } }, desc: '花钱必问效' }],
    livelihood: [
      { id: 'school', n: '学校运营督查', target: 'eduRes', cost: 0.001, fx: { metrics: { welfare: 1 }, stable: .5 }, desc: '学位、师资、安全' },
      { id: 'hospital', n: '医院运营督查', target: 'medRes', cost: 0.001, fx: { metrics: { welfare: .9 }, stable: .5 }, desc: '医保基金与诊疗规范' },
      { id: 'job', n: '就业帮扶', target: 'residential', cost: 0.002, fx: { stable: 1, metrics: { welfare: .9 } }, desc: '欠薪治理与岗位对接' },
      { id: 'petition', n: '信访积案化解', target: 'any', cost: 0.001, fx: { stable: 1.1, exam: .5 }, desc: '包案到人，见面谈透' }],
    police: [
      { id: 'handover', n: '移交建设领域线索', target: 'any', cost: 0, fx: { perf: .6, stable: .6 }, desc: '占地/施工纠纷移交属地与主管部门，公安不施工' },
      { id: 'joint', n: '联合检查', target: 'built', cost: 0, fx: { perf: .7, metrics: { security: .8 } }, desc: '与住建/消防联合查重点场所' },
      { id: 'opinion', n: '提出治安意见', target: 'any', cost: 0, fx: { exam: .5, metrics: { security: .6 } }, desc: '对规划布局提治安防控意见' }],
    org: [
      { id: 'inspect', n: '干部考察谈话', target: 'govAny', cost: 0, fx: { perf: .8, exam: .7 }, desc: '个别谈话、民主测评、查档案' },
      { id: 'assess', n: '单位考核督导', target: 'any', cost: 0, fx: { perf: .7, stable: .5 }, desc: '指标核验，防数据注水' }],
    discipline: [
      { id: 'clue', n: '问题线索处置', target: 'any', cost: 0, fx: { perf: .8, exam: .6 }, desc: '谈话函询、初步核实' },
      { id: 'supervise', n: '重点项目监督检查', target: 'built', cost: 0, fx: { perf: .7, metrics: { fiscal: .6 } }, desc: '招投标与资金拨付监督，不能代行业主建设' }],
    local: [
      { id: 'urge', n: '督办事项', target: 'any', cost: 0, fx: { perf: .6, exam: .4 }, desc: '综合协调督查督办' },
      { id: 'research', n: '调研走访', target: 'any', cost: 0, fx: { exam: .6, metrics: { welfare: .5 } }, desc: '摸实情，找短板' }],
  };
  function planOps(scope) { return PLAN_OPS[scope.line] || PLAN_OPS.local; }

  /* 子格迁移与空地保障（老存档兼容） */
  function ensureSub(c) {
    if (c.sub && c.sub.length === c.H && c.sub[0] && c.sub[0].length === c.W) return c;
    c.sub = c.zone.map(row => row.map(z => [z, z, z, z]));
    return c;
  }
  function developable(c, x, y) {
    return c.terr[y][x] === 'empty' && !(c.sub[y][x] || []).some(Boolean);
  }
  function ensureVacancy(c) {
    ensureSub(c);
    const total = c.W * c.H;
    const countEmpty = () => { let n = 0;
      for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) if (developable(c, x, y)) n++;
      return n; };
    const usable = () => { let n = 0;
      for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) {
        const lc = (c.line && c.line[y] && c.line[y][x]) || 'other';
        if (developable(c, x, y) && lc !== 'eco' && lc !== 'farmP') n++;
      } return n; };
    let empty = countEmpty();
    if (empty < total * 0.32 || usable() < 6) {
      const cx = c.W / 2, cy = c.H / 2;
      const cand = [];
      for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) {
        const t = c.terr[y][x], lc = (c.line && c.line[y] && c.line[y][x]) || 'other';
        if ((t === 'forest' || t === 'farm') && !(c.sub[y][x] || []).some(Boolean) && lc !== 'eco' && lc !== 'farmP')
          cand.push([Math.hypot(x - cx, y - cy), x, y]);
      }
      /* 先保中心附近至少6块立即可用，再补足30%（由远及近转换，少动城区边缘） */
      cand.sort((a, b) => a[0] - b[0]);
      for (const [, x, y] of cand) { if (usable() >= 6) break; c.terr[y][x] = 'empty'; }
      cand.sort((a, b) => b[0] - a[0]);
      empty = countEmpty();
      for (const [, x, y] of cand) {
        if (empty >= total * 0.32) break;
        if (c.terr[y][x] !== 'empty') { c.terr[y][x] = 'empty'; empty++; }
      }
    }
    return c;
  }
  function tileInfo(c, x, y, si) {
    const t = c.terr[y][x], subs = (c.sub && c.sub[y][x]) || [null, null, null, null];
    const lc = (c.line && c.line[y] && c.line[y][x]) || 'other';
    const lcName = { urban: '城镇开发边界内', farmP: '永久基本农田', eco: '生态保护红线', other: '一般区域' }[lc];
    const pt = (c.points || []).find(p => p.x === x && p.y === y && (p.si == null || si == null || p.si === si));
    const subName = si == null ? subs.map(z => z && ZONE[z] ? ZONE[z].n : '空').join(' / ')
      : (subs[si] && ZONE[subs[si]] ? ZONE[subs[si]].n : '可开发空地');
    return { terr: t, terrName: (TERRAIN[t] || TERRAIN.empty).n, subs, subName, lc, lcName, point: pt || null,
      text: '(' + x + ',' + y + ')' + (si == null ? ' 大地块' : ' 小地块' + (si + 1)) + ' · ' +
        (si == null ? (TERRAIN[t] || TERRAIN.empty).n + ' · 四小块：' + subName : subName) +
        ' · ' + lcName + (pt ? ' · ' + (POINT[pt.kind] ? POINT[pt.kind].n : pt.kind) : '') };
  }
  function quotaUsed(g) {
    const abs = g.year * 12 + g.month;
    if (!g.buildQuota || g.buildQuota.abs !== abs) g.buildQuota = { abs, used: 0 };
    return g.buildQuota;
  }
  /* 预览校验：合法绿 / 非法红 + 具体原因；确认前绝不扣钱 */
  function validatePlan(g, scope) {
    const c = g.townGrid, lv = g.player.level || 0;
    const bad = reason => ({ ok: false, reason, cost: 0 });
    if (plan.otherLayer) return bad('查看模式：该图层由' + (POSTSYS.LAYER_OWNER[plan.layer] || '主管部门') + '负责，你不能操作');
    if (plan.preview && plan.preview.type === 'approve') return { ok: true, reason: '', cost: 0 };
    const sel = plan.sel;
    if (!sel) return bad('先点选地块');
    const { x, y, si } = sel;
    const info = tileInfo(c, x, y, si);
    const financeCheck = cost => {
      if ((g.finance || 0) < cost) return '财政不够（需 ' + cost.toFixed(3) + ' 亿，余额 ' + (g.finance || 0).toFixed(2) + ' 亿）';
      if (scope.perm === 'organize') {
        const q = quotaUsed(g);
        if (q.used + cost > scope.quota) return '超出乡镇组织额度（本月已用 ' + q.used.toFixed(3) + ' / 额度 ' + scope.quota + ' 亿），大项目须报区县主官决策';
      }
      return '';
    };
    if (plan.op) {
      const op = plan.op;
      const subs = info.subs, hasBuilt = subs.some(Boolean) || !!info.point;
      const hasRes = subs.some(z => z && /^r/.test(z));
      const tgt = op.target;
      if (tgt === 'built' && !hasBuilt) return bad('该地块没有在建/建成项目，无可' + op.n + '（先由主官决策建设，本环节只监管承办）');
      if (tgt === 'residential' && !hasRes) return bad('该地块不是居住用地，' + op.n + '应选住宅小区地块');
      if (tgt === 'eduRes' && !subs.some(z => z === 'a3') && !hasRes) return bad('应选学校（教育用地）或居住地块');
      if (tgt === 'medRes' && !subs.some(z => z === 'a5') && !hasRes) return bad('应选医院（医疗用地）或居住地块');
      if (tgt === 'empty' && !developable(c, x, y)) return bad('该地块已开发或不可开发，用地预审应选空地');
      if (tgt === 'farmforest' && !(info.terr === 'farm' || info.terr === 'forest')) return bad('该地块不是农田/林地，无征地补偿可审核');
      const fc = financeCheck(op.cost || 0);
      if (fc) return bad(fc);
      return { ok: true, reason: '', cost: op.cost || 0, label: op.n };
    }
    const tool = plan.tool;
    if (!tool) return bad('先在底部抽屉选择项目');
    if (!scope.canBuild) return bad('当前岗位无建设权限（' + scope.permName + '），不能施工');
    if (tool.kind === 'line') {
      if (!plan.roadStart) return bad('道路：先点起点，再点终点');
      const pts = lineBetween(plan.roadStart.x, plan.roadStart.y, x, y);
      if (pts.length < 2) return bad('道路太短，再点一个终点');
      const def = LINE[tool.key];
      let cost = pts.length * def.cost;
      pts.forEach(([px2, py2]) => { if (c.terr[py2] && c.terr[py2][px2] === 'water') cost += def.cost; });
      const fc = financeCheck(cost);
      if (fc) return bad(fc);
      return { ok: true, reason: '', cost, label: def.n + ' ' + pts.length + ' 格', pts };
    }
    if (si == null) return bad('再点一下具体小地块（大地块已放大，2×2 四小块可选）');
    if (tool.kind === 'demolish') {
      const hasZone = !!info.subs[si];
      const hasPoint = !!info.point && (info.point.si == null || info.point.si === si);
      const clearTerr = (info.terr === 'forest' || info.terr === 'farm') && !info.subs.some(Boolean);
      if (!hasZone && !hasPoint && !clearTerr) return bad('这小块是空地，没有可拆的');
      if (info.lc === 'eco' && clearTerr && lv < 7) return bad('生态保护红线内林地需副部级以上依法调整，你无权拆除');
      if (info.lc === 'farmP' && clearTerr && lv < 4) return bad('永久基本农田需正处级以上依法调整并占补平衡');
      const cost = clearTerr ? (info.lc === 'eco' ? 0.03 : info.lc === 'farmP' ? 0.01 : 0.002) : 0.0005;
      const fc = financeCheck(cost);
      if (fc) return bad(fc);
      return { ok: true, reason: '', cost, label: '拆迁' + (hasZone ? ZONE[info.subs[si]].n : hasPoint ? POINT[info.point.kind].n : info.terrName), clearTerr };
    }
    /* 分区 / 公共建筑 / 公用设施：小地块施工 */
    if (info.terr === 'water') return bad('水域不能建设（道路跨河可建桥）');
    if (info.terr === 'mtn') return bad('山地不能直接建设');
    if (info.lc === 'eco' && info.terr === 'forest' && lv < 7) return bad('生态保护红线内不得开发（副部级以上依法调整）');
    if (info.lc === 'farmP' && info.terr === 'farm' && lv < 4) return bad('永久基本农田不得占用（正处级以上依法调整并占补平衡）');
    if (info.subs[si]) return bad('该小地块已有「' + ZONE[info.subs[si]].n + '」，需先在拆迁里拆掉');
    if (info.point && (info.point.si == null || info.point.si === si)) return bad('该小地块已有「' + POINT[info.point.kind].n + '」，需先拆迁');
    if (window.B59) { const _b59 = B59.validateExtra(g, scope, x, y, si, 0); if (_b59) return bad(_b59); }
    const def = toolDef(tool);
    let cost = def.cost;
    if (tool.kind === 'zone') {
      if (info.terr === 'forest') cost += def.cost * 0.6;
      if (info.terr === 'farm') cost += def.cost * 1.2;
      if (info.lc === 'farmP' && info.terr === 'farm') cost += def.cost * 4;
      if (info.lc === 'eco' && info.terr === 'forest') cost += def.cost * 10;
    }
    const fc = financeCheck(cost);
    if (fc) return bad(fc);
    return { ok: true, reason: '', cost, label: def.name };
  }
  function snapshotPlan(g) {
    const c = g.townGrid;
    return JSON.parse(JSON.stringify({ finance: g.finance, zone: c.zone, sub: c.sub, terr: c.terr,
      points: c.points || [], roads: c.roads, lines: c.lines || [], occupy: c.occupy || 0,
      history: c.history || [], metrics: g.player.metrics || {}, buildScore: g.buildScore || 0,
      perf: g.player.perf || 0, quota: g.buildQuota || null, approvalDone: g.approvalDone || {},
      mapProjects: g.mapProjects || [], landQuota: g.landQuota || null }));
  }
  function restorePlan(g, s) {
    const c = g.townGrid;
    g.finance = s.finance; c.zone = s.zone; c.sub = s.sub; c.terr = s.terr; c.points = s.points;
    c.roads = s.roads; c.lines = s.lines; c.occupy = s.occupy; c.history = s.history;
    g.player.metrics = s.metrics; g.buildScore = s.buildScore; g.player.perf = s.perf;
    g.buildQuota = s.quota; g.approvalDone = s.approvalDone; g.mapProjects = s.mapProjects || [];
  }
  /* 确认建设/办理：唯一扣钱落格的入口 */
  function confirmPlan(g, scope) {
    const T = m => window.__toast && window.__toast(m);
    const v = validatePlan(g, scope);
    if (!v.ok) { T(v.reason); return false; }
    const c = g.townGrid, sel = plan.sel;
    plan.undo.push(snapshotPlan(g));
    if (plan.undo.length > 20) plan.undo.shift();
    if (plan.preview && plan.preview.type === 'approve') {
      const pr = plan.preview.proj, dec = plan.preview.decision;
      g.approvalDone = g.approvalDone || {};
      g.approvalDone[pr.id] = dec;
      let msg;
      if (dec === 'approve') {
        g.finance = Math.round(((g.finance || 0) - pr.inv * 0.05) * 100) / 100;
        msg = '已批准立项「' + pr.name + '」（投资 ' + pr.inv + ' 亿，财政配套 ' + (pr.inv * 0.05).toFixed(2) + ' 亿）。施工由建设单位组织，你只负责审批监管。';
        POSTSYS.applyFx(g, { perf: .8, metrics: { gdp: 1.2, biz: .8 } });
      } else {
        msg = '已否决立项「' + pr.name + '」：' + pr.flaw + '。';
        POSTSYS.applyFx(g, { perf: .5, metrics: { eco: .8, fiscal: .5, biz: -.4 } });
      }
      c.history.push({ t: 'approve:' + dec, n: 1 });
      plan.preview = null;
      T(msg); if (window.__save) window.__save();
      if (window.__render) window.__render();
      return true;
    }
    if (plan.tool && (plan.tool.kind === 'zone' || plan.tool.kind === 'point') && window.B59) return B59.create(g, scope, v);
    g.finance = Math.round(((g.finance || 0) - v.cost) * 10000) / 10000;
    if (scope.perm === 'organize' && v.cost) quotaUsed(g).used = Math.round((quotaUsed(g).used + v.cost) * 10000) / 10000;
    let msg = '';
    if (plan.op) {
      const fxTxt = POSTSYS.applyFx(g, plan.op.fx);
      c.history.push({ t: 'op:' + plan.op.id, n: 1 });
      msg = plan.op.n + '办结 · ' + fxTxt + (v.cost ? ' · 花费 ' + v.cost.toFixed(3) + ' 亿' : '');
    } else if (plan.tool.kind === 'line') {
      if (plan.tool.key === 'road') c.roads.push(v.pts);
      else { c.lines = c.lines || []; c.lines.push({ kind: plan.tool.key, pts: v.pts }); }
      c.history.push({ t: plan.tool.key, n: v.pts.length });
      linkBuild(g, plan.tool.key, v.pts.length);
      msg = '建成' + v.label + ' · 花费 ' + v.cost.toFixed(3) + ' 亿';
      plan.roadStart = null;
    } else if (plan.tool.kind === 'demolish') {
      const info = tileInfo(c, sel.x, sel.y, sel.si);
      if (info.subs[sel.si]) c.sub[sel.y][sel.x][sel.si] = null;
      if (info.point && (info.point.si == null || info.point.si === sel.si))
        c.points = (c.points || []).filter(p => p !== info.point);
      if (v.clearTerr) c.terr[sel.y][sel.x] = 'empty';
      syncZone(c, sel.x, sel.y);
      c.history.push({ t: 'demolish', n: 1 });
      linkBuild(g, 'demolish', 0.25);
      if (window.RISK && (info.lc === 'eco' || info.lc === 'farmP'))
        RISK.add(g, 'house', '调整' + (info.lc === 'eco' ? '生态红线' : '基本农田'), info.lc === 'eco' ? 0.9 : 0.5);
      msg = v.label + '完成 · 花费 ' + v.cost.toFixed(3) + ' 亿';
    } else if (plan.tool.kind === 'point') {
      c.points = c.points || [];
      c.points.push({ x: sel.x, y: sel.y, si: sel.si, kind: plan.tool.key });
      c.history.push({ t: plan.tool.key, n: 1 });
      linkBuild(g, plan.tool.key, 6);
      msg = '建成' + v.label + ' · 花费 ' + v.cost.toFixed(3) + ' 亿';
    } else {
      const info = tileInfo(c, sel.x, sel.y, sel.si);
      if (info.terr === 'forest' || info.terr === 'farm') {
        c.occupy = (c.occupy || 0) + 0.25;
        if (window.RISK) RISK.add(g, 'house', '占用林地耕地（小地块）', 0.1);
      }
      c.terr[sel.y][sel.x] = 'empty';
      c.sub[sel.y][sel.x][sel.si] = plan.tool.key;
      syncZone(c, sel.x, sel.y);
      c.history.push({ t: plan.tool.key, n: 0.25 });
      linkBuild(g, plan.tool.key, 0.25);
      msg = '建成' + v.label + '（小地块）· 花费 ' + v.cost.toFixed(3) + ' 亿';
    }
    plan.preview = null;
    T(msg);
    if (window.CAREER) CAREER.fxToast(/拆/.test(msg) ? '拆迁完成' : '项目开工 · 建成落格', msg, 'gold');
    if (window.__save) window.__save();
    if (window.__render) window.__render();
    return true;
  }
  function syncZone(c, x, y) {
    const subs = c.sub[y][x];
    c.zone[y][x] = subs.find(Boolean) || null;
  }
  function undoPlan(g) {
    const T = m => window.__toast && window.__toast(m);
    const s = plan.undo.pop();
    if (!s) { T('没有可撤销的建设'); return false; }
    restorePlan(g, s);
    plan.preview = null; plan.roadStart = null;
    T('已撤销上一步，扣款与联动数值已回滚');
    if (window.__save) window.__save();
    if (window.__render) window.__render();
    return true;
  }
  /* 发改立项清单：按年月种子生成，批/否后本月不再重复 */
  function approvalProjects(g) {
    const names = [['新能源产业园', '能耗指标未落实'], ['县域物流枢纽', '与邻县园区重复建设'],
      ['老旧小区改造二期', '居民意愿征集未达三分之二'], ['污水处理厂扩建', '选址压生态红线边角'],
      ['职业教育实训基地', '师资与生源测算偏乐观'], ['农产品冷链中心', '运营主体未明确'],
      ['智慧停车场', '收益测算依赖过高收费'], ['河道综合治理', '防洪影响评价未批']];
    let h = (g.seed || 1) + g.year * 12 + g.month;
    const rnd = () => { h = (h * 1103515245 + 12345) & 0x7fffffff; return h / 0x7fffffff; };
    const idx = names.map((n, i) => i).sort(() => rnd() - 0.5).slice(0, 3);
    return idx.map(i => ({ id: g.year + '-' + g.month + '-' + i, name: names[i][0], flaw: names[i][1],
      inv: Math.round((0.6 + rnd() * 4.4) * 10) / 10 }));
  }

  /* 建设权限三类真玩法: 同一项目流水线 立项→用地→资金(审批岗)→招标→施工协调→验收(承办岗)→竣工;
     建设岗选地决策走建设抽屉。动作真实改变阶段/进度/财政/GDP/考核/风险, 状态存g.permProjects随档保存 */
  const PERM_STAGES = ['待立项审批', '待用地批复', '待资金批复', '待招标', '施工协调中', '待竣工验收', '已竣工', '已否决'];
  function permProjects(g) {
    const key = g.year + '-' + g.month;
    if (!g.permProjects || !g.permProjects.length ||
        (g.permProjects.every(x => x.stage >= 6) && g.permProjMonth !== key)) {
      g.permProjMonth = key;
      const base = approvalProjects(g);
      const stages = [0, 1, 3, 4];
      g.permProjects = base.concat(approvalProjects(Object.assign({}, g, { month: g.month + 1 })).slice(0, 1))
        .map((pr, i) => ({ id: 'pp' + key + '-' + i, name: pr.name, flaw: pr.flaw, inv: pr.inv,
          stage: stages[i], progress: [0, 20, 50, 65][i], risk: 0, returned: false }));
    }
    return g.permProjects;
  }
  function permAct(g, id, act) {
    const pr = permProjects(g).find(x => x.id === id);
    if (!pr || pr.stage >= 6) return { ok: false, msg: '项目已办结' };
    const p = g.player;
    if ((p.ap || 0) < 1) return { ok: false, msg: '行动点不够（需1点）' };
    const scope = window.GOV_SCOPE(g);
    const isApproveAct = ['approve', 'return', 'reject'].includes(act);
    if (isApproveAct && scope.perm !== 'approve') return { ok: false, msg: '只有可审批岗位能批立项/用地/资金' };
    if (!isApproveAct && scope.perm !== 'undertake') return { ok: false, msg: '只有可承办岗位能办招标/施工协调/验收' };
    if (isApproveAct && pr.stage > 2) return { ok: false, msg: '已过审批阶段，转承办环节' };
    if (!isApproveAct && pr.stage < 3) return { ok: false, msg: '还没批完，先等审批环节' };
    p.ap -= 1;
    let msg = '', fx = {};
    if (act === 'approve') {
      const stageName = PERM_STAGES[pr.stage].replace('待', '').replace('审批', '').replace('批复', '');
      pr.stage++; pr.progress = Math.min(95, pr.progress + 18);
      if (pr.stage === 3) { fx = { perf: .8, finance: -Math.round(pr.inv * 10) / 100, metrics: { gdp: 1.0, biz: .8 } }; }
      else fx = { perf: .8, metrics: { gdp: .6, biz: .8 } };
      if (!pr.returned && pr.risk === 0) { pr.risk++; fx.risk = .5; }
      msg = '已批准「' + pr.name + '」' + stageName + '，进入' + PERM_STAGES[pr.stage] + '（进度' + pr.progress + '%）';
    } else if (act === 'return') {
      pr.returned = true; pr.risk = Math.max(0, pr.risk - 1);
      fx = { perf: .4, metrics: { fiscal: .5 } };
      msg = '已退回「' + pr.name + '」补件：' + pr.flaw + '。补正后风险降低，再批更稳';
    } else if (act === 'reject') {
      pr.stage = 7; fx = { perf: .5, metrics: { eco: .8, fiscal: .5, biz: -.4 } };
      msg = '已否决「' + pr.name + '」：' + pr.flaw;
    } else if (act === 'bidOpen' || act === 'bidInvite') {
      pr.stage = 4; pr.progress = Math.min(95, pr.progress + (act === 'bidOpen' ? 15 : 20));
      fx = act === 'bidOpen' ? { perf: .8, metrics: { fiscal: .6, biz: .6 } }
                             : { perf: .4, risk: 1, metrics: { biz: .4 } };
      if (act === 'bidInvite') pr.risk++;
      msg = '「' + pr.name + '」' + (act === 'bidOpen' ? '公开招标完成，中标价合理' : '邀请招标完成，进度快但程序风险+1') + '，进入施工协调（进度' + pr.progress + '%）';
    } else if (act === 'urge' || act === 'mediate') {
      pr.progress = Math.min(95, pr.progress + (act === 'urge' ? 25 : 18));
      fx = act === 'urge' ? { perf: .7, finance: -Math.round(pr.inv * 5) / 100, metrics: { gdp: .8 } }
                          : { perf: .6, stable: 1, metrics: { welfare: .5 } };
      if (pr.progress >= 85) pr.stage = 5;
      msg = '「' + pr.name + '」' + (act === 'urge' ? '督办施工进度' : '协调施工矛盾') + '，进度' + pr.progress + '%' + (pr.stage === 5 ? '，进入待竣工验收' : '');
    } else if (act === 'accept') {
      pr.stage = 6; pr.progress = 100;
      fx = { perf: 1, metrics: { gdp: 1.5, welfare: .8, biz: .6 } };
      msg = '「' + pr.name + '」严格验收通过，已竣工投用（投资' + pr.inv + '亿）';
    } else if (act === 'rectify') {
      pr.progress = Math.max(50, pr.progress - 10); pr.risk = Math.max(0, pr.risk - 1); pr.returned = true;
      fx = { perf: .5, metrics: { eco: .5 } };
      msg = '「' + pr.name + '」验收发现问题，限期整改（进度回落至' + pr.progress + '%，整改后可再验收）';
    } else return { ok: false, msg: '未知动作' };
    if (window.SCENE_ANIM && (act === 'bidOpen' || act === 'bidInvite')) SCENE_ANIM.play(g, 'groundbreaking', { proj: pr.name });
    if (window.SCENE_ANIM && act === 'accept') SCENE_ANIM.play(g, 'ribbon', { proj: pr.name });
    const fxTxt = POSTSYS.applyFx(g, fx);
    if (g.townGrid) { g.townGrid.history = g.townGrid.history || []; g.townGrid.history.push({ t: 'perm:' + act, n: 1 }); }
    if (window.__save) window.__save();
    return { ok: true, msg: msg + ' · ' + fxTxt, stage: pr.stage, progress: pr.progress };
  }
  window.__permProjects = permProjects;
  window.__permAct = permAct;
  function permQueueHTML(g, scope) {
    const list = permProjects(g);
    const mine = scope.perm === 'approve' ? list.filter(x => x.stage <= 2)
               : scope.perm === 'undertake' ? list.filter(x => x.stage >= 3 && x.stage <= 5) : [];
    const others = list.filter(x => !mine.includes(x));
    const btns = pr => {
      if (scope.perm === 'approve' && pr.stage <= 2)
        return `<button class="btn sm" data-permact="${pr.id}:reject">否决</button>
          <button class="btn sm" data-permact="${pr.id}:return">退回补件</button>
          <button class="btn sm primary" data-permact="${pr.id}:approve">批准${['立项','用地','资金'][pr.stage]}</button>`;
      if (scope.perm === 'undertake' && pr.stage === 3)
        return `<button class="btn sm" data-permact="${pr.id}:bidInvite">邀请招标</button>
          <button class="btn sm primary" data-permact="${pr.id}:bidOpen">公开招标</button>`;
      if (scope.perm === 'undertake' && pr.stage === 4)
        return `<button class="btn sm" data-permact="${pr.id}:mediate">协调矛盾</button>
          <button class="btn sm primary" data-permact="${pr.id}:urge">督办进度</button>`;
      if (scope.perm === 'undertake' && pr.stage === 5)
        return `<button class="btn sm" data-permact="${pr.id}:rectify">限期整改</button>
          <button class="btn sm primary" data-permact="${pr.id}:accept">严格验收</button>`;
      return '<span class="tag">' + PERM_STAGES[pr.stage] + '</span>';
    };
    const row = pr => `<div class="planProj">
        <div class="grow"><b>${pr.name}</b> <span class="tag">${PERM_STAGES[pr.stage]}</span>
        <div class="sm dim">总投资 ${pr.inv} 亿 · 进度 ${pr.progress}%${pr.risk ? ' · 风险' + pr.risk : ''} · ${pr.flaw}</div>
        <div class="prog" style="height:5px;margin-top:3px"><i style="width:${pr.progress}%"></i></div></div>
        ${btns(pr)}</div>`;
    return `<div class="planOps" id="permQueue">
      <div class="planOpsHd"><b>${scope.perm === 'approve' ? '待批项目队列（可审批）' : '承办事务队列（可承办）'}</b>
      <span class="sm dim">${scope.perm === 'approve'
        ? '批立项→批用地→批资金，批准推进项目进度，退回补件降风险，否决止损。每件1行动点。'
        : '招标→施工协调→竣工验收，推进项目阶段与进度。每件1行动点。'}</span></div>
      ${mine.length ? mine.map(row).join('') : '<p class="sm dim" style="margin:4px 2px">本环节暂无待办项目，等上一环节流转或下月新项目。</p>'}
      ${others.length ? '<div class="sm dim" style="margin:6px 2px 2px">其他环节项目（只看进度）：</div>' + others.map(row).join('') : ''}
    </div>`;
  }


  /* ================= B59 建设与地图联动 =================
     地块4属性(用地性质/面积/权属/现状) + 项目7阶段(立项→用地→许可→开工→在建→竣工→运营)
     落图标记; 阶段由岗位审批按钮 + 推进一月推进, 不自动跳过; 竣工才落格计入城市数据。 */
  const B59 = (function () {
    const STAGES = ['立项', '用地', '许可', '开工', '在建', '竣工', '运营'];
    const ICON = ['立', '地', '许', '开', '建', '竣', '营'];
    const fmt = v => (v == null || !isFinite(v)) ? '—' : (Math.round(v * 1000) / 1000);
    const hash = (x, y, si) => ((x * 73856093) ^ (y * 19349663) ^ (((si || 0) + 1) * 83492791)) >>> 0;
    const abs = g => (g.year || 2024) * 12 + (g.month || 1);
    function parcel(c, x, y, si) {
      if (!c || !c.terr[y] || c.terr[y][x] == null) return null;
      const t = c.terr[y][x], subs = (c.sub && c.sub[y][x]) || [null, null, null, null];
      const z = si == null ? subs.find(Boolean) : subs[si];
      const lc = (c.line && c.line[y] && c.line[y][x]) || 'other';
      const h = hash(x, y, si);
      const planned = ['工业', '商业', '居住', '公共', '绿地'][h % 5];
      const nature = z && ZONE[z] ? ZONE[z].cat : t === 'farm' ? '绿地' : t === 'forest' ? '绿地'
        : t === 'water' ? '公共' : t === 'mtn' ? '绿地' : planned;
      const ownership = ['国有', '国有', '集体', '国有', '已出让'][h % 5];
      const status = z ? '既有建筑' : (h % 11 === 0 && t === 'empty') ? '违建' : '空地';
      const areaMu = si == null ? 60 : 15;
      const restrict = [];
      if (lc === 'farmP') restrict.push('永久基本农田：不得占用建设（正处级以上依法调整并占补平衡）');
      if (lc === 'eco') restrict.push('生态保护红线：不得开发建设（副部级以上依法调整）');
      if (t === 'water') restrict.push('水域：不能建设');
      if (t === 'mtn') restrict.push('山地：不能直接建设');
      if (status === '违建') restrict.push('现状违建：须先依法拆除腾退');
      if (status === '既有建筑') restrict.push('已被占用：已有建筑，须先拆迁');
      if (ownership === '集体' && h % 3 === 0) restrict.push('权属不明：集体土地权属有争议，须先确权/征收');
      if (ownership === '已出让' && status === '空地') restrict.push('已出让未开发：须先依法收回或协商置换');
      const canTypes = { '工业': ['工业厂房', '物流仓储'], '商业': ['商业设施', '商务办公'],
        '居住': ['居住小区'], '公共': ['学校', '医院', '行政办公'], '绿地': ['公园绿地', '广场'] }[nature] || ['—'];
      return { nature, planned: !z && t === 'empty', areaMu, ownership, status, restrict, canTypes, lc, terr: t };
    }
    function list(g) { return (g.mapProjects = g.mapProjects || []); }
    function projAt(g, x, y, si) {
      return list(g).find(p => p.x === x && p.y === y && p.si === si && p.stage < 6) || null;
    }
    function landUsed(g) {
      return list(g).filter(p => p.startYear === g.year).reduce((s, p) => s + (p.areaMu || 15), 0);
    }
    /* 立项校验: 财政/用地指标/债务率/环评信访风险/地块限制; 返回 '' 可建, 否则原因 */
    function validateExtra(g, scope, x, y, si, cost) {
      const c = g.townGrid, pa = parcel(c, x, y, si);
      if (!pa) return '地块数据缺失（—），无法立项';
      if (projAt(g, x, y, si)) return '该地块已有在建项目「' + projAt(g, x, y, si).name + '」（' + STAGES[projAt(g, x, y, si).stage] + '阶段），已被占用';
      const hard = pa.restrict.filter(r => !/基本农田|生态保护红线/.test(r) ||
        (/基本农田/.test(r) && (g.player.level || 0) < 4) || (/生态保护红线/.test(r) && (g.player.level || 0) < 7));
      if (hard.length) return hard[0];
      if ((g.finance || 0) <= 0) return '财政余额为负/为零（' + fmt(g.finance) + '亿），不得开工立项，先恢复财政';
      if (landUsed(g) + pa.areaMu > 300) return '年度用地指标不足（已用' + landUsed(g) + '/300亩，本项目需' + pa.areaMu + '亩）';
      try { const dr = cityStats(g).debtRate; if (isFinite(dr) && dr >= 95) return '债务率已达上限（' + Math.round(dr) + '%≥95%），暂停新立项'; } catch (e) {}
      return '';
    }
    function event(g, title, detail) {
      g.b59Events = g.b59Events || [];
      g.b59Events.unshift({ title, detail, date: g.year + '/' + g.month });
      if (g.b59Events.length > 30) g.b59Events.pop();
      g.busy = g.busy || { pending: 0 }; g.busy.pending = Math.min(24, (g.busy.pending || 0) + 1);
      if (window.__addNews) try { __addNews(title + '：' + detail); } catch (e) {}
    }
    /* 确认建设 = 立项落图(唯一扣款点); 连点/重复地块只建1个只扣1次 */
    function create(g, scope, v) {
      const T = m => window.__toast && window.__toast(m);
      const sel = plan.sel, c = g.townGrid;
      if (plan._b59lock && Date.now() - plan._b59lock < 800) { T('正在立项，请勿重复点击'); return false; }
      const ex = projAt(g, sel.x, sel.y, sel.si);
      if (ex) { T('该地块已有项目「' + ex.name + '」，不重复立项、不重复扣款'); return false; }
      const bad = validateExtra(g, scope, sel.x, sel.y, sel.si, v.cost);
      if (bad) { T(bad); return false; }
      plan._b59lock = Date.now();
      plan.undo.push(snapshotPlan(g)); if (plan.undo.length > 20) plan.undo.shift();
      g.finance = Math.round(((g.finance || 0) - v.cost) * 10000) / 10000;
      if (scope.perm === 'organize' && v.cost) quotaUsed(g).used = Math.round((quotaUsed(g).used + v.cost) * 10000) / 10000;
      const pa = parcel(c, sel.x, sel.y, sel.si);
      const pr = { id: 'mp' + abs(g) + '-' + sel.x + '-' + sel.y + '-' + sel.si,
        name: v.label, kind: plan.tool.kind, key: plan.tool.key, x: sel.x, y: sel.y, si: sel.si,
        scopeKey: c.scopeKey || '', stage: 0, progress: 0, cost: v.cost, areaMu: pa.areaMu,
        nature: pa.nature, startAbs: abs(g), stageAbs: abs(g), startYear: g.year,
        taxMonthly: Math.round(v.cost * 0.02 * 10000) / 10000, jobs: Math.round(v.cost * 4000),
        overdue: false, complained: false };
      list(g).push(pr);
      c.history = c.history || []; c.history.push({ t: 'b59:立项:' + pr.key, n: 1 });
      const risk = pa.nature === '工业' ? '环评与信访风险：工业项目须同步办环评、公示征求周边意见' : '';
      if (risk) event(g, '项目环评信访提示', '「' + pr.name + '」' + risk);
      T('已立项「' + pr.name + '」落图（灰点·立项阶段），扣款 ' + fmt(v.cost) + ' 亿；后续用地→许可→开工须逐阶段审批，推进一月推进在建进度');
      if (window.__save) window.__save();
      if (window.__render) window.__render();
      setTimeout(()=>{if(window.__centerTile)__centerTile(pr.x,pr.y,44);if(window.__planDraw)__planDraw()},80); /* B63MOBILE2 施工格居中 */
      return true;
    }
    /* 阶段审批权限: 主官决策/发改审批/承办办理/无权限灰显 */
    function actPerm(scope, stage) {
      const need = [['decide', 'organize', 'approve'], ['decide', 'approve', 'undertake'], ['decide', 'undertake', 'approve'],
        ['decide', 'organize', 'undertake']][stage] || []; /* B59C */
      if (need.includes(scope.perm)) return { ok: true, label: ['批准用地（征收/供地）', '核发许可（规划/施工）', '批准开工', '开工建设'][stage] };
      const who = ['需主官决策或发改审批', '需发改审批/承办办理用地', '需承办核发许可', '需主官决策开工'][stage] || '无权限';
      return { ok: false, label: who, reason: scope.perm === 'none' ? '岗位无建设权限（' + who + '）' : who + '，当前岗位为' + scope.permName };
    }
    function act(g, id) {
      const T = m => window.__toast && window.__toast(m);
      const pr = list(g).find(p => p.id === id);
      if (!pr || pr.stage >= 4) { T('该阶段只能靠推进一月推进进度，不能手动跳过'); return false; }
      const scope = window.GOV_SCOPE(g), ap = actPerm(scope, pr.stage);
      if (!ap.ok) { T('越权拦截：' + ap.reason); return false; }
      if (pr.stage === 3 && (g.finance || 0) < 0) { T('财政为负（' + fmt(g.finance) + '亿），不得开工'); return false; }
      pr.stage++; pr.stageAbs = abs(g);
      if (pr.stage === 4) pr.progress = Math.max(pr.progress, 5);
      T('「' + pr.name + '」进入' + STAGES[pr.stage] + '阶段' + (pr.stage === 4 ? '（进度' + pr.progress + '%，推进一月推进）' : ''));
      if (window.__save) window.__save();
      if (window.__render) window.__render();
      return true;
    }
    function complete(g, pr) {
      const c = g.townGrid; if (!c || !c.sub[pr.y]) return;
      if (pr.kind === 'point') { c.points = c.points || [];
        if (!c.points.some(p => p.x === pr.x && p.y === pr.y && p.si === pr.si))
          c.points.push({ x: pr.x, y: pr.y, si: pr.si, kind: pr.key }); }
      else { c.terr[pr.y][pr.x] = 'empty'; c.sub[pr.y][pr.x][pr.si] = pr.key; syncZone(c, pr.x, pr.y); }
      linkBuild(g, pr.key, pr.kind === 'point' ? 6 : 0.25);
    }
    /* 月结: 在建进度/利息/投诉事件/竣工落格/运营回流; 每月只跑一次 */
    function tick(g) {
      if (!g || !g.player) return;
      const a = abs(g);
      if (g.__b59TickAbs === a) return; g.__b59TickAbs = a;
      list(g).forEach(pr => {
        const inStage = a - (pr.stageAbs || a);
        if (pr.stage < 4 && inStage >= 3 && !pr.overdue) { pr.overdue = true;
          event(g, '项目超期警示', '「' + pr.name + '」在' + STAGES[pr.stage] + '阶段已停留' + inStage + '个月，地图红点警示，请督办审批'); }
        if (pr.stage === 4) {
          pr.progress = Math.min(100, pr.progress + 34);
          const interest = Math.round(pr.cost * 0.004 * 10000) / 10000;
          g.finance = Math.round(((g.finance || 0) - interest) * 10000) / 10000;
          pr.lastInterest = interest;
          if (!pr.complained && pr.nature === '工业') { pr.complained = true;
            event(g, '群众投诉待办', '「' + pr.name + '」施工噪声/扬尘投诉进入政务待办，请协调处置'); }
          if (pr.progress >= 100) { pr.stage = 5; pr.stageAbs = a; complete(g, pr);
            event(g, '项目竣工', '「' + pr.name + '」竣工落格，计入城市数据；下月转运营回流税收就业'); }
        } else if (pr.stage === 5 && a > pr.stageAbs) {
          pr.stage = 6; pr.stageAbs = a;
        } else if (pr.stage === 6) {
          g.finance = Math.round(((g.finance || 0) + pr.taxMonthly) * 10000) / 10000;
          pr.lastTax = pr.taxMonthly;
          const M = g.player.metrics = g.player.metrics || {};
          M.welfare = Math.max(0, Math.min(100, (M.welfare || 50) + 0.05));
          M.fiscal = Math.max(0, Math.min(100, (M.fiscal || 50) + 0.05));
        }
      });
    }
    function cardHTML(g, scope) { /* B63S2 地块卡图C字段顺序 */
      if (!plan.sel) return '';
      const c = g.townGrid, { x, y, si } = plan.sel, pa = parcel(c, x, y, si);
      if (!pa) return '<div class="sm">地块数据：—</div>';
      const pr = projAt(g, x, y, si) || list(g).find(p => p.x === x && p.y === y && p.si === si);
      const h = hash(x, y, si);
      const z = si == null ? (c.sub[y][x]||[]).find(Boolean) : c.sub[y][x][si];
      const terrName = {water:'水域',forest:'林地',mtn:'山地',farm:'耕地',empty:'建设用地'}[pa.terr] || '建设用地';
      const elev = pa.terr==='mtn' ? 180+h%220 : pa.terr==='water' ? 2+h%8 : 12+h%90;
      const EW=['建设大道','人民街','解放大道','中山街','迎宾大道','幸福街','滨河大道','学府街'];
      const NS=['宪治路','梧桐路','盘龙路','迎春路','育才路','平安路','兴业路','文昌路'];
      const road = Math.abs(y-Math.floor(c.H/2))<=Math.abs(x-Math.floor(c.W/2))
        ? EW[Math.abs(Math.round(y/5))%EW.length] : NS[Math.abs(Math.round(x/5))%NS.length];
      const dir = ['南','北','东','西'][h%4], no = 1+(h%180);
      const form = z&&ZONE[z] ? ZONE[z].n : {'居住':'高密度住宅','商业':'商业设施','工业':'工业厂房','公共':'公共设施','绿地':'公园绿地'}[pa.nature]||pa.nature;
      const traded = pa.ownership==='已出让' || !!z || !!pr;
      const cells = si==null?4:1, priceWan = Math.round(pa.areaMu*(18+h%40)*10)/10;
      let dev, projName='';
      if (pr && pr.stage<5) dev='在建';
      else if (pr) { dev='已建成'; projName=pr.name; }
      else if (z) { dev='已建成'; projName=(ZONE[z]&&ZONE[z].n)||form; }
      else if (pa.ownership==='已出让') dev='已出让未建';
      else dev='未利用地';
      const cap = {'居住':18000,'商业':6000,'工业':4500,'公共':9000,'绿地':3000}[pa.nature]||2000;
      const parcelNo = 'ZD-'+String(x).padStart(2,'0')+String(y).padStart(2,'0')+'-'+((si==null?0:si)+1);
      let html = '<div class="b63Parcel" id="b63Parcel"><span class="tagView">查看</span><h3>地块信息</h3>' +
        (scope.perm==='none' ? '<div class="b63NoPerm">本岗位无建设权限：不显示建造与拆除按钮</div>' : '') +
        '<div class="row">坐标：(' + x + ', ' + y + ')</div>' +
        '<div class="row">海拔：' + elev + ' 米</div>' +
        '<div class="row">地形：' + terrName + '</div>' +
        '<div class="row">宗地：' + road + dir + ' ' + no + ' 号（' + dev + ' · ' + form + ' · ' + (traded?'已成交':'未成交') + '）</div>' +
        '<div class="row">宗地面积：' + cells + ' 格 · ' + fmt(pa.areaMu) + ' 亩 · 成交 ' + priceWan.toFixed(1) + ' 万</div>' +
        '<div class="row">开发状态：<span style="color:#3f7d5c">' + dev + (projName?'「'+projName+'」':'') + '</span></div>' +
        '<div class="row">建成容量：容纳约 ' + cap.toLocaleString() + ' 人</div>' +
        '<div class="row sm">宗地编号：' + parcelNo + ' · 用地性质：' + (pa.planned?'规划·':'') + pa.nature +
        ' · 权属：' + pa.ownership + ' · 现状：' + pa.status + '</div>' +
        '<div class="row sm">可建项目类型：' + pa.canTypes.join('、') +
        (pa.restrict.length ? ' · <span style="color:#a5463e">限制：' + pa.restrict.join('；') + '</span>' : ' · <span style="color:#3f7d5c">无限制，可立项</span>') +
        (scope.perm==='none' ? ' · 用地指标：本岗位不参与' : ' · 年度用地指标已用 ' + landUsed(g) + '/300亩') + '</div>';
      if (pr) {
        const ap = pr.stage < 4 ? actPerm(scope, pr.stage) : null;
        html += '<div class="row sm"><b>项目「' + pr.name + '」</b> · 阶段：' + STAGES[pr.stage] +
          (pr.stage===4?'（进度'+pr.progress+'%）':'') + (pr.overdue&&pr.stage<5?' <span style="color:#a5463e">超期警示</span>':'') +
          ' · 投资' + fmt(pr.cost) + '亿' + (pr.stage===6?' · 月税收回流'+fmt(pr.taxMonthly)+'亿 · 就业约'+fmt(pr.jobs)+'人':'') +
          (ap ? '<br><button class="btn sm primary" data-b59act="' + pr.id + '" style="min-height:44px" ' +
            (ap.ok?'':'disabled title="'+ap.reason+'"') + '>' + ap.label + '</button>' +
            (ap.ok?'':' <span style="color:#a5463e">'+ap.reason+'</span>') : '') + '</div>';
      }
      html += scope.perm==='none'
        ? '<div class="acts"><button class="btn" data-b63parcel="clue">移交线索</button><button class="btn" data-b63parcel="check">联合检查</button><button class="btn" data-b63parcel="opinion">提出意见</button></div>'
        : '<div class="row" style="margin-top:6px"><button class="btn" data-b63parcel="manage" style="min-height:44px">管理宗地</button></div>';
      html += '<button class="closeBtn" data-b63parcel="close">关闭</button></div>';
      return html;
    }
    function drawMarkers(ctx, P, S, g) { /* B63MOBILE 建造可见: 黄斜纹+工期条/建成色块 */
      list(g).forEach(pr => {
        if (pr.scopeKey && g.townGrid && pr.scopeKey !== g.townGrid.scopeKey) return;
        const bp = P(pr.x, pr.y), bw = Math.max(18, S); /* B63MOBILE2 整格斜纹 */
        if (pr.stage < 5) {
          ctx.save(); ctx.beginPath(); ctx.rect(bp[0], bp[1], bw, bw); ctx.clip();
          ctx.fillStyle = 'rgba(255,193,7,.55)'; ctx.fillRect(bp[0], bp[1], bw, bw);
          ctx.strokeStyle = '#e65100'; ctx.lineWidth = 2;
          for (let d = -bw; d < bw * 2; d += 7) { ctx.beginPath();
            ctx.moveTo(bp[0] + d, bp[1] + bw); ctx.lineTo(bp[0] + d + bw, bp[1]); ctx.stroke(); }
          ctx.restore();
          ctx.strokeStyle = '#e65100'; ctx.lineWidth = 2; ctx.strokeRect(bp[0] + 1, bp[1] + 1, bw - 2, bw - 2);
          const pct = pr.stage === 4 ? pr.progress : (pr.stage + 1) * 12;
          ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(bp[0], bp[1] + bw - 7, bw, 6);
          ctx.fillStyle = '#e65100'; ctx.fillRect(bp[0], bp[1] + bw - 7, bw * Math.min(100, pct) / 100, 6);
          ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(bp[0] + bw/2 - 34, bp[1] - 18, 68, 15); ctx.fillStyle = '#7a2b00'; ctx.font = '700 ' + Math.max(9, S * .22) + 'px "Microsoft YaHei"';
          ctx.textAlign = 'center'; ctx.fillText('施工中' + pct + '%', bp[0] + bw / 2, bp[1] - 3);
        } else {
          ctx.fillStyle = pr.stage === 5 ? '#5C6BC0' : '#2e7d6b';
          ctx.fillRect(bp[0] + 2, bp[1] + 2, bw - 4, bw - 4);
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(bp[0] + 2, bp[1] + 2, bw - 4, bw - 4);
        }
      });
      list(g).forEach(pr => {
        if (pr.scopeKey && g.townGrid && pr.scopeKey !== g.townGrid.scopeKey) return;
        const sx = pr.x + (pr.si % 2) * .5 + .25, sy = pr.y + Math.floor(pr.si / 2) * .5 + .25;
        const p = P(sx, sy);
        const col = (pr.overdue && pr.stage < 5) ? '#c0392b' : pr.stage === 0 ? '#8a8a8a'
          : pr.stage < 4 ? '#c99a2b' : pr.stage === 4 ? '#e07b2a' : pr.stage === 5 ? '#3f7d5c' : '#2e7d6b';
        ctx.fillStyle = col; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p[0], p[1] - Math.max(10, S * .35), Math.max(9, S * .28), 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '700 ' + Math.max(9, S * .26) + 'px "Microsoft YaHei"'; ctx.textAlign = 'center';
        ctx.fillText(pr.stage === 4 ? pr.progress + '%' : ICON[pr.stage], p[0], p[1] - Math.max(10, S * .35) + Math.max(3, S * .09));
      });
    }

    function dashboardHTML(g, scope, st) {
      const p = g.player || {}, pos = p.position || {};
      const ev = (g.b59Events || [])[0];
      const news = (g.news || [])[0];
      const active = list(g).filter(x => x.stage < 6).length;
      const card = (t, body) => '<div style="flex:1;min-width:100px;background:#fffdf8;border:1px solid var(--line);border-radius:10px;padding:7px 9px">' +
        '<div class="sm dim">' + t + '</div><div class="sm" style="line-height:1.65">' + body + '</div></div>';
      const isChief = scope.perm === 'decide';
      let chiefName = '—', chiefTitle = '';
      if (!isChief) { try { const info = window.RELMAP && RELMAP.playerInfo(g);
          const team = window.REG && info && REG.team(g, info.scope, info.prov, info.city, info.county);
          const H = team && REG.deptHead(g, info.scope, info.area, info.path, info.dept, team.byKey);
          if (H && H.name && H.name !== p.name && H.name !== '空缺') { chiefName = H.name; chiefTitle = H.title || ''; }
          else { const L = window.RELMAP && RELMAP.leaderOf(g, { personId: 'player', isPlayer: true });
            if (L && L.name && L.name !== p.name) { chiefName = L.name; chiefTitle = L.title || ''; } }
        } catch (e) {} }
      const quotaTxt = scope.perm === 'none' ? '用地指标：本岗位不参与' : '用地指标 ' + landUsed(g) + '/300亩';
      return '<div id="b59Dash" style="display:flex;gap:8px;padding:8px 10px 0;flex-wrap:wrap">' +
        card('辖区', '<b>' + scope.name + '</b><br>全境人口（地图网格示意） ' + fmt(st && st.pop / 10000) + '万 · 全境GDP（地图网格示意） ' + fmt(st && st.gdp) + '亿<br>财政余额(全辖区) ' + fmt(g.finance) + '亿 · 空地 ' + fmt(st && st.emptyPct) + '%') +
        card(isChief ? '主官（你）' : '本单位主官', isChief
          ? '<b>' + (p.name || '—') + '</b> · ' + (pos.title || '—') + '<br>' + scope.permName + '<br>在建项目 ' + active + ' 个 · ' + quotaTxt
          : '<b>' + chiefName + '</b>' + (chiefTitle ? ' · ' + chiefTitle : '') + '<br>你：' + (p.name || '—') + ' · ' + (pos.title || '—') + '（' + scope.permName + '）<br>在建项目 ' + active + ' 个 · ' + quotaTxt) +
        card('事件', '政务待办 ' + fmt(g.busy && g.busy.pending) + ' 件<br>' +
          (ev ? '<b>' + ev.title + '</b>：' + ev.detail : news ? news.t : '暂无新事件')) +
        '</div>';
    }
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('#planConfirm');
      if (!btn || btn.disabled || !window.G) return;
      if (!plan.tool || (plan.tool.kind !== 'zone' && plan.tool.kind !== 'point') || plan.op) return;
      var scope = window.GOV_SCOPE(window.G);
      if (!scope.canBuild) return;
      var v = validatePlan(window.G, scope);
      if (!v.ok) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      create(window.G, scope, v);
    }, true);
    const _ft = window.__financeTick;
    if (_ft && !_ft.__b59) { const w = function (g) { const r = _ft(g); try { tick(g); } catch (e) {} return r; };
      w.__b59 = 1; window.__financeTick = w; }
    window.__plan = plan;
    return { STAGES, parcel, list, projAt, landUsed, validateExtra, create, act, actPerm, tick, cardHTML, drawMarkers, event, dashboardHTML }; /* B59B */
  })();
  window.B59 = B59;

  function planDrawerHTML(g, scope) {
    if (scope.perm === 'approve') return permQueueHTML(g, scope);
    if (!scope.canBuild) {
      const ops = planOps(scope);
      const note = scope.perm === 'undertake'
        ? '本环节操作：只承担' + scope.lineName + '职责，不能替地方主官拍板项目，也不能分区施工。'
        : '无建设权限：不显示建设/分区按钮。' + (scope.line === 'police'
          ? '发现建设领域问题只能移交线索、联合检查或提出意见，不能直接施工。'
          : scope.line === 'discipline' ? '只能监督检查，不能代行业主建设职责。'
          : '打开地图默认进入本岗位业务图层，其他图层可查看不能操作。');
      return (scope.perm === 'undertake' ? permQueueHTML(g, scope) : '') + `<div class="planOps" id="planOps">
        <div class="planOpsHd"><b>${scope.perm === 'undertake' ? '本环节操作' : '业务操作'}</b><span class="sm dim">${note}</span></div>
        <div class="planToolGrid">
          ${ops.map(op => `<button class="planTool${plan.op && plan.op.id === op.id ? ' on' : ''}" data-planop="${op.id}">
            <b>${op.n}</b><span>${op.desc}${op.cost ? ' · ' + op.cost.toFixed(3) + '亿' : ''}</span></button>`).join('')}
        </div>
        <div class="planOpsFt"><span class="sm dim">选操作 → 点地块预览 → 确认办理</span>
          <button class="btn sm" id="planUndo" ${plan.undo.length ? '' : 'disabled'}>撤销上一步</button></div>
      </div>`;
    }
    const tools = planTools(plan.cat, scope);
    const q = scope.perm === 'organize' ? quotaUsed(g) : null;
    return `<div class="planDrawer ${plan.drawer}" id="planDrawer">
      <div class="planDrawerHd">
        <button class="btn primary" id="planBuildBtn" style="min-height:44px;flex:1">建设${plan.drawer === 'collapsed' ? ' ▲' : plan.drawer === 'half' ? '（半开）▲' : '（全开）▼'}</button>
        <button class="btn" id="planUndo" style="min-height:44px" ${plan.undo.length ? '' : 'disabled'}>撤销上一步</button>
        <button class="btn" id="planCancelTool" style="min-height:44px" ${plan.tool ? '' : 'disabled'}>取消</button>
      </div>
      ${q ? `<div class="sm dim" style="padding:4px 10px 0">乡镇组织额度：本月已用 ${q.used.toFixed(3)} / ${scope.quota} 亿，大项目须报区县主官决策</div>` : ''}
      <div class="planDrawerBody">
        <div class="planCats">${PLAN_CATS.map(([k, n]) =>
          `<button data-plancat="${k}" class="${plan.cat === k ? 'on' : ''}">${n}</button>`).join('')}</div>
        <div class="planToolGrid">
          ${tools.map(t => { const d = toolDef(t); const on = plan.tool && plan.tool.kind === t.kind && plan.tool.key === t.key;
            return `<button class="planTool${on ? ' on' : ''}" data-plantool="${t.kind}:${t.key}">
              <i style="background:${d.color}"></i><b>${d.name}</b>
              <span>造价${d.perTile ? d.cost.toFixed(3) + '亿/格' : d.cost.toFixed(3) + '亿'} · 工期${d.dur} · 占地${d.area}</span>
              <span>效果 ${d.effect} · 维护${d.maintain.toFixed(2)}万/月</span></button>`; }).join('')
          || '<p class="sm dim" style="margin:2px">本岗位额度内此分类暂无可开工项目（规划说明：大项目须报区县主官决策），工程列表见下方。</p>'}
        </div>
        <p class="sm dim" style="margin:6px 2px 2px">单指拖动只移动地图，双指缩放；单击选地块（自动放大到2×2小地块），长按打开建设菜单。选中项目进选址模式，点小地块看绿/红可建预览，确认前不扣款；确认开工扣款进工程列表（筹资→招标→施工→竣工验收），推进一月推进进度，竣工计入GDP/财政/排行。道路点起点→点终点→确认。</p>
      </div>
    </div>`;
  }

  window.renderCityPlanner = function (g) {
    if (nationMode && (g.player.level || 0) >= 4) return renderNation(g);
    const scope = window.GOV_SCOPE(g);
    if (!g.townGrid || g.townGrid.scopeKey !== scope.key || g.townGrid.W !== scope.w) {
      g.townGrid = genCity(g, scope);
      view.init = false;
    }
    ensureVacancy(g.townGrid);
    const p = g.player, lv = p.level || 0, c = g.townGrid, st = cityStats(g);
    const lineKey = scope.line + ':' + scope.perm;
    if (plan.lineKey !== lineKey) {
      plan.lineKey = lineKey; plan.layer = scope.defaultLayer || (POSTSYS.LINES[scope.line] || {}).def;
      plan.otherLayer = false; plan.tool = null; plan.op = null; plan.preview = null; plan.sel = null; plan.roadStart = null;
    }
    if (!plan.layer) plan.layer = (POSTSYS.LINES[scope.line] || {}).def || '建设';
    const ownLayers = (POSTSYS.LINES[scope.line] || {}).layers || ['建设'];
    const allLayers = [];
    POSTSYS.LINE_ORDER.forEach(k => (POSTSYS.LINES[k].layers || []).forEach(l => { if (!allLayers.includes(l)) allLayers.push(l); }));
    const otherLayers = allLayers.filter(l => !ownLayers.includes(l));
    const money2 = v => v >= 10000 ? (v / 10000).toFixed(2) + '亿' : Math.round(v) + '万';
    const fs = document.body.classList.contains('planFS');
    return `<div class="card planCard mapLayer" id="planCard" style="padding:0;overflow:hidden">
      <div class="planStrip b63Top" id="b63Top">
        <span class="b63Title">${scope.name} · ${(p.position && p.position.title) || RN(lv)}</span>
        <span>${g.year}.${String(g.month).padStart(2, '0')}</span>
        <span>财政 <b style="color:#3f7d5c">${money2((g.finance || 0) * 10000)}</b></span>
        <span class="b63Fold">人口 <b>${(st.pop / 10000).toFixed(2)}万</b></span>
        <span class="b63Fold b63Gdp">GDP <b style="color:#a5463e">${st.gdp.toFixed(2)}亿</b></span>
        ${lv >= 4 ? '<button class="btn sm" id="btnNation">全国</button>' : ''}
        <button class="btn sm primary" id="btnPlanFS" data-fslabel="${scope.canBuild ? '全屏建设' : '全屏地图'}" style="margin-left:auto">${fs ? '退出全屏' : (scope.canBuild ? '全屏建设' : '全屏地图')}</button>
      </div>
      ${window.B59 ? B59.dashboardHTML(g, scope, st) : ''}
      <div class="sm" style="padding:6px 10px 0;line-height:1.65"><b>${scope.note}</b><br><span class="dim">三类权限：可建设＝能选地建项目决策；可审批＝能批项目立项用地；可承办＝能承办具体建设事务。按岗位判定，不看职级。</span></div>
      <div class="sm dim" style="padding:4px 10px 0">口径说明：人口、GDP、面积为<b>全境地图网格示意口径</b>（本图网格测算），与首页全辖区统计分开、不混用；财政余额为全辖区唯一数据源，与首页、底部栏、采购一致。建设权限按岗位职责判定，不按职级解锁。</div>
      ${scope.legacy ? '<div class="note" style="margin:8px 10px 0">你当前岗位已转入 NPC 池（无完整业务循环）：保留当前任职到期，地图只读查看；下次考核/调岗时从九条业务线任职池选岗，不清档。</div>' : ''}
      ${scope.virtual ? '<div class="note" style="margin:8px 10px 0">虚职无建设决策权：地图只读查看，政绩称职以上下次考核可调回实职。</div>' : ''}
      <div class="planLayers" id="planLayers">
        <span class="sm dim" style="flex:none">图层</span>
        ${ownLayers.slice(0, 5).map(l => `<button data-planlayer2="${l}" class="${plan.layer === l && !plan.otherLayer ? 'on' : ''}">${l}</button>`).join('')}
        <button data-planlayer2="功能分区" class="${plan.layer === '功能分区' ? 'on' : ''}">功能分区</button>
        ${plan.otherLayer && !plan.moreLayers ? `<button data-planlayer2="${plan.layer}" data-other="1" class="on other">${plan.layer}</button>` : ''}
        <button id="planMoreLayers" aria-expanded="${plan.moreLayers ? 'true' : 'false'}">${plan.moreLayers ? '收起图层' : '更多图层'}</button>
        ${plan.moreLayers ? ownLayers.slice(5).map(l => `<button data-planlayer2="${l}" class="${plan.layer === l && !plan.otherLayer ? 'on' : ''}">${l}</button>`).join('') +
          otherLayers.map(l => `<button data-planlayer2="${l}" data-other="1" class="${plan.layer === l && plan.otherLayer ? 'on other' : ''}">${l}</button>`).join('') : ''}
      </div>
      <div id="planToolInfo" class="planToolInfo" style="display:none"></div>
      <div class="planGrid">
        <div class="planMapCol">
          <div id="mapLegend" class="sm" style="padding:6px 10px;line-height:1.7;background:#fffdf8;border-bottom:1px solid var(--line)"><!-- B59LEGEND -->图例：<span style="color:#c0392b">●</span>红＝警示点（随图层：警情/廉政风险/医院；项目超期亦红） · <span style="color:#8a8a8a">●</span>灰＝待批立项 · <span style="color:#c99a2b">●</span>黄＝用地/许可/开工 · <span style="color:#e07b2a">●</span>橙＝在建（带进度%）· <span style="color:#3f7d5c">●</span>绿＝竣工 · <span style="color:#2e7d6b">●</span>青＝运营</div>
          <div class="planMapBox" id="planMapBox">
            <canvas id="cityCanvas"></canvas>
            <div class="b63Left" id="b63Left">
              <button data-b63tool="pointer" class="on"><i>➤</i>指针</button>
              <button data-b63tool="box"><i>▭</i>框选</button>
              <button data-b63tool="line"><i>╱</i>直线</button>
              <button data-b63tool="plus"><i>＋</i>放大</button>
            </div>
            <div class="b63Legend" id="b63Legend">
              <div><b>图例</b> · <span id="b63LayerName">${plan.layer || '建设'}</span>
              <button data-b63toggle="legend" style="float:right">折叠</button></div>
              <div class="b63LegendBody">
              <span class="b63chip" style="background:#7CB342"></span>绿地 <span class="b63chip" style="background:#4FC3F7"></span>水域<br>
              <span class="b63chip" style="background:#E8C7A0"></span>住宅 <span class="b63chip" style="background:#C9A227"></span>商业<br>
              <span class="b63chip" style="background:#8D6E63"></span>工业 <span class="b63chip" style="background:#5C6BC0"></span>公共设施<br>
              <span class="b63chip" style="background:#F2C94C"></span>道路 <span class="b63chip" style="background:#FF9800"></span>在建<br>
              <span class="b63chip" style="background:#E8E4DC"></span>未利用<br>
              <button data-b63toggle="red">红线</button><button data-b63toggle="road">路名</button><button data-b63toggle="legend2">图例</button>
              </div>
            </div>
            <div class="b63Bar" id="b63Bar">
              ${scope.canBuild ? '<button data-b63bar="build"><i>🏗</i>建造</button><button data-b63bar="demolish"><i>⛏</i>拆除</button>' : ''}
              <button data-b63bar="layer"><i>▦</i>图层</button>
              <button data-b63bar="demand"><i>▤</i>需求</button>
              <button data-b63bar="tool"><i>✥</i>工具</button>
              <button data-b63bar="view" class="on"><i>◎</i>查看</button>
              <button data-b63bar="advance"><i>▶</i>推进一月</button>
            </div>
            <div class="b63Demand" id="b63Demand"></div><button class="b63ExitMap" id="b63ExitMap">退出地图</button>
            <button class="planExitFS" id="btnPlanExitFS">退出全屏</button>
            <div class="planZoom">
              <button data-zoom="1" aria-label="放大">+</button>
              <button data-zoom="-1" aria-label="缩小">−</button>
              <button data-zoom="0" aria-label="复位" style="font-size:11px">复位</button>
            </div>
            <div class="planMini" id="planMiniWrap">
              <canvas id="planMini" width="96" height="62"></canvas>
              <button id="planMiniToggle" aria-label="收起缩略图">收起</button>
            </div>
            <button class="planMiniShow" id="planMiniShow" style="display:none">缩略图</button>
          </div>
          <div class="planSelBar" id="planSelBar"></div>
          ${planDrawerHTML(g, scope)}
        </div>
        <div class="planData" style="border-left:1px solid var(--line);display:flex;flex-direction:column;max-height:600px">
          <div style="display:flex;border-bottom:1px solid var(--line);font-size:12.5px;flex:none">
            ${['数据','民生','产业','规划','用地'].map((t,i) =>
              '<button data-tab="' + i + '" style="flex:1;padding:7px 2px;border:none;background:' + (i===0?'#f4eefa':'transparent') +
              ';color:' + (i===0?'#5b3b6f':'#7a7186') + ';font-size:12.5px;cursor:pointer;border-bottom:2px solid ' + (i===0?'#7b5a96':'transparent') + '">' + t + '</button>').join('')}
          </div>
          <div style="overflow:auto;padding:9px 11px;font-size:12.5px;flex:1">

            <!-- 数据 -->
            <div class="cityTab" data-tabpane="0">
              <div class="sm dim" style="margin-bottom:4px">经济指标（全境地图网格示意口径，非全辖区统计；财政余额见顶部唯一数据源）</div>
              <div class="kv" style="padding:2px 0"><span>月 GDP</span><b style="color:#a5463e">${st.gdp.toFixed(2)}亿</b></div>
              <div class="kv" style="padding:2px 0"><span>月财政收入</span><b style="color:#3f7d5c">${money2(st.revenue)}</b></div>
              <div class="kv" style="padding:2px 0"><span>月财政支出</span><span style="color:#a5463e">${money2(st.expense)}</span></div>
              <div class="kv" style="padding:2px 0"><span>⚖ 月结余</span>
                <span style="color:${st.balance>=0?'#3f7d5c':'#a5463e'}">${money2(st.balance)}</span></div>
              <div class="kv" style="padding:2px 0"><span>年度转移支付</span><span>${money2(st.transfer)}</span></div>
              <div class="kv" style="padding:2px 0"><span>土地出让金</span><span>${st.landRevenue.toFixed(2)}亿</span></div>
              <div class="kv" style="padding:2px 0"><span>土地财政依赖度</span>
                <span style="color:${st.landDepend>50?'#a5463e':'#3f7d5c'}">${st.landDepend.toFixed(0)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>宏观税负</span><span>${st.taxRate.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>债务率</span><span>${st.debtRate.toFixed(0)}%</span></div>

              <div class="sm dim" style="margin:8px 0 4px">房屋与预算</div>
              <div class="kv" style="padding:2px 0"><span>房屋总量</span><span>${st.housingCap.toLocaleString()} 套</span></div>
              <div class="kv" style="padding:2px 0"><span>已入住</span><span>${st.housingOcc.toLocaleString()} 套</span></div>
              <div class="kv" style="padding:2px 0"><span>房屋空置率</span>
                <span style="color:${st.vacancy>20?'#a5463e':'#3f7d5c'}">${st.vacancy.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>当前税率</span><span>${st.rateNow}%</span></div>
              <div class="kv" style="padding:2px 0"><span>年度预算（地图网格示意，非全辖区财政余额）</span>
                <span style="color:${st.budget>=0?'#3f7d5c':'#a5463e'}">${money2(st.budget)}</span></div>
              <div class="kv" style="padding:2px 0"><span>全境面积（地图网格示意）</span><span>${st.landArea.toFixed(0)} km²</span></div>

              <div class="sm dim" style="margin:8px 0 4px">人口结构</div>
              <div class="kv" style="padding:2px 0"><span>全境人口（地图网格示意）</span><span>${(st.pop/10000).toFixed(1)}万</span></div>
              <div class="kv" style="padding:2px 0"><span>就业岗位</span><span>${(st.jobs/10000).toFixed(1)}万</span></div>
              <div class="kv" style="padding:2px 0"><span>失业率</span>
                <span style="color:${st.unemp>8?'#a5463e':'#3f7d5c'}">${st.unemp.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>城镇化率</span><span>${st.urbanRate.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>老龄化率</span><span>${st.aging.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>外来人口占比</span><span>${st.migrant.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>人口密度</span><span>${Math.round(st.popDensity).toLocaleString()} 人/km²</span></div>
              <div class="kv" style="padding:2px 0"><span>人均可支配收入</span><span>${(st.income/10000).toFixed(2)}万</span></div>
              <div class="kv" style="padding:2px 0"><span>企业数量</span><span>${st.firms}</span></div>
            </div>

            <!-- 民生 -->
            <div class="cityTab" data-tabpane="1" style="display:none">
              <div class="sm dim" style="margin-bottom:4px">社会福利</div>
              ${[['教育覆盖', st.eduCov, '#5b3b6f'],
                 ['医疗覆盖', st.medCov, '#a5463e'],
                 ['公园绿地', st.parkCov, '#4a8c5c'],
                 ['市民满意度', st.happy, '#3f7d5c'],
                 ['治安指数', st.order, '#c99a5b'],
                 ['政治声誉', g.player.rep || 70, '#8a6a33']].map(([n,v,col]) =>
                '<div style="margin:5px 0"><div style="display:flex;justify-content:space-between">' +
                  '<span>' + n + '</span><b style="color:' + col + '">' + Math.round(v) + '/100</b></div>' +
                  '<div class="prog"><i style="width:' + Math.round(v) + '%;background:' + col + '"></i></div></div>').join('')}

              <div class="sm dim" style="margin:9px 0 4px">生态环境</div>
              <div class="kv" style="padding:2px 0"><span>空气质量 AQI</span>
                <span style="color:${st.aqi<50?'#3f7d5c':st.aqi<100?'#c99a5b':'#a5463e'}">${st.aqi} ${st.aqi<50?'优':st.aqi<100?'良':'污染'}</span></div>
              <div class="kv" style="padding:2px 0"><span>水质</span>
                <span style="color:${st.waterQ>70?'#3f7d5c':'#c99a5b'}">${st.waterQ} ${st.waterQ>70?'优':'良'}</span></div>
              <div class="kv" style="padding:2px 0"><span>绿化覆盖率</span><span>${st.greenCover.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>环境噪声</span><span>${st.noise} dB</span></div>

              <div class="sm dim" style="margin:9px 0 4px">社会治安</div>
              <div class="kv" style="padding:2px 0"><span>刑事案件</span><span>${st.crime} 起</span></div>
              <div class="kv" style="padding:2px 0"><span>信访量</span><span>${st.petition} 件</span></div>
              <div class="kv" style="padding:2px 0"><span>任内政绩</span><span style="color:var(--plum)">${Math.round(Math.max(0,Math.min(100,g.player.examPts||0))*100 + st.gdp*12)}</span></div>
            </div>

            <!-- 产业 -->
            <div class="cityTab" data-tabpane="2" style="display:none">
              <div class="sm dim" style="margin-bottom:4px">产业结构</div>
              ${[['第一产业占比', st.p1, '#a9d18a'],
                 ['第二产业占比', st.p2, '#b8a6d9'],
                 ['第三产业占比', st.p3, '#ffc94d']].map(([n,v,col]) =>
                '<div style="margin:6px 0"><div style="display:flex;justify-content:space-between">' +
                  '<span>' + n + '</span><b style="color:#5b3b6f">' + v.toFixed(1) + '%</b></div>' +
                  '<div class="prog"><i style="width:' + v + '%;background:' + col + '"></i></div></div>').join('')}
              <p class="sm dim" style="margin:8px 0 0">产业结构由用地比例推算：工业用地越多，二产占比越高。</p>

              <div class="sm dim" style="margin:10px 0 4px">财税结构</div>
              <div class="kv" style="padding:2px 0"><span>税收收入</span><span>${money2(st.revenue * 0.72)}</span></div>
              <div class="kv" style="padding:2px 0"><span>非税收入</span><span>${money2(st.revenue * 0.28)}</span></div>
              <div class="kv" style="padding:2px 0"><span>土地出让</span><span>${money2(st.landRevenue * 10000)}</span></div>
              <div class="kv" style="padding:2px 0"><span>年度转移支付</span><span>${money2(st.transfer)}</span></div>

              <div class="sm dim" style="margin:10px 0 4px">企业结构</div>
              <div class="kv" style="padding:2px 0"><span>商业服务企业</span><span>${st.com * 4} 家</span></div>
              <div class="kv" style="padding:2px 0"><span>工业企业</span><span>${st.ind * 7} 家</span></div>
              <div class="kv" style="padding:2px 0"><span>物流仓储</span><span>${st.logi * 3} 家</span></div>
            </div>

            <!-- 规划 -->
            <div class="cityTab" data-tabpane="3" style="display:none">
              <div class="sm dim" style="margin-bottom:4px">规划指标（对照国标）</div>
              <div class="kv" style="padding:2px 0"><span>城市规模</span><b style="color:var(--plum)">${st.scale.n}</b></div>
              <div class="kv" style="padding:2px 0"><span>建设用地</span><span>${st.landKm2.toFixed(2)} km²</span></div>
              <div class="kv" style="padding:2px 0"><span>人均建设用地</span>
                <span style="color:${st.perCapitaLand>120?'#a5463e':'#3f7d5c'}">${st.perCapitaLand.toFixed(0)} m²/人</span></div>
              <div class="kv" style="padding:2px 0"><span>绿地率（国标≥30%）</span>
                <span style="color:${st.greenRate>=30?'#3f7d5c':'#c99a5b'}">${st.greenRate.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>居住用地占比（25-40%）</span>
                <span style="color:${st.resRate>=25&&st.resRate<=40?'#3f7d5c':'#c99a5b'}">${st.resRate.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>工业用地占比（15-30%）</span>
                <span style="color:${st.indRate>=15&&st.indRate<=30?'#3f7d5c':'#c99a5b'}">${st.indRate.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>道路用地占比（8-15%）</span>
                <span style="color:${st.roadRate>=8&&st.roadRate<=15?'#3f7d5c':'#c99a5b'}">${st.roadRate.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>公园绿地占比（≥5%）</span>
                <span style="color:${st.parkRate>=5?'#3f7d5c':'#c99a5b'}">${st.parkRate.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>人均公园绿地</span><span>${st.parkPerCap.toFixed(1)} m²/人</span></div>

              <div class="sm dim" style="margin:10px 0 4px">用地平衡表</div>
              <div class="kv" style="padding:2px 0"><span>居住用地</span><span>${((st.cnt.r1+st.cnt.r2+st.cnt.r3)/st.built*100).toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>商业用地</span><span>${((st.cnt.b1+st.cnt.b2)/st.built*100).toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>工业用地</span><span>${((st.cnt.m1+st.cnt.m2+st.cnt.m3)/st.built*100).toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>公共管理用地</span><span>${((st.cnt.a1+st.cnt.a3+st.cnt.a5)/st.built*100).toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>绿地广场</span><span>${((st.cnt.g1+st.cnt.g2+st.cnt.g3)/st.built*100).toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>道路用地</span><span>${st.roadRate.toFixed(1)}%</span></div>

              <div class="sm dim" style="margin:10px 0 4px">三区三线（国土空间规划）</div>
              <div class="kv" style="padding:2px 0"><span>城镇开发边界内</span>
                <span style="color:#8a6a33">${st.urbanPct.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>永久基本农田</span>
                <span style="color:${st.farmPPct < 15 ? '#a5463e' : '#3f7d5c'}">${st.farmPPct.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>生态保护红线</span>
                <span style="color:#3f7d5c">${st.ecoPct.toFixed(1)}%</span></div>
              <div class="kv" style="padding:2px 0"><span>占用林地/耕地</span>
                <span style="color:${st.occupy > 0 ? '#c99a5b' : '#7a7186'}">${st.occupy} 次</span></div>
              <p class="sm dim" style="margin:6px 0 0;font-size:11px;line-height:1.6">
                生态红线内林地：副部级（副省长）以上可调整，代价 0.03亿/格<br>
                永久基本农田：正处级（县长）以上可调整，代价 0.01亿/格<br>
                一般林地/耕地：任何有审批权的级别都可占
              </p>

              <div class="sm dim" style="margin:9px 0 4px">路网</div>
              <div class="kv" style="padding:2px 0"><span>道路</span><span>${st.roadLen} 格</span></div>
              ${st.metroLen ? '<div class="kv" style="padding:2px 0"><span>地铁</span><span>' + st.metroLen + ' 格</span></div>' : ''}
              ${st.expLen ? '<div class="kv" style="padding:2px 0"><span>高速</span><span>' + st.expLen + ' 格</span></div>' : ''}
              ${st.railLen ? '<div class="kv" style="padding:2px 0"><span>铁路/高铁</span><span>' + st.railLen + ' 格</span></div>' : ''}
              <div class="kv" style="padding:2px 0"><span>累计动工</span><span>${(c.history||[]).length} 次</span></div>
            </div>

            <!-- 用地 -->
            <div class="cityTab" data-tabpane="4" style="display:none">
              <div class="sm dim" style="margin-bottom:4px">用地分类（GB 50137）</div>
              ${Object.keys(ZONE).filter(k => ZONE[k].code).map(k => {
                const n = st.cnt[k] || 0;
                if (!n) return '';
                const z = ZONE[k];
                return '<div style="display:flex;align-items:center;gap:5px;padding:1.5px 0;font-size:12.5px">' +
                  '<span class="swatch" style="background:' + z.c + '"></span>' +
                  '<span style="color:#8a6a33;width:22px;font-size:11px">' + z.code + '</span>' +
                  '<span class="grow">' + z.n + '</span><span>' + n + ' 格</span></div>';
              }).join('')}
              <p class="sm dim" style="margin:8px 0 0">R 居住 · A 公共管理 · B 商业 · M 工业 · W 物流 · S 交通 · U 公用 · G 绿地</p>
            </div>

          </div>
        </div>
      </div>
    </div>`;
  };

  function planInfoBar(g, scope) {
    const el = document.getElementById('planToolInfo');
    if (!el) return;
    let html = '';
    if (plan.otherLayer) {
      html = '查看模式：<b>' + plan.layer + '图层</b>由<b>' + (POSTSYS.LAYER_OWNER[plan.layer] || '主管部门') +
        '</b>负责，你只能查看不能操作。点回本岗位图层恢复操作。';
    } else if (plan.tool) {
      const d = toolDef(plan.tool);
      html = '已选 <b>' + d.name + '</b> · 造价 ' + (d.perTile ? d.cost.toFixed(3) + '亿/格' : d.cost.toFixed(3) + '亿') +
        ' · 维护费 ' + d.maintain.toFixed(2) + '万/月（计入月财政支出） · 占地 ' + d.area +
        ' · 所需权限：' + scope.permName + (scope.perm === 'organize' ? '（额度 ' + scope.quota + '亿/月）' : '') +
        (plan.tool.kind === 'line' ? (plan.roadStart ? ' · 已选起点，再点终点看预览' : ' · 点起点') : ' · 点小地块看预览，确认才施工');
    } else if (plan.op) {
      html = '已选 <b>' + plan.op.n + '</b> · ' + plan.op.desc + (plan.op.cost ? ' · 花费 ' + plan.op.cost.toFixed(3) + '亿' : '') +
        ' · 所需权限：' + scope.permName + ' · 点地块预览，确认办理';
    } else if (plan.preview && plan.preview.type === 'approve') {
      html = (plan.preview.decision === 'approve' ? '批准立项' : '否决立项') + '「<b>' + plan.preview.proj.name +
        '</b>」投资 ' + plan.preview.proj.inv + ' 亿，点确认生效，取消不生效。';
    }
    el.innerHTML = html;
    el.style.display = html ? '' : 'none';
  }
  function planSelBar(g, scope) {
    const el = document.getElementById('planSelBar');
    if (!el) return;
    const c = g.townGrid;
    let info = '单击地块查看（自动放大到2×2小地块）· 单指拖动移动地图 · 双指缩放 · 长按打开' +
      (scope.canBuild ? '建设菜单' : '业务操作');
    if (plan.sel) info = tileInfo(c, plan.sel.x, plan.sel.y, plan.sel.si).text;
    let status = '', canConfirm = false;
    if (plan.preview && plan.preview.type === 'approve') {
      status = '<span style="color:#3f7d5c">待确认：' + (plan.preview.decision === 'approve' ? '批准' : '否决') + '「' + plan.preview.proj.name + '」</span>';
      canConfirm = true;
    } else if (plan.tool || plan.op) {
      const v = validatePlan(g, scope);
      plan._v = v;
      status = v.ok
        ? '<span style="color:#3f7d5c">✓ 预览合法：' + (v.label || '') + (v.cost ? ' · 花费 ' + v.cost.toFixed(3) + ' 亿' : '') + '，确认后才扣钱</span>'
        : '<span style="color:#a5463e">✗ ' + v.reason + '</span>';
      canConfirm = v.ok;
    }
    el.style.flexWrap = 'wrap'; /* B59D-SELWRAP */
    el.innerHTML = '<div class="grow" style="min-width:0;flex:1 1 100%"><div class="sm" style="white-space:normal">' + info + '</div>' +
      (window.B59 ? B59.cardHTML(g, scope) : '') +
      (status ? '<div class="sm" style="margin-top:2px">' + status + '</div>' : '') + '</div>' +
      '<button class="btn primary" id="planConfirm" style="min-height:44px;flex:none" data-disreason="' +
      (canConfirm ? '' : (!scope.canBuild && scope.perm === 'none' ? '无建设权限'
        : !(plan.tool || plan.op || plan.preview) ? '先选操作并点地块'
        : String((plan._v && plan._v.reason) || '条件未满足').replace(/"/g, ''))) + '" ' +
      (canConfirm ? '' : 'disabled') + '>确认办理</button>' + /* B63MOBILE */
      '<button class="btn" id="planCancel" style="min-height:44px;flex:none">取消</button>';
    el.querySelectorAll('[data-b59act]').forEach(b => { b.onclick = () => window.B59 && B59.act(g, b.getAttribute('data-b59act')); });
    const cf = document.getElementById('planConfirm');
    if (cf) cf.onclick = () => confirmPlan(g, window.GOV_SCOPE(g));
    const cc = document.getElementById('planCancel');
    if (cc) cc.onclick = () => {
      plan.preview = null; plan.roadStart = null;
      if (plan.tool && plan.tool.kind === 'line') { /* 道路取消只清起点 */ }
      planSelBar(g, window.GOV_SCOPE(g)); planInfoBar(g, window.GOV_SCOPE(g));
      if (window.__planDraw) window.__planDraw();
    };
  }

  /* ---------------- 画布：绘制顺序 地面→水系→道路→桥梁→建筑→选中框 ---------------- */
  /* ============================================================
     建设地图 v2 写实向等距插画（Jason 2026-12-27 选定方向深化）
     - 数据模型不变：townGrid terr/sub(2×2小地块)/roads/lines/points
     - 16 种建筑同风格绘制：政府/医院/学校/住宅/工厂/商业/派出所/
       法院/市场/车站/老小区/公园/体育馆/图书馆/银行/农田/工业园
       （按现有分区映射：a1 变体=政府/派出所/法院/图书馆，
         b1 变体=商业/市场/银行，g3 变体=广场/体育馆，
         station 单点=车站，r1=老小区，m1=工业园，e2/farm=农田）
     - 道路沿网格线对齐；建设后生长动画，GDP/财政/人口由
       cityStats/linkBuild 原链路同步（顶部数据条实时重算）
     - 静态层离屏缓存：拖动只贴图；双指缩放先缩放缓存图、
       松手重绘；低端自动降级（减车辆/关水纹/降缓存分辨率）
     ============================================================ */
  const __mapState = plan.__mapState || (plan.__mapState = {
    cache: null, cacheKey: '', cacheSize: 0, prevSub: null, grow: {},
    lowEnd: false, frameMs: [], raf: 0, dirty: true, kinds: {}
  });
  window.initCityCanvas = function (g) {
    const scope = window.GOV_SCOPE(g);
    const cv = $('#cityCanvas');
    if (!cv || !g.townGrid) return;
    ensureVacancy(g.townGrid);
    const ctx = cv.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) { setTimeout(() => window.initCityCanvas(g), 60); return; }
    cv.width = W * dpr; cv.height = H * dpr;
    const c = g.townGrid, MS = __mapState;
    /* view.size = 等距瓦片宽(px)，view.ox/oy = iso(0,0) 顶角的屏幕坐标 */
    const centerTile = (x, y, minSize) => { /* B63S1 正交网格 */
      if (minSize && view.size < minSize) view.size = minSize;
      const S = view.size;
      view.ox = W / 2 - (x + .5) * S;
      view.oy = H / 2 - (y + .5) * S;
    };
    if (!view.init) {
      view.size = cl(W / 18, 18, 26); /* B63S1 像素格边长px, 点选放大到44触控 */
      /* 初始对准建成区重心，不是地图几何中心 */
      let sx2 = 0, sy2 = 0, n2 = 0;
      for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++)
        if (c.sub[y][x].some(Boolean)) { sx2 += x; sy2 += y; n2++; }
      centerTile(n2 ? sx2 / n2 : c.W / 2 - .5, n2 ? sy2 / n2 : c.H / 2 - .5, 0);
      view.init = true;
    }
    window.__centerTile = centerTile; /* B63MOBILE2 */
    const S0 = () => view.size;
    const iso = (x, y, S, ox, oy) => [ox + x * S, oy + y * S]; /* B63S1 正交投影, P()签名不变 */
    const riverYAt = tx => c.H * .52 + Math.sin(tx / c.W * 8 * 1.15) * c.H * .045;

    /* ---- 生长动画：与上次渲染比对 sub，新增/变更小地块生长 ---- */
    (function detectGrow() {
      const cur = c.sub.map(row => row.map(s => s.join(','))).join(';');
      if (MS.prevSub && MS.prevSub !== cur) {
        const prev = MS.prevSub.split(';').map(r => r.split('|'));
        for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) {
          const old = (prev[y] && prev[y][x] || ',,,').split(',');
          c.sub[y][x].forEach((z, si) => {
            if (z && z !== old[si]) MS.grow[x + ',' + y + ',' + si] = performance.now();
          });
        }
      }
      MS.prevSub = c.sub.map(row => row.map(s => s.map(z => z || '').join(',')).join('|')).join(';');
    })();
    const growK = (x, y, si, time) => {
      const t0 = MS.grow[x + ',' + y + ',' + si];
      if (t0 == null) return 1;
      const k = Math.min(1, (time - t0) / 900);
      if (k >= 1) { delete MS.grow[x + ',' + y + ',' + si]; MS.dirty = true; return 1; }
      return 1 - Math.pow(1 - k, 3);
    };

    /* ---- v2 绘制原语（统一西北光源/低饱和城市色） ---- */
    function shade(hex, f) {
      const n = parseInt(hex.slice(1), 16);
      return 'rgb(' + Math.min(255, (n >> 16) * f | 0) + ',' +
        Math.min(255, (n >> 8 & 255) * f | 0) + ',' + Math.min(255, (n & 255) * f | 0) + ')';
    }
    function rnd(seed) { let s = Math.abs(seed | 0) % 2147483647; if (s <= 0) s += 2147483646;
      return () => { s = s * 16807 % 2147483647; return s / 2147483647; }; }
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

    function makePainter(g2, S, ox, oy, detail) {
      const u = S / 36; /* 细节单位 */
      const P = (x, y) => iso(x, y, S, ox, oy);
      function poly(pts, fill) { g2.beginPath();
        pts.forEach((p, i) => i ? g2.lineTo(p[0], p[1]) : g2.moveTo(p[0], p[1]));
        g2.closePath(); g2.fillStyle = fill; g2.fill(); }
      function line(a, b, style, w, dash) { g2.beginPath(); g2.moveTo(a[0], a[1]);
        g2.lineTo(b[0], b[1]); g2.strokeStyle = style; g2.lineWidth = w || 1;
        g2.setLineDash(dash || []); g2.stroke(); g2.setLineDash([]); }
      function windows(p0, p1, h, cols, rows, opt) {
        if (detail < 1 || h < 8 * u) return;
        const r = rnd(opt.seed || 7);
        const step = detail >= 2 ? 1 : 2;
        for (let i = 0; i < rows; i += step) for (let j = 0; j < cols; j++) {
          const a = lerp(p0, p1, (j + .2) / cols), b = lerp(p0, p1, (j + .8) / cols);
          const v0 = (i + .24) / rows, v1 = (i + .76) / rows, lit = r();
          const col = opt.glass
            ? (lit > .82 ? 'rgba(190,214,228,.95)' : lit > .45 ? 'rgba(96,128,152,.95)' : 'rgba(62,88,110,.95)')
            : (lit > .86 ? 'rgba(220,212,188,.95)' : lit > .4 ? 'rgba(108,124,138,.88)' : 'rgba(82,98,114,.9)');
          poly([[a[0], a[1] - h * v0], [b[0], b[1] - h * v0], [b[0], b[1] - h * v1], [a[0], a[1] - h * v1]], col);
          if (detail >= 2) line([a[0], a[1] - h * v1], [b[0], b[1] - h * v1], 'rgba(255,255,255,.32)', .7 * u);
          if (opt.ac && detail >= 2 && r() > .55) {
            const m = lerp(p0, p1, (j + .5) / cols);
            g2.fillStyle = 'rgba(210,208,200,.95)';
            g2.fillRect(m[0] - 2.4 * u, m[1] - h * v0 + .8 * u, 4.8 * u, 3.2 * u);
          }
          if (opt.balcony && detail >= 2) {
            line([a[0], a[1] - h * v0 - .8 * u], [b[0], b[1] - h * v0 - .8 * u], 'rgba(90,88,84,.8)', 1.1 * u);
          }
        }
      }
      /* 体块：左(西南)暗、右(东南)亮、屋顶最亮，投影向东南 */
      function box(x, y, w, d, h, col, opt) {
        opt = opt || {};
        if (h <= 0) return;
        const a = P(x, y), b = P(x + w, y), cc = P(x + w, y + d), dd = P(x, y + d);
        if (!opt.noShadow) { const sx = h * .4, sy = h * .19;
          poly([[dd[0] + sx * .25, dd[1] + sy * .25], [cc[0] + sx, cc[1] + sy],
            [b[0] + sx, b[1] + sy], b, cc], 'rgba(45,52,48,.18)'); }
        poly([dd, cc, [cc[0], cc[1] - h], [dd[0], dd[1] - h]], opt.left || shade(col, .7));
        poly([b, cc, [cc[0], cc[1] - h], [b[0], b[1] - h]], opt.right || shade(col, .93));
        if (detail >= 1) {
          const ao = g2.createLinearGradient(0, cc[1] - h, 0, cc[1]);
          ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(30,32,30,.2)');
          poly([dd, cc, [cc[0], cc[1] - h], [dd[0], dd[1] - h]], ao);
          poly([b, cc, [cc[0], cc[1] - h], [b[0], b[1] - h]], ao);
        }
        if (opt.glass && detail >= 1) {
          const gr = g2.createLinearGradient(b[0], cc[1] - h, cc[0], cc[1]);
          gr.addColorStop(0, 'rgba(255,255,255,.32)'); gr.addColorStop(.4, 'rgba(255,255,255,.04)');
          gr.addColorStop(.65, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          poly([b, cc, [cc[0], cc[1] - h], [b[0], b[1] - h]], gr);
        }
        if (opt.win !== false && h > 12 * u) {
          const rows = Math.max(1, Math.round(h / (opt.floorH || 9 * u)));
          windows(dd, cc, h, Math.max(2, Math.round(w * 7)), rows,
            { glass: opt.glass, ac: opt.ac, balcony: opt.balcony, seed: opt.seed || 3 });
          windows(cc, b, h, Math.max(2, Math.round(d * 7)), rows,
            { glass: opt.glass, ac: opt.ac, balcony: opt.balcony, seed: (opt.seed || 3) + 17 });
        }
        const roof = opt.roof || shade(col, 1.1);
        poly([[a[0], a[1] - h], [b[0], b[1] - h], [cc[0], cc[1] - h], [dd[0], dd[1] - h]], roof);
        if (detail >= 2 && opt.roofBox !== false && w > .24) {
          const r = rnd((opt.seed || 5) + 31);
          box(x + w * (.15 + r() * .3), y + d * (.18 + r() * .3), .09, .08,
            (4 + r() * 3) * u, '#9AA0A2', { win: false, noShadow: true, roof: '#7E8588', roofBox: false });
        }
        line([cc[0], cc[1]], [cc[0], cc[1] - h], 'rgba(52,54,52,.4)', Math.max(.6, u));
        return P(x + w / 2, y + d / 2);
      }
      function tree(x, y, s, seed) {
        const p = P(x, y), r = rnd(seed || 1);
        g2.beginPath(); g2.ellipse(p[0] + 4 * s * u, p[1] + 1.6 * u, 8 * s * u, 3.2 * s * u, 0, 0, 7);
        g2.fillStyle = 'rgba(45,55,42,.22)'; g2.fill();
        g2.strokeStyle = '#5D4A36'; g2.lineWidth = 1.8 * s * u;
        g2.beginPath(); g2.moveTo(p[0], p[1]); g2.lineTo(p[0] + u, p[1] - 7 * s * u); g2.stroke();
        const cols = ['#44583E', '#4E6547', '#576F4C', '#617A54', '#4A6044'];
        const n = detail >= 2 ? 7 : 4;
        for (let i = 0; i < n; i++) {
          const ang = r() * 6.28, rad = r() * 5.6 * s * u;
          g2.beginPath();
          g2.arc(p[0] + Math.cos(ang) * rad, p[1] - 11 * s * u + Math.sin(ang) * rad * .55,
            (4.4 + r() * 3.6) * s * u, 0, 7);
          g2.fillStyle = cols[(r() * cols.length) | 0]; g2.fill();
        }
        g2.beginPath(); g2.arc(p[0] - 2.4 * s * u, p[1] - 15 * s * u, 4 * s * u, 0, 7);
        g2.fillStyle = 'rgba(126,150,104,.4)'; g2.fill();
      }
      function lamp(x, y) {
        if (detail < 2) return;
        const p = P(x, y);
        line(p, [p[0], p[1] - 13 * u], '#6E7478', 1.3 * u);
        line([p[0], p[1] - 13 * u], [p[0] + 5 * u, p[1] - 15 * u], '#6E7478', 1.1 * u);
        g2.fillStyle = '#E8E4D2';
        g2.beginPath(); g2.ellipse(p[0] + 5.6 * u, p[1] - 15 * u, 2.4 * u, 1.4 * u, 0, 0, 7); g2.fill();
      }
      function sign(x, y, hPx, text, bg, fg) {
        if (detail < 1 || S < 38) return;
        const p = P(x, y);
        g2.font = '700 ' + Math.max(7, 8.5 * u) + 'px "Microsoft YaHei",sans-serif';
        const tw = g2.measureText(text).width + 8 * u;
        g2.fillStyle = bg; g2.fillRect(p[0] - tw / 2, p[1] - hPx - 11 * u, tw, 11 * u);
        g2.fillStyle = fg || '#fff'; g2.textAlign = 'center';
        g2.fillText(text, p[0], p[1] - hPx - 2.6 * u);
      }
      function speckle(x, y, n, cols, seed) {
        if (detail < 1) return;
        const r = rnd(seed);
        for (let i = 0; i < n; i++) { const p = P(x + r(), y + r());
          g2.fillStyle = cols[(r() * cols.length) | 0];
          g2.fillRect(p[0], p[1], 1.8 * u, u); }
      }
      return { g2, S, u, P, poly, line, box, tree, lamp, sign, speckle, detail };
    }

    /* ---- 16 种建筑（同风格：体块+窗格+标识+光影） ---- */
    function drawKind(pt, kind, x, y, e, seed) {
      const { u, P, poly, line, box, tree, sign, speckle, g2 } = pt;
      const r = rnd(seed);
      const foot = { gov: .44, hospital: .44, stadium: .45, station: .44, park: .45,
        commercial: .42, school: .41, factory: .41, industry: .41, warehouse: .39,
        court: .37, library: .37, bank: .36, police: .35, market: .37,
        residential: .40, oldtown: .37, greenbelt: .45, farm: .45, plaza: .45 }[kind] || .33;
      const bw = foot, bd = foot, bx = x + (.5 - bw) / 2, by = y + (.5 - bd) / 2; /* 分级大小+居中退界 */
      const cx = x + .25, cy = y + .25;
      MS.kinds[kind] = (MS.kinds[kind] || 0) + 1;
      switch (kind) {
        case 'gov': case 'police': case 'court': case 'library': {
          const conf = { gov: ['#CFC6B2', '#5C5A5E', '政府', '#8E2F26'],
            police: ['#C9CED2', '#3E5A78', '派出所', '#24508C'],
            court: ['#D8D0BC', '#4E4C52', '法院', '#6E2A24'],
            library: ['#B9C4C6', '#4A5E66', '图书馆', '#3E6E6A'] }[kind];
          const h = (kind === 'gov' ? 32 : 24) * u * e;
          box(bx, by, bw, bd, h, conf[0], { roof: conf[1], floorH: 10 * u, seed,
            glass: kind === 'library' });
          /* 台阶+门廊柱 */
          const p = P(cx, y + .5);
          poly([P(x + .08, y + .44), P(x + .42, y + .44), P(x + .42, y + .5), P(x + .08, y + .5)], '#B9B09A');
          if (pt.detail >= 1) for (let i = -2; i <= 2; i++) {
            g2.fillStyle = '#E4DCC8';
            g2.fillRect(p[0] + i * 7 * u - 1.4 * u, p[1] - 20 * u * e, 2.8 * u, 20 * u * e);
          }
          if (seed % 4 === 0) sign(cx, cy, h, conf[2], conf[3]);
          if (kind === 'gov') { /* 旗杆 */
            const f = P(x + .46, y + .46);
            line(f, [f[0], f[1] - 40 * u], '#8A8F94', 1.4 * u);
            g2.fillStyle = '#B2342A'; g2.beginPath();
            g2.moveTo(f[0], f[1] - 40 * u); g2.lineTo(f[0] + 13 * u, f[1] - 36.5 * u);
            g2.lineTo(f[0], f[1] - 33 * u); g2.fill();
          }
          break;
        }
        case 'hospital': {
          box(bx, by + .16, bw, .23, 14 * u * e, '#C9C2B2', { roof: '#8E8A80', floorH: 9 * u, seed });
          const h = 38 * u * e;
          box(bx + .04, by, bw - .08, .3, h, '#7E97A8',
            { glass: true, roof: '#5E6A70', floorH: 8.5 * u, seed, left: '#5E7688', right: '#87A2B4' });
          const p = P(cx, cy);
          if (seed % 4 === 0) { /* 标识牌只在地标栋, 不刷屏 */
            g2.fillStyle = '#E9E6DC'; g2.fillRect(p[0] - 17 * u, p[1] - h - 10 * u, 34 * u, 10 * u);
            g2.fillStyle = '#B2342A';
            g2.fillRect(p[0] - 13 * u, p[1] - h - 8 * u, 3 * u, 6.4 * u);
            g2.fillRect(p[0] - 14.7 * u, p[1] - h - 6.3 * u, 6.4 * u, 3 * u);
          }
          if (pt.detail >= 1 && S0() >= 24 && seed % 4 === 0) { g2.fillStyle = '#4A5058';
            g2.font = '700 ' + Math.max(7, 8 * u) + 'px "Microsoft YaHei"'; g2.textAlign = 'center';
            g2.fillText('医院', p[0] + 5 * u, p[1] - h - 2.4 * u); }
          break;
        }
        case 'school': {
          const h = 24 * u * e;
          box(bx, by, bw, .26, h, '#9A6A58', { roof: '#5E4A42', floorH: 10 * u, seed });
          box(x + .2, by - .02, .1, .16, 34 * u * e, '#8E6250', { roof: '#4A3E38', seed: seed + 2 });
          const p = P(cx, y + .4); /* 操场跑道 */
          g2.beginPath(); g2.ellipse(p[0], p[1], 17 * u, 7.6 * u, 0, 0, 7);
          g2.fillStyle = '#9E5A4C'; g2.fill();
          g2.beginPath(); g2.ellipse(p[0], p[1], 11 * u, 4.6 * u, 0, 0, 7);
          g2.fillStyle = '#6E8452'; g2.fill();
          sign(cx, cy - .06, h, '学校', '#7A4A3A');
          break;
        }
        case 'residential': case 'oldtown': {
          const cols = ['#D2C4A8', '#C9BBA0', '#D8CCB4', '#C2B096', '#CFC0AC'];
          const col = kind === 'oldtown' ? '#B4A58E' : cols[(r() * cols.length) | 0];
          box(bx, by, bw, bd, 8 * u * e, '#A89E8C', { roof: '#7E786C', floorH: 11 * u, seed });
          const h = (kind === 'oldtown' ? 18 + r() * 6 : 23 + r() * 12) * u * e;
          box(bx + .05, by + .05, bw - .1, bd - .1, h, col,
            { roof: kind === 'oldtown' ? '#7A5A4A' : ['#6E6A62','#7A6A5E','#5E6A72','#8A7A68'][seed % 4], floorH: 8.5 * u,
              ac: true, balcony: true, seed });
          if (kind === 'oldtown' && seed % 4 === 0) sign(cx, cy, h, '老小区', '#6E5A42');
          break;
        }
        case 'factory': case 'industry': case 'warehouse': {
          const h = 16 * u * e;
          box(bx, by, bw, bd, h, kind === 'warehouse' ? '#B8B2A4' : '#B4AC9C',
            { roof: '#7E8A92', floorH: 10 * u, seed });
          if (pt.detail >= 1) for (let i = 0; i < 3; i++) { /* 锯齿屋顶 */
            const p0 = P(bx + i * .13, by), p1 = P(bx + i * .13, by + bd);
            poly([[p0[0], p0[1] - h], [p0[0] + 5 * u, p0[1] - h - 6 * u],
              [p1[0] + 5 * u, p1[1] - h - 6 * u], [p1[0], p1[1] - h]], i % 2 ? '#8A959C' : '#76828A');
          }
          if (kind !== 'warehouse') { /* 烟囱 */
            const s2 = P(x + .42, y + .14);
            g2.beginPath(); g2.moveTo(s2[0] - 3.4 * u, s2[1]);
            g2.lineTo(s2[0] - 2.4 * u, s2[1] - 36 * u * e);
            g2.lineTo(s2[0] + 2.4 * u, s2[1] - 36 * u * e);
            g2.lineTo(s2[0] + 3.4 * u, s2[1]); g2.closePath();
            g2.fillStyle = '#A89A8C'; g2.fill();
            g2.fillStyle = '#8A4A42'; g2.fillRect(s2[0] - 2.6 * u, s2[1] - 36 * u * e, 5.2 * u, 5 * u);
          }
          if (seed % 4 === 0) sign(cx, cy, h + 8 * u, kind === 'industry' ? '工业园' : kind === 'warehouse' ? '物流园' : '工厂', '#5A6066');
          break;
        }
        case 'commercial': case 'market': case 'bank': {
          if (kind === 'market') {
            const h = 13 * u * e;
            box(bx, by, bw, bd, h, '#C2B49A', { roof: '#6E7A82', floorH: 12 * u, seed });
            const p = P(cx, y + .5); /* 摊位棚 */
            for (let i = -1; i <= 1; i++) {
              g2.fillStyle = ['#8A5A4A', '#4A6E7A', '#7A7A4A'][i + 1];
              g2.beginPath(); g2.moveTo(p[0] + i * 13 * u - 7 * u, p[1] - 6 * u);
              g2.lineTo(p[0] + i * 13 * u, p[1] - 11 * u);
              g2.lineTo(p[0] + i * 13 * u + 7 * u, p[1] - 6 * u); g2.fill();
            }
            sign(cx, cy, h, '农贸市场', '#7A4A32');
          } else if (kind === 'bank') {
            const h = 29 * u * e;
            box(bx, by, bw, bd, h, '#CFC8B4', { roof: '#5E5A52', floorH: 10 * u, seed });
            if (seed % 3 === 0) sign(cx, cy, h, '银行', '#8E2F26');
          } else {
            box(bx, by, bw, bd, 9 * u * e, '#A89E8C', { roof: '#7E786C', floorH: 13 * u, seed });
            const h = (23 + r() * 10) * u * e;
            box(bx + .05, by + .05, bw - .1, bd - .1, h, '#7E97A8',
              { glass: true, roof: '#5E6A70', floorH: 8.5 * u, seed, left: '#5E7688', right: '#87A2B4' });
            if (seed % 4 === 0) sign(cx, cy, 9 * u * e, ['商场', '超市', '商业街'][(r() * 3) | 0], '#7A4A42');
          }
          break;
        }
        case 'park': case 'greenbelt': {
          speckle(x, y, 12, ['rgba(90,110,66,.5)', 'rgba(126,140,92,.5)'], seed);
          if (kind === 'park') { /* 湖面+凉亭 */
            const p = P(cx + .04, cy + .04);
            g2.beginPath(); g2.ellipse(p[0], p[1], 15 * u, 6.8 * u, 0, 0, 7);
            const lg = g2.createLinearGradient(p[0] - 15 * u, p[1], p[0] + 15 * u, p[1]);
            lg.addColorStop(0, '#4A6E6E'); lg.addColorStop(1, '#33565A');
            g2.fillStyle = lg; g2.fill();
            g2.strokeStyle = '#8E8A7E'; g2.lineWidth = 1.6 * u; g2.stroke();
            const q = P(x + .13, y + .13);
            line([q[0] - 6 * u, q[1]], [q[0] - 6 * u, q[1] - 10 * u * e], '#6E4A3A', 1.8 * u);
            line([q[0] + 6 * u, q[1]], [q[0] + 6 * u, q[1] - 10 * u * e], '#6E4A3A', 1.8 * u);
            g2.beginPath(); g2.moveTo(q[0] - 10 * u, q[1] - 9 * u * e);
            g2.quadraticCurveTo(q[0], q[1] - 16 * u * e, q[0] + 10 * u, q[1] - 9 * u * e);
            g2.quadraticCurveTo(q[0], q[1] - 12 * u * e, q[0] - 10 * u, q[1] - 9 * u * e);
            g2.fillStyle = '#4E4A44'; g2.fill();
          }
          const n = kind === 'park' ? 3 : 4;
          for (let i = 0; i < n; i++)
            tree(x + .08 + r() * .34, y + .08 + r() * .34, .34 + r() * .18, seed + i * 13);
          break;
        }
        case 'stadium': case 'plaza': {
          if (kind === 'stadium') {
            const p = P(cx, cy);
            g2.beginPath(); g2.ellipse(p[0] + 4 * u, p[1] + 2 * u, 20 * u, 9 * u, 0, 0, 7);
            g2.fillStyle = 'rgba(45,52,48,.2)'; g2.fill();
            g2.beginPath(); g2.ellipse(p[0], p[1] - 12 * u * e, 19 * u, 8.6 * u, 0, Math.PI, 0);
            g2.closePath();
            const dg = g2.createLinearGradient(p[0] - 19 * u, 0, p[0] + 19 * u, 0);
            dg.addColorStop(0, '#7E8A92'); dg.addColorStop(.5, '#B9C2C6'); dg.addColorStop(1, '#6E7A82');
            g2.fillStyle = dg; g2.fill();
            g2.beginPath(); g2.ellipse(p[0], p[1], 19 * u, 8.6 * u, 0, 0, Math.PI);
            g2.fillStyle = '#9AA4A8'; g2.fill();
            sign(cx, cy, 22 * u * e, '体育馆', '#3E5A6E');
          } else {
            poly([P(x + .04, y + .04), P(x + .46, y + .04), P(x + .46, y + .46), P(x + .04, y + .46)], '#CFC6B2');
            const p = P(cx, cy);
            g2.beginPath(); g2.ellipse(p[0], p[1], 9 * u, 4 * u, 0, 0, 7);
            g2.fillStyle = '#4A6E6E'; g2.fill();
            tree(x + .1, y + .1, .46, seed); tree(x + .4, y + .4, .46, seed + 3);
          }
          break;
        }
        case 'farm': {
          for (let i = 0; i < 5; i++) {
            const t0 = i / 5, t1 = (i + .62) / 5;
            poly([P(x + .02, y + .02 + t0 * .46), P(x + .48, y + .02 + t0 * .46),
              P(x + .48, y + .02 + t1 * .46), P(x + .02, y + .02 + t1 * .46)],
              i % 2 ? '#A9B46A' : '#93A45C');
          }
          speckle(x, y, 14, ['rgba(120,140,70,.55)', 'rgba(160,170,100,.5)'], seed);
          break;
        }
        case 'station': {
          const h = 20 * u * e;
          box(bx, by + .08, bw, .3, h, '#C9C2B2', { roof: '#5E6A72', floorH: 11 * u, seed, glass: true });
          const p = P(cx, cy); /* 拱形站房顶 */
          g2.beginPath(); g2.ellipse(p[0], p[1] - h, 19 * u, 7 * u, 0, Math.PI, 0);
          g2.closePath(); g2.fillStyle = '#7E8A92'; g2.fill();
          sign(cx, cy, h + 8 * u, '客运站', '#24508C');
          break;
        }
        default: { /* 单点设施等兜底体块 */
          const h = 20 * u * e;
          box(bx, by, bw, bd, h, '#BFC4C2', { roof: '#6E7678', floorH: 9 * u, seed });
        }
      }
    }
    function kindOf(z, seed) {
      switch (z) {
        case 'r1': return 'oldtown';
        case 'r2': case 'r3': return 'residential';
        case 'b1': return ['commercial', 'market', 'bank'][seed % 3];
        case 'b2': return 'commercial';
        case 'm1': return 'industry';
        case 'm2': case 'm3': return 'factory';
        case 'w': return 'warehouse';
        case 'a1': return ['gov', 'police', 'court', 'library'][seed % 4];
        case 'a3': return 'school';
        case 'a5': return 'hospital';
        case 'g1': return 'park';
        case 'g2': return 'greenbelt';
        case 'g3': return seed % 2 ? 'stadium' : 'plaza';
        case 'e2': return 'farm';
        default: return 'commercial';
      }
    }

    /* ---- 静态场景渲染（地面/河/路/建筑/标注） ---- */
    function renderScene(g2, S, ox, oy, time) { /* B63S1 像素网格, 禁等距 */
      const P = (x, y) => [ox + x * S, oy + y * S];
      const b63 = plan.b63 || { red: true, road: true, legend: true };
      const CATC = { '居住': '#E8C7A0', '商业': '#C9A227', '工业': '#8D6E63', '物流': '#A1887F',
        '公共': '#5C6BC0', '绿地': '#7CB342' };
      const TERRC = { water: '#4FC3F7', forest: '#7CB342', mtn: '#B0A696', farm: '#C5E1A5', empty: '#E8E4DC' };
      MS.kinds = {};
      g2.fillStyle = '#E8E4DC'; g2.fillRect(ox, oy, c.W * S, c.H * S);
      const hatch = ['三区三线', '生态红线', '耕地'].includes(plan.layer);
      for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) {
        const t = c.terr[y][x], subs = c.sub[y][x];
        const px = ox + x * S, py = oy + y * S;
        if (!subs.some(Boolean)) {
          g2.fillStyle = TERRC[t] || '#E8E4DC';
          g2.fillRect(px + .5, py + .5, S - 1, S - 1);
        } else {
          subs.forEach((z, si) => {
            const sx = px + (si % 2) * S / 2, sy = py + Math.floor(si / 2) * S / 2;
            g2.fillStyle = z && ZONE[z] ? (CATC[ZONE[z].cat] || ZONE[z].c) : (TERRC[t] || '#E8E4DC');
            g2.fillRect(sx + .5, sy + .5, S / 2 - 1, S / 2 - 1);
            if (z) MS.kinds[z] = (MS.kinds[z] || 0) + 1;
          });
        }
        if (hatch) {
          const l = c.line && c.line[y] && c.line[y][x];
          if (l === 'eco' || l === 'farmP') {
            g2.fillStyle = l === 'eco' ? 'rgba(40,140,80,.30)' : 'rgba(200,160,50,.30)';
            g2.fillRect(px + .5, py + .5, S - 1, S - 1);
          }
        }
      }
      /* 道路: 黄色实线宽约2格 + 路名(东西街/大道, 南北路) */
      const roadBand = (x0, y0, x1, y1, wCells) => {
        g2.strokeStyle = '#F2C94C'; g2.lineWidth = S * wCells; g2.lineCap = 'butt';
        g2.beginPath(); g2.moveTo(ox + x0 * S, oy + y0 * S); g2.lineTo(ox + x1 * S, oy + y1 * S); g2.stroke();
        g2.strokeStyle = 'rgba(120,90,20,.35)'; g2.lineWidth = 1;
        g2.beginPath(); g2.moveTo(ox + x0 * S, oy + y0 * S); g2.lineTo(ox + x1 * S, oy + y1 * S); g2.stroke();
      };
      const cxT = Math.floor(c.W / 2), cyT = Math.floor(c.H / 2);
      for (let x = 5; x < c.W; x += 5) if (x !== cxT) roadBand(x, 0, x, c.H, .42);
      for (let y = 5; y < c.H; y += 5) if (y !== cyT) roadBand(0, y, c.W, y, .42);
      (c.roads || []).forEach(pts => {
        if (pts.length < 2) return;
        g2.strokeStyle = '#F2C94C'; g2.lineWidth = S * .5; g2.lineJoin = 'round';
        g2.beginPath();
        pts.forEach((q, i) => { const p = P(q[0] + .5, q[1] + .5); i ? g2.lineTo(p[0], p[1]) : g2.moveTo(p[0], p[1]); });
        g2.stroke();
      });
      (c.lines || []).forEach(L => {
        const def = LINE[L.kind] || LINE.road;
        g2.strokeStyle = def.c; g2.lineWidth = Math.max(2.5, S * .22);
        g2.setLineDash(def.tick ? [6, 5] : []);
        g2.beginPath();
        L.pts.forEach((q, i) => { const p = P(q[0] + .5, q[1] + .5); i ? g2.lineTo(p[0], p[1]) : g2.moveTo(p[0], p[1]); });
        g2.stroke(); g2.setLineDash([]);
      });
      roadBand(0, cyT, c.W, cyT, 1.35);       /* 东西向主干 */
      roadBand(cxT, 0, cxT, c.H, 1.35);       /* 南北向主干 */
      if (b63.road) { /* B63S2 路名全覆盖分级: 缩小只主干, 放大次干, 再放大沿路重复 */
        const EW=['建设大道','人民街','解放大道','中山街','迎宾大道','幸福街','滨河大道','学府街','光明大道','和平街'];
        const NS=['宪治路','梧桐路','盘龙路','迎春路','育才路','平安路','兴业路','文昌路','安康路','望江路'];
        const ewRows=[],nsCols=[];
        for(let y=5;y<c.H;y+=5)ewRows.push(y);
        for(let x=5;x<c.W;x+=5)nsCols.push(x);
        if(!ewRows.includes(cyT))ewRows.push(cyT);
        if(!nsCols.includes(cxT))nsCols.push(cxT);
        ewRows.sort((a,b)=>a-b);nsCols.sort((a,b)=>a-b);
        const tier=S>=30?2:S>=17?1:0;
        let drawn=0;
        g2.textAlign='center';g2.textBaseline='middle';
        g2.font='700 '+Math.max(10,Math.min(15,S*.62))+'px "Microsoft YaHei",sans-serif';
        const label=(txt,x,y,rot)=>{g2.save();g2.translate(ox+x*S,oy+y*S);if(rot)g2.rotate(-Math.PI/2);
          const w=g2.measureText(txt).width+8;g2.fillStyle='rgba(242,201,76,.92)';g2.fillRect(-w/2,-9,w,18);
          g2.fillStyle='#5a4a12';g2.fillText(txt,0,0);g2.restore();drawn++;};
        ewRows.forEach((y,idx)=>{
          const main=y===cyT; if(!main&&tier<1)return;
          const name=main?'建设大道':EW[(idx+1)%EW.length];
          (tier>=2?[.18,.5,.82]:main?[.28,.72]:[.5]).forEach(f=>label(name,c.W*f,y,false));
        });
        nsCols.forEach((x,idx)=>{
          const main=x===cxT; if(!main&&tier<1)return;
          const name=main?'宪治路':NS[(idx+1)%NS.length];
          (tier>=2?[.18,.5,.82]:main?[.28,.72]:[.5]).forEach(f=>label(name,x,c.H*f,true));
        });
        window.__b63Roads={tier:tier,drawn:drawn,ew:ewRows.length,ns:nsCols.length,S:S};
        g2.textBaseline='alphabetic';
      }
      /* 规划控制线: 红色虚线 dash 6-4 */
      if (b63.red) {
        let x0 = c.W, y0 = c.H, x1 = 0, y1 = 0;
        for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) {
          const l = c.line && c.line[y] && c.line[y][x];
          if (l === 'urban' || c.sub[y][x].some(Boolean)) {
            if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
          }
        }
        if (x1 > x0) {
          g2.strokeStyle = '#D32F2F'; g2.lineWidth = 2; g2.setLineDash([6, 4]);
          g2.strokeRect(ox + (x0 - .6) * S, oy + (y0 - .6) * S, (x1 - x0 + 2.2) * S, (y1 - y0 + 2.2) * S);
          g2.setLineDash([]);
          g2.fillStyle = '#D32F2F'; g2.font = '700 11px "Microsoft YaHei",sans-serif'; g2.textAlign = 'left';
          g2.fillText('规划控制线', ox + (x0 - .6) * S + 4, oy + (y0 - .6) * S - 4);
        }
      }
      /* 单点设施 */
      (c.points || []).forEach(pt2 => {
        const def = POINT[pt2.kind]; if (!def) return;
        const si = pt2.si || 0;
        const px = ox + (pt2.x + (si % 2) * .5) * S, py = oy + (pt2.y + Math.floor(si / 2) * .5) * S;
        g2.fillStyle = def.c; g2.fillRect(px + 1, py + 1, S / 2 - 2, S / 2 - 2);
        if (S >= 20) {
          g2.font = '700 10px "Microsoft YaHei"'; g2.textAlign = 'center';
          const tw = g2.measureText(def.n).width + 8;
          g2.fillStyle = 'rgba(247,243,232,.94)'; g2.fillRect(px + S / 4 - tw / 2, py - 15, tw, 14);
          g2.fillStyle = '#33454f'; g2.fillText(def.n, px + S / 4, py - 4);
        }
      });
      if (c.labels && scope.key === 'prov') c.labels.forEach(L => {
        const p = P(L.x + .5, L.y + .5);
        g2.font = '700 11px "Microsoft YaHei"'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
        const tw = g2.measureText(L.t).width + 14;
        g2.fillStyle = 'rgba(247,243,232,.92)'; g2.fillRect(p[0] - tw / 2, p[1] - 9, tw, 18);
        g2.fillStyle = '#33454f'; g2.fillText(L.t, p[0], p[1]); g2.textBaseline = 'alphabetic';
      });
      if (plan.layer === '功能分区') {
        const ZN = { a1: '行政区', b1: '商业区', r2: '居住区', m2: '工业区', a3: '文教区', a5: '医疗区', g2: '生态绿地', e2: '农业区' };
        const cent = {};
        for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) {
          const subs = c.sub[y][x].filter(Boolean); if (!subs.length) continue;
          const code = subs[0].slice(0, 2);
          const key = code === 'r1' ? 'r2' : code === 'm1' ? 'm2' : code === 'w' ? 'b1' : code;
          if (ZN[key]) { const cc = cent[key] || (cent[key] = { x: 0, y: 0, n: 0 }); cc.x += x; cc.y += y; cc.n++; }
        }
        g2.font = 'bold 13px sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
        Object.keys(cent).forEach(k => { const cc = cent[k]; if (cc.n < 2) return;
          const p = P(cc.x / cc.n + .5, cc.y / cc.n + .5);
          g2.lineWidth = 3; g2.strokeStyle = 'rgba(255,255,255,.9)';
          g2.strokeText(ZN[k], p[0], p[1]); g2.fillStyle = '#333'; g2.fillText(ZN[k], p[0], p[1]); });
        g2.textBaseline = 'alphabetic';
      }
      const layer = plan.layer || '建设';
      const dot = (x, y, col, r) => { const p = P(x + .5, y + .5);
        g2.fillStyle = col; g2.beginPath(); g2.arc(p[0], p[1], r, 0, 7); g2.fill();
        g2.strokeStyle = '#fff'; g2.lineWidth = 1.2; g2.stroke(); };
      for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) {
        const subs = c.sub[y][x], seed = (x * 37 + y * 91) % 17;
        const has = k => subs.some(z => z && k.test(z));
        if ((layer === '警情' || layer === '案件') && has(/^r/) && seed < 3) dot(x, y, '#b03a30', 4 + seed);
        else if ((layer === '廉政风险' || layer === '问题线索' || layer === '风险') && subs.some(Boolean) && seed < 2) dot(x, y, '#b03a30', 4);
        else if (layer === '学校' && has(/^a3/)) dot(x, y, '#3a7ca5', 6);
        else if (layer === '医院' && has(/^a5/)) dot(x, y, '#b04a3e', 6);
        else if ((layer === '在建项目' || layer === '重点项目监督') && subs.some(Boolean) && seed < 3) dot(x, y, '#FF9800', 5);
        else if ((layer === '征地' || layer === '耕地') && c.terr[y][x] === 'farm' && seed < 3) dot(x, y, '#8a6a1f', 3.5);
        else if (layer === '老旧小区' && has(/^r1/) && seed < 3) dot(x, y, '#8a6a33', 4);
      }
    }

    /* ---- 静态缓存 ---- */
    function dataSig() {
      return [c.W, c.H, plan.layer, JSON.stringify(plan.b63 || {}), MS.lowEnd ? 1 : 0,
        c.sub.map(r => r.map(s => s.join('')).join('|')).join(';'),
        c.terr.map(r => r.join(',')).join(';'),
        c.roads.length, (c.lines || []).length, (c.points || []).length].join('#');
    }
    function buildCache() {
      const S = S0();
      const wIso = c.W * S, hIso = c.H * S; const topPad = 0, botPad = 0; /* B63S1 */
      let scale = Math.min(dpr, 1.6);
      const pxArea = (wIso + 40) * (hIso + topPad + botPad) * scale * scale;
      if (pxArea > 7000000) scale *= Math.sqrt(7000000 / pxArea); /* 低端/大图限内存 */
      const off = document.createElement('canvas');
      off.width = Math.ceil((wIso + 40) * scale);
      off.height = Math.ceil((hIso + topPad + botPad) * scale);
      const g2 = off.getContext('2d');
      g2.setTransform(scale, 0, 0, scale, 0, 0);
      /* 缓存内 iso 原点：x 偏移 c.H*S/2+20，y 偏移 topPad */
      renderScene(g2, S, 20, topPad, performance.now());
      MS.cache = off; MS.cacheSize = S; MS.cacheScale = scale;
      MS.cacheOx = 20; MS.cacheOy = topPad;
      MS.cacheKey = dataSig(); MS.dirty = false;
    }

    /* ---- 动态层：车辆/水纹/选中/预览 ---- */
    function drawCars(time) {
      if (S0() < 20) return;
      const pt = makePainter(ctx, S0(), view.ox, view.oy, 1);
      const avTx = Math.floor(c.W * .58) + .5;
      const cols = ['#8A9299', '#5E6E7E', '#7A4A42', '#C8C4B8', '#44586A', '#9A8A6A'];
      const n = MS.lowEnd ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const yy = ((time / 5200) + i / n) % 1 * c.H;
        const yy2 = c.H - (((time / 6100) + i / n) % 1 * c.H);
        carAt(pt, avTx - .22, yy, cols[i % cols.length]);
        carAt(pt, avTx + .22, yy2, cols[(i + 3) % cols.length]);
      }
    }
    function carAt(pt, gx, gy, col) {
      const { u, P, box, g2 } = pt;
      const p = P(gx, gy);
      g2.beginPath(); g2.ellipse(p[0] + 3 * u, p[1] + 1.6 * u, 10 * u, 4 * u, 0, 0, 7);
      g2.fillStyle = 'rgba(35,38,36,.28)'; g2.fill();
      box(gx - .07, gy - .2, .14, .4, 5.4 * u, col, { win: false, noShadow: true, roofBox: false });
      g2.fillStyle = 'rgba(40,56,72,.92)';
      g2.beginPath(); g2.ellipse(p[0], p[1] - 6 * u, 3 * u, 4.6 * u, .5, 0, 7); g2.fill();
    }
    function drawOverlay(time) {
      const S = S0(), pt = makePainter(ctx, S, view.ox, view.oy, 2);
      const { P, poly, line, u } = pt;
      /* 道路预览 */
      if (plan.tool && plan.tool.kind === 'line' && plan.roadStart) {
        const p = P(plan.roadStart.x + .5, plan.roadStart.y + .5);
        ctx.fillStyle = '#3f7d5c'; ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '700 10px "Microsoft YaHei"'; ctx.textAlign = 'center';
        ctx.fillText('起', p[0], p[1] + 3.5);
        if (plan.sel && (plan.sel.x !== plan.roadStart.x || plan.sel.y !== plan.roadStart.y)) {
          const pts = lineBetween(plan.roadStart.x, plan.roadStart.y, plan.sel.x, plan.sel.y);
          const v = validatePlan(g, scope);
          ctx.strokeStyle = v.ok ? 'rgba(63,160,90,.85)' : 'rgba(200,60,50,.85)';
          ctx.lineWidth = Math.max(4, S * .3); ctx.lineCap = 'round'; ctx.setLineDash([8, 5]);
          ctx.beginPath();
          pts.forEach((q, i) => { const pp = P(q[0] + .5, q[1] + .5);
            i ? ctx.lineTo(pp[0], pp[1]) : ctx.moveTo(pp[0], pp[1]); });
          ctx.stroke(); ctx.setLineDash([]);
        }
      }
      /* 选中菱形 + 小地块预览 */
      if (plan.sel) {
        const { x, y, si } = plan.sel;
        const diamond = (x0, y0, w, style, lw, dash) => { /* B63S1 方框选中 */
          const a = P(x0, y0);
          ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.setLineDash(dash || []);
          ctx.strokeRect(a[0] + 1, a[1] + 1, w * S - 2, w * S - 2); ctx.setLineDash([]);
        };
        diamond(x - 1, y - 1, 3, 'rgba(255,255,255,.9)', 3.2); /* B63MOBILE 3x3吸附框 */
        diamond(x - 1, y - 1, 3, '#6D5BD6', 2, []);
        diamond(x, y, 1, '#6D5BD6', 2, [6, 4]);
        if (si != null) {
          const sx = x + (si % 2) * .5, sy = y + Math.floor(si / 2) * .5;
          if (plan.tool || plan.op) {
            const v = validatePlan(g, scope);
            poly([P(sx, sy), P(sx + .5, sy), P(sx + .5, sy + .5), P(sx, sy + .5)],
              v.ok ? 'rgba(63,190,100,.42)' : 'rgba(220,60,50,.42)');
            const p = P(sx + .25, sy + .25);
            ctx.fillStyle = v.ok ? '#1e6b3a' : '#8c1f16';
            ctx.font = '900 ' + Math.max(14, S * .4) + 'px "Microsoft YaHei"';
            ctx.textAlign = 'center'; ctx.fillText(v.ok ? '✓' : '✕', p[0], p[1] + S * .14);
          }
          diamond(sx, sy, .5, '#5b3b6f', 2.6);
        }
      }
      if (window.B59) B59.drawMarkers(ctx, P, S, g);
      /* 指南针 + 比例说明 */
      ctx.fillStyle = 'rgba(247,243,232,.94)'; ctx.strokeStyle = '#51636c'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(20, 20, 12, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#33454f'; ctx.font = '700 10px "Microsoft YaHei"'; ctx.textAlign = 'center';
      ctx.fillText('北', 20, 24);
      ctx.fillStyle = 'rgba(247,243,232,.9)'; ctx.font = '10px "Microsoft YaHei"'; ctx.textAlign = 'left';
      ctx.fillText('每格 = 1 地块 · 点选自动放大', 10, H - 8);
      const miniKey = [view.ox | 0, view.oy | 0, S0() | 0].join(',');
      if (MS.miniKey !== miniKey) { MS.miniKey = miniKey; drawMini(); }
    }
    function drawMini() {
      const mm = document.getElementById('planMini');
      if (!mm || !plan.minimap) return;
      const mctx = mm.getContext('2d'), mmW = mm.width, mmH = mm.height;
      mctx.fillStyle = '#3b3f42'; mctx.fillRect(0, 0, mmW, mmH);
      const sx = mmW / c.W, sy = mmH / c.H;
      for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) {
        const t = c.terr[y][x], dom = c.sub[y][x].find(Boolean);
        mctx.fillStyle = dom === 'a1' ? '#e8dec2'
          : (t === 'forest' || (dom && ZONE[dom] && ZONE[dom].cat === '绿地')) ? '#8fa87a'
          : dom ? '#c9b18c' : t === 'water' ? '#a9c3c9' : '#efe6cf';
        mctx.fillRect(x * sx, y * sy, Math.max(1, sx - .4), Math.max(1, sy - .4));
      }
      /* 视口框（由 iso 中心反算） */
      const S = S0();
      const cxT = (W / 2 - view.ox) / S, cyT = (H / 2 - view.oy) / S; /* B63S1 */
      const vw = W / S, vh = H / S;
      mctx.strokeStyle = '#e3b93e'; mctx.lineWidth = 1.6;
      mctx.strokeRect(cl((cxT - vw / 2) * sx, 0, mmW), cl((cyT - vh / 2) * sy, 0, mmH),
        cl(vw * sx, 4, mmW), cl(vh * sy, 4, mmH));
    }

    /* ---- 主绘制：贴缓存 + 动态层；生长/缩放中直绘 ---- */
    let lastFrame = 0;
    const draw = (time) => {
      time = time || performance.now();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#C9CFC6'); bg.addColorStop(.55, '#B4BBA6'); bg.addColorStop(1, '#A3AC92');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      const growing = Object.keys(MS.grow).length > 0;
      if (!MS.sigT || time - MS.sigT > 400) { MS.sig = dataSig(); MS.sigT = time; }
      const sig = MS.sig;
      if (!growing && (MS.dirty || !MS.cache || MS.cacheKey !== sig ||
          Math.abs(MS.cacheSize - S0()) / S0() > .02)) {
        if (!MS.pinching) buildCache();
      }
      if (growing || !MS.cache) {
        renderScene(ctx, S0(), view.ox, view.oy, time);
      } else {
        const k = S0() / MS.cacheSize; /* 缩放中先缩放缓存图，松手重绘保清晰 */
        const dw = MS.cache.width / MS.cacheScale * k;
        const dh = MS.cache.height / MS.cacheScale * k;
        ctx.drawImage(MS.cache, view.ox - MS.cacheOx * k, view.oy - MS.cacheOy * k, dw, dh);
      }
      /* 大气透视 */
      const fog = ctx.createLinearGradient(0, 0, 0, H * .34);
      fog.addColorStop(0, 'rgba(216,222,222,.34)'); fog.addColorStop(1, 'rgba(216,222,222,0)');
      ctx.fillStyle = fog; ctx.fillRect(0, 0, W, H * .34);
      /* B63S1 像素网格无等距车辆 */
      drawOverlay(time);
      /* FPS 监测 → 低端降级 */
      if (lastFrame && time - lastFrame < 250) {
        MS.frameMs.push(time - lastFrame);
        if (MS.frameMs.length >= 60) {
          const avg = MS.frameMs.reduce((s2, v) => s2 + v, 0) / MS.frameMs.length;
          MS.frameMs = [];
          MS.fps = Math.round(1000 / Math.max(1, avg));
          /* 连续两个窗口慢才降级，避免启动建缓存误判 */
          MS.slowWin = avg > 34 ? (MS.slowWin || 0) + 1 : 0;
          if (MS.slowWin >= 2 && !MS.lowEnd) { MS.lowEnd = true; MS.dirty = true; }
        }
      }
      lastFrame = time;
    };
    window.__planDraw = () => draw(performance.now());
    /* 动画循环：仅在画布在 DOM 且（生长/车辆/惯性）时跑 */
    const loop = (time) => {
      if (!document.body.contains(cv)) { MS.raf = 0; return; }
      if (MS.inertia) {
        view.ox += MS.inertia.x; view.oy += MS.inertia.y;
        MS.inertia.x *= .92; MS.inertia.y *= .92;
        if (Math.hypot(MS.inertia.x, MS.inertia.y) < .4) MS.inertia = null;
      }
      draw(time);
      MS.raf = requestAnimationFrame(loop);
    };
    if (MS.raf) cancelAnimationFrame(MS.raf);
    MS.raf = requestAnimationFrame(loop);
    window.__mapV2 = { state: MS, view: () => view, kinds: () => MS.kinds };

    /* ---- 手势：单指跟手平移+惯性 / 双指缩放 / 单击大容错选中 / 长按菜单 ---- */
    const pointers = new Map();
    let gesture = null, longTimer = null;
    const toTileF = (clientX, clientY) => { /* B63S1 */
      const r = cv.getBoundingClientRect(), S = S0();
      let gx = (clientX - r.left - view.ox) / S, gy = (clientY - r.top - view.oy) / S;
      /* 大容错：点偏到图外 0.7 格内仍吸附到最近地块（手指粗也能点中） */
      gx = cl(gx, -.7, c.W - .3); gy = cl(gy, -.7, c.H - .3);
      const x = cl(Math.floor(gx), 0, c.W - 1), y = cl(Math.floor(gy), 0, c.H - 1);
      const si = (gy - y >= .5 ? 2 : 0) + (gx - x >= .5 ? 1 : 0);
      return { x, y, si, gx, gy };
    };
    const zoomAt = (clientX, clientY, factor) => {
      const r = cv.getBoundingClientRect();
      const mx2 = clientX - r.left, my2 = clientY - r.top;
      const old = view.size;
      view.size = cl(old * factor, 11, 76);
      const k = view.size / old;
      view.ox = mx2 - (mx2 - view.ox) * k;
      view.oy = my2 - (my2 - view.oy) * k;
    };
    const refreshBars = () => { planInfoBar(g, window.GOV_SCOPE(g)); planSelBar(g, window.GOV_SCOPE(g)); };
    const tapTile = (clientX, clientY, longPress) => {
      const t = toTileF(clientX, clientY);
      const sc = window.GOV_SCOPE(g);
      if (plan.otherLayer) {
        plan.sel = { x: t.x, y: t.y, si: t.si };
        if (window.__toast) window.__toast('查看模式：' + plan.layer + '图层由' + (POSTSYS.LAYER_OWNER[plan.layer] || '主管部门') + '负责，不能操作');
        refreshBars(); return;
      }
      if (longPress) {
        plan.sel = { x: t.x, y: t.y, si: t.si };
        centerTile(t.x, t.y, 44);
        if (sc.canBuild) {
          plan.drawer = 'half';
          const dr = document.getElementById('planDrawer');
          if (dr) { dr.className = 'planDrawer half';
            const bb = document.getElementById('planBuildBtn');
            if (bb) bb.textContent = '建设（半开）▲'; }
          if (window.__toast) window.__toast('已打开建设菜单：选项目 → 点小地块预览 → 确认');
        } else if (window.__toast) window.__toast(sc.perm === 'approve'
          ? '发改岗在下方立项清单审批/否决，不能施工' : '当前岗位无建设权限，下方是本环节/业务操作');
        refreshBars(); return;
      }
      if (plan.tool && plan.tool.kind === 'line') {
        if (!plan.roadStart) {
          plan.roadStart = { x: t.x, y: t.y };
          plan.sel = { x: t.x, y: t.y, si: null };
          if (window.__toast) window.__toast('道路起点已定，再点终点看预览');
        } else plan.sel = { x: t.x, y: t.y, si: null };
        refreshBars(); return;
      }
      if (plan.tool || plan.op) {
        plan.sel = { x: t.x, y: t.y, si: t.si };
        centerTile(t.x, t.y, 44);
        refreshBars(); return;
      }
      if (view.size < 34 || !plan.sel || plan.sel.x !== t.x || plan.sel.y !== t.y) {
        plan.sel = { x: t.x, y: t.y, si: view.size >= 34 ? t.si : null };
        centerTile(t.x, t.y, 44);
      } else plan.sel = { x: t.x, y: t.y, si: t.si };
      refreshBars();
    };
    cv.style.touchAction = 'none';
    cv.onpointerdown = ev => {
      ev.preventDefault();
      try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
      MS.inertia = null;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pointers.size === 2) {
        const pts = [...pointers.values()];
        gesture = { type: 'pinch', d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
          mx: (pts[0].x + pts[1].x) / 2, my: (pts[0].y + pts[1].y) / 2 };
        MS.pinching = true;
        if (longTimer) { clearTimeout(longTimer); longTimer = null; }
        return;
      }
      gesture = { type: 'maybe', sx: ev.clientX, sy: ev.clientY, ox: view.ox, oy: view.oy,
        t: Date.now(), moved: false, vx: 0, vy: 0, lx: ev.clientX, ly: ev.clientY, lt: performance.now() };
      if (longTimer) clearTimeout(longTimer);
      longTimer = setTimeout(() => {
        if (gesture && gesture.type === 'maybe' && !gesture.moved) {
          gesture.type = 'long'; tapTile(ev.clientX, ev.clientY, true);
        }
      }, 550);
    };
    cv.onpointermove = ev => {
      if (!pointers.has(ev.pointerId)) return;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (gesture && gesture.type === 'pinch' && pointers.size >= 2) {
        ev.preventDefault();
        const pts = [...pointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const mx2 = (pts[0].x + pts[1].x) / 2, my2 = (pts[0].y + pts[1].y) / 2;
        if (gesture.d > 0) zoomAt(mx2, my2, d / gesture.d);
        view.ox += mx2 - gesture.mx; view.oy += my2 - gesture.my;
        gesture.d = d; gesture.mx = mx2; gesture.my = my2;
        return;
      }
      if (!gesture || gesture.type !== 'maybe') return;
      const dx = ev.clientX - gesture.sx, dy = ev.clientY - gesture.sy;
      if (Math.hypot(dx, dy) > 8) {
        gesture.moved = true;
        if (longTimer) { clearTimeout(longTimer); longTimer = null; }
        /* 单指拖动 1:1 跟手，只移动地图，绝不施工扣钱 */
        view.ox = gesture.ox + dx; view.oy = gesture.oy + dy;
        const now = performance.now(), dt = Math.max(1, now - gesture.lt);
        gesture.vx = (ev.clientX - gesture.lx) / dt * 16;
        gesture.vy = (ev.clientY - gesture.ly) / dt * 16;
        gesture.lx = ev.clientX; gesture.ly = ev.clientY; gesture.lt = now;
        ev.preventDefault();
      }
    };
    const endPointer = ev => {
      const wasPinch = gesture && gesture.type === 'pinch';
      pointers.delete(ev.pointerId);
      if (longTimer) { clearTimeout(longTimer); longTimer = null; }
      if (wasPinch) {
        if (pointers.size === 0) { gesture = null; MS.pinching = false; MS.dirty = true; }
        return;
      }
      if (gesture && gesture.type === 'maybe') {
        if (!gesture.moved && Date.now() - gesture.t < 550) {
          const nowT = Date.now(), lt = MS._lastTap || { t: 0, x: 0, y: 0 }; /* B63MOBILE 双击放大一级 */
          if (nowT - lt.t < 350 && Math.hypot(ev.clientX - lt.x, ev.clientY - lt.y) < 40) {
            zoomAt(ev.clientX, ev.clientY, 1.6); MS.dirty = true; MS._lastTap = { t: 0, x: 0, y: 0 };
            if (window.__planDraw) __planDraw();
          } else { MS._lastTap = { t: nowT, x: ev.clientX, y: ev.clientY }; tapTile(ev.clientX, ev.clientY, false); }
        }
        else if (gesture.moved && Math.hypot(gesture.vx, gesture.vy) > 2)
          MS.inertia = { x: cl(gesture.vx, -28, 28), y: cl(gesture.vy, -28, 28) };
      }
      if (pointers.size === 0) gesture = null;
    };
    cv.onpointerup = endPointer;
    cv.onpointercancel = ev => { pointers.delete(ev.pointerId); gesture = null; MS.pinching = false;
      if (longTimer) { clearTimeout(longTimer); longTimer = null; } };
    cv.oncontextmenu = e => e.preventDefault();
    cv.onwheel = ev => { ev.preventDefault(); zoomAt(ev.clientX, ev.clientY, ev.deltaY < 0 ? 1.12 : 0.89);
      clearTimeout(MS.zoomT); MS.zoomT = setTimeout(() => { MS.dirty = true; }, 180); };
    draw(performance.now());
    refreshBars();
  };

  window.bindCityTools = function (g) {
    /* B63S1 左/底工具条与图例开关 */
    (function () {
      const saveB63 = () => { try { localStorage.setItem('b63map', JSON.stringify(plan.b63)); } catch (e) {} };
      const leg = document.getElementById('b63Legend');
      const syncLeg = () => {
        if (!leg) return;
        leg.classList.toggle('closed', !plan.b63.legend);
        leg.querySelectorAll('[data-b63toggle]').forEach(b => {
          const k = b.getAttribute('data-b63toggle');
          b.classList.toggle('on', k === 'red' ? plan.b63.red : k === 'road' ? plan.b63.road : plan.b63.legend);
          if (k === 'legend') b.textContent = plan.b63.legend ? '折叠' : '展开';
        });
        const ln = document.getElementById('b63LayerName');
        if (ln) ln.textContent = plan.layer || '建设';
      };
      syncLeg();
      document.querySelectorAll('[data-b63toggle]').forEach(b => b.onclick = () => {
        const k = b.getAttribute('data-b63toggle');
        if (k === 'red') plan.b63.red = !plan.b63.red;
        else if (k === 'road') plan.b63.road = !plan.b63.road;
        else plan.b63.legend = !plan.b63.legend;
        saveB63(); syncLeg();
        if (window.__planDraw) __planDraw();
      });
      /* B63MOBILE 需求屏: 供给-需求两列, 超出标红; 数字随地图建筑/在建进度 */
      const demandHTML = () => {
        const c = g.townGrid, cnt = {};
        if (c && c.sub) c.sub.forEach(r => r.forEach(subs => (subs || []).forEach(z => { if (z) cnt[z] = (cnt[z] || 0) + .25; })));
        const pts = (c && c.points) || [];
        const projs = (g.mapProjects || []).filter(p => !p.scopeKey || (c && p.scopeKey === c.scopeKey));
        const wip = kws => projs.filter(p => kws.some(k => (p.name || '').includes(k) || p.key === k))
          .reduce((a, p) => a + (p.stage >= 5 ? 1 : p.stage === 4 ? p.progress / 100 : .15), 0);
        const res = (cnt.r1||0)+(cnt.r2||0)+(cnt.r3||0), com = (cnt.b1||0)+(cnt.b2||0),
          ind = (cnt.m1||0)+(cnt.m2||0)+(cnt.m3||0), edu = cnt.a3||0, med = cnt.a5||0;
        const pop = Math.round(res * 7500);
        const rows = [
          ['市民需求·住房(套)', Math.round(res * 2400) + Math.round(wip(['住宅','r1','r2','r3']) * 600), Math.max(1, Math.round(pop / 3.2))],
          ['就业岗位(个)', Math.round(com * 15000 + ind * 16000 + edu * 6000 + med * 8000) + projs.reduce((a,p)=>a+Math.round((p.jobs||0)*(p.stage>=5?1:p.stage===4?p.progress/100:.1)),0), Math.max(1, Math.round(pop * .62))],
          ['商业岗位(个)', Math.round(com * 15000) + Math.round(wip(['商业','b1','b2']) * 3750), Math.max(1, Math.round(pop * .18))],
          ['工业岗位(个)', Math.round(ind * 16000) + Math.round(wip(['工业','m1','m2','m3']) * 4000), Math.max(1, Math.round(pop * .22))],
          ['教育学位(个)', Math.round(edu * 6000) + Math.round(wip(['学校','教育','a3']) * 1500), Math.max(1, Math.round(pop * .16))],
          ['医疗床位(张)', Math.round(med * 8000) + Math.round(wip(['医院','医疗','a5']) * 2000), Math.max(1, Math.round(pop * .06))],
          ['电力供给(MW)', pts.filter(p=>p.kind==='power').length * 120 + Math.round(wip(['power','变电']) * 120) + 400, Math.round(pop / 900) + Math.round(ind * 18)],
          ['供水能力(万吨/日)', pts.filter(p=>p.kind==='water').length * 8 + Math.round(wip(['water','自来水']) * 8) + 20, Math.round(pop / 22000) + 6],
          ['污水处理(万吨/日)', pts.filter(p=>p.kind==='waste').length * 6 + Math.round(wip(['waste','污水']) * 6) + 12, Math.round(pop / 30000) + 4],
        ];
        window.__b63Demand = rows.map(r => ({ name: r[0], supply: r[1], demand: r[2] }));
        return '<h3>需求面板</h3><div class="drow dhead"><span>项目</span><span>供给</span><span>需求</span></div>' +
          rows.map(([n, sup, dem]) => { const over = dem > sup, pct = Math.min(100, sup / Math.max(1, dem) * 100);
            return '<div class="drow"><span>' + n + '</span><span class="' + (over ? 'over' : '') + '">' + sup.toLocaleString() +
              '</span><span>' + dem.toLocaleString() + (over ? ' <span class="over">缺' + (dem - sup).toLocaleString() + '</span>' : '') +
              '</span><span class="bar"><i class="' + (over ? 'short' : '') + '" style="width:' + pct.toFixed(0) + '%"></i></span></div>'; }).join('') +
          '<p class="sm dim">供给按地图实际建筑格数与在建进度折算，建成/推进后当场变化。</p>';
      };
      window.__b63DemandHTML = demandHTML;
      const exitBtn = document.getElementById('b63ExitMap'); if (exitBtn) exitBtn.onclick = () => { window.__govTab = 'approve'; if (window.__render) __render(); };
      const selBarEl = document.getElementById('planSelBar');
      if (selBarEl && !selBarEl.__b63drag) { selBarEl.__b63drag = 1; let sy = null;
        selBarEl.addEventListener('pointerdown', e => { if (e.clientY - selBarEl.getBoundingClientRect().top < 34) sy = e.clientY; });
        selBarEl.addEventListener('pointerup', e => { if (sy != null && sy - e.clientY > 24) selBarEl.classList.add('tall');
          else if (sy != null && e.clientY - sy > 24) selBarEl.classList.remove('tall'); sy = null; });
      }
      const setBar = k => document.querySelectorAll('[data-b63bar]').forEach(b =>
        b.classList.toggle('on', b.getAttribute('data-b63bar') === k));
      document.querySelectorAll('[data-b63bar]').forEach(b => b.onclick = () => {
        const k = b.getAttribute('data-b63bar'); setBar(k);
        const sc = window.GOV_SCOPE(g);
        if (k === 'build') {
          plan.drawer = 'half';
          const dr = document.getElementById('planDrawer');
          if (dr) { dr.className = 'planDrawer half open'; if(window.innerWidth>640)dr.scrollIntoView({ block: 'nearest' }); } /* B63MOBILE2 */
          if (window.__toast) __toast('选项目 → 点地块预览 → 确认立项');
        } else if (k === 'demolish') {
          plan.tool = { kind: 'demolish', key: 'demolish' }; plan.op = null;
          if (window.__toast) __toast('拆除模式：点地块预览，确认才拆');
          planSelBar(g, sc); planInfoBar(g, sc);
        } else if (k === 'demand') { /* B63MOBILE */
          const el = document.getElementById('b63Demand');
          if (el) { el.innerHTML = demandHTML(); el.classList.toggle('open'); }
        } else if (k === 'tool') {
          const el = document.getElementById('b63Left'); if (el) el.classList.toggle('open');
        } else if (k === 'layer') {
          const el = document.getElementById('planLayers');
          if (el && window.innerWidth <= 640) el.classList.toggle('open');
          else if (el) { el.scrollIntoView({ block: 'nearest' }); el.style.outline = '2px solid #6D5BD6';
            setTimeout(() => el.style.outline = '', 1200); }
        } else if (k === 'view') {
          plan.tool = null; plan.op = null; plan.preview = null; plan.roadStart = null;
          planSelBar(g, sc); planInfoBar(g, sc);
          if (window.__planDraw) __planDraw();
        } else if (k === 'advance') {
          const nb = document.getElementById('btnNextWeekBar');
          if (nb) nb.click(); else if (window.__toast) __toast('去任务页点「推进一月」');
        }
      });
      document.querySelectorAll('[data-b63tool]').forEach(b => b.onclick = () => {
        const k = b.getAttribute('data-b63tool');
        document.querySelectorAll('[data-b63tool]').forEach(x =>
          x.classList.toggle('on', x === b && k !== 'plus'));
        const sc = window.GOV_SCOPE(g);
        if (k === 'pointer' || k === 'box') {
          plan.tool = null; plan.op = null;
          if (window.__toast) __toast(k === 'box' ? '框选查看：点地块看详情，拖动平移' : '指针：点地块查看，拖动平移，双指缩放');
          planSelBar(g, sc); planInfoBar(g, sc);
        } else if (k === 'line') {
          if (!sc.canBuild) { if (window.__toast) __toast('本岗位无建设权限：不显示建造与拆除按钮'); return; }
          plan.tool = { kind: 'line', key: 'road' }; plan.op = null; plan.roadStart = null;
          if (window.__toast) __toast('道路拉线：点起点 → 点终点 → 确认');
          planSelBar(g, sc); planInfoBar(g, sc);
        } else if (k === 'plus') {
          const zb = document.querySelector('[data-zoom="1"]');
          if (zb) zb.click();
        }
      });
    })();
    const scope = window.GOV_SCOPE(g);
    const rerender = () => { if (window.__render) window.__render(); };
    /* 图层切换：本岗位图层可操作，其他图层只查看并明示负责单位 */
    (function(){var mb=document.getElementById('planMoreLayers');if(mb)mb.onclick=function(){plan.moreLayers=!plan.moreLayers;if(window.__render)__render();};})();
      document.querySelectorAll('[data-planlayer2]').forEach(b => {
      b.onclick = () => {
        plan.layer = b.dataset.planlayer2; /* B59FIX-LAYER */
        plan.otherLayer = b.dataset.other === '1';
        plan.preview = null;
        document.querySelectorAll('[data-planlayer2]').forEach(x => {
          x.classList.toggle('on', x === b);
          x.classList.toggle('other', x === b && plan.otherLayer);
        });
        planInfoBar(g, window.GOV_SCOPE(g));
        planSelBar(g, window.GOV_SCOPE(g));
        if (window.__planDraw) window.__planDraw();
        if (plan.otherLayer && window.__toast)
          window.__toast('查看模式：' + plan.layer + '图层由' + (POSTSYS.LAYER_OWNER[plan.layer] || '主管部门') + '负责，不能操作');
      };
    });
    /* 抽屉三态：收起 → 半开 → 全开 → 收起 */
    const buildBtn = document.getElementById('planBuildBtn');
    if (buildBtn) buildBtn.onclick = () => {
      plan.drawer = plan.drawer === 'collapsed' ? 'half' : plan.drawer === 'half' ? 'full' : 'collapsed';
      const dr = document.getElementById('planDrawer');
      if (dr) dr.className = 'planDrawer ' + plan.drawer;
      buildBtn.textContent = '建设' + (plan.drawer === 'collapsed' ? ' ▲' : plan.drawer === 'half' ? '（半开）▲' : '（全开）▼');
      setTimeout(() => window.initCityCanvas(g), 40);
    };
    document.querySelectorAll('[data-plancat]').forEach(b => {
      b.onclick = () => { plan.cat = b.dataset.plancat; if (plan.drawer === 'collapsed') plan.drawer = 'half'; rerender(); };
    });
    document.querySelectorAll('[data-plantool]').forEach(b => {
      b.onclick = () => {
        const [kind, key] = b.dataset.plantool.split(':');
        plan.tool = { kind, key }; plan.op = null; plan.preview = null; plan.roadStart = null; var _dr=document.getElementById('planDrawer'); if(_dr)_dr.classList.remove('open'); /* B63MOBILE2 选项目关抽屉露地图 */
        document.querySelectorAll('[data-plantool]').forEach(x => x.classList.toggle('on', x === b));
        const ct = document.getElementById('planCancelTool'); if (ct) ct.disabled = false;
        planInfoBar(g, window.GOV_SCOPE(g));
        planSelBar(g, window.GOV_SCOPE(g));
        if (window.__planDraw) window.__planDraw();
      };
    });
    document.querySelectorAll('[data-planop]').forEach(b => {
      b.onclick = () => {
        plan.op = planOps(window.GOV_SCOPE(g)).find(o => o.id === b.dataset.planop) || null;
        plan.tool = null; plan.preview = null; plan.roadStart = null;
        document.querySelectorAll('[data-planop]').forEach(x => x.classList.toggle('on', x === b));
        planInfoBar(g, window.GOV_SCOPE(g));
        planSelBar(g, window.GOV_SCOPE(g));
        if (window.__planDraw) window.__planDraw();
      };
    });
    document.querySelectorAll('[data-permact]').forEach(b => {
      b.onclick = () => {
        const [id, act] = b.dataset.permact.split(':');
        const r = permAct(g, id, act);
        if (window.__toast) window.__toast(r.msg);
        rerender();
      };
    });
    document.querySelectorAll('[data-approve]').forEach(b => {
      b.onclick = () => {
        const [id, decision] = b.dataset.approve.split(':');
        const proj = approvalProjects(g).find(p2 => p2.id === id);
        if (!proj) return;
        plan.preview = { type: 'approve', proj, decision };
        plan.tool = null; plan.op = null;
        planInfoBar(g, window.GOV_SCOPE(g));
        planSelBar(g, window.GOV_SCOPE(g));
      };
    });
    const cancelTool = document.getElementById('planCancelTool');
    if (cancelTool) cancelTool.onclick = () => {
      plan.tool = null; plan.op = null; plan.preview = null; plan.roadStart = null;
      rerender();
    };
    const undoBtn = document.getElementById('planUndo');
    if (undoBtn) undoBtn.onclick = () => undoPlan(g);
    /* 缩放按钮（44px） */
    document.querySelectorAll('#planCard [data-zoom]').forEach(b => {
      b.onclick = () => {
        const d = Number(b.dataset.zoom);
        if (d === 0) { view.init = false; window.initCityCanvas(g); return; }
        const cv = document.getElementById('cityCanvas');
        const r = cv.getBoundingClientRect();
        const old = view.size;
        view.size = cl(old + d * 4, 5, 64);
        const k = view.size / old, mx2 = r.width / 2, my2 = r.height / 2;
        view.ox = mx2 - (mx2 - view.ox) * k;
        view.oy = my2 - (my2 - view.oy) * k;
        if (window.__planDraw) window.__planDraw();
      };
    });
    /* 缩略图右下角可收起，不挡建设按钮（抽屉在地图下方） */
    const miniWrap = document.getElementById('planMiniWrap');
    const miniShow = document.getElementById('planMiniShow');
    const applyMini = () => {
      if (miniWrap) miniWrap.style.display = plan.minimap ? '' : 'none';
      if (miniShow) miniShow.style.display = plan.minimap ? 'none' : '';
      if (window.__planDraw) window.__planDraw();
    };
    const miniToggle = document.getElementById('planMiniToggle');
    if (miniToggle) miniToggle.onclick = () => { plan.minimap = false; applyMini(); };
    if (miniShow) miniShow.onclick = () => { plan.minimap = true; applyMini(); };
    if (miniWrap) miniWrap.onclick = e => { if (e.target.id === 'planMini') { view.init = false; window.initCityCanvas(g); } };
    applyMini();
    /* 全屏建设：页面内全屏布局（iOS 不依赖 requestFullscreen），记住状态 */
    const setFS = on => {
      document.body.classList.toggle('planFS', on);
      try { localStorage.setItem('fy_plan_fs', on ? '1' : '0'); } catch (e) {}
      const fb = document.getElementById('btnPlanFS');
      if (fb) fb.textContent = on ? '退出全屏' : (fb.dataset.fslabel || '全屏地图');
      view.init = false;
      setTimeout(() => window.initCityCanvas(g), 50);
    };
    const fsBtn = document.getElementById('btnPlanFS');
    if (fsBtn) fsBtn.onclick = () => setFS(!document.body.classList.contains('planFS'));
    const exitBtn = document.getElementById('btnPlanExitFS');
    if (exitBtn) exitBtn.onclick = () => setFS(false);
    let wantFS = false;
    try { wantFS = localStorage.getItem('fy_plan_fs') === '1'; } catch (e) {}
    if (wantFS && !document.body.classList.contains('planFS')) setFS(true);
    else if (!wantFS && document.body.classList.contains('planFS')) setFS(false);
    /* 数据页签（只绑规划卡内，不碰底栏 data-maintab） */
    document.querySelectorAll('#planCard [data-tab]').forEach(btn => {
      btn.onclick = () => {
        const i = Number(btn.dataset.tab);
        document.querySelectorAll('#planCard [data-tab]').forEach(b2 => {
          const on = Number(b2.dataset.tab) === i;
          b2.style.background = on ? '#f4eefa' : 'transparent';
          b2.style.color = on ? '#5b3b6f' : '#7a7186';
          b2.style.borderBottom = '2px solid ' + (on ? '#7b5a96' : 'transparent');
        });
        document.querySelectorAll('#planCard [data-tabpane]').forEach(p2 => {
          p2.style.display = Number(p2.dataset.tabpane) === i ? '' : 'none';
        });
      };
    });
    const bn = document.getElementById('btnNation');
    if (bn) bn.onclick = () => { document.body.classList.remove('planFS'); window.__setNationMode(true); rerender(); };
    const bb = document.getElementById('btnBackProv');
    if (bb) bb.onclick = () => { window.__setNationMode(false); rerender(); };
    if (document.getElementById('nationCanvas')) window.initNationCanvas(g);
    planInfoBar(g, scope);
    planSelBar(g, scope);
  };

  /* 两点之间取格点（Bresenham） */
  function lineBetween(x0, y0, x1, y1) {
    const pts = [];
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    let sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0, y = y0, guard = 0;
    while (guard++ < 4000) {
      pts.push([x, y]);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
    return pts;
  }

  /* 建设联动：建设动作同步指标/政绩/省份排行（buildScore 累计，省份页折算） */
  function linkBuild(g, kind, n) {
    const p = g.player; if (!p.metrics) p.metrics = {};
    const M = p.metrics, cl2 = (v,a,b)=>Math.max(a,Math.min(b,v));
    const cat = {r1:'res',r2:'res',r3:'res',b1:'com',b2:'com',m1:'ind',m2:'ind',m3:'ind',w:'com',a1:'gov',a3:'edu',a5:'med',g1:'green',g2:'green',g3:'green',e2:'green',
      road:'road',metro:'road',expwy:'road',rail:'road',hsr:'road',water:'util',power:'util',waste:'util',fire:'util',airport:'com',port:'com',station:'com',demolish:'demolish'}[kind] || 'gov';
    const w = {ind:[.16,0,.06,0],com:[.13,.10,0,0],res:[.05,0,0,.12],edu:[.02,0,0,.14],med:[.02,0,0,.14],green:[0,0,.14,.08],gov:[.03,.04,0,.04],road:[.10,.08,0,.03],util:[.04,0,.06,.08],demolish:[-.06,0,0,-.10]}[cat];
    M.gdp = cl2((M.gdp||50)+w[0]*n,0,100); M.biz = cl2((M.biz||50)+w[1]*n,0,100);
    M.eco = cl2((M.eco||50)+w[2]*n,0,100); M.welfare = cl2((M.welfare||50)+w[3]*n,0,100);
    M.fiscal = cl2((M.fiscal||50)+(w[0]*.5)*n,0,100);
    g.buildScore = Math.max(-2, Math.min(8, (g.buildScore||0) + (cat==='demolish'?-0.012:0.012)*n));
    p.perf = Math.round(((p.perf||0) + (cat==='demolish'?-0.02:0.03)*n)*10)/10;
  }

  /* 绘制全国地图 */
  window.initNationCanvas = function (g) {
    const cv = document.getElementById('nationCanvas');
    if (!cv || !window.CHINA_MAP) return;
    const MAP = window.CHINA_MAP;
    const ctx = cv.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sc = Math.min(W / MAP.w, H / MAP.h) * 0.94;
    const ox = (W - MAP.w * sc) / 2, oy = (H - MAP.h * sc) / 2;
    const pos = g.player.position || {};
    const myProv = (pos.province || '').replace(/(省|市|自治区|特别行政区)$/, '');

    const shapes = MAP.shapes.map(sp => {
      const nums = [];
      sp.d.split('Z').forEach(seg => {
        const arr = seg.replace(/[ML]/g, ',').split(',').filter(Boolean).map(Number);
        if (arr.length >= 6) nums.push(arr);
      });
      return { sp, nums };
    });

    const isMine = sp => sp.n === myProv || (pos.province && pos.province.indexOf(sp.n) === 0);
    const drawAll = (hoverIdx) => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#f7f4fb'; ctx.fillRect(0, 0, W, H);
      shapes.forEach((sh, i) => {
        ctx.beginPath();
        sh.nums.forEach(arr => {
          for (let k = 0; k < arr.length; k += 2) {
            const X = ox + arr[k] * sc, Y = oy + arr[k + 1] * sc;
            if (k === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
          }
          ctx.closePath();
        });
        const mine = isMine(sh.sp);
        ctx.fillStyle = mine ? '#c9a227' : (i === hoverIdx ? '#b79fd4' : '#e4dced');
        ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = mine ? 2 : 1; ctx.stroke();
      });
      /* 省名 */
      ctx.font = '10px "Microsoft YaHei"';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      shapes.forEach(sh => {
        const c = sh.sp.center;
        if (!c) return;
        const X = ox + ((c[0] - 73.5) / (135.1 - 73.5)) * MAP.w * sc;
        const Y = oy + (1 - (c[1] - 3.8) / (53.6 - 3.8)) * MAP.h * sc;
        ctx.fillStyle = isMine(sh.sp) ? '#fff' : '#6b5f7a';
        ctx.fillText(sh.sp.n, X, Y);
      });
      ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
    };
    drawAll(-1);

    let hoverIdx = -1;
    const hitTest = (ev) => {
      const r = cv.getBoundingClientRect();
      const mx = ev.clientX - r.left, my = ev.clientY - r.top;
      for (let i = 0; i < shapes.length; i++) {
        const sh = shapes[i];
        ctx.beginPath();
        sh.nums.forEach(arr => {
          for (let k = 0; k < arr.length; k += 2) {
            const X = ox + arr[k] * sc, Y = oy + arr[k + 1] * sc;
            if (k === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
          }
          ctx.closePath();
        });
        if (ctx.isPointInPath(mx, my)) return i;
      }
      return -1;
    };
    cv.onmousemove = ev => {
      const i = hitTest(ev);
      if (i !== hoverIdx) { hoverIdx = i; drawAll(i); }
      const tip = document.getElementById('nationTip');
      if (tip) tip.textContent = i >= 0 ? shapes[i].sp.full : '点省份查看详情';
    };
    cv.onclick = ev => {
      const i = hitTest(ev);
      if (i < 0) return;
      const sp = shapes[i].sp;
      const cities = (window.FY && FY.cityMap) ? (FY.cityMap[sp.full] || FY.cityMap[sp.n] || []) : [];
      const cadres = (g.cadres || []).filter(c => (c.unit || '').indexOf(sp.n) >= 0);
      const side = document.getElementById('nationSide');
      if (side) {
        side.innerHTML = '<b style="color:var(--plum);font-size:13.5px">' + sp.full + '</b>' +
          '<div class="kv" style="margin-top:6px"><span>地级市</span><span>' + cities.length + ' 个</span></div>' +
          '<div class="kv"><span>在册干部</span><span>' + cadres.length + ' 人</span></div>' +
          (isMine(sp) ? '<div class="sm" style="color:#8a6a33;margin-top:6px">✓ 这是你任职的省份</div>' : '') +
          '<div class="sm dim" style="margin:8px 0 4px">下辖市</div>' +
          '<div style="font-size:11px;line-height:1.9">' + (cities.slice(0, 24).join('、') || '—') + '</div>' +
          (cadres.length ? '<div class="sm dim" style="margin:8px 0 4px">主要领导</div>' +
            '<div style="font-size:11px">' + cadres.slice(0, 5).map(c => c.name + '（' + c.title + '）').join('<br>') + '</div>' : '') +
          (isMine(sp) ? '<button class="btn sm primary wide" style="margin-top:10px" id="btnEnterProv">进入本省规划图 →</button>' : '');
        const b = document.getElementById('btnEnterProv');
        if (b) b.onclick = () => { window.__setNationMode(false); (window.__render ? window.__render() : 0); };
      }
    };
  };

  /* ---------------- 绑定 ---------------- */

  window.__cityState = {
    get tool() { return plan.tool; }, get kind() { return plan.tool && plan.tool.kind; },
    set(t, k) { plan.tool = t ? { kind: k, key: t } : null; plan.op = null; },
    get view() { return view; },
    get plan() { return plan; },
    stats: cityStats,
    validate: g => validatePlan(g, window.GOV_SCOPE(g)),
    confirm: g => confirmPlan(g, window.GOV_SCOPE(g)),
    undo: undoPlan,
    tileInfo, ensureVacancy,
  };
})();

;
/* ============================================================
   仕途 · 人物关系（完整用人框架）
   按级别扩充 · 具体职务 · 平调升职选岗 · 常委会表决 · 亲属安置
   ============================================================ */
(function () {
  'use strict';
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const PL = {};
  window.PL = PL;
  const RN = lv => (window.RANK ? RANK.byIndex(cl(lv, 0, 9)).name : '科员');

  const SUR = ['周','陈','王','李','张','刘','杨','黄','赵','吴','徐','孙','马','朱','胡','郭','何','高','林','罗','郑','梁','谢','宋','唐','许','韩','冯'];
  const GIV = ['建军','志明','文博','海峰','晓峰','立新','永鹏','天佑','子明','振华','国强','春生','承志','向东','卫东','俊杰','晓东','继伟','培源','思远','浩然','欣怡','雨桐','静怡','雅琴','秀兰','桂英'];

  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); }
  const seeded = k => { let s = hash(k) || 1; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };
  const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];

  /* 具体职务库（按职级） */
  /* 职务库：按行政区 + 职级动态生成 */
  const TITLES_GET = (lv) => (window.JOBPOOL ? JOBPOOL.titlesFor(lv, (g_ && g_.player && g_.player.position ? g_.player.position.county : '') || '') : ['科员']);
  let g_ = null;
  const TITLES = new Proxy({}, {
    get(_, lv) {
      const area = (window.JOBPOOL && JOBPOOL.areaOf ? JOBPOOL.areaOf(g_) : '') || '';
      return (window.JOBPOOL ? JOBPOOL.titlesFor(Number(lv), area) : ['科员']);
    },
    has() { return true; },
  });;
  const DEPTS = {
    prov: ['省委办公厅','省委组织部','省委宣传部','省委政法委','省纪委','省发改委','省财政厅','省公安厅','省教育厅','省卫健委','省住建厅','省交通运输厅','省人社厅','省自然资源厅','省生态环境厅'],
    city: ['市委办公室','市委组织部','市委宣传部','市发改委','市财政局','市教育局','市公安局','市住建局','市卫健委','市人社局','市自然资源局','市交通运输局'],
    county: ['县委办公室','县委组织部','政府办公室','县发改局','县财政局','教育部门','县公安局','住建部门','县卫健委','县人社局','自然资源部门','县民政局'],
  };
  const LEVEL_NAME = lv => (lv >= 7 ? DIVL.province : lv >= 5 ? DIVL.city : lv >= 2 ? ((window.DIVADAPT && DIVADAPT.scopeLabel('district')) || DIVL.county) : '基层');

  const RELATIVE_POSTS = [
    { n: '县文联办公室科员', lv: 0, dept: '县文联', risk: 12 },
    { n: '街道办城管科科员', lv: 0, dept: '街道办', risk: 14 },
    { n: '城投公司综合部职员', lv: 0, dept: '城投公司', risk: 16 },
    { n: '人民医院后勤科科员', lv: 0, dept: '人民医院', risk: 12 },
    { n: '县财政局预算科科员', lv: 0, dept: '财政局', risk: 20 },
    { n: '县教育局人事科副科长', lv: 1, dept: '教育局', risk: 26 },
    { n: '市交通局办公室主任', lv: 2, dept: '交通局', risk: 34 },
    { n: '区住建局副局长', lv: 3, dept: '住建局', risk: 44 }
  ];

  /* ---------------- 生成团队 ---------------- */
  PL.roster = function (g) {
    g_ = g;
    const p = g.player;
    const pos = p.position || {};
    const lv = p.level || 0;
    const key = 'r5|' + (g.seed || 0) + '|' + (pos.province || '') + '|' + (pos.city || '') + '|' + (pos.county || '') + '|' + (pos.org || '') + '|' + lv;
    if (g.__roster && g.__roster.key === key) return g.__roster;

    const rnd = seeded(key);
    const used = new Set();
    const nm = () => { let n, g2 = 0; do { n = pick(rnd, SUR) + pick(rnd, GIV); } while (used.has(n) && g2++ < 99); used.add(n); return n; };
    const dp = lv >= 7 ? DEPTS.prov : lv >= 4 ? DEPTS.city : DEPTS.county;
    let id = 0;

    const mk = (lv2, title, dept, rel, note) => {
      /* 职务从玩家层级的职务库里取（保证省委书记的下属就是省一层领导） */
      const _area = (window.JOBPOOL && JOBPOOL.areaOf) ? JOBPOOL.areaOf(g) : ((g.player.position || {}).county || '');
      /* 上级必须真的更高：用 lv2 那一级的职务库，且不含科员类 */
      let allow;
      if (rel === 'up') {
        const upTitles = {
          1: ['副科长', '办公室副主任'],
          2: ['科长', '办公室主任', '乡镇长'],
          3: ['区委常委、常务副区长', '区委常委、组织部长', '区委常委、纪委书记', '副区长'],
          4: ['区委书记', '区长', '区委常委、常务副区长', '区财政局局长'],
          5: ['市委常委、常务副市长', '副市长', '市委常委、组织部长'],
          6: ['市委书记', '市长', '市委副书记'],
          7: ['省委常委、组织部长', '省委常委、纪委书记', '副省长'],
          8: ['省委副书记', '省长', '省政协主席'],
          9: ['省委书记'],
        };
        allow = upTitles[Math.min(9, Math.max(1, lv2))] || ['科长'];
      } else {
        allow = (window.JOBPOOL && JOBPOOL.titlesFor)
          ? JOBPOOL.titlesFor(lv, _area)
          : (TITLES[lv2] || TITLES[0]);
      }
      if (!allow || !allow.length) { /* 兜底 */ }
      else if (allow.indexOf(title) < 0) title = pick(rnd, allow);
      return {
      id: ++id, name: nm(), lv: lv2, title, dept, rel,
      /* 上级/同级/下级：开局好感统一 60（不再随机） */
      favor: 60, loyal: 20 + Math.floor(rnd() * 60),
      sex: rnd() < 0.72 ? '男' : '女',
      note: note || '', since: (g.year || 2024) - Math.floor(rnd() * 6),
    }; };

    const list = [];

    /* 上级 + 同级（班子） */
    if (lv >= 9) {
      [['省委副书记',8],['省长',8],['省委常委·常务副省长',7],['省委常委·组织部长',7],['省委常委·宣传部长',7],
       ['省委常委·政法委书记',7],['省委常委·纪委书记',7],['省委常委·秘书长',7],['省委常委·统战部长',7]]
        .forEach(([t, l]) => list.push(mk(l, t, '省委常委会', 'peer', '省委常委会成员')));
    } else if (lv >= 7) {
      [['省委书记',9],['省委副书记',8],['省长',8],['省委常委·常务副省长',7],['省委常委·组织部长',7],
       ['省委常委·宣传部长',7],['省委常委·政法委书记',7],['省委常委·纪委书记',7],['省委常委·秘书长',7]]
        .forEach(([t, l]) => list.push(mk(l, t, '省委常委会', l > lv ? 'up' : 'peer', '省委常委会成员')));
    } else if (lv >= 5) {
      [['市委书记',6],['市委副书记',5],['市长',5],['市委常委·常务副市长',5],['市委常委·组织部长',5],
       ['市委常委·宣传部长',5],['市委常委·纪委书记',5],['市委常委·秘书长',5],['副市长',5]]
        .forEach(([t, l]) => list.push(mk(l, t, '市委常委会', l > lv ? 'up' : 'peer', '市委常委')));
    } else if (lv >= 3) {
      [['县委书记',4],['县长',4],['县委副书记',3],['县委常委·组织部长',3],['县委常委·常务副县长',3],
       ['副县长',3],['县委常委·纪委书记',3],['县人大常委会主任',3],['县政协主席',3]]
        .forEach(([t, l]) => list.push(mk(l, t, '县(区)领导班子', l > lv ? 'up' : 'peer', '')));
    } else if (lv >= 1) {
      list.push(mk(lv + 2, '局长', pos.org || dp[0], 'up', '单位一把手'));
      list.push(mk(lv + 1, '分管副局长', pos.org || dp[0], 'up', '你的分管领导'));
      for (let i = 0; i < 3; i++) list.push(mk(lv, pick(rnd, TITLES[lv] || ['科长']), pick(rnd, dp), 'peer', '同级别'));
    } else {
      list.push(mk(2, '科长', pos.org || pick(rnd, dp), 'up', '本科室负责人'));
      list.push(mk(1, '副科长', pos.org || pick(rnd, dp), 'up', '你的直接上级'));
      for (let i = 0; i < 2; i++) list.push(mk(0, pick(rnd, TITLES[0]), pick(rnd, dp), 'peer', '同事'));
    }

    /* 下级（职务严格按职级取） */
    const subN = lv >= 8 ? 14 : lv >= 6 ? 11 : lv >= 4 ? 9 : lv >= 2 ? 7 : 0; /* 科员/副科无下属 */
    for (let i = 0; i < subN; i++) {
      const dl = Math.max(0, lv - 1 - Math.floor(rnd() * Math.min(3, Math.max(1, lv))));
      const dlTitles = TITLES[dl] || TITLES[0];
      list.push(mk(dl, pick(rnd, dlTitles), pick(rnd, dp), 'down', '你分管的干部'));
    }

    /* 亲属 */
    const pAge0 = g.player.age || 30;
    const famDefs0 = [['父亲','男',pAge0+28],['母亲','女',pAge0+26],['表弟','男',Math.max(18,pAge0-2)],
      ['堂妹','女',Math.max(18,pAge0-4)]];
    if (pAge0 >= 42) famDefs0.push(['外甥','男',pAge0-24]);
    famDefs0.forEach(function (d) {
      const age0 = d[2];
      list.push({ id: ++id, name: nm(), lv: 0,
        title: age0 >= 60 ? '退休' : age0 >= 23 ? '企业职员' : '在校大学生', dept: '同城居住',
        rel: 'family', relation: d[0], age: age0, kin: 75 + Math.floor(rnd() * 20),
        favor: 75 + Math.floor(rnd() * 20), loyal: 90, sex: d[1],
        note: '你的' + d[0], placed: false, since: 0 });
    });

    g.__roster = { key, list };
    return g.__roster;
  };

  /* ---------------- 可选岗位池 ---------------- */
  PL.jobPoolFor = function (g, person, kind) {
    const myLv = g.player.level || 0;
    const curLv = (typeof person.lv === 'number') ? person.lv : 1;
    /* 提拔：升一级；平调：同级（不能降级） */
    let target = kind === 'promote' ? curLv + 1 : curLv;
    /* 只能提到你自己的下一级，但平调不能因此把他的职级压下去 */
    const capLv = myLv - 1;
    if (kind === 'promote') target = Math.min(target, capLv);
    else target = curLv;                     /* 平调就是同级，不动 */
    /* 目标职级不能低于被调人当前职级 */
    target = Math.max(target, curLv);
    if (target < 0) target = 0;
    if (target > 9) target = 9;

    const a = window.ADM;
    const pos = g.player.position || {};
    const area = (window.JOBPOOL && JOBPOOL.areaOf) ? JOBPOOL.areaOf(g) : (pos.county || '');
    const prov = pos.province || '本省';
    const city = pos.city || '本市';
    const county = pos.county || '本区';
    /* 按区县名判断行政区类型，全部由 ADM 统一生成 */
    const cType = (function () {
      if (/区$/.test(county)) return '区';
      if (/县$/.test(county)) return '县';
      if (/市$/.test(county)) return '市';
      if (/旗$/.test(county)) return '旗';
      return '区';
    })();
    const c = cType;
    const countyPartyFull = county + '委';
    const party = countyPartyFull;
    const top = countyPartyFull + '书记';
    const head = cType === '县' ? '县长' : cType === '市' ? '市长' : cType === '旗' ? '旗长' : '区长';
    const exec = cType === '县' ? '常务副县长' : '常务副区长';
    const dep = cType === '县' ? '副县长' : '副区长';
    const bar = party.replace(/委$/, '');
    const government = county + '人民政府';
    const cityGov = city + '人民政府';
    const provGov = prov + '人民政府';
    /* 乡镇街道名数据未覆盖：用驻地通用口径，不编造看似真实的乡镇名冒充 */
    const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
    const STREETS = ['驻地街道'];
    const TOWNS = ['驻地乡'];
    const st = pick(STREETS), tw = pick(TOWNS);
    const RN = function (n) { return (window.RANK && RANK.byIndex) ? ((RANK.byIndex(Math.min(9, n)) || {}).name || '') : ''; };

    /* 每个岗位 = { 职务, 单位 } —— 严格对应，单位层级必须与职务匹配 */
    const SEATS = {
      /* 0 科员：区县部门科室 */
      0: [
        { t: '科员', u: county + '办公室·综合科' },
        { t: '一级科员', u: county + '办公室·秘书科' },
        { t: '科员', u: county + '财政局·预算科' },
        { t: '科员', u: county + '人社局·人事科' },
      ],
      /* 1 副科级：区县部门科 */
      1: [
        { t: '副科长', u: county + '办公室·综合科' },
        { t: '办公室副主任', u: county + '办公室' },
        { t: '副主任科员', u: county + '财政局·预算科' },
      ],
      /* 2 正科级：区县部门科 / 乡镇街道 */
      2: [
        { t: '科长', u: county + '办公室·综合科' },
        { t: '办公室主任', u: county + '办公室' },
        { t: '街道办事处主任', u: county + st + '办事处' },
        { t: '乡长', u: county + tw + '人民政府' },
      ],
      /* 3 副处级：区县班子副职 / 区县局副局长 */
      3: [
        { t: countyPartyFull + '常委、' + exec, u: countyPartyFull },
        { t: countyPartyFull + '常委、组织部长', u: countyPartyFull + '组织部' },
        { t: countyPartyFull + '常委、纪委书记', u: countyPartyFull + '纪委' },
        { t: dep, u: government },
        { t: c + '财政局副局长', u: county + '财政局' },
        { t: c + '住建局副局长', u: county + '住建局' },
      ],
      /* 4 正处级：区县一把手 / 区县局长 / 乡镇书记 */
      4: [
        { t: top, u: countyPartyFull },
        { t: head, u: government },
        { t: countyPartyFull + '常委、' + exec, u: countyPartyFull },
        { t: c + '财政局局长', u: county + '财政局' },
        { t: c + '住建局局长', u: county + '住建局' },
        { t: c + '教育局局长', u: county + '教育局' },
        { t: '乡党委书记', u: county + tw + '党委' },
      ],
      /* 5 副厅级：市班子副职 / 市局局长 */
      5: [
        { t: '市委常委、常务副市长', u: cityGov },
        { t: '副市长', u: cityGov },
        { t: '市委常委、组织部长', u: city + '委组织部' },
        { t: '市委常委、纪委书记', u: city + '纪委监委' },
        { t: '市委常委、宣传部长', u: city + '委宣传部' },
        { t: '市财政局局长', u: city + '财政局' },
        { t: '市住建局局长', u: city + '住建局' },
      ],
      /* 6 正厅级：市一把手 / 省厅副职 */
      6: [
        { t: '市委书记', u: city + '委' },
        { t: '市长', u: cityGov },
        { t: '市委副书记', u: city + '委' },
        { t: '市人大常委会主任', u: city + '人大常委会' },
        { t: '市政协主席', u: city + '政协' },
        { t: '省财政厅副厅长', u: prov + '财政厅' },
        { t: '省发改委副主任', u: prov + '发展和改革委员会' },
      ],
      /* 7 副部级：省班子副职 */
      7: [
        { t: '副省长', u: provGov },
        { t: '省委常委、组织部长', u: prov + '委组织部' },
        { t: '省委常委、纪委书记', u: prov + '纪委监委' },
        { t: '省委常委、常务副省长', u: provGov },
        { t: '省委常委、宣传部长', u: prov + '委宣传部' },
        { t: '省人大常委会副主任', u: prov + '人大常委会' },
        { t: '省政协副主席', u: prov + '政协' },
      ],
      /* 8 正部级：省班子正职 */
      8: [
        { t: '省委副书记', u: prov + '委' },
        { t: '省长', u: provGov },
        { t: '省政协主席', u: prov + '政协' },
        { t: '省人大常委会主任', u: prov + '人大常委会' },
      ],
      /* 9 一把手 */
      9: [
        { t: '省委书记', u: prov + '委' },
      ],
    };

    const seats = SEATS[target] || SEATS[0];
    const pool = seats.map(function (s) { return { title: s.t, dept: s.u, lv: target, lvName: RN(target) }; });
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp; }
    return pool;
  };

  /* ---------------- 破格提拔（找上级领导） ---------------- */
  PL.breakReason = function (g, x) {
    return '跑官要官、请托提拔无破格通道：提拔只能走八项条件+职数空缺+完整任职流程';
  };

  PL.breakPromote = function (g, person) {
  const p = g.player;
  p.riskLog = p.riskLog || [];
  p.riskLog.push({ kind:'gift', note:'请托领导破格提拔（跑官要官）', v:12, date:g.year+'/'+g.month });
  p.clueFreezeUntil = g.year*12 + g.month + 6;
  return { ok:false, msg:'跑官要官、请托提拔属于违纪行为，已留下问题线索：廉政风险+12，任职冻结6个月。提拔只能走八项条件+职数空缺+完整任职流程。' };
};
  /* ---------------- 权限 ---------------- */  /* ---------------- 权限 ---------------- */
  PL.canManage = function (g, x) {
    if (!x) return false;
    if (x.rel === 'up') return false;
    if (x.rel === 'peer') return false;
    if (x.rel === 'family') return x.placed === true && x.lv < (g.player.level || 0);
    return x.lv < (g.player.level || 0);
  };
  PL.denyReason = function (g, x) {
    if (!x) return '不在本级干部管理范围，任免由组织按程序办理';
    if (x.rel === 'up') return '上级，不能动';
    if (x.rel === 'peer') return '同级，无管辖权';
    if (x.rel === 'down' && x.lv >= (g.player.level || 0)) return '职级不低于你';
    if (x.rel === 'down' && window.PERM) {
      const o = PERM.ownerOf(x);
      if (o === '市管') return '市管干部，只能提建议';
      if (o === '省管') return '省管干部，不归你管';
      if (PERM.elected(x)) return '人大选举，须先过罢免案';
    }
    return '';
  };

  /* ---------------- 常委会表决 ---------------- */
  PL.needVote = targetLv => targetLv >= 5;

  PL.vote = function (g) {
    const rs = PL.roster(g);
    const voters = rs.list.filter(x => (x.rel === 'up' || x.rel === 'peer') && x.dept === '省委常委会' || x.dept === '市委常委会' ||
      (x.rel === 'up' || x.rel === 'peer') && x.note && x.note.indexOf('常委') >= 0);
    const pool = voters.length ? voters : rs.list.filter(x => x.rel === 'up' || x.rel === 'peer');
    if (!pool.length) return { need: false, pass: true, detail: [], yes: 0, total: 0 };

    /* 玩家背景分组（从组织架构拿自己席位上的 faction） */
    const myFaction = (function () {
      try {
        if (window.FX && FX.myFaction) {
          const r = FX.myFaction(g);
          if (r) return typeof r === 'string' ? r : (r.k || r.name || '');
        }
      } catch (e) {}
      return (g.player && g.player.faction) || '综合经历';
    })();

    const detail = pool.map(v => {
      const isBoss = /书记$|省长$|市长$/.test(v.title);
      const w = isBoss ? 2 : 1;

      /* 专业背景只作展示，不影响表决；表决看好感与岗位权重 */
      const vf = v.faction || '综合经历';
      const factionBonus = 0;
      const factionTag = vf !== '综合经历' ? vf : '';

      const rate = cl(v.favor / 100 + (isBoss ? 0.05 : 0) + factionBonus, 0.05, 0.95);
      const yes = Math.random() < rate;
      return {
        name: v.name, title: v.title, favor: Math.round(v.favor), yes, w,
        faction: vf, factionTag, rate: Math.round(rate * 100),
      };
    });
    const yesW = detail.filter(d => d.yes).reduce((a, b) => a + b.w, 0);
    const totW = detail.reduce((a, b) => a + b.w, 0);
    return { need: true, pass: yesW / totW >= 0.5, yes: yesW, total: totW, detail, myFaction };
  };

  /* 背景分组对立关系表 */
  PL.FACTION_RIVAL = {
    '高校科研背景':   '军转经历',
    '军转经历': '高校科研背景',
    '组织人事经历': '改革试点经历',
    '改革试点经历':   '组织人事经历',
    '本地成长经历':   '工程技术背景',
    '工程技术背景': '本地成长经历',
  };

  /* ---------------- 执行 ---------------- */
  PL.act = function (g, pid, kind, jobIdx) {
    const rs = PL.roster(g);
    const person = rs.list.find(x => x.id === pid);
    if (!person) return { ok: false, msg: '找不到这个人' };
    /* 上级：你动不了他（送礼请托走违纪风险分支） */
    if (person.rel === 'up' && kind !== 'favor') {
      return { ok: false, msg: '这是你的上级，你动不了他' };
    }
    /* 同级：也没有管辖权 */
    if (person.rel === 'peer' && kind !== 'favor') {
      return { ok: false, msg: '同级干部，你没有管辖权' };
    }
    const p = g.player;
    const lv = p.level || 0;

    /* 亲属安置: 公务员编制必须公开考试, 直接安排入口关闭, 统一走F05三路径 */
    if (kind === 'place') {
      return { ok: false, msg: '公务员编制必须公开考试、不能直接安排。配偶亲属人事请到「人生」页亲属名册走三路径：合规随调/公开推荐回避/私下打招呼（须空缺+资格+你的级别高于目标岗位）。' };
    }
    if (!PL.canManage(g, person)) return { ok: false, msg: PL.denyReason(g, person) || '无权操作' };

    if (kind === 'transfer' || kind === 'promote') {
      const pool = PL.jobPoolFor(g, person, kind);
      const job = pool[jobIdx || 0];
      if (!job) return { ok: false, msg: '需要选择具体职位' };
      if (job.lv >= lv) return { ok: false, msg: '职位会跟你同级，需报上级' };
      const ap = 1, cost = kind === 'promote' ? 3 : 0;
      if ((p.ap || 0) < ap) return { ok: false, msg: '行动点不够' };
      if (cost && (p.netWorth || 0) < cost) return { ok: false, msg: '钱不够（需 ' + cost + ' 万）' };

      let voteRes = null;
      if (PL.needVote(job.lv)) {
        voteRes = PL.vote(g);
        if (!voteRes.pass) {
          p.ap -= ap;
          if (g.news) g.news.unshift({ t: '常委会否决：提名 ' + person.name + ' 任 ' + job.title,
            date: (g.year || '') + '/' + (g.month || ''), eff: '同意 ' + voteRes.yes + '/' + voteRes.total + ' 票', effColor: '#a5463e', kind: 'bad' });
          return { ok: false, msg: '常委会表决未通过（' + voteRes.yes + '/' + voteRes.total + '）', vote: voteRes, job };
        }
      }

      p.ap -= ap;
      if (cost) p.netWorth -= cost;
      const old = person.title;
      person.title = job.title; person.dept = job.dept; person.lv = job.lv;
      person.favor = cl(person.favor + (kind === 'promote' ? 18 : -5), 0, 100);
      if (kind === 'promote') person.loyal = cl(person.loyal + 25, 0, 100);
      const riskAdd = kind === 'promote' ? 3 + job.lv : 1;
      if (window.RISK) RISK.add(g, kind === 'promote' ? 'promoteOwn' : 'fire',
        (kind === 'promote' ? '提拔 ' : '平调 ') + person.name + ' 为' + job.title, riskAdd / 10);
      /* 任免通知留档 */
      if (window.AP) AP.push(g, kind === 'promote' ? '升' : '调', person.name, old, job.title + '（' + job.dept + '）');
      if (g.news) g.news.unshift({
        t: (kind === 'promote' ? '提拔 ' : '平调 ') + person.name + ' 任 ' + job.title + '（' + job.dept + '）' +
          (voteRes ? '，常委会通过 ' + voteRes.yes + '/' + voteRes.total : ''),
        date: (g.year || '') + '/' + (g.month || ''),
        eff: (voteRes ? '常委会通过 · ' : '') + '风险 +' + riskAdd, effColor: '#7a7186', kind: 'info'
      });
      if (p.history) p.history.push((g.year || '') + '年' + (g.month || '') + '月 · ' + old + ' → ' + job.title);
      return { ok: true, msg: person.name + ' → ' + job.title, vote: voteRes, job };
    }

    if (kind === 'fire') {
      /* ---- 三道判定 ---- */
      if (window.PERM) {
        const chk = PERM.check(g, person, 'fire');
        if (!chk.pass) {
          return { ok: false, msg: chk.msg, perm: chk };
        }
      }
      if ((p.ap || 0) < 2) return { ok: false, msg: '行动点不够（需 2 点）' };
      const old = person.title;
      p.ap -= 2;
      rs.list.splice(rs.list.indexOf(person), 1);
      p.enemies = p.enemies || [];
      p.enemies.push({ name: person.name, at: (g.year || '') + '/' + (g.month || ''), reason: '被免职' });
      if (window.RISK) RISK.add(g, 'fire', '免职 ' + person.name, 1.2);
      if (p.metrics) p.metrics.security = cl((p.metrics.security || 50) - 1, 0, 100);
      if (window.AP) AP.push(g, '免', person.name, old, '免职');
      if (g.news) g.news.unshift({ t: '免去 ' + person.name + ' 的 ' + old + '职务',
        date: (g.year || '') + '/' + (g.month || ''), eff: '风险 +12 · 结仇', effColor: '#a5463e', kind: 'bad' });
      /* 如果这个人在组织架构的常委席上，把岗位空出来 */
      const ox = window.ORGX && ORGX.build(g);
      if (ox && window.PERSON) {
        ox.columns.forEach(col => {
          col.seats.forEach(s => {
            if (s.person && s.person.name === person.name) {
              PERSON.vacate(g, s.title, s.person);
              /* 把席位标记成空缺 */
              s.person = null;
            }
          });
        });
      }
      return { ok: true, msg: '已免去 ' + person.name + (window.PERSON ? '，岗位已空缺' : '') };
    }
    return { ok: false, msg: '未知操作' };
  };

  /* ---------------- 渲染 ---------------- */
  window.renderPeoplePage = function (g) {
    const p = g.player;
    const pos = p.position || {};
    const lv = p.level || 0;
    const list = PL.roster(g).list;
    const byRel = r => list.filter(x => x.rel === r);
    var sp = p.spouse;

    const row = x => {
      const can = PL.canManage(g, x);
      const isFam = x.rel === 'family';
      let btns;
      if (isFam) {
        /* 亲属：先安排进体制，安排后也有完整用人权 */
        if (!x.placed) {
          btns = (lv >= 2)
            ? '<button class="btn sm primary" data-fam="' + x.id + '">安排岗位</button>'
            : '<span class="sm dim" style="font-size:11px">人事求助到人生页三路径办理</span>';
        } else {
          /* 已安排 → 走三道判定，给完整按钮 */
          const chk = window.PERM ? PERM.check(g, x, 'fire') : { pass: true };
          const fireStyle = chk.pass ? 'color:#a5463e;border-color:#e0b8b2' : 'color:#b0806e;border-color:#e8dcd8';
          const fireTip = chk.pass ? '免职' : (chk.stage === 3 ? '免职（需罢免案）' : '免职（受限）');
          btns = '<button class="btn sm" data-pick="' + x.id + ':promote">升职</button>' +
                 '<button class="btn sm" data-pick="' + x.id + ':transfer">平调</button>' +
                 '<button class="btn sm" data-pl="' + x.id + ':fire" style="' + fireStyle + '">' + fireTip + '</button>' +
                 (!chk.pass && chk.stage === 3
                   ? '<button class="btn sm" data-recall="' + x.id + '" style="color:#6b477f;border-color:#d8cbe2;font-size:11px">罢免案</button>' : '') +
                 (!chk.pass && chk.action === 'suggest'
                   ? '<button class="btn sm" data-suggest="' + x.id + '" style="color:#8a6a33;border-color:#e0d2a8;font-size:11px">建议</button>' : '');
        }
      } else if (x.rel === 'up') {
        /* 上级：你动不了他。好感靠工作协作；送礼请托是违纪风险行为，无破格提拔通道 */
        const fv = x.favor || 0;
        btns = (window.__giftLocked && __giftLocked(g, x.personId || x.name)
        ? '<button class="btn sm" data-pick="' + x.id + ':favor" disabled style="color:#b0806e;border-color:#e8dcd8;opacity:.45">本月已处理（送礼请托）</button>'
        : '<button class="btn sm" data-pick="' + x.id + ':favor" style="color:#c0392b;border-color:#f0c9c9">送礼请托（违纪风险）</button>') +
               '<span class="sm dim" style="font-size:11px">工作关系 ' + fv + '/100 · 靠汇报协作增进</span>';
      } else if (x.rel === 'peer') {
        /* 同级：无管辖权，正常同事协作；送礼请托是违纪风险 */
        const fv2 = x.favor || 0;
        btns = (window.__giftLocked && __giftLocked(g, x.personId || x.name)
        ? '<button class="btn sm" data-pick="' + x.id + ':favor" disabled style="color:#b0806e;border-color:#e8dcd8;opacity:.45">本月已处理（送礼请托）</button>'
        : '<button class="btn sm" data-pick="' + x.id + ':favor" style="color:#c0392b;border-color:#f0c9c9">送礼请托（违纪风险）</button>') +
               '<span class="sm dim" style="font-size:11px">工作关系 ' + fv2 + '/100</span>';
      } else if (can) {
        /* 三个按钮永远显示；三道判定在点击时拦截 */
        const chk = window.PERM ? PERM.check(g, x, 'fire') : { pass: true };
        const fireStyle = chk.pass ? 'color:#a5463e;border-color:#e0b8b2' : 'color:#b0806e;border-color:#e8dcd8';
        const fireTip = chk.pass ? '免职' : (chk.stage === 3 ? '免职（需罢免案）' : '免职（受限）');
        btns = '<button class="btn sm" data-pick="' + x.id + ':promote">升职</button>' +
               '<button class="btn sm" data-pick="' + x.id + ':transfer">平调</button>' +
               '<button class="btn sm" data-pl="' + x.id + ':fire" style="' + fireStyle + '">' + fireTip + '</button>' +
               (!chk.pass && chk.stage === 3
                 ? '<button class="btn sm" data-recall="' + x.id + '" style="color:#6b477f;border-color:#d8cbe2;font-size:11px">罢免案</button>' : '') +
               (!chk.pass && chk.action === 'suggest'
                 ? '<button class="btn sm" data-suggest="' + x.id + '" style="color:#8a6a33;border-color:#e0d2a8;font-size:11px">建议</button>' : '');
      } else {
        btns = '<span class="sm dim" style="font-size:11px">' + PL.denyReason(g, x) + '</span>' +
          '<button class="btn sm" data-errand="' + x.id + '">跑腿</button>';
      }
      return '<div style="display:flex;align-items:center;gap:7px;border-bottom:1px dashed var(--line);' +
        'padding:7px 0;font-size:12.5px;flex-wrap:wrap">' +
        '<span data-personid="' + x.id + '" style="cursor:pointer;display:inline-flex">' +
        (window.AV ? AV.box(x.name, { size: 22, age: x.age, sex: x.sex, personId: x.id }) : x.name[0]) + '</span>' +
        '<span style="font-weight:400;min-width:56px;cursor:pointer" data-personid="' + x.id + '">' + x.name + '</span>' +
        '<span class="tag" style="font-size:11px;background:#f6f2fa">' + x.title + '</span>' +
        '<span class="sm dim" style="font-size:11px">' + x.dept + '</span>' +
        (x.relation ? '<span class="tag" style="font-size:11px;background:#fdf4e4;color:#8a6a33">' + x.relation + '</span>' : '') +
        '<span class="sm dim" style="margin-left:auto;font-size:11px">好感 ' + Math.round(x.favor) + '</span>' +
        '<div style="display:flex;gap:4px">' + btns + '</div></div>' +
        (can && window.PERM && !PERM.check(g, x, 'fire').pass
          ? '<div style="font-size:11px;color:#b0806e;padding:0 0 4px 30px">' +
            PERM.check(g, x, 'fire').msg + '</div>' : '');
    };

    const sec = (title, arr, color, note) => {
      if (!arr.length) return '';
      return '<div class="sm dim" style="margin:11px 0 5px;display:flex;align-items:center;gap:6px">' +
        '<span style="width:6px;height:6px;border-radius:50%;background:' + color + '"></span>' +
        title + '（' + arr.length + ' 人）' +
        (note ? '<span style="font-size:11px;opacity:.7">' + note + '</span>' : '') + '</div>' + arr.map(row).join('');
    };

    return '<div class="card">' +
      '<div class="ch"><span class="ic">人</span><h3>人物关系</h3>' +
        '<span class="tail">' + (pos.county || '') + '·' + (pos.org || '') + '</span></div>' +
      '<p class="sm dim" style="margin:0 0 4px">你现在是 <b style="color:var(--plum)">' + RN(lv) + '</b>，' +
        '管辖 <b>' + LEVEL_NAME(lv) + '</b>，团队共 ' + list.length + ' 人。</p>' +
      (sp ? '<div style="margin:10px 0 6px;padding:9px 12px;border:1px solid #e0d2a8;background:#fffdf4;border-radius:10px">' +
        '<div style="display:flex;align-items:center;gap:7px;font-size:12.5px;flex-wrap:wrap">' +
          (window.AV ? AV.box(sp.name, { size: 22, sex: '女', age: sp.age }) : sp.name[0]) +
          '<b>' + sp.name + '</b>' +
          '<span class="tag" style="font-size:11px;background:#fdf4e4;color:#8a6a33">配偶</span>' +
          '<span class="sm dim">' + (sp.placed ? sp.post || sp.role : sp.role + ' · 月收入 ' + Math.round((sp.salary || 0) / 1000) + 'k') + '</span>' +
          '<span style="margin-left:auto">' +
            (sp.placed
              ? '<span class="tag" style="background:#e6f2e9;color:#3f7d5c;font-size:11px">已安排 · ' + (sp.dept || '') + '</span>'
              : ((lv >= 2)
                  ? '<button class="btn sm primary" data-spouse="1">配偶人事（三路径）</button>'
                  : '<span class="sm dim" style="font-size:11px">人事求助到人生页三路径办理</span>')) +
          '</span></div>' +
        (sp.placed ? '' : '<div class="sm dim" style="margin-top:4px;font-size:11px">公务员编制必须公开考试；配偶随调/推荐到人生页亲属名册办理</div>') +
      '</div>' : '') +
      sec('直接领导与上级', byRel('up'), '#c9a227', '直接领导置顶标注；不能动，靠汇报协作增进') +
      sec('同级 / 班子', byRel('peer'), '#7b5a96', lv >= 5 ? '常委会表决成员' : '同级别') +
      sec('下级', byRel('down'), '#3f7d5c', '仅有管理职责岗位生成；用人建议须组织按程序决定') +
      sec('亲属', byRel('family'), '#8a6a33', '正科级以上可安排岗位') +
      '<div class="sm dim" style="margin-top:12px;padding-top:8px;border-top:1px dashed var(--line);line-height:1.85">' +
        '<b style="color:#5b3b6f">用人规则</b><br>' +
        '· <b>升职 / 平调</b>：职数空缺、符合资格后经推荐考察公示，由组织提出拟任岗位，只能接受或放弃，不能自选岗位<br>' +
        '· <b>副厅级及以上岗位</b>需<b style="color:#a5463e">常委会表决</b>，票数取决于你和各位领导的关系<br>' +
        '· <b>免职</b>：2 行动点，风险 +12，对方会记仇<br>' +
        '· <b>安排亲属</b>：公务员编制必须公开考试、不能直接安排；配偶亲属人事走三路径（合规随调/公开推荐回避/私下打招呼），须空缺+资格+你的级别高于目标岗位' +
      '</div></div>';
  };

  window.renderJobPicker = function (g, person, kind) {
    const pool = PL.jobPoolFor(g, person, kind);
    return '<p class="sm dim" style="margin:0 0 10px">组织部门核查职数空缺与资格后为 <b>' + person.name + '</b>（现：' + person.title + '）提出拟任岗位，只能接受或放弃，不能自选：</p>' +
      pool.map((j, i) => {
        const need = PL.needVote(j.lv);
        return '<button data-jobpick="' + person.id + ':' + kind + ':' + i + '" style="display:block;width:100%;' +
          'text-align:left;margin-bottom:6px;padding:9px 12px;border:1px solid ' + (need ? '#e0d2a8' : 'var(--line)') + ';' +
          'background:' + (need ? '#fffdf4' : '#fffdfa') + ';border-radius:9px;font-size:12.5px;cursor:pointer">' +
          '<b style="color:#5b3b6f">' + j.title + '</b><span class="sm dim"> · ' + j.dept + '</span>' +
          '<span class="tag" style="float:right;font-size:11px">' + RN(j.lv) + '</span>' +
          (need ? '<div class="sm" style="color:#8a6a33;margin-top:3px;font-size:11px">需常委会表决</div>' : '') +
          '</button>';
      }).join('');
  };

  window.renderVoteResult = function (vote) {
    if (!vote) return '';
    const myF = vote.myFaction && vote.myFaction !== '综合经历' ? vote.myFaction : null;
    return '<div style="text-align:center;padding:6px 0 12px">' +
      '<div style="font-size:20px;font-weight:400;color:' + (vote.pass ? '#3f7d5c' : '#a5463e') + '">' +
      (vote.pass ? '表决通过' : '表决未通过') + '</div>' +
      '<div class="sm dim">同意 ' + vote.yes + ' / ' + vote.total + ' 票</div>' +
      (myF ? '<div class="sm" style="margin-top:5px;color:#6b477f">你的成长经历：' + myF +
        ' <span class="sm dim">（背景只作展示，不影响表决）</span></div>' : '') +
      '</div>' +
      vote.detail.map(d => {
        let ft = '';
        if (d.factionTag) {
          ft = '<span style="font-size:11px;padding:1px 5px;border-radius:4px;background:#f0edff;color:#6C5CE7">' + d.factionTag + '</span>';
        }
        return '<div style="display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px dashed var(--line);font-size:12.5px">' +
          '<span style="width:18px;height:18px;border-radius:5px;background:' + (d.yes ? '#e6f2e9' : '#fbe6e4') + ';' +
            'color:' + (d.yes ? '#3f7d5c' : '#a5463e') + ';display:grid;place-items:center;font-size:11px;flex:none">' + (d.yes ? '✓' : '✕') + '</span>' +
          '<span style="font-weight:400">' + d.name + '</span>' +
          ft +
          '<span class="sm dim" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + d.title + '</span>' +
          '<span class="sm dim" style="margin-left:auto;flex:none">好感 ' + d.favor +
            (d.rate != null ? ' · 通过率 ' + d.rate + '%' : '') + '</span></div>';
      }).join('');
  };

  /* ---------------- 跑腿办事（任何职级都能做） ---------------- */
  PL.ERRANDS = [
    { k: 'doc',   n: '帮领导写材料',  ap: 1, money: 0, favor: 8,  exam: 2, desc: '熬个通宵，把稿子写漂亮' },
    { k: 'run',   n: '跑腿送文件',    ap: 1, money: 0, favor: 5,  exam: 1, desc: '楼上楼下跑一趟' },
    { k: 'meet',  n: '张罗会议',      ap: 1, money: 0, favor: 7,  exam: 1.5, desc: '会务、茶水、记录' },
    { k: 'drink', n: '陪同调研走访',  ap: 1, money: 0, favor: 9,  exam: 2, desc: '陪同下基层调研，记录问题清单' },
    { k: 'gift',  n: '汇报工作请教业务', ap: 1, money: 0, favor: 8, exam: 2, desc: '带着材料汇报进展，请教业务口径' },
    { k: 'care',  n: '慰问退休干部',  ap: 2, money: 0.2, favor: 6, exam: 1.5, desc: '按规定走访慰问退休老同志' },
  ];

  PL.runErrand = function (g, pid, key) {
    const rs = PL.roster(g);
    const person = rs.list.find(x => x.id === pid);
    if (!person) return { ok: false, msg: '找不到这个人' };
    if (person.rel !== 'up' && person.rel !== 'peer') return { ok: false, msg: '只能给上级或同事跑腿' };
    const e = PL.ERRANDS.find(x => x.k === key);
    if (!e) return { ok: false, msg: '任务不存在' };
    const p = g.player;
    if ((p.ap || 0) < e.ap) return { ok: false, msg: '行动点不够' };
    if (e.money && (p.netWorth || 0) < e.money) return { ok: false, msg: '钱不够（需 ' + e.money + ' 万）' };
    p.ap -= e.ap;
    if (e.money) p.netWorth -= e.money;
    person.favor = cl(person.favor + e.favor, 0, 100);
    p.examPts = (p.examPts || 0) + e.exam;
    p.perf = (p.perf || 0) + e.exam * 0.5;
    person.errands = (person.errands || 0) + 1;
    if (e.risk && window.RISK) RISK.add(g, 'gift', '给' + person.title + person.name + e.n, e.risk / 20);
    if (g.news) g.news.unshift({
      t: '给' + person.title + person.name + e.n,
      date: (g.year || '') + '/' + (g.month || ''),
      eff: '好感 +' + e.favor + ' · 考察分 +' + e.exam + (e.risk ? ' · 风险 +' + e.risk : ''),
      effColor: e.risk ? '#a5463e' : '#3f7d5c', kind: e.risk ? 'bad' : 'info',
    });
    return { ok: true, msg: e.n + '：' + person.name + ' 好感 ' + Math.round(person.favor), favor: person.favor };
  };

  /* 配偶可安排的编制岗位 */
  const SPOUSE_POSTS = [
    { n: '县直机关工勤人员',     lv: 0, dept: '县机关事务局', risk: 18 },
    { n: '街道办事处科员',       lv: 0, dept: '街道办',       risk: 22 },
    { n: '县财政局科员',         lv: 0, dept: '财政局',       risk: 28 },
    { n: '县教育局人事科副科长', lv: 1, dept: '教育局',       risk: 34 },
    { n: '市属国企中层',         lv: 1, dept: '市属国企',     risk: 30 },
    { n: '市卫健委医政科科长',   lv: 2, dept: '卫健委',       risk: 42 },
    { n: '区委办公室副主任',     lv: 3, dept: '区委办公室',   risk: 52 }
  ];
  PL.SPOUSE_POSTS = SPOUSE_POSTS;

  /* 给配偶安排编制 */
  PL.placeSpouse = function (g, idx) {
    /* F05口径: 配偶人事只走三路径(合规随调/公开推荐回避/私下打招呼高风险),
       须真实空缺+资格+玩家级别高于目标; 公务员编制必须公开考试, 不得直接安排。 */
    return { ok: false, msg: '配偶人事请到「人生」页亲属名册走三路径：合规随调/公开推荐（你回避）/私下打招呼（高风险）。须有真实空缺、配偶具备资格且你的级别高于目标岗位；公务员编制必须公开考试，不能直接安排。' };
    const p2 = g.player;
    const sp = p2.spouse;
    if (!sp) return { ok: false, msg: '你还没结婚' };
    if (sp.placed) return { ok: false, msg: '已经安排过了' };
    const post = SPOUSE_POSTS[idx];
    if (!post) return { ok: false, msg: '岗位不存在' };
    if (post.lv >= (p2.level || 0)) return { ok: false, msg: '安排的岗位不能高于你' };
    const cost = 8;
    if ((p2.netWorth || 0) < cost) return { ok: false, msg: '该旧入口已关闭，请走亲属名册三路径' };
    p2.netWorth -= cost;
    sp.placed = true;
    sp.post = post.n;
    sp.dept = post.dept;
    /* 配偶进了体制后就不再算「企业高管」那类收入，改为工资 */
    if (sp.role && /企业高管|律师|商人/.test(sp.role)) sp.salary = 8000;
    else sp.salary = 6500;
    /* 进名单，出现在人物关系里 */
    const rs = PL.roster(g);
    rs.list.push({
      id: 90000 + Math.floor(Math.random() * 9000), name: sp.name, lv: post.lv, title: post.n,
      dept: post.dept, rel: 'family', relation: '配偶', favor: 95, loyal: 100,
      note: '你的妻子', placed: true, since: g.year || 2024,
    });
    if (window.RISK) RISK.add(g, 'nepotism', '安排配偶' + sp.name + '进' + post.dept, post.risk / 60);
    if (window.AP) AP.push(g, '任', sp.name, '待业', post.n + '（' + post.dept + '）');
    if (g.news) g.news.unshift({
      t: '把妻子' + sp.name + '安排进' + post.n,
      date: (g.year || '') + '/' + (g.month || ''),
      eff: '风险 +' + Math.round(post.risk / 4) + ' · 支出 ' + cost + ' 万',
      effColor: '#a5463e', kind: 'bad',
    });
    return { ok: true, msg: sp.name + ' 已安排为 ' + post.n };
  };

  PL.RELATIVE_POSTS = RELATIVE_POSTS;

  /* 点人看档案（带直接领导 / 下属） */
  PL.bindPersonClick = function (g) {
    document.querySelectorAll('[data-personid]').forEach(function (el) {
      el.onclick = function (ev) {
        ev.stopPropagation();
        const pid = Number(el.getAttribute('data-personid'));
        const list = PL.roster(g).list;
        const person = list.find(function (x) { return x.id === pid; });
        if (!person || !window.openPersonCard) return;
        /* 直接领导：比他高职级里最接近的；没有同级上级就用玩家自己 */
        const ups = list.filter(function (x) { return x.lv > person.lv; })
                        .sort(function (a, b) { return a.lv - b.lv; });
        let sup = ups[0] || null;
        if (!sup) {
          /* 他是顶层 → 直接领导就是玩家 */
          const me = g.player;
          sup = { name: (me.name || '你') , title: (window.RANK ? RANK.byIndex(me.level || 0).name : '') + '（你）' };
        }
        /* 下属：比他低一级的 */
        const subs = list.filter(function (x) { return x.lv === person.lv - 1; }).slice(0, 10);
        const pos = g.player.position || {};
        /* 操作按钮 */
        const actHtml = window.renderActionBar ? renderActionBar(g, person) : '';
        window.openPersonCard(person, {
          area: pos.county || '', province: pos.province || '', city: pos.city || '',
          superior: sup ? { name: sup.name, title: sup.title } : null,
          subordinates: subs.map(function (s) { return { name: s.name, title: s.title }; }),
          moves: [],
          actions: actHtml,
          onAction: function (act, per) {
            window.__closeModal && window.__closeModal();
            if (act === 'promote' || act === 'transfer') {
              window.__openJobPicker && window.__openJobPicker(per.id, act, { name: per.name, title: per.title, faction: per.faction, sex: per.sex });
            } else if (act === 'fire') {
              window.__doFire && window.__doFire(per.id, { name: per.name, title: per.title, faction: per.faction, sex: per.sex });
            } else if (act === 'recall') {
              window.__doRecall && window.__doRecall(per.id, { name: per.name, title: per.title, faction: per.faction, sex: per.sex });
            } else if (act === 'suggest') {
              window.__doSuggest && window.__doSuggest(per.id, { name: per.name, title: per.title, faction: per.faction, sex: per.sex });
            }
          },
        });
      };
    });
  };

})();

;
/* ============================================================
   仕途 · 组织架构（按参考站结构）
   三档切换（标签随任职地名称链）· 四套班子列 · 常委席 · 下设机构展开
   ============================================================ */
(function () {
  'use strict';
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const O = {};
  window.ORGX = O;

  const SUR = ['高','崔','丁','赵','唐','沈','郭','曹','周','肖','谢','林','沈','罗','李','王','张','刘','陈','杨','黄','吴','徐','孙'];
  const GIV = ['彬刚','平鹏','远勇','睿涛','旭浩','斌宇','凯鹏','伟旭','文涛','丹欣','谢超','旭磊','远嘉','明志','建华','国强','海峰','志明','建军','文博'];

  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); };
  const seeded = k => { let s = hash(k) || 1; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; };
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const pk = pick;

  /* 职务谱系（按层级） */
  /* 常委职务：按行政区名动态生成（县→县委书记，区→区委书记） */
  const standingPosts = area => {
    const A = window.ADM;
    if (!A) return ['书记'];
    return A.standingPosts(area);
  };
    const FACTION = ['高校科研背景', '组织人事经历', '综合经历', '改革试点经历', '本地成长经历', '军转经历', '工程技术背景'];
  const EDU = ['本科', '硕士', '博士'];

  /* 各系统下设机构 */
  const DEPTS = {
    party: ['__PREFIX__办公室','__PREFIX__组织部','__PREFIX__宣传部','__PREFIX__统一战线工作部','__PREFIX__政法委员会',
            '__PREFIX__政策研究室','__PREFIX__全面深化改革委员会办公室','__PREFIX__网络安全和信息化委员会办公室',
            '__PREFIX__机构编制委员会办公室','__PREFIX__直属机关工作委员会','__PREFIX__巡察工作领导小组办公室'],
    gov: ['__GOV__办公室','交通运输局','教育局','科学技术局','工业和信息化局','公安局','民政局',
          '司法局','财政局','人力资源和社会保障局','自然资源和规划局','生态环境局',
          '住房和城乡建设局','水利局','农业农村局','商务局','文化和旅游局','卫生健康委员会',
          '退役军人事务局','应急管理局','审计局','市场监督管理局','统计局','医疗保障局',
          '城市管理局','林业局','政务服务管理局','投资促进局'],
    npc: ['__NPC__人大常委会办公室','财政经济工作委员会','监察和司法工作委员会','教育科学文化卫生工作委员会'],
    cppcc: ['__CPPCC__政协办公室','提案委员会','经济委员会','教科文卫体委员会','文史和学习委员会','社会和法制委员会'],
    cdi: ['__CDI__纪委监委办公室','案件监督管理室','第一纪检监察室','第二纪检监察室','审查调查室','案件审理室'],
    court: ['__COURT__人民法院','__COURT__人民检察院'],
    union: ['__UNION__总工会','团__UNION__委','__UNION__妇女联合会','__UNION__工商联','__UNION__残联','__UNION__红十字会'],
    town: ['街道党工委','街道办事处','乡镇党委','乡镇人民政府','街道人大工委','街道纪工委'],
  };

  /* 深一层：政府机构的内设科室 */
  const SECTS = ['办公室','综合科','人事科','财务科','法制科','行政审批科','监督管理科',
                 '执法监督科','规划科','计划科','第一业务科','第二业务科','信息技术科',
                 '宣传教育科','信访科','纪检组','机关党委','工会'];

  /* 生成一份班子 */
  O.build = function (g, forceScope) {
    const p = g.player;
    const pos = p.position || {};
    const lv = p.level || 0;
    /* 层级：先看职级（位置决定层级），再看单位名 */
    const orgName0 = pos.org || '';
    let autoScope;
    /* 职级决定层级（单位名只作兜底） */
    if (lv >= 7) autoScope = 'province';
    else if (lv >= 5) autoScope = 'city';
    else if (lv >= 0) autoScope = 'district';
    else if (/^省|省委|省政府|自治区/.test(orgName0)) autoScope = 'province';
    else if (/^市|市委|市政府/.test(orgName0)) autoScope = 'city';
    else autoScope = 'district';
    const scope = forceScope || viewScope || autoScope;
    const key = 'orgx3|' + (g.seed || 0) + '|' + (pos.county || '') + '|' + (pos.org || '') + '|' + scope;
    if (g.__orgX && g.__orgX.key === key) return g.__orgX;

    const r = seeded(key);
    const people = [];
    const names = new Set();
    const nm = () => { let n, guard = 0; do { n = pick(r, SUR) + pick(r, GIV); } while (names.has(n) && guard++ < 99); names.add(n); return n; };

    /* 机构名（按行政区生成，供分管领域用） */
    /* 该层级对应的行政区名 */
    const areaName = scope === 'province' ? (pos.province || pos.county || '')
                   : scope === 'city' ? (pos.city || pos.county || '')
                   : (pos.county || '');
    const AORG = (window.ADM && window.ADM.orgsFor) ? window.ADM.orgsFor(areaName) : null;

    /* 1. 常委席（10 席） */
    const seats = standingPosts(areaName).map((title, i) => {
      const rank = i === 0 ? 4 : i < 3 ? 3 : 3;
      return {
        title,
        person: {
          name: nm(),
          title,
          level: scope === 'province' ? (i === 0 ? '正部级' : i < 3 ? '副部级' : '副部级')
               : scope === 'city' ? (i === 0 ? '正厅级' : '副厅级')
               : (i === 0 ? '正处级' : '副处级'),
          age: 42 + Math.floor(r() * 15),
          sex: r() < 0.75 ? '男' : '女',
          edu: pick(r, EDU),
          faction: pick(r, FACTION),
          supervise: i >= 2 ? (function () {
            const pool = (AORG && AORG.gov) ? AORG.gov : DEPTS.gov;
            const picked = [];
            const used = {};
            for (let k = 0; k < 4; k++) {
              const one = pk(r, pool);
              if (!used[one]) { used[one] = 1; picked.push(one); }
            }
            return picked.join('、');
          })() : '',
        },
      };
    });

    /* 1.5 玩家自己占一个席位（按他的职位名匹配） */
    (function () {
      const myTitle = (pos.title || p.title || '') || '';
      const myName = p.name || '你';
      /* 匹配：完全相等 或 包含关系 */
      let hitIdx = -1;
      for (let k = 0; k < seats.length; k++) {
        const t = seats[k].title;
        if (t === myTitle || t.indexOf(myTitle) >= 0 || myTitle.indexOf(t) >= 0) { hitIdx = k; break; }
      }
      /* 没匹配上但职级是最高（省委书记/市长/县长），塞到第 0 席 */
      if (hitIdx < 0 && seats.length) {
        /* 职级 → 该层级的一把手位置 */
        if (lv >= 8) hitIdx = 0;                    /* 省委书记/市长/县长 → 第 0 席 */
        else if (lv >= 4) hitIdx = 0;               /* 正处级 → 一把手 */
        else if (lv >= 2) hitIdx = 2 + (lv % 3);    /* 科级 → 常委中段 */
      }
      if (hitIdx >= 0 && seats[hitIdx]) {
        seats[hitIdx].person = {
          name: myName,
          title: seats[hitIdx].title,
          level: seats[hitIdx].person.level,
          age: p.age,
          sex: p.sex,
          edu: p.edu,
          faction: '—',
          supervise: '主持全面工作',
          isPlayer: true,
        };
      }
    })();

    /* 2. 各系统下设机构 */
    const buildOrg = (name, sys) => {
      const nsec = 3 + Math.floor(r() * 5);
      const secs = [];
      const pool = SECTS.slice();
      for (let i = 0; i < nsec && pool.length; i++) {
        const idx = Math.floor(r() * pool.length);
        const sn = pool.splice(idx, 1)[0];
        secs.push({ name: sn, head: nm(), rank: '科员', post: '主任' });
      }
      return { name, sys, secs, head: secs.length ? secs[0].head : '' };
    };

    /* 按层级替换机构名前缀 */
    const A = window.ADM;
    const isProv = scope === 'province';
    const PFX  = isProv ? '省委' : scope === 'city' ? '市委' : A.prefix(areaName);
    const GOV  = isProv ? '省政府' : scope === 'city' ? '市政府' : A.gov(areaName);
    const NPC  = isProv ? '省' : scope === 'city' ? '市' : A.char(areaName);
    const CPPCC = NPC;
    const CDI  = NPC;
    const COURT = NPC;
    const UNION = NPC;
    const fix = n => n.split('__PREFIX__').join(PFX).split('__GOV__').join(GOV)
      .split('__NPC__').join(NPC).split('__CPPCC__').join(CPPCC)
      .split('__CDI__').join(CDI).split('__COURT__').join(COURT).split('__UNION__').join(UNION);

    const DEPTS_USE = AORG || DEPTS;
    const columns = [
      { key: 'party', name: '党委系统', color: '#c0392b', icon: '党',
        seats, orgs: DEPTS_USE.party.map(n => buildOrg(fix(n), 'party')) },
      { key: 'gov', name: '政府系统', color: '#2b6cb0', icon: '政',
        seats: [], orgs: DEPTS_USE.gov.map(n => buildOrg(fix(n), 'gov')) },
      { key: 'npc', name: '人大政协', color: '#6b477f', icon: '人',
        seats: [], orgs: DEPTS_USE.npc.concat(DEPTS_USE.cppcc).map(n => buildOrg(fix(n), 'npc')) },
      { key: 'cdi', name: '纪委监委', color: '#8a4038', icon: '纪',
        seats: [], orgs: DEPTS_USE.cdi.map(n => buildOrg(fix(n), 'cdi')) },
      { key: 'court', name: '两院', color: '#4a5f8a', icon: '两',
        seats: [], orgs: DEPTS_USE.court.map(n => buildOrg(fix(n), 'court')) },
      { key: 'union', name: '群团组织', color: '#3f7d5c', icon: '群',
        seats: [], orgs: DEPTS_USE.union.map(n => buildOrg(fix(n), 'union')) },
      { key: 'town', name: '街镇', color: '#8a6a33', icon: '街',
        seats: [], orgs: DEPTS_USE.town.map(n => buildOrg(n, 'town')) },
    ];

    g.__orgX = { key, scope, columns, seats };
    return g.__orgX;
  };

  /* 统计 */
  O.stats = function (g) {
    const x = O.build(g);
    let orgs = 0, secs = 0;
    x.columns.forEach(c => { orgs += c.orgs.length; c.orgs.forEach(o => secs += o.secs.length); });
    return { cols: x.columns.length, seats: x.columns.reduce((a, c) => a + c.seats.length, 0), orgs, secs };
  };

  /* ---------------- 渲染 ---------------- */
  let openSet = {};
  let viewScope = null;   /* 用户手动切换的层级 */

  /* 按科室名推断分管领域（没有 supervise 字段时用） */
  window.guessSupervise = function (title, sec, org) {
    const all = String(sec || '') + String(org || '') + String(title || '');
    const MAP = [
      [/组织|人事|编制|干部/, '干部人事、机构编制'],
      [/宣传|新闻|舆情|文明/, '宣传教育、新闻舆论'],
      [/统战|民族|宗教|侨务/, '统一战线、民族宗教'],
      [/政法|综治|维稳|信访/, '政法综治、信访维稳'],
      [/纪检|监察|巡察|党风/, '纪检监察、党风廉政'],
      [/财政|税务|金融|审计/, '财政税收、金融审计'],
      [/发改|计划|投资|项目/, '发改投资、重点项目'],
      [/教育|学校|教学/, '教育工作'],
      [/科技|创新|信息|数据/, '科技信息、数据管理'],
      [/工业|工信|经济|商务|招商/, '工业经济、招商引资'],
      [/公安|交警|治安/, '公安治安、交通管理'],
      [/民政|救助|低保|养老|福利/, '民政救助、社会福利'],
      [/司法|法制|法务/, '司法行政、法制建设'],
      [/自然资源|国土|规划/, '自然资源、国土规划'],
      [/生态|环境|环保/, '生态环境保护'],
      [/住建|建设|房产|城建/, '城乡建设、房产管理'],
      [/交通|公路|运输/, '交通运输'],
      [/水利|水务|供水/, '水利水务'],
      [/农业农村|扶贫|乡村振兴/, '农业农村、乡村振兴'],
      [/文化|旅游|文物|体育/, '文化旅游、体育事业'],
      [/卫生|医疗|健康|疾控/, '卫生健康、疾控医疗'],
      [/退役军人/, '退役军人事务'],
      [/应急|安全|消防/, '应急管理、安全生产'],
      [/市场|工商|质监|食药/, '市场监管、食品药品'],
      [/统计|调查/, '统计调查'],
      [/医保/, '医疗保障'],
      [/城管|市容|环卫/, '城市管理、市容环卫'],
      [/林业|园林|绿化/, '林业园林、绿化'],
      [/政务服务|审批|政务/, '政务服务、行政审批'],
      [/办公室|综合|秘书|文秘/, '综合协调、文秘档案'],
      [/档案|机要|保密/, '档案机要、保密工作'],
    ];
    for (const [re, label] of MAP) if (re.test(all)) return label;
    return '';
  };

  window.renderOrgPage = function (g) {
    const x = O.build(g);
    const st = O.stats(g);
    const p = g.player;
    const pos = p.position || {};
    const lv = p.level || 0;
    const myOrg = pos.org || '';
    const mySec = pos.sec || '';

    const levelName = DIVADAPT.scopeLabel(x.scope, pos);
    const sub = (pos.county || '') + ' · ' + levelName + ' · 四大班子 · 纪委监委 · 两院 · 群团 · 街镇';

    return '<div class="card">' +
      '<div class="ch"><span class="ic">构</span><h3>组织架构</h3>' +
        '<span class="tail">' + HG_date(g) + ' · ' + sub + '</span></div>' +

      /* 层级切换 */
      '<div style="display:flex;align-items:center;gap:6px;margin-bottom:10px;flex-wrap:wrap">' +
        '<span class="sm dim" style="font-size:11px">层级</span>' +
        DIVADAPT.tierLabels(pos).map((n, i) => {
          const on = (i === 0 && x.scope === 'province') || (i === 1 && x.scope === 'city') || (i === 2 && x.scope === 'district');
          return '<button class="btn sm ' + (on ? 'primary' : '') + '" data-orglevel="' + i + '" style="font-size:11px">' + n + '</button>';
        }).join('') +
        '<button class="btn sm ' + (viewScope === null ? 'primary' : '') + '" data-orglevel="auto" style="font-size:11px">跟随职级</button>' +
        '<span class="sm dim" style="margin-left:auto;font-size:11px">' +
          '点人看人物卡 · 点机构展开全班人马（排不下自动换行）</span>' +
      '</div>' +

      /* 统计 */
      '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:12px;font-size:12.5px;color:#5c5268">' +
        '<span>' + st.cols + ' 个系统</span><span>' + st.seats + ' 个常委席</span>' +
        '<span>' + st.orgs + ' 个机构</span><span>' + st.secs + ' 个内设科室</span>' +
      '</div>' +

      /* 多列网格 */
      '<div id="orgGrid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:9px;' +
        'max-height:66vh;overflow:auto;padding-right:4px">' +
        x.columns.map(c => renderCol(g, c, myOrg, mySec, x)).join('') +
      '</div>' +
    '</div>';
  };

  function HG_date(g) {
    const w = ['一','二','三','四','五','六','日'];
    const d=new Date(Date.UTC(g.year,g.month-1,g.day||1)); return g.year + '年' + g.month + '月' + g.day + '日 星期' + w[(d.getUTCDay()+6)%7];
  }

  function renderCol(g, c, myOrg, mySec, x2) {
    const head = '<div style="display:flex;align-items:center;gap:6px;padding:8px 10px;border-radius:9px 9px 0 0;' +
      'background:' + c.color + '14;border-bottom:1px solid ' + c.color + '33">' +
      '<span style="width:19px;height:19px;border-radius:5px;background:' + c.color + '22;color:' + c.color + ';' +
        'display:grid;place-items:center;font-size:11px;font-weight:400">' + c.icon + '</span>' +
      '<b style="color:' + c.color + ';font-size:12.5px">' + c.name + '</b>' +
      '<span style="margin-left:auto;font-size:11px;color:#7a7186">下设 ' + c.orgs.length + ' 个机构</span>' +
      '</div>';

    /* 常委席（仅党委系统有） */
    const A2 = window.ADM;
    const seatName = x2.scope === 'province' ? '省委常委' : x2.scope === 'city' ? '市委常委' : A2.standing(g.player.position ? g.player.position.county : '');
    const seatBlock = c.seats.length ? '<div style="padding:7px 8px 3px">' +
      '<div class="sm dim" style="font-size:11px;margin-bottom:4px">' +
        seatName + ' 共 ' + c.seats.length + ' 席</div>' +
      c.seats.map(s => {
        const pe = s.person;
        /* 有空缺记录 → 渲染空缺卡 */
        const vac = window.PERSON && window.PERSON.vacancies(g)[window.PERSON.vacKey(g, s.title)];
        if (vac) {
          return '<div style="padding:3px 0">' + window.renderVacancyCard(g, s.title) + '</div>';
        }
        const isMe = g.player.name === pe.name;
        return '<div data-orgcard="' + pe.name + '" style="display:flex;gap:7px;padding:5px 0;' +
          'border-bottom:1px dotted rgba(91,59,111,.12);cursor:pointer;' + (isMe ? 'background:#fdf4e4;' : '') + '">' +
          (window.AV ? AV.box(pe.name, { size: 26, sex: pe.sex, age: pe.age, me: isMe }) : pe.name[0]) +
          '<div style="min-width:0">' +
            '<div style="font-size:12.5px;font-weight:400">' + pe.name + '</div>' +
            '<div style="font-size:11px;color:#5b3b6f;line-height:1.5">' + pe.title + '</div>' +
            (function () {
              const sup = pe.supervise || (window.guessSupervise ? window.guessSupervise(pe.title, c.title || c.name, s.org) : '');
              return sup ? '<div style="font-size:11px;color:#8a6a33;line-height:1.4">分管：' + sup + '</div>' : '';
            })() +
            '<div style="font-size:11px;color:#7a7186">' + pe.level + ' · ' + pe.age + '岁·' + pe.sex + '·' + pe.edu + '·' + pe.faction + '</div>' +
          '</div></div>';
      }).join('') + '</div>' : '';

    /* 下设机构 */
    const orgBlock = c.orgs.map(o => {
      const openKey = c.key + '|' + o.name;
      const opened = openSet[openKey];
      const isMine = myOrg && (o.name === myOrg || myOrg.indexOf(o.name.replace(/^(区|市|省|县)/, '').replace(/（.*?）/g, '')) >= 0);
      return '<div style="border-top:1px dotted rgba(91,59,111,.14)">' +
        '<div data-orgopen="' + openKey + '" style="display:flex;align-items:center;gap:5px;padding:6px 9px;' +
          'cursor:pointer;font-size:12.5px;' + (isMine ? 'background:#fdf4e4;' : '') + '">' +
          '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;' +
            (isMine ? 'font-weight:400;color:#8a6a33' : '') + '">' + o.name + '</span>' +
          '<span class="sm dim" style="font-size:11px;flex:none">已列内设 ' + o.secs.length + '</span>' +
          (isMine ? '<span class="tag" style="font-size:11px;background:#fdf4e4;color:#8a6a33;flex:none">你在这里</span>' : '') +
          '<span style="margin-left:auto;font-size:11px;color:#7a7186;flex:none">' + (opened ? '收起' : '展开') + '</span>' +
        '</div>' +
        (opened ? '<div style="padding:1px 9px 7px 18px">' +
          o.secs.map(s => {
            const here = isMine && s.name === mySec;
            return '<div style="display:flex;align-items:center;gap:5px;padding:3px 0;font-size:11px;' +
              'border-bottom:1px dotted rgba(91,59,111,.08)">' +
              '<span style="color:#b9a6cc">└</span>' +
              '<span style="color:#5b3b6f">' + s.head + '</span>' +
              '<span class="sm dim" style="font-size:11px">' + s.post + '</span>' +
              '<span>' + s.name + '</span>' +
              '<span class="sm dim" style="font-size:11px">' + s.rank + '</span>' +
              (here ? '<span class="tag" style="font-size:11px;background:#e6f2e9;color:#3f7d5c;margin-left:auto">你在</span>' : '') +
              '</div>';
          }).join('') + '</div>' : '') +
        '</div>';
    }).join('');

    return '<div style="border:1px solid ' + c.color + '33;border-radius:9px;overflow:hidden;background:#fffdfb">' +
      head + seatBlock + orgBlock + '</div>';
  }

  /* 绑定 */
  window.bindOrgPage = function (g) {
    document.querySelectorAll('[data-orgopen]').forEach(e => {
      e.onclick = () => {
        const k = e.dataset.orgopen;
        const grid = document.getElementById('orgGrid');
        const top = grid ? grid.scrollTop : 0;
        openSet[k] = !openSet[k];
        window.__render && window.__render();
        setTimeout(() => { const g2 = document.getElementById('orgGrid'); if (g2) g2.scrollTop = top; }, 20);
      };
    });
    document.querySelectorAll('[data-orglevel]').forEach(e => {
      e.onclick = () => {
        const v = e.dataset.orglevel;
        viewScope = v === 'auto' ? null : (['province', 'city', 'district'][Number(v)] || null);
        openSet = {};
        g.__orgX = null;   /* 清缓存，强制重建 */
        window.__render && window.__render();
      };
    });
        /* 点人 → 完整档案卡 */
    document.querySelectorAll('[data-orgcard]').forEach(e => {
      e.onclick = () => {
        const name = e.dataset.orgcard;
        const x = O.build(g);
        let found = null;
        x.columns.forEach(c => c.seats.forEach(s => { if (s.person && s.person.name === name) found = s.person; }));
        if (!found) return;
        const pos = g.player.position || {};
        window.openPersonCard(found, {
          area: (pos.county || '') ,
          moves: (g.player.history || []).filter(h => String(h).indexOf(found.name) >= 0).map(h => ({ date: '', text: h })),
        });
      };
    });
    /* 空缺补位 */
    if (window.bindVacancy) bindVacancy(g);

  };
})();

;
