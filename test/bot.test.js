import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseReddit, parseRedditApi, isHiringPost } from "../src/sources/reddit.js";
import { findFreelancerThread, findHiringThread, parseHnComments, parseHiringComments } from "../src/sources/hackerNews.js";
import { parseFreelancer } from "../src/sources/freelancer.js";
import { parseRemoteOk } from "../src/sources/jobBoards.js";
import { matches, kindOf, isHebrew } from "../src/filter.js";
import { draftReply } from "../src/draft.js";
import { formatAlert } from "../src/notify.js";
import { loadState, saveState } from "../src/state.js";

const config = JSON.parse(readFileSync(new URL("../config.json", import.meta.url), "utf8"));
const nowIso = new Date().toISOString();
const nowEpoch = Math.floor(Date.now() / 1000);
const fixture = (name) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")
    .replaceAll("REPLACE_NOW", nowIso)
    .replaceAll("REPLACE_EPOCH", String(nowEpoch));

test("reddit: keeps [Hiring] posts, drops [For Hire] posts", () => {
  const posts = parseReddit(fixture("reddit.xml"), "forhire");
  assert.equal(posts.length, 2);
  assert.equal(posts[0].title, "[Hiring] Landing page for my bakery");
  assert.match(posts[0].text, /landing page for my bakery/);
  assert.equal(posts[0].url, "https://www.reddit.com/r/forhire/comments/abc123/hiring_landing_page_for_bakery/");
  assert.ok(posts[0].createdAt instanceof Date);
});

test("reddit: hiring detection", () => {
  assert.equal(isHiringPost("[For Hire] I build sites"), false);
  assert.equal(isHiringPost("[HIRING] need app"), true);
  assert.equal(isHiringPost("Looking for a web designer"), true);
  assert.equal(isHiringPost("My portfolio"), false);
});

test("hacker news: finds the freelancer thread and SEEKING FREELANCER comments only", () => {
  const thread = findFreelancerThread(JSON.parse(fixture("hn_stories.json")));
  assert.equal(thread.objectID, "40000002");
  const posts = parseHnComments(JSON.parse(fixture("hn_comments.json")), thread.objectID);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].url, "https://news.ycombinator.com/item?id=40000100");
  assert.match(posts[0].text, /React developer/);
});

test("hacker news: 'Who is hiring' keeps only top-level freelance/contract posts", () => {
  const thread = findHiringThread(JSON.parse(fixture("hn_stories.json")));
  assert.equal(thread.objectID, "40000001");
  const posts = parseHiringComments(JSON.parse(fixture("hn_hiring.json")), thread.objectID);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].url, "https://news.ycombinator.com/item?id=500");
  assert.match(posts[0].title, /rebuild our website/);
  assert.ok(matches(posts[0], config));
});

test("reddit API: parses posts and drops [For Hire]", () => {
  const posts = parseRedditApi(JSON.parse(fixture("reddit_api.json")), "forhire");
  assert.equal(posts.length, 1);
  assert.equal(posts[0].id, "reddit:t3_x1");
  assert.equal(posts[0].url, "https://www.reddit.com/r/forhire/comments/x1/hiring_shopify/");
  assert.equal(kindOf(posts[0]), "store");
});

test("freelancer: parses projects with budget and link", () => {
  const posts = parseFreelancer(JSON.parse(fixture("freelancer.json")));
  assert.equal(posts.length, 2);
  assert.equal(posts[0].url, "https://www.freelancer.com/projects/wordpress/build-wordpress-website-dental");
  assert.equal(posts[0].budget, "250-750 USD");
});

test("remoteok: skips the legal notice row", () => {
  const posts = parseRemoteOk(JSON.parse(fixture("remoteok.json")));
  assert.equal(posts.length, 1);
  assert.equal(posts[0].title, "Contract Shopify Developer at ShopCo");
});

test("filter: matches web/app work, ignores other work, flags scams", () => {
  const reddit = parseReddit(fixture("reddit.xml"), "forhire");
  const bakery = matches(reddit[0], config);
  assert.ok(bakery);
  assert.deepEqual(bakery.scamFlags, []);
  const scam = matches(reddit[1], config);
  assert.ok(scam);
  assert.ok(scam.scamFlags.includes("telegram"));
  assert.ok(scam.scamFlags.includes("usdt"));
  const fl = parseFreelancer(JSON.parse(fixture("freelancer.json")));
  assert.ok(matches(fl[0], config));
  assert.equal(matches(fl[1], config), null); // data entry is not web/app work
});

test("filter: whole words only (intern must not block internet)", () => {
  const post = { title: "[Hiring] Website for my internet cafe", text: "", createdAt: new Date() };
  assert.ok(matches(post, config));
  const internship = { title: "[Hiring] Web developer internship", text: "website", createdAt: new Date() };
  assert.equal(matches(internship, config), null);
});

test("filter: old posts are skipped", () => {
  const old = { title: "[Hiring] website", text: "", createdAt: new Date(Date.now() - 3 * 864e5) };
  assert.equal(matches(old, config), null);
});

test("draft: English and Hebrew replies with the right questions", () => {
  const app = { title: "Need an Android app for my gym", text: "", createdAt: new Date() };
  assert.equal(kindOf(app), "app");
  const en = draftReply(app, config);
  assert.match(en, /I build apps/);
  assert.match(en, /Android, iPhone or both/);
  assert.match(en, /quotecraftaii\.netlify\.app/);

  const he = { title: "מחפש מישהו שיבנה לי אתר לעסק", text: "", createdAt: new Date() };
  assert.equal(isHebrew(he.title), true);
  const heDraft = draftReply(he, config);
  assert.match(heDraft, /אני בונה אתרים/);
  assert.match(heDraft, /כמה עמודים/);
});

test("alert text includes scam warning, link and draft", () => {
  const post = { title: "[Hiring] Website", source: "Reddit r/forhire", text: "pay in crypto", url: "https://x.y", createdAt: new Date() };
  const msg = formatAlert(post, { scamFlags: ["crypto"] }, "DRAFT");
  assert.match(msg, /SCAM/);
  assert.match(msg, /https:\/\/x\.y/);
  assert.match(msg, /DRAFT/);
});

test("state: remembers seen posts and forgets old ones", async () => {
  const file = `/tmp/claude-0/-home-user/4aa92d56-2288-5a47-88cd-ced4af98f1df/scratchpad/state-test-${Date.now()}.json`;
  const s = await loadState(file);
  assert.equal(s.firstRun, true);
  s.seen.new = Date.now();
  s.seen.old = Date.now() - 30 * 864e5;
  await saveState(s, file);
  const again = await loadState(file);
  assert.equal(again.firstRun, false);
  assert.ok(again.seen.new);
  assert.equal(again.seen.old, undefined);
});
