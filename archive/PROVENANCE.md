# Provenance

Retrieved 2026-11-29 by `scripts/fetch.mjs` from SEC EDGAR, with about 260 ms between requests (at most 4 a second; SEC's limit is 10). Publishers of the filings: Meta Platforms, Inc. (formerly Facebook, Inc.; CIK 0001326801), Twitter, Inc. (CIK 0001418091), Snap Inc. (CIK 0001564408), Pinterest, Inc. (CIK 0001506293) and Reddit, Inc. (CIK 0001713445), filed with the US Securities and Exchange Commission.

## User-Agent

SEC requires a User-Agent that names a contact email and returns HTTP 403 to the DataHub house User-Agent (`datahub-commons-refresh/1.0 (+https://github.com/datasets; hello@datahub.io)`). EDGAR requests therefore send `DataHub Research hello@datahub.io`, the User-Agent approved for SEC by Rufus Pollock on 20 November 2026 (Factory `docs/dataset-flow.md`, "Fetching"). No personal name or email is sent.

## What was fetched

1. The filing lists: `https://data.sec.gov/submissions/CIK<cik>.json` for each company and the older pages they link.
2. Every 8-K with item 2.02 ("Results of Operations and Financial Condition") each company has filed: 179 filings (Meta 58, Twitter 36, Snap 42, Pinterest 32, Reddit 11). For each, the filing index (`index.json`) and every exhibit that is the earnings press release, shareholder letter, investor letter or prepared remarks (251 documents, plus one manifest row for a filing without an exhibit). 174 filings give user figures. The five that do not: Twitter's 8-K of 13 October 2015 and Snap's of 31 August 2022 and 15 April 2026 (staff memos on restructuring), Pinterest's preliminary first-quarter results of 7 April 2020 (no user figures), and Snap's 8-K of 15 January 2019 (no exhibit).
3. Two Meta 10-Ks, for definitions and the end of Facebook DAU and MAU reporting: the 10-K for 2023 (accession 0001326801-24-000012) and for 2025 (0001628280-26-003942).

`filings.csv` contains 251 document records and one no-exhibit placeholder: company, accession, form, filing date, document name, URL, byte size and sha256 of the document as downloaded, the extract file (if any), and a note where nothing was extracted. Where a filing has several exhibits, the one(s) giving the figures are extracted and the others are noted "not used". For Twitter, which filed a press release (exhibit 99.2) alongside its shareholder letter from July 2016 to February 2022, the press release is used and the letter only for its tables. The raw documents are not kept; they are cached in `cache/` (git-ignored) and can be fetched again from the URLs, and the sha256 shows whether a document has changed.

## Extracts (`extracts/<accession>-<document>.txt`)

What the build reads from each document:

- `SENTENCE` lines: sentences that state a user count, with tags removed and entities decoded. Meta: "DAP was 3.64 billion on average for September 2026"; Twitter: the company-wide MAU or mDAU sentence, with the comparatives it gives; Snap (releases for Q1 2017 to Q1 2018 only): "DAUs grew from 122 million in Q1 2016 to 166 million in Q1 2017". Twitter's US and international sentences are not kept.
- `TABLE n` blocks: HTML tables that have a user-count row, one row per line, cells separated by tabs. Snap: the quarter header and the DAU rows of the supplemental table (from Q2 2018); Pinterest: the revenue, MAU and ARPU table; Reddit: the key-metrics table; Twitter: the MAU adjustment table (October 2017), the company metrics table (February 2019) and the mDAU recast table (April 2022).

`references.csv` lists 21 passages the README and `data/series.csv` quote (definitions and the reporting changes in the README's "Known reporting changes" table), with the document's URL and sha256; `fetch.mjs` stops if a passage is no longer in its document. `sources.json` records the retrieval date, User-Agent and counts.

## Licence

`pages/sec-privacy-information.html` is the SEC's "Privacy and Information Handling" page, https://www.sec.gov/about/privacy-information (sha256 `db549fd9d5146d1ae57e993a9af90199a0f41414754611117e8deea722485ca7`). Its section "Website Dissemination" says (quoted verbatim):

> Information presented on sec.gov is considered public information and may be copied or further distributed by users of the web site without the SEC’s permission. Please consider appropriate citation to the SEC as the source.

The filings are the companies' documents, made public through EDGAR. The dataset takes from them only counts of users, which are facts and not protected by US copyright, short definitions quoted in `data/series.csv` and the README, and the sentences and table rows in the `evidence` column of `data/all-reported.csv` that show where each figure comes from. On that basis the data are labelled public domain (`other-pd`), with the SEC and the companies' filings cited as the source. The CSVs are DataHub's compilation, not an official product of any of the companies or the SEC.
