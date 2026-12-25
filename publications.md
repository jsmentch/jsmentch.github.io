---
layout: page
title: Publications
permalink: /publications/
description: >-
  Papers by Jeff Mentch with one-sentence summaries, BibTeX entries, and links to the matching project pages, plus a recorded talk and a master's thesis.
image: /assets/img/share/publications.jpg
era1: /1.0/#publications
era2: /2.0/#publications
---

<link rel="stylesheet" href="{{ '/assets/css/publications.css' | relative_url }}">

{%- assign papers = site.data.publications.papers | sort: "date" | reverse -%}
{%- assign others = site.data.publications.other | sort: "year" | reverse -%}
{%- assign bibfields = "title,journal,booktitle,howpublished,volume,number,pages,month,year,doi,url" | split: "," -%}
{%- assign lb = "{" -%}
{%- assign rb = "}" -%}
{%- assign has_note = false %}

<div class="pubs motion-reveal" data-pubs>
<p class="lead">Papers are listed newest first. Each paper’s title opens the publisher’s page in a new tab. Under it are a one-sentence summary, a link to the project page on this site, and a BibTeX entry to copy.</p>
<h2 id="papers">Papers</h2>
<ul class="pubs-list" role="list">
{%- for p in papers -%}
{%- assign proj = site.projects | where: "url", p.project | first -%}
{%- assign b = p.bibtex -%}
{%- capture bibauthors -%}{%- for a in p.authors -%}{{ a.family }}, {{ a.given }}{%- unless forloop.last %} and {% endunless -%}{%- endfor -%}{%- endcapture %}
<li class="pub" id="pub-{{ p.key }}" data-pub="{{ p.key }}">
<p class="pub-year">{{ p.year }}</p>
<div class="pub-body">
<h3 class="pub-title"><a href="{{ p.url }}" target="_blank" rel="noopener noreferrer">{{ p.title | escape }}<span class="visually-hidden"> (opens in a new tab)</span></a></h3>
<p class="pub-authors">{%- for a in p.authors -%}{%- unless forloop.first -%}{%- if forloop.last -%}{%- if p.authors.size > 2 -%}, and {% else %} and {% endif -%}{%- else -%}, {% endif -%}{%- endunless -%}{%- if a.me -%}<strong class="pub-me">{{ a.given }} {{ a.family }}</strong>{%- else -%}{{ a.given }} {{ a.family }}{%- endif -%}{%- endfor -%}</p>
<p class="pub-venue"><em>{{ p.venue }}</em>{%- if p.volume %} {{ p.volume }}{%- if p.issue -%}({{ p.issue }}){%- endif -%}{%- endif -%}{%- if p.pages -%}, {% unless p.volume %}pp. {% endunless %}{{ p.pages }}{%- endif -%}{%- if p.article_number -%}, article {{ p.article_number }}{%- endif -%}{%- if p.status -%}, {{ p.status }}{%- endif -%}{%- if p.role %} <span class="pub-role">{{ p.role }}</span>{%- endif -%}</p>
<p class="pub-summary">{{ p.summary | escape }}</p>
<div class="pub-actions">
{%- if proj %}
<a class="pub-project" href="{{ proj.url | relative_url }}">Project page<span class="visually-hidden">: {{ proj.title | escape }}</span></a>
{%- endif %}
<button type="button" class="pub-copy" data-pub-copy hidden>Copy BibTeX<span class="visually-hidden"> for {{ p.title | escape }}</span></button>
<span class="pub-status" data-pub-status role="status" aria-live="polite"></span>
</div>
<details class="pub-bibtex" data-pub-details>
<summary>BibTeX<span class="visually-hidden"> for {{ p.title | escape }}</span></summary>
<pre><code data-pub-bibtex>@{{ b.type }}{{ lb }}{{ p.key }},
  author = {{ lb }}{{ bibauthors | escape }}{{ rb }}{%- for n in bibfields -%}{%- if b[n] -%},
  {{ n }} = {{ lb }}{{ b[n] | escape }}{{ rb }}{%- endif -%}{%- endfor %}
{{ rb }}</code></pre>
{%- if p.record_title -%}
{%- assign has_note = true %}
<p class="pub-note">The publisher’s record gives this title as “{{ p.record_title | escape }}”. The BibTeX entry matches the record.</p>
{%- endif %}
</details>
</div>
</li>
{%- endfor %}
</ul>
<p class="pubs-source">Titles, author lists, and volume and page details come from the Crossref record for each DOI, and from the Computer Vision Foundation open-access page for the ICCV paper.{% if has_note %} Where a title shown here differs from its record, a note under that entry’s BibTeX says so.{% endif %}</p>
<h2 id="talks-and-theses">Talks and theses</h2>
<ul class="pubs-list" role="list">
{%- for o in others -%}
{%- assign proj = site.projects | where: "url", o.project | first %}
<li class="pub" id="pub-{{ o.key }}">
<p class="pub-year">{{ o.year }}</p>
<div class="pub-body">
<h3 class="pub-title">{{ o.heading | escape }}</h3>
<p class="pub-summary">{{ o.summary | escape }}</p>
<div class="pub-actions">
{%- if proj %}
<a class="pub-project" href="{{ proj.url | relative_url }}">Project page<span class="visually-hidden">: {{ proj.title | escape }}</span></a>
{%- endif -%}
{%- for l in o.links %}
<a class="pub-project" href="{{ l.url }}" target="_blank" rel="noopener noreferrer">{{ l.label | escape }}<span class="visually-hidden"> (opens in a new tab)</span></a>
{%- endfor %}
</div>
</div>
</li>
{%- endfor %}
</ul>
</div>

<script src="{{ '/assets/js/publications.js' | relative_url }}" defer></script>
