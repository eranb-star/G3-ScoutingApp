const CACHE="g3-team-hub-shell-v3";
function usable(url,response){
  if(!response?.ok||response.status===206)return false;
  const type=(response.headers.get("Content-Type")||"").split(";")[0].trim().toLowerCase();
  if(/\.m?js$/i.test(url.pathname))return /^(text|application)\/(javascript|ecmascript)$/.test(type);
  if(url.pathname.endsWith(".css"))return type==="text/css";
  return type!=="text/html";
}
async function installShell(){
  const cache=await caches.open(CACHE);
  // Preserve a prepared offline entry until its replacement has all dependencies.
  if(!await cache.match("/index.html"))await cache.addAll(["/","/index.html","/g3-assistant.png"]);
  await self.skipWaiting();
}
async function asset(request,url){
  const cached=await caches.match(request).catch(()=>null);
  if(usable(url,cached))return cached;
  let response=await fetch(request,{cache:cached?"reload":"default"});
  if(!usable(url,response)&&response.ok)response=await fetch(request,{cache:"reload"});
  if(!usable(url,response))return response.ok?new Response("Asset unavailable",{status:503}):response;
  const copy=response.clone();
  try{const cache=await caches.open(CACHE);await cache.put(request,copy)}catch{/* Serve the verified response even when storage is full. */}
  return response;
}

self.addEventListener("install",event=>{
  event.waitUntil(installShell());
});

self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("g3-team-hub-shell-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});

self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  if(request.mode==="navigate"){
    // The prepared competition shell can predate this private, online-only route.
    // Its catch-all would replace the requested design with /home.
    if(/^\/robot-build\/our-robot\/?$/i.test(url.pathname)){
      event.respondWith(fetch(request,{cache:"no-store",signal:AbortSignal.timeout(20000)}).then(response=>{
        if(!response.ok)throw new Error("Robot unavailable");
        return response;
      }).catch(()=>new Response(`<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>הרובוט שלנו</title><main style="font:18px system-ui;margin:12vh auto;max-width:28em;padding:1em"><h1>הרובוט שלנו</h1><p>לא הצלחנו לטעון את התכנון. בדקו את החיבור ונסו שוב.</p><a href="" style="display:inline-block;padding:1em">טעינה מחדש · Retry</a></main></html>`,{status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})));
      return;
    }
    event.respondWith(fetch(request,{signal:AbortSignal.timeout(6000)}).then(response=>{if(!response.ok)throw new Error("Navigation unavailable");return response;}).catch(()=>caches.match("/index.html")));
    return;
  }
  if(url.pathname.startsWith("/assets/")){
    event.respondWith(asset(request,url));
    return;
  }
  if(url.pathname.endsWith(".png")){
    event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));return response;})));
  }
});
