// Ad spaces (Google AdSense). The publisher ID is set and the AdSense script is in index.html's <head> (Google
// needs it there to check the site). An ad space shows only once its slot number below is filled in.
// After AdSense approves editsupreme.com:
//   1. Paste your publisher ID below, e.g. 'ca-pub-1234567890123456' (it is public, not a password).
//   2. In AdSense → Ads → By ad unit, make three "Display ads" units (responsive) and paste each unit's
//      data-ad-slot number below. A place with no slot number stays without an ad.
//   3. Build and upload. ads.txt is made automatically from the publisher ID.
//
// Rules kept here on purpose (they keep users happy and the AdSense account safe):
//   - only after the user has their file (download screen), in reading text, or low on the home page;
//   - never while someone is working, never next to a Download button, no pop-ups or sticky ads;
//   - at most one ad per screen, always labelled "Advertisement", loaded only when scrolled into view.
export const ADS = {
  client: 'ca-pub-1683006434176628',
  slots: {
    result: '', // download screen, below the result and its buttons
    article: '', // end of a tool's guide text (how-to and questions)
    home: '' // home page, near the bottom
  }
};

const PREVIEW_KEY = 'editsupreme.adpreview'; // localStorage '1' shows grey boxes where ads will go (no Google script)
const preview = () => { try { return localStorage.getItem(PREVIEW_KEY) === '1'; } catch { return false; } };

let scriptLoad = null;
function loadScript() {
  // The script is normally already in the page's <head>; ads queued before it finishes still show.
  if (!scriptLoad && document.querySelector('script[src*="adsbygoogle.js"]')) scriptLoad = Promise.resolve();
  if (!scriptLoad) {
    scriptLoad = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADS.client)}`;
      s.onload = resolve;
      s.onerror = () => { scriptLoad = null; reject(new Error('ad script blocked')); };
      document.head.append(s);
    });
  }
  return scriptLoad;
}

/** An ad space for one place ('result', 'article' or 'home'), or null when ads are off for it. */
export function adSlot(where) {
  const slot = ADS.slots[where];
  const on = ADS.client && slot;
  if (!on && !preview()) return null;
  const box = document.createElement('aside');
  box.className = 'adslot';
  box.dataset.where = where;
  box.setAttribute('aria-label', 'Advertisement');
  const label = document.createElement('div');
  label.className = 'adlabel';
  label.textContent = 'Advertisement';
  box.append(label);
  if (!on) {
    const ph = document.createElement('div');
    ph.className = 'adpreview';
    ph.textContent = `Ad space: ${where} (preview, no ad loaded)`;
    box.append(ph);
    return box;
  }
  const ins = document.createElement('ins');
  ins.className = 'adsbygoogle';
  ins.style.display = 'block';
  ins.dataset.adClient = ADS.client;
  ins.dataset.adSlot = slot;
  ins.dataset.adFormat = 'auto';
  ins.dataset.fullWidthResponsive = 'true';
  box.append(ins);
  // Load only when the space is about to be seen, and never while offline.
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting) || !navigator.onLine) return;
    io.disconnect();
    loadScript()
      .then(() => { (window.adsbygoogle = window.adsbygoogle || []).push({}); })
      .catch(() => box.remove()); // an ad blocker: no empty box left behind
  }, { rootMargin: '200px' });
  requestAnimationFrame(() => { if (box.isConnected) io.observe(box); else setTimeout(() => box.isConnected && io.observe(box), 500); });
  return box;
}

/** The ads.txt line AdSense asks for, or '' while ads are off. */
export function adsTxt() {
  const pub = ADS.client.replace(/^ca-/, '');
  return pub ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : '';
}
