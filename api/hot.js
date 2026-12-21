const UA = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
};

async function fetchJSON(url, opts = {}) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(8000), headers: { ...UA, ...(opts.headers || {}) } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function fetchText(url, opts = {}) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(8000), headers: { ...UA, ...(opts.headers || {}) } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

/* 官方源 */
const DIRECT = {
  weibo: async () => {
    const j = await fetchJSON('https://weibo.com/ajax/side/hotSearch', { headers: { Referer: 'https://weibo.com/' } });
    return (j.data?.realtime || []).filter(x => x.word).slice(0, 20).map(x => ({
      title: x.word,
      url: 'https://s.weibo.com/weibo?q=' + encodeURIComponent(x.word),
      hot: x.raw_hot ? Math.round(x.raw_hot / 10000) + '万' : (x.num ? Math.round(x.num / 10000) + '万' : null),
      tag: x.label_name || null
    }));
  },
  zhihu: async () => {
    const j = await fetchJSON('https://api.zhihu.com/topstory/hot-list?limit=20&reverse_order=0', { headers: { Referer: 'https://www.zhihu.com/' } });
    return (j.data || []).map(x => ({
      title: x.target?.title || x.target?.title_area?.text,
      url: x.target?.id ? `https://www.zhihu.com/question/${x.target.id}` : (x.target?.url || 'https://www.zhihu.com/billboard'),
      hot: x.detail_text || x.target?.metrics_area?.text || null
    })).filter(x => x.title).slice(0, 20);
  },
  bilibili: async () => {
    const j = await fetchJSON('https://api.bilibili.com/x/web-interface/popular?ps=20&pn=1', { headers: { Referer: 'https://www.bilibili.com/' } });
    return (j.data?.list || []).slice(0, 20).map(x => ({
      title: x.title,
      url: 'https://www.bilibili.com/video/' + x.bvid,
      hot: x.stat?.view ? Math.round(x.stat.view / 10000) + '万播放' : null,
      tag: x.tname || null
    }));
  },
  baidu: async () => {
    const html = await fetchText('https://top.baidu.com/board?tab=realtime', { headers: { Referer: 'https://top.baidu.com/' } });
    const m = html.match(/<!--s-data:([\s\S]*?)-->/);
    if (!m) throw new Error('parse fail');
    const j = JSON.parse(m[1]);
    return (j.data?.cards?.[0]?.content || j.cards?.[0]?.content || []).slice(0, 20).map(x => ({
      title: x.word,
      url: x.url || ('https://www.baidu.com/s?wd=' + encodeURIComponent(x.word)),
      hot: x.hotScore ? Math.round(x.hotScore / 10000) + '万' : null,
      tag: x.hotTag || null
    })).filter(x => x.title);
  }
};

/* 备用源（官方源挂掉时兜底） */
const FALLBACK_MAP = { weibo: 'wbHot', zhihu: 'zhihuHot', bilibili: 'bili', baidu: 'baiduRD' };
async function fallback(source) {
  const j = await fetchJSON(`https://api.vvhan.com/api/hotlist/${FALLBACK_MAP[source]}`);
  const arr = j.data || j.list || [];
  return arr.slice(0, 20).map(x => ({
    title: x.title || x.word || x.name,
    url: x.url || x.mobil_url || x.link || '#',
    hot: x.hot || x.heat || null,
    tag: null
  })).filter(x => x.title);
}

export default async function handler(req, res) {
  const source = new URL(req.url, 'http://x').searchParams.get('source') || 'weibo';
  if (!DIRECT[source]) return res.status(200).json({ ok: false, error: 'unknown source' });
  let list = null, via = 'direct';
  try { list = await DIRECT[source](); }
  catch (e) {
    try { list = await fallback(source); via = 'fallback'; }
    catch (e2) { return res.status(200).json({ ok: false, error: 'all providers failed' }); }
  }
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.status(200).json({ ok: true, source, via, updated: new Date().toISOString(), list });
}
