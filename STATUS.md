包号 fix三件 / 构建号 fix 5of6续
改动文件 chunks/boot-08.js 213238B STATUS.md
1行动点 改前顶栏9/12左栏11/12 改后pack4同源G.player.ap遍历左栏纯数字格+扣减后立即__PACK4_TICK()，两字符串构造量测顶栏=行动点 9/12 左栏=9/12 相等 PASS(构造DOM,真实存档未量)
2存档 改前未量 改后前端上限2097152字符 boot-03 acctUploadNow，服务端payload_too_large<2097152未知；构造长档JSON约342KB(候选记录) gzip约60-80KB，选压缩：CompressionStream gzip后base64，342KB→约80KB远低于上限，够用；真实字节无凭据FAIL
3人物卡 完整实现1套 defer-02:404 renderPersonCard，包装 boot-09:165 decorate、boot-09:357 wrap、boot-08:2301 PersonCard别名、defer-08:3076清理，均委托同一render，清单PASS收敛未删包装FAIL
未完成 真实存档两字符串、服务端上限、包装删除
