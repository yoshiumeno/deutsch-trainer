'use strict';
const VERSION='0.5.0';
const PREFIX='deutsch-trainer:'+self.registration.scope+':';
const CACHE=PREFIX+VERSION;
const urls=['./','./index.html','./app.js?v='+VERSION,'./vocabulary.json?v='+VERSION,'./manifest.webmanifest?v='+VERSION,'./icon-192.png?v='+VERSION,'./icon-512.png?v='+VERSION].map(x=>new URL(x,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 await c.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('message',e=>{if(e.data?.type==='version')e.ports[0]?.postMessage({version:VERSION});});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 if(e.request.mode==='navigate'){
  e.respondWith((async()=>{
   try{const r=await fetch(e.request);if(r.ok)return r;}catch{}
   const c=await caches.open(CACHE);return await c.match(urls[1])||Response.error();
  })());return;
 }
 if(urls.includes(e.request.url))e.respondWith((async()=>{
  const c=await caches.open(CACHE);return await c.match(e.request)||fetch(e.request);
 })());
});
