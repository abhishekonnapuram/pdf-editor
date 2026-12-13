// Compress Word, Excel and PowerPoint files (DOCX, XLSX, PPTX) on the device.
// These files are zip packages: the text, formulas and slides are small XML files, and the size is almost
// always the pictures inside (word/media, xl/media, ppt/media). We shrink those pictures, drop the preview
// thumbnail and repack everything at the strongest zip compression. File names and formats inside stay the
// same, so every reference in the document still points to the right picture.
import JSZip from 'jszip';
import { stem } from '../lib/core.js';

const KINDS = {
  'compress-word': { exts: ['docx', 'docm', 'dotx'], name: 'Word', media: 'word/media/', old: 'doc', kept: 'Text, styles, tables and layout are unchanged.' },
  'compress-excel': { exts: ['xlsx', 'xlsm', 'xltx'], name: 'Excel', media: 'xl/media/', old: 'xls', kept: 'Data, formulas, sheets and formatting are unchanged.' },
  'compress-powerpoint': { exts: ['pptx', 'pptm', 'potx', 'ppsx'], name: 'PowerPoint', media: 'ppt/media/', old: 'ppt', kept: 'Slides, text, layout and animations are unchanged.' }
};
const MIME = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
};
// Longest side in pixels and JPEG quality for each level.
const LEVELS = { light: [2400, 0.85], recommended: [1600, 0.75], strong: [1100, 0.6] };

const ext = (n) => (n.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();
const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

/** Re-encode one picture smaller in the same format. Returns null when it would not get smaller. */
async function shrink(bytes, type, [maxSide, quality]) {
  let bmp;
  try { bmp = await createImageBitmap(new Blob([bytes], { type })); } catch { return null; }
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale)), hgt = Math.max(1, Math.round(bmp.height * scale));
  // A PNG at its full size only gets smaller with a resize; skip the work.
  if (type === 'image/png' && scale === 1) { bmp.close?.(); return null; }
  const c = new OffscreenCanvas(w, hgt);
  const g = c.getContext('2d');
  if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, hgt); }
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, w, hgt);
  bmp.close?.();
  const out = new Uint8Array(await (await c.convertToBlob({ type, quality })).arrayBuffer());
  return out.length < bytes.length * 0.97 ? out : null;
}

function makeTool(id) {
  const K = KINDS[id];
  return {
    accept: K.exts.map((e) => '.' + e).join(','), multiple: true, label: `Select ${K.name} files (.${K.exts[0]})`, runLabel: `Compress ${K.name} files`,
    options: [
      { key: 'level', label: 'Compression', type: 'seg', default: 'recommended', options: [['light', 'Light'], ['recommended', 'Recommended'], ['strong', 'Strong']],
        hint: 'Light keeps pictures sharp for printing. Recommended suits email and upload forms. Strong makes the smallest file; pictures look softer up close.' },
      { key: 'thumb', label: 'Remove the preview thumbnail', type: 'checkbox', default: true, hint: 'The small picture some file browsers show. The document itself is not changed.' }
    ],
    async process(files, o, ctx) {
      const outputs = [];
      const lines = [];
      let i = 0;
      for (const f of files) {
        const e = ext(f.name);
        if (e === K.old) throw new Error(`${f.name} is an old .${K.old} file. Open it in ${K.name} (or the ${id === 'compress-word' ? 'WordCraft' : id === 'compress-excel' ? 'GridCraft' : 'DeckCraft'} app on this site) and save it as .${K.exts[0]} first.`);
        if (!K.exts.includes(e)) throw new Error(`${f.name} is not a ${K.name} file (.${K.exts[0]}).`);
        const base = (i++ / files.length);
        ctx.progress(0.05 + base * 0.9, `Opening ${f.name}`);
        let zip;
        try { zip = await JSZip.loadAsync(await f.arrayBuffer()); } catch { throw new Error(`${f.name} could not be opened. It may be damaged or password-protected (protected files cannot be compressed).`); }
        if (!zip.file('[Content_Types].xml')) throw new Error(`${f.name} does not look like a ${K.name} file inside.`);

        // Pictures.
        const pics = Object.values(zip.files).filter((z) => !z.dir && z.name.startsWith(K.media) && /\.(jpe?g|png)$/i.test(z.name));
        let shrunk = 0;
        for (const [n, z] of pics.entries()) {
          ctx.progress(0.05 + (base + (n / Math.max(1, pics.length)) / files.length) * 0.9, `Shrinking pictures in ${f.name} (${n + 1}/${pics.length})`);
          const bytes = await z.async('uint8array');
          const out = await shrink(bytes, /\.png$/i.test(z.name) ? 'image/png' : 'image/jpeg', LEVELS[o.level] || LEVELS.recommended);
          if (out) { zip.file(z.name, out); shrunk++; }
        }

        // Preview thumbnail, and its link in _rels/.rels.
        if (o.thumb) {
          const rels = zip.file('_rels/.rels');
          const thumbs = Object.keys(zip.files).filter((n) => /^docProps\/thumbnail\.\w+$/i.test(n));
          if (rels && thumbs.length) {
            let x = await rels.async('string');
            for (const t of thumbs) x = x.replace(new RegExp(`<Relationship\\b[^>]*Target="/?${t.replace(/[.]/g, '\\.')}"[^>]*/>`, 'g'), '');
            zip.file('_rels/.rels', x);
            thumbs.forEach((t) => zip.remove(t));
          }
        }

        // Repack. [Content_Types].xml goes first, as Office writes it.
        const out = new JSZip();
        const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir).sort((a, b) => (b === '[Content_Types].xml') - (a === '[Content_Types].xml'));
        for (const n of names) out.file(n, await zip.file(n).async('uint8array'), { date: zip.files[n].date });
        const blob = await out.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 9 }, mimeType: MIME[K.exts[0]] });

        if (blob.size >= f.size) {
          outputs.push({ name: f.name, blob: f });
          lines.push(`${f.name}: already as small as it gets (${kb(f.size)}), so the original is kept.`);
        } else {
          outputs.push({ name: `${stem(f.name)}-compressed.${e}`, blob });
          const pct = Math.round((1 - blob.size / f.size) * 100);
          lines.push(`${f.name}: ${kb(f.size)} → ${kb(blob.size)} (${pct}% smaller${pics.length ? `, ${shrunk} of ${pics.length} picture${pics.length > 1 ? 's' : ''} made smaller` : ''}).`);
        }
      }
      ctx.progress(1, 'Done');
      return { outputs, note: lines.join(' ') + ' ' + K.kept };
    }
  };
}

export const tools = Object.fromEntries(Object.keys(KINDS).map((id) => [id, makeTool(id)]));
