
(function(){
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function save(){if(window.__save)__save();else if(window.save)save()}
function rerender(){save();if(window.renderGame)renderGame()}
function toast2(t){if(window.toast)toast(t)}
function merit(){try{return window.__meritInfo?__meritInfo().score:50}catch(e){return 50}}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function news(t){if(window.G){G.news=G.news||[];G.news.unshift({t:t,date:G.year+'/'+G.month})}}
var STAGES={9:'班子到期 · 述职与民主推荐',10:'组织考察',11:'换届选举',12:'任免公布 · 交接'};
function isElectionYear(y){return y%5===3}
function eligible(g){return (g.player.level||0)>=1}
function eState(g){
 var key=String(g.year);g.election=g.election||{};
 if(!g.election[key])g.election[key]={year:g.year,report:{},inspect:{},done:{},log:[],vacancyBefore:2,vacancyAfter:null,total:null,outcome:'',people:null};
 return g.election[key];
}
function reportScore(g){var r=eState(g).report;var s=0;
 if(r.work==='rate')s+=merit()>=70?10:5;else if(r.work==='key')s+=6;else if(r.work==='team')s+=4;
 if(r.clean==='rectify')s+=8;else if(r.clean==='self')s+=5;else if(r.clean==='family')s+=4;
 if(r.gap==='honest')s+=12;else if(r.gap==='only')s-=15;
 return clamp(s,0,30)}
function inspectScore(g){var q=eState(g).inspect;var s=0;
 if(q.q1==='honest')s+=8;else if(q.q1==='all')s-=6;else if(q.q1==='fake')s-=10;
 if(q.q2==='obey')s+=5;else if(q.q2==='stay')s-=8;
 if(q.q3==='both')s+=6;else if(q.q3==='bad')s-=12;
 return clamp(s,0,19)}
function ratings(g){var p=g.player;var list=[];try{list=window.PL?PL.roster(g).list:[]}catch(e){}
 var fav=list.length?list.reduce(function(a,u){return a+(u.favor||60)},0)/list.length:60;
 var up=clamp(Math.round(fav*.6+merit()*.4),0,100);
 var peer=clamp(Math.round(fav),0,100);
 var down=clamp(Math.round((p.satisfaction==null?65:p.satisfaction)*.7+(p.stability==null?65:p.stability)*.3),0,100);
 var serve=clamp(Math.round(p.satisfaction==null?65:p.satisfaction),0,100);
 return[['上级',up],['同级',peer],['下级',down],['服务对象',serve]]}
function ratingScore(g){var r=ratings(g);return clamp(Math.round(r.reduce(function(a,x){return a+x[1]},0)/4*.3),0,30)}
function grade(v){return v>=85?'优':v>=70?'良':v>=55?'中':'差'}
function totalScore(g){return clamp(reportScore(g)+ratingScore(g)+inspectScore(g)+Math.round(merit()*.21),0,100)}
function stageDone(g){var e=eState(g);var m=g.month;
 if(m===9)return !!(e.report.work&&e.report.clean&&e.report.gap&&e.done.recommend);
 if(m===10)return !!(e.inspect.q1&&e.inspect.q2&&e.inspect.q3&&e.done.publicity);
 if(m===11)return !!e.done.vote;
 if(m===12)return !!e.done.publish;
 return true}
function missing(g){var e=eState(g);var out=[];
 if(g.month===9){if(!e.report.work)out.push('述职·履职');if(!e.report.clean)out.push('述职·廉政');if(!e.report.gap)out.push('述职·差距');if(!e.done.recommend)out.push('民主推荐测评')}
 if(g.month===10){if(!e.inspect.q1)out.push('考察谈话一');if(!e.inspect.q2)out.push('考察谈话二');if(!e.inspect.q3)out.push('考察谈话三');if(!e.done.publicity)out.push('任前公示')}
 if(g.month===11&&!e.done.vote)out.push('参加换届选举投票');
 if(g.month===12&&!e.done.publish)out.push('任免公布与交接');
 return out}
function choiceRow(group,key,label,opts,cur){
 return '<div style="font-size:13.5px;margin:6px 0"><b>'+esc(label)+'</b><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">'
 +opts.map(function(o){return '<button type="button" data-election="'+group+':'+key+':'+o[0]+'" style="'+(cur===o[0]?'background:#6d5bd6;color:#fff;':'')+'">'+esc(o[1])+'</button>'}).join('')+'</div></div>'}
function electionCard(g){
 var e=eState(g),m=g.month;var head='<div class="card" id="electionCard"><div class="ch"><span class="ic">届</span><h3>'+g.year+'换届 · 第'+(m-8)+'/4阶段 · '+esc(STAGES[m])+'</h3><span class="tail">'+(stageDone(g)?'本阶段已完成':'未完成不能推进')+'</span></div>';
 var body='';
 if(m===9){
  body+='<p style="font-size:13.5px">本届班子任期届满。先述职，再民主推荐测评。述职得分当前 '+reportScore(g)+'/30。</p>'
  +choiceRow('report','work','述职·履职',[['rate','办件完成率'],['key','重点任务'],['team','队伍建设']],e.report.work)
  +choiceRow('report','clean','述职·廉政',[['rectify','整改情况'],['self','廉洁自律'],['family','家风建设']],e.report.clean)
  +choiceRow('report','gap','述职·差距',[['honest','坦诚不足'],['only','只讲成绩'],['vague','大而化之']],e.report.gap)
  +'<div style="font-size:13.5px;margin-top:8px"><b>民主推荐测评</b>（测评折算 '+ratingScore(g)+'/30）</div>'
  +ratings(g).map(function(r){return '<div style="font-size:12.5px;display:flex;gap:8px;align-items:center"><span style="width:64px">'+r[0]+'</span><span style="flex:1;height:10px;background:#eee;border-radius:5px"><span style="display:block;height:10px;border-radius:5px;background:#6d5bd6;width:'+r[1]+'%"></span></span><span>'+grade(r[1])+'</span></div>'}).join('')
  +(e.done.recommend?'<p style="font-size:13.5px">民主推荐已完成。</p>':'<button type="button" data-election="act:recommend" style="margin-top:8px">确认民主推荐结果</button>');
 }
 if(m===10){
  body+='<p style="font-size:13.5px">组织考察谈话三问，考察得分当前 '+inspectScore(g)+'/19。</p>'
  +choiceRow('inspect','q1','最不满意什么',[['honest','坦诚具体'],['all','都满意'],['fake','自我失真']],e.inspect.q1)
  +choiceRow('inspect','q2','更重要岗位',[['obey','服从安排'],['familiar','熟悉现在'],['stay','必须留任']],e.inspect.q2)
  +choiceRow('inspect','q3','现任班子',[['both','成绩与问题都谈'],['unity','团结'],['bad','某人不行']],e.inspect.q3)
  +'<p style="font-size:13.5px">任前公示拟任名单含你在内共 '+(5+(g.year%4))+' 人，公示5天。</p>'
  +(e.done.publicity?'<p style="font-size:13.5px">任前公示已完成，无异议或异议已转纪律线索池。</p>':'<button type="button" data-election="act:publicity">查看公示并确认</button>');
 }
 if(m===11){
  body+='<p style="font-size:13.5px">换届选举大会：按职级系统投票，真实点击不自动跳过。</p>'
  +(e.done.vote?'<p style="font-size:13.5px">选举结果：应到 '+(e.votesTotal||0)+' 人，赞成 '+(e.votesFor||0)+' 票，得票率 '+(e.voteRate||0)+'%。</p>'
   :'<button type="button" data-election="act:vote">参加投票</button>');
 }
 if(m===12){
  var parts=[['述职',reportScore(g),30],['测评',ratingScore(g),30],['考察',inspectScore(g),19],['五年实绩',Math.round(merit()*.21),21]];
  body+='<p style="font-size:13.5px"><b>换届结算</b>（公式摊开）</p>'
  +parts.map(function(x){return '<div style="font-size:13.5px;display:flex;justify-content:space-between"><span>'+x[0]+'</span><span>'+x[1]+' / '+x[2]+'</span></div>'}).join('')
  +'<div style="font-size:15px;display:flex;justify-content:space-between"><b>综合</b><b>'+totalScore(g)+' / 100</b></div>'
  +'<p style="font-size:13.5px">本届班子空缺：换届前 '+e.vacancyBefore+' 席'+(e.vacancyAfter==null?'':'，换届后 '+e.vacancyAfter+' 席（空缺集中释放）')+'</p>'
  +(e.done.publish?'<p style="font-size:13.5px">任免公布：'+esc(e.outcome)+'。岗位已全员轮换更新，换届记录已追加履历。</p>'
   :'<button type="button" data-election="act:publish">公布任免并交接</button>');
 }
 if(e.log.length)body+='<div class="sm dim" style="margin-top:8px;font-size:12.5px">'+e.log.map(esc).join('<br>')+'</div>';
 return head+body+'</div>';
}
function rotateRoster(g){
 var e=eState(g);var list=[];try{list=window.PL?PL.roster(g).list:[]}catch(err){}
 var byLv={};list.forEach(function(u){(byLv[u.lv]=byLv[u.lv]||[]).push(u)});
 e.people=[];
 Object.keys(byLv).forEach(function(lv){var arr=byLv[lv];var titles=arr.map(function(u){return u.title});
  arr.forEach(function(u,i){u.title=titles[(i+1)%titles.length];u.since=g.year;e.people.push({id:u.id,name:u.name,title:u.title,since:g.year})})});
 return e.people.length;
}
function publish(g){
 var e=eState(g),p=g.player;var total=totalScore(g);e.total=total;
 var terms=p.terms||0;var outcome;
 if(terms>=2)outcome='任满两届，不得连任，交流到新岗位';
 else if(total>=85)outcome='综合优秀，列入提拔考察（有空缺按任免程序办理，无空缺待安排）';
 else if(total>=70){outcome='连任一届';p.terms=terms+1}
 else if(total>=55)outcome='交流平调';
 else if(total>=40)outcome='退二线（非领导职务，保留职级）';
 else outcome='落选，降一级或免职待安排';
 e.outcome=outcome;e.vacancyAfter=6;e.done.publish=true;
 var n=rotateRoster(g);
 var rec=g.year+'年12月 · 换届选举综合 '+total+' 分，'+outcome+'（班子岗位全员轮换 '+n+' 人）';
 p.history=p.history||[];p.history.push(rec);e.record=rec;
 if(g.vac&&g.vac.chronicle)g.vac.chronicle.unshift({personName:p.name,toTitle:(p.position&&p.position.title)||'',text:rec,year:g.year,month:12});
 news('换届任免公布：'+outcome+'，本届班子空缺 '+e.vacancyAfter+' 席。');
 e.log.push(rec);
}
window.__ELECTION={isYear:isElectionYear,state:eState,stageDone:stageDone,total:totalScore,report:reportScore,inspect:inspectScore,ratings:ratings,publish:publish,card:electionCard};
var origRoster=window.PL&&PL.roster;
if(origRoster){PL.roster=function(g){var r=origRoster(g);try{var years=Object.keys(g.election||{}).sort();var last=years.length?g.election[years[years.length-1]]:null;
 if(last&&last.people&&r&&r.list){var map={};last.people.forEach(function(x){map[x.id]=x});r.list.forEach(function(u){if(map[u.id]&&map[u.id].name===u.name){u.title=map[u.id].title;u.since=map[u.id].since}})}}catch(e){}return r}}
var GIFTS=[['下属办公室主任','两条烟一箱酒',3000],['亲属表弟','红包',2000],['企业老板','购物卡',5000],['老乡老同学','土特产筐底信封',8000]];
function giftState(g){
 var key=String(g.year);g.gifts=g.gifts||{};
 if(!g.gifts[key]){var a=GIFTS[g.year%4],b=GIFTS[(g.year+2)%4];
  g.gifts[key]={items:[{who:a[0],what:a[1],amount:a[2],done:''},{who:b[0],what:b[1],amount:b[2],done:''}],investor:{done:''},log:[]}}
 return g.gifts[key];
}
function giftRisk(amount){return amount<500?4:amount<2000?8:amount<5000?14:20}
function acceptedTotal(g){var t=0;Object.keys(g.gifts||{}).forEach(function(y){g.gifts[y].items.forEach(function(x){if(x.done==='accept')t+=x.amount})});return t}
function maybeFileSelf(g,reason){
 var p=g.player;g.selfCase=g.selfCase||null;
 if(g.selfCase&&g.selfCase.status!=='已结案')return g.selfCase;
 var jw=window.__JW&&__JW.ensure?__JW.ensure(g):(g.jw=g.jw||{clues:[],seq:0,stats:{filed:0,closed:0,wrong:0,days:0}});
 jw.seq++;var id='JW-'+g.year+'-'+String(jw.seq).padStart(3,'0');
 var clue={id:id,source:'巡视移交',name:p.name,title:(p.position&&p.position.title)||'干部',lv:p.level||0,dept:(p.position&&p.position.org)||'本单位',
  nature:'经济问题',check:'高',detail:g.year+'年春节前后收受礼品礼金累计 '+acceptedTotal(g)+' 元，'+reason+'，台账与风险记录相互印证',
  daysLeft:30,status:'已立案',rejects:0,progress:0,evidence:2,amount:Math.max(1,Math.round(acceptedTotal(g)/10000)),
  report:{conclusion:'属实',basis:'收礼台账与风险记录',mats:['查阅账目','谈话了解']},
  log:[g.year+'年'+g.month+'月 收礼累积达阈值，线索进入纪律审查池并立案（'+reason+'）']};
 jw.clues.unshift(clue);jw.stats.filed++;
 g.selfCase={clueId:id,status:'已立案',reason:reason};
 news('纪律审查：'+p.name+'因收礼累积被立案审查（'+id+'）。');
 if(window.modal)modal('触发纪律审查','<p>收礼累积达到阈值，线索 '+id+' 已进入纪律审查池并立案。被反映人：'+esc(p.name)+'。'+esc(reason)+'。</p>',[{n:'知道了',c:'primary'}]);
 return g.selfCase;
}
function giftCard(g){
 var s=giftState(g),p=g.player;
 var rows=s.items.map(function(x,i){
  return '<div style="font-size:13.5px;border-bottom:1px dotted #e6dcc8;padding:6px 0"><b>'+esc(x.who)+'</b> 送来'+esc(x.what)+'（约 '+x.amount+' 元）'
  +(x.done?'<br><span class="sm dim">已处理：'+({accept:'收下',return:'当场退回',surrender:'上交登记'}[x.done])+'</span>'
   :'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px"><button type="button" data-gift="'+i+':accept">收下（风险+'+giftRisk(x.amount)+'）</button><button type="button" data-gift="'+i+':return">当场退回（廉洁+3）</button><button type="button" data-gift="'+i+':surrender">上交登记（廉洁+5）</button></div>')+'</div>'}).join('');
 var inv='';
 if((p.level||0)>=3||g.investmentYear===g.year){
  inv='<div style="font-size:13.5px;padding:6px 0"><b>投资商</b> 偷偷给钱 50 万元（车里纸袋，称咨询费）'
  +(s.investor.done?'<br><span class="sm dim">已处理：'+esc(s.investor.done)+'</span>'
   :'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px"><button type="button" data-investor="accept">收下（风险+25）</button><button type="button" data-investor="return">退回并声明</button><button type="button" data-investor="report">拒绝并报备</button><button type="button" data-investor="delay">拖延</button></div>')+'</div>';
 }
 return '<div class="card" id="giftCard"><div class="ch"><span class="ic">廉</span><h3>春节廉洁雷</h3><span class="tail">累计收下 '+acceptedTotal(g)+' 元 · 风险 '+(p.risk||0)+'</span></div>'
 +rows+inv
 +'<p class="sm dim" style="font-size:12.5px">收礼累计满 10000 元或风险满 40，线索进纪律审查池并立案。累计满 5000 元记入廉政档案，春节后约谈预警。</p>'
 +(s.log.length?'<div class="sm dim" style="font-size:12.5px">'+s.log.map(esc).join('<br>')+'</div>':'')+'</div>';
}
window.__GIFT={state:giftState,card:giftCard,acceptedTotal:acceptedTotal,fileSelf:maybeFileSelf,riskOf:giftRisk};
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('[data-election]');if(!b||!window.G)return;
 var parts=b.getAttribute('data-election').split(':'),g=G,ee=eState(g);
 if(parts[0]==='report'||parts[0]==='inspect'){ee[parts[0]][parts[1]]=parts[2];ee.log.push(STAGES[g.month]+'：已选择')}
 else if(parts[1]==='recommend'){ee.done.recommend=true;ee.log.push('民主推荐测评完成，折算 '+ratingScore(g)+'/30')}
 else if(parts[1]==='publicity'){ee.done.publicity=true;ee.log.push('任前公示完成')}
 else if(parts[1]==='vote'){ee.done.vote=true;ee.votesTotal=100;ee.voteRate=clamp(totalScore(g),5,98);ee.votesFor=ee.voteRate;ee.log.push('换届选举投票完成，得票率 '+ee.voteRate+'%')}
 else if(parts[1]==='publish'){publish(g)}
 rerender();
});
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('[data-gift]');if(!b||!window.G)return;
 var parts=b.getAttribute('data-gift').split(':'),g=G,s=giftState(g),p=g.player,x=s.items[+parts[0]];if(!x||x.done)return;
 x.done=parts[1];
 if(x.done==='accept'){var r=giftRisk(x.amount);p.risk=(p.risk||0)+r;p.riskClues=(p.riskClues||0)+1;
  s.log.push('收下'+x.who+'的'+x.what+' '+x.amount+' 元，风险+'+r+'，记入台账'+(acceptedTotal(g)>=5000?'，累计满5000元记廉政档案，春节后约谈预警':''));
  if(acceptedTotal(g)>=10000||(p.risk||0)>=40)maybeFileSelf(g,'累计收下 '+acceptedTotal(g)+' 元，风险 '+(p.risk||0));
 }else if(x.done==='return'){p.integrity=clamp((p.integrity==null?80:p.integrity)+3,0,100);s.log.push('当场退回'+x.who+'的'+x.what+'，廉洁+3，对方好感-8')}
 else{p.integrity=clamp((p.integrity==null?80:p.integrity)+5,0,100);s.log.push('上交登记'+x.who+'的'+x.what+'，廉洁+5，风险不变，主动上交记录正反馈')}
 rerender();
});
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('[data-investor]');if(!b||!window.G)return;
 var act=b.getAttribute('data-investor'),g=G,s=giftState(g),p=g.player;if(s.investor.done)return;
 if(act==='accept'){s.investor.done='收下';p.risk=(p.risk||0)+25;p.integrity=clamp((p.integrity==null?80:p.integrity)-8,0,100);
  s.log.push('收下投资商50万元，风险+25，廉洁-8，利益输送线索进入纪律审查池');
  maybeFileSelf(g,'收受投资商50万元利益输送');
 }else if(act==='return'){s.investor.done='退回并声明';p.integrity=clamp((p.integrity==null?80:p.integrity)+5,0,100);s.log.push('退回投资商50万元并声明，廉洁+5，招商线索-1')}
 else if(act==='report'){s.investor.done='拒绝并报备';p.integrity=clamp((p.integrity==null?80:p.integrity)+8,0,100);s.log.push('拒绝投资商50万元并报备，廉洁+8，拒收报备记政绩')}
 else{s.investor.done='拖延';p.risk=(p.risk||0)+10;s.log.push('拖延处理投资商给钱，风险+10，明年还会再来');
  if((p.risk||0)>=40)maybeFileSelf(g,'拖延处理利益输送，风险 '+(p.risk||0));}
 rerender();
});
function decorate35(){
 if(!window.G||!G.player)return;
 var host=document.getElementById('colMid');if(!host)return;
 var oldE=document.getElementById('electionWrap');if(oldE)oldE.remove();
 var oldG=document.getElementById('giftWrap');if(oldG)oldG.remove();
 var btn=document.getElementById('btnNextWeekBar');
 if(isElectionYear(G.year)&&G.month>=9&&G.month<=12){
  if(!eligible(G)){if(!G.electionNewsYear||G.electionNewsYear!==G.year){G.electionNewsYear=G.year;news('上级班子换届调整，你暂未达到副科级，不参加本层换届。')}}
  else{
   var wrap=document.createElement('div');wrap.id='electionWrap';
   wrap.innerHTML='<div style="margin:8px;padding:10px 12px;border:1px solid #d8c9a8;border-radius:10px;background:#fdf6e3;font-size:13.5px">'+G.year+'换届 · '+G.month+'月'+STAGES[G.month]+' · '+(stageDone(G)?'本阶段已完成':'还差：'+missing(G).join('、'))+'</div>'+electionCard(G);
   host.insertBefore(wrap,host.firstChild);
   if(btn){btn.textContent='下一阶段 →';btn.disabled=!stageDone(G);btn.title=stageDone(G)?'本阶段已完成':'还差：'+missing(G).join('、')}
  }
 }else if(btn&&btn.textContent.indexOf('下一阶段')>=0){btn.textContent='推进一月 →';btn.disabled=false}
 if(G.month===2){
  var gw=document.createElement('div');gw.id='giftWrap';gw.innerHTML=giftCard(G);
  var sc=document.getElementById('springCard');
  if(sc&&sc.parentNode)sc.parentNode.insertBefore(gw,sc.nextSibling);else host.insertBefore(gw,host.firstChild);
 }
}
var origRender35=window.renderGame;
if(origRender35){window.renderGame=function(){var r=origRender35.apply(this,arguments);try{decorate35()}catch(e){}return r}}
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('#btnNextWeekBar');if(!b||!window.G)return;
 if(!isElectionYear(G.year)||G.month<9||G.month>12||!eligible(G)||stageDone(G))return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 var miss=missing(G);
 if(window.modal)modal('还差 '+miss.length+' 项','<p>'+G.year+'换届 · '+STAGES[G.month]+'未完成：'+esc(miss.join('、'))+'</p>',[{n:'知道了',c:'primary'}]);
 toast2('换届本阶段未完成：'+miss.join('、'));
},true);
var origDiscipline35=window.renderDiscipline;
if(origDiscipline35){window.renderDiscipline=function(g){var base=origDiscipline35(g);
 if(g.selfCase){base='<div class="card"><div class="ch"><span class="ic">纪</span><h3>本人纪律审查</h3><span class="tail">'+esc(g.selfCase.clueId)+' · '+esc(g.selfCase.status)+'</span></div><p style="font-size:13.5px">收礼累积触发立案：'+esc(g.selfCase.reason)+'。案件已进入纪律审查池，按审查程序处理。</p></div>'+base}
 return base}}
setInterval(function(){try{decorate35()}catch(e){}},700);
})();

;

(function(){
function esc(s){return String(s==null?'':s).replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function save(){if(window.__save)__save();else if(window.save)save()}
function rerender(){save();if(window.renderGame)renderGame()}
function f1(v){return (Math.round((+v||0)*10)/10).toFixed(1)}
var RULES=[
 ['党委','额定席位、在任人员和兼任身份分别展示。缺位不补造干部，常委身份不自动增授其他实职；按本岗职责核对，不按经济排名自动加席位。'],
 ['行政','政府班子与组成部门分别列席。缺位不补造干部，副职分工以公布文件为准；常委身份不自动增授政府实职。'],
 ['人大','人大常委会组成人员按选举结果列席。缺位不补造干部，主任会议成员不自动增授行政实职。'],
 ['政协','政协主席会议与常委分别列席。缺位不补造干部，党派身份如实标注，不自动增授党政实职。'],
 ['纪检','纪委常委与监委委员分别核对。缺位不补造干部，派驻组长不自动增授驻在单位实职。'],
 ['政法','法院、检察院领导班子按任命程序列席。缺位不补造干部，审判、检察职务不与行政职务混列。'],
 ['群团','群团组织负责人按章程选举列席。缺位不补造干部，兼职身份单独标注，不自动增授党政实职。']
];
function ruleFor(sys){for(var i=0;i<RULES.length;i++)if(String(sys).indexOf(RULES[i][0])>=0)return RULES[i][1];
 return '额定席位、在任人员和兼任身份分别展示。缺位不补造干部，常委身份不自动增授其他实职；按本岗职责核对。'}
function categoryOf(seat,org){var t=seat+' '+org;
 if(/纪委|监委|纪检/.test(t))return '纪检监察';
 if(/人大/.test(t))return '人大';
 if(/政协/.test(t))return '政协';
 if(/法院|检察院|政法|公安|司法/.test(t))return '政法两院';
 if(/党委|党组|组织部|宣传部|统战部|党校|机关工委|团委|共青团/.test(t))return '党委系统';
 if(/工会|妇联|残联|科协|文联|红十字/.test(t))return '群团';
 return '行政系统'}
function hatOf(seat,conc){var t=seat+' '+(conc||[]).join(' ');
 if(/常委/.test(t))return '常委';
 if(/书记/.test(seat)&&!/副书记/.test(seat))return '党委正职';
 if(/副书记|副主任|副主席|副部长|副厅长|副局长|副院长|副检察长|副市长|副县长|副区长|副省长/.test(seat))return '班子副职';
 if(/(主任|主席|部长|厅长|局长|院长|检察长|市长|县长|区长|省长|秘书长)$/.test(seat.replace(/（.*?）/g,'')))return '正职';
 if(/负责人|科长|股长|队长|所长/.test(seat))return '内设负责人';
 return '班子成员'}
var LVW={'正国级':120,'副国级':110,'正部级':100,'副部级':85,'正厅级':70,'副厅级':58,'正处级':45,'副处级':33,'正科级':22,'副科级':14,'一级科员':6,'二级科员':5,'科员':6};
function decoratePower(){
 var rows=[].slice.call(document.querySelectorAll('.orgPowerRow'));
 if(!rows.length)return;
 var host=rows[0].parentNode;
 rows.forEach(function(row){
  if(row.dataset.powerDone)return;row.dataset.powerDone='1';
  var seat=(row.querySelector('b')||{}).textContent||'';
  var sub=((row.querySelector('.powerSub')||{}).textContent||'').split(' · ');
  var org=sub[0]||'',level=sub[1]||'任职信息待核对',name=sub[2]||'';
  var conc=sub.slice(3).join(' · ').replace(/^兼/,'');
  var concArr=conc?conc.split('、').filter(Boolean):[];
  var cat=categoryOf(seat,org),hat=hatOf(seat,concArr);
  var wEl=row.querySelectorAll('b')[1];var w=wEl?wEl.textContent:'';
  var vac=/空缺/.test(name);
  row.dataset.cat=cat;row.dataset.lvweight=LVW[level]||6;row.dataset.w=parseFloat(w)||0;
  row.style.setProperty('display','block','important');row.style.width='100%';row.style.textAlign='left';
  row.innerHTML='<span style="display:grid;width:100%;grid-template-columns:minmax(0,2.2fr) .8fr 1fr 1fr;gap:6px;align-items:start;font-size:12.5px">'
   +'<span style="min-width:0"><b style="font-size:13.5px;white-space:normal">'+esc(seat)+'</b></span><span>'+esc(level)+'</span><span>'+esc(cat)+'</span><span>'+esc(hat)+'</span></span>'
   +'<span class="powerSub" style="display:block;font-size:11px;color:#8a827b;margin-top:2px">'+esc(org)
   +' · 在任者 '+(vac?'空缺（腾出时间待核实）':esc(name||'任职信息待核对'))
   +' · 分管领域数 '+(concArr.length+1)+' · 含权量 '+esc(w)
   +(concArr.length?' · 兼 '+concArr.map(esc).join('、'):'')+'</span>';
 });
 if(!document.getElementById('powerControls')){
  var cats=['全部'].concat(rows.map(function(r){return r.dataset.cat}).filter(function(c,i,a){return a.indexOf(c)===i}));
  var bar=document.createElement('div');bar.id='powerControls';
  bar.innerHTML='<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0;font-size:12.5px">'
   +'<span>职务名</span><span>职级</span><span>类别</span><span>帽子（班子身份）</span>'
   +'<select id="powerCat" aria-label="按系统筛选" style="min-height:44px;font-size:12.5px">'
   +cats.map(function(c){return '<option value="'+esc(c)+'">'+esc(c)+'</option>'}).join('')+'</select>'
   +'<button type="button" data-power-sort="level" style="min-height:44px">按职级排序</button>'
   +'<button type="button" data-power-sort="power" style="min-height:44px">按含权量排序</button>'
   +'<button type="button" data-power-all="1" style="min-height:44px">一键拉全岗（共 '+rows.length+' 岗）</button>'
   +'<span id="powerCount" class="sm dim">已列 '+rows.length+' / '+rows.length+' 岗</span></div>'
   +'<p style="font-size:12.5px;color:#8a827b;margin:0 0 8px">额定席位、在任人员和兼任身份分别展示。缺位不补造干部，常委身份不自动增授其他实职；按本岗职责核对，不按经济排名自动加席位。</p>';
  host.parentNode.insertBefore(bar,host);
  var sel=document.getElementById('powerCat');
  sel.onchange=function(){var v=sel.value,n=0;
   [].slice.call(document.querySelectorAll('.orgPowerRow')).forEach(function(r){
    var show=v==='全部'||r.dataset.cat===v;r.style.setProperty('display',show?'block':'none','important');if(show)n++});
   document.getElementById('powerCount').textContent='已列 '+n+' / '+rows.length+' 岗'};
 }
}
document.addEventListener('click',function(e){
 var s=e.target.closest&&e.target.closest('[data-power-sort]');
 if(s){var host=document.querySelector('.orgPowerRow').parentNode;
  var rows=[].slice.call(host.querySelectorAll('.orgPowerRow'));
  var key=s.getAttribute('data-power-sort')==='level'?'lvweight':'w';
  rows.sort(function(a,b){return (+b.dataset[key])-(+a.dataset[key])});
  rows.forEach(function(r){host.appendChild(r)});return}
 var a=e.target.closest&&e.target.closest('[data-power-all]');
 if(a){var sel=document.getElementById('powerCat');if(sel){sel.value='全部';sel.onchange()}
  if(typeof window.toast==='function')toast('已拉全岗：'+document.querySelectorAll('.orgPowerRow').length+' 岗')}
});
function decorateOrg(){
 var chip=document.querySelector('[data-orgtable]');
 if(chip&&chip.textContent.indexOf('含权量排序')>=0)chip.textContent='含权量表（按含权量排序）';
 var filter=document.getElementById('orgFilter');
 if(filter&&!document.getElementById('orgHint')){
  var hint=document.createElement('div');hint.id='orgHint';
  hint.style.cssText='font-size:12.5px;color:#8a827b;padding:6px 2px';
  hint.textContent='点人看人物卡 · 点机构展开全班人马';
  filter.parentNode.insertBefore(hint,filter.nextSibling);
 }
 document.querySelectorAll('.orgGroup').forEach(function(g){
  if(g.querySelector('.orgRule'))return;
  var hd=g.querySelector('.orgGroupHd');if(!hd)return;
  var sys=(hd.querySelector('.sys')||{}).textContent||hd.textContent;
  var rule=document.createElement('div');rule.className='orgRule';
  rule.style.cssText='font-size:12.5px;color:#8a827b;line-height:1.55;padding:6px 10px';
  rule.textContent=ruleFor(sys);
  hd.parentNode.insertBefore(rule,hd.nextSibling);
 });
 document.querySelectorAll('.orgDeptRight').forEach(function(el){
  var m=el.textContent.match(/内设(\d+)/);if(!m)return;
  var n=+m[1],tail=el.textContent.replace(/内设\d+/,'').trim();
  el.textContent=(n>0?'已列内设 '+n:'本表未列内设')+(tail?' '+tail:'');
 });
 document.querySelectorAll('.orgVacPlate').forEach(function(el){
  if(el.dataset.vacDone)return;el.dataset.vacDone='1';
  var note=document.createElement('span');
  note.style.cssText='display:block;font-size:11px;color:#8a827b';
  note.textContent=/主持工作/.test(el.textContent)
   ?'空缺岗位，不由他人自动代行。主持工作只处理日常事务。'
   :'空缺（腾出时间待核实）· 空缺岗位，不由他人自动代行。';
  el.appendChild(note);
 });
 decoratePower();
}
function scrub(root){
 if(!root)return;
 var walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:function(n){
  var p=n.parentNode;if(!p||/SCRIPT|STYLE|TEXTAREA/.test(p.tagName))return NodeFilter.FILTER_REJECT;
  return NodeFilter.FILTER_ACCEPT}});
 var nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 nodes.forEach(function(n){
  var t=n.nodeValue,o=t;
  t=t.replace(/未知地区\s*·\s*—/g,'任职信息待核对').replace(/未知地区/g,'任职信息待核对');
  t=t.replace(/(^|\s)待补(?=$|\s|，|。|·)/g,'$1任职信息待核对');
  t=t.replace(/\bNaN\b/g,'任职信息待核对').replace(/\bundefined\b/g,'任职信息待核对');
  t=t.replace(/(\d+\.\d{4,})/g,function(m){return f1(parseFloat(m))});
  t=t.replace(/\s·\s—(?=\s|$)/g,' · 任职信息待核对');
  if(/^\s*—\s*$/.test(t))t='任职信息待核对';
  t=t.replace(/\s·\s*$/,'');
  if(t!==o)n.nodeValue=t;
 });
}
function entryMonth(g){return (g.monthsWorked||0)+1}
function intelSnapshot(g){
 var p=g.player,lines=[];
 var cond=null;try{cond=window.__promo?__promo.conditions():null}catch(e){}
 var missing=cond?cond.items.filter(function(x){return !x[1]}):[];
 if(missing.length)lines.push('你卡在哪道门：'+missing.map(function(x){return x[0]+'（'+x[2]+'）'}).join('；'));
 else lines.push('你卡在哪道门：八项条件当前均已具备，仍须等职数空缺并走完整任免程序。');
 var tenure=p.tenureInLevel||0;
 lines.push('现岗任期：任现职 '+tenure+' 个月；累计履职 '+(g.monthsWorked||0)+' 个月。');
 var comps=[];
 if(g.vacancy){if(g.vacancy.competitors)comps=g.vacancy.competitors.slice();
  else if(g.vacancy.competitor)comps=[g.vacancy.competitor]}
 if(comps.length){
  comps.sort(function(a,b){return b.score-a.score});
  var top=comps[0],mine=p.examPts||0;
  lines.push('本期最强对手：'+top.name+'，考察分 '+f1(top.score)+'，'+(top.score>mine?'比你高 '+f1(top.score-mine)+' 分':top.score<mine?'比你低 '+f1(mine-top.score)+' 分':'与你同分')+'。');
  lines.push('排在你前面的共 '+comps.filter(function(c){return c.score>mine}).length+' 位（本期差额竞争者 '+comps.length+' 人，你的考察分 '+f1(mine)+'）。');
 }else{
  lines.push('本期最强对手：当前无下一职级空缺，未产生差额竞争者；你的考察分 '+f1(p.examPts||0)+'。');
  lines.push('排在你前面的共 0 位（无空缺时不启动提拔程序）。');
 }
 var toYearEnd=12-g.month;
 lines.push('下次年度考核还有 '+toYearEnd+' 个月（'+g.year+'年12月年度考核）。');
 var wind=(g.news||[]).some(function(n){return /调研组|考察组|巡视组/.test(n.t||'')});
 lines.push('近期调研组风声：'+(wind?'动态里已有调研/考察相关记录，按正式通知准备材料。':'暂无已送达的调研组通知，不作推测。'));
 var pending=(g.busy&&g.busy.pending)||0,tight='';
 try{var must=window.REL&&REL.mustPending?REL.mustPending(g):[];
  if(must.length)tight=must[0].title||must[0].t||must[0].name||''}catch(e){}
 if(!tight&&p.tasks){var open=p.tasks.filter(function(t){return t.done<t.need});
  if(open.length)tight=String(open[0].name||'').replace(/N/g,open[0].need)}
 lines.push('手上压着 '+pending+' 件活'+(tight?'，最紧的是「'+tight+'」':'，暂无标明期限的必办件')+'。');
 return lines;
}
function intelCard(g){
 var log=g.intelLog||[];
 var groups={};log.forEach(function(x){(groups[x.entryMonth]=groups[x.entryMonth]||[]).push(x)});
 var archive=Object.keys(groups).sort(function(a,b){return b-a}).map(function(k){
  return '<div style="font-size:12.5px;margin-top:6px"><b>入职第'+k+'个月</b>'
   +groups[k].map(function(x){return '<div class="sm dim" style="font-size:12.5px">'+esc(x.when)+' · '+x.lines.map(esc).join('<br>')+'</div>'}).join('')+'</div>'}).join('');
 var ap=g.player.ap||0;
 return '<div class="card" id="intelCard"><div class="ch"><span class="ic">听</span><h3>打听来的消息</h3>'
  +'<span class="tail">已留档 '+log.length+' / 10 次</span></div>'
  +'<p style="font-size:13.5px;margin:0 0 8px">花 1 点把牌面看清楚：五道门差在哪、最强对手、考察节奏、手上的件（行动点 -1，无作风风险）</p>'
  +(ap>=1?'<button type="button" data-intel="1" style="min-height:44px">打听一次（1 行动点）</button>'
        :'<button type="button" disabled style="min-height:44px">打听一次（需要 1 行动点，当前 0 点，去推进一月恢复）</button>')
  +'<div id="intelResult" style="font-size:13.5px;margin-top:8px"></div>'
  +archive
  +'<p class="sm dim" style="font-size:12.5px;margin:8px 0 0">打听是读局面、不是掷骰子 —— 同一个月里问几次都是同一份。</p></div>';
}
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('[data-intel]');if(!b||!window.G)return;
 var g=G,key=g.year+'-'+g.month;
 g.intelLog=g.intelLog||[];
 var hit=g.intelLog.filter(function(x){return x.key===key})[0];
 if(!hit){
  if((g.player.ap||0)<1){if(typeof window.toast==='function')toast('行动点不足：打听需要1点，当前0点，推进一月恢复');return}
  g.player.ap-=1;
  hit={key:key,entryMonth:entryMonth(g),when:g.year+'年'+g.month+'月',lines:intelSnapshot(g)};
  g.intelLog.unshift(hit);g.intelLog=g.intelLog.slice(0,10);
  save();
 }else if(typeof window.toast==='function')toast('本月已打听过，同一份结果，不重复扣行动点');
 rerender();
 setTimeout(function(){var r=document.getElementById('intelResult');
  if(r)r.innerHTML=hit.lines.map(esc).join('<br>')},80);
});
function yaqingItems(g){
 var out=[];
 (g.news||[]).forEach(function(n){
  var t=n.t||'';
  if(!/通报|查处|立案|处分|双开|任免公布|任命|免职|纪律审查/.test(t))return;
  var scope=/省部级|中央纪委|国家监委/.test(t)?'省部级通报'
   :((g.player.level||0)>=7?'本省':(g.player.level||0)>=5?'本市':'本县');
  out.push({scope:scope,text:t,date:n.date||''});
 });
 (g.jwRecords||[]).forEach(function(r){
  out.push({scope:'本单位',text:(r.name||'')+' '+(r.form||r.result||'纪律处分')+(r.doc?'（'+r.doc+'）':''),date:r.date||''});
 });
 return out.slice(0,8);
}
function yaqingCard(g){
 var items=yaqingItems(g);
 return '<div class="card" id="yaqingCard"><div class="ch"><span class="ic">情</span><h3>干部要情</h3>'
  +'</div><p class="sm dim" style="font-size:12.5px;margin:0 0 8px">省部级通报、身边干部查处与人事任免</p>'
  +(items.length?items.map(function(x){
     return '<div style="font-size:13.5px;border-bottom:1px dotted #e6dcc8;padding:6px 0"><span class="tag">'+esc(x.scope)+'</span> '
      +esc(x.text)+(x.date?' <span class="sm dim" style="font-size:11px">'+esc(x.date)+'</span>':'')+'</div>'}).join('')
   :'<p style="font-size:13.5px;margin:0">暂无已送达的干部要情。真实立案、查处结果与成批任免发生后，会按通报范围记录。</p>')
  +'</div>';
}
window.__INTEL={snapshot:intelSnapshot,card:intelCard,entryMonth:entryMonth};
window.__YAQING={items:yaqingItems,card:yaqingCard};
function decorate36(){
 if(!window.G||!G.player)return;
 var mid=document.getElementById('colMid');if(!mid)return;
 var btn=document.getElementById('btnNextWeekBar');
 if(btn&&window.__ELECTION&&__ELECTION.isYear(G.year)&&G.month>=9&&G.month<=12
   &&(G.player.level||0)>=1&&!__ELECTION.stageDone(G))btn.disabled=true;
 decorateOrg();
 var page=window.__PAGE||'';
 if(page==='task'){
  var yq=document.getElementById('yaqingCard');
  var yqHtml=yaqingCard(G);
  if(!yq){
   var yw=document.createElement('div');yw.innerHTML=yqHtml;
   var first=mid.querySelector('.card');
   if(first&&first.nextSibling)mid.insertBefore(yw.firstChild,first.nextSibling);
   else mid.insertBefore(yw.firstChild,mid.firstChild);
  }else if(yq.dataset.sig!==String(yqHtml.length)){
   var yw2=document.createElement('div');yw2.innerHTML=yqHtml;
   yw2.firstChild.dataset.sig=String(yqHtml.length);
   yq.parentNode.replaceChild(yw2.firstChild,yq);
  }
  if(!document.getElementById('intelCard')){
   var cards=[].slice.call(mid.querySelectorAll('.card'));
   var move=cards.filter(function(c){return /沟通与联系/.test(c.textContent)})[0];
   var iw=document.createElement('div');iw.innerHTML=intelCard(G);
   if(move&&move.nextSibling)mid.insertBefore(iw.firstChild,move.nextSibling);
   else if(move)mid.appendChild(iw.firstChild);
  }
 }
 scrub(mid);scrub(document.getElementById('colRight'));
}
function electionLock(){var btn=document.getElementById('btnNextWeekBar');
 if(btn&&window.G&&window.__ELECTION&&__ELECTION.isYear(G.year)&&G.month>=9&&G.month<=12
   &&(G.player.level||0)>=1&&!__ELECTION.stageDone(G)){if(!btn.disabled)btn.disabled=true;if(btn.textContent!=='下一阶段 →')btn.textContent='下一阶段 →'}}
if(window.__FIX3&&__FIX3.refreshWeekBar&&!__FIX3.__lockWrapped){
 var origRefresh=__FIX3.refreshWeekBar;
 __FIX3.refreshWeekBar=function(){var r=origRefresh.apply(this,arguments);try{electionLock()}catch(e){}return r};
 __FIX3.__lockWrapped=true;
}
if(window.__TEST_APPLY_LOCK__&&!window.__lockWrapped36){
 var origApply=window.__TEST_APPLY_LOCK__;
 window.__TEST_APPLY_LOCK__=function(){var r=origApply.apply(this,arguments);try{electionLock()}catch(e){}return r};
 window.__lockWrapped36=true;
}
var origRender36=window.renderGame;
if(origRender36){window.renderGame=function(){var r=origRender36.apply(this,arguments);try{decorate36()}catch(e){}return r}}
setInterval(function(){try{decorate36()}catch(e){}},250);
try{new MutationObserver(function(){try{electionLock()}catch(e){}}).observe(document.body,{childList:true,subtree:true})}catch(e){}
})();

;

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
setInterval(function(){try{decorate37()}catch(e){}},300);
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
setInterval(function(){try{decorate()}catch(e){}},800);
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
