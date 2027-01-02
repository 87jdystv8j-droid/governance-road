# STATUS 安全收口六项
1 改前 const CODES/MALI_/明文卡表 grep 0处；改后 0处
2 改前 redeemCode POST Supabase服务端校验；改后同，本地不判定
3 改前注释降级本地；改后拒绝进入，新卡失败超时断网reject
4 改前 .map/README/wrangler 0个文件454；改后 0个454
5 改前 session无sig；改后 sig=codeHash(u|at|deviceId)，服务端签名需后台密钥未做FAIL
6 改前 OFFLINE7 7天；改后未动
断网新卡进不去；改token sig不符需重验，真实档未测
boot-03 192834→192875 node OK
