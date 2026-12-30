# Data sources and limitations (updated after audit)

Compiled 30 December 2026. **This is a working dataset, not a fully verified one. No statistic is an official career total.**

## Data cutoff (last match in the data)
Test 25 June 2026, ODI 16 June 2026, T20I 28 June 2026. Matches after these dates are missing.

## Sources
| Used for | Source |
|---|---|
| Ball-by-ball match data | Cricsheet (https://cricsheet.org), Open Data Commons Attribution License 1.0 as stated by the redistributor checked. Credit Cricsheet publicly. |
| Copy actually downloaded | https://github.com/himmatsgrewal/pitchnama (release `data-mirror`), a third-party mirror |
| Country, batting and bowling style, playing role, IDs | `player_meta` in https://github.com/robjhyndman/cricketdata (ESPNcricinfo-derived; check its terms before commercial use) |

The ESPNcricinfo profile link in each record is built from the player's ID. It is for manual checking; those pages were not used to compute anything. ICC records and Cricinfo statistics were not accessed.

## Method
- Players were hand-picked by the compiler and matched to register IDs (name, country and date-of-birth checks, with manual overrides for namesakes).
- Statistics were aggregated per format from deliveries. Super overs and substitute fielders are excluded. Average = runs / dismissals. Balls faced exclude wides. Bowler runs include wides and no-balls.
- A Test value is reported only for debuts from 2002, ODI from 2003. Earlier careers are null, not partial. T20I coverage starts with February 2005.
- All Afghanistan players' statistics are null because the source holds almost none of their matches. Other players' totals will also lack most matches against Afghanistan.

## Audit, 30 December 2026
- Published figures were compared for Warner, de Villiers, Dhoni, Anderson and Kohli. 11 of 14 computed player-formats were short of them. Each replaced format carries its link in `stats_verification.source_url`.
- Reference sites used: ESPNcricinfo, cricket.com.au, cricket.com, sportskeeda, bcci.tv. They are of differing authority, and their terms should be checked before commercial reuse of figures.
- Retirement updates and their links are in `changes.csv`.
- Full findings: `AUDIT_REPORT.md`.

## Coverage per format (players)
| Format | Computed, unchecked | Replaced by reference | Matches reference | Known short | Withheld | No data |
|---|---|---|---|---|---|---|
| TEST | 136 | 3 | 2 | 0 | 150 | 9 |
| ODI | 139 | 4 | 0 | 1 | 154 | 2 |
| T20I | 196 | 4 | 1 | 0 | 9 | 90 |

## Fields not source-verified
- `international_debut_year`, `career_status`, `retirement_year`: compiler's general knowledge. A null retirement year on a retired player means unknown. "active" means no formal retirement known to the compiler; see `last_covered_match_year`.
- `generation`: derived from debut year (pre-1980 debuts are grouped as 1980s).
- Captain: general knowledge. Vice-Captain: unsupported, copied from Captain.
- Timing, Reflexes and some fielding picks: editorial, low confidence, not measurable from this data.
- `is_wicketkeeper`: register role, covered stumpings, or general knowledge.

## Roles
Thresholds apply to covered matches with formats pooled (see each record's `role_metrics`). Opening/top/middle need 20+ innings. Finisher: 150+ death balls faced at strike rate 135+, batting at four or lower in 30%+ of innings. Death bowling: 300+ death balls at economy 8.5 or less. Without enough data, roles come from the register and are marked low. For pre-2002 careers, roles rest on partial (mostly T20I or no) data or the register, so **legends are often under-described**. Review these before game balancing.

| Slot | Eligible | Flagged |
|---|---|---|
| All-Rounder 1 | 73 | 10 |
| All-Rounder 2 | 73 | 10 |
| Anchor Batter | 31 | 0 |
| Captain | 118 | 0 |
| Death-Over Specialist | 56 | 6 |
| Explosiveness Specialist | 28 | 0 |
| Fast Bowler 1 | 69 | 0 |
| Fast Bowler 2 | 69 | 0 |
| Finisher | 38 | 0 |
| Middle-Order Batter | 73 | 0 |
| Opening Batter 1 | 57 | 0 |
| Opening Batter 2 | 57 | 0 |
| Reflexes Specialist | 13 | 0 |
| Specialist Fielder | 42 | 0 |
| Spinner | 47 | 8 |
| Swing / New-Ball Specialist | 32 | 0 |
| Timing Specialist | 15 | 0 |
| Top-Order Batter | 34 | 0 |
| Vice-Captain | 0 | 118 |
| Wicketkeeper | 41 | 1 |

## Images
All image fields are null: Wikimedia could not be queried in bulk from the build environment. `fetch_images.py` fills them from Wikidata and Commons on your machine. **It has been tested only against mock responses, not the live services.** Check a sample of photos and keep the attribution visible.

## Players with no statistics at all (95)
Sunil Gavaskar, Kapil Dev, Dilip Vengsarkar, Ravi Shastri, Mohammad Azharuddin, Kris Srikkanth, Mohinder Amarnath, Sourav Ganguly, VVS Laxman, Anil Kumble, Javagal Srinath, Venkatesh Prasad, Mohammad Kaif, Allan Border, David Boon, Dean Jones, Geoff Marsh, Craig McDermott, Merv Hughes, Ian Healy, Mark Taylor, Steve Waugh, Mark Waugh, Shane Warne, Justin Langer, Michael Bevan, Ian Botham, Graham Gooch, David Gower, Mike Gatting, Bob Willis, Jack Russell, Alec Stewart, Michael Atherton, Graham Thorpe, Nasser Hussain, Andrew Caddick, Imran Khan, Javed Miandad, Abdul Qadir, Saleem Malik, Rameez Raja, Wasim Akram, Waqar Younis, Saeed Anwar, Moin Khan, Mushtaq Ahmed, Saqlain Mushtaq, Aamer Sohail, Kepler Wessels, Hansie Cronje, Allan Donald, Jonty Rhodes, Gary Kirsten, Daryll Cullinan, Lance Klusener, Viv Richards, Gordon Greenidge, Desmond Haynes, Clive Lloyd, Malcolm Marshall, Michael Holding, Joel Garner, Jeff Dujon, Richie Richardson, Courtney Walsh, Curtly Ambrose, Brian Lara, Carl Hooper, Ian Bishop, Richard Hadlee, Martin Crowe, John Wright, Ian Smith, Ewen Chatfield, Chris Harris, Arjuna Ranatunga, Aravinda de Silva, Roshan Mahanama, Romesh Kaluwitharana, Habibul Bashar, Rashid Khan, Mohammad Nabi, Mujeeb Ur Rahman, Rahmanullah Gurbaz, Ibrahim Zadran, Hashmatullah Shahidi, Fazalhaq Farooqi, Azmatullah Omarzai, Mohammad Shahzad, Andy Flower, Grant Flower, Heath Streak, Alistair Campbell, Dave Houghton
