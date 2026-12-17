# Phoenix Storage Yards — website redesign options (for David)

**Purpose:** Pick a direction (or mix sections) before we replace the current public site at `/book`.  
**Brand:** Navy `#0b1846` + orange `#f39a2c`, white/gray backgrounds, aerial photography only (high resolution).  
**Scope:** Elwood 925 only on the public marketing site (no Paddock branding).

## How to review (production — temporary)

After the latest `main` deploy:

1. Open [https://www.phoenixstorageyards.com/book/templates](https://www.phoenixstorageyards.com/book/templates) — you will be prompted for the **site access code** once (same as today). After Continue, you should land back on the template picker.
2. Or start at [https://www.phoenixstorageyards.com/paddock-gate](https://www.phoenixstorageyards.com/paddock-gate), enter the code, then open the picker link above.
3. Use the **A / B / C** chips at the top to switch full-page previews.

| Option | Preview URL | Inspired by |
|--------|-------------|-------------|
| **A · Fleet Trust** | [/book/templates/fleet-trust](https://www.phoenixstorageyards.com/book/templates/fleet-trust) | [goxxii.com](http://goxxii.com/) — bold hero, trust marquee, fleet energy |
| **B · Secure Yard** | [/book/templates/secure-yard](https://www.phoenixstorageyards.com/book/templates/secure-yard) | [paddockparking.com](http://paddockparking.com/) — stats, social proof, conversion |
| **C · Industrial Premium** | [/book/templates/industrial-premium](https://www.phoenixstorageyards.com/book/templates/industrial-premium) | [cttruckshop.com](https://cttruckshop.com/) — service grid, credibility, location |

**Current live marketing draft:** [https://www.phoenixstorageyards.com/book](https://www.phoenixstorageyards.com/book)

**Internal:** `/book/templates` is preview-only. Remove those routes after David’s decision and `/book` is updated.

## How to review locally

Same paths on `http://localhost:3000` if you run the web app locally.

## What each direction emphasizes

### A · Fleet Trust
- Full-width navy hero with aerial photo overlay  
- Animated trust marquee (24/7, month-to-month, near I-10)  
- Card grid for what we park + pricing  
- Best if you want to feel competitive with modern trucking / logistics sites  

### B · Secure Yard
- Centered headline with orange accent on “925 Elwood”  
- Four large stat tiles (motion on load)  
- Review-style blocks (layout sample — we’d use real Google quotes when live)  
- Pricing with a “Popular” tier highlight  
- Best if booking conversion and trust signals matter most  

### C · Industrial Premium
- Clean split hero + photo collage with subtle hover zoom  
- Four service cards with hover lift (links to Services)  
- Dark location band + map link  
- Closing CTA band  
- Best if you want a polished B2B / industrial feel like CT Truck  

## Motion & quality bar
- Staggered section entrances (respects reduced motion)  
- Hover micro-interactions on cards and CTAs  
- No clutter — photography and typography carry the page  
- **Not included in previews:** final copy edit, real testimonials, ACH/live-go-live (separate from design approval)

## Decision for David
Please reply with:
1. **Primary choice:** A, B, or C (or “A hero + B stats + C services”, etc.)  
2. **Must-haves:** e.g. phone always visible, Book Now above fold, no yard maps on public site  
3. **Photography:** approve aerial set or schedule new shoot if current assets aren’t sharp enough  

After green light, we rebuild `/book` and inner pages to match — then review again before making the site public.