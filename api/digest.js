const dedupe = arr => { const s = new Set(); return arr.filter(x => !s.has(x.title) && s.add(x.title)); };
const tplComment = items => {
  const t = items.slice(0, 3).map(x => '「' + x.title + '」').join(' ');
  return `本期高热：${t}。想想它们戳中了什么集体情绪？能迁移到你的品类吗？`;
};

async function aiComments(sections) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const base = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  try {
    const prompt = `你是面向广告创意人的灵感简报编辑。根据每个版块的热榜标题，各写一句40字内的中文点评：点出共同情绪或趋势，并给创意人一个可用的联想角度。只返回JSON数组，如["点评1","点评2"]。\n\n` +
      sections.map((s, i) => `版块${i + 1}《${s.title}》：${s.items.slice(0, 5).map(x => x.title).join('；')}`).join('\n');
    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.7 }),
      signal: AbortSignal.timeout(15000)
    });
    const j = await r.json();
    const m = (j.choices?.[0]?.message?.content || '').match(/\[[\s\S]*\]/);
    const arr = m ? JSON.parse(m[0]) : null;
    return Array.isArray(arr) ? arr.map(String) : null;
  } catch (e) { return null; }
}

function weekNum(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  return Math.ceil(((t - new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / 864e5 + 1) / 7);
}

export default async function handler(req, res) {
  const fresh = new URL(req.url, 'http://x').searchParams.has('fresh');
  const host = req.headers['x-forwarded-proto'] && req.headers.host
    ? req.headers['x-forwarded-proto'] + '://' + req.headers.host
    : (req.headers.host?.includes('localhost') ? 'http://' : 'https://') + req.headers.host;
  const get = async p => {
    try { const r = await fetch(host + p); const j = await r.json(); return j.ok ? j : null; }
    catch (e) { return null; }
  };
  const [weibo, zhihu, baidu, bili, feed] = await Promise.all([
    get('/api/hot?source=weibo'), get('/api/hot?source=zhihu'),
    get('/api/hot?source=baidu'), get('/api/hot?source=bilibili'), get('/api/rss')
  ]);

  const hotAll = dedupe([...(weibo?.list || []).slice(0, 4), ...(zhihu?.list || []).slice(0, 4), ...(baidu?.list || []).slice(0, 4)]).slice(0, 10);
  const videos = (bili?.list || []).slice(0, 8);
  const feedItems = feed?.items || [];
  const pick = cats => feedItems.filter(x => cats.includes(x.cat)).slice(0, 8);
  const industry = pick(['科技产品', '商业', '互联网', '消费生活']);
  const creative = pick(['设计', '游戏文化']);

  const sections = [];
  if (hotAll.length) sections.push({ icon: '🔥', title: '本周全网在聊什么', items: hotAll });
  if (videos.length) sections.push({ icon: '📺', title: '本周热门视频', items: videos });
  if (industry.length) sections.push({ icon: '🚀', title: '行业新动态 · 科技商业消费', items: industry });
  if (creative.length) sections.push({ icon: '🎨', title: '设计与文化补给', items: creative });
  if (!sections.length) return res.status(200).json({ ok: false, error: 'no data' });

  const ai = await aiComments(sections);
  sections.forEach((s, i) => { s.comment = ai?.[i] || tplComment(s.items); });

  res.setHeader('Cache-Control', fresh ? 'no-store' : 'public, s-maxage=21600, stale-while-revalidate=43200');
  res.status(200).json({ ok: true, week: weekNum(new Date()), generated: new Date().toISOString(), ai: !!ai, sections });
}
