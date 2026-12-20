const {dialog,nativeImage}=require('electron'),fs=require('node:fs/promises');
const origin=require('./community-config.json').origin;
const discord=require('./discord-auth.cjs');
async function request(route,options={}){let token=await discord.accessToken();const send=()=>fetch(origin+route,{...options,redirect:'error',headers:{...options.headers,'X-NEXAVERSE-Version':require('./package.json').version,Authorization:'Bearer '+token},signal:AbortSignal.timeout(25000)});let response=await send();if(response.status===401){token=await discord.accessToken({force:true,previousToken:token});response=await send()}if(!response.ok){let message='Community service is unavailable. Please retry.';try{message=(await response.json()).error||message}catch{}throw Object.assign(Error(message),{status:response.status})}return response}
async function profile(id){if(!/^\d{17,20}$/.test(id))throw Error('Invalid profile.');return (await request('/api/profiles/'+id)).json()}
async function save(value){return (await request('/api/profile',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)})).json()}
async function upload(win){const selected=await dialog.showOpenDialog(win,{title:'Share a screenshot on your profile',properties:['openFile'],filters:[{name:'Screenshots',extensions:['png','jpg','jpeg','webp']}]});if(selected.canceled)return {cancelled:true};const stat=await fs.stat(selected.filePaths[0]);if(stat.size>15000000)throw Error('Choose a screenshot smaller than 15 MB.');const data=await fs.readFile(selected.filePaths[0]);let image=nativeImage.createFromBuffer(data);if(image.isEmpty())throw Error('Choose a PNG, JPEG or WebP screenshot.');const size=image.getSize();if(size.width>1920||size.height>1920)image=image.resize(size.width>=size.height?{width:1920}:{height:1920});const jpeg=image.toJPEG(85);if(jpeg.length>4000000)throw Error('Choose a smaller screenshot.');return {...await (await request('/api/screenshots',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:jpeg})).json(),ok:true}}
async function image(userId,mediaId,full=false){if(!/^\d{17,20}$/.test(userId)||!/^[0-9a-f-]{36}$/.test(mediaId))throw Error('Invalid screenshot.');const result=await request('/api/media/'+userId+'/'+mediaId);const bytes=Buffer.from(await result.arrayBuffer());if(bytes.length>4000000)throw Error('Screenshot too large.');let photo=nativeImage.createFromBuffer(bytes);if(photo.isEmpty())throw Error('Screenshot could not be displayed.');if(!full&&photo.getSize().width>640)photo=photo.resize({width:640});return 'data:image/jpeg;base64,'+photo.toJPEG(full?90:78).toString('base64')}
async function remove(win,mediaId){if(!/^[0-9a-f-]{36}$/.test(mediaId))throw Error('Invalid screenshot.');const result=await dialog.showMessageBox(win,{type:'question',message:'Delete this shared screenshot?',detail:'It will be removed from your Shared profile.',buttons:['Cancel','Delete'],defaultId:0,cancelId:0,noLink:true});if(result.response!==1)return {cancelled:true};const account=await discord.status();return (await request('/api/media/'+account.user.id+'/'+mediaId,{method:'DELETE'})).json()}
async function saveAvatar(data){if(typeof data!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data)||data.length>8000000)throw Error('Invalid avatar image.');let picture=nativeImage.createFromDataURL(data);if(picture.isEmpty())throw Error('Invalid avatar image.');const size=picture.getSize();if(size.width>512||size.height>512)picture=picture.resize(size.width>=size.height?{width:512}:{height:512});const png=picture.toPNG();if(png.length>1000000)throw Error('Avatar image is too large.');return (await request('/api/avatar',{method:'PUT',headers:{'Content-Type':'image/png'},body:png})).json()}
async function friendAvatar(id){if(!/^\d{17,20}$/.test(id))throw Error('Invalid profile.');try{const response=await request('/api/avatars/'+id);const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>1000000)throw Error('Avatar image is too large.');const picture=nativeImage.createFromBuffer(bytes);if(picture.isEmpty())throw Error('Invalid avatar image.');return picture.toDataURL()}catch(e){if(e.status===404)return null;throw e}}
async function saveAvatarManifest(manifest){if(typeof manifest!=='string'||manifest.length>4096||!/^[A-Za-z0-9+/]+={0,2}$/.test(manifest))throw Error('Invalid avatar.');return (await request('/api/avatar-manifest',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({manifest})})).json()}
async function friendAvatarManifest(id){if(!/^\d{17,20}$/.test(id))throw Error('Invalid profile.');try{return (await (await request('/api/avatar-manifests/'+id)).json()).manifest}catch(e){if(e.status===404)return null;throw e}}
async function nexaMessageRead(id){if(!/^\d{16}-[0-9a-f-]{36}\.json$/.test(id))throw Error('Invalid message.');return (await request('/api/nexa-message-read/'+id,{method:'POST'})).json()}
async function nexaMessages(){return (await request('/api/nexa-messages')).json()}
async function nexaMessageSend(to,text){if(!/^\d{17,20}$/.test(to)||typeof text!=='string'||!text.trim()||text.length>2000)throw Error('Choose a friend and enter a message.');return (await request('/api/nexa-messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({to,text})})).json()}
async function nexaMessageDelete(id){if(!/^\d{16}-[0-9a-f-]{36}\.json$/.test(id))throw Error('Invalid message.');return (await request('/api/nexa-messages/'+id,{method:'DELETE'})).json()}
async function nexaCommunity(){return (await request('/api/nexa-community')).json()}
async function nexaPresence(game){return (await request('/api/nexa-presence',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({game})})).json()}
async function nexaPartySignals(){return (await request('/api/nexa-party/signal')).json()}
async function nexaPartySignal(to,type,data){if(!/^\d{17,20}$/.test(to)||!['offer','answer','candidate'].includes(type)||!data||typeof data!=='object')throw Error('Invalid voice signal.');return (await request('/api/nexa-party/signal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({to,type,data})})).json()}
async function nexaPartyDirectory(){return (await request('/api/nexa-party/directory')).json()}
async function nexaPartyMute(muted){if(typeof muted!=='boolean')throw Error('Invalid microphone state.');return (await request('/api/nexa-party/mute',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({muted})})).json()}
async function nexaParty(){return (await request('/api/nexa-party')).json()}
async function nexaPartyAction(action,id){if(!['start','leave','invite','join','kick'].includes(action)||(['invite','join','kick'].includes(action)&&!/^\d{17,20}$/.test(id)))throw Error('Invalid party action.');return (await request('/api/nexa-party/'+action+(id?'/'+id:''),{method:'POST'})).json()}
async function nexaBlock(id,action){if(!/^\d{17,20}$/.test(id)||!['status','block','unblock'].includes(action))throw Error('Invalid block action.');const method=action==='status'?'GET':action==='block'?'PUT':'DELETE';return (await request('/api/nexa-blocks/'+id,{method})).json()}
async function nexaReputation(id,stars){if(!/^\d{17,20}$/.test(id))throw Error('Invalid player.');if(stars===undefined)return (await request('/api/nexa-reputation/'+id)).json();if(!Number.isInteger(stars)||stars<1||stars>5)throw Error('Choose one to five stars.');return (await request('/api/nexa-reputation/'+id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({stars})})).json()}
async function nexaMessageBroadcast(text){if(typeof text!=='string'||!text.trim()||text.trim().length>2000)throw Error('Enter a message of at most 2,000 characters.');return (await request('/api/nexa-broadcasts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:text.trim()})})).json()}
async function nexaFriends(){return (await request('/api/nexa-friends')).json()}
async function nexaFriendSearch(q){return (await request('/api/nexa-friends/search?q='+encodeURIComponent(q))).json()}
async function nexaFriendAction(action,id){if(!['request','accept','decline','remove'].includes(action)||!/^\d{17,20}$/.test(id))throw Error('Invalid friend action.');return (await request('/api/nexa-friends/'+action+'/'+id,{method:'POST'})).json()}
async function syncFriends(ids){return (await request('/api/friends',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids})})).json()}
async function mutualFriends(id){if(!/^\d{17,20}$/.test(id))throw Error('Invalid profile.');return (await request('/api/mutual-friends/'+id)).json()}
async function forgetFriends(){return (await request('/api/friends',{method:'DELETE'})).json()}
async function linkSteam(fields,returnTo){return (await request('/api/steam/link',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields,returnTo})})).json()}
async function steamStatus(){return (await request('/api/steam/status')).json()}
async function unlinkSteam(){return (await request('/api/steam/link',{method:'DELETE'})).json()}
async function steamProgress(id){if(!/^[a-z0-9-]{1,80}$/.test(id))throw Error('Invalid game.');return (await request('/api/steam/progress/'+id)).json()}
async function gamePlayerCounts(){return (await request('/api/games/player-counts')).json()}
let onlineCache={count:null,expires:0};
async function onlineCount(){
  if(Date.now()<onlineCache.expires)return onlineCache.count;
  const response=await fetch('https://discord.com/api/v10/invites/mRCkgZvRvb?with_counts=true',{headers:{'User-Agent':'NEXAVERSE Launcher'},signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Server presence is unavailable.');
  const data=await response.json(),count=data.approximate_presence_count;
  if(!Number.isSafeInteger(count)||count<0)throw Error('Server presence is unavailable.');
  onlineCache={count,expires:Date.now()+60000};
  return count;
}
async function steamPlaytime(){return (await request('/api/steam/playtime')).json()}
async function gtaLeaders(){return (await request('/api/leaderboard/gta-vi')).json()}
async function leaderboard(){return (await request('/api/leaderboard/playtime')).json()}
async function awards(){return (await request('/api/awards')).json()}
async function accessStatus(){return (await request('/api/launcher-access')).json()}
async function accessRedeem(code){return (await request('/api/launcher-access/redeem',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})})).json()}
async function accessIssue(discordId){return (await request('/api/launcher-access/issue',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({discordId})})).json()}
module.exports={accessStatus,accessRedeem,accessIssue,nexaMessageBroadcast,nexaBlock,nexaReputation,nexaPartyMute,nexaPartyDirectory,nexaPartySignals,nexaPartySignal,nexaParty,nexaPartyAction,nexaMessageRead,nexaCommunity,nexaPresence,nexaMessages,nexaMessageSend,nexaMessageDelete,nexaFriends,nexaFriendSearch,nexaFriendAction,gtaLeaders,leaderboard,saveAvatar,friendAvatar,saveAvatarManifest,friendAvatarManifest,gamePlayerCounts,awards,steamPlaytime,steamStatus,onlineCount,profile,save,upload,image,remove,syncFriends,mutualFriends,forgetFriends,linkSteam,unlinkSteam,steamProgress};
