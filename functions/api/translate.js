function SIG(ms){try{const c=new AbortController();setTimeout(()=>{try{c.abort()}catch(e){}},ms);return c.signal}catch(e){return undefined}}
const JH={'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*'};
const ok=(d,x)=>new Response(JSON.stringify({ok:true,...d}),{headers:{...JH,...(x||{})}});
const fail=m=>new Response(JSON.stringify({ok:false,error:m}),{headers:JH});
async function fj(u){const r=await fetch(u,{signal:SIG(8000)});if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}
async function one(q,env){
  if(env&&env.OPENAI_API_KEY){
    try{
      const r=await fetch((env.OPENAI_BASE_URL||'https://api.openai.com/v1')+'/chat/completions',{method:'POST',headers:{'Authorization':'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:env.OPENAI_MODEL||'gpt-4o-mini',messages:[{role:'user',content:'把下面内容翻译成中文，只输出译文：\n'+q}],temperature:0}),signal:SIG(15000)});
      const j=await r.json();const t=j.choices?.[0]?.message?.content?.trim();
      if(t)return t;
    }catch(e){}
  }
  try{const j=await fj('https://api.mymemory.translated.net/get?q='+encodeURIComponent(q)+'&langpair=en|zh-CN');const t=j.responseData?.translatedText;if(t)return t}catch(e){}
  try{const j=await fj('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&q='+encodeURIComponent(q));const t=(j[0]||[]).map(s=>s[0]).join('');if(t)return t}catch(e){}
  return q;
}
export async function onRequest(context){
  const qs=new URL(context.request.url).searchParams.getAll('q').filter(Boolean).slice(0,15);
  if(!qs.length)return fail('no q');
  const list=[];
  for(const q of qs)list.push({src:q,zh:await one(q,context.env)});
  return ok({list},{'Cache-Control':'public, s-maxage=604800'});
}
