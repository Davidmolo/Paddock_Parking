# Phoenix Storage Yards — website redesign options (for David)

**Purpose:** Pick a direction (or mix sections) before we replace the current public site at `/book`.  
**Brand:** Navy `#0b1846` + orange `#f39a2c`, white/gray backgrounds, aerial photography only (high resolution).  
**Scope:** Elwood 925 only on the public marketing site (no Paddock branding).

## How to review (standalone — share this with David)

Production `www` uses a **private access code** — do not use it for design review.

Deploy the **Vercel preview** (does not touch EC2, gate, or nginx): **[david-website-template-preview.md](./david-website-template-preview.md)**.

- Picker: `https://<vercel-host>/book/templates` or `/david-preview`
- **A / B / C** in the **top-right** on each page

| Option | Path | Inspired by |
|--------|------|-------------|
| **A · Fleet Trust** | `/book/templates/fleet-trust` | [goxxii.com](http://goxxii.com/) |
| **B · Secure Yard** | `/book/templates/secure-yard` | [paddockparking.com](http://paddockparking.com/) |
| **C · Industrial Premium** | `/book/templates/industrial-premium` | [cttruckshop.com](https://cttruckshop.com/) |

**Internal:** Remove `/book/templates` after David picks and `/book` is rebuilt.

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