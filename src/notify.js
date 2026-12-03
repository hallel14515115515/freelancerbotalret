// Sends the alert to your phone. Set one (or more) of these secrets:
//   NTFY_TOPIC                         -> free "ntfy" app, no account needed (easiest)
//   TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID -> a Telegram bot
//   DISCORD_WEBHOOK_URL                -> a channel in your own Discord server
// With none of them set, alerts are printed in the terminal.
import { truncate } from "./util.js";

export function formatAlert(post, match, draft) {
  const lines = [];
  if (match.scamFlags.length) lines.push(`WARNING - looks like a possible SCAM (${match.scamFlags.join(", ")}). Be careful!`);
  lines.push(`${post.title}`);
  lines.push(`Source: ${post.source}${post.budget ? ` | Budget: ${post.budget}` : ""}`);
  if (post.text) lines.push("", truncate(post.text, 400));
  lines.push("", `Link: ${post.url}`, "", "Reply draft (read and edit before sending!):", draft);
  return lines.join("\n");
}

async function post(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text().catch(() => "")}`);
}

export async function sendAlert(postData, message) {
  const sent = [];
  const env = process.env;
  if (env.NTFY_TOPIC) {
    await post(env.NTFY_SERVER || "https://ntfy.sh", {
      topic: env.NTFY_TOPIC,
      title: truncate(`New: ${postData.title}`, 120),
      message: truncate(message, 3900),
      click: postData.url,
      tags: ["briefcase"],
    });
    sent.push("ntfy");
  }
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    await post(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      chat_id: env.TELEGRAM_CHAT_ID,
      text: truncate(message, 4000),
      disable_web_page_preview: true,
    });
    sent.push("telegram");
  }
  if (env.DISCORD_WEBHOOK_URL) {
    await post(env.DISCORD_WEBHOOK_URL, { content: truncate(message, 1900) });
    sent.push("discord");
  }
  if (sent.length === 0) {
    console.log("\n==================== NEW ALERT ====================\n" + message);
    sent.push("console");
  }
  return sent;
}
