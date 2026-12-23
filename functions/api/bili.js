function SIG(ms){try{const c=new AbortController();setTimeout(()=>{try{c.abort()}catch(e){}},ms);return c.signal}catch(e){return undefined}}
const JH={'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*'};
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36','Referer':'https://www.bilibili.com/'};
const ok=d=>new Response(JSON.stringify({ok:true,...d}),{headers:JH});
const fail=m=>new Response(JSON.stringify({ok:false,error:m}),{headers:JH});
export async function onRequest(context){
  const q=new URL(context.request.url).searchParams.get('q')||'';
  if(!q)return fail('no q');
  try{
    const r=await fetch('https://api.bilibili.com/x/web-interface/search/type?search_type=video&order=pubdate&keyword='+encodeURIComponent(q),{headers:UA,signal:SIG(9000)});
    const j=await r.json();
    const list=(j.data?.result||[]).filter(x=>x.title).slice(0,5).map(x=>({
      title:x.title.replace(/<[^>]+>/g,''),
      url:x.arcurl||('https://www.bilibili.com/video/'+x.bvid),
      hot:x.play>0?(x.play>10000?Math.round(x.play/10000)+'万播放':x.play+'播放'):null,
      ts:(x.pubdate||0)*1000
    }));
    return ok({list});
  }catch(e){return fail(e.message)}
}
