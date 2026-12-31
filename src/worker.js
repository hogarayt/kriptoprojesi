import config from "../public/config.json";

const json = (body) => Response.json(body, { headers: { "cache-control": "max-age=60" } });

async function cached(env, key, minutes, load) {
  const hit = await env.CACHE.get(key, "json");
  if (hit) return hit;
  let data;
  try { data = { items: await load(), at: Date.now() }; }
  catch (e) { data = { items: [], at: Date.now(), error: e.message }; }
  await env.CACHE.put(key, JSON.stringify(data), { expirationTtl: Math.max(60, minutes * 60) });
  return data;
}

const clean = (s = "") => s.replace(/<!\[CDATA\[|\]\]>/g, "")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&").trim();
const tag = (xml, name) => clean(xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1]);

async function news() {
  const results = await Promise.allSettled(Object.entries(config.feeds).map(async ([source, url]) => {
    const res = await fetch(url, { headers: { "user-agent": "crypto-desk/1.0" } });
    if (!res.ok) throw new Error(source + " " + res.status);
    return [...(await res.text()).matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 30).map(([, x]) => ({
      source, text: tag(x, "title"), url: tag(x, "link"), time: Date.parse(tag(x, "pubDate")) || 0
    }));
  }));
  const items = results.flatMap(r => r.value || []).sort((a, b) => b.time - a.time);
  if (!items.length) throw new Error("No news feed responded");
  return items;
}

async function tweets(env) {
  if (!env.X_BEARER_TOKEN) throw new Error("Add the X_BEARER_TOKEN secret in Cloudflare to show posts");
  const from = config.xAccounts.map(a => "from:" + a).join(" OR ");
  const params = new URLSearchParams({
    query: `(${from}) -is:retweet -is:reply`, max_results: "10",
    "tweet.fields": "created_at", expansions: "author_id", "user.fields": "username"
  });
  const res = await fetch("https://api.x.com/2/tweets/search/recent?" + params,
    { headers: { authorization: "Bearer " + env.X_BEARER_TOKEN } });
  if (!res.ok) throw new Error("X API returned " + res.status);
  const body = await res.json();
  const users = Object.fromEntries((body.includes?.users || []).map(u => [u.id, u.username]));
  return (body.data || []).map(t => ({
    source: "@" + users[t.author_id], text: t.text, time: Date.parse(t.created_at),
    url: `https://x.com/${users[t.author_id]}/status/${t.id}`
  }));
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/news") return json(await cached(env, "news", +env.NEWS_CACHE_MINUTES, news));
    if (pathname === "/api/tweets") return json(await cached(env, "tweets", +env.TWEET_CACHE_MINUTES, () => tweets(env)));
    return new Response("Not found", { status: 404 });
  }
};
