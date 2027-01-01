
/* ===== 动画统一文件语言: 红头/文号/落款/圆形印章(弧排机关名+五角星+轻微旋转)/米白纸面
   + 入党宣誓/转正决议/结婚登记动画(原创SVG,可跳过,尊重三档动效与减弱动态) ===== */
(function () {
  'use strict';
  function esc(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function hash(x) { var h = 2166136261; x = String(x);
    for (var i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h); }
  function motionOf(g) {
    try { if (window.CAREER && CAREER.motion) return CAREER.motion(); } catch (e) {}
    return (g && g.settings && g.settings.motion) || 'full';
  }
  function css() {
    if (document.getElementById('animDocCss')) return;
     
    
    
  }
  function seal(organ, size) {
    var name = String(organ || '党委组织部').replace(/文件$/, '');
    var id = 'sealArc' + hash(name) % 100000;
    var chars = name.split('');
    return '<svg class="animSeal" ' + (size ? 'style="width:' + size + 'px;height:' + size + 'px" ' : '')
      + 'viewBox="0 0 100 100" role="img" aria-label="' + esc(name) + '印章">'
      + '<defs><path id="' + id + '" d="M13,52 A37,37 0 0 1 87,52"/></defs>'
      + '<circle cx="50" cy="50" r="47" fill="none" stroke="#C0271B" stroke-width="3"/>'
      + '<circle cx="50" cy="50" r="41" fill="none" stroke="#C0271B" stroke-width="1"/>'
      + '<text font-size="' + (chars.length > 10 ? 10.5 : 12.5) + '" fill="#C0271B" letter-spacing="2" '
      + 'font-family="Songti SC,SimSun,serif"><textPath href="#' + id + '" startOffset="50%" text-anchor="middle">'
      + esc(name) + '</textPath></text>'
      + '<path d="M50 34 L54.7 45.2 L66.7 45.6 L57.2 52.8 L60.6 64.4 L50 57.6 L39.4 64.4 '
      + 'L42.8 52.8 L33.3 45.6 L45.3 45.2 Z" fill="#C0271B"/></svg>';
  }
  /* 党徽意象: 镰刀+锤头(金色), 绝不可画成五角星。s=半径量级 */
  function emblem(cx, cy, s, color) {
    var c = color || '#E8C86A';
    return '<g transform="translate(' + cx + ',' + cy + ') scale(' + (s / 20) + ')" '
      + 'aria-label="党徽（镰刀锤头）">'
      /* 镰刀: 月牙形刀身, 开口朝右上, 刀柄下垂 */
      + '<path d="M-15,13 A19,19 0 1,1 14,-14 A14.5,14.5 0 1,0 -8,10 Z" fill="' + c + '"/>'
      + '<path d="M-15,13 L-19,19 L-14,21 L-9,14 Z" fill="' + c + '"/>'
      /* 锤头: 锤柄斜穿镰刀, 锤头在右上 */
      + '<path d="M-4,17 L11,-6 L15,-3 L0,20 Z" fill="' + c + '"/>'
      + '<path d="M4,-13 L20,-5 L16,3 L0,-5 Z" fill="' + c + '"/>'
      + '<path d="M4,-13 L8,-15 L20,-5 L16,3 L13,1 L6,-6 Z" fill="' + c + '" opacity=".85"/>'
      + '</g>';
  }
  /* 人物: 原点在腰部, 头约-52。opt{fist举右拳,female,skin,hair,tie} */
  function person(x, y, s, suit, opt) {
    opt = opt || {};
    var skin = opt.skin || '#E8B98F', hair = opt.hair || '#2B2B2B';
    var armL = '<path d="M-13,-38 Q-20,-22 -18,-4" stroke="' + suit + '" stroke-width="9" fill="none" stroke-linecap="round"/>'
      + '<circle cx="-18" cy="-1" r="4.6" fill="' + skin + '"/>';
    var armR = opt.fist
      ? '<path d="M13,-38 Q24,-34 25,-46" stroke="' + suit + '" stroke-width="9" fill="none" stroke-linecap="round"/>'
        + '<path d="M25,-46 L26,-60" stroke="' + suit + '" stroke-width="8" stroke-linecap="round"/>'
        + '<circle cx="26" cy="-64" r="6" fill="' + skin + '"/>'
        + '<path d="M21,-66 Q26,-70 31,-66" stroke="' + skin + '" stroke-width="3" fill="none"/>'
      : '<path d="M13,-38 Q20,-22 18,-4" stroke="' + suit + '" stroke-width="9" fill="none" stroke-linecap="round"/>'
        + '<circle cx="18" cy="-1" r="4.6" fill="' + skin + '"/>';
    var torso = opt.female
      ? '<path d="M-13,-42 Q0,-48 13,-42 L17,2 Q0,7 -17,2 Z" fill="' + suit + '"/>'
        + '<path d="M-6,-44 Q0,-38 6,-44 L4,-34 Q0,-31 -4,-34 Z" fill="' + skin + '"/>'
        + '<circle cx="0" cy="-36" r="2.2" fill="#E8C86A"/>'
      : '<path d="M-14,-42 Q0,-48 14,-42 L12,2 L-12,2 Z" fill="' + suit + '"/>'
        + '<path d="M-5,-45 L0,-34 L5,-45 L3,-18 L-3,-18 Z" fill="#F7F2E7"/>'
        + '<path d="M-7,-46 L0,-33 L-2,-16 L-9,-30 Z M7,-46 L0,-33 L2,-16 L9,-30 Z" fill="' + suit + '" opacity=".92"/>'
        + '<path d="M0,-42 L-2.4,-36 L0,-24 L2.4,-36 Z" fill="' + (opt.tie || '#8E2A20') + '"/>'
        + '<circle cx="-8" cy="-24" r="1.6" fill="#D8CDB8"/><circle cx="-8" cy="-14" r="1.6" fill="#D8CDB8"/>';
    var head = '<rect x="-4" y="-50" width="8" height="9" fill="' + skin + '"/>'
      + '<ellipse cx="0" cy="-58" rx="10.5" ry="11.5" fill="' + skin + '"/>'
      + '<circle cx="-10.5" cy="-57" r="2.6" fill="' + skin + '"/><circle cx="10.5" cy="-57" r="2.6" fill="' + skin + '"/>'
      + (opt.female
        ? '<path d="M-11,-58 Q-12,-72 0,-72 Q12,-72 11,-58 Q11,-66 4,-67 Q-6,-68 -11,-58 Z" fill="' + hair + '"/>'
          + '<circle cx="0" cy="-73" r="5" fill="' + hair + '"/>'
          + '<path d="M-11,-60 L-12,-46 L-8,-46 L-8,-62 Z M11,-60 L12,-46 L8,-46 L8,-62 Z" fill="' + hair + '"/>'
        : '<path d="M-10.5,-60 Q-10,-71 0,-71 Q10,-71 10.5,-60 Q6,-66 -2,-65 Q-8,-64 -10.5,-60 Z" fill="' + hair + '"/>')
      + '<circle cx="-3.6" cy="-57" r="1.15" fill="#3A2E28"/><circle cx="3.6" cy="-57" r="1.15" fill="#3A2E28"/>'
      + '<path d="M-3,-50 Q0,-48.4 3,-50" stroke="#A96A4E" stroke-width="1.4" fill="none" stroke-linecap="round"/>';
    return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')">'
      + armL + torso + armR + head + '</g>';
  }
  /* 听众席: 椅背+后脑/肩背纵深, 中间留过道 */
  function audience(rows, y0, w) {
    w = w || 380;
    var out = '', hairs = ['#2B2B2B', '#3A3230', '#4A3A30', '#55504E', '#2E3440'];
    for (var j = 0; j < rows; j++) {
      var y = y0 + j * 17, n = 8 + j * 2, sc = 0.82 + j * 0.14, op = 0.55 + j * 0.15;
      for (var i = 0; i < n; i++) {
        var x = w / 2 - (n - 1) * 20 + i * 40 + (j % 2) * 10;
        if (Math.abs(x - w / 2) < 13) continue; /* 过道 */
        if (x < 8 || x > w - 8) continue;
        var hc = hairs[(i * 3 + j * 7) % hairs.length];
        out += '<g opacity="' + op.toFixed(2) + '" transform="translate(' + x + ',' + y + ') scale(' + sc.toFixed(2) + ')">'
          + '<rect x="-13" y="2" width="26" height="15" rx="4" fill="#6E3A34"/>'
          + '<path d="M-11,8 Q0,-2 11,8 L12,15 L-12,15 Z" fill="#454D5E"/>'
          + '<ellipse cx="0" cy="-4" rx="7.5" ry="8.5" fill="#D9A87C"/>'
          + '<path d="M-7.5,-5 Q-7,-13 0,-13 Q7,-13 7.5,-5 Q4,-9 -2,-8.6 Q-6,-8 -7.5,-5 Z" fill="' + hc + '"/></g>';
      }
    }
    return out;
  }
  /* 写实场景图: anim/scene-*.webp(相对路径,内部test/anim/正式根anim/,与avatars同机制)。
     懒加载仅动画触发时请求;图未到先显SVG回退层,文件逐行不等图;加载失败移除img回退SVG不白屏。
     推近/红幕只动transform,淡入只动opacity,走GPU合成层无逐帧JS。 */
  function photoScene(name, opt) {
    opt = opt || {};
    var cls = 'animPhoto' + (opt.fx ? ' fx-' + opt.fx : '') + (opt.pos ? ' pos-' + opt.pos : '')
      + (opt.static ? ' fx-static' : '');
    return '<div class="' + cls + '" data-scene="' + name + '">'
      + (opt.fallback ? '<div class="animFallback" aria-hidden="true">' + opt.fallback + '</div>' : '')
      + '<img src="anim/scene-' + name + '.webp" alt="' + esc(opt.alt || '动画场景') + '"'
      + ' loading="lazy" decoding="async"'
      + ' onload="this.parentNode.classList.add(\'loaded\')" onerror="this.remove()">'
      + (opt.curtain ? '<div class="animCurtain animCurtainL"></div>'
        + '<div class="animCurtain animCurtainR"></div>' : '')
      + (opt.caption ? '<span class="animCaption">' + esc(opt.caption) + '</span>' : '')
      + '</div>';
  }
  var scenesPreloaded = false;
  function preloadScenes() {
    if (scenesPreloaded) return; scenesPreloaded = true;
    var names = ['appoint', 'investigate', 'oath', 'marriage', 'retire'], i = 0;
    function next() {
      if (i >= names.length) return;
      var im = new Image(), advanced = false;
      (window.__sceneImgs = window.__sceneImgs || []).push(im); /* 保引用防GC吞onload */
      function adv() { if (advanced) return; advanced = true; i++; schedule(); }
      im.onload = im.onerror = adv;
      im.src = 'anim/scene-' + names[i] + '.webp';
      setTimeout(adv, 2500); /* 单图卡住跳下一张,不堵链 */
    }
    function schedule() {
      var done = false;
      function go() { if (done) return; done = true; next(); }
      if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1500 });
      setTimeout(go, 1800); /* rIC被游戏定时器饿死时兜底,保证逐张推进 */
    }
    schedule();
  }
  /* 进入首页(tabBar已渲染)后空闲逐张预载;激活页/首屏零请求,失败静默 */
  var homePoll = setInterval(function () {
    var tb = document.getElementById('tabBar');
    if (tb && tb.children.length && tb.getBoundingClientRect().height > 0) { /* fixed定位offsetParent恒null,不可用 */
      clearInterval(homePoll); preloadScenes();
    }
  }, 2000);
  setTimeout(function () { clearInterval(homePoll); }, 600000);
  window.ANIM_DOC = { seal: seal, css: css, esc: esc, motionOf: motionOf,
    emblem: emblem, person: person, audience: audience,
    photoScene: photoScene, preloadScenes: preloadScenes };

  var queue = [], open = false;
  function personSvg(x, suit, fist, female) {
    return window.ANIM_DOC.person(x, 156, 1.02, suit, { fist: fist, female: female });
  }
  function audRows(rows, y0) { return window.ANIM_DOC.audience(rows, y0, 380); }
  function curtainFolds(x0, x1, y0, y1, dark) {
    var out = '';
    for (var x = x0 + 14; x < x1; x += 30)
      out += '<path d="M' + x + ' ' + y0 + ' Q' + (x + 9) + ' ' + ((y0 + y1) / 2) + ' ' + x + ' ' + y1
        + '" stroke="' + dark + '" stroke-width="11" fill="none" opacity=".42"/>';
    return out;
  }
  function oathSceneSvg(item) {
    var E = window.ANIM_DOC.emblem;
    return '<svg viewBox="0 0 380 232" style="display:block;width:100%;height:auto" role="img" aria-label="入党宣誓仪式">'
      + '<rect width="380" height="232" fill="#EFE0CB"/>'
      + '<rect x="18" y="10" width="344" height="150" fill="#8E2A20"/>'
      + curtainFolds(18, 362, 10, 160, '#5E1E16')
      + '<rect x="18" y="10" width="344" height="30" fill="#7E1F16"/>'
      + '<text x="190" y="31" text-anchor="middle" font-size="16" letter-spacing="8" fill="#F7E8C9">入党宣誓仪式</text>'
      /* 党旗(左): 红旗+金色镰刀锤头党徽, 不可画五角星 */
      + '<rect x="58" y="46" width="4" height="112" fill="#7A5A2E"/><circle cx="60" cy="44" r="4.5" fill="#C9A227"/>'
      + '<path d="M62 48 Q96 54 130 50 L130 94 Q96 98 62 92 Z" fill="#C0271B"/>'
      + '<path d="M62 48 Q96 54 130 50 L130 58 Q96 62 62 56 Z" fill="#A61E22" opacity=".7"/>'
      + E(96, 72, 17)
      + '<path d="M46 158 L74 158 L68 168 L52 168 Z" fill="#6E4A2E"/>'
      /* 宣誓台+话筒架 */
      + personSvg(162, '#2E3440', false)
      + '<rect x="196" y="128" width="52" height="34" rx="3" fill="#7A4A2E"/>'
      + '<rect x="192" y="124" width="60" height="7" rx="2" fill="#96603C"/>'
      + '<rect x="206" y="112" width="32" height="13" rx="2" fill="#FFFDF8" stroke="#C9BFA9"/>'
      + '<text x="222" y="122" text-anchor="middle" font-size="9" fill="#8E2A20">宣誓台</text>'
      + '<path d="M258 162 L264 116" stroke="#3A3A3A" stroke-width="2.6"/>'
      + '<path d="M264 116 Q270 106 280 104" stroke="#3A3A3A" stroke-width="2.4" fill="none"/>'
      + '<circle cx="282" cy="104" r="4.2" fill="#2B2B2B"/>'
      + '<path d="M248 162 L278 162" stroke="#3A3A3A" stroke-width="3" stroke-linecap="round"/>'
      + personSvg(306, '#3D3A4A', true)
      + '<text x="162" y="176" text-anchor="middle" font-size="11" fill="#5A4A3A">领誓人 '
      + esc(String(item.leaderName || '').split('（')[0]) + '</text>'
      + '<text x="306" y="176" text-anchor="middle" font-size="11" fill="#5A4A3A">宣誓人 '
      + esc(item.aName || '') + '</text>'
      + '<rect x="0" y="180" width="380" height="52" fill="#E4D2B4"/>'
      + audRows(2, 196) + '</svg>';
  }
  function fullSceneSvg(item) {
    var E = window.ANIM_DOC.emblem;
    return '<svg viewBox="0 0 380 205" style="display:block;width:100%;height:auto" role="img" aria-label="支部大会转正决议">'
      + '<rect width="380" height="205" fill="#F1E7D6"/>'
      + '<rect x="22" y="12" width="336" height="118" fill="#8E2A20"/>'
      + curtainFolds(22, 358, 12, 130, '#5E1E16')
      + '<rect x="22" y="12" width="336" height="29" fill="#7E1F16"/>'
      + '<text x="190" y="32" text-anchor="middle" font-size="15" letter-spacing="7" fill="#F7E8C9">支部党员大会</text>'
      + '<rect x="52" y="44" width="4" height="86" fill="#7A5A2E"/><circle cx="54" cy="42" r="4.5" fill="#C9A227"/>'
      + '<path d="M56 46 Q86 51 116 48 L116 88 Q86 91 56 86 Z" fill="#C0271B"/>'
      + E(86, 67, 15)
      /* 主席台: 长桌+桌牌+话筒+决议文件+茶杯 */
      + personSvg(196, '#2E3440', false) + personSvg(262, '#3D3A4A', false)
      + '<rect x="112" y="150" width="232" height="9" fill="#7A4A2E"/>'
      + '<rect x="112" y="159" width="232" height="20" fill="#96603C"/>'
      + '<rect x="118" y="166" width="220" height="3" fill="#7A4A2E" opacity=".6"/>'
      + '<rect x="158" y="136" width="58" height="15" rx="2" fill="#FFFDF8" stroke="#C9BFA9"/>'
      + '<text x="187" y="147" text-anchor="middle" font-size="10" fill="#5A4A3A">支部书记</text>'
      + '<rect x="236" y="136" width="52" height="15" rx="2" fill="#FFFDF8" stroke="#C9BFA9"/>'
      + '<text x="262" y="147" text-anchor="middle" font-size="10" fill="#5A4A3A">转正对象</text>'
      + '<path d="M226 150 Q224 134 233 127" stroke="#2B2B2B" stroke-width="2.4" fill="none"/>'
      + '<circle cx="235" cy="126" r="3.8" fill="#2B2B2B"/>'
      + '<rect x="128" y="138" width="24" height="12" rx="1" fill="#FFFEF7" stroke="#C9BFA9"/>'
      + '<path d="M132 142 L148 142 M132 146 L144 146" stroke="#C4BBA6" stroke-width="2"/>'
      + '<rect x="316" y="139" width="10" height="11" rx="2" fill="#EDE6DA"/>'
      + '<rect x="0" y="182" width="380" height="23" fill="#E4D2B4"/>'
      + audRows(1, 190) + '</svg>';
  }
  function marrySceneSvg(item) {
    return '<svg viewBox="0 0 380 218" style="display:block;width:100%;height:auto" role="img" aria-label="婚姻登记窗口">'
      + '<rect width="380" height="218" fill="#F6E9DC"/>'
      /* 背景墙: 暖红墙面+竖向木饰条+囍字 medallion+横幅 */
      + '<rect x="16" y="10" width="348" height="126" fill="#8E2A20"/>'
      + '<path d="M52 10 L52 136 M92 10 L92 136 M288 10 L288 136 M328 10 L328 136" stroke="#7E1F16" stroke-width="7" opacity=".55"/>'
      + '<circle cx="190" cy="48" r="25" fill="#7E1F16" stroke="#E8C86A" stroke-width="2.5"/>'
      + '<circle cx="190" cy="48" r="20.5" fill="none" stroke="#E8C86A" stroke-width="1" opacity=".7"/>'
      + '<text x="190" y="59" text-anchor="middle" font-size="27" fill="#E8C86A">囍</text>'
      + '<text x="118" y="60" text-anchor="middle" font-size="14" letter-spacing="4" fill="#F7E8C9">婚姻登记处</text>'
      + '<text x="276" y="60" text-anchor="middle" font-size="10.5" letter-spacing="2" fill="#E8C86A">依法登记 · 幸福启程</text>'
      /* 叫号屏+绿植 */
      + '<rect x="30" y="48" width="46" height="30" rx="3" fill="#2E3440"/>'
      + '<text x="53" y="62" text-anchor="middle" font-size="10" fill="#9FD8B4">A012</text>'
      + '<text x="53" y="74" text-anchor="middle" font-size="8" fill="#C9D4E4">请到2号窗</text>'
      + '<path d="M332 118 Q326 96 316 90 M336 118 Q338 94 348 86 M340 118 Q346 100 356 96" stroke="#5F7D4F" stroke-width="3.4" fill="none" stroke-linecap="round"/>'
      + '<path d="M324 118 L352 118 L347 136 L329 136 Z" fill="#A9713B"/>'
      /* 登记员(柜台后, 玻璃隔断) */
      + window.ANIM_DOC.person(190, 142, 0.8, '#5C4A5E', { female: true })
      + '<rect x="152" y="92" width="76" height="46" fill="#DCE8EC" opacity=".30" stroke="#B9CBD2"/>'
      + '<rect x="152" y="114" width="76" height="4" fill="#9FB4BC" opacity=".8"/>'
      /* 柜台: 台面+前挡板木纹+窗口牌+文件/印台/花束 */
      + '<rect x="44" y="138" width="292" height="11" rx="2" fill="#7A4A2E"/>'
      + '<rect x="44" y="149" width="292" height="34" fill="#96603C"/>'
      + '<path d="M60 149 L60 183 M120 149 L120 183 M260 149 L260 183 M320 149 L320 183" stroke="#7A4A2E" stroke-width="3" opacity=".55"/>'
      + '<rect x="88" y="122" width="64" height="16" rx="2" fill="#FFFDF8" stroke="#C9BFA9"/>'
      + '<text x="120" y="134" text-anchor="middle" font-size="11" letter-spacing="2" fill="#8E2A20">2号登记窗口</text>'
      + '<rect x="96" y="128" width="34" height="10" rx="1" fill="#FFFEF7" stroke="#C9BFA9"/>'
      + '<path d="M100 132 L126 132 M100 135 L120 135" stroke="#C4BBA6" stroke-width="1.8"/>'
      + '<circle cx="262" cy="133" r="7" fill="#C0271B" opacity=".85"/><circle cx="262" cy="133" r="4.5" fill="#A61E22"/>'
      /* 新人站在柜台前 */
      + window.ANIM_DOC.person(104, 204, 0.96, '#2E3440', {})
      + window.ANIM_DOC.person(276, 204, 0.96, '#A62B3A', { female: true })
      + '<g><circle cx="240" cy="166" r="8" fill="#D98A9E"/><circle cx="252" cy="160" r="9" fill="#C96F8A"/>'
      + '<circle cx="264" cy="166" r="8" fill="#E3A7B8"/><path d="M252 168 L248 184 M252 168 L258 182" stroke="#5F7D4F" stroke-width="3"/></g>'
      + '<text x="104" y="216" text-anchor="middle" font-size="11" fill="#5A4A3A">' + esc(item.aName || '') + '</text>'
      + '<text x="276" y="216" text-anchor="middle" font-size="11" fill="#5A4A3A">' + esc(item.bName || '') + '</text>'
      + '</svg>';
  }
  function oathScene(item) {
    if (!window.ANIM_DOC.photoScene) return oathSceneSvg(item);
    return ANIM_DOC.photoScene('oath', { curtain: true,
      caption: '领誓人 ' + String(item.leaderName || '').split('（')[0]
        + ' · 宣誓人 ' + (item.aName || ''),
      alt: '入党宣誓仪式', fallback: oathSceneSvg(item),
      static: motionOf(null) !== 'full' });
  }
  function fullScene(item) {
    if (!window.ANIM_DOC.photoScene) return fullSceneSvg(item);
    return ANIM_DOC.photoScene('oath', { fx: 'warm', pos: 'top',
      caption: '支部党员大会', alt: '支部大会转正决议', fallback: fullSceneSvg(item),
      static: motionOf(null) !== 'full' });
  }
  function marryScene(item) {
    if (!window.ANIM_DOC.photoScene) return marrySceneSvg(item);
    return ANIM_DOC.photoScene('marriage', {
      caption: (item.aName || '') + ' · ' + (item.bName || '') + ' · 婚姻登记窗口',
      alt: '婚姻登记窗口', fallback: marrySceneSvg(item),
      static: motionOf(null) !== 'full' });
  }
  function showNext(g) {
    if (open) return;
    var item = queue.shift(); if (!item) return;
    open = true; css();
    var motion = motionOf(g);
    var reduced = motion === 'off';
    var step = motion === 'simple' ? 0.16 : 0.34;
    var wrap = document.createElement('div');
    wrap.id = 'lifeAnim'; wrap.setAttribute('data-kind', item.kind);
    if (reduced) wrap.className = 'skip';
    var delay = 0.45, linesHtml = item.lines.map(function (ln) {
      var d = delay; delay += step + Math.min(0.35, String(ln).length * 0.008);
      return '<div class="lifeLine" style="animation-delay:' + d.toFixed(2)
        + 's;font-size:15px;line-height:1.78;color:#2F2A33;word-break:break-word;text-indent:2em">'
        + esc(ln) + '</div>';
    }).join('');
    var certHtml = '';
    if (item.kind === 'marriage') {
      certHtml = '<div class="certWrap"><div class="certBook">'
        + '<div class="certSpread">'
        + '<div class="certPage certPageL">'
        + '<div style="text-align:center;color:#A61E22;letter-spacing:5px;font-size:15px">结婚证</div>'
        + '<div class="certPhoto"><svg viewBox="0 0 120 82" style="width:104px;height:62px">'
        + '<rect width="120" height="82" fill="#EAD9C4"/>'
        + window.ANIM_DOC.person(42, 84, 0.78, '#2E3440', {})
        + window.ANIM_DOC.person(80, 84, 0.78, '#A62B3A', { female: true })
        + '</svg></div>'
        + '<div style="font-size:12.5px;line-height:1.75;color:#5A4A3A;margin-top:6px;text-align:center">'
        + esc(item.aName) + ' · ' + esc(item.bName) + '<br>登记编号 ' + esc(item.certNo) + '</div></div>'
        + '<div class="certPage certPageR">'
        + '<div style="text-align:center;color:#A61E22;letter-spacing:3px;font-size:13.5px;border-bottom:1px solid #E4D8BE;padding-bottom:5px">婚姻登记</div>'
        + '<div style="font-size:12.5px;line-height:1.95;margin-top:7px;color:#2F2A33;padding-right:34px;font-size:11px">'
        + '持证人：<b>' + esc(item.aName) + '</b><br>配偶：<b>' + esc(item.bName) + '</b>'
        + '<br>登记日期：' + esc(item.date)
        + '<br>登记机关：' + esc(String(item.organ || '').replace(/婚姻登记处$/, '')) + '</div>'
        + '<svg class="certStamp" style="animation-delay:' + (delay + 0.25).toFixed(2) + 's" viewBox="0 0 100 100">'
        + '<circle cx="50" cy="50" r="46" fill="none" stroke="#C0271B" stroke-width="3" opacity=".88"/>'
        + '<circle cx="50" cy="50" r="39" fill="none" stroke="#C0271B" stroke-width="1" opacity=".7"/>'
        + '<path d="M50 30 L53.5 40 L64 40.4 L55.6 46.6 L58.4 56.8 L50 50.8 L41.6 56.8 L44.4 46.6 L36 40.4 L46.5 40 Z" fill="#C0271B" opacity=".88"/>'
        + '<text x="50" y="72" text-anchor="middle" font-size="12.5" letter-spacing="2" fill="#C0271B">婚姻登记专用章</text></svg>'
        + '</div></div>'
        + '<div class="certCover"><div style="font-size:13.5px;letter-spacing:4px">中华人民共和国</div>'
        + '<div style="font-size:20px;letter-spacing:9px;margin-top:8px">结婚证</div>'
        + '<div style="font-size:11px;letter-spacing:3px;margin-top:8px">MARRIAGE CERTIFICATE</div>'
        + '<div style="font-size:20px;margin-top:10px">囍</div></div></div></div>';
    }
    wrap.innerHTML = '<div class="lifeCard" role="dialog" aria-label="' + esc(item.head) + '">'
      + '<div style="display:flex;align-items:center;padding:12px 16px 6px">'
      + '<b style="font-size:20px;letter-spacing:2px;color:#2F2A33">' + esc(item.head) + '</b>'
      + (queue.length ? '<span style="font-size:12.5px;color:#8A827B;margin-left:8px">还有' + queue.length + '条排队</span>' : '')
      + '<button data-lifeclose="1" aria-label="跳过本条动画" style="margin-left:auto;width:40px;height:40px;border:0;'
      + 'background:transparent;font-size:20px;color:#8A827B;cursor:pointer">×</button></div>'
      + '<div data-lifescene="1" title="点按跳过动画">'
      + (item.kind === 'oath' ? oathScene(item) : item.kind === 'full' ? fullScene(item)
        : item.kind === 'scene' ? genericScene(item) : marryScene(item))
      + '</div>'
      + '<div class="animPaper" style="margin:12px 14px 6px;border:1px solid #EDE6DA;border-radius:8px;padding:14px 16px 30px">'
      + '<div class="animRedHead">' + esc(item.organ) + '</div>'
      + (item.docNo ? '<div class="animDocNo">' + esc(item.docNo) + '</div>' : '')
      + '<div class="animRedRule"></div>'
      + '<div style="text-align:center;font-size:17px;letter-spacing:4px;color:#2F2A33;margin-bottom:9px">'
      + esc(item.docTitle) + '</div>'
      + certHtml + linesHtml
      + '<div class="lifeLine" style="animation-delay:' + delay.toFixed(2)
      + 's;text-align:right;font-size:15px;line-height:1.85;color:#2F2A33;margin-top:10px;padding-right:62px">'
      + esc(item.organ) + '<br>' + esc(item.date) + '</div>'
      + seal(item.organ) + '</div>'
      + '<div class="animFoot" style="display:flex;justify-content:flex-end;padding:8px 14px 12px">'
      + '<button data-liferead="1" class="lifeRead" style="animation-delay:' + (delay + 0.15).toFixed(2)
      + 's;background:#B03A2E;color:#fff;border:0;border-radius:8px;padding:10px 22px;font-size:15px;cursor:pointer">阅'
      + (queue.length ? '（下一条）' : '（继续）') + '</button></div></div>';
    document.body.appendChild(wrap);
    var done = function () { if (!wrap.parentNode) return; wrap.remove(); open = false;
      setTimeout(function () { showNext(g); }, 60); };
    if (item.kind === 'scene' && motion !== 'off')
      setTimeout(done, Math.min(6500, (delay + 1.6) * 1000)); /* 播完自动关,队列下一个 */
    wrap.querySelector('[data-lifeclose]').addEventListener('click', done);
    wrap.querySelector('[data-liferead]').addEventListener('click', done);
    wrap.querySelector('[data-lifescene]').addEventListener('click', function () {
      wrap.classList.add('skip');
    });
  }
  function enqueue(g, item) {
    queue.push(item);
    setTimeout(function () { showNext(g); }, 380);
    return true;
  }
  function dateFull(g) { return g.year + '年' + g.month + '月' + (g.day || 1) + '日'; }

  var SCENES = {
    publicity:{img:'publicity',head:'晋升公示',organ:'党委组织部',title:'干部任前公示',
      lines:function(c){return ['经党委集体讨论，拟提拔任用'+c.name+'同志，现予以公示。',
        '公示期为5个工作日。公示期间如对拟任人选有异议，可向组织部门反映。',
        '反映情况须实事求是、客观公正，提倡实名举报，以便调查核实。'];}},
    inspectTalk:{img:'inspect-talk',head:'考察谈话',organ:'干部考察组',title:'组织考察谈话记录',
      lines:function(c){return ['考察组与'+c.name+'同志进行个别谈话。',
        '请谈谈任现职以来的主要工作、存在的不足，以及对拟任岗位的认识。',
        '谈话记录经本人核对后归入考察材料，作为选拔任用的重要依据。'];}},
    vote:{img:'vote',head:'民主测评',organ:'党委组织部',title:'民主推荐测评结果',
      lines:function(c){return ['会议推荐与个别谈话推荐同步进行，参加测评人员按规定范围确定。',
        c.name+'同志得票靠前，进入考察范围。',
        '测评结果不简单以票取人，结合一贯表现与人岗相适综合研判。'];}},
    research:{img:'research',head:'调研下乡',organ:'调研组',title:'基层调研记录',
      lines:function(c){return [c.name+'带队深入田间地头、农户家中走访调研。',
        '听汇报、看现场、问群众，把问题清单带回去逐项研究。',
        '调研报告形成后报党委决策，问题整改实行销号管理。'];}},
    invest:{img:'invest',head:'招商签约',organ:'招商引资工作领导小组',title:'项目投资合作协议签约',
      lines:function(c){return ['经多轮洽谈对接，投资合作协议正式签署。',
        '项目落地实行专班推进、代办服务，承诺事项写入协议、限期兑现。',
        '签约容易落地难，后续以开工率、投产率论英雄。'];}},
    groundbreaking:{img:'groundbreaking',head:'开工奠基',organ:'重点项目建设指挥部',title:'项目开工奠基仪式',
      lines:function(c){return ['「'+(c.proj||'重点项目')+'」正式开工奠基。',
        '施工单位须严守安全生产与工程质量底线，监理全程旁站。',
        '项目进度实行月调度、季通报，确保按期建成投用。'];}},
    ribbon:{img:'ribbon',head:'竣工剪彩',organ:'重点项目建设指挥部',title:'项目竣工投用仪式',
      lines:function(c){return ['「'+(c.proj||'重点项目')+'」通过竣工验收，正式投用。',
        '验收结论与投资完成情况已报备，资产移交手续同步办理。',
        '建成只是起点，后续运营维护与效益发挥纳入考核。'];}},
    flood:{img:'flood',head:'防汛救灾',organ:'防汛抗旱指挥部',title:'防汛应急响应令',
      lines:function(c){return ['主汛期来临，江河水位持续上涨，启动防汛应急响应。',
        '各级责任人上堤巡查，抢险物资与队伍前置到险工险段。',
        '群众转移避险不漏一户、不落一人，汛情信息及时发布。'];}},
    petition:{img:'petition',head:'信访接待',organ:'信访局',title:'群众来访接待记录',
      lines:function(c){return [c.name+'在信访接待窗口与来访群众面对面交流。',
        '诉求逐件登记，合理诉求解决到位、无理诉求解释到位。',
        '办理结果按期答复来访人，积案实行领导包案化解。'];}},
    integrity:{img:'integrity',head:'廉政谈话',organ:'纪委监委',title:'廉政提醒谈话记录',
      lines:function(c){return ['纪委监委同志与'+c.name+'进行廉政提醒谈话。',
        '有则改之、无则加勉，谈话情况记入廉政档案。',
        '如实说明问题是组织给予的机会，隐瞒对抗只会加重处理。'];}},
    annualReport:{img:'annual-report',head:'述职考核',organ:'考核工作领导小组',title:'年度考核述职测评',
      lines:function(c){return [c.name+'作年度述职报告，接受民主测评。',
        '考核结果分优秀、称职、基本称职、不称职四个等次。',
        '考核结果与选拔任用、评先评优、问责追责挂钩。'];}},
    election:{img:'election',head:'换届选举',organ:'换届选举委员会',title:'换届选举大会',
      lines:function(c){return ['换届选举大会依法举行，代表按程序投票选举。',
        '严肃换届纪律，严禁拉票贿选、跑官要官。',
        '选举结果报上级党委批准后公布，新一届班子履职尽责。'];}},
    reportIn:{img:'report-in',head:'调任报到',organ:'党委组织部',title:'干部调任报到通知',
      lines:function(c){return [c.name+'同志调任新单位，今日到岗报到。',
        '工作交接、办公物品与涉密载体按规定清点移交。',
        '尽快熟悉情况、进入角色，新岗位新担当新作为。'];}},
    retireFarewell:{img:'retire-farewell',head:'退休欢送',organ:'老干部工作局',title:'荣誉退休欢送会',
      lines:function(c){return ['为'+c.name+'同志举行荣誉退休欢送会。',
        '感谢多年来为党和人民事业作出的贡献，组织永远记得。',
        '退休不褪色，欢迎继续关心支持单位工作，保重身体。'];}},
    childBirth:{img:'child-birth',head:'子女出生',organ:'家庭纪事',title:'新生儿出生登记',
      lines:function(c){return ['孩子出生了：'+(c.child||'宝宝')+'。',
        '出生医学证明、户口登记、医保参保按一件事一次办办理。',
        '为人父母，肩上多了一份责任，也多了一份牵挂。'];}},
    housewarming:{img:'housewarming',head:'乔迁新居',organ:'家庭纪事',title:'乔迁之喜',
      lines:function(c){return ['搬进新家：'+(c.house||'新居')+'。',
        '购房资金来源已按规定报告，个人有关事项及时更新。',
        '安居才能乐业，把日子过好，把工作干好。'];}}
  };
  function genericScene(item) {
    var sc = SCENES[item.scene] || {};
    var fb = '<svg viewBox="0 0 380 220" style="display:block;width:100%;height:auto">'
      + '<rect width="380" height="220" fill="#EFE0CB"/><rect x="18" y="10" width="344" height="140" fill="#8E2A20"/>'
      + '<text x="190" y="88" text-anchor="middle" font-size="22" letter-spacing="8" fill="#F7E8C9">'
      + esc(sc.head || item.head) + '</text><rect x="0" y="150" width="380" height="70" fill="#E4D2B4"/></svg>';
    if (!window.ANIM_DOC.photoScene) return fb;
    return ANIM_DOC.photoScene(sc.img, { caption: sc.head, alt: sc.head, fallback: fb,
      static: motionOf(null) !== 'full' });
  }
  window.SCENE_ANIM = {
    keys: Object.keys(SCENES),
    play: function (g, key, ctx) {
      var sc = SCENES[key]; if (!sc || !g || !g.player) return false;
      ctx = ctx || {}; ctx.name = ctx.name || g.player.name;
      return enqueue(g, { kind: 'scene', scene: key, head: sc.head, organ: sc.organ,
        docTitle: sc.title, date: dateFull(g), lines: sc.lines(ctx),
        docNo: '〔' + g.year + '〕第' + (1 + hash(key + g.year + g.month) % 90) + '号' });
    }
  };
  window.LIFE_ANIM = {
    queueLen: function () { return queue.length + (open ? 1 : 0); },
    party: function (g, stage, party) {
      var p = g.player, branch = (party && party.branch) || '本单位党支部';
      var leader = (party && party.secretaryName) || '党支部书记';
      if (stage === 'probation') {
        return enqueue(g, { kind: 'oath', head: '入党宣誓', organ: branch, aName: p.name, leaderName: leader,
          docTitle: '入党宣誓仪式',
          docNo: '支部决议〔' + g.year + '〕' + (1 + hash(p.name + g.year) % 60) + '号',
          date: dateFull(g),
          lines: ['经支部党员大会讨论通过，并报上级党委批准，接收' + p.name
              + '同志为中国共产党预备党员，预备期一年，党龄自支部大会通过之日起算。',
            '领誓人：' + leader + '。宣誓人：' + p.name + '。',
            '我志愿加入中国共产党，拥护党的纲领，遵守党的章程，',
            '履行党员义务，执行党的决定，严守党的纪律，保守党的秘密，',
            '对党忠诚，积极工作，为共产主义奋斗终身，',
            '随时准备为党和人民牺牲一切，永不叛党。',
            '宣誓人：' + p.name + '（举右拳宣誓）。'] });
      }
      if (stage === 'full') {
        return enqueue(g, { kind: 'full', head: '转正决议', organ: branch,
          docTitle: '预备党员转正决议',
          docNo: '支部决议〔' + g.year + '〕' + (1 + hash(p.name + 'full' + g.year) % 60) + '号',
          date: dateFull(g),
          lines: [p.name + '同志预备期满，经支部党员大会讨论通过，并报上级党委批准，'
              + '同意' + p.name + '同志按期转为中国共产党正式党员。',
            '政治面貌登记为中共党员，党内职务任职资格自即日起生效；'
              + '转正不再重复宣誓，入党誓词铭记于心、践行于行。',
            '希望' + p.name + '同志继续加强党性修养，在本职岗位上发挥先锋模范作用。'] });
      }
      return false;
    },
    marriage: function (g, spouse, avoidance) {
      var p = g.player;
      var certNo = spouse.certNo || ('JYH' + g.year + String(100000 + hash(p.name + spouse.name + g.year + g.month) % 900000));
      spouse.certNo = certNo;
      var county = (p.position && (p.position.county || p.position.city)) || '本区';
      return enqueue(g, { kind: 'marriage', head: '结婚登记',
        organ: county + '民政局婚姻登记处', docTitle: '结婚登记',
        docNo: '登记编号 ' + certNo, date: dateFull(g),
        aName: p.name, bName: spouse.name, certNo: certNo,
        lines: ['经审查，' + p.name + '与' + spouse.name
            + '符合《中华人民共和国民法典》关于结婚登记的条件，准予登记，发给结婚证。',
          '登记日期：' + dateFull(g) + '。登记编号：' + certNo + '（虚构编号）。',
          avoidance ? ('任职回避文件：' + avoidance.doc + '。'
            + (avoidance.passed ? '经核查无回避情形，核查通过，已留记录。'
              : '已调整分工与领导关系：涉及配偶的干部考察、案件、审批、资金事项一律回避承办。'))
            : '婚后组织将按规定开展任职回避核查，涉及配偶事项回避承办。',
          '配偶关系、家庭亲属与履历纪事已同步登记。'] });
    }
  };
})();

;
/* 头像预加载+解码缓存: thumb全量240KB空闲预取, 切页/切层级秒出不逐个蹦 */
(function(){
  var cache={},queue=[],running=0,ready=0,total=0;
  window.__avCacheReady=function(){return {ready:ready,total:total};};
  function pump(){
    if(document.hidden)return; /* 切后台暂停, 队列保留, 回前台续算 */
    while(running<6&&queue.length){
      var src=queue.shift();running++;
      var im=new Image();
      var done=function(){running--;ready++;pump();};
      im.onload=function(){if(im.decode)im.decode().then(done,done);else done();};
      im.onerror=done;
      im.src=src;
    }
  }
  window.__avDecode=function(src){
    if(!src||cache[src])return;cache[src]=1;total++;queue.push(src);pump();
  };
  window.__avPreloadAll=function(){
    ['f','m'].forEach(function(g){for(var i=1;i<=30;i++){
      var id=g+(i<10?'0':'')+i;
      ['young','mid','old'].forEach(function(st){
        __avDecode((location.pathname.indexOf('/test/')>=0?'../':'')+'avatars/thumb/'+id+'-'+st+'.webp');});
    }});
  };
  var __avIO=('IntersectionObserver' in window)?new IntersectionObserver(function(es){
    es.forEach(function(e){if(e.isIntersecting){var im=e.target;im.style.opacity='1';
      var u=im.getAttribute('data-src');if(u&&!im.getAttribute('src'))im.src=u;
      __avDecode(u||im.getAttribute('src'));__avIO.unobserve(im);}});
  },{rootMargin:'600px'}):null;
  function __avObserve(img){if(__avIO)__avIO.observe(img);
    else{img.style.opacity='1';var u=img.getAttribute('data-src');
    if(u&&!img.getAttribute('src'))img.src=u;__avDecode(u||img.getAttribute('src'));}}
  window.__avObserve=__avObserve;
  function idlePreload(){
    if(window.requestIdleCallback)requestIdleCallback(__avPreloadAll,{timeout:2500});
    else setTimeout(__avPreloadAll,800);
  }
  if(document.readyState==='complete')idlePreload();
  else window.addEventListener('load',idlePreload);
  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target.closest('[data-maintab="org"],[data-orglvv]'):null;
    if(t)__avPreloadAll();
  },true);
  document.addEventListener('visibilitychange',function(){
    if(!document.hidden)pump();
  });
  new MutationObserver(function(muts){
    muts.forEach(function(m){m.addedNodes.forEach(function(n){
      if(n.nodeType!==1)return;
      var imgs=n.tagName==='IMG'?[n]:n.querySelectorAll?n.querySelectorAll('img[data-av60]'):[];
      imgs.forEach(function(img){img.loading='lazy';img.decoding='async';__avObserve(img);});
    });});
  }).observe(document.documentElement,{childList:true,subtree:true});
})();

;

/* 人物关系页简单框架：直接领导/班子同级/下属团队/家庭四区 */
(function () {
  function esc2(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function favorOf(g, x) {
    if (x.rel === 'family' || x.__family) return { label: '亲情', value: Math.round(x.kin != null ? x.kin : (x.favor || 0)) };
    var v = (g.favorById && x.personId && g.favorById[x.personId] != null) ? g.favorById[x.personId] : x.favor;
    return { label: '好感', value: v == null ? '—' : Math.round(v) };
  }
  function row(g, x) {
    var f = favorOf(g, x);
    var title = x.title || x.role || x.relation || '';
    try { if (window.RELMAP && RELMAP.normalizePostTitle) title = RELMAP.normalizePostTitle(title); } catch (e) {}
    var age = null;
    try { age = window.RELMAP && RELMAP.ageOf ? RELMAP.ageOf(g, x) : x.age; } catch (e) { age = x.age; }
    var av = window.AV ? AV.box(x.name || '', { size: 36, age: age, sex: x.sex, personId: x.personId }) : esc2((x.name || '?')[0]);
    return '<button type="button" class="relSimpleRow" data-fixperson="' + encodeURIComponent(x.personId || '') + '">' +
      '<span class="av">' + av + '</span>' +
      '<span class="main"><span class="nm">' + esc2(x.name || '') + '</span>' +
      '<span class="tt">' + esc2(title) + '</span></span>' +
      '<span class="fav"><small>' + f.label + '</small>' + f.value + '</span></button>';
  }
  function sec(g, title, list, empty) {
    return '<section class="relSimpleSec"><div class="relSimpleSecHd">' + title +
      '<span>' + list.length + '人</span></div>' +
      (list.length ? list.map(function (x) { return row(g, x); }).join('')
        : '<div class="relSimpleEmpty">' + empty + '</div>') + '</section>';
  }
  window.renderPeoplePage = function (g) {
    document.body.classList.add('relFull');
    var list = [];
    try { list = (window.RELMAP ? RELMAP.roster(g).list : []) || []; } catch (e) {}
    var byRel = function (r) { return list.filter(function (x) { return x.rel === r; }); };
    var leader = null;
    try { leader = window.FAVOR2 ? FAVOR2.leader(g) : null; } catch (e) {}
    var direct = leader ? list.filter(function (x) { return x.personId === leader.personId; }) : [];
    if (leader && !direct.length) direct = [{ personId: leader.personId, name: leader.name, title: leader.title, sex: leader.sex, age: leader.age }];
    var directId = direct.length ? direct[0].personId : '';
    var seen = {};
    var peers = byRel('up').concat(byRel('peer')).filter(function (x) {
      if (!x.personId || x.personId === directId || seen[x.personId]) return false;
      seen[x.personId] = 1; return true;
    });
    var down = byRel('down').filter(function (x) { /* B35 同一人不得同事+下属双列;中央岗名单不含区县书记 */
      if (!x.personId || seen[x.personId]) return false;
      if ((g.player.level || 0) >= 9 && /区委书记|县委书记|青浦/.test(x.title || '')) return false;
      seen[x.personId] = 1; return true;
    });
    peers = peers.filter(function (x) {
      return !((g.player.level || 0) >= 9 && /区委书记|县委书记|青浦/.test(x.title || ''));
    });
    var family = byRel('family').slice();
    var famSeen = {};
    family.forEach(function (x) { if (x.personId) famSeen[x.personId] = 1; });
    var spouse = g.player && g.player.spouse;
    if (spouse && spouse.personId && !famSeen[spouse.personId])
      family.unshift({ personId: spouse.personId, name: spouse.name, title: spouse.title || spouse.role || '配偶', sex: spouse.sex, age: spouse.age, __family: true, kin: spouse.kin });
    else if (!spouse && window.ROM && ROM.partnerPerson) {
      try {
        var partner = ROM.partnerPerson(g);
        if (partner && partner.personId && !famSeen[partner.personId])
          family.unshift({ personId: partner.personId, name: partner.name, title: partner.title || partner.role || '恋爱对象', sex: partner.sex, age: partner.age, __family: true, kin: partner.kin });
      } catch (e) {}
    }
    return '<div id="relPage" class="relSimplePage">' +
      '<div class="relSimpleHead"><button type="button" data-relback="1" aria-label="返回">‹</button>' +
      '<h2>人物关系</h2><button type="button" data-relclose="1">关闭</button></div>' +
      sec(g, '直接领导', direct, (g.player && (g.player.level || 0) >= 8) ? '无直接领导（本级最高）' : '直接领导岗位空缺') +
      sec(g, '班子同级', peers, '暂无班子同级') +
      sec(g, '下属团队', down, '暂无下属') +
      sec(g, '家庭', family, '暂无家庭成员') +
      '</div>';
  };
})();

;
/* FREEDOM-1227 自由玩法 */
(function(){
'use strict';
function G(){return window.G;}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function cl(v){return Math.max(0,Math.min(100,Math.round(v*10)/10));}
function ensure(){var g=G();if(!g||!g.player)return null;
  g.free=g.free||{log:[],counts:{},policy:null,plan:null,transferIntent:null,transferLog:[],social:{},eventN:0,monthKey:''};
  var mk=g.year+'-'+g.month;
  if(g.free.monthKey!==mk){g.free.monthKey=mk;g.free.counts={};}
  return g.free;}
function save(){try{if(window.save)window.save();if(window.__flushSave)window.__flushSave();}catch(e){}}
function news(t){try{if(window.__addNews)window.__addNews(t);}catch(e){}}
function toast(t){try{if(window.toast)window.toast(t);}catch(e){}}
function log(t){var f=ensure();if(!f)return;f.log.unshift(t);if(f.log.length>30)f.log.pop();news(t);}
var ACTIONS=[
 {k:'research',n:'下基层调研',ap:1,d:'看现场听民意，涨考察分与民生',fx:function(p){p.examPts=cl((p.examPts||50)+1.5);p.metrics.welfare=cl((p.metrics.welfare||50)+2);return '考察分+1.5，民生+2';}},
 {k:'visit',n:'走访群众',ap:1,d:'入户走访，涨稳定与民生',fx:function(p){p.metrics.security=cl((p.metrics.security||50)+2.5);p.metrics.welfare=cl((p.metrics.welfare||50)+1.5);return '稳定+2.5，民生+1.5';}},
 {k:'invest',n:'招商引资',ap:2,d:'对接企业，涨GDP与绩效，接触面广',fx:function(p){p.metrics.gdp=cl((p.metrics.gdp||50)+3);p.perf=cl((p.perf||0)+1.5);p.risk=cl((p.risk||0)+1);return 'GDP+3，绩效+1.5，风险+1';}},
 {k:'study',n:'学习培训',ap:1,d:'业务学习，涨能力与经验',fx:function(p){p.attrs.ability=cl((p.attrs.ability||50)+2);p.attrs.exp=cl((p.attrs.exp||20)+2);return '能力+2，经验+2';}},
 {k:'fit',n:'健身锻炼',ap:1,d:'恢复精力，降风险压力',fx:function(p){p.energy=cl((p.energy==null?80:p.energy)+12);p.risk=cl((p.risk||0)-1);return '精力+12，风险-1';}},
 {k:'social',n:'同事交流',ap:1,d:'正常工作沟通，涨执行与人缘',fx:function(p){p.attrs.exec=cl((p.attrs.exec||50)+1.5);return '执行+1.5（具体交往见下方人物）';}},
 {k:'leave',n:'请假休息',ap:0,d:'耗1天年假，大幅恢复精力',fx:function(p,g){g.free.leaveUsed=(g.free.leaveUsed||0)+1;p.energy=cl((p.energy==null?80:p.energy)+30);return '精力+30，年假已用'+g.free.leaveUsed+'天';}}
];
var POLICIES=[
 {k:'biz',n:'优化营商环境',d:'GDP+3，民生-1',fx:function(p){p.metrics.gdp=cl((p.metrics.gdp||50)+3);p.metrics.biz=cl((p.metrics.biz||50)+3);p.metrics.welfare=cl((p.metrics.welfare||50)-1);}},
 {k:'livelihood',n:'民生优先',d:'民生+4，GDP-1',fx:function(p){p.metrics.welfare=cl((p.metrics.welfare||50)+4);p.metrics.gdp=cl((p.metrics.gdp||50)-1);}},
 {k:'eco',n:'生态保护',d:'生态+4，GDP-1.5',fx:function(p){p.metrics.eco=cl((p.metrics.eco||50)+4);p.metrics.gdp=cl((p.metrics.gdp||50)-1.5);}},
 {k:'stable',n:'平安建设',d:'稳定+4，绩效-0.5',fx:function(p){p.metrics.security=cl((p.metrics.security||50)+4);p.perf=cl((p.perf||0)-0.5);}}
];
var PLANS=[
 {k:'industry',n:'产业集聚',d:'工业商业优先，GDP+2',fx:function(p){p.metrics.gdp=cl((p.metrics.gdp||50)+2);}},
 {k:'livelihood',n:'民生补短板',d:'学校医院优先，民生+2.5',fx:function(p){p.metrics.welfare=cl((p.metrics.welfare||50)+2.5);}},
 {k:'green',n:'绿色生态',d:'公园绿地优先，生态+2.5',fx:function(p){p.metrics.eco=cl((p.metrics.eco||50)+2.5);}},
 {k:'traffic',n:'交通畅通',d:'道路优先，营商+2.5',fx:function(p){p.metrics.biz=cl((p.metrics.biz||50)+2.5);}}
];
var EVENTS=[
 {t:'群众反映窗口办事慢',d:'政务大厅排队久，群众意见大。',opts:[['增开窗口延时办',function(p){p.metrics.welfare=cl((p.metrics.welfare||50)+3);p.energy=cl((p.energy==null?80:p.energy)-8);return '民生+3，精力-8';}],['发通知要求整改',function(p){p.metrics.welfare=cl((p.metrics.welfare||50)+1);return '民生+1';}],['先观察再说',function(p){p.metrics.security=cl((p.metrics.security||50)-2);return '稳定-2';}]]},
 {t:'企业用地卡在审批',d:'招商项目等用地预审，拖久了怕跑。',opts:[['专班跟进并联审',function(p){p.metrics.gdp=cl((p.metrics.gdp||50)+3);p.risk=cl((p.risk||0)+1);return 'GDP+3，风险+1';}],['按程序排队',function(p){return '无变化，企业耐心等待';}],['违规先开工',function(p){p.metrics.gdp=cl((p.metrics.gdp||50)+4);p.risk=cl((p.risk||0)+6);return 'GDP+4，风险+6（违规）';}]]},
 {t:'老旧小区改造分歧',d:'加装电梯一楼住户反对，僵持中。',opts:[['逐户协商补偿',function(p){p.metrics.welfare=cl((p.metrics.welfare||50)+2.5);p.metrics.security=cl((p.metrics.security||50)+1.5);return '民生+2.5，稳定+1.5';}],['投票表决推进',function(p){p.metrics.welfare=cl((p.metrics.welfare||50)+1);p.metrics.security=cl((p.metrics.security||50)-1);return '民生+1，稳定-1';}],['项目暂缓',function(p){p.perf=cl((p.perf||0)-1);return '绩效-1';}]]},
 {t:'防汛物资储备不足',d:'汛期将至，沙袋泵车缺口明显。',opts:[['紧急采购储备',function(p){p.metrics.security=cl((p.metrics.security||50)+3);return '稳定+3';}],['向邻县借调',function(p){p.metrics.security=cl((p.metrics.security||50)+1.5);return '稳定+1.5';}],['心存侥幸',function(p){p.risk=cl((p.risk||0)+3);return '风险+3';}]]}
];
function act(k){var g=G(),f=ensure();if(!g||!f)return;var a=ACTIONS.filter(function(x){return x.k===k;})[0];if(!a)return;
  var p=g.player;
  if((p.ap||0)<a.ap){toast('行动点不足');return;}
  if(k==='leave'&&(f.leaveUsed||0)>=15){toast('年假已用完（15天）');return;}
  var n=f.counts[k]||0;
  if(n>=3){toast('本月该行动已达3次，下月再来');return;}
  p.ap-=a.ap;f.counts[k]=n+1;
  p.metrics=p.metrics||{};p.attrs=p.attrs||{};
  var r=a.fx(p,g);
  log('自由行动「'+a.n+'」：'+r+'（行动点-'+a.ap+'）');
  save();render();}
function pickPolicy(k){var g=G(),f=ensure();if(!g||!f)return;var p=g.player;p.metrics=p.metrics||{};
  var pol=POLICIES.filter(function(x){return x.k===k;})[0];if(!pol)return;
  if(f.policy===k){toast('已是当前政策');return;}
  if((p.ap||0)<1){toast('行动点不足');return;}
  p.ap-=1;f.policy=k;pol.fx(p);
  log('政策自选「'+pol.n+'」生效：'+pol.d+'（行动点-1）');save();render();}
function pickPlan(k){var g=G(),f=ensure();if(!g||!f)return;var p=g.player;p.metrics=p.metrics||{};
  var pl=PLANS.filter(function(x){return x.k===k;})[0];if(!pl)return;
  if(f.plan===k){toast('已是当前规划');return;}
  if((p.ap||0)<1){toast('行动点不足');return;}
  p.ap-=1;f.plan=k;pl.fx(p);
  log('建设规划定为「'+pl.n+'」：'+pl.d+'，后续建设按此方向倾斜（行动点-1）');save();render();}
function transfer(target){var g=G(),f=ensure();if(!g||!f)return;var p=g.player;
  if((p.ap||0)<1){toast('行动点不足');return;}
  p.ap-=1;
  var favor=50;try{var vals=Object.values(g.favorById||{});if(vals.length)favor=vals.reduce(function(a,b){return a+b;},0)/vals.length;}catch(e){}
  var score=(p.perf||0)*0.5+favor*0.5;
  var ok=score>=45;
  f.transferIntent=ok?target:null;
  var msg=ok?('调动申请已受理：组织将结合空缺考虑你去「'+target+'」的意愿（综合评估'+Math.round(score)+'），晋升/交流时优先参考。')
            :('调动申请暂未通过：综合评估'+Math.round(score)+'偏低，先把政绩和群众口碑做上去再申请。');
  f.transferLog.unshift(msg);log(msg);save();render();}
function social(pid){var g=G(),f=ensure();if(!g||!f)return;var p=g.player;
  if((p.ap||0)<1){toast('行动点不足');return;}
  var n=(f.social[pid]||0);
  if(n>=2){toast('本月与该同事交流已够多了');return;}
  p.ap-=1;f.social[pid]=n+1;
  g.favorById=g.favorById||{};
  var before=g.favorById[pid]==null?50:g.favorById[pid];
  g.favorById[pid]=Math.min(75,before+3); /* 正常沟通小幅涨，封顶75，不设送礼收益 */
  log('与同事工作交流，好感'+before+'→'+g.favorById[pid]+'（行动点-1）');save();render();}
function fireEvent(idx,opt){var g=G(),f=ensure();if(!g||!f)return;var p=g.player;p.metrics=p.metrics||{};p.attrs=p.attrs||{};
  var ev=EVENTS[idx];if(!ev||!ev.opts[opt])return;
  if((p.ap||0)<1){toast('行动点不足');return;}
  p.ap-=1;f.eventN++;
  var r=ev.opts[opt][1](p);
  log('突发「'+ev.t+'」选「'+ev.opts[opt][0]+'」：'+r+'（行动点-1）');
  f.curEvent=null;save();render();}
function newEvent(){var f=ensure();if(!f)return;
  f.curEvent=Math.floor(Math.random()*EVENTS.length);save();render();}
function people(){var g=G();if(!g)return[];
  var out=[];var fb=g.favorById||{};
  Object.keys(fb).slice(0,6).forEach(function(pid){
    var name='同事';
    try{if(g.npcMeta&&g.npcMeta[pid]&&g.npcMeta[pid].name)name=g.npcMeta[pid].name;}catch(e){}
    out.push({pid:pid,name:name,favor:fb[pid]});});
  return out;}
var open=false;
function render(){
  var btn=document.getElementById('freeBtn'),panel=document.getElementById('freePanel');
  var g=G();
  if(!g||!g.player||!g.player.position){if(btn)btn.style.display='none';if(panel)panel.style.display='none';return;}
  if(btn)btn.style.display='block';
  if(!panel||!open)return;
  var f=ensure(),p=g.player;
  var h='<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:17px">自由行动</b><span class="sm dim">行动点 '+(p.ap||0)+'/'+(p.apMax||12)+' · 精力 '+(p.energy==null?80:Math.round(p.energy))+'</span><button class="btn sm" id="freeClose">关闭</button></div>';
  h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0">';
  ACTIONS.forEach(function(a){var n=f.counts[a.k]||0;
    h+='<button class="btn" data-free-act="'+a.k+'" style="min-height:52px;text-align:left;padding:7px 9px"><b>'+a.n+'</b> <span class="sm dim">'+a.ap+'点·本月'+n+'/3</span><br><span class="sm dim">'+a.d+'</span></button>';});
  h+='</div>';
  h+='<b>政策自选</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0 10px">';
  POLICIES.forEach(function(x){h+='<button class="btn sm" data-free-pol="'+x.k+'" style="min-height:44px;'+(f.policy===x.k?'border-color:#6D5BD6;color:#6D5BD6;font-weight:700':'')+'">'+x.n+(f.policy===x.k?' ✓':'')+'<br><span class="sm dim">'+x.d+'</span></button>';});
  h+='</div><b>建设规划方向</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0 10px">';
  PLANS.forEach(function(x){h+='<button class="btn sm" data-free-plan="'+x.k+'" style="min-height:44px;'+(f.plan===x.k?'border-color:#6D5BD6;color:#6D5BD6;font-weight:700':'')+'">'+x.n+(f.plan===x.k?' ✓':'')+'<br><span class="sm dim">'+x.d+'</span></button>';});
  h+='</div><b>自由调动申请</b><div class="sm dim" style="margin:4px 0">表达意愿，组织结合空缺与评估决定，不保证调成。'+(f.transferIntent?'当前意向：<b>'+esc(f.transferIntent)+'</b>':'')+'</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">';
  ['综合部门','经济条线','民生条线','政法条线','乡镇基层','上级机关'].forEach(function(t){h+='<button class="btn sm" data-free-tr="'+t+'" style="min-height:40px">申请去'+t+'</button>';});
  h+='</div><b>突发事件</b><div style="margin:6px 0 10px">';
  if(f.curEvent==null){h+='<button class="btn" id="freeEventBtn" style="min-height:44px">看看本月有什么突发情况</button>';}
  else{var ev=EVENTS[f.curEvent];h+='<div style="border:1px solid #f0c9c9;border-radius:10px;padding:9px;background:#fff8f8"><b>'+esc(ev.t)+'</b><div class="sm dim">'+esc(ev.d)+'</div>';
    ev.opts.forEach(function(o,i){h+='<button class="btn sm" data-free-ev="'+f.curEvent+':'+i+'" style="display:block;width:100%;min-height:42px;margin-top:6px;text-align:left">'+esc(o[0])+'</button>';});
    h+='</div>';}
  h+='</div><b>人物交往（正常工作沟通）</b><div style="margin:6px 0 10px">';
  var pp=people();
  if(!pp.length)h+='<div class="sm dim">暂无已认识的同事，先在组织架构里认识人。</div>';
  pp.forEach(function(x){h+='<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px dashed var(--line,#E7E0D4)"><span>'+esc(x.name)+' <span class="sm dim">好感'+Math.round(x.favor)+'</span></span><button class="btn sm" data-free-soc="'+esc(x.pid)+'" style="min-height:38px">交流</button></div>';});
  h+='</div>';
  if(f.log.length){h+='<b>自由行动记录</b><div class="sm dim" style="line-height:1.7;margin-top:4px">'+f.log.slice(0,6).map(esc).join('<br>')+'</div>';}
  panel.innerHTML=h;
  panel.querySelector('#freeClose').onclick=function(){open=false;panel.style.display='none';};
  panel.querySelectorAll('[data-free-act]').forEach(function(b){b.onclick=function(){act(b.getAttribute('data-free-act'));};});
  panel.querySelectorAll('[data-free-pol]').forEach(function(b){b.onclick=function(){pickPolicy(b.getAttribute('data-free-pol'));};});
  panel.querySelectorAll('[data-free-plan]').forEach(function(b){b.onclick=function(){pickPlan(b.getAttribute('data-free-plan'));};});
  panel.querySelectorAll('[data-free-tr]').forEach(function(b){b.onclick=function(){transfer(b.getAttribute('data-free-tr'));};});
  panel.querySelectorAll('[data-free-soc]').forEach(function(b){b.onclick=function(){social(b.getAttribute('data-free-soc'));};});
  panel.querySelectorAll('[data-free-ev]').forEach(function(b){b.onclick=function(){var s=b.getAttribute('data-free-ev').split(':');fireEvent(+s[0],+s[1]);};});
  var eb=panel.querySelector('#freeEventBtn');if(eb)eb.onclick=newEvent;
}
function mount(){
  if(document.getElementById('freePanel'))return; /* LIFE-NEWS-1227 悬浮自由按钮取消，入口移人生页 */
  var panel=document.createElement('div');panel.id='freePanel';
  panel.style.cssText='position:fixed;left:8px;right:8px;bottom:76px;top:64px;z-index:998;background:#FFFDF8;border:1px solid #E7E0D4;border-radius:16px;padding:14px;overflow-y:auto;display:none;box-shadow:0 8px 30px rgba(0,0,0,.18)';
  document.body.appendChild(panel);
  setInterval(render,1500);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
window.__FREE={act:act,pickPolicy:pickPolicy,pickPlan:pickPlan,transfer:transfer,social:social,fireEvent:fireEvent,newEvent:newEvent,ensure:ensure,
  open:function(){open=true;var p=document.getElementById('freePanel');if(p)p.style.display='block';render();}};
})();

;
/* CENTRAL-1231 中央层全职务(全虚构人物,按级别解锁可见,不进宣传) */
(function(){
'use strict';
var SUR='王李张刘陈杨黄赵吴周徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武莫贺赖龚文'.split(''); 
var GIV_M=['怀远','致远','明轩','文渊','守正','弘毅','景行','时中','允恭','克明','子谦','伯言','仲平','叔达','季常','元直','公瑾','子敬','幼安','长卿','建国','志强','海峰','文博','天宇','子健','俊杰','晓东','鹏飞','春生'];
var GIV_F=['秀英','玉兰','桂芳','淑芬','秀珍','玉梅','雪梅','春梅','秋菊','冬梅','丽华','秀兰','玉英','桂英','淑珍','秀云','玉琴','桂兰','淑华','秀芳','玉凤','桂珍','淑英','秀琴','玉华','桂芬','淑兰','秀梅','玉珍','桂云'];
var GIV=GIV_M;
function hsh(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return Math.abs(h)}
/* B26GEN-1231 唯一人物底册: 先生成一人一条(姓名/出生年月全表唯一),再由岗位挂人;兼任进同一记录concurrent数组,不另生成人物 */
var CONC_GROUPS=[['中共中央总书记','中央军委主席','国家主席'],['中央纪委书记','国家监察委员会主任'],['中央政法委书记','公安部部长'],['中央宣传部部长','中央网络安全和信息化委员会办公室主任'],['中央统战部部长','全国政协副主席'],['中央办公厅主任','中央直属机关工委书记'],['中央组织部部长','中央党校校长'],['国务院副总理','中央财经委员会办公室主任'],['中央和国家机关工委书记','中央社会主义学院院长']];
function concGroupOf(t){for(var i=0;i<CONC_GROUPS.length;i++)if(CONC_GROUPS[i].indexOf(t)>=0)return CONC_GROUPS[i];return [t]}
function shuffled(arr,seed){var a=arr.slice(),h=hsh(seed);for(var i=a.length-1;i>0;i--){h=(Math.imul(h,1103515245)+12345)>>>0;var j=h%(i+1),t=a[i];a[i]=a[j];a[j]=t}return a}
function registry(seed,year){
  var heads=[],seen={};
  POSTS.forEach(function(p){var grp=concGroupOf(p[0]);if(grp[0]!==p[0])return;heads.push({post:p,grp:grp})});
  var births=[];for(var y=1958;y<=1970;y++)for(var m=1;m<=12;m++)births.push(y*12+m);
  births=shuffled(births,seed+'|birth');
  var usedName={},usedBirth={},seedOff=hsh(seed)%SUR.length;
  return heads.map(function(h,i){
    
    var sex=(hsh(seed+'|sex|'+h.post[0])%5===0)?'女':'男';
    var giv=sex==='女'?GIV_F:GIV_M, name='',k=0;
    while(!name){var cand=SUR[(seedOff+(i+k)*7)%SUR.length]+giv[((i+k)*11)%giv.length];
      if(!usedName[cand])name=cand;k++}
    usedName[name]=1;
    var bi=i;while(usedBirth[births[bi%births.length]])bi++;
    var b=births[bi%births.length];usedBirth[b]=1;
    var by=Math.floor((b-1)/12),bm=((b-1)%12)+1;
    return {personId:'central|'+h.post[0],name:name,sex:sex,birthYear:by,birthMonth:bm,
      birth:by+'-'+(bm<10?'0':'')+bm,age:(year||2024)-by,
      title:h.post[0],org:h.post[1],level:h.post[2],
      concurrent:h.grp.slice(1),concurrentTitles:h.grp.slice(1)};
  });
}
/* 全职务表: [职务,机构,level] 10副国 11正国 12总书记;兼任同一personId在名册层合并 */
var POSTS=[
 /* 党中央 */
 ['中共中央总书记','中共中央',12],
 ['中共中央政治局常委','中共中央政治局',11],['中共中央政治局委员','中共中央政治局',10],
 ['中共中央书记处书记','中共中央书记处',10],
 ['中央纪委书记','中央纪委国家监委',11],['中央纪委常务副书记','中央纪委国家监委',10],['中央纪委副书记','中央纪委国家监委',9],
 ['中央办公厅主任','中央办公厅',9],['中央组织部部长','中央组织部',10],['中央宣传部部长','中央宣传部',10],
 ['中央统战部部长','中央统战部',10],['中央政法委书记','中央政法委',10],
 ['中央政策研究室主任','中央政策研究室',9],['中央外事工作委员会办公室主任','中央外办',10],
 ['中央财经委员会办公室主任','中央财办',9],['中央机构编制委员会办公室主任','中央编办',9],
 ['中央国家安全委员会办公室主任','中央国安办',9],['中央网络安全和信息化委员会办公室主任','中央网信办',9],
 ['中央军民融合发展委员会办公室常务副主任','中央军民融合办',9],
 ['中央全面深化改革委员会办公室常务副主任','中央改革办',9],
 ['中央全面依法治国委员会办公室副主任','中央依法治国办',9],
 ['中央巡视工作领导小组办公室主任','中央巡视办',9],
 ['中央党校校长','中央党校',10],['中央党史和文献研究院院长','中央党史和文献研究院',9],
 ['中央社会主义学院院长','中央社会主义学院',9],['中央直属机关工委书记','中央直属机关工委',9],
 ['中央和国家机关工委书记','中央和国家机关工委',9], 
 /* 国家机构 */
 ['国家主席','中华人民共和国',11],['国家副主席','中华人民共和国',11], /* B32 */
 ['全国人大常委会委员长','全国人大常委会',11],['全国人大常委会副委员长','全国人大常委会',10],['全国人大常委会秘书长','全国人大常委会',9],
 ['国务院总理','国务院',11],['国务院副总理','国务院',10],['国务委员','国务院',10],['国务院秘书长','国务院',9],
 ['全国政协主席','全国政协',11],['全国政协副主席','全国政协',10],['全国政协秘书长','全国政协',9],
 ['中央军委主席','中央军事委员会',11],['中央军委副主席','中央军事委员会',10],['中央军委委员','中央军事委员会',10],
 ['国家监察委员会主任','国家监察委员会',10],
 ['最高人民法院院长','最高人民法院',10],['最高人民检察院检察长','最高人民检察院',10],
];
var MINISTRIES=['外交部','国防部','国家发展和改革委员会','教育部','科学技术部','工业和信息化部','国家民族事务委员会','公安部','国家安全部','民政部','司法部','财政部','人力资源和社会保障部','自然资源部','生态环境部','住房和城乡建设部','交通运输部','水利部','农业农村部','商务部','文化和旅游部','国家卫生健康委员会','退役军人事务部','应急管理部','中国人民银行','审计署'];
var MIN_TITLE={'国家发展和改革委员会':'国家发展和改革委员会主任','国家民族事务委员会':'国家民族事务委员会主任','国家卫生健康委员会':'国家卫生健康委员会主任','中国人民银行':'中国人民银行行长','审计署':'审计署审计长'};  /* B32 */
MINISTRIES.forEach(function(m){POSTS.push([MIN_TITLE[m]||(m+'部长'),m,9])});
var DIRECT=['海关总署','国家税务总局','国家市场监督管理总局','国家金融监督管理总局','中国证券监督管理委员会','国家广播电视总局','国家体育总局','国家统计局','国家知识产权局','国家国际发展合作署','国家医疗保障局','国务院参事室','国家机关事务管理局'];
var DIR_TITLE={'海关总署':'海关总署署长','中国证券监督管理委员会':'中国证券监督管理委员会主席','国家国际发展合作署':'国家国际发展合作署署长','国务院参事室':'国务院参事室主任'}; /* B32 */
DIRECT.forEach(function(m){POSTS.push([DIR_TITLE[m]||(m+'局长'),m,9])});
var GROUPS=['中华全国总工会主席','共青团中央书记处第一书记', '全国妇联主席','中国科协主席','中国文联主席','中国作协主席','中国侨联主席','中国残联主席','全国工商联主席','中国红十字会会长'];
GROUPS.forEach(function(t){POSTS.push([t,'中央群团组织',t==='中华全国总工会主席'?10:9])}); 

window.CENTRAL={
 POSTS:POSTS,registry:registry,CONC_GROUPS:CONC_GROUPS,SUR:SUR,GIV_M:GIV_M,GIV_F:GIV_F, /* B26GEN 唯一底册 */
 organOf:function(title){return (window.CONC&&CONC.centralOrgan)?CONC.centralOrgan(title):''},
 /* 可见层级: <8不可见; 8-9政治局委员层(<=10); 10常委层(<=11); >=11全部含总书记 */
 visibleMax:function(lv){return lv>=11?12:lv>=10?11:lv>=8?10:-1},
 roster:function(g,maxOverride){
   var lv=(g&&g.player&&g.player.level)||0, max=(typeof maxOverride==='number')?maxOverride:this.visibleMax(lv);
   if(max<0)return [];
   var seed=(g&&g.centralSeed)||'c1';
   var playerTitle=(g.player.position||{}).title||'';
   return registry(seed,g&&g.year).filter(function(r){return r.level<=max}).map(function(r){
     var isPlayer=(r.title===playerTitle||r.concurrent.indexOf(playerTitle)>=0);
     return {title:r.title,org:r.org,level:r.level,
       levelName:r.level===12?'正国级':r.level===11?'正国级':r.level===10?'副国级':'正部级',
       personId:isPlayer?'player':r.personId,name:isPlayer?g.player.name:r.name,
       birth:isPlayer?(((g.player.birthYear||((g.year||2024)-(g.player.age||60)))+'-'+(((g.player.birthMonth||1)<10?'0':'')+(g.player.birthMonth||1)))):r.birth,
       birthYear:isPlayer?g.player.birthYear:r.birthYear,birthMonth:isPlayer?g.player.birthMonth:r.birthMonth,
       concurrent:r.concurrent.slice(),concurrentTitles:r.concurrentTitles.slice(),sex:isPlayer?(g.player.sex||'男'):r.sex,
       age:isPlayer?(g.player.age||60):r.age,isPlayer:isPlayer};
   });
 },
 pool:function(level){
   return POSTS.filter(function(p){return p[2]===level}).map(function(p){
     return {t:p[0],org:'中央',orgName:p[1],unit:p[1],sec:'',level:level,
       note:level===12?'党的最高领导职务,完整程序产生':level===11?'正国级,差额考察':level===10?'副国级,政治局层':'中央正部级'};
   });
 },
 cardHtml:function(g){
   var lv=(g&&g.player&&g.player.level)||0;
   var rows=this.roster(g,lv<8?12:undefined);
   var h='<div class="card"><div class="ch"><span class="ic">央</span><h3>中央层名册'+(lv<8?'（只读）':'')+'</h3><span class="tail">'+(lv<8?'中央层名册（只读）· 正部级解锁完整中央层':'虚构人物 · 按级别解锁')+'</span></div>';
   [12,11,10,9].forEach(function(L){
     var sub=rows.filter(function(r){return r.level===L});
     if(!sub.length)return;
     h+='<h4 style="margin:12px 0 6px;font-size:15px">'+(L===12?'总书记':L===11?'正国级':L===10?'副国级':'中央正部级')+'</h4>';
     sub.forEach(function(r){
       h+='<div class="kv" style="padding:3px 0"><span>'+r.title+(r.isPlayer?' <b style="color:var(--primary)">你</b>':'')+'</span><span class="sm">'+r.name+' · '+r.age+'岁 · '+r.org+'</span></div>';
     });
   });
   return h+'</div>';
 }
};
/* 组织页底部注入中央名册(仅解锁后) */
var _obs=null;
function inject(){
  return; /* B50GHOST 中央名册注入卡停用,防切层级叠字 */
  try{
    if(window.__PAGE!=='org'||!window.G)return;
    if(document.getElementById('centralCard'))return;
    var html=window.CENTRAL.cardHtml(window.G);
    if(!html)return;
    var host=document.querySelector('#game .page')||document.getElementById('game');
    if(!host)return;
    var d=document.createElement('div');d.id='centralCard';d.innerHTML=html;host.appendChild(d);
  }catch(e){}
}
setInterval(inject,800);
})();

;
/* CENTRAL2-1231 兼任矩阵+中央办件 */
(function(){
'use strict';
if(!window.CENTRAL)return;
/* 兼任矩阵: 同组同一personId一人多职(虚构人物),玩家任组内任一职全组显示本人 */
var GROUPS=[
 ['中共中央总书记','中央军委主席','国家主席'],
 ['中央纪委书记','国家监察委员会主任'],
 ['中央政法委书记','公安部部长'],
 ['中央宣传部部长','中央网络安全和信息化委员会办公室主任'],
 ['中央统战部部长','全国政协副主席'],
 ['中央办公厅主任','中央直属机关工委书记'],
 ['中央组织部部长','中央党校校长'],
 ['国务院副总理','中央财经委员会办公室主任'],
 ['中央和国家机关工委书记','中央社会主义学院院长'],
 ['最高人民法院院长'],
 ['最高人民检察院检察长']
];
CENTRAL.CONC_GROUPS=GROUPS;
function groupOf(title){for(var i=0;i<GROUPS.length;i++)if(GROUPS[i].indexOf(title)>=0)return GROUPS[i];return [title]}
CENTRAL.groupOf=groupOf;
var _roster=CENTRAL.roster.bind(CENTRAL);
CENTRAL.roster=function(g,maxOverride){
  var rows=_roster(g,maxOverride), byTitle={};
  rows.forEach(function(r){byTitle[r.title]=r});
  var playerTitle=(g&&g.player&&g.player.position||{}).title||'';
  var playerGroup=groupOf(playerTitle);
  rows.forEach(function(r){
    var grp=groupOf(r.title);
    r.concurrentTitles=grp.filter(function(t){return t!==r.title});
    r.__concGroupHead=(grp.length<=1||grp[0]===r.title); /* B26B29-1231 B26 一人多岗收敛为一条 */
    if(grp.length>1){
      var head=byTitle[grp[0]]||r;
      /* 同组同人: 以组首职务的虚构人为准; 玩家在组内则全组本人 */
      if(playerGroup===grp&&grp.indexOf(playerTitle)>=0){
        r.personId='player';r.name=g.player.name;r.age=g.player.age||60;r.isPlayer=true;
      }else{
        r.personId=head.personId;r.name=head.name;r.age=head.age;r.isPlayer=false;
      }
    }
  });
  return rows.filter(function(r){return r.__concGroupHead});
};
CENTRAL.syncConcurrent=function(g){
  if(!g||!g.player)return [];
  var p=g.player,title=(p.position||{}).title||'';
  var grp=groupOf(title);
  var isCentral=CENTRAL.POSTS.some(function(x){return x[0]===title});
  if(!isCentral)return (p.concurrent||[]);
  var orgOf={};CENTRAL.POSTS.forEach(function(x){orgOf[x[0]]=x[1]});
  p.concurrent=grp.filter(function(t){return t!==title}).map(function(t){
    return {title:t,org:orgOf[t]||'中央',central:true,startedAt:(g.year||2024)+'-'+(g.month||1)};
  });
  return p.concurrent;
};
setInterval(function(){try{if(window.G)CENTRAL.syncConcurrent(window.G)}catch(e){}},1200);
/* 名册卡显示兼任 */
var _card=CENTRAL.cardHtml.bind(CENTRAL);
CENTRAL.cardHtml=function(g){
  var lv=(g&&g.player&&g.player.level)||0;
  var rows=CENTRAL.roster(g,lv<8?12:undefined);
  var h='<div class="card"><div class="ch"><span class="ic">央</span><h3>中央层名册'+(lv<8?'（只读）':'')+'</h3><span class="tail">'+(lv<8?'中央层名册（只读）· 正部级解锁完整中央层':'虚构人物 · 按级别解锁 · 兼任同人')+'</span></div>';
  [12,11,10,9].forEach(function(L){
    var sub=rows.filter(function(r){return r.level===L});
    if(!sub.length)return;
    h+='<h4 style="margin:12px 0 6px;font-size:15px">'+(L===12?'总书记':L===11?'正国级':L===10?'副国级':'中央正部级')+'</h4>';
    sub.forEach(function(r){
      h+='<div class="kv" style="padding:3px 0"><span>'+r.title+(r.isPlayer?' <b style="color:var(--primary)">你</b>':'')+
        (r.concurrentTitles&&r.concurrentTitles.length?'<span class="sm" style="color:#6D5BD6"> 兼任：'+r.concurrentTitles.join('、')+'</span>':'')+
        '</span><span class="sm">'+r.name+' · '+r.age+'岁 · '+r.org+'</span></div>';
    });
  });
  return h+'</div>';
};
/* 中央办件模板 lv9省部/10副国/11正国/12总书记(此前lv9+回退科员模板) */
if(window.TASK&&TASK.TEMPLATES){
 TASK.TEMPLATES[9]=[
  {k:'c9a',n:'主持 N 次省委常委会',need:2,unit:'次',ap:3,reward:{exam:28,rep:12},desc:'重大事项集体决策'},
  {k:'c9b',n:'推动 N 项全省改革',need:2,unit:'项',ap:3,reward:{exam:27,perf:14},desc:'改革落地见效'},
  {k:'c9c',n:'化解 N 次重大风险',need:2,unit:'次',ap:3,reward:{exam:26,stab:12},desc:'守住安全底线'},
  {k:'c9d',n:'完成 N 件民生实事',need:4,unit:'件',ap:2,reward:{exam:24,liv:10},desc:'群众可感可及'}];
 TASK.TEMPLATES[10]=[
  {k:'c10a',n:'参加 N 次政治局会议',need:2,unit:'次',ap:3,reward:{exam:30,rep:14},desc:'参与重大决策'},
  {k:'c10b',n:'牵头 N 项中央专项工作',need:2,unit:'项',ap:3,reward:{exam:30,perf:16},desc:'跨部门统筹协调'},
  {k:'c10c',n:'赴 N 省调研督导',need:3,unit:'省',ap:3,reward:{exam:28,rep:12},desc:'督导中央决策落实'},
  {k:'c10d',n:'处置 N 次重大突发事件',need:1,unit:'次',ap:4,reward:{exam:30,stab:14},desc:'靠前指挥'}];
 TASK.TEMPLATES[11]=[
  {k:'c11a',n:'主持 N 次中央重要会议',need:2,unit:'次',ap:3,reward:{exam:32,rep:16},desc:'议大事定方向'},
  {k:'c11b',n:'审议 N 项重大政策',need:3,unit:'项',ap:3,reward:{exam:32,perf:18},desc:'事关全局长远'},
  {k:'c11c',n:'完成 N 次重要外事活动',need:2,unit:'次',ap:3,reward:{exam:30,rep:14},desc:'服务国家大局'},
  {k:'c11d',n:'督导 N 项中央决策落实',need:2,unit:'项',ap:3,reward:{exam:30,stab:12},desc:'打通落实最后一公里'}];
 TASK.TEMPLATES[12]=[
  {k:'c12a',n:'主持 N 次政治局常委会会议',need:2,unit:'次',ap:3,reward:{exam:34,rep:18},desc:'最高决策议事'},
  {k:'c12b',n:'审定 N 项全局性重大部署',need:2,unit:'项',ap:4,reward:{exam:34,perf:20},desc:'把方向谋大局定政策'},
  {k:'c12c',n:'听取 N 次中央专项汇报',need:3,unit:'次',ap:3,reward:{exam:32,rep:14},desc:'抓落实促发展'},
  {k:'c12d',n:'赴 N 地考察调研',need:2,unit:'地',ap:3,reward:{exam:32,liv:12},desc:'深入基层一线'}];
}
})();

;
/* CENTRAL2B lv9+ central tasks */
(function(){'use strict';
if(window.TASK&&!TASK.__centralWrapped){TASK.__centralWrapped=true;var _init=TASK.init;
TASK.init=function(g,level){if((level||0)>=9&&TASK.TEMPLATES[level]){var p=g.player;
var _tpl=TASK.TEMPLATES[level];
if(level===9&&/部长|主任|局长|行长|署长|主席|书记$/.test((p.position||{}).title||'')&&!/省委书记|自治区党委书记|市委书记/.test((p.position||{}).title||''))
 _tpl=[{k:'c9m1',n:'主持 N 次部党组会议',need:2,unit:'次',ap:3,reward:{exam:28,rep:12},desc:'部委重大事项集体决策'},
 {k:'c9m2',n:'推动 N 项重点改革任务落地',need:2,unit:'项',ap:3,reward:{exam:28,perf:14},desc:'全国性政策落地'},
 {k:'c9m3',n:'赴 N 地调研督导政策执行',need:2,unit:'地',ap:3,reward:{exam:26,liv:10},desc:'一线调研督导'},
 {k:'c9m4',n:'审定 N 项部门规章与规范性文件',need:2,unit:'项',ap:3,reward:{exam:26,rep:10},desc:'依法行政'}];
p.tasks=_tpl.map(function(t,i){return{id:i,key:t.k,name:String(t.n).replace(/N/g,String(Math.max(1,Math.ceil(t.need/2)))),need:Math.max(1,Math.ceil(t.need/2)),done:0,unit:t.unit,ap:t.ap,reward:Object.assign({},t.reward),desc:t.desc||'',routine:i<2,target:'中央层',deadline:'本月内办结',central:true}});
p.tasksLevel=level;return;}return _init(g,level);};}})();

;
/* ACCEPT-1231 内部验收直达(仅internal+口令解锁后) */
(function(){
'use strict';
if(!window.BUILD_CONFIG||!window.BUILD_CONFIG.internal)return;
var POSTS={
 county:{label:'县级主官',title:'县长',org:'县人民政府',age:45,lv:4,rank:'正处级',local:true},
 city:{label:'市级主官',title:'市长',org:'市人民政府',age:52,lv:6,rank:'正厅级',local:true},
 9:{label:'正部级',title:'财政部部长',org:'财政部',age:58},
 10:{label:'副国级',title:'中共中央政治局委员',org:'中共中央政治局',age:60},
 11:{label:'正国级',title:'中共中央政治局常委',org:'中共中央政治局',age:61},
 12:{label:'总书记',title:'中共中央总书记',org:'中共中央',age:62}
};
var RANK={9:'正部级',10:'副国级',11:'正国级',12:'正国级'};
var busy=false;
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
function toast(m){if(window.__TEST_LOCK_TOAST__)window.__TEST_LOCK_TOAST__(m)}
function inGame(){/* ACCEPTFIX 科员档 title/org 可为空,认 maintab 与 rankTitle/unitNow */if(!(window.G&&G.player))return false;if(document.querySelector('[data-maintab]'))return true;var pos=G.player.position||{};return !!(pos.title||pos.org||pos.rankTitle||pos.unitNow||pos.unit)}
function apply(lv){
  var g=window.G,p=g&&g.player,post=POSTS[lv];
  if(!p||!post)return false;
  if(post.local){var _pos=p.position||{};var _county=_pos.county||'鹿城区',_city=_pos.city||'温州市',_prov=_pos.province||'浙江省';
    post=Object.assign({},post,{title:lv==='county'?(/区$/.test(_county)?'区长':'县长'):'市长',
      org:(lv==='county'?_county:_city)+'人民政府'});lv=post.lv;}
  /* ACCEPTSYNC 改档同步地区/机构/职级/直接领导,摘要同源 */
  p.level=lv;p.stage=lv;p.levelNum=lv;p.lv=lv;p.rank=post.rank||RANK[lv];
  p.rankId=p.rank;p.title=post.title;p.org=post.org;p.sidelined=false;
  p.leader=null;p.__directLeaderId=null;
  if(!p.age||p.age<post.age)p.age=post.age;
  p.birthYear=(g.year||2024)-p.age;
  p.politics='中共党员';if(!p.partyJoinYear)p.partyJoinYear=(g.year||2024)-30;
  p.tenureInLevel=61;p.virtualMonths=0;g.monthsWorked=Math.max(g.monthsWorked||0,61);
  p.postStartAbs=(g.year||2024)*12+(g.month||1)-61;p.postSinceAbs=p.postStartAbs;
  p.perf=95;p.examPts=95;p.ap=p.apMax||12;
  p.attrs=p.attrs||{};p.attrs.clean=Math.max(p.attrs.clean||0,90);
  p.metrics=p.metrics||{};p.metrics.welfare=Math.max(p.metrics.welfare||0,90);
  if((g.stable||0)<90)g.stable=90;
  p.position=Object.assign({},p.position||{},{
    rankTitle:post.title,title:post.title,unitNow:post.org,unit:post.org,
    orgNow:post.org,org:post.org,secNow:'',sec:'',
    province:post.local?((p.position&&p.position.province)||'浙江省'):'北京市',
    city:post.local?((p.position&&p.position.city)||'温州市'):'北京市',
    county:post.local?((p.position&&p.position.county)||'鹿城区'):'东城区',
    provinceCode:post.local?((p.position&&p.position.provinceCode)||'330000'):'110000',
    cityCode:post.local?((p.position&&p.position.cityCode)||'330300'):'110000',
    countyCode:post.local?((p.position&&p.position.countyCode)||'330302'):'110101',
    area:post.local?((p.position&&p.position.county)||'鹿城区'):'东城区',
    role:post.title,level:lv,rank:p.rank,
    type:post.local?'地方主官 · 决策权限':'中央层 · 决策权限',perm:'decide',kind:post.local?'gov':'party'});
  g.__regCache={};g.__orgX=null;g.__orgX2=null;window.__orgViewScope=post.local?(lv>=6?'city':'district'):'central';window.__orgScopeManual=null;g.townGrid=null;
  g.vacancy=null;g.promoFlow=null;g.breakPromoActive=null;g.__rankV=null;g.leaderCache=null;
  if(window.CENTRAL&&CENTRAL.syncConcurrent)CENTRAL.syncConcurrent(g);
  if(window.TASK&&TASK.init)TASK.init(g,lv);
  p.promos=p.promos||[];
  p.promos.push({date:(g.year||2024)+'年'+(g.month||1)+'月',level:lv,name:post.rank||RANK[lv],title:post.title,unit:post.org});
  p.history=p.history||[];
  p.history.push((g.year||2024)+'年'+(g.month||1)+'月 · 内部验收直达 · 任'+post.title+'（'+post.org+'，'+(post.rank||RANK[lv])+'）');
  var cc=document.getElementById('centralCard');if(cc)cc.remove();
  if(window.__save)window.__save();
  if(window.renderGame)renderGame();
  toast('已直达'+post.label+'：'+post.title+'（内部验收档）');
  [1200,2800,4500].forEach(function(ms){setTimeout(dismissModals,ms)});
  setTimeout(function(){
    var a=document.querySelector(post.local?'[data-maintab="plan"]':'[data-maintab="org"]');if(a)a.click();
    setTimeout(function(){var c=document.getElementById('centralCard');if(c)c.scrollIntoView()},900);
  },500);
  return true;
}
function dismissModals(){
  var mc=document.getElementById('meetClose')||document.querySelector('[data-lifeclose]');if(mc){mc.click();return true}
  var bs=[].slice.call(document.querySelectorAll('#modalHost button,button'));
  var b=bs.find(function(x){return ['确认就任','知道了','收下','稍后','跳过'].some(function(k){return x.textContent.indexOf(k)>=0})&&x.offsetParent});
  if(b){b.click();return true}return false;
}
async function ensureGame(){
  if(inGame())return true;
  var resume=document.getElementById('btnResume');
  if(resume&&!resume.disabled&&resume.offsetParent!==null){
    resume.click();
    for(var i=0;i<40&&!inGame();i++){await sleep(150);dismissModals()}
    if(inGame())return true;
  }
  var nb=document.getElementById('btnNewGame');
  if(nb&&!nb.disabled){nb.click();await sleep(800)}
  for(var j=0;j<20;j++){
    if(document.querySelector('.jp-card:not(.dis)'))break;
    var n=document.getElementById('enName');if(n&&!n.value)n.value='陆晓峰';
    var c=document.getElementById('enLangOk');
    if(c&&!c.checked){c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))}
    var cf=document.getElementById('enConfirm');if(cf)cf.click();
    await sleep(600);
  }
  var card=document.querySelector('.jp-card:not(.dis)');
  if(card){
    card.scrollIntoView({block:'center'});
    var sel=card.querySelector('.jp-select');if(sel)sel.click();
    await sleep(700);
    var bar=document.getElementById('takeBar');if(bar)bar.click();
    await sleep(500);
  }
  for(var k=0;k<40&&!inGame();k++){await sleep(150);dismissModals()}
  for(var m=0;m<8;m++){if(!dismissModals())break;await sleep(400)}
  return inGame();
}
async function go(lv){
  if(busy)return;busy=true;
  var panel=document.getElementById('acceptPanel');if(panel)panel.style.display='none';
  try{
    toast('正在直达'+POSTS[lv].label+'…');
    if(!await ensureGame()){toast('自动开局没走通：先手动开局选岗就任，再点验收直达。');return}
    if(!apply(lv))toast('直达失败：当前档无玩家数据，先手动开局选岗就任再点。');
  }catch(e){toast('直达失败：'+(e&&e.message||e))}
  finally{busy=false}
}
function mount(){
  if(document.getElementById('acceptBtn'))return;
  var btn=document.createElement('button');btn.id='acceptBtn';btn.type='button';
  btn.textContent='验收直达 · 县长'; /* B59LEGEND */
  btn.style.cssText='position:fixed;right:10px;top:calc(env(safe-area-inset-top,0px) + 64px);z-index:99998;'+
    'min-height:44px;padding:10px 14px;border:0;border-radius:999px;background:#6D5BD6;color:#fff;'+
    'font-size:15px;box-shadow:0 6px 20px rgba(47,42,51,.28);display:none';
  var panel=document.createElement('div');panel.id='acceptPanel';
  panel.style.cssText='position:fixed;right:10px;top:calc(env(safe-area-inset-top,0px) + 116px);z-index:99998;'+
    'width:min(300px,calc(100vw - 20px));background:#FFFDF8;border:1px solid #E7E0D4;border-radius:16px;'+
    'padding:14px;box-shadow:0 12px 32px rgba(60,45,20,.20);display:none';
  var h='<div style="font-size:15px;margin-bottom:4px">内部验收直达</div>'+
    '<div style="font-size:12.5px;color:#8A827B;line-height:1.6;margin-bottom:10px">'+
    '验7阶段先点第一档县级主官·县长。点一档直接到该级别，不用从科员玩。没开局会自动开局；会改当前内部档职务，不碰正式存档。</div>';
  ['county','city',9,10,11,12].forEach(function(lv){
    var hot=lv==='county';
    h+='<button type="button" data-accept-lv="'+lv+'" style="display:block;width:100%;min-height:'+(hot?60:48)+'px;'+
      'margin:8px 0;border:'+(hot?'2px solid #6D5BD6':'1px solid #D8D0FF')+';border-radius:12px;background:'+(hot?'#6D5BD6':'#F0EDFF')+';color:'+(hot?'#fff':'#2F2A33')+';'+
      'font-size:'+(hot?17:15)+'px;font-weight:'+(hot?700:400)+';text-align:left;padding:10px 14px">'+POSTS[lv].label+' · '+POSTS[lv].title+(hot?'（验7阶段点这里）':'')+'</button>';
  });
  panel.innerHTML=h;
  document.body.appendChild(btn);document.body.appendChild(panel);
  btn.onclick=function(){panel.style.display=panel.style.display==='none'?'block':'none'};
  panel.querySelectorAll('[data-accept-lv]').forEach(function(b){
    b.onclick=function(){var v=b.getAttribute('data-accept-lv');go(isNaN(+v)?v:+v)};
  });
  var paramDone=false;
  function paramGo(){
    if(paramDone||window.__TEST_LOCK__)return;
    var m=/[?&]accept=([a-z0-9]+)/i.exec(location.search);if(!m)return;
    var map={county:'county',mayor:'city',city:'city',minister:9,'9':9,'10':10,'11':11,'12':12};
    var lv=map[m[1].toLowerCase()];if(lv===undefined)return;
    paramDone=true;go(lv);
  }
  setInterval(function(){
    var unlocked=!window.__TEST_LOCK__;
    btn.style.display=unlocked?'block':'none';
    if(!unlocked)panel.style.display='none';
    else paramGo();
  },700);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
window.__ACCEPT={apply:apply,go:go,posts:POSTS};
})();

;
/* CENTRALTAB-1231 中央层单独页签(默认中央页) */
(function(){
'use strict';
if(!window.CENTRAL||window.__CENTRALTAB)return;window.__CENTRALTAB=true;

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function isCentralPost(g){var p=(g&&g.player)||{},t=((p.position||{}).title||'');
  return (p.level||0)>=10||CENTRAL.POSTS.some(function(x){return x[0]===t})}
function effScope(g){
  var lv=(g&&g.player&&g.player.level)||0;
  if(lv<8)return window.__orgViewScope==='central'?'central':window.__orgViewScope; /* 只读名册 */
  if(window.__orgViewScope==='central')return 'central';
  /* 默认中央只在未选层级时(直达已写central/刷新恢复scope为空);
     显式province/city/district(含预热预计算)必须尊重,否则中央页会缓存进省级key */
  if(!window.__orgViewScope&&isCentralPost(g))return 'central';
  return window.__orgViewScope;
}
CENTRAL.isCentralPost=isCentralPost;CENTRAL.effOrgScope=effScope;
function segHtml(g,cur){
  var pos=(g.player&&g.player.position)||{};
  var tabs=[['central','中央'],['province','省级'],['city','市级'],['district','区县']];
  return '<div class="orgSeg" role="tablist" aria-label="组织层级">'+tabs.map(function(p){
    var on=cur===p[0];
    return '<button type="button" class="'+(on?'on':'')+'" data-orglvv="'+p[0]+'" aria-pressed="'+on+'">'+p[1]+'</button>';
  }).join('')+'</div>'+ /* B46 含权移出中央(本地岗位表不在中央页) */
  '<div class="orgRow2"><button type="button" class="orgChip" data-unmarried="1" title="私人关系视图，政府网站不出现">未婚</button></div>';
}
function centralHtml(g){
  var _lv=(g&&g.player&&g.player.level)||0;
  var rows=CENTRAL.roster(g,_lv<8?12:undefined);
  var head='<div class="orgFilter" id="orgFilter"><div class="orgCrumbRow">'+
    '<button type="button" class="orgBackBtn" data-orgback="1" aria-label="返回上一级">‹ 返回</button>'+
    '<div class="orgPath"><b>全国 · 中央层</b></div>'+
    '<button type="button" class="orgCloseBtn" data-orgclose="1" aria-label="关闭组织架构回任务页">✕</button></div>'+
    segHtml(g,'central')+'</div>';
  /* ORGUNI 系统->席次与省市县同构; 禁止按正国/副国分组 */
  var byTitle={};rows.forEach(function(x){byTitle[x.title]=x});
  var usedName={};rows.forEach(function(r){usedName[r.name]=1});
  
  var poolI=0;
  function extraSeat(title,org,level,levelName,i,avoidSur){
    var h0=0,s0=title+'|'+i;for(var k0=0;k0<s0.length;k0++)h0=(h0*31+s0.charCodeAt(k0))>>>0;
    var sex=(h0%5===0)?'女':'男';
    var giv=sex==='女'?CENTRAL.GIV_F:CENTRAL.GIV_M, nm='';
    while(!nm){var idx=poolI++;
      var sur=CENTRAL.SUR[(idx*7+13)%CENTRAL.SUR.length];
      if(avoidSur&&avoidSur[sur])continue;
      var cand=sur+giv[((idx*11)+5)%giv.length];
      if(!usedName[cand])nm=cand;}
    usedName[nm]=1;if(avoidSur)avoidSur[nm.charAt(0)]=1;
    var h=0;for(var k=0;k<nm.length;k++)h=(h*31+nm.charCodeAt(k))>>>0;
    return {title:title,org:org,level:level,levelName:levelName,personId:'central|'+title+'|'+i,
      name:nm,sex:sex,age:58+(h%10),birth:'',concurrentTitles:[],isPlayer:false};
  }
  function expand(title,total){
    var base=byTitle[title];if(!base)return [];
    var out=[base],avoidSur={};avoidSur[base.name.charAt(0)]=1;if(title==='中共中央政治局常委'&&byTitle['中共中央总书记'])avoidSur[byTitle['中共中央总书记'].name.charAt(0)]=1;
    for(var i=1;i<total;i++)out.push(extraSeat(title,base.org,base.level,base.levelName,i,avoidSur));
    return out;
  }
  function pick(titles){return titles.map(function(t){return byTitle[t]}).filter(Boolean)}
  function leaderPerson(r){
    if(r.level>=12||r.title==='中共中央总书记')return null;
    var lt=null;
    if(r.level>=10)lt='中共中央总书记';
    else if(/^(中央|中共)/.test(r.title))lt='中共中央书记处书记';
    else if(r.org==='中央群团组织')lt='全国政协主席';
    else lt='国务院副总理';
    var lr=byTitle[lt];
    return lr?{name:lr.name,title:lt,personId:lr.personId}:{name:'',title:lt,personId:''};
  }
  function sexEdu(r){
    var h=0,s=String(r.personId||r.name);for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;
    return {sex:r.sex||'男',edu:['本科','硕士','博士','硕士'][h%4]}; 
  }
  function card(r){
    var conc=(r.concurrentTitles&&r.concurrentTitles.length)
      ?'<span class="concLine">兼任：'+r.concurrentTitles.map(esc).join('；兼任：')+'</span>':'';
    var ld=leaderPerson(r);
    var tag=ld?(ld.name
      ?'<span class="orgLeadTag" data-orglead="'+encodeURIComponent(JSON.stringify(ld))+'">↑'+esc(ld.name)+'</span>'
      :'<span class="orgLeadTag">↑'+esc(ld.title)+'</span>')
      :'<span class="orgLeadTag">本级最高</span>';
    var se=sexEdu(r);
    var sub=[r.levelName,r.age+'岁',se.sex,se.edu,r.org].filter(Boolean).map(esc).join(' · ');
    var payload=encodeURIComponent(JSON.stringify({name:r.name,title:r.title,org:r.org,levelName:r.levelName,age:r.age,sex:se.sex,edu:se.edu,personId:r.personId,isPlayer:!!r.isPlayer,conc:conc?'兼任：'+r.concurrentTitles.join('、'):'',leader:ld?('直接领导：'+(ld.name||ld.title)):'直接领导：无（本级最高）',birth:r.birth||''}));
    return '<button type="button" class="orgLeader'+(r.isPlayer?' isPlayerCard':'')+'" data-centralperson="'+payload+'" data-cardlines="4">'+
      (window.AV?AV.box(r.name,{size:36,height:36,sex:se.sex,age:r.age,personId:r.personId,me:!!r.isPlayer}):'')+
      '<span class="bd"><span class="orgL1"><span class="nm">'+esc(r.name)+
      (r.isPlayer?'<span class="youBadge">你</span>':'')+'</span>'+tag+'</span>'+
      '<span class="tt">'+esc(r.title)+'</span>'+conc+
      '<span class="sub">'+sub+'</span></span></button>';
  }
  function seatBox(label,seats){
    if(!seats.length)return '';
    return '<div class="orgSeatBox"><div class="orgSeatBoxHd"><b>'+esc(label)+'</b>'+
      '<span>共 '+seats.length+' 席，现任 '+seats.length+' 人</span></div>'+
      seats.map(card).join('')+'</div>';
  }
  function section(sys,title,boxes){
    var inner=boxes.join('');if(!inner)return '';
    var n=boxes.length;
    return '<section class="orgGroup" data-orggroup="'+esc(sys+'|'+title)+'">'+
      '<div class="orgGroupHd"><span class="sys">'+esc(sys)+'</span><b>'+esc(title)+'</b>'+
      '<span class="cnt">下设 '+n+' 个班子 · 点开看全班人马</span></div>'+inner+'</section>';
  }
  var assigned={};
  function mark(seats){seats.forEach(function(r){assigned[r.title]=1});return seats}
  var standing=expand('中共中央政治局常委',7); 
  if(byTitle['中共中央总书记']&&standing.length)standing=[byTitle['中共中央总书记']].concat(standing.slice(0,6));
  else if(byTitle['中共中央总书记'])standing=[byTitle['中共中央总书记']];
  var members=expand('中共中央政治局委员',24);
  var partyOrgans=rows.filter(function(r){
    return /^(中央|中共)/.test(r.title)&&['中共中央总书记','中共中央政治局常委','中共中央政治局委员','中共中央书记处书记','中央纪委书记','中央纪委常务副书记','中央纪委副书记'].indexOf(r.title)<0;
  });
  var ministries=rows.filter(function(r){return /(部长|主任|行长|审计长)$/.test(r.title)&&r.org!=='中央群团组织'&&!/^(中央|中共)/.test(r.title)&&['国家发展和改革委员会主任','教育部部长','科学技术部部长','工业和信息化部部长','国家民族事务委员会主任','公安部部长','国家安全部部长','民政部部长','司法部部长','财政部部长','人力资源和社会保障部部长','自然资源部部长','生态环境部部长','住房和城乡建设部部长','交通运输部部长','水利部部长','农业农村部部长','商务部部长','文化和旅游部部长','国家卫生健康委员会主任','退役军人事务部部长','应急管理部部长','中国人民银行行长','审计署审计长','国防部部长','外交部部长'].indexOf(r.title)>=0});
  var direct=rows.filter(function(r){return r.level===9&&r.org!=='中央群团组织'&&!/^(中央|中共)/.test(r.title)&&ministries.indexOf(r)<0&&['全国人大常委会秘书长','国务院秘书长','全国政协秘书长'].indexOf(r.title)<0});
  var groups=rows.filter(function(r){return r.org==='中央群团组织'});
  [standing,members,partyOrgans,ministries,direct,groups].forEach(mark);
  var body='';
  body+=section('党中央系统','中共中央政治局',[
    seatBox('政治局常委',standing),seatBox('政治局委员',members)]);
  body+=section('党中央系统','中共中央书记处',[
    seatBox('中共中央书记处',mark(pick(['中共中央书记处书记'])))]);
  body+=section('党中央系统','中央纪委国家监委',[
    seatBox('中央纪委国家监委班子',mark(pick(['中央纪委书记','中央纪委常务副书记','中央纪委副书记'])))]);
  body+=section('党中央系统','中央各部委',[
    seatBox('中央各部委',partyOrgans)]);
  body+=section('国家机构','中华人民共和国',[
    seatBox('国家主席、副主席',mark(pick(['国家副主席'])))]);
  body+=section('国家机构','全国人大',[
    seatBox('全国人大常委会',mark(pick(['全国人大常委会委员长','全国人大常委会副委员长','全国人大常委会秘书长'])))]);
  body+=section('国家机构','国务院',[
    seatBox('国务院领导班子',mark(pick(['国务院总理','国务院副总理','国务委员','国务院秘书长']))),
    seatBox('国务院组成部门',ministries),
    seatBox('国务院直属机构',direct)]);
  body+=section('国家机构','全国政协',[
    seatBox('全国政协班子',mark(pick(['全国政协主席','全国政协副主席','全国政协秘书长'])))]);
  body+=section('国家机构','中央军事委员会',[
    seatBox('中央军委班子',mark(pick(['中央军委副主席','中央军委委员'])))]);
  body+=section('国家机构','最高人民法院',[
    seatBox('最高人民法院班子',mark(pick(['最高人民法院院长'])))]);
  body+=section('国家机构','最高人民检察院',[
    seatBox('最高人民检察院班子',mark(pick(['最高人民检察院检察长'])))]);
  body+=section('群团组织','中央群团组织',[
    seatBox('中央群团组织',groups)]);
  var rest=rows.filter(function(r){return !assigned[r.title]});
  if(rest.length)body+=section('国家机构','其他中央机构',[seatBox('其他中央机构',rest)]);
  var bc=window.BUILD_CONFIG||{};
  return '<div class="card">'+head+'<div id="orgListWrap">'+(_lv<8?'<div class="sm" style="padding:8px;color:#8A827B">中央层名册（只读）· 正部级解锁完整中央层</div>':'')+body+
    '<div class="orgBuildFooter" style="text-align:center;font-size:11px;color:#8A827B;padding:10px 0 18px">构建 '+esc(bc.buildId||bc.version||'正式版')+'</div></div></div>'; /* B48 构建页脚 */
}
CENTRAL.pageHtml=centralHtml;
/* 渲染拦截: central scope走中央页,其余走原渲染;默认scope在此收口 */
if(window.ORGX2&&ORGX2.render&&!ORGX2.__centralTabWrapped){
  var _render=ORGX2.render;
  ORGX2.render=function(g){
    if(g&&!window.__vacView&&!window.__orgTable&&effScope(g)==='central'){
      window.__orgViewScope='central';
      return centralHtml(g);
    }
    return _render(g);
  };
  ORGX2.__centralTabWrapped=true;
}
/* 数据build不认识central: 映射省级数据(政府网站/自检等只读数据时不崩) */
if(window.ORGX2&&ORGX2.build&&!ORGX2.__centralBuildWrapped){
  var _build=ORGX2.build;
  ORGX2.build=function(g,forceScope){
    if(forceScope==='central')return _build(g,'province');
    if(!forceScope&&window.__orgViewScope==='central'){
      var saved=window.__orgViewScope;window.__orgViewScope='province';
      try{return _build(g)}finally{window.__orgViewScope=saved}
    }
    return _build(g,forceScope);
  };
  ORGX2.__centralBuildWrapped=true;
}
/* 手动切层级记录(window捕获先于document的switchOrg捕获) */
window.addEventListener('click',function(e){
  var mt=e.target&&e.target.closest&&e.target.closest('[data-maintab="org"]');
  if(mt&&window.G){ /* B49 默认层级 */
    var lv49=window.G.player.level||0;
    window.__orgViewScope=isCentralPost(window.G)?'central':lv49>=7?'province':lv49>=5?'city':'district';
    window.__orgScopeManual=null;
  }
  var b=e.target&&e.target.closest&&e.target.closest('[data-orglvv]');
  if(b){ /* B50GHOST 切层级无重影: 先删旧注入卡/复位滚动/关过渡,再渲染新层级 */
    window.__orgScopeManual=b.getAttribute('data-orglvv');
    document.body.classList.add('orgSwitching');
    var cc=document.getElementById('centralCard');if(cc)cc.remove();
    var wrap=document.getElementById('orgListWrap');if(wrap)wrap.scrollTop=0;
    var col=document.getElementById('colMid');if(col)col.scrollTop=0;
    window.scrollTo(0,0);
    setTimeout(function(){document.body.classList.remove('orgSwitching')},700);
  }
  var cp=e.target&&e.target.closest&&e.target.closest('[data-centralperson]');
  if(cp){
    e.preventDefault();e.stopPropagation();
    var r={};try{r=JSON.parse(decodeURIComponent(cp.getAttribute('data-centralperson')))}catch(err){}
    var _orgOf={};CENTRAL.POSTS.forEach(function(x){_orgOf[x[0]]=x[1]});
    if(window.openPersonCard)openPersonCard({name:r.name,title:r.title||'',personId:r.personId,
      level:r.levelName||'',rankTitle:(r.levelName||'')+'领导职务',age:r.age,sex:r.sex,edu:r.edu,org:r.org,area:'全国',
      mainPost:{title:r.title||'',org:r.org||'中共中央',area:'全国',organ:CENTRAL.organOf(r.title)},
      concurrentPosts:r.conc?String(r.conc).replace(/^兼任[:：]/,'').split(/[、,，]/).filter(Boolean).map(function(t){return{title:t,org:_orgOf[t]||'中央',area:'全国',organ:CENTRAL.organOf(t)}}):[]},
      {area:'全国',scope:'central',superior:{none:true,title:r.leader||'无（本级最高）'}}); 
  }
},true);
/* 中央名册底部注入卡在中央页不再重复;省级等页保留 */
var _injectGuard=setInterval(function(){
  try{
    if(window.__PAGE==='org'&&window.G){
      var c=document.getElementById('centralCard');if(c)c.remove(); /* B50GHOST 名册注入卡与组织页重复,全层级移除防叠字 */
      document.querySelectorAll('.orgBuildTag').forEach(function(x){x.remove()}); /* B48 中央页构建只留页脚 */
    }
  }catch(e){}
},600);
})();

;
