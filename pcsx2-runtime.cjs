'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
async function validateFile(file){try{if(typeof file!=='string'||!path.isAbsolute(file))throw Error();const real=await fs.realpath(file),stat=await fs.stat(real);if(stat.isFile()&&stat.size>0&&['.iso','.bin','.chd','.cso','.zso','.gz'].includes(path.extname(real).toLowerCase()))return real}catch{}throw Error('Choose an existing PS2 game file (.iso, .bin, .chd, .cso, .zso or .gz).')}
function create({runtimeRoot,userData}){
 const executable=()=>path.join(runtimeRoot,'pcsx2-qt.exe');
 async function launchPlan(game){
  await fs.access(executable());const data=path.join(userData,'pcsx2'),bios=path.join(data,'bios'),inis=path.join(data,'inis');await fs.mkdir(bios,{recursive:true});await fs.mkdir(inis,{recursive:true});
  const name='SCPH-39001_BIOS_V7_USA_160.BIN',target=path.join(bios,name);
  try{await fs.copyFile(path.join(runtimeRoot,'bundled-bios',name),target,require('node:fs').constants.COPYFILE_EXCL)}catch(e){if(e.code!=='EEXIST')throw e}
  const settings=path.join(inis,'PCSX2.ini');try{await fs.writeFile(settings,'[UI]\nSetupWizardIncomplete = false\n\n[Filenames]\nBIOS = '+name+'\n',{flag:'wx'})}catch(e){if(e.code!=='EEXIST')throw e}
  const args=['-datapath',data];if(['eragon','star-wars-revenge-of-the-sith','the-warriors-ps2','simpsons-hit-run','ultimate-spider-man-ps2','twisted-metal-black','nba-street-v3','guitar-hero-ii'].includes(game?.id))args.push('-batch','--',await validateFile(game.gameFile));return {exe:executable(),cwd:runtimeRoot,args};
 }
 return {executable,launchPlan};
}
module.exports={create,validateFile,supports:id=>['eragon','star-wars-revenge-of-the-sith','the-warriors-ps2','simpsons-hit-run','ultimate-spider-man-ps2','twisted-metal-black','nba-street-v3','guitar-hero-ii'].includes(id)};
