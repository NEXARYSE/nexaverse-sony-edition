'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),constants=require('node:fs').constants;
const PROXY='xinput1_4.dll',DISABLED='xinput1_4.nexaverse-vi-emotes.disabled',MARKER='.nexaverse-vi-emotes.json',EXPECTED='77c17016cb5f6b8a5471cb9aa0038cbc3bd da3f45cfc88411ea751ba3d1bd28c'.replace(/ /g,'');
async function hash(file){try{return crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex')}catch(e){if(e.code==='ENOENT')return null;throw e}}
async function prepare(root,resource,enable){
 const active=path.join(root,PROXY),disabled=path.join(root,DISABLED),marker=path.join(root,MARKER);let owned=false;
 try{owned=JSON.parse(await fs.readFile(marker,'utf8')).version===1}catch(e){if(e.code!=='ENOENT')throw Error('Cannot read VI Emotes installation record.');}
 const live=await hash(active),parked=await hash(disabled);if(parked&&parked!==EXPECTED)throw Error('The disabled VI Emotes loader has changed; inspect it before continuing.');
 if(!enable){if(owned&&live===EXPECTED){if(parked)throw Error('Duplicate VI Emotes loaders found; inspect the runtime folder.');await fs.rename(active,disabled)}else if(owned&&live&&!parked)throw Error('The VI Emotes loader was replaced by another file; inspect xinput1_4.dll.');return}
 if(live&&(!owned||live!==EXPECTED))throw Error('VI Emotes needs xinput1_4.dll, which is already used by another mod. Turn that mod off first.');
 if(!owned&&parked)throw Error('Found an unmanaged VI Emotes loader; inspect the runtime folder.');
 const manifest=JSON.parse(await fs.readFile(path.join(resource,'manifest.json'),'utf8'));if(manifest.version!=='1.1.1'||!Array.isArray(manifest.files))throw Error('The VI Emotes package is invalid.');
 if(await hash(path.join(resource,'payload',PROXY))!==EXPECTED)throw Error('The bundled VISE loader failed verification.');
 for(const f of manifest.files){if(typeof f.path!=='string'||!f.path||path.isAbsolute(f.path)||f.path.split(/[\\/]/).some(x=>!x||x==='.'||x==='..'))throw Error('Invalid VI Emotes package path.');if(f.path===PROXY)continue;const src=path.join(resource,'payload',f.path),dst=path.join(root,f.path);if(await hash(src)!==f.sha256)throw Error('A VI Emotes package file failed verification: '+f.path);const existing=await hash(dst);if(existing&&existing!==f.sha256){if(f.path.toLowerCase()==='vise.ini')continue;throw Error('VI Emotes conflicts with an existing file: '+dst)}}
 for(const f of manifest.files){if(f.path===PROXY)continue;const src=path.join(resource,'payload',f.path),dst=path.join(root,f.path);if(!await hash(dst)){await fs.mkdir(path.dirname(dst),{recursive:true});await fs.copyFile(src,dst,constants.COPYFILE_EXCL)}}
 if(!owned)await fs.writeFile(marker,JSON.stringify({version:1,mod:'VI Emotes 1.1.1',vise:'0.6.2'}),{flag:'wx'});
 if(!live){if(parked)await fs.rename(disabled,active);else await fs.copyFile(path.join(resource,'payload',PROXY),active,constants.COPYFILE_EXCL)}
}
module.exports={prepare};
