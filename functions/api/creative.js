function SIG(ms){try{const c=new AbortController();setTimeout(()=>{try{c.abort()}catch(e){}},ms);return c.signal}catch(e){return undefined}}
const JH={'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*'};
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'};
const ok=(d,x)=>new Response(JSON.stringify({ok:true,...d}),{headers:{...JH,...(x||{})}});
const fail=m=>new Response(JSON.stringify({ok:false,error:m}),{headers:JH});
const SITES=[
 {name:'数英网',url:'https://www.digitaling.com/',pat:/\/(articles|projects)\//},
 {name:'SocialBeta',url:'https://socialbeta.com/',pat:/\/articles?\//},
 {name:'TOPYS',url:'https://www.topys.cn/',pat:/\/(article|news)\//},
 {name:'广告门',url:'https://www.adquan.com/',pat:/\/post\//},
];
function scrape(html,site,usePat){
  const out=[],seen=new Set();
  const re=/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while((m=re.exec(html))&&out.length<6){
    const t=m[2].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
    if(t.length<10||t.length>60||seen.has(t))continue;
    let abs;try{abs=new URL(m[1],site.url).href}catch(e){continue}
    if(usePat&&site.pat&&!site.pat.test(abs))continue;
    seen.add(t);
    const near=html.slice(Math.max(0,m.index-800),m.index+m[0].length+200);
    const im=near.match(/<img[^>]+(?:src|data-src|data-original)=["']([^"']+)["']/i);
    let cover=im?im[1]:'';
    if(cover&&!/^https?:/.test(cover)){try{cover=new URL(cover,site.url).href}catch(e){cover=''}}
    out.push({site:site.name,title:t,url:abs,cover});
  }
  return out;
}
const key=t=>(t||'').replace(/[\s\p{P}]/gu,'').slice(0,10);
export async function onRequest(){
  const rs=await Promise.allSettled(SITES.map(async s=>{
    const r=await fetch(s.url,{headers:UA,signal:SIG(10000)});
    if(!r.ok)throw new Error('HTTP '+r.status);
    const html=await r.text();
    let items=scrape(html,s,true);
    if(!items.length)items=scrape(html,s,false);
    return items;
  }));
  const items=[],failed=[];
  rs.forEach((r,i)=>{r.status==='fulfilled'&&r.value.length?items.push(...r.value):failed.push(SITES[i].name)});
  const map=new Map();
  for(const x of items){
    const k=key(x.title);if(!k)continue;
    if(map.has(k)){const m=map.get(k);if(!m.platforms.includes(x.site))m.platforms.push(x.site);if(!m.cover&&x.cover)m.cover=x.cover}
    else map.set(k,{...x,platforms:[x.site]});
  }
  const list=[...map.values()].map(x=>({...x,viral:x.platforms.length>1}));
  list.sort((a,b)=>(b.viral?1:0)-(a.viral?1:0));
  return ok({updated:new Date().toISOString(),list,failed},{'Cache-Control':'public, s-maxage=3600'});
}
