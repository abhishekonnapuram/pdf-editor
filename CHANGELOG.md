# Changelog

All notable changes to EditSupreme, newest first. Versions follow `package.json`
(major.minor.patch: a new minor version adds tools or features, a patch fixes or tweaks).

## [1.9.3] – 2026-12-14

### Fixed
- **ArtCraft apps kept out of Google search.** Search Console listed /filmcraft/index.html as a duplicate page and app program and font files as "crawled, not indexed". Each app folder's .htaccess now sends a noindex header, so Google leaves the app pages and files out while all 10 apps work as before. `npm run fetch-crafts` adds the rule (once) whenever the apps are downloaded or updated, so it can't be lost.

## [1.9.2] – 2026-12-14

### Added
- **Google AdSense set up for review** with publisher ID pub-1683006434176628: the AdSense code is in the <head> of every page (all 104 checked) so Google can verify the site, and ads.txt is published with the matching line. No ad shows yet: each of the three ad places (download screen, end of guide text, home page) turns on only when its ad unit number is added in src/lib/ads.js after approval. The site reuses the script in the head instead of loading it twice.

### Fixed
- **Phones: the page no longer shifts sideways or shows an empty strip on the right.** When Chrome or Brave on Android offered the "Install app" button, the top bar grew wider than the screen (383 px on a 360 px phone), so the whole page could be dragged left and the text was cut off. On screens up to 600 px the button is now an icon (still read out as "Install app"), the logo can shrink if space runs out, and the page clips anything wider than the screen without breaking the sticky top bar.
- Search result titles and descriptions that Google would cut off with "...". Every page now has a title of 60 characters or less and a description of 160 or less (checked on all 104 pages):
  - Exam Form Kit: title "Exam Form Photo & Signature Resizer – SSC, UPSC, IBPS" (was 70 characters). NEET, RRB, thumb and documents moved into the description, and the page heading now reads "Exam form photo, signature and document resizer for SSC, UPSC, NEET, IBPS and RRB".
  - Shorter titles for Passport photo and About.
  - Shorter descriptions for Compress PowerPoint, Resume builder, AI video ad maker, Tailor resume, Resume checker and About.

## [1.9.1] – 2026-12-13

### Added
- **Documents menu**, after PDF and Image, in the top bar, the phone menu, the home page "What do you want to work on?" tiles and the tool-list tabs. Four columns:
  - Edit: WordCraft, GridCraft, DeckCraft, PdfCraft.
  - Compress: Compress Word, Compress Excel, Compress PowerPoint.
  - Convert: Word, Excel and PowerPoint to and from PDF, Image to text.
  - Create: Resume builder, Invoice generator, ID card print.
- Three document stories in the home slider: editing Word files without Word, compressing a big presentation, updating an Excel sheet.
- Home page text for search engines: a "Word, Excel and PowerPoint documents" section with links to the editors, compressors and converters.
- Tool pages can set their own heading, breadcrumb and related tools. The six document pages use them, for example "Online Word editor (WordCraft): edit DOCX files free" under Documents, linking to the other document tools.

### Changed
- Top bar labels are shorter (PDF, Image, Documents, Design, AI, More); each menu still shows its full name.
- PDF menu: the columns pack top to bottom and Convert is split into "Convert to PDF" and "Convert from PDF", so the whole menu fits on screen without scrolling. The Word, Excel and PowerPoint converters moved to Documents.
- Image and Design menus show two columns instead of one long scrolling list.
- More tools now holds Everyday (Exam Form Kit, QR code generator) and Video & audio. The home "Documents" tab became the Documents group.
- Every tool is still in exactly one menu: PDF 31, Image 15, Documents 17, Edit & Design 13, AI 5, More 6 (87 tools).
- Top bar fit: "AI Assistant" hides below 1,360 px (the floating Ask AI button stays), "Resume builder" below 1,260 px (it is in the Documents menu), and the ☰ menu takes over below 1,180 px. Checked from 1,190 to 1,536 px with the Install app button showing.

## [1.9.0] – 2026-12-13

### Added
- **Word, Excel and PowerPoint editors**, three more open-source ArtCraft apps (Apache-2.0) hosted unmodified like the others and opened inside the page:
  - **WordCraft** (/online-word-editor/): open, edit and save DOCX, DOC, ODT and RTF documents.
  - **GridCraft** (/online-excel-editor/): open, edit and save XLSX, XLS, ODS and CSV spreadsheets, with formulas.
  - **DeckCraft** (/online-powerpoint-editor/): open, edit, present and save PPTX and PPT presentations.
  - Added to `npm run fetch-crafts` (WordCraft 0.21.0, DeckCraft 0.20.0, GridCraft 0.20.0), the build's app list and `.gitignore`. WordCraft adds about 128 MB to the upload (one 121 MB file); DeckCraft and GridCraft about 39 MB each.
- **Compress Word, Compress Excel and Compress PowerPoint** (/compress-word/, /compress-excel/, /compress-powerpoint/), on the device: the pictures inside are shrunk (Light 2,400 px, Recommended 1,600 px, Strong 1,100 px), the preview thumbnail is removed and the file is repacked at the strongest zip setting. Text, formulas, slides and layout are not touched, and the original is kept if it would not get smaller. Old .doc, .xls and .ppt files get a message to save them in the new format first (for example in the matching Craft app). Test files: a 1.29 MB Word report became 447 KB, a 1.26 MB Excel file 102 KB and a 3.21 MB presentation 543 KB, each with its text, formulas and pictures intact.
- Six new pages with their own guide text, in the sitemap (104 addresses).
- **Ad spaces, switched off until AdSense approves the site.** Settings live in `src/lib/ads.js`: add the publisher ID and one ad unit number per place, then build. While empty, no ad space shows and no Google script loads.
  - Three places only: below the result on the download screen (after Download, Share and “Continue with…”), at the end of each tool's guide text, and near the bottom of the home page.
  - Never while someone is working, never next to a Download button, no pop-ups or sticky ads, at most one per screen.
  - Each ad is labelled “Advertisement”, keeps its space so nothing jumps, loads only when scrolled into view (never offline), and hides itself if Google has no ad or an ad blocker is on.
  - `ads.txt` is made automatically at build time once the publisher ID is set.
  - Preview: set localStorage `editsupreme.adpreview` to `1` to see grey boxes where ads will go.
- **"More tools" menu** in the top bar, the phone menu, the home page tiles and the tool-list tabs, with three columns:
  - Office documents: WordCraft, GridCraft, DeckCraft, PdfCraft (the ArtCraft PDF app), Compress Word, Compress Excel, Compress PowerPoint.
  - Documents & everyday: Resume builder, Invoice generator, Exam Form Kit, ID card print, Image to text and QR code generator.
  - Video & audio: MP4 to MP3, Audio to text, AI Voice-over, AI video ad maker.
- **"Documents" tab in the home page tool list:** the Word, Excel and PowerPoint editors and compressors, Word, Excel and PowerPoint to and from PDF, PdfCraft, scan, image to editable, image to text, PDF forms, sign, edit, OCR, PDF to text, compare, resume, invoice and ID card print.
- **Job tabs in the home page tool list:** “Exam forms”, “Resume” and “Billing” next to All tools, PDF tools, Image tools, Edit & Design, AI tools and More tools. Each shows its main tool first, then the other tools people need for that job (for example Exam forms: Exam Form Kit, exam photo, passport photo, compress, resize, convert to JPG, JPG to PDF…).
### Changed
- Every tool is in exactly one top menu (PDF 37, Image 15, Edit & Design 13, AI 5, More 17 = 87 tools). Tools that were hard to find, such as the QR code generator, invoice generator and video and audio tools, are now in More tools.
- Audio to text, AI Voice-over and AI video ad maker show the "AI" badge.
- Top bar: the "All tools" link is gone (the logo and each menu's "See all" do the same). "AI Assistant" hides below 1,270 px wide (the floating Ask AI button stays) and the bar switches to the ☰ menu below 1,180 px, so nothing overlaps the logo.

## [1.8.0] – 2026-12-13

### Added
- **Use-case slider on the home page:** the exam form banner is now a slider of 12 everyday jobs, each opening its tool: exam forms, “PDF under 200 KB”, invoices for shops, resumes, passport photos, shrinking a photo to a size in KB, removing a background, signing a PDF, PDF to Word, chatting with a long PDF, voice-overs and posters.
  - Changes every 4.5 seconds; stops while the mouse is over it or it has keyboard focus, and when the tab is hidden; does not move at all for people who turn off animations.
  - Arrows, dots and swipe on phones; screen readers hear it as a carousel and only the shown slide can be tabbed to.
- **Pay buttons under the QR code** on the About page: PhonePe, Google Pay, Paytm and “BHIM / other UPI app”, each opening that app on a phone with the same payment details as the QR code (Google Pay uses its iPhone link on iPhones; the last button shows every UPI app on the phone). They show on every screen; computers also get a note to scan the code with a phone instead.
- **“Buy us a coffee” strip at the end of the home page** (“Free for everyone, kept free by people like you”) and a yellow “☕ Buy us a coffee” badge in the footer on every page, both going to the support section.
- **About us in the menu:** in the desktop navbar and the phone menu, plus “Support us ☕” in the phone menu.

### Changed
- The desktop navbar no longer runs into the logo on smaller laptops: below 1260 px “All tools” is hidden (the logo and each menu’s “See all” go there), below 1170 px “AI Assistant” is hidden (the Ask AI button stays), and below 1100 px the menu button is used instead, as on phones.

### Fixed
- **Tools listed twice in the menus:** 19 tools (for example Remove background, Edit PDF, Crop image, Translate PDF) were in two menus at once, on desktop and in the phone menu. Each tool is now in one menu only, by its kind (PDF, image, edit & design, AI), and the home page counts add up to the real total (37 + 18 + 18 + 8 = 81).
- AI-powered tools in the PDF, image and design menus now carry a small “AI” badge, so they are still easy to spot.
- The “Edit & Design” and “AI tools” descriptions match what is in them now.

## [1.7.0] – 2026-12-13

### Added
- **New About page** with our motto, “Your files, your device, free for everyone.”: three promises (private, free, simple), why the site exists, everything it can do (including the Exam Form Kit and Resume builder) and who it is for.
- **“Buy us a coffee” support section** at the end of the About page: a UPI QR code (cropped to the code only, no name) for voluntary support from any UPI app, with clear wording that every tool stays free.
- **Billing tools are easier to find:**
  - New “Billing & invoices” tile in “What do you want to work on?” on the home page, and a “Billing & invoices” entry in the phone menu.
  - New “Billing and invoices” part in the home page text.
  - Searching “bill”, “gst”, “quotation”, “estimate”, “receipt” or “billing” finds the invoice generator first.
  - Three new pages that open the invoice generator with the document type already chosen: `/quotation-maker/`, `/receipt-maker/` and `/proforma-invoice-generator/`.
- **“Support us ☕” link in the footer** that goes straight to that section (`/about/#support`); info pages now scroll to a section named in the link.
- **Exam Form Kit: any file format in, the right format out.**
  - Every card has "Save as": JPG, PNG or PDF for the photo, signature and other pictures, and PDF, JPG or PNG for documents.
  - Any input works: phone photos, screenshots, PNG, HEIC from an iPhone, WEBP, AVIF, scans and PDFs.
  - Each file shows what it was and what it became, e.g. "Your file: PNG, 900 × 1200 px, 33.6 KB → changed to JPG" or "marksheet.jpg (was PNG)".
  - The kit reads the real format from the file's contents, not its name, and warns when a file was only renamed (a PNG called photo.jpg), which forms can reject.
  - "Check my file" shows the real format, "JPG, also called JPEG", and a separate ❌ when the name and the real format differ.
  - A short note in step 2 explains formats for students who are not sure.
  - PNG files can be padded up to a smallest file size, like JPG.
- **Documents: pixel size and smallest file size.**
  - Picture size: Keep, Exact W × H (white edges, nothing cut off) or No bigger than W × H.
  - Smallest file size for JPG and PNG documents; PDF page size Keep or A4 (PDF pages stay sharp on A4).
  - Pasted rules read document pixel sizes ("600 x 800 pixels" → exact, "maximum 1000 x 1400" → no bigger than), "A4" and the format for every kind of file.
  - "Check my file" also checks a document's pixel size.

## [1.6.0] – 2026-12-13

### Added
- **Exam Form Kit** (`/exam-form-kit/`): every file an exam or job form asks for, on one page.
  - Step 1: pick the exam. Presets for bank exams (IBPS, SBI, RBI), SSC, Railways (RRB), UPSC and NTA (NEET, JEE Main, CUET), plus "Other form". Each preset says what the form needs and reminds students to check the sizes against their notice.
  - Or paste the rules from the notice: sizes in pixels, cm, mm or inches, KB or MB ranges, "maximum 1 MB" and the PDF/JPG format are read into the cards.
  - Step 2: one card per file: photo, signature, left thumb impression, handwritten declaration, postcard-size photo, photo with signature below, and documents. Each file is fixed as soon as it is added and marked ✅ Ready or ⚠ with its real pixels, KB and format.
  - Photo: face centring (AI), optional white background (AI), optional name and date.
  - Signature, thumb and declaration: clean to white paper and dark ink, trimmed to the ink.
  - Files are fitted into the KB range in JPG (padded when the form wants a bigger file).
  - Documents: pictures and PDFs into one PDF, or separate PDFs or JPGs, under a size limit.
  - Camera button on each card, and "Check my file" to test a file the student already made (with "Fix it").
  - **Photo with signature below**: built from the photo and signature cards; signature part 20/25/30%, line, border, name and date.
  - Step 3: download all as one ZIP (photo.jpg, signature.jpg, …) or each file; print sheet of passport-size copies (photo or photo with signature) on 4 × 6 in or A4 paper.
- New page `/photo-with-signature-below/` that opens the kit ready for a photo with signature.
- Where to find it: "Exam forms" in the desktop menu and the phone menu, a banner under the home page buttons, an "Exam & job forms" tile, an "Exam and job forms" part in the home page text, and a note on related tools (passport photo, exam photo, compress, resize, convert to JPG, JPG to PDF, ID card print, crop, scan).
- Search: exam names (SSC, UPSC, NEET, IBPS, RRB…), "form", "photo size", "thumb" and "declaration" find the kit first.

## [1.5.0] – 2026-12-13

### Added
- **Resume builder in the main menu**, on its own next to AI Assistant (desktop and phone menu).
- **Rewrite my resume for this job** (Resume builder → Check & improve → Match a job):
  - Paste a job description and AI rewrites the summary and every job or project point for that job.
  - The points the job cares about move to the top, and matching skills go first.
  - Missing job words can be added to skills, but only the ones the person ticks.
  - Every change is shown side by side before it is used, and can be saved as a separate copy (for example “My resume – Frontend Engineer”).
  - **No made-up facts:** each rewritten sentence or point is checked in code. A rewrite fails if it:
    - adds or drops a number;
    - claims a job requirement that is not in the resume;
    - names a tool the original point did not mention;
    - leaves out most of the original details;
    - claims a rank such as “senior”.

    Failed rewrites are tried again, then the original wording is kept.
- **AI models start loading early**, while the visitor is still getting ready, so less of the first-time download happens after they press the button:
  - Remove background and Audio to text: as soon as files are added;
  - Voice-over: while the text is typed;
  - AI Writer: while the description is typed;
  - Resume rewrite: when a job description is pasted.

  This is skipped when the browser has its own AI or the visitor has turned on data saving.
- **Four new search landing pages:**
  - `/tailor-resume-to-job-description/`;
  - `/resume-checker/`;
  - `/white-background-photo/`;
  - `/subtitle-generator/`.

- **Search with suggestions while typing**, on the home page and from a new search button in the header on every page (or press `/` or Ctrl+K):
  - lists the best-matching tools with their icon and a short description;
  - arrow keys and Enter pick a tool;
  - allows for typos (“pasport photo”), plurals and everyday words (jpeg → JPG, cv → resume, combine → merge, bg → background);
  - when nothing matches, offers the AI Assistant.
- **Resume builder tile** in “What do you want to work on?” on the home page.

### Changed
- **Every tool opens at its own address**, for example `editsupreme.com/compress-pdf/` rather than `/#/tool/compress`:
  - Moving between tools changes the address without reloading the page.
  - The tab title, Google description and link address follow the tool, and the tool's page text is shown under it.
  - Every link in the app (menus, tool cards, search, footer) points to the real page, so search engines can follow them.
  - Old `#/tool/…` links still work and switch to the new address.
  - Back, forward and the “leave with unsaved work?” question work as before.
  - Each tool page has a single H1 heading.
- **New home page text.**
  - The hero names every area of the site (PDFs, photos, passport photos, resumes, design and AI), with a “Build your resume” button and quick links to popular tools.
  - The page text below has an “Everything you can do on EditSupreme” section: six areas, each with a description and links to its main tools.
  - Added a “Why people use EditSupreme” list and new questions about the AI tools, resume tailoring and phones.
  - The home page has one H1 heading.
  - The meta description, footer, menu-group descriptions and installed-app name now cover resumes and AI as well as PDFs.
- Resume builder page: new description and questions about tailoring a resume to a job.
- **On-device text AI uses Qwen3.5 0.8B** (March 2026, about 550 MB), a newer and smarter model than Qwen2.5 0.5B, which stays as a fallback for devices where the new one fails its self-test.
- **AI writing buttons in the resume builder work in every browser**, using the on-device model when the browser has no built-in AI (before, they only appeared in Chrome / Edge with built-in AI).
- **AI libraries updated to the latest versions:**
  - Transformers.js 3.7 → 4.3 (new WebGPU runtime; ONNX Runtime 1.31);
  - Tesseract.js 5 → 7 (text recognition, 15–35% faster);
  - MediaPipe Tasks Vision 1.1 → 1.4 (face detection).
- Loading messages say “Loading the AI model” and give the first-time download size, as the same message shows when the model loads from the device.

### Fixed
- Background removal and translation read the new single-result format of Transformers.js 4.

## [1.4.1] – 2026-12-13

### Changed
- **Faster first load:** the PDF engine (pdf.js, pdf-lib, JSZip) loads only when a PDF is opened. The script every page loads first went from about 1 MB to 66 KB.
- Home page title and link preview now describe the whole site: “Free PDF, Image & AI Tools Online, No Upload”.
- Every tool page now has a real H1 heading in its HTML.

### Fixed
- Favicons were missing on tool pages (`/merge-pdf/` and others) because they pointed to the page's own folder.

## [1.4.0] – 2026-11-18

### Added
- **AI video ad maker** (`/ai-video-ad-maker/`): turns your photos and clips plus a short brief into a video ad.
  - Copies the colours, mood and pace of reference ads you upload (images or videos), not their pictures or words.
  - Writes a hook-first script with on-device AI (or a quick built-in writer).
  - Picks a matching font pair and builds an editable storyboard: text, timing, layout, motion, transitions, logo and music.
  - Optional AI voice-over, with music that ducks under the voice.
  - Exports MP4 (WebM in browsers that cannot record MP4) in 9:16, 1:1, 4:5 or 16:9.
  - **Finish in FilmCraft** opens the ad, clips and music in the FilmCraft video editor through its file bridge.
- **Font pairing** (`/font-pairing/`): 50 hand-picked Google font pairs, filtered by design need.
  - Try any pair live on your own picture or a stock photo, and drag the text into place.
  - Pairs and colours are suggested from the picture, with automatic black or white text.
  - Make your own pairs from all Google fonts, keep favourites, and export PNG or CSS.
- **AI Writer** (`/ai-writer/`): ad copy, captions with hashtags, product descriptions, video scripts, headlines, YouTube titles, emails, bios and rewrites.
- **AI Voice-over** (`/ai-voice-over/`): text to speech with 13 US and UK voices (Kokoro, on device), download as MP3 or WAV.
- **AI Smart crop** (`/smart-crop-social-media-sizes/`): one photo cropped for 11 social sizes, keeping faces or the main subject in frame, download as ZIP.
- **Resume builder:**
  - 16 colour schemes (accent, sidebar or header colour, and text colour), plus separate colour pickers with automatic contrast.
  - 18 resume font pairs, and the full Google Fonts picker for text and headings.
  - A scheme or font pair you choose is kept when you switch templates.
- Shared libraries:
  - `src/lib/pairs.js`: font pairs, palettes, image palette and mood.
  - `src/lib/llm.js` and `src/lib/llm.worker.js`: on-device text AI.
  - `src/lib/tts.js`: on-device voice.

### Changed
- On-device text AI uses the browser's built-in model (Chrome / Edge) when it has one. Otherwise:
  - It runs Qwen2.5 0.5B in a Web Worker, so the page never freezes.
  - It uses only full-precision builds, because the 16-bit build produced garbage on some graphics chips.
  - Each setup must pass a small self-test before it is used.
- The voice model chunk is no longer precached by the service worker; it loads only when a voice tool is used.

### Fixed
- `h()` now fills a `<textarea>` from its `value` (it was left empty).

## [1.3.0] – 2026-11-18

### Added
- **Resume builder** rebuilt as a full editor (`/resume-builder/`).
  - **Import an old resume** from a PDF, Word file or photo, with optional browser AI clean-up.
  - **Match a design** from a picture: layout, colour, fonts and photo style.
  - 12 original templates and a live preview.
  - Drag to reorder; hide, rename and add custom sections.
  - Several saved resumes, undo / redo, and fit to one page.
  - A checker with spelling and job-description keyword match.
  - Download as PDF, Word or ATS-friendly text.

### Fixed
- Deleting a resume no longer brings it back when an edit was still waiting to be saved.

## [1.2.0] – 2026-11-17

### Added
- A real page for every tool (`/merge-pdf/` …), with:
  - its own title, description, how-to steps, FAQs and structured data;
  - `sitemap.xml` and `robots.txt`.
- About, Contact, Privacy Policy and Terms of Use pages.
- New tools:
  - exam photo & signature, ID card print, QR code generator, image to text;
  - MP4 to MP3, collage maker, GST invoice generator, resume builder.
- Image to PDF page. JPG to PDF accepts HEIC, TIFF, SVG and PSD. Smarter tool search.

### Changed
- Site files are addressed from the top of the domain, so tool pages work in folders.

## [1.1.1] – 2026-11-13

### Added
- Google tag on every page.

## [1.1.0] – 2026-11-12

### Added
- **Image to layers:** cut out any object with on-device AI and fill in behind it.
- **AI tools:** voice assistant, passport photo, audio to text, chat with PDF.
- Design Studio layers and an easier tool finder.
- "Back to editing" from the result screen; earlier tool pages are kept when chaining tools.

## [1.0.0] – 2026-11-11

### Added
- **EditSupreme brand:** logo, favicon and brand colours.
- **Tools and apps:**
  - Design Studio, plus the creative apps (PhotoCraft, VectorCraft, LightCraft, FilmCraft, EffectCraft, SoundCraft, PdfCraft).
  - Image tools, free stock photos, size targets and previews.
  - Remove pages, Extract pages, PDF/A, Translate PDF and the AI Summarizer.
- **Site:**
  - Google fonts and AI design tools.
  - Dark mode and a fresh look.
  - Automatic deployment to editsupreme.com on every push to `main`.

## [0.1.0] – 2026-11-03

### Added
- First release as "Pagewise": an installable PDF tools web app.
