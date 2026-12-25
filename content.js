(() => {
  if (window.__designMdXrayLoaded) return;
  window.__designMdXrayLoaded = true;

  const OVERLAY_ID = '__designmd-xray-root';
  const HOVER_ID = '__designmd-hover-root';
  const STYLE_ID = '__designmd-xray-style';
  const THEME_STYLE_ID = '__designmd-theme-preview';

  function rgbToHex(rgb) {
    if (!rgb || rgb === 'transparent' || rgb === 'rgba(0, 0, 0, 0)') return null;
    const m = rgb.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!m) return null;
    if (m[4] !== undefined && parseFloat(m[4]) === 0) return null;
    const r = Number(m[1]).toString(16).padStart(2, '0');
    const g = Number(m[2]).toString(16).padStart(2, '0');
    const b = Number(m[3]).toString(16).padStart(2, '0');
    return `#${r}${g}${b}`.toLowerCase();
  }

  function hexLuminance(hex) {
    const c = hex.replace('#', '');
    const r = parseInt(c.slice(0, 2), 16) / 255;
    const g = parseInt(c.slice(2, 4), 16) / 255;
    const b = parseInt(c.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function hexSaturation(hex) {
    const c = hex.replace('#', '');
    const r = parseInt(c.slice(0, 2), 16) / 255;
    const g = parseInt(c.slice(2, 4), 16) / 255;
    const b = parseInt(c.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max === min) return 0;
    const l = (max + min) / 2;
    return (max - min) / (l > 0.5 ? (2 - max - min) : (max + min));
  }

  function cleanFont(fontFamily) {
    if (!fontFamily) return 'system-ui';
    return fontFamily.split(',')[0].replace(/['"]/g, '').trim();
  }

  function isVisible(el) {
    const rect = el.getBoundingClientRect();
    if (rect.width < 12 || rect.height < 12) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
      return false;
    }
    return true;
  }

  function ensureBaseStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${OVERLAY_ID}, #${HOVER_ID} {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 2147483646;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      }
      #${HOVER_ID} {
        z-index: 2147483647;
      }
      .__dmd-scan-beam {
        position: fixed;
        left: 0;
        right: 0;
        height: 3px;
        background: linear-gradient(90deg, transparent, #38bdf8 20%, #10ebaf 50%, #818cf8 80%, transparent);
        box-shadow: 0 0 28px 6px rgba(16, 235, 175, 0.48), 0 0 80px 16px rgba(56, 189, 248, 0.24);
        animation: __dmdScanSweep 1.15s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      @keyframes __dmdScanSweep {
        0% { top: 0vh; opacity: 0; }
        10% { opacity: 1; }
        88% { opacity: 1; }
        100% { top: 100vh; opacity: 0; }
      }
      .__dmd-box {
        position: fixed;
        border: 1.5px solid rgba(16, 235, 175, 0.85);
        background: rgba(16, 235, 175, 0.05);
        border-radius: 6px;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
        animation: __dmdPop 0.35s cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      .__dmd-box[data-kind="cta"] {
        border-color: rgba(129, 140, 248, 0.95);
        background: rgba(129, 140, 248, 0.10);
      }
      .__dmd-box[data-kind="nav"] {
        border-color: rgba(56, 189, 248, 0.85);
        background: rgba(56, 189, 248, 0.04);
      }
      .__dmd-box[data-kind="card"] {
        border-color: rgba(244, 114, 182, 0.8);
        background: rgba(244, 114, 182, 0.04);
      }
      .__dmd-box[data-kind="copy"] {
        border-color: rgba(250, 204, 21, 0.78);
        background: rgba(250, 204, 21, 0.04);
      }
      @keyframes __dmdPop {
        from { opacity: 0; transform: scale(0.985); }
        to { opacity: 1; transform: scale(1); }
      }
      .__dmd-tag {
        position: absolute;
        top: -22px;
        left: 0;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 8px;
        border-radius: 999px;
        background: rgba(10, 12, 18, 0.93);
        border: 1px solid rgba(255, 255, 255, 0.18);
        color: #f8fafc;
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 0.02em;
        white-space: nowrap;
        backdrop-filter: blur(8px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
      }
      .__dmd-dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.45);
        flex-shrink: 0;
      }
      .__dmd-hud-banner {
        position: fixed;
        bottom: 18px;
        left: 18px;
        padding: 8px 14px;
        border-radius: 999px;
        background: rgba(10, 12, 18, 0.93);
        border: 1px solid rgba(16, 235, 175, 0.45);
        color: #f8fafc;
        font-size: 11px;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 8px;
        backdrop-filter: blur(10px);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
      }
      .__dmd-pulse {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: #10ebaf;
        box-shadow: 0 0 10px #10ebaf;
      }
      /* Hover Inspector */
      .__dmd-hover-box {
        position: fixed;
        border: 2px solid #38bdf8;
        background: rgba(56, 189, 248, 0.10);
        border-radius: 6px;
        transition: all 0.06s ease-out;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35), 0 0 22px rgba(56, 189, 248, 0.25);
      }
      .__dmd-hover-card {
        position: fixed;
        min-width: 220px;
        max-width: 300px;
        background: rgba(9, 11, 17, 0.96);
        border: 1px solid rgba(56, 189, 248, 0.5);
        border-radius: 12px;
        padding: 10px 12px;
        color: #f8fafc;
        font-size: 11px;
        line-height: 1.45;
        backdrop-filter: blur(12px);
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55);
      }
      .__dmd-hover-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-weight: 700;
        color: #38bdf8;
        margin-bottom: 6px;
        padding-bottom: 5px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      }
      .__dmd-hover-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 3px;
        color: #cbd5e1;
      }
      .__dmd-hover-val {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        color: #f8fafc;
        font-weight: 600;
      }
      .__dmd-hover-tip {
        margin-top: 7px;
        padding-top: 5px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        font-size: 10px;
        color: #10ebaf;
      }
    `;
    document.head.appendChild(style);
  }

  function clearOverlay() {
    const existing = document.getElementById(OVERLAY_ID);
    if (existing) existing.remove();
  }

  function renderXrayOverlay(annotations, showBeam = true) {
    ensureBaseStyles();
    clearOverlay();

    const root = document.createElement('div');
    root.id = OVERLAY_ID;

    if (showBeam) {
      const beam = document.createElement('div');
      beam.className = '__dmd-scan-beam';
      root.appendChild(beam);
      setTimeout(() => beam.remove(), 1250);
    }

    annotations.forEach((item, idx) => {
      const box = document.createElement('div');
      box.className = '__dmd-box';
      box.dataset.kind = item.kind;
      box.style.left = `${item.rect.left}px`;
      box.style.top = `${item.rect.top}px`;
      box.style.width = `${item.rect.width}px`;
      box.style.height = `${item.rect.height}px`;
      box.style.animationDelay = `${Math.min(idx * 50, 500)}ms`;

      const tag = document.createElement('div');
      tag.className = '__dmd-tag';
      if (item.rect.top < 28) {
        tag.style.top = '4px';
        tag.style.left = '4px';
      }

      const dot = document.createElement('span');
      dot.className = '__dmd-dot';
      dot.style.background = item.swatch || '#10ebaf';

      const text = document.createElement('span');
      text.textContent = item.label;

      tag.appendChild(dot);
      tag.appendChild(text);
      box.appendChild(tag);
      root.appendChild(box);
    });

    const count = annotations.length;
    const unit = count === 1 ? 'ELEMENT' : 'ELEMENTS';
    const banner = document.createElement('div');
    banner.className = '__dmd-hud-banner';
    banner.innerHTML = `<span class="__dmd-pulse"></span><span>DESIGN.MD X-RAY · ${count} ${unit} LOCKED</span>`;
    root.appendChild(banner);

    document.documentElement.appendChild(root);
  }

  let lastAnnotations = [];

  function scanPage(withOverlay = true) {
    const bgCounts = new Map();
    const textCounts = new Map();
    const accentCounts = new Map();
    const radiusCounts = new Map();
    const fontCounts = new Map();
    const shadowSet = new Set();

    const bodyStyle = getComputedStyle(document.body);
    const htmlStyle = getComputedStyle(document.documentElement);
    const canvasColor = rgbToHex(bodyStyle.backgroundColor) || rgbToHex(htmlStyle.backgroundColor) || '#ffffff';
    const baseInk = rgbToHex(bodyStyle.color) || '#111111';
    const baseFont = cleanFont(bodyStyle.fontFamily);

    const elements = Array.from(document.querySelectorAll('header, nav, h1, h2, h3, h4, p, a, button, input, article, [class*="card"], [class*="btn"], [class*="cta"], [role="button"]')).slice(0, 750);

    const typography = {};
    const buttons = [];
    const annotations = [];
    const takenRects = [];

    function overlaps(r, pad = 6) {
      return takenRects.some(o => !(r.right + pad < o.left || r.left - pad > o.right || r.bottom + pad < o.top || r.top - pad > o.bottom));
    }

    function pushAnnotation(kind, rect, swatch, label) {
      annotations.push({
        kind,
        rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        swatch,
        label
      });
      takenRects.push(rect);
    }

    let hasNav = false;
    let copyCount = 0;
    let ctaCount = 0;

    for (const el of elements) {
      if (!isVisible(el)) continue;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      const tag = el.tagName.toLowerCase();

      const bg = rgbToHex(style.backgroundColor);
      const fg = rgbToHex(style.color);
      const font = cleanFont(style.fontFamily);
      const fontSize = parseFloat(style.fontSize) || 16;
      const radius = style.borderRadius;
      const shadow = style.boxShadow;

      if (bg) bgCounts.set(bg, (bgCounts.get(bg) || 0) + 1);
      if (fg) textCounts.set(fg, (textCounts.get(fg) || 0) + 1);
      if (font) fontCounts.set(font, (fontCounts.get(font) || 0) + 1);
      if (radius && radius !== '0px') radiusCounts.set(radius, (radiusCounts.get(radius) || 0) + 1);
      if (shadow && shadow !== 'none' && shadowSet.size < 4) shadowSet.add(shadow);

      if (bg && hexSaturation(bg) > 0.22) {
        accentCounts.set(bg, (accentCounts.get(bg) || 0) + 2);
      }
      if (fg && hexSaturation(fg) > 0.32) {
        accentCounts.set(fg, (accentCounts.get(fg) || 0) + 1);
      }

      // Capture typography scale
      if ((tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'p') && !typography[tag]) {
        const textLen = (el.innerText || '').trim().length;
        if (textLen >= 2) {
          typography[tag] = {
            fontFamily: style.fontFamily,
            cleanFont: font,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            letterSpacing: style.letterSpacing,
            textTransform: style.textTransform
          };
        }
      }

      // Detect CTA buttons & button-like links
      const hasBorder = style.borderWidth && parseFloat(style.borderWidth) >= 1 && style.borderStyle !== 'none';
      const isBtn =
        tag === 'button' ||
        el.getAttribute('role') === 'button' ||
        (tag === 'a' && (bg || hasBorder) && rect.height >= 28 && rect.height <= 74 && rect.width >= 60 && rect.width <= 380);

      if (isBtn && buttons.length < 5) {
        buttons.push({
          text: (el.innerText || 'Button').trim().slice(0, 26),
          background: bg || 'transparent',
          color: fg || baseInk,
          borderRadius: radius,
          padding: `${style.paddingTop} ${style.paddingRight}`,
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          border: hasBorder ? style.border : 'none'
        });
      }

      // Collect viewport-visible X-Ray HUD callouts
      const inView =
        rect.top >= 4 &&
        rect.bottom <= window.innerHeight + 60 &&
        rect.top < window.innerHeight - 30 &&
        rect.left >= 0 &&
        rect.right <= window.innerWidth + 10;

      if (!inView || annotations.length >= 12) continue;

      if (!hasNav && (tag === 'header' || tag === 'nav') && rect.height >= 40 && rect.height <= 120 && rect.width > window.innerWidth * 0.6) {
        hasNav = true;
        pushAnnotation('nav', rect, bg || canvasColor, `NAV · ${Math.round(rect.height)}px · ${bg || 'transparent'}`);
      } else if ((tag === 'h1' || tag === 'h2' || tag === 'h3') && rect.width > 60 && !overlaps(rect)) {
        pushAnnotation('type', rect, fg || baseInk, `${tag.toUpperCase()} · ${font} · ${Math.round(fontSize)}px`);
      } else if (isBtn && ctaCount < 4 && !overlaps(rect)) {
        ctaCount++;
        pushAnnotation('cta', rect, bg || fg || baseInk, `CTA · ${bg || 'outline'} · r:${radius.split(' ')[0]}`);
      } else if (tag === 'p' && copyCount < 2 && fontSize >= 15 && rect.width > 180 && rect.height < 180 && !overlaps(rect)) {
        copyCount++;
        pushAnnotation('copy', rect, fg || baseInk, `BODY · ${font} · ${Math.round(fontSize)}px`);
      } else if (tag === 'input' && rect.width > 120 && !overlaps(rect)) {
        pushAnnotation('card', rect, bg || '#ffffff', `INPUT · r:${radius.split(' ')[0]}`);
      }
    }

    const sortMap = (m, limit = 6) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([k]) => k);

    const surfaces = sortMap(bgCounts, 6).filter(c => c !== canvasColor);
    const inks = sortMap(textCounts, 5);
    const accents = sortMap(accentCounts, 4);
    const fonts = sortMap(fontCounts, 4);
    const radii = sortMap(radiusCounts, 5);

    const primaryCta = buttons.find(b => b.background && b.background !== 'transparent') || buttons[0] || null;
    const primaryAccent = accents[0] || (primaryCta && primaryCta.background && primaryCta.background !== 'transparent' ? primaryCta.background : null) || baseInk;
    const isDark = hexLuminance(canvasColor) < 0.35;

    const palette = [];
    const pushColor = (role, hex) => {
      if (!hex || palette.some(p => p.hex === hex)) return;
      palette.push({ role, hex });
    };
    pushColor('Canvas', canvasColor);
    pushColor('Surface', surfaces[0] || (isDark ? '#18181b' : '#f5f5f5'));
    pushColor('Primary Ink', baseInk);
    pushColor('Primary CTA / Accent', primaryAccent);
    if (inks[1]) pushColor('Secondary Ink', inks[1]);
    if (accents[1]) pushColor('Secondary Accent', accents[1]);
    surfaces.slice(1, 3).forEach((c, i) => pushColor(`Surface ${i + 2}`, c));

    const result = {
      url: location.href,
      hostname: location.hostname.replace(/^www\./, ''),
      title: document.title || location.hostname,
      isDark,
      palette,
      fonts: fonts.length ? fonts : [baseFont],
      typography,
      primaryCta,
      radii,
      shadows: [...shadowSet],
      annotationsCount: annotations.length
    };

    lastAnnotations = annotations;
    if (withOverlay) {
      renderXrayOverlay(annotations, true);
    }

    return result;
  }

  // --- HOVER INSPECTOR ---
  let hoverActive = false;
  let hoverRoot = null;
  let hoverBox = null;
  let hoverCard = null;
  let hoveredEl = null;

  function onHoverMove(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || el.closest(`#${OVERLAY_ID}`) || el.closest(`#${HOVER_ID}`) || el === document.documentElement) return;
    hoveredEl = el;
    const rect = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const bg = rgbToHex(s.backgroundColor) || 'transparent';
    const fg = rgbToHex(s.color) || '#000000';
    const font = cleanFont(s.fontFamily);
    const radius = s.borderRadius.split(' ')[0];

    hoverBox.style.left = `${rect.left}px`;
    hoverBox.style.top = `${rect.top}px`;
    hoverBox.style.width = `${rect.width}px`;
    hoverBox.style.height = `${rect.height}px`;

    const cardW = 260;
    const cardH = 148;
    const left = Math.min(Math.max(e.clientX + 16, 12), window.innerWidth - cardW - 12);
    const top = e.clientY + 16 + cardH > window.innerHeight ? Math.max(e.clientY - cardH - 12, 12) : e.clientY + 16;
    hoverCard.style.left = `${left}px`;
    hoverCard.style.top = `${top}px`;

    hoverCard.innerHTML = `
      <div class="__dmd-hover-head">
        <span>&lt;${el.tagName.toLowerCase()}&gt;</span>
        <span>${Math.round(rect.width)} × ${Math.round(rect.height)}</span>
      </div>
      <div class="__dmd-hover-row">
        <span>Font</span>
        <span class="__dmd-hover-val">${font} · ${Math.round(parseFloat(s.fontSize))}px · w${s.fontWeight}</span>
      </div>
      <div class="__dmd-hover-row">
        <span>Text</span>
        <span class="__dmd-hover-val"><span class="__dmd-dot" style="background:${fg}"></span>${fg}</span>
      </div>
      <div class="__dmd-hover-row">
        <span>Background</span>
        <span class="__dmd-hover-val"><span class="__dmd-dot" style="background:${bg === 'transparent' ? 'none' : bg}"></span>${bg}</span>
      </div>
      <div class="__dmd-hover-row">
        <span>Radius / Pad</span>
        <span class="__dmd-hover-val">${radius} · ${Math.round(parseFloat(s.paddingTop))}px ${Math.round(parseFloat(s.paddingRight))}px</span>
      </div>
      <div class="__dmd-hover-tip">Click element to copy CSS tokens</div>
    `;
  }

  function onHoverClick(e) {
    if (!hoverActive || !hoveredEl) return;
    e.preventDefault();
    e.stopPropagation();
    const s = getComputedStyle(hoveredEl);
    const bg = rgbToHex(s.backgroundColor) || 'transparent';
    const fg = rgbToHex(s.color) || '#000000';
    const snippet = `/* <${hoveredEl.tagName.toLowerCase()}> from ${location.hostname} */\nfont-family: ${s.fontFamily};\nfont-size: ${s.fontSize};\nfont-weight: ${s.fontWeight};\ncolor: ${fg};\nbackground-color: ${bg};\nborder-radius: ${s.borderRadius};\npadding: ${s.padding};`;
    navigator.clipboard.writeText(snippet).catch(() => {});
    const tip = hoverCard.querySelector('.__dmd-hover-tip');
    if (tip) tip.textContent = '✓ Copied CSS tokens to clipboard!';
  }

  function setHoverInspector(enabled) {
    hoverActive = enabled;
    if (enabled) {
      ensureBaseStyles();
      if (!hoverRoot) {
        hoverRoot = document.createElement('div');
        hoverRoot.id = HOVER_ID;
        hoverBox = document.createElement('div');
        hoverBox.className = '__dmd-hover-box';
        hoverCard = document.createElement('div');
        hoverCard.className = '__dmd-hover-card';
        hoverRoot.appendChild(hoverBox);
        hoverRoot.appendChild(hoverCard);
        document.documentElement.appendChild(hoverRoot);
      }
      window.addEventListener('mousemove', onHoverMove, true);
      window.addEventListener('click', onHoverClick, true);
    } else {
      window.removeEventListener('mousemove', onHoverMove, true);
      window.removeEventListener('click', onHoverClick, true);
      if (hoverRoot) {
        hoverRoot.remove();
        hoverRoot = null;
        hoverBox = null;
        hoverCard = null;
      }
    }
  }

  // --- LIVE THEME PREVIEW ---
  function applyThemePreview(brand) {
    let style = document.getElementById(THEME_STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = THEME_STYLE_ID;
      document.head.appendChild(style);
    }
    const { canvas, surface, primary, ink, onPrimary } = brand.tokens;
    style.textContent = `
      html, body {
        background-color: ${canvas} !important;
        color: ${ink} !important;
        transition: background-color 0.45s ease, color 0.45s ease !important;
      }
      section, main, article, header, footer, nav {
        background-color: ${canvas} !important;
        color: ${ink} !important;
      }
      button, [role="button"], a[class*="btn"], a[class*="cta"] {
        background-color: ${primary} !important;
        color: ${onPrimary} !important;
        border-color: ${primary} !important;
      }
      [class*="card"], aside {
        background-color: ${surface} !important;
        color: ${ink} !important;
      }
    `;
  }

  function resetThemePreview() {
    const style = document.getElementById(THEME_STYLE_ID);
    if (style) style.remove();
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === 'SCAN_PAGE') {
      const data = scanPage(msg.withOverlay !== false);
      sendResponse({ ok: true, data });
      return true;
    }
    if (msg.type === 'TOGGLE_OVERLAY') {
      if (msg.enabled) {
        if (lastAnnotations.length) renderXrayOverlay(lastAnnotations, false);
        else scanPage(true);
      } else {
        clearOverlay();
      }
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'TOGGLE_HOVER') {
      setHoverInspector(!!msg.enabled);
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'APPLY_THEME_PREVIEW') {
      applyThemePreview(msg.brand);
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'RESET_THEME_PREVIEW') {
      resetThemePreview();
      sendResponse({ ok: true });
      return true;
    }
    if (msg.type === 'CLEAR_ALL') {
      clearOverlay();
      setHoverInspector(false);
      resetThemePreview();
      sendResponse({ ok: true });
      return true;
    }
  });
})();
