# Site TODO

Running list from the November 2026 site review. Not published (excluded in `_config.yml`).

## Front page

- [x] Replace the encoding-model graphic with an interactive cortex shader (mouse-reactive, click to excite, sound)
- [x] Add a radio that flips through Jeff XR tracks on Spotify
- [ ] Decide whether the cortex field should also appear (dimmed) on inner pages
- [x] v1 visual: points that flow in and assemble a brain (folds, cerebellum, brainstem), scatter on click (`assets/js/cortex.js`)
- [x] v1 sound: percussive, textural, non-tonal engine shared by the cortex and the radio (`assets/js/audio.js`)
- [x] v1 radio: cream-and-ink set with a draggable tuner and static, opens to centre with the page blurred, nav entry and a one-time hint
- [x] v2 visual: a turning 3D cortical surface (monochrome) with ragdoll neurons of five types wired into three networks; click waves, hold-to-charge, hover lamp and brushing (`assets/js/cortex.js`)
- [x] v2 sound: all noise, crushed and crackly, quieter (`assets/js/audio.js`)
- [x] v2 radio: graphite body so it stops outshining the page
- [x] Background lab at `/lab/`: live controls for the cortex and its sound, presets, copy settings (`lab/index.html`, `assets/js/lab.js`)
- [x] Dial in the background in the lab, then bake the chosen settings into the defaults in `assets/js/cortex.js` and `assets/js/audio.js`
- [ ] Decide whether `/lab/` ships (it is `noindex` and unlinked) or is removed before launch
- [ ] Listen and tune: click crunch, hold crackle, neuron ticks, tuning static, and how far they drop while the radio plays (`assets/js/audio.js`)
- [ ] Check the cortex and radio in Safari and on a real phone
- [ ] Radio stops when navigating to another page (each page reloads the player). Keeping it playing needs in-page navigation
- [ ] Add more stations in `_data/radio.yml` (currently the six Spotify top tracks)
- [x] Remove the now-unused encoding-diagram CSS from `assets/css/main.css`
- [x] Cut the repeated "speech, audio, movies, gaze, behavior, brain data" list (ticker and cards removed; eyebrow, tagline and stats remain)
- [x] Replace the three generic cards (Signal modeling / Human data / Research Tools) with real work: figures, audio, a face
- [x] Add a contact call to action and a publications strip
- [ ] Optional second interactive module: Image2Reverb "hear this room" demo (needs audio clips we are allowed to host)

## Content that is thin or stale (needs input from Jeff)

- [ ] Current role: About says nothing about now
- [ ] VR eye-tracking page is one paragraph plus a TODO, yet is featured second on the home page. Needs the Sci Rep 2020 link, a pipeline schematic, example gaze overlays
- [ ] Missing paper link: Dartmouth thesis (the J Neurosci and Current Biology links are in)
- [ ] Tensor decomposition page reads as an abstract with no stated result (the recorded talk is now embedded)
- [ ] Image2Reverb page: no figures or audio, role is vague (see the TODO comment at the bottom of the file)
- [ ] Neuroscout tools: annotation platform has no screenshot or link
- [ ] Marine biology and Alzheimer's pages: no specifics (lab, dates, what was done)
- [ ] Resume PDF still says "in review, eLife" (its email now matches the site)
- [ ] Add a publications list, LinkedIn, and Google Scholar. Footer still links Twitter
- [x] Site email changed from the MIT address to the Gmail address (24 December)
- [ ] Larger About portrait (current file is 320px, shown at 108px)
- [ ] The published eLife / bioRxiv title itself reads "Pregistered" (the site matches the record). Worth fixing with the journal in the next version

## Content to trim

- [x] Projects index: 13 equal cards. Feature 4-5, move the rest to a compact "earlier work" list
- [ ] Project cards: 12 of 13 use a word in a box instead of an image
- [ ] Encoding page: the same seven links appear three times; "Technical approach" restates "What I built"
- [ ] ReadNet page: role is described three times; collaborator links include Citadel's homepage
- [x] Infrared page: the five Sony teardown photos appear twice
- [ ] Remove self-justifying lines ("I like including this project because it shows range") and heavy bolding in the shorter pages
- [x] Inconsistent heading case (e.g. "Naturalistic Gaze And Salience", "Why It Matters")

## Bugs

- [x] Canonical and `og:url` pointed to `jsmentch.github.io` instead of `jeffmentch.com`
- [x] Two `<title>` tags; SEO tags rendered outside `<head>`
- [x] No favicon, no share image
- [x] Inter was named in CSS but never loaded (now loaded from Google Fonts; self-host the font files later if a third-party request is unwanted)
- [x] Dead Universal Analytics script (stopped collecting in 2023). Removed; add a GA4 or Plausible ID if analytics are wanted
- [x] Heavy images: infrared page ~39 MB, tensor figure 7 MB
- [x] Dead links in About (Dartmouth Digital Musics, Penn State, caglab.org, old SHBT URL)
- [x] Stella countdown page had no `noindex`
- [x] `assets/diybar/` removed (24 December); it is still in the git history
- [x] Editor backup files are tracked in git (`_includes/analytics.html~`, `_layouts/default.html~`, `assets/css/style.scss~`)
- [ ] `theme: jekyll-swiss` is still declared although every layout is overridden. Left alone: without it GitHub Pages falls back to its own default theme, so nothing is gained
- [ ] `_posts/` is empty, so `feed.xml` is an empty feed

## December 2026 review

- [x] Radio hint bubble covered the footer links (now sits beside the radio button)
- [x] Project pages: title was pushed down by the facts column
- [x] `sitemap.xml` and `robots.txt` were missing
- [x] Share image 600 KB PNG, now a 178 KB JPG (it still shows the old pre-cortex artwork)
- [x] Perception flip test on the two rivalry pages (`_includes/flip-test.html`, `assets/js/flip.js`, `assets/css/flip.css`)
- [x] Home page below the hero rebuilt: playable demos, selected work with a real figure, papers, contact with portrait (`_layouts/home.html`, `assets/js/home.js`)
- [x] Projects page: seven cards plus a compact "Earlier and side work" list
- [x] Paper links added to the GABA, EEG and gaze pages (DOIs checked against Crossref)
- [x] "Where did you look?" gaze demo (`_includes/gaze-test.html`, `assets/js/gaze.js`, `assets/css/gaze.css`, scenes in `assets/gaze/`)
- [x] Discoveries in the cortex: six things to find plus one rare one (`assets/js/finds.js`, "cortex:find" events from `assets/js/cortex.js`)
- [ ] Try the flip test and gaze demo on a real phone, and the red/cyan glasses mode with real glasses
- [ ] Footer: replace Twitter with LinkedIn and Google Scholar (needs the URLs)
- [ ] Home page: say what Jeff does now (needs input)
- [ ] Home papers list spells the eLife title "Preregistered"; the published record says "Pregistered"
- [ ] The gaze demo uses three infrared photos, one showing Jeff's mom and François. Swap if unwanted
- [ ] Reward for finding everything in the cortex (idea: reveal the link to `/lab/`)
- [ ] "Hear this room" for Image2Reverb (needs impulse responses we are allowed to host)
- [x] Later: excitation/inhibition balance game on its own `/play/` page

## Audit and build, 22 December 2026

Done
- [x] Full audit: every internal link, anchor and asset resolves; all 55 external links checked (only `robertsonlab.com` fails, and only from this machine's DNS)
- [x] Stylesheet: 106 unused rules and 5 unused animations removed (68 KB to 54 KB)
- [x] Faint text colour raised to pass contrast (was 4.2:1, now about 5.5:1)
- [x] Long bare links wrap on phones (the sonification page scrolled sideways)
- [x] 404 page had no `#main` target for the skip link; page title on the home page now says what the site is
- [x] Page shows even if the site script fails to run (4 s fallback)
- [x] Backup files (`*~`, `.DS_Store`) removed from the repository
- [x] Two heavy figures recompressed (encoding fig3 639 to 311 KB, tensor temporal overview 1152 to 966 KB)
- [x] Copy: repeated teardown photos on the infrared page, repeated link lists on the speech, encoding and sonification pages, Title Case headings, UK spellings, `GABA_A` subscripts, bold stripped from running prose (149 phrases)
- [x] "Hear what an impulse response does" on the Image2Reverb page (`_includes/reverb-test.html`, `assets/js/reverb.js`, `assets/css/reverb.css`); impulse responses are synthesized, not model outputs
- [x] "Hold the balance" game at `/play/` (`play.md`, `assets/js/balance.js`, `assets/css/balance.css`), linked from home, the discoveries list and the 404 page

Copy that needs Jeff (from the content audit)
- [ ] About now says the PhD was completed in February 2026 (from the resume); the current role is still missing
- [ ] Gaze page: 40 words, no result, no "My role"; is "autism-relevant" right for the 2020 Scientific Reports paper?
- [ ] Tensor page never states a finding; Image2Reverb "My role" is vague; deep-sea and thesis pages have no where, when or what
- [x] Self-justifying lines cut (24 December): deep-sea "I like including this project because it shows range", infrared "Why this project is on my portfolio", "What this project taught me" and the "What it shows" stat, About's two closing summary sentences
- [x] Repeats cut (24 December): speech page "Technical focus" cards and the role paragraph in the snapshot; encoding page "Technical approach" cards and the "My technical contributions" paragraph
- [ ] Still repeats a little: encoding page "Why this matters beyond neuroscience" restates the pipeline as a skills list; speech page has a pull quote written by Jeff
- [ ] Infrared page: `screenshot.jpg` looks like other photographers' work and needs a credit or removal; five sample photos share one alt text
- [ ] Speech page: "Citadel" links to the company homepage for a personal gift
- [ ] About: the full stop after "François" is a link to whisperwindows.com. Intended?
- [x] Project pages now have a `description` for search and link previews

Next to build (brainstorm)
- [ ] Share image: still the pre-cortex artwork. Render a new one from the cortex scene
- [ ] Results you can share: a small card image for flip rate, gaze score and balance time
- [ ] Balance game: a second inhibition type (slow and wide versus fast and local), daily seed, gentle sound
- [ ] "Decode the movie": pick a brain region, see which movie features its activity follows (needs a small exported slice of the encoding results)
- [ ] Reading-level speech demo for ReadNet: hear the task a child does, see what the screening model listens for (needs example audio we may publish)
- [ ] Publications page with BibTeX and a one-line plain summary per paper
- [ ] Short "Now" line on the home page; newsletter or RSS for new projects
- [ ] Field notes: a few short write-ups (how the cortex scene works, how the salience model works)
- [ ] Dim cortex backdrop on inner pages

## Deep audit and dive demo, 24 December 2026

Done (not yet pushed when written)
- [x] "Fly a light over the seafloor" on the deep-sea page (`_includes/dive-test.html`, `assets/js/dive.js`, `assets/css/dive.css`, `assets/dive/`): the H1 mosaic and its annotations from the 2016 sketch's repo, shrunk to 150 KB, with synthesized voices
- [x] Deep-sea page: stats and a "Where this comes from" section taken from the 2016 sketch's README (Fisher Lab, Lophelia II, Deepwater Horizon, E/V Nautilus 2014)
- [x] Sonification page points to the rebuild; home "Try" row now opens the on-site demo
- [x] Demo links use jeffmentch.com directly instead of redirecting through jsmentch.github.io
- [x] Image sizes on the home page and infrared page (12 images), decorative canvases hidden from screen readers, flip timeline labelled
- [x] About and Projects have their own descriptions; speech page description shortened to fit

Needs Jeff
- [ ] Confirm the deep-sea facts (lab, years, cruise) and that the mosaic may be shown here with the Fisher Lab credit
- [ ] Dependabot's 21 alerts are in `Gemfile.lock`, which only local preview uses (GitHub builds the site with its own gems). The Mac's Ruby 2.6 blocks most upgrades; a newer Ruby or a GitHub Actions build would clear them
- [x] `assets/diybar/` (2 MB) removed
- [x] `/lab/` is already `noindex,nofollow` and unlinked (the earlier note was wrong); still decide whether to keep it
- [ ] The RSS feed is published but has no posts
- [x] Every page shares one link-preview image (fixed 24 December: one card per page in `assets/img/share/`)

Next to build (all picked up on 24 December, below)

## Build-everything pass, 24 December 2026

Done and live
- [x] "Develop an infrared frame" on the infrared page (`_includes/develop-test.html`, `assets/js/develop.js`, `assets/css/develop.css`, `assets/ir/raw-frame.jpg`, `assets/ir/edited-frame.jpg`). The two halves of `sidebyside.jpg` are different frames (the walker moved), so a plain compare slider would have been misleading; the demo applies white balance, a red/blue swap and a grade to the raw frame, with a divider against the raw
- [x] "See what a model hears" on the music thesis page (`_includes/hear-test.html`, `assets/js/hear.js`, `assets/css/hear.css`): live spectrogram, twelve pitch classes, loudness and brightness for a synthesized melody, chords, a beat, tapped notes or the microphone
- [x] "Untangle overlapping networks" on the tensor page (`_includes/untangle-test.html`, `assets/js/untangle.js`, `assets/css/untangle.css`): a real canonical polyadic decomposition (alternating least squares) on a toy space x time x people scan, scored against the hidden answer
- [x] Dive demo: the twelve original 2016 loops, cut to eight seamless bars each and encoded as AAC (1 MB in all, `assets/dive/sounds/`), load only when the visitor switches them on
- [x] Web resume at `/resume` transcribed from the PDF, each line linked to its project page; the nav and home buttons open it, and it links to the PDF (`Resume.md`, `assets/css/resume.css`)
- [x] Recorded OHBM talk embedded on the tensor page; nothing is requested from YouTube until the visitor clicks (`_includes/talk.html`)
- [x] Inter is served from the site (`assets/fonts/`), so the only third party left is Spotify (and YouTube after a click)
- [x] Shared demo controls in `assets/css/demo.css`
- [x] Home and `/play/` list the new demos; the projects index tags every page that has one
- [x] Second audit of the built site: every internal link and anchor resolves, no console errors on any page, no sideways scroll at phone width

Not done, and why
- [ ] 2009 versus 2010 dive comparison: the 2016 repo only has 2010 imagery (a survey mosaic and a geo-referenced one). Needs the 2009 mosaic and its annotations
- [ ] Movie feature visualizer on the site: the sample data in its repo is one near-empty "music" track and word timings, and the original plays them beside a video clip whose rights are unclear. Needs a few good feature tracks and a clip that may be shown
- [ ] `robertsonlab.com` (About page) did not answer from this machine on two audits; check it in a browser

Needs Jeff
- [ ] Listen to all of it: the dive (both voice sets), the music demo, the reverb demo. Nothing has been heard by a person, only measured
- [ ] Try the demos on a real phone and in Safari and Firefox; the AAC recordings in particular have only been decoded in Chrome
- [ ] Check the tensor demo's footnote: it says NASCAR computes the same kind of decomposition (canonical polyadic) at scale
- [ ] Check the music demo's framing against the thesis: it shows common audio descriptions, not necessarily the ones the thesis used
- [ ] The web resume repeats the PDF's wording, including "In review at eLife"; update both when that changes

Next to build
- [ ] "Decode the movie" for the encoding page (needs a small exported slice of results)
- [x] Per-page link-preview images
- [x] A daily seed for the balance game
- [ ] Share cards for demo results; a second inhibition type for the balance game
- [x] Publications page
- [ ] A "Now" line; field notes on how the demos work
- [ ] Generative art page from the IllustratorArt repo

## Workflow pass, 24 December 2026 (late)

Done and live
- [x] "Build an encoding model" on the encoding page (`_includes/encode-test.html`, `assets/js/encode.js`, `assets/css/encode.css`): a simulated two-minute movie with five feature timelines and three simulated regions; ridge regression fit on minute one and tested on minute two, with a "smallest feature set" goal. All of it is simulated and the page says so
- [x] "What an AUROC of 0.97 means" on the speech page (`_includes/screen-test.html`, `assets/js/screen.js`, `assets/css/screen.css`): 200 simulated scores, a movable threshold, live counts, an ROC curve, and a pair-drawing check of what AUROC means
- [x] `/publications/` (`publications.md`, `_data/publications.yml`, `assets/js/publications.js`, `assets/css/publications.css`): five papers with titles, authors, and volume details taken from Crossref (and the CVF page for ICCV), BibTeX to copy, plus the OHBM talk and both theses. Linked from the home page and the footer
- [x] One link-preview card per page (`assets/img/share/`), set with `image:` in each page's front matter. Regenerate with `python3 tools/share-cards.py` after changing a title, kicker, or description (needs PIL and numpy; `tools/` is not published)
- [x] Hold the balance: "Today's network" (same cells and background input for everyone on a given local date, with its own best time) and a "Copy result" line
- [x] `/projects/`, `/about/`, `/resume/`, and `/publications/` now answer with a trailing slash too (they were 404 on GitHub Pages); the old addresses redirect
- [x] Infrared page: the nine grid photos load 900 px versions (2.5 MB down to 0.76 MB); the originals stay in `assets/ir/` and `assets/ir2/`
- [x] Eight project pages carry a real `date:` (paper or degree dates), so search engines stop seeing "published today" on every deploy
- [x] Meta descriptions end on a whole sentence instead of a cut-off one; GABA subscripts in the body text; Oxford commas; the resume PDF's title reads "Jeff Mentch - Resume" instead of the Word file name

Needs Jeff
- [ ] eLife title: the record at Crossref and eLife spells it "Pregistered"; the home page and `/publications/` show "Preregistered", the encoding page shows "Pregistered", and the BibTeX carries the record's spelling with a note. Pick one
- [ ] Publications: titles follow the publisher records (title case for three of them); the home page list uses sentence case
- [ ] Project dates I could not source: add `date: YYYY-MM-DD` to the deep-sea, Gulf of Mexico sonification, infrared, Neuroscout, and ReadNet pages. The eight I set use the first of the month where only a month was known (ICCV October 2021, OHBM July 2023, MA June 2017, Abington August 2015, Current Biology September 2019)
- [ ] Music thesis page: the kicker and About say "stimulus reconstruction" and "neural decoding"; the facts column said "encoding-style modeling" (now "computational modeling"). Which direction was the thesis?
- [ ] Speech demo: the page never says what the challenge asked models to predict, so the demo uses stand-in "positives" and "negatives". Give the real label wording if you want it used
- [ ] Encoding demo: faces, speech, motion, music, and brightness are toy features; confirm you are happy with them standing in for the study's feature spaces
- [ ] Deep-sea link-preview card carries the line "Mosaic courtesy of the Fisher Lab at Penn State"; confirm or reword
- [ ] Not tried by a person: the daily game on a phone, the real clipboard copy (BibTeX and game result), and all of the new demos in Safari and Firefox


## Versions pass, 25 December 2026

Done
- [x] Audit fixes from the late 24 December pass are live (30+ defects in the demos, header, and radio; see the commit "Fix 30+ audited defects")
- [x] Three versions of the site, switchable from every page. The switch reads "Web 1.0 2.0 3.0". On 3.0 it is one quiet line in the footer only (it was taken out of the header so it does not confuse visitors); on 1.0 and 2.0 it is at the top, as the way back:
  - 3.0 is the current site, at the normal addresses
  - 2.0 (`/2.0/`, `_layouts/web2*.html`, `assets/css/web2.css`, `2.0/`) is the pre-2026 jekyll-swiss look: home, About, Resume, and a page per project. The theme's stylesheet is copied in with its MIT credit; no scripts, no third-party buttons
  - 1.0 (`/1.0/`, `_layouts/web1*.html`, `assets/css/web1.css`, `1.0/`) is plain HTML on black with one 5 KB stylesheet and no scripts: one home page (about, contact, publications, talks, projects), a resume page, and a page per project
- [x] All three are built from the same text: `_includes/about-body.md`, `_includes/resume-body.html`, `_data/publications.yml`, and `_projects/`. Demos are left out of 1.0 and 2.0 (`_includes/era-content.html`), with a note linking to the 3.0 page
- [x] 1.0 and 2.0 pages are `noindex` with a canonical link to the 3.0 page and are not in the sitemap
- [x] After adding or renaming a project, run `python3 tools/era-stubs.py` so it gets its 1.0 and 2.0 pages

Needs Jeff
- [x] Pick the 1.0 look: Jeff chose the monospace one, now `web1.css`. The other two stay in the repo unlinked: `web1-a.css` (serif) and `web1-b.css` (Helvetica, red underlines). To switch, change the one stylesheet line in `_layouts/web1.html`
- [x] Education: added the Harvard MA in Speech and Hearing Bioscience and Technology, November 2025, to the resume and About text in all three versions. The resume PDF (`assets/jmentch_resume.pdf`) still lists only the PhD, the Dartmouth MA, and the BS
- [ ] Switch captions: hovering a version shows a neutral line. Say if 3.0 should read "built with Claude"
- [ ] 1.0 home shows the headshot in grayscale; remove the `<img>` line in `1.0/index.html` to drop it
- [ ] 2.0 keeps the old Instagram icon (`social_username` in `_config.yml`) and the About page's linked period
- [ ] The project order on the 1.0 and 2.0 home pages is a list of slugs near the top of `1.0/index.html` and `2.0/index.html`; reorder there if `projects.md` changes
- [ ] Not tried by a person: 1.0 and 2.0 on a real phone, in Safari and Firefox, and printed
- [ ] iPhone: check that the demos make sound with the ring switch on silent


## Audit and game pass, 26 December 2026

Audit: all 29 pages loaded at 320 and 768 px with no script errors, no broken images, and no sideways scroll; 1,524 internal links and anchors resolve.

Done
- [x] Hold the balance has a second kind of inhibition. A tap is still fast and local (a cartoon of GABA-A). Keeping the press down for 0.4 s also sends a slow wave that reaches further, lasts 3 s, and makes cells ignore 40% of what reaches them instead of silencing them (a cartoon of GABA-B). Each costs one charge. The page text ties the two to the clobazam and arbaclofen arms of the J Neurosci study. Holding Space no longer spends every charge at once: a held key is one tap plus the wave
- [x] Tuning, from simulated players over 24 to 30 seeded runs: nobody playing lasts about 36 s, a fast-only player about 89 s, and one who always pairs a tap with a wave about 100 s. Today's network still replays exactly (same taps and waves, same run)
- [x] Results show how much of each kind of inhibition was used
- [x] Finding everything in the cortex now also offers the lab (`/lab/`), on devices with a mouse
- [x] 1.0 and 2.0 pages have link-preview tags (title, description, and the page's share card), so a pasted link is no longer bare

Needs Jeff
- [ ] Read the new GABA-A / GABA-B paragraph on `/play/` ("What you just played") and correct anything you would say differently
- [ ] Play it: press and hold on a real phone (the browser's long-press menu is switched off on the stage, untested on iOS), and say whether the wave feels too strong or too weak (`SLOW_BLOCK`, `SLOW_RADIUS`, `SLOW_TIME` in `assets/js/balance.js`)
- [ ] The lab link is now reachable by anyone who finds all six; say if `/lab/` should stay private instead

