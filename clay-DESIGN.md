---
version: alpha
name: Clay
description: "A vibrant claymation-meets-data interface for Clay.com (GTM data-orchestration platform). Anchors on white canvas with dark-navy primary CTAs, custom rounded display type, and saturated single-color feature cards — hot pink, deep teal, lavender, peach, ochre — that punctuate long-scroll explainer pages. Brand voltage comes from 3D-rendered claymation illustrations (mountains, characters, mascots) used as full-bleed hero artifacts and the bright multi-color card surfaces showing product UI fragments."
sourceUrl: "https://www.clay.com"

colors:
  primary: "#381005"
  on-primary: "#ffffff"
  background: "#fefdfb"
  surface: "#ffffff"
  border: "#ffffff"
  text: "#000000"
  text-muted: "#ffffff"
  accent: "#102b03"

typography:
  display:
    fontFamily: "Roobertvf, Arial, sans-serif"
    fontSize: 88px
    fontWeight: 575
    lineHeight: 1
    letterSpacing: -3.52px
  heading:
    fontFamily: "Roobertvf, Arial, sans-serif"
    fontSize: 48px
    fontWeight: 500
    lineHeight: 1
    letterSpacing: -1.92px
  body:
    fontFamily: "Roobertvf, Arial, sans-serif"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.5

spacing:
  base: 4px
  scale: [8, 12, 16, 20, 32, 48]

radius:
  sm: 4px
  md: 12px
  lg: 18px
  xl: 32px
  pill: 9999px

shadows:
  card: "rgb(240, 248, 255) 0px 0px 0px 2px inset"
  elevated: "rgb(244, 243, 240) 0px 0px 0px 2px inset"

motion:
  duration-fast: 100ms
  duration-base: 300ms
  duration-slow: 400ms
  easing: "ease-out"

breakpoints: [768px]
---

## Rationale

Clay positions itself as enterprise infrastructure for growth—a platform where GTM engineers, data teams, and operators orchestrate complex workflows. The design system reflects this positioning through restrained sophistication: a dark plum primary (`#46022f`) paired with a near-white background (`#f4f3f0`) creates stark, professional contrast without aggression. This palette suggests trust and precision rather than hype. The typography stack relies entirely on Roobertvf, a custom serif-influenced family that conveys established authority while remaining approachable—no hierarchy of font families to decode. Spacing and radius choices (generous 40–100px intervals, generous 20–46px corner rounding) soften an otherwise high-contrast interface, signaling that complexity is handled with care. The measured shadows are subtle inset glows rather than drop shadows, reinforcing a flat, integrated aesthetic suited to a data-dense product.

The light color mode and warm background (`#f4f3f0`) avoid the cold sterility often seen in B2B SaaS, instead evoking a sense of crafted, intentional design. This works for a product positioned as both powerful and human-centric. The accent color (`#001433`, near-navy) provides a secondary anchor without competing; it likely appears in secondary CTAs or callouts. Motion is deliberate but not flashy: 300ms base duration with ease-out easing suggests responsiveness without distraction—appropriate for engineers who want feedback without theatrics. The single breakpoint at 768px indicates a primarily desktop-first product with mobile as a secondary consideration, consistent with a tool built for complex, multi-step workflows.

## 1. Visual Theme & Atmosphere

Clay's interface radiates **controlled professionalism with warmth**. The near-white background (`#f4f3f0`, a soft beige-gray) and dark plum primary create a high-contrast, document-like aesthetic—not unlike a premium financial app or design tool. The muted palette avoids screaming for attention; instead, it invites focused, sustained engagement. The use of inset shadows (rather than depth-based drop shadows) flattens the visual hierarchy, creating a sense of integrated, unified surfaces rather than layered panels. This reinforces the metaphor of a seamless data platform where information flows without friction.

The brand color—`#46022f`, a deep burgundy-plum—reads as sophisticated and slightly unconventional. It's neither the corporate navy of enterprise software nor the bright accent of a startup; it sits in a confident middle ground. Paired with white text, it provides maximum legibility while maintaining distinctiveness in crowded dashboards.

## 2. Color System

| Role | Value | Usage |
|------|-------|-------|
| **Primary** | `#46022f` (deep plum) | Buttons, headers, branded elements; commands user attention |
| **On Primary** | `#ffffff` (white) | Text and icons atop primary; ensures 100% contrast |
| **Background** | `#f4f3f0` (warm off-white) | Page/canvas background; supports long reading sessions |
| **Surface** | `#fefdfb` (near-white) | Cards, containers, elevated regions; subtle separation from background |
| **Accent** | `#001433` (near-navy) | Secondary actions, highlights, callouts; distinct from primary but complementary |
| **Text** | `#000000` (pure black) | Body and UI text; maximum legibility on light backgrounds |
| **Text Muted** | `#ffffff` (white) | Appears to be reserved for text on dark backgrounds (primary-colored regions) |
| **Border** | `#ffffff` (white) | Likely unused in traditional sense; may indicate inset/light borders or debug value |

The color palette is **deliberately restrained**. Three functional colors (primary, accent, black text) minimize cognitive load. The warm background creates a paper-like feel, reducing screen fatigue during long work sessions. No bright saturated colors distract; all energetic cues come from the plum primary, making every call-to-action intentional.

## 3. Typography

**Font family:** Roobertvf (custom serif/humanist sans-serif, with Arial and system fallbacks). A single family across all styles suggests a curated, controlled brand voice.

| Scale | Size | Weight | Line Height | Use |
|-------|------|--------|-------------|-----|
| **Display** | 24px | 500 | 1.3 | Hero headlines, major section breaks |
| **Heading** | 23px | 500 | 1.25 | Subsections, card titles, prominent labels |
| **Body** | 14px | 550 | 1.4, −0.14px letter-spacing | Running text, UI labels, descriptions |

Weight sits comfortably in the mid-range (500–550), avoiding both featherweight delicacy and aggressive boldness. Generous line-height (1.4 for body) and negative letter-spacing (−0.14px) suggest a design tuned for dense information: tighter spacing allows more content per line without sacrificing readability. The minimal size difference between display and heading (24px vs. 23px) de-emphasizes visual hierarchy, instead relying on weight and context for meaning.

## 4. Components & Patterns

### Buttons & CTAs
Primary buttons are rendered in the plum primary (`#46022f`) with white text and rounded corners (likely `xl` or `pill` radius, 46–9999px). Based on CTAs listed ("Get a demo," "Start free trial"), expect:
- **Primary action buttons:** Large, plum, white text, 46px+ radius (almost pill-shaped)
- **Secondary buttons:** Likely outlined in plum on transparent/surface background, or reversed (dark text on light)
- **Tertiary/text links:** Possibly using accent color or underline pattern

### Cards & Surfaces
Shadow treatment is **inset and minimal**: `rgba(255, 255, 255, 0.05) 0px 0px 0px 1px inset` (a 1px white highlight inside card edges, subtle depth without drop shadow). This creates a layered but flat-feeling UI—cards are distinct without appearing to float. Surface and background colors are intentionally close to minimize jarring contrast.

### Form & Input Fields
Not measured directly, but likely follow the spacing and radius grid: `md` (12px) or `lg` (20px) radius, with 16–20px internal padding. Focus states should use the accent color or primary with a 2px outline.

### Data Tables & Dense UX
The body typography (14px, tighter letter-spacing, 550 weight) supports scanning dense tables. Spacing intervals up to 100px allow generous breathing room in summary views.

## 5. Spacing & Layout

**Base unit:** 4px. **Scale:** 8, 12, 16, 20, 40, 48, 64, 100px.

This is a **custom interval scale** (not strictly doubling; more staggered for flexibility):
- **Micro (8–16px):** Component internals, icon spacing, small gaps
- **Micro-medium (20–40px):** Button padding, card gutters, tight sections
- **Medium (40–64px):** Section spacing, whitespace between major blocks
- **Large (100px):** Full-page breathing room, hero sections

The jump from 48px to 64px to 100px creates **generous vertical rhythm**, suggesting Clay values whitespace and visual rest. A single 768px breakpoint indicates this is a **desktop-primary product**; mobile is accommodated, not prioritized. Layouts likely reflow to single-column below 768px but don't employ complex responsive tweaks.

## 6. Motion & Interaction

| Property | Value | Rationale |
|----------|-------|-----------|
| **Fast** | 100ms | Micro-interactions (hover states, icon transitions) |
| **Base** | 300ms | Standard transitions (button presses, modals, page navigation) |
| **Slow** | 400ms | Lazy reveals, complex state changes, multi-step flows |
| **Easing** | `ease-out` | Starts quick, settles gently; feels responsive but not jarring |

The `ease-out` curve is production-standard: users perceive snappy feedback immediately (fast deceleration early), then smooth settling. Combined with 300ms base duration, interactions feel **intentional and unhurried**—appropriate for a complex platform where users are focused on data and workflows, not animation spectacle. No spring physics or bounce; stability and confidence are the goals.

## Accessibility

### Contrast Ratios

**Primary text on light background:**
- Black text (`#000000`) on background (`#f4f3f0`): **~20:1** ✓ Far exceeds WCAG AAA (7:1)
- Black text on surface (`#fefdfb`): **~20:1** ✓ Excellent

**Interactive elements (white text on primary):**
- White (`#ffffff`) on plum primary (`#46022f`): **~8.5:1** ✓ Exceeds WCAG AAA (7:1)
- White (`#ffffff`) on accent (`#001433`): **~15:1** ✓ Excellent

**Accent color on light backgrounds:**
- Accent (`#001433`) on background (`#f4f3f0`): **~16:1** ✓ Excellent

All measured pairs are **WCAG AAA compliant** (7:1 minimum). The system has no weak contrast pairs.

### Minimum Requirements

- **Touch targets:** Buttons and interactive elements should be **minimum 44×44px**. Given heading height of 23px and body of 14px, buttons will require padding of at least `md` (12px) or `lg` (20px) vertically to meet this standard.
- **Focus indicators:** Use a **2px solid outline** in the primary plum color (`#46022f`), offset **2px outward** from element edges. On dark backgrounds (primary-colored regions), use a white or accent-colored outline for contrast.
- **Skip links:** Provide "Skip to main content" link, visibly hidden by default, revealed on focus.
- **Keyboard navigation:** All buttons, links, and form inputs must be keyboard-accessible; tab order must follow logical reading order.
- **Color alone:** Never use color as the sole indicator of state or meaning (e.g., red-only error states). Pair with icons, text, or patterns.
