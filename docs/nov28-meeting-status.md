# David call — 28 Nov 2025 — decisions and status

## Draw
| Decision | Status |
|----------|--------|
| Roads on parcels; do not consume acreage | Done (`inventory-draw-actions.ts`) |
| Lot sizes on map as whole feet | Done (`formatFeet` in inventory UI + hover) |

## Hover on taken space
| Decision | Status |
|----------|--------|
| Status, rate, tenant | Done |
| Start / end dates; available date when available soon | Done |
| Point of contact + phone | Done (tenant name + phone on hover) |

## Onboarding
| Decision | Status |
|----------|--------|
| Type of use required on book; shows on request; phone on request | Done |
| Approve / deny / conditional semantics + refund on deny | Done |
| Tabs Pending, Approved, Denied, All; conditional on Pending | Done |
| Call notes (called, voicemail, waiting) | Done |
| One daily pending email + login popup | Done |
| Approve without condition chips (conditional is two-step) | Done (this pass) |
| Type of use on staff assist create | Done (this pass) |

## Pay before space
| Decision | Status |
|----------|--------|
| Book Now keeps payment | Done |
| Portal add-space pays at booking | Done |
| Block add-space when open balance | Done |

## Customer portal
| Decision | Status |
|----------|--------|
| One invoice per booking | Done (existing) |
| Leases one line each; tap to open | Done (this pass) |
| Compliance gaps + popups (COI, plates, past due, renewal) | Done (this pass — renewal + ACH in alerts) |
| ACH sign for existing customers | Done (this pass — dashboard card + `POST /portal/ach-auth`) |

## Vendors
| Decision | Status |
|----------|--------|
| Company + POC name + phone + trade + job + yard | Done |

## Names (same on staff, portal, public)
| Yard | Status |
|------|--------|
| Paddock 6060 → **Paddock Parking** | Done (this pass) |
| Paddock 325 → Paddock Parking 325 | Done |
| Paddock 16 → Paddock Storage Yards 16 LLC | Done |
| 925 Elwood → Phoenix Storage Yards | Done |
| QuickBooks Intuit app name generic | Done |

## Archive
| Decision | Status |
|----------|--------|
| Show archived yards and restore | Done |
| Show archived spaces and restore | Done (this pass) |

## Money screens
| Decision | Status |
|----------|--------|
| Financials → Invoice + Aging (no page swap) | Done |
| Aging: QB sent/opened + staff outreach note (no call-1/2/3) | Done (this pass — stage column removed) |
| Invoice page link says Aging | Done (this pass) |

## ACH permission
| Decision | Status |
|----------|--------|
| Signup checkbox → customer record | Done |
| Existing customers sign form → filed on record | Done (this pass) |
| No agreement → hand invoices, no autopull | Done (existing billing rules) |

## Priorities (not product-complete)
| Decision | Status |
|----------|--------|
| Import real tenants, lots, rates, documents (Carl / QB / spreadsheet) | **Tools only** — not auto on `pnpm dev`; you run scripts with Carl export + API stopped, then verify `/customers` and files under `apps/api/uploads/carl/` |
| Production QuickBooks OAuth after Nadia keys + item mapping | **Waiting on keys** — dev connect only |