'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const gta=require('./gta6-runtime.cjs');
test('ROSE runtime resolves current config and produces direct and native launch plans',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'nexa-rose-test-'));
 try{
  const appData=path.join(root,'appdata'),bin=path.join(root,'rose'),gameDir=path.join(root,'game'),data=path.join(root,'rose-data');
  await fs.mkdir(path.join(appData,'com.nexaverse.rose'),{recursive:true});await fs.mkdir(path.join(bin,'shader-replace'),{recursive:true});await fs.mkdir(path.join(bin,'D3D12'),{recursive:true});await fs.mkdir(gameDir,{recursive:true});await fs.mkdir(data,{recursive:true});
  for(const n of ['ROSE-runtime.exe','ROSE.exe','D3D12/D3D12Core.dll'])await fs.writeFile(path.join(bin,n),'fixture');
  const game=path.join(gameDir,'game_scarlett_master.exe'),bytes=Buffer.alloc(256);bytes.write('MZ');bytes.writeUInt32LE(64,60);bytes.writeUInt32LE(0x4550,64);bytes.writeUInt16LE(0x8664,68);bytes.writeUInt16LE(0x20b,88);await fs.writeFile(game,bytes);
  const config={paths:{larpExe:path.join(bin,'ROSE-runtime.exe'),gameDir,dataDir:data,cacheDir:path.join(root,'rose-cache')},launch:{resolution:'1920x1080',perfOverlay:true}};await fs.writeFile(path.join(appData,'com.nexaverse.rose','launcher-config.json'),JSON.stringify(config));
  const r=gta.create({runtimeRoot:path.join(root,'resources','nexa'),appData,reference:{name:'game_scarlett_master.exe',size:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')}});
  const entry={id:'gta-vi',gtaXboxExecutable:game,gtaRuntime:'rose',gtaConsoleProfile:'series-x',gtaRoseLaunchMode:'direct'};
  assert.equal((await r.libraryState(entry)).gtaLinked,true);const direct=await r.launchPlan(entry);assert.equal(direct.exe,path.join(bin,'ROSE-runtime.exe'));assert.equal(direct.env.LARP_DATA_DIR,data);assert.equal(direct.env.LARP_RESOLUTION,'1920x1080');assert.equal(direct.env.LARP_PERF_OVERLAY,'1');assert.match(direct.env.LARP_OVERLAY_THEME,/accent=#dfa691/);assert.deepEqual(direct.args,['run',game,'--execute','--console','series-x']);
  const native=await r.launchPlan({...entry,gtaRoseLaunchMode:'native'});assert.equal(native.exe,path.join(bin,'ROSE.exe'));assert.equal(native.roseLauncher,true);assert.deepEqual(JSON.parse(await fs.readFile(path.join(appData,'com.nexaverse.rose','launcher-config.json'),'utf8')),config);
  await r.launchPlan({...entry,gtaModMenu:'menyoo'},{sixm:true});
  assert.equal((await require('./gta6-menyoo.cjs').status(bin)).active,'db6cc115088639d110e09212f567ccba3323722246f4a6ed9b6326685f01882e');
  await fs.access(path.join(bin,'menyooStuff'));
  await r.launchPlan({...entry,gtaModMenu:'off'},{sixm:true});
  assert.equal((await require('./gta6-menyoo.cjs').status(bin)).active,null);
  const next=path.join(root,'next-data');config.paths.dataDir=next;await fs.writeFile(path.join(appData,'com.nexaverse.rose','launcher-config.json'),JSON.stringify(config));assert.equal(require('./rose-storage.cjs').dataDir(appData),next);assert.equal((await r.launchPlan(entry)).env.LARP_DATA_DIR,next);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
