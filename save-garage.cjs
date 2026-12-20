const {spawn}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const net=require('node:net');
const path=require('node:path');
const fs=require('node:fs/promises');

exports.create=({BrowserWindow,app,parent})=>{
 let window,child,opening;
 async function port(){return new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p))})})}
 async function open(runtime){
  if(window&&!window.isDestroyed()){window.show();window.focus();return}
  if(opening)return opening;
  opening=(async()=>{
   const root=app.isPackaged?path.join(process.resourcesPath,'save-garage'):path.join(__dirname,'..','SaveGarage');
   const python=path.join(root,'app','python','python.exe'),main=path.join(root,'app','engine','main.py');
   try{await Promise.all([fs.access(python),fs.access(main)])}catch{throw Error('Save Garage is not installed. Reinstall the launcher to restore it.')}
   const n=await port(),token=randomBytes(32).toString('hex');
   const runtimeFolder='vodka';
   const saveData=require('./rose-storage.cjs').dataDir(app.getPath('appData'));
   child=spawn(python,[main,'--no-browser','--port',String(n)],{cwd:path.join(root,'app'),windowsHide:true,stdio:['pipe','ignore','ignore'],env:{...process.env,SAVEGARAGE_DESKTOP:'1',SAVEGARAGE_HOST:'127.0.0.1',SAVEGARAGE_PORT:String(n),SAVEGARAGE_TOKEN:token,SAVEGARAGE_LIFELINE:'stdin',SAVEGARAGE_NO_BROWSER:'1',SAVEGARAGE_ROSE_ONLY:'1',LARP_DATA_DIR:saveData}});
   let failed=false;child.once('error',()=>{failed=true});child.once('exit',()=>{failed=true});
   const endpoint=`http://127.0.0.1:${n}`;let ready=false;
   for(let i=0;i<100&&!failed;i++){try{const r=await fetch(endpoint+'/api/state',{headers:{'X-SaveGarage-Token':token},signal:AbortSignal.timeout(500)});if(r.ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}
   if(!ready){child?.kill();child=null;throw Error('Save Garage could not start. Please try again.')}
   // Open a supported save only in the newly started, empty editor session.
   let loaded=false;
   try{
    const headers={'X-SaveGarage-Token':token,'Content-Type':'application/json',Origin:endpoint};
    const status=await (await fetch(endpoint+'/api/vodka/status',{headers})).json();
    const folder=(status.folders||[]).find(f=>path.normalize(f.path).toLowerCase()===path.normalize(saveData).toLowerCase());
    const save=(folder?.saves||[]).filter(s=>s.supported).sort((a,b)=>(b.time||0)-(a.time||0))[0];
    if(status.keys&&save){const response=await fetch(endpoint+'/api/vodka/open',{method:'POST',headers,body:JSON.stringify({root:folder.path,provider:save.provider,slot:save.slot})});loaded=response.ok}
   }catch{}
   window=new BrowserWindow({width:1280,height:850,minWidth:780,minHeight:600,title:'Save Garage',icon:path.join(__dirname,'assets','save-garage-window.ico'),autoHideMenuBar:true,parent:parent(),show:false,backgroundColor:'#0e0a22',webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}});
   const w=window;w.webContents.setWindowOpenHandler(({url})=>{if(/^https:\/\//i.test(url))require('electron').shell.openExternal(url);return {action:'deny'}});
   w.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith(endpoint+'/'))event.preventDefault()});
   w.once('ready-to-show',()=>w.show());w.on('closed',()=>{if(window===w)window=null;child?.stdin?.end();child=null});
   try{await w.loadURL(endpoint+'/?sg_token='+token);return {loaded}}catch(error){w.destroy();child?.stdin?.end();child=null;throw error}
  })().finally(()=>{opening=null});return opening;
 }
 return {open,isOpen:()=>Boolean(opening||(window&&!window.isDestroyed())),close:()=>{child?.stdin?.end();child=null}};
};
