'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const rose=require('./rose-paths.cjs');
function dataDir(appData){return rose.paths(appData).data}
async function move(appData,drive){const root=path.parse(drive).root;if(!root||root.toLowerCase()!==drive.toLowerCase())throw Error('Choose an available drive.');const source=dataDir(appData),parent=path.join(root,'NEXAVERSE','GTA VI saves');await fs.mkdir(parent,{recursive:true});const dest=path.join(parent,'rose-'+Date.now()+'-'+crypto.randomBytes(3).toString('hex'));await fs.mkdir(dest);try{await fs.cp(source,dest,{recursive:true,force:false,errorOnExist:true});const file=rose.configPath(appData),cfg=rose.readConfig(appData);cfg.paths={...(cfg.paths||{}),dataDir:dest};await fs.mkdir(path.dirname(file),{recursive:true});const tmp=file+'.'+crypto.randomUUID()+'.tmp';await fs.writeFile(tmp,JSON.stringify(cfg,null,2),{flag:'wx'});await fs.rename(tmp,file);return dest}catch(e){throw Error('Could not copy the save data; the originals are still in place. '+e.message)}}
module.exports={dataDir,move};
