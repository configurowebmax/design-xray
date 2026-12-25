# Design X-Ray

> **100% local, zero-API Chrome Side Panel extension** that X-Ray scans any live website into an AI-ready `DESIGN.md` — plus an offline gallery of **134 curated brand design systems**.

<!-- Replace with your YouTube thumbnail / animated demo GIF -->
<!-- ![Design.md X-Ray Demo](./demo.gif) -->

## Features

- **Live X-Ray DOM Scanner**: Fires a visual scan overlay on any website, locking onto navbars, headings, body copy, CTA buttons, and inputs to extract real computed colors, fonts, border radii, and shadows.
- **Hover Inspector**: Toggle `Hover Inspector` to inspect any element's font, size, weight, colors, padding, and border-radius live — click any element to copy its CSS tokens instantly.
- **1-Click Exports**: Copy or download a Stitch-compatible 9-section `DESIGN.md` or copy `:root` CSS Variables ready for your project.
- **134 Curated Brands (Offline)**: Search and filter 134 real-world design systems (Nike, Stripe, Linear, Apple, Spotify, Ferrari, Nintendo 2001, and more), preview them live in the **Morph Card**, or click **Skin Active Page** to test a brand's palette on the current tab.
- **100% Local & Private**: Runs completely inside your browser with zero external API calls, zero tracking, and zero tokens/credits consumed.

## Install in Chrome / Brave / Edge (30 seconds)

1. Clone or download this repository.
2. Open `chrome://extensions` in your browser.
3. Enable **Developer mode** (top right), click **Load unpacked**, and select this folder.
4. Pin **Design.md X-Ray** in your toolbar, open any website, and click the icon to launch the Side Panel.

## Using the Extracted `DESIGN.md`

Drop the exported `DESIGN.md` into the root of your project and prompt your AI coding agent:

> *"Build the landing page for my app following the exact visual system defined in `DESIGN.md`."*

## Credits & License

- Extension source code is licensed under the **MIT License**.
- The bundled 134-brand `DESIGN.md` collection (`data/brands-index.json`, `data/brands-full.json`) is derived from [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (MIT License).
