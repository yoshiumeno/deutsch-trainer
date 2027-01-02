'use strict';
const VERSION='0.4.0', STORAGE='deutsch-trainer-state-v2', OLD='deutsch-trainer-session-v1';
const $=id=>document.getElementById(id);
const GRADES=['know','partial','miss'], MODES=['all','new','miss','partial','weak','know'];
let sets=[], bySet=new Map(), byId=new Map(), db, screen='menu', revealed=false;
function shuffle(list){
 const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;
}
function fresh(){
 return {version:2,settings:{setId:sets[0].id,mode:'all',count:10},records:Object.create(null),session:null};
}
function read(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
function save(){
 try{localStorage.setItem(STORAGE,JSON.stringify(db));$('saved').textContent=' · 進捗保存済み';}
 catch{$('saved').textContent=' · 進捗を保存できません';}
}
function gradeRecord(id,grade,at=Date.now()){
 const old=db.records[id]||{counts:{know:0,partial:0,miss:0}};
 db.records[id]={last:grade,at,counts:{...old.counts,[grade]:(old.counts[grade]||0)+1}};
}
function validRecord(r){return r&&GRADES.includes(r.last)&&Number.isFinite(r.at)&&r.counts&&GRADES.every(g=>Number.isInteger(r.counts[g])&&r.counts[g]>=0);}
function validSession(s){
 if(!s||!bySet.has(s.setId)||!['all','new','miss','partial','weak','know','retry'].includes(s.mode)||!Array.isArray(s.queue)||!s.queue.length||!Array.isArray(s.results)||s.results.length>s.queue.length)return false;
 const ids=new Set(bySet.get(s.setId).words.map(w=>w.id));
 return new Set(s.queue).size===s.queue.length&&s.queue.every(id=>ids.has(id))&&s.results.every((r,i)=>r&&r.id===s.queue[i]&&GRADES.includes(r.grade));
}
function restore(){
 const stored=read(STORAGE);db=fresh();
 if(stored?.version===2){
  if(stored.settings&&bySet.has(stored.settings.setId)&&MODES.includes(stored.settings.mode)&&Number.isInteger(stored.settings.count)&&stored.settings.count>0)db.settings=stored.settings;
  // Keep valid records for all IDs, including temporarily removed words.
  for(const [id,r] of Object.entries(stored.records||{}))if(validRecord(r))db.records[id]=r;
  if(validSession(stored.session))db.session=stored.session;
 }else{
  // v0.1 saved only its current round. Import the known answers of that round.
  const old=read(OLD);
  if(old?.version===1){
   for(const [list,g] of [[old.correct,'know'],[old.missed,'miss']])
    if(Array.isArray(list))for(const id of new Set(list))if(byId.has(id)&&!db.records[id])gradeRecord(id,g,0);
  }
 }
}
function status(id){return db.records[id]?.last||'new';}
function candidates(setId,mode){
 const set=bySet.get(setId); if(!set)return [];
 const ids=set.words.map(w=>w.id);
 if(mode==='all'){
  // Cover unseen words before repeating, and then prioritize least recently answered.
  const unseen=shuffle(ids.filter(id=>status(id)==='new'));
  const seen=shuffle(ids.filter(id=>status(id)!=='new')).sort((a,b)=>db.records[a].at-db.records[b].at);
  return [...unseen,...seen];
 }
 if(mode==='weak')return shuffle(ids.filter(id=>['miss','partial'].includes(status(id)))).sort((a,b)=>db.records[a].at-db.records[b].at);
 return shuffle(ids.filter(id=>status(id)===mode)).sort((a,b)=>(db.records[a]?.at||0)-(db.records[b]?.at||0));
}
function targetCount(mode,setId){
 return bySet.get(setId).words.filter(w=>mode==='all'||(mode==='weak'?['miss','partial'].includes(status(w.id)):status(w.id)===mode)).length;
}
function readCount(){const s=$('count').value.trim();return /^\d+$/.test(s)&&Number(s)>0&&Number.isSafeInteger(Number(s))?Number(s):null;}
function setMenuCounts(){
 const {setId,mode}=db.settings,set=bySet.get(setId);
 for(const g of ['new',...GRADES])$('set-'+g).textContent=set.words.filter(w=>status(w.id)===g).length;
 const eligible=targetCount(mode,setId),requested=readCount();
 $('count').max=String(Math.max(1,eligible));$('count-hint').textContent=eligible===0?'該当する単語はありません。':requested===null?'1以上の整数を入力してください。':eligible+'語が対象・今回は'+Math.min(requested,eligible)+'問';
 $('start').disabled=!eligible||requested===null;
 for(const [id,num] of [['preset-10',10],['preset-20',20],['preset-all',eligible]]){$(id).setAttribute('aria-pressed',String(requested===num&&eligible>0));}
 $('preset-all').disabled=eligible===0;
}
function showMenu(){
 screen='menu';revealed=false;
 $('menu').hidden=false;$('word-list').hidden=true;$('study').hidden=true;$('finished').hidden=true;$('loading').hidden=true;
 $('set-select').value=db.settings.setId;$('mode-select').value=db.settings.mode;$('count').value=String(db.settings.count);
 const s=db.session, pending=s&&s.results.length<s.queue.length;
 $('resume-box').hidden=!pending;
 if(pending)$('resume-info').textContent=bySet.get(s.setId).title+' · '+s.results.length+' / '+s.queue.length+'問 完了';
 setMenuCounts();
}
function startRound(setId,mode,count,explicit=null){
 const ids=explicit||candidates(setId,mode), queue=ids.slice(0,count);
 if(!queue.length){showMenu();return;}
 db.session={setId,mode,queue:shuffle(queue),results:[],requested:count};screen='study';revealed=false;save();render();
}
function beginFromMenu(){
 const n=readCount();if(n===null||!targetCount(db.settings.mode,db.settings.setId))return;
 if(db.session&&db.session.results.length<db.session.queue.length&&!confirm('途中の練習を終了して、新しい練習を開始しますか？ 回答済みの評価は保存されます。'))return;
 db.settings.count=n;startRound(db.settings.setId,db.settings.mode,n);
}
function getCounts(s){return Object.fromEntries(GRADES.map(g=>[g,s.results.filter(r=>r.grade===g).length]));}
function render(){
 if(screen==='menu'){showMenu();return;}
 const s=db.session;if(!s){showMenu();return;}
 const done=s.results.length===s.queue.length,c=getCounts(s);
 $('menu').hidden=true;$('word-list').hidden=true;$('loading').hidden=true;$('study').hidden=done;$('finished').hidden=!done;
 if(done){
  screen='finished';$('summary-title').textContent=bySet.get(s.setId).title+' · '+s.queue.length+'問';
  $('final-ok').textContent=c.know;$('final-part').textContent=c.partial;$('final-ng').textContent=c.miss;
  $('review').hidden=c.partial+c.miss===0;
  $('again').hidden=s.mode==='retry'||targetCount(s.mode,s.setId)===0;return;
 }
 screen='study';const w=byId.get(s.queue[s.results.length]);
 $('round').textContent=bySet.get(s.setId).title;$('position').textContent=(s.results.length+1)+' / '+s.queue.length;
 $('bar').style.width=(s.results.length/s.queue.length*100)+'%';
 const track=document.querySelector('.track');track.setAttribute('aria-valuemax',s.queue.length);track.setAttribute('aria-valuenow',s.results.length);
 $('ok').textContent=c.know;$('part').textContent=c.partial;$('ng').textContent=c.miss;
 $('word').textContent=w.de;$('meaning').textContent=w.ja;$('note').textContent=w.note||'';$('note').hidden=!w.note;
 $('example').textContent=w.example;$('example-ja').textContent=w.exampleJa;
 $('answer').hidden=!revealed;$('hint').hidden=revealed;$('reveal').hidden=revealed;$('choices').hidden=!revealed;
}
function grade(g){
 const s=db.session;if(screen!=='study'||!revealed||!GRADES.includes(g)||!s||s.results.length>=s.queue.length)return;
 const id=s.queue[s.results.length];gradeRecord(id,g);s.results.push({id,grade:g});revealed=false;save();render();
}

const STATUS_TEXT={new:'未学習',know:'覚えた',partial:'うろ覚え',miss:'覚えていない'};
function matchesListFilter(id,filter){
 const g=status(id);return filter==='all'||(filter==='weak'?['partial','miss'].includes(g):g===filter);
}
function changeListStatus(id,g){
 if(!byId.has(id)||!GRADES.includes(g)||status(id)===g)return false;
 const old=db.records[id];
 // An explicit classification is not a quiz answer. Keep counts and last answer date.
 db.records[id]=old?{...old,last:g}:{last:g,at:0,counts:{know:0,partial:0,miss:0}};
 save();return true;
}
function renderList(){
 const set=bySet.get($('list-set').value);if(!set)return;
 const filter=$('list-filter').value;
 const shown=set.words.filter(w=>matchesListFilter(w.id,filter));
 const body=$('list-body');body.replaceChildren();
 for(const w of shown){
  const row=document.createElement('tr'),de=document.createElement('td'),ja=document.createElement('td'),st=document.createElement('td'),tag=document.createElement('select'),g=status(w.id);
  de.className='list-de';de.lang='de';de.textContent=w.de;
  ja.className='list-ja';ja.textContent=w.ja;
  st.className='list-status';tag.className='learning-label '+g;tag.setAttribute('aria-label',w.de+' の習得状況');
  if(g==='new'){
   const initial=document.createElement('option');initial.value='new';initial.textContent=STATUS_TEXT.new;initial.disabled=true;tag.append(initial);
  }
  for(const value of GRADES){const opt=document.createElement('option');opt.value=value;opt.textContent=STATUS_TEXT[value];tag.append(opt);}
  tag.value=g;
  tag.onchange=()=>{
   if(!changeListStatus(w.id,tag.value))return;
   if(!matchesListFilter(w.id,$('list-filter').value)){renderList();return;}
   // Keep the control and scroll position when the word still matches the filter.
   tag.className='learning-label '+status(w.id);
   if(g==='new'&&tag.options?.[0]?.value==='new')tag.remove(0);
  };
  st.append(tag);
  row.append(de,ja,st);body.append(row);
 }
 $('list-count').textContent=shown.length+' / '+set.words.length+'語';
 $('list-table').hidden=!shown.length;$('list-empty').hidden=!!shown.length;
}
function showList(){
 screen='list';revealed=false;$('menu').hidden=true;$('study').hidden=true;$('finished').hidden=true;$('word-list').hidden=false;
 $('list-set').value=db.settings.setId;$('list-filter').value='all';renderList();window.scrollTo(0,0);
}
function leaveList(){showMenu();window.scrollTo(0,0);}
$('open-list').onclick=showList;$('list-back').onclick=leaveList;$('list-bottom-back').onclick=leaveList;
$('list-filter').onchange=renderList;$('list-set').onchange=renderList;

$('set-select').onchange=()=>{db.settings.setId=$('set-select').value;save();setMenuCounts();};
$('mode-select').onchange=()=>{db.settings.mode=$('mode-select').value;save();setMenuCounts();};
$('count').oninput=()=>{const n=readCount();if(n!==null){db.settings.count=n;save();}setMenuCounts();};
function preset(n){if(n<1)return;$('count').value=String(n);$('count').oninput();}
$('preset-10').onclick=()=>preset(10);$('preset-20').onclick=()=>preset(20);
$('preset-all').onclick=()=>preset(targetCount(db.settings.mode,db.settings.setId));
$('start').onclick=beginFromMenu;
$('resume').onclick=()=>{screen='study';revealed=false;render();};
$('back').onclick=showMenu;$('finish-menu').onclick=showMenu;
$('reveal').onclick=()=>{if(screen==='study'){revealed=true;render();}};
$('know').onclick=()=>grade('know');$('partial').onclick=()=>grade('partial');$('miss').onclick=()=>grade('miss');
$('review').onclick=()=>{const s=db.session,ids=s.results.filter(r=>r.grade!=='know').map(r=>r.id);if(ids.length)startRound(s.setId,'retry',ids.length,ids);};
$('again').onclick=()=>{
 const s=db.session,mode=s.mode==='retry'?db.settings.mode:s.mode;
 const count=s.mode==='retry'?db.settings.count:s.requested;
 if(targetCount(mode,s.setId))startRound(s.setId,mode,count);else showMenu();
};
async function init(){
 try{
  const res=await fetch('./vocabulary.json?v='+VERSION);if(!res.ok)throw Error('教材の取得に失敗しました。');
  const data=await res.json();sets=data.sets;
  if(data.schemaVersion!==2||!Array.isArray(sets)||!sets.length)throw Error('教材の形式が正しくありません。');
  for(const set of sets){
   if(typeof set.id!=='string'||!set.id||bySet.has(set.id)||typeof set.title!=='string'||!Array.isArray(set.words)||!set.words.length)throw Error('セットの形式が正しくありません。');
   bySet.set(set.id,set);
   for(const w of set.words){
    if(typeof w.id!=='string'||!w.id||byId.has(w.id)||!w.de||!w.ja||!w.example||!w.exampleJa)throw Error('単語の形式またはIDが正しくありません。');
    byId.set(w.id,w);
   }
   const option=document.createElement('option');option.value=set.id;option.textContent=set.title+'（'+set.words.length+'語）';$('set-select').append(option);const listOption=document.createElement('option');listOption.value=set.id;listOption.textContent=option.textContent;$('list-set').append(listOption);
  }
  restore();save();showMenu();
 }catch(e){$('loading').textContent=e.message+' オンラインで再読み込みしてください。';$('loading').classList.add('error');}
}
function updateOffline(){
 if(!('serviceWorker' in navigator)){$('offline').textContent='オフライン非対応';return;}
 let timeout;
 function check(){
  clearTimeout(timeout);
  const c=navigator.serviceWorker.controller;
  if(!c){$('offline').textContent='オフライン準備中';return;}
  const channel=new MessageChannel();
  channel.port1.onmessage=e=>{clearTimeout(timeout);$('offline').textContent=e.data?.version===VERSION?'オフライン準備完了':'更新待ち：一度閉じて再起動';};
  c.postMessage({type:'version'},[channel.port2]);
  timeout=setTimeout(()=>{$('offline').textContent='更新待ち：一度閉じて再起動';},1800);
 }
 navigator.serviceWorker.addEventListener('controllerchange',check);
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{check();reg.update().catch(()=>{});}).catch(()=>{$('offline').textContent='オフライン準備に失敗';});
}
init();updateOffline();
