'use strict';
function createAiFallback({fetchFn=fetch, now=Date.now, openaiKey=process.env.OPENAI_API_KEY, openaiModel=process.env.OPENAI_MODEL || 'gpt-6.1-terra'}={}) {
  const recentUsers=new Map(); let minuteStart=0, minuteCount=0, active=0, day='', dailyBackup=0, geminiRetryAt=0;
  function allow(userId) {
    const time=now();
    if(time-(recentUsers.get(userId) ?? -Infinity)<10000 || active>=2) return false;
    if(time-minuteStart>=60000){minuteStart=time;minuteCount=0}
    if(minuteCount>=30) return false;
    if(recentUsers.size>=5000) for(const [id,t] of recentUsers) {if(time-t>60000) recentUsers.delete(id)}
    if(recentUsers.size>=5000) return false;
    recentUsers.set(userId,time);minuteCount++;active++;return true;
  }
  function done(){active=Math.max(0,active-1)}
  function geminiAvailable(){return now()>=geminiRetryAt}
  function geminiFailed(status){if(status===429)geminiRetryAt=now()+300000}
  async function backup(prompt,context,history) {
    if(!openaiKey)return null;
    const today=new Date(now()).toISOString().slice(0,10);
    if(today!==day){day=today;dailyBackup=0}
    if(dailyBackup>=120)return null;
    dailyBackup++;
    try {
      const input=history.slice(-8).map(item=>({role:item.role==='model'?'assistant':'user',content:(item.parts||[]).map(p=>p.text||'').join('').slice(0,2000)}));
      input.push({role:'user',content:String(prompt).slice(0,2000)});
      const response=await fetchFn('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+openaiKey,'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),body:JSON.stringify({model:openaiModel,instructions:context,input,max_output_tokens:250,store:false,reasoning:{effort:'none'}})});
      if(!response.ok)throw Error('OpenAI status '+response.status);
      const data=await response.json();
      const text=(data.output||[]).flatMap(item=>item.content||[]).filter(item=>item.type==='output_text').map(item=>item.text||'').join('').trim();
      return text ? text.slice(0,1900) : null;
    } catch(error) {console.warn('OpenAI backup unavailable:',error.message);return null}
  }
  return {allow,done,geminiAvailable,geminiFailed,backup};
}
module.exports={createAiFallback};
