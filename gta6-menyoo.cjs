'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const expected='db6cc115088639d110e09212f567ccba3323722246f4a6ed9b6326685f01882e';
const newer='2171371d1ef68fa8074c2bdba051c9a6c376fdfa2b925f37c7b477bce5195b79';
const binary=path.join(__dirname,'assets','menyoo-v3.3.0.dll');
async function hash(file){try{return crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex')}catch(e){if(e.code==='ENOENT')return null;throw e}}
const recognized=h=>h===expected||h===newer;
async function status(bin){const active=await hash(path.join(bin,'dxgi.dll')),disabled=await hash(path.join(bin,'dxgi.nexaverse-disabled.dll'));return {active,disabled,installed:recognized(active)||recognized(disabled)};}
async function prepare(bin,enabled){
 const active=path.join(bin,'dxgi.dll'),disabled=path.join(bin,'dxgi.nexaverse-disabled.dll');
 const s=await status(bin);
 if((s.active&&!recognized(s.active))||(s.disabled&&!recognized(s.disabled)))throw Error('An unrecognized DXGI file is installed; cannot safely change the mod menu.');
 if(s.active&&s.disabled)throw Error('Multiple Menyoo files found; cannot safely change the mod menu.');
 let current=s.active?active:s.disabled?disabled:null, h=s.active||s.disabled;
 if(!current&&!enabled)return;
 const payload=await fs.readFile(binary);
 if(crypto.createHash('sha256').update(payload).digest('hex')!==expected)throw Error('The bundled Menyoo file did not pass verification.');
 if(!current){current=disabled;await fs.writeFile(current,payload,{flag:'wx'});}
 else if(h===newer){if(await hash(current)!==newer)throw Error('The Menyoo file changed during the rollback.');await fs.writeFile(current,payload);}
 const target=enabled?active:disabled;
 if(current!==target)await fs.rename(current,target);
}
module.exports={status,prepare};
