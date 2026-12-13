import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { h, dropzone, fileList, optionsForm, progressBox, resultView, toast } from './lib/ui.js';
import { icon } from './lib/icons.js';
import { TOOLS, CATEGORIES, CAT_COLOR, toolById, loadTool } from './tools/registry.js';
import { adSlot } from './lib/ads.js';
import { toolUrl, SLUGS, EXTRA_SLUGS } from './seo/slugs.js';

registerSW({ immediate: true });

const app = document.getElementById('app');

// On a tool's own page (editsupreme.com/merge-pdf/ …) the app opens straight on that tool, and the page's text
// about the tool (made at build time for search engines) is shown under it.
const seoEl = document.getElementById('seo');
const seoTool = seoEl?.dataset.tool;
const seoTitle = document.title;
const startPath = location.pathname;
const startDesc = document.querySelector('meta[name="description"]')?.content || '';

// Every tool has its own address (/merge-pdf/ …), and moving between tools changes it without reloading the
// page. Older in-app links (/#/tool/merge) still work and are turned into the tool's own address.
const ID_BY_PATH = new Map([...Object.entries(SLUGS).map(([id, slug]) => [slug, id]), ...Object.entries(EXTRA_SLUGS)]);
const here = () => location.pathname + location.search + location.hash;
const slugOf = (path) => path.replace(/\/index\.html$/, '').replace(/^\/+|\/+$/g, '');
/** The tool the address points to, or null (home page, or About and similar pages). */
function toolFromUrl() {
  const m = location.hash.match(/^#\/tool\/([\w-]+)/);
  return m ? m[1] : ID_BY_PATH.get(slugOf(location.pathname)) || null;
}
/** The clean address of an in-app link ('#/', '#/tool/merge', '/merge-pdf/'), or null when the link leaves the app. */
function appUrl(href) {
  if (!href) return null;
  if (href === '#/') return '/';
  const m = href.match(/^#\/tool\/([\w-]+)/);
  if (m) return toolUrl(m[1]);
  if (href.startsWith('#')) return null;
  let u;
  try { u = new URL(href, location.href); } catch { return null; }
  if (u.origin !== location.origin || u.protocol !== location.protocol) return null;
  const hm = u.hash.match(/^#\/tool\/([\w-]+)/);
  if (hm) return toolUrl(hm[1]);
  if (u.hash && u.hash !== '#/') return null;
  const slug = slugOf(u.pathname);
  if (!slug) return '/' + u.search;
  return ID_BY_PATH.has(slug) ? '/' + slug + '/' + u.search : null;
}
{ const fixed = location.hash ? appUrl(location.hash) : null; if (fixed) history.replaceState(history.state, '', fixed); }

// The page's own text (made at build time for search engines) is shown under the app, with its title and
// description: the opened page's own, or fetched from the tool's page after moving to another tool.
const pageDocs = new Map();
function pageDoc(path) {
  if (!pageDocs.has(path)) pageDocs.set(path, fetch(path).then((r) => (r.ok ? r.text() : '')).then((t) => new DOMParser().parseFromString(t, 'text/html')).catch(() => null));
  return pageDocs.get(path);
}
function setHead(title, desc) {
  const url = location.origin + location.pathname;
  if (title) document.title = title;
  const set = (sel, attr, v) => { const el = document.querySelector(sel); if (el && v) el.setAttribute(attr, v); };
  set('meta[name="description"]', 'content', desc);
  set('link[rel="canonical"]', 'href', url);
  set('meta[property="og:title"]', 'content', title);
  set('meta[property="og:description"]', 'content', desc);
  set('meta[property="og:url"]', 'content', url);
}
async function showPageText() {
  const path = location.pathname;
  let sec = null, title = '', desc = '';
  if (path === startPath) { sec = seoEl; title = seoTitle; desc = startDesc; }
  else {
    const doc = await pageDoc(path);
    if (location.pathname !== path || !doc) return;
    const s2 = doc.getElementById('seo');
    sec = s2 ? document.importNode(s2, true) : null;
    title = doc.title; desc = doc.querySelector('meta[name="description"]')?.content || '';
  }
  setHead(title, desc);
  app.querySelectorAll('#seo').forEach((n) => { if (n !== sec) n.remove(); });
  if (!sec || sec.classList.contains('infopage')) return;
  // The app already has the page's main heading, so the page text's heading steps down to keep one H1.
  const h1 = sec.querySelector('h1');
  if (h1) { const h2 = document.createElement('h2'); h2.textContent = h1.textContent; h1.replaceWith(h2); }
  const foot = app.querySelector('footer.footer');
  if (foot) foot.before(sec); else app.append(sec);
  // One ad at the end of a tool's guide text (never on the home page, which has its own place).
  if (sec.dataset.tool !== 'home' && !sec.querySelector('.adslot')) { const ad = adSlot('article'); if (ad) (sec.querySelector('.wrap') || sec).append(ad); }
}
let handoff = null; // files passed from one tool's result to the next tool
let installPrompt = null;
let filter = 'all';
let query = '';

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; renderInstall(); });

// Desktop PWA: "Open with EditSupreme" from the OS file manager.
if ('launchQueue' in window) {
  window.launchQueue.setConsumer(async (params) => {
    if (!params.files?.length) return;
    const files = await Promise.all(params.files.map((fh) => fh.getFile()));
    handoff = files;
    go('#/tool/edit');
  });
}

// Six easy groups so people can find a tool: PDF, image, documents (Word, Excel, PowerPoint), editing & design,
// AI, and more (everyday, video & audio). Each tool is in exactly one group.
const PDF_CATS = ['organize', 'optimize', 'convert', 'edit', 'security', 'intel', 'workflows'];
const AI_POWERED = ['remove-background', 'upscale-image', 'blur-face', 'ocr', 'translate', 'summarize', 'font-finder', 'image-hd', 'screenshot-to-template', 'image-to-layers', 'image-to-editable', 'audio-to-text', 'ai-voiceover', 'ai-video-ad'];
// "Documents": everything for Word, Excel and PowerPoint files (edit, compress, convert) and documents you make.
const DOC_COLS = [
  ['Edit', ['wordcraft', 'gridcraft', 'deckcraft', 'pdfcraft']],
  ['Compress', ['compress-word', 'compress-excel', 'compress-powerpoint']],
  ['Convert', ['word-to-pdf', 'pdf-to-word', 'excel-to-pdf', 'pdf-to-excel', 'ppt-to-pdf', 'pdf-to-ppt', 'image-to-text']],
  ['Create', ['resume-builder', 'invoice-generator', 'id-card-print']]
];
// "More tools": everyday helpers and video & audio, which do not fit PDF, image, documents, design or AI.
const MORE_COLS = [
  ['Everyday', ['exam-form-kit', 'qr-code']],
  ['Video & audio', ['video-to-mp3', 'audio-to-text', 'ai-voiceover', 'ai-video-ad']]
];
const DOCS = DOC_COLS.flatMap(([, ids]) => ids);
const MORE = MORE_COLS.flatMap(([, ids]) => ids);
const notMore = (t) => !MORE.includes(t.id) && !DOCS.includes(t.id);
// The PDF menu's Convert column is split in two so no column gets too long.
const pdfCols = () => PDF_CATS.flatMap((c) => {
  const ts = TOOLS.filter((t) => t.cat === c && !t.server && notMore(t));
  if (c !== 'convert') return [[catName(c), ts]];
  const from = ts.filter((t) => /^PDF to /i.test(t.name));
  return [['Convert to PDF', ts.filter((t) => !from.includes(t))], ['Convert from PDF', from]];
}).filter(([, ts]) => ts.length);
const GROUPS = [
  { id: 'pdf', name: 'PDF tools', short: 'PDF', icon: 'page', color: 'var(--c-convert)', blurb: 'Merge, split, compress, convert, protect', has: (t) => PDF_CATS.includes(t.cat) && !t.server && notMore(t) },
  { id: 'image', name: 'Image tools', short: 'Image', icon: 'image', color: 'var(--c-image)', blurb: 'Compress, resize, remove background, passport & exam photos', has: (t) => t.cat === 'image' && notMore(t) },
  { id: 'documents', name: 'Documents', short: 'Documents', icon: 'word', color: 'var(--c-convert)', blurb: 'Edit and compress Word, Excel & PowerPoint, convert, resume, invoices', has: (t) => DOCS.includes(t.id), cols: DOC_COLS },
  { id: 'design', name: 'Edit & Design', short: 'Design', icon: 'pen', color: 'var(--c-design)', blurb: 'Design posts, fonts, photo, video and audio apps', has: (t) => (t.cat === 'design' || t.cat === 'photo') && notMore(t) },
  { id: 'ai', name: 'AI tools', short: 'AI', icon: 'ai', color: 'var(--c-ai)', blurb: 'Assistant, chat with PDF, writer, smart crop, passport photo', has: (t) => t.cat === 'ai' && notMore(t) },
  { id: 'more', name: 'More tools', short: 'More', icon: 'grid', color: 'var(--c-organize)', blurb: 'Exam Form Kit, QR codes, MP3, voice-over, video ads', has: (t) => MORE.includes(t.id), cols: MORE_COLS }
];
const groupTools = (g) => TOOLS.filter(g.has);
const catName = (id) => (CATEGORIES.find((c) => c[0] === id) || [id, id])[1];

/** The list of tools inside a menu: PDF tools are shown in columns by kind, the others as one list. */
function menuList(g, onPick) {
  const link = (t) => h('a', { href: toolUrl(t.id), onclick: onPick, style: { '--tc': CAT_COLOR[t.cat] } }, h('span', { class: 'mi', html: icon(t.icon) }), t.name, AI_POWERED.includes(t.id) && h('span', { class: 'aitag', title: 'Uses AI' }, 'AI'));
  const col = ([title, ts]) => (ts.length ? h('div', { class: 'megacol' }, h('div', { class: 'megah' }, title), ts.map(link)) : null);
  if (g.id === 'pdf') return h('div', { class: 'megacols' }, pdfCols().map(col));
  if (g.cols) return h('div', { class: 'megacols' }, g.cols.map(([title, ids]) => col([title, ids.map((id) => TOOLS.find((t) => t.id === id)).filter(Boolean)])));
  return h('div', { class: 'megalist' }, groupTools(g).map(link));
}

// ---------- light / dark ----------
const THEME_KEY = 'editsupreme.theme';
function savedTheme() { try { return localStorage.getItem(THEME_KEY); } catch { return null; } }
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0f1526' : '#14213d');
  const b = document.getElementById('themebtn');
  if (b) {
    b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
    b.title = t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    b.setAttribute('aria-label', b.title);
  }
}
// Follow the system setting until the visitor picks a mode themselves.
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => { if (!savedTheme()) applyTheme(e.matches ? 'dark' : 'light'); });

function themeButton() {
  const b = h('button', { class: 'iconbtn themebtn', id: 'themebtn', type: 'button', onclick: () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, t); } catch { /* private mode */ }
    applyTheme(t);
  } });
  queueMicrotask(() => applyTheme(document.documentElement.dataset.theme || 'light'));
  return b;
}

function openMenu() {
  const close = () => { bg.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e) => { if (e.key === 'Escape') close(); };
  const bg = h('div', { class: 'drawer-bg', onclick: (e) => { if (e.target === bg) close(); } },
    h('nav', { class: 'drawer', 'aria-label': 'Menu' },
      h('div', { class: 'drawer-head' },
        h('img', { src: '/logo.png', alt: 'EditSupreme', height: 40 }),
        h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Close menu', html: icon('x'), onclick: close })),
      h('a', { href: toolUrl('assistant'), class: 'navhot', onclick: close }, 'AI Assistant'),
      h('a', { href: toolUrl('resume-builder'), class: 'navresume', onclick: close }, h('span', { class: 'mi', html: icon('resume') }), 'Resume builder'),
      h('a', { href: toolUrl('exam-form-kit'), class: 'navexam', onclick: close }, h('span', { class: 'mi', html: icon('grad') }), 'Exam forms'),
      h('a', { href: toolUrl('invoice-generator'), class: 'navbill', onclick: close }, h('span', { class: 'mi', html: icon('invoice') }), 'Billing & invoices'),
      GROUPS.map((g) => h('details', { class: 'drawgroup' }, h('summary', {}, h('span', { class: 'mi', style: { '--tc': g.color }, html: icon(g.icon) }), g.name, h('span', { class: 'cnt' }, groupTools(g).length)), menuList(g, close))),
      h('a', { href: '/', onclick: close }, 'All tools'),
      h('a', { href: '/about/', onclick: close }, 'About us'),
      h('a', { href: '/about/#support', onclick: close }, 'Support us ☕')));
  document.addEventListener('keydown', esc);
  document.body.append(bg);
  bg.querySelector('a')?.focus();
}

function header() {
  const closeAll = () => nav.querySelectorAll('.navgroup.open').forEach((n) => n.classList.remove('open'));
  const nav = h('nav', { class: 'topnav' },
    GROUPS.map((g) => {
      const box = h('div', { class: 'navgroup' },
        h('button', { type: 'button', class: 'navbtn', 'aria-haspopup': 'true', 'aria-label': g.name, onclick: (e) => { const was = box.classList.contains('open'); closeAll(); box.classList.toggle('open', !was); e.stopPropagation(); } }, g.short || g.name, h('span', { class: 'car', html: icon('down') })),
        h('div', { class: 'mega' + (g.id === 'pdf' ? ' wide' : g.id === 'documents' ? ' docs' : g.id === 'more' ? ' two' : groupTools(g).length > 8 ? ' list2' : '') }, h('div', { class: 'megatitle' }, g.name, h('a', { href: '/', onclick: () => { filter = 'g:' + g.id; closeAll(); setTimeout(() => document.getElementById('tools')?.scrollIntoView({ behavior: 'smooth' }), 300); } }, 'See all ' + groupTools(g).length + ' →')), menuList(g, closeAll)));
      return box;
    }),
    h('a', { href: toolUrl('exam-form-kit'), class: 'navexam' }, 'Exam forms'),
    h('a', { href: toolUrl('resume-builder'), class: 'navresume' }, 'Resume builder'),
    h('a', { href: toolUrl('assistant'), class: 'navhot' }, 'AI Assistant'),
    h('a', { href: '/about/', class: 'navabout' }, 'About us'));
  document.addEventListener('click', (e) => { if (!nav.contains(e.target)) closeAll(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
  return h('header', { class: 'topbar' },
    h('button', { class: 'iconbtn menubtn', type: 'button', 'aria-label': 'Open menu', html: icon('menu'), onclick: openMenu }),
    h('a', { class: 'brand', href: '/', 'aria-label': 'EditSupreme home' }, h('img', { src: '/logo.png', alt: 'EditSupreme', width: 116, height: 44 })),
    h('div', { class: 'spacer' }), nav,
    h('button', { class: 'iconbtn searchbtn', type: 'button', title: 'Search tools (/)', 'aria-label': 'Search tools', html: icon('search'), onclick: openSearch }),
    h('span', { id: 'installslot' }), themeButton());
}

function renderInstall() {
  const slot = document.getElementById('installslot');
  if (!slot) return;
  slot.replaceChildren();
  if (installPrompt) {
    slot.append(h('button', { class: 'btn small primary installbtn', type: 'button', 'aria-label': 'Install app', title: 'Install app', onclick: async () => {
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null; renderInstall();
    } }, h('span', { html: icon('install') }), h('span', { class: 'lbl' }, 'Install app')));
  }
}

function toolCard(t) {
  return h('a', { class: 'card', href: toolUrl(t.id), style: { '--tc': CAT_COLOR[t.cat] } },
    t.server ? h('span', { class: 'tag' }, 'Server') : t.tag ? h('span', { class: 'tag plus' }, t.tag) : null,
    h('div', { class: 'ticon', html: icon(t.icon) }),
    h('h3', {}, t.name), h('p', {}, t.desc),
    h('span', { class: 'go', 'aria-hidden': 'true' }, 'Open →'));
}

// A tool matches a search when every word of it is in the tool's name, description or other names (keys),
// allowing for plurals and a few everyday words for the same thing.
const toolText = (t) => (t.name + ' ' + t.desc + ' ' + (t.keys || '')).toLowerCase();
const SAME = { jpeg: 'jpg', join: 'merge', combine: 'merge', shrink: 'compress', reduce: 'compress', smaller: 'compress', cv: 'resume', biodata: 'resume', picture: 'image', pic: 'image', pics: 'image', docx: 'word', doc: 'word', xlsx: 'excel', xls: 'excel', pptx: 'powerpoint', ppt: 'powerpoint', bg: 'background', signature: 'sign', tts: 'voice', transcribe: 'speech', aadhar: 'aadhaar', enlarge: 'upscale', unblur: 'upscale', erase: 'remove' };
// One wrong, missing or extra letter is forgiven in words of 4+ letters (two in long words), so typos still find the tool.
function near(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...cur) > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}
const hasWord = (text, w) => text.includes(w) || (SAME[w] && text.includes(SAME[w])) || (w.length > 3 && w.endsWith('s') && text.includes(w.slice(0, -1)))
  || (w.length >= 4 && text.split(/[^a-z0-9]+/).some((t) => t.length >= 3 && near(w, t, w.length >= 8 ? 2 : 1)));
const phrase = (t, q) => +(t.name + ' ' + (t.keys || '')).toLowerCase().includes(q.trim());
const matches = (t, q) => { const text = toolText(t); return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hasWord(text, w)); };

/** Tools for a search, best first: name matches, then other names, then descriptions. */
function rankTools(q) {
  const ql = q.toLowerCase().trim().replace(/\s+/g, ' ');
  if (!ql) return [];
  const words = ql.split(' ');
  const qs = words.map((w) => SAME[w] || w).join(' '); // the same search in the words tools use (jpeg → jpg)
  return TOOLS.filter((t) => !t.server && matches(t, ql)).map((t) => {
    const n = t.name.toLowerCase();
    const score = (n === ql || n === qs ? 100 : 0) + (n.startsWith(ql) || n.startsWith(qs) ? 50 : 0) + (n.includes(ql) || n.includes(qs) ? 30 : 0) + (phrase(t, ql) || phrase(t, qs) ? 20 : 0) + words.filter((w) => hasWord(n, w)).length * 8 + (t.boost?.test(ql) ? 60 : 0);
    return [score, t];
  }).sort((a, b) => b[0] - a[0]).map(([, t]) => t);
}

/** A search box that lists matching tools while typing (arrow keys and Enter work too). */
let searchSeq = 0;
function searchBox({ placeholder, value = '', onInput, onPick } = {}) {
  const id = 'sug' + (++searchSeq);
  const input = h('input', { type: 'search', placeholder, value, autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-label': 'Search tools', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': id });
  const list = h('ul', { class: 'suggest', role: 'listbox', id, hidden: true });
  let items = [], active = -1;
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const pick = (t) => { close(); onPick?.(); navigate(toolUrl(t.id)); };
  const mark = (i) => {
    active = i;
    list.querySelectorAll('[role=option]').forEach((li, k) => li.setAttribute('aria-selected', String(k === i)));
    if (i >= 0) { input.setAttribute('aria-activedescendant', id + '-' + i); list.children[i]?.scrollIntoView({ block: 'nearest' }); }
  };
  const show = () => {
    const q = input.value.trim();
    items = rankTools(q).slice(0, 8);
    list.replaceChildren(...items.map((t, i) => h('li', { role: 'option', id: id + '-' + i, 'aria-selected': 'false' },
      h('a', { href: toolUrl(t.id), tabindex: '-1', style: { '--tc': CAT_COLOR[t.cat] }, onclick: (e) => { e.preventDefault(); pick(t); } },
        h('span', { class: 'mi', html: icon(t.icon) }), h('span', { class: 'st' }, h('b', {}, t.name), h('small', {}, t.desc))))));
    if (q && !items.length) list.append(h('li', { class: 'none' }, `No tool matches “${q}”. `, h('button', { type: 'button', class: 'linkbtn', onclick: () => { close(); onPick?.(); openAssistant(); } }, 'Ask the AI Assistant instead')));
    list.hidden = !q; input.setAttribute('aria-expanded', String(!!q)); active = -1;
  };
  input.addEventListener('input', () => { show(); onInput?.(input.value); });
  input.addEventListener('focus', () => { if (input.value.trim()) show(); });
  input.addEventListener('blur', () => setTimeout(close, 150));
  list.addEventListener('mousedown', (e) => e.preventDefault()); // keep the focus in the box while clicking a suggestion
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); if (list.hidden) show(); mark((active + 1) % items.length); }
    else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); mark((active - 1 + items.length) % items.length); }
    else if (e.key === 'Enter' && items.length) { e.preventDefault(); pick(items[Math.max(0, active)]); }
    else if (e.key === 'Escape' && !list.hidden) { e.stopPropagation(); close(); }
  });
  return { el: h('div', { class: 'search' }, h('span', { class: 'sicon', html: icon('search') }), input, list), input };
}

/** Search from any page (header button, "/" or Ctrl+K). */
function openSearch() {
  if (document.querySelector('.searchpop-bg')) return;
  const close = () => { bg.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e) => { if (e.key === 'Escape') close(); };
  const box = searchBox({ placeholder: 'What do you want to do? e.g. compress pdf, passport photo', onPick: close });
  const bg = h('div', { class: 'searchpop-bg', onclick: (e) => { if (e.target === bg) close(); } },
    h('div', { class: 'searchpop', role: 'dialog', 'aria-label': 'Search tools' }, box.el,
      h('p', { class: 'hint' }, 'Type a few words and pick a tool. Tip: press / on any page to search.')));
  document.addEventListener('keydown', esc);
  document.body.append(bg);
  box.input.focus();
}

// Tabs for a job rather than a kind of tool: the main tool first, then the others people need for that job.
const KITS = [
  { id: 'exam', name: 'Exam forms', tools: ['exam-form-kit', 'exam-photo', 'passport-photo', 'compress-image', 'resize-image', 'crop-image', 'convert-to-jpg', 'jpg-to-pdf', 'compress', 'scan', 'id-card-print', 'merge'] },
  { id: 'resume', name: 'Resume', tools: ['resume-builder', 'pdf-to-word', 'word-to-pdf', 'compress', 'edit', 'passport-photo', 'ai-writer', 'merge'] },
  { id: 'billing', name: 'Billing', tools: ['invoice-generator', 'sign', 'merge', 'compress', 'protect', 'jpg-to-pdf', 'scan', 'qr-code'] }
].map((k) => ({ ...k, tools: k.tools.filter((id) => TOOLS.some((t) => t.id === id)) }));

function home() {
  const grid = h('div', { class: 'grid' });
  const kitOf = () => (filter.startsWith('k:') ? KITS.find((k) => 'k:' + k.id === filter) : null);
  const inFilter = (t) => filter === 'all' || (filter.startsWith('k:') ? !!kitOf()?.tools.includes(t.id) : filter.startsWith('g:') ? GROUPS.find((g) => 'g:' + g.id === filter)?.has(t) : t.cat === filter);
  const draw = () => {
    const q = query.toLowerCase();
    drawChips();
    grid.replaceChildren(...TOOLS
      .filter((t) => !q || inFilter(t))
      .filter((t) => q || inFilter(t))
      .filter((t) => !q || matches(t, q))
      // Tools whose name or other names contain the whole search come first.
      .sort((a, b) => (q ? phrase(b, q) - phrase(a, q) : kitOf() ? kitOf().tools.indexOf(a.id) - kitOf().tools.indexOf(b.id) : 0))
      .map(toolCard));
    if (!grid.children.length) grid.append(h('p', { class: 'status' }, 'No tools match that search.'));
  };
  // Row 1: All + the four groups. Row 2 (PDF only): the kinds of PDF tool.
  const chips = h('div', { class: 'filters' });
  const sub = h('div', { class: 'filters sub' });
  const chip = (id, label, on) => h('button', { class: 'chip' + (on ? ' on' : ''), type: 'button', onclick: () => { filter = id; draw(); } }, label);
  function drawChips() {
    const inPdf = filter === 'g:pdf' || PDF_CATS.includes(filter);
    chips.replaceChildren(chip('all', 'All tools', filter === 'all'), ...GROUPS.map((g) => chip('g:' + g.id, g.name, filter === 'g:' + g.id || (g.id === 'pdf' && inPdf))),
      ...KITS.map((k) => chip('k:' + k.id, k.name, filter === 'k:' + k.id)));
    sub.replaceChildren(...(inPdf ? [chip('g:pdf', 'All PDF tools', filter === 'g:pdf'), ...PDF_CATS.map((c) => chip(c, catName(c), filter === c))] : []));
    sub.hidden = !inPdf;
  }
  const finder = h('div', { class: 'finder' }, GROUPS.map((g) => h('button', { type: 'button', class: 'findtile', style: { '--tc': g.color }, onclick: () => { filter = 'g:' + g.id; query = ''; const s = document.querySelector('.hero .search input'); if (s) s.value = ''; draw(); document.getElementById('tools')?.scrollIntoView({ behavior: 'smooth' }); } },
    h('span', { class: 'ticon', html: icon(g.icon) }), h('span', { class: 'ft' }, h('b', {}, g.name), h('span', {}, g.blurb)), h('span', { class: 'fc' }, groupTools(g).length + ' tools →'))),
    h('a', { class: 'findtile', href: toolUrl('resume-builder'), style: { '--tc': 'var(--c-design)' } },
      h('span', { class: 'ticon', html: icon('resume') }), h('span', { class: 'ft' }, h('b', {}, 'Resume builder'), h('span', {}, 'Write, check and tailor your resume to a job')), h('span', { class: 'fc' }, 'Open →')),
    h('a', { class: 'findtile', href: toolUrl('exam-form-kit'), style: { '--tc': 'var(--c-optimize)' } },
      h('span', { class: 'ticon', html: icon('grad') }), h('span', { class: 'ft' }, h('b', {}, 'Exam & job forms'), h('span', {}, 'Photo, signature, photo + signature and documents in the exact size')), h('span', { class: 'fc' }, 'Open →')),
    h('a', { class: 'findtile', href: toolUrl('invoice-generator'), style: { '--tc': 'var(--c-convert)' } },
      h('span', { class: 'ticon', html: icon('invoice') }), h('span', { class: 'ft' }, h('b', {}, 'Billing & invoices'), h('span', {}, 'GST invoices, quotations, receipts and bills as PDF, with UPI QR')), h('span', { class: 'fc' }, 'Open →')));
  draw();
  const isStandalone = matchMedia('(display-mode: standalone)').matches;
  return h('main', {},
    h('section', { class: 'herowrap' },
      h('div', { class: 'heroart', 'aria-hidden': 'true' }, FLOATERS.map(([ic, cat], i) => h('span', { class: 'floater f' + i, style: { '--tc': CAT_COLOR[cat] }, html: icon(ic) }))),
      h('div', { class: 'wrap hero' },
      h('span', { class: 'eyebrow' }, h('span', { class: 'dot' }), 'Free · No sign-up · No watermark · Files stay on your device'),
      h('h1', {}, 'PDF, Image, Resume & AI Tools, ', h('span', { class: 'grad' }, 'Free in Your Browser')),
      h('p', {}, `${TOOLS.filter((t) => !t.server).length} free tools in one place: edit, convert and sign PDFs; compress, resize and fix photos; remove backgrounds and make passport photos; build a resume that fits the job; design posts; and use AI to chat with PDFs, translate, turn speech into text and make voice-overs. Everything runs on your own device, so nothing is uploaded.`),
      h('div', { class: 'cta' },
        h('a', { class: 'btn primary big', href: '#tools', onclick: (e) => { e.preventDefault(); document.getElementById('tools')?.scrollIntoView({ behavior: 'smooth' }); } }, 'Browse all tools'),
        h('a', { class: 'btn big glass', href: toolUrl('resume-builder') }, h('span', { html: icon('resume') }), 'Build your resume')),
      useCases(),
      h('div', { class: 'popular' }, h('span', {}, 'Popular:'), ...[['edit', 'Edit PDF'], ['compress', 'Compress PDF'], ['pdf-to-word', 'PDF to Word'], ['remove-background', 'Remove background'], ['passport-photo', 'Passport photo'], ['resize-image', 'Resize image'], ['chat-pdf', 'Chat with PDF']]
        .map(([id, name]) => h('a', { href: toolUrl(id) }, name))),
      h('div', { class: 'badges' },
        h('span', { class: 'pill', html: icon('shield') + ' Private: files stay on your device' }),
        h('span', { class: 'pill', html: icon('offline') + ' Works offline' }),
        h('span', { class: 'pill', html: icon('devices') + ' Phone, tablet & desktop' })),
      searchBox({ placeholder: `Search ${TOOLS.filter((t) => !t.server).length} tools, e.g. compress pdf, passport photo, resume…`, value: query, onInput: (v) => { query = v; draw(); } }).el,
      h('div', { class: 'stats' },
        stat(String(TOOLS.filter((t) => !t.server).length), 'tools'),
        stat('0', 'files uploaded'),
        stat('100%', 'free'),
        stat('Offline', 'after first visit')))),
    h('section', { class: 'wrap findwrap' }, h('h2', {}, 'What do you want to work on?'), finder),
    h('section', { class: 'wrap', id: 'tools' }, chips, sub, grid),
    h('section', { class: 'wrap section' },
      h('h2', {}, 'Work your way'),
      h('div', { class: 'features' },
        feature('install', 'Install it like an app', isStandalone ? 'You are using the installed app.' : 'Use "Install app" (desktop Chrome/Edge), "Add to Home Screen" (iPhone/iPad Safari) or the browser menu on Android. Open PDFs straight from your file manager.'),
        feature('offline', 'Offline-ready', 'After the first visit everything keeps working without internet. OCR languages are downloaded once, then cached.'),
        feature('shield', 'Nothing is uploaded', 'Processing happens in your browser. No accounts, no file limits, no waiting in a queue.'),
        feature('workflow', 'Chain tools together', 'Send a result straight into another tool, or save a reusable workflow that runs several steps at once.'))),
    h('section', { class: 'wrap' },
      h('div', { class: 'ctaband' },
        h('div', {}, h('h2', {}, 'Your files never leave your device'), h('p', {}, 'No uploads, no accounts, no watermarks. Install EditSupreme and use it like any other app, even offline.')),
        h('a', { class: 'btn big light', href: toolUrl('edit') }, 'Start editing a PDF'))),
    (() => { const ad = adSlot('home'); return ad && h('section', { class: 'wrap' }, ad); })(),
    h('section', { class: 'wrap' },
      h('div', { class: 'supportband' },
        h('span', { class: 'sbcup', 'aria-hidden': 'true' }, '☕'),
        h('div', {}, h('b', {}, 'Free for everyone, kept free by people like you'),
          h('p', {}, 'No sign-up, no watermarks, no limits. If EditSupreme saved you time, a small UPI tip helps pay for hosting and new tools.')),
        h('a', { class: 'btn', href: '/about/#support' }, 'Buy us a coffee'))),
    footer());
}

// Tools students use for forms: they point to the Exam Form Kit.
const EXAM_RELATED = ['passport-photo', 'exam-photo', 'compress-image', 'compress', 'resize-image', 'convert-to-jpg', 'jpg-to-pdf', 'id-card-print', 'crop-image', 'scan'];

const FLOATERS = [['merge', 'organize'], ['sign', 'edit'], ['image', 'image'], ['compress', 'optimize'], ['lock', 'security'], ['word', 'convert']];
const stat = (n, label) => h('div', { class: 'stat' }, h('b', {}, n), h('span', {}, label));

function footer() {
  const col = (title, ids) => h('div', { class: 'fcol' }, h('h4', {}, title),
    ids.map((id) => toolById(id)).filter(Boolean).map((t) => h('a', { href: toolUrl(t.id) }, t.name)));
  return h('footer', { class: 'footer' },
    h('div', { class: 'wrap fgrid' },
      h('div', { class: 'fcol fbrand' }, h('img', { src: '/logo.png', alt: 'EditSupreme', height: 44 }),
        h('p', {}, 'Free PDF, image, resume, design and AI tools. Everything runs in your browser, so your files stay private.')),
      col('PDF tools', ['merge', 'split', 'compress', 'edit', 'sign', 'ocr']),
      col('Image tools', ['compress-image', 'resize-image', 'remove-background', 'crop-image', 'convert-to-jpg']),
      col('AI & create', ['resume-builder', 'assistant', 'chat-pdf', 'translate', 'passport-photo', 'design-studio'])),
    h('div', { class: 'fbottom' }, `© ${new Date().getFullYear()} EditSupreme · Runs on your device`,
      h('nav', { class: 'flegal', 'aria-label': 'About and legal' }, ...[['about', 'About'], ['contact', 'Contact'], ['privacy', 'Privacy Policy'], ['terms', 'Terms of Use']].map(([s, t]) => h('a', { href: `/${s}/` }, t)), h('a', { href: '/about/#support', class: 'fsupport' }, '☕ Buy us a coffee'))));
}

const FEATURE_COLORS = { install: 'var(--c-convert)', offline: 'var(--c-optimize)', shield: 'var(--accent)', workflow: 'var(--c-flow)' };
const feature = (ic, title, text) => h('div', { class: 'feature', style: { '--tc': FEATURE_COLORS[ic] || 'var(--accent)' } }, h('div', { class: 'ticon', html: icon(ic) }), h('h3', {}, title), h('p', {}, text));

async function toolPage(id) {
  const meta = toolById(id);
  if (!meta) return h('main', { class: 'wrap' }, h('h1', {}, 'Tool not found'), h('p', {}, 'This tool may have moved. ', h('a', { href: '/' }, 'See all tools')));
  document.title = id === seoTool ? seoTitle : `${meta.name} – EditSupreme`;
  const main = h('main', { class: 'wrap' });
  main.append(h('a', { class: 'back', href: '/', html: icon('left') + ' All tools' }),
    h('div', { class: 'toolhead', style: { '--tc': CAT_COLOR[meta.cat] } }, h('div', { class: 'ticon lg', html: icon(meta.icon) }),
      h('div', {}, h('h1', {}, meta.name), h('p', {}, meta.desc))));
  if (EXAM_RELATED.includes(id)) main.append(h('a', { class: 'examhint', href: toolUrl('exam-form-kit') }, h('span', { html: icon('grad') }), 'Filling an exam or job form? Make your photo, signature and documents all at once in the ', h('b', {}, 'Exam Form Kit'), ' →'));
  const body = h('div');
  main.append(body);
  body.append(h('p', { class: 'status' }, 'Loading tool…'));
  let impl;
  try { impl = await loadTool(meta); } catch (e) { body.replaceChildren(h('p', { class: 'error' }, 'Could not load this tool. ' + e.message)); return main; }

  const ctxBase = { meta, toast, openTool: (tid, files) => { keepPage(); handoff = files; go('#/tool/' + tid); } };
  // The page has work on it once the visitor has done something past the "choose a file" screen.
  let touched = false, downloaded = false;
  for (const ev of ['pointerdown', 'keydown', 'drop', 'input']) body.addEventListener(ev, () => { touched = true; }, true);
  body.addEventListener('click', (e) => { if (/download|share/i.test(e.target.closest('button')?.textContent || '')) downloaded = true; }, true);
  leaveGuard = () => {
    if (!touched || !document.body.contains(body)) return false;
    const first = body.firstElementChild;
    if (!first || first.classList.contains('drop')) return false;
    if (first.dataset?.autosave) return false; // saved as you type (resume builder)
    if (first.classList.contains('result')) return !downloaded;
    return true;
  };
  const NON_PDF_INPUT = ['wordcraft', 'gridcraft', 'deckcraft', 'compress-word', 'compress-excel', 'compress-powerpoint', 'creative-apps', 'vectorcraft', 'lightcraft', 'filmcraft', 'effectcraft', 'soundcraft', 'pdfcraft', 'photo-studio', 'font-finder', 'design-studio', 'image-hd', 'word-to-pdf', 'ppt-to-pdf', 'excel-to-pdf', 'html-to-pdf', 'jpg-to-pdf', 'scan', 'workflow', 'assistant', 'passport-photo', 'audio-to-text', 'qr-code', 'invoice-generator', 'resume-builder', 'video-to-mp3'];
  const imgTools = TOOLS.filter((t) => (t.cat === 'image' && t.id !== 'html-to-image' && t.id !== id) || t.id === 'jpg-to-pdf');
  const tools = TOOLS.filter((t) => !t.server && t.id !== id && !NON_PDF_INPUT.includes(t.id) && t.cat !== 'image');
  // The editing screen is kept (not thrown away) while the result shows, so "Back to editing" and the
  // browser's back button return to it exactly as it was.
  let editing = null;
  const pageUrl = here();
  const backToEditing = () => {
    if (!editing) return;
    body.replaceChildren(...editing.nodes);
    window.scrollTo(0, editing.y);
    editing = null;
  };
  window.addEventListener('popstate', (e) => {
    // Only for this page's own back step: going to another tool also fires popstate, with the new address.
    if (editing && document.body.contains(body) && here() === pageUrl && !e.state?.esResult) backToEditing();
  });
  const finish = (outputs, note) => {
    downloaded = false;
    const nodes = [...body.childNodes];
    editing = nodes.length && !(nodes[0].classList?.contains('drop')) ? { nodes, y: window.scrollY } : null;
    if (editing) history.pushState({ ...(history.state || {}), esResult: true }, '', location.href);
    // The file is ready first; one ad sits below the whole result, away from the Download buttons.
    body.replaceChildren(...[resultView(outputs, {
      onBack: editing ? () => { if (history.state?.esResult) history.back(); else backToEditing(); } : null,
      note, tools, imgTools,
      onRestart: () => start([]),
      onChain: (tid, files) => { keepPage(); handoff = files; go('#/tool/' + tid); }
    }), adSlot('result')].filter(Boolean));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  function start(files) {
    body.replaceChildren();
    if (impl.server) { body.append(impl.render()); return; }
    if (impl.standalone) { impl.mount(body, { ...ctxBase, finish, files }); return; }
    if (!files.length && !impl.optionalFiles) {
      body.append(dropzone({ accept: impl.accept, multiple: impl.multiple, label: impl.label || 'Select files', capture: impl.capture, stock: impl.stock, onFiles: (f) => start(f) }),
        h('p', { class: 'privacy' }, 'Files are processed on this device and never uploaded.'));
      return;
    }
    if (impl.mount) { impl.mount(body, files, { ...ctxBase, finish, restart: () => start([]) }); return; }
    processLayout(files);
  }

  function processLayout(files) {
    const left = h('div', { class: 'panel' });
    const side = h('div', { class: 'panel sidepanel' });
    const layout = h('div', { class: 'layout' }, left, side);
    body.replaceChildren(layout);
    let form;
    const drawSide = () => {
      side.replaceChildren(h('h3', {}, meta.name + ' options'));
      if (impl.notice) side.append(h('div', { class: 'notice info' }, impl.notice));
      const schema = typeof impl.options === 'function' ? impl.options(files) : impl.options || [];
      const prev = form ? form.values() : {};
      form = optionsForm(schema, prev);
      side.append(form.el);
      const prog = progressBox();
      prog.el.classList.add('hidden');
      const err = h('div', { class: 'error' });
      const run = h('button', { class: 'btn primary big', type: 'button', style: { width: '100%' }, onclick: async () => {
        err.textContent = '';
        const need = impl.minFiles || (impl.optionalFiles ? 0 : 1);
        if (files.length < need) { err.textContent = `Add at least ${need} file${need > 1 ? 's' : ''}.`; return; }
        run.disabled = true; prog.el.classList.remove('hidden'); prog.set(0.02, 'Working…');
        try {
          const res = await impl.process(files, form.values(), { ...ctxBase, progress: prog.set });
          const outputs = Array.isArray(res) ? res : res.outputs;
          run.disabled = false; prog.el.classList.add('hidden');
          finish(outputs, Array.isArray(res) ? null : res.note);
        } catch (e) {
          console.error(e);
          err.textContent = e.message || String(e);
          run.disabled = false; prog.el.classList.add('hidden');
        }
      } }, impl.runLabel || meta.name);
      side.append(run, prog.el, err);
    };
    if (files.length || !impl.optionalFiles) {
      left.append(fileList(files, { accept: impl.accept, multiple: impl.multiple, onChange: () => { if (!files.length && !impl.optionalFiles) start([]); else drawSide(); } }));
    } else {
      left.append(h('div', { class: 'notice info' }, impl.optionalHint || 'You can add files, or use the options on the right.'),
        h('button', { class: 'btn', type: 'button', onclick: async () => { const { pickFiles } = await import('./lib/ui.js'); const f = await pickFiles(impl.accept, impl.multiple); if (f.length) start(f); } }, 'Choose file'));
    }
    drawSide();
    if (impl.warm && files.length) try { impl.warm(files, form.values()); } catch { /* only a head start */ }
  }

  const initial = handoff || [];
  handoff = null;
  start(initial);
  return main;
}

// Floating "Ask AI" button on every page except the assistant itself.
function aiFab() {
  return h('button', { type: 'button', class: 'aifab', title: 'AI Assistant: tell it what to do with your files', 'aria-label': 'Open the AI Assistant', onclick: openAssistant },
    h('span', { html: icon('mic') }), h('span', { class: 'lbl' }, 'Ask AI'));
}

// The assistant as a panel at the side. The page underneath (and any work on it) stays exactly as it was.
let aiDock = null;
function openAssistant() {
  if (aiDock) { aiDock.el.classList.add('open'); aiDock.api?.focus(); return; }
  const meta = toolById('assistant');
  const body = h('div', { class: 'aidock-body' }, h('p', { class: 'status' }, 'Loading the assistant…'));
  const close = () => el.classList.remove('open');
  const el = h('aside', { class: 'aidock open', 'aria-label': 'AI Assistant' },
    h('div', { class: 'aidock-head' }, h('div', { class: 'aibadge', html: icon('ai') }),
      h('div', { class: 't' }, h('strong', {}, 'AI Assistant'), h('span', { class: 'hint' }, 'Your page stays open behind this panel')),
      h('button', { class: 'iconbtn', type: 'button', title: 'Close (Esc)', 'aria-label': 'Close the assistant', html: icon('x'), onclick: close })),
    body);
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.body.append(el);
  aiDock = { el, close };
  loadTool(meta).then((impl) => {
    aiDock.api = impl.mount(body, { meta, toast, docked: true, files: [], openTool: (tid, files) => { keepPage(); handoff = files; go('#/tool/' + tid); } });
    aiDock.api?.focus();
  }).catch((e) => body.replaceChildren(h('p', { class: 'error' }, 'Could not load the assistant. ' + e.message)));
}

// Pages left by sending a result to another tool are kept, so going back shows them again with all their work.
const pageCache = new Map();
let pageSeq = 0;
function keepPage() {
  const main = app.querySelector('main');
  if (!main || !toolFromUrl()) return;
  const id = 'p' + (++pageSeq);
  pageCache.set(id, { main, guard: leaveGuard, title: document.title });
  if (pageCache.size > 6) pageCache.delete(pageCache.keys().next().value);
  history.replaceState({ ...(history.state || {}), esPage: id }, '', location.href);
}

async function route() {
  const id = toolFromUrl();
  app.replaceChildren(header());
  renderInstall();
  const kept = id && pageCache.get(history.state?.esPage);
  if (kept) {
    app.append(kept.main);
    if (id !== 'assistant') app.append(aiFab());
    leaveGuard = kept.guard; document.title = kept.title;
    showPageText();
    return;
  }
  if (id) {
    const page = await toolPage(id);
    if (toolFromUrl() !== id) return; // moved on while the tool was loading
    app.append(page);
    if (id !== 'assistant') app.append(aiFab());
  } else if (seoTool?.startsWith('page:') && location.pathname === startPath) {
    // About, Contact, Privacy or Terms: the page's own text between the header and the footer.
    document.title = seoTitle;
    app.append(h('main', {}, seoEl), footer(), aiFab());
    // Google Pay's link is tez:// on Android but gpay:// on iPhone.
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) seoEl.querySelectorAll('a[data-app=gpay]').forEach((a) => { a.href = a.getAttribute('href').replace(/^tez:\/\//, 'gpay://'); });
    // A link to a part of the page (/about/#support) goes there.
    const target = /^#[\w-]+$/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null;
    if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'start' })); else window.scrollTo(0, 0);
    return;
  } else {
    document.title = 'EditSupreme – Free PDF, Image & AI Tools Online, No Upload';
    app.append(home(), aiFab());
  }
  showPageText();
  window.scrollTo(0, 0);
}

// ---------- Home: a slider of everyday jobs the tools do ----------
const USE_CASES = [
  ['exam-form-kit', 'grad', 'var(--c-optimize)', 'Filling an SSC, UPSC, NEET or bank form?', 'Photo, signature and documents in the exact size, in 2 minutes'],
  ['compress', 'compress', 'var(--c-convert)', 'Form says “PDF under 200 KB”?', 'Compress your PDF to the size you need, text stays sharp'],
  ['invoice-generator', 'invoice', 'var(--c-organize)', 'Running a shop or small business?', 'GST invoices, quotations and receipts as PDF, with UPI QR'],
  ['wordcraft', 'word', 'var(--c-convert)', 'No Word on this computer?', 'Open, edit and save DOCX files right in your browser'],
  ['compress-powerpoint', 'ppt', 'var(--c-organize)', 'Presentation too big to email?', 'Compress PowerPoint, Word and Excel files, slides unchanged'],
  ['resume-builder', 'resume', 'var(--c-design)', 'Applying for a job?', 'Build your resume and tailor it to the job description'],
  ['passport-photo', 'passport', 'var(--c-image)', 'Need a passport or visa photo?', 'AI sets the right size and makes the background white'],
  ['compress-image', 'image', 'var(--c-image)', 'Photo too big to upload?', 'Reduce it to 20 KB, 50 KB or any size, in JPG'],
  ['remove-background', 'cutout', 'var(--c-photo)', 'Selling online or making a thumbnail?', 'Remove the background from any photo in one click'],
  ['sign', 'sign', 'var(--c-security)', 'Need to sign a document?', 'Sign a PDF on your phone: no printing, no scanning'],
  ['pdf-to-word', 'word', 'var(--c-convert)', 'Need to change text in a PDF?', 'Turn it into an editable Word file, layout kept'],
  ['gridcraft', 'excel', 'var(--c-optimize)', 'Need to update an Excel sheet?', 'Edit XLSX and CSV files with formulas, no install'],
  ['chat-pdf', 'chat', 'var(--c-ai)', 'Long PDF and no time to read it?', 'Ask it questions and get answers with page numbers'],
  ['ai-voiceover', 'wave', 'var(--c-ai)', 'Making a video or presentation?', 'Turn your text into a natural voice-over, free'],
  ['design-studio', 'palette', 'var(--c-design)', 'Need a poster or social media post?', 'Design it in minutes from ready-made templates']
].filter(([id]) => TOOLS.some((t) => t.id === id));

function useCases() {
  const n = USE_CASES.length;
  let i = 0, timer = null, paused = false;
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const slides = USE_CASES.map(([id, ic, color, title, text], k) =>
    h('a', { class: 'examband ucslide', href: toolUrl(id), style: { '--uc': color }, role: 'group', 'aria-roledescription': 'slide', 'aria-label': `${k + 1} of ${n}`, tabindex: k ? -1 : 0, 'aria-hidden': k ? 'true' : 'false' },
      h('span', { class: 'mi', html: icon(ic) }), h('span', {}, h('b', {}, title), ' ' + text), h('span', { class: 'go' }, '→')));
  const track = h('div', { class: 'uctrack', 'aria-live': 'off' }, slides);
  const dots = USE_CASES.map(([, , , title], k) => h('button', { type: 'button', class: 'ucdot', 'aria-label': 'Show: ' + title, onclick: () => { show(k); restart(); } }));
  const show = (k) => {
    i = (k + n) % n;
    track.style.transform = `translateX(-${i * 100}%)`;
    slides.forEach((sl, j) => { sl.setAttribute('aria-hidden', j === i ? 'false' : 'true'); sl.tabIndex = j === i ? 0 : -1; });
    dots.forEach((d, j) => d.classList.toggle('on', j === i));
  };
  const tick = () => { if (!box.isConnected) return clearInterval(timer); if (!paused && !document.hidden) show(i + 1); };
  const restart = () => { clearInterval(timer); if (!still) timer = setInterval(tick, 4500); };
  const arrow = (dir, label, ic) => h('button', { type: 'button', class: 'ucarrow', 'aria-label': label, html: icon(ic), onclick: () => { show(i + dir); restart(); } });
  const box = h('section', { class: 'usecases', 'aria-roledescription': 'carousel', 'aria-label': 'What you can do with EditSupreme' },
    h('div', { class: 'ucview' }, track),
    h('div', { class: 'ucnav' }, arrow(-1, 'Previous', 'left'), h('div', { class: 'ucdots' }, dots), arrow(1, 'Next', 'right')));
  box.addEventListener('mouseenter', () => { paused = true; });
  box.addEventListener('mouseleave', () => { paused = false; });
  box.addEventListener('focusin', () => { paused = true; });
  box.addEventListener('focusout', () => { paused = false; });
  // Swipe on phones.
  let x0 = null;
  box.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; paused = true; }, { passive: true });
  box.addEventListener('touchend', (e) => { if (x0 != null) { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { show(i + (dx < 0 ? 1 : -1)); restart(); } } x0 = null; paused = false; });
  show(0); restart();
  return box;
}

// Leaving a page with work on it (link, back button, closing the tab) asks first.
const LEAVE = 'Leave this page? Work you have not downloaded or saved here will be lost.';
let leaveGuard = null, allowNav = false, lastUrl = here();
function afterNav() {
  allowNav = false; lastUrl = here(); leaveGuard = null;
  if (aiDock && toolFromUrl() === 'assistant') aiDock.close();
  route();
}
/** Opens a page of the app ('/', '/merge-pdf/', or an older '#/tool/merge'). force: don't ask about unsaved work. */
function navigate(href, force = false) {
  const url = appUrl(href) || href;
  if (url === lastUrl) { if (!toolFromUrl()) route(); return; }
  if (!force && leaveGuard?.() && !confirm(LEAVE)) return;
  history.pushState(null, '', url);
  afterNav();
}
function go(href) { navigate(href, true); }
window.addEventListener('beforeunload', (e) => { if (leaveGuard?.()) { e.preventDefault(); e.returnValue = ''; } });
// Back and forward, and tool code that still sets location.hash = '#/tool/…'.
function onUrlChange() {
  const fixed = location.hash ? appUrl(location.hash) : null;
  if (location.hash && !fixed) return; // a jump within the page
  const target = fixed || here();
  if (target === lastUrl) { if (fixed) history.replaceState(history.state, '', fixed); return; }
  if (!allowNav && leaveGuard?.() && !confirm(LEAVE)) { history.replaceState(history.state, '', lastUrl); return; }
  if (fixed) history.replaceState(history.state, '', fixed);
  afterNav();
}
window.addEventListener('popstate', onUrlChange);
window.addEventListener('hashchange', onUrlChange);
// Links to tools and the home page open inside the app (new-tab clicks and other sites' links work as usual).
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.('a[href]');
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  const url = appUrl(a.getAttribute('href'));
  if (!url) return;
  e.preventDefault();
  navigate(url);
});
// "/" or Ctrl+K searches the tools from any page.
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
  if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); openSearch(); }
});
route();
