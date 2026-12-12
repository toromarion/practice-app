import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate';
import {type Data,validateData} from './practice-data';
const columns={menus:['id','mode','title','content','place','kind','count','createdAt','deleted'],ideas:['id','mode','title','content','createdAt','deleted'],records:['id','mode','sourceType','sourceId','date','count','title','content','place','kind'],today:['id','mode','sourceType','sourceId','date']} as const;
export function csv(rows:Record<string,unknown>[],fields:readonly string[]){const quote=(v:unknown)=>'"'+String(v??'').replaceAll('"','""')+'"';return '\ufeff'+[fields.map(quote).join(','),...rows.map(row=>fields.map(key=>quote(row[key])).join(','))].join('\r\n')+'\r\n'}
export function parseCsv(text:string){text=text.replace(/^\ufeff/,'');const rows:string[][]=[];let row:string[]=[],value='',quoted=false,afterQuote=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){value+='"';i++}else{quoted=false;afterQuote=true}}else value+=c;continue}if(c==='"'){if(value||afterQuote)throw new Error('CSVの引用符が不正です。');quoted=true;continue}if(c===','){row.push(value);value='';afterQuote=false;continue}if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(value);rows.push(row);row=[];value='';afterQuote=false;continue}if(afterQuote)throw new Error('CSVの区切りが不正です。');value+=c}
 if(quoted)throw new Error('CSVの引用符が閉じられていません。');if(value||row.length||afterQuote){row.push(value);rows.push(row)}return rows;
}
// Idea-to-menu links live in their own optional file so the four original CSVs stay byte-for-byte compatible:
// older ZIPs (without it) still import, and older app versions simply ignore it.
const linkColumns=['ideaId','menuId'] as const;
export function exportBackup(data:Data){const valid=validateData(data),files:Record<string,Uint8Array>={};for(const name of Object.keys(columns) as (keyof Data)[])files[name+'.csv']=strToU8(csv(valid[name],columns[name]));files['idea_menus.csv']=strToU8(csv(valid.ideas.flatMap(idea=>idea.menuIds.map(menuId=>({ideaId:idea.id,menuId}))),linkColumns));return zipSync(files,{level:6})}
export function importBackup(bytes:Uint8Array):Data{
 if(bytes.length>10*1024*1024)throw new Error('ZIPは10MB以内にしてください。');
 let files:Record<string,Uint8Array>;try{files=unzipSync(bytes,{filter:entry=>{if(entry.originalSize>20*1024*1024)throw new Error('展開後のCSVが大きすぎます。');return /^(menus|records|ideas|today|idea_menus)\.csv$/.test(entry.name)}})}catch(e){throw new Error((e as Error).message==='展開後のCSVが大きすぎます。'?(e as Error).message:'ZIPを読み込めませんでした。')}
 if(Object.values(files).reduce((n,v)=>n+v.length,0)>20*1024*1024)throw new Error('展開後のCSVが大きすぎます。');
 const result:Record<string,unknown>={};for(const name of Object.keys(columns) as (keyof Data)[]){const file=files[name+'.csv'];if(!file)throw new Error(name+'.csvがありません。');const rows=parseCsv(strFromU8(file)),header=rows.shift();if(!header||header.length!==columns[name].length||columns[name].some((key,i)=>header[i]!==key))throw new Error(name+'.csvの列が不正です。');result[name]=rows.map(values=>{if(values.length!==header.length)throw new Error(name+'.csvの列数が不正です。');const row:Record<string,unknown>={};header.forEach((key,i)=>{const value=values[i];if(key==='count'){if(!/^\d+$/.test(value))throw new Error('回数が不正です。');row[key]=Number(value)}else if(key==='deleted'){if(!['true','false'].includes(value))throw new Error('削除フラグが不正です。');row[key]=value==='true'}else row[key]=value});return row})}
 const ideas=new Map((result.ideas as Record<string,unknown>[]).map(idea=>{idea.menuIds=[];return [idea.id as string,idea]}));const links=files['idea_menus.csv'];
 if(links){const rows=parseCsv(strFromU8(links)),header=rows.shift();if(!header||header.length!==linkColumns.length||linkColumns.some((key,i)=>header[i]!==key))throw new Error('idea_menus.csvの列が不正です。');for(const values of rows){if(values.length!==linkColumns.length)throw new Error('idea_menus.csvの列数が不正です。');const idea=ideas.get(values[0]);if(!idea)throw new Error('参照するメニュー・アイデアが見つかりません。');(idea.menuIds as string[]).push(values[1])}}
 return validateData(result)
}
