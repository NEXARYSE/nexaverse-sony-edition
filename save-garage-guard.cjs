'use strict';
const ids=['gta-vi','fastermp','sixm-gta-vi'];
function busy(sessions,launching){return ids.some(id=>sessions.has(id)||launching.has(id))}
async function requireEditorMayOpen({sessions,launching,checkRuntime}){if(busy(sessions,launching))throw Error('Close GTA VI before opening Save Garage.');if(await checkRuntime())throw Error('Close GTA VI before opening Save Garage.');if(busy(sessions,launching))throw Error('Close GTA VI before opening Save Garage.')}
function requireGameMayStart(saveGarage){if(saveGarage.isOpen())throw Error('Close Save Garage before starting GTA VI or multiplayer.')}
module.exports={requireEditorMayOpen,requireGameMayStart};
