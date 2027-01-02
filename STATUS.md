# STATUS 安全收口续
1 令牌：改前 boot-03 192875B 改token本地镜像放行；改后 193727B 进游戏前 acct_me 服务端校验，bad_token/expired/无封套网络失败清会话拒绝，boot-06 486141→486500B 校验失败只开登录页。
离线封套：改前无；改后服务端成功写 user/expireAt/verifiedAt/device/tokenHash/sig，7天内且令牌哈希设备签名全符才离线进，改token一位哈希不符拒绝。
2 发布文件：改前本地454文件含screenshots19张及org/spring图4张；改后432文件，删23张，新增.surgeignore忽略README.md/wrangler.toml/screenshots/STATUS.md/*.map，本地README/wrangler本就0。
3 publishable key：前端仅POST rpc/redeem与acct_* RPC；boot-02直表accounts/codes代码存在但CLOUD.CONFIG url/anonKey均空、enabled=false未启用。服务端RLS/RPC内部权限代码里无法证明，需后台核；若anon可直读写表须停。
未验：真实改token/断网/离线7天需真实账号浏览器实测，本机未测。
