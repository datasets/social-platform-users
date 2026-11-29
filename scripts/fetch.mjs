// Download the quarterly earnings releases in which Meta, Twitter, Snap, Pinterest and Reddit
// report their user counts to the SEC, and save what the build needs from each into archive/.
//   node scripts/fetch.mjs        (no dependencies; Node 18+)
//
// Source: every 8-K with item 2.02 ("Results of Operations and Financial Condition") each company
// has filed on SEC EDGAR, and its exhibits (the earnings press release, exhibit 99.1, and where
// filed the shareholder or investor letter, usually exhibit 99.2):
//   Meta Platforms (formerly Facebook), CIK 1326801, from July 2012
//   Twitter, CIK 1418091, February 2014 to July 2022 (taken private in October 2022)
//   Snap, CIK 1564408, from May 2017
//   Pinterest, CIK 1506293, from May 2019
//   Reddit, CIK 1713445, from May 2024
//
// What is kept (archive/extracts/<accession>.txt):
//   SENTENCE lines: sentences that state a user count (Meta, Twitter, and Snap before August 2018,
//     when Snap's releases had no metrics table).
//   TABLE blocks: HTML tables with a user-count row (Snap, Pinterest, Reddit; Twitter's MAU adjustment
//     of October 2017, metrics table of February 2019 and mDAU recast of April 2022), one row per line,
//     cells separated by tabs.
// Raw documents are cached in cache/ (git-ignored). archive/filings.csv records each document's
// URL, byte size and sha256. scripts/build.mjs rebuilds the CSVs from archive/ alone.
//
// User-Agent: see lib.mjs (SEC requires a contact email). At most 4 requests a second.

import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { COMPANIES, UA, docUrl, flatText, get, tables, toCsv } from "./lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(ROOT, "cache");
const ARCHIVE = join(ROOT, "archive");
const EXTRACTS = join(ARCHIVE, "extracts");
for (const d of [CACHE, ARCHIVE, EXTRACTS]) mkdirSync(d, { recursive: true });

const sha = (buf) => createHash("sha256").update(buf).digest("hex");
const manifest = [];

async function filingList(key) {
  const { cik } = COMPANIES[key];
  const subs = JSON.parse(await get(`https://data.sec.gov/submissions/CIK${cik.padStart(10, "0")}.json`));
  const pages = [subs.filings.recent];
  for (const f of subs.filings.files) pages.push(JSON.parse(await get(`https://data.sec.gov/submissions/${f.name}`)));
  const out = [];
  for (const r of pages) r.form.forEach((_, i) => out.push(Object.fromEntries(Object.keys(r).map((k) => [k, r[k][i]]))));
  return out
    .filter((f) => f.form === "8-K" && (f.items || "").split(",").includes("2.02"))
    .sort((a, b) => a.filingDate.localeCompare(b.filingDate) || a.accessionNumber.localeCompare(b.accessionNumber));
}

const SENT_SPLIT = /(?<=\.)\s+(?=[A-Z(])|\s[•○◦·●\u0095]\s|\s(?=o Average)/;
// sentences that state a user count, per company
const SENTENCE = {
  meta: /\b(DAUs|MAUs|DAP)\)? (?:were|was) [\d.]+ (?:million|billion) (?:on average for|as of)/,
  twitter: /(?:average (?:monthly active users|Monthly Active Users|MAUs?|monthly active usage|monetizable daily active (?:users|usage)|monetizable DAU|mDAU)|Excluding SMS Fast Followers, MAUs)\b[^.]*? (?:were|was|reached) \d+(?:\.\d)?(?: \(\d\))? million/i,
  snap: /\bDAUs?\)? (?:\( ?\d ?\) )?(?:grew from \d+ million|increased [\d.]+ million|increased \d+% quarter-over-quarter, from \d+ million)/,
};
// table rows that hold a user count, per company
const ROW = {
  twitter: /^(Previously Reported MAU|Adjusted MAU|Monetizable Daily Active Usage \(mDAU\): Worldwide|Global)$/,
  snap: /^DAU (\(in millions\)|by region)|^(North America|Europe|Rest of World)$/,
  pinterest: /^MAUs - /,
  reddit: /^(DAUq|WAUq): /,
};

function extractFrom(key, html) {
  const text = flatText(html);
  const lines = [];
  if (SENTENCE[key]) {
    for (const s of text.split(SENT_SPLIT)) {
      if (!SENTENCE[key].test(s)) continue;
      // Twitter: only the company-wide figure (US and international splits are not used); Meta: not "Mobile DAUs/MAUs"
      if (key === "twitter" && /average (US|U\.S\.|international) /i.test(s)) continue;
      if (key === "meta" && /Mobile (DAUs|MAUs) (were|–)/.test(s.slice(0, 40))) continue;
      lines.push("SENTENCE\t" + s.replace(/\s+/g, " ").trim());
    }
  }
  if (ROW[key]) {
    let n = 0;
    for (let t of tables(html)) {
      if (!t.some((r) => ROW[key].test(r[0]))) continue;
      if (key === "snap") {
        // Snap's supplemental table: keep the quarter header and the rows from "DAU (in millions)" to the first ARPU row
        const a = t.findIndex((r) => /^DAU \(in millions\)/.test(r[0]));
        if (a < 0) continue;
        const b = t.findIndex((r, i) => i > a && /^ARPU/.test(r[0]));
        t = [t[0], ...t.slice(a, b < 0 ? undefined : b)];
      }
      lines.push(`TABLE ${++n}`, ...t.map((r) => r.join("\t")));
    }
  }
  return { lines, text };
}

for (const key of Object.keys(COMPANIES)) {
  const { cik } = COMPANIES[key];
  for (const f of await filingList(key)) {
    const acc = f.accessionNumber;
    const idx = JSON.parse(await get(docUrl(cik, acc, "index.json"), join(CACHE, `${acc}.index.json`)));
    const docs = idx.directory.item.map((i) => i.name).filter((n) => /\.htm/i.test(n) && n !== f.primaryDocument && !/index|^R\d+\.htm$/i.test(n) && /99|press|letter|investor|prepared|remarks/i.test(n));
    if (!docs.length) {
      manifest.push({ company: key, accession: acc, form: f.form, filed: f.filingDate, document: "", url: "", bytes: "", sha256: "", extract: "", note: "no exhibit 99" });
      continue;
    }
    const got = [];
    for (const doc of docs) {
      const url = docUrl(cik, acc, doc);
      const buf = await get(url, join(CACHE, `${acc}-${doc}`));
      got.push({ doc, url, buf, ...extractFrom(key, buf.toString("utf8")) });
    }
    // Twitter filed a press release (exhibit 99.2 from July 2016 to October 2021) alongside the
    // shareholder letter; where the press release states the figures, the letter is not used.
    let use = got.filter((g) => g.lines.length);
    if (key === "twitter" && use.length > 1) {
      const pr = use.find((g) => /ex99?2/i.test(g.doc) && g.lines.some((l) => l.startsWith("SENTENCE")));
      if (pr) use = [pr, ...use.filter((g) => g !== pr && g.lines.some((l) => l.startsWith("TABLE"))).map((g) => ({ ...g, lines: g.lines.filter((l) => !l.startsWith("SENTENCE")) }))];
    }
    for (const g of got) {
      const u = use.find((x) => x.doc === g.doc);
      let extract = "";
      if (u && u.lines.length) {
        extract = `extracts/${acc}-${g.doc.replace(/\.html?$/i, "")}.txt`;
        writeFileSync(join(ARCHIVE, extract), u.lines.join("\n") + "\n");
      }
      const note = extract ? "" : got.some((x) => x.lines.length) ? "not used: another document in the same filing gives the figures" : "no user figures in this filing";
      manifest.push({ company: key, accession: acc, form: f.form, filed: f.filingDate, document: g.doc, url: g.url, bytes: g.buf.length, sha256: sha(g.buf), extract, note });
      console.log(key, f.filingDate, acc, g.doc, extract ? "extract" : "-");
    }
  }
}

writeFileSync(join(ARCHIVE, "filings.csv"), toCsv(manifest));

// ---------- reference passages: definitions and reporting changes ----------
// Each passage is checked against the document as downloaded; the README's "Known reporting changes"
// table and the definitions in data/series.csv cite these. Two are in 10-Ks rather than earnings releases.
const REFS = [
  ["definition", "meta", "0001628280-26-003942", "10-K", "meta-20251231.htm", "We define a daily active person as a registered and logged-in user of Facebook, Instagram, Messenger, and/or WhatsApp"],
  ["definition", "meta", "0001326801-24-000012", "10-K", "meta-20231231.htm", "We define a daily active user as a registered and logged-in Facebook user who visited Facebook through our website or a mobile device, or used our Messenger application (and is also a registered Facebook user), on a given day"],
  ["definition", "meta", "0001326801-24-000012", "10-K", "meta-20231231.htm", "We define a monthly active user as a registered and logged-in Facebook user who visited Facebook through our website or a mobile device, or used our Messenger application (and is also a registered Facebook user), in the last 30 days as of the date of measurement"],
  ["definition", "twitter", "0001564590-17-001236", "8-K", "twtr-ex992_7.htm", "Average MAUs for a period represent the average of the MAUs at the end of each month during the period"],
  ["definition", "twitter", "0001418091-22-000143", "8-K", "twtrq222ex991.htm", "Twitter defines monetizable daily active usage or users (mDAU) as people, organizations, or other accounts who logged in or were otherwise authenticated and accessed Twitter on any given day"],
  ["definition", "snap", "0001564408-26-000063", "8-K", "snap-20261104xexx991pressr.htm", "A Daily Active User (DAU) is defined as a registered and logged-in Snapchat user who visits Snapchat through our applications or websites at least once during a defined 24-hour period"],
  ["definition", "pinterest", "0001506293-26-000151", "8-K", "q3-26xpressrelease.htm", "We define an MAU as an authenticated Pinterest user who visits our website, opens our mobile application or interacts with Pinterest through one of our browser or site extensions"],
  ["definition", "reddit", "0001713445-26-000114", "8-K", "exhibit992q326.htm", "We define a daily active unique (“DAUq”) as a user whom we can identify with a unique identifier"],
  ["definition", "reddit", "0001713445-26-000114", "8-K", "exhibit992q326.htm", "We define a weekly active unique (“WAUq”) as a user whom we can identify with a unique identifier"],
  ["change", "meta", "0001326801-20-000010", "8-K", "fb-12312019xexhibit991.htm", "Family daily active people (DAP) – DAP was 2.26 billion on average for December 2019"],
  ["change", "meta", "0001326801-24-000012", "10-K", "meta-20231231.htm", "Beginning with our Quarterly Report on Form 10-Q to be filed for the first quarter of 2024, we will no longer report DAUs, MAUs, ARPU, and MAP"],
  ["change", "meta", "0001628280-26-028364", "8-K", "meta-03312026xexhibit991.htm", "The slight decline in DAP on a quarter-over-quarter basis was driven by internet disruptions in Iran, as well as a restriction on access to WhatsApp in Russia"],
  ["change", "twitter", "0001564590-15-005716", "8-K", "twtr-ex991_6.htm", "The vast majority of MAUs added in the quarter on a sequential basis came from SMS Fast Followers"],
  ["change", "twitter", "0001564590-16-016642", "8-K", "twtr-ex991_6.htm", "reported MAUs no longer include SMS Fast Followers"],
  ["change", "twitter", "0001564590-17-020095", "8-K", "twtr-ex992_7.htm", "We discovered that since the fourth quarter of 2014 we had included users of certain third-party applications as Twitter MAUs that should not have been considered MAUs"],
  ["change", "twitter", "0001564590-19-002218", "8-K", "twtr-ex991_6.htm", "we will discontinue disclosing MAU after Q1’19"],
  ["change", "twitter", "0001418091-22-000072", "8-K", "twtrq122ex991.htm", "This resulted in an overstatement of mDAU from Q1’19 through Q4’21"],
  ["change", "snap", "0001564408-24-000017", "8-K", "snap-202426xexx991pressrel.htm", "we updated the definition of DAU to include web platform use. Historically, DAU from web platforms has not been material"],
  ["change", "pinterest", "0001506293-19-000018", "8-K", "pins-ex992_20190930.htm", "This change in definition does not affect the number of MAUs presented in past disclosures"],
  ["change", "pinterest", "0001506293-22-000039", "8-K", "q1-22xpressrelease.htm", "Beginning this quarter, we will be providing additional disclosure around our revenue, MAUs and average revenue per user (\"ARPU\") by presenting U.S. and Canada, Europe and Rest of World separately"],
  ["change", "pinterest", "0001506293-22-000125", "8-K", "q3-22xpressrelease.htm", "MAUs do not include Shuffles users unless they would otherwise qualify as MAUs"],
];
const refRows = [];
for (const [kind, key, acc, form, doc, quote] of REFS) {
  const url = docUrl(COMPANIES[key].cik, acc, doc);
  const buf = await get(url, join(CACHE, `${acc}-${doc}`));
  if (!flatText(buf.toString("utf8")).includes(quote)) throw new Error(`reference passage not found in ${url}: ${quote}`);
  refRows.push({ kind, company: key, accession: acc, form, document: doc, url, bytes: buf.length, sha256: sha(buf), quote });
}
writeFileSync(join(ARCHIVE, "references.csv"), toCsv(refRows));

// The SEC's website policy (licence statement). Optional: a failure keeps the archived copy.
const POLICY = "https://www.sec.gov/about/privacy-information";
try {
  const buf = await get(POLICY);
  if (!buf.toString("utf8").includes("is considered public information")) throw new Error("statement not found");
  mkdirSync(join(ARCHIVE, "pages"), { recursive: true });
  writeFileSync(join(ARCHIVE, "pages", "sec-privacy-information.html"), buf);
  console.log(`pages/sec-privacy-information.html  ${buf.length} bytes  sha256 ${sha(buf)}`);
} catch (e) {
  console.warn(`SEC website policy page not refreshed (${e.message}); keeping the archived copy`);
}

writeFileSync(join(ARCHIVE, "sources.json"), JSON.stringify({
  retrieved: new Date().toISOString().slice(0, 10),
  user_agent: UA,
  submissions: Object.fromEntries(Object.entries(COMPANIES).map(([k, c]) => [k, `https://data.sec.gov/submissions/CIK${c.cik.padStart(10, "0")}.json`])),
  filings: new Set(manifest.map((m) => m.accession)).size,
  documents: manifest.filter((m) => m.document).length,
  extracts: manifest.filter((m) => m.extract).length,
}, null, 2) + "\n");
