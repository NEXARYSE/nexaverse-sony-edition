'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
async function apply(env,settingsDir){
 let mode='off';
 try {const options=JSON.parse(await fs.readFile(path.join(settingsDir,'nexaverse-rose-options.json'),'utf8'));if(options.rtMode==='hardware')mode='hardware';}
 catch(e){if(e.code!=='ENOENT')throw e;}
 env.LARP_RT=mode;
}
module.exports={apply};
