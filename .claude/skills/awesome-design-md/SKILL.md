---
name: awesome-design-md
description: Library of 130+ DESIGN.md files (colors, typography, spacing, components, layout rules) analysed from real sites such as Apple, Stripe, Linear, Vercel, Notion, Airbnb, Spotify, Revolut. Use when the user wants a UI "in the style of" a known product, needs a starting design system / tokens for this project, or asks to pick or create a DESIGN.md.
---

# Awesome DESIGN.md

Source: https://github.com/VoltAgent/awesome-design-md (MIT, see `LICENSE`).

Each folder in `design-md/<site>/` holds a `DESIGN.md` (YAML front matter with color,
typography, spacing and component tokens, then prose rules) and sometimes a `README.md`.

## How to use

1. List what is available: `ls .claude/skills/awesome-design-md/design-md/`.
2. Pick the closest reference(s) to the requested style. If the user did not name one,
   suggest 2–3 that fit the product (e.g. fintech → `revolut`, `wise`, `stripe`;
   dev tool → `linear.app`, `vercel`, `raycast`; consumer → `airbnb`, `spotify`).
3. Read the chosen `DESIGN.md` fully before writing UI code.
4. Adapt it, don't clone it: keep the structure (tokens, scale, component rules) but
   replace brand-specific names, logos, and proprietary fonts with neutral or project
   equivalents. Never reproduce another company's branding.
5. If the project needs its own design system, write a project-root `DESIGN.md` in the
   same format and treat it as the source of truth for later UI work.
