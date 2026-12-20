'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{createHash}=require('node:crypto');
async function prepare({assets,userData,runtimeExe}){
 const directory=path.join(userData,'sixm','mods');
 if(runtimeExe){const bin=path.dirname(runtimeExe);const dirs=[path.join(bin,'mods'),path.join(path.dirname(bin),'mods')];if(process.env.LOCALAPPDATA)dirs.push(path.join(process.env.LOCALAPPDATA,'larp','mods'));for(const dir of dirs)for(const name of ['sixm.dll','sixm_host.dll']){try{await fs.access(path.join(dir,name));throw Error('Another SixM copy is already installed in '+dir+'. Remove the duplicate before launching SixM from NEXAVERSE.')}catch(error){if(error.code!=='ENOENT')throw error}}}
 await fs.mkdir(directory,{recursive:true});
 for(const name of ['sixm.dll','sixm_host.dll']){
  const source=await fs.readFile(path.join(assets,name));
  try{await fs.writeFile(path.join(directory,name),source,{flag:'wx'})}catch(error){if(error.code!=='EEXIST')throw error;const target=path.join(directory,name),stat=await fs.stat(target);if(!stat.isFile()||stat.size===0)throw Error('The SixM mod file is invalid: '+name);if(name==='sixm.dll'){const current=await fs.readFile(target),hash=createHash('sha256').update(current).digest('hex');if(hash==='6bcd2268eed8e6a086f7f533da1367a314b73b38b54cbf395fabe0b293784fcd'){const temp=target+'.nexaverse-update';await fs.writeFile(temp,source);await fs.rename(temp,target)}}}
 }
 return directory;
}
module.exports={prepare};
