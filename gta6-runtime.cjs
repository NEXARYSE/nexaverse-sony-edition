'use strict';
const fs = require('node:fs/promises');
const {createHash} = require('node:crypto');
const path = require('node:path');
const GAME_ID = 'gta-vi';
const graphics=require('./gta6-graphics-options.js');
const RENDER_RESOLUTIONS=graphics.resolutions;
const renderResolution=graphics.resolution;
// Fingerprint of the user's supported local Xbox image. No game bytes are bundled.
const REFERENCE = Object.freeze({name:'game_scarlett_master.exe', size:120181760,
  sha256:'e95020b2fa4a721db3df59fdecf75621730ac559d8835252f6c3b658d5a08993'});
function create({runtimeRoot, appData, localAppData = process.env.LOCALAPPDATA, reference = REFERENCE, probeGraphics, probeVram}) {
  let hardwareProbe;
  const checked = new Map();
  const currentRose = () => require('./rose-paths.cjs').paths(appData);
  const roseExecutable = () => currentRose().exe;
  const executable = roseExecutable;
  async function validateExecutable(file, {force = false} = {}) {
    if (typeof file !== 'string' || !path.isAbsolute(file) || path.basename(file).toLowerCase() !== reference.name)
      throw Error('Select the supported GTA VI Xbox game_scarlett_master.exe.');
    const real = await fs.realpath(file);
    if (path.basename(real).toLowerCase() !== reference.name) throw Error('Select the GTA VI Xbox executable itself.');
    const stat = await fs.stat(real);
    if (!stat.isFile() || stat.size !== reference.size) throw Error('This is not the supported GTA VI Xbox executable.');
    const key = [real, stat.size, stat.mtimeMs, stat.ctimeMs, stat.ino].join('|');
    if (!force && checked.has(key)) return checked.get(key);
    const handle = await fs.open(real, 'r');
    try {
      const header = Buffer.alloc(64); await handle.read(header,0,64,0);
      if (header.toString('ascii',0,2) !== 'MZ') throw Error('Invalid Xbox executable.');
      const at = header.readUInt32LE(60);
      if (at > stat.size-26) throw Error('Invalid Xbox executable header.');
      const pe = Buffer.alloc(26); await handle.read(pe,0,26,at);
      if (pe.readUInt32LE(0)!==0x4550 || pe.readUInt16LE(4)!==0x8664 || pe.readUInt16LE(24)!==0x20b)
        throw Error('Select a supported x64 Xbox executable.');
      const hash = createHash('sha256');
      for await (const block of handle.createReadStream({start:0,autoClose:false})) hash.update(block);
      if (hash.digest('hex') !== reference.sha256) throw Error('Unsupported GTA VI Xbox build. Select an unmodified supported executable.');
      const after = await handle.stat();
      if (after.size!==stat.size || after.mtimeMs!==stat.mtimeMs || after.ctimeMs!==stat.ctimeMs)
        throw Error('The executable changed during validation. Please link it again.');
    } finally { await handle.close(); }
    checked.clear(); checked.set(key,real);
    return real;
  }
  async function graphicsCapabilities(){return {dlss:false,frameGeneration:false,vSync:false,hdr:false};}
  async function libraryState(game) {
    try {
      const roseRoot=currentRose().root;
      const file=await validateExecutable(game.gtaXboxExecutable);
      for(const item of ['ROSE-runtime.exe','ROSE.exe','shader-replace','D3D12/D3D12Core.dll'])await fs.access(path.join(roseRoot,item));
      return {exe:roseExecutable(),gtaLinked:true,gtaXboxExecutable:file,gtaLinkError:'',gtaBackend:'rose',gtaSoftwareRenderer:false,gtaRenderResolution:renderResolution(game.gtaRenderResolution),gtaGraphics:graphics.normalize(game.gtaGraphics),gtaGraphicsCapabilities:await graphicsCapabilities()};
    } catch(error) {
      return {exe:undefined,gtaLinked:false,gtaLinkError:game.gtaXboxExecutable?error.message:'',gtaRenderResolution:renderResolution(game.gtaRenderResolution),gtaGraphics:graphics.normalize(game.gtaGraphics),gtaGraphicsCapabilities:await graphicsCapabilities()};
    }
  }
  async function launchPlan(game, {sixm=false} = {}) {
    if (game?.id !== GAME_ID) throw Error('NEXA GTA is restricted to GTA VI.');
    const file=await validateExecutable(game.gtaXboxExecutable,{force:true});
    const rosePaths=currentRose(),roseRoot=rosePaths.root;
    if(game.gtaRuntime==='rose'){
      for(const item of ['ROSE-runtime.exe','ROSE.exe','shader-replace','D3D12/D3D12Core.dll'])await fs.access(path.join(roseRoot,item));
      const selected=['menyoo','viemotes'].includes(game.gtaModMenu)?game.gtaModMenu:'off';
      const viEmotes=require('./gta6-vi-emotes.cjs'),viEmotesResource=path.join(path.dirname(runtimeRoot),'vi-emotes-v1.1.1');
      await viEmotes.prepare(roseRoot,viEmotesResource,false);
      if(!sixm || selected==='menyoo') await require('./gta6-optiscaler.cjs').deactivate(roseRoot);
      const menyoo=require('./gta6-menyoo.cjs');
      if(['menyoo','both'].includes(selected)){
        const current=await menyoo.status(roseRoot);
        if(!current.installed){if(current.active||current.disabled)throw Error('An unrecognized DXGI file is installed; cannot safely enable Menyoo.');const payload=await fs.readFile(path.join(__dirname,'assets','menyoo-v3.3.0.dll'));if(createHash('sha256').update(payload).digest('hex')!=='db6cc115088639d110e09212f567ccba3323722246f4a6ed9b6326685f01882e')throw Error('The bundled Menyoo update did not pass verification.');await fs.writeFile(path.join(roseRoot,'dxgi.nexaverse-disabled.dll'),payload,{flag:'wx'})}
        const menuData=require('./copy-packaged-dir.cjs'),menuSource=path.join(__dirname,'assets','nexaverse-menyooStuff'),menuTarget=path.join(roseRoot,'menyooStuff');try{await fs.access(menuTarget)}catch(e){if(e.code!=='ENOENT')throw e;await menuData.install(menuSource,menuTarget)}await menuData.repair(menuSource,menuTarget)
      }
      if(!sixm || selected==='menyoo' || (await menyoo.status(roseRoot)).installed)
        await menyoo.prepare(roseRoot,selected==='menyoo');
      
      
      if(!sixm) await viEmotes.prepare(roseRoot,viEmotesResource,selected==='viemotes');
      if(!sixm){
        const opti=require('./gta6-optiscaler.cjs');
        if(game.gtaOptiscalerEnabled===true){
          if(['menyoo','both'].includes(selected))throw Error('Turn Menyoo off before enabling OptiScaler.');
          await opti.activate(roseRoot,path.join(appData,'NEXA GTA','optiscaler-source'),path.join(roseRoot,'streamline'));
        }
      }
      const env={...process.env};
      for(const key of Object.keys(env))if(/^(LARP_|VICTORY_|XCL_|LEONIDA_)/.test(key))delete env[key];
      const launch=rosePaths.config.launch||{};
      env.LARP_RT='hardware';
      if(typeof launch.resolution==='string'&&launch.resolution!=='default')env.LARP_RESOLUTION=launch.resolution;
      env.LARP_ULTRAWIDE=launch.ultrawide?'1':'0';
      if(launch.perfOverlay)env.LARP_PERF_OVERLAY='1';
      if(launch.hidePipelineBanner)env.LARP_HIDE_PIPELINE_BANNER='1';
      if(launch.lazyPipelines)env.LARP_LAZY_PIPELINES='1';
      if(launch.subrenderWorkers>0)env.LARP_SUBRENDER_WORKERS=String(launch.subrenderWorkers);
      if(launch.dlssPreset&&launch.dlssPreset!=='default')env.LARP_DLSS_PRESET=launch.dlssPreset;
      if(launch.gameLanguage&&launch.gameLanguage!=='auto')env.LARP_GAME_LANGUAGE=launch.gameLanguage;
      if(launch.vsync)env.LARP_VSYNC='1';if(launch.allowTearing===false)env.LARP_NO_TEARING='1';
      if(launch.asyncCompute===false)env.LARP_ASYNC_COMPUTE='0';
      if(launch.weatherFix)env.LARP_WEATHER_FIX='1';if(launch.rainFix)env.LARP_RAIN_FIX='1';
      if(launch.dsTriggers===false)env.LARP_DS_TRIGGERS='0';if(launch.dsHaptics===false)env.LARP_DS_HAPTICS='0';
      if(rosePaths.config.paths?.bindings)env.LARP_MNK_BINDINGS=rosePaths.config.paths.bindings;
      const owned=[launch.ultimateEdition?'9PN4LLBR8RCH':'',launch.viceCityPack?'9PLVSSH8849X':''].filter(Boolean);if(owned.length)env.LARP_OWNED=owned.join(',');
      env.LARP_DATA_DIR=rosePaths.data;env.LARP_CACHE_DIR=rosePaths.cache;env.LARP_OVERLAY_THEME='ember;bg=#170a12;bg-elevated=#24101c;surface=#301522;surface-hover=#452033;border=#593043;border-strong=#8a4a64;fg=#fff1f4;fg-muted=#d3aebc;fg-subtle=#ae8595;accent=#dfa691;accent-fg=#210915;ok=#4ade80;warn=#efd09f;danger=#f87171';
      for(const [key,part] of [['LARP_DLSS_PATH','dlss'],['LARP_STREAMLINE_DIR','streamline'],['LARP_FSR_PATH','fsr'],['LARP_XESS_PATH','xess']]){try{await fs.access(path.join(roseRoot,part));env[key]=path.join(roseRoot,part)}catch(e){if(e.code!=='ENOENT')throw e}}
      await fs.mkdir(env.LARP_DATA_DIR,{recursive:true});await fs.mkdir(env.LARP_CACHE_DIR,{recursive:true});
      const roseOptions=await require('./rose-settings.cjs').read(path.join(env.LARP_DATA_DIR,'7952987A','settings.ini'));
      if(roseOptions.resolution&&roseOptions.resolution!=='default')env.LARP_RESOLUTION=roseOptions.resolution;
      if(roseOptions.ultrawide==='on'||roseOptions.ultrawide==='off')env.LARP_ULTRAWIDE=roseOptions.ultrawide==='on'?'1':'0';
      if(!sixm && game.gtaNexaAnimeEnabled===true){
        if(game.gtaRoseLaunchMode==='native')throw Error('NEXA ANIME requires Launch through NEXAVERSE. Change the ROSE launch option in GTA VI settings.');
        const anime=await require('./nexa-anime.cjs').prepare(appData,roseRoot,env);
        return {exe:anime.exe,args:['run',file,'--execute','--console',game.gtaConsoleProfile==='series-x'?'series-x':'series-s'],cwd:anime.cwd,env,windowsHide:false};
      }
      if(!sixm && game.gtaRoseLaunchMode==='native'){
        // ROSE owns its own configuration. Do not overwrite settings held by an open ROSE window.
        return {exe:rosePaths.launcher,args:[],cwd:roseRoot,env,windowsHide:false,roseLauncher:true};
      }
      return {exe:roseExecutable(),args:['run',file,'--execute','--console',game.gtaConsoleProfile==='series-x'?'series-x':'series-s'],cwd:roseRoot,env,windowsHide:false};
    }
    throw Error('Only the ROSE runtime is available.');
  }
  return {executable,validateExecutable,libraryState,launchPlan,graphicsCapabilities};
}
module.exports={GAME_ID,REFERENCE,RENDER_RESOLUTIONS,renderResolution,create};
