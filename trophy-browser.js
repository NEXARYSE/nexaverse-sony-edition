const sonyTrophyBrowser = (() => {
  async function showGameTrophies(game,options={}) {
    const readOnly=options.readOnly===true;
    const root = modal(game.name + (game.xboxAchievements?' · Xbox achievements':' · Trophies'));
    document.querySelector('#panel').classList.add('trophy-dialog');
    const data = await api.trophyList(game.id);if(readOnly)data.progress=null;
    if(data.pending){paragraph(root,data.pendingReason||'The in-app trophy list is not available yet.');if(data.source){const link=block('button','trophy-source','View achievement source');link.onclick=()=>api.openTrophySource(game.id);root.append(link)}return;}
    if (!root.isConnected) return;
    const counts = block('div', 'profile-small-tiers');
    for (const tier of (data.xboxAchievements?(data.trophies.some(t=>t.tier==='steam')?['xbox','steam']:['xbox']):data.retroAchievements?['retro']:data.nintendoAchievements?['nintendo']:['platinum', 'gold', 'silver', 'bronze'])) {
      const item = block('div');
      item.append(image('assets/trophy-' + tier + (tier==='steam'?'.webp':(tier==='retro'||tier==='xbox')?'.svg':'.png'), tier + ' trophy'), block('span', '', data.trophies.filter(t => t.tier === tier).length));
      counts.append(item);
    }
    root.append(counts);
    if(!data.listNotice&&/^https:\/\/(?:www\.)?(?:pstrophytracker\.com|playstationtrophies\.org|psnprofiles\.com)\//.test(data.source||''))paragraph(root,'PlayStation trophy list · Requirements and availability may differ on other platforms.','profile-muted');
    if(data.listNotice)paragraph(root,data.listNotice,'profile-muted');
    const progressSummary=paragraph(root, data.xboxAchievements?'Xbox reference and Steam achievements · '+data.trophies.length+' entries. '+(data.progress?.source==='steam'?'Steam matches · '+data.progress.count+' earned; Xbox account progress is not verified.':'Earned status has not been verified.'):data.retroAchievements?'RetroAchievements community set · '+data.trophies.length+' challenges. Earned status has not been verified.':data.nintendoAchievements?'Community achievements from Completionism.ca · '+data.trophies.length+' challenges. Earned status has not been verified.':'PlayStation trophies · ' + data.trophies.length + ' entries. '+(data.progress?(data.progress.source==='gta-local'?'Game-reported achievements · '+data.progress.count+' earned. Local tracker data is not verified by PlayStation.':'Steam verified matches · '+data.progress.count+' earned · '+data.progress.mapped.length+' matched. These are NEXAVERSE imports, not changes to your PlayStation account.'):'Earned status has not been verified.'));
    const source = block('button', 'trophy-source', 'View original achievement source');
    source.onclick = () => api.openTrophySource(game.id);
    root.append(source);if(data.playstationSource){const ps=block('button','trophy-source','View achievement source');ps.onclick=()=>api.openTrophySource(game.id,'playstation');root.append(ps)}
    const status = block('div', 'save-monitor-status'); root.append(status);
    async function check(force) {
      const state = await api.saveStatus(game.id, force);
      if (!status.isConnected) return;
      status.replaceChildren();
      paragraph(status, state.message);
      if (state.checkedAt) paragraph(status, 'Last checked: ' + new Date(state.checkedAt).toLocaleTimeString() + ' · ' + state.candidates + ' save candidates');
      if (state.limited) paragraph(status, 'Scan limit reached. Choose the specific save folder for a focused check.');
      if (state.unreadable) paragraph(status, 'Some files could not be read. Close the game and check again.');
      if(game.id==='gta-vi'&&!readOnly){const latest=await api.trophyList(game.id);if(!status.isConnected)return;data.progress=latest.progress;if(data.progress?.source==='gta-local')progressSummary.textContent='PlayStation trophies · '+data.trophies.length+' trophies. Game-reported · '+data.progress.count+' earned locally; not verified by PlayStation.';renderList()}
    }
    const controls = block('div', 'trophy-save-controls');
    if(!readOnly&&game.id==='gta-vi'&&game.gtaBackend==='rose'){const trackLabel=document.createElement('label');trackLabel.className='trophy-session-tracking';trackLabel.textContent='Track trophies for next game session ';const track=document.createElement('select');track.setAttribute('aria-label','Track trophies for next game session');for(const [value,label] of [['off','Off'],['on','On']]){const option=document.createElement('option');option.value=value;option.textContent=label;track.append(option)}track.value=game.gtaTrophyNextSession?'on':'off';track.onchange=async()=>{const previous=game.gtaTrophyNextSession===true;track.disabled=true;try{const enabled=track.value==='on';await api.gtaTrophyNextSession(enabled);game.gtaTrophyNextSession=enabled;toast(enabled?'Tracking enabled for your next GTA session.':'Next-session tracking turned off.')}catch(e){track.value=previous?'on':'off';toast(e.message)}finally{track.disabled=false}};trackLabel.append(track);controls.append(trackLabel);paragraph(controls,'The tracker runs during the next game session and is removed after the game closes. It cannot recover trophies missed while tracking was off.','profile-muted')}

    if(!readOnly&&!game.referenceTrophyList&&!data.nintendoAchievements&&!data.retroAchievements&&(!data.progress||game.id==='gta-vi'))action(controls, 'Check saves now', () => check(true).catch(e => toast(e.message)));
    if(!readOnly&&!game.referenceTrophyList&&!data.nintendoAchievements&&!data.retroAchievements&&!data.progress)action(controls, 'Choose save folder', async () => {
      try { if (await api.selectSaveDirectory(game.id)) await check(false); } catch (e) { toast(e.message); }
    });
    root.append(controls);
    const filter = block('div', 'trophy-filters'), search = document.createElement('input'), select = document.createElement('select');
    search.placeholder = 'Search trophies'; search.setAttribute('aria-label', 'Search trophies');
    select.setAttribute('aria-label', 'Filter trophy tier');
    for (const tier of (data.xboxAchievements?(data.trophies.some(t=>t.tier==='steam')?['all','xbox','steam']:['all','xbox']):data.retroAchievements?['all','retro']:data.nintendoAchievements?['all','nintendo']:['all', 'platinum', 'gold', 'silver', 'bronze', 'steam'])) {
      const option = document.createElement('option'); option.value = tier; option.textContent = tier === 'all' ? 'All tiers' : tier[0].toUpperCase() + tier.slice(1); select.append(option);
    }
    filter.append(search, select); root.append(filter);
    const list = block('div', 'trophy-list'); root.append(list);
    function renderList() {
      list.replaceChildren();
      const trophies = data.trophies.filter(t => (select.value === 'all' || t.tier === select.value) && t.name.toLowerCase().includes(search.value.toLowerCase()));
      for (const trophy of trophies) {
        const row = block('button', 'trophy-list-row'); row.type = 'button';
        row.append(image('assets/trophy-' + trophy.tier + (trophy.tier==='steam'?'.webp':(trophy.tier==='retro'||trophy.tier==='xbox')?'.svg':'.png'), trophy.tier + ' trophy'));
        const copy = block('div'); copy.append(block('strong', '', trophy.name), block('small', '', trophy.tier==='xbox'?'Xbox achievement':trophy.tier==='retro'?'RetroAchievements community achievement':trophy.tier==='nintendo'?'Nintendo community achievement':trophy.tier==='steam'?'Steam achievement':trophy.tier[0].toUpperCase() + trophy.tier.slice(1)));
        if(trophy.description)copy.append(block('small','',trophy.description));
        row.append(copy, block('span',data.progress?.earned[trophy.id]?'trophy-earned':'trophy-unverified',data.progress?.earned[trophy.id]?(data.progress.earned[trophy.id].source==='admin'?'Earned · NEXAVERSE award':data.progress.earned[trophy.id].source==='gta-local'?'Earned · game reported':'Earned · Steam'):data.progress?.mapped.includes(trophy.id)?'Not earned on Steam':'Not verified'));
        row.title = 'View original achievement requirements';
        row.onclick = () => api.openTrophySource(game.id, trophy.id);
        list.append(row);
      }
      if (!trophies.length) paragraph(list, 'No matching trophies.');
    }
    search.oninput = select.onchange = renderList; renderList();
    if(!readOnly&&!game.referenceTrophyList&&!data.nintendoAchievements&&!data.retroAchievements&&(!data.progress||game.id==='gta-vi'))check(false).catch(e => paragraph(status, e.message));
    const poll = setInterval(() => {
      if (readOnly || game.referenceTrophyList || data.nintendoAchievements || data.retroAchievements || (data.progress&&game.id!=='gta-vi') || !root.isConnected || !document.querySelector('#panel').open) return clearInterval(poll);
      check(false).catch(() => {});
    }, 30000);
  }
  document.querySelector('#gameTrophyCard').onclick = () => {
    const game = games.find(g => g.id === selected);
    if (game) showGameTrophies(game).catch(e => toast(e.message));
  };
  document.querySelector('#trophyCard').onclick = () => {
    const root = modal('Your trophies');
    paragraph(root, 'Browse trophy lists by game. Totals include verified Steam achievements and NEXAVERSE admin awards.');
    for (const game of games) action(root, game.name, () => showGameTrophies(game).catch(e => toast(e.message)));
  };
  return {showGame: showGameTrophies};
})();
