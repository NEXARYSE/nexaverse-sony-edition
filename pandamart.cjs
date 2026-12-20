const fs=require('node:fs/promises'), path=require('node:path'), crypto=require('node:crypto');
const DLL='phonemod-v5.2.dll', HASH='40237f4e7780f371169558e929d2dd57cc2eb8f6fe43a3e6f2c615ea339fc28c';
async function exists(p){try{await fs.access(p);return true}catch(e){if(e.code==='ENOENT')return false;throw e}}
async function hash(p){return crypto.createHash('sha256').update(await fs.readFile(p)).digest('hex')}
async function state(root,modsDir){const m=modsDir||path.join(root,'mods'),on=path.join(m,DLL),off=path.join(m,DLL+'.disabled');const a=await exists(on),b=await exists(off);if(a&&b)throw Error('Both enabled and disabled PandaMart plugins exist. Resolve the duplicate first.');if((a||b)&&await hash(a?on:off)!==HASH)throw Error('The existing PandaMart plugin is not the expected v5.2 file.');return {enabled:a,installed:a||b}}
async function copyCatalog(source,dest){await fs.mkdir(dest,{recursive:true});for(const e of await fs.readdir(source,{withFileTypes:true})){const a=path.join(source,e.name),b=path.join(dest,e.name);if(e.isDirectory())await copyCatalog(a,b);else if(e.isFile()){if(await exists(b)){if(await hash(a)!==await hash(b))throw Error('A different PandaMart catalog file already exists: '+b)}else await fs.copyFile(a,b,require('node:fs').constants.COPYFILE_EXCL)}else throw Error('Unexpected catalog entry.')}}

// Apply the launcher's free catalog to existing installs without resetting income or saves.
function freeKey(section,key){
 return ['vehicles','homes','garages','yachts','cruise_ship','fixtures','staff','bodyguards'].includes(section)
  || section==='businesses' && key.endsWith('_price')
  || section==='business_upgrades' && !['takings_rise_percent','night_safe_wait_days'].includes(key)
  || section==='operations' && key.endsWith('_price') && !key.endsWith('_sell_price')
  || section==='operation_upgrades' && !key.endsWith('_percent')
  || section==='empire' && ['equipment_price_percent','staff_price_percent','security_price_percent'].includes(key)
  || section==='bribes' && ['clear_wanted_one_star','look_away_price','clear_road_base_price','clear_road_price_per_metre','clear_road_most_price'].includes(key);
}
function freeConfig(original,template){
 const targets=new Map();let section='';
 for(const line of template.split(/\r?\n/)){const heading=line.match(/^\s*\[([^\]]+)\]/);if(heading){section=heading[1].toLowerCase();continue}const entry=line.match(/^\s*(\w+)\s*=/);if(entry&&freeKey(section,entry[1]))targets.set(section+'\0'+entry[1],{section,key:entry[1]});}
 if(!targets.size)throw Error('PandaMart free-price template is empty.');
 const seen=new Set();section='';
 let result=original.replace(/[^\r\n]+/g,line=>{const heading=line.match(/^\s*\[([^\]]+)\]/);if(heading){section=heading[1].toLowerCase();return line}const entry=line.match(/^(\s*)(\w+)(\s*=\s*)([^#;]*)(.*)$/);if(!entry)return line;const id=section+'\0'+entry[2];if(!targets.has(id))return line;seen.add(id);return entry[1]+entry[2]+entry[3]+'0'+entry[5];});
 const newline=original.includes('\r\n')?'\r\n':'\n';let lastSection='';
 for(const [id,entry] of targets){if(seen.has(id))continue;if(lastSection!==entry.section){result+=newline+'['+entry.section+']'+newline;lastSection=entry.section}result+=entry.key+' = 0'+newline;}
 return result;
}
async function migrateFreePrices(root,source,modsDir){
 const current=await state(root,modsDir);if(!current.installed)return false;
 const file=path.join(modsDir||path.join(root,'mods'),'pandamart.ini'),template=await fs.readFile(path.join(source,'pandamart.ini'),'utf8');
 const present=await exists(file),original=present?await fs.readFile(file,'utf8'):template;
 const updated=freeConfig(original,template);if(present&&updated===original)return false;
 if(present)await fs.copyFile(file,file+'.before-free-prices-'+crypto.randomUUID()+'.bak',require('node:fs').constants.COPYFILE_EXCL);
 const temporary=file+'.'+crypto.randomUUID()+'.tmp';
 try{await fs.writeFile(temporary,updated,{flag:'wx'});await fs.rename(temporary,file)}finally{await fs.rm(temporary,{force:true})}
 return true;
}

async function set(root,source,enable,options={}){if(typeof enable!=='boolean')throw Error('Choose on or off.');const mods=options.modsDir||path.join(root,'mods'),current=await state(root,mods);if(current.enabled===enable&&current.installed){if(enable)await migrateFreePrices(root,source,mods);return current;}if(enable){await fs.access(path.join(root,options.engine||'ROSE-runtime.exe'));await fs.mkdir(mods,{recursive:true});const conflicts=(await fs.readdir(mods).catch(e=>e.code==='ENOENT'?[]:Promise.reject(e))).filter(n=>/^phonemod.*\.(dll|asi)$/i.test(n)&&n.toLowerCase()!==DLL);if(conflicts.length)throw Error('Another PandaMart plugin is enabled: '+conflicts.join(', ')+'. Disable it first.');if(await hash(path.join(source,DLL))!==HASH)throw Error('PandaMart v5.2 package failed verification.');await copyCatalog(path.join(source,'catalog'),path.join(mods,'catalog'));if(!await exists(path.join(mods,'pandamart.ini')))await fs.copyFile(path.join(source,'pandamart.ini'),path.join(mods,'pandamart.ini'),require('node:fs').constants.COPYFILE_EXCL);if(current.installed)await fs.rename(path.join(mods,DLL+'.disabled'),path.join(mods,DLL));else await fs.copyFile(path.join(source,DLL),path.join(mods,DLL),require('node:fs').constants.COPYFILE_EXCL)}else if(current.enabled)await fs.rename(path.join(mods,DLL),path.join(mods,DLL+'.disabled'));if(enable)await migrateFreePrices(root,source,mods);return state(root,mods)}
module.exports={state,set,migrateFreePrices,freeConfig};
