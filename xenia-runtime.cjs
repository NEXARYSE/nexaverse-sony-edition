'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const games=new Set(['nba-street-homecourt','fuzion-frenzy-2','blitz-the-league-ii','skylanders-giants','skylanders-spyros-adventure','banjo-kazooie-nuts-bolts','ncaa-football-14']);
async function validateFile(file){try{if(typeof file!=='string'||!path.isAbsolute(file))throw Error();const real=await fs.realpath(file),stat=await fs.stat(real);if(stat.isFile()&&stat.size>0&&['.iso','.xex'].includes(path.extname(real).toLowerCase()))return real}catch{}throw Error('Choose an Xbox 360 game file (.iso or .xex).')}
function create({runtimeRoot,userData}){const executable=()=>path.join(runtimeRoot,'xenia_canary.exe');async function launchPlan(game){if(!games.has(game.id))throw Error('This game does not use Xenia.');const file=await validateFile(game.gameFile);await fs.access(executable());const cwd=path.join(userData,'xenia');await fs.mkdir(cwd,{recursive:true});return {exe:executable(),cwd,args:[file]}}return {executable,launchPlan}}
module.exports={supports:id=>games.has(id),validateFile,create};
