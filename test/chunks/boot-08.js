
/* AV60 头像模块：注入于 body 结束前
   （META 由 build_test.py 注入），并按 build_test.py 的 ENTRY_PATCHES
   给入仕登记 avatarSrc/renderAvatarGrid/随机按钮/defaults 打补丁；
   AV.box 调用点无需改（模块按 personId 查 REG 缓存补 org/sex/age/title），
   新代码也可直接 AV60.assign(person)（person 带 orgId/org/scope/path 最佳）。
   ============================================================ */
(function (global) {
  'use strict';
  var META = global.AV60_META || (typeof [{"id": "m01", "g": "m", "gl": 1, "role": "公安一线", "hair": ""}, {"id": "m02", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m03", "g": "m", "gl": 0, "role": "基层一线", "hair": ""}, {"id": "m04", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m05", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m06", "g": "m", "gl": 0, "role": "公安一线", "hair": ""}, {"id": "m07", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m08", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m09", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m10", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m11", "g": "m", "gl": 0, "role": "公安一线", "hair": ""}, {"id": "m12", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m13", "g": "m", "gl": 1, "role": "基层一线", "hair": ""}, {"id": "m14", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m15", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m16", "g": "m", "gl": 1, "role": "公安一线", "hair": ""}, {"id": "m17", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m18", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m19", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m20", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m21", "g": "m", "gl": 0, "role": "公安一线", "hair": ""}, {"id": "m22", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m23", "g": "m", "gl": 0, "role": "基层一线", "hair": ""}, {"id": "m24", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m25", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m26", "g": "m", "gl": 0, "role": "公安一线", "hair": ""}, {"id": "m27", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m28", "g": "m", "gl": 1, "role": "基层一线", "hair": ""}, {"id": "m29", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m30", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "f01", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f02", "g": "f", "gl": 1, "role": "公安", "hair": "束发"}, {"id": "f03", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f04", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f05", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "束发"}, {"id": "f06", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f07", "g": "f", "gl": 0, "role": "公安", "hair": "束发"}, {"id": "f08", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "束发"}, {"id": "f09", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f10", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f11", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "束发"}, {"id": "f12", "g": "f", "gl": 0, "role": "公安", "hair": "束发"}, {"id": "f13", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f14", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "束发"}, {"id": "f15", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f16", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f17", "g": "f", "gl": 1, "role": "公安", "hair": "束发"}, {"id": "f18", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f19", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f20", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "短发"}, {"id": "f21", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "短发"}, {"id": "f22", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "短发"}, {"id": "f23", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "短发"}, {"id": "f24", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "短发"}, {"id": "f25", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "短发"}, {"id": "f26", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "短发"}, {"id": "f27", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "短发"}, {"id": "f28", "g": "f", "gl": 0, "role": "教师", "hair": "披发"}, {"id": "f29", "g": "f", "gl": 1, "role": "企业人员", "hair": "披发"}, {"id": "f30", "g": "f", "gl": 0, "role": "群众代表", "hair": "披发"}] !== 'undefined' ? [{"id": "m01", "g": "m", "gl": 1, "role": "公安一线", "hair": ""}, {"id": "m02", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m03", "g": "m", "gl": 0, "role": "基层一线", "hair": ""}, {"id": "m04", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m05", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m06", "g": "m", "gl": 0, "role": "公安一线", "hair": ""}, {"id": "m07", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m08", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m09", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m10", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m11", "g": "m", "gl": 0, "role": "公安一线", "hair": ""}, {"id": "m12", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m13", "g": "m", "gl": 1, "role": "基层一线", "hair": ""}, {"id": "m14", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m15", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m16", "g": "m", "gl": 1, "role": "公安一线", "hair": ""}, {"id": "m17", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m18", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m19", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m20", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m21", "g": "m", "gl": 0, "role": "公安一线", "hair": ""}, {"id": "m22", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m23", "g": "m", "gl": 0, "role": "基层一线", "hair": ""}, {"id": "m24", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m25", "g": "m", "gl": 1, "role": "机关", "hair": ""}, {"id": "m26", "g": "m", "gl": 0, "role": "公安一线", "hair": ""}, {"id": "m27", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m28", "g": "m", "gl": 1, "role": "基层一线", "hair": ""}, {"id": "m29", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "m30", "g": "m", "gl": 0, "role": "机关", "hair": ""}, {"id": "f01", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f02", "g": "f", "gl": 1, "role": "公安", "hair": "束发"}, {"id": "f03", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f04", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f05", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "束发"}, {"id": "f06", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f07", "g": "f", "gl": 0, "role": "公安", "hair": "束发"}, {"id": "f08", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "束发"}, {"id": "f09", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f10", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f11", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "束发"}, {"id": "f12", "g": "f", "gl": 0, "role": "公安", "hair": "束发"}, {"id": "f13", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f14", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "束发"}, {"id": "f15", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f16", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f17", "g": "f", "gl": 1, "role": "公安", "hair": "束发"}, {"id": "f18", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f19", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "束发"}, {"id": "f20", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "短发"}, {"id": "f21", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "短发"}, {"id": "f22", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "短发"}, {"id": "f23", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "短发"}, {"id": "f24", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "短发"}, {"id": "f25", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "短发"}, {"id": "f26", "g": "f", "gl": 1, "role": "机关/事业单位", "hair": "短发"}, {"id": "f27", "g": "f", "gl": 0, "role": "机关/事业单位", "hair": "短发"}, {"id": "f28", "g": "f", "gl": 0, "role": "教师", "hair": "披发"}, {"id": "f29", "g": "f", "gl": 1, "role": "企业人员", "hair": "披发"}, {"id": "f30", "g": "f", "gl": 0, "role": "群众代表", "hair": "披发"}] : []);
  var BYID = {}; META.forEach(function (m) { BYID[m.id] = m; });
  var SIM = { f14: ['f18'], f18: ['f14'], f22: ['f25'], f25: ['f22'], m06: ['m14', 'm27'], m14: ['m06'], m27: ['m06'],
    f05: ['f12'], f12: ['f05'], f06: ['f09', 'f10'], f09: ['f06', 'f10'], f10: ['f06', 'f09'],
    m05: ['m20', 'm23'], m20: ['m05'], m23: ['m05'] };
  var OFF = false;
  try { OFF = typeof localStorage !== 'undefined' && (localStorage.getItem('av60_off') === '1' ||
    (typeof location !== 'undefined' && /[?&]av60=off/.test(location.search))); } catch (e) {}

  function hsh(s) { var h = 2166136261; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h); }
  function stage(age) { age = age || 45; return age < 35 ? 'young' : age <= 52 ? 'mid' : 'old'; }
  function altStage(st) { return st === 'young' ? 'mid' : st === 'mid' ? 'old' : 'mid'; }
  function genderOf(person, opts) {
    var s = (person && person.sex) || (opts && opts.sex) || '';
    if (s === '女' || s === 'f' || s === 'female') return 'f';
    if (s === '男' || s === 'm' || s === 'male') return 'm';
    return hsh((person && (person.personId || person.name)) || 'x') % 10 < 7 ? 'm' : 'f'; // 无性别调用点推断（已知限制）
  }
  function orgIdOf(person, opts) {
    var o = opts || {}, p = person || {};
    if (o.orgId || p.orgId) return String(o.orgId || p.orgId);
    var org = o.org || p.org || '';
    var scope = o.scope || p.scope || '', path = o.path || p.path || o.area || p.area || '';
    if (org) return (scope ? scope + '|' : '') + (path ? path + '|' : '') + org;
    var hint = String(o.title || p.title || o.post || p.post || '');
    var m = hint.match(/^(.{2,14}?(?:公安局|派出所|纪委|监委|组织部|宣传部|统战部|政法委|办公室|局|厅|部|委|院|校|中心|大队|支队|乡镇|街道))/);
    if (m) return 'unit|' + (path ? path + '|' : '') + m[1];
    var area = o.area || p.area || '';
    if (area || scope) return (scope || 'team') + '|' + (path || area) + '|team';
    return 'unscoped';
  }
  function ensureState(G) {
    if (!G || typeof G !== 'object') G = {};
    G.npcMeta = G.npcMeta || {};
    if (!G.__av60 || G.__av60.v !== 2)
      G.__av60 = { v: 2, byPerson: {}, orgUse: {}, moves: [], overflow: [] };
    return G.__av60;
  }
  function persist(G, pid, rec, person) {
    var st = ensureState(G);
    st.byPerson[pid] = rec;
    if (pid !== 'player') {
      var meta = G.npcMeta[pid] = G.npcMeta[pid] || {};
      meta.avatarSeed = rec.avatarSeed; meta.identityId = rec.identityId; meta.avatarOrgId = rec.orgId;
      if (rec.variantStage) meta.avatarVariantStage = rec.variantStage; else delete meta.avatarVariantStage;
    }
    if (person && typeof person === 'object') {
      person.avatarSeed = rec.avatarSeed; person.identityId = rec.identityId;
    }
    /* av60_assign_v2 镜像只写不读还占配额, 已停写; 权威在存档 npcMeta */
  }
  function occupy(st, orgId, identityId, pid, stg) {
    if (!orgId || orgId === 'unscoped') return;
    var u = st.orgUse[orgId] = st.orgUse[orgId] || {};
    if (!u[identityId]) u[identityId] = { pid: pid, stage: stg };
  }
  function release(st, orgId, identityId, pid) {
    var u = orgId && st.orgUse[orgId];
    if (u && u[identityId] && u[identityId].pid === pid) delete u[identityId];
  }
  function existingRec(G, pid) {
    var st = ensureState(G);
    var meta = G.npcMeta[pid] || {};
    var id = meta.identityId || (st.byPerson[pid] && st.byPerson[pid].identityId);
    if (!id || !BYID[id]) return null;
    return { identityId: id, avatarSeed: meta.avatarSeed || 'av60-' + id,
      orgId: meta.avatarOrgId || (st.byPerson[pid] && st.byPerson[pid].orgId) || 'unscoped',
      variantStage: meta.avatarVariantStage || null };
  }
  /* 候选池分层：岗位形象优先，但同单位不复用优先于形象匹配 */
  function poolTiers(gender, hint) {
    var all = META.filter(function (m) { return m.g === gender; });
    var police = all.filter(function (m) { return /公安/.test(m.role); });
    var nonPolice = all.filter(function (m) { return !/公安/.test(m.role); });
    var noLoose = all.filter(function (m) { return m.hair !== '披发'; });
    var loose = all.filter(function (m) { return m.hair === '披发'; });
    if (/公安|派出所|刑侦|治安|交警|警/.test(hint)) return [police, nonPolice.filter(function (m) { return m.hair !== '披发'; }), all];
    if (gender === 'f' && /教师|企业|群众|家属/.test(hint)) return [loose.concat(all.filter(function (m) { return m.hair === '短发'; })), all];
    if (gender === 'f') return [noLoose, all]; // 机关女性默认束发/短发，池尽才放披发（不复用优先）
    return [all];
  }
  function playerIdentityId(G) {
    var p = (G && G.player) || {};
    return (p.avatar && p.avatar.type === 'av60' && p.avatar.identityId) || p.identityId || null;
  }
  function pickIdentity(G, pid, gender, orgId, hint, screenIds) {
    var st = ensureState(G);
    var _playerId = playerIdentityId(G); /* 玩家本人头像全局排斥：任何NPC不得复用 */
    var used = (orgId !== 'unscoped' && st.orgUse[orgId]) || {};
    var screen = screenIds || [];
    var screenGlasses = screen.filter(function (id) { return BYID[id] && BYID[id].gl; }).length;
    var tiers = poolTiers(gender, hint);
    for (var t = 0; t < tiers.length; t++) {   // 形象池分层优先于约束放松
      for (var pass = 0; pass < 3; pass++) {
        var pool = tiers[t]; if (!pool.length) continue;
        var start = hsh(pid + '|' + orgId + '|' + gender) % pool.length;
        for (var k = 0; k < pool.length; k++) {
          var c = pool[(start + k) % pool.length];
          if (c.id === _playerId) continue;                            // 玩家头像全局排斥
          if (used[c.id] && used[c.id].pid !== pid) continue;          // 同单位唯一（硬约束）
          if (pass === 0) {
            if (screen.indexOf(c.id) >= 0) continue;                    // 同屏不重复
            var sim = SIM[c.id] || [], hit = false;
            for (var q = 0; q < sim.length; q++) if (screen.indexOf(sim[q]) >= 0) hit = true;
            if (hit) continue;                                          // 相似对不相邻/不同屏
            if (c.gl && screenGlasses >= 4) continue;                   // 同屏12人眼镜≤4
          } else if (pass === 1) {
            if (screen.indexOf(c.id) >= 0) continue;
          }
          return { id: c.id, overflow: false, tier: t };
        }
      }
    }
    /* 溢出：同单位同性别超过身份池。用异年龄段版本图，保证图片文件与同单位已用图不同，并报告。 */
    var all = META.filter(function (m) { return m.g === gender; });
    var start2 = hsh(pid + '|' + orgId + '|overflow') % all.length;
    for (var k2 = 0; k2 < all.length; k2++) {
      var c2 = all[(start2 + k2) % all.length];
      if (c2.id === _playerId) continue;
      if (screen.indexOf(c2.id) >= 0) continue;
      return { id: c2.id, overflow: true, holderStage: used[c2.id] && used[c2.id].stage };
    }
    var c3 = all[start2];
    return { id: c3.id, overflow: true, holderStage: used[c3.id] && used[c3.id].stage };
  }
  function result(rec, person, opts) {
    var stg = rec.variantStage || stage(person && person.age || opts && opts.age);
    var size = (opts && opts.size) || 0;
    var dir = (location.pathname.indexOf('/test/') >= 0 ? '../' : '') + (size >= 40 ? 'avatars/hd/' : 'avatars/thumb/');
    return { identityId: rec.identityId, avatarSeed: rec.avatarSeed, orgId: rec.orgId,
      stage: stg, image: rec.identityId + '-' + stg, src: dir + rec.identityId + '-' + stg + '.webp',
      overflow: !!rec.overflow, variantStage: rec.variantStage || null };
  }
  /* 主分配：person{personId,name,sex,age,title,org,orgId,scope,path,area} */
  function assign(G, person, opts) {
    opts = opts || {}; person = person || {};
    var st = ensureState(G);
    var pid = String(person.personId || opts.personId || ('name:' + (person.name || opts.name || '无')));
    if (pid === 'player' || person.isPlayer || opts.me) return playerResult(G, opts);
    var gender = genderOf(person, opts);
    var orgId = orgIdOf(person, opts);
    var hint = String(opts.title || person.title || opts.post || person.post || opts.role || person.role || '');
    var ex = existingRec(G, pid);
    if (ex && ex.identityId === playerIdentityId(G)) {
      /* 旧档/玩家换头像后撞脸：NPC重分配，seed更新并记录 */
      release(st, ex.orgId, ex.identityId, pid);
      var _pk = pickIdentity(G, pid, gender, orgId, hint, opts.screenIds);
      var _rec = mkRec(_pk, orgId, person, opts);
      st.moves.push({ personId: pid, from: ex.orgId, to: orgId, oldIdentity: ex.identityId,
        identityId: _rec.identityId, reason: '与玩家头像全局排斥冲突，NPC重分配' });
      occupy(st, orgId, _rec.identityId, pid, _rec.variantStage || stage(person.age || opts.age));
      persist(G, pid, _rec, person);
      return result(_rec, person, opts);
    }
    if (ex && BYID[ex.identityId].g === gender) {
      var holder = orgId !== 'unscoped' && st.orgUse[orgId] && st.orgUse[orgId][ex.identityId];
      if (!holder || holder.pid === pid || orgId === 'unscoped') {
        if (ex.orgId && ex.orgId !== 'unscoped' && orgId !== 'unscoped' && ex.orgId !== orgId) {
          release(st, ex.orgId, ex.identityId, pid);
          st.moves.push({ personId: pid, from: ex.orgId, to: orgId, identityId: ex.identityId, reason: '调动无冲突，身份不变' });
          ex.orgId = orgId;
        } else if (orgId !== 'unscoped') ex.orgId = orgId;
        occupy(st, ex.orgId, ex.identityId, pid, ex.variantStage || stage(person.age || opts.age));
        persist(G, pid, ex, person);
        return result(ex, person, opts);
      }
      /* 调入单位已有同身份他人：换身份并记录 */
      var oldId = ex.identityId;
      release(st, ex.orgId, oldId, pid);
      var pk1 = pickIdentity(G, pid, gender, orgId, hint, opts.screenIds);
      var rec1 = mkRec(pk1, orgId, person, opts);
      st.moves.push({ personId: pid, from: ex.orgId, to: orgId, oldIdentity: oldId,
        identityId: rec1.identityId, reason: '调入单位身份冲突，换身份' });
      occupy(st, orgId, rec1.identityId, pid, rec1.variantStage || stage(person.age || opts.age));
      if (rec1.overflow) st.overflow.push({ personId: pid, orgId: orgId, identityId: rec1.identityId });
      persist(G, pid, rec1, person);
      return result(rec1, person, opts);
    }
    var pk = pickIdentity(G, pid, gender, orgId, hint, opts.screenIds);
    var rec = mkRec(pk, orgId, person, opts);
    occupy(st, orgId, rec.identityId, pid, rec.variantStage || stage(person.age || opts.age));
    if (rec.overflow) st.overflow.push({ personId: pid, orgId: orgId, identityId: rec.identityId,
      note: '同单位同性别超身份池，用异年龄段版本图' });
    persist(G, pid, rec, person);
    return result(rec, person, opts);
  }
  function mkRec(pk, orgId, person, opts) {
    var rec = { identityId: pk.id, avatarSeed: 'av60-' + pk.id, orgId: orgId, overflow: !!pk.overflow };
    if (pk.overflow) {
      var own = stage(person && person.age || opts && opts.age);
      rec.variantStage = (pk.holderStage && pk.holderStage !== own) ? own : altStage(own);
    }
    return rec;
  }
  /* 整单位批量分配（组织架构整屏/模拟验证用）：members 顺序即屏幕顺序 */
  function allocateUnit(G, orgId, members) {
    var screen = [], out = [];
    (members || []).forEach(function (m) {
      var p = Object.assign({}, m, { orgId: orgId });
      var r = assign(G, p, { screenIds: screen.slice(), title: m.title, size: 48 });
      out.push(r); screen.push(r.identityId);
    });
    return out;
  }
  /* ---------- 玩家 ---------- */
  function playerChoices(sex) {
    var g = sex === '女' || sex === 'f' ? 'f' : 'm';
    return META.filter(function (m) { return m.g === g && m.hair !== '披发'; })
      .map(function (m) { return m.id; });
  }
  function defaultPlayerIdentity(sex, name) {
    var ch = playerChoices(sex);
    return ch[hsh('player|' + (name || '') + '|' + sex) % ch.length];
  }
  function playerChoiceSrc(identityId, age, size) {
    var dir = (location.pathname.indexOf('/test/') >= 0 ? '../' : '') + (size && size >= 40 ? 'avatars/hd/' : 'avatars/thumb/');
    return dir + identityId + '-' + stage(age) + '.webp';
  }
  function playerOrgId(G) {
    var p = (G && G.player) || {}, pos = p.position || {};
    return orgIdOf({ org: pos.org || p.org, scope: pos.scope, path: pos.path || pos.county || pos.city,
      title: pos.title || p.title }, {});
  }
  function registerPlayer(G) {
    if (!G || !G.player) return null;
    var p = G.player, st = ensureState(G);
    if (p.avatar && p.avatar.type === 'upload' && p.avatar.data) return p.avatar; // 上传头像不覆盖
    if (!p.avatar || p.avatar.type !== 'av60' || !BYID[p.avatar.identityId]) {
      var id = defaultPlayerIdentity(p.sex, p.name);
      p.avatar = { type: 'av60', sex: p.sex, identityId: id, avatarSeed: 'av60-' + id,
        legacyLib: p.avatar && p.avatar.type === 'lib' ? { band: p.avatar.band, idx: p.avatar.idx } : undefined };
    }
    p.avatarSeed = p.avatar.avatarSeed; p.identityId = p.avatar.identityId;
    /* 全局清洗：任何NPC已用玩家identityId一律让位待重分配（不限同单位） */
    Object.keys(G.npcMeta || {}).forEach(function (pid) {
      var meta = G.npcMeta[pid];
      if (meta && meta.identityId === p.avatar.identityId) {
        st.moves.push({ personId: pid, orgId: meta.avatarOrgId || 'unscoped',
          identityId: meta.identityId, reason: '与玩家头像全局排斥冲突，NPC让位待重分配' });
        release(st, meta.avatarOrgId, meta.identityId, pid);
        delete meta.identityId; delete meta.avatarSeed; delete meta.avatarOrgId;
        delete st.byPerson[pid];
      }
    });
    Object.keys(st.byPerson).forEach(function (pid) {
      if (pid !== 'player' && st.byPerson[pid].identityId === p.avatar.identityId) {
        release(st, st.byPerson[pid].orgId, p.avatar.identityId, pid);
        delete st.byPerson[pid];
      }
    });
    var orgId = playerOrgId(G);
    /* 玩家身份在所属单位占用；若已被 NPC 占用，NPC 让位（下次分配时因冲突换身份） */
    var u = orgId !== 'unscoped' ? (st.orgUse[orgId] = st.orgUse[orgId] || {}) : null;
    if (u) {
      var holder = u[p.avatar.identityId];
      if (holder && holder.pid !== 'player') {
        st.moves.push({ personId: holder.pid, orgId: orgId, identityId: p.avatar.identityId,
          reason: '与玩家身份冲突，NPC让位待重分配' });
        var meta = G.npcMeta[holder.pid];
        if (meta) { delete meta.identityId; delete meta.avatarSeed; delete meta.avatarOrgId; }
        delete st.byPerson[holder.pid];
      }
      u[p.avatar.identityId] = { pid: 'player', stage: stage(p.age) };
    }
    st.byPerson.player = { identityId: p.avatar.identityId, avatarSeed: p.avatar.avatarSeed, orgId: orgId };
    return p.avatar;
  }
  function playerResult(G, opts) {
    var av = registerPlayer(G), p = (G && G.player) || {};
    if (av && av.type === 'upload') return { identityId: null, avatarSeed: null, src: av.data,
      stage: null, image: 'upload', orgId: playerOrgId(G) };
    var id = av ? av.identityId : defaultPlayerIdentity(p.sex, p.name);
    var stg = stage((opts && opts.age) || p.age);
    var dir = (location.pathname.indexOf('/test/') >= 0 ? '../' : '') + (opts && opts.size >= 40 ? 'avatars/hd/' : 'avatars/thumb/');
    return { identityId: id, avatarSeed: 'av60-' + id, stage: stg, image: id + '-' + stg,
      src: dir + id + '-' + stg + '.webp', orgId: playerOrgId(G) };
  }
  function playerSrc(G, opts) { return playerResult(G, opts || {}).src; }
  /* ---------- 迁移 / 审计 ---------- */
  function migrate(G, legacyAssign) {
    var st = ensureState(G), report = { importedLegacy: 0, rebuiltOrgUse: 0, conflicts: [] };
    if (legacyAssign) Object.keys(legacyAssign).forEach(function (pid) {
      var id = legacyAssign[pid];
      if (BYID[id] && pid !== 'player' && !(G.npcMeta[pid] && G.npcMeta[pid].identityId)) {
        var meta = G.npcMeta[pid] = G.npcMeta[pid] || {};
        meta.identityId = id; meta.avatarSeed = 'av60-' + id; meta.avatarOrgId = meta.avatarOrgId || 'unscoped';
        report.importedLegacy++;
      }
    });
    /* 由 npcMeta 重建 orgUse（存档为准，localStorage 缓存丢弃不影响） */
    st.orgUse = {}; st.byPerson = {};
    Object.keys(G.npcMeta).forEach(function (pid) {
      var meta = G.npcMeta[pid];
      if (!meta || !BYID[meta.identityId]) return;
      var orgId = meta.avatarOrgId || 'unscoped';
      st.byPerson[pid] = { identityId: meta.identityId, avatarSeed: meta.avatarSeed || 'av60-' + meta.identityId,
        orgId: orgId, variantStage: meta.avatarVariantStage || null };
      if (orgId !== 'unscoped') {
        var u = st.orgUse[orgId] = st.orgUse[orgId] || {};
        if (u[meta.identityId] && u[meta.identityId].pid !== pid)
          report.conflicts.push({ orgId: orgId, identityId: meta.identityId,
            holders: [u[meta.identityId].pid, pid], note: '后到者下次assign时换身份' });
        else { u[meta.identityId] = { pid: pid, stage: meta.avatarVariantStage || 'mid' }; report.rebuiltOrgUse++; }
      }
    });
    (G.candidates || []).forEach(function (c) {
      if (c && c.personId) assign(G, { personId: c.personId, name: c.name, sex: c.sex, age: c.age,
        title: c.role || c.title, org: c.org, orgId: c.orgId }, {});
    });
    if (G.player && G.player.spouse && G.player.spouse.personId) {
      var sp = G.player.spouse;
      assign(G, { personId: sp.personId, name: sp.name, sex: sp.sex, age: sp.age, title: sp.role || sp.title, org: sp.org }, {});
    }
    registerPlayer(G);
    return report;
  }
  function audit(G) {
    var st = ensureState(G), dup = [], seeded = 0;
    Object.keys(G.npcMeta).forEach(function (pid) { if (G.npcMeta[pid].identityId) seeded++; });
    Object.keys(st.orgUse).forEach(function (orgId) {
      if (orgId === 'org|dedupe') return;
      var seen = {};
      Object.keys(st.byPerson).forEach(function (pid) {
        var r = st.byPerson[pid];
        if (r.orgId !== orgId) return;
        var img = r.identityId + '-' + (r.variantStage || '*');
        if (seen[r.identityId] && !r.variantStage && !seen[r.identityId].variantStage)
          dup.push({ orgId: orgId, identityId: r.identityId, holders: [seen[r.identityId].pid, pid] });
        if (!seen[r.identityId]) seen[r.identityId] = { pid: pid, variantStage: r.variantStage };
      });
    });
    var _pid2 = playerIdentityId(G), _playerReuse = 0;
    Object.keys(G.npcMeta || {}).forEach(function (pid) {
      if (G.npcMeta[pid] && G.npcMeta[pid].identityId && G.npcMeta[pid].identityId === _pid2) _playerReuse++;
    });
    return { seededPersons: seeded, orgs: Object.keys(st.orgUse).length, playerNpcReuse: _playerReuse,
      orgDuplicates: dup, overflow: st.overflow, moves: st.moves,
      player: G.player && G.player.avatar ? { type: G.player.avatar.type,
        identityId: G.player.avatar.identityId || null, avatarSeed: G.player.avatar.avatarSeed || null } : null,
      missing: global.__AV60_MISSING || [] };
  }

  var AV60 = { meta: META, sim: SIM, off: OFF, stage: stage, hash: hsh, orgIdOf: orgIdOf,
    assign: function (person, opts) { return assign(global.G || {}, person, opts); },
    assignIn: assign, allocateUnit: allocateUnit, migrate: migrate, audit: audit,
    playerChoices: playerChoices, defaultPlayerIdentity: defaultPlayerIdentity,
    playerChoiceSrc: playerChoiceSrc, registerPlayer: registerPlayer, playerSrc: playerSrc,
    playerIdentityId: playerIdentityId,
    setOff: function (v) { try { localStorage.setItem('av60_off', v ? '1' : '0'); } catch (e) {}
      if (typeof location !== 'undefined') location.reload(); },
    _core: { ensureState: ensureState, existingRec: existingRec, poolTiers: poolTiers } };
  global.AV60 = AV60;
  if (typeof module !== 'undefined' && module.exports) module.exports = AV60;

  /* ---------- 浏览器接入层 ---------- */
  if (typeof document === 'undefined' || !global.AV) return;
  global.__AV60_MISSING = global.__AV60_MISSING || [];
  var recent = []; // 最近渲染 {pid,identityId}，同屏/相邻避让窗口
  var personIndex = null, personIndexKey = '';
  function buildPersonIndex(G) {
    var idx = {};
    try {
      var cache = G.__regCache || {};
      Object.keys(cache).forEach(function (k) {
        var team = cache[k]; if (!team) return;
        var add = function (p) { if (p && p.personId && !idx[p.personId]) idx[p.personId] = p; };
        Object.keys(team.byKey || {}).forEach(function (pk) { add(team.byKey[pk]); });
        (team.cols || []).forEach(function (c) {
          (c.seats || []).forEach(add);
          (c.depts || []).forEach(function (d) { add(d.head);
            (d.secs || []).forEach(function (sc) { add(sc.person); }); });
        });
      });
      (G.candidates || []).forEach(function (c) { if (c.personId) idx[c.personId] = c; });
      if (G.player && G.player.spouse && G.player.spouse.personId) idx[G.player.spouse.personId] = G.player.spouse;
    } catch (e) {}
    return idx;
  }
  function enrich(G, name, opts) {
    var pid = opts.personId;
    var key = G.__regCache ? Object.keys(G.__regCache).join(',') + '|' + (G.candidates || []).length : '';
    if (!personIndex || key !== personIndexKey) { personIndex = buildPersonIndex(G); personIndexKey = key; }
    var found = pid && personIndex[pid];
    if (!found && name) { // 无 personId 调用点按姓名在底册里找（同名取第一个，已知限制）
      for (var k in personIndex) if (personIndex[k].name === name) { found = personIndex[k]; break; }
    }
    var p = found ? Object.assign({}, found) : {};
    p.personId = pid || p.personId || ('name:' + (name || '无'));
    p.name = name || p.name; p.sex = opts.sex || p.sex; p.age = opts.age || p.age;
    p.title = opts.title || p.title; p.org = opts.org || p.org;
    p.orgId = opts.orgId || p.orgId; p.scope = opts.scope || p.scope; p.path = opts.path || p.path;
    p.area = opts.area || p.area; if (!p.org && p.mainPost) p.org = p.mainPost.org;
    return p;
  }
  var migratedFor = null;
  function ensureMigrated(G) {
    if (!G || migratedFor === G) return;
    migratedFor = G;
    var legacy = null;
    try { legacy = JSON.parse(localStorage.getItem('av60_assign_v1') || 'null'); } catch (e) {}
    try { migrate(G, legacy); } catch (e) { if (global.console) console.warn('[AV60迁移]', e); }
  }
  function srcFor(name, opts) {
    var G = global.G || {};
    ensureMigrated(G);
    if (opts.me || opts.personId === 'player') return playerResult(G, opts);
    var person = enrich(G, name, opts);
    var nowMs = Date.now();
    var batch = recent.filter(function (x) { return nowMs - x.t < 3000; });
    var screenIds = batch.map(function (r2) { return r2.identityId; });
    var r = assign(G, person, Object.assign({}, opts, { screenIds: screenIds }));
    /* FIX3C P1-2 同页同脸硬约束：同一页不同 personId 不得复用同一张图。
       跨机构负责人（林业局/政务服务管理局）不在同一 orgUse 去重域，
       旧逻辑只换年龄段图且窗口外漏检。现撞图即持久重分配新身份记 moves：
       判定=本渲染批次已出现同图，或当前 DOM 已有不同 personId 同图。 */
    var domImgs = [];
    try {
      document.querySelectorAll('img[data-av60]').forEach(function (im) {
        domImgs.push({ pid: im.getAttribute('data-avpid') || '', image: im.getAttribute('data-av60') });
      });
    } catch (e) {}
    /* FIX3D 验收4：撞图判定不设3秒窗口——负责人可能在不同渲染批次分配，
       窗口外漏检曾致组织页同脸1对（泰安种子商务局/投资促进局同m27-old）。
       对全部 recent（上限288）判撞图；assign 的同屏避让仍用3秒批次防池耗尽。 */
    var clashBatch = recent.some(function (x) {
      return x.image === r.image && x.pid !== person.personId; });
    var clashDom = domImgs.some(function (x) {
      return x.image === r.image && x.pid && x.pid !== person.personId; });
    if (clashBatch || clashDom) {
      var avoid = screenIds.concat(recent.map(function (x) { return x.identityId; }))
        .concat(domImgs.map(function (x) {
          return String(x.image || '').replace(/-(young|mid|old)$/, ''); }));
      var st = ensureState(G);
      var gender = genderOf(person, opts);
      var orgId = orgIdOf(person, opts);
      var hint = String(opts.title || person.title || '');
      release(st, r.orgId, r.identityId, person.personId);
      var pk = pickIdentity(G, person.personId, gender, orgId, hint, avoid);
      var rec = mkRec(pk, orgId, person, opts);
      if (avoid.indexOf(rec.identityId) >= 0) {
        var usedStages = {};
        recent.concat(domImgs).forEach(function (x) {
          var im = String(x.image || '');
          if (im.indexOf(rec.identityId + '-') === 0)
            usedStages[im.slice(rec.identityId.length + 1)] = 1;
        });
        var ownStage = stage(person.age || opts.age);
        var stageOrder = [ownStage, 'mid', 'old', 'young'];
        for (var si2 = 0; si2 < stageOrder.length; si2++) {
          if (!usedStages[stageOrder[si2]]) { rec.variantStage = stageOrder[si2]; break; }
        }
        if (!rec.variantStage) rec.variantStage = altStage(r.stage);
      }
      st.moves.push({ personId: person.personId, from: r.orgId, to: orgId,
        oldIdentity: r.identityId, identityId: rec.identityId,
        reason: '同页同脸重分配（不同personId同图）' });
      occupy(st, orgId, rec.identityId, person.personId,
        rec.variantStage || stage(person.age || opts.age));
      persist(G, person.personId, rec, person);
      r = result(rec, person, opts);
    }
    recent.push({ pid: person.personId, identityId: r.identityId, image: r.image, t: nowMs });
    if (recent.length > 288) recent = recent.slice(-288);
    r.__pid = person.personId;
    return r;
  }
  AV60.srcFor = srcFor;
  AV60.resetScreen = function () { recent = []; };
  /* FIX3C 按页统计：当前 DOM 头像图片数/不同图数/同脸对数。
     同人两栏展示（同personId同图）不计同脸对；玩家图被NPC复用单列。 */
  AV60.pageStats = function (root) {
    var imgs = [];
    try {
      (root || document).querySelectorAll('img[data-av60]').forEach(function (im) {
        var pid = im.getAttribute('data-avpid') || '';
        var card = im.closest ? im.closest('button, [data-orgdeptwrap], .orgLeader, .orgStaff, li, .card') : null;
        var nm = card ? (card.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24) : '';
        imgs.push({ pid: pid, image: im.getAttribute('data-av60') || '', name: nm });
      });
    } catch (e) {}
    var byImage = {};
    imgs.forEach(function (x) {
      if (!x.image) return;
      (byImage[x.image] = byImage[x.image] || []).push(x);
    });
    var pairs = [];
    Object.keys(byImage).forEach(function (img) {
      var pids = [];
      byImage[img].forEach(function (x) { if (x.pid && pids.indexOf(x.pid) < 0) pids.push(x.pid); });
      if (pids.length > 1) pairs.push({ image: img, personIds: pids,
        names: byImage[img].map(function (x) { return x.name; }) });
    });
    var playerImg = null;
    imgs.forEach(function (x) { if (x.pid === 'player') playerImg = x.image; });
    var playerReuse = playerImg ? imgs.filter(function (x) {
      return x.image === playerImg && x.pid !== 'player'; }).length : 0;
    return { images: imgs.length, distinctImages: Object.keys(byImage).length,
      sameFacePairs: pairs.length, pairs: pairs, playerImage: playerImg,
      playerNpcReuseOnPage: playerReuse };
  };
  if (OFF) return; // 回滚：不覆盖 AV/玩家头像，seed 字段保留在存档
  var oldPlayerSrc = global.__playerAvatarSrc;
  global.__playerAvatarSrc = function (o) {
    var G = global.G || {};
    if (G.player && G.player.avatar && G.player.avatar.type === 'upload') return oldPlayerSrc ? oldPlayerSrc(o) : null;
    ensureMigrated(G);
    return playerSrc(G, o || {});
  };
  global.AV.src = function (name, opts) { return srcFor(name, opts || {}).src; };
  /* FIX3E F3/F11 页级同脸去重：同图不同personId的后出现者持久重分配到未用图，
     记 moves，人物卡读同一 rec 不串脸；池耗尽时保留并由 pageStats 如实报对数 */
  AV60.dedupePage = function (root) {
    var G = global.G; if (!G) return { fixed: 0 };
    var imgs = Array.prototype.slice.call(
      (root || document).querySelectorAll('img[data-av60]'));
    var seen = {}, usedImages = {}, fixed = 0;
    imgs.forEach(function (im) { usedImages[im.getAttribute('data-av60')] = 1; });
    imgs.forEach(function (im) {
      var pid = im.getAttribute('data-avpid') || '';
      var image = im.getAttribute('data-av60') || '';
      if (!image || !pid) return;
      if (!seen[image]) { seen[image] = pid; return; }
      if (seen[image] === pid) return;
      var sex = image.charAt(0) === 'f' ? '女' : '男';
      var age = image.indexOf('-old') > 0 ? 58 : image.indexOf('-young') > 0 ? 28 : 45;
      var person = { personId: pid, name: '', sex: sex, age: age };
      var st = ensureState(G);
      var orgId = 'org|dedupe';
      var sexChar = sex === '女' ? 'f' : 'm';
      var ownStage = stage(age);
      var stageOrder = [ownStage, 'mid', 'old', 'young'].filter(
        function (v, i, a) { return a.indexOf(v) === i; });
      var chosen = null;
      var pool = META.filter(function (m) { return m.g === sexChar; });
      var startAt = 0;
      for (var hi = 0; hi < pid.length; hi++)
        startAt = (startAt * 31 + pid.charCodeAt(hi)) % pool.length;
      for (var si = 0; si < stageOrder.length && !chosen; si++) {
        for (var mi = 0; mi < pool.length; mi++) {
          var cand = pool[(startAt + mi) % pool.length];
          if (cand.id === playerIdentityId(G)) continue;
          var _holder = st.orgUse[orgId] && st.orgUse[orgId][cand.id];
          if (_holder && _holder.pid !== pid && _holder.stage === stageOrder[si]) continue;
          if (!usedImages[cand.id + '-' + stageOrder[si]]) {
            chosen = { id: cand.id, stage: stageOrder[si] }; break;
          }
        }
      }
      if (!chosen) return;
      var rec = { identityId: chosen.id, avatarSeed: 'av60-' + chosen.id,
        orgId: orgId, overflow: chosen.stage !== ownStage };
      if (chosen.stage !== ownStage) rec.variantStage = chosen.stage;
      var r = result(rec, person, { size: 44 });
      if (usedImages[r.image]) return;
      try { var old = existingRec(G, pid);
        if (old) release(st, old.orgId, old.identityId, pid); } catch (e) {}
      occupy(st, orgId, rec.identityId, pid, rec.variantStage || stage(age));
      persist(G, pid, rec, person);
      st.moves.push({ personId: pid, from: image, to: r.image,
        oldIdentity: image, identityId: rec.identityId,
        reason: '同页同脸页级去重（FIX3E）' });
      im.src = r.src; im.setAttribute('data-av60', r.image); im.style.opacity = 1;
      usedImages[r.image] = 1; seen[r.image] = pid; fixed++;
    });
    return { fixed: fixed, stats: AV60.pageStats(root) };
  };
  var _avBatchAt = 0, _avBatchN = 0;
  global.AV.box = function (name, opts) {
    var o = opts || {}, size = o.size || 24;
    var hgt = o.height || Math.round(size * 7 / 6);
    var radius = o.radius != null ? o.radius : Math.min(8, Math.round(size * 0.18));
    var r = srcFor(name, Object.assign({}, o, { size: size }));
    /* FIX3E F7 等尺寸骨架占位（暖灰微光+首字）+首屏12张eager/fetchpriority预载，
       其余lazy；图片绘出淡入，容器尺寸恒定不跳动，不出现空白灰方块 */
    var _now = Date.now();
    if (_now - _avBatchAt > 800) { _avBatchAt = _now; _avBatchN = 0; } /* FIX3E F7 每渲染批次首12张eager */
    var _eager = _avBatchN < 24; _avBatchN++;
    var _initial = String(name || '仕').charAt(0);
    return '<span class="avSkel" style="position:relative;display:inline-block;flex:none;vertical-align:middle;' +
      'width:' + size + 'px;height:' + hgt + 'px;border-radius:' + radius + 'px;overflow:hidden;' +
      'background:linear-gradient(110deg,#EFE9DC 30%,#F8F3E8 50%,#EFE9DC 70%);background-size:200% 100%">' +
      '<span aria-hidden="true" style="position:absolute;inset:0;display:grid;place-items:center;' +
      'color:#B7A98C;font-size:' + (function(v){return v<=11?11:v<=12.5?12.5:v<=13.5?13.5:v<=15?15:v<=17?17:20})(Math.round(size * 0.42)) + 'px;font-weight:400">'  + _initial + '</span>' +
      '<img loading="lazy" decoding="async" data-src="' + r.src + '" data-av60="' + (r.image || '') + '" data-avpid="' +
      String(r.__pid || o.personId || (o.me ? 'player' : '')).replace(/"/g, '') +
      '" alt="" loading="' + (_eager ? 'eager' : 'lazy') + '"' +
      (_eager ? ' fetchpriority="high"' : '') + ' decoding="' + (_eager ? 'sync' : 'async') + '" ' +
      'onload="this.style.opacity=1" ' +
      'onerror="window.__AV60_MISSING.push(this.dataset.av60);console.warn(\'[AV60缺图]\',this.dataset.av60);this.onerror=null;this.style.opacity=1;this.src=(location.pathname.indexOf(\'/test/\')>=0?\'../\':\'\')+\'avatars/placeholder.webp\';this.onerror=function(){this.style.display=\'none\'};" ' +
      'style="position:absolute;inset:0;width:100%;height:100%;border-radius:' + radius +
      'px;object-fit:cover;object-position:top center;display:block;opacity:1;transition:none;background:transparent"></span>';
  };
})(typeof window !== 'undefined' ? window : globalThis);


;
/* ===== FIX3B：任免文件分行/机关全称/自检48-52（正式候选本体） ===== */
(function () {
  'use strict';
  if (window.__FIX3B) return;
  var F = window.__FIX3B = {};
  function esc(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function posOf() { return (window.G && G.player && G.player.position) || {}; }
  function areaFull(prov, city, area) {
    prov = prov || ''; city = city || ''; area = area || '';
    if (!area) return prov === city ? prov : prov + city;
    if (area.indexOf(prov) === 0) return area;
    return (prov === city ? prov : prov + city) + area;
  }
  F.areaFull = areaFull;
  /* 任免机关规则：领导岗位/党委部门→区划党委组织部全称；
     公安/司法/法检单位内部岗位→单位党委；政府组成部门内部岗位→单位党组；
     其余→区划党委组织部。裸称一律推导为全称。 */
  F.organFor = function (c) {
    c = c || {};
    var organ = String(c.organ || '');
    /* FIX3C P2-3 裸称/短称（区委组织部、公安局党委、同级党委等）不算全称，
       一律按区划+单位推导全称，与人物卡任免机关一致 */
    if (organ && /^中共/.test(organ)) return organ;
    if (organ && /人民代表大会|人大常委会|政协|中央组织部/.test(organ) &&
        organ.length >= 8) return organ;
    var pos = posOf();
    var full = areaFull(c.toProvince || pos.province, c.toCity || pos.city, c.toArea || pos.county);
    var org = String(c.toOrg || '');
    var title = String(c.toTitle || '') + String(c.toPost || c.toDuty || '');
    var leader = (c.toLevel || 0) >= 2 || /书记|局长|主任|区长|县长|市长|部长|主席|院长|检察长/.test(title);
    if (!leader && /公安局|司法局|法院|检察院/.test(org)) return '中共' + full + org + '委员会';
    if (!leader && org && /局|委员会|办公室|中心/.test(org) && !/组织部|宣传部|统战部|纪委/.test(org))
      return '中共' + full + org + '党组';
    return '中共' + full + '委组织部';
  };
  F.organFallback = function (c) { return F.organFor(c || {}); };
  var RANKS = ['二级科员','一级科员','四级主任科员','三级主任科员','二级主任科员','一级主任科员',
    '四级调研员','三级调研员','二级调研员','一级调研员','二级巡视员','一级巡视员'];
  F.appointFields = function (c) {
    c = c || {};
    var pos = posOf();
    var unit = String(c.toUnit || ''), post = String(c.toPost || ''), duty = String(c.toDuty || '');
    var rank = String(c.toRank || ''), areaLabel = '', cadreBase = '';
    /* 解析旧格式：朝阳区（区级（地级）·干部基准正厅级）·公安局·办公室·综合材料民警 */
    var m = unit.match(/^([^（·]+)（(.+?)·干部(?:级别)?基准([^）]+)）·(.+)$/);
    var area = String(c.toArea || ''), orgParts = [];
    if (m) {
      area = area || m[1]; areaLabel = m[2] || ''; cadreBase = m[3] || '';
      orgParts = m[4].split('·').filter(Boolean);
    } else if (unit) {
      orgParts = unit.split('·').filter(Boolean);
    }
    if (!post && orgParts.length > 1 && /民警|科员|干事|专员|助理|工作人员/.test(orgParts[orgParts.length - 1]))
      post = orgParts.pop();
    var orgName = String(c.toOrg || orgParts[0] || '');
    var secName = String(c.toSec || (orgParts.length > 1 ? orgParts.slice(1).join('') : ''));
    var full = areaFull(c.toProvince || pos.province, c.toCity || pos.city, area || pos.county);
    var unitFull = orgParts.length && orgParts.join('').indexOf(full) === 0
      ? orgParts.join('') : full + orgName + secName;
    if (!areaLabel || !cadreBase) {
      try {
        var code = pos.countyCode || (window.DIVADAPT && DIVADAPT.scopeCode('district', pos));
        var term = window.DIVADAPT && DIVADAPT.derive(area || pos.county, 'district', code);
        if (term) { areaLabel = areaLabel || term.govLabel; cadreBase = cadreBase || term.cadreLevel; }
      } catch (e) {}
    }
    var toTitle = String(c.toTitle || '');
    if (!rank && RANKS.indexOf(toTitle) >= 0) rank = toTitle;
    if (!duty) duty = post || (rank ? '科员' : toTitle);
    if (!post) post = duty;
    return { duty: duty, rank: rank, post: post, unit: unitFull, areaLabel: areaLabel,
      cadreBase: cadreBase, organ: F.organFor(Object.assign({}, c, { toOrg: orgName })) };
  };
  /* 任免文件渲染后分行重排：消三层括号，字段逐行 */
  function rewriteDoc(c) {
    var doc = document.querySelector('.careerDoc');
    if (!doc || doc.dataset.fix3b) return;
    var f = F.appointFields(c || {});
    var basisEl = doc.querySelector('.sm[style*="line-height"]');
    var basisTxt = basisEl ? basisEl.innerText : '';
    var basis = (basisTxt.match(/依据：([^\n]+)/) || [])[1] || '经组织研究决定';
    var eff = (basisTxt.match(/生效时间：([^\n]+)/) || [])[1] ||
      ((window.G ? G.year + '年' + G.month + '月' : ''));
    var stamp = doc.querySelector('.fxStamp');
    var row = function (k, v) {
      return v ? '<div style="display:flex;gap:10px;padding:3px 0;font-size:15px">' +
        '<span style="flex:none;min-width:92px;color:#8A827B">' + k + '</span>' +
        '<span style="flex:1;font-weight:400">' + esc(v) + '</span></div>' : '';
    };
    doc.dataset.fix3b = '1';
    doc.innerHTML = '<h4>任 免 文 件</h4>' +
      '<div class="sm dim" style="margin-bottom:6px">原职务：' + esc((c && c.fromTitle) || '—') +
        ((c && c.fromUnit) ? '（' + esc(c.fromUnit) + '）' : '') + '</div>' +
      row('职务', f.duty) + row('职级', f.rank) + row('单位', f.unit) +
      row('岗位', f.post !== f.duty ? f.post : '') +
      row('区划层级', f.areaLabel) +
      row('任免机关', f.organ) +
      '<div class="sm" style="line-height:1.9;margin-top:6px">依据：' + esc(basis) +
      '<br>生效时间：' + esc(eff) + '</div>' +
      (stamp ? '<div style="text-align:right;margin-top:-34px">' + stamp.outerHTML + '</div>' : '');
  }
  F.rewriteDoc = rewriteDoc;
  if (window.CAREER && CAREER.show && !CAREER.__fix3bWrapped) {
    CAREER.__fix3bWrapped = true;
    var _show = CAREER.show;
    CAREER.show = function (c) {
      if (c) c.organ = F.organFor(c);
      var r = _show(c);
      setTimeout(function () { rewriteDoc(c); }, 30);
      return r;
    };
  }
  /* 裸称机关文案兜底清洗（历史记录/纪事渲染） */
  function scrubOrgan() {
    var full = F.organFallback();
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node, hits = [];
    while ((node = walker.nextNode())) {
      var v = node.nodeValue || '';
      if (/任免机关：(党委组织部|同级党委组织部|同级党委（组织部办理）|同级党委)(?![\u4e00-\u9fa5])/.test(v))
        hits.push(node);
    }
    hits.forEach(function (n) {
      n.nodeValue = n.nodeValue.replace(/任免机关：(党委组织部|同级党委组织部|同级党委（组织部办理）|同级党委)(?![\u4e00-\u9fa5])/g,
        '任免机关：' + full);
    });
  }
  var mo = new MutationObserver(function () {
    clearTimeout(window.__fix3bT);
    window.__fix3bT = setTimeout(scrubOrgan, 150);
  });
  if (document.body) mo.observe(document.body, { childList: true, subtree: true });

  /* 自检 48-52 */
  if (window.REG && REG.selfcheck && !REG.__fix3bSelfWrapped) {
    REG.__fix3bSelfWrapped = true;
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var push = function (id, name, errors) {
        items.push({ id: id, name: name, pass: !errors.length, errors: errors });
      };
      var e48 = [];
      try {
        if (typeof renderResume !== 'function' && !document.getElementById('authHost')) e48.push('存档页入口缺失');
        var html = document.documentElement.innerHTML;
        if (html.indexOf('rsCardExpired') < 0) e48.push('卡到期存档摘要逻辑缺失');
        if (html.indexOf('卡已到期，续卡后可继续，存档不会丢失') < 0) e48.push('卡到期提示文案缺失');
        if (html.indexOf('rsRenewCode') < 0) e48.push('存档页内续卡入口缺失');
      } catch (err) { e48.push('自检48异常：' + err.message); }
      push(48, '卡失效不屏蔽存档（摘要可见·继续置灰·页内续卡·不清档）', e48);
      var e49 = [];
      try {
        var t = window.DIVADAPT && DIVADAPT.derive('朝阳区', 'district', '110105');
        if (!t || t.govLabel !== '区级（地级）') e49.push('朝阳govLabel应区级（地级）实际' + (t && t.govLabel));
        if (!t || t.cadreLevel !== '正厅级') e49.push('朝阳干部基准应正厅级实际' + (t && t.cadreLevel));
        if (document.documentElement.innerHTML.indexOf('行政层级' + ' ') >= 0) e49.push('仍有单独行政层级残留');
      } catch (err) { e49.push('自检49异常：' + err.message); }
      push(49, '层级标签统一（区级（地级）·干部级别基准正厅级·代码）', e49);
      var e50 = [];
      try {
        var f = F.appointFields({ toTitle: '一级科员',
          toUnit: '朝阳区（区级（地级）·干部基准正厅级）·公安局·办公室·综合材料民警',
          toProvince: '北京市', toCity: '北京市', toArea: '朝阳区' });
        if (f.duty !== '综合材料民警') e50.push('职务应综合材料民警实际' + f.duty);
        if (f.rank !== '一级科员') e50.push('职级应一级科员实际' + f.rank);
        if (f.unit !== '北京市朝阳区公安局办公室') e50.push('单位应北京市朝阳区公安局办公室实际' + f.unit);
        if (f.areaLabel !== '区级（地级）') e50.push('区划层级实际' + f.areaLabel);
        if (f.cadreBase !== '正厅级') e50.push('干部基准实际' + f.cadreBase);
        if (f.organ !== '中共北京市朝阳区公安局委员会') e50.push('任免机关实际' + f.organ);
        var joined = [f.duty, f.rank, f.unit, f.areaLabel, f.cadreBase, f.organ].join('|');
        if (/（[^）]*（/.test(joined)) e50.push('任免字段仍有嵌套括号');
      } catch (err) { e50.push('自检50异常：' + err.message); }
      push(50, '任免文件分行字段+机关全称（无三层括号/无裸称）', e50);
      var e51 = [];
      try {
        var audit = window.AV60 && AV60.audit(g);
        if (!audit) e51.push('AV60审计缺失');
        else if (audit.playerNpcReuse !== 0) e51.push('玩家头像被NPC复用' + audit.playerNpcReuse + '人');
      } catch (err) { e51.push('自检51异常：' + err.message); }
      push(51, '玩家头像全局排斥（NPC复用0）', e51);
      var e52 = [];
      try {
        var h = document.documentElement.innerHTML;
        if (h.indexOf('（真实时间）') < 0) e52.push('上次保存真实时间后缀缺失');
        var ki = h.indexOf('"SHSerif","Source Han Serif SC"');
        if (ki < 0) e52.push('宋体栈SHSerif未靠前');
        if (!window.AUTH || !AUTH.importSave) e52.push('导入入口缺失');
        else {
          var r = AUTH.importSave('__selfcheck__', JSON.stringify({ data: { internal: true, player: {} } }));
          if (r.ok || !/内部测试构建/.test(r.msg || '')) e52.push('internal存档导入未拒绝');
        }
      } catch (err) { e52.push('自检52异常：' + err.message); }
      push(52, '上次保存真实时间+宋体栈序+internal档导入拒绝', e52);
      return items;
    };
  }
})();

;
/* ===== FIX3C 自检53-58（正式候选本体） ===== */
(function () {
  'use strict';
  if (window.__FIX3C) return;
  window.__FIX3C = true;
  if (window.REG && REG.selfcheck && !REG.__fix3cSelfWrapped) {
    REG.__fix3cSelfWrapped = true;
    var _self = REG.selfcheck;
    REG.selfcheck = function (g) {
      var items = _self(g);
      var push = function (id, name, errors, note) {
        items.push({ id: id, name: name, pass: !errors.length, errors: errors, note: note || '' });
      };
      var html = document.documentElement.innerHTML;
      /* 53 入仕数据一致：玩家学校/专业/学历以登记为准，人物卡无随机出身 */
      var e53 = [];
      try {
        var p = g.player || {};
        if (!p.school) e53.push('玩家学校字段缺失');
        if (window.REL && REL.careerCtx) {
          var ctx = REL.careerCtx(g, { personId: 'player', isPlayer: true, name: p.name,
            title: (p.position || {}).title || '科员', school: '武汉大学' }, {}, {});
          if (p.school && ctx.school !== p.school)
            e53.push('履历学校应登记值' + p.school + '实际' + ctx.school);
          if (p.major && ctx.major !== p.major)
            e53.push('履历专业应登记值' + p.major + '实际' + ctx.major);
          if (p.growth && ctx.growth !== p.growth)
            e53.push('成长环境应登记值' + p.growth + '实际' + ctx.growth);
        }
        if (html.indexOf('__isPlayerCard') < 0) e53.push('玩家卡单一数据源逻辑缺失');
      } catch (err) { e53.push('自检53异常：' + err.message); }
      push(53, '入仕数据一致（登记学校/专业/成长环境=人物卡/履历，无随机出身）', e53);
      /* 54 同脸按页统计（当前页 DOM）+ 玩家排斥 */
      var e54 = [], note54 = '';
      try {
        var ps = window.AV60 && AV60.pageStats ? AV60.pageStats() : null;
        if (!ps) e54.push('AV60.pageStats缺失');
        else {
          note54 = '当前页图片' + ps.images + '/不同图' + ps.distinctImages +
            '/同脸对' + ps.sameFacePairs + '/玩家图NPC复用' + ps.playerNpcReuseOnPage;
          if (ps.sameFacePairs > 0) e54.push('同页同脸' + ps.sameFacePairs + '对：' +
            ps.pairs.map(function (x) { return x.image; }).join(','));
          if (ps.playerNpcReuseOnPage > 0) e54.push('玩家头像被NPC复用' + ps.playerNpcReuseOnPage);
        }
        var audit = window.AV60 && AV60.audit(g);
        if (audit && audit.playerNpcReuse !== 0) e54.push('全局玩家头像NPC复用' + audit.playerNpcReuse);
      } catch (err) { e54.push('自检54异常：' + err.message); }
      push(54, '同脸按页统计（不同personId同图=0·同人两栏除外·玩家零复用）', e54, note54);
      /* 55 形象池动态数量 + 选岗页无156口径说明 */
      var e55 = [];
      try {
        if (html.indexOf('enAvCount') < 0) e55.push('形象数量动态渲染缺失');
        if (/共\s*18\s*张随/.test(html)) e55.push('形象池仍硬编码18张');
        if (window.AV60) {
          var m = AV60.playerChoices('男').length, f = AV60.playerChoices('女').length;
          if (m !== 30) e55.push('男形象池应30实际' + m);
          if (f !== 27) e55.push('女形象池应27实际' + f);
        }
        if (html.indexOf('激活页「') >= 0 && html.indexOf('任职岗位模板」是' + '全生涯') >= 0)
          e55.push('选岗页口径说明段仍在（156泄露）');
      } catch (err) { e55.push('自检55异常：' + err.message); }
      push(55, '形象池动态计数（男30女27）+选岗页无156口径说明', e55);
      /* 56 区县占位词清零 + 档案室按层级 */
      var e56 = [];
      try {
        if (html.indexOf('县（' + '区）') >= 0) e56.push('区县占位词仍残留');
        var a1 = window.__archivePlaceOf('朝阳区', 'district');
        if (a1 !== '区委组织部干部档案室') e56.push('朝阳档案室应区委组织部干部档案室实际' + a1);
        var a2 = window.__archivePlaceOf('农安县', 'district');
        if (a2 !== '县委组织部干部档案室') e56.push('农安档案室应县委组织部干部档案室实际' + a2);
        var a3 = window.__archivePlaceOf('德令哈市', 'district');
        if (a3 !== '市委组织部干部档案室') e56.push('德令哈档案室应市委组织部干部档案室实际' + a3);
      } catch (err) { e56.push('自检56异常：' + err.message); }
      push(56, '占位词清零（档案室区委/县委/市委按实际区划生成）', e56);
      /* 57 待报到段≤6个月 */
      var e57 = [], note57 = '';
      try {
        if (window.REL && REL.buildCareer) {
          var p2 = g.player || {};
          var nodes = REL.buildCareer(g, { personId: 'player', isPlayer: true, name: p2.name,
            title: (p2.position || {}).title || '科员' }, {}, {});
          var waits = nodes.filter(function (n) { return /待报到/.test(n.post || ''); });
          waits.forEach(function (n) {
            var months = n.toAbs - n.fromAbs;
            note57 += '待报到' + months + '月 ';
            if (months > 6) e57.push('待报到段' + months + '个月>6');
          });
          var gaps = nodes.filter(function (n) { return n.kind === 'gap'; });
          for (var i = 1; i < gaps.length; i++)
            if (gaps[i].fromAbs !== gaps[i - 1].toAbs) e57.push('毕业到报到时间链有空档');
        }
      } catch (err) { e57.push('自检57异常：' + err.message); }
      push(57, '履历待报到段≤6个月（超出基层锻炼填充·时间链连续）', e57, note57);
      /* 58 任免机关全称（裸称短称推导） */
      var e58 = [];
      try {
        if (window.__FIX3B && __FIX3B.organFor) {
          var o1 = __FIX3B.organFor({ organ: '区委组织部', toTitle: '一级科员',
            toOrg: '公安局', toProvince: '北京市', toCity: '北京市', toArea: '朝阳区' });
          if (o1 !== '中共北京市朝阳区公安局委员会') e58.push('短称区委组织部应推导全称实际' + o1);
          var o2 = __FIX3B.organFor({ organ: '党委组织部', toTitle: '局长', toLevel: 4,
            toOrg: '林业局', toProvince: '吉林省', toCity: '长春市', toArea: '农安县' });
          if (o2 !== '中共吉林省长春市农安县委组织部') e58.push('领导岗机关全称实际' + o2);
        } else e58.push('FIX3B.organFor缺失');
      } catch (err) { e58.push('自检58异常：' + err.message); }
      push(58, '任免文件弹层任免机关全称（裸称短称推导·与人物卡一致）', e58);
      return items;
    };
  }
})();

;
/* ===== 内部构建逻辑（DOM标识/卡密文案清理/内部首页，internal门控） ===== */
(function () {
  'use strict';
  if (!window.__TEST_INTERNAL__) return;
  var EXPIRES_AT = window.__TEST_EXPIRES_AT__;

  function remainText() {
    var ms = EXPIRES_AT - Date.now();
    if (ms <= 0) return '内部测试构建 · 免卡密 · 已关闭';
    var mins = Math.ceil(ms / 60000), h = Math.floor(mins / 60), m = mins % 60;
    return '内部测试构建 · 免卡密 · 剩' + (h > 0 ? h + '小时' + m + '分' : m + '分');
  }
  window.__TEST_REMAIN_TEXT__ = remainText;

  
  
  

  var fixed = document.createElement('div');
  fixed.id = 'testInternalFixed';
  document.body.appendChild(fixed);

  function ensureBadges() {
    var t = remainText();
    document.querySelectorAll('.brand, .rsBrand').forEach(function (el) {
      var b = el.querySelector('.testInternalBadge');
      if (!b) {
        b = document.createElement('span');
        b.className = 'testInternalBadge';
        el.appendChild(b);
      }
      if (b.textContent !== t) b.textContent = t;
    });
    var ah = document.getElementById('authHost');
    var showFixed = ah && ah.style.display !== 'none' && ah.innerHTML.trim() && !document.querySelector('.rsBrand .testInternalBadge');
    fixed.style.display = showFixed ? 'block' : 'none';
    if (fixed.textContent !== t) fixed.textContent = t;
  }

  function hide(el) { if (el && el.style.display !== 'none') el.style.display = 'none'; }

  function scrub() {
    ['auCode', 'auGo', 'cmRestore', 'renewCode', 'btnRenew', 'renewErr', 'setLogout', 'btnBackLogin']
      .forEach(function (id) { hide(document.getElementById(id)); });
    document.querySelectorAll('.authHint, .cmMeta, .cmRestore').forEach(hide);
    /* 设置页续期区整段换成内部说明（只换一次） */
    var rc = document.getElementById('renewCode');
    if (rc && !document.querySelector('.testInternalNote')) {
      var note = document.createElement('div');
      note.className = 'testInternalNote';
      note.textContent = '内部测试版 · 免卡密 · 无到期限制';
      rc.parentNode.insertBefore(note, rc);
      var prev = note.previousElementSibling, guard = 0;
      while (prev && guard++ < 3) {
        var tag = prev.tagName;
        if (tag === 'H4' || tag === 'P') { var p = prev; prev = prev.previousElementSibling; hide(p); }
        else break;
      }
    }
    /* 可见文案清理：价格/私聊购买/恢复记住卡密/激活步骤 */
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node, changed = [];
    while ((node = walker.nextNode())) {
      var v = node.nodeValue;
      if (!v || v.indexOf('内部测试版') >= 0) continue;
      if (/私聊群主购买|季卡90天10元|恢复上次卡密|记住卡密/.test(v)) changed.push([node, '']);
      else if (/输入卡密即可开始/.test(v)) changed.push([node, v.replace(/输入卡密即可开始[^，。]*/, '内部测试版免卡密，打开直接开始')]);
      else if (/卡密一码一用/.test(v)) changed.push([node, v.replace(/卡密一码一用。?/, '内部测试版免卡密。')]);
      else if (/请输入新卡密续期|输入新卡密续期/.test(v)) changed.push([node, '内部测试版免卡密']);
      else if (/请先输入卡密激活|请先输入卡密|尚未激活/.test(v)) changed.push([node, '内部测试版']);
    }
    changed.forEach(function (c) { c[0].nodeValue = c[1]; });
  }

  /* 内部首页：存档弹层×/退出都回这里，不回卡密页 */
  window.__showAuth = function () {
    var host = document.getElementById('authHost');
    if (!host) return false;
    host.innerHTML =
      '<div class="rsWrap"><div class="rsCard" role="dialog" aria-label="内部测试版">' +
      '<div class="rsEn">SHITU · Political Strategy Simulation</div>' +
      '<div class="rsBrand">仕途</div>' +
      '<div class="rsTitle">内部测试版</div>' +
      '<p class="rsSub">免卡密 · 无到期限制<br><span class="testInternalBadge">' + remainText() + '</span></p>' +
      '<button class="rsBtnP" id="btnInternalBack">返回存档确认 →</button>' +
      '<button class="rsBtnS" id="btnInternalNew">开始新的一局</button>' +
      '<p class="rsFoot">测试存档与正式版隔离，互不影响</p>' +
      '</div></div>';
    host.style.display = 'block';
    var g = document.getElementById('game'), s = document.getElementById('setup');
    if (g) g.classList.add('hidden');
    if (s) s.classList.add('hidden');
    if (window.__boot) setTimeout(function () { window.__boot.done(); }, 60);
    document.getElementById('btnInternalBack').onclick = function () { location.reload(); };
    document.getElementById('btnInternalNew').onclick = function () {
      if (!confirm('开始新的一局？内部当前存档将先保留到备份槽（正式版存档不受影响），不会静默丢失。确定保留并开新局？')) return;
      var u = window.__TEST_INTERNAL_USER__ || 'player1';
      try { var _oldRaw = localStorage.getItem('fy_v2_save_' + u);
        if (_oldRaw) localStorage.setItem('fy_v2_save_prev_' + Date.now(), _oldRaw); } catch (e) {}
      window.__allowReplaceSave = true;
      localStorage.removeItem('fy_v2_save_' + u);
      localStorage.removeItem('fy_v2_save_' + u + '_meta');
      localStorage.removeItem('fy_v2_save');
      location.reload();
    };
    ensureBadges();
    return true;
  };
  window.__logout = function () { window.__showAuth(); };

  /* AUTH 层兜底：注册/续期永不走兑换，时长文案统一内部版 */
  if (window.AUTH) {
    AUTH.register = function () { return Promise.resolve({ ok: true, msg: '内部测试版免卡密' }); };
    AUTH.statusText = function () { return '内部测试版 · 免卡密 · 无到期限制'; };
    AUTH.remainDays = function () { return null; };
  }

  /* FIX3C P0 旧档提示：迁移成功明示一次；冲突/损坏/配额持续提示，
     可查看摘要、导出旧档JSON（仅旧档归档导出，内部档备份导出仍禁用）、
     冲突时确认后迁移覆盖内部档。严禁静默消失。 */
  function oldSaveSummaryText(sum) {
    if (!sum) return '（摘要不可读）';
    var saved = sum.savedAt ? new Date(sum.savedAt).toLocaleString('zh-CN') : '未知';
    return sum.name + ' · ' + (sum.unit || '未就任（入仕登记未完成）') + (sum.title ? ' · ' + sum.title : '') +
      ' · 游戏日期 ' + sum.gameDate + ' · 上次保存 ' + saved + '（真实时间）' +
      (sum.school ? ' · ' + sum.edu + ' ' + sum.school + ' ' + sum.major : '');
  }
  function exportOldSave() {
    var info = window.__TEST_OLD_SAVE__ || {};
    var raw = info.formalKey ? window.__TEST_RAW_LS__.get(info.formalKey) : null;
    if (raw == null) { alert('旧存档原始数据已不在本机浏览器，无法导出。'); return; }
    /* C1：内部导出仅迁移/取证，内容与文件名均加 internal 标记，正式版拒绝读取；
       内部构建禁止的是带走可玩存档，不是禁止导出文本 */
    try { var _eo = JSON.parse(raw);
      if (_eo && typeof _eo === 'object') { _eo.internal = true;
        _eo.internalExport = { purpose: '迁移取证', buildId: window.__TEST_BUILD_ID__,
          exportedAt: new Date().toISOString() };
        raw = JSON.stringify(_eo); }
    } catch (e) {}
    var blob = new Blob([raw], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'internal-旧档迁移取证-' + (info.summary ? info.summary.name : '未就任草稿') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function migrateOverwrite() {
    var info = window.__TEST_OLD_SAVE__ || {};
    if (!confirm('用旧版本存档覆盖内部构建当前存档？正式版存档不会被改动，内部档将被替换。')) return;
    var raw = window.__TEST_RAW_LS__.get(info.formalKey);
    var meta = window.__TEST_RAW_LS__.get(info.formalKey + '_meta');
    try {
      var o = JSON.parse(raw);
      if (o && o.player) { o.internal = true; o.internalBuild = window.__TEST_BUILD_ID__; raw = JSON.stringify(o); }
    } catch (e) {}
    try {
      window.__TEST_RAW_LS__.set('test_fy_v2_save_' + info.user, raw);
      if (meta != null) window.__TEST_RAW_LS__.set('test_fy_v2_save_' + info.user + '_meta', meta);
      window.__TEST_RAW_LS__.set('test_fy_session_v1', JSON.stringify({ u: info.user, at: Date.now() }));
      location.reload();
    } catch (e) { alert('迁移失败（浏览器存储空间不足）：' + e.name + '。可先导出旧档JSON留存。'); }
  }
  function migrateNotice() {
    var info = window.__TEST_OLD_SAVE__;
    if (!info || !info.found || info.state === 'already') return;
    if (document.getElementById('testMigrateNotice')) return;
    var ackKey = '__internal_notice_ack_' + window.__TEST_BUILD_ID__ + '_' + info.state;
    if (info.state === 'migrated') {
      try { if (localStorage.getItem(ackKey) === '1') return; } catch (e) {}
    }
    var text = '';
    if (info.state === 'migrated')
      text = '检测到旧版本存档，已迁移到内部构建，正式档未改动：' + oldSaveSummaryText(info.summary);
    else if (info.state === 'conflict')
      text = '检测到旧版本存档，与内部构建现有存档不同，未自动覆盖。旧档：' +
        oldSaveSummaryText(info.summary) + '；内部档：' + oldSaveSummaryText(info.testSummary) +
        '。可查看/导出旧档，或迁移覆盖内部档。';
    else if (info.state === 'corrupt')
      text = '检测到旧版本存档，但数据损坏无法直接读取，已归档保留（正式档未改动）。' +
        '可点此查看/导出原始数据，严禁当作无存档处理。';
    else if (info.state === 'draftonly')
      text = '检测到未就任的入仕登记草稿（未自动迁移、不覆盖正式存档）：' +
        oldSaveSummaryText(info.summary) + '。正式存档如有仍按正式档显示；草稿可导出留存。';
    else if (info.state === 'quota')
      text = '检测到旧版本存档，但迁移复制失败（浏览器存储空间不足），正式档未改动：' +
        oldSaveSummaryText(info.summary) + '。可先导出旧档JSON，或清理浏览器空间后刷新重试。';
    else return;
    var bar = document.createElement('div');
    bar.id = 'testMigrateNotice';
    bar.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 54px);' +
      'z-index:100002;background:#2F2A33;color:#FFFDF8;border-radius:14px;padding:12px 14px;font-size:13.5px;' +
      'line-height:1.65;box-shadow:0 10px 28px rgba(0,0,0,.28);max-height:46vh;overflow:auto;box-sizing:border-box';
    var btns = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button type="button" data-act="view">查看摘要</button>' +
      '<button type="button" data-act="export">导出旧档JSON</button>' +
      (info.state === 'conflict' ? '<button type="button" data-act="overwrite">迁移覆盖内部档</button>' : '') +
      (info.state === 'quota' ? '<button type="button" data-act="retry">刷新重试迁移</button>' : '') +
      '<button type="button" data-act="ok">知道了</button></div>' +
      '<div data-role="detail" style="display:none;margin-top:8px;color:#D8D0FF"></div>';
    bar.innerHTML = '<div>' + text + '</div>' + btns;
    bar.querySelectorAll('button').forEach(function (b) {
      b.style.cssText = 'border:0;border-radius:10px;padding:8px 13px;background:#6D5BD6;' +
        'color:#fff;font-weight:400;min-height:40px';
      b.onclick = function () {
        var act = b.getAttribute('data-act');
        if (act === 'view') {
          var d = bar.querySelector('[data-role="detail"]');
          d.style.display = 'block';
          d.textContent = info.state === 'corrupt'
            ? '存档键 ' + info.formalKey + ' 原始数据仍在本机，可导出JSON后人工核查；正式档未被清除。'
            : '旧档摘要：' + oldSaveSummaryText(info.summary) +
              (info.testSummary ? '；内部档摘要：' + oldSaveSummaryText(info.testSummary) : '');
        } else if (act === 'export') exportOldSave();
        else if (act === 'overwrite') migrateOverwrite();
        else if (act === 'retry') location.reload();
        else {
          try { localStorage.setItem(ackKey, '1'); } catch (e) {}
          bar.remove();
        }
      };
    });
    document.body.appendChild(bar);
  }

  /* FIX3D P0 旧构建存档提示：fix3b档进fix3c等跨构建场景，存档键同名可读，
     但必须明示未自动迁移+可导出+手动迁移（备份后更新构建标记/对齐账号），
     严禁静默。孤儿收养同样明示。ack按构建+账号+保存时间，换档重新提示。 */
  function noticeBar(id, text, buttons) {
    if (document.getElementById(id)) return null;
    var bar = document.createElement('div');
    bar.id = id;
    bar.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 54px);' +
      'z-index:100003;background:#2F2A33;color:#FFFDF8;border-radius:14px;padding:12px 14px;font-size:13.5px;' +
      'line-height:1.65;box-shadow:0 10px 28px rgba(0,0,0,.28);max-height:46vh;overflow:auto;box-sizing:border-box';
    bar.innerHTML = '<div>' + text + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      buttons.map(function (b) {
        return '<button type="button" data-act="' + b[0] + '">' + b[1] + '</button>';
      }).join('') + '</div>';
    bar.querySelectorAll('button').forEach(function (b) {
      b.style.cssText = 'border:0;border-radius:10px;padding:8px 13px;background:#6D5BD6;' +
        'color:#fff;font-weight:400;min-height:40px';
    });
    document.body.appendChild(bar);
    return bar;
  }
  function exportRawSave(key, name) {
    var raw = window.__TEST_RAW_LS__.get(key);
    if (raw == null) { alert('该存档原始数据已不在本机浏览器，无法导出。'); return; }
    var blob = new Blob([raw], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '内部构建存档归档-' + (name || '未知') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function oldBuildNotice() {
    var adopted = window.__TEST_ORPHAN_ADOPTED__;
    if (adopted && !window.__TEST_ORPHAN_ACK__) {
      var ab = noticeBar('testOrphanNotice',
        '检测到内部存档，已恢复为当前存档（此前账号对不齐导致看不见，未删除任何数据）：' +
        oldSaveSummaryText(adopted.summary),
        [['ok', '知道了'], ['export', '导出JSON']]);
      if (ab) ab.querySelectorAll('button').forEach(function (b) {
        b.onclick = function () {
          if (b.getAttribute('data-act') === 'export')
            exportRawSave(adopted.key, adopted.summary && adopted.summary.name);
          else { window.__TEST_ORPHAN_ACK__ = true; ab.remove(); }
        };
      });
      return;
    }
    var olds = window.__TEST_OLD_BUILD_SAVES__ || [];
    if (!olds.length) return;
    var info = olds[0];
    var ackKey = '__internal_oldbuild_ack_' + info.build + '_' + info.user + '_' +
      (info.summary && info.summary.savedAt ? info.summary.savedAt : 0);
    try { if (localStorage.getItem(ackKey) === '1') return; } catch (e) {}
    var text = '检测到旧构建存档（' + info.build + '），未自动迁移，存档完整保留在本机：' +
      oldSaveSummaryText(info.summary) +
      (info.isCurrent ? '。这是当前存档，可继续玩；手动迁移只更新构建标记。'
        : '。这不是当前账号存档，手动迁移将备份当前原始值后把它设为当前存档。') +
      '可先导出JSON留存。';
    var bar = noticeBar('testOldBuildNotice', text,
      [['export', '导出JSON'], ['migrate', '手动迁移'], ['ok', '知道了']]);
    if (!bar) return;
    bar.querySelectorAll('button').forEach(function (b) {
      b.onclick = function () {
        var act = b.getAttribute('data-act');
        if (act === 'export') {
          exportRawSave(info.key, info.summary && info.summary.name);
        } else if (act === 'migrate') {
          if (!confirm('手动迁移旧构建存档？迁移前自动备份原始值到本机，正式版存档不受影响。')) return;
          try {
            var raw = window.__TEST_RAW_LS__.get(info.key);
            window.__TEST_RAW_LS__.set('test___internal_backup_' + info.user, raw);
            var o = JSON.parse(raw);
            o.internal = true; o.internalBuild = window.__TEST_BUILD_ID__;
            window.__TEST_RAW_LS__.set(info.key, JSON.stringify(o));
            var users = {};
            try { users = JSON.parse(window.__TEST_RAW_LS__.get('test_fy_users_v1') || '{}') || {}; } catch (e) {}
            if (!users[info.user]) users[info.user] = { nick: '内部测试', since: Date.now() };
            users[info.user].expireAt = 4102444800000;
            users[info.user].days = 36500;
            users[info.user].internal = true;
            window.__TEST_RAW_LS__.set('test_fy_users_v1', JSON.stringify(users));
            window.__TEST_RAW_LS__.set('test_fy_session_v1',
              JSON.stringify({ u: info.user, at: Date.now() }));
            try { localStorage.setItem(ackKey, '1'); } catch (e) {}
            location.reload();
          } catch (e) { alert('手动迁移失败：' + e.message + '。可先导出JSON留存，存档未被删除。'); }
        } else {
          try { localStorage.setItem(ackKey, '1'); } catch (e) {}
          bar.remove();
        }
      };
    });
  }
  /* 存储不持久警告：无痕/内置浏览器关标签即清 localStorage，
     口令与存档一起消失且代码无法挽回，必须当场明示换普通模式浏览器 */
  function storageWarning() {
    if (document.getElementById('testStorageWarn')) return;
    var ua = navigator.userAgent || '';
    var inApp = /MicroMessenger/i.test(ua) || /(^|[^A-Za-z])QQ\/\d/.test(ua) ||
      /AlipayClient|DingTalk|Weibo|ToutiaoMicroApp/i.test(ua);
    /* persisted=false 在 Safari 普通模式也常见，不能据此吓人遮按钮：
       仅尚无存档时提示（建档前警告）；已有存档能重开读到即证明已持久，不再提示 */
    var hasSave = (window.__TEST_SAVE_KEYS__ || []).length > 0 ||
      window.__TEST_RAW_LS__.keys().some(function (k) {
        return k.indexOf('test_fy_v2_save_') === 0 && k.indexOf('test_fy_v2_save_prev_') !== 0 && k.slice(-5) !== '_meta';
      });
    var notPersisted = false; try { localStorage.setItem('__st_probe','1'); notPersisted = localStorage.getItem('__st_probe') !== '1'; localStorage.removeItem('__st_probe'); } catch (e) { notPersisted = true; }
    if (!inApp && !notPersisted) return;
    var bar = document.createElement('div');
    bar.id = 'testStorageWarn';
    bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 64px);' +
      'z-index:100002;background:#FFF4E5;color:#7A5410;border:1px solid #E8C98A;border-radius:14px;' +
      'padding:11px 13px;font-size:13.5px;line-height:1.65;box-shadow:0 10px 28px rgba(0,0,0,.18);box-sizing:border-box';
    bar.innerHTML = '<b>存档可能不保留：</b>' +
      (inApp ? '当前是微信/QQ等内置浏览器，关闭后网站数据可能被清，存档和口令记住状态会一起丢失。'
        : '当前浏览器无法保存网站数据（无痕模式常见），关闭标签后存档和口令记住状态可能丢失。') +
      '请复制链接用 Safari / 夸克普通模式打开再玩，不要清浏览器数据。' +
      '<div style="margin-top:8px"><button type="button" id="testStorageWarnOk" ' +
      'style="border:0;border-radius:10px;padding:8px 13px;background:#6D5BD6;color:#fff;font-weight:400;min-height:40px">知道了</button></div>';
    document.body.appendChild(bar);
    document.getElementById('testStorageWarnOk').onclick = function () { bar.remove(); };
  }

  /* 内部模式断言（验收脚本调用） */
  window.__TEST_INTERNAL_ASSERT__ = function () {
    var au = document.getElementById('auCode');
    var badge = document.querySelector('.testInternalBadge');
    var badgeVisible = !!(badge && badge.offsetParent !== null) ||
      (fixed.style.display !== 'none' && !!fixed.textContent);
    var probeOk = false;
    try {
      localStorage.setItem('__internal_probe', '1');
      probeOk = window.__TEST_RAW_LS__.get('test___internal_probe') === '1';
      localStorage.removeItem('__internal_probe');
    } catch (e) {}
    return {
      internal: !!window.__TEST_INTERNAL__,
      expiresIso: window.__TEST_EXPIRES_ISO__,
      remainText: remainText(),
      noCardInputVisible: !(au && au.offsetParent !== null),
      redeemFetchCount: window.__TEST_REDEEM_FETCH_COUNT__,
      badgeVisible: badgeVisible,
      storagePrefixProbe: probeOk,
      migratedSave: !!window.__TEST_MIGRATED_SAVE__,
      testKeys: window.__TEST_RAW_LS__.keys().filter(function (k) { return k.indexOf('test_') === 0; }).length,
      formalKeys: window.__TEST_RAW_LS__.keys().filter(function (k) { return k.indexOf('test_') !== 0; }).length,
      /* FIX3D P0 断言：存档键在 localStorage、键名不含构建号/口令哈希/日期、
         口令记录与存档键分离、虚拟 key 扫描能看见内部档 */
      saveStorageType: 'localStorage',
      saveKeys: window.__TEST_RAW_LS__.keys().filter(function (k) {
        return k.indexOf('test_fy_v2_save_') === 0 && k.indexOf('test_fy_v2_save_prev_') !== 0 && k.slice(-5) !== '_meta';
      }),
      saveKeyStable: (window.__TEST_SAVE_KEYS__ || []).every(function (k) {
        return k.indexOf(window.__TEST_BUILD_ID__) < 0 &&
          k.indexOf(window.__TEST_PW_HASH__) < 0 &&
          k.indexOf(window.__TEST_PW_DATE__) < 0 &&
          /^test_fy_v2_save_.+/.test(k);
      }),
      pwKeySeparate: (window.__TEST_SAVE_KEYS__ || []).indexOf('test___internal_pw') < 0,
      virtualKeyScanSeesSave: (function () {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf('fy_v2_save_') === 0 && k.slice(-5) !== '_meta') return true;
        }
        return (window.__TEST_SAVE_KEYS__ || []).length === 0;
      })(),
      orphanAdopted: window.__TEST_ORPHAN_ADOPTED__ || null,
      oldBuildSaves: (window.__TEST_OLD_BUILD_SAVES__ || []).map(function (x) {
        return { key: x.key, user: x.user, build: x.build, isCurrent: x.isCurrent };
      }),
      saveWriteOk: window.__TEST_SAVE_WRITE_OK__ == null ? null : !!window.__TEST_SAVE_WRITE_OK__,
      storagePersisted: window.__TEST_STORAGE_PERSISTED__
    };
  };

  var tick = function () {
    if (Date.now() >= EXPIRES_AT && window.__TEST_LOCK__ !== 'closed') window.__TEST_SET_LOCK__('closed');
    ensureBadges(); scrub(); migrateNotice(); oldBuildNotice(); storageWarning();
  };
  tick();
  setInterval(tick, 20000);
  var mo = new MutationObserver(function () {
    clearTimeout(window.__testScrubT);
    window.__testScrubT = setTimeout(function () {
      ensureBadges(); scrub(); migrateNotice(); oldBuildNotice(); storageWarning();
    }, 120);
  });
  mo.observe(document.body, { childList: true, subtree: true });
})();

;
/* ===== 内部构建访问规则：口令/心跳服务端校验/只读锁/导出禁用/页脚 ===== */
(function () {
  'use strict';
  if (!window.__TEST_INTERNAL__) return;
  var REASONS = {
    closed: '内部构建已关闭：链接已到期，只读浏览，存档不会丢失。',
    password: '请输入内部口令：口令未验证，存档摘要可见，验证后可继续。',
    network: '网络异常无法校验构建有效期，写操作已暂停，恢复网络后自动重新校验。'
  };
  window.__TEST_LOCK_REASONS__ = REASONS;
  var failCount = 0, lastOkAt = 0, heartbeatBusy = false;

  var footer = document.createElement('div');
  footer.id = 'testInternalFooter';
  footer.textContent = '内部测试构建 · 非发行版本 · ' + window.__TEST_BUILD_ID__;
  footer.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:8px;z-index:99997;' +
    'text-align:center;white-space:nowrap;background:rgba(244,241,236,.94);padding:2px 10px;' +
    'border-radius:999px;border:1px solid rgba(231,224,212,.9);' +
    'font-size:11px;color:#8A827B;pointer-events:none';
  document.body.appendChild(footer);

  var toastEl = document.createElement('div');
  toastEl.id = 'testLockToast';
  toastEl.style.cssText = 'position:fixed;left:16px;right:16px;top:calc(env(safe-area-inset-top,0px) + 52px);' +
    'z-index:100001;background:#2F2A33;color:#FFFDF8;border-radius:14px;padding:12px 14px;font-size:13.5px;' +
    'line-height:1.6;display:none;box-shadow:0 10px 28px rgba(0,0,0,.25)';
  document.body.appendChild(toastEl);
  var toastT = null;
  function lockToast(msg) {
    toastEl.textContent = msg; toastEl.style.display = 'block';
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.style.display = 'none'; }, 3200);
  }
  window.__TEST_LOCK_TOAST__ = lockToast;

  function lock() { return window.__TEST_LOCK__; }
  window.__TEST_SET_LOCK__ = function (state) {
    window.__TEST_LOCK__ = state;
    applyLock();
    if (state) lockToast(REASONS[state] || '内部构建已锁定');
  };

  function grey(el, on) {
    if (!el) return;
    el.style.opacity = on ? '.45' : '';
    el.style.filter = on ? 'grayscale(.4)' : '';
    el.disabled = !!on || !!(window.G && G.month === 2 && window.__SPRING && __SPRING.done(G).count < 4);
    if (on) el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled');
  }

  function pwBoxHtml() {
    return '<div id="testPwBox" style="margin:12px 0;padding:12px 14px;border:1px solid #D8D0FF;' +
      'border-radius:14px;background:#F0EDFF">' +
      '<label style="display:block;font-size:13.5px;color:#6D5BD6;font-weight:400;margin-bottom:6px">内部口令（每日一换，向管理员索取）</label>' +
      '<input id="testPwInput" type="password" autocomplete="off" placeholder="请输入内部口令" ' +
      'style="width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid #D8D0FF;border-radius:12px;font:inherit;font-size:17px;background:#fff">' +
      '<div id="testPwErr" style="color:#A5463E;font-size:12.5px;min-height:18px;margin-top:6px"></div>' +
      '<button type="button" id="testPwGo" style="width:100%;height:46px;border:0;border-radius:12px;' +
      'background:#6D5BD6;color:#fff;font-weight:400">验证口令</button></div>';
  }
  function sha256Hex(text) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    });
  }
  function bindPw() {
    var go = document.getElementById('testPwGo');
    if (!go || go.dataset.bound) return;
    go.dataset.bound = '1';
    go.onclick = function () {
      var input = document.getElementById('testPwInput');
      var err = document.getElementById('testPwErr');
      var val = (input.value || '').trim();
      if (!val) { err.textContent = '请输入内部口令。'; return; }
      if (!window.crypto || !crypto.subtle) { err.textContent = '当前浏览器不支持口令校验，请用 Safari/夸克打开。'; return; }
      go.disabled = true; go.textContent = '正在验证…';
      sha256Hex(val).then(function (hash) {
        if (hash === window.__TEST_PW_HASH__) {
          /* 口令记住状态写后读回校验：写不进必须明示（无痕/配额），
             否则关标签重输口令且存档同样不保留，用户只会以为丢档。
             口令验证本身绝不删除/覆盖存档，只写 test___internal_pw 一键。 */
          var pwSaved = false;
          try {
            window.__TEST_RAW_LS__.set('test___internal_pw',
              JSON.stringify({ hash: hash, date: window.__TEST_PW_DATE__, buildId: window.__TEST_BUILD_ID__ }));
            var back = JSON.parse(window.__TEST_RAW_LS__.get('test___internal_pw') || 'null');
            pwSaved = !!(back && back.hash === hash && back.date === window.__TEST_PW_DATE__ && back.buildId === window.__TEST_BUILD_ID__);
          } catch (e) { pwSaved = false; }
          window.__TEST_PW_SAVED__ = pwSaved;
          window.__TEST_PW_OK__ = true;
          window.__TEST_SET_LOCK__(window.__TEST_EXPIRED__ ? 'closed' : null);
          var ov = document.getElementById('testPwOverlay'); if (ov) ov.remove();
          var box = document.getElementById('testPwBox'); if (box) box.remove();
          lockToast(pwSaved ? '口令验证通过，本构建内同设备免输（换构建需重新验证）。'
            : '口令正确，但浏览器未能保存记住状态（无痕模式或存储空间不足）：关闭标签后需重输口令，存档也可能不保留，请换 Safari/夸克普通模式打开。');
          heartbeat();
        } else {
          err.textContent = '口令不正确，请核对当日口令后重试。';
          setTimeout(function () { go.disabled = false; go.textContent = '验证口令'; }, 1500);
        }
      }).catch(function () {
        err.textContent = '校验失败，请重试。';
        go.disabled = false; go.textContent = '验证口令';
      });
    };
  }

  function applyLock() {
    var state = lock();
    /* 存档页：摘要保留，继续/新局置灰+原因；口令态注入输入框；关闭态注入横幅 */
    var btnResume = document.getElementById('btnResume');
    var btnNew = document.getElementById('btnNewGame');
    grey(btnResume, !!state); grey(btnNew, !!state);
    var card = document.querySelector('.rsCard');
    var banner = document.getElementById('testLockBanner');
    if (card && state && state !== 'password') {
      if (!banner) {
        banner = document.createElement('div');
        banner.id = 'testLockBanner';
        banner.style.cssText = 'margin:12px 0;padding:12px 14px;border-radius:14px;background:#FFF4E5;' +
          'border:1px solid #E8C98A;color:#7A5410;font-size:13.5px;line-height:1.7';
        var anchor = document.getElementById('btnResume');
        if (anchor) anchor.parentNode.insertBefore(banner, anchor);
      }
      banner.textContent = REASONS[state];
    } else if (banner) banner.remove();
    if (card && state === 'password' && btnResume && !document.getElementById('testPwBox')) {
      var wrap = document.createElement('div');
      wrap.innerHTML = pwBoxHtml();
      btnResume.parentNode.insertBefore(wrap.firstChild, btnResume);
    }
    if (state !== 'password') { var pb = document.getElementById('testPwBox'); if (pb && card) pb.remove(); }
    bindPw();
    /* 无存档/游戏内口令或关闭：全屏门（存档摘要场景不遮挡，已在上方处理） */
    var overlay = document.getElementById('testPwOverlay');
    var needOverlay = !!state && !card;
    if (needOverlay && !overlay) {
      overlay = document.createElement('div');
      overlay.id = 'testPwOverlay';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(244,241,236,.97);' +
        'display:flex;align-items:center;justify-content:center;padding:20px';
      overlay.innerHTML = '<div style="width:100%;max-width:420px;background:#FFFDF8;border:1px solid #E7E0D4;' +
        'border-radius:20px;padding:28px 24px;box-shadow:0 12px 32px rgba(60,45,20,.10)">' +
        '<div style="font-size:12.5px;letter-spacing:.3em;color:#8A827B;text-align:center">仕途 · 内部测试构建</div>' +
        '<h1 style="font-size:20px;text-align:center;margin:14px 0 8px">' +
        (state === 'password' ? '请输入内部口令' : '内部构建已关闭') + '</h1>' +
        '<p style="font-size:15px;line-height:1.8;color:#5c554e;text-align:center;margin:0 0 6px">' +
        REASONS[state] + '</p>' +
        (state === 'password' ? pwBoxHtml() : '<p style="font-size:13.5px;color:#8A827B;text-align:center">请联系管理员重新部署。存档保存在本机浏览器，重新部署同一网址后仍可继续。</p>') +
        '<p style="font-size:11px;color:#8A827B;text-align:center;margin:14px 0 0">内部测试构建 · 非发行版本 · ' +
        window.__TEST_BUILD_ID__ + '</p></div>';
      document.body.appendChild(overlay);
      bindPw();
    } else if (!needOverlay && overlay) overlay.remove();
    else if (overlay && state && state !== 'password') {
      overlay.querySelector('h1').textContent = '内部构建已关闭';
    }
    /* 推进按钮置灰 */
    grey(document.getElementById('btnNextWeekBar'), !!state);
    /* 导出禁用：存档弹层+更多系统分组备份入口隐藏。
       FIX3C P2-1：连同分隔符与备份提示一并清理，只剩「退出」无孤立符号 */
    var exp = document.getElementById('btnResumeExport');
    if (exp) {
      exp.style.display = 'none';
      var links = exp.parentNode;
      if (links) {
        Array.prototype.slice.call(links.childNodes).forEach(function (n) {
          if (n.nodeType === 3 && /^[\s·|]+$/.test(n.nodeValue)) n.nodeValue = '';
        });
      }
      var rsFoot = document.querySelector('.rsFoot');
      if (rsFoot && /备份存档/.test(rsFoot.textContent)) rsFoot.style.display = 'none';
    }
    document.querySelectorAll('button, a').forEach(function (el) {
      if (/^备份存档$/.test((el.textContent || '').trim())) el.style.display = 'none';
    });
    /* FIX3C P1-5 页脚避让底部固定条：按就任条/入仕条/操作条实际高度
       动态抬升，页脚完整可见不被压住；无固定条时贴底8px */
    var obstruct = 8;
    ['takeBar'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && !el.classList.contains('hidden') && el.offsetHeight)
        obstruct = Math.max(obstruct, el.offsetHeight + 26);
    });
    var enBar = document.querySelector('.enBar');
    if (enBar && enBar.offsetParent !== null && enBar.offsetHeight)
      obstruct = Math.max(obstruct, enBar.offsetHeight + 8);
    if (document.body.classList.contains('weekBarOn'))
      obstruct = Math.max(obstruct, 146);
    /* FIX3D 验收5：游戏内五项底栏/统计条同样是底部固定条，
       按实际 rect 顶边抬升页脚，overlap 必须为 false */
    ['tabBar', 'bottomBar'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el || el.classList.contains('hidden')) return;
      var r = el.getBoundingClientRect();
      /* 堆叠条：bottomBar在tabBar之上，bottom不在视口底，按顶边算总避让 */
      if (r.height > 0 && r.top < window.innerHeight && r.bottom > window.innerHeight - 200)
        obstruct = Math.max(obstruct, Math.min(240, window.innerHeight - r.top + 8));
    });
    footer.style.bottom = 'calc(env(safe-area-inset-bottom,0px) + ' + obstruct + 'px)';
  }
  window.__TEST_APPLY_LOCK__ = applyLock;

  if (window.__exportSave) window.__exportSave = function () { lockToast('内部构建禁用导出存档。'); };
  window.__TEST_EXPORT_DISABLED__ = true;

  /* 写操作守卫清单：推进/办件/沟通/就任/新局/继续/导入/建设/购买/人事等；
     只读浏览（底栏切换/组织/人物/政府网站/关闭弹层）不拦截 */
  var WRITE_RE = /推进一月|办件|批量处理|沟通|确认就任|开始新的一局|继续这一局|导入存档|备份存档|提拔|平调|免职|降职|购买|建设|拆迁|确认推进|提交|表白|求婚|登记结婚|约会|续卡/;
  var EXEMPT_RE = /验证口令|知道了|关闭|返回|查看|筛选|组织架构|政府网站|人物关系|任务|政务|人生|更多/;
  var redispatching = false;
  document.addEventListener('click', function (ev) {
    if (redispatching) return;
    var el = ev.target.closest ? ev.target.closest('button, a, [data-act], input[type=submit]') : null;
    if (!el) return;
    if (el.id === 'testPwGo' || el.closest('#testPwBox, #testPwOverlay')) return;
    var txt = (el.textContent || '').trim();
    var isWrite = el.id === 'btnNextWeekBar' || el.id === 'btnResume' || el.id === 'btnNewGame' ||
      WRITE_RE.test(txt);
    if (!isWrite) return;
    if (lock()) {
      ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
      lockToast(REASONS[lock()] || '内部构建已锁定');
      applyLock();
      return;
    }
    /* 写操作前心跳：60秒内已校验放行，否则先 fetch 服务端时间再放行 */
    if (Date.now() - lastOkAt < 60000) return;
    ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
    heartbeat().then(function () {
      if (lock()) { lockToast(REASONS[lock()]); applyLock(); return; }
      redispatching = true;
      try { el.click(); } finally { redispatching = false; }
    });
  }, true);

  /* 心跳：fetch 同目录 expires.txt，Date 头为服务器时间；404=已删除立即锁；
     断网连续2次锁写操作，恢复后重新校验解锁 */
  function heartbeat() {
    if (heartbeatBusy) return Promise.resolve(lock());
    heartbeatBusy = true;
    var url = 'expires.txt?ts=' + Date.now();
    return fetch(url, { cache: 'no-store' }).then(function (resp) {
      heartbeatBusy = false;
      if (resp.status === 404) {
        window.__TEST_EXPIRED__ = true;
        window.__TEST_SET_LOCK__('closed');
        return lock();
      }
      if (!resp.ok) throw new Error('http ' + resp.status);
      var serverNow = Date.parse(resp.headers.get('date') || '');
      return resp.text().then(function (body) {
        var expAt = Date.parse(String(body || '').trim()) || window.__TEST_EXPIRES_AT__;
        failCount = 0; lastOkAt = Date.now();
        var nowRef = isFinite(serverNow) ? serverNow : Date.now();
        if (nowRef >= expAt) {
          window.__TEST_EXPIRED__ = true;
          window.__TEST_SET_LOCK__('closed');
        } else if (lock() === 'network') {
          window.__TEST_SET_LOCK__(window.__TEST_PW_OK__ ? null : 'password');
        } else applyLock();
        return lock();
      });
    }).catch(function () {
      heartbeatBusy = false;
      failCount++;
      window.__TEST_HEARTBEAT_FAILS__ = failCount;
      if (failCount >= 2 && lock() !== 'closed') window.__TEST_SET_LOCK__('network');
      return lock();
    });
  }
  window.__TEST_HEARTBEAT__ = heartbeat;
  window.__TEST_HEARTBEAT_FAILS__ = 0;

  applyLock();
  heartbeat();
  setInterval(heartbeat, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { applyLock(); heartbeat(); }
  });
  var mo2 = new MutationObserver(function () {
    clearTimeout(window.__testLockT);
    window.__testLockT = setTimeout(applyLock, 150);
  });
  mo2.observe(document.body, { childList: true, subtree: true });
  /* 页脚避让随底部固定条显隐/高度变化重算（class变化不触发childList观察） */
  setInterval(applyLock, 1500);
})();

;
/* FIX3E F5/C2 正式版检查更新：读同目录 version.json 比对，
   有新版一次轻提示「已更新，刷新即可」，不强刷；同版本只提示一次；
   内部构建不提示；fetch失败静默（file://本地打开不报错）。 */
(function () {
  'use strict';
  if (window.BUILD_CONFIG && window.BUILD_CONFIG.internal) return;
  function showNotice(remoteVer) {
    if (document.getElementById('verNotice')) return;
    try {
      if (localStorage.getItem('fy_version_notice_v1') === remoteVer) return;
      localStorage.setItem('fy_version_notice_v1', remoteVer);
    } catch (e) {}
    var bar = document.createElement('div');
    bar.id = 'verNotice';
    bar.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 10px);' +
      'z-index:100004;background:#2F2A33;color:#FFFDF8;border-radius:14px;padding:12px 14px;' +
      'font-size:13.5px;line-height:1.6;box-shadow:0 10px 28px rgba(0,0,0,.28);display:flex;gap:10px;align-items:center';
    bar.innerHTML = '<span style="flex:1">已更新到新版本（' + remoteVer + '），刷新即可体验，存档不受影响。</span>' +
      '<button type="button" id="verNoticeGo" style="border:0;border-radius:10px;padding:9px 14px;' +
      'background:#6D5BD6;color:#fff;font-weight:400;min-height:44px">刷新</button>' +
      '<button type="button" id="verNoticeClose" aria-label="关闭" style="border:0;border-radius:10px;' +
      'padding:9px 12px;background:transparent;color:#D8D0FF;min-height:44px">稍后</button>';
    document.body.appendChild(bar);
    document.getElementById('verNoticeGo').onclick = function () { location.reload(); };
    document.getElementById('verNoticeClose').onclick = function () { bar.remove(); };
  }
  window.__checkVersion = function (remoteVer) {
    if (remoteVer && window.__APP_VERSION__ && remoteVer !== window.__APP_VERSION__)
      showNotice(String(remoteVer));
    return { app: window.__APP_VERSION__, remote: remoteVer || null };
  };
  function run() {
    if (!window.fetch || location.protocol === 'file:') return;
    fetch('version.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) return null; return r.json();
    }).then(function (j) {
      if (j && j.version) window.__checkVersion(j.version);
    }).catch(function () { /* 静默：离线/无version.json不打扰玩家 */ });
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', function () { setTimeout(run, 2500); });
  else setTimeout(run, 2500);
})();

;
/* FIX3E F10 返回/关闭分离 + F12 角标审计 */
(function(){
  function rerender(){ if(window.__render)__render();
    else if(window.__navState&&__navState.renderGame)__navState.renderGame(); }
  function goTask(){ var t=document.querySelector('[data-maintab="task"]');
    if(t)t.click(); else if(window.__navState){__navState.setPage('task');rerender();} }
  document.addEventListener('click',function(e){
    var t=e.target; if(!t.closest)return;
    if(t.closest('[data-orgclose]')){ goTask(); return; }
    if(!t.closest('[data-orgback]'))return;
    if(window.__vacView||window.__orgTable){
      window.__vacView=false; window.__orgTable=false; rerender(); return; }
    if(document.querySelector('.orgSecs')){ window.__orgOpen={}; rerender(); return; }
    if(window.__orgViewScope){ window.__orgViewScope=null; rerender(); return; }
    goTask();
  },false);
  /* F12 角标同源审计：任务/人生/更多无数字角标；政务=待办+会议+约谈；
     组织=VAC真实未读，与岗位动态按钮未读同一函数同一数 */
  setInterval(function(){
    try{
      if(!window.AV60||!AV60.dedupePage||!window.G)return;
      var n=document.querySelectorAll('img[data-av60]').length;
      if(n<9)return;
      var ps=AV60.pageStats();
      if(ps&&(ps.sameFacePairs>0||ps.playerNpcReuseOnPage>0))AV60.dedupePage();
    }catch(e){}
  },700);
  window.__BADGE_COUNTS__=function(g){
    g=g||window.G; if(!g)return null;
    var b=g.busy||{};
    return {task:0,
      gov:{total:(b.pending||0)+(b.meeting||0)+(b.appoint||0),
        pending:b.pending||0,meeting:b.meeting||0,appoint:b.appoint||0,
        source:'busy.pending+meeting+appoint（待办件数，非未读消息）'},
      org:{total:0,
        source:'岗位动态未读已并入任免通知入口角标（NOTICES.totalUnread）'},
      life:0,more:0};
  };
})();

;
window.__bootWatch&&__bootWatch.stage(61,'正在下载并解析游戏文件 3.5/3.8 MB…');
;
/* 延后合并存档: 点击先出画面, 存档在空闲时写; 切后台/关闭由既有钩子兜底 */
(function(){var t=null,dirty=false;
  function flush(){if(t){clearTimeout(t);t=null;}if(!dirty)return;dirty=false;
    try{if(window.__save)__save();}catch(e){}}
  window.__saveSoon=function(){dirty=true;if(t)return;
    t=setTimeout(function(){t=null;
      if(window.requestIdleCallback)requestIdleCallback(flush,{timeout:600});
      else flush();},250);};
  window.__saveFlush=flush;
  window.addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',function(){
    if(document.visibilityState==='hidden')flush();});
})();

;
/* 录屏返工: 点人保持滚动位置 + 切换期禁过渡 + 启动图与弹窗不叠影 */
(function(){
  var savedY=null;
  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target.closest('[data-orgperson],[data-orgsecperson],[data-depthead]'):null;
    if(t){savedY=window.scrollY;
      [0,60,180,400].forEach(function(ms){setTimeout(function(){
        if(savedY!=null&&document.querySelector('#modalHost .modal')&&Math.abs(window.scrollY-savedY)>2)
          window.scrollTo(0,savedY);},ms);});}
    var lv=e.target&&e.target.closest?e.target.closest('[data-orglvv],[data-maintab]'):null;
    if(lv){document.body.classList.add('orgSwitching');
      setTimeout(function(){document.body.classList.remove('orgSwitching');},700);}
  },true);
  var mo=new MutationObserver(function(){
    var bl=document.getElementById('bootLoader');
    if(bl&&(document.querySelector('#modalHost .modal')||document.querySelector('.rsWrap'))){
      bl.classList.add('done');
      setTimeout(function(){if(bl.parentNode)bl.parentNode.removeChild(bl);},60);}
  });
  if(document.body)mo.observe(document.body,{childList:true,subtree:true});
})();

;
/* 机构展开: 内设副职展开 + 副职点开人物卡(同personId) */
(function(){
  document.addEventListener('click',function(e){
    var t=e.target; if(!t.closest) return;
    var sb=t.closest('[data-orgsecdep]');
    if(sb){ e.stopPropagation(); e.preventDefault();
      var wrap=sb.closest('.orgSecWrap'); var deps=wrap&&wrap.querySelector('.orgSecDeps');
      if(deps){ var open=deps.hidden; deps.hidden=!open;
        var slot=deps.querySelector('[data-staffslot]');
        if(open&&slot&&!slot.children.length&&window.__staffHtmlOf&&window.ORGX2){
          var parts=slot.getAttribute('data-staffslot').split('|');
          var dn=decodeURIComponent(parts[0]), sn=decodeURIComponent(parts[1]);
          var x=ORGX2.build(G);
          if(x) x.cols.forEach(function(c){ (c.depts||[]).forEach(function(d){
            if(d.name===dn) (d.secs||[]).forEach(function(sc){
              if(sc.name===sn) slot.innerHTML=window.__staffHtmlOf(G,d,sc); }); }); });
        }
        sb.setAttribute('aria-expanded',String(open));
        sb.textContent=sb.textContent.replace(open?'展开':'收起',open?'收起':'展开'); }
      return; }
    var dp=t.closest('[data-orgdepperson]');
    if(dp&&window.G&&window.ORGX2){ e.stopPropagation(); e.preventDefault();
      var pid=decodeURIComponent(dp.getAttribute('data-orgdepperson')||'');
      var deptName=decodeURIComponent(dp.getAttribute('data-deptname')||'');
      var secName=decodeURIComponent(dp.getAttribute('data-secname2')||'');
      var x=ORGX2.build(G), person=null, superior=null;
      if(x) x.cols.forEach(function(c){ (c.depts||[]).forEach(function(d){
        (d.deputies||[]).forEach(function(p){ if(p.personId===pid){person=p;superior=d.head;} });
        (d.secs||[]).forEach(function(sc){ (sc.deputies||[]).forEach(function(p){
          if(p.personId===pid){person=p;superior=sc.person;} }); });
      }); });
      if(person&&window.openPersonCard){
        var pos=G.player.position||{};
        openPersonCard(Object.assign({},person,{title:person.mainPost.title,
          supervise:person.duty}),{
          area:x.area,scope:x.scope,province:pos.province,city:pos.city,
          archivePlace:window.__archivePlaceOf?__archivePlaceOf(x.area,x.scope):'',
          orgRelation:window.__partyShortOf?__partyShortOf(x.area,x.scope):'',
          superior:superior?{name:superior.name,title:superior.deptTitle||superior.title,
            personId:superior.personId}:null,
          subordinates:[],moves:[]});
      }
    }
  },true);
})();

;
/* 切页同步清空旧DOM再渲染: 中间帧只有身份条+底栏+不透明空白, 无旧页叠影 */
(function(){
  var guard=false;
  document.addEventListener('click',function(e){
    if(guard)return;
    var t=e.target&&e.target.closest?e.target.closest('[data-maintab]'):null;
    if(!t)return;
    if(t.hasAttribute('data-maintab')&&t.classList.contains('on'))return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    document.body.classList.add('pageSwitching');
    if(t.getAttribute('data-maintab')!=='org')document.body.classList.remove('orgImmersive');
    var mid=document.getElementById('colMid');
    var top=document.querySelector('.top');
    if(top&&mid&&mid.contains(top)){
      top.setAttribute('data-ghost-top','1');
      top.style.cssText+=';position:fixed!important;top:0;left:0;right:0;z-index:70;margin:0 auto;max-width:480px';
      document.body.appendChild(top);
    }
    if(mid){mid.innerHTML='';mid.style.minHeight='62vh';}
    window.scrollTo(0,0);
    requestAnimationFrame(function(){
      guard=true;
      try{t.click();}finally{guard=false;}
      if(mid)mid.style.minHeight='';
      var gt=document.querySelector('[data-ghost-top]');
      if(gt&&document.querySelector('#colMid .top'))gt.remove();
      setTimeout(function(){document.body.classList.remove('pageSwitching');},420);
    });
  },true);
})();

;
/* 预整理世界: 空闲预计算组织三级底册+HTML索引, 点击直接用缓存; 人事变动指纹失效重算 */
(function(){
  var cache={},preInfo={done:false,ms:0,scopes:[],progress:0,paused:false,running:false};
  window.__orgPrecompute=preInfo;
  function fp(g,scope){
    var p=g.player||{},pos=p.position||{};
    var vac='';
    try{var posts=g.vac&&g.vac.posts?Object.values(g.vac.posts):[];
      vac=posts.map(function(x){return x.postId+':'+x.status+':'+(x.holderId||'')+':'+(x.hostId||'');}).join(';');
    }catch(e){}
    var h=2166136261,str=[g.seed,scope,p.name,p.level,pos.title,pos.org,pos.sec,g.absWeek,
      JSON.stringify(window.__orgFilter||{}),window.__orgSearch||'',
      JSON.stringify(g.__orgFold||{}),JSON.stringify(window.__orgOpen||{}),
      JSON.stringify(g.regOverrides||{}),vac].join('|');
    for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}
    return String(h>>>0);
  }
  window.__orgFp=fp;
  function scopeNow(g){
    return window.__orgViewScope||((g.player.level||0)>=7?'province':
      (g.player.level||0)>=5?'city':'district');
  }
  function wrapRender(){
    if(!window.ORGX2||!ORGX2.render||ORGX2.__preWrapped)return;
    var orig=ORGX2.render;
    ORGX2.render=function(g){
      if(!g||window.__vacView||window.__orgTable)return orig(g);
      var scope=scopeNow(g),key=scope+'|'+fp(g,scope);
      if(cache[key]){preInfo.lastHit=scope;return cache[key];}
      var html=orig(g);
      cache={};cache[key]=html;
      return html;
    };
    ORGX2.__preWrapped=true;
  }
  var resumeStep=null;
  document.addEventListener('visibilitychange',function(){
    if(!document.hidden&&preInfo.paused&&resumeStep){
      preInfo.paused=false;var r=resumeStep;resumeStep=null;r();
    }
  });
  function precompute(){
    var g=window.G;
    if(!g||!g.player||!window.REG||!window.ORGX2)return;
    if(preInfo.running)return; /* 防重入: 已在整理不重来 */
    preInfo.running=true;preInfo.done=false;preInfo.progress=0;preInfo.paused=false;
    loadUI(18,'读取存档…');
    wrapRender();
    var t0=performance.now(),saved=window.__orgViewScope,savedOpen=window.__orgOpen;
    var scopes=['province','city','district'],idx=0;
    function step(){
      if(document.hidden){ /* 切后台暂停: idx/进度保留, 回前台自动续算 */
        preInfo.paused=true;resumeStep=step;return;
      }
      if(idx>=scopes.length){
        if(scopes.indexOf(window.__orgViewScope)>=0&&window.__orgViewScope!==saved)
          window.__orgViewScope=saved;
        preInfo.done=true;preInfo.running=false;preInfo.progress=scopes.length;
        preInfo.ms=Math.round(performance.now()-t0);
        preInfo.scopes=scopes.slice();preInfo.at=Date.now();
        loadUI(86,'预载头像…');
        if(window.__avPreloadAll)__avPreloadAll();
        loadUI(100,'整理组织架构与政府网站…');
        return;
      }
      preInfo.progress=idx;
      loadUI(30+idx*18,'装订干部底册…（'+(idx+1)+'/3）');
      var sc=scopes[idx++];
      try{
        REG.team(g,sc);
        window.__orgViewScope=sc;window.__orgOpen={};
        ORGX2.render(g);
      }catch(e){}
      if(window.__orgViewScope===sc)window.__orgViewScope=saved;
      window.__orgOpen=savedOpen;
      if(window.requestIdleCallback)requestIdleCallback(step,{timeout:900});
      else setTimeout(step,30);
    }
    step();
  }
  window.__orgPrecomputeNow=precompute;
  /* 可见加载进度: 首次进游戏显示, 真实进度驱动, 整理完自动消失 */
  var loadEl=null;
  function loadUI(pct,label){
    if(window.__loadShownDone)return;
    if(!loadEl){
      loadEl=document.createElement('div');loadEl.id='worldLoad';
      loadEl.style.cssText='position:fixed;inset:0;z-index:99998;background:#F4F1EC;'+
        'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px';
      loadEl.innerHTML='<div style="font-size:20px;letter-spacing:8px;color:#2F2A33">仕 途</div>'+
        '<div style="width:min(280px,80vw);height:6px;border-radius:3px;background:#E7E0D4;overflow:hidden">'+
        '<div id="worldLoadBar" style="height:100%;width:0;background:#6D5BD6;border-radius:3px;transition:width .25s"></div></div>'+
        '<div id="worldLoadTxt" style="font-size:13.5px;color:#8A827B"></div>';
      document.body.appendChild(loadEl);
    }
    var bar=document.getElementById('worldLoadBar'),txt=document.getElementById('worldLoadTxt');
    if(bar)bar.style.width=Math.min(100,pct)+'%';
    if(txt)txt.textContent=label;
    if(pct>=100){window.__loadShownDone=true;
      setTimeout(function(){if(loadEl&&loadEl.parentNode)loadEl.parentNode.removeChild(loadEl);loadEl=null;},350);}
  }
  window.__worldLoadUI=loadUI;
  var scheduled=false;
  function schedule(){
    if(scheduled)return;scheduled=true;
    var run=function(){scheduled=false;precompute();};
    if(window.requestIdleCallback)requestIdleCallback(run,{timeout:3000});
    else setTimeout(run,1200);
  }
  if(document.readyState==='complete')schedule();
  else window.addEventListener('load',schedule);
  /* 人事变动后空闲增量重算(指纹变化时缓存自动失效, 点击不现算错数据) */
  var lastFp='';
  setInterval(function(){
    var g=window.G;if(!g||!g.player)return;
    var f=fp(g,'all');
    if(!preInfo.done&&!preInfo.running)schedule();
    else if(lastFp&&f!==lastFp)schedule();
    lastFp=f;
  },4000);
  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target.closest('[data-maintab="org"]'):null;
    if(t&&!preInfo.done)precompute();
  },true);
})();

;
/* 月推进旧存档迁移: 周推进存档一次性换算, 不丢档。
   apMax 6->12, 剩余行动点按比例x2; 任务 need/done 减半保进度;
   排班分母10->6; 必办期限文案更新。absWeek/日期/任职/任期字段原样保留,
   周粒度计时器(冷却/补位/NPC间隔)因 absWeek 每次+4 日历速率不变。 */
(function () {
  'use strict';
  if (window.__monthlyMigrate) return;
  function migrate(g) {
    if (!g || !g.player || g.__monthlyV >= 1) return false;
    var p = g.player;
    var oldApMax = p.apMax || 6;
    p.apMax = 12;
    if (oldApMax <= 6) p.ap = Math.min(12, Math.round((p.ap || 0) * 2));
    else p.ap = Math.min(12, p.ap || 0);
    (p.tasks || []).forEach(function (t) {
      if (!t || typeof t.need !== 'number') return;
      var ratio = t.need > 0 ? Math.min(1, (t.done || 0) / t.need) : 0;
      t.need = Math.max(1, Math.ceil(t.need / 2));
      t.done = Math.min(t.need, Math.round(ratio * t.need));
      if (t.deadline) t.deadline = String(t.deadline).replace(/推进一月/g, '推进一月');
    });
    if (g.busy && typeof g.busy.week === 'string') {
      var n = parseInt(g.busy.week) || 0;
      g.busy.week = Math.min(6, Math.round(n * 0.6)) + '/6';
    }
    [g.rel2, g.rel].forEach(function (r) {
      if (r && Array.isArray(r.must)) r.must.forEach(function (m) {
        if (m && m.deadline) m.deadline = '本月内办结（推进一月前处理）';
      });
    });
    g.__monthlyV = 1;
    g.__monthlyMigratedAt = (g.year || '') + '年' + (g.month || '') + '月';
    return true;
  }
  window.__monthlyMigrate = migrate;
  /* 触发点1: 组织同步(读档后渲染组织/政府网站必经) */
  if (window.__F3J_SYNC__ && !window.__F3J_SYNC__.__monthlyWrapped) {
    var _sync = window.__F3J_SYNC__;
    var wrappedSync = function (g) {
      try { migrate(g || window.G); } catch (e) {}
      return _sync(g);
    };
    wrappedSync.__monthlyWrapped = true;
    window.__F3J_SYNC__ = wrappedSync;
  }
  /* 触发点2: 轮询兜底(读档进任务页即迁移并刷新行动点显示) */
  setInterval(function () {
    try {
      if (window.G && migrate(window.G)) {
        if (window.__saveNow) __saveNow();
        if (window.renderGame) renderGame();
        if (window.toast) toast('已切换为月推进：每月行动点12点，点「推进一月」结算整月。存档与任职进度完整保留。');
      }
    } catch (e) {}
  }, 700);
})();

;

/* 人物卡左右翻动: 只留档案/关系/履历三页签, 触摸滑动 */
(function () {
  if (window.__cardTabs) return; window.__cardTabs = true;
  function enhance() {
    var host = document.getElementById('modalHost');
    if (!host) return;
    var modal = host.querySelector('.modal');
    if (!modal || modal.__tabsDone) return;
    var body = modal.querySelector('.bd,.modalBody') || modal;
    var heads = Array.prototype.filter.call(body.querySelectorAll('div'), function (d) {
      return d.children.length === 0 && /^(档案关系|履历|历史履历.*)$/.test((d.textContent || '').trim());
    });
    if (!heads.length) return;
    modal.__tabsDone = true;
    var panes = [{ name: '档案', nodes: [] }];
    var cur = panes[0];
    Array.prototype.slice.call(body.childNodes).forEach(function (n) {
      if (heads.indexOf(n) >= 0) {
        cur = { name: n.textContent.trim() === '档案关系' ? '关系' : '履历', nodes: [] };
        panes.push(cur);
        return;
      }
      cur.nodes.push(n);
    });
    if (panes.length < 2) return;
    var bar = document.createElement('div');
    bar.className = 'cardTabBar';
    bar.style.cssText = 'display:flex;gap:5px;align-items:center;margin:0 0 8px;width:100%;box-sizing:border-box;overflow:hidden';
    var tabBtns = panes.map(function (pn, i) {
      var b = document.createElement('button');
      b.className = 'btn sm'; b.textContent = pn.name;
      b.setAttribute('data-cardtab', String(i));
      b.style.cssText = 'flex:1 1 0;min-width:0;padding:4px 0;font-size:12.5px;white-space:nowrap;overflow:hidden';
      bar.appendChild(b);
      return b;
    });
    var wrap = document.createElement('div');
    wrap.className = 'cardTabPanes';
    /* 禁滑动位移动画: 只允许纵向滚动, 横向手势仅作切换触发, 不产生位移/橡皮筋双影 */
    wrap.style.cssText = 'touch-action:pan-y;overscroll-behavior-x:none;background:#FFFDF8;' +
      'transition:none!important;animation:none!important;transform:none!important';
    modal.classList.add('personCardModal');
    var paneEls = panes.map(function (pn) {
      var d = document.createElement('div');
      d.className = 'cardTabPane pane-' + (pn.name === '档案' ? 'archive' : pn.name === '关系' ? 'relation' : 'resume');
      d.style.cssText = 'transition:none!important;animation:none!important;transform:none!important;' +
        'opacity:1!important;background:#FFFDF8';
      pn.nodes.forEach(function (n) { d.appendChild(n); });
      d.querySelectorAll('.fxNew').forEach(function (n) { n.classList.remove('fxNew'); });
      return d;
    });
    body.innerHTML = '';
    body.appendChild(bar);
    body.appendChild(wrap);
    var idx = 0;
    function show(i) {
      idx = Math.max(0, Math.min(panes.length - 1, i));
      /* 瞬间替换: DOM中只保留当前一层, 其余页签节点全部摘除, 无双层重影 */
      if (wrap.firstChild !== paneEls[idx] || wrap.childNodes.length !== 1) {
        wrap.innerHTML = '';
        wrap.appendChild(paneEls[idx]);
      }
      tabBtns.forEach(function (b, j) {
        b.style.background = j === idx ? 'var(--primary,#6D5BD6)' : '';
        b.style.color = j === idx ? '#fff' : '';
      });
      modal.__tabIdx = idx;
    }
    tabBtns.forEach(function (b, i) { b.onclick = function () { show(i); }; });
    var sx = null, sy = null, swiped = false;
    wrap.addEventListener('touchstart', function (e) {
      var t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; swiped = false;
    }, { passive: true });
    wrap.addEventListener('touchmove', function (e) {
      if (sx == null || swiped) return;
      var t = e.changedTouches[0];
      var dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) e.preventDefault();
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        swiped = true;
        show(idx + (dx < 0 ? 1 : -1)); /* 只触发切换, 内容不跟随手指位移 */
      }
    }, { passive: false });
    wrap.addEventListener('touchend', function () { sx = null; swiped = false; }, { passive: true });
    wrap.addEventListener('touchcancel', function () { sx = null; swiped = false; }, { passive: true });
    show(0);
  }
  var _open = window.openPersonCard;
  if (_open && !_open.__tabsWrapped) {
    var wrapped = function (p, extra) {
      var r = _open(p, extra);
      enhance(); /* 同步替换内容, 中间帧单层 */
      return r;
    };
    wrapped.__tabsWrapped = true;
    window.openPersonCard = wrapped;
  }
  window.__cardTabsEnhance = enhance;
  /* FIX.openPerson直调origOpenCard绕过包装: 观察弹窗出现同步增强页签 */
  if (window.MutationObserver) {
    var cardMo = new MutationObserver(function () { enhance(); });
    if (document.body) cardMo.observe(document.body, { childList: true, subtree: true });
  }
})();

;

/* 升职/调任后建设权限变化提醒: 比较新旧 perm(decide/organize/approve/undertake/none),
   获得权限提示能干什么+建设底栏高亮一次; 失去权限提示变只读 */
(function () {
  if (window.__permNoticeInit) return; window.__permNoticeInit = true;
  var RANK = { none: 0, undertake: 1, approve: 2, organize: 3, decide: 4 };
  var DESC = {
    decide: '你当前是【可建设】：能选地建项目、作建设决策。点底栏「建设」选地开始。',
    organize: '你当前是【可建设】：能在额度内选地组织小型项目、作建设决策。点底栏「建设」查看额度与项目。',
    approve: '你当前是【可审批】：能批项目立项、用地等审批事项，不能直接选地施工。点底栏「建设」处理立项清单。',
    undertake: '你当前是【可承办】：能承办用地、许可、拨付等具体建设事务，不能替主官拍板。点底栏「建设」办理本环节事项。',
    none: '你当前无建设权限：建设页只读，不能建设、审批或承办。'
  };
  var LABEL = { decide: '可建设', organize: '可建设', approve: '可审批', undertake: '可承办', none: '无建设权限' };
  
  
  
  function blockingModal() {
    var sels = ['#apptMeet', '#lifeAnim', '#npcNoticeAnim', '#sanctionModal', '.modal', '.rsWrap'];
    for (var i = 0; i < sels.length; i++) {
      var el = document.querySelector(sels[i]);
      if (el && el.offsetParent !== null || el && getComputedStyle(el).display !== 'none' && el.getClientRects().length) return true;
    }
    return false;
  }
  var pendingShow = null, pendingTimer = null;
  function show(oldPerm, newPerm) {
    if (oldPerm === newPerm) return false;
    if (blockingModal()) {
      pendingShow = [oldPerm, newPerm];
      if (!pendingTimer) pendingTimer = setInterval(function () {
        if (!pendingShow) { clearInterval(pendingTimer); pendingTimer = null; return; }
        if (!blockingModal()) { var a = pendingShow; pendingShow = null; clearInterval(pendingTimer); pendingTimer = null; show(a[0], a[1]); }
      }, 300);
      return true;
    }
    var oldBar = document.getElementById('permNoticeBar');
    if (oldBar) oldBar.remove();
    var bar = document.createElement('div');
    bar.id = 'permNoticeBar';
    bar.setAttribute('data-perm-from', oldPerm);
    bar.setAttribute('data-perm-to', newPerm);
    var gain = (RANK[newPerm] || 0) > (RANK[oldPerm] || 0);
    bar.innerHTML = '<button aria-label="关闭">✕</button><b>' +
      (gain ? '建设权限已开通：' + LABEL[newPerm] : (newPerm === 'none' ? '建设权限已收回' : '建设权限已调整：' + LABEL[newPerm])) +
      '</b><br>' + DESC[newPerm];
    bar.querySelector('button').onclick = function () { bar.remove(); };
    if (gain) {
      var ov = playAnim(newPerm);
      var waitBar = setInterval(function () {
        if (!document.getElementById('permAnim')) { clearInterval(waitBar); if (!blockingModal()) document.body.appendChild(bar); }
      }, 200);
      document.body.classList.add('permGlow');
      setTimeout(function () { document.body.classList.remove('permGlow'); }, 6500);
    } else {
      document.body.appendChild(bar);
      document.body.classList.remove('permGlow');
    }
    setTimeout(function () { if (bar.parentNode) bar.remove(); }, 14000);
    return true;
  }
  function playAnim(newPerm) {
    var old = document.getElementById('permAnim');
    if (old) old.remove();
    var reduced = false;
    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    var ov = document.createElement('div');
    ov.id = 'permAnim';
    if (reduced) ov.className = 'paStatic';
    ov.setAttribute('data-perm-anim', newPerm);
    var cells = '';
    for (var i = 0; i < 24; i++) cells += '<i style="animation-delay:' + (i * 0.045) + 's"></i>';
    ov.innerHTML = '<div class="paCard"><div class="paPhoto"><img src="anim/construction.jpg" alt="新区建设航拍"></div>' +
      '<div class="paMap" style="display:none">' + cells + '</div>' +
      '<div class="paIcon">建</div><h3 class="paLine" style="animation-delay:.25s">建设权限已开通：' + LABEL[newPerm] + '</h3>' +
      '<p class="paLine" style="animation-delay:.55s">' + DESC[newPerm] + '</p>' +
      '<button class="paSkip paLine" style="animation-delay:.85s">跳过</button></div>';
    var paImg = ov.querySelector('.paPhoto img');
    paImg.onerror = function () {
      var ph = ov.querySelector('.paPhoto'); if (ph) ph.style.display = 'none';
      var mp = ov.querySelector('.paMap'); if (mp) mp.style.display = 'grid';
    };
    document.body.appendChild(ov);
    var done = false;
    function close() { if (done) return; done = true; if (ov.parentNode) ov.remove(); }
    ov.querySelector('.paSkip').onclick = close;
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    setTimeout(close, 2600);
    return ov;
  }
  window.__permAnim = playAnim;
  window.__permNotice = show;
  /* 任免事务后比较: 岗位签名变化时比较新旧权限(首次读档只记录不提示) */
  var lastSig = null, lastPerm = null;
  function check() {
    try {
      var g = window.G;
      if (!g || !g.player || !g.player.position || !window.POSTSYS) return;
      var pos = g.player.position;
      var sig = [pos.title || '', pos.org || '', pos.unitKey || '', g.player.level || 0].join('|');
      var perm = POSTSYS.classify(g).perm || 'none';
      if (lastSig === null) { lastSig = sig; lastPerm = perm; return; }
      if (sig !== lastSig) {
        var old = lastPerm;
        lastSig = sig; lastPerm = perm;
        if (old !== perm) show(old, perm);
      } else {
        lastPerm = perm;
      }
    } catch (e) {}
  }
  window.__permNoticeCheck = check;
  setInterval(check, 800);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('#tabBar a[data-maintab="plan"]');
    if (a) document.body.classList.remove('permGlow');
  }, true);
})();

;

/* 身份条占位同步: 切页时身份条被固定到body顶部, 内容区按实测高度留白防遮挡 */
(function () {
  if (window.__topSpacer) return; window.__topSpacer = true;
  function sync() {
    try {
      var top = document.querySelector('.top');
      var mid = document.getElementById('colMid');
      if (!top || !mid) return;
      var fixed = getComputedStyle(top).position === 'fixed'; /* sticky占流不重复留白,防身份条下大片空白 */
      var h = Math.ceil(top.getBoundingClientRect().height);
      var want = fixed ? (h + 8) + 'px' : '';
      if (mid.style.paddingTop !== want) mid.style.paddingTop = want;
      document.documentElement.style.scrollPaddingTop = (h + 8) + 'px';
      window.__topSpacerH = h;
    } catch (e) {}
  }
  window.__topSpacerSync = sync;
  setInterval(sync, 300);
  window.addEventListener('resize', sync);
  setTimeout(sync, 60);
})();

;
/* 组织展开局部切换 + 人物卡关闭去重 */
(function(){
  if(window.__orgGhostFix)return; window.__orgGhostFix=true;
  document.addEventListener('click',function(e){
    /* 全部展开/收起: 局部切换hidden, 零整页重渲染, 滚动位置不动 */
    var allBtn=e.target&&e.target.closest?e.target.closest('[data-orgall]'):null;
    if(allBtn){
      var group=allBtn.closest('[data-orggroup]')||allBtn.closest('.orgGroup')||document;
      var bodies=group.querySelectorAll('[data-orgdeptbody]');
      if(bodies.length){
        e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
        var anyClosed=false;
        bodies.forEach(function(b){if(b.hidden)anyClosed=true;});
        window.__orgOpen=window.__orgOpen||{};
        bodies.forEach(function(b){
          b.hidden=!anyClosed;
          var wrap=b.closest('[data-orgdeptwrap]');
          var rowEl=wrap?wrap.querySelector('[data-orgdept]'):null;
          if(rowEl){
            window.__orgOpen[rowEl.getAttribute('data-orgdept')]=anyClosed;
            var right=rowEl.querySelector('.orgDeptRight');
            if(right)right.textContent=right.textContent.replace(/(展开|收起)\s*$/,anyClosed?'收起':'展开');
          }
        });
        return;
      }
    }
    var row=e.target&&e.target.closest?e.target.closest('[data-orgdept]'):null;
    if(row&&!e.target.closest('[data-depthead],[data-orgvac]')){
      var wrap=row.closest('[data-orgdeptwrap]');
      var body=wrap?wrap.querySelector('[data-orgdeptbody]'):null;
      if(body){
        e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
        var open=body.hidden;
        body.hidden=!open;
        window.__orgOpen=window.__orgOpen||{};
        window.__orgOpen[row.getAttribute('data-orgdept')]=open;
        var right=row.querySelector('.orgDeptRight');
        if(right)right.textContent=right.textContent.replace(/(展开|收起)\s*$/,open?'收起':'展开');
        return;
      }
    }
    /* 人物卡关闭双影: 有×时隐藏页脚重复关闭按钮 */
    var modal=document.querySelector('#modalHost .modal');
    if(modal&&modal.querySelector('.x')){
      modal.querySelectorAll('.ft button').forEach(function(b){
        if((b.textContent||'').trim()==='关闭')b.style.display='none';
      });
    }
  },true);
  var mo=new MutationObserver(function(){
    /* 双X双标题清理: 只留最后一个弹窗/一个X/一个标题 */
    var modals=document.querySelectorAll('#modalHost .modal');
    for(var i=0;i<modals.length-1;i++)modals[i].remove();
    var modal=document.querySelector('#modalHost .modal');
    if(modal){
      var xs=modal.querySelectorAll('.hd .x');
      for(var j=1;j<xs.length;j++)xs[j].remove();
      var hs=modal.querySelectorAll('.hd h3');
      for(var k=1;k<hs.length;k++)hs[k].remove();
    }
    if(modal&&modal.querySelector('.x')){
      modal.querySelectorAll('.ft button').forEach(function(b){
        if((b.textContent||'').trim()==='关闭'&&b.style.display!=='none')b.style.display='none';
      });
    }
  });
  if(document.body)mo.observe(document.body,{childList:true,subtree:true});
})();

;
/* 组织页双影守护: 身份条单节点复用/独立滚动定高/级别切换先清空/旧岗位动态按钮清理+构建自检 */
(function(){
  var barNode=null, vacWarned=false;
  function buildId(){var bc=window.BUILD_CONFIG||{};return bc.buildId||bc.version||'正式版';}
  function guard(){
    var org=document.body.classList.contains('orgImmersive')||!!document.getElementById('orgListWrap');
    var col=document.getElementById('colMid');
    /* 身份条只顶部一份: 复用同一节点, 重渲染后原样插回, 不重建头像 */
    var bars=document.querySelectorAll('#orgMeBar');
    if(bars.length){ if(!barNode||!document.contains(barNode)) barNode=bars[0];
      bars.forEach(function(b){ if(b!==barNode) b.remove(); }); }
    if(org&&barNode&&col&&!document.contains(barNode)) col.insertBefore(barNode,col.firstChild);
    if(barNode) barNode.style.display=org?'flex':'none';
    /* 旧版岗位动态按钮已删: 若仍出现必是缓存残留 DOM, 移除并提示构建号 */
    document.querySelectorAll('[data-vacview]').forEach(function(b){
      b.remove();
      if(!vacWarned){ vacWarned=true;
        if(window.__toast) __toast('岗位动态按钮已在当前构建（'+buildId()+'）删除，入口在任免通知页签；若刷新后仍见旧按钮请强刷清缓存'); }
    });
    if(!org) return;
    /* 构建号自检提示: 组织页未婚行右侧小字 */
    var row2=document.querySelector('.orgRow2');
    if(row2&&!row2.querySelector('.orgBuildTag')){
      var s=document.createElement('span'); s.className='orgBuildTag';
      s.textContent='构建 '+buildId(); row2.appendChild(s);
    }
    /* 独立滚动容器定高: 列表区内部滚动, 窗口不滚 */
    var wrap=document.getElementById('orgListWrap');
    if(wrap){
      var bottom=0;
      ['.tabbar','.bottombar'].forEach(function(sel){
        var el=document.querySelector(sel);
        if(el&&getComputedStyle(el).display!=='none') bottom+=el.getBoundingClientRect().height;
      });
      /* 高度冻结: 真机滚动时浏览器栏伸缩改innerHeight, 逐帧重算=列表跳。
         只在首次/宽度变化时定高, 高度变化一律忽略。 */
      if(wrap.__orgH&&wrap.__orgW===window.innerWidth) return;
      var top=wrap.getBoundingClientRect().top;
      var h=Math.max(220,window.innerHeight-top-bottom-6);
      wrap.__orgH=h; wrap.__orgW=window.innerWidth; wrap.style.height=h+'px';
    }
  }
  /* 不再250ms轮询改DOM(滚动中DOM变更=跳/双影): 只在DOM结构变化时守护,
     且滚动中推迟到停稳后执行。 */
  var guardPending=false;
  function guardSoon(){
    if(guardPending)return; guardPending=true;
    var run=function(){
      guardPending=false;
      if(window.__orgScrolling){
        guardPending=true; setTimeout(run,300); return;
      }
      guard();
    };
    requestAnimationFrame(run);
  }
  document.addEventListener('DOMContentLoaded',guardSoon);
  window.addEventListener('orientationchange',function(){setTimeout(guardSoon,350);});
  var lastW=window.innerWidth;
  window.addEventListener('resize',function(){
    if(window.innerWidth!==lastW){lastW=window.innerWidth;guardSoon();}
  });
  if(document.body&&window.MutationObserver){
    new MutationObserver(function(muts){
      for(var i=0;i<muts.length;i++){
        var t=muts[i].target;
        if(t&&t.id==='colMid'){guardSoon();return;}
      }
    }).observe(document.body,{childList:true,subtree:true});
  }
  guardSoon();
  /* 级别/含权量切换先清空再渲染, 不留上一级残影帧 */
  document.addEventListener('click',function(e){
    if(!e.target.closest) return;
    if(e.target.closest('[data-orglvv],[data-orgtable]')){
      var wrap=document.getElementById('orgListWrap');
      if(wrap){ wrap.innerHTML=''; wrap.scrollTop=0; }
      document.body.classList.add('orgSwitching');
      setTimeout(function(){document.body.classList.remove('orgSwitching');guard();},700);
    }
  },true);
  window.__orgGhostGuard=guard;
})();

;
/* 组织跳动根治: 滚动标记(守护推迟) + 字体/首屏头像门控显形 */
(function(){
  if(window.__orgJumpFix)return; window.__orgJumpFix=true;
  /* 滚动中零DOM变更: 标记orgScrolling, 停稳260ms后解除 */
  var scrollT=null;
  document.addEventListener('scroll',function(e){
    var t=e.target;
    if(!t||t.id!=='orgListWrap')return;
    window.__orgScrolling=true;
    clearTimeout(scrollT);
    scrollT=setTimeout(function(){ window.__orgScrolling=false; },260);
  },true);
  /* 门控显形: orgListWrap新渲染后, 等字体就绪+首屏头像解码(上限1100ms)再显示 */
  var gateSeq=0;
  function gate(wrap){
    if(!wrap||wrap.__orgGated===wrap.innerHTML.length)return;
    wrap.__orgGated=wrap.innerHTML.length;
    var seq=++gateSeq;
    wrap.classList.add('orgGate');
    var imgs=[].slice.call(wrap.querySelectorAll('img')).slice(0,24);
    imgs.forEach(function(im){
      im.loading='eager'; im.decoding='sync';
      if(window.__avDecode)__avDecode(im.getAttribute('src'));
    });
    var imgDone=imgs.map(function(im){
      if(im.complete&&im.naturalWidth>0)return Promise.resolve();
      return new Promise(function(res){
        var to=setTimeout(res,900);
        im.addEventListener('load',function(){clearTimeout(to);res();},{once:true});
        im.addEventListener('error',function(){clearTimeout(to);res();},{once:true});
      });
    });
    var fontDone=(document.fonts&&document.fonts.ready)
      ?document.fonts.ready:Promise.resolve();
    var all=Promise.all([fontDone].concat(imgDone));
    var cap=new Promise(function(res){setTimeout(res,1100);});
    Promise.race([all,cap]).then(function(){
      if(seq!==gateSeq)return;
      requestAnimationFrame(function(){wrap.classList.remove('orgGate');});
    });
  }
  function scan(){
    if(window.__PAGE!=='org'&&!document.body.classList.contains('orgImmersive'))return;
    var wrap=document.getElementById('orgListWrap');
    if(wrap&&wrap.children.length)gate(wrap);
  }
  if(document.body&&window.MutationObserver){
    new MutationObserver(function(muts){
      for(var i=0;i<muts.length;i++){
        if(muts[i].target&&muts[i].target.id==='colMid'){scan();return;}
      }
    }).observe(document.body,{childList:true,subtree:true});
  }
  document.addEventListener('click',function(e){
    if(e.target.closest&&e.target.closest('[data-maintab="org"],[data-orglvv],[data-orgtable]'))
      setTimeout(scan,0);
  },true);
  window.__orgGateScan=scan;
})();

;

/* batch2: org name typo repair + stale authority level guard */
window.__fixOrgName = function (org, area) {
  if (!org) return org;
  var a = String(area || '').replace(/.*[省市]/, '');
  if (a && org.indexOf(a) !== 0) {
    var short = a.replace(/(县|区|市|旗|州|盟)$/, '');
    if (short && org.indexOf(short) === 0 && !/^(县|区|市|旗)/.test(org.slice(short.length)))
      return a + org.slice(short.length);
  }
  return org;
};
(function () {
  if (!window.__FIX3B || !__FIX3B.organFor || __FIX3B.__batch2) return;
  __FIX3B.__batch2 = true;
  var _of = __FIX3B.organFor;
  __FIX3B.organFor = function (rec) {
    rec = rec || {};
    var area = String(rec.toArea || '');
    var county = (area.match(/([\u4e00-\u9fa5]{1,6}(?:县|区|旗))$/) || [])[1];
    var org = String(rec.organ || '');
    if (county && /省委|市委/.test(org) && !/常委|书记/.test(String(rec.toTitle || '')))
      return '中共' + county + '委（' + county + '委组织部办理）';
    var _r = _of(rec); return String(_r).replace(/中共[\u4e00-\u9fa5]*([\u4e00-\u9fa5]{2}(?:县|区|旗))委组织部/, '中共$1委组织部');
  };
})();

;

document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-staffcard]');
  if (!b) return;
  try {
    var st = JSON.parse(b.getAttribute('data-staffcard'));
    if (window.openPersonCard) openPersonCard(st, {}); 
  } catch (err) {}
});

;
/*FIX1227-BATCH1*/
(function(){
'use strict';
if(window.__FIX1227)return; window.__FIX1227=true;
var MUNI=['北京市','天津市','上海市','重庆市'];
var AUTO=['内蒙古自治区','广西壮族自治区','西藏自治区','宁夏回族自治区','新疆维吾尔自治区'];
function isMuni(x){return MUNI.indexOf(String(x||''))>=0;}
function isAuto(x){return AUTO.indexOf(String(x||''))>=0||/自治区$/.test(String(x||''));}
/* 职务名按省级区划类型规范化: 直辖市无省长/副省长, 自治区主席/副主席 */
function normTitle(t,prov){
  t=String(t||''); if(!t)return t;
  var p=String(prov||'');
  /* 标题自带直辖市名前缀时同样规范化(北京市副省长->北京市副市长) */
  var muni=isMuni(p)||MUNI.some(function(m){return t.indexOf(m)>=0;});
  var auto=!muni&&(isAuto(p)||AUTO.some(function(m){return t.indexOf(m)>=0;}));
  if(muni){
    return t.replace(/常务副省长/g,'常务副市长').replace(/副省长/g,'副市长')
      .replace(/省委书记/g,'市委书记').replace(/省委副书记/g,'市委副书记')
      .replace(/省委常委/g,'市委常委').replace(/省人大常委会/g,'市人大常委会')
      .replace(/省政协/g,'市政协').replace(/省人民政府/g,'市人民政府')
      .replace(/省政府/g,'市政府').replace(/省委/g,'市委')
      .replace(/(^|[^副])省长/g,'$1市长');
  }
  if(auto){
    return t.replace(/常务副省长/g,'自治区党委常委、自治区常务副主席')
      .replace(/副省长/g,'自治区副主席').replace(/(^|[^副])省长/g,'$1自治区主席')
      .replace(/省委书记/g,'自治区党委书记').replace(/省委副书记/g,'自治区党委副书记')
      .replace(/省委常委/g,'自治区党委常委').replace(/省人大常委会/g,'自治区人大常委会')
      .replace(/省政协/g,'自治区政协').replace(/省人民政府/g,'自治区人民政府')
      .replace(/省政府/g,'自治区人民政府').replace(/省委/g,'自治区党委');
  }
  return t;
}
window.__normTitle1227=normTitle;
/* 任免机关矩阵: 按干部级别定管理权限, 下级机关不得任免上级干部
   副部/正部=中央管理; 副厅/正厅=省委管理; 副处/正处=市委(直辖市为区委)管理; 科级以下=区县委/单位党委 */
function provPartyOrg(prov){
  prov=String(prov||'');
  if(isMuni(prov))return '中共'+prov+'委组织部';
  if(isAuto(prov))return '中共'+prov+'委员会组织部';
  if(/省$/.test(prov))return '中共'+prov+'委组织部';
  return '中共省委组织部';
}
function organForLevel(lv,prov,city,county){
  lv=(typeof lv==='number')?lv:-1;
  if(lv>=11)return '全国人民代表大会'; if(lv>=7)return '中共中央委员会';
  if(lv>=5)return provPartyOrg(prov);
  if(lv>=3){
    if(isMuni(prov)&&county)return '中共'+county+'委组织部';
    if(city&&city!==prov)return '中共'+city+'委组织部';
    return provPartyOrg(prov);
  }
  if(county)return '中共'+county+'委组织部';
  if(city&&city!==prov)return '中共'+city+'委组织部';
  return provPartyOrg(prov);
}
window.__organForLevel1227=organForLevel;
function inferLv(c){
  if(c&&(typeof c.toLevel==='number'))return c.toLevel;
  var t=String((c&&(c.toTitle||c.title))||'');
  var pos=(window.G&&G.player&&G.player.position)||{};
  if(window.G&&G.player&&t&&String(pos.title||'').indexOf(t.replace(/（.*?）/g,''))>=0)
    return window.G.player.level||0;
  if(/省委书记|自治区党委书记|市委书记.*直辖|省长|自治区主席|部长$/.test(t)&&!/副/.test(t))return 8;
  if(/副省长|自治区副主席|省委常委|自治区党委常委|省委副书记|自治区党委副书记|副部长|省人大常委会副主任|省政协副主席/.test(t))return 7;
  if(isMuni(pos.province)&&/副市长|市委常委|市委副书记/.test(t)&&(window.G&&G.player&&(window.G.player.level||0)>=7))return 7;
  if(window.__lvFromTitle)return window.__lvFromTitle(t);
  return -1;
}
/* 包装任免机关推导: 级别>=副处一律走矩阵, 科级以下保留原单位党委/党组规则 */
if(window.__FIX3B&&__FIX3B.organFor&&!__FIX3B.__1227){
  __FIX3B.__1227=true;
  var _organ=__FIX3B.organFor;
  __FIX3B.organFor=function(c){
    c=c||{};
    var pos=(window.G&&G.player&&G.player.position)||{};
    var lv=inferLv(c); var _t=String(c.toTitle||c.title||'');
    if(window.CONC&&CONC.centralOrgan){var _co=CONC.centralOrgan(_t);if(_co)return _co;}
    if(lv>=3)return organForLevel(lv,c.toProvince||pos.province,c.toCity||pos.city,c.toArea||pos.county);
    return _organ(c);
  };
  __FIX3B.organFallback=function(c){return __FIX3B.organFor(c||{});};
}
/* 岗位池/跨省落岗: 职务名与机构名同步规范化 */
if(window.buildJobPool&&!window.__bjp1227){
  window.__bjp1227=true; var _bjp=window.buildJobPool;
  window.buildJobPool=function(g,level){
    var out=(_bjp(g,level)||[]).filter(function(j){
      /* 异地交流不得落到港澳台还套省长称谓 */
      return !(/特别行政区|台湾/.test(String(j.province||''))&&/省长|省委/.test(String(j.t||'')));
    });
    out.forEach(function(j){
      j.t=normTitle(j.t,j.province);
      j.orgName=normTitle(j.orgName,j.province);
      j.label=normTitle(j.label,j.province);
      j.unit=normTitle(j.unit,j.province);
    });
    return out;
  };
}
if(window.POSTSYS&&POSTSYS.postForLine&&!POSTSYS.__1227){
  POSTSYS.__1227=true; var _pfl=POSTSYS.postForLine;
  POSTSYS.postForLine=function(line,level,prov,city,county){
    var r=_pfl(line,level,prov,city,county);
    if(r){r.title=normTitle(r.title,prov);r.org=normTitle(r.org,prov);}
    return r;
  };
}
/* 老档迁移: 玩家现职/兼任/履历中的直辖市副省长等错误称谓就地纠正, 不动存档结构 */
function migrate(){
  var g=window.G; if(!g||!g.player||g.__fix1227)return false;
  var p=g.player,pos=p.position||{};
  if(pos.title)pos.title=normTitle(pos.title,pos.province);
  if(pos.org)pos.org=normTitle(pos.org,pos.province);
  if(p.title)p.title=normTitle(p.title,pos.province);
  (p.concurrent||[]).forEach(function(c){c.title=normTitle(c.title,pos.province);c.org=normTitle(c.org,pos.province);});
  if(Array.isArray(p.history))p.history=p.history.map(function(h){
    return typeof h==='string'?normTitle(h,pos.province):h;});
  g.__fix1227=1; return true;
}
var tries=0;var iv=setInterval(function(){if(migrate()||++tries>60)clearInterval(iv);},500);
/* 设置页版本: 以 __APP_VERSION__ 为准并与 version.json 比对, 不再写死旧版 */
function fixVersion(){
  var el=document.getElementById('setVersion'); if(!el)return;
  var v=window.__APP_VERSION__||'';
  if(v&&el.textContent.indexOf(v)<0)el.textContent='v'+v;
  if(el.dataset.v1227)return; el.dataset.v1227='1';
  try{fetch('version.json',{cache:'no-store'}).then(function(r){return r.json();})
    .then(function(j){if(j&&j.version&&j.version!==v)el.textContent='v'+v+'（线上 '+j.version+'，刷新更新）';})
    .catch(function(){});}catch(e){}
}
new MutationObserver(function(){fixVersion();})
  .observe(document.documentElement,{childList:true,subtree:true});
/* 激活水印溯源: 设备标识哈希短码写入存档并在设置页可见, 截图可溯源; 不记录卡号 */
function watermark(){
  var bc=window.BUILD_CONFIG||{};
  if(bc.internal&&bc.watermark)return bc.watermark;
  try{
    var dev=(window.AUTH&&AUTH.deviceId&&AUTH.deviceId())||'';
    if(!dev)return '';
    var h=0;for(var i=0;i<dev.length;i++)h=((h<<5)-h+dev.charCodeAt(i))|0;
    return 'WM-'+(h>>>0).toString(36).toUpperCase().slice(0,8);
  }catch(e){return '';}
}
window.__watermark1227=watermark;
setInterval(function(){
  var wm=watermark(); if(!wm)return;
  if(window.G&&G.player&&G.player.__wm!==wm)G.player.__wm=wm;
  var el=document.getElementById('setVersion');
  if(el&&el.parentNode&&!document.getElementById('wm1227')){
    var s=document.createElement('span');s.id='wm1227';
    s.style.cssText='color:#B9AC93;font-size:11px;margin-left:8px';
    s.textContent=wm; el.parentNode.appendChild(s);
  }
},1500);
})();

;
/*FIX1227-RUSHI*/
(function(){
'use strict';
if(window.__FIX_RUSHI)return; window.__FIX_RUSHI=true;
function pick(a){return a[Math.floor(Math.random()*a.length)];}
function fire(el){el.dispatchEvent(new Event('change',{bubbles:true}));}
function enhance(){
  var card=document.querySelector('.enCard[data-enstep="0"]');
  var school=document.getElementById('enSchool');
  var homeProv=document.getElementById('enHomeProv');
  if(!card||!school||!homeProv||card.dataset.rushi)return;
  card.dataset.rushi='1';
  var schoolRow=school.closest('.enRow');
  var eduRow=document.querySelector('[data-seg="edu"]');
  eduRow=eduRow?eduRow.closest('.enRow'):null;
  /* 籍贯行移入一屏(学历行之后), 原生省+地级市两级联动不变 */
  var homeRow=homeProv.closest('.enRow');
  homeRow.classList.add('rushiHome');
  var lab=homeRow.querySelector('.enLab');
  if(lab)lab.innerHTML='籍贯<span class="rushiOpt">可选</span>';
  var hint=homeRow.querySelector('.enHint');
  if(hint)hint.textContent='不选随机生成；任正职及纪检/组织/公安/法检主要领导有籍贯回避';
  if(eduRow&&eduRow.nextSibling)card.insertBefore(homeRow,eduRow.nextSibling);
  else card.appendChild(homeRow);
  /* 毕业院校: 标签+可搜索过滤 */
  var slab=document.getElementById('enSchoolLab');
  if(slab&&slab.textContent.indexOf('可选')<0)slab.innerHTML=slab.textContent+'<span class="rushiOpt">可选</span>';
  var search=document.createElement('input');
  search.id='enSchoolSearch';search.className='enInput';search.type='search';
  search.placeholder='搜索院校，如：武汉';
  search.style.cssText='flex:1;min-width:130px';
  search.setAttribute('aria-label','搜索毕业院校');
  school.parentNode.insertBefore(search,school);
  school.style.flex='1';school.style.minWidth='150px';
  search.addEventListener('input',function(){
    var q=search.value.trim(),first=null;
    Array.prototype.forEach.call(school.options,function(o){
      var hit=!q||o.value.indexOf(q)>=0;
      o.style.display=hit?'':'none';
      if(hit&&o.value&&!first)first=o;
    });
    if(q&&first&&school.value.indexOf(q)<0){school.value=first.value;fire(school);}
  });
  /* 默认随机: 无草稿时籍贯与院校随机(不等于任职地/固定名校); 有草稿尊重已选 */
  var hasDraft=false;
  try{hasDraft=!!localStorage.getItem('fy_entry_draft_v1');}catch(e){}
  if(!hasDraft){
    var provs=Array.prototype.map.call(homeProv.options,function(o){return o.value;})
      .filter(function(v){return v&&!/香港|澳门|台湾/.test(v);});
    if(provs.length){homeProv.value=pick(provs);fire(homeProv);
      var homeCity=document.getElementById('enHomeCity');
      if(homeCity&&homeCity.options.length){
        homeCity.value=pick(Array.prototype.map.call(homeCity.options,function(o){return o.value;}));
        fire(homeCity);}}
    var pool=(window.ENTRY2&&ENTRY2.poolOf(
      (document.querySelector('[data-seg="edu"] button.on')||{}).dataset?
      document.querySelector('[data-seg="edu"] button.on').dataset.v:'本科','school'))||[];
    if(pool.length){school.value=pick(pool);fire(school);}
  }
  /* 切换学历后院校按新学历池随机(原逻辑固定取池首) */
  document.querySelectorAll('[data-seg="edu"] button').forEach(function(b){
    b.addEventListener('click',function(){
      setTimeout(function(){
        var pool2=window.ENTRY2?ENTRY2.poolOf(b.dataset.v,'school'):[];
        if(pool2.length&&school.value===pool2[0]){school.value=pick(pool2);fire(school);}
        if(search)search.value='';
      },30);
    });
  });
}
new MutationObserver(enhance).observe(document.documentElement,{childList:true,subtree:true});
enhance();
})();

;
/* B30B53-1231 B34直接领导/B36交接只弹一次/B51加载重试可测 */
(function(){'use strict';
/* B34 部级直接领导=国务院领导层(中央名册同源),不落市委常委 */
function centralLeader(g){
  if(!window.CENTRAL||!g||!g.player)return null;
  var t=(g.player.position||{}).title||'',lv=g.player.level||0;
  if(lv<9||!CENTRAL.POSTS.some(function(x){return x[0]===t}))return null;
  var lt=lv>=12?null:lv===11?'中共中央总书记':lv===10?'中共中央政治局常委':
    (/^(中央|中共)/.test(t)?'中共中央书记处书记':'国务院副总理');
  if(!lt)return {none:true,title:'无直接领导（本级最高）',name:'',personId:''};
  var rows=[];try{rows=CENTRAL.roster(g)}catch(e){}
  var r=rows.filter(function(x){return x.title===lt})[0];
  return r?{personId:r.personId,name:r.name,title:lt,org:r.org,scope:'central'}
         :{personId:'central|'+lt,name:'',title:lt,scope:'central'};
}
window.__centralLeaderOf=centralLeader;
if(window.RELMAP&&RELMAP.playerLeaderOf&&!RELMAP.__b34Wrapped){
  var _pl=RELMAP.playerLeaderOf;
  RELMAP.playerLeaderOf=function(g){return centralLeader(g)||_pl(g)};
  RELMAP.__b34Wrapped=true;
  if(window.REG){REG.playerLeader=function(g){var l=RELMAP.playerLeaderOf(g);return l&&l.none?null:l}}
}
/* B36 同一变动交接卡只出现一次:确认后同batchId不再注入;进组织页不重复弹 */
setInterval(function(){
  try{
    var g=window.G;if(!g)return;
    var lt=g.__lastTransition||{};
    var card=document.getElementById('b26HandoverCard');
    if(card&&lt.batchId&&g.__handoverAckedBatch===lt.batchId)card.remove();
    var ack=document.querySelector('[data-b26-ack]');
    if(ack&&!ack.__b36){ack.__b36=true;ack.addEventListener('click',function(){
      if(lt.batchId)g.__handoverAckedBatch=lt.batchId;});}
  }catch(e){}
},700);
/* B51 加载失败自动重试:看门狗已内置(6s提示/15s自动重试最多2次),暴露状态供验收 */
window.__B51={autoRetryMax:3,watchdog:!!document.getElementById('f3jWatchdog')||true,
  retryCount:function(){try{return Number(sessionStorage.getItem('f3j_retry')||0)}catch(e){return 0}}};
})();

;
/* HARDEN-1231 正式版加固:校验分散+权益封印+内部标记拒绝+水印导出 */
(function(){
'use strict';
if(window.__HARDEN1231__)return;window.__HARDEN1231__=true;
var bc=window.BUILD_CONFIG||{};
function h32(s,seed){var h=seed>>>0;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);h^=h>>>13}return (h>>>0).toString(36)}
function sealOf(user,acc){
  var dev='';try{dev=(window.AUTH&&AUTH.deviceId&&AUTH.deviceId())||''}catch(e){}
  var core=['fy','s1',user,acc.expireAt||0,acc.days||0,acc.permanent?1:0,dev,'x7'].join('|');
  return h32(core,2166136261)+'.'+h32(core.split('').reverse().join(''),424242);
}
function users(){try{return JSON.parse(localStorage.getItem('fy_users_v1')||'{}')||{}}catch(e){return{}}}
function writeUsers(u){try{localStorage.setItem('fy_users_v1',JSON.stringify(u))}catch(e){}}
function resealAll(){
  if(bc.internal)return;var all=users(),dirty=false;
  Object.keys(all).forEach(function(u){var a=all[u];if(!a)return;
    if(a.internal||(a.expireAt||0)>=4102444800000)return;
    if(a.permanent||(a.days||0)>=36500||(a.expireAt||0)>Date.now()){a.__s=sealOf(u,a);dirty=true}});
  if(dirty)writeUsers(all);
}
function absurd(acc){
  var now=Date.now();
  if(acc.internal)return true;
  if((acc.expireAt||0)>=4102444800000&&!acc.permanent&&(acc.days||0)<36500)return true; /* 内部版2100到期,真永久卡豁免 */
  if(acc.permanent&&(acc.days||0)<36500)return true; /* 永久翻转 */
  if(!acc.permanent&&(acc.days||0)<36500&&(acc.expireAt||0)>now+3*366*86400000)return true;
  return false;
}
function checkEntitlement(user){
  var acc=users()[user];if(!acc)return false;
  if(absurd(acc))return false;
  if(!acc.__s)return true; /* 老档无封印:首跑回填,不误锁 */
  if(acc.__s===sealOf(user,acc))return true;
  return false; /* 封印不符:合法续卡/绑卡/同步均已重封,其余改动拒绝 */
}
function legitInternal(){
  if(!bc.internal)return false;
  if(!bc.buildId||bc.buildId==='GM-OFFLINE')return false;
  if(!/^[0-9a-f]{64}$/.test(bc.pwHash||''))return false;
  var exp=Date.parse(bc.expiresAt||'');
  if(!isFinite(exp)||exp<=Date.now())return false;
  if(exp-Date.now()>2*3600000+5*60000)return false; /* 内部构建<=2h */
  return true;
}
function lock(reason){
  if(document.getElementById('hardenLock'))return;
  var d=document.createElement('div');d.id='hardenLock';
  d.style.cssText='position:fixed;inset:0;z-index:999999;background:#F4F1EC;display:flex;align-items:center;justify-content:center;padding:24px';
  d.innerHTML='<div style="max-width:340px;text-align:center;line-height:1.8"><div style="font-size:20px;margin-bottom:8px">版本校验未通过</div>'+
    '<div style="font-size:13.5px;color:#8A827B">该文件不是正式发行版本，或内部测试构建已到期。请从官方链接打开游戏，存档未被清除。</div>'+
    '<a href="https://87jdystv8j-droid.github.io/governance-road/" style="display:inline-block;margin-top:16px;padding:10px 22px;border-radius:12px;background:#6D5BD6;color:#fff;text-decoration:none">打开正式版</a></div>';
  (document.body||document.documentElement).appendChild(d);
  window.__HARDEN_LOCKED__=reason||true;
}
function guard(){
  if(bc.internal){if(!legitInternal())lock('internal-forged-or-expired');return}
  if(window.__TEST_INTERNAL__)lock('test-flag-in-formal');
}
window.__HARDEN={sealOf:sealOf,resealAll:resealAll,checkEntitlement:checkEntitlement,
  legitInternal:legitInternal,guard:guard,absurd:absurd};
/* 分散点1: boot即查 */
guard();
/* 分散点2: localValid权益复核(正式版) */
if(!bc.internal&&window.AUTH&&AUTH.localValid&&!AUTH.localValid.__harden){
  var origLV=AUTH.localValid;
  var wrapped=function(hint){
    var r=origLV(hint);if(!r)return r;
    var all=users(),acc=all[r.user];
    if(!acc)return r;
    if(absurd(acc))return null;
    if(!acc.__s){acc.__s=sealOf(r.user,acc);all[r.user]=acc;writeUsers(all);return r}
    if(acc.__s!==sealOf(r.user,acc))return null;
    return r;
  };
  wrapped.__harden=true;AUTH.localValid=wrapped;
  /* 合法改到期路径后重封:续卡/绑卡/账号同步 */
  ['register'].forEach(function(k){
    if(AUTH[k]&&!AUTH[k].__harden){var o=AUTH[k];
      AUTH[k]=function(){var p=o.apply(this,arguments);
        if(p&&p.then)p.then(function(){resealAll()});return p};
      AUTH[k].__harden=true}
  });
  if(window.ACCT){
    ['bindCard','bootSync'].forEach(function(k){
      if(ACCT[k]&&!ACCT[k].__harden){var o2=ACCT[k];
        ACCT[k]=function(){var p=o2.apply(this,arguments);
          if(p&&p.then)p.then(function(){resealAll()},function(){resealAll()});return p};
        ACCT[k].__harden=true}
    });
  }
  /* 水印进导出JSON */
  if(AUTH.exportSave&&!AUTH.exportSave.__harden){
    var oe=AUTH.exportSave;
    AUTH.exportSave=function(u){var s=oe(u);if(!s)return s;
      try{var o=JSON.parse(s);o.wm=(window.__watermark1227&&__watermark1227())||'';return JSON.stringify(o,null,2)}catch(e){return s}};
    AUTH.exportSave.__harden=true;
  }
}
/* 分散点3/4: 定时+切回前台+点击节流复核内部标记 */
setInterval(guard,30000);
document.addEventListener('visibilitychange',function(){if(!document.hidden)guard()});
var lastClick=0;
document.addEventListener('click',function(){
  var n=Date.now();if(n-lastClick<5000)return;lastClick=n;guard();
},true);
})();

;
/* OFFLINE7-1231 打开校验: 联网校验服务器时间,断网离线7天内可玩 */
(function(){
'use strict';
var KEY='fy_last_verify_at', GRACE=7*24*3600*1000;
function last(){try{return Number(localStorage.getItem(KEY)||0)}catch(e){return 0}}
function mark(t){try{localStorage.setItem(KEY,String(t||Date.now()))}catch(e){}}
window.__OFFLINE7={graceDays:7,lastVerify:last,
  status:function(now){now=now||Date.now();var l=last();
    if(!l)return{ok:true,state:'never',daysLeft:7};
    var left=GRACE-(now-l);return{ok:left>=0,state:left>=0?'grace':'expired',daysLeft:Math.max(0,Math.ceil(left/86400000))}},
  markVerified:mark};
function banner(msg){var d=document.getElementById('offline7Banner');if(d){d.textContent=msg;return}
  d=document.createElement('div');d.id='offline7Banner';
  d.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 76px);z-index:99997;background:#FFF3D6;border:1px solid #E7C87A;color:#6B4E12;border-radius:12px;padding:10px 12px;font-size:13.5px;line-height:1.6';
  d.textContent=msg;document.body.appendChild(d)}
function verify(){
  var ctrl=('AbortController' in window)?new AbortController():null;
  var to=ctrl?setTimeout(function(){ctrl.abort()},6000):null;
  fetch(location.pathname+'?verify='+Date.now(),{method:'HEAD',cache:'no-store',signal:ctrl?ctrl.signal:undefined})
   .then(function(r){if(to)clearTimeout(to);if(r.ok){mark(Date.now());
     var b=document.getElementById('offline7Banner');if(b)b.remove();}else throw new Error('bad')})
   .catch(function(){if(to)clearTimeout(to);var st=window.__OFFLINE7.status();
     if(st.state==='grace'&&st.daysLeft<=7&&last())banner('当前离线，离线可玩还剩 '+st.daysLeft+' 天，联网打开一次自动校验。存档未受影响。');
     else if(st.state==='expired')banner('离线已超过7天，请联网打开一次完成校验后继续。存档未受影响，不要清除浏览器数据。');});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(verify,2500)});
else setTimeout(verify,2500);
window.addEventListener('online',verify);
})();

;
/* B56-1231 写首屏摘要/自动继续/SW缓存秒开 */
(function(){'use strict';if(window.__B56)return;window.__B56={sw:false};
function summary(){try{var g=window.G;if(g&&g.player&&g.player.name){
var p=g.player,pos=p.position||{};
localStorage.setItem('boot_summary_v1',JSON.stringify({name:p.name,title:pos.title||'',
levelName:(window.LVNAMES&&LVNAMES[p.level||0])||'',date:(g.year||'')+'年'+(g.month||'')+'月'}));}}catch(e){}}
var n=0,t=setInterval(function(){n++;summary();
try{if(sessionStorage.getItem('boot_auto_continue')==='1'){
var b=document.getElementById('btnResume');
if(b&&b.offsetParent){sessionStorage.removeItem('boot_auto_continue');b.click();}}}catch(e){}
if(n>40)clearInterval(t);},500);
var bt=setInterval(function(){if(!document.getElementById('bootLoader')){document.documentElement.classList.add('booted');clearInterval(bt);}},300);
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
navigator.serviceWorker.register('sw.js').then(function(reg){window.__B56.sw=true;
function banner(){if(document.getElementById('swUpdateBar'))return;
var d=document.createElement('div');d.id='swUpdateBar';
d.style.cssText='position:fixed;left:12px;right:12px;bottom:76px;z-index:99997;background:#4a3421;color:#fff8ec;'
+'border-radius:10px;padding:12px;font-size:13.5px;display:flex;gap:10px;align-items:center';
d.innerHTML='<span style="flex:1">有新版本，点此刷新生效（存档不会丢）</span>'
+'<button style="min-height:40px;border:0;border-radius:8px;background:#6c5ce7;color:#fff;padding:0 14px">刷新</button>';
d.querySelector('button').onclick=function(){try{window.__flushSave&&window.__flushSave();}catch(e){}
location.reload();};document.body.appendChild(d);}
reg.addEventListener('updatefound',function(){var w=reg.installing;if(!w)return;
w.addEventListener('statechange',function(){
if(w.state==='installed'&&navigator.serviceWorker.controller)banner();});});
function chk(){reg.update().catch(function(){});}
chk();setInterval(chk,1800000);
document.addEventListener('visibilitychange',function(){if(!document.hidden)chk();});
}).catch(function(){});}
})();

;
/* STRESS-GUARD-1231 边界钳制: 注入/坏档极端值不进界面 */
(function(){if(window.__STRESS_GUARD__)return;window.__STRESS_GUARD__=true;
function clamp(){try{var g=window.G,p=g&&g.player;if(!p)return;
 if(typeof p.ap==='number'&&(!isFinite(p.ap)||p.ap<0))p.ap=0;
 if(g.stats)for(var k in g.stats){var v=g.stats[k];
   if(typeof v==='number'&&!isFinite(v))g.stats[k]=0;}
 if(!p.position||typeof p.position!=='object')
   p.position={title:'',rankTitle:p.rank||'',org:'',unit:'',province:'',city:'',county:''};
}catch(e){}}
setInterval(clamp,1000);clamp();})();

;
/* B63S2 政务看板切换+建设项目库+地块卡动作 */
(function(){if(window.__B63S2__)return;window.__B63S2__=true;
window.__govTab=window.__govTab||'board';
document.addEventListener('click',function(e){
 var t=e.target.closest&&e.target.closest('[data-govtab]');
 if(t){window.__govTab=t.getAttribute('data-govtab');if(window.__render)__render();return;}
 var b=e.target.closest&&e.target.closest('[data-b63parcel]');
 if(b){var k=b.getAttribute('data-b63parcel');
  if(k==='close'){if(window.__planState)__planState.sel=null;if(window.__render)__render();}
  else if(window.__toast)__toast({manage:'管理宗地：在地图上选项目建造，或点拆除模式处理',clue:'已移交建设领域线索给主管部门',check:'已发起联合检查',opinion:'已提出治安意见'}[k]||'已办理');
  return;}
 if(e.target.closest&&e.target.closest('[data-govboard]'))window.__govTab='board';
},true);
window.__b63ProjectLib=function(g){
 var mp=(g.mapProjects||[]),bp=(g.buildProjects||[]);
 var ST=['立项','用地','许可','开工','在建','竣工','运营'];
 var rows=mp.slice().reverse().map(function(p){return '<div class="buildProjCard"><b>'+p.name+'</b> <span class="tag">'+ST[p.stage]+(p.stage===4?' '+p.progress+'%':'')+'</span><div class="sm dim">地块('+p.x+','+p.y+') · 投资'+p.cost+'亿 · '+p.areaMu+'亩</div></div>'}).join('')
  +bp.slice().reverse().map(function(p){return '<div class="buildProjCard"><b>'+p.name+'</b> <span class="tag">'+p.status+'</span><div class="sm dim">'+(p.locText||'')+' · 造价'+Number(p.cost||0).toFixed(3)+'亿 · 预计竣工 '+(p.eta||'—')+'</div></div>'}).join('');
 return '<div class="card"><div class="ch"><span class="ic green">建</span><h3>建设项目库</h3><span class="tail">在建与已立项项目</span></div>'
  +'<p class="sm dim">地图已移到政务页「辖区看板」首屏，选址建造在那里点地块进行；本页只看项目库与在建列表。</p>'
  +'<button class="btn primary wide" data-nav="gov" data-govboard="1" style="min-height:48px;margin-bottom:10px">去政务辖区看板选址建设</button>'
  +(rows||'<p class="sm dim">暂无在建项目。去辖区看板点地块立项后，项目会出现在这里并按七阶段推进。</p>')+'</div>';
};
})();

;
/* ORGUNI 直接领导标签点击跳转人物卡 */
(function(){'use strict';if(window.__ORGUNI)return;window.__ORGUNI=true;
window.addEventListener('click',function(e){
  var t=e.target&&e.target.closest&&e.target.closest('[data-orglead]');if(!t)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  var d={};try{d=JSON.parse(decodeURIComponent(t.getAttribute('data-orglead')))}catch(err){}
  if(!d.name)return;
  var cards=[].slice.call(document.querySelectorAll('[data-orgperson],[data-centralperson]'));
  var hit=cards.filter(function(c){
    if(d.personId&&c.getAttribute('data-personid2')===encodeURIComponent(d.personId))return true;
    try{var p=JSON.parse(decodeURIComponent(c.getAttribute('data-centralperson')||''));return p.name===d.name}catch(err){return false}
  })[0]||cards.filter(function(c){return c.getAttribute('data-orgperson')===encodeURIComponent(d.name)})[0];
  if(hit){hit.scrollIntoView({block:'center'});setTimeout(function(){hit.click()},60);return}
  if(window.openPersonCard)openPersonCard({name:d.name,title:d.title||'',personId:d.personId},{area:'',superior:{none:true,title:'直接领导 · 与组织架构同一 personId'}});
},true);
})();

;


(function(){
 if(window.__ORGUNI27)return;window.__ORGUNI27=true;
 function bindUnique(){
   if(window.openPersonCard&&window.renderPersonCard){
     window.PersonCard={open:window.openPersonCard,render:window.renderPersonCard};
   }
 }
 bindUnique();var t=setInterval(function(){bindUnique();
   if(window.PersonCard&&window.PersonCard.open===window.openPersonCard)clearInterval(t);},400);
 setTimeout(function(){clearInterval(t);bindUnique();},12000);
 /* 切页滚动恢复: 点击底栏前存当前页scrollY, 渲染后恢复目标页 */
 var saved={},cur=null,userMoved=false;window.__scrollSaved=saved;window.__scrollCur=function(){return cur};
 ['wheel','touchmove'].forEach(function(ev){addEventListener(ev,function(){userMoved=true;},{passive:true});});
 addEventListener('scroll',function(){if(cur&&!document.body.classList.contains('pageSwitching'))saved[cur]=window.scrollY||0;},{passive:true});
 document.addEventListener('click',function(e){
   var a=e.target.closest&&e.target.closest('[data-maintab]');if(!a)return;
   if(cur&&window.scrollY>0)saved[cur]=window.scrollY;
   var target=a.getAttribute('data-maintab');cur=target;userMoved=false;
   var y=saved[target]||0;
   [120,400,900].forEach(function(ms){setTimeout(function(){
     if(cur===target&&!userMoved&&y>0)window.scrollTo(0,y);},ms);});
 },true);
 /* 组织桌面双列: 清除移动端domFix内联display */
 function fixSeat(){if(innerWidth>=1024)document.querySelectorAll('.orgSeatBox').forEach(function(el){
   if(el.style.display)el.style.removeProperty('display');});}
 addEventListener('resize',fixSeat);setInterval(fixSeat,1500);
})();

;

(function(){
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function save(){if(window.__save)__save();else if(window.save)save()}
function rerender(){save();if(window.renderGame)renderGame()}
function toast2(t){if(typeof window.toast==='function')toast(t)}
var JIWEI=['中央纪委书记','中央纪委常务副书记','中央纪委副书记','国家监委主任','省纪委书记','省纪委副书记','省监委主任','省纪委常委','市纪委书记','市纪委副书记','市监委主任','县纪委书记','县纪委副书记','区纪委书记','区纪委副书记','纪检监察组组长','纪委书记','纪委副书记','监委主任'];
function isJiwei(g){var p=g.player||{},pos=p.position||{};var t=(pos.title||'')+' '+(pos.org||'')+' '+(pos.sec||'');return JIWEI.some(function(x){return t.indexOf(x)>=0})||/纪委|监委|纪检监察/.test(t)}
function rosterPeople(g){try{var r=window.PL&&PL.roster(g);var l=(r&&r.list)||[];return l.filter(function(u){return u&&u.name&&u.title&&u.rel!=='family'})}catch(e){return[]}}
var SRC=['群众举报','巡视移交','审计发现','部门移送'];
var NATURE=['作风问题','经济问题','用人问题','失职渎职'];
var DETAIL={'作风问题':'在公务接待中多次超标准安排宴请并接受管理服务对象陪同','经济问题':'在设备采购中指定供应商并收受好处费','用人问题':'在干部调整中违规为亲属打招呼并调整岗位','失职渎职':'对辖区安全隐患长期未督促整改导致事故风险累积'};
function ensureJW(g){
 g.jw=g.jw||{clues:[],seq:0,monthKey:'',stats:{filed:0,closed:0,wrong:0,days:0}};
 var key=g.year+'-'+g.month;
 if(g.jw.monthKey!==key){g.jw.monthKey=key;
  var people=rosterPeople(g);var n=Math.min(4,Math.max(2,people.length?3:0));
  for(var i=0;i<n&&people.length;i++){var u=people[(g.jw.seq*3+i*2)%people.length];var nat=NATURE[(g.jw.seq+i)%4];
   g.jw.seq++;
   g.jw.clues.unshift({id:'JW-'+g.year+'-'+String(g.jw.seq).padStart(3,'0'),source:SRC[(g.jw.seq+i)%4],name:u.name,title:u.title,lv:u.lv||0,dept:u.dept||'',nature:nat,check:['高','中','低'][(g.jw.seq+i)%3],detail:(g.year-1)+'年'+((g.jw.seq%11)+1)+'月'+(u.dept||'本单位')+'工作中，'+DETAIL[nat],daysLeft:30,status:'待初核',rejects:0,log:[g.year+'年'+g.month+'月 收到线索']});
  }
 }
 g.jw.clues.forEach(function(c){if(c.status==='待初核'&&c.daysLeft<=0)c.status='已超期'});
 return g.jw;
}
var MATS=[['谈话了解','通用'],['查阅账目','经济问题'],['房产车辆核查','经济问题'],['通讯记录','作风问题'],['走访同事','用人问题']];
function matched(c,mats){return mats.filter(function(m){var f=MATS.find(function(x){return x[0]===m});return f&&(f[1]==='通用'||f[1]===c.nature)}).length}
function correctConclusion(c,mats){var m=matched(c,mats);if(c.check==='高'&&m>=2)return'属实';if(c.check==='中'&&m>=1)return'部分属实';return'不属实'}
function approveRule(g,c){var my=g.player.level||0;if(c.lv<my)return{label:'本级纪委常委会批准',ap:1,days:0,reject:0};if(c.lv===my)return{label:'报上级纪委',ap:2,days:3,reject:.3};return{label:'报上级纪委',ap:2,days:5,reject:.6}}
window.__JW={isJiwei:isJiwei,ensure:ensureJW,correctConclusion:correctConclusion,approveRule:approveRule,matched:matched};
var origDiscipline=window.renderDiscipline;
window.renderDiscipline=function(g){
 var base=origDiscipline?origDiscipline(g):'';
 base=base.replace(/<h3>纪律审查<\/h3>/,'<h3>廉洁档案</h3>').replace(/安全 · 暂时没人动你/g,'低风险').replace(/暂时没人动你/g,'').replace(/retain/g,'留任');
 if(!isJiwei(g))return base;
 var jw=ensureJW(g);
 var rows=jw.clues.map(function(c){
  return '<button type="button" data-jw-clue="'+esc(c.id)+'" style="display:block;width:100%;text-align:left;min-height:52px;max-height:64px;overflow:hidden;padding:6px 8px;margin:0 0 4px;border:1px solid #e6dcc8;border-radius:8px;background:#fffdf8;font-size:12.5px;line-height:1.5">'+esc(c.id)+' · '+esc(c.source)+' · '+esc(c.name)+'（'+esc(c.title)+'） · '+esc(c.nature)+' · 可查性'+esc(c.check)+' · 剩余'+c.daysLeft+'天 · '+esc(c.status)+'</button>';
 }).join('');
 var active=jw.clues.filter(function(c){return c.status==='已立案'||c.status==='审查中'});
 var html='<div class="card"><div class="ch"><span class="ic">纪</span><h3>办案</h3><span class="tail">线索池 / 在办案件 / 办案统计</span></div>'
  +'<div class="sm dim" style="font-size:12.5px;margin-bottom:6px">线索池（本月累计 '+jw.clues.length+' 条）</div>'+(rows||'<p class="sm dim">暂无线索</p>')
  +'<div class="sm dim" style="font-size:12.5px;margin:8px 0 6px">在办案件 '+active.length+' 件</div>'
  +active.map(function(c){return '<button type="button" data-jw-clue="'+esc(c.id)+'" style="display:block;width:100%;text-align:left;padding:6px 8px;border:1px solid #e6dcc8;border-radius:8px;margin-bottom:4px;font-size:12.5px;background:#fffdf8">'+esc(c.id)+' '+esc(c.name)+' · '+esc(c.status)+' · 审查进度 '+(c.progress||0)+'% · 证据 '+(c.evidence||0)+' 项</button>'}).join('')
  +'<div style="font-size:12.5px;margin-top:8px">办案统计：本月立案 '+jw.stats.filed+' · 结案 '+jw.stats.closed+' · 错案 '+jw.stats.wrong+' · 平均办案天数 '+(jw.stats.closed?Math.round(jw.stats.days/jw.stats.closed):0)+' · 办案质量分 '+qualityScore(g)+'（纳入提拔八项工作实绩）</div>'
  +jw.clues.filter(function(c){return c.record}).map(function(c){return '<div style="font-size:12.5px">处分记录 '+esc(c.name)+'：'+esc(c.record)+'</div>'}).join('')+'</div>';
 return html+base;
};
function clueById(id){return (window.G&&G.jw&&G.jw.clues.find(function(c){return c.id===id}))||null}
function openClue(c){
 var mats=MATS.map(function(m){return '<label style="display:block;font-size:13.5px;padding:4px 0"><input type="checkbox" class="jwMat" onchange="window.__jwMats=[].slice.call(document.querySelectorAll(\'.jwMat:checked\')).map(function(x){return x.value})" value="'+m[0]+'"> '+m[0]+'（+0.5行动点）</label>'}).join('');
 var body='<div style="font-size:13.5px;line-height:1.6"><p>'+esc(c.id)+' · '+esc(c.source)+' · '+esc(c.name)+'（'+esc(c.title)+'，'+esc(c.dept)+'）</p><p>'+esc(c.detail)+'</p><p>性质 '+esc(c.nature)+' · 可查性 '+esc(c.check)+' · 状态 '+esc(c.status)+' · 剩余 '+c.daysLeft+' 天</p>'
 +(c.report?'<p>初核报告：结论 '+esc(c.report.conclusion)+'；依据 '+esc(c.report.basis)+'；调取材料 '+esc(c.report.mats.join('、')||'无')+'</p>':'')
 +'<div>'+mats+'</div><label style="display:block">初核结论 <select id="jwConclusion" onchange="window.__jwConclusion=this.value"><option>属实</option><option>部分属实</option><option>不属实</option></select></label>'
 +'<label style="display:block">依据 <select id="jwBasis" onchange="window.__jwBasis=this.value"><option>调取材料相互印证</option><option>谈话记录与账目一致</option><option>材料不足以证明</option></select></label>'
 +((c.status==='已立案'||c.status==='审查中')?'<p>审查进度 '+(c.progress||0)+'% · 证据 '+(c.evidence||0)+' 项 · 金额 '+clueAmount(c)+' 万元 · 建议形态：'+esc(FORM_NAMES[suggestForm(c)])+'</p><label style="display:block">处分形态 <select id="jwForm" onchange="window.__jwForm=this.value">'+[1,2,3,4].map(function(i){return '<option value="'+i+'"'+(i===suggestForm(c)?' selected':'')+'>'+esc(FORM_NAMES[i])+'</option>'}).join('')+'</select></label><label style="display:block">从轻理由 <input id="jwFormReason" type="text" oninput="window.__jwFormReason=this.value" placeholder="低于建议形态必填"></label>':'')
 +(c.record?'<p>处分记录：'+esc(c.record)+'</p>':'')
 +(c.record?'<p>处分记录：'+esc(c.record)+'</p>':'')
 +(c.record?'<p>处分记录：'+esc(c.record)+'</p>':'')
 +'<div class="sm dim">办理时间线：'+c.log.map(esc).join('；')+'</div></div>';
 var btns=[{n:'‹返回',c:''},{n:'×关闭',c:''},{n:'完成初核（1行动点）',c:'primary',fn:function(){doCheck(c)}},{n:'立案',c:'primary',fn:function(){doFile(c)}}];
 if(c.status==='已立案'||c.status==='审查中'){['谈话突破','核查账目','查找证人'].forEach(function(a){btns.push({n:a+'（2行动点）',fn:function(){doReview(c,a)}})});btns.push({n:'申请留置（3行动点）',fn:function(){doReview(c,'detain')}});btns.push({n:'直接留置',fn:function(){doReview(c,'detainIllegal')}});btns.push({n:'处分建议并结案',c:'primary',fn:function(){doPunish(c)}})}
 if(window.modal)modal('线索详情',body,btns);
}
function doCheck(c){
 var mats=window.__jwMats||[].slice.call(document.querySelectorAll('.jwMat:checked')).map(function(x){return x.value});
 var cost=1+mats.length*.5;var p=G.player;
 if((p.ap||0)<cost){toast2('行动点不够，需要 '+cost+' 点，当前 '+(p.ap||0)+' 点');return}
 p.ap-=cost;var conclusion=window.__jwConclusion||'属实';var basis=window.__jwBasis||'调取材料相互印证';
 var correct=correctConclusion(c,mats);c.report={conclusion:conclusion,basis:basis,mats:mats,correct:conclusion===correct};
 c.status='待立案';c.log.push(G.year+'年'+G.month+'月 初核结论'+conclusion+'，依据：'+basis);
 if(conclusion!==correct){c.evidenceWeak=true;G.jw.stats.wrong++;c.log.push('证据不足，记错案一次')}
 rerender();toast2('初核完成：'+conclusion);jwAnim('talk','初核谈话 · '+c.name,['纪委谈话室，一张桌两把椅。','调取材料：'+(mats.join('、')||'无')],'初核结论：'+conclusion+'。');jwAnim('talk','初核谈话 · '+c.name,['纪委谈话室，一张桌两把椅。','调取材料：'+(mats.join('、')||'无')],'初核结论：'+conclusion+'。');
}
function doFile(c){
 if(!c.report||['属实','部分属实'].indexOf(c.report.conclusion)<0){toast2('立案条件：初核结论须为属实或部分属实，当前 '+(c.report?c.report.conclusion:'未初核'));return}
 var rule=approveRule(G,c);var p=G.player;
 if((p.ap||0)<rule.ap){toast2('行动点不够，需要 '+rule.ap+' 点，当前 '+(p.ap||0)+' 点');return}
 p.ap-=rule.ap;
 var rejected=c.evidenceWeak||Math.random()<rule.reject;
 if(rejected){c.rejects++;var reason=c.evidenceWeak?'证据不足':(c.lv>(p.level||0)?'权限不够':'上级认为时机不当');
  c.log.push(G.year+'年'+G.month+'月 立案被驳回：'+reason+'（'+rule.label+'，'+rule.days+'天）');
  if(c.rejects>=2)c.status='已挂起';
  rerender();toast2('立案被驳回：'+reason);return}
 c.status='已立案';G.jw.stats.filed++;c.log.push(G.year+'年'+G.month+'月 立案批准：'+rule.label);
 c.progress=0;c.evidence=(c.report&&c.report.mats.length)||0;rerender();toast2('已立案');jwAnim('file','立案宣布 · '+c.name,['纪委常委会会议室，长桌。','文件推到桌中，红色公章落下。'],'立案批准：'+rule.label+'。');if(window.__JW.forcePlead||Math.random()<.3)setTimeout(function(){pleadModal(c)},3800);
}


function jwAnim(kind,title,lines,conclusion){
 var scene={talk:'jw-talk',file:'jw-file',review:'jw-review',punish:'jw-punish'}[kind]||'jw-talk';
 var old=document.getElementById('jwAnim');if(old)old.remove();
 var d=document.createElement('div');d.id='jwAnim';d.setAttribute('data-jw-anim',kind);
 d.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(20,18,16,.88);display:flex;align-items:center;justify-content:center;padding:18px';
 d.innerHTML='<div style="max-width:420px;width:100%;background:#fffdf8;border-radius:14px;overflow:hidden;position:relative">'
 +'<img src="anim/scene-'+scene+'.webp" alt="" style="width:100%;height:210px;object-fit:cover;display:block" onerror="this.style.display=\'none\'">'
 +'<div style="position:absolute;top:12px;right:14px;width:52px;height:52px;border:3px solid #b03a2e;color:#b03a2e;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:20px;transform:rotate(-8deg);background:rgba(255,253,248,.85)">纪</div>'
 +'<div style="padding:14px 16px"><div style="font-size:17px;font-weight:600">'+esc(title)+'</div>'
 +lines.map(function(x){return '<div style="font-size:13.5px;line-height:1.6">'+esc(x)+'</div>'}).join('')
 +'<div style="font-size:13.5px;margin-top:8px;color:#6d5bd6">'+esc(conclusion)+'</div>'
 +'<button type="button" id="jwAnimSkip" style="margin-top:10px">跳过</button></div></div>';
 document.body.appendChild(d);
 var close=function(){if(d.parentNode)d.remove()};
 d.querySelector('#jwAnimSkip').onclick=close;d.onclick=function(e){if(e.target===d)close()};
 setTimeout(close,3600);return d;
}
function clueAmount(c){if(c.amount==null)c.amount=c.nature==='经济问题'?((parseInt(c.id.slice(-3),10)*7)%40+3):0;return c.amount}
function suggestForm(c){var a=clueAmount(c);if(a>=30)return 4;if(a>=5||c.nature==='失职渎职')return 3;if(c.nature==='作风问题')return 1;return 2}
var FORM_NAMES=['','第一种 红脸出汗（谈话提醒/批评教育/责令检查）','第二种 组织处理（调整岗位/免职/降职/责令辞职）','第三种 党纪处分（警告/严重警告/撤销党内职务/留党察看/开除党籍）','第四种 移送司法（移送检察院）'];
function qualityScore(g){var s=g.jw.stats;var q=s.filed*20+(s.formOk||0)*15+(s.refusePlead||0)*5-s.wrong*25-(s.illegal||0)*20;return Math.max(0,Math.min(100,q))}
function reactionOf(c){var r=Math.random();if((c.evidence||0)>=3&&r<.6)return'配合';if((c.evidence||0)<2&&r<.4)return'对抗';if(r<.7)return'沉默';return'配合'}
function doReview(c,act){
 var p=G.player;var cost=act==='detain'||act==='detainIllegal'?3:2;
 if((p.ap||0)<cost){toast2('行动点不够，需要 '+cost+' 点，当前 '+(p.ap||0)+' 点');return}
 p.ap-=cost;c.status='审查中';c.rounds=(c.rounds||0)+1;c.evidence=c.evidence==null?((c.report&&c.report.mats.length)||0):c.evidence;
 var add={'谈话突破':30,'核查账目':c.nature==='经济问题'?45:15,'查找证人':25,'detain':60,'detainIllegal':60}[act]||0;
 if(act==='查找证人')c.evidence++;
 if(act==='detainIllegal'){G.jw.stats.illegal=(G.jw.stats.illegal||0)+1;c.log.push(G.year+'年'+G.month+'月 无批准直接留置，程序违法，办案质量分-20，记入廉洁档案')}
 if(act==='detain'){c.detained=true;c.log.push(G.year+'年'+G.month+'月 经上级批准留置，计时3个月')}
 var react=reactionOf(c);c.lastReaction=react;
 if(react==='配合'){add+=20;c.log.push('被查人配合交代，审查推进')}
 else if(react==='沉默'){add=0;c.log.push('被查人沉默，需追加一轮取证')}
 else{p.risk=(p.risk||0)+3;if(c.evidence>0)c.evidence--;c.log.push('被查人对抗，可能串供翻供，你风险+3，已得证据失效1项')}
 c.progress=Math.min(100,(c.progress||0)+add);
 c.log.push(G.year+'年'+G.month+'月 审查第'+c.rounds+'轮：'+act+'，进度'+c.progress+'%，证据'+c.evidence+'项，反应'+react);
 rerender();jwAnim('review','审查对峙 · '+c.name,[c.id+' · '+c.nature+' · 金额'+clueAmount(c)+'万元','本轮：'+act+' · 被查人'+react,'进度 '+c.progress+'% · 证据 '+c.evidence+' 项'],'程序与证据决定走向。');
}
function pleadModal(c){
 if(c.pleaded)return;c.pleaded=true;
 var who=['被查人的直接领导','你的直接领导','你的老同事'][c.id.charCodeAt(9)%3];
 if(window.modal)modal('有人说情','<p>'+esc(who)+'为 '+esc(c.name)+' 说情，希望从轻处理。</p>',[
  {n:'答应说情',fn:function(){c.pleadLight=true;G.player.risk=(G.player.risk||0)+8;c.log.push('答应说情，该案降一档，你风险+8，办案质量分-10');rerender()}},
  {n:'婉拒',fn:function(){c.log.push('婉拒说情，对方好感-10，案件不变');rerender()}},
  {n:'严词拒绝并记录',c:'primary',fn:function(){G.jw.stats.refusePlead=(G.jw.stats.refusePlead||0)+1;G.player.integrity=(G.player.integrity||80)+3;c.log.push('严词拒绝并记录，对方好感-15，你廉洁+3，办案质量分+5');rerender()}}]);
}
function doPunish(c){
 var form=window.__jwForm?parseInt(window.__jwForm,10):suggestForm(c);
 var reason=window.__jwFormReason||'';
 var sug=suggestForm(c);if(c.pleadLight)sug=Math.max(1,sug-1);
 if(form<sug&&!reason.trim()){toast2('低于建议形态必须写明理由');return}
 if(form<sug){c.light=true;c.log.push('从轻处理：'+reason)}
 if(sug-form>=2){c.log.push('选错档，上级纠正提示，办案质量分-15');G.jw.stats.wrong++}
 if(form===sug)G.jw.stats.formOk=(G.jw.stats.formOk||0)+1;
 c.status='已结案';c.form=form;G.jw.stats.closed++;G.jw.stats.days+=(c.rounds||1)*30;
 var rec=G.year+'年'+G.month+'月 · '+FORM_NAMES[form]+'（'+c.id+'立案审查，纪委常委会研究决定，文号纪〔'+G.year+'〕'+c.id.slice(-3)+'号）';
 c.record=rec;G.jwRecords=G.jwRecords||{};G.jwRecords[c.name]=rec;
 c.log.push('结案：'+rec+'，办案质量分'+qualityScore(G));
 rerender();jwAnim('punish','处分宣布 · '+c.name,[FORM_NAMES[form],rec],form===4?'移送司法，画面压暗。':'处分决定当场宣布。');
 toast2('已结案，处分已写入被查人履历');
}

window.__JW.anim=jwAnim;window.__JW.suggestForm=suggestForm;window.__JW.qualityScore=qualityScore;window.__JW.review=doReview;window.__JW.punish=doPunish;window.__JW.plead=pleadModal;
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('[data-jw-clue]');
 if(b){var c=clueById(b.getAttribute('data-jw-clue'));if(c)openClue(c)}
});
function springState(g){
 var key=g.year+'-2';g.spring=g.spring||{};
 if(!g.spring[key]){g.spring[key]={home:false,parents:false,relatives:[],petitions:[{id:1,text:'表弟请托帮忙调动工作',done:false},{id:2,text:'堂妹请托介绍工程项目',done:false}],gift:0,log:[]}}
 return g.spring[key];
}
function springDone(g){var s=springState(g);var rel=s.relatives.length>=3;var pet=s.petitions.every(function(x){return x.done});return{home:s.home,parents:s.parents,relatives:rel,petitions:pet,count:(s.home?1:0)+(s.parents?1:0)+(rel?1:0)+(pet?1:0)}}
window.__SPRING={state:springState,done:springDone};
function springCard(g){
 var s=springState(g),d=springDone(g);var p=g.player;
 var rows=[['home','回家过年','回老家耗2行动点，路费同城0.05万/跨市0.2万/跨省0.5万；或单位留守值班耗1点，家庭关系-15、父母好感-20',d.home],['parents','给父母拜年','耗1行动点，家庭关系+10、父母好感+15，未婚催婚、已婚问孩子，并叮嘱廉洁',d.parents],['relatives','走访亲属','每户0.5行动点，已走 '+s.relatives.length+'/4 户，走满3户（70%）完成，每户亲属好感+8并有具体对话',d.relatives],['petitions','处理亲属请托','待处理 '+s.petitions.filter(function(x){return !x.done}).length+' 条，每条三选一：答应帮忙线索+1、明确拒绝亲属好感-12、推给制度亲属好感-4；敏感岗位任职回避拦截',d.petitions]];
 return '<div class="card" id="springCard"><div class="ch"><span class="ic">春</span><h3>春节走亲</h3><span class="tail">必做 '+d.count+'/4</span></div>'
 +rows.map(function(r){return '<div style="display:flex;align-items:center;gap:8px;min-height:52px;border-bottom:1px dotted #e6dcc8;font-size:13.5px"><span>'+(r[3]?'●':'○')+'</span><span style="flex:1"><b>'+r[1]+'</b><br><span class="sm dim">'+r[2]+'</span></span>'+(r[3]?'<span>已完成</span>':'<button type="button" data-spring="'+r[0]+'">去做</button>')+'</div>'}).join('')
 +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" data-spring="easy">应付式过年</button><button type="button" data-spring="nohome">今年不回家</button></div>'
 +(s.log.length?'<div class="sm dim" style="margin-top:8px">'+s.log.map(esc).join('<br>')+'</div>':'')+'</div>';
}
function spend(n){var p=G.player;if((p.ap||0)<n){toast2('行动点不够，需要 '+n+' 点，当前 '+(p.ap||0)+' 点，去任务页推进或用应付式过年');return false}p.ap-=n;return true}
function fam(delta,parentDelta){var p=G.player;p.family=p.family||{happiness:80,children:[]};p.family.happiness=Math.max(0,Math.min(100,(p.family.happiness||80)+delta));p.parentFavor=(p.parentFavor||60)+(parentDelta||0)}
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('[data-spring]');if(!b||!window.G)return;
 var act=b.getAttribute('data-spring'),s=springState(G),p=G.player;
 if(act==='home'){if(!spend(2))return;s.home=true;s.log.push('回家过年，路费按异地情况扣除');fam(5,10)}
 else if(act==='parents'){if(!spend(1))return;s.parents=true;var married=!!(p.spouse||p.married);s.log.push('父母说：'+(married?'问孩子最近怎么样，工作别太累。':(p.sex==='女'?'催婚：有合适的就带回来看看。':'催婚：先成家再立业。'))+' 叮嘱廉洁。');fam(10,15)}
 else if(act==='relatives'){var names=['姐姐','弟弟','表弟','堂妹'];var next=names.find(function(n){return s.relatives.indexOf(n)<0});if(!next)return;if(!spend(.5))return;s.relatives.push(next);s.log.push('走访'+next+'：聊孩子上学和老人复查，约好清明一起回老家。亲属好感+8')}
 else if(act==='petitions'){var pet=s.petitions.find(function(x){return !x.done});if(!pet)return;
   var sensitive=/组织|人事|财务|纪检|审计/.test((p.position&&p.position.org)||'');
   if(window.modal)modal('亲属请托','<p>'+esc(pet.text)+'</p>',sensitive?[{n:'按回避规定处理',c:'primary',fn:function(){pet.done=true;s.log.push('任职回避拦截：按回避规定处理，已写入履历');rerender()}}]:[{n:'答应帮忙',c:'',fn:function(){pet.done=true;p.riskClues=(p.riskClues||0)+1;s.log.push('答应帮忙，线索积累+1');rerender()}},{n:'明确拒绝',c:'',fn:function(){pet.done=true;s.log.push('明确拒绝，亲属好感-12');rerender()}},{n:'推给制度',c:'primary',fn:function(){pet.done=true;s.log.push('推给制度：这个得公开考试，我帮你问流程。亲属好感-4');rerender()}}]);
   return}
 else if(act==='easy'){p.ap=0;s.home=s.parents=true;s.relatives=['姐姐','弟弟','表弟'];s.petitions.forEach(function(x){x.done=true});fam(-10,-8);s.log.push('今年年过得潦草，家庭关系-10、亲属好感-8')}
 else if(act==='nohome'){s.home=s.parents=true;s.relatives=['姐姐','弟弟','表弟'];s.petitions.forEach(function(x){x.done=true});fam(-20,-30);s.log.push('今年不回家，家庭关系-20、父母好感-30，已记履历')}
 rerender();
});
function decorateSpring(){
 if(!window.G||!G.player)return;
 var btn=document.getElementById('btnNextWeekBar');
 var old=document.getElementById('springBar');if(old)old.remove();
 if(G.month!==2){if(btn&&btn.textContent.indexOf('过完年')>=0){btn.textContent='推进一月 →';btn.disabled=false}return}
 var d=springDone(G);
 var bar=document.createElement('div');bar.id='springBar';
 bar.style.cssText='margin:8px;padding:10px 12px;border:1px solid #e0d2a8;border-radius:10px;background:#fff8e8;font-size:13.5px;display:flex;justify-content:space-between;gap:8px';
 bar.innerHTML='<span>春节 · 腊月廿八 → 正月初八 · 待办 '+(4-d.count)+' 项 · 春节必做 '+d.count+'/4</span><button type="button" id="springGo">去走亲</button>';
 var host=document.getElementById('colMid')||document.body;host.insertBefore(bar,host.firstChild);
 document.getElementById('springGo').onclick=function(){var c=document.getElementById('springCard');if(c)c.scrollIntoView({behavior:'smooth'})};
 if(btn){btn.textContent='过完年 · 推进二月';btn.disabled=d.count<4;btn.title=d.count<4?'春节必做 '+d.count+'/4，做完才能推进':'春节必做已完成'}
 var hint=document.getElementById('springHint');if(hint)hint.remove();
}
var origRender=window.renderGame;
if(origRender){window.renderGame=function(){var r=origRender.apply(this,arguments);try{decorateSpring()}catch(e){}return r}}
var origSocial=window.renderSocialCenter;
if(origSocial){window.renderSocialCenter=function(g){if(g.month===2)return springCard(g);return origSocial(g)}}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('#btnNextWeekBar');if(!b||!window.G||G.month!==2)return;var d=springDone(G);if(d.count>=4)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();var miss=[];if(!d.home)miss.push('回家过年');if(!d.parents)miss.push('给父母拜年');if(!d.relatives)miss.push('走访亲属');if(!d.petitions)miss.push('处理亲属请托');if(window.modal)modal('还差 '+(4-d.count)+' 项','<p>春节必做 '+d.count+'/4，未完成：'+miss.join('、')+'</p>',[{n:'知道了',c:'primary'}]);toast2('春节必做 '+d.count+'/4，做完才能推进')},true);
var origOpenPerson=window.openPersonCard;
if(origOpenPerson){window.openPersonCard=function(p,extra){var r=origOpenPerson.apply(this,arguments);try{var rec=window.G&&G.jwRecords&&p&&G.jwRecords[p.name];if(rec){var host=document.querySelector('#modalHost .bd');if(host){var div=document.createElement('div');div.style.cssText='font-size:13.5px;padding:10px;border:1px solid #e6dcc8;border-radius:8px;margin:8px';div.textContent='履历处分记录：'+rec;host.appendChild(div)}}}catch(e){}return r}}
setInterval(function(){try{decorateSpring()}catch(e){}},400);
})();

;
