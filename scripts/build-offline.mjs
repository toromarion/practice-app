import {build} from 'vite';
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await build({configFile:'vite.offline.config.ts'});
async function walk(dir){const entries=await readdir(dir,{withFileTypes:true});return (await Promise.all(entries.map(e=>e.isDirectory()?walk(dir+'/'+e.name):dir+'/'+e.name))).flat()}
const files=(await walk('dist')).filter(f=>!f.endsWith('/sw.js')).sort();
const hash=createHash('sha256');for(const file of files)hash.update(await readFile(file));
// toromarion.github.io hosts several apps on one origin, so cache names carry this app's own prefix
// and the worker deletes only caches with that prefix. Never change it to something shared.
const prefix='practice-app/sw-';
const cache=prefix+hash.digest('hex').slice(0,14);
// Paths are relative to sw.js; the worker resolves them against its own folder (e.g. /practice-app/).
const assets=files.map(f=>f.slice(5));
await writeFile('dist/sw.js',`const PREFIX=${JSON.stringify(prefix)};const CACHE=${JSON.stringify(cache)};const BASE=new URL('./',self.location.href).pathname;const ASSETS=${JSON.stringify(assets)}.map(path=>BASE+path);const INDEX=BASE+'index.html';
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(async cache=>{await Promise.all(ASSETS.map(async path=>{const response=await fetch(path,{cache:'reload'});if(!response.ok||response.redirected)throw new Error('Offline asset unavailable');const type=response.headers.get('content-type')||'';if(path.endsWith('.js')&&!/javascript/.test(type)||path.endsWith('.css')&&!/text\\/css/.test(type)||path.endsWith('.html')&&!/text\\/html/.test(type))throw new Error('Offline asset invalid');await cache.put(path,response)}))})));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',event=>{if(event.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(BASE))return;
if(req.mode==='navigate'){event.respondWith(caches.open(CACHE).then(cache=>cache.match(INDEX)).then(hit=>hit||fetch(req)));return;}
if(ASSETS.includes(url.pathname))event.respondWith(caches.open(CACHE).then(cache=>cache.match(url.pathname)).then(hit=>hit||fetch(req)));
});
`);
console.log('Offline shell precached: '+assets.length+' files, '+cache);
