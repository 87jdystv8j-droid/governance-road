# STATUS
build: central41-fix2of2
expire: 2027-01-02 01:00 北京时间
updated: 2027-01-01 23:01 北京时间
watermark: WM-0491298E

## 已完成
1. 拆分部署恢复（next包）：tools/build-split.py 由候选源码构建，首屏 index.html raw 9991B gzip 3960B（manifest）/3976B（gzip实测），index 内 script 标签 2 个，不内嵌游戏逻辑；chunks boot-01~09、defer-01~09、lazy-car_img、lazy-lux_img 共20个异步加载，boot gzip 593045B，app.css gzip 38051B，字体总量 395488B。正式版根目录部署时以本包 index.html+chunks/+css/+fonts/+img/ 覆盖 3524668B 单文件版，anim/avatars/api/site/version.json 不动。
2. 人物卡四条P0：tools/patch-audit41.py 改双候选 CONC.cardHtml 入口中央归一、fmt 任免机关、所在地区、兼任领导关系顺序，及 organForLevel 未定义变量引用。qa-audit41 6/6 pageerror 0，构造总书记人物卡实际文本：主职务中共中央总书记（中共中央 · 中央）现任 · 任免机关：中共中央；兼任中央军委主席（中央军事委员会 · 中央）现任 · 任免机关：全国人民代表大会；国家主席（中华人民共和国 · 中央）现任 · 任免机关：全国人民代表大会；个人级别正国级　职级：正国级领导职务；所在地区中央；兼任领导关系中央军委主席：无直接领导、国家主席：无直接领导。截图 evidence/01-person-p0-390x700.png（headless 390×700，非真机）。

## 未做
- 属本包分母内没做完：部署后 github.io 连测 index 与3个chunk各10次共30个结果，须父级整包部署后实测，本包未部署不能测。
- 属本包分母之外：真机实测（截图 headless 390×700 非真机）；B62 主动换地区、B63 后续屏；正式版根目录覆盖发布须 Jason 验收本包后执行。

## 已知副作用
- 拆分版首屏小但 boot chunk 仍需下载，弱网进游戏等待 deferred 门控；旧 SW 缓存单文件版的玩家首次打开可能仍旧版，需刷新第二次。
- 人物卡中央归一只对总书记/国家主席/军委主席及正国/副国级生效，地方人物卡不变。

## 自测数据
qa-audit41 6/6 pageerror 0；qa-b54 八条回归 20/20 pageerror 0。
首屏 raw 9991B；boot gzip 593045B；app.css raw 183024B gzip 38051B；字体总量 395488B。
全站 AUDIT grep 0。

## 新增静态资源
evidence/（部署后 URL 前缀 https://87jdystv8j-droid.github.io/governance-road/test/evidence/）：
- evidence/01-person-p0-390x700.png 271762B md5 54033b298ed9cc4310af4b250fe29684
- evidence/01-circle-390x700.png 207134B md5 3d439a3b2cb6822b5a21b03c9c8e8f6c
- evidence/02-circle-actions-390x700.png 220615B md5 09019bff8e4d3db08d86126a67ce4182
- evidence/03-person-circle-390x700.png 204991B md5 2dc2ad555e62b8c2d47359ed0034a0eb
anim 四图随包：scene-jw-talk e5b7bf37672115cddc12f2776fa6bea8 / scene-jw-file aea4e02ac32a8f03696f98acb83fd149 / scene-jw-review 23c6c5cb313f3f973140daba09bfecc4 / scene-jw-punish ced957a067f0cf63b9909e9919dc5dad。
chunk 20 个（boot-01~09、defer-01~09、lazy-car_img、lazy-lux_img）；已清理旧 chunk 部署时确认不存在：chunks/boot-10.js、chunks/defer-10.js、chunks/chunk-01.js~chunks/chunk-17.js。
candidate/ 与 tools/patch-audit41.py 仅本机，不上传，不作依据。

## 下一轮计划
父级整包覆盖 test/ 后发 Jason 验收；验收通过后正式版根目录换拆分版并连测30次贴全结果。B63/B62 排后。
