/* Keeps the planner in this browser (IndexedDB). It answers the same calls as the storage the planner uses inside Claude. */
(()=>{const docs=new Map,urls=new Map,subs=new Set,bc=self.BroadcastChannel?new BroadcastChannel('xp-planner'):null;let base;
const done=q=>new Promise((ok,no)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
const write=(store,f)=>new Promise((ok,no)=>{const t=base.transaction(store,'readwrite');f(t.objectStore(store));t.oncomplete=ok;t.onerror=t.onabort=()=>no(Object.assign(new Error('storage'),{code:t.error?.name==='QuotaExceededError'?'quota_exceeded':'storage'}))});
const read=async store=>{const t=base.transaction(store).objectStore(store),[k,v]=await Promise.all([done(t.getAllKeys()),done(t.getAll())]);return k.map((x,i)=>[x,v[i]])};
async function load(){const D=await read('docs'),P=await read('pics');docs.clear();for(const[k,v]of D)docs.set(k,v);for(const[k,v]of P)if(!urls.has(k))urls.set(k,URL.createObjectURL(v))}
const ready=(async()=>{const q=indexedDB.open('xp-planner',1);q.onupgradeneeded=()=>{q.result.createObjectStore('docs');q.result.createObjectStore('pics')};base=await done(q);await load()})();ready.catch(()=>{});
const snap=p=>({id:p.split('/').pop(),exists:docs.has(p),data:()=>docs.has(p)?structuredClone(docs.get(p)):undefined,metadata:{fromCache:false}});
const list=c=>({docs:[...docs.keys()].filter(k=>k.startsWith(c+'/')&&!k.slice(c.length+1).includes('/')).map(snap),metadata:{fromCache:false}});
const fire=p=>{for(const s of[...subs])if(!p||p===s.path||p.startsWith(s.path+'/'))s.f()};
const on=(path,f)=>{const s={path,f};subs.add(s);setTimeout(f,0);return()=>subs.delete(s)};
const tell=p=>{fire(p);bc?.postMessage(0)};
if(bc)bc.onmessage=()=>ready.then(load).then(()=>fire()).catch(()=>{});
const db={doc:p=>({get:async()=>snap(p),set:async v=>{v=structuredClone(v);await write('docs',s=>s.put(v,p));docs.set(p,v);tell(p)},delete:async()=>{await write('docs',s=>s.delete(p));docs.delete(p);tell(p)},onSnapshot:f=>on(p,()=>f(snap(p)))}),collection:c=>({get:async()=>list(c),onSnapshot:f=>on(c,()=>f(list(c)))})};
const assets={upload:async b=>{const id=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');await write('pics',s=>s.put(b,id));urls.set(id,URL.createObjectURL(b));bc?.postMessage(0);return{id}},delete:async id=>{await write('pics',s=>s.delete(id));const u=urls.get(id);urls.delete(id);if(u)URL.revokeObjectURL(u)}};
window.picUrl=id=>urls.get(id)||'data:,';
window.claude={use:async n=>{try{await ready}catch{return null}return n==='db'?db:n==='assets'?assets:n==='user'?{id:async()=>'me'}:null}};
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))})();
