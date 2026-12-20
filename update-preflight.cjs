const fs=require('node:fs/promises');
const path=require('node:path');
async function measure(root){let total=0;const pending=[root];while(pending.length){const dir=pending.pop();for(const item of await fs.readdir(dir,{withFileTypes:true})){const file=path.join(dir,item.name);if(item.isDirectory())pending.push(file);else if(item.isFile())total+=(await fs.stat(file)).size}}return total}
async function check({installDir,installer,packageFile,packageExpected,statfs=fs.statfs,measureSize=measure}){
 if(!installer||!((await fs.stat(installer).catch(()=>null))?.size>0))throw Error('Update installer is missing. Download the update again.');
 if(packageExpected&&(!packageFile||!((await fs.stat(packageFile).catch(()=>null))?.size>0)))throw Error('Update package is missing. Download the update again.');
 const installed=await measureSize(installDir),space=await statfs(installDir),free=Number(space.bavail)*Number(space.bsize),required=installed*2+1024**3;
 if(!Number.isFinite(free)||free<required)throw Error('Not enough free space to safely install this update. Free at least '+Math.ceil(required/1024**3)+' GB on the launcher drive, then retry.');
 return {free,required,installed};
}
module.exports={check,measure};
