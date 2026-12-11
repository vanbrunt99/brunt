// Van Brunt's — service worker: la app funciona sin internet y se actualiza sola al abrirla con conexión.
const CACHE='vanbrunts-v4.0';
const CORE=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{ self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).catch(()=>{})); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k!=='bf-share').map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  const req=e.request, url=new URL(req.url);
  // Recibir un PDF compartido desde otra app (Android: Compartir → Van Brunt's)
  if(req.method==='POST'&&url.pathname.endsWith('/compartir')){
    e.respondWith((async()=>{ try{ const fd=await req.formData(); const f=fd.get('file')||fd.getAll('file')[0];
      if(f&&f.size){ const c=await caches.open('bf-share'); await c.put(new URL('shared-file',self.registration.scope).href,new Response(f,{headers:{'Content-Type':f.type||'application/pdf','X-Name':encodeURIComponent(f.name||'rutina.pdf')}})); } }catch(err){}
      return Response.redirect(new URL('./?compartido=1',self.registration.scope).href,303); })()); return; }
  if(req.method!=='GET') return;
  // Páginas: primero internet (para recibir actualizaciones), si no hay, la copia guardada
  // Con señal débil (gimnasio): si internet tarda más de 3.5 s se abre la copia guardada y la nueva queda lista para la próxima vez
  const ok=r=>r&&!r.redirected&&(r.ok&&r.type==='basic'||r.type==='cors'&&r.ok||r.type==='opaque');
  if(req.mode==='navigate'){ const net=fetch(req);
    e.waitUntil(net.then(r=>{ if(ok(r)){ const cp=r.clone(); return caches.open(CACHE).then(c=>c.put('./index.html',cp)); } }).catch(()=>{}));
    const cached=()=>caches.match('./index.html').then(r=>r||caches.match('./'));
    e.respondWith(Promise.race([net.catch(()=>null), new Promise(res=>setTimeout(()=>res(null),3500))]).then(r=>r||cached().then(c=>c||net))); return; }
  // Librerías (lector de PDF, QR) y fuentes: se guardan para usarlas sin internet
  if(/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/.test(url.hostname)||url.origin===location.origin){ const net=fetch(req);
    e.waitUntil(net.then(r=>{ if(ok(r)){ const cp=r.clone(); return caches.open(CACHE).then(c=>c.put(req,cp)); } }).catch(()=>{}));
    e.respondWith(caches.match(req).then(hit=>hit||net)); }
});
