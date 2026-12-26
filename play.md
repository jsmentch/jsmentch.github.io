---
layout: page
title: Hold the balance
permalink: /play/
wide: true
description: A one-minute game about excitation and inhibition. Keep a small network of neurons between silence and seizure.
image: /assets/img/share/play.jpg
---

<link rel="stylesheet" href="{{ '/assets/css/flip.css' | relative_url }}">
<link rel="stylesheet" href="{{ '/assets/css/balance.css' | relative_url }}">

<p class="balance-lead">Every spike in this little network tries to set off its neighbors. Left alone, the activity either fades out or runs away. You are the inhibition: tap where it is getting too busy, hold for a slower, wider wave, and keep the network alive without letting it seize.</p>

<section class="flip balance" data-balance aria-label="Hold the balance, a game">
<div class="balance-modes" role="group" aria-label="Game mode">
<button type="button" data-balance-mode="free" aria-pressed="true">Free play</button>
<button type="button" data-balance-mode="daily" aria-pressed="false">Today’s network</button>
<span class="balance-date" data-balance-date hidden></span>
</div>
<dl class="balance-hud">
<div><dt>Time</dt><dd data-balance-time>0.0 s</dd></div>
<div><dt>Signals carried</dt><dd data-balance-score>0</dd></div>
<div><dt>Excitability</dt><dd data-balance-level>1.0</dd></div>
<div><dt data-balance-best-label>Best</dt><dd data-balance-best>–</dd></div>
</dl>
<div class="balance-stage" data-balance-stage>
<canvas class="balance-canvas" data-balance-canvas role="img" aria-label="A network of neurons. Bright cells are firing."></canvas>
<div class="balance-overlay" data-balance-overlay>
<p data-balance-prompt>Tap or click near busy cells to silence them for a moment. Press and hold to add a slower, wider wave that only calms them. Each uses a charge of GABA, and charges refill slowly.</p>
<button type="button" class="btn btn-primary" data-balance-start>Start</button>
<p class="balance-keys">Keyboard: <kbd>Space</kbd> quiets the busiest spot. Hold it for the wide wave.</p>
</div>
</div>
<div class="balance-meter" aria-hidden="true">
<span class="balance-band" data-balance-band></span>
<span class="balance-needle" data-balance-needle></span>
</div>
<div class="balance-scale" aria-hidden="true"><span>Silent</span><span>Balanced</span><span>Seizure</span></div>
<div class="balance-row">
<span class="balance-label">Stability</span>
<span class="balance-bar"><i data-balance-stability></i></span>
<span class="balance-label">GABA</span>
<span class="balance-charges" data-balance-charges></span>
</div>
<div class="flip-results" data-balance-results hidden>
<p class="flip-headline" data-balance-headline role="status"></p>
<dl class="flip-stats">
<div><dt>Time held</dt><dd data-balance-r-time></dd></div>
<div><dt>Signals carried</dt><dd data-balance-r-score></dd></div>
<div><dt>Excitability at the end</dt><dd data-balance-r-level></dd></div>
<div><dt>Inhibition used</dt><dd data-balance-r-used></dd></div>
</dl>
<p class="flip-note" data-balance-note></p>
<div class="balance-share">
<button type="button" class="btn btn-secondary" data-balance-copy>Copy result</button>
<span class="balance-copied" data-balance-copied role="status"></span>
</div>
</div>
<noscript><p class="flip-note">The game needs JavaScript.</p></noscript>
</section>

## What you just played

Most neurons in the cortex are excitatory: when one fires, it pushes the cells it connects to toward firing too. If each spike sets off more than one other on average, activity snowballs. If it sets off fewer than one, every signal dies a few steps from where it started. Recordings from cortex suggest it runs close to the line between the two, where signals can travel far without taking over.

Inhibitory interneurons are a large part of what holds it there. They release GABA, which makes nearby cells briefly harder to fire. Too little inhibition and a network can fall into runaway, synchronized firing, which is roughly what a seizure is. Too much and it goes quiet, which is roughly how many anesthetics work.

The "excitability" number is how many neighbors each spike tries to set off. It creeps up as you play, so the same network needs more and more inhibition to stay in range. "Today's network" draws its layout and every chance event from the date, so everyone who plays that day gets the same cells and the same background input, and only the taps differ.

The two moves stand for the two families of receptor that GABA acts on. GABA<sub>A</sub> receptors are fast: they open almost at once, right at the synapse, and close again within tens of milliseconds. That is the tap, which silences a small patch for a moment. GABA<sub>B</sub> receptors are slow: they take longer to act, last for hundreds of milliseconds, and are thought to respond mostly to GABA that has spilled beyond the synapse. That is the press and hold, which reaches further and lasts longer but only makes cells harder to fire.

This is a cartoon. It has about fifty cells, two kinds of inhibition where the cortex has many, and a person standing in for circuitry that does this job automatically, thousands of times a second.

I studied one corner of this in people: [how GABA shapes what we consciously see]({{ '/projects/gaba-binocular-rivalry-j-neurosci/' | relative_url }}) during binocular rivalry, using one drug that acts on each kind of receptor.

## More to try

- [Watch your perception flip]({{ '/projects/binocular-rivalry-eeg-current-biology/#flip-title' | relative_url }}): a sphere of dots that turns both ways at once.
- [Where did you look?]({{ '/projects/naturalistic-gaze-salience/#gaze-title' | relative_url }}): explore a scene through a small window, then compare your path with a salience model.
- [Hear what an impulse response does]({{ '/projects/image2reverb/#reverb-title' | relative_url }}): put a clap, or your own voice, in a cathedral.
- [Fly a light over the seafloor]({{ '/projects/deep-sea-marine-biology/#dive-title' | relative_url }}): steer across a real deep-sea coral mound and hear what lives on it.
- [Untangle overlapping networks]({{ '/projects/tensor-decomposition-ohbm-2023/#untangle-title' | relative_url }}): run a small tensor decomposition and watch it pull three hidden networks apart.
- [See what a model hears]({{ '/projects/dartmouth-thesis-naturalistic-music/#hear-title' | relative_url }}): play a melody, or hum, and watch the sound become numbers.
- [Develop an infrared frame]({{ '/projects/infrared-camera-conversion/#develop-title' | relative_url }}): take a raw frame from a hacked phone camera through three edits.
- [Build an encoding model]({{ '/projects/naturalistic-encoding/#encode-title' | relative_url }}): choose which movie features a model gets and see how well it predicts a simulated brain region.
- [What an AUROC of 0.97 means]({{ '/projects/pediatric-speech-dataset/#screen-title' | relative_url }}): move a screening threshold and count who gets caught, missed, and flagged by mistake.

<script src="{{ '/assets/js/balance.js' | relative_url }}" defer></script>
