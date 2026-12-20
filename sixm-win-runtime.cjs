'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
async function file(p){try{return (await fs.stat(p)).isFile()}catch(e){if(['ENOENT','ENOTDIR'].includes(e.code))return false;throw e}}
async function find(localAppData){
 const root=path.join(localAppData,'Programs','SixM Launcher'),broker=path.join(root,'SixM.exe');
 if(await file(broker))return broker;
 let entries;try{entries=await fs.readdir(root,{withFileTypes:true})}catch(e){if(['ENOENT','ENOTDIR'].includes(e.code))return null;throw e}
 const candidates=[];for(const e of entries){if(!e.isDirectory()||!/^release-/i.test(e.name))continue;const dir=path.join(root,e.name),exe=path.join(dir,'sixm_launcher.exe');if(await file(exe))candidates.push({exe,modified:(await fs.stat(dir)).mtimeMs})}
 candidates.sort((a,b)=>b.modified-a.modified);return candidates[0]?.exe||null;
}
module.exports={find};
