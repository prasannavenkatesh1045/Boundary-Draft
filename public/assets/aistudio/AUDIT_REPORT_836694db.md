# Audit report: 300-player cricket dataset (30 December 2026)

## Verdict
The structure is sound and ready for a React prototype. **The statistics are not ready to be shown as career figures.** Of 14 computed player-format totals compared with published figures, only 3 matched on matches, runs, hundreds and wickets; 11 fell short.

The sample was five long-career, high-profile players. It shows the problem exists, not how often it occurs across 300.

## Results by check
| # | Check | Result |
|---|---|---|
| 1 | Player count | 300 records. Pass. |
| 2 | Identity and country | Every ID resolves in the player register, with plausible birth year. One country difference (Kepler Wessels, who played for two countries). Checked against one register, not independently. |
| 3 | Duplicates and missing | No duplicate ID or name. Notable omissions listed below. |
| 4 | Statistics | 6,790 computed values recalculated with separate code: 1 error. Published comparison shows computed totals are often short. |
| 5 | Roles | Problems found, see below. |
| 6 | Photos | None present, so there is no identity or licence to check. |
| 7 | JSON/CSV | No mismatches before or after the changes. |
| 8 | Outdated or unverified | See below. |

## Corrections made (all logged in `changes.csv`)
- **Six players marked active had retired in 2026:** [Rahane](https://www.cricinfo.com/story/ajinkya-rahane-announces-retirement-from-international-cricket-1548072), [Stokes](https://www.thestar.com.my/sport/cricket/2026/06/28/cricket-england-test-captain-stokes-to-retire-from-international-cricket), [Williamson](https://www.aljazeera.com/sports/2026/6/12/new-zealand-great-kane-williamson-retires-from-international-cricket), and Maxwell, Mark Wood and Sarfaraz Ahmed ([one secondary source](https://crex.com/cricket-listicles/list-of-cricketers-who-announced-retirement-in-2026-6b325d50013c1be656a71e13), so confirm these three).
- **Angelo Mathews, ODI:** a timed-out dismissal had been missed. Innings and average fixed.
- **11 player-formats replaced with published figures** (Warner, de Villiers, Dhoni, Anderson, Kohli T20I). Fields the source did not give are null, including some that had computed values. `role_metrics` still describe the match-data sample.
- **Finisher removed** from Kohli and Sangakkara: the rule had counted Test batting positions.

## Role findings
- **Vice-Captain has no evidence for anyone.** All 118 entries were copied from Captain. They are now `unsupported` and in `flagged_slots`, so no player is in `eligible_slots` for that slot. For the game, either let any Captain-eligible player fill it, or research it.
- Part-time bowlers rated as Spinner, Death-Over Specialist or All-Rounder are marked `disputed`, as is David Miller as Wicketkeeper.
- Captaincy, Timing and Reflexes remain `provisional`: general knowledge or editorial judgement.
- Older players are under-described because their Test and ODI data is withheld.

## Still unverified or incomplete
- Debut years for all players, and status or retirement year for all but the six above. The retirement search covered 2026 news and was not exhaustive.
- 471 player-formats are computed but unchecked, 313 are withheld and 101 have no data.
- Virat Kohli's ODI total is known to be short (308 matches against [318 published](https://www.khaleejtimes.com/sports/cricket/38th-birthday-38-stats-virat-kohlis-journey-from-delhi-to-stardom)). Left as is and flagged.
- Match data ends in late June 2026.
- All 300 photos are missing.

## Possibly missing players (editorial judgement, none added)
Yashasvi Jaiswal, Shreyas Iyer, Axar Patel, Dinesh Karthik, Umesh Yadav, Ashish Nehra, Ajit Agarkar, Dennis Lillee, Greg Chappell, Rod Marsh, Usman Khawaja, Cameron Green, Chris Woakes, Fakhar Zaman, Haris Rauf, Lungi Ngidi, Rachin Ravindra, Glenn Phillips, Lockie Ferguson, Ed Joyce, Harry Tector, Blessing Muzarabani, Tatenda Taibu, Noor Ahmad, Alzarri Joseph, Shimron Hetmyer. Adding any means removing another to stay at 300.

## Using the files in React
- Load `players.json`; types are in `types.ts` (the JSON passes a strict type check).
- Build draft pools from `eligible_slots`.
- Show an "unverified" label unless `stats_verification.<format>.status` is `replaced_with_reference` or `core_totals_match_reference`. Those two cover only the fields a source supplied.
- Render null as "–", never 0.

## Verification queue
`needs_verification.csv` lists all 300 records, 133 of them high priority.
