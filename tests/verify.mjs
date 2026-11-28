import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {zipSync,strToU8} from 'fflate';
await fs.mkdir('.sites-runtime/checks',{recursive:true});
await build({entryPoints:['lib/backup.ts'],bundle:true,platform:'node',format:'esm',outfile:'.sites-runtime/checks/backup.mjs'});
const {exportBackup,importBackup,csv,parseCsv}=await import(pathToFileURL(process.cwd()+'/.sites-runtime/checks/backup.mjs').href);
const stamp=new Date().toISOString(),today=new Date().toLocaleDateString('sv-SE');
const testData={menus:[{id:'m1',mode:'skate',title:'アクセル,"確認"',content:'1行目\n2行目,確認',place:'円',kind:'ジャンプ',count:5,createdAt:stamp,deleted:false}],ideas:[{id:'i1',mode:'skate',title:'アイデア',content:'試す',createdAt:stamp,deleted:false}],records:[{id:'r1',mode:'skate',sourceType:'menu',sourceId:'m1',date:today,count:5,title:'アクセル',content:'内容',place:'円',kind:'ジャンプ'}],today:[{id:'d1',mode:'skate',sourceType:'idea',sourceId:'i1',date:today}]};
assert.deepEqual(importBackup(exportBackup(testData)),testData);
assert.deepEqual(parseCsv(csv([{a:'改行\nと,"引用"',b:''}],['a','b'])),[['a','b'],['改行\nと,"引用"','']]);
assert.throws(()=>parseCsv('a\n"閉じない'));
const broken={...testData,records:[{...testData.records[0],count:-1}]};assert.throws(()=>exportBackup(broken));
assert.throws(()=>importBackup(zipSync({'menus.csv':strToU8('invalid')})));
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
assert.equal(await page.locator('.menu-row .title').first().textContent(),'キャメルスピン');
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
await page.screenshot({path:'.sites-runtime/checks/mobile.png',fullPage:true});
assert.deepEqual(errors,[]);await restored.close();await context.close();await browser.close();
console.log('PASS: CSV/ZIP round trip, invalid imports, individual counts, history aggregation/date navigation, idea/day list, mode colors, offline reload/save/export, duplicate-safe import, expiry, restoration, narrow layout.');
