'use strict';
// Header layout/checksum: GTA VI Save Tools (Twiggy4K) and SumoNoir Achievements, MIT.
// See THIRD_PARTY_GTA_SAVE_NOTICE.txt. The percentage is story progress, not trophy progress.
const fs=require('node:fs/promises'),path=require('node:path');
function parseHeader(b){
 if(!Buffer.isBuffer(b)||b.length<0x170||b.toString('ascii',0,4)!=='ASAV')return null;
 let sum=0x4bf672ed;
 for(let i=0;i<0x170;i++){const n=i>=0x160&&i<0x164?0:b.readInt8(i);sum=(sum+n)>>>0;sum=(sum+(sum<<10))>>>0;sum=(sum^(sum>>>6))>>>0}
 sum=(sum+(sum<<3))>>>0;sum=(sum^(sum>>>11))>>>0;sum=(sum+(sum<<15))>>>0;
 if(sum!==b.readUInt32LE(0x160))return null;
 const percent=b.readFloatLE(0x158);return Number.isFinite(percent)&&percent>=0&&percent<=100?percent:null;
}
async function newest(files){
 const slots=new Map();
 for(const f of files){if(path.basename(f.path)!=='0')continue;const version=/^v(\d+)$/.exec(path.basename(path.dirname(f.path)));const slot=path.dirname(path.dirname(f.path));if(!version||!/^SARC\d{4}~[^/\\]+$/i.test(path.basename(slot)))continue;const v=Number(version[1]);if(!Number.isSafeInteger(v))continue;const prior=slots.get(slot);if(!prior||v>prior.version)slots.set(slot,{...f,version:v})}
 const newest=[...slots.values()].sort((a,b)=>b.modified-a.modified);
 for(const f of newest){let h;try{h=await fs.open(f.path,'r');const b=Buffer.alloc(0x170);const {bytesRead}=await h.read(b,0,b.length,0);if(bytesRead!==b.length)continue;const percent=parseHeader(b);if(percent!==null)return {percent,modified:f.modified}}catch{}finally{await h?.close().catch(()=>{})}}
 return null;
}
module.exports={parseHeader,newest};
