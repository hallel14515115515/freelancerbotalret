// Decides which posts are worth an alert, and flags ones that look like scams.

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Whole-word matching for English ("intern" must not match "internet"); Hebrew words also match with prefixes/suffixes.
function has(text, words) {
  const t = text.toLowerCase();
  return words.filter((w) => {
    const word = w.toLowerCase();
    if (/[֐-׿]/.test(word) || !/[a-z0-9]/.test(word)) return t.includes(word);
    return new RegExp(`(^|[^a-z0-9])${escapeRegex(word)}($|[^a-z0-9])`).test(t);
  });
}

export function matches(post, config) {
  const text = `${post.title}\n${post.text}`;
  const hits = has(text, config.keywords || []);
  if (hits.length === 0) return null;
  if (has(post.title, config.exclude || []).length > 0) return null;
  const ageHours = (Date.now() - post.createdAt.getTime()) / 36e5;
  if (ageHours > (config.maxPostAgeHours ?? 24)) return null;
  return { keywords: hits, scamFlags: has(text, config.scamWords || []) };
}

// What kind of work is it? Used to pick the right reply draft.
export function kindOf(post) {
  const t = `${post.title} ${post.text}`.toLowerCase();
  if (/(android|ios|iphone|mobile app|react native|flutter|אפליקציה)/.test(t)) return "app";
  if (/(shopify|online store|e-?commerce|woocommerce|חנות)/.test(t)) return "store";
  if (/(landing page|דף נחיתה)/.test(t)) return "landing";
  if (/(web app|webapp|dashboard|saas|full.?stack)/.test(t)) return "webapp";
  return "website";
}

export function isHebrew(text = "") {
  return /[֐-׿]/.test(text);
}
