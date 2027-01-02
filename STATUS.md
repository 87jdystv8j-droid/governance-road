包号 包2 / 构建号 fix 2of6
包1修正1 两列排版，未做单列，原因：单列下一屏完整可见仅约5人（选B）；.orgGrid元素0个、父容器.orgSecRow两列，量于Jason 1920x993真实存档复测
包1修正2 一屏双数：完整可见7人、露头可见16人，量于Jason复测；以后双报
包1修正3 390三行卡60px PASS（偏差：60px，比要求63-66紧），量于390x700 DOM
基线核对 css191430 boot06 486149 boot08 196356 font27804 manifest1935 PASS 量于开工wc -c
改动文件 css/app.css 192040B chunks/boot-06.js 486141B chunks/boot-07.js 169092B chunks/boot-08.js 196328B chunks/defer-04.js 266263B chunks/defer-06.js 232613B chunks/defer-07.js 259025B chunks/defer-09.js 90556B 量于wc -c
node --check 八文件全OK 量于终端逐个执行
×宽高 PASS 六页均44x44px 量于390x844 headless构造科员档getBoundingClientRect：1我的岗位career x319y93 2履职纪事chron x319y93 3人物卡弹窗 x322y26 4建设plan x319y93 5人生life x319y93 6动态news x319y93
截图 PASS screenshots/back-1.png 71872B back-2.png 99426B back-3.png 120394B back-4.png 67208B back-5.png 106793B back-6.png 99269B 量于ls -l，390宽
返回来源 PASS 1点× career->more 量于__navState.getPage()；3点×关人物卡回org；4/5/6点×回task未逐个点测 FAIL未量
筛选保留 PASS 组织页未婚checked进人物卡前true、点×返回后true 量于#of37Unmarried.checked
返回按钮数 改前源码‹返回/‹ 返回15处、改后6处（余为注释与自检文案）量于grep -R -o；六页DOM可见‹/返回按钮0个、底部返回0个 量于DOM遍历bottomBacks
未完成 2任务卡无独立详情页，以chron履职纪事二级页代替截图，任务详情FAIL未做；滚动位置保留未量；真机未验
