# MONSTER WORLD — PROJECT_STATE

Updated: 2026-12-20

## Current baseline
- Production Worker: botplay at https://botplay.bndf1562.workers.dev.
- Telegram Mini App: @Al3abi_Dictator_bot, short name monster_world.
- Cloudflare root: monster-world/server; static client: monster-world/client.
- D1 database binding: DB; existing schema and game API are retained.
- Existing systems include authentication, resources, eggs/hatching, monsters, battles, island/farm/building, breeding, training, and progression.
- Existing client is a 2D HTML/CSS/JavaScript interface with SVG placeholder creatures. It is not yet a 3D game client.

## Approved direction
- Portrait-first mobile game; portrait is the default and landscape is not forced.
- Original 3D creature-collection and island-building game inspired by the genre and feature set of Dragon Mania Legends.
- High-quality creature animation, expressive idle behavior, camera movement, lighting, shadows, VFX, touch controls, hatching, breeding, exploration, and battles.
- Progressive asset delivery: small boot shell first, then essential scene assets, then optional regions, creatures, and VFX on demand.
- Cache versioned assets locally where browser storage permits; show download progress and recover gracefully from interrupted downloads.
- Preserve existing game APIs, D1 data, authentication, and progression unless a migration is explicitly designed and tested.

## Constraints
- Do not copy proprietary APK files, models, textures, sounds, maps, or code from Dragon Mania Legends or any reference game.
- Reference videos guide animation quality, camera feel, pacing, and interaction—not extraction of protected assets.
- Do not replace production main or deploy until the new branch is reviewed and tested.
- Do not remove existing gameplay features. Never commit secrets or bot tokens.

## Delivery phases
1. Baseline audit and architecture (in progress).
2. 3D runtime proof-of-concept: portrait camera, touch-safe controls, device capability detection, loading states, one original test creature, one small island scene.
3. Asset pipeline: GLB models, compressed textures, animation clips, versioned manifest, chunked downloads, cache and retry.
4. Gameplay integration: bind 3D presentation to existing state/actions; keep authoritative gameplay on the Worker.
5. Quality pass: animation blending, lighting/shadows, VFX/audio, accessibility, low-memory fallback, performance profiling.
6. Automated tests, manual Telegram Mini App test, review, then merge/deploy only after approval.

## Current status
- Created working branch: feature/monster-world-3d-foundation.
- Hardened the progressive asset loader with unique-ID/manifest bounds, 64 MB per-asset and 150 MB declared-total limits, bounded concurrency, retry, optional SHA-256 verification, progress events, versioned Cache Storage, cached-file integrity rechecks, and graceful operation when cache reads/writes or cleanup fail.
- Wired the starter-island bundle into scene startup and added the loader to the client syntax-check workflow.
- Upgraded the starter creature into an articulated original ember-drake prototype with parented head/neck, three tail joints, pivoted wings, four legs, horns, muzzle, eyes, nostrils, and an idle animation cycle. Added device-tier rendering: reduced detail and no dynamic shadow map on low-tier phones, balanced/high tiers with bounded shadow casters. Expanded procedural creature anatomy into distinct bird, aquatic, moth, deer, golem, feline, and tank silhouettes with role/element color identity; visual scale now reflects evolution stage. Added species-aware idle animation profiles for wing frequency, body breathing, head/neck motion, tail movement, and leg stride. The island replaces the displayed creature rig when the first owned creature hatches or evolves, rather than merely recoloring the previous silhouette.
- Added an optional GLB import path for `starter-creature-glb` in `creatures-pack-01`, including glTF plugin registration and animation-group playback; it activates only when a real GLB is added to the manifest and otherwise retains the procedural fallback. This is still procedural geometry today: manifest asset arrays remain empty, so no production GLB/model/texture/animation has been published.
- Added an original Blender-based GLB authoring generator at `monster-world/tools/generate_starter_creature.py`. It builds a stylized rigged starter creature with weighted mesh parts, elemental material palettes, and separate Idle/Walk/Attack/Hatch NLA animation clips for GLB export. Added CI Python syntax validation and documented the generation command. This is source tooling only: Blender has not been run in CI, no GLB binary has been generated/import-tested yet, and the manifest intentionally remains unchanged until a real asset passes review.\n- No production files changed and no production deployment performed.
- Added a live game-state bridge for the 3D island status and scene lifecycle cleanup when navigating away from the island; rapid tab changes are guarded so delayed startup cannot revive an inactive scene.
- Added a separate portrait 3D battle arena that reads the current player/enemy combatants from the existing battle state, animates both procedural rigs, displays live HP labels, and performs archetype-specific combat motions from the latest combat-log action: bird swoops, aquatic surges, moth flutter attacks, deer strikes, tank guards, speedster dashes, mage casts, and a default strike. These are presentation-only and do not change server combat calculations. Added a visible evolution reveal with a gradual scale-in and expanding golden ring when a creature advances to a higher stage. Added an elemental projectile, animated impact ring, and attack movement driven by actual battle log events. Scene switching disposes the previous renderer to avoid duplicate WebGL contexts. Fixed a battle-only mount guard that previously aborted before creating the battle scene, made disposal target the actual active root, and made repeated identical combat-log events distinguishable by log length. Added a portrait 3D hatchery presentation with an animated egg, inner light, crack seam, pedestal, orbiting motes on capable devices, and live incubation/readiness text while preserving the existing hatch API buttons.
- Added regression assertions to CI for island/battle/hatchery routing, active-root cleanup, combat-log signatures, species archetype coverage, battle VFX presence, evolution reveal, and archetype combat motion; set the 3D canvas to capture touch gestures for camera control. Extended scene routing to the hatchery and kept its existing egg purchase/hatch actions authoritative on the Worker. Baseline confirms the current client used 2D SVG creatures. The 3D runtime and progressive asset pipeline are now present on the feature branch, but browser rendering, real GLB asset delivery, full creature/species visual binding, gameplay interaction integration, and Telegram device profiling remain outstanding.
### Blender export smoke test
- Added a CI job step to install Blender on the GitHub runner, generate the original starter GLB in temporary storage, and validate its GLB header, skinned meshes and four expected animation names. No binary is deployed or committed by this test.
- Removed reliance on the legacy Action.fcurves API and reset pose rotations after each authored clip. The export smoke test was still running at the time of this update; inspect the workflow result before treating export as verified. Browser import, visual review and mobile profiling remain outstanding.

## 3D preview and asset validation update (2026-12-22)
- Added `monster-world/client/preview.html`, a standalone visual sandbox that loads the same `scene3d.js` island/creature renderer with mock-only state. It lets a reviewer switch between ember drake, bird, aquatic, moth, deer, and golem silhouettes and test evolution stages without touching player accounts or game progression.
- Added `monster-world/server/wrangler.preview.toml` for an isolated `botplay-3d-preview` Worker. It serves static assets only and deliberately has no D1 binding, so the visual sandbox cannot read or mutate production player data.
- Added `.github/workflows/monster-world-preview.yml` for manual deployment of the isolated preview Worker, using repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. It is manual-only to avoid noisy failed deploy attempts when those repository secrets are not configured. The preview is not the production bot URL.
- Investigated the latest Blender smoke-test failure: Blender 5.0.1's glTF exporter failed because its Python environment could not import NumPy. Updated the CI installation step to include `python3-numpy`; rerun is required to confirm the exporter and GLB validator pass.
- Preview deployment and visual testing inside Telegram are pending workflow completion and manual opening. No production Worker, BotFather Mini App URL, or D1 data has been changed.

- Blender GLB smoke test was subsequently confirmed successful on GitHub Actions run 51150482852: Blender 5.0.1 generated the starter GLB, the GLB validator passed, and the server/client syntax checks passed. Added a 7-day Actions artifact upload for future visual review of the generated GLB. The GLB remains a CI artifact only; it is not yet committed to the client asset manifest or served to players.

## Expanded bestiary and breeding update (2026-12-22)
- Expanded the original roster from 30 base species + 10 hybrids to **50 base species + 22 hybrids (72 total)** across all 10 elements.
- Added 20 new base monsters spanning Common through Mythic rarity, with varied roles, stat budgets, food affinities, habitats and original creature forms.
- Added 12 new hybrid species and public pair recipes. Existing 15% hybrid recipes remain unchanged; new recipes use 8–12% fixed chances according to tier. Pair-order normalization now ensures the same probability table regardless of parent order.
- Added stage-2 and stage-3 evolution entries for every base and hybrid species (145 evolution entries total including existing branch paths). Mythic rarity remains exceptionally rare and Mythic parents remain non-breedable.
- Added visual archetypes (drake, bird, aquatic, moth, deer, golem, feline, plant, spirit, serpent, bat) to runtime metadata and expanded the procedural 3D renderer with distinct anatomy details and motion profiles.
- Added a Monster Codex to the Monsters tab: discovered species show their name; undiscovered species remain hidden, with rarity and collection progress displayed.
- Updated the static D1 seed catalog and its regression assertions to include all 72 species. Added automated tests for roster size, archetypes, complete evolution paths, hybrid recipe odds, and parent-order symmetry.
- Added `monster-world/docs/bestiary-breeding-progression.md` with rarity, strength, breeding, evolution, visual and progressive-download rules.
- All work remains on `feature/monster-world-3d-foundation`. No production Worker deployment, D1 migration, or main-branch merge has been performed.
- Added inherited cosmetic skins: the existing breeding hue and shiny traits now flow into player state and alter 3D material tint, reflective/emissive finish and aura; the collection shows those traits. No separate paid skin currency or service was introduced.
- Fixed 3D battle representation to use the actual combatant species IDs (rather than fallback starter models), and carry evolution stage, inherited hue and shiny traits into battle units and their 3D models. Added regression coverage.
