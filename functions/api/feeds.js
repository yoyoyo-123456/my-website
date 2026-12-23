function SIG(ms){try{const c=new AbortController();setTimeout(()=>{try{c.abort()}catch(e){}},ms);return c.signal}catch(e){return undefined}}
const JH={'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*'};
const UA={'User-Agent':'Mozilla/5.0 (compatible; InspirationHub/1.0)'};
const ok=(d,x)=>new Response(JSON.stringify({ok:true,...d}),{headers:{...JH,...(x||{})}});
const FEEDS=[
 {name:'少数派',cat:'科技产品',url:'https://sspai.com/feed'},
 {name:'爱范儿',cat:'科技产品',url:'https://www.ifanr.com/feed'},
 {name:'36氪',cat:'商业',url:'https://36kr.com/feed'},
 {name:'虎嗅',cat:'商业',url:'https://www.huxiu.com/rss/0.xml'},
 {name:'极客公园',cat:'科技产品',url:'https://www.geekpark.net/rss'},
 {name:'小众软件',cat:'科技产品',url:'https://www.appinn.com/feed/'},
 {name:'The Verge',cat:'海外科技',url:'https://www.theverge.com/rss/index.xml'},
 {name:'优设网',cat:'设计',url:'https://www.uisdc.com/feed'},
 {name:'Dezeen',cat:'设计',url:'https://www.dezeen.com/feed/'},
 {name:'Designboom',cat:'设计',url:'https://www.designboom.com/feed/'},
 {name:'Creative Boom',cat:'设计',url:'https://www.creativeboom.com/feed/'},
 {name:'Colossal',cat:'艺术',url:'https://www.thisiscolossal.com/feed/'},
 {name:'Boing Boing',cat:'奇趣文化',url:'https://boingboing.net/feed'},
 {name:'Neatorama',cat:'奇趣文化',url:'https://www.neatorama.com/feed'},
 {name:'人人都是产品经理',cat:'互联网',url:'https://www.woshipm.com/feed'},
 {name:'理想生活实验室',cat:'消费生活',url:'https://www.toodaylab.com/feed'},
 {name:'机核',cat:'游戏文化',url:'https://www.gcores.com/rss'},
];
const clean=s=>String(s||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#0?39;/g,"'").replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
const grab=(b,t)=>{const m=b.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)<\\/${t}>`,'i'));return m?clean(m[1]):''};
function parse(xml,meta){
  const blocks=xml.match(/<item[\s\S]*?<\/item>/gi)||xml.match(/<entry[\s\S]*?<\/entry>/gi)||[];
  const out=[];
  for(const b of blocks.slice(0,6)){
    const title=grab(b,'title');
    let link='';const lm=b.match(/<link[^>]*href=["']([^"']+)["']/i);
    if(lm)link=lm[1];else link=grab(b,'link');
    const date=grab(b,'pubDate')||grab(b,'published')||grab(b,'updated');
    const desc=(grab(b,'description')||grab(b,'summary')||grab(b,'content:encoded')).slice(0,200);
    if(title&&link)out.push({...meta,title,url:link,ts:Date.parse(date)||0,desc});
  }
  return out;
}
async function one(f){
  const r=await fetch(f.url,{headers:UA,signal:SIG(10000)});
  if(!r.ok)throw new Error('HTTP '+r.status);
  const items=parse(await r.text(),{source:f.name,cat:f.cat});
  if(!items.length)throw new Error('empty');
  return items;
}
export async function onRequest(){
  const rs=await Promise.allSettled(FEEDS.map(one));
  const items=[],failed=[];
  rs.forEach((r,i)=>{r.status==='fulfilled'?items.push(...r.value):failed.push(FEEDS[i].name)});
  items.sort((a,b)=>b.ts-a.ts);
  return ok({updated:new Date().toISOString(),items:items.slice(0,48),failed},{'Cache-Control':'public, s-maxage=1800'});
}
