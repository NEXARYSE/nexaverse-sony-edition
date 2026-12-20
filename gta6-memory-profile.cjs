'use strict';

const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const os=require('node:os');
const run=promisify(execFile);

const LOW_VRAM_MAX_MB=6656;
const EIGHT_GB_MIN_MB=7168;
const EIGHT_GB_MAX_MB=9216;
// A 32 GB Windows system normally reports slightly under 32 GiB.  Keep this
// profile off 24 GB-class machines, where its larger working sets can crowd
// the OS cache and cause paging during texture streaming.
const THIRTY_TWO_GB_MIN_BYTES=28*1024**3;

function profileForCapacity(vramMB,ramBytes=os.totalmem()){
  return Number.isFinite(vramMB)&&vramMB>0&&vramMB<=LOW_VRAM_MAX_MB
    ? {name:'6gb-16gb',settings:require('./gta6-profile-6gb.json')}
    : Number.isFinite(vramMB)&&vramMB>=EIGHT_GB_MIN_MB&&vramMB<=EIGHT_GB_MAX_MB&&Number.isFinite(ramBytes)&&ramBytes>=THIRTY_TWO_GB_MIN_BYTES
      ? {name:'8gb-32gb',settings:require('./gta6-profile-8gb.json')}
    : {name:'standard',settings:{}};
}

function profileForVramMB(vramMB){return profileForCapacity(vramMB);}

async function detectVramMB(executor=run){
  const forced=Number(process.env.NEXA_GTA_FORCE_VRAM_MB);
  if(Number.isFinite(forced)&&forced>0)return Math.floor(forced);
  // Win32_VideoController.AdapterRAM is commonly capped at 4 GiB by modern
  // NVIDIA drivers. Prefer the driver's own reported budget where available.
  try{
    const {stdout}=await executor('nvidia-smi.exe',['--query-gpu=memory.total','--format=csv,noheader,nounits'],{windowsHide:true,timeout:5000,maxBuffer:1024*1024});
    const values=String(stdout).split(/\r?\n/).map(value=>Number(value.trim())).filter(value=>Number.isFinite(value)&&value>0);
    if(values.length)return Math.floor(Math.max(...values));
  }catch{}
  try{
    const script="Get-CimInstance Win32_VideoController | ForEach-Object {[pscustomobject]@{ram=[double]$_.AdapterRAM}} | ConvertTo-Json -Compress";
    const {stdout}=await executor('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout:5000,maxBuffer:1024*1024});
    const rows=JSON.parse(String(stdout).trim()||'[]');
    const values=(Array.isArray(rows)?rows:[rows]).map(row=>Number(row?.ram)/1048576).filter(value=>Number.isFinite(value)&&value>0);
    return values.length?Math.floor(Math.max(...values)):0;
  }catch{return 0;}
}

async function select(executor){
  const vramMB=await detectVramMB(executor);
  const ramBytes=os.totalmem();
  return {...profileForCapacity(vramMB,ramBytes),vramMB,ramBytes};
}

module.exports={LOW_VRAM_MAX_MB,EIGHT_GB_MIN_MB,EIGHT_GB_MAX_MB,THIRTY_TWO_GB_MIN_BYTES,profileForCapacity,profileForVramMB,detectVramMB,select};
