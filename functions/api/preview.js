function SIG(ms){try{const c=new AbortController();setTimeout(()=>{try{c.abort()}catch(e){}},ms);return c.signal}catch(e){return undefined}}
const JH={'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*'};
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'};
const ok=(d,x)=>new Response(JSON.stringify({ok:true,...d}),{headers:{...JH,...(x||{})}});
const fail=m=>new Response(JSON.stringify({ok:false,error:m}),{headers:JH});
const pick=(h,re)=>{const m=h.match(re);return m?m[1].trim():''};
const strip=s=>s.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
function links(html,base){
  const out=[],seen=new Set();
  const skip=/登录|注册|首页|关于|更多|下一页|上一页|评论|分享|收藏|投稿|广告|隐私|版权|联系|下载|Sign in|Log in|Subscribe|Cookie/i;
  const re=/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while((m=re.exec(html))&&out.length<8){
    const t=m[2].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
    if(t.length<8||t.length>70||seen.has(t)||skip.test(t))continue;
    let abs;try{abs=new URL(m[1],base).href}catch(e){continue}
    if(!/^https?:/.test(abs))continue;
    seen.add(t);out.push({title:t,url:abs});
  }
  return out;
}
export async function onRequest(context){
  const url=new URL(context.request.url).searchParams.get('url')||'';
  if(!/^https?:\/\//.test(url))return fail('bad url');
  try{
    const r=await fetch(url,{headers:UA,signal:SIG(10000),redirect:'follow'});
    const h=(await r.text()).slice(0,500000);
    const title=strip(pick(h,/<title[^>]*>([\s\S]*?)<\/title>/i));
    const desc=pick(h,/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i)||pick(h,/<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["']/i)||pick(h,/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']*)["']/i)||pick(h,/<meta[^>]*content=["']([^"']*)["'][^>]*property=["']og:description["']/i);
    const image=pick(h,/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']*)["']/i)||pick(h,/<meta[^>]*content=["']([^"']*)["'][^>]*property=["']og:image["']/i);
    return ok({title,desc:desc.slice(0,200),image:/^https?:/.test(image)?image:'',links:links(h,url)},{'Cache-Control':'public, s-maxage=86400'});
  }catch(e){return fail(e.message)}
}
