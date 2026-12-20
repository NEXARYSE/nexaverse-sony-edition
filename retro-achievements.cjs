'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
function create({app,safeStorage,fetchImpl=globalThis.fetch}){
 const file=()=>path.join(app.getPath('userData'),'retro-achievements-key.bin');let cache=new Map();
 async function key(){try{if(!safeStorage.isEncryptionAvailable())return null;return safeStorage.decryptString(await fs.readFile(file()))}catch{return null}}
 async function status(){return {linked:Boolean(await key())}}
 async function save(value){if(typeof value!=='string'||!/^[A-Za-z0-9]{20,128}$/.test(value))throw Error('Enter a valid RetroAchievements web API key.');if(!safeStorage.isEncryptionAvailable())throw Error('Windows credential encryption is unavailable.');await fs.mkdir(app.getPath('userData'),{recursive:true});await fs.writeFile(file(),safeStorage.encryptString(value));cache.clear();return {linked:true}}
 async function clear(){await fs.rm(file(),{force:true});cache.clear();return {linked:false}}
 async function list(source){const match=/^https:\/\/retroachievements\.org\/game\/(\d+)$/.exec(source||'');if(!match)return null;const token=await key();if(!token)return null;const id=Number(match[1]),old=cache.get(id);if(old&&old.until>Date.now())return old.value;
  const url=new URL('https://retroachievements.org/API/API_GetGameExtended.php');url.searchParams.set('i',String(id));url.searchParams.set('y',token);
  let response;try{response=await fetchImpl(url,{signal:AbortSignal.timeout(15000)})}catch{throw Error('Could not contact RetroAchievements. Please try again.')};if(!response.ok)throw Error(response.status===401?'RetroAchievements rejected the API key. Check it in Settings.':'Could not load this RetroAchievements list.');
  let data;try{data=await response.json()}catch{throw Error('RetroAchievements returned an invalid response.')};if(Number(data?.ID)!==id)throw Error('RetroAchievements returned an unexpected game.');if(!data.Achievements&&Number(data.NumAchievements)===0)return null;if(!data.Achievements||typeof data.Achievements!=='object')throw Error('RetroAchievements returned an incomplete list.');
  const trophies=Object.values(data.Achievements).filter(x=>x&&x.Title&&String(x.ID||'').match(/^\d+$/)).map(x=>({id:'retro-'+x.ID,name:String(x.Title),description:String(x.Description||''),tier:'retro',source}));if(!trophies.length)return null;
  const value={title:String(data.Title||'Community achievements'),source,trophies,retroAchievements:true,steamSupported:false,progress:null};cache.set(id,{until:Date.now()+3600000,value});return value;
 }
 return {status,save,clear,list};
}
module.exports={create};
