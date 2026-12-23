function SIG(ms){try{const c=new AbortController();setTimeout(()=>{try{c.abort()}catch(e){}},ms);return c.signal}catch(e){return undefined}}
const JH={'content-type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*'};
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'};
const ok=(d,x)=>new Response(JSON.stringify({ok:true,...d}),{headers:{...JH,...(x||{})}});
const fail=m=>new Response(JSON.stringify({ok:false,error:m}),{headers:JH});
async function fj(u,o={}){const r=await fetch(u,{...o,headers:{...UA,...(o.headers||{})},signal:SIG(9000)});if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}
const normHot=n=>n>10000?Math.round(n/10000)+'万':String(n);
const nIm=j=>{if(j.code&&j.code!==200)throw 0;return(j.data||[]).slice(0,20).map(x=>({title:x.title,url:x.url||x.mobile_url||'#',hot:x.hot?normHot(x.hot):null,tag:null,desc:x.desc||null})).filter(x=>x.title)};
const nVv=j=>(j.data||j.list||[]).slice(0,20).map(x=>({title:x.title||x.word||x.name,url:x.url||x.mobil_url||x.link||'#',hot:x.hot||x.heat||null,tag:null,desc:x.desc||null})).filter(x=>x.title);
const n60=j=>{const a=j.data||j.list;if(!Array.isArray(a))throw 0;return a.slice(0,20).map(x=>({title:x.title||x.name,url:x.link||x.url||'#',hot:x.hot_value||x.hot||null,tag:null,desc:x.desc||null})).filter(x=>x.title)};
const DIRECT={
 weibo:async()=>{const j=await fj('https://weibo.com/ajax/side/hotSearch',{headers:{Referer:'https://weibo.com/'}});const a=j.data?.realtime||[];if(!a.length)throw new Error('empty');return a.filter(x=>x.word).slice(0,20).map(x=>({title:x.word,url:'https://s.weibo.com/weibo?q='+encodeURIComponent(x.word),hot:x.raw_hot?normHot(x.raw_hot):(x.num?normHot(x.num):null),tag:x.label_name||null,desc:x.note||null}))},
 bilibili:async()=>{const j=await fj('https://api.bilibili.com/x/web-interface/popular?ps=20&pn=1',{headers:{Referer:'https://www.bilibili.com/'}});return(j.data?.list||[]).slice(0,20).map(x=>({title:x.title,url:'https://www.bilibili.com/video/'+x.bvid,hot:x.stat?.view?Math.round(x.stat.view/10000)+'万播放':null,tag:x.tname||null,desc:x.desc||null}))}
};
const IMSYY={weibo:'weibo',zhihu:'zhihu',bilibili:'bilibili',baidu:'baidu',douyin:'douyin',toutiao:'toutiao',kr36:'36kr'};
const VVHAN={weibo:'wbHot',zhihu:'zhihuHot',bilibili:'bili',baidu:'baiduRD',douyin:'douyinHot',toutiao:'toutiao',kr36:'36Ke'};
const S60={weibo:'weibo',zhihu:'zhihu',douyin:'douyin',toutiao:'toutiao'};
export async function onRequest(context){
  const src=new URL(context.request.url).searchParams.get('source')||'weibo';
  if(src==='test')return ok({msg:'✅ 后端函数工作正常',time:new Date().toISOString()});
  const ps=[];
  if(DIRECT[src])ps.push(DIRECT[src]);
  if(IMSYY[src])ps.push(async()=>nIm(await fj('https://api-hot.imsyy.top/'+IMSYY[src])));
  if(VVHAN[src])ps.push(async()=>nVv(await fj('https://api.vvhan.com/api/hotlist/'+VVHAN[src])));
  if(S60[src])ps.push(async()=>n60(await fj('https://60s.viki.moe/v2/'+S60[src])));
  if(!ps.length)return fail('unknown source: '+src);
  let err='';
  for(const p of ps){try{const list=await p();if(list&&list.length)return ok({source:src,updated:new Date().toISOString(),list},{'Cache-Control':'public, s-maxage=300'})}catch(e){err=e.message}}
  return fail('所有数据源失败: '+err);
}
