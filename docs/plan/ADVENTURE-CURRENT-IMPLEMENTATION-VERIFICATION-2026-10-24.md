> **Historical pre-repair verification.** The subsequent owner instruction “complete the work” authorized local implementation. C01–C07 are now repaired with 346 passing tests; read `ADVENTURE-REPAIR-IMPLEMENTATION-VERIFICATION-2026-10-24.md` for current status. The failure reproductions below remain historical evidence.

# Adventure current implementation verification — fresh chat, 24 October 2026

**Current result: implementation is PARTIAL / whole game INCOMPLETE.** The earlier prompt's source-level absence claims are now historical: another implementation pass has added region progression and shrine/settlement behavior. Preserve those additions and repair their remaining defects. This report is the current-state addendum to the same single executor prompt; the fourteen-finding prompt audit remains historical design/documentation evidence.

## Work actually verified

- Read current `campaign.js`, `rules.js`, region data, relevant client routes and new progression tests. Region definitions cover twelve connected worlds; normal New Campaign now starts the default region, with scenario/world preview separate. Region-state storage, forward/back travel, shrine commands, Knowledge bonus field and Adventure-origin finite Defense now exist. These are source findings, not natural-play acceptance.
- Ran `node --test tests/*.test.mjs`: **333 passed, 0 failed, 0 skipped**. Log: `qa/adventure-independent-verification-20261024-freshchat/node-suite.log`. New progression tests contain direct state injection; passing them does not prove earned travel, battle wins or live screenshots.
- Ran additional isolated in-memory probes, recorded in `qa/adventure-independent-verification-20261024-freshchat/independent-probes.mjs` and `.json`. No user save or browser storage was used. Eight failure observations were reproduced, with zero probe errors; two observations concern the same Defense replay cause and are not eight independent root causes.
- For all twelve worlds and twenty seeded layouts each, checked configured entrances/exits/site approaches for open endpoints and reachability with guard occupancy removed: **240 combinations, zero failures**. This proves bounded endpoint connectivity after guards are cleared, not encounter difficulty, guard-aware natural play, fine painted-terrain clearance, hitboxes or final pixels.
- Captured current fingerprints for fifteen source/data/test files after the suite and probes: `qa/adventure-independent-verification-20261024-freshchat/current-source-snapshot.json`. No before-suite fingerprint was captured; the checkout is shared. Revalidate affected source before relying on these results after later edits.
- Attempted only the approved in-app route `http://localhost:4174/?audit`: first `ERR_CONNECTION_REFUSED`; started the existing read-only local server using `node scripts/serve.mjs --port 4174`, then received `ERR_CONNECTION_TIMED_OUT`. Stopped only that temporary server afterward. No alternate browser/policy bypass and no user-campaign interaction occurred. Current live landscape evidence is BLOCKED_EXTERNAL in this chat.
- Planner changed QA/documentation only. No game source/art repair, provider call, build, device, Git, cleanup or implementation-AI dispatch occurred. This user-authorized chat transfer is separate from implementation delegation.

## Confirmed failure observations and exact repair obligations

### C01 — Unknown or distant Adventure Defense target is accepted

Probe `remote_unregistered_defense_start`: a new Grasslands hero at `[6,5]` can call `START_ADVENTURE_DEFENSE` with `siteId: does-not-exist`; the command creates a siege and stores that arbitrary site ID. `campaign.js` checks only traveling/no active battle, then `createDefense()`; origin validation checks a nonempty string rather than a registered encounter. This is an authoritative command-boundary defect; no claim is made that a normal UI button exposes every arbitrary ID.

Repair: resolve a typed world object, validate encounter mode, hostility/replay status, discovery/approach, pending guard and any real capacity/preparation rules before creation. The result must retain that validated origin. Reject stale/unknown/remote requests without changing campaign or RNG.

### C02 — Captured objectives can be replayed for campaign rewards

Probes `repeated_captured_site_defense_start` and `captured_stronghold_repeated_victory_rewards`: the same already-captured stronghold can start again. With clearly labeled valid resolved-victory fixtures, two Underworld `town` settlements each pay **180 gold + 120 food**. These were injected outcomes, not natural battle victories. The problem is that new transaction/session IDs bypass the missing site-completion reward boundary; it is distinct from replaying one transaction ID.

Repair: reject another conquest at a completed object, or expose an explicitly separate rewardless practice replay. Couple once-only ownership/reward settlement to region+object+encounter instance, not merely session or command ID. Add negative tests for fresh command IDs after capture, including reload and a second valid result fixture.

### C03 — A shrine can grant the wrong region-defined reward

Probe `wrong_type_shrine_reward`: Grasslands declares a skill shrine, but at its approach `CLAIM_ADVENTURE_SHRINE_KNO` grants +1 Knowledge. Specialized Knowledge/XP/Wisdom/skill entrypoints enforce location/claimed state without consistently enforcing the current typed shrine definition. The generic dispatcher selecting the right type does not protect the other commands.

Repair: centralize typed shrine preconditions across all public commands, preserve the intended Wisdom offer/confirm flow, and reject wrong-type requests atomically. Verify every shrine type against all incompatible reward commands. Preserve the existing Wisdom-gated spell model.

### C04 — Invalid exit objectives fail open

Probe `unknown_objective_fails_closed`: `regionExitUnlocked()` returns true for a missing guard anchor and for an unhandled `capture` objective type. Current authored required objectives use guard types, so this is reproduced with deliberately malformed/future content, not proof that a current valid region exits early.

Repair: validate the region graph/object references and supported objective types before play; invalid content must reject or stay locked. Implement supported capture semantics when content requires them. Add missing-target/unknown-type/empty-rule cases without relaxing valid earned progression.

### C05 — Invalid archived regions survive validation and decoding

Probe `malformed_archived_region`: an inactive Tundra archive with `x=-999`, `y=invalid`, `moves=99999`, `visited=[bad-cell]`, `collectedCaches=[fake]` passes `validate()` and `decode(encode(...))`. Active-region validation is deeper than archive validation. This uses a constructed import fixture, not an assertion that a player's existing save is damaged.

Repair: validate every saved region's coordinates, geometry, movement, discovery/guard/cache/site/ownership IDs, fixed offers and pending context under its own world and seed. Preserve partial/legacy migrations only where recognized and valid; do not silently replace malformed content. Test slots/import/recovery and transitioning into an invalid inactive archive before any save promotion.

### C06 — Knowledge bonus lacks source/cap reconciliation

Probe `unearned_knowledge_bonus_accepted`: `hero.shrineBonus.kno=999` passes validation with no claimed Knowledge shrine source. A separate bonus field correctly avoids the level-point invariant, but validation currently checks its numeric bag rather than legitimate once-only grants. This is a malformed-state/import validation finding, not a server-security claim about an offline game.

Repair: reconcile bounded typed grants against completed region/site sources, migrate legitimate existing grants without loss, and count each contribution once in stats/mana. Reject duplicate/missing/wrong-type grant sources and invalid amounts. Keep the configured Knowledge/current-mana policy truthful in UI.

### C07 — Retreat permits retry but still blocks a recovery route

Probe `retreat_recovery_route_blocked`: a fixture reaches a guard and uses the real confirmed Tactical retreat/settlement commands. The hero returns to the prior cell and the guard correctly remains unresolved, but every subsequent `MOVE` is rejected with `Unresolved encounter`. The new test proves re-engagement, not recovery to recruitment/home after insufficient survivors.

Repair: preserve the unresolved guard and no-win rewards while permitting a legal retreat/recovery path that cannot cross/skip the guard, or supply an explicit supported recovery action with existing costs/consequences. Prove zero-army/insufficient-army recovery without save deletion, free resurrection or arbitrary teleportation.

## Status of A01–A10 after the new implementation

- **A01 PARTIAL:** region history/migration code and tests exist; C05/C06 and offer/save-surface evidence remain.
- **A02 PARTIAL:** connected definitions, gated travel and backtracking exist; C04, natural earned transitions, durable failure cases and final-region experience remain.
- **A03 UNVERIFIED:** no current live viewport/camera/picking/occlusion acceptance; browser blocked.
- **A04 PARTIAL:** 240 endpoint-connectivity probes pass with guards removed. Actual painted clearance, guard-aware routes, fine crossings and input parity remain unverified.
- **A05 UNVERIFIED:** route sampling exists; current visible gait/contact, interruption/save commitment and interaction timing need matched live evidence.
- **A06 PARTIAL:** pickups and captured-state additions exist; C01–C03 plus authored encounter density/state rendering remain.
- **A07 PARTIAL:** Adventure-origin finite Defense and returns exist; C01/C02, real deployment/combat outcomes and origin/reload lifecycle remain.
- **A08 PARTIAL:** regional settlement/home metadata exists; C07 and natural visit/capture/recovery evidence remain.
- **A09 PARTIAL:** configured shrine types/Wisdom/Knowledge/XP commands exist; C03/C06, offer lifecycle and intended-size identities remain.
- **A10 UNVERIFIED:** default New Campaign flow is repaired at source level; current compact controls and accessible natural interactions need live verification.

All twelve W01–W12 runtime-fidelity rows remain UNVERIFIED. Prior reference/production-painting inspection is retained; do not regenerate the set or redo implemented code merely because a row lacks live evidence.

## Next implementation pass

Use the same single prompt with this report embedded. Reopen current source first. Address C01/C02 and C05/C06 integrity issues, C03 typed shrine guards, C04 content validation and C07 recovery through the narrow responsible boundaries; preserve working progression and previous repairs. Add meaningful negative tests that would fail on the reproduced behavior rather than extending only success fixtures. Run focused checks, then one integrated suite after changes. Complete the still-unverified natural/live portions and all A01–A10 obligations, continuing independent work if the approved browser remains unavailable. Keep fixture, source, automated, live desktop, package, device and owner evidence distinct. No current evidence justifies a final APK or whole-game completion claim.
