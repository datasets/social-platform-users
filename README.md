About 3.6 billion people use Facebook, Instagram, WhatsApp or Messenger every day, up from 2.3 billion at the end of 2019. User counts for Meta, Twitter, Snap, Pinterest and Reddit, quarter by quarter as each company reports them to the US Securities and Exchange Commission, each under its own definition.

## Coverage and sources

User counts for five social platforms as each company reports them to the US Securities and Exchange Commission (SEC), quarter by quarter: Meta's Family daily active people (DAP) and Facebook's daily and monthly active users, Twitter's monthly active users and monetizable daily active usage (mDAU), Snap's Daily Active Users, Pinterest's monthly active users and Reddit's daily and weekly active uniques. Each series keeps the company's own name, definition, unit and end date. The companies count different things (people across a family of apps, logged-in accounts, ad-viewable accounts, logged-out visitors identified by device), so series are never added up or ranked across companies. Each row gives the latest reported figure with the earliest figure found in the selected filings alongside, and cites the filing's accession number and a link to the document on EDGAR.

## What stands out

Latest figures for the series still reported, each under its own definition:

- **Meta**: Family daily active people (DAP) averaged 3.64 billion in September 2026.
- **Snap**: Daily Active Users averaged 495 million in Q3 2026.
- **Pinterest**: 661 million monthly active users on 30 September 2026.
- **Reddit**: daily active uniques (DAUq) averaged 130.3 million in Q3 2026, the same as in Q2 2026; weekly active uniques (WAUq) averaged 515.2 million in Q3 2026.

Series that have stopped:

- **Facebook** daily active users (2.11 billion, December 2023 average) and monthly active users (3.07 billion, 31 December 2023): Meta stopped reporting both after Q4 2023 and reports DAP only.
- **Twitter** monthly active users: last reported for Q1 2019 (330 million), when Twitter switched to mDAU. Twitter's mDAU series ends at 237.8 million in Q2 2022, its last report before it was taken private in October 2022.

Within one company's figures: Snap's North America DAU was 92 million in Q3 2026, down from 101 million in Q2 and Q3 2023, while its global DAU rose from 397 million in Q2 2023 to 495 million in Q3 2026.

## Data

- [`data/social-platform-users.csv`](data/social-platform-users.csv): one row per series and quarter, 556 rows. `value` (millions) comes from the latest selected filing that reports this series and quarter, and `value_as_reported` gives it as the filing states it ("3.64 billion", "495 million"). `first_reported_value` and its filing fields refer to the earliest selected filing, which may give the quarter as a comparative, so they do not necessarily identify the first public disclosure. `revised` is true where the two differ by more than rounding (8 rows, all Twitter). `period` is the calendar quarter (2026Q3) and `period_end` its last day; how each count relates to the quarter is in `series.csv`, column `measured`.
- [`data/series.csv`](data/series.csv): one row per series (22): company, platform, the measure under its reported name, segment, the company's definition quoted from its filings, how it is measured, precision, first and last quarter, last value, and whether the series is closed or continuing, with a note on when and why it stops.
- [`data/all-reported.csv`](data/all-reported.csv): audit file containing 1,407 selected observations for the included series from 174 filings, with source evidence. There is one observation per series, quarter and filing. Where a restatement table presents both old and recast values, this file retains the recast value; both remain available in the archived extract.

The series:

| Company | Measure as reported | Segments | Quarters | Status |
|---|---|---|---|---|
| Meta | Family daily active people (DAP) | Global | 2019Q4 to 2026Q3 | continuing |
| Meta | Facebook daily active users (DAUs) | Global | 2012Q2 to 2023Q4 | closed |
| Meta | Facebook monthly active users (MAUs) | Global | 2012Q2 to 2023Q4 | closed |
| Twitter | Average monthly active users (MAUs), excluding SMS Fast Followers | Global | 2013Q4 to 2019Q1 | closed |
| Twitter | Total average MAUs including SMS Fast Followers | Global | 2015Q1 to 2015Q4 | closed |
| Twitter | Average monetizable daily active usage (mDAU) | Global | 2017Q1 to 2022Q2 | closed |
| Snap | Daily Active Users (DAU) | Global (2016Q1 on); North America, Europe, Rest of World (2017Q1 on) | to 2026Q3 | continuing |
| Pinterest | Monthly active users (MAUs) | Global (2018Q1 on); United States and International (2018Q1 to 2021Q4); U.S. and Canada, Europe, Rest of World (2021Q1 on) | to 2026Q3 | continuing (US/International closed) |
| Reddit | Daily Active Uniques (DAUq), Weekly Active Uniques (WAUq) | Global, U.S., International | 2023Q1 to 2026Q3 | continuing |

## Known reporting changes

Checked by hand against the filings; `scripts/fetch.mjs` also checks that each passage quoted in `archive/references.csv` is present in the downloaded document.

| Company | Quarter | What changed | Filing (accession) |
|---|---|---|---|
| Meta | Q4 2019 | First selected earnings release to use the formal Family daily active people (DAP) label, reporting 2.26 billion; earlier releases gave approximate daily family-user estimates; the Facebook figures are relabelled "Facebook daily active users" and "Facebook monthly active users". | [8-K, 29 Jan 2020](https://www.sec.gov/Archives/edgar/data/1326801/000132680120000010/fb-12312019xexhibit991.htm) (0001326801-20-000010) |
| Meta | Q1 2024 | "Beginning with our Quarterly Report on Form 10-Q to be filed for the first quarter of 2024, we will no longer report DAUs, MAUs, ARPU, and MAP". Facebook DAU and MAU end at Q4 2023. | [10-K for 2023](https://www.sec.gov/Archives/edgar/data/1326801/000132680124000012/meta-20231231.htm) (0001326801-24-000012) |
| Meta | Q1 2026 | Not a definition change: DAP fell from 3.58 to 3.56 billion, which Meta attributes to "internet disruptions in Iran, as well as a restriction on access to WhatsApp in Russia". | [8-K, 29 Apr 2026](https://www.sec.gov/Archives/edgar/data/1326801/000162828026028364/meta-03312026xexhibit991.htm) (0001628280-26-028364) |
| Twitter | Q2 2015 | The release reports headline MAUs of 316 million for Q2 2015 and 308 million for Q1, alongside explicitly excluding-SMS figures of 304 million and 302 million. We infer from Twitter's paired figures that the headline totals include SMS Fast Followers. The dataset keeps the two bases separately; classification of pre-Q2 2015 headline figures as excluding SMS Fast Followers is also an inference. | [8-K, 28 Jul 2015](https://www.sec.gov/Archives/edgar/data/1418091/000156459015005716/twtr-ex991_6.htm) (0001564590-15-005716) |
| Twitter | Q1 2016 | "Reported MAUs no longer include SMS Fast Followers." | [8-K, 26 Apr 2016](https://www.sec.gov/Archives/edgar/data/1418091/000156459016016642/twtr-ex991_6.htm) (0001564590-16-016642) |
| Twitter | Q3 2017 | MAU adjustment: users of certain third-party applications had been counted since Q4 2014. Q4 2016 to Q2 2017 restated down by 1 to 2 million (319, 328, 328 to 318, 327, 326 million); earlier quarters were not restated. | [8-K, 26 Oct 2017](https://www.sec.gov/Archives/edgar/data/1418091/000156459017020095/twtr-ex992_7.htm) (0001564590-17-020095) |
| Twitter | Q4 2018 | First absolute mDAU figures (126 million, with history from Q1 2017); Twitter "will discontinue disclosing MAU after Q1’19". MAU ends at Q1 2019. | [8-K, 7 Feb 2019](https://www.sec.gov/Archives/edgar/data/1418091/000156459019002218/twtr-ex991_6.htm) (0001564590-19-002218) |
| Twitter | Q4 2021 | Expanded the mDAU definition to include paid Twitter products, including subscriptions, effective Q4 2021 onward. Twitter said the change had no material impact in Q4 2021 and did not affect prior periods. | [8-K, 10 Feb 2022](https://www.sec.gov/Archives/edgar/data/1418091/000141809122000021/twtrq421ex992.htm) (0001418091-22-000021) |
| Twitter | Q1 2022 | An error with linked accounts "resulted in an overstatement of mDAU from Q1’19 through Q4’21". Q4 2020 to Q4 2021 recast down, to one decimal (by 1.4 to 1.9 million against one-decimal versions of the earlier figures that Twitter gave in the same table); Q1 2019 to Q3 2020 were not recast. | [8-K, 28 Apr 2022](https://www.sec.gov/Archives/edgar/data/1418091/000141809122000072/twtrq122ex991.htm) (0001418091-22-000072) |
| Twitter | Q2 2022 | Last earnings release (237.8 million mDAU); Twitter was taken private in October 2022. | [8-K, 22 Jul 2022](https://www.sec.gov/Archives/edgar/data/1418091/000141809122000143/twtrq222ex991.htm) (0001418091-22-000143) |
| Snap | Q1 2024 | DAU includes use of Snapchat on the web; Snap says web DAU "has not been material". No figures restated. | [8-K, 6 Feb 2024](https://www.sec.gov/Archives/edgar/data/1564408/000156440824000017/snap-202426xexx991pressrel.htm) (0001564408-24-000017) |
| Pinterest | Q3 2019 | MAU definition reworded (authenticated users, including those using browser extensions); "This change in definition does not affect the number of MAUs presented in past disclosures". | [8-K, 31 Oct 2019](https://www.sec.gov/Archives/edgar/data/1506293/000150629319000018/pins-ex992_20190930.htm) (0001506293-19-000018) |
| Pinterest | Q1 2022 | Regions change from United States and International to U.S. and Canada, Europe and Rest of World, with Q1 2021 onward as comparatives. | [8-K, 27 Apr 2022](https://www.sec.gov/Archives/edgar/data/1506293/000150629322000039/q1-22xpressrelease.htm) (0001506293-22-000039) |
| Pinterest | Q3 2022 | "MAUs do not include Shuffles users unless they would otherwise qualify as MAUs". | [8-K, 27 Oct 2022](https://www.sec.gov/Archives/edgar/data/1506293/000150629322000125/q3-22xpressrelease.htm) (0001506293-22-000125) |

## How it is built

- **Source:** every 8-K with item 2.02 (results of operations) each company has filed, and its exhibits: the earnings press release and, where filed, the shareholder or investor letter. Meta (CIK 0001326801) from July 2012, Twitter (CIK 0001418091) February 2014 to July 2022, Snap (CIK 0001564408) from May 2017, Pinterest (CIK 0001506293) from May 2019 and Reddit (CIK 0001713445) from May 2024: 179 filings, of which 174 give figures (the others are staff memos, preliminary results without user figures and a filing without exhibits).
- **Meta:** the sentence in each release that states the quarter's figure ("DAP was 3.64 billion on average for September 2026"); Meta gives no comparatives in its releases, so each quarter has one report. Figures stated in billions (two decimals) are converted to millions.
- **Twitter:** the company-wide sentence in each press release ("Average monetizable daily active users (mDAU) were 126 million for Q4, compared to 115 million in the same period of the previous year and compared to 124 million in the previous quarter"), from the shareholder letter where Twitter filed no press release, plus three tables: the MAU adjustment of October 2017, the mDAU history of February 2019 and the mDAU recast of April 2022.
- **Snap:** the supplemental table in each release from Q2 2018 (six quarters of DAU, global and by region); for Q1 2017 to Q1 2018, the sentences that give DAU for the quarter, the previous quarter and the same quarter a year earlier.
- **Pinterest and Reddit:** the metrics table in each release, which gives the quarter and the same quarter a year earlier, globally and by region.

`scripts/fetch.mjs` downloads the filings from EDGAR and keeps the passages the build reads in `archive/extracts/` (with each document's sha256 in `archive/filings.csv`); `scripts/build.mjs` rebuilds all three CSVs from `archive/`. The build stops if one filing gives two different figures for the same series and quarter, if a sentence's quarter does not match the release, if any series has a missing quarter, or if a closed series does not end where the table above says. Regional figures are checked against the global figure (Snap and Pinterest within 2 million, Reddit within 0.1 million, the rounding of the reported figures).

## Caveats

- **The companies count different things.** Meta's DAP estimates unique people across Facebook, Instagram, Messenger and WhatsApp, using models to match accounts to people; Facebook DAU and MAU count logged-in Facebook and Messenger accounts. Twitter's mDAU counts authenticated accounts accessing twitter.com or Twitter applications capable of showing ads; from Q4 2021, its definition also includes paid Twitter products, including subscriptions. Snap counts registered, logged-in users. Pinterest counts authenticated users in a 30-day window. Reddit's DAUq and WAUq count unique identifiers, including logged-out visitors, which Reddit also reports separately. Compare trends within a series, not levels across companies, and do not add series together.
- **Different windows.** Meta's daily figures are averages for the last month of the quarter; Facebook MAU and Pinterest MAU are counts at the quarter's end over a 30-day window; Twitter MAU is the average of the three month-end counts; Twitter mDAU, Snap DAU and Reddit DAUq and WAUq are averages over every day of the quarter.
- **Restatements are partial.** Twitter restated MAU only from Q4 2016 (it said the overstatement began in Q4 2014) and mDAU only from Q4 2020 (the overstatement began in Q1 2019); earlier values are as first reported. The 8 revised rows are those restatements.
- **Precision differs.** Meta reports to 0.01 billion (10 million) once a figure passes 1 billion; Twitter, Snap and Pinterest to 1 million; Reddit, and Twitter's mDAU from the April 2022 recast, to 0.1 million.
- **Coverage starts with each company's first earnings release as a public company,** plus any comparatives it gave: Facebook from Q2 2012, Twitter from Q4 2013, Snap from Q1 2016, Pinterest from Q1 2018, Reddit from Q1 2023. Earlier figures in IPO prospectuses are not included. Twitter's US and international splits, Facebook's regional figures (given in Meta's 10-Qs and 10-Ks, not its releases) and other measures (Meta's MAP, Snap's MAU, Reddit's logged-in and logged-out split) are not included.

## Source and licence

Company filings on SEC EDGAR: Meta Platforms, Inc. (CIK 0001326801, https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001326801), Twitter, Inc. (CIK 0001418091, https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001418091), Snap Inc. (CIK 0001564408, https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001564408), Pinterest, Inc. (CIK 0001506293, https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001506293) and Reddit, Inc. (CIK 0001713445, https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001713445), found through the EDGAR submissions API (https://data.sec.gov/submissions/). Retrieved 29 November 2026.

Licence: public domain factual user counts (`other-pd`). Source: Meta Platforms, Inc., Twitter, Inc., Snap Inc., Pinterest, Inc. and Reddit, Inc., via SEC EDGAR. Short quotations provide provenance; this label does not assert that the companies' complete filings are public domain. Counts of users are facts, which US copyright does not protect. The SEC says: "Information presented on sec.gov is considered public information and may be copied or further distributed by users of the web site without the SEC's permission. Please consider appropriate citation to the SEC as the source." (https://www.sec.gov/about/privacy-information). The `evidence` column of the audit file quotes the sentence or table row each figure comes from.

This dataset is updated quarterly: a scheduled job refetches the earnings releases from EDGAR on the 15th of February, May, August and November (after the last of the four companies still reporting has published) and commits when the data change. The Facebook and Twitter series are closed and will not change.
