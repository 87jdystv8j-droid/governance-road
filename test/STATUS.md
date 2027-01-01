# STATUS
build: central42-fix1of1
expire: 2027-01-02 01:05 北京时间
updated: 2027-01-01 23:05 北京时间
watermark: WM-020AAC96

## 已完成
1. 人物卡四条P0源头修正：tools/patch-audit42.py 改双候选（candidate + candidate-pixelmap，各73行diff）。
   - appointOrgan() 岗位自身标题优先：国家主席/中央军委主席→全国人民代表大会，中共中央总书记→中共中央委员会，委员长/总理→全国人民代表大会，全国政协主席→中国人民政治协商会议全国委员会，中央纪委书记/政治局常委/委员→中共中央委员会，lv>=11→全国人民代表大会；中央岗位不再取玩家 pos.province/city/county。
   - CONC.centralOrgan/normalizeCentral：中央岗位补 organ/area/tier/level 独立字段，area=全国、tier=中央、level=正国级，postsOf 玩家/NPC 两分支都走，NPC 岗位对象拷贝不污染调用方。
   - 兼任领导关系法定表述优先于监委/人大/公安/党组/副书记兜底：国家主席=受全国人民代表大会监督、对全国人民代表大会负责；中央军委主席=对全国人民代表大会及其常务委员会负责；中共中央总书记=由中共中央委员会选举、对中共中央委员会负责。
   - 个人级别与职级同源：normalizeCentral 同步 level=正国级、rankTitle=正国级领导职务；RELMAP.levelRankOf 中央顶层直返正国级/正国级领导职务；postsOf 后置 wrapper 中央档不再用 levelRankOf 覆盖。
   - 页面实际 innerText 八行（qa-audit42 构造总书记卡，headless 390×700 非真机）：
     国家主席任免机关=国家主席（中华人民共和国 · 全国） / 现任 · 任免机关：全国人民代表大会
     中央军委主席任免机关=中央军委主席（中央军事委员会 · 全国） / 现任 · 任免机关：全国人民代表大会
     个人级别=个人级别 / 正国级　职级：正国级领导职务
     职级=正国级　职级：正国级领导职务
     国家主席领导关系=国家主席：受全国人民代表大会监督、对全国人民代表大会负责
     中央军委主席领导关系=中央军委主席：对全国人民代表大会及其常务委员会负责
     主职务地区层级=中共中央总书记（中共中央 · 全国）
     所在地区=所在地区 / 全国 · 中央
   - appointOrgan 直测：国家主席|中央军委主席|中共中央总书记|lv11 = 全国人民代表大会|全国人民代表大会|中共中央委员会|全国人民代表大会。
2. 拆分部署形态保持：首屏 index.html raw 9991B gzip 3964B，chunks 20 个（boot-01~09、defer-01~09、lazy-car_img、lazy-lux_img），boot gzip 593129B，app.css gzip 38051B，字体总量 395488B。

## 未做
- 属本包分母内没做完：部署后 github.io 连测 index 与3个chunk各10次共30个结果，须父级整包部署 test/ 后实测；正式版根目录换拆分版须 Jason 验收后执行。
- 属本包分母之外：真机实测（截图 headless 390×700 非真机）；B62 主动换地区、B63 后续屏。

## 已知副作用
- 中央归一只对总书记/国家主席/军委主席/委员长/总理/政协主席及正国/副国级生效，地方人物卡不变；副国级保持副国级/副国级领导职务，不升正国。
- 拆分版旧 SW 缓存单文件版玩家首次打开可能仍旧版，需刷新第二次。

## 自测数据
qa-audit42 7/7 pageerror 0；qa-b54 八条回归 20/20 pageerror 0。
首屏 raw 9991B；boot gzip 593129B；app.css gzip 38051B；字体总量 395488B。
chunks 内 AUDIT grep 0。

## 新增静态资源
evidence/（部署后 URL 前缀 https://87jdystv8j-droid.github.io/governance-road/test/evidence/）：
- evidence/01-person-p0-390x700.png 261869B md5 33a8bf3d6ac6d172b0b48f7ffc83f893
- evidence/01-circle-390x700.png 207134B md5 3d439a3b2cb6822b5a21b03c9c8e8f6c
- evidence/02-circle-actions-390x700.png 220615B md5 09019bff8e4d3db08d86126a67ce4182
- evidence/03-person-circle-390x700.png 204991B md5 2dc2ad555e62b8c2d47359ed0034a0eb
anim 四图随包：scene-jw-talk e5b7bf37672115cddc12f2776fa6bea8 / scene-jw-file aea4e02ac32a8f03696f98acb83fd149 / scene-jw-review 23c6c5cb313f3f973140daba09bfecc4 / scene-jw-punish ced957a067f0cf63b9909e9919dc5dad。
chunk 20 个（boot-01~09、defer-01~09、lazy-car_img、lazy-lux_img）；已清理旧 chunk 部署时确认不存在：chunks/boot-10.js、chunks/defer-10.js、chunks/chunk-01.js~chunks/chunk-17.js。
candidate/ 与 tools/patch-audit42.py 仅本机，不上传，不作依据。

## 下一轮计划
父级整包覆盖 test/ 后发 Jason 验收（链接+口令，STATUS 全文贴对话）；验收通过后正式版根目录换拆分版并连测30次贴全结果。B63/B62 排后。
