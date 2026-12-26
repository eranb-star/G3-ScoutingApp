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
