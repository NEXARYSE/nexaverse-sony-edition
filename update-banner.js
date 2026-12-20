(() => {
  let notice=null, hideTimer=null, eventSeen=false, lastAnnouncement='';
  function moveToTopLayer(){if(!notice)return;const panel=document.querySelector('#panel');const target=panel?.open?panel:document.body;if(notice.parentNode!==target)target.append(notice)}
  function remove(){clearTimeout(hideTimer);hideTimer=null;notice?.remove();notice=null}
  function show(state){
    if(!state||typeof state!=='object')return;
    const preferences=window.nexaPreferences?.get?.()||{};
    const status=state.status;
    if(!['available','downloading','ready','waiting','restarting','installing','updated','error'].includes(status)){if(status==='current'||status==='idle')remove();return}
    clearTimeout(hideTimer);hideTimer=null;
    if(!notice){
      notice=document.createElement('div');notice.className='nexa-update-progress';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
      
      const content=document.createElement('div');content.className='nexa-update-progress-content';const text=document.createElement('span');text.className='nexa-update-progress-text';
      const progress=document.createElement('progress');progress.max=100;progress.setAttribute('aria-label','Launcher update download progress');content.append(text,progress);notice.append(content);moveToTopLayer();requestAnimationFrame(()=>notice?.classList.add('visible'));
    }
    notice.dataset.position=preferences.notificationPosition||'bottom-right';moveToTopLayer();
    const text=notice.querySelector('.nexa-update-progress-text'),progress=notice.querySelector('progress');
    const percent=Math.max(0,Math.min(100,Number(state.progress)||0));
    text.textContent=status==='downloading'?(state.message||('Downloading update · '+Math.floor(percent)+'%')):status==='available'?'Launcher update available':status==='ready'?'Launcher update downloaded':status==='waiting'?'Update ready · waiting to restart':status==='restarting'?'Update ready · restarting in '+Math.max(0,Number(state.restartIn)||0)+'s':status==='installing'?'Installing launcher update…':status==='updated'?(state.message||'Launcher update installed'):state.message||'Launcher update interrupted';
    progress.hidden=!['downloading','ready','waiting','restarting','installing'].includes(status);if(status==='downloading'&&(state.progress==null||!Number.isFinite(Number(state.progress))))progress.removeAttribute('value');else progress.value=status==='downloading'?percent:100;
    if(status==='updated')hideTimer=setTimeout(remove,10000);
    if(status==='error'){const key=status+':'+(state.message||'');if(key!==lastAnnouncement)lastAnnouncement=key;hideTimer=setTimeout(remove,10000)}
  }
  api.onUpdate(state=>{eventSeen=true;show(state)});
  window.addEventListener('load',()=>{const panel=document.querySelector('#panel');if(panel)new MutationObserver(moveToTopLayer).observe(panel,{attributes:true,attributeFilter:['open']});api.updateStatus().then(state=>{if(!eventSeen)show(state)}).catch(()=>{})});
})();
