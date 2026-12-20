const fs = require('node:fs/promises');
const path = require('node:path');
const { checkHost } = require('./runtime-compatibility.cjs');

const GAMES = new Map([
  ['panty-party', { label: 'Panty Party', titleIds: new Set(['PPSA21004']) }],
  ['phantom-blade-zero', { label: 'Phantom Blade Zero', titlePattern: /Phantom\s*Blade\s*(?:Zero|0)/i }],
  ['demons-souls-ps5', { label: 'Demons Souls', titleIds: new Set(['PPSA01342']) }],
  ['astros-playroom', { label: 'Astros Playroom', titleIds: new Set(['PPSA01325']) }],
  ['wwe-2k26', { label: 'WWE 2K26', titleIds: new Set(['PPSA34299']) }],
  ['star-wars-galactic-racer', { label: 'Star Wars: Galactic Racer', titleIds: new Set(['PPSA28416']) }],
  ['gran-turismo-7', { label: 'Gran Turismo 7', titlePattern: /Gran\s*Turismo\s*7/i }],
  ['jak-lost-frontier', { label: 'Jak and Daxter: The Lost Frontier', acceptAnyPs5Title: true }],
  ['jak-precursor-legacy', { label: 'Jak and Daxter: The Precursor Legacy', acceptAnyPs5Title: true }],

  ['super-meat-boy-3d', { label: 'Super Meat Boy 3D', titleIds: new Set(['PPSA31162']) }],
  ['ufc-6', { label: 'EA SPORTS UFC 6', titlePattern: /UFC\s*6/i }],
  ['nba-2k24-next-gen', { label: 'NBA 2K24', acceptAnyPs5Title: true }],
  ['marvels-wolverine', { label: 'Marvel’s Wolverine', acceptAnyPs5Title: true }],
  ['ghost-of-yotei', { label: 'Ghost of Yōtei', acceptAnyPs5Title: true }],
  ['mlb-the-show-26', { label: 'MLB The Show 26', acceptAnyPs5Title: true }],
  ['nhl-27', { label: 'NHL 27', acceptAnyPs5Title: true }],
]);

async function validateDirectory(directory, id = 'ufc-6') {
  const game = GAMES.get(id);
  if (!game) throw Error('This game does not use the bundled PS5 runtime.');
  try {
    if (typeof directory !== 'string' || !path.isAbsolute(directory)) throw Error();
    const root = await fs.realpath(directory);
    const eboot = await fs.stat(path.join(root, 'eboot.bin'));
    const metadata = path.join(root, 'sce_sys', 'param.json');
    const info = await fs.stat(metadata);
    if (!eboot.isFile() || !info.isFile() || info.size > 1048576) throw Error();
    const param = JSON.parse(await fs.readFile(metadata, 'utf8'));
    const titles = Object.values(param.localizedParameters || {}).filter(value => value && typeof value === 'object').map(value => String(value.titleName || ''));
    if (!/^PPSA\d{5}$/.test(param.titleId || '') || (game.titleIds ? !game.titleIds.has(param.titleId) : !game.acceptAnyPs5Title && !titles.some(title => game.titlePattern.test(title)))) throw Error();
    return root;
  } catch {
    throw Error(game.acceptAnyPs5Title
      ? 'Choose a PS5 game folder containing eboot.bin and sce_sys/param.json.'
      : `Choose a ${game.label} PS5 game folder containing eboot.bin and sce_sys/param.json.`);
  }
}

function create({ runtimeRoot, userData, verifyHost = checkHost }) {
  const executable = () => path.join(runtimeRoot, 'kyty_emulator.exe');
  async function launchPlan(game) {
    if (!GAMES.has(game.id)) throw Error('This game does not use the bundled PS5 runtime.');
    verifyHost();
    const directory = await validateDirectory(game.gameDirectory, game.id);
    const exe = executable();
    await fs.access(exe);
    const cwd = path.join(userData, 'ps5-kyty', game.id);
    await fs.mkdir(cwd, { recursive: true });
    return { exe, cwd, windowsHide: true, args: ['--game', directory] };
  }
  return { executable, validateDirectory, launchPlan };
}

module.exports = { GAME_ID: 'ufc-6', supports: id => GAMES.has(id), create, validateDirectory };
