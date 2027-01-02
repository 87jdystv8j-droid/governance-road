# STATUS fix
1 离线封套改前 sig=本地acctHash可自算；改后只认服务端offline_sig/server_sig下发，无签名不写封套断网拒绝，boot-03 193727->193655B
2 pub改前仓库432文件混STATUS；改后pub-manifest.txt 431文件清单，排除STATUS/README/wrangler/screenshots/*.map
3 boot-06 +359B：TOKEN_GATE校验失败只开登录页不进存档；key只走redeem/acct_* RPC，直表未启用，RLS后台未核
