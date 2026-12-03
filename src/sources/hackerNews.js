// Hacker News (official public Algolia API).
// 1) the "Freelancer? Seeking freelancer?" thread, if it exists this month
// 2) the monthly "Who is hiring?" thread - only posts that offer freelance / contract / part-time work
import { fetchJson, stripHtml, toDate, truncate } from "../util.js";

const API = "https://hn.algolia.com/api/v1";
const FREELANCE_WORDS = /\b(freelance|freelancer|contract(or)?|part[- ]time|consultant|consulting|project[- ]based)\b/i;

export function findFreelancerThread(storiesJson) {
  return (storiesJson.hits || []).find((h) => /seeking freelancer/i.test(h.title || ""));
}

export function findHiringThread(storiesJson) {
  return (storiesJson.hits || []).find((h) => /who is hiring/i.test(h.title || ""));
}

function toPost(c, sourceLabel, threadId) {
  const text = stripHtml(c.comment_text);
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const header = (lines[0] || "").replace(/^seeking freelancer\s*[-:|]?\s*/i, "").trim();
  // the first line is usually "Company | Role | Location", add the start of the description
  const firstSentence = (lines[1] || "").split(/(?<=[.!?])\s/)[0];
  const title = truncate([firstSentence, header && `(${header})`].filter(Boolean).join(" "), 110) || "Hacker News post";
  return {
    id: `hn:${c.objectID}`,
    source: sourceLabel,
    title,
    text,
    url: `https://news.ycombinator.com/item?id=${c.objectID}`,
    createdAt: toDate(c.created_at_i ?? c.created_at),
    threadId,
  };
}

export function parseHnComments(commentsJson, threadId) {
  return (commentsJson.hits || [])
    .filter((c) => /seeking\s+freelancer/i.test(stripHtml(c.comment_text || "").slice(0, 60)))
    .map((c) => toPost(c, "Hacker News (Seeking freelancer)", threadId));
}

// top-level job posts only (replies are questions/comments), and only freelance-type work
export function parseHiringComments(commentsJson, threadId) {
  return (commentsJson.hits || [])
    .filter((c) => String(c.parent_id) === String(threadId))
    .filter((c) => FREELANCE_WORDS.test(stripHtml(c.comment_text || "").slice(0, 400)))
    .map((c) => toPost(c, "Hacker News (Who is hiring - freelance/contract)", threadId));
}

export async function fetchHackerNews() {
  const stories = await fetchJson(`${API}/search_by_date?tags=story,author_whoishiring&hitsPerPage=10`);
  const posts = [];
  const freelance = findFreelancerThread(stories);
  if (freelance) {
    const comments = await fetchJson(`${API}/search_by_date?tags=comment,story_${freelance.objectID}&hitsPerPage=500`);
    posts.push(...parseHnComments(comments, freelance.objectID));
  }
  const hiring = findHiringThread(stories);
  if (hiring) {
    const comments = await fetchJson(`${API}/search_by_date?tags=comment,story_${hiring.objectID}&hitsPerPage=1000`);
    const found = parseHiringComments(comments, hiring.objectID);
    console.log(`hackerNews: "${hiring.title}" has ${(comments.hits || []).length} comments, ${found.length} offer freelance/contract work`);
    posts.push(...found);
  }
  return posts;
}
