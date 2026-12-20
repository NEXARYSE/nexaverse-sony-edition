'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const DROP_HOME_ORDER=Object.freeze(['fastermp','sixm-win','gta-vi','bully','red-dead-redemption-2']);
const DROP_ORDER_VERSION=5;
const DEFAULT_HOME_ORDER=Object.freeze(['fastermp','sixm-win','gta-vi','bully','red-dead-redemption-2']);
const rank=new Map(DEFAULT_HOME_ORDER.map((id,index)=>[id,index]));
const playedAt=value=>Number.isFinite(value)&&value>0?value:0;
function recentFirst(items){return [...items].sort((a,b)=>playedAt(b.lastPlayed)-playedAt(a.lastPlayed)||(rank.get(a.id)??Number.MAX_SAFE_INTEGER)-(rank.get(b.id)??Number.MAX_SAFE_INTEGER));}
function create({statePath}){
 let statePromise;
 async function getState(){statePromise??=(async()=>{let state;try{state=JSON.parse(await fs.readFile(statePath,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;state={}}if(state.dropOrderVersion!==DROP_ORDER_VERSION){state={...state,sixmIntroducedAt:0,priorityAt:Date.now(),priorityOrder:[...DROP_HOME_ORDER],dropOrderVersion:DROP_ORDER_VERSION};await fs.mkdir(path.dirname(statePath),{recursive:true});const temp=statePath+'.'+process.pid+'.tmp';try{await fs.writeFile(temp,JSON.stringify(state));await fs.rename(temp,statePath)}finally{await fs.unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e})}}return state})().catch(e=>{statePromise=undefined;throw e});return statePromise}
 return {order:async items=>{const state=await getState();const introduced=playedAt(state.sixmIntroducedAt);const custom=Array.isArray(state.priorityOrder)?state.priorityOrder:[],priorityAt=playedAt(state.priorityAt),positions=new Map(custom.map((id,index)=>[id,index]));const effective=g=>Math.max(playedAt(g.lastPlayed),g.id==='sixm-gta-vi'?introduced:0,positions.has(g.id)?Math.max(0,priorityAt-positions.get(g.id)):0);return [...items].sort((a,b)=>effective(b)-effective(a)||(positions.get(a.id)??Number.MAX_SAFE_INTEGER)-(positions.get(b.id)??Number.MAX_SAFE_INTEGER)||(a.id==='sixm-gta-vi'?-1:b.id==='sixm-gta-vi'?1:0)||(rank.get(a.id)??Number.MAX_SAFE_INTEGER)-(rank.get(b.id)??Number.MAX_SAFE_INTEGER))}}
}
module.exports={DEFAULT_HOME_ORDER,DROP_HOME_ORDER,recentFirst,create};
