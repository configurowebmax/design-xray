import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DESIGN_DIR = path.join(ROOT, 'design-md');
const README_PATH = path.join(ROOT, 'README.md');
const DATA_DIR = path.join(__dirname, 'data');
const ICONS_DIR = path.join(__dirname, 'icons');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(ICONS_DIR, { recursive: true });

// 1. Parse README.md to get category, display name, and tagline per slug
function parseReadme() {
  const readme = fs.readFileSync(README_PATH, 'utf8');
  const lines = readme.split(/\r?\n/);
  const map = new Map();
  let currentCategory = 'Other';

  for (const line of lines) {
    const h3 = line.match(/^###\s+(.+?)\s*$/);
    if (h3) {
      currentCategory = h3[1].trim();
      continue;
    }
    const item = line.match(/^-\s+\[\*\*(.+?)\*\*\]\(https:\/\/getdesign\.md\/([^/]+)\/design-md\)\s*-\s*(.+)$/);
    if (item) {
      const [, name, slug, tagline] = item;
      map.set(slug.toLowerCase(), {
        name: name.trim(),
        category: currentCategory,
        tagline: tagline.trim()
      });
    }
  }
  return map;
}

// 2. Extract colors and primary font from YAML frontmatter or markdown body
function parseDesignMd(content, slug) {
  const colors = {};
  let font = 'system-ui, sans-serif';
  let displayFont = null;

  const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (fmMatch) {
    const fm = fmMatch[1];

    // Extract colors block
    const colorsBlock = fm.match(/^colors:\s*\r?\n((?:[ \t]+.+\r?\n?)*)/m);
    if (colorsBlock) {
      const colorLines = colorsBlock[1].split(/\r?\n/);
      for (const cl of colorLines) {
        const m = cl.match(/^\s+([a-zA-Z0-9_-]+):\s*["']?(#[0-9a-fA-F]{3,8})["']?/);
        if (m) {
          colors[m[1]] = m[2].toLowerCase();
        }
      }
    }

    // Extract fontFamily occurrences
    const fontMatches = [...fm.matchAll(/fontFamily:\s*["']?([^"'\r\n]+)["']?/g)];
    if (fontMatches.length > 0) {
      displayFont = fontMatches[0][1].split(',')[0].replace(/['"]/g, '').trim();
      font = fontMatches[fontMatches.length - 1][1].split(',')[0].replace(/['"]/g, '').trim();
    }
  }

  // Fallback hex extraction from markdown if frontmatter had few colors
  const allHex = [...new Set((content.match(/#[0-9a-fA-F]{6}\b/g) || []).map(h => h.toLowerCase()))];

  const canvas = colors.canvas || colors.background || colors['bg-primary'] || colors['surface-primary'] || colors['canvas-dark'] || allHex[0] || '#ffffff';
  const ink = colors.ink || colors.text || colors['text-primary'] || colors.body || colors['on-canvas'] || '#111111';
  const primary = colors.primary || colors.accent || colors.brand || colors['brand-primary'] || allHex.find(h => h !== canvas && h !== ink && h !== '#ffffff' && h !== '#000000') || '#6366f1';
  const surface = colors['canvas-soft'] || colors['soft-cloud'] || colors['surface'] || colors['surface-secondary'] || colors['canvas-parchment'] || colors['surface-tile-1'] || canvas;

  // Build up to 5 distinct swatches for the card UI
  const swatchCandidates = [
    canvas,
    surface,
    primary,
    ink,
    ...Object.values(colors),
    ...allHex
  ].filter(Boolean);

  const swatches = [];
  for (const hex of swatchCandidates) {
    if (!swatches.includes(hex)) swatches.push(hex);
    if (swatches.length >= 5) break;
  }

  // Determine dark vs light theme from canvas luminance
  const isDark = getLuminance(canvas) < 0.35;

  return {
    slug,
    swatches,
    tokens: {
      canvas,
      surface,
      primary,
      ink,
      onPrimary: colors['on-primary'] || (getLuminance(primary) < 0.45 ? '#ffffff' : '#111111'),
      isDark
    },
    font: displayFont || font || 'Inter'
  };
}

function getLuminance(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return 1;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// 3. Generate sleek minimal PNG icons (no external deps)
function createPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const rCorner = size * 0.24;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;

      // Rounded rect SDF
      const dx = Math.max(Math.abs(x + 0.5 - cx) - (size / 2 - rCorner), 0);
      const dy = Math.max(Math.abs(y + 0.5 - cy) - (size / 2 - rCorner), 0);
      const dist = Math.hypot(dx, dy) - rCorner;

      if (dist > 0.5) {
        raw[px] = 0; raw[px + 1] = 0; raw[px + 2] = 0; raw[px + 3] = 0;
        continue;
      }

      const t = (x + y) / (size * 2);
      // Deep obsidian to electric indigo-emerald glow
      let r = Math.round(14 + t * 24);
      let g = Math.round(16 + t * 20);
      let b = Math.round(28 + t * 44);

      // Draw glowing cyan/emerald crosshair + frame inside
      const nx = (x + 0.5) / size;
      const ny = (y + 0.5) / size;
      const inBox = nx > 0.24 && nx < 0.76 && ny > 0.24 && ny < 0.76;
      const onBorder = inBox && (nx < 0.31 || nx > 0.69 || ny < 0.31 || ny > 0.69);
      const onScan = Math.abs(ny - 0.5) < 0.045 && nx > 0.16 && nx < 0.84;
      const onDot = Math.hypot(nx - 0.5, ny - 0.5) < 0.10;

      if (onDot) {
        r = 16; g = 235; b = 175;
      } else if (onScan) {
        r = 56; g = 189; b = 248;
      } else if (onBorder) {
        r = 129; g = 140; b = 248;
      }

      const alpha = dist > -0.5 ? Math.round((0.5 - dist) * 255) : 255;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = Math.max(0, Math.min(255, alpha));
    }
  }

  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

// Run build
const readmeMap = parseReadme();
const dirs = fs.readdirSync(DESIGN_DIR, { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => d.name)
  .sort((a, b) => a.localeCompare(b));

const index = [];
const fullMap = {};

for (const slug of dirs) {
  const mdPath = path.join(DESIGN_DIR, slug, 'DESIGN.md');
  if (!fs.existsSync(mdPath)) continue;
  const content = fs.readFileSync(mdPath, 'utf8');
  const parsed = parseDesignMd(content, slug);
  const meta = readmeMap.get(slug.toLowerCase()) || {
    name: slug.charAt(0).toUpperCase() + slug.slice(1),
    category: 'Other',
    tagline: 'Extracted design system specification.'
  };

  index.push({
    slug,
    name: meta.name,
    category: meta.category,
    tagline: meta.tagline,
    font: parsed.font,
    swatches: parsed.swatches,
    tokens: parsed.tokens
  });
  fullMap[slug] = content;
}

fs.writeFileSync(path.join(DATA_DIR, 'brands-index.json'), JSON.stringify(index));
fs.writeFileSync(path.join(DATA_DIR, 'brands-full.json'), JSON.stringify(fullMap));

for (const size of [16, 48, 128]) {
  fs.writeFileSync(path.join(ICONS_DIR, `icon${size}.png`), createPng(size));
}

console.log(`Built ${index.length} brands into extension/data/ and generated PNG icons.`);
