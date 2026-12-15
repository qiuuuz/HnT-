# Growtopia Modular Wardrobe Asset Pack

Ready-to-use layered pixel-art avatar system for **Couple Space**.

## Canvas & Rendering Spec
- **Logical grid:** `34 × 42` pixels
- **Output PNG size:** `340 × 420` px (`10×` NearestNeighbor, RGBA transparent)
- **CSS rendering:** Always apply `image-rendering: pixelated` on all layer `<img>` tags.
- **Facing direction:** All layers face **right** by default. Flip the wrapper container with `transform: scaleX(-1)` when walking/facing left.

## Layer Stacking Order (`catalog.json -> layerOrder`)
1. `back_acc` (`zIndex: 5`) — Wings / back items
2. `hair_back` (`zIndex: 8`) — Auto-rendered if the equipped `hair` item has a `backSrc`
3. `base` (`zIndex: 10`) — Skin tone mannequin
4. `expression` (`zIndex: 20`) — Transparent face expression overlay
5. `bottom` (`zIndex: 30`) — Pants / skirts
6. `shoes` (`zIndex: 35`) — Sneakers / loafers / boots / flats
7. `top` (`zIndex: 40`) — Shirts / sweaters / jackets / cardigans
8. `hair` (`zIndex: 50`) — Hair or Hijab front layer
9. `glasses` (`zIndex: 60`) — Glasses / sunglasses
10. `head_acc` (`zIndex: 70`) — Caps / berets / crowns / **Ring Halo Emas (`halo-gold`)**

## Unlock Rules (`catalog.json -> items[]`)
- `unlockType: "free"` — Unlocked immediately for both partners.
- `unlockType: "coins"` — Purchased using in-app coins (`priceCoins`).
- `unlockType: "milestone"` — Automatically unlocked when `daysTogether >= milestoneDays`:
  - `lily-pastel-cardigan` — **30 days** (1 Bulan)
  - `lily-crown` — **100 days** (100 Hari)
  - `wings-angel-white` — **180 days** (6 Bulan)
  - `halo-gold` (**Ring Halo Emas**) — **365 days** (1 Tahun)
  - `couple-crown-gold` — **730 days** (2 Tahun)

## Bonus Assets Already in `public/mascot/`
- **40 full expression sprites (20 Him + 20 Her):** `public/mascot/him/` & `public/mascot/her/`
- **Couple holding hands:** `public/mascot/couple.png`
- **Seamless Growtopia action frames (13 poses each):** `public/mascot/animations/him/` & `public/mascot/animations/her/`
