// 新域接收逻辑：无档时横幅 -> 开旧域 migrate 页 -> postMessage 握手 -> 校验写入 -> ack
(function(){
  var C=window.MIGRATION_CONFIG; if(!C) return;
  function hasSave(){ for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);
    if(k&&k.indexOf('fy_v2_save_')===0) return true;} return false; }
  async function sha256(s){var b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
    return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0')}).join('');}
  window.shituStartMigration=function(){
    var nonce=Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function(x){return x.toString(16).padStart(2,'0')}).join('');
    var win=window.open(C.OLD_ORIGIN+'/governance-road/migrate.html','shitu-migrate');
    var timer=setInterval(function(){ if(win) win.postMessage({type:'shitu-migrate-request',nonce:nonce},C.OLD_ORIGIN); },800);
    setTimeout(function(){clearInterval(timer);},30000);
    window.addEventListener('message',async function handler(e){
      if(e.origin!==C.OLD_ORIGIN) return; // 写死旧域，禁止 *
      if(!e.data||e.data.type!=='shitu-migrate-data'||e.data.nonce!==nonce) return; // nonce 防重放
      clearInterval(timer); window.removeEventListener('message',handler);
      if(await sha256(e.data.payload)!==e.data.sha256){ alert('迁移数据校验失败，旧存档未动，请重试或用导出文件导入。'); return; }
      var data=JSON.parse(e.data.payload), written=0, stamp=Date.now();
      Object.keys(data).forEach(function(k){
        var ok=MIGRATION_KEYS_EXACT.indexOf(k)>=0||MIGRATION_KEY_PREFIXES.some(function(p){return k.indexOf(p)===0});
        if(!ok) return;
        var old=localStorage.getItem(k);
        if(old!==null) localStorage.setItem('fy_backup_before_import_'+stamp+'_'+k,old); // 同名先备份
        localStorage.setItem(k,data[k]); written++;
      });
      e.source.postMessage({type:'shitu-migrate-ack',nonce:nonce,written:written},C.OLD_ORIGIN);
      alert('迁移完成：已写入 '+written+' 项。刷新后继续玩，剩余天数不变。'); location.reload();
    });
  };
  window.shituImportExportFile=function(file){ // JSON 兜底导入
    file.text().then(function(t){var j=JSON.parse(t); if(j.game!=='shitu') throw new Error('bad file');
      var stamp=Date.now(); Object.keys(j.data).forEach(function(k){
        var old=localStorage.getItem(k); if(old!==null) localStorage.setItem('fy_backup_before_import_'+stamp+'_'+k,old);
        localStorage.setItem(k,j.data[k]);}); alert('导入完成，刷新继续玩。'); location.reload();});
  };
  if(!hasSave() && location.origin===C.NEW_ORIGIN){
    var bar=document.createElement('div');
    bar.style.cssText='position:fixed;left:8px;right:8px;bottom:8px;z-index:9999;background:#fffdf8;border:1px solid #e7e0d4;border-radius:12px;padding:12px;font-size:14px;line-height:1.6';
    bar.innerHTML='检测到你在旧地址有存档，可一键迁移。这是同一个游戏《仕途》换了新地址，不向你要卡密、不收费。 '+
      '<button onclick="shituStartMigration()">迁移我的存档</button> <button onclick="this.parentNode.remove()">我是新玩家</button>';
    document.addEventListener('DOMContentLoaded',function(){document.body.appendChild(bar);});
  }
})();
