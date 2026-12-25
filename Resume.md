---
layout: page
title: Resume
permalink: /resume/
description: >-
  Resume of Jeff Mentch: data scientist with a PhD in Speech and Hearing Bioscience and Technology and 7+ years of applied machine learning on multimodal data.
image: /assets/img/share/resume.jpg
---

<link rel="stylesheet" href="{{ '/assets/css/resume.css' | relative_url }}">

<div class="resume motion-reveal">

<p class="lead">Data scientist · applied ML, modeling, and data-driven insights · Cambridge, MA</p>

<div class="hero-actions resume-actions">
<a href="{{ site.resume_pdf | relative_url }}" class="btn btn-primary" target="_blank" rel="noopener noreferrer">Download the PDF</a>
<a href="mailto:{{ site.email }}" class="btn btn-ghost">Email me</a>
</div>

<h2 id="summary">Summary</h2>

<p>Data scientist with a PhD in Speech and Hearing Bioscience and Technology and 7+ years of experience applying machine learning, statistical modeling, and experimentation to large-scale multimodal datasets. Skilled in predictive modeling, feature engineering, and end-to-end analytical workflows using Python and modern ML frameworks.</p>

<h2 id="experience">Experience</h2>

<section class="resume-role">
<header>
<h3>Doctoral Researcher</h3>
<p class="resume-place">MIT Senseable Intelligence Group / Harvard SHBT Program · Cambridge, MA</p>
<p class="resume-dates">Sep 2019 – Sep 2025</p>
</header>
<ul>
<li>Built and evaluated large-scale predictive models (280M+ fits across 171 participants), applying statistical validation techniques to quantify performance and identify robust patterns in complex real-world datasets. In review at <em>eLife</em>. <a class="resume-more" href="{{ '/projects/naturalistic-encoding/' | relative_url }}">See the project</a></li>
<li>Co-developed Image2Reverb, an end-to-end conditional GAN translating RGB images into acoustic impulse responses; trained on 11K+ image-audio pairs of 265 spaces, evaluated with T60 error and a 31-expert perceptual study. ICCV 2021. <a class="resume-more" href="{{ '/projects/image2reverb/' | relative_url }}">See the project</a></li>
<li>Built reusable multimodal feature extraction pipelines across visual, audio, motion, and semantic feature spaces that standardized downstream ML workflows across multiple projects and reduced analysis setup time. <a class="resume-more" href="{{ '/projects/neuroscout-feature-visualizer/' | relative_url }}">See the project</a></li>
<li>Identified condition-specific shifts in multimodal encoding across perceptual hierarchies in the brain, turning high-dimensional neuroimaging model outputs into interpretable evidence about sensory information processing.</li>
<li>Developed and deployed a web-based annotation platform to flexibly label audiovisual movie stimuli for downstream neuroimaging, behavioral, and ML research projects, adopted by the lab and collaborators across institutions. <a class="resume-more" href="{{ '/projects/neuroscout-feature-visualizer/' | relative_url }}">See the project</a></li>
<li>Engineered a pediatric speech dataset for a $30K public ML competition, building preprocessing and feature extraction pipelines for anonymized child audio recordings that generated 315 submissions and a top AUROC of 0.97. <a class="resume-more" href="{{ '/projects/pediatric-speech-dataset/' | relative_url }}">See the project</a></li>
<li>Collaborated, coordinated, and communicated across cross-functional, multidisciplinary, and multi-institutional research project teams, including the supervision and mentorship of 3 research assistants.</li>
</ul>
</section>

<section class="resume-role">
<header>
<h3>Lab Manager</h3>
<p class="resume-place">MIT, Kanwisher Lab / Dartmouth College, Robertson Lab · Cambridge, MA and Hanover, NH</p>
<p class="resume-dates">Sep 2017 – Jul 2019</p>
</header>
<ul>
<li>Designed an end-to-end VR eye-tracking data collection and analysis pipeline, integrating 360° images, high-resolution gaze tracking, and ML-based salience modeling, to identify potential behavioral biomarkers of autism. <em>Scientific Reports</em>, 2020. <a class="resume-more" href="{{ '/projects/naturalistic-gaze-salience/' | relative_url }}">See the project</a></li>
<li>Led nationwide data collection efforts across 20+ sites, standardizing acquisition protocols and ensuring data quality.</li>
<li>Coordinated behavioral, pharmacology, and EEG studies, supporting data collection and analysis for 2 published projects investigating measurable autism-relevant markers of visual perception. <a class="resume-more" href="{{ '/projects/gaba-binocular-rivalry-j-neurosci/' | relative_url }}"><em>J Neurosci</em>, 2019</a> <a class="resume-more" href="{{ '/projects/binocular-rivalry-eeg-current-biology/' | relative_url }}"><em>Current Biology</em>, 2019</a></li>
</ul>
</section>

<section class="resume-role">
<header>
<h3>Graduate Researcher</h3>
<p class="resume-place">Dartmouth College, Bregman Media Labs · Hanover, NH</p>
<p class="resume-dates">Sep 2015 – Sep 2017</p>
</header>
<ul>
<li>Developed a quantitative modeling framework linking naturalistic music stimuli to human neural responses, leveraging a large-scale audio corpus (8k+ music clips) to study how complex acoustic features relate to perceptual representations. <a class="resume-more" href="{{ '/projects/dartmouth-thesis-naturalistic-music/' | relative_url }}">See the project</a></li>
</ul>
</section>

<section class="resume-role">
<header>
<h3>Clinical Research Coordinator</h3>
<p class="resume-place">Abington Neurological Associates · Willow Grove, PA</p>
<p class="resume-dates">Sep 2014 – Aug 2015</p>
</header>
<ul>
<li>Coordinated Phase II/III Alzheimer’s IND trials, managing participants, study documentation, and regulatory compliance. <a class="resume-more" href="{{ '/projects/alzheimers-clinical-trials-abington/' | relative_url }}">See the project</a></li>
</ul>
</section>

<h2 id="education">Education</h2>

<section class="resume-role">
<header>
<h3>PhD, Speech and Hearing Bioscience and Technology (SHBT)</h3>
<p class="resume-place">Harvard University · Cambridge, MA · GPA 4.0/4.0</p>
<p class="resume-dates">Feb 2026</p>
</header>
</section>

<section class="resume-role">
<header>
<h3>MA, Digital Musics</h3>
<p class="resume-place">Dartmouth College · Hanover, NH</p>
<p class="resume-dates">Jun 2017</p>
</header>
</section>

<section class="resume-role">
<header>
<h3>BS, Biology; minor in Music Technology</h3>
<p class="resume-place">The Pennsylvania State University · University Park, PA · Dean’s List</p>
<p class="resume-dates">May 2014</p>
</header>
</section>

<h2 id="skills">Skills</h2>

<dl class="resume-skills">
<div><dt>Programming</dt><dd>Python, SQL, MATLAB, bash</dd></div>
<div><dt>ML and statistics</dt><dd>Predictive modeling, regression, classification, statistical testing, cross-validation, hypothesis testing, experimental design, feature engineering</dd></div>
<div><dt>Frameworks</dt><dd>PyTorch, scikit-learn, pandas, NumPy, SciPy</dd></div>
<div><dt>Libraries and tools</dt><dd>Git, Docker, Linux, Slurm</dd></div>
</dl>

</div>
