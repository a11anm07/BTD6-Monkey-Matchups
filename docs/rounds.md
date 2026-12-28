# Round threat timeline

Open **Round threat timeline** from the catalog or visit `#/rounds`. The view starts at round 40 and remembers your selection while the app stays open. Follow a counter to inspect its tower, then use browser Back to return.

## Data and verification

The local snapshot in `src/data/standardRounds.json` comes from [BTD6 API Explorer’s DefaultRoundSet](https://github.com/HalfHydra/BTD6-API-Explorer/blob/015715b5a76e36395bea22484667eaf087b8db88/data/roundsets/DefaultRoundSet.json). It is a community source pinned independently of the catalog version. There is no runtime fetch.

To refresh, take roundNumber 1 through 100 in order. For each round sum bloonGroups by exact bloon identifier, retaining all modifiers. Compare the resulting counts for every round against the snapshot and review the highlights in `src/data/rounds.ts`. Check first appearances and upgrade names against the new data before updating the source link. Run `npm test` and `npm run build`.

All 100 totals by type were compared with the pinned groups. [Blons regular rounds](https://blons.github.io/td6/regular/) also lists the round 63 rush of 122 Ceramics and 75 Leads. References differ on late-round health totals, so the timeline omits aggregate health estimates.

## Scope

- Counts describe direct spawns. Timing, child Bloons, speed and health scaling are outside the snapshot. From round 81, the display applies [Super Ceramic mechanics](https://btd.hiho.jp/wiki/index.php?%E8%B6%85%E9%99%B6%E5%99%A8=) without changing the snapshot. Round 81 has 17 BFBs whose descendants include Super Ceramics. Direct Super Ceramic spawns occur on rounds 83 and 91.
- Standard rounds only. No Alternate Bloons Rounds, special events, custom round sets or freeplay. The CHIMPS switch does not change the timeline or filter starting rounds.
- Highlights are editorial warnings. Counter suggestions use Bloon properties and catalog upgrades. They do not simulate affordability, team composition, map geometry, ability cooldowns or guaranteed wins.

## First appearances

Each distinct direct spawn gets stats on its earliest standard round, including modifier combinations. Super Ceramic variants count separately from regular Ceramics. The round 81 warning covers children before their first direct spawn on round 83.

Base shell HP, Red-relative speed, splits and resistances follow the [Monkey Intel Bloon and blimp tables](https://todro5912.github.io/btd6-planner/guides/bloons/). Fortified multiplies Lead HP by four and other eligible shells by two. These values exclude children, difficulty adjustments and round scaling, so the BAD shows 20,000 base HP before the round 100 multiplier.
