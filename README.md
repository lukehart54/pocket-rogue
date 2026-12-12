# Pocket Rogue

**[Play Pocket Rogue in your browser](https://lukehart54.github.io/pocket-rogue/)**

Draft a bag of billiard balls, pull off trick shots and build a cue that can beat six increasingly difficult tables. Play solo with a mouse, keyboard or touch screen. No account is required.

For offline play, [download Pocket Rogue.html](https://github.com/lukehart54/pocket-rogue/raw/HEAD/Pocket%20Rogue.html) and open it in a modern browser. Saves stay in the browser where you play. The online and offline versions keep separate saves.

![Pocket Rogue main menu](title.png)

## Main menu and progress

Choose **New run** to pick a starter bag, or **Continue** to resume the current run. During play, use the pause button or Esc to return to the main menu or restart with the same starter bag. Restarting deals a fresh rack and resets that run's score, equipment and cash.

**Collection** tracks 41 discoveries across runs, including cue parts, ball finishes, shot sights, charms and special balls. Replacing gear or removing a ball does not erase its discovery. **Records** shows personal bests, lifetime totals and the twelve most recent runs. Progress is local to this browser. Earlier saves can restore the old best score and discoveries identifiable from the saved run.

Open **Cue case** on the scoreboard or in the Pro Shop to inspect the assembled cue, its four equipped parts, active sights, charms and ball finishes.

![Opening table](preview.png)

## Your first shot

Choose **Glass House** for your first run. The glass ball is lined up for the upper right pocket. Leave the mouse outside the felt, hold Space to about **40%** and release. That earns 300 points and the Soft Touch bounty. A high-speed collision shatters the glass and costs one extra shot. The ball is gone for that table and remains in your bag for later draws.

- **Mouse** — Move over the felt to aim. Hold left click to charge. Slide horizontally to lock and adjust power. Release to shoot. Esc cancels.
- **Keyboard** — Aim with the arrows. Hold Space to charge. Tap Left or Right while holding Space to switch to manual power adjustment. Shift makes arrow changes smaller. Esc pauses between shots. B opens the ball bag.
- **Touch** — Drag on the felt to aim. Hold Power to charge, slide to fine-tune, and release.
- **Spin** — Draw (Z) pulls back on contact, Center (X) rolls naturally, and Follow (C) pushes forward. Spin stays selected for the rack.

From the main menu, select **New run** to try Rail Club or Night Shift. Choosing a starter resets the current run. Rail Club starts with Ricochet and rewards bank shots. Night Shift starts with Gyro and rewards spin.

## Build the bag

Each bag begins with numbers 1–8 and four specials. Each table deals seven unique balls from that bag, plus a cue ball and independent hazards. The first table showcases a starter ball. Blackout, Seal and Lucky Eight always reserve the 8.

Open **Ball bag** before shooting. The miniature table shows the positions you select. Redraw one to three from reserve for free, then pay $2 and $3 for two more redraws. Swap two positions once for free, including reserved balls. The first shot locks the rack. Inspect your bag anytime between shots. **Ball guide** shows the full set of special abilities and your pot counts.

After a clear, draft a special or take $2. In the shop, pin a guaranteed draw ($3) or cut an unwanted ball ($2, once per shop). You must keep at least eight balls including the 8. Cutting a ball removes its upgrade. A pinned ball stays reserved until unpinned or replaced.

## Earn the preview

Start with a short white aiming line. Shot sights last for the rest of the run. Each can be bought separately.

| Sight | Price | During charging |
| --- | --- | --- |
| Cue Compass | $4 | Final cue-ball position, with a red cross for scratches |
| Rail Reader | $4 | Blue rebound segments from a rail to the next contact or stop |
| Tracer | $6 | Object-ball paths before a bounce. Adds gentle alignment while aiming, bypassed with Shift. |

All three together reveal the complete shot. The prediction uses the same collisions, spin, mass, shattering, and friction as the live shot. The cue ball returns to the table after a scratch.

![Shot sights in the Pro Shop](sights.png)

## Special balls

| Ball | Base | Ability |
| --- | ---: | --- |
| Glass | 300 | Shatters on a hard normal impact against a ball or cushion. A glancing hit transfers less force. The cyan power tick is a conservative guide. |
| Mint | 80 | Earn $3 per pot. |
| Bloom | 100 | Add 75 permanently to its base each time it drops this run. |
| Frost | 125 | Protect the combo on the next miss or scratch this table. |
| Solar | 120 | Add a star bonus in any pocket, twice in the star. |
| Ricochet | 90 | Add 95 for every cushion bounce plus the usual bank bonus. |
| Feather | 120 | Add 180 at 45% power or less. |
| Nova | 100 | Double the shot if another scoring ball drops with it. |
| Eclipse | 140 | Triple its base when firing with two shots or fewer left. |
| Echo Bell | 80 | Add up to 450 from the last shot's base. |
| Iron | 260 | Twice the normal mass. |
| Phoenix | 145 | Return to the felt once after sinking. |
| Gyro | 115 | Add 140 with Draw or Follow, or earn $2 with Center. |
| Crown | 130 | Add 40 per remaining special ball. |

## Scoring and hazards

Numbers 1–7 score 100. The 8 scores 150. Sink adjacent numbers to build a straight. For example, a 4 followed by 5 adds 100, then 6 adds another 200. Mint rings highlight neighbors. A miss, scratch or special resets the sequence.

A bank adds 50. The star pocket adds 75 and moves clockwise each shot. Scoring balls sunk together multiply the shot by their count. The combo starts at ×1 and rises by 0.5 after each scoring shot. Misses and scratches normally reset it. Select **Run score** to inspect the math.

Tap the star panel to see your current bounty and hazard rules. Each bounty pays once. Touching a hazard is safe. Only sinking it triggers the effect.

| Hazard | Penalty | Recovery |
| --- | --- | --- |
| Hex, red skull | Lose 125 points and reset the combo | Bounce the skull off a rail before sinking it for 150 base points. |
| Fuse, orange timer | Lose an extra shot | Sink a scoring ball on the same shot to gain a shot. |
| Seal, violet lock | Lose half the current table score | Sink the 8 before or with it for 250 base points. |

## The run

Reach the target before running out of shots or scoring balls. Blackout also requires sinking the 8. Last Call starts with five base shots and disables Velvet Grip.

A clear pays $6 plus $1 per unused shot. Equip one tip, shaft, grip and cue ball. A ball upgrade attaches to one ball in your bag, including specials. Equipping another in the same slot replaces it.

After shopping, choose a formation. House has one hazard. High Risk adds a second hazard and raises the goal, with a charm on clear. Charms stack with gear. Once all charms are collected the reward switches to cash. The finale offers two double-hazard layouts. Question marks show where the seven drawn balls will land.

![Choosing a route](routes.png)

After table six, start fresh or choose **Encore**. Encore carries the entire build into another six tables with higher goals. You can keep playing additional circuits until you lose or choose to start over.

## Development

Open index.html for the editable version. Scripts are local with no external dependencies.

- bag.js handles draws, starters, special balls, straights, bounties and shop management.
- career.js tracks discoveries, personal records and recent runs.
- pool.js handles physics, rack formations and shot forecasts.
- rules.js holds targets, scoring, gear, charms, and routes.
- art.js paints the table, balls, cue, sight overlays and effects.
- game.js handles controls, saves, menus and feedback.
- index.html and style.css define the layout and branding.

Run `node test.js` to exercise game rules and physics. Run `node build.js` to regenerate the portable HTML after changes.
