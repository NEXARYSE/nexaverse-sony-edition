'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const mapping=require('./gta6-achievement-map.json');
const digest='f26211c073f4ac34e452f640e9deab5024c06100c63424a7f7d1ad1ab87ba79a';
async function prepare({runtimeDir,source}){
 try{
  const binary=await fs.readFile(source);if(crypto.createHash('sha256').update(binary).digest('hex')!==digest)throw Error('Achievement tracker did not match the expected release.');
  const mods=path.join(runtimeDir,'mods');await fs.mkdir(mods,{recursive:true});const names=await fs.readdir(mods);
  if(names.some(n=>n.toLowerCase()==='achievements.dll'||n.toLowerCase()==='nexaverse-sumonoir-achievements.dll'))return {status:'present'};
  await fs.writeFile(path.join(mods,'NEXAVERSE-SumoNoir-Achievements.dll'),binary,{flag:'wx'});return {status:'installed'};
 }catch(e){if(e.code==='EEXIST')return {status:'present'};return {status:'unavailable'}}
}
async function prepareOneSession({runtimeDir,source}){const target=path.join(runtimeDir,'mods','NEXAVERSE-SumoNoir-Achievements.dll');let existing=null;try{existing=crypto.createHash('sha256').update(await fs.readFile(target)).digest('hex')}catch(e){if(e.code!=='ENOENT')throw e}if(existing&&existing!==digest)throw Error('The tracker file was changed; remove or restore it before tracking.');if(!existing){const binary=await fs.readFile(source);if(crypto.createHash('sha256').update(binary).digest('hex')!==digest)throw Error('The tracker did not pass verification.');await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,binary,{flag:'wx'})}return target}
async function removeOneSession(target){try{const bytes=await fs.readFile(target);if(crypto.createHash('sha256').update(bytes).digest('hex')!==digest)throw Error('The tracker file changed and was not removed.');await fs.unlink(target);return true}catch(e){if(e.code==='ENOENT')return false;throw e}}
function parse(text,trophies){
 if(typeof text!=='string'||text.length>65536||!/^#\s*id\s+percent\s+unlocked_unix\s*$/m.test(text))return null;
 const byId=new Map(trophies.map(t=>[t.id,t])),allowed=new Map();
 for(const item of mapping){const t=byId.get(item.trophyId);if(!t||t.name!==item.trophyName)return null;allowed.set(item.achievementId,item.trophyId)}
 const earned={},seen=new Set();
 for(const line of text.split(/\r?\n/)){const trimmed=line.trim();if(!trimmed||trimmed.startsWith('#'))continue;const m=/^(\d+)\s+(\d+)\s+(\d+)$/.exec(trimmed);if(!m)return null;const id=Number(m[1]),pct=Number(m[2]),timestamp=Number(m[3]);if(!Number.isSafeInteger(id)||!Number.isSafeInteger(timestamp)||pct>100||seen.has(id))return null;seen.add(id);if(allowed.has(id)&&pct===100&&timestamp>0)earned[allowed.get(id)]={source:'gta-local',unlockedAt:timestamp};}
 const tiers={platinum:0,gold:0,silver:0,bronze:0};for(const t of trophies)if(earned[t.id]&&Object.hasOwn(tiers,t.tier))tiers[t.tier]++;
 const count=Object.keys(earned).length;return {status:'ready',source:'gta-local',earned,mapped:[],count,total:trophies.length,percent:trophies.length?Math.floor(count/trophies.length*100):0,tiers,steamAchievements:0,xboxAchievements:0,trophyCount:count,checkedAt:Date.now()};
}
async function get({appData,backend,trophies}){
 const file=path.join(require('./rose-storage.cjs').dataDir(appData),'achievements','progress.txt');
 try{const info=await fs.stat(file);if(!info.isFile()||info.size>65536)return null;return parse(await fs.readFile(file,'utf8'),trophies)}catch{return null}
}
async function enrich(games,appData){const game=games.find(g=>g.id==='gta-vi');if(!game)return games;const trophies=require('./trophies.json')['gta-vi']?.trophies||[];const local=await get({appData,backend:game.gtaBackend,trophies});return local?games.map(g=>g.id==='gta-vi'?{...g,trophySummary:local}:g):games}
module.exports={prepare,prepareOneSession,removeOneSession,parse,get,enrich,digest};
