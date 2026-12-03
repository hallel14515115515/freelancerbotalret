// Builds a short, personal reply draft. Always read and edit it before sending!
import { isHebrew, kindOf } from "./filter.js";

const EN = {
  website: { what: "websites", questions: ["How many pages do you need?", "Do you have a logo, colors and texts ready?"] },
  landing: { what: "landing pages", questions: ["What is the one action visitors should take (call, sign up, buy)?", "Do you already have the texts and images?"] },
  store: { what: "online stores", questions: ["About how many products will you sell?", "Which payment method do you prefer?"] },
  webapp: { what: "web apps", questions: ["Who are the users and what is the main thing they do?", "Do you need user accounts and a database?"] },
  app: { what: "apps", questions: ["Should it work on Android, iPhone or both?", "Is there an existing design or a similar app you like?"] },
};

const HE = {
  website: { what: "אתרים", questions: ["כמה עמודים צריך באתר?", "יש כבר לוגו, צבעים ותכנים?"] },
  landing: { what: "דפי נחיתה", questions: ["מה הפעולה העיקרית שהגולש צריך לעשות (להשאיר פרטים, להתקשר, לקנות)?", "יש כבר טקסטים ותמונות?"] },
  store: { what: "חנויות אינטרנטיות", questions: ["בערך כמה מוצרים יהיו בחנות?", "איך תרצה לקבל תשלומים?"] },
  webapp: { what: "מערכות ואפליקציות ווב", questions: ["מי המשתמשים ומה הדבר העיקרי שהם עושים במערכת?", "צריך הרשמה ומסד נתונים?"] },
  app: { what: "אפליקציות", questions: ["לאנדרואיד, לאייפון או לשניהם?", "יש עיצוב קיים או אפליקציה דומה שאתה אוהב?"] },
};

export function draftReply(post, config) {
  const kind = kindOf(post);
  const name = config.yourName ? config.yourName : "";
  const portfolio = config.portfolioUrl || "[link to your work]";
  const skills = config.skills || "modern web tools";
  const shortTitle = post.title.length > 80 ? post.title.slice(0, 77) + "..." : post.title;

  if (isHebrew(`${post.title} ${post.text}`)) {
    const k = HE[kind];
    return [
      `היי! ראיתי שאתה מחפש מישהו ל"${shortTitle}".`,
      `אני בונה ${k.what} עם ${skills} ויכול להתחיל כבר עכשיו.`,
      `דוגמה לעבודה שלי: ${portfolio}`,
      `כדי לתת לך הצעה מדויקת, שתי שאלות קצרות:`,
      `1. ${k.questions[0]}`,
      `2. ${k.questions[1]}`,
      `אשמח לשלוח תוכנית קצרה ומחיר.${name ? ` ${name}` : ""}`,
    ].join("\n");
  }
  const k = EN[kind];
  return [
    `Hi! I saw your post "${shortTitle}".`,
    `I build ${k.what} with ${skills} and can start right away.`,
    `Example of my work: ${portfolio}`,
    `Two quick questions so I can give you an exact quote:`,
    `1. ${k.questions[0]}`,
    `2. ${k.questions[1]}`,
    `Happy to send a short plan and price.${name ? ` - ${name}` : ""}`,
  ].join("\n");
}
