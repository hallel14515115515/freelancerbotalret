// Small helpers shared by all sources (no external packages needed).

export const USER_AGENT = "freelance-alerts/1.0 (personal job alert bot)";

export async function fetchText(url, { headers = {}, timeoutMs = 20000 } = {}) {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "*/*", ...headers },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.text();
}

export async function fetchJson(url, options) {
  return JSON.parse(await fetchText(url, options));
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'", "#x27": "'", "#x2F": "/" };

export function decodeEntities(s = "") {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z0-9#]+);/gi, (m, name) => (name in ENTITIES ? ENTITIES[name] : m));
}

export function stripHtml(html = "") {
  return decodeEntities(
    html
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
      .replace(/<(br|p|div|li)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? m[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, "$1").trim() : "";
}

/** Parses Atom (<entry>) and RSS (<item>) feeds into simple objects. */
export function parseFeed(xml) {
  const blocks = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return blocks.map((b) => {
    const linkHref = b.match(/<link[^>]*href="([^"]+)"/i);
    const link = linkHref ? decodeEntities(linkHref[1]) : decodeEntities(stripHtml(tag(b, "link")));
    return {
      id: stripHtml(tag(b, "id") || tag(b, "guid")) || link,
      title: stripHtml(tag(b, "title")),
      link,
      date: stripHtml(tag(b, "updated") || tag(b, "published") || tag(b, "pubDate")),
      html: decodeEntities(tag(b, "content") || tag(b, "description") || tag(b, "summary")),
    };
  });
}

export function toDate(value) {
  const d = typeof value === "number" ? new Date(value < 1e12 ? value * 1000 : value) : new Date(value);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export function truncate(s = "", n = 300) {
  return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;
}
