// Exam Form Kit: every file an exam or job form asks for (photo, signature, thumb impression, declaration,
// photo with signature below, documents), made to the form's exact pixels, file size and format in one place.
// Pick the exam, or paste the rules from the notice; each file is fixed as soon as it is added.
// Everything runs on the device.
import { PDFDocument } from '@cantoo/pdf-lib';
import { h, toast, pickFiles, optionsForm } from '../lib/ui.js';
import { icon } from '../lib/icons.js';
import { stem, fmtSize, download, readBytes, openPdfjs, renderPage, zipOutputs, isPdf } from '../lib/core.js';
import { IMG_ACCEPT, readPicture, newCanvas, ctx2d, resizeCanvas, encode, fitToSize, extOf } from '../lib/imgio.js';
import { frame, cleanSignature, nameStrip, padJpeg } from './more.js';

const KB = 1024;
const DOC_ACCEPT = '.pdf,application/pdf,' + IMG_ACCEPT;

// ---------------- The files a form can ask for ----------------
// w × h in pixels, min / max in KB. Documents: fmt 'pdf' or 'jpg', max in KB.
const KINDS = {
  photo: { title: 'Photo', icon: 'camera', file: 'photo', def: { w: 200, h: 230, min: 20, max: 50 }, help: 'A recent passport-style photo: face the camera, plain light background.' },
  signature: { title: 'Signature', icon: 'sign', file: 'signature', def: { w: 140, h: 60, min: 10, max: 20 }, help: 'Sign with a black or blue pen on plain white paper, then take a photo or scan it.' },
  thumb: { title: 'Left thumb impression', icon: 'idcard', file: 'left-thumb', def: { w: 240, h: 240, min: 20, max: 50 }, help: 'Press your left thumb on an ink pad, then on white paper.' },
  declaration: { title: 'Handwritten declaration', icon: 'pen', file: 'declaration', def: { w: 800, h: 400, min: 50, max: 100 }, help: 'Write the declaration text from the notice in your own handwriting on white paper.' },
  postcard: { title: 'Postcard-size photo', icon: 'image', file: 'postcard-photo', def: { w: 400, h: 600, min: 10, max: 200 }, help: 'A 4 × 6 inch photo, as NEET asks for.' },
  combo: { title: 'Photo with signature below', icon: 'resume', file: 'photo-with-signature', def: { w: 300, h: 400, min: 20, max: 50 }, help: 'Made from your photo and signature above: no extra upload needed.' },
  doc: { title: 'Documents', icon: 'page', file: 'document', def: { fmt: 'pdf', max: 500 }, help: 'Certificates, mark sheets, caste or ID proof: PDFs or photos of the pages.' }
};
const ORDER = ['photo', 'signature', 'thumb', 'declaration', 'postcard', 'combo', 'doc'];

// Typical rules from recent notices. They change between notices, so every value can be edited and the page says so.
const PRESETS = [
  { id: 'ibps', name: 'Bank exams: IBPS PO / Clerk / RRB, SBI, RBI', cards: {
    photo: { w: 200, h: 230, min: 20, max: 50 }, signature: { w: 140, h: 60, min: 10, max: 20 },
    thumb: { w: 240, h: 240, min: 20, max: 50 }, declaration: { w: 800, h: 400, min: 50, max: 100 } },
  note: 'Bank forms ask for four files: photo, signature (not in capital letters), left thumb impression and the handwritten declaration.' },
  { id: 'ssc', name: 'SSC: CGL, CHSL, MTS, GD, CPO, Stenographer', cards: { signature: { w: 300, h: 150, min: 10, max: 20 } },
    note: 'SSC now takes your photo live with your webcam or phone camera while you fill the form, so it cannot be uploaded. Use good light, a plain light background, and no cap or glasses. Only the signature is prepared here (JPG, 10–20 KB, about 4 × 2 cm).' },
  { id: 'rrb', name: 'Railways: RRB NTPC, Group D, ALP, JE', cards: { signature: { w: 280, h: 120, min: 30, max: 49 } },
    note: 'Railway forms take your photo live with the camera, so only the signature is prepared here (JPG, 30–49 KB, at least 140 × 60 px, black ink on white paper).' },
  { id: 'upsc', name: 'UPSC: Civil Services, NDA, CDS, CAPF (OTR)', cards: { photo: { w: 550, h: 550, min: 20, max: 300 }, signature: { w: 500, h: 350, min: 20, max: 100 } },
    note: 'UPSC asks for your signature three times, one below the other, on one sheet, in one picture. It may also take a live photo during the form.' },
  { id: 'nta', name: 'NTA: NEET UG, JEE Main, CUET', cards: {
    photo: { w: 350, h: 450, min: 10, max: 200 }, postcard: { w: 400, h: 600, min: 10, max: 200 },
    signature: { w: 350, h: 150, min: 4, max: 30 }, thumb: { w: 250, h: 350, min: 10, max: 200 } },
  note: 'Use a recent photo with a white background. NEET also asks for a postcard-size (4 × 6 inch) photo.' },
  { id: 'passport', name: 'Photo with signature below (any form)', cards: { photo: { w: 200, h: 230, min: 20, max: 50 }, signature: { w: 140, h: 60, min: 10, max: 20 }, combo: { w: 300, h: 400, min: 20, max: 50 } },
    note: 'Add your photo and signature: the kit also joins them into one picture with the signature below the photo.' },
  { id: 'custom', name: 'Other form: type or paste the rules', cards: { photo: {}, signature: {} },
    note: 'Paste the photo and signature rules from the notice below, or set the size on each card.' }
];

const kbText = (n) => n >= 1024 ? +(n / 1024).toFixed(2) + ' MB' : n + ' KB';
const ruleText = (kind, s) => kind === 'doc'
  ? [(s.fmt || 'pdf').toUpperCase(),
    s.dims === 'exact' ? `${s.w} × ${s.h} px` : s.dims === 'fit' ? `up to ${s.w} × ${s.h} px` : '',
    s.fmt === 'pdf' && s.page === 'a4' ? 'A4 pages' : '',
    (s.fmt !== 'pdf' && s.min ? kbText(s.min) + '–' : 'up to ') + kbText(s.max)].filter(Boolean).join(' · ')
  : `${s.w} × ${s.h} px · ${s.min ? s.min + '–' : 'up to '}${s.max} KB · ${(s.fmt || 'jpg').toUpperCase()}`;

// ---------------- Reading rules pasted from a notice ----------------
// "Photograph: 200 x 230 pixels, 20 KB to 50 KB, JPG. Signature 140x60 px, 10-20 kb…" → { photo: {…}, signature: {…} }
const KIND_WORDS = [['declaration', /declaration/i], ['thumb', /thumb/i], ['postcard', /post\s*card/i], ['signature', /signature|\bsign\b/i], ['photo', /photo|photograph|picture|image of the candidate/i], ['doc', /document|certificate|marksheet|mark sheet|proof|\bpdf\b/i]];
export function parseRules(text) {
  const out = {};
  let cur = null;
  // Split into short pieces; a piece without a file name belongs to the last one named.
  for (const part of String(text).replace(/\r/g, '').split(/\n|;|•|(?<=\.)\s+(?=[A-Z])/)) {
    const named = KIND_WORDS.find(([, re]) => re.test(part));
    if (named) cur = named[0];
    if (!cur) continue;
    const r = (out[cur] ||= {});
    const t = part.toLowerCase().replace(/×/g, 'x').replace(/kilo\s*bytes?/g, 'kb');
    const px = t.match(/(\d{2,4})\s*(?:px|pixels?)?\s*(?:\(?\s*(?:w|width)\s*\)?)?\s*[x*]\s*(\d{2,4})\s*(?:px|pixels?)/) || t.match(/(\d{2,4})\s*[x*]\s*(\d{2,4})/);
    const cm = t.match(/(\d+(?:\.\d+)?)\s*(cm|mm|inch(?:es)?|in)\s*[x*]\s*(\d+(?:\.\d+)?)\s*(cm|mm|inch(?:es)?|in)?/);
    if (cm && (!px || t.indexOf(cm[0]) < t.indexOf(px[0]))) {
      // Sizes in cm, mm or inches: at 150 dots per inch, a usual scan resolution for forms.
      const unit = cm[2].startsWith('in') ? 25.4 : cm[2] === 'cm' ? 10 : 1;
      r.w = Math.round(+cm[1] * unit / 25.4 * 150); r.h = Math.round(+cm[3] * unit / 25.4 * 150);
    } else if (px) { r.w = +px[1]; r.h = +px[2]; }
    const range = t.match(/(\d+(?:\.\d+)?)\s*(kb|mb)?\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(kb|mb)/);
    const maxOnly = t.match(/(?:max(?:imum)?|up\s*to|upto|less than|below|under|not (?:more|exceed\w*)(?: than)?|≤|<=?)[^\d\n]{0,24}?(\d+(?:\.\d+)?)\s*(kb|mb)/);
    const minOnly = t.match(/(?:min(?:imum)?|at least|more than|above|≥|>=?)[^\d\n]{0,24}?(\d+(?:\.\d+)?)\s*(kb|mb)/);
    const toKB = (n, u) => Math.round(+n * (u === 'mb' ? 1024 : 1));
    if (range) { r.min = toKB(range[1], range[2] || range[4]); r.max = toKB(range[3], range[4]); }
    else {
      if (maxOnly) r.max = toKB(maxOnly[1], maxOnly[2]);
      if (minOnly) r.min = toKB(minOnly[1], minOnly[2]);
    }
    const jpg = /\bjpe?g\b|\bjpg\b|\.jpe?g/.test(t), png = /\bpng\b/.test(t), pdf = /\bpdf\b/.test(t);
    if (cur !== 'doc') { if (jpg) r.fmt = 'jpg'; else if (png) r.fmt = 'png'; else if (pdf) r.fmt = 'pdf'; }
    if (cur === 'doc') {
      if (jpg && !pdf) r.fmt = 'jpg'; else if (png && !pdf) r.fmt = 'png'; else if (pdf) r.fmt = 'pdf';
      if (/\ba4\b/.test(t)) r.page = 'a4';
      if (r.w && r.h) { r.dims = /max(?:imum)?|up\s*to|upto|not (?:more|exceed)|within/.test(t.slice(0, Math.max(0, t.search(/\d{2,4}\s*(?:px|pixels?)?\s*[x*]/)))) ? 'fit' : 'exact'; if (!pdf && !png) r.fmt = 'jpg'; }
    }
  }
  for (const k of Object.keys(out)) if (!Object.keys(out[k]).length) delete out[k];
  return out;
}

// ---------------- What a file really is ----------------
// Renaming photo.png to photo.jpg does not change the file inside, and forms can reject it, so the kit looks at the bytes.
export async function sniff(file) {
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const asc = (i, n) => String.fromCharCode(...b.slice(i, i + n));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'JPG';
  if (b[0] === 0x89 && asc(1, 3) === 'PNG') return 'PNG';
  if (asc(0, 4) === '%PDF') return 'PDF';
  if (asc(0, 4) === 'RIFF' && asc(8, 4) === 'WEBP') return 'WEBP';
  if (asc(0, 3) === 'GIF') return 'GIF';
  if (asc(0, 2) === 'BM') return 'BMP';
  if (asc(0, 4) === 'II*\0' || asc(0, 4) === 'MM\0*') return 'TIFF';
  if (asc(4, 4) === 'ftyp') { const brand = asc(8, 4); return /avif|avis/.test(brand) ? 'AVIF' : /hei|hev|mif|msf/.test(brand) ? 'HEIC' : 'unknown'; }
  if (/^\s*<(\?xml|svg)/i.test(asc(0, 16))) return 'SVG';
  return 'unknown';
}
const sameFmt = (real, ext) => real === ({ jpeg: 'JPG', jpg: 'JPG', jfif: 'JPG', png: 'PNG', pdf: 'PDF', webp: 'WEBP', gif: 'GIF', bmp: 'BMP', tif: 'TIFF', tiff: 'TIFF', heic: 'HEIC', heif: 'HEIC', avif: 'AVIF', svg: 'SVG' })[ext];
/** "Your file: PNG, 3000 × 4000 px, 2.3 MB" plus a warning when the name says another format. */
async function fromNote(file, px, outFmt) {
  const real = await sniff(file), ext = extOf(file.name);
  const what = real === 'unknown' ? (ext ? ext.toUpperCase() : 'unknown format') : real;
  let t = `Your file: ${what}${px ? `, ${px.width} × ${px.height} px` : ''}, ${fmtSize(file.size)}`;
  t += what.toUpperCase() === outFmt.toUpperCase() ? ` → kept as ${outFmt.toUpperCase()}` : ` → changed to ${outFmt.toUpperCase()}`;
  if (real !== 'unknown' && ext && !sameFmt(real, ext)) t += `\n⚠ Its name ends in .${ext} but it is really a ${real} file. Forms can reject that; the file made here is a real ${outFmt.toUpperCase()}.`;
  return t;
}

// ---------------- Making each file ----------------
/** The dark part of a signature / thumb / declaration picture, with a little margin. */
function trimInk(c) {
  const W = c.width, H = c.height, d = ctx2d(c).getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const i = (y * W + x) * 4;
    if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 170) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0 || (x1 - x0) * (y1 - y0) < W * H * 0.002) return c;
  const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.08);
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W - 1, x1 + m); y1 = Math.min(H - 1, y1 + m);
  const out = newCanvas(x1 - x0 + 1, y1 - y0 + 1);
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** The photo framed on the face: the head fills about 60% of the height, centred, with room above. */
async function facePhoto(file, W, H, { white, onStatus }) {
  const { analysePortrait } = await import('./aitools.js');
  const st = await analysePortrait(file, { removeBg: white, onStatus });
  const c = newCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const img = white ? st.subject : st.src;
  const headPx = H * 0.6;
  let s = headPx / Math.max(1, st.chin - st.crown);
  if (!white) s = Math.max(s, W / img.width, H / img.height); // never leave empty edges around the real background
  let x = W / 2 - st.cx * s, y = (H - headPx) * 0.38 - st.crown * s;
  if (!white) { x = Math.min(0, Math.max(W - img.width * s, x)); y = Math.min(0, Math.max(H - img.height * s, y)); }
  else if (y + img.height * s < H) y = H - img.height * s; // the shoulders reach the bottom edge
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, x, y, img.width * s, img.height * s);
  return c;
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u) => { let c = 0xffffffff; for (const x of u) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** Makes a PNG bigger (for forms with a smallest size) with an extra chunk that viewers ignore. */
async function padPng(blob, target) {
  const b = new Uint8Array(await blob.arrayBuffer());
  const n = Math.max(16, target - b.length + 16);
  const chunk = new Uint8Array(n + 12), dv = new DataView(chunk.buffer);
  dv.setUint32(0, n); chunk.set([112, 97, 68, 100], 4); // "paDd": ancillary, private, safe to copy
  chunk.fill(32, 8, 8 + n);
  dv.setUint32(8 + n, crc32(chunk.subarray(4, 8 + n)));
  return new Blob([b.subarray(0, b.length - 12), chunk, b.subarray(b.length - 12)], { type: 'image/png' });
}
/** One picture as a one-page PDF (page = picture at 150 dpi). */
async function imagePdf(jpgBlob, w, h) {
  const doc = await PDFDocument.create();
  const img = await doc.embedJpg(new Uint8Array(await jpgBlob.arrayBuffer()));
  const PW = w * 72 / 150, PH = h * 72 / 150;
  doc.addPage([PW, PH]).drawImage(img, { x: 0, y: 0, width: PW, height: PH });
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
/** Encodes a picture as JPG, PNG or a one-page PDF within min–max KB (padding when the form wants a bigger file). */
async function encodeTo(canvas, fmt, minKB, maxKB, { allowShrink = false } = {}) {
  const max = maxKB * KB, min = (minKB || 0) * KB;
  if (fmt === 'png') {
    const r = await fitToSize(canvas, 'png', max, { allowShrink });
    let blob = r.blob;
    if (min && blob.size < min) blob = await padPng(blob, min + 256);
    return { blob, width: r.width, height: r.height };
  }
  const room = fmt === 'pdf' ? 1.5 * KB : 0; // a PDF around the picture adds about 1 KB
  const r = await fitToSize(canvas, 'jpg', max - room, { allowShrink });
  let blob = r.blob, c = canvas;
  if (r.width !== canvas.width) c = resizeCanvas(canvas, r.width, r.height);
  if (min && blob.size < min - room) {
    const best = await encode(c, 'jpg', { quality: 1 });
    if (best.size <= max - room) blob = best;
    if (blob.size < min - room) blob = await padJpeg(blob, min - room + 512);
  }
  if (fmt === 'pdf') blob = await imagePdf(blob, r.width, r.height);
  return { blob, width: r.width, height: r.height };
}
const EXT = { jpg: '.jpg', png: '.png', pdf: '.pdf' };

/** One page per picture, fitted on A4 (portrait or landscape like the picture). */
async function picturePage(doc, canvas, spec = {}) {
  const sized = spec.dims && spec.dims !== 'keep';
  const k = sized ? 1 : Math.min(1, 2000 / Math.max(canvas.width, canvas.height));
  const c = k < 1 ? resizeCanvas(canvas, canvas.width * k, canvas.height * k) : canvas;
  const jpg = await doc.embedJpg(new Uint8Array(await (await encode(c, 'jpg', { quality: 0.85 })).arrayBuffer()));
  if (sized && spec.page !== 'a4') {
    const PW = c.width * 72 / 150, PH = c.height * 72 / 150;
    doc.addPage([PW, PH]).drawImage(jpg, { x: 0, y: 0, width: PW, height: PH });
    return;
  }
  const land = c.width > c.height, PW = land ? 842 : 595, PH = land ? 595 : 842, m = 24;
  const s = Math.min((PW - 2 * m) / c.width, (PH - 2 * m) / c.height);
  const p = doc.addPage([PW, PH]);
  p.drawImage(jpg, { x: (PW - c.width * s) / 2, y: (PH - c.height * s) / 2, width: c.width * s, height: c.height * s });
}

async function pdfPages(file, dpi = 150) {
  const src = await openPdfjs(await readBytes(file));
  const out = [];
  for (let i = 1; i <= src.numPages; i++) out.push(await renderPage(await src.getPage(i), dpi / 72));
  src.destroy();
  return out;
}

// ---------------- The page ----------------
function mount(el) {
  const S = { preset: null, cards: new Map() };
  const grid = h('div', { class: 'ek-cards' });
  const noteBox = h('div', { class: 'notice info ek-note' });
  const summary = h('p', { class: 'status' });

  // Step 1: the form.
  const select = h('select', { class: 'inp', 'aria-label': 'Exam or form', onchange: () => usePreset(select.value) },
    PRESETS.map((p) => h('option', { value: p.id }, p.name)));
  const rulesBox = h('textarea', { class: 'inp', rows: 4, placeholder: 'Paste the photo, signature and document rules from the recruitment notice, e.g.\nPhotograph: 200 x 230 pixels, 20 KB to 50 KB, JPG\nSignature: 140 x 60 pixels, 10 KB to 20 KB\nCertificates: PDF, maximum 1 MB' });
  const rulesOut = h('p', { class: 'hint' });
  const applyRules = () => {
    const r = parseRules(rulesBox.value);
    const kinds = Object.keys(r);
    if (!kinds.length) { rulesOut.textContent = 'No sizes found. Check that the text has numbers like “200 x 230 pixels” or “20 KB to 50 KB”.'; return; }
    for (const k of kinds) {
      const card = S.cards.get(k) || addCard(k);
      card.setSpec({ ...card.spec, ...r[k] });
    }
    rulesOut.textContent = 'Using these rules: ' + kinds.map((k) => `${KINDS[k].title} ${ruleText(k, S.cards.get(k).spec)}`).join('; ') + '. Check them against the notice.';
  };

  function usePreset(id) {
    const p = PRESETS.find((x) => x.id === id) || PRESETS[0];
    S.preset = p;
    // Files already added are kept: only the rules change, and the files are made again.
    const keep = new Map(S.cards);
    for (const [k, c] of keep) if (!p.cards[k] && !c.files.length) { c.el.remove(); S.cards.delete(k); }
    for (const k of ORDER) if (p.cards[k]) {
      const card = S.cards.get(k) || addCard(k);
      card.setSpec({ ...KINDS[k].def, ...card.spec, ...p.cards[k] });
    }
    noteBox.replaceChildren(h('b', {}, 'Before you start: '), p.note, ' Rules change between notices: check each size against your notice and change it on the card if it differs.');
    sortCards();
  }
  const sortCards = () => { for (const k of ORDER) { const c = S.cards.get(k); if (c) grid.append(c.el); } refreshSummary(); };

  // Step 2: the cards.
  function addCard(kind) {
    const K = KINDS[kind];
    const card = { kind, spec: { ...K.def }, files: [], outs: [], canvas: null, busy: 0 };
    const rules = h('span', { class: 'ek-rules' });
    const status = h('div', { class: 'ek-status' });
    const preview = h('div', { class: 'ek-preview' });
    const actions = h('div', { class: 'ek-actions' });
    const isImg = kind !== 'doc' && kind !== 'combo';
    // Settings: size and options, made again as soon as something changes.
    const schema = kind === 'doc' ? [
      { key: 'fmt', label: 'Save as', type: 'seg', default: 'pdf', options: [['pdf', 'PDF'], ['jpg', 'JPG'], ['png', 'PNG']], hint: 'Any file works: photos, screenshots, PNG, HEIC from an iPhone, WEBP, scans or PDFs.' },
      { key: 'min', label: 'Smallest file size', type: 'number', default: 0, min: 0, showIf: (v) => v.fmt !== 'pdf', hint: 'Leave 0 if the form gives no smallest size.' },
      { key: 'max', label: 'Largest file size', type: 'number', default: 500, min: 1 },
      { key: 'unit', label: 'Unit', type: 'seg', default: 'kb', options: [['kb', 'KB'], ['mb', 'MB']] },
      { key: 'dims', label: 'Picture size (pixels)', type: 'seg', default: 'keep', options: [['keep', 'Keep'], ['exact', 'Exact'], ['fit', 'No bigger than']],
        hint: 'Exact: every page or picture becomes exactly this size (white edges, nothing cut off). No bigger than: made smaller only if needed.' },
      { key: 'dw', label: 'Width (pixels)', type: 'number', default: 1000, min: 20, showIf: (v) => v.dims !== 'keep' },
      { key: 'dh', label: 'Height (pixels)', type: 'number', default: 1400, min: 20, showIf: (v) => v.dims !== 'keep' },
      { key: 'page', label: 'PDF page size', type: 'seg', default: 'keep', options: [['keep', 'Keep'], ['a4', 'A4']], showIf: (v) => v.fmt === 'pdf' },
      { key: 'combine', label: 'Put all files into one PDF', type: 'checkbox', default: false, showIf: (v) => v.fmt === 'pdf' }
    ] : [
      { key: 'fmt', label: 'Save as', type: 'seg', default: 'jpg', options: [['jpg', 'JPG'], ['png', 'PNG'], ['pdf', 'PDF']], hint: 'Most forms want JPG (also written JPEG). Pick what your notice says.' },
      { key: 'w', label: 'Width (pixels)', type: 'number', default: card.spec.w, min: 20 },
      { key: 'h', label: 'Height (pixels)', type: 'number', default: card.spec.h, min: 20 },
      { key: 'min', label: 'Smallest file size (KB)', type: 'number', default: card.spec.min, min: 0 },
      { key: 'max', label: 'Largest file size (KB)', type: 'number', default: card.spec.max, min: 2 },
      ...(kind === 'photo' || kind === 'postcard' ? [
        { key: 'face', label: 'Centre my face (AI)', type: 'checkbox', default: true, hint: 'Finds your face and places it like a passport photo.' },
        { key: 'white', label: 'Make the background white (AI, 7 MB once)', type: 'checkbox', default: false },
        { key: 'addName', label: 'Print my name and date on the photo', type: 'checkbox', default: false, hint: 'Only if your form asks for it.' },
        { key: 'name', label: 'Name', default: '', showIf: (v) => v.addName },
        { key: 'date', label: 'Date', default: '', placeholder: 'e.g. 17-11-2026', showIf: (v) => v.addName }] : []),
      ...(kind === 'signature' || kind === 'declaration' || kind === 'thumb' ? [
        { key: 'clean', label: 'Clean up: white paper, dark ink', type: 'checkbox', default: kind !== 'thumb' },
        { key: 'trim', label: 'Trim to the ink', type: 'checkbox', default: kind !== 'declaration' }] : []),
      ...(kind === 'combo' ? [
        { key: 'strip', label: 'Signature part', type: 'seg', default: '25', options: [['20', '20%'], ['25', '25%'], ['30', '30%']] },
        { key: 'line', label: 'Line between photo and signature', type: 'checkbox', default: true },
        { key: 'border', label: 'Thin border', type: 'checkbox', default: false },
        { key: 'name', label: 'Name under the signature (optional)', default: '' },
        { key: 'date', label: 'Date (optional)', default: '', placeholder: 'e.g. 17-11-2026' }] : [])
    ];
    let form = optionsForm(schema, {});
    const settings = h('details', { class: 'ek-settings' }, h('summary', {}, 'Change size and options'), form.el);
    const remake = debounce(() => { readForm(); card.make(); }, 450);
    settings.addEventListener('input', remake);
    settings.addEventListener('change', remake);
    settings.addEventListener('click', (e) => { if (e.target.closest('.seg button, input[type=checkbox]')) remake(); });
    function readForm() {
      const v = form.values();
      card.opts = v;
      if (kind === 'doc') {
        const u = v.unit === 'mb' ? 1024 : 1;
        card.spec = { fmt: v.fmt, max: Math.max(1, Math.round(+v.max * u)), min: Math.max(0, Math.round((+v.min || 0) * u)), combine: v.combine,
          dims: v.dims, w: Math.max(20, Math.round(+v.dw) || 1000), h: Math.max(20, Math.round(+v.dh) || 1400), page: v.page };
      }
      else card.spec = { ...card.spec, fmt: v.fmt || 'jpg', w: Math.round(+v.w) || card.spec.w, h: Math.round(+v.h) || card.spec.h, min: Math.max(0, +v.min || 0), max: Math.max(1, +v.max || card.spec.max) };
      rules.textContent = ruleText(kind, card.spec);
    }
    card.setSpec = (spec) => {
      const v = form.values();
      const init = kind === 'doc'
        ? (() => {
          const mb = spec.max >= 1024 && spec.max % 1024 === 0 && !(spec.min % 1024);
          return { ...v, fmt: spec.fmt || v.fmt, max: mb ? spec.max / 1024 : spec.max, min: spec.min ? (mb ? spec.min / 1024 : spec.min) : (spec.min ?? v.min), unit: mb ? 'mb' : 'kb',
            dims: spec.dims || v.dims, dw: spec.w ?? v.dw, dh: spec.h ?? v.dh, page: spec.page || v.page };
        })()
        : { ...v, fmt: spec.fmt ?? v.fmt, w: spec.w ?? v.w, h: spec.h ?? v.h, min: spec.min ?? v.min, max: spec.max ?? v.max };
      form = optionsForm(schema, init);
      settings.replaceChildren(settings.firstChild, form.el);
      readForm();
      card.make();
    };

    const addFiles = async (capture) => {
      const files = await pickFiles(kind === 'doc' ? DOC_ACCEPT : IMG_ACCEPT, kind === 'doc', capture);
      if (!files.length) return;
      card.files = kind === 'doc' ? [...card.files, ...files] : files.slice(0, 1);
      card.make();
    };
    const checkFile = async () => {
      const [f] = await pickFiles(kind === 'doc' ? DOC_ACCEPT : IMG_ACCEPT, false);
      if (f) showCheck(card, f, () => { card.files = kind === 'doc' ? [...card.files, f] : [f]; card.make(); });
    };

    card.make = async () => {
      const run = ++card.busy;
      card.outs = []; card.canvas = null;
      actions.replaceChildren();
      if (kind === 'combo') {
        const ph = S.cards.get('photo')?.canvas, sg = S.cards.get('signature')?.canvas;
        if (!ph || !sg) { preview.replaceChildren(); status.className = 'ek-status'; status.textContent = 'Add your photo and signature above; this picture is then made from them.'; refreshSummary(); return; }
      } else if (!card.files.length) { preview.replaceChildren(); status.className = 'ek-status'; status.textContent = 'No file yet.'; fileButtons(); refreshSummary(); return; }
      status.className = 'ek-status busy'; status.textContent = 'Working…';
      try {
        const outs = kind === 'doc' ? await makeDocs(card, (m) => { if (run === card.busy) status.textContent = m; })
          : await makeImage(card, (m) => { if (run === card.busy) status.textContent = m; });
        if (run !== card.busy) return;
        card.outs = outs;
        showResult();
      } catch (e) {
        if (run !== card.busy) return;
        console.warn(e);
        status.className = 'ek-status bad'; status.textContent = '⚠ ' + (e.message || e);
        fileButtons();
      }
      refreshSummary();
      // The photo-with-signature picture follows the photo and signature.
      if ((kind === 'photo' || kind === 'signature') && S.cards.get('combo')) S.cards.get('combo').make();
    };

    function fileButtons() {
      if (kind === 'combo') return;
      actions.replaceChildren(...[
        h('button', { class: 'btn small primary', type: 'button', onclick: () => addFiles() }, h('span', { html: icon('upload') }), card.files.length ? (kind === 'doc' ? 'Add more' : 'Change file') : (kind === 'doc' ? 'Add files' : 'Add ' + K.title.toLowerCase())),
        kind !== 'doc' && h('button', { class: 'btn small', type: 'button', onclick: () => addFiles(kind === 'photo' || kind === 'postcard' ? 'user' : 'environment') }, h('span', { html: icon('camera') }), 'Camera'),
        h('button', { class: 'btn small ghost', type: 'button', title: 'See if a file you already made meets the rules', onclick: checkFile }, 'Check my file'),
        card.files.length && kind === 'doc' && h('button', { class: 'btn small ghost', type: 'button', onclick: () => { card.files = []; card.make(); } }, 'Clear')].filter(Boolean));
    }
    function showResult() {
      const ok = card.outs.every((o) => o.ok);
      status.className = 'ek-status ' + (ok ? 'good' : 'warn');
      status.textContent = card.outs.map((o) => (o.ok ? '✅ ' : '⚠ ') + o.info).join('\n');
      const first = card.outs.find((o) => /^image\//.test(o.blob.type));
      if (first) {
        const url = URL.createObjectURL(first.blob);
        preview.replaceChildren(h('img', { src: url, alt: K.title + ' preview', style: { aspectRatio: `${card.spec.w}/${card.spec.h}` } }));
      } else preview.replaceChildren(h('div', { class: 'ek-pdf', html: icon('page') }, card.outs.length + (card.outs.length === 1 ? ' PDF' : ' PDFs')));
      fileButtons();
      actions.prepend(h('button', { class: 'btn small', type: 'button', onclick: () => card.outs.forEach((o) => download(o.blob, o.name)) }, h('span', { html: icon('download') }), 'Download'));
    }

    card.el = h('section', { class: 'ek-card', 'data-kind': kind },
      h('div', { class: 'ek-head' }, h('span', { class: 'ticon', html: icon(K.icon) }),
        h('div', {}, h('h3', {}, K.title), rules),
        !['photo', 'signature'].includes(kind) && h('button', { class: 'iconbtn', type: 'button', title: 'Remove this file', 'aria-label': 'Remove ' + K.title, html: icon('x'), onclick: () => { card.busy++; card.el.remove(); S.cards.delete(kind); refreshSummary(); } })),
      h('p', { class: 'hint' }, K.help), preview, status, actions, settings);
    S.cards.set(kind, card);
    readForm();
    fileButtons();
    status.className = 'ek-status'; status.textContent = kind === 'combo' ? 'Add your photo and signature above; this picture is then made from them.' : 'No file yet.';
    grid.append(card.el);
    return card;
  }

  async function makeImage(card, say) {
    const s = card.spec, o = card.opts || {}, kind = card.kind;
    if (!(s.w > 0 && s.h > 0 && s.max > 0)) throw new Error('Set the width, height and largest file size.');
    if (s.min >= s.max) throw new Error('The smallest file size must be less than the largest.');
    let c;
    if (kind === 'combo') {
      const ph = S.cards.get('photo').canvas, sg = S.cards.get('signature').canvas;
      const sh = Math.round(s.h * (+o.strip || 25) / 100), photoH = s.h - sh;
      c = newCanvas(s.w, s.h);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, s.w, s.h);
      g.drawImage(frame(ph, s.w, photoH, 'crop', 0.3), 0, 0);
      const lines = [o.name, o.date].filter((t) => t && t.trim());
      const fs = Math.max(8, Math.round(sh * 0.2)), textH = lines.length ? Math.round(fs * 1.25 * lines.length) : 0;
      const pad = Math.max(2, Math.round(sh * 0.08));
      const sig = frame(sg, s.w - 2 * pad, Math.max(8, sh - textH - 2 * pad), 'pad', 0.5);
      g.drawImage(sig, pad, photoH + pad);
      if (lines.length) {
        g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${fs}px Arial, sans-serif`;
        lines.forEach((t, i) => g.fillText(t.trim(), s.w / 2, photoH + sh - textH + fs * 1.25 * (i + 0.5) - pad / 2, s.w - 4));
      }
      g.strokeStyle = '#000'; g.lineWidth = Math.max(1, Math.round(s.w / 250));
      if (o.line) { g.beginPath(); g.moveTo(0, photoH + 0.5); g.lineTo(s.w, photoH + 0.5); g.stroke(); }
      if (o.border) g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, s.w - g.lineWidth, s.h - g.lineWidth);
    } else {
      const file = card.files[0];
      say('Reading the picture…');
      let src = (await readPicture(file)).frames[0].canvas;
      card.fromNote = await fromNote(file, src, s.fmt || 'jpg');
      const k = Math.min(1, 2400 / Math.max(src.width, src.height));
      if (k < 1) src = resizeCanvas(src, src.width * k, src.height * k);
      let faceNote = '';
      if ((kind === 'photo' || kind === 'postcard') && ((o.face ?? true) || o.white)) {
        try { c = await facePhoto(file, s.w, s.h, { white: !!o.white, onStatus: say }); }
        catch (e) { faceNote = /no face/i.test(e.message || '') ? '\nNo face was found, so it was cropped from the middle. A clear photo facing the camera works best.' : '\nThe face step did not work here, so it was cropped from the middle.'; console.warn(e); }
      }
      if (!c) {
        if (kind === 'signature' || kind === 'declaration' || kind === 'thumb') {
          let t = o.clean ?? kind !== 'thumb' ? cleanSignature(resizeCanvas(src, src.width, src.height)) : src;
          if (o.trim ?? kind !== 'declaration') t = trimInk(t);
          c = frame(t, s.w, s.h, 'pad', 0.5);
        } else c = frame(src, s.w, s.h, 'crop', 0.3);
      }
      card.canvas = c; // before the name strip: the photo-with-signature picture uses the plain photo
      if ((kind === 'photo' || kind === 'postcard') && o.addName) c = nameStrip(c, o.name, o.date);
      card.faceNote = faceNote;
    }
    if (kind === 'combo') card.canvas = c;
    say('Fitting the file size…');
    const fmt = s.fmt || 'jpg';
    const { blob } = await encodeTo(c, fmt, s.min, s.max);
    const ok = blob.size <= s.max * KB && blob.size >= (s.min || 0) * KB;
    return [{ name: KINDS[kind].file + EXT[fmt], blob, ok,
      info: `${ok ? 'Ready' : 'Could not reach the size'}: ${s.w} × ${s.h} px · ${fmtSize(blob.size)} · ${fmt.toUpperCase()}${card.faceNote || ''}${kind !== 'combo' && card.fromNote ? '\n' + card.fromNote : ''}` }];
  }

  // A page or picture at the card's pixel size: exact (white edges) or made smaller to fit.
  function sizeDoc(c, s) {
    if (s.dims === 'exact') return c.width === s.w && c.height === s.h ? c : frame(c, s.w, s.h, 'pad', 0.5);
    if (s.dims === 'fit') { const k = Math.min(1, s.w / c.width, s.h / c.height); return k < 1 ? resizeCanvas(c, c.width * k, c.height * k) : c; }
    return c;
  }

  async function makeDocs(card, say) {
    const s = card.spec, max = s.max * KB, outs = [];
    if (s.fmt !== 'pdf' && s.min && s.min >= s.max) throw new Error('The smallest file size must be less than the largest.');
    const { compressToSize } = await import('./simple.js');
    if (s.fmt !== 'pdf') {
      for (const f of card.files) {
        say('Preparing ' + f.name + '…');
        const real = await sniff(f), pdfIn = real === 'PDF' || (real === 'unknown' && isPdf(f));
        const pages = pdfIn ? await pdfPages(f) : [(await readPicture(f)).frames[0].canvas];
        const was = real === 'unknown' ? extOf(f.name).toUpperCase() || '?' : real;
        for (let i = 0; i < pages.length; i++) {
          const c = sizeDoc(pages[i], s);
          // An exact size must stay exact, so only the quality goes down.
          const r = await encodeTo(c, s.fmt, s.min, s.max, { allowShrink: s.dims !== 'exact' });
          const blob = r.blob, ok = blob.size <= max && blob.size >= (s.min || 0) * KB;
          const name = stem(f.name) + (pages.length > 1 ? `-page-${i + 1}` : '') + EXT[s.fmt];
          outs.push({ name, blob, ok, info: `${name}: ${r.width} × ${r.height} px · ${fmtSize(blob.size)} · ${s.fmt.toUpperCase()}${was !== s.fmt.toUpperCase() ? ` (was ${was}${pages.length > 1 ? ' page ' + (i + 1) : ''})` : ''}${ok ? '' : blob.size > max ? ' (could not get under the limit)' : ''}` });
        }
      }
      return outs;
    }
    // PDF: pictures become pages; PDFs are kept (with selectable text where possible).
    const groups = s.combine ? [card.files] : card.files.map((f) => [f]);
    for (const group of groups) {
      say('Preparing ' + (group.length > 1 ? `${group.length} files` : group[0].name) + '…');
      const doc = await PDFDocument.create();
      for (const f of group) {
        if (isPdf(f) && s.dims !== 'keep') {
          // Pixel sizes only mean something for pictures: each page becomes a picture of that size.
          for (const c of await pdfPages(f)) await picturePage(doc, sizeDoc(c, s), s);
        } else if (isPdf(f)) {
          const src = await PDFDocument.load(await readBytes(f), { ignoreEncryption: true });
          if (s.page === 'a4') {
            // Each page scaled onto an A4 page (still sharp: the page is placed, not turned into a picture).
            for (const ep of await doc.embedPages(src.getPages())) {
              const land = ep.width > ep.height, PW = land ? 842 : 595, PH = land ? 595 : 842;
              const k = Math.min(PW / ep.width, PH / ep.height);
              doc.addPage([PW, PH]).drawPage(ep, { x: (PW - ep.width * k) / 2, y: (PH - ep.height * k) / 2, width: ep.width * k, height: ep.height * k });
            }
          } else (await doc.copyPages(src, src.getPageIndices())).forEach((p) => doc.addPage(p));
        } else await picturePage(doc, sizeDoc((await readPicture(f)).frames[0].canvas, s), s);
      }
      const bytes = await doc.save({ useObjectStreams: true });
      say('Fitting under ' + fmtSize(max) + '…');
      const r = await compressToSize(bytes, max, { allowRaster: true, meta: false }, { progress: (_, m) => m && say(m) });
      const name = (group.length > 1 ? 'documents' : stem(group[0].name)) + '.pdf';
      const kinds = [...new Set(await Promise.all(group.map(async (g) => { const r = await sniff(g); return r === 'unknown' ? extOf(g.name).toUpperCase() || '?' : r; })))];
      const ok = r.bytes.length <= max;
      outs.push({ name, blob: new Blob([r.bytes], { type: 'application/pdf' }), ok, info: `${name}: ${fmtSize(r.bytes.length)} · PDF${kinds.some((k) => k !== 'PDF') ? ` (made from ${kinds.join(' + ')})` : ''}${ok ? '' : ' (could not get under the limit)'}` });
    }
    return outs;
  }

  // "Check my file": does a file the student already made meet the card's rules?
  async function showCheck(card, f, fix) {
    const s = card.spec, rows = [];
    const row = (ok, text) => rows.push(h('li', { class: ok ? 'good' : 'bad' }, (ok ? '✅ ' : '❌ ') + text));
    const need = (s.fmt || 'jpg').toUpperCase();
    const fmtRows = (real) => {
      const ext = extOf(f.name);
      row(real === need, `Format: ${real === 'unknown' ? 'could not tell' : real} (needs ${need}${need === 'JPG' ? ', also called JPEG' : ''})`);
      if (real !== 'unknown' && ext && !sameFmt(real, ext)) row(false, `Name: ends in .${ext}, but the file is really ${real}. Renaming does not change a file's format.`);
    };
    try {
      if (card.kind === 'doc') {
        const real = await sniff(f), isP = real === 'PDF';
        fmtRows(real);
        const lo = s.fmt !== 'pdf' ? (s.min || 0) * KB : 0;
        row(f.size <= s.max * KB && f.size >= lo, `File size: ${fmtSize(f.size)} (needs ${lo ? fmtSize(lo) + '–' + fmtSize(s.max * KB) : 'up to ' + fmtSize(s.max * KB)})`);
        if (!isP && s.dims !== 'keep') {
          const c = (await readPicture(f)).frames[0].canvas;
          row(s.dims === 'exact' ? c.width === s.w && c.height === s.h : c.width <= s.w && c.height <= s.h,
            `Size: ${c.width} × ${c.height} px (needs ${s.dims === 'exact' ? '' : 'up to '}${s.w} × ${s.h})`);
        }
      } else {
        fmtRows(await sniff(f));
        const c = (await readPicture(f)).frames[0].canvas;
        row(c.width === s.w && c.height === s.h, `Size: ${c.width} × ${c.height} px (needs ${s.w} × ${s.h})`);
        row(f.size <= s.max * KB && f.size >= (s.min || 0) * KB, `File size: ${fmtSize(f.size)} (needs ${s.min ? s.min + '–' : 'up to '}${s.max} KB)`);
      }
    } catch (e) { row(false, 'The file could not be read: ' + (e.message || e)); }
    const allOk = rows.every((r) => r.classList.contains('good'));
    const { modal } = await import('../lib/ui.js');
    modal(`Check: ${f.name}`, h('div', {}, h('ul', { class: 'ek-check' }, rows),
      h('p', { class: 'hint' }, allOk ? 'This file meets the rules on the card. Still compare them with your notice.' : 'Press “Fix it” and the kit makes a file that meets the rules.')),
    allOk ? [{ label: 'Close', value: true, primary: true }] : [{ label: 'Close', value: false }, { label: 'Fix it', value: () => { fix(); return true; }, primary: true }]);
  }

  // Step 3: everything at once.
  function refreshSummary() {
    const cards = [...S.cards.values()];
    const ready = cards.filter((c) => c.outs.length && c.outs.every((o) => o.ok)).length;
    summary.textContent = `${ready} of ${cards.length} ready.`;
    zipBtn.disabled = !cards.some((c) => c.outs.length);
  }
  const zipBtn = h('button', { class: 'btn primary', type: 'button', disabled: true, onclick: async () => {
    const outs = [...S.cards.values()].flatMap((c) => c.outs);
    if (!outs.length) return;
    const z = await zipOutputs(outs, 'exam-form-files.zip');
    download(z.blob, z.name);
  } }, h('span', { html: icon('download') }), 'Download all (ZIP)');

  const printForm = optionsForm([
    { key: 'what', label: 'Print', type: 'seg', default: 'photo', options: [['photo', 'Photo'], ['combo', 'Photo with signature']] },
    { key: 'paper', label: 'Paper', type: 'seg', default: '4x6', options: [['4x6', '4 × 6 in photo paper'], ['a4', 'A4']] },
    { key: 'wmm', label: 'Photo width (mm)', type: 'number', default: 35, min: 15, max: 100, hint: 'Usually 35 mm (3.5 cm). The height follows the card’s shape.' }
  ], {});
  const printBtn = h('button', { class: 'btn', type: 'button', onclick: async () => {
    const v = printForm.values();
    const card = S.cards.get(v.what === 'combo' ? 'combo' : 'photo');
    if (!card?.canvas) return toast(v.what === 'combo' ? 'Add your photo and signature first (and the “Photo with signature below” card).' : 'Add your photo first.');
    const blob = await printSheet(card, v);
    download(blob, `${KINDS[card.kind].file}-print.pdf`);
  } }, h('span', { html: icon('download') }), 'Make print sheet (PDF)');

  const addMenu = h('div', { class: 'ek-add' }, h('span', { class: 'hint' }, 'Form asks for more?'),
    ...['thumb', 'declaration', 'postcard', 'combo', 'doc'].map((k) => h('button', { class: 'btn small ghost', type: 'button', onclick: () => {
      if (S.cards.has(k)) { S.cards.get(k).el.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      const c = addCard(k); sortCards(); c.make(); c.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } }, h('span', { html: icon('plus') }), KINDS[k].title)));

  el.replaceChildren(h('div', { class: 'ek' },
    h('section', { class: 'ek-step' }, h('h2', {}, h('span', { class: 'ek-num' }, '1'), 'Which form are you filling?'),
      select, noteBox,
      h('details', { class: 'ek-paste' }, h('summary', {}, 'Paste the rules from the notice instead'),
        rulesBox, h('div', { class: 'ai-row' }, h('button', { class: 'btn small primary', type: 'button', onclick: applyRules }, 'Use these rules')), rulesOut)),
    h('section', { class: 'ek-step' }, h('h2', {}, h('span', { class: 'ek-num' }, '2'), 'Add your files'),
      h('p', { class: 'hint' }, 'Each file is fixed as soon as you add it: cropped, resized, turned into JPG, PNG or PDF and fitted into the file size. Nothing is uploaded.'),
      h('div', { class: 'notice info ek-fmt' }, h('b', {}, 'Not sure about the file format? '),
        'Add any picture or document: phone photos, screenshots, PNG, HEIC from an iPhone, WEBP, scans or PDFs. The kit changes it to the format the form asks for (JPG is the same as JPEG) and tells you what your file was. ',
        'Renaming a file, like photo.png to photo.jpg, does not change its format, and forms can reject it. Use “Check my file” to see what a file really is.'),
      grid, addMenu),
    h('section', { class: 'ek-step' }, h('h2', {}, h('span', { class: 'ek-num' }, '3'), 'Download'),
      h('div', { class: 'ai-row' }, zipBtn, summary),
      h('details', { class: 'ek-print' }, h('summary', {}, 'Print passport-size photos (with or without signature)'), printForm.el, printBtn))));
  usePreset(PRESETS[0].id);
  // Opened from the "photo with signature below" page: start there.
  if (/photo-with-signature/.test(location.pathname)) { select.value = 'passport'; usePreset('passport'); }
}

/** Copies of the photo on 4 × 6 inch or A4 paper at real size, with thin cut lines. */
async function printSheet(card, v) {
  const MMPT = 72 / 25.4, [PW, PH] = v.paper === 'a4' ? [210, 297] : [101.6, 152.4];
  const wmm = Math.max(15, +v.wmm || 35), hmm = wmm * card.spec.h / card.spec.w, gap = 3, margin = 5;
  const cols = Math.max(1, Math.floor((PW - 2 * margin + gap) / (wmm + gap))), rows = Math.max(1, Math.floor((PH - 2 * margin + gap) / (hmm + gap)));
  const doc = await PDFDocument.create();
  const dpi = 300, c = resizeCanvas(card.canvas, Math.round(wmm / 25.4 * dpi), Math.round(hmm / 25.4 * dpi));
  const img = await doc.embedJpg(new Uint8Array(await (await encode(c, 'jpg', { quality: 0.95 })).arrayBuffer()));
  const p = doc.addPage([PW * MMPT, PH * MMPT]);
  const ox = (PW - (cols * wmm + (cols - 1) * gap)) / 2, oy = (PH - (rows * hmm + (rows - 1) * gap)) / 2;
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const x = (ox + q * (wmm + gap)) * MMPT, y = (PH - oy - (r + 1) * hmm - r * gap) * MMPT;
    p.drawImage(img, { x, y, width: wmm * MMPT, height: hmm * MMPT });
    p.drawRectangle({ x, y, width: wmm * MMPT, height: hmm * MMPT, borderWidth: 0.3, opacity: 0, borderOpacity: 0.4 });
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

export const tools = {
  'exam-form-kit': { standalone: true, mount: (el) => mount(el) }
};
