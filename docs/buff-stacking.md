# Buff stacking calculator

The tower detail builder selects one attack by tower ID and three-digit build code.
The 1,250 presets across 22 towers are a snapshot of the community Bloonology
records linked by [Cyber Quincy](https://github.com/hemisemidemipresent/cyberquincy/blob/b2bd8f94771965f6f3cc2f31cbd8ee04dbe5325f/helpers/bloonology.ts).
Each tower in [buffAttacks.json](../src/data/buffAttacks.json) includes its source URL.
These records span multiple patches, some unversioned. They may differ from the
v58.1 catalog. Edit the base stats to match an observed attack. Changing build
discards edits and keeps buff choices where eligible.

To check a preset, find its three-digit heading in the source. Read the range
and first direct attack line, excluding bonus damage and projectile counts.
Store attack name, damage, pierce, seconds between attacks and range in that order.
Global range is null. Omit ambiguous records and zero-damage carriers.
For example, Dart Monkey 025 fires an 11-damage bolt with 12 pierce every
0.1072 seconds at range 76. Missing builds allow manual entry except for
Farms, Beast Handlers, Glue Gunners and Villages without a catapult.

## Rules and scope

- [Alchemist](https://pastebin.com/raw/76m7ATYF) tiers replace one another. Permanent Brew uses Stimulant stats. Acidic Mixture Dip and special damage are excluded.
- [Village](https://pastebin.com/raw/e2QHaQSD) tiers include the base aura. Primary Training includes Drums and a second range multiplier for Primary towers.
- Choose one active hero effect from [Pat](https://pastebin.com/raw/2YRMFjPG) or [Gwendolin](https://pastebin.com/raw/rZYjbEhX). Only the listed levels and general damage and pierce bonuses are modeled.
- [Engineer](https://pastebin.com/raw/rTHT0L21) gives one temporary ×0.6 interval buff, including the active part of Ultraboost. Permanent stacks reduce the interval factor by 0.04 each, capped at ten. Together at ten stacks the interval is 36% of base. Villages also gain range.
- [Monkey Knowledge](../research/monkey-knowledge.json) covers Extra Dart Pops, Naval Upgrades and Airforce Upgrades. CHIMPS suspends Knowledge and restores the choice on exit.

This is a per-hit estimate with active buffs. Damage and pierce add, range
and interval factors multiply, and attacks per second is the reciprocal of
the resulting interval. No simulation of targeting, uptime, critical hits,
secondary attacks, damage over time, transformations, sacrifices, special
projectile restrictions, game ticks or rounding. The listed attack may be
only one part of a volley. Attack rate alone cannot predict DPS.
