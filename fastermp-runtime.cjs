'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{execFile,spawn}=require('node:child_process');
const {promisify}=require('node:util');const execute=promisify(execFile);
function executable(resources){return path.join(resources,'fastermp','sixm-launcher.exe')}
async function configureNative({localAppData,runtimeExe,gameFile,data,cache,mods}){
 for(const value of [localAppData,runtimeExe,gameFile,data,cache,mods])if(typeof value!=='string'||!path.isAbsolute(value))throw Error('Link GTA VI and ROSE before opening FasterMP.');
 await Promise.all([fs.access(runtimeExe),fs.access(gameFile)]);
 const dir=path.join(localAppData,'SixMLauncher'),file=path.join(dir,'settings.json');await fs.mkdir(dir,{recursive:true});let old={},previous;
 try{previous=await fs.readFile(file,'utf8');old=JSON.parse(previous.replace(/^\uFEFF/,''));if(!old||Array.isArray(old)||typeof old!=='object')throw Error('Invalid FasterMP settings.')}catch(e){if(e.code!=='ENOENT')throw Error('Could not read FasterMP settings; your existing settings were left unchanged.')}
 const next={...old,larp:runtimeExe,game:gameFile,mods,data,cache};
 if(JSON.stringify(old)===JSON.stringify(next))return {file,changed:false};
 const id=crypto.randomUUID(),tmp=file+'.'+id+'.tmp',backup=previous===undefined?null:file+'.before-rose-'+id+'.bak';
 try{if(backup)await fs.copyFile(file,backup,require('node:fs').constants.COPYFILE_EXCL);await fs.writeFile(tmp,JSON.stringify(next,null,2),{flag:'wx'});await fs.rename(tmp,file)}catch(e){try{await fs.unlink(tmp)}catch{}throw Error('Could not update FasterMP settings; your previous settings were preserved. '+e.message)}
 return {file,changed:true,backup};
}
async function openNative(resources,profile){const file=executable(resources);await fs.access(file);if(profile)await configureNative(profile);const p=spawn(file,[],{cwd:path.dirname(file),detached:true,stdio:'ignore',windowsHide:false});await new Promise((resolve,reject)=>{p.once('error',reject);p.once('spawn',resolve)});p.unref()}
async function install({resources,userData,plan,gameFile,runtime}){if(process.platform==='win32'){const {stdout}=await execute('tasklist.exe',['/FO','CSV','/NH'],{windowsHide:true});if(/^\"ROSE-runtime\.exe\"/im.test(stdout))throw Error('Close ROSE and GTA VI before starting FasterMP.')}if(runtime!=='rose')throw Error('FasterMP supports ROSE only.');if(!path.isAbsolute(gameFile)||!path.isAbsolute(plan.exe))throw Error('Link GTA VI first.');const file=executable(resources);await fs.access(file);const dir=path.join(userData,'fastermp');await fs.mkdir(dir,{recursive:true});const mods=path.join(dir,'mods',runtime);const profile={larp:plan.exe,game:gameFile};if(runtime==='rose'){profile.mods=mods;profile.data=plan.env.LARP_DATA_DIR;profile.cache=plan.env.LARP_CACHE_DIR}const profilePath=path.join(dir,runtime+'-profile.json');await fs.writeFile(profilePath,JSON.stringify(profile));try{await execute(file,['--install-only','--profile',profilePath],{cwd:path.dirname(file),windowsHide:true,timeout:120000,maxBuffer:1048576})}catch(e){throw Error('FasterMP setup failed: '+String(e.stderr||e.stdout||e.message).trim().slice(-600))}if(runtime==='rose'){plan.env.LARP_MODS_DIR=mods;plan.env.LARP_MODS=mods;plan.env.LARP_NO_MODS='0'}return plan}
module.exports={executable,openNative,install,configureNative};
