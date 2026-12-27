const C='bb-12.1-20261227-7efb1b',A='bb-art',F=["./", "index.html", "app.css?v=12.1-20261227-7efb1b", "app.js?v=12.1-20261227-7efb1b", "manifest.webmanifest"],G=["icon-192.png", "font-gowun.woff2", "font-jua.woff2", "duck-base-face.webp", "duck-sorry-face.webp", "duck-wow-face.webp", "duck-think-face.webp", "duck-sleepy-face.webp", "duck-joy-face.webp"];
const isArt=u=>/\.(webp|png|woff2)$/.test(u.pathname);
self.addEventListener('install',e=>{e.waitUntil(Promise.all([caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))),caches.open(A).then(c=>Promise.all(G.map(async u=>{const r=await fetch(new Request(u,{cache:'no-cache'}));if(!r.ok)throw Error(u);return c.put(u,r)})))]).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^bb-\d/.test(x)&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
const saved=r=>caches.match(r).then(m=>m||caches.match(r,{ignoreSearch:true})).then(m=>m||(r.mode==='navigate'?caches.match('index.html'):undefined));
/* 다른 앱의 「공유」로 받은 것을 잠시 보관하고 앱을 엶 */
async function share(r){try{const d=await r.formData(),fs=d.getAll('files').filter(f=>f&&f.size).slice(0,10);await caches.delete('bb-share');const c=await caches.open('bb-share');
for(let i=0;i<fs.length;i++)await c.put('f'+i,new Response(fs[i]));await c.put('meta',new Response(JSON.stringify({title:d.get('title')||'',text:d.get('text')||'',url:d.get('url')||'',files:fs.map(f=>({name:f.name||'사진.jpg',type:f.type,at:f.lastModified||0}))})));}catch(e){}
return Response.redirect('./?share=1',303);}
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(u.origin!==location.origin)return;if(r.method==='POST'&&/\/share$/.test(u.pathname)){e.respondWith(share(r));return;}if(r.method!=='GET')return;
const put=(n,p)=>{const cp=p.clone();e.waitUntil(caches.open(n).then(c=>c.put(r,cp)));return p;};
if(isArt(u)){e.respondWith(caches.match(r).then(m=>{const n=fetch(r).then(p=>p.ok?put(A,p):p);if(m){e.waitUntil(n.catch(()=>{}));return m;}return n;}).catch(async()=>(await saved(r))||Response.error()));return;}
e.respondWith(fetch(r).then(async p=>p.ok?put(C,p):(await saved(r))||p).catch(async()=>(await saved(r))||Response.error()));});
