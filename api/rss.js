const FEEDS = [
  { name: '少数派', cat: '科技产品', url: 'https://sspai.com/feed' },
  { name: '爱范儿', cat: '科技产品', url: 'https://www.ifanr.com/feed' },
  { name: '36氪', cat: '商业', url: 'https://36kr.com/feed' },
  { name: '虎嗅', cat: '商业', url: 'https://www.huxiu.com/rss/0.xml' },
  { name: '极客公园', cat: '科技产品', url: 'https://www.geekpark.net/rss' },
  { name: '小众软件', cat: '科技产品', url: 'https://www.appinn.com/feed/' },
  { name: '优设网', cat: '设计', url: 'https://www.uisdc.com/feed' },
  { name: '人人都是产品经理', cat: '互联网', url: 'https://www.woshipm.com/feed' },
  { name: '理想生活实验室', cat: '消费生活', url: 'https://www.toodaylab.com/feed' },
  { name: '机核', cat: '游戏文化', url: 'https://www.gcores.com/rss' }
];

const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; InspirationHub/1.0)' };

function clean(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ')
    .trim();
}
function grab(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? clean(m[1]) : '';
}
function grabLink(block) {
  const atom = block.match(/<link[^>]*href=["']([^"']+)["']/i);
  if (atom) return atom[1];
  const rss = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
  return rss ? clean(rss[1]) : '';
}
function parseFeed(xml, meta) {
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) || xml.match(/<entry[\s\S]*?<\/entry>/gi) || [];
  const out = [];
  for (const b of blocks.slice(0, 6)) {
    const title = grab(b, 'title'), url = grabLink(b);
    const date = grab(b, 'pubDate') || grab(b, 'published') || grab(b, 'updated') || grab(b, 'dc:date');
    const ts = Date.parse(date) || 0;
    if (title && url) out.push({ ...meta, title, url, ts });
  }
  return out;
}
async function fetchOne(feed) {
  const r = await fetch(feed.url, { headers: UA, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return parseFeed(await r.text(), { source: feed.name, cat: feed.cat });
}

export default async function handler(req, res) {
  const results = await Promise.allSettled(FEEDS.map(fetchOne));
  const items = [], failed = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') items.push(...r.value);
    else failed.push(FEEDS[i].name);
  });
  items.sort((a, b) => b.ts - a.ts);
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');
  res.status(200).json({ ok: true, updated: new Date().toISOString(), items: items.slice(0, 40), failed });
}
