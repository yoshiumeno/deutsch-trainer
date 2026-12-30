'use strict';
const VERSION='0.1.0', STORAGE='deutsch-trainer-session-v1';
const $=id=>document.getElementById(id);
let words=[], byId=new Map(), state, revealed=false;
function shuffle(list){
 const a=[...list]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a;
}
function newRound(ids=words.map(w=>w.id),kind='all'){
 state={version:1,kind,queue:shuffle(ids),index:0,correct:[],missed:[]}; revealed=false; save(); render();
}
function save(){
 try{localStorage.setItem(STORAGE,JSON.stringify(state));$('saved').textContent=' · 進捗保存済み';}
 catch{ $('saved').textContent=' · 進捗を保存できません';}
}
function restore(){
 try{
 const s=JSON.parse(localStorage.getItem(STORAGE));
 if(!s||s.version!==1||!['all','review'].includes(s.kind)||!Array.isArray(s.queue)||!Array.isArray(s.correct)||!Array.isArray(s.missed)||!Number.isInteger(s.index)||s.index<0||s.index>s.queue.length||!s.queue.length||new Set(s.queue).size!==s.queue.length||!s.queue.every(id=>byId.has(id)))return false;
 const completed=[...s.correct,...s.missed];
 if(completed.length!==s.index||new Set(completed).size!==completed.length||!completed.every(id=>s.queue.slice(0,s.index).includes(id)))return false;
 state=s;return true;
 }catch{return false;}
}
function render(){
 const done=state.index===state.queue.length;
 $('loading').hidden=true; $('study').hidden=done; $('finished').hidden=!done;
 if(done){
  $('summary-title').textContent=state.kind==='all'?'全'+state.queue.length+'語の練習が終了しました。':'復習 '+state.queue.length+'語が終了しました。';
  $('final-ok').textContent=state.correct.length; $('final-ng').textContent=state.missed.length;
  $('review').hidden=state.missed.length===0; return;
 }
 const w=byId.get(state.queue[state.index]);
 $('round').textContent=state.kind==='all'?'全'+state.queue.length+'語':'要復習 '+state.queue.length+'語';
 $('position').textContent=(state.index+1)+' / '+state.queue.length;
 $('bar').style.width=(state.index/state.queue.length*100)+'%';
 const track=document.querySelector('.track');track.setAttribute('aria-valuemax',state.queue.length);track.setAttribute('aria-valuenow',state.index);
 $('ok').textContent=state.correct.length; $('ng').textContent=state.missed.length;
 $('word').textContent=w.de; $('meaning').textContent=w.ja; $('note').textContent=w.note||'';$('note').hidden=!w.note;
 $('answer').hidden=!revealed; $('hint').hidden=revealed;$('reveal').hidden=revealed;$('choices').hidden=!revealed;
}
function grade(known){
 if(!revealed||state.index>=state.queue.length)return;
 (known?state.correct:state.missed).push(state.queue[state.index]);state.index++;revealed=false;save();render();
}
$('reveal').onclick=()=>{if(!state)return;revealed=true;render();};
$('know').onclick=()=>grade(true);$('miss').onclick=()=>grade(false);
$('review').onclick=()=>{if(state.missed.length)newRound(state.missed,'review');};
$('again').onclick=()=>newRound();
$('restart').onclick=()=>{if(confirm('今回の練習結果を消して全50語をやり直しますか？'))newRound();};
async function init(){
 try{
 const res=await fetch('./vocabulary.json?v='+VERSION);
 if(!res.ok)throw Error('教材の取得に失敗しました。');
 words=await res.json();if(!Array.isArray(words)||!words.length||words.some(w=>!w.id||!w.de||!w.ja))throw Error('教材の形式が正しくありません。');
 byId=new Map(words.map(w=>[w.id,w]));if(byId.size!==words.length)throw Error('教材IDが重複しています。');
 if(restore()){save();render();}else newRound();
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
  channel.port1.onmessage=e=>{clearTimeout(timeout);if(e.data?.version===VERSION)$('offline').textContent='オフライン準備完了';};
  c.postMessage({type:'version'},[channel.port2]);
  timeout=setTimeout(()=>{$('offline').textContent='更新待ち：一度閉じて再起動';},1800);
 }
 navigator.serviceWorker.addEventListener('controllerchange',check);
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{check();reg.update().catch(()=>{});}).catch(()=>{$('offline').textContent='オフライン準備に失敗';});
}
init();updateOffline();
