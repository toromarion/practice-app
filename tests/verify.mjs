import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate';
await fs.mkdir('.sites-runtime/checks',{recursive:true});
await build({entryPoints:['lib/backup.ts'],bundle:true,platform:'node',format:'esm',outfile:'.sites-runtime/checks/backup.mjs'});
const {exportBackup,importBackup,csv,parseCsv}=await import(pathToFileURL(process.cwd()+'/.sites-runtime/checks/backup.mjs').href);
const stamp=new Date().toISOString(),today=new Date().toLocaleDateString('sv-SE');
const testData={menus:[{id:'m1',mode:'skate',title:'アクセル,"確認"',content:'1行目\n2行目,確認',place:'円',kind:'ジャンプ',count:5,createdAt:stamp,deleted:false}],ideas:[{id:'i1',mode:'skate',title:'アイデア',content:'試す',createdAt:stamp,deleted:false,menuIds:['m1']}],records:[{id:'r1',mode:'skate',sourceType:'menu',sourceId:'m1',date:today,count:5,title:'アクセル',content:'内容',place:'円',kind:'ジャンプ'}],today:[{id:'d1',mode:'skate',sourceType:'idea',sourceId:'i1',date:today}]};
assert.deepEqual(importBackup(exportBackup(testData)),testData);
assert.deepEqual(parseCsv(csv([{a:'改行\nと,"引用"',b:''}],['a','b'])),[['a','b'],['改行\nと,"引用"','']]);
assert.throws(()=>parseCsv('a\n"閉じない'));
const broken={...testData,records:[{...testData.records[0],count:-1}]};assert.throws(()=>exportBackup(broken));
assert.throws(()=>importBackup(zipSync({'menus.csv':strToU8('invalid')})));
// The four original CSVs keep their exact headers; idea links travel in the extra idea_menus.csv.
{const files=unzipSync(exportBackup(testData)),bom=[0xef,0xbb,0xbf];assert.deepEqual([...files['ideas.csv'].slice(0,3)],bom);assert.equal(strFromU8(files['ideas.csv']).split('\r\n')[0],'"id","mode","title","content","createdAt","deleted"');assert.deepEqual([...files['idea_menus.csv'].slice(0,3)],bom);assert.equal(strFromU8(files['idea_menus.csv']),'"ideaId","menuId"\r\n"i1","m1"\r\n');
// ZIPs written before idea_menus.csv existed still import, with no links.
delete files['idea_menus.csv'];const old=importBackup(zipSync(files));assert.deepEqual(old.ideas[0].menuIds,[]);assert.deepEqual(old.menus,testData.menus);
// Links must point to an idea in the backup and to a menu of the same mode.
files['idea_menus.csv']=strToU8('ideaId,menuId\r\nnope,m1\r\n');assert.throws(()=>importBackup(zipSync(files)));files['idea_menus.csv']=strToU8('ideaId,menuId\r\ni1,missing\r\n');assert.throws(()=>importBackup(zipSync(files)))}
await build({entryPoints:['lib/practice-data.ts'],bundle:true,platform:'node',format:'esm',outfile:'.sites-runtime/checks/practice-data.mjs'});
const {reorderWithin,practiceHistory}=await import(pathToFileURL(process.cwd()+'/.sites-runtime/checks/practice-data.mjs').href);
const letters=['a','b','c','d','e'].map(id=>({id}));assert.deepEqual(reorderWithin(letters,['d','b']).map(x=>x.id),['a','d','c','b','e']);assert.throws(()=>reorderWithin(letters,['a','z']));
assert.deepEqual(practiceHistory([{sourceId:'m',sourceType:'menu',date:'2026-01-02',count:3},{sourceId:'m',sourceType:'menu',date:'2026-01-02',count:2},{sourceId:'m',sourceType:'menu',date:'2026-01-05',count:4},{sourceId:'x',sourceType:'menu',date:'2026-01-05',count:9},{sourceId:'m',sourceType:'idea',date:'2026-01-05',count:9}],'m'),{days:[{date:'2026-01-05',count:4},{date:'2026-01-02',count:5}],total:9});
const {chromium}=await import(process.env.PRACTICE_PLAYWRIGHT_PATH?pathToFileURL(process.env.PRACTICE_PLAYWRIGHT_PATH).href:'playwright');
const browser=await chromium.launch({headless:true,channel:'msedge'});
const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
const url=process.env.PRACTICE_TEST_URL||'http://127.0.0.1:5173/practice-app/';
const readState=p=>p.evaluate(()=>new Promise((resolve,reject)=>{const req=indexedDB.open('practice-app/data',1);req.onsuccess=()=>{const db=req.result,r=db.transaction('data').objectStore('data').get('state');r.onsuccess=()=>{resolve(r.result);db.close()};r.onerror=()=>reject(r.error)}}));
async function addMenu(title,content,count){await page.getByRole('button',{name:'追加',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByLabel('タイトル',{exact:true}).fill(title);await dialog.getByLabel('内容',{exact:true}).fill(content);await dialog.getByLabel('回数',{exact:true}).fill(String(count));await dialog.getByRole('button',{name:'保存',exact:true}).click();await dialog.waitFor({state:'hidden'});}
async function record(title,count,defaultCount){const row=page.locator('.menu-row').filter({has:page.getByText(title,{exact:true})});await row.getByRole('checkbox').click();const dialog=page.getByRole('dialog');assert.equal(await dialog.getByLabel('実施回数').inputValue(),String(defaultCount));await dialog.getByLabel('実施回数').fill(String(count));await dialog.getByRole('button',{name:'記録',exact:true}).click();await dialog.waitFor({state:'hidden'});}
async function addToday(title){const row=page.locator('.menu-row').filter({has:page.getByText(title,{exact:true})});await row.getByRole('button',{name:title+'のメニュー',exact:true}).click();await page.getByRole('menuitem',{name:'きょうのメニューに追加',exact:true}).click();}
await page.goto(url);await page.getByText('0件',{exact:true}).waitFor();
assert.equal(await page.locator('.activity').textContent(),'スケート');
await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
// The shared github.io origin hosts other apps: the worker must stay inside this app's folder and own only its caches.
assert.equal(await page.evaluate(()=>navigator.serviceWorker.ready.then(r=>r.scope)),new URL('./',url).href);
assert.ok((await page.evaluate(()=>caches.keys())).every(k=>k.startsWith('practice-app/sw-')));
await addMenu('アクセル：踏み切りから着氷までを確認する','1行目, "引用"\n着氷まで丁寧に確認する。内容が続く。',5);
const title='アクセル：踏み切りから着氷までを確認する';await addMenu('キャメルスピン','軸を確認',3);
await record(title,7,5);await record(title,3,5);
// The practice list starts in the saved order (registration order); "やった日が古い順" puts never-practiced menus first.
assert.equal(await page.locator('.menu-row .title').first().textContent(),title);
await page.getByRole('combobox',{name:'並び順'}).click();await page.getByRole('option',{name:'やった日が古い順',exact:true}).click();assert.equal(await page.locator('.menu-row .title').first().textContent(),'キャメルスピン');
await page.getByRole('combobox',{name:'並び順'}).click();await page.getByRole('option',{name:'順番どおり',exact:true}).click();
await page.getByRole('tab',{name:'練習記録',exact:true}).click();assert.equal(await page.locator('.day-label').textContent(),'きょう');
assert.equal(await page.locator('.menu-row').count(),1);assert.equal(await page.locator('.total').textContent(),'10回');
await page.getByRole('button',{name:'前日',exact:true}).click();assert.notEqual(await page.locator('.day-label').textContent(),'きょう');
await page.locator('.day-label').click();const [y,m,d]=today.split('-').map(Number);await page.getByRole('button',{name:`${y}/${m}/${d}`,exact:true}).click();assert.equal(await page.locator('.day-label').textContent(),'きょう');
await page.getByRole('button',{name:'詳細を展開',exact:true}).click();assert.equal(await page.locator('.menu-row .title').count(),1);assert.equal(await page.locator('.menu-row .summary').count(),1);assert.equal(await page.locator('.attributes dd').last().textContent(),'10回');
await page.getByRole('tab',{name:'練習',exact:true}).click();await page.getByLabel('検索',{exact:true}).fill('着氷');assert.equal(await page.locator('.menu-row').count(),1);await page.getByLabel('検索',{exact:true}).fill('');
await addToday(title);await page.getByRole('tab',{name:'きょうのメニュー',exact:true}).click();await record(title,2,5);
await page.getByRole('tab',{name:'アイデア',exact:true}).click();await page.getByRole('button',{name:'追加',exact:true}).click();assert.match(await page.locator('.registration-date').textContent(),/登録日/);let dialog=page.getByRole('dialog');await dialog.getByLabel('タイトル').fill('動画を確認');await dialog.getByLabel('内容').fill('着氷姿勢を見る');await dialog.getByRole('button',{name:'保存',exact:true}).click();await dialog.waitFor({state:'hidden'});await addToday('動画を確認');await page.getByRole('tab',{name:'きょうのメニュー',exact:true}).click();await record('動画を確認',1,1);
await page.getByRole('tab',{name:'練習記録',exact:true}).click();assert.equal(await page.locator('.menu-row').count(),2);assert.equal(await page.locator('.total').first().textContent(),'12回');
const blue=await page.locator('.app-head').evaluate(e=>getComputedStyle(e).backgroundColor);
await page.getByRole('button',{name:'メニュー',exact:true}).click();await page.getByRole('menuitem',{name:'トレーニングに切り替え',exact:true}).click();const orange=await page.locator('.app-head').evaluate(e=>getComputedStyle(e).backgroundColor);assert.notEqual(blue,orange);
await page.getByRole('tab',{name:'練習',exact:true}).click();await page.getByRole('button',{name:'追加',exact:true}).click();dialog=page.getByRole('dialog');await dialog.getByLabel('タイトル').fill('スクワット');await dialog.getByLabel('内容').fill('フォームを確認');await dialog.getByLabel('場所',{exact:true}).fill('自宅');await dialog.getByLabel('種類',{exact:true}).fill('筋力');await dialog.getByLabel('回数',{exact:true}).fill('15');await dialog.getByRole('button',{name:'保存',exact:true}).click();await dialog.waitFor({state:'hidden'});
await context.setOffline(true);await page.reload();await page.getByText(title,{exact:true}).waitFor();assert.equal(await page.locator('.activity').textContent(),'スケート');await record(title,4,5);
await page.getByRole('tab',{name:'練習記録',exact:true}).click();assert.equal(await page.locator('.total').first().textContent(),'16回');
await page.getByRole('button',{name:'メニュー',exact:true}).click();const downloadPromise=page.waitForEvent('download');await page.getByRole('menuitem',{name:'エクスポート',exact:true}).click();const downloaded=await downloadPromise;const backupPath=process.cwd()+'/.sites-runtime/checks/backup.zip';await downloaded.saveAs(backupPath);const exported=importBackup(new Uint8Array(await fs.readFile(backupPath)));assert.equal(exported.menus.length,3);assert.equal(exported.records.length,5);assert.match(exported.menus[0].content,/\n/);
await page.getByRole('button',{name:'メニュー',exact:true}).click();await page.getByRole('menuitem',{name:'インポート',exact:true}).click();await page.locator('input[type=file]').setInputFiles(backupPath);dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'読み込む',exact:true}).click();await dialog.waitFor({state:'hidden'});assert.equal((await readState(page)).records.length,5);
// Expired daily rows are purged on startup, while menus and records survive.
await page.evaluate(()=>new Promise(resolve=>{const req=indexedDB.open('practice-app/data',1);req.onsuccess=()=>{const db=req.result,tx=db.transaction('data','readwrite'),s=tx.objectStore('data'),r=s.get('state');r.onsuccess=()=>{const v=r.result;for(const item of v.today)item.date='2020-01-01';s.put(v,'state')};tx.oncomplete=()=>{db.close();resolve()}}}));await page.reload();await page.getByText(title,{exact:true}).waitFor();let state=await readState(page);assert.equal(state.today.length,0);assert.equal(state.records.length,5);
// A separate browser context imports a backup without network access to data services.
await context.setOffline(false);const restored=await browser.newContext({viewport:{width:320,height:760}});const other=await restored.newPage();await other.goto(url);await other.getByText('0件',{exact:true}).waitFor();await other.getByRole('button',{name:'メニュー',exact:true}).click();await other.getByRole('menuitem',{name:'インポート',exact:true}).click();await other.locator('input[type=file]').setInputFiles(backupPath);await other.getByRole('dialog').getByRole('button',{name:'読み込む',exact:true}).click();await other.getByRole('dialog').waitFor({state:'hidden'});state=await readState(other);assert.equal(state.records.length,5);assert.equal(state.menus.length,3);
await other.getByRole('button',{name:'詳細を展開',exact:true}).first().click();assert.ok(await other.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
// New features: saved order (mouse, touch, keyboard), filters, sort choice, linked ideas, per-menu history.
const feature=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,acceptDownloads:true});const fp=await feature.newPage();fp.on('pageerror',e=>errors.push(e.message));
const t0='2026-01-01T00:00:00.000Z',fm=(id,name,place,kind)=>({id,mode:'skate',title:name,content:name+'の説明',place,kind,count:5,createdAt:t0,deleted:false}),fr=(id,date,count)=>({id,mode:'skate',sourceType:'menu',sourceId:'m1',date,count,title:'アクセル',content:'アクセルの説明',place:'円',kind:'ジャンプ'});
const seed={menus:[fm('m1','アクセル','円','ジャンプ'),fm('m2','ルッツ','外周','ジャンプ'),fm('m3','キャメルスピン','円','スピン')],ideas:[{id:'i1',mode:'skate',title:'動画を撮る',content:'横から',createdAt:t0,deleted:false,menuIds:['m1']}],records:[fr('f1','2026-01-02',5),fr('f2','2026-01-02',3),fr('f3','2026-01-05',4)],today:[{id:'d1',mode:'skate',sourceType:'menu',sourceId:'m2',date:today},{id:'d2',mode:'skate',sourceType:'menu',sourceId:'m3',date:today},{id:'d3',mode:'skate',sourceType:'idea',sourceId:'i1',date:today}]};
const seedPath=process.cwd()+'/.sites-runtime/checks/features.zip';await fs.writeFile(seedPath,exportBackup(seed));
await fp.goto(url);await fp.getByText('0件',{exact:true}).waitFor();await fp.getByRole('button',{name:'メニュー',exact:true}).click();await fp.getByRole('menuitem',{name:'インポート',exact:true}).click();await fp.locator('input[type=file]').setInputFiles(seedPath);await fp.getByRole('dialog').getByRole('button',{name:'読み込む',exact:true}).click();await fp.getByRole('dialog').waitFor({state:'hidden'});
const titles=()=>fp.locator('.menu-row .title').allTextContents(),frow=name=>fp.locator('.menu-row').filter({has:fp.getByText(name,{exact:true})});
async function waitState(check){for(let i=0;i<50;i++){const s=await readState(fp);if(check(s))return s;await fp.waitForTimeout(100)}throw new Error('並べ替え・関連づけが保存されませんでした。')}
async function choose(name,option){await fp.getByRole('combobox',{name}).click();await fp.getByRole('option',{name:option,exact:true}).click()}
async function mouseDrag(from,to){const a=await frow(from).getByRole('button',{name:'並べ替え'}).boundingBox(),b=await frow(to).boundingBox(),x=a.x+a.width/2,y=a.y+a.height/2,ty=b.y+b.height/2;await fp.mouse.move(x,y);await fp.mouse.down();await fp.mouse.move(x,y+(ty>y?8:-8),{steps:3});await fp.mouse.move(x,ty,{steps:12});await fp.mouse.up()}
await fp.getByText('アクセル',{exact:true}).waitFor();assert.deepEqual(await titles(),['アクセル','ルッツ','キャメルスピン']);
await choose('場所','円');assert.deepEqual(await titles(),['アクセル','キャメルスピン']);await choose('種類','スピン');assert.deepEqual(await titles(),['キャメルスピン']);await choose('場所','すべての場所');await choose('種類','すべての種類');assert.equal((await titles()).length,3);
await choose('並び順','やった日が古い順');assert.deepEqual(await titles(),['ルッツ','キャメルスピン','アクセル']);assert.equal(await fp.getByRole('button',{name:'並べ替え'}).count(),0);
await fp.reload();await fp.getByText('アクセル',{exact:true}).waitFor();assert.deepEqual(await titles(),['ルッツ','キャメルスピン','アクセル']);await choose('並び順','順番どおり');
await mouseDrag('キャメルスピン','アクセル');await waitState(s=>s.menus.map(m=>m.id).join()==='m3,m1,m2');assert.deepEqual(await titles(),['キャメルスピン','アクセル','ルッツ']);
// With a filter, only the visible rows swap; ルッツ keeps its place.
await choose('場所','円');await mouseDrag('アクセル','キャメルスピン');await waitState(s=>s.menus.map(m=>m.id).join()==='m1,m3,m2');await choose('場所','すべての場所');
await fp.reload();await fp.getByText('アクセル',{exact:true}).waitFor();assert.deepEqual(await titles(),['アクセル','キャメルスピン','ルッツ']);
await frow('アクセル').getByRole('button',{name:'詳細を展開'}).click();assert.equal(await frow('アクセル').locator('.linked-title').textContent(),'動画を撮る');assert.equal(await frow('アクセル').locator('.history-summary').textContent(),'2日分・合計12回');assert.equal(await fp.locator('.history-list').count(),0);
await frow('アクセル').getByRole('button',{name:'記録を見る'}).click();assert.deepEqual(await fp.locator('.history-list dt').allTextContents(),['2026/1/5','2026/1/2']);assert.deepEqual(await fp.locator('.history-list dd').allTextContents(),['4回','8回']);
await frow('アクセル').getByRole('button',{name:'記録を閉じる'}).click();assert.equal(await fp.locator('.history-list').count(),0);
await frow('ルッツ').getByRole('button',{name:'詳細を展開'}).click();assert.equal(await frow('ルッツ').locator('.history-empty').textContent(),'まだ記録がありません');assert.equal(await frow('ルッツ').locator('.linked-ideas').count(),0);
await fp.getByRole('tab',{name:'アイデア',exact:true}).click();await frow('動画を撮る').getByRole('button',{name:'動画を撮るのメニュー'}).click();await fp.getByRole('menuitem',{name:'編集',exact:true}).click();const fd=fp.getByRole('dialog');assert.equal(await fd.getByRole('checkbox',{name:'アクセル'}).getAttribute('aria-checked'),'true');await fd.getByText('ルッツ',{exact:true}).click();await fd.getByRole('button',{name:'保存',exact:true}).click();await fd.waitFor({state:'hidden'});await waitState(s=>s.ideas[0].menuIds.join()==='m1,m2');
await fp.getByRole('tab',{name:'練習',exact:true}).click();await frow('ルッツ').getByRole('button',{name:'詳細を展開'}).click();assert.equal(await frow('ルッツ').locator('.linked-title').textContent(),'動画を撮る');
// Today's menu: a finger drag on the handle, then the keyboard (Space, ↓, Space); both are saved.
await fp.getByRole('tab',{name:'きょうのメニュー',exact:true}).click();assert.deepEqual(await titles(),['ルッツ','キャメルスピン','動画を撮る']);
const cdp=await feature.newCDPSession(fp),touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
{const a=await frow('動画を撮る').getByRole('button',{name:'並べ替え'}).boundingBox(),b=await frow('ルッツ').boundingBox(),x=a.x+a.width/2,y=a.y+a.height/2,ty=b.y+b.height/2;await touch('touchStart',x,y);for(let i=1;i<=12;i++){await touch('touchMove',x,y+(ty-y)*i/12);await fp.waitForTimeout(16)}await touch('touchEnd')}
await waitState(s=>s.today.map(x=>x.id).join()==='d3,d1,d2');assert.deepEqual(await titles(),['動画を撮る','ルッツ','キャメルスピン']);
await frow('動画を撮る').getByRole('button',{name:'並べ替え'}).focus();for(const key of ['Space','ArrowDown','Space']){await fp.keyboard.press(key);await fp.waitForTimeout(200)}await waitState(s=>s.today.map(x=>x.id).join()==='d1,d3,d2');
// Export keeps the links (idea_menus.csv) and the saved order (row order).
await fp.getByRole('button',{name:'メニュー',exact:true}).click();const fdl=fp.waitForEvent('download');await fp.getByRole('menuitem',{name:'エクスポート',exact:true}).click();const fzip=new Uint8Array(await fs.readFile(await (await fdl).path()));assert.ok(unzipSync(fzip)['idea_menus.csv']);const back=importBackup(fzip);assert.deepEqual(back.ideas[0].menuIds,['m1','m2']);assert.deepEqual(back.menus.map(m=>m.id),['m1','m3','m2']);assert.deepEqual(back.today.map(x=>x.id),['d1','d3','d2']);
await feature.close();
await page.screenshot({path:'.sites-runtime/checks/mobile.png',fullPage:true});
assert.deepEqual(errors,[]);await restored.close();await context.close();await browser.close();
console.log('PASS: CSV/ZIP round trip, invalid imports, individual counts, history aggregation/date navigation, idea/day list, mode colors, offline reload/save/export, duplicate-safe import, expiry, restoration, narrow layout, saved order (mouse/touch/keyboard, filtered), filters, sort choice, idea links, per-menu history, idea_menus.csv.');
