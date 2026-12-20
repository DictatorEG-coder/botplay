# MONSTER WORLD — 3D Client Architecture

## Product target
A portrait-first 3D creature-collection game delivered through Telegram Mini Apps. The client should feel like a native mobile game while remaining a web application. A responsive layout may offer landscape later, but portrait is the approved default.

## Runtime proposal
- Babylon.js WebGL engine for the first 3D implementation, with capability checks before scene creation.
- GLB/glTF for original creature, rig, animation, environment, and prop assets.
- KTX2/Basis texture compression where supported; meshopt compression for geometry where the asset pipeline supports it.
- Keep the existing Cloudflare Worker and D1 as the authoritative API/data layer. The client only renders and sends player actions; it must not decide battle rewards, hatch rolls, or economy outcomes.

## Progressive delivery
1. Boot shell: HTML/CSS, tiny loader, runtime bootstrap, manifest version.
2. First-play bundle: island scene, player camera, starter creature, core animation clips, touch HUD.
3. Deferred bundles: additional species, habitats, buildings, battle arenas, VFX, audio, and later regions.
4. Download bundles on demand, report progress, retry failed requests, and cache by immutable content hash.
5. Keep a small playable fallback path if WebGL or storage is unavailable; never block the whole game on optional assets.

## Portrait interaction
- Portrait camera composition with safe-area-aware HUD.
- Left-thumb movement/drag area where movement is needed; right-side contextual action controls.
- Tap-to-select creatures and buildings; pinch/drag camera only when it does not conflict with gameplay controls. The current prototype also provides a separate 3D battle arena with player/enemy creature rigs and a short lunge reaction tied to the existing Worker combat log.
- Large hit targets and reduced-motion / low-quality settings.

## Visual quality bar
- Rigged creatures with authored idle, walk, run, turn, eat, sleep, happy, hurt, attack, and hatch animations as appropriate. The current procedural scene selects elemental palettes from the first owned species, updates when that species changes, and includes a tap reaction. A separate portrait battle arena renders both combatants and reacts to the existing combat log. These remain procedural prototypes, not replacements for authored rigs or full combat animation clips.
- Animation blending and state transitions; no single static SVG standing in for a creature.
- Real lighting and shadow strategy with quality tiers; VFX are pooled and budgeted.
- Camera easing, subtle environmental motion, and clear interaction feedback.

## Performance and reliability
- Detect WebGL renderer, max texture size, device memory hints (when available), and viewport dimensions.
- Quality tiers: high / balanced / low; default conservatively on constrained devices. The current scene uses memory/core/viewport hints, disables dynamic shadow maps on low-tier devices, reduces scene decoration, and limits shadow casters to selected static island props on higher tiers.
- Lazy-load nonessential bundles; dispose unused scene resources; cap concurrent downloads.
- Cache immutable assets and version the manifest. Handle quota errors and cache eviction. The current loader tolerates Cache Storage failures, validates unique IDs and manifest bounds, and limits individual downloads to 64 MB and declared bundle assets to 150 MB.
- Measure first interactive time, frame time, memory pressure, and asset download size on actual devices.

## Security and compatibility
- Keep Telegram initData validation and existing session-token flow.
- All state-changing operations continue through authenticated Worker endpoints.
- Never ship BOT_TOKEN, SESSION_SECRET, or other secrets in client assets.
- Keep existing API response contracts stable while the 3D client is introduced.

## Progressive asset manifest and loader

The client loads `assets/manifest.json` through `asset-loader.js`. Each bundle is fetched only when requested. Asset entries use this shape:

```json
{
  "id": "starter-creature",
  "url": "./models/starter-creature.glb",
  "mime": "model/gltf-binary",
  "bytes": 850000,
  "sha256": "lowercase-hex-sha256",
  "optional": false
}
```

- `id` is a stable bundle-local identifier; `url` is resolved relative to the manifest.
- `sha256` is optional, but recommended for every published binary asset.
- `bytes` is an estimate used for progress when the server does not provide Content-Length.
- Cache Storage uses a versioned cache name. Bump the manifest `version` whenever asset contents change; old version caches are cleaned after the new manifest is read.
- Downloads are limited by `cache.maxConcurrentDownloads`, retried, and reported through the `mw:asset-progress` browser event.
- Optional assets may fail without blocking the bundle; required assets fail the bundle.
- `MWAssets.loadBundle(id)` returns a map of cached/downloaded Responses. `MWAssets.assetUrl(bundleId, assetId)` creates a Blob URL suitable for a GLB loader.

**Current limitation:** the checked-in manifest intentionally has empty asset arrays. The scene has an optional GLB import route for `starter-creature-glb` in `creatures-pack-01`, including the Babylon glTF plugin and animation-group playback, but it is dormant until an original, tested GLB is added. The downloader/cache plumbing is implemented, but no original production GLB models, animation clips, textures, or VFX have been authored and published yet. The scene therefore retains its procedural proof-of-concept creature until those assets exist.


## Original GLB authoring source

The first repeatable source-asset generator is checked in at
`monster-world/tools/generate_starter_creature.py`. It runs inside Blender
and creates an original stylized starter creature with a compact armature,
weighted mesh parts, elemental material palette, and four animation clips:
`MW_Idle`, `MW_Walk`, `MW_Attack`, and `MW_Hatch`. The clips are placed
on separate NLA tracks so the glTF exporter can preserve them as distinct
animations in the GLB.

From the `monster-world/tools` directory, generate the asset with:

```bash
blender --background --python generate_starter_creature.py -- --output ../client/assets/models/starter-creature.glb --element Fire
```

Use another supported `--element` value to produce an alternate material
palette. This is an authoring starting point, not a finished species library:
the model still needs visual review, export/import validation in Babylon.js,
mobile size profiling, and gameplay animation-state mapping before it is
referenced by the production manifest. CI currently checks Python syntax only;
it does not install Blender or claim to have rendered/exported the GLB.
