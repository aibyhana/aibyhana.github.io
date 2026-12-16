// The profile: the second brain as a game, like Habitica. Every note earns XP; XP makes levels; levels and the biggest
// topic make a title. There are stats, a level for each topic, badges to unlock, a calendar of the days written,
// and the latest notes as a quest log. Everything is worked out from the notes when the site is built, so it keeps
// itself up to date. The pictures of the badges are in styles/pixels.css; the look is in styles/pages/profile.css.
import { esc, attr, niceDate } from "./html.js";

// what a note is worth: 20 XP for writing it, 1 for every 25 words of prose (at most 40), 10 for every solution
// (a block of code), and 15 more once it has settled. The same rule is written out at the foot of the page.
const solutionsIn = n => Math.floor((String(n.body || "").match(/^\s*(```|~~~)/gm) || []).length / 2);
const wordsIn = n => String(n.text || "").split(/\s+/).filter(Boolean).length;
export const xpOf = n => 20 + Math.min(40, Math.floor(wordsIn(n) / 25)) + 10 * solutionsIn(n) + (n.status === "settled" ? 15 : 0);

// levels: level 2 at 100 XP, 3 at 300, 4 at 600, 5 at 1,000: each one asks 100 more than the last
const startOf = level => 50 * (level - 1) * level;
export function levelOf(xp) { let l = 1; while (startOf(l + 1) <= xp) l++; return l; }
const RANKS = [[1, "Novice"], [2, "Apprentice"], [4, "Adept"], [6, "Expert"], [9, "Master"], [13, "Grandmaster"]];
const rankOf = level => RANKS.filter(r => level >= r[0]).pop()[1];

const DAY = 86400000;
const iso = d => new Date(d).toISOString().slice(0, 10);
// how many days in a row, counting back from a day, had a note
function runFrom(days, day) { let n = 0, t = Date.parse(day); while (days.has(iso(t))) { n++; t -= DAY; } return n; }

const bar = (part, whole, cls, label) => '<span class="pf-bar ' + cls + '" role="img" aria-label="' + attr(label) + '"><span style="width:' + Math.max(0, Math.min(100, whole ? (100 * part) / whole : 0)).toFixed(1) + '%"></span></span>';
const num = n => n.toLocaleString("en-GB");

export function profilePage(SITE, B, today) {
  const notes = B.notes, now = today || iso(Date.now());
  const xp = notes.reduce((s, n) => s + xpOf(n), 0), level = levelOf(xp);
  const from = startOf(level), to = startOf(level + 1);
  const top = B.top[0], title = rankOf(level) + (top ? " of " + top.name : "");

  // the stats
  const words = notes.reduce((s, n) => s + wordsIn(n), 0), solutions = notes.reduce((s, n) => s + solutionsIn(n), 0);
  const settled = notes.filter(n => n.status === "settled").length;
  const days = new Map(); for (const n of notes) if (n.date) days.set(n.date, (days.get(n.date) || 0) + 1);
  const dayset = new Set(days.keys());
  const yesterday = iso(Date.parse(now) - DAY);
  const current = dayset.has(now) ? runFrom(dayset, now) : runFrom(dayset, yesterday);
  // the longest run: counted back from every day that is the last of its run
  const longest = [...dayset].reduce((m, d) => Math.max(m, dayset.has(iso(Date.parse(d) + DAY)) ? 0 : runFrom(dayset, d)), 0);
  const leafTopics = B.topics.filter(t => t.notes && t.notes.length);

  const stats = [["Notes written", num(notes.length)], ["Solutions written", num(solutions)], ["Words of prose", num(words)],
    ["Settled notes", num(settled)], ["Topics explored", num(leafTopics.length)],
    ["Days in a row, now", current + (current === 1 ? " day" : " days")], ["Most days in a row", longest + (longest === 1 ? " day" : " days")]];

  // a level for every topic, from the XP of its notes, on the same curve
  const skills = leafTopics.map(t => { const x = t.notes.reduce((s, n) => s + xpOf(n), 0), l = levelOf(x); return { name: t.name, href: t.href, x, l, a: startOf(l), b: startOf(l + 1) }; })
    .sort((a, b) => b.x - a.x);

  // the badges: what each asks, and how far along it is
  const BADGES = [
    ["star", "First note", "Write a note.", notes.length, 1],
    ["trophy", "Ten notes", "Write ten notes.", notes.length, 10],
    ["flame", "On a roll", "Write on three days in a row.", longest, 3],
    ["flame", "A whole week", "Write on seven days in a row.", longest, 7],
    ["scroll", "Wordsmith", "Write 1,000 words of prose.", words, 1000],
    ["medal", "Problem solver", "Write ten solutions.", solutions, 10],
    ["flower", "In full bloom", "Let ten notes settle.", settled, 10],
    ["folder", "Explorer", "Write in three topics.", leafTopics.length, 3],
    ["trophy", "Fifty notes", "Write fifty notes.", notes.length, 50],
    ["crown", "A hundred solutions", "Write a hundred solutions.", solutions, 100],
  ];
  const won = BADGES.filter(b => b[3] >= b[4]).length;

  // the calendar: the last twelve weeks, a square for every day, greener the more was written
  // twelve columns of weeks, Monday at the top, ending with this week
  const end = Date.parse(now), monday = end - ((new Date(end).getUTCDay() + 6) % 7) * DAY, first = monday - 11 * 7 * DAY;
  const cells = [];
  for (let t = first; t <= monday + 6 * DAY; t += DAY) {
    const d = iso(t), c = days.get(d) || 0, future = t > end;
    cells.push('<i class="pf-d' + (future ? " later" : c >= 3 ? " l3" : c === 2 ? " l2" : c === 1 ? " l1" : "") + (d === now ? " today" : "") + '"' + (future ? "" : ' title="' + attr(niceDate(d) + ": " + (c ? c + (c === 1 ? " note" : " notes") : "nothing written")) + '"') + "></i>");
  }

  const quests = B.byDate.slice(0, 6);
  const h = '<section id="z-list" class="pf">' +
    '<h1 tabindex="-1">Profile</h1>' +
    '<p class="pf-title">' + esc(title) + "</p>" +
    '<div class="pf-level"><p class="pf-lv"><span>Level</span> <b>' + level + "</b></p>" +
    bar(xp - from, to - from, "xp", (xp - from) + " of " + (to - from) + " XP to the next level") +
    '<p class="pf-xp">' + num(xp) + " XP. " + num(to - xp) + " more to level " + (level + 1) + ".</p></div>" +

    '<section class="s-sec"><div class="s-head"><h2>Character sheet</h2></div><table class="pf-sheet"><tbody>' +
    stats.map(s => "<tr><th scope=\"row\">" + esc(s[0]) + "</th><td>" + esc(s[1]) + "</td></tr>").join("") + "</tbody></table></section>" +

    '<section class="s-sec"><div class="s-head"><h2>Skills</h2></div><ul class="pf-skills">' +
    skills.map(s => '<li><a href="' + attr(s.href) + '">' + esc(s.name) + '</a><span class="pf-sl">Level ' + s.l + ", <span>" + num(s.x) + " XP</span></span>" + bar(s.x - s.a, s.b - s.a, "skill", s.name + ": " + (s.x - s.a) + " of " + (s.b - s.a) + " XP to the next level") + "</li>").join("") + "</ul></section>" +

    '<section class="s-sec"><div class="s-head"><h2>Achievements</h2><span class="pf-won">' + won + " of " + BADGES.length + "</span></div><ul class=\"pf-badges\">" +
    BADGES.map(b => { const ok = b[3] >= b[4]; return '<li class="' + (ok ? "won" : "locked") + '"><i class="pf-ic" style="background-image:var(--px-' + b[0] + ')" aria-hidden="true"></i><span><b>' + esc(b[1]) + "</b><small>" + esc(b[2]) + (ok ? "" : " " + num(Math.min(b[3], b[4])) + " of " + num(b[4]) + ".") + "</small></span>" + '<span class="s-sr">' + (ok ? "Unlocked." : "Not yet.") + "</span></li>"; }).join("") + "</ul></section>" +

    '<section class="s-sec"><div class="s-head"><h2>Writing calendar</h2></div><div class="pf-cal" role="img" aria-label="' + attr("Notes written on " + dayset.size + " days in the last twelve weeks") + '">' + cells.join("") + "</div>" +
    '<p class="pf-key"><i class="pf-d"></i> nothing <i class="pf-d l1"></i> one note <i class="pf-d l2"></i> two <i class="pf-d l3"></i> three or more</p></section>' +

    '<section class="s-sec"><div class="s-head"><h2>Quest log</h2></div><ul class="pf-quests">' +
    quests.map(n => '<li><a href="' + attr(n.href) + '">' + esc(n.title) + '</a><span class="pf-plus">+' + xpOf(n) + " XP</span><time>" + esc(niceDate(n.date)) + "</time></li>").join("") + "</ul></section>" +

    '<section class="s-sec"><div class="s-head"><h2>How XP works</h2></div><p class="pf-rule">Every note earns 20 XP, 1 more for every 25 words of prose (up to 40), 10 for every solution in it, and 15 once it has settled. ' +
    "Level 2 starts at 100 XP, level 3 at 300, level 4 at 600, and each level after asks 100 more than the one before. Everything here is counted from the notes, as of " + esc(niceDate(now)) + ".</p></section>" +
    "</section>";
  return { path: "/profile/", title: "Profile", section: "profile", description: "My second brain as a game: level, XP, skills and achievements, counted from the notes.", html: h };
}
