// Hacker News: the monthly "Ask HN: Freelancer? Seeking freelancer?" thread (official public Algolia API).
import { fetchJson, stripHtml, toDate, truncate } from "../util.js";

const API = "https://hn.algolia.com/api/v1";

export function findFreelancerThread(storiesJson) {
  return (storiesJson.hits || []).find((h) => /seeking freelancer/i.test(h.title || ""));
}

export function parseHnComments(commentsJson, threadId) {
  return (commentsJson.hits || [])
    .filter((c) => /^\s*(<p>)?\s*seeking freelancer/i.test(c.comment_text || ""))
    .map((c) => {
      const text = stripHtml(c.comment_text);
      const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
      const header = (lines[0] || "").replace(/^seeking freelancer\s*[-:|]?\s*/i, "").trim();
      // the first line is usually just "Remote" or a location, so add the start of the description
      const firstSentence = (lines[1] || "").split(/(?<=[.!?])\s/)[0];
      const title = truncate([firstSentence, header && `(${header})`].filter(Boolean).join(" "), 100) || "Seeking freelancer";
      return {
        id: `hn:${c.objectID}`,
        source: "Hacker News (Seeking freelancer)",
        title,
        text,
        url: `https://news.ycombinator.com/item?id=${c.objectID}`,
        createdAt: toDate(c.created_at_i ?? c.created_at),
        threadId,
      };
    });
}

export async function fetchHackerNews() {
  const stories = await fetchJson(`${API}/search_by_date?tags=story,author_whoishiring&hitsPerPage=10`);
  const thread = findFreelancerThread(stories);
  if (!thread) return [];
  const comments = await fetchJson(`${API}/search_by_date?tags=comment,story_${thread.objectID}&hitsPerPage=200`);
  return parseHnComments(comments, thread.objectID);
}
