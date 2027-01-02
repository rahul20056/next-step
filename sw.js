/* Offline support: network first, saved copy when offline. Only touches this app's cache. */
const CACHE="nextstep-v2",FILES=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("nextstep-")&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET"||new URL(r.url).origin!==self.location.origin)return;
  e.respondWith(fetch(r.url,{cache:"no-cache"}).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy))}return res}).catch(()=>caches.match(r).then(m=>m||caches.match("index.html"))))});
/* finishes an upload the app could not, even when it is closed. The data in the box is already encrypted. */
const box=(mode,fn)=>new Promise((ok,no)=>{const o=indexedDB.open("nextstep-out",1);o.onupgradeneeded=()=>o.result.createObjectStore("box");o.onerror=()=>no(o.error);
  o.onsuccess=()=>{const db=o.result,tx=db.transaction("box",mode),r=fn(tx.objectStore("box"));tx.oncomplete=()=>{db.close();ok(r.result)};tx.onerror=()=>{db.close();no(tx.error)}}});
async function sendBox(){
  await new Promise(r=>setTimeout(r,8000));  /* the open app usually gets there first */
  const job=await box("readonly",s=>s.get("job"));if(!job||!job.url.startsWith("https://api.github.com/repos/"))return;
  const w=await fetch(job.url,{method:"PUT",body:job.body,headers:{Authorization:"Bearer "+job.token,Accept:"application/vnd.github+json"}});
  if(w.status>=500)throw new Error("GitHub busy, try later");
  await box("readwrite",s=>s.delete("job"));  /* refused = another device wrote first; the app merges next time it opens */
}
self.addEventListener("sync",e=>{if(e.tag==="nextstep")e.waitUntil(sendBox())});
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{const c=l.find(x=>x.url.startsWith(self.registration.scope));return c?c.focus():self.clients.openWindow("./")}))});
