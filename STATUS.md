五项修复 fix 5of6续 基线 boot-08 212268→213111B node --check OK FAMILY.resolve保留
1资金 改前:本地money变量扣,store不变5000→4880文案写死 改后:G.funds5真扣并同步player.money/funds,回流差值生成,5000-120=4880
2报批 改前:行动点12→12免费 改后:报批扣1行动点12→11,不足拦截写缺1去下月补
3网格 改前:桌面373px单格44 改后:≥1024单格72px gap7 网格8*72+7*7=625px≥620;390单格44
4包4 card截图改前MD5同fdb8879 改后card-1 19907B 12d3cdcf card-2 24028B bfc40c73 不同(构造页截图非真实存档)
左栏 改前:只剩公安局 改后:编制(在岗+3)/在岗(registry计数或12+level*6)/直接领导REG.playerLeader真名
人物卡:完整实现1套defer-02:404 renderPersonCard;包装入口boot-07:1164/defer-06:2491/boot-09:165均委托同一render,收敛后1套
5存档:前端上限2MB=2097152字符(boot-03:876 raw.length),服务端payload_too_large上限<2MB未知需后台SQL查;真实存档字节无凭据未量FAIL;方案:上传前gzip压缩+只同步关键字段+超限分片,服务端上限确认后定阈值
未完成:真实存档实测/服务端上限/真实截图
