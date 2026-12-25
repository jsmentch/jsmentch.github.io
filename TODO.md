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
- [ ] Every page shares one link-preview image (the reaction-diffusion artwork from before the cortex hero)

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
- [ ] Per-page link-preview images
- [ ] Share cards for demo results; a daily seed and a second inhibition type for the balance game
- [ ] Publications page; a "Now" line; field notes on how the demos work
- [ ] Generative art page from the IllustratorArt repo
