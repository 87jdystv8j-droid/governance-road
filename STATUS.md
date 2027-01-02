包号 包1 / 构建号 fix 1of6
改动文件 css/app.css 191430B (基线183487, 本轮续修前184465)
基线核对 css183487 boot06 486149 boot08 196356 font27804 manifest1935 PASS 量于wc -c
orgGrid 1fr PASS 量于css末尾规则 grid-template-columns:1fr!important
卡高 PASS 1920/1024三行66px(1张)四行82px(16张) 量于构造长沙县县长档headless组织页卡片getBoundingClientRect, 改前56/56
卡高390 FAIL 四行80px(16张,80-84内)三行60px(1张,要求63-66) 量于390x700同档DOM; 原因卡片inline height:auto!important+min-height:40px!important, css压不过inline
筛选条 PASS #orgFilter 48px #orgFilter37 48px 量于1920/1024/390三宽DOM getBoundingClientRect, 改前90/48
1920x993县级一屏 PASS 筛选条滚至视口顶后 top<993共17人 完整可见15人 量于同档DOM, 改前11人(未滚)
1920x993中央一屏 PASS 筛选条滚至视口顶后 top<993共21人 完整可见19人 总114 量于同档点中央后DOM
字号 PASS 1920/1024姓名15px职务14px单位13px兼任13px 量于首卡getComputedStyle; 390单位/兼任13.5px FAIL inline样式
截图 PASS screenshots/org-390.png 100529B org-1024.png 194212B org-1920.png 251772B 均为县级组织页 量于ls -l
未完成 390三行卡60px与单位字号13.5px, 需改JS inline样式不在本轮css范围; 真机未验
