const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const api=require('./rose-save-import.cjs');
test('discovers a configured legacy folder and imports without losing existing ROSE saves',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'rose-import-'));
 try{const app=path.join(root,'app'),local=path.join(root,'local'),legacy=path.join(root,'legacy'),rose=path.join(root,'rose');
  await fs.mkdir(path.join(app,'app.skuza.vodka'),{recursive:true});await fs.writeFile(path.join(app,'app.skuza.vodka','launcher-config.json'),JSON.stringify({paths:{dataDir:legacy}}));
  await fs.mkdir(path.join(legacy,'7952987A','saves','player'),{recursive:true});await fs.writeFile(path.join(legacy,'7952987A','saves','player','old.sav'),'old');
  await fs.mkdir(path.join(rose,'7952987A','saves','player'),{recursive:true});await fs.writeFile(path.join(rose,'7952987A','saves','player','current.sav'),'current');
  const candidates=await api.candidates({appData:app,localAppData:local,storageRoots:[]});assert.equal(candidates.length,1);
  const result=await api.importSaves({selected:candidates[0],dataDir:rose});
  assert.equal(await fs.readFile(path.join(result.destination,'player','old.sav'),'utf8'),'old');assert.equal(await fs.readFile(path.join(result.backup,'player','current.sav'),'utf8'),'current');assert.equal(await fs.readFile(path.join(legacy,'7952987A','saves','player','old.sav'),'utf8'),'old');
  await assert.rejects(api.importSaves({selected:result.destination,dataDir:rose}),/different source/);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
test('does not replace current saves if readiness check fails',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'rose-import-'));
 try{const source=path.join(root,'old','saves'),data=path.join(root,'rose'),dest=path.join(data,'7952987A','saves');await fs.mkdir(path.join(source,'player'),{recursive:true});await fs.writeFile(path.join(source,'player','old'),'old');await fs.mkdir(dest,{recursive:true});await fs.writeFile(path.join(dest,'keep'),'keep');
  await assert.rejects(api.importSaves({selected:source,dataDir:data,checkReady:async()=>{throw Error('runtime is open')}}),/runtime is open/);assert.equal(await fs.readFile(path.join(dest,'keep'),'utf8'),'keep');
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
test('finds newer backup folders when legacy settings are missing',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'rose-find-'));
 try{for(const n of ['storage-100-old','storage-200-new'])await fs.mkdir(path.join(root,n,'vodka','7952987A','saves','player'),{recursive:true});
  const found=await api.candidates({appData:path.join(root,'app'),localAppData:path.join(root,'local'),storageRoots:[root]});
  assert.equal(found.length,2);assert.match(found[0],/storage-200-new/);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
