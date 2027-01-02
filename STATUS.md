# STATUS 离线两代兼容+pub分离+key直表
1 改前：无serverSig不写封套、断网一律拒绝，boot-03 193655B
1 改后：两代兼容，有serverSig强校验、无则封套2{v2,user,device,tokenHash,verifiedAt(服务端server_at优先),expireAt}，boot-03:723-726；单元实测原token=valid、改一位=invalid、无封套老用户断网放行+顶部「请联网完成一次验证」且7天只提示一次(banner只出1次)，boot-03 194480B，node --check过
2 改前：只有pub-manifest清单431行，根目录混STATUS/.surgeignore
2 改后：真建pub/目录，find pub -type f|wc -l=432，9.3M，含index/404/.nojekyll/css/chunks/fonts/img/anim/avatars/api/migration-config.js/migration-receive.js/logo.svg，另含运行必需split-manifest.json/version.json/migrate.html/site/(官网7文件)；pub内README/wrangler/STATUS/*.map/.surgeignore/screenshots计数=0；pub-manifest.txt已按pub实文件重生成432行
3 key直表能力：前端代码层面=关。boot-03只POST rpc/redeem与acct_* RPC(acct_login/logout/recover/register/save_get/save_put/status/token_login)，无/rest/v1/<表>直表调用；boot-02直表通道CLOUD.CONFIG url/anonKey均空、enabled()=false未启用。服务端层面=未核：publishable key在后台对各表anon grant/RLS是开是关，代码里证明不了，需后台核，本STATUS不冒充已关。
未做：真实断网浏览器/真实账号未实测(单元抽取实测如上)；pub未push大目录、未部署；404.html/.nojekyll本地原无、为pub新建最小文件。
