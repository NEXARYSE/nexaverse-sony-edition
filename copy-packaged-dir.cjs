'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
// Electron's ASAR virtual filesystem supports readdir/readFile but not fs.cp.
async function copy(source,destination){
 await fs.mkdir(destination,{recursive:true});
 for(const entry of await fs.readdir(source,{withFileTypes:true})){
  const from=path.join(source,entry.name),to=path.join(destination,entry.name);
  if(entry.isDirectory())await copy(from,to);
  else if(entry.isFile())await fs.writeFile(to,await fs.readFile(from),{flag:'wx'});
  else throw Error('Unsupported file in packaged Menyoo data: '+entry.name);
 }
}
async function repair(source,destination){
 const existing=await fs.lstat(destination);
 if(!existing.isDirectory()||existing.isSymbolicLink())throw Error('Menyoo data must be a normal folder.');
 for(const entry of await fs.readdir(source,{withFileTypes:true})){
  const from=path.join(source,entry.name),to=path.join(destination,entry.name);let current;
  try{current=await fs.lstat(to)}catch(error){if(error.code!=='ENOENT')throw error}
  if(current?.isSymbolicLink())throw Error('Menyoo data contains an unsupported link.');
  if(entry.isDirectory()){
   if(current&&!current.isDirectory())throw Error('A Menyoo data folder is blocked by a file.');
   if(!current)await fs.mkdir(to);await repair(from,to);
  }else if(entry.isFile()){
   if(current&&!current.isFile())throw Error('A Menyoo data file is blocked by a folder.');
   if(!current)await fs.writeFile(to,await fs.readFile(from),{flag:'wx'});
  }else throw Error('Unsupported file in packaged Menyoo data: '+entry.name);
 }
}
async function install(source,destination){
 const temp=destination+'.nexaverse-'+require('node:crypto').randomUUID();
 try{await copy(source,temp);await fs.rename(temp,destination)}
 catch(error){await fs.rm(temp,{recursive:true,force:true});throw error}
}
module.exports={copy,repair,install};
