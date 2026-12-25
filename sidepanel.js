let brandsIndex = [];
let brandsFull = null;
let selectedBrand = null;
let activeCategory = 'All';
let lastScanData = null;
let lastGeneratedMd = '';
let overlayOn = false;
let hoverOn = false;

const $ = (sel) => document.querySelector(sel);

function showToast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add('hidden'), 1800);
}

async function copyText(text, label = 'Copied to clipboard!') {
  await navigator.clipboard.writeText(text);
  showToast(label);
}

function downloadMarkdown(filename, content) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Downloaded ${filename}`);
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function sendToActiveTab(message) {
  const tab = await getActiveTab();
  if (!tab || !tab.id || !tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('edge://')) {
    throw new Error('Open a regular website (https://...) to scan.');
  }
  try {
    return await chrome.tabs.sendMessage(tab.id, message);
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    });
    return await chrome.tabs.sendMessage(tab.id, message);
  }
}

function buildDesignMdFromScan(data) {
  const mode = data.isDark ? 'Dark-first' : 'Light-first';
  const paletteYaml = data.palette
    .map(p => `  ${p.role.toLowerCase().replace(/[^a-z0-9]+/g, '-')}: "${p.hex}"`)
    .join('\n');

  const paletteTable = data.palette
    .map(p => `| ${p.role} | \`${p.hex}\` | Extracted live from ${data.hostname} |`)
    .join('\n');

  const typeRows = Object.entries(data.typography)
    .map(([tag, t]) => `| ${tag.toUpperCase()} | ${t.cleanFont} | ${t.fontSize} | ${t.fontWeight} | ${t.lineHeight} | ${t.textTransform} |`)
    .join('\n') || `| Body | ${data.fonts[0]} | 16px | 400 | 1.5 | none |`;

  const cta = data.primaryCta
    ? `- **Primary CTA**: Background \`${data.primaryCta.background}\`, Text \`${data.primaryCta.color}\`, Radius \`${data.primaryCta.borderRadius}\`, Padding \`${data.primaryCta.padding}\`, Weight \`${data.primaryCta.fontWeight}\``
    : '- **Primary CTA**: High-contrast pill or rounded rectangle matching primary accent.';

  const radiiList = data.radii.length ? data.radii.map(r => `\`${r}\``).join(', ') : '`8px`, `9999px`';
  const shadowsList = data.shadows.length ? data.shadows.map(s => `- \`${s}\``).join('\n') : '- Flat / hairline elevation (minimal drop shadows).';

  return `---
version: alpha
name: ${data.hostname}-live-design-md
source: ${data.url}
theme: ${mode}
colors:
${paletteYaml}
---

# Design System: ${data.title}

> Extracted live from \`${data.url}\` using **Design.md X-Ray**.

## 1. Visual Theme & Atmosphere
- **Mode**: ${mode} surface hierarchy.
- **Primary Fonts**: ${data.fonts.join(', ')}.
- **Design Voice**: Preserve the exact contrast ratio, typography scale, and whitespace rhythm captured from \`${data.hostname}\`.

## 2. Color Palette & Roles

| Role | Hex | Usage |
|------|-----|-------|
${paletteTable}

## 3. Typography Rules

| Element | Font Family | Size | Weight | Line Height | Transform |
|---------|-------------|------|--------|-------------|-----------|
${typeRows}

## 4. Component Stylings
${cta}
- **Common Border Radii**: ${radiiList}

## 5. Layout Principles
- Maintain clean visual hierarchy between hero display headlines and body copy.
- Use consistent 8px spacing multiples for section padding and card gaps.

## 6. Depth & Elevation
${shadowsList}

## 7. Do's and Don'ts
- **Do** use the extracted canvas, surface, and ink tokens consistently.
- **Do** preserve the primary CTA contrast and border radius.
- **Don't** introduce unrelated accent colors outside the extracted palette.

## 8. Responsive Behavior
- Collapse multi-column hero and feature grids cleanly below \`768px\`.
- Keep touch targets at least \`44px\` high on mobile.

## 9. Agent Prompt Guide
Use this prompt with your AI coding agent:
> "Build a page following \`DESIGN.md\` extracted from ${data.hostname}. Use \`${data.palette[0]?.hex || '#ffffff'}\` as canvas, \`${data.palette[2]?.hex || '#111111'}\` for primary ink, \`${data.palette[3]?.hex || '#111111'}\` for primary CTAs, and \`${data.fonts[0]}\` typography."
`;
}

function renderScanResults(data) {
  lastScanData = data;
  lastGeneratedMd = buildDesignMdFromScan(data);

  $('#xray-empty').classList.add('hidden');
  $('#xray-results').classList.remove('hidden');

  $('#res-host').textContent = data.hostname;
  $('#res-title').textContent = data.title;
  $('#res-mode').textContent = data.isDark ? 'DARK MODE' : 'LIGHT MODE';

  // Swatches
  const palEl = $('#res-palette');
  palEl.innerHTML = '';
  data.palette.forEach(item => {
    const div = document.createElement('div');
    div.className = 'swatch-item';
    div.innerHTML = `
      <span class="swatch-chip" style="background:${item.hex}"></span>
      <div>
        <div class="swatch-role">${item.role}</div>
        <div class="swatch-hex">${item.hex}</div>
      </div>
    `;
    div.addEventListener('click', () => copyText(item.hex, `Copied ${item.hex}`));
    palEl.appendChild(div);
  });

  // Fonts
  $('#res-font-count').textContent = `${data.fonts.length} detected`;
  $('#res-fonts').innerHTML = data.fonts.map(f => `<span class="chip">${f}</span>`).join('');

  // Type scale
  const tsEl = $('#res-type-scale');
  tsEl.innerHTML = '';
  Object.entries(data.typography).forEach(([tag, t]) => {
    const row = document.createElement('div');
    row.className = 'type-row';
    row.innerHTML = `
      <span class="type-tag">${tag.toUpperCase()}</span>
      <span class="type-spec">${t.cleanFont} · ${Math.round(parseFloat(t.fontSize))}px · w${t.fontWeight}</span>
    `;
    tsEl.appendChild(row);
  });

  // CTA preview
  const ctaEl = $('#res-cta-preview');
  if (data.primaryCta) {
    const c = data.primaryCta;
    ctaEl.innerHTML = `
      <span style="
        background:${c.background === 'transparent' ? '#111111' : c.background};
        color:${c.color};
        border-radius:${c.borderRadius};
        padding: 9px 18px;
        font-weight:${c.fontWeight};
        font-size: 12px;
        border: ${c.border};
      ">${c.text || 'Primary CTA'}</span>
    `;
  } else {
    ctaEl.innerHTML = `<span class="hint">No prominent CTA button detected above the fold</span>`;
  }

  // Radii
  $('#res-radii').innerHTML = data.radii.length
    ? data.radii.map(r => `<span class="chip">radius: ${r}</span>`).join('')
    : '<span class="chip">radius: 0px</span>';

  $('#res-md-preview').textContent = lastGeneratedMd;
}

// Tabs
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-selected', 'false');
    });
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    $(`#tab-${btn.dataset.tab}`).classList.add('active');
  });
});

// Scan button
$('#btn-scan').addEventListener('click', async () => {
  const btn = $('#btn-scan');
  btn.disabled = true;
  btn.innerHTML = `<span>Scanning...</span>`;
  try {
    const res = await sendToActiveTab({ type: 'SCAN_PAGE', withOverlay: true });
    if (res && res.ok) {
      overlayOn = true;
      const hudBtn = $('#btn-overlay-toggle');
      hudBtn.disabled = false;
      hudBtn.textContent = 'HUD: ON';
      hudBtn.classList.add('active-hud');
      renderScanResults(res.data);
      showToast(`Locked ${res.data.palette.length} colors & ${res.data.fonts.length} fonts`);
    }
  } catch (err) {
    showToast(err.message || 'Could not scan this tab');
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<span class="scan-icon">◎</span><span>Scan Active Page</span>`;
  }
});

// HUD Toggle
$('#btn-overlay-toggle').addEventListener('click', async () => {
  overlayOn = !overlayOn;
  try {
    await sendToActiveTab({ type: 'TOGGLE_OVERLAY', enabled: overlayOn });
    const hudBtn = $('#btn-overlay-toggle');
    hudBtn.textContent = overlayOn ? 'HUD: ON' : 'HUD: OFF';
    hudBtn.classList.toggle('active-hud', overlayOn);
  } catch (err) {
    showToast(err.message || 'Unable to toggle HUD');
  }
});

// Hover Inspector Toggle
$('#btn-hover-toggle').addEventListener('click', async () => {
  hoverOn = !hoverOn;
  try {
    await sendToActiveTab({ type: 'TOGGLE_HOVER', enabled: hoverOn });
    const btn = $('#btn-hover-toggle');
    btn.textContent = hoverOn ? '⌖ Hover Inspector: ON (click element to copy)' : '⌖ Hover Inspector: OFF';
    btn.classList.toggle('active-hover', hoverOn);
    showToast(hoverOn ? 'Hover Inspector ON — move mouse over page' : 'Hover Inspector OFF');
  } catch (err) {
    hoverOn = false;
    showToast(err.message || 'Open a regular website first');
  }
});

function buildCssVars(data) {
  const colorLines = data.palette
    .map(p => `  --color-${p.role.toLowerCase().replace(/[^a-z0-9]+/g, '-')}: ${p.hex};`)
    .join('\n');
  const fontDisplay = data.typography?.h1?.fontFamily || data.fonts[0] || 'system-ui, sans-serif';
  const fontBody = data.typography?.p?.fontFamily || data.fonts[data.fonts.length - 1] || 'system-ui, sans-serif';
  const radius = data.primaryCta?.borderRadius || data.radii[0] || '8px';
  return `/* Extracted from ${data.hostname} via Design.md X-Ray */\n:root {\n${colorLines}\n  --font-display: ${fontDisplay};\n  --font-body: ${fontBody};\n  --radius-cta: ${radius};\n}\n`;
}

$('#btn-copy-md').addEventListener('click', () => {
  if (lastGeneratedMd) copyText(lastGeneratedMd, 'DESIGN.md copied!');
});

$('#btn-download-md').addEventListener('click', () => {
  if (lastGeneratedMd) {
    const slug = (lastScanData?.hostname || 'site').replace(/[^a-z0-9.-]/gi, '-');
    downloadMarkdown(`DESIGN-${slug}.md`, lastGeneratedMd);
  }
});

$('#btn-copy-css').addEventListener('click', () => {
  if (lastScanData) copyText(buildCssVars(lastScanData), 'CSS Variables copied!');
});

// --- TAB 2: 134 BRANDS ---
async function loadBrands() {
  const res = await fetch(chrome.runtime.getURL('data/brands-index.json'));
  brandsIndex = await res.json();

  const categories = ['All', ...new Set(brandsIndex.map(b => b.category))];
  const catWrap = $('#category-pills');
  catWrap.innerHTML = '';
  categories.forEach(cat => {
    const pill = document.createElement('button');
    pill.className = 'cat-pill' + (cat === 'All' ? ' active' : '');
    pill.textContent = cat;
    pill.addEventListener('click', () => {
      activeCategory = cat;
      catWrap.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      renderBrandsList();
    });
    catWrap.appendChild(pill);
  });

  renderBrandsList();
}

async function getBrandFullMarkdown(slug) {
  if (!brandsFull) {
    const res = await fetch(chrome.runtime.getURL('data/brands-full.json'));
    brandsFull = await res.json();
  }
  return brandsFull[slug] || '';
}

function renderBrandsList() {
  const q = $('#brand-search').value.trim().toLowerCase();
  const filtered = brandsIndex.filter(b => {
    const matchCat = activeCategory === 'All' || b.category === activeCategory;
    const matchQ = !q || b.name.toLowerCase().includes(q) || b.slug.toLowerCase().includes(q) || b.tagline.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const grid = $('#brands-grid');
  grid.innerHTML = '';

  filtered.forEach(brand => {
    const card = document.createElement('div');
    card.className = 'brand-card' + (selectedBrand?.slug === brand.slug ? ' selected' : '');
    card.innerHTML = `
      <div class="brand-card-top">
        <div>
          <div class="brand-name">${brand.name}</div>
          <div class="brand-cat">${brand.category} · ${brand.font}</div>
        </div>
        <div class="brand-swatches">
          ${brand.swatches.slice(0, 4).map(h => `<span style="background:${h}" title="${h}"></span>`).join('')}
        </div>
      </div>
      <div class="brand-desc">${brand.tagline}</div>
    `;
    card.addEventListener('click', () => selectBrand(brand));
    grid.appendChild(card);
  });
}

function selectBrand(brand) {
  selectedBrand = brand;
  renderBrandsList();

  const stage = $('#morph-stage');
  stage.classList.remove('hidden');
  $('#morph-cat').textContent = `${brand.category} · ${brand.font}`;
  $('#morph-name').textContent = brand.name;
  $('#morph-tagline').textContent = brand.tagline;

  const { canvas, surface, primary, ink, onPrimary } = brand.tokens;
  const mc = $('#morph-card');
  mc.style.backgroundColor = canvas;
  mc.style.color = ink;
  mc.style.fontFamily = `"${brand.font}", Inter, system-ui, sans-serif`;

  const miniLogo = $('#morph-mini-logo');
  miniLogo.textContent = brand.name;
  miniLogo.style.backgroundColor = surface;
  miniLogo.style.color = ink;

  const ctaPrimary = $('#morph-cta-primary');
  ctaPrimary.style.backgroundColor = primary;
  ctaPrimary.style.color = onPrimary;

  const sw = $('#morph-swatches');
  sw.innerHTML = '';
  brand.swatches.forEach(hex => {
    const pill = document.createElement('div');
    pill.className = 'morph-swatch-pill';
    pill.style.background = hex;
    pill.title = `Copy ${hex}`;
    pill.addEventListener('click', () => copyText(hex, `Copied ${hex}`));
    sw.appendChild(pill);
  });

  stage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

$('#btn-close-morph').addEventListener('click', () => {
  selectedBrand = null;
  $('#morph-stage').classList.add('hidden');
  renderBrandsList();
});

$('#brand-search').addEventListener('input', renderBrandsList);

$('#btn-brand-copy').addEventListener('click', async () => {
  if (!selectedBrand) return;
  const md = await getBrandFullMarkdown(selectedBrand.slug);
  await copyText(md, `${selectedBrand.name} DESIGN.md copied!`);
});

$('#btn-brand-download').addEventListener('click', async () => {
  if (!selectedBrand) return;
  const md = await getBrandFullMarkdown(selectedBrand.slug);
  downloadMarkdown(`DESIGN-${selectedBrand.slug}.md`, md);
});

$('#btn-brand-skin').addEventListener('click', async () => {
  if (!selectedBrand) return;
  try {
    await sendToActiveTab({ type: 'APPLY_THEME_PREVIEW', brand: selectedBrand });
    showToast(`Applied ${selectedBrand.name} skin to page!`);
  } catch (err) {
    showToast(err.message || 'Open a website to skin');
  }
});

$('#btn-brand-reset').addEventListener('click', async () => {
  try {
    await sendToActiveTab({ type: 'RESET_THEME_PREVIEW' });
    showToast('Page restored');
  } catch (err) {
    showToast(err.message || 'Nothing to reset');
  }
});

loadBrands();
