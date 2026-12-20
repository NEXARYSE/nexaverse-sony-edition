'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const title='7952987A';
async function json(file){try{return JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/,''))}catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return {};throw e}}
async function savesIn(selected){
 if(!path.isAbsolute(selected))throw Error('Select an absolute save folder.');
 const checks=[selected,path.join(selected,'saves'),path.join(selected,title,'saves'),path.join(selected,'data',title,'saves')];
 for(const dir of checks){try{const entries=await fs.readdir(dir,{withFileTypes:true});if(path.basename(dir).toLowerCase()==='saves'&&entries.some(e=>e.isDirectory()))return await fs.realpath(dir)}catch(e){if(!['ENOENT','ENOTDIR'].includes(e.code))throw e}}
 throw Error('No save folder was found there. Select the previous data, 7952987A, or saves folder.');
}
async function candidates({appData,localAppData,gameFile,storageRoots}){
 const config=await json(path.join(appData,'app.skuza.vodka','launcher-config.json'));
 const storage=await json(path.join(appData,'NEXA GTA','vodka-storage.json'));
 const roots=[storage.dataDir,config.paths?.dataDir,config.paths?.gameDir&&path.join(config.paths.gameDir,'data'),path.join(appData,'app.skuza.vodka','data'),path.join(appData,'NEXA GTA','vodka','data'),path.join(localAppData,'larp','data')].filter(x=>typeof x==='string'&&path.isAbsolute(x));
 const drives=[...new Set([...roots,appData,localAppData,gameFile].filter(x=>typeof x==='string'&&path.isAbsolute(x)).map(x=>path.parse(x).root))];
 const backups=storageRoots??drives.map(x=>path.join(x,'NEXAVERSE','GTA VI saves'));
 for(const parent of backups){try{for(const entry of (await fs.readdir(parent,{withFileTypes:true})).sort((a,b)=>b.name.localeCompare(a.name)))if(entry.isDirectory()&&/^storage-/i.test(entry.name))roots.push(path.join(parent,entry.name,'vodka'))}catch(e){if(!['ENOENT','ENOTDIR'].includes(e.code))throw e}}
 const out=[];for(const root of roots){try{const item=await savesIn(root);if(!out.some(x=>x.toLowerCase()===item.toLowerCase()))out.push(item)}catch(e){if(!/^No save folder/.test(e.message))throw e}}
 return out;
}
async function checkPlain(dir){for(const e of await fs.readdir(dir,{withFileTypes:true})){if(e.isSymbolicLink()||(!e.isFile()&&!e.isDirectory()))throw Error('The selected saves contain a link or unsupported file.');if(e.isDirectory())await checkPlain(path.join(dir,e.name))}}
async function importSaves({selected,dataDir,checkReady=async()=>{}}){
 const source=await savesIn(selected);const destination=path.resolve(dataDir,title,'saves');
 const s=source.toLowerCase(),d=destination.toLowerCase();if(s===d||d.startsWith(s+path.sep)||s.startsWith(d+path.sep))throw Error('Choose a different source save folder.');
 await checkPlain(source);await fs.mkdir(path.dirname(destination),{recursive:true});
 const id=crypto.randomUUID(),temp=destination+'.import-'+id,backup=destination+'.before-import-'+id;let backedUp=false;
 try{
  await fs.cp(source,temp,{recursive:true,errorOnExist:true,force:false});await checkReady();
  try{const st=await fs.lstat(destination);if(!st.isDirectory()||st.isSymbolicLink())throw Error('The ROSE save folder is not a normal directory.');await fs.rename(destination,backup);backedUp=true}catch(e){if(e.code!=='ENOENT')throw e}
  try{await fs.rename(temp,destination)}catch(e){if(backedUp)await fs.rename(backup,destination);throw e}
  return {source,destination,backup:backedUp?backup:null};
 }catch(e){await fs.rm(temp,{recursive:true,force:true});throw e}
}
module.exports={candidates,savesIn,importSaves};
