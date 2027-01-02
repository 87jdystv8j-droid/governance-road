包号 包3修复+包4 / 构建号 fix 4of6
基线 css192040 boot06 486141 boot08 202394 font27804 manifest1935 PASS 量于wc -c
包3诊断 FAIL 真实存档未登录量测；构造DOM：G.month=3 familyMonth旧结构重建 items=3 gate后familyGateBar存在 innerText="3 还差 3 项：送礼 → 点这里 投资商偷偷给钱 → 点这里 亲属请托 → 点这里" colMid重建后仍存在（挂父级兄弟+tick重挂）
familyMonthCard存在 innerText含家庭与人际往来3/3月待处理3/3 量于DOM
famBadge存在 innerText=3 量于DOM
改动 chunks/boot-08.js 204904B node --check OK
人物卡 FAIL 主实现defer-02:404/540一套，包装层未清点
空状态 PASS 0结果同显，有数据隐藏 量于构造DOM
aria PASS 有必办原文推进一月还有1件必办未处理行动点12/12；清空态未实测 FAIL
行动点 PASS 顶栏12/12 aria12/12；底栏未量 FAIL
左栏 PASS 三块存在左高329页高993 量于构造DOM
截图 card-1.png 80748B card-2.png 80748B 构造DOM非真实存档
未完成 真实存档复现/底栏/aria清空/包装清点
