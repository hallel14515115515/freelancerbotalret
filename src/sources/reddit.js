// Reddit.
// Reddit blocks anonymous reading from servers like GitHub's, so the reliable way is a free Reddit API key:
// reddit.com/prefs/apps -> "create another app" -> type "script" -> put the id and secret in the
// REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET secrets. Without them this source is skipped quietly.
import { fetchText, parseFeed, stripHtml, toDate, USER_AGENT } from "../util.js";

// Keeps posts from people who want to HIRE someone (not people offering their own services).
export function isHiringPost(title) {
  if (/\[\s*for\s*hire\s*\]/i.test(title)) return false;
  if (/\[\s*hiring\s*\]/i.test(title)) return true;
  return /\b(hiring|looking for|need(ed)?|seeking)\b/i.test(title);
}

export function parseReddit(xml, subreddit, { onlyHiringPosts = true } = {}) {
  return parseFeed(xml)
    .filter((e) => !onlyHiringPosts || isHiringPost(e.title))
    .map((e) => ({
      id: `reddit:${e.id}`,
      source: `Reddit r/${subreddit}`,
      title: e.title,
      text: stripHtml(e.html),
      url: e.link,
      createdAt: toDate(e.date),
    }));
}

// JSON from the official API (oauth.reddit.com)
export function parseRedditApi(json, subreddit, { onlyHiringPosts = true } = {}) {
  return (json?.data?.children || [])
    .map((c) => c.data)
    .filter((d) => d && (!onlyHiringPosts || isHiringPost(d.title || "")))
    .map((d) => ({
      id: `reddit:t3_${d.id}`,
      source: `Reddit r/${subreddit}`,
      title: d.title,
      text: d.selftext || "",
      url: `https://www.reddit.com${d.permalink}`,
      createdAt: toDate(d.created_utc),
    }));
}

async function getToken() {
  const id = process.env.REDDIT_CLIENT_ID;
  const secret = process.env.REDDIT_CLIENT_SECRET;
  const res = await fetch("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": USER_AGENT,
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Reddit login failed (${res.status}) - check REDDIT_CLIENT_ID / REDDIT_CLIENT_SECRET`);
  return (await res.json()).access_token;
}

export async function fetchReddit(cfg) {
  const subs = cfg.subreddits || [];
  const all = [];
  if (process.env.REDDIT_CLIENT_ID && process.env.REDDIT_CLIENT_SECRET) {
    const token = await getToken();
    for (const sub of subs) {
      const res = await fetch(`https://oauth.reddit.com/r/${encodeURIComponent(sub)}/new?limit=50&raw_json=1`, {
        headers: { Authorization: `Bearer ${token}`, "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        console.warn(`reddit r/${sub}: ${res.status}`);
        continue;
      }
      all.push(...parseRedditApi(await res.json(), sub, cfg));
    }
    return all;
  }
  // no API key: try the public feed once; if Reddit refuses, skip (it usually refuses servers)
  try {
    const xml = await fetchText(`https://www.reddit.com/r/${encodeURIComponent(subs[0])}/new/.rss`);
    all.push(...parseReddit(xml, subs[0], cfg));
    for (const sub of subs.slice(1)) {
      all.push(...parseReddit(await fetchText(`https://www.reddit.com/r/${encodeURIComponent(sub)}/new/.rss`), sub, cfg));
    }
  } catch (err) {
    if (all.length === 0) throw new Error("Reddit refuses reading without an API key (add REDDIT_CLIENT_ID / REDDIT_CLIENT_SECRET to enable it)");
  }
  return all;
}
