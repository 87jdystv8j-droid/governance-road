
(function(){
function esc(s){return String(s==null?'':s).replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var SPECS=['全部','正国','副国','正部','副部','正厅','副厅','正处','副处','正科','副科','科员'];
window.__OF37=window.__OF37||{spec:'全部',q:'',unmarried:false,ageMin:'',ageMax:''};
function personLookup(){
 var map={};
 try{
  var x=window.ORGX2&&ORGX2.build(G);
  if(x)x.cols.forEach(function(c){
   c.seats.forEach(function(s){if(s.name)map[s.name]=s});
   c.depts.forEach(function(d){
    if(d.head&&d.head.name)map[d.head.name]=d.head;
    (d.secs||[]).forEach(function(sc){if(sc.person&&sc.person.name)map[sc.person.name]=sc.person;else if(sc.head)map[sc.head]={name:sc.head,age:sc.age,level:sc.rank}});
   });
  });
 }catch(e){}
 return map;
}
function familyIndex(){
 var out=[];
 try{var p=G.player;
  if(p.spouse&&p.spouse.name)out.push(p.spouse.name);
  if(G.romance&&G.romance.partnerName)out.push(G.romance.partnerName);
  (G.family||[]).forEach(function(f){if(f&&f.name)out.push(f.name)});
  if(p.family&&p.family.name)out.push(p.family.name);
 }catch(e){}
 return out.join(' ');
}
function entryInfo(el,map){
 var nameEl=el.querySelector('.nm')||el.querySelector('b');
 var name=nameEl?nameEl.textContent.replace(/你|空缺/g,'').trim():'';
 var central=null;
 try{if(el.getAttribute('data-centralperson'))central=JSON.parse(decodeURIComponent(el.getAttribute('data-centralperson')))}catch(e){}
 if(central&&central.name)name=central.name;
 var person=central||map[name]||null;
 var text=el.textContent||'';
 var age=person&&person.age?+person.age:((text.match(/(\d+)岁/)||[])[1]?+(text.match(/(\d+)岁/)[1]):null);
 var level=(person&&(person.levelName||person.level))||((text.match(/(正国级|副国级|正部级|副部级|正厅级|副厅级|正处级|副处级|正科级|副科级|一级科员|二级科员|科员)/)||[])[1]||'');
 var tt=(el.querySelector('.tt')||{}).textContent||'';var subT=(el.querySelector('.sub')||{}).textContent||'';var search=(name+' '+tt+' '+subT+' '+((person&&(person.org||''))||'')+' '+((person&&(person.title||''))||'')).replace(/\s+/g,' ');
 if(el.classList.contains('isPlayerCard')||(person&&person.isPlayer))search+=' 家人 '+familyIndex();
 return {name:name,person:person,age:age,level:level,search:search,vac:el.classList.contains('orgVacCard')||el.classList.contains('orgVac')};
}
function isUnmarried(info){
 if(!info.person||info.vac)return false;
 if(info.person.isPlayer||info.person.personId==='player')return false;
 try{return !!(window.ROM&&ROM.maritalOf&&ROM.maritalOf(G,info.person)==='单身')}catch(e){return false}
}
function applyFilter(force){
 var wrap=document.getElementById('orgListWrap');if(!wrap)return;
 var sig=wrap.querySelectorAll('.orgLeader,.orgStaff').length+'|'+JSON.stringify(window.__OF37)+'|'+(wrap.querySelector('.orgLeader .nm')||{}).textContent;
 if(!force&&window.__OF37_SIG===sig)return;window.__OF37_SIG=sig;
 var st=window.__OF37,map=personLookup();
 var entries=[].slice.call(wrap.querySelectorAll('.orgLeader,.orgStaff'));
 var vis=0;
 entries.forEach(function(el){
  var info=entryInfo(el,map),ok=true;
  if(st.spec!=='全部'){
   if(st.spec==='科员')ok=/科员/.test(info.level);
   else ok=info.level.indexOf(st.spec)===0;
  }
  if(ok&&st.q)ok=info.search.indexOf(st.q)>=0;
  if(ok&&st.unmarried)ok=isUnmarried(info);
  if(ok&&st.ageMin!=='')ok=info.age!=null&&info.age>=+st.ageMin;
  if(ok&&st.ageMax!=='')ok=info.age!=null&&info.age<=+st.ageMax;
  el.style.setProperty('display',ok?'':'none',ok?'':'important');
  if(ok)vis++;
 });
 var cnt=document.getElementById('orgFilter37Count');
 if(cnt)cnt.textContent='已列 '+vis+' / '+entries.length+' 条';
 var empty=document.getElementById('orgFilter37Empty');
 if(empty)empty.style.display=(entries.length&&vis===0)?'block':'none';
 window.__OF37_RESULT={visible:vis,total:entries.length};
}
function buildBar(){
 var filter=document.getElementById('orgFilter');
 if(!filter||document.getElementById('orgFilter37'))return;
 var st=window.__OF37;
 var bar=document.createElement('div');bar.id='orgFilter37';
 bar.setAttribute('aria-label','组织架构筛选器');
 bar.innerHTML='<label>岗位规格 <select id="of37Spec" aria-label="岗位规格">'
  +SPECS.map(function(s){return '<option value="'+s+'"'+(st.spec===s?' selected':'')+'>'+s+'</option>'}).join('')+'</label>'
  +'</select>'
  +'<input id="of37Q" type="search" placeholder="搜机构/职务/人名（家人也可搜）" value="'+esc(st.q)+'" aria-label="搜机构职务人名">'
  +'<label><input id="of37Unmarried" type="checkbox"'+(st.unmarried?' checked':'')+'>未婚</label>'
  +'<span class="of37Age">年龄<input id="of37AgeMin" type="number" min="18" max="80" placeholder="下限" value="'+esc(st.ageMin)+'" aria-label="年龄下限">'
  +'<span>至</span>'
  +'<input id="of37AgeMax" type="number" min="18" max="80" placeholder="上限" value="'+esc(st.ageMax)+'" aria-label="年龄上限"></span>'
  +'<button type="button" id="of37Clear">清除筛选</button>'
  +'<span id="orgFilter37Count" class="sm dim"></span>'
  +'<div id="orgFilter37Empty" style="display:none;width:100%;font-size:12.5px;color:#8a827b">没有符合筛选条件的干部。放宽岗位规格、年龄或搜索词后再看。</div>';
 var hint=document.getElementById('orgHint');
 if(hint&&hint.parentNode)hint.parentNode.insertBefore(bar,hint.nextSibling);
 else filter.parentNode.insertBefore(bar,filter.nextSibling);
 document.getElementById('of37Spec').onchange=function(){st.spec=this.value;applyFilter(true)};
 document.getElementById('of37Q').oninput=function(){st.q=this.value.trim();applyFilter(true)};
 document.getElementById('of37Unmarried').onchange=function(){st.unmarried=this.checked;applyFilter(true)};
 document.getElementById('of37AgeMin').oninput=function(){st.ageMin=this.value;applyFilter(true)};
 document.getElementById('of37AgeMax').oninput=function(){st.ageMax=this.value;applyFilter(true)};
 document.getElementById('of37Clear').onclick=function(){
  window.__OF37={spec:'全部',q:'',unmarried:false,ageMin:'',ageMax:''};
  var b=document.getElementById('orgFilter37');if(b)b.remove();buildBar();applyFilter(true);
 };
}
function threeLines(){
 document.querySelectorAll('#orgListWrap .orgLeader,#orgListWrap .orgStaff').forEach(function(el){
  var bd=el.querySelector('.bd');if(!bd)return;
  el.querySelectorAll('.marTag').forEach(function(m){m.remove()});
  var conc=bd.querySelector('.concLine'),sub=bd.querySelector('.sub'),tt=bd.querySelector('.tt'),l1=bd.querySelector('.orgL1,.orgLine1');
  if(conc&&sub&&!sub.dataset.concMerged){
   var c=conc.textContent.replace(/^兼任：/,'').replace(/；兼任：/g,'；').trim();
   if(c)sub.textContent='兼 · '+c+' · '+sub.textContent;
   sub.dataset.concMerged='1';
  }
  if(conc)conc.remove();
  if(!tt){
   tt=document.createElement('span');tt.className='tt';
   tt.textContent=el.classList.contains('orgVacCard')?'空缺岗位':'任职信息待核对';
   if(sub)bd.insertBefore(tt,sub);else bd.appendChild(tt);
  }
  if(!l1){
   l1=document.createElement('span');l1.className='orgL1';
   var nm=bd.querySelector('.nm');if(nm)l1.appendChild(nm);
   bd.insertBefore(l1,bd.firstChild);
  }
  if(sub){
   sub.textContent=sub.textContent.replace(/\s·\s*(已婚|单身|有对象|未婚)(?=\s·|\s*$)/g,'')
    .replace(/^(已婚|单身|有对象|未婚)\s·\s/,'');
   if(!l1.querySelector('.orgLv37')){
    var m=sub.textContent.match(/(正国级|副国级|正部级|副部级|正厅级|副厅级|正处级|副处级|正科级|副科级|一级科员|二级科员|科员)/);
    if(m){var lv=document.createElement('span');lv.className='orgLv37';lv.textContent=m[1];l1.appendChild(lv)}
   }
  }
  el.setAttribute('data-cardlines','3');
 });
}
function scrub37(root){
 if(!root)return;
 var probe=root.textContent||'';
 if(!/未知地区|待补|NaN|undefined|· —|— ·|职务 科员 ·|条件未满足|\.\d{4,}|(^|\s)—(?=\s|$)/.test(probe))return;
 var walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:function(n){
  var p=n.parentNode;if(!p||/SCRIPT|STYLE|TEXTAREA/.test(p.tagName))return NodeFilter.FILTER_REJECT;
  return NodeFilter.FILTER_ACCEPT}});
 var nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 nodes.forEach(function(n){
  var t=n.nodeValue,o=t;
  t=t.replace(/未知地区\s*·\s*—/g,'任职信息待核对').replace(/未知地区/g,'任职信息待核对');
  t=t.replace(/(^|\s)待补(?=$|\s|，|。|·)/g,'$1任职信息待核对');
  t=t.replace(/\bNaN\b/g,'任职信息待核对').replace(/\bundefined\b/g,'任职信息待核对');
  t=t.replace(/(\d+\.\d{4,})/g,function(m){return (Math.round(parseFloat(m)*10)/10).toFixed(1)});
  t=t.replace(/\s·\s—(?=\s|$|）|\)|，|。)/g,' · 任职信息待核对');
  t=t.replace(/—\s·\s/g,'任职信息待核对 · ');
  if(/^\s*—\s*$/.test(t))t='任职信息待核对';t=t.replace(/(^|\s)—(?=\s|$)/g,'$1任职信息待核对');t=t.replace(/（条件未满足）/g,'（还差项见上方横条）').replace(/^条件未满足$/,'还差项见上方横条');
  t=t.replace(/(职务\s*科员)\s*·(?=\s|$)/g,'$1');t=t.replace(/\s·\s*独立\s*—/g,' 任职信息待核对');t=t.replace(/(^|\s)独立\s*—(?=\s|$)/g,'$1任职信息待核对');
  t=t.replace(/\s·\s*$/,'').replace(/\s·\s*(?=[）\)，。；])/g,'');
  if(t!==o)n.nodeValue=t;
 });
 root.querySelectorAll('[title]').forEach(function(el){
  var v=el.getAttribute('title');if(!v)return;
  var nv=v.replace(/未知地区\s*·\s*—/g,'任职信息待核对').replace(/代码\s*—/g,'代码任职信息待核对')
   .replace(/\s·\s—(?=\s|$)/g,' · 任职信息待核对').replace(/\s·\s*$/,'');
  if(nv!==v)el.setAttribute('title',nv);
 });
}

window.addEventListener('click',function(e){
 var el=e.target.closest&&e.target.closest('#orgListWrap .orgLeader,#orgListWrap .orgStaff');
 if(el){try{window.__OF37_LAST=entryInfo(el,personLookup())}catch(err){}}
},true);
function decoratePersonCard(){
 var modal=document.querySelector('#modalHost .modal');
 if(!modal||modal.querySelector('#pcFamily37'))return;
 if(!/档案/.test(modal.textContent)||!/关系/.test(modal.textContent))return;
 var last=window.__OF37_LAST;
 if(!last||!last.person||modal.textContent.indexOf(last.name)<0){
  var map=personLookup(),found=null;
  Object.keys(map).forEach(function(n){if(!found&&modal.textContent.indexOf(n)>=0)found={name:n,person:map[n]}});
  if(!found)return;last=found;
 }
 var m='任职信息待核对';
 try{m=window.ROM&&ROM.maritalOf?ROM.maritalOf(G,last.person):m}catch(e){}
 var label=m==='单身'?'未婚':m;
 var div=document.createElement('div');div.id='pcFamily37';
 div.style.cssText='border-top:1px dotted #e6dcc8;padding:10px 2px;font-size:13.5px';
 div.innerHTML='<b>感情与家庭</b><div style="margin-top:4px">感情状态：'+esc(label)+'</div>'
  +'<div class="sm dim" style="font-size:11px;color:#8a827b">婚否不在组织架构列表与政府网站公开，只在人物卡显示。</div>';
 var host=modal.querySelector('.modalBody,.pcBody')||modal;
 host.appendChild(div);
}
function decorate37(){
 if(!window.G||!G.player)return;
 buildBar();threeLines();
 if(document.getElementById('orgFilter37'))applyFilter();
 scrub37(document.getElementById('colMid'));
 scrub37(document.getElementById('colRight'));scrub37(document.getElementById('bottomBar'));scrub37(document.querySelector('.takebar'));decoratePersonCard();
}
window.__OF37_APPLY=function(){applyFilter(true)};
var origRender37=window.renderGame;
if(origRender37){window.renderGame=function(){var r=origRender37.apply(this,arguments);try{decorate37()}catch(e){}return r}}
if(window.__registerDomTick)__registerDomTick('decorate37',decorate37);
})();

;

(function(){
function tag(){
 document.querySelectorAll('#orgListWrap .orgLeader,#orgListWrap .orgStaff').forEach(function(el){
  ['.tt','.sub'].forEach(function(sel){
   var n=el.querySelector(sel);if(!n)return;
   var full=(n.textContent||'').trim();
   if(full){n.setAttribute('title',full);n.setAttribute('data-full',full)}
   n.setAttribute('data-truncated',n.scrollWidth>n.clientWidth+1?'1':'0');
  });
  el.setAttribute('data-trunc-rule','ellipsis-full-in-card');
 });
}
var last='';
setInterval(function(){
 var w=document.getElementById('orgListWrap');if(!w)return;
 var sig=w.childElementCount+'|'+(w.textContent||'').length;
 if(sig!==last){last=sig;tag()}
},700);
window.__TRUNC38=tag;
})();

;

(function(){
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function save(){if(window.__save)__save();else if(window.save)save()}
function rerender(){save();if(window.renderGame)renderGame()}
function toast2(t){if(window.toast)toast(t)}
function news(t){if(window.G){G.news=G.news||[];G.news.unshift({t:t,date:G.year+'/'+G.month})}}
var SOURCES=['共事','同乡','校友','提携'];
var SOURCE_DESC={'共事':'同一班子或同一单位共事结识','同乡':'籍贯相近、老乡往来结识','校友':'同一院校或培训班次结识','提携':'工作上受过指点或推荐结识'};
function hash(s){var h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h}
function people(g){
 var list=[];try{list=(window.PL&&PL.roster(g).list)||[]}catch(e){}
 var seen={},out=[];
 list.forEach(function(u){
  if(!u||!u.name||!u.title||u.rel==='family')return;
  if(g.player&&u.name===g.player.name)return;
  var id=String(u.id||u.personId||(u.name+'|'+u.title));
  if(seen[id])return;seen[id]=1;
  out.push({id:id,name:u.name,title:u.title,lv:u.lv||0,favor:(u.favor==null?55:u.favor),source:SOURCES[hash(u.name+'|'+u.title)%4]});
 });
 out.sort(function(a,b){return b.favor-a.favor});
 return out.slice(0,8);
}
function state(g){g.circle=g.circle||{};g.circleLog=g.circleLog||[];return g.circle}
function fam(g,p){
 var c=state(g);
 if(c[p.id]==null)c[p.id]=clamp(Math.round((p.favor-20)*0.8),5,80);
 return c[p.id];
}
function sensitive(p){return /组织|人事|财务|纪检|审计/.test(p.title)}
var ACTIONS=[
 ['visit','走访',1,'熟悉度+6、好感+2'],
 ['ask','请托',2,'熟悉度+4；廉洁-2、风险+3，留线索'],
 ['recommend','请推荐',2,'需熟悉度≥40；记推荐意向，风险+2'],
 ['inquire','打听',1,'熟悉度+2，看清对方态度']
];
function act(g,action,id){
 var p=people(g).filter(function(x){return x.id===id})[0];
 if(!p)return {ok:false,msg:'此人已不在本层名册'};
 var cost=ACTIONS.filter(function(a){return a[0]===action})[0][2];
 var pl=g.player;
 if(action==='recommend'&&fam(g,p)<40)return {ok:false,msg:'请推荐需要熟悉度≥40，当前 '+fam(g,p)+'，先走访增进'};
 if(action==='recommend'&&sensitive(p))return {ok:false,msg:'对方在组织人事/财务/纪检/审计敏感岗位，任职回避，不请推荐'};
 if((pl.ap||0)<cost)return {ok:false,msg:'行动点不够，需要 '+cost+' 点，当前 '+(pl.ap||0)+' 点，推进一月恢复'};
 pl.ap-=cost;
 var c=state(g),f=fam(g,p),msg='';
 if(action==='visit'){c[p.id]=clamp(f+6,0,100);g.favorById=g.favorById||{};if(g.favorById[p.id]!=null)g.favorById[p.id]=clamp(g.favorById[p.id]+2,0,100);msg='走访'+p.name+'，聊了近况与工作，熟悉度 '+f+'→'+c[p.id]}
 if(action==='ask'){c[p.id]=clamp(f+4,0,100);pl.integrity=clamp((pl.integrity==null?80:pl.integrity)-2,0,100);pl.risk=(pl.risk||0)+3;
  g.circleLog.unshift(g.year+'年'+g.month+'月 请托'+p.name+'（'+p.title+'），廉洁-2、风险+3，线索已留痕');
  msg='向'+p.name+'开了口请托，熟悉度 '+f+'→'+c[p.id]+'；廉洁-2、风险+3，线索留痕，纪委可查'}
 if(action==='recommend'){c[p.id]=clamp(f+3,0,100);pl.risk=(pl.risk||0)+2;g.circleRec={name:p.name,title:p.title,year:g.year,month:g.month};
  g.circleLog.unshift(g.year+'年'+g.month+'月 请'+p.name+'推荐，风险+2（任人唯亲举报风险）');
  msg='请'+p.name+'在组织考察时如实推荐，熟悉度 '+f+'→'+c[p.id]+'；风险+2，提拔仍走八项条件与完整程序'}
 if(action==='inquire'){c[p.id]=clamp(f+2,0,100);g.circleInfo=g.circleInfo||{};
  g.circleInfo[p.id]=p.name+'对你的态度：好感 '+Math.round(p.favor)+'，'+(p.favor>=65?'融洽':p.favor>=40?'正常':'紧张')+'；来源 '+p.source;
  msg=g.circleInfo[p.id]+'，熟悉度 '+f+'→'+c[p.id]}
 news('工作圈子：'+msg);
 rerender();
 return {ok:true,msg:msg,fam:c[p.id],ap:pl.ap};
}
function card(g){
 var ps=people(g),ap=g.player.ap||0;
 var rows=ps.map(function(p){
  var f=fam(g,p);
  var btns=ACTIONS.map(function(a){
   var dis='',why='';
   if(ap<a[2]){dis=' disabled';why='（需要 '+a[2]+' 行动点，当前 '+ap+' 点，推进一月恢复）'}
   else if(a[0]==='recommend'&&f<40){dis=' disabled';why='（需要熟悉度≥40，当前 '+f+'，先点走访增进）'}
   else if(a[0]==='recommend'&&sensitive(p)){dis=' disabled';why='（敏感岗位任职回避，不请推荐）'}
   return '<button type="button" data-circle="'+a[0]+':'+esc(p.id)+'"'+dis+' style="min-height:44px;font-size:12.5px">'+a[1]+' '+a[2]+'点'+why+'</button>';
  }).join('');
  var info=(g.circleInfo&&g.circleInfo[p.id])?'<div style="font-size:12.5px;color:#6D5BD6">'+esc(g.circleInfo[p.id])+'</div>':'';
  return '<div class="circleRow" data-circle-name="'+esc(p.name)+'" style="padding:8px 0;border-bottom:1px solid #E7E0D4">'
   +'<div style="font-size:13.5px"><b>'+esc(p.name)+'</b> <span style="color:#8a827b">'+esc(p.title)+'</span></div>'
   +'<div style="font-size:12.5px;color:#8a827b">来源 '+p.source+'（'+SOURCE_DESC[p.source]+'） · 熟悉度 '+f+'/100</div>'
   +'<div style="height:8px;background:#eee;border-radius:4px;margin:4px 0"><span style="display:block;height:8px;border-radius:4px;background:#6d5bd6;width:'+f+'%"></span></div>'
   +info
   +'<div style="display:flex;gap:6px;flex-wrap:wrap">'+btns+'</div></div>';
 }).join('');
 var log=(g.circleLog&&g.circleLog.length)?'<div style="font-size:12.5px;color:#8a827b;margin-top:8px">'+g.circleLog.slice(0,5).map(esc).join('<br>')+'</div>':'';
 return '<div class="card" id="circleCard"><div class="ch"><span class="ic">圈</span><h3>工作圈子</h3><span class="tail">共事 · 同乡 · 校友 · 提携</span></div>'
  +'<p style="font-size:13.5px">关系只记来源与熟悉度，不搞山头站队。走访1点、请托2点、请推荐2点、打听1点；请托与请推荐留线索、增风险，提拔仍走八项条件、职数空缺与完整程序。特定关系不得同单位上下级，敏感岗位任职回避。</p>'
  +(rows||'<p style="font-size:13.5px">本层名册暂无可往来干部，任职信息待核对。</p>')+log+'</div>';
}
function decorate(){
 if(!window.G||!G.player)return;
 var host=document.getElementById('colMid');if(!host)return;
 var onTask=/本月必办|岗位办件/.test(host.textContent||'');
 var old=document.getElementById('circleWrap');
 if(!onTask){if(old)old.remove();return}
 var sig=people(G).map(function(p){return p.id+':'+fam(G,p)}).join(',')+'|'+(G.player.ap||0)+'|'+(G.circleLog||[]).length;
 if(old&&old.dataset.sig===sig)return;
 if(old)old.remove();
 var wrap=document.createElement('div');wrap.id='circleWrap';wrap.dataset.sig=sig;
 wrap.innerHTML=card(G);
 host.appendChild(wrap);
}
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('[data-circle]');if(!b||b.disabled||!window.G)return;
 var parts=b.getAttribute('data-circle').split(':');
 var r=act(G,parts[0],parts.slice(1).join(':'));
 toast2(r.msg);
});
window.__CIRCLE={people:people,fam:fam,act:act,card:card};
if(window.__registerDomTick)__registerDomTick('circleDecorate',decorate);
})();

;

(function(){
var SOURCES=['共事','同乡','校友','提携'];
var DESC={'共事':'同一班子或同一单位共事结识','同乡':'籍贯相近、老乡往来结识','校友':'同一院校或培训班次结识','提携':'工作上受过指点或推荐结识'};
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function hash(s){var h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h}
function row(p){
 if(!p||!p.name||!window.G)return '';
 if(p.personId==='player'||p.isPlayer||(G.player&&p.name===G.player.name))
  return '<div id="circleSourceRow" style="background:#faf8fc;border:1px solid #e6dcc8;border-radius:8px;padding:8px 10px;margin:0 0 10px;font-size:12.5px"><b>工作圈子</b> · 本人<span style="color:#8a827b">（与他人往来见任务页「工作圈子」卡）</span></div>';
 var match=null;
 try{match=(window.__CIRCLE?__CIRCLE.people(G):[]).filter(function(x){return x.name===p.name&&(!p.title||x.title===p.title)})[0]||null}catch(e){}
 var source=match?match.source:SOURCES[hash(p.name+'|'+(p.title||''))%4];
 var fam=null;
 if(match&&window.__CIRCLE){try{fam=__CIRCLE.fam(G,match)}catch(e){}}
 if(fam==null&&G.circle){
  var keys=[p.personId,p.id,p.name+'|'+(p.title||'')];
  for(var i=0;i<keys.length;i++)if(keys[i]!=null&&G.circle[String(keys[i])]!=null){fam=G.circle[String(keys[i])];break}
 }
 var famText=fam==null?'熟悉度尚未往来记录（去任务页「工作圈子」走访增进）':'熟悉度 '+fam+'/100';
 var bar=fam==null?'':'<div style="height:6px;background:#eee;border-radius:3px;margin-top:4px"><span style="display:block;height:6px;border-radius:3px;background:#6d5bd6;width:'+Math.max(0,Math.min(100,fam))+'%"></span></div>';
 return '<div id="circleSourceRow" data-circle-source="'+source+'" style="background:#faf8fc;border:1px solid #e6dcc8;border-radius:8px;padding:8px 10px;margin:0 0 10px;font-size:12.5px">'
  +'<b>工作圈子</b> · 来源 '+source+'<span style="color:#8a827b">（'+DESC[source]+'）</span> · '+esc(famText)
  +'<div style="color:#8a827b;font-size:11px;margin-top:2px">只记来源与熟悉度，不搞山头站队；请托、请推荐留线索增风险，敏感岗位任职回避。</div>'+bar+'</div>';
}
function wrap(){
 if(!window.renderPersonCard||window.renderPersonCard.__circleWrapped)return false;
 var orig=window.renderPersonCard;
 var wrapped=function(p,extra){var h=orig(p,extra);try{var r=row(p);var i=h.indexOf('display:grid;grid-template-columns:1fr 1fr');if(i>0){var j=h.lastIndexOf('<div',i);return h.slice(0,j)+r+h.slice(j)}return r+h}catch(e){return h}};
 wrapped.__circleWrapped=true;
 window.renderPersonCard=wrapped;
 return true;
}
if(!wrap()){var n=0,t=setInterval(function(){if(wrap()||++n>40)clearInterval(t)},300)}
window.__CIRCLE_CARD={row:row};
})();

;

;

;
