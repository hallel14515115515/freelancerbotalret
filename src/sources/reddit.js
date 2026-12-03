// Reddit: reads each subreddit's public RSS feed (newest posts).
import { fetchText, parseFeed, stripHtml, toDate } from "../util.js";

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

// Reddit sometimes refuses one address but accepts another, so a few are tried in order.
function feedUrls(sub) {
  const s = encodeURIComponent(sub);
  return [
    `https://www.reddit.com/r/${s}/new/.rss`,
    `https://www.reddit.com/r/${s}/new.rss`,
    `https://old.reddit.com/r/${s}/new/.rss`,
    `https://www.reddit.com/r/${s}/.rss`,
  ];
}

export async function fetchReddit(cfg) {
  const all = [];
  const errors = [];
  for (const sub of cfg.subreddits || []) {
    let ok = false;
    for (const url of feedUrls(sub)) {
      try {
        const xml = await fetchText(url, { headers: { Accept: "application/atom+xml, application/rss+xml, text/xml" } });
        all.push(...parseReddit(xml, sub, cfg));
        ok = true;
        break;
      } catch (err) {
        errors.push(`r/${sub}: ${err.message.split(" for ")[0]}`);
      }
    }
    if (!ok) console.warn(`reddit r/${sub}: all addresses refused`);
  }
  if (all.length === 0 && errors.length) throw new Error(errors.slice(0, 4).join("; "));
  return all;
}
