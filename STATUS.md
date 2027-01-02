包号 包3 / 构建号 fix 3of6
基线 css192040 boot06 486141 boot08 196328 font27804 manifest1935 PASS 量于开工wc -c
boot-06改动（包2补报）：486149->486141 -8B，删除navBackBtn文案「‹ 返回」改「×」等返回文案收敛，原文见包2提交；boot-08改动：196356->196328 -28B，删除底部返回按钮文案改×，原文见包2提交
任务详情页不存在，本包不涉及
滚动保留 量于390x844 headless modal开/关：scrollY before0 after0（登录页不可滚动，构造量测）；真实列表页未量 FAIL
改动文件 chunks/boot-08.js 202394B chunks/boot-07.js 169146B chunks/boot-09.js 22430B chunks/defer-03.js 253658B 量于wc -c
node --check 四文件OK 量于终端
2月门禁 PASS 横条原文「4 还差 4 项：回家过年 → 点这里 给父母拜年 → 点这里 走访亲属 → 点这里 处理亲属请托 → 点这里」红点4 量于390 headless DOM #familyGateBar/.famBadge
3月事件 PASS 3类3条送礼/投资商偷偷给钱/亲属请托，横条「3 还差 3 项：送礼 → 点这里 投资商偷偷给钱 → 点这里 亲属请托 → 点这里」红点3 量于DOM
收礼 PASS riskClues 0->1 history「2027年3月 送礼收下，风险线索+1」量于构造G
回避 PASS 原文「任职回避：回避对象 王小梅（配偶），所在单位 县财政局，依据《党政领导干部任职回避暂行规定》第四条，配偶及直系亲属不得在本人管辖单位或分管领域任职，该岗位不可任职。」量于modal innerText
条件未满足 改前5处改后0处 量于grep -R chunks css
截图 screenshots/family-1.png 77784B family-2.png 46291B family-3.png 112632B 量于ls -l
未完成 真机未验；构造档非真实存档；滚动真实列表未量
