# STATUS
build: central44-fix2of2
expire: 2027-01-02 01:31 北京时间
updated: 2027-01-01 23:31 北京时间
watermark: WM-D7CE7D61

## 已完成
1. 壳自愈：改源头 tools/build-split.py 壳 loader 模板（candidate/candidate-pixelmap 共用同一拆分生成逻辑，产物壳 index.html 10723B）。
   现有逻辑核实：原 fetchRetry 总共试3次（tries<3）、间隔600/1200ms、失败显示离线文案+重试加载按钮。
   改后：首试失败自动重试3次，间隔400/900/1600ms，cache no-store+?r= 绕边缘缓存；boot/defer/lazy 三类 chunk 共用 fetchRetry；
   已下载未执行 chunk 文本缓存 fetched{}，点重新加载只拉失败 chunk、不重拉不重执行已成功 chunk，顺序注入不变；
   css/app.css 加载失败同样 400/900/1600ms 重试3次；重试仍失败错误页文案大白话+重新加载按钮，defer 失败点按钮只重拉 defer。
   改前原文：
   if(tries<3){setPct(window.__splitPct||0,'正在重新加载（第'+tries+'次）· 存档未受影响');
        return new Promise(function(res){setTimeout(res,600*tries)}).then(attempt);}
   改后原文：
   var RETRY_DELAYS=[400,900,1600];
   if(tries<=RETRY_DELAYS.length){setPct(window.__splitPct||0,'网络抖动，正在自动重试（第'+tries+'/3次）· 存档未受影响');
        return new Promise(function(res){setTimeout(res,RETRY_DELAYS[tries-1])}).then(attempt);}
   模拟原始输出（qa-audit44 8/8，headless 390×700 非真机，本地服务器拦截 chunk 返回503）：
   A boot-02前2次503第3次成功 hits=3，间隔409/906ms，解锁进游戏 lv4
   B boot-01全503共试4次，页面innerText：网络不稳定，自动重试3次仍未加载成功。卡密未消耗、存档未受影响，请点「重新加载」。
   B 点重新加载恢复 boot01 4->5、boot02 1->1（已成功chunk不重拉）
   C 正常加载每chunk hits=1无重试；pageerror 0
2. 国内托管评估+存档迁移方案：REPORT-hosting-migration.md（candidate 本机，报告全文贴对话）。
   结论：COS/OSS+CDN需已备案域名，CloudBase/uniCloud默认域名免备案但仍是新origin；
   localStorage按域名隔离，未绑账号玩家靠一次性迁移页 postMessage 握手搬白名单key（含 fy_v2_save_*、fy_users_v1、
   fy_session_v1、fy_used_codes_v1、fy_device_id_v1 等），账号令牌不搬重登录；双域并行旧域保留3-6个月，只方案不切。

自证 grep 原始输出：
$ grep -c "全国人民代表大会" candidate/index.html
13
$ grep -c "中共中央（中央组织部办理）" candidate/index.html
0
$ grep -c "RETRY_DELAYS=\[400,900,1600\]" internal-build-central44/index.html
1
$ grep -c "自动重试3次仍未加载成功" internal-build-central44/index.html
2

## 未做
- 属本包分母内没做完：无（2/2）。部署 test+根正式壳（internal:false 重打壳）与连测由父级执行。
- 属本包分母之外：真机/国内4G实测（headless 390×700 非真机）；换托管开通与迁移页实现（等 Jason 开账号/域名/备案拍板）；B62、B63。

## 已知副作用
- 503 抖动时进游戏最长多等 400+900+1600=2.9秒重试，换自动恢复；整站长时间不可达仍显示错误页。
- 壳 index 9991B->10723B（重试逻辑+css自愈），gzip 4214B。

## 自测数据
qa-audit44 8/8 pageerror 0；qa-b54 八条回归 20/20 pageerror 0。
首屏 raw 10723B gzip 4214B；boot gzip 593294B；app.css gzip 38051B；字体总量 395488B。
AUDIT grep 0。

## 新增静态资源
- evidence/04-shell-recovered-390x700.png 182977B md5 8646e0075fafb2d28287459e3a5b3cad（headless 非真机）
- index.html 10723B md5 93a9d4ac57fad60c6d400bfaa3494bc2（相对 central43 壳变化，chunks 内容不变）
chunk 20 个与 central43 相同；已清理旧 chunk 部署时确认不存在：chunks/boot-10.js、chunks/defer-10.js、chunks/chunk-01.js~chunks/chunk-17.js。
candidate/、tools/build-split.py、REPORT-hosting-migration.md 仅本机，不上传公开仓，不作线上依据。

## 下一轮计划
父级整包覆盖 test/（壳+STATUS+expires+evidence）发 Jason 验收；根目录正式壳 internal:false 同源重打后覆盖根 index.html 并连测。
托管等 Jason 拍板开账号/域名/备案。B62/B63 排后。
