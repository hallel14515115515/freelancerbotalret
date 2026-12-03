// Remote job boards with public feeds (mostly longer jobs, off by default in config.json).
import { fetchJson, fetchText, parseFeed, stripHtml, toDate } from "../util.js";

// RemoteOK asks that you link back to them - the alert always links to the RemoteOK page.
export function parseRemoteOk(json) {
  return (Array.isArray(json) ? json : [])
    .filter((j) => j && j.id && j.position)
    .map((j) => ({
      id: `remoteok:${j.id}`,
      source: "RemoteOK",
      title: `${j.position}${j.company ? ` at ${j.company}` : ""}`,
      text: stripHtml(j.description || "") + (j.tags ? `\nTags: ${j.tags.join(", ")}` : ""),
      url: j.url || `https://remoteok.com/remote-jobs/${j.id}`,
      createdAt: toDate(j.epoch || j.date),
    }));
}

export async function fetchRemoteOk() {
  return parseRemoteOk(await fetchJson("https://remoteok.com/api"));
}

export function parseWwr(xml) {
  return parseFeed(xml).map((e) => ({
    id: `wwr:${e.id}`,
    source: "We Work Remotely",
    title: e.title,
    text: stripHtml(e.html),
    url: e.link,
    createdAt: toDate(e.date),
  }));
}

export async function fetchWeWorkRemotely() {
  const feeds = [
    "https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss",
    "https://weworkremotely.com/categories/remote-front-end-programming-jobs.rss",
  ];
  const all = [];
  for (const f of feeds) all.push(...parseWwr(await fetchText(f)));
  return all;
}
