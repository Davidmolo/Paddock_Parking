# Yard catalog pattern

Every **land** (property) is one row in `apps/api/src/data/property-catalog.ts`. Staff and customers always see the same three lines:

1. **shortName** — bold (e.g. Paddock 16, Elwood 925)
2. **fullName** — lease / QB name when it differs (e.g. Paddock Storage Yards 16 LLC, Phoenix Storage Yards)
3. **address** + **city** — single line via `formatStreetCity`

## Live today

| id | shortName | fullName | address |
|----|-----------|----------|---------|
| prop-16 | Paddock 16 | Paddock Storage Yards 16 LLC | 2005 E Elwood St |
| elwood-925 | Elwood 925 | Phoenix Storage Yards | 925 East Elwood Street |
| prop-325 | Paddock 325 | Paddock Parking 325 | 325 S 31st Ave |
| prop-6060 | Paddock 6060 | Paddock Parking | 6060 W Washington St |

## Adding a future yard

1. Add a `PropertyCatalogEntry` in **property-catalog.ts** (`live: false` until go-live).
2. Fill **shortName**, **fullName**, **address**, **city**, **legalEntityName**, **quickBooksCompany**, **sortOrder**.
3. Optional: **bookTags** (public book cards), **sitePlanSlug** + `yard-maps/*.html` when there is an admin map.
4. When David goes live:
   - Set `live: true`
   - Add `propertyMetrics[id]` and lots in `seed.ts` (or import from Carl)
   - If mapped: `site-plan-lots.ts`, `PADDOCK_EDITOR_IDS`, Carl import name → `id` mapping
5. Restart API — seed `properties` is built from `liveCatalogEntries()`.

Web re-exports the same catalog from `apps/web/src/lib/property-catalog.ts` (do not duplicate rows).

Planned stubs in the catalog today: **prop-51**, **anthem-rio**.