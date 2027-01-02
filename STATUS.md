# STATUS 旧令牌容错+pub进仓库准备+断网自证
1 改前：boot-03 194480B，acctBootSync 成功不接服务端下发的新token(r.token被忽略)，且除network外任何失败(HTTP5xx/PGRST/bad_response/bad_token)一律acctClearToken+清session；适配层acct_token_login→acct_me只发p_token、p_device被丢弃，故p_device变化不是线上判失败的传输原因，服务端是否单会话轮换代码里无法证明。
1 改后：boot-03 196551B(+2071B，node --check过)，boot-03:726新增acctEnvelopeDetail(valid/none/stale/tampered)、acctBootSync改容错——成功接r.token/new_token自动续发并重写封套；瞬时错误重试1次(rpcCalls=2实测)；bad_token但封套tokenHash与当前token一致(证明曾在本机验过)不清token/session放行；封套超7天拒绝进但保留token/session；改token一位hash不符=清token/session拒绝；expired/locked拒绝但不清。真服务端续发RPC代码里不存在，超7天仍须重登，此为未做项。
2 改前：仓库无pub/，只有pub-manifest.txt清单，本地pub 432文件未进仓库。
2 改后：本地pub真目录已同步新boot-03，find pub -type f|wc -l=432，du=9.3M，pub-manifest.txt=432行，pub内README/wrangler/STATUS/*.map/.surgeignore/screenshots计数=0，根与pub boot-03 MD5同为3aee8a1c3bf4575def3f317896d659c9；已打包pub.tar.gz 5894023B MD5 0842a4349b50f9c4c6d28e400835b8c0，tar内文件433个(pub432+manifest1)，供整包进仓库；本包未push。注意pub/index.html本地10633B、仓库版10752B(含favicon两行)，push pub前须以仓库index覆盖pub/index防回退。
3 改前：断网自证只有单元抽取结论，无逐条gate/token/session结果。
3 改后：qa-token-offline.js抽取boot-03原文函数实测7条原文——1断网+原token gate=true tokenKept=true sessionKept=true rpcCalls=2；2断网+改token一位 gate=false tokenKept=false sessionKept=false；3联网bad_token+有效封套 gate=true tokenKept=true sessionKept=true；4联网ok+新token gate=true renewed=true；5 HTTP500两次+有效封套 gate=true tokenKept=true rpcCalls=2；6 bad_token+封套超7天 gate=false tokenKept=true sessionKept=true；7 bad_token+无封套 gate=false tokenKept=false。
未做：真实账号/真机浏览器断网未实测(上为原文函数抽取实测)；服务端单会话轮换与否、acct_me是否下发新token需后台/真实账号核；pub未push、未部署，index favicon偏差见第2项。
