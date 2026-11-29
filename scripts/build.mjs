// Rebuild the CSVs in data/ from archive/ (no network; Node 18+).
//   node scripts/build.mjs
//
// data/social-platform-users.csv  one row per series and quarter: the figure in the most recent
//                                 filing that reports it, with the earliest figure found in the selected filings alongside
// data/series.csv                 one row per series: company, platform, measure as reported, segment,
//                                 definition, how it is measured, first and last quarter, status
// data/all-reported.csv           audit file: selected observations per series, quarter and filing
//
// Each series is one company's own measure under its own name. Series are never added up across companies.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseCsv, toCsv } from "./lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARCHIVE = join(ROOT, "archive");
const filings = parseCsv(readFileSync(join(ARCHIVE, "filings.csv"), "utf8")).filter((f) => f.extract);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const QEND = { 1: "03-31", 2: "06-30", 3: "09-30", 4: "12-31" };
const qEnd = (y, q) => `${y}-${QEND[q]}`;
const qOf = (iso) => [+iso.slice(0, 4), Math.ceil(+iso.slice(5, 7) / 3)];
const label = ([y, q]) => `${y}Q${q}`;
const shift = ([y, q], d) => { const n = y * 4 + (q - 1) + d; return [Math.floor(n / 4), (n % 4) + 1]; };
// The quarter an earnings release reports on: the last quarter that ended before the filing date.
const releaseQuarter = (filed) => shift(qOf(filed), -1);
const monthQuarter = (month, year) => [+year, Math.ceil((MONTHS.indexOf(month) + 1) / 3)];
const ORD = { first: 1, second: 2, third: 3, fourth: 4 };
const sameQ = (a, b) => a[0] === b[0] && a[1] === b[1];

const reported = [];
const seenFig = new Map();
const base = (f) => ({ company: f.company, form: f.form, accession: f.accession, filed: f.filed, filing_url: f.url });
function add(f, series_id, quarter, value, value_as_reported, evidence) {
  if (!/^\d+(\.\d+)?$/.test(String(value))) throw new Error(`bad value ${value} in ${f.accession}`);
  // one figure per series, quarter and filing: a filing that repeats a figure (in its letter and press
  // release, or in a sentence and a table) is recorded once; two different figures stop the build
  const key = `${series_id}|${label(quarter)}|${f.accession}`, prev = seenFig.get(key);
  if (prev !== undefined) { if (+prev !== +value) throw new Error(`conflict in ${f.accession}: ${series_id} ${label(quarter)} ${prev} vs ${value}`); return; }
  seenFig.set(key, String(value));
  reported.push({ series_id, period: label(quarter), period_end: qEnd(...quarter), value: String(value), value_as_reported, ...base(f), evidence });
}
const toMillions = (n, unit) => (unit === "billion" ? String(Math.round(+n * 1000 * 1000) / 1000) : n);
const blocks = (text) => {
  // SENTENCE lines and TABLE blocks (rows of tab-separated cells)
  const out = [];
  for (const line of text.trim().split("\n")) {
    if (line.startsWith("SENTENCE\t")) out.push({ sentence: line.slice(9) });
    else if (/^TABLE \d+$/.test(line)) out.push({ rows: [] });
    else out.at(-1).rows.push(line.split("\t"));
  }
  return out;
};

// ---------- Meta: one sentence per metric in each release, figure for the quarter just ended ----------
const META = { DAP: "meta-family-daily-active-people", DAUs: "facebook-daily-active-users", MAUs: "facebook-monthly-active-users" };
for (const f of filings.filter((f) => f.company === "meta")) {
  const rq = releaseQuarter(f.filed);
  const seen = new Set();
  for (const { sentence } of blocks(readFileSync(join(ARCHIVE, f.extract), "utf8"))) {
    for (const m of sentence.matchAll(/(Mobile )?\(?\b(DAUs|MAUs|DAP)\)? (?:were|was) ([\d.]+) (million|billion) (?:on average for ([A-Z][a-z]+) (\d{4})|as of ([A-Z][a-z]+) \d{1,2}, (\d{4}))/g)) {
      if (m[1]) continue; // Mobile DAUs / Mobile MAUs
      const q = m[5] ? monthQuarter(m[5], m[6]) : monthQuarter(m[7], m[8]);
      if (!sameQ(q, rq)) throw new Error(`Meta ${f.accession}: ${m[0]} is not for ${label(rq)}`);
      if (seen.has(m[2])) continue;
      seen.add(m[2]);
      add(f, META[m[2]], q, toMillions(m[3], m[4]), `${m[3]} ${m[4]}`, m[0]);
    }
  }
}

// ---------- Twitter ----------
const TW_MAU = "twitter-monthly-active-users", TW_SMS = "twitter-monthly-active-users-incl-sms-fast-followers", TW_MDAU = "twitter-monetizable-daily-active-users";
const twQ = (s) => {
  const m = s.match(/\b(?:for|in) (?:the )?(?:Q([1-4])\b|(first|second|third|fourth) quarter)|as of ([A-Z][a-z]+),? \d{1,2}, (\d{4})|^Q([1-4]) average/);
  if (!m) return null;
  return m[1] || m[5] ? +(m[1] || m[5]) : m[2] ? ORD[m[2]] : Math.ceil((MONTHS.indexOf(m[3]) + 1) / 3);
};
const twTableQ = (h) => { const m = h.match(/Q([1-4])\s*['’](\d{2})/); return m ? [2000 + +m[2], +m[1]] : null; };
for (const f of filings.filter((f) => f.company === "twitter")) {
  const rq = releaseQuarter(f.filed);
  const inSmsEra = f.filed >= "2015-07-01" && f.filed < "2016-03-01"; // releases for Q2-Q4 2015
  for (const b of blocks(readFileSync(join(ARCHIVE, f.extract), "utf8"))) {
    if (b.sentence) {
      const s = b.sentence;
      // the company-wide figure for the quarter just ended
      const cur = s.match(/(Total )?average (monthly active users|Monthly Active Users|MAUs?|monthly active usage|monetizable daily active (?:users|usage)|monetizable DAU|mDAU)\b(?: \((?:MAUs?|mDAU)\))?(?: \(\d\)| \d)? (?:were|was|reached) (\d+(?:\.\d)?)(?: \(\d\))? million/i);
      const ex = s.match(/Excluding SMS Fast Followers, MAUs were (\d+) million/);
      if (/reached/.test(cur?.[0] ?? "") && /said|CEO/.test(s)) continue; // quotations
      const q = twQ(s);
      if (q && q !== rq[1]) throw new Error(`Twitter ${f.accession}: sentence quarter Q${q} vs release ${label(rq)}: ${s}`);
      if (cur) {
        const isMdau = /monetizable|mDAU/i.test(cur[2]);
        const id = isMdau ? TW_MDAU : inSmsEra ? TW_SMS : TW_MAU;
        add(f, id, rq, cur[3], `${cur[3]} million`, cur[0]);
        // "compared to N million in the same period of the previous year / in the previous quarter"
        const yoy = s.match(/compared to (\d+(?:\.\d)?)(?: \(\d\))? million in the (?:same period of the previous year|year ago period)/);
        const qoq = s.match(/compared to (\d+(?:\.\d)?) million in the previous quarter/);
        if (yoy) add(f, id, shift(rq, -4), yoy[1], `${yoy[1]} million`, yoy[0]);
        if (qoq) add(f, id, shift(rq, -1), qoq[1], `${qoq[1]} million`, qoq[0]);
      }
      if (ex) {
        add(f, TW_MAU, rq, ex[1], `${ex[1]} million`, ex[0]);
        const qoq = s.match(/compared to (\d+) million in the previous quarter/);
        if (qoq) add(f, TW_MAU, shift(rq, -1), qoq[1], `${qoq[1]} million`, `Excluding SMS Fast Followers ... ${qoq[0]}`);
      }
      if (!cur && !ex) throw new Error(`Twitter ${f.accession}: unparsed sentence: ${s.slice(0, 200)}`);
    } else {
      // tables: MAU adjustment (October 2017), mDAU metrics (February 2019), mDAU recast (April 2022)
      let head = null, block = "";
      for (const r of b.rows) {
        if (/^Recast mDAU|^Previously reported mDAU|^Difference/.test(r[0])) { block = r[0]; continue; }
        if (r.some((c) => twTableQ(c))) { head = r.map(twTableQ); continue; }
        let id = null;
        if (r[0] === "Adjusted MAU") id = TW_MAU;
        else if (r[0] === "Monetizable Daily Active Usage (mDAU): Worldwide") id = TW_MDAU;
        else if (r[0] === "Global" && /^Recast/.test(block)) id = TW_MDAU;
        if (!id) continue;
        const cells = r.slice(1), qs = head.filter(Boolean);
        if (cells.length !== qs.length) throw new Error(`Twitter ${f.accession}: ${cells.length} cells for ${qs.length} quarters`);
        cells.forEach((c, i) => { const v = c.replace(/\*+$/, ""); if (v !== "N/A") add(f, id, qs[i], v, `${v} million`, `${block ? block + ": " : ""}${r.join(" | ")}`); });
      }
    }
  }
}

// ---------- Snap ----------
const SNAP = { "DAU (in millions)": "snap-daily-active-users", "North America": "snap-daily-active-users-north-america", Europe: "snap-daily-active-users-europe", "Rest of World": "snap-daily-active-users-rest-of-world" };
for (const f of filings.filter((f) => f.company === "snap")) {
  const rq = releaseQuarter(f.filed);
  for (const b of blocks(readFileSync(join(ARCHIVE, f.extract), "utf8"))) {
    if (b.sentence) {
      const s = b.sentence;
      // "DAUs grew from 122 million in Q1 2016 to 166 million in Q1 2017" ... "from 158 million in Q4 2016"
      let any = false;
      for (const m of s.matchAll(/(?:from|to) (\d+) million in Q([1-4]) (\d{4})/g)) { add(f, SNAP["DAU (in millions)"], [+m[3], +m[2]], m[1], `${m[1]} million`, s); any = true; }
      const seq = s.match(/increased [\d.]+ million or \d+% sequentially to (\d+) million/);
      if (seq) { add(f, SNAP["DAU (in millions)"], rq, seq[1], `${seq[1]} million`, s); any = true; }
      if (!any && !/increased [\d.]+ million or \d+% year-over-year\.$/.test(s)) throw new Error(`Snap ${f.accession}: unparsed ${s}`);
    } else {
      const qs = b.rows[0].map((h) => { const m = h.match(/^Q([1-4]) (\d{4})$/); if (!m) throw new Error(`Snap header ${h}`); return [+m[2], +m[1]]; });
      if (!sameQ(qs.at(-1), rq)) throw new Error(`Snap ${f.accession}: table ends ${label(qs.at(-1))}, release ${label(rq)}`);
      for (const r of b.rows.slice(1)) {
        const key = r[0].replace(/ \(\d\)$/, "");
        if (!SNAP[key]) continue;
        const cells = r.slice(1);
        if (cells.length !== qs.length) throw new Error(`Snap ${f.accession}: row ${r[0]} has ${cells.length} cells`);
        cells.forEach((c, i) => add(f, SNAP[key], qs[i], c, `${c} million`, r.join(" | ")));
      }
    }
  }
}

// ---------- Pinterest and Reddit: current quarter and same quarter a year earlier ----------
const PIN = { Global: "pinterest-monthly-active-users", "United States": "pinterest-monthly-active-users-us", International: "pinterest-monthly-active-users-international", "U.S. and Canada": "pinterest-monthly-active-users-us-canada", Europe: "pinterest-monthly-active-users-europe", "Rest of World": "pinterest-monthly-active-users-rest-of-world" };
const RED = { "DAUq: Global": "reddit-daily-active-uniques", "DAUq: U.S.": "reddit-daily-active-uniques-us", "DAUq: International": "reddit-daily-active-uniques-international", "WAUq: Global": "reddit-weekly-active-uniques", "WAUq: U.S.": "reddit-weekly-active-uniques-us", "WAUq: International": "reddit-weekly-active-uniques-international" };
for (const f of filings.filter((f) => f.company === "pinterest" || f.company === "reddit")) {
  const rq = releaseQuarter(f.filed);
  for (const b of blocks(readFileSync(join(ARCHIVE, f.extract), "utf8"))) {
    let month = null, years = null;
    for (const r of b.rows) {
      const h = r[0].match(/^Three months ended ([A-Z][a-z]+) \d{1,2},$/i);
      if (h) { month = h[1]; continue; }
      if (/^\d{4}$/.test(r[0]) && /^\d{4}$/.test(r[1])) { years = [+r[0], +r[1]]; continue; }
      let id = null;
      if (f.company === "pinterest") { const m = r[0].match(/^MAUs - (.+)$/); id = m && PIN[m[1]]; if (m && !id) throw new Error(`Pinterest segment ${m[1]}`); }
      else { id = RED[r[0]]; if (/^(DAUq|WAUq): /.test(r[0]) && !id) throw new Error(`Reddit row ${r[0]}`); }
      if (!id) continue;
      const q = monthQuarter(month, years[0]);
      if (!sameQ(q, rq) || years[1] !== years[0] - 1) throw new Error(`${f.accession}: table for ${label(q)}, release ${label(rq)}`);
      add(f, id, q, r[1].replace(/,/g, ""), `${r[1]} million`, r.join(" | "));
      add(f, id, shift(q, -4), r[2].replace(/,/g, ""), `${r[2]} million`, r.join(" | "));
    }
  }
}

// ---------- series ----------
const S = (series_id, company, platform, metric_as_reported, segment, measured, definition, end_note) => ({ series_id, company, platform, metric_as_reported, segment, measured, definition, end_note });
const META_DAP = "Family daily active people (DAP): \"a registered and logged-in user of Facebook, Instagram, Messenger, and/or WhatsApp (collectively, our \\\"Family\\\" of products) who visited at least one of these Family products through a mobile device application or using a web or mobile browser on a given day\" (Meta 10-K for 2025). Meta estimates unique people across its apps, which it says relies on \"complex techniques, algorithms, and machine learning models\".";
const FB_DAU = "Facebook daily active users (DAUs): \"a registered and logged-in Facebook user who visited Facebook through our website or a mobile device, or used our Messenger application (and is also a registered Facebook user), on a given day\" (Meta 10-K for 2023). Labelled \"Daily active users (DAUs)\" until 2019 and \"Facebook daily active users (DAUs)\" from the release for Q4 2019.";
const FB_MAU = "Facebook monthly active users (MAUs): \"a registered and logged-in Facebook user who visited Facebook through our website or a mobile device, or used our Messenger application (and is also a registered Facebook user), in the last 30 days as of the date of measurement\" (Meta 10-K for 2023). Labelled \"Monthly active users (MAUs)\" until 2019 and \"Facebook monthly active users (MAUs)\" from the release for Q4 2019.";
const FB_END = "Meta's 10-K for 2023 says that from the first quarter of 2024 it would \"no longer report DAUs, MAUs, ARPU, and MAP\"; the last figure is for Q4 2023 (release of 1 February 2024).";
const TW_MAU_DEF = "Average monthly active users (MAUs): \"Twitter users who logged in or were otherwise authenticated and accessed Twitter through our website, mobile website, desktop or mobile applications, SMS or registered third-party applications or websites in the 30-day period ending on the date of measurement. Average MAUs for a period represent the average of the MAUs at the end of each month during the period\" (Twitter press release, Q4 2016).";
const TW_END = "Twitter was taken private in October 2022; its last earnings release covered Q2 2022 (22 July 2022).";
const SNAP_DEF = "Daily Active Users (DAU): \"a registered and logged-in Snapchat user who visits Snapchat through our applications or websites at least once during a defined 24-hour period. We calculate average DAUs for a particular quarter by adding the number of DAUs on each day of that quarter and dividing that sum by the number of days in that quarter\" (Snap press release, Q3 2026). Web use counts from the first quarter of 2024; Snap said web DAU \"has not been material\".";
const PIN_DEF = "Monthly active users (MAUs): \"an authenticated Pinterest user who visits our website, opens our mobile application or interacts with Pinterest through one of our browser or site extensions, such as the Save button, at least once during the 30-day period ending on the date of measurement\", counted on the last day of the quarter (Pinterest press release, Q3 2026).";
const RED_DAU = "Daily active uniques (DAUq): \"a user whom we can identify with a unique identifier who has visited a page on the Reddit website, www.reddit.com, or opened a Reddit application at least once during a 24-hour period\", averaged over the days of the quarter (Reddit shareholder letter, Q3 2026). Includes logged-out visitors.";
const RED_WAU = "Weekly active uniques (WAUq): \"a user whom we can identify with a unique identifier who has visited a page on the Reddit website, www.reddit.com, or opened a Reddit application at least once during a trailing seven-day period\", averaged over the days of the quarter (Reddit shareholder letter, Q3 2026). Includes logged-out visitors.";
const CONT = (who) => `Continuing: ${who} reports this each quarter.`;
const SERIES = [
  S("meta-family-daily-active-people", "Meta Platforms, Inc.", "Family of apps (Facebook, Instagram, Messenger, WhatsApp)", "Family daily active people (DAP)", "Global", "average for the last month of the quarter", META_DAP, CONT("Meta")),
  S("facebook-daily-active-users", "Meta Platforms, Inc.", "Facebook", "Facebook daily active users (DAUs)", "Global", "average for the last month of the quarter", FB_DAU, FB_END),
  S("facebook-monthly-active-users", "Meta Platforms, Inc.", "Facebook", "Facebook monthly active users (MAUs)", "Global", "at the end of the quarter (30-day window)", FB_MAU, FB_END),
  S(TW_MAU, "Twitter, Inc.", "Twitter", "Average monthly active users (MAUs)", "Global", "average of the three month-end counts in the quarter", TW_MAU_DEF + " Excludes SMS Fast Followers: for Q2 to Q4 2015, when Twitter's headline figure included them, the values are its \"Excluding SMS Fast Followers\" figures. Values from Q4 2016 are after Twitter's October 2017 adjustment where it restated them. The including-SMS interpretation of the 2015 headline totals and the excluding-SMS classification of pre-Q2 2015 headline figures are dataset inferences from Twitter's own figures. From Q1 2016, Twitter explicitly states that reported MAUs exclude SMS Fast Followers.", "Twitter last reported MAUs for Q1 2019 (release of 23 April 2019), having said in February 2019 that it would stop; it reported mDAU instead."),
  S(TW_SMS, "Twitter, Inc.", "Twitter", "Total average monthly active users (MAUs), including SMS Fast Followers", "Global", "average of the three month-end counts in the quarter", TW_MAU_DEF + " Includes SMS Fast Followers, people who follow accounts by text message without logging in, which Twitter counted in its headline MAU figure only in its releases for Q2 to Q4 2015. The including-SMS interpretation of the 2015 headline totals and the excluding-SMS classification of pre-Q2 2015 headline figures are dataset inferences from Twitter's own figures. From Q1 2016, Twitter explicitly states that reported MAUs exclude SMS Fast Followers.", "From Q1 2016 Twitter's reported MAUs \"no longer include SMS Fast Followers\"."),
  S(TW_MDAU, "Twitter, Inc.", "Twitter", "Average monetizable daily active usage (mDAU)", "Global", "average over the days of the quarter", "Monetizable daily active usage or users (mDAU): \"people, organizations, or other accounts who logged in or were otherwise authenticated and accessed Twitter on any given day through twitter.com, Twitter applications that are able to show ads, or paid Twitter products, including subscriptions\" (Twitter shareholder letter, Q2 2022). Values for Q4 2020 to Q4 2021 are Twitter's April 2022 recast. The paid-products clause applies from Q4 2021 onward. Twitter said this definition change had no material impact in Q4 2021 and did not affect prior periods.", TW_END),
  S("snap-daily-active-users", "Snap Inc.", "Snapchat", "Daily Active Users (DAU)", "Global", "average over the days of the quarter", SNAP_DEF, CONT("Snap")),
  S("snap-daily-active-users-north-america", "Snap Inc.", "Snapchat", "Daily Active Users (DAU)", "North America", "average over the days of the quarter", SNAP_DEF + " North America: Snap's geographic split of DAU, by where the user is.", CONT("Snap")),
  S("snap-daily-active-users-europe", "Snap Inc.", "Snapchat", "Daily Active Users (DAU)", "Europe", "average over the days of the quarter", SNAP_DEF + " Europe.", CONT("Snap")),
  S("snap-daily-active-users-rest-of-world", "Snap Inc.", "Snapchat", "Daily Active Users (DAU)", "Rest of World", "average over the days of the quarter", SNAP_DEF + " Rest of World.", CONT("Snap")),
  S("pinterest-monthly-active-users", "Pinterest, Inc.", "Pinterest", "Monthly active users (MAUs)", "Global", "at the end of the quarter (30-day window)", PIN_DEF, CONT("Pinterest")),
  S("pinterest-monthly-active-users-us", "Pinterest, Inc.", "Pinterest", "Monthly active users (MAUs)", "United States", "at the end of the quarter (30-day window)", PIN_DEF + " United States.", "Last reported for Q4 2021; from Q1 2022 Pinterest reports U.S. and Canada, Europe and Rest of World."),
  S("pinterest-monthly-active-users-international", "Pinterest, Inc.", "Pinterest", "Monthly active users (MAUs)", "International", "at the end of the quarter (30-day window)", PIN_DEF + " Outside the United States.", "Last reported for Q4 2021; from Q1 2022 Pinterest reports U.S. and Canada, Europe and Rest of World."),
  S("pinterest-monthly-active-users-us-canada", "Pinterest, Inc.", "Pinterest", "Monthly active users (MAUs)", "U.S. and Canada", "at the end of the quarter (30-day window)", PIN_DEF + " United States and Canada (from Q1 2022, with Q1 2021 onward given as comparatives).", CONT("Pinterest")),
  S("pinterest-monthly-active-users-europe", "Pinterest, Inc.", "Pinterest", "Monthly active users (MAUs)", "Europe", "at the end of the quarter (30-day window)", PIN_DEF + " Europe (from Q1 2022, with Q1 2021 onward given as comparatives).", CONT("Pinterest")),
  S("pinterest-monthly-active-users-rest-of-world", "Pinterest, Inc.", "Pinterest", "Monthly active users (MAUs)", "Rest of World", "at the end of the quarter (30-day window)", PIN_DEF + " Rest of World (from Q1 2022, with Q1 2021 onward given as comparatives).", CONT("Pinterest")),
  S("reddit-daily-active-uniques", "Reddit, Inc.", "Reddit", "Daily Active Uniques (DAUq)", "Global", "average over the days of the quarter", RED_DAU, CONT("Reddit")),
  S("reddit-daily-active-uniques-us", "Reddit, Inc.", "Reddit", "Daily Active Uniques (DAUq)", "U.S.", "average over the days of the quarter", RED_DAU + " United States.", CONT("Reddit")),
  S("reddit-daily-active-uniques-international", "Reddit, Inc.", "Reddit", "Daily Active Uniques (DAUq)", "International", "average over the days of the quarter", RED_DAU + " Outside the United States.", CONT("Reddit")),
  S("reddit-weekly-active-uniques", "Reddit, Inc.", "Reddit", "Weekly Active Uniques (WAUq)", "Global", "average over the days of the quarter", RED_WAU, CONT("Reddit")),
  S("reddit-weekly-active-uniques-us", "Reddit, Inc.", "Reddit", "Weekly Active Uniques (WAUq)", "U.S.", "average over the days of the quarter", RED_WAU + " United States.", CONT("Reddit")),
  S("reddit-weekly-active-uniques-international", "Reddit, Inc.", "Reddit", "Weekly Active Uniques (WAUq)", "International", "average over the days of the quarter", RED_WAU + " Outside the United States.", CONT("Reddit")),
];
const CLOSED = new Set(["facebook-daily-active-users", "facebook-monthly-active-users", TW_MAU, TW_SMS, TW_MDAU, "pinterest-monthly-active-users-us", "pinterest-monthly-active-users-international"]);
const order = new Map(SERIES.map((s, i) => [s.series_id, i]));
for (const r of reported) if (!order.has(r.series_id)) throw new Error(`unknown series ${r.series_id}`);

// ---------- choose values ----------
const dec = (s) => (s.split(".")[1] || "").length;
const groups = new Map();
for (const r of reported) {
  const k = `${r.series_id}|${r.period}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(r);
}
// the same filing must not give two different figures for one series and quarter
for (const rs of groups.values()) {
  const by = new Map();
  for (const r of rs) {
    if (by.has(r.accession) && +by.get(r.accession) !== +r.value) throw new Error(`conflict in ${r.accession}: ${r.series_id} ${r.period} ${by.get(r.accession)} vs ${r.value}`);
    by.set(r.accession, r.value);
  }
}
const rows = [];
for (const rs of groups.values()) {
  rs.sort((a, b) => a.filed.localeCompare(b.filed) || a.accession.localeCompare(b.accession));
  const first = rs[0], last = rs.at(-1);
  // revised: differs from the earliest figure beyond rounding to the coarser precision
  const p = Math.min(dec(first.value), dec(last.value));
  const step = first.value_as_reported.includes("billion") || last.value_as_reported.includes("billion") ? 10 : 10 ** -p;
  const revised = Math.abs(+first.value - +last.value) > 0.5 * step + 1e-9;
  rows.push({
    series_id: last.series_id, company: last.company, period: last.period, period_end: last.period_end,
    value: last.value, value_as_reported: last.value_as_reported,
    first_reported_value: first.value, revised, reports: new Set(rs.map((r) => r.accession)).size,
    form: last.form, accession: last.accession, filing_url: last.filing_url, filed: last.filed,
    first_reported_accession: first.accession, first_reported_url: first.filing_url, first_reported_filed: first.filed,
  });
}
rows.sort((a, b) => order.get(a.series_id) - order.get(b.series_id) || a.period.localeCompare(b.period));

// ---------- checks ----------
const val = new Map(rows.map((r) => [`${r.series_id}|${r.period}`, +r.value]));
const seriesRows = [];
for (const s of SERIES) {
  const rs = rows.filter((r) => r.series_id === s.series_id);
  if (!rs.length) throw new Error(`series ${s.series_id} is empty`);
  const qs = rs.map((r) => qOf(r.period_end));
  const gaps = [];
  for (let i = 1; i < qs.length; i++) { const d = qs[i][0] * 4 + qs[i][1] - (qs[i - 1][0] * 4 + qs[i - 1][1]); if (d !== 1) gaps.push(`${rs[i - 1].period}-${rs[i].period}`); }
  if (gaps.length) throw new Error(`${s.series_id} has gaps: ${gaps.join(", ")}`);
  const precision = [...new Set(rs.map((r) => (r.value_as_reported.includes("billion") ? "0.01 billion" : dec(r.value) ? "0.1 million" : "1 million")))].join(" or ");
  seriesRows.push({
    series_id: s.series_id, company: s.company, platform: s.platform, metric_as_reported: s.metric_as_reported, segment: s.segment,
    unit: "millions", precision, measured: s.measured, frequency: "quarterly",
    first_period: rs[0].period, last_period: rs.at(-1).period, last_period_end: rs.at(-1).period_end, last_value: rs.at(-1).value, periods: rs.length,
    status: CLOSED.has(s.series_id) ? "closed" : "continuing", definition: s.definition, end_note: s.end_note,
  });
}
// regional parts must add up to the company's global figure, within rounding
const PARTS = [
  ["snap-daily-active-users", ["snap-daily-active-users-north-america", "snap-daily-active-users-europe", "snap-daily-active-users-rest-of-world"], 2],
  ["pinterest-monthly-active-users", ["pinterest-monthly-active-users-us", "pinterest-monthly-active-users-international"], 1],
  ["pinterest-monthly-active-users", ["pinterest-monthly-active-users-us-canada", "pinterest-monthly-active-users-europe", "pinterest-monthly-active-users-rest-of-world"], 2],
  ["reddit-daily-active-uniques", ["reddit-daily-active-uniques-us", "reddit-daily-active-uniques-international"], 0.1],
  ["reddit-weekly-active-uniques", ["reddit-weekly-active-uniques-us", "reddit-weekly-active-uniques-international"], 0.1],
];
let partChecks = 0;
for (const [tot, parts, tol] of PARTS) {
  for (const r of rows.filter((r) => r.series_id === tot)) {
    const vs = parts.map((p) => val.get(`${p}|${r.period}`));
    if (vs.some((v) => v === undefined)) continue;
    const sum = vs.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - +r.value) > tol + 1e-9) throw new Error(`${tot} ${r.period}: parts sum to ${sum}, total ${r.value}`);
    partChecks++;
  }
}
// closed series must end where the hand-checked reporting changes say they end
const ENDS = { "facebook-daily-active-users": "2023Q4", "facebook-monthly-active-users": "2023Q4", [TW_MAU]: "2019Q1", [TW_SMS]: "2015Q4", [TW_MDAU]: "2022Q2", "pinterest-monthly-active-users-us": "2021Q4", "pinterest-monthly-active-users-international": "2021Q4" };
for (const [id, end] of Object.entries(ENDS)) {
  const s = seriesRows.find((s) => s.series_id === id);
  if (s.last_period !== end) throw new Error(`${id} ends ${s.last_period}, expected ${end}`);
}

mkdirSync(join(ROOT, "data"), { recursive: true });
writeFileSync(join(ROOT, "data", "social-platform-users.csv"), toCsv(rows));
writeFileSync(join(ROOT, "data", "series.csv"), toCsv(seriesRows));
reported.sort((a, b) => order.get(a.series_id) - order.get(b.series_id) || a.period.localeCompare(b.period) || a.filed.localeCompare(b.filed));
writeFileSync(join(ROOT, "data", "all-reported.csv"), toCsv(reported, ["series_id", "company", "period", "period_end", "value", "value_as_reported", "form", "accession", "filing_url", "filed", "evidence"]));
console.log(`${rows.length} rows, ${seriesRows.length} series, ${reported.length} reported figures from ${new Set(reported.map((r) => r.accession)).size} filings; ${partChecks} regional sums checked`);
for (const s of seriesRows) console.log(`${s.series_id.padEnd(54)} ${s.first_period}..${s.last_period} n=${s.periods} last=${s.last_value} ${s.status}`);
console.log("revised:", rows.filter((r) => r.revised).map((r) => `${r.series_id} ${r.period} ${r.first_reported_value}->${r.value}`).join("; "));
