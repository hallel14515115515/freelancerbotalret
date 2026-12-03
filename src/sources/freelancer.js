// Freelancer.com: official projects API (active projects matching a search).
// If you create a token on Freelancer.com, put it in the FREELANCER_TOKEN secret; without it the bot
// tries the public endpoint, and skips this source if Freelancer refuses.
import { fetchJson, toDate } from "../util.js";

const API = "https://www.freelancer.com/api/projects/0.1/projects/active/";

export function parseFreelancer(json) {
  const projects = json?.result?.projects || [];
  return projects.map((p) => {
    const cur = json?.result?.currencies?.[p.currency?.id]?.code || p.currency?.code || "";
    const budget = p.budget ? `${p.budget.minimum ?? "?"}-${p.budget.maximum ?? "?"} ${cur}`.trim() : "";
    return {
      id: `freelancer:${p.id}`,
      source: "Freelancer.com",
      title: p.title || "Project",
      text: p.preview_description || p.description || "",
      url: p.seo_url ? `https://www.freelancer.com/projects/${p.seo_url}` : `https://www.freelancer.com/projects/${p.id}`,
      createdAt: toDate(p.time_submitted || p.time_updated || Date.now()),
      budget: budget ? `${budget}${p.type === "hourly" ? " / hour" : ""}` : "",
    };
  });
}

export async function fetchFreelancer(cfg) {
  const headers = process.env.FREELANCER_TOKEN ? { "freelancer-oauth-v1": process.env.FREELANCER_TOKEN } : {};
  const all = [];
  for (const q of cfg.queries || []) {
    const url = `${API}?query=${encodeURIComponent(q)}&limit=30&full_description=false&sort_field=time_updated`;
    all.push(...parseFreelancer(await fetchJson(url, { headers })));
  }
  return all;
}
