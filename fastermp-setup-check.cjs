const m=require('./fastermp-runtime.cjs'),path=require('node:path');const rose=require('./rose-paths.cjs').paths(process.env.APPDATA);
const plan={exe:rose.exe,env:{LARP_DATA_DIR:rose.data,LARP_CACHE_DIR:rose.cache}};
m.install({resources:path.join(process.env.LOCALAPPDATA,'Programs','nexaverse-sony-edition','resources'),userData:path.join(process.env.APPDATA,'nexaverse-sony-edition'),plan,gameFile:'D:\\GTA\\game_scarlett_master.exe',runtime:'rose'}).then(()=>console.log('FasterMP setup completed for ROSE.')).catch(e=>{console.error(e.message);process.exitCode=1});
