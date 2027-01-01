# STATUS
build: central40-fix1of1
expire: 2027-01-01 17:12 北京时间
updated: 2027-01-01 15:12 北京时间
watermark: WM-278FF7E4

## 已完成
1. B61 人物卡内嵌圈子来源行：tools/patch-audit40.py 注入 circle-card-module（双候选 candidate/candidate-pixelmap，仅本机不上传、不作依据），包装 renderPersonCard，在档案页签基本信息前插入「工作圈子 · 来源 共事/同乡/校友/提携（说明） · 熟悉度 N/100」行含熟悉度条与「只记来源与熟悉度，不搞山头站队；请托、请推荐留线索增风险，敏感岗位任职回避」。圈子卡内 8 人来源与熟悉度同源同数（__CIRCLE.people/fam）；非圈子干部按同一派生给来源、熟悉度写尚未往来记录并指去任务页走访；本人卡写本人。qa-audit40 10/10 pageerror 0：人物卡来源行与圈子卡同源、非圈子干部也有来源行、弹窗人物卡含来源行。截图 evidence/03-person-circle-390x700.png（headless 390×700，非真机）。

## 未做
- 属本包分母内没做完：无。
- 属本包分母之外：真机实测（截图 headless 390×700 非真机）；B57① 关仓执行（仓库实测仍 Public，待 Jason 开 Pro 转 Private）；B62 主动换地区、B63 后续屏；五称谓/人物卡 P0 等老账复验。

## 已知副作用
- 人物卡档案页签多一行来源框，卡片变长约 90px，需滚动看下半。
- 非圈子干部来源为确定性派生、熟悉度无记录时不编数字。
- evidence/ 随包部署，test/ 到期删除后 URL 失效，验收须在到期前请求。

## 自测数据
qa-audit40 10/10 pageerror 0；qa-b54 八条回归 20/20 pageerror 0。
首屏 raw 9991B gzip 3959B；boot gzip 592991B；app.css raw 183024B gzip 38051B；字体总量 395488B。
全站 AUDIT grep 0；派系 grep 0。

## 新增静态资源
evidence/（部署后 URL 前缀 https://87jdystv8j-droid.github.io/governance-road/test/evidence/）：
- evidence/01-circle-390x700.png 207134B md5 3d439a3b2cb6822b5a21b03c9c8e8f6c
- evidence/02-circle-actions-390x700.png 220615B md5 09019bff8e4d3db08d86126a67ce4182
- evidence/03-person-circle-390x700.png 204991B md5 2dc2ad555e62b8c2d47359ed0034a0eb
anim 四图同 central34-39 随包：scene-jw-talk 47080B e5b7bf37672115cddc12f2776fa6bea8 / scene-jw-file 46210B aea4e02ac32a8f03696f98acb83fd149 / scene-jw-review 27480B 23c6c5cb313f3f973140daba09bfecc4 / scene-jw-punish 28888B ced957a067f0cf63b9909e9919dc5dad。
chunk 20 个（boot-01~09、defer-01~09、lazy-car_img、lazy-lux_img）；已清理旧 chunk 部署时确认不存在：chunks/boot-10.js、chunks/defer-10.js、chunks/chunk-01.js~chunks/chunk-17.js。

## 下一轮计划
等 Jason 验收 central40；未验收不发正式版。
