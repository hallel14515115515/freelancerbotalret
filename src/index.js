// Freelance alerts bot.
//   node src/index.js              -> check all sources once (used by GitHub Actions every few minutes)
//   node src/index.js --watch      -> keep running on your computer and check every few minutes
//   node src/index.js --test-alert -> send one test alert to check that notifications work
import { readFile } from "node:fs/promises";
import { fetchReddit } from "./sources/reddit.js";
import { fetchHackerNews } from "./sources/hackerNews.js";
import { fetchFreelancer } from "./sources/freelancer.js";
import { fetchRemoteOk, fetchWeWorkRemotely } from "./sources/jobBoards.js";
import { matches } from "./filter.js";
import { draftReply } from "./draft.js";
import { formatAlert, sendAlert } from "./notify.js";
import { loadState, saveState } from "./state.js";

const config = JSON.parse(await readFile(new URL("../config.json", import.meta.url), "utf8"));

const SOURCES = [
  ["reddit", (c) => fetchReddit(c)],
  ["hackerNews", () => fetchHackerNews()],
  ["freelancer", (c) => fetchFreelancer(c)],
  ["remoteOk", () => fetchRemoteOk()],
  ["weWorkRemotely", () => fetchWeWorkRemotely()],
];

async function collect() {
  const posts = [];
  for (const [key, fetcher] of SOURCES) {
    const cfg = config.sources?.[key];
    if (!cfg?.enabled) continue;
    try {
      const found = await fetcher(cfg);
      console.log(`${key}: ${found.length} posts`);
      posts.push(...found);
    } catch (err) {
      // one broken source never stops the others
      console.warn(`${key}: skipped (${err.message})`);
    }
  }
  return posts;
}

export async function runOnce() {
  const state = await loadState();
  const posts = await collect();
  const fresh = [];
  for (const p of posts) {
    if (state.seen[p.id]) continue;
    state.seen[p.id] = Date.now();
    const m = matches(p, config);
    if (m) fresh.push({ post: p, match: m });
  }
  fresh.sort((a, b) => b.post.createdAt - a.post.createdAt);

  if (state.firstRun && process.env.ALERT_ON_FIRST_RUN !== "true") {
    // First run: remember what's already there instead of flooding you with old posts.
    console.log(`First run: saved ${posts.length} existing posts (${fresh.length} matching). New ones will be sent from now on.`);
  } else {
    for (const { post, match } of fresh.slice(0, config.maxAlertsPerRun ?? 10)) {
      const message = formatAlert(post, match, draftReply(post, config));
      try {
        const via = await sendAlert(post, message);
        console.log(`Alert sent (${via.join(", ")}): ${post.title}`);
      } catch (err) {
        console.warn(`Could not send alert: ${err.message}`);
        delete state.seen[post.id]; // try again next time
      }
    }
    if (fresh.length > (config.maxAlertsPerRun ?? 10)) console.log(`${fresh.length - config.maxAlertsPerRun} more matches were skipped this round.`);
  }
  await saveState(state);
  return fresh.length;
}

async function testAlert() {
  const post = {
    title: "[Hiring] Need a landing page for my bakery",
    source: "Test",
    text: "Looking for someone to build a simple landing page with a contact form. Budget $300.",
    url: "https://example.com",
    createdAt: new Date(),
    budget: "$300",
  };
  const via = await sendAlert(post, formatAlert(post, { scamFlags: [] }, draftReply(post, config)));
  console.log(`Test alert sent via: ${via.join(", ")}`);
}

const args = process.argv.slice(2);
if (args.includes("--test-alert")) {
  await testAlert();
} else if (args.includes("--watch")) {
  const minutes = Math.max(2, config.watchEveryMinutes ?? 5);
  console.log(`Watching every ${minutes} minutes. Press Ctrl+C to stop.`);
  for (;;) {
    try {
      await runOnce();
    } catch (err) {
      console.warn(`Run failed: ${err.message}`);
    }
    await new Promise((r) => setTimeout(r, minutes * 60000));
  }
} else {
  await runOnce();
}
