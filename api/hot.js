const UA = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
};

async function fetchJSON(url, opts = {}) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(9000), headers: { ...UA, ...(opts.headers || {}) } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

/* 各数据源返回格式统一成 {title, url, hot, tag, desc} */
const normHot = n => n > 10000 ? Math.round(n / 10000) + '万' : String(n);
const normImsyy = j => (j.data || []).slice(0, 20).map(x => ({
  title: x.title, url: x.url || x.mobile_url || '#',
  hot: x.hot ? normHot(x.hot) : null, tag: null, desc: x.desc || null
})).filter(x => x.title);
const normVvhan = j => (j.data || j.list || []).slice(0, 20).map(x => ({
  title: x.title || x.word || x.name, url: x.url || x.mobil_url || x.link || '#',
  hot: x.hot || x.heat || null, tag: null, desc: x.desc || null
})).filter(x => x.title);

/* 官方源（最稳的保留） */
const DIRECT = {
  bilibili: async () => {
    const j = await fetchJSON('https://api.bilibili.com/x/web-interface/popular?ps=20&pn=1', { headers: { Referer: 'https://www.bilibili.com/' } });
    return (j.data?.list || []).slice(0, 20).map(x => ({
      title: x.title, url: 'https://www.bilibili.com/video/' + x.bvid,
      hot: x.stat?.view ? Math.round(x.stat.view / 10000) + '万播放' : null,
      tag: x.tname || null, desc: x.desc || null
    }));
  },
  weibo: async () => {
    const j = await fetchJSON('https://weibo.com/ajax/side/hotSearch', { headers: { Referer: 'https://weibo.com/' } });
    const arr = j.data?.realtime || [];
    if (!arr.length) throw new Error('empty');
    return arr.filter(x => x.word).slice(0, 20).map(x => ({
      title: x.word, url: 'https://s.weibo.com/weibo?q=' + encodeURIComponent(x.word),
      hot: x.raw_hot ? normHot(x.raw_hot) : (x.num ? normHot(x.num) : null),
      tag: x.label_name || null, desc: x.note || null
    }));
  }
};

/* 聚合源映射 */
const IMSYY = { weibo: 'weibo', zhihu: 'zhihu', bilibili: 'bilibili', baidu: 'baidu', douyin: 'douyin', kr36: '36kr', toutiao: 'toutiao' };
const VVHAN = { weibo: 'wbHot', zhihu: 'zhihuHot', bilibili: 'bili', baidu: 'baiduRD', douyin: 'douyinHot', kr36: '36Ke', toutiao: 'toutiao' };

export default async function handler(req, res) {
  const source = new URL(req.url, 'http://x').searchParams.get('source') || 'weibo';

  /* 自检：验证函数是否正常部署 */
  if (source === 'test') {
    return res.status(200).json({ ok: true, message: '✅ API 函数工作正常', time: new Date().toISOString() });
  }
  if (!IMSYY[source]) return res.status(200).json({ ok: false, error: '未知来源: ' + source });

  const providers = [];
  if (DIRECT[source]) providers.push(() => DIRECT[source]());
  providers.push(async () => {
    const j = await fetchJSON('https://api-hot.imsyy.top/' + IMSYY[source]);
    if (j.code !== 200) throw new Error('imsyy ' + j.code);
    return normImsyy(j);
  });
  if (VVHAN[source]) providers.push(async () => normVvhan(await fetchJSON('https://api.vvhan.com/api/hotlist/' + VVHAN[source])));

  let lastErr = '';
  for (const p of providers) {
    try {
      const list = await p();
      if (list && list.length) {
        res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
        return res.status(200).json({ ok: true, source, updated: new Date().toISOString(), list });
      }
    } catch (e) { lastErr = e.message; }
  }
  res.status(200).json({ ok: false, error: '所有数据源都失败了: ' + lastErr });
}
