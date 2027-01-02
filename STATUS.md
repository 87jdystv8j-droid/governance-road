包 fix 四件
1行动点 改前顶栏6.5左栏7.5政务7.5 / 改后单一getter G.player.ap pack4正则支持小数+政务尾同步 位置顶栏apLabel左栏cell政务tail建设档案 构造未认真实未量FAIL
2gzip 改前grep0 / 改后boot-03 CompressionStream gz1:base64失败回退raw解压acctGunzip 量测样本300009B->660B真实档未量服务端上限未实测FAIL
3包装 改前boot09 22430 boot08 213238 / 改后boot09 20742 boot08 213221 grep decoratePersonCard/__circleWrapped/window.PersonCard=0 defer08未删FAIL
4回滚 改前cloudChanged覆盖本地 / 改后localAt>cloudAt不覆盖改上传 boot-03 acctSyncAfterLogin
文件 boot03 192064 boot08 213221 boot09 20742 node OK
