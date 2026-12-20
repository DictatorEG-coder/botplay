(() => {
  "use strict";
  const MANIFEST_URL="./assets/manifest.json", PREFIX="mw-assets-", active=new Map();
  let manifestTask=null;
  const emit=detail=>window.dispatchEvent(new CustomEvent("mw:asset-progress",{detail}));
  const safeId=value=>typeof value==="string"&&/^[a-z0-9][a-z0-9._-]{0,95}$/i.test(value);
  const digest=async(buffer,expected)=>{
    if(!expected)return true;
    if(!crypto.subtle)throw new Error("SHA-256 verification is unavailable");
    const bytes=await crypto.subtle.digest("SHA-256",buffer);
    const hex=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
    return hex===String(expected).replace(/^sha256-/i,"").toLowerCase();
  };
  async function manifest(){
    if(manifestTask)return manifestTask;
    manifestTask=fetch(MANIFEST_URL,{cache:"no-cache"}).then(async response=>{
      if(!response.ok)throw new Error("Asset manifest unavailable: "+response.status);
      const data=await response.json();
      if(!data||!Array.isArray(data.bundles)||!data.version||data.bundles.length>40)throw new Error("Invalid asset manifest");
      const bundleIds=new Set();let total=0;
      for(const bundle of data.bundles){
        if(!safeId(bundle.id)||bundleIds.has(bundle.id)||!Array.isArray(bundle.assets)||bundle.assets.length>250)throw new Error("Invalid asset bundle");
        bundleIds.add(bundle.id);const ids=new Set();
        for(const asset of bundle.assets){
          if(!safeId(asset.id)||ids.has(asset.id)||typeof asset.url!=="string")throw new Error("Invalid asset entry");
          ids.add(asset.id);
          const url=new URL(asset.url,new URL(MANIFEST_URL,location.href));
          if(url.protocol!=="https:"&&url.origin!==location.origin)throw new Error("External assets must use HTTPS");
          if(url.username||url.password)throw new Error("Asset URL credentials are not allowed");
          const size=Number(asset.bytes)||0;
          if(size<0||size>64*1024*1024)throw new Error("Asset exceeds 64 MB");
          total+=size;if(total>150*1024*1024)throw new Error("Manifest exceeds 150 MB");
          asset.resolvedUrl=url.href;
        }
      }
      return data;
    }).catch(error=>{manifestTask=null;throw error;});
    return manifestTask;
  }
  const cacheName=version=>PREFIX+version;
  async function getCached(asset,cache){
    if(!cache)return null;
    try{
      const response=await cache.match(asset.resolvedUrl);
      if(!response)return null;
      if(asset.sha256&&!await digest(await response.clone().arrayBuffer(),asset.sha256)){
        await cache.delete(asset.resolvedUrl);return null;
      }
      return response;
    }catch(error){console.warn("Asset cache read skipped:",error);return null;}
  }
  async function fetchOne(asset,cache,bundle,index,count){
    const cached=await getCached(asset,cache);
    if(cached){emit({bundle,asset:asset.id,cached:true,loaded:asset.bytes||0,total:asset.bytes||0,index,count});return cached;}
    let lastError;const attempts=Math.max(1,Math.min(4,Number(asset.retries??2)+1));
    for(let attempt=0;attempt<attempts;attempt++){
      try{
        const response=await fetch(asset.resolvedUrl,{mode:"cors",credentials:"omit",cache:"no-cache"});
        if(!response.ok)throw new Error("Asset request failed: "+response.status);
        const declared=Number(response.headers.get("content-length"))||0;
        if(declared>64*1024*1024)throw new Error("Asset exceeds 64 MB");
        const raw=await response.arrayBuffer();
        if(raw.byteLength>64*1024*1024)throw new Error("Asset exceeds 64 MB");
        if(!await digest(raw,asset.sha256))throw new Error("Asset integrity check failed: "+asset.id);
        const stored=new Response(raw,{status:200,headers:{"content-type":asset.mime||response.headers.get("content-type")||"application/octet-stream","cache-control":"public,max-age=31536000,immutable","x-mw-version":(await manifest()).version}});
        if(cache){try{await cache.put(asset.resolvedUrl,stored.clone());}catch(error){console.warn("Asset cache write skipped:",error);}}
        emit({bundle,asset:asset.id,loaded:raw.byteLength,total:raw.byteLength,complete:true,index,count});
        return stored;
      }catch(error){lastError=error;if(attempt+1<attempts)await new Promise(resolve=>setTimeout(resolve,300*(attempt+1)));}
    }
    throw lastError||new Error("Asset download failed");
  }
  async function loadBundle(id){
    if(active.has(id))return active.get(id);
    const task=(async()=>{
      const data=await manifest(),bundle=data.bundles.find(item=>item.id===id);
      if(!bundle)throw new Error("Unknown asset bundle: "+id);
      let cache=null;
      if("caches"in window){try{cache=await caches.open(cacheName(data.version));}catch(error){console.warn("Persistent asset cache unavailable:",error);}}
      const assets=bundle.assets.filter(asset=>!asset.optional||asset.enabled===true),result=new Map();
      emit({bundle:id,phase:"start",count:assets.length,total:assets.reduce((sum,a)=>sum+(Number(a.bytes)||0),0)});
      let cursor=0;
      const worker=async()=>{while(cursor<assets.length){
        const index=cursor++,asset=assets[index];
        try{result.set(asset.id,await fetchOne(asset,cache,id,index+1,assets.length));}
        catch(error){if(!asset.optional)throw error;emit({bundle:id,asset:asset.id,optionalFailure:true,error:error.message});}
      }};
      try{
        await Promise.all(Array.from({length:Math.min(Number(data.cache?.maxConcurrentDownloads)||2,Math.max(1,assets.length))},worker));
        emit({bundle:id,phase:"complete",count:assets.length});
        return{id,version:data.version,assets:result};
      }catch(error){emit({bundle:id,phase:"error",error:error.message});throw error;}
    })();
    active.set(id,task);try{return await task;}finally{active.delete(id);}
  }
  async function assetUrl(bundleId,assetId){
    const loaded=await loadBundle(bundleId),response=loaded.assets.get(assetId);
    if(!response)throw new Error("Asset unavailable: "+assetId);
    return URL.createObjectURL(await response.blob());
  }
  async function clearOldVersions(){
    if(!("caches"in window))return;
    try{const data=await manifest(),keep=cacheName(data.version),keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==keep).map(k=>caches.delete(k)));}
    catch(error){console.warn("Old asset cache cleanup skipped:",error);}
  }
  window.MWAssets=Object.freeze({manifest,loadBundle,assetUrl,clearOldVersions});
  manifest().then(clearOldVersions).catch(error=>console.warn("Asset manifest:",error));
})();