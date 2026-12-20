const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const run=promisify(execFile);
async function runtimeRunning(executable){
  const script="$p=Get-Process -Name 'ROSE-runtime' -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.Equals($env:NEXAVERSE_ROSE_EXE,[System.StringComparison]::OrdinalIgnoreCase) }; if ($p) { 'running' }";
  const {stdout}=await run('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout:10000,env:{...process.env,NEXAVERSE_ROSE_EXE:executable}});
  return stdout.trim()==='running';
}
function watch({child,executable,onStart,onStop,check=runtimeRunning,interval=3000,grace=15000,now=Date.now}){
 let open=true,closedAt=0,active=false,stopped=false,timer;
 child.once('exit',()=>{open=false;closedAt=now()});
 async function poll(){if(stopped)return;try{const running=await check(executable);if(running&&!active){active=true;await onStart()}else if(!running&&active){active=false;await onStop()}if(!open&&!running&&now()-closedAt>=grace){stopped=true;return}}catch{}if(!stopped){timer=setTimeout(poll,interval);timer.unref?.()}}
 poll();return ()=>{stopped=true;clearTimeout(timer)};
}
module.exports={watch,runtimeRunning};
