'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const games=new Set(['wall-e-wii','mario-party-9','wii-sports','wii-sports-resort-game','mysims-agents']);
const extensions=new Set(['.iso','.rvz','.wbfs','.gcz','.wia','.ciso','.wad']);
async function validateFile(file){try{if(typeof file!=='string'||!path.isAbsolute(file))throw Error();const real=await fs.realpath(file),stat=await fs.stat(real);if(stat.isFile()&&stat.size>0&&extensions.has(path.extname(real).toLowerCase()))return real}catch{}throw Error('Choose an existing Wii game file (.iso, .rvz, .wbfs, .gcz, .wia, .ciso or .wad).')}
function create({runtimeRoot,userData}){const executable=()=>path.join(runtimeRoot,'Dolphin.exe');async function launchPlan(game){if(!games.has(game.id))throw Error('This game does not use Dolphin.');const file=await validateFile(game.gameFile);await fs.access(executable());const profile=path.join(userData,'dolphin');await fs.mkdir(profile,{recursive:true});return {exe:executable(),cwd:runtimeRoot,args:['--batch','--exec',file,'--user',profile]}}return {executable,launchPlan}}
module.exports={supports:id=>games.has(id),validateFile,create};
