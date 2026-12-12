import {z} from 'zod';
export type Mode='skate'|'training';
export type SourceType='menu'|'idea';
export const localDay=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const dateLabel=(day:string)=>day.split('-').map(Number).join('/');
export const shiftDay=(day:string,n:number)=>{const d=new Date(day+'T12:00:00');d.setDate(d.getDate()+n);return localDay(d)};
export const daysAgo=(date:string,now=localDay())=>Math.round((Date.parse(now+'T00:00:00Z')-Date.parse(date+'T00:00:00Z'))/86400000);
const id=z.string().min(1).max(100),mode=z.enum(['skate','training']),title=z.string().trim().min(1).max(200),content=z.string().max(10000),count=z.number().int().min(1).max(999999);
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>{const t=new Date(d+'T00:00:00Z');return !isNaN(t.getTime())&&t.toISOString().slice(0,10)===d});
const timestamp=z.string().datetime();
export const menuSchema=z.object({id,mode,title,content,place:z.string().trim().min(1).max(200),kind:z.string().trim().min(1).max(200),count,createdAt:timestamp,deleted:z.boolean()}).refine(m=>m.mode==='training'||(['円','外周','内周'].includes(m.place)&&['ジャンプ','スピン','スケーティング'].includes(m.kind)));
// menuIds: practice menus this idea is linked to. Older saved data has no field, so it defaults to none.
export const ideaSchema=z.object({id,mode,title,content,createdAt:timestamp,deleted:z.boolean(),menuIds:z.array(id).max(10000).default([])});
export const recordSchema=z.object({id,mode,sourceType:z.enum(['menu','idea']),sourceId:id,date:day,count,title,content,place:z.string().max(200),kind:z.string().max(200)});
export const todaySchema=z.object({id,mode,sourceType:z.enum(['menu','idea']),sourceId:id,date:day});
export type MenuItem=z.infer<typeof menuSchema>;
export type Idea=z.infer<typeof ideaSchema>;
export type PracticeRecord=z.infer<typeof recordSchema>;
export type TodayItem=z.infer<typeof todaySchema>;
export const stateSchema=z.object({menus:z.array(menuSchema).max(50000),ideas:z.array(ideaSchema).max(50000),records:z.array(recordSchema).max(200000),today:z.array(todaySchema).max(50000)});
export type Data=z.infer<typeof stateSchema>;
export const emptyData=():Data=>({menus:[],ideas:[],records:[],today:[]});
export function validateData(value:unknown):Data{
 const result=stateSchema.safeParse(value);if(!result.success)throw new Error('CSVの項目・日付・回数を確認してください。');const data=result.data;
 for(const table of Object.values(data))if(new Set(table.map(x=>x.id)).size!==table.length)throw new Error('同じIDが複数あります。');
 const menus=new Map(data.menus.map(x=>[x.id,x])),ideas=new Map(data.ideas.map(x=>[x.id,x]));
 for(const row of [...data.records,...data.today]){const source=row.sourceType==='menu'?menus.get(row.sourceId):ideas.get(row.sourceId);if(!source||source.mode!==row.mode)throw new Error('参照するメニュー・アイデアが見つかりません。');}
 for(const idea of data.ideas){if(new Set(idea.menuIds).size!==idea.menuIds.length)throw new Error('同じIDが複数あります。');for(const menuId of idea.menuIds){const menu=menus.get(menuId);if(!menu||menu.mode!==idea.mode)throw new Error('参照するメニュー・アイデアが見つかりません。')}}
 return data;
}
// Rewrites the order of the given items (e.g. the rows visible after filtering) inside the slots they already occupy,
// so rows hidden by a filter keep their positions. Menus and today rows are ordered by their position in the array.
export function reorderWithin<T extends {id:string}>(items:T[],ids:string[]):T[]{const wanted=new Set(ids),slots:number[]=[];items.forEach((item,i)=>{if(wanted.has(item.id))slots.push(i)});if(wanted.size!==ids.length||slots.length!==ids.length)throw new Error('並べ替えできませんでした。もう一度お試しください。');const byId=new Map(items.map(item=>[item.id,item])),next=items.slice();slots.forEach((slot,i)=>{next[slot]=byId.get(ids[i])!});return next}
export function practiceHistory(records:PracticeRecord[],id:string,type:SourceType='menu'){const days=new Map<string,number>();for(const r of records)if(r.sourceId===id&&r.sourceType===type)days.set(r.date,(days.get(r.date)||0)+r.count);const list=[...days].sort((a,b)=>b[0].localeCompare(a[0])).map(([date,count])=>({date,count}));return {days:list,total:list.reduce((n,x)=>n+x.count,0)}}
let opening:Promise<IDBDatabase>|undefined;
function database(){if(!opening)opening=new Promise((resolve,reject)=>{const req=indexedDB.open('practice-app/data',1);req.onupgradeneeded=()=>req.result.createObjectStore('data');req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();opening=undefined};resolve(req.result)};req.onerror=()=>{opening=undefined;reject(req.error)};req.onblocked=()=>reject(new Error('別の画面を閉じて再読み込みしてください。'))});return opening}
export async function updateData(update:(data:Data)=>void):Promise<Data>{
 const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('data','readwrite'),store=tx.objectStore('data');let value:Data;const read=store.get('state');read.onsuccess=()=>{try{value=read.result?validateData(read.result):emptyData();value.today=value.today.filter(x=>x.date===localDay());update(value);value=validateData(value);store.put(value,'state')}catch(e){reject(e);tx.abort()}};tx.oncomplete=()=>{window.dispatchEvent(new Event('practice-data-changed'));resolve(value)};tx.onerror=()=>reject(tx.error||new Error('保存できませんでした。'));tx.onabort=()=>reject(tx.error||new Error('保存できませんでした。'))})
}
export async function readData():Promise<Data>{const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('data','readonly'),req=tx.objectStore('data').get('state');req.onsuccess=()=>{try{resolve(req.result?validateData(req.result):emptyData())}catch(e){reject(e)}};req.onerror=()=>reject(req.error)})}
export function lastPractice(data:Data,id:string,type:SourceType='menu'){return data.records.filter(r=>r.sourceId===id&&r.sourceType===type).reduce<string|null>((last,r)=>!last||r.date>last?r.date:last,null)}
export function aggregateRecords(records:PracticeRecord[],mode:Mode,day:string){const totals=new Map<string,PracticeRecord>();for(const r of records.filter(x=>x.mode===mode&&x.date===day)){const key=r.sourceType+':'+r.sourceId;const prior=totals.get(key);if(prior)prior.count+=r.count;else totals.set(key,{...r})}return [...totals.values()]}
