# MONSTER WORLD — Bestiary, breeding and progression

## Published roster

The first expanded content pass contains **50 original base species + 22 hybrid species = 72 species** across Fire, Water, Nature, Earth, Air, Electric, Ice, Shadow, Light and Arcane.

Every species has a rarity, combat role, four base stats, elemental affinity, food preference, habitat, a visual archetype and two evolution stages. The bestiary in the Monsters tab shows the full roster, marks discovered species, and keeps undiscovered names hidden until the player finds them.

### Rarity and strength

- Common: reliable early-game companions.
- Uncommon: specialist roles and stronger base stat profiles.
- Rare: stronger stats and more focused abilities.
- Epic: powerful specialists and tougher collection goals.
- Legendary: high-end monsters with high stat budgets and costly evolution.
- Mythic: exceptional top-tier creatures; Mythic parents are not breedable.

Stats are not rarity alone: role templates create tanks, strikers, healers, speedsters, supports, assassins, controllers and mages. Final stats scale with rarity, level, genes, evolution stage and ascension stars. A high-rarity monster is generally stronger at equal level, but team composition and elemental matchups still matter.

## Breeding rules

- Both parents must be owned, idle, adult (stage 2+) and level 15+.
- Mythic parents cannot breed.
- Breeding requires the Breeding Center, an available egg slot, gold and essence.
- Results are rolled and sealed server-side when breeding starts; the player sees the species only after incubation and hatching.
- Parent genes are blended with bounded variation and a small mutation chance. Personality and hue can inherit or mutate; shiny inheritance is possible. Inherited hue variants tint the creature's 3D materials, and shiny monsters receive a distinct reflective/emissive skin treatment and aura. The collection displays both traits.
- Pair recipes are deterministic and public. Original recipes retain their published 15% hybrid chance. The expanded recipes use 8–12% depending on the hybrid tier.
- When a next-rarity candidate exists, up to 2% of the remaining table is allocated to a matching-element rarity mutation. The rest is split between the parents (or returned to the same species for identical parents).
- Every pair's table sums to exactly 10,000 basis points (100%). Reversing parent order produces the same odds.
- Breeding cooldown grows with repeated use; it is capped at 72 hours. The current per-parent breed limit remains five.

The server test suite checks every pair's probability sum, every published hybrid recipe in both parent orders, sealed outcomes, inheritance bounds, cooldowns and concurrency safety.

## Evolution and long-term collection

All 72 species have stage 2 and stage 3 evolution entries. Existing friendship, level, affinity, rare-food and evolution-material requirements remain authoritative. Evolution changes the 3D creature scale and reveal animation; ascension stars continue to improve stats and raise level caps.

## Visual archetypes

The 3D renderer uses original procedural forms rather than one shared silhouette: drake, bird, aquatic, moth, deer, golem, feline, plant, spirit, serpent and bat. Species metadata selects the body form while element selects the material palette. Each form has its own body proportions and motion profile; later GLB packs can replace procedural models progressively without changing the server's species IDs or player collection records.

## Progressive content delivery

The 3D world remains split into boot, starter-island, creature, island and battle-effect bundles. The bestiary metadata is small and ships with the game shell; high-detail models, textures, animations and additional islands are intended to download by bundle on demand and remain cached. Do not add the entire high-resolution asset pack to the initial download. Preserve the low/balanced/high device tiers for weak Android phones.

## Compatibility and safety

- New species IDs are append-only; do not rename or recycle IDs after player ownership records exist.
- The D1 seed catalog must stay in sync with the JSON source catalog.
- Do not alter production D1 or the production Worker while validating the feature branch.
- No paid asset pipeline or mandatory external service is required.
