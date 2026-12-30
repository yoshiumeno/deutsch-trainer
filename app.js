const el = id => document.getElementById(id);
const key = 'hello-pwa-counter-v1';
let count = 0;
try {count = Number(localStorage.getItem(key) || 0); localStorage.setItem(key, String(count)); el('storage').textContent='利用可能';}
catch(e){el('storage').textContent='利用不可';}
function render(){el('count').textContent=String(count);}
function save(){try{localStorage.setItem(key,String(count));el('storage').textContent='保存済み';}catch(e){el('storage').textContent='保存できません';}render();}
el('plus').addEventListener('click',()=>{count++;save();});
el('reset').addEventListener('click',()=>{count=0;save();});
render();
el('mode').textContent=(matchMedia('(display-mode: standalone)').matches || navigator.standalone===true)?'ホーム画面からアプリとして起動':'ブラウザ';
function network(){el('network').textContent=navigator.onLine?'オンライン':'オフライン';}
addEventListener('online',network);addEventListener('offline',network);network();
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').then(()=>{el('offline').textContent='登録済み・準備中';return navigator.serviceWorker.ready;}).then(()=>{el('offline').textContent='準備完了';}).catch(e=>{el('offline').textContent='登録失敗: '+e.message;});
}else{el('offline').textContent='この環境はService Worker非対応';}
