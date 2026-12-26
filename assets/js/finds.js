/*
 * Discoveries in the home-page cortex.
 *
 * cortex.js announces each thing a visitor does ("cortex:find" events). This
 * file keeps what has been found (in localStorage), shows a quiet count in the
 * console under the cortex, a short message for each new find, and a list of
 * what is still out there.
 */
(function () {
  "use strict";

  var btn = document.querySelector("[data-cortex-finds]");
  var list = document.querySelector("[data-cortex-finds-list]");
  var toast = document.querySelector("[data-cortex-find-toast]");
  var countEl = document.querySelector("[data-cortex-finds-count]");
  if (!btn || !list || !toast || !countEl) return;

  var KEY = "cortex-finds";
  var coarse = false;
  try {
    coarse = window.matchMedia("(hover: none), (pointer: coarse)").matches;
  } catch (e) {}

  var FINDS = [
    { id: "spike", name: "Action potential", what: "You made a neuron fire.", hint: coarse ? "Tap a neuron." : "Click a neuron." },
    {
      id: "chain",
      name: "Propagation",
      what: "One spike carried on through at least three more cells.",
      hint: "Find a signal that keeps traveling."
    },
    {
      id: "inhibition",
      name: "Inhibition",
      what: "An inhibitory cell held its neighbor quiet.",
      hint: "Watch what the blue-gray pulses do."
    },
    {
      id: "bridge",
      name: "Crosstalk",
      what: "A signal crossed from one network into another.",
      hint: "Follow a signal out of its own color."
    },
    {
      id: "storm",
      name: "Storm",
      what: "Every cell fired at once, and inhibition could not hold it back.",
      hint: "Press and hold, then let go."
    },
    {
      id: "types",
      name: "Field guide",
      what: "You met every type of cell here.",
      hint: "Rest the pointer on the cells to learn their names.",
      fineOnly: true
    },
    {
      id: "disinhibition",
      name: "Disinhibition",
      what: "A bipolar cell quieted an inhibitory cell, freeing the cells it was holding back.",
      rare: true
    }
  ].filter(function (f) {
    return !(f.fineOnly && coarse);
  });

  var found = {};
  try {
    (JSON.parse(window.localStorage.getItem(KEY)) || []).forEach(function (id) {
      found[id] = 1;
    });
  } catch (e) {}

  function save() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(Object.keys(found)));
    } catch (e) {}
  }

  function tally() {
    var have = 0;
    var total = 0;
    var rare = 0;
    FINDS.forEach(function (f) {
      if (f.rare) {
        if (found[f.id]) rare++;
        return;
      }
      total++;
      if (found[f.id]) have++;
    });
    return { have: have, total: total, rare: rare };
  }

  function esc(text) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  }

  function render() {
    var t = tally();
    countEl.textContent = t.have + " / " + t.total + (t.rare ? " +" + t.rare : "");
    var items = FINDS.filter(function (f) {
      return !f.rare || found[f.id];
    })
      .map(function (f) {
        return found[f.id]
          ? '<li class="is-found"><div><b>' + esc(f.name) + (f.rare ? " (rare)" : "") + "</b><span>" + esc(f.what) + "</span></div></li>"
          : "<li><div><b>Not found yet</b><span>" + esc(f.hint) + "</span></div></li>";
      })
      .join("");
    list.innerHTML =
      '<p class="cortex-finds-title">' +
      (t.have === t.total ? "All found" : "Things to find") +
      "</p><ul>" +
      items +
      "</ul>" +
      (t.have === t.total
        ? '<p class="cortex-finds-next"><a href="/play/">Now try holding it in balance</a>' +
          // The tuning page needs room and a pointer, so it is only offered where it works.
          (coarse ? "" : '<br><a href="/lab/">Or open the lab and retune this network</a>') +
          "</p>"
        : "") +
      (t.have || t.rare ? '<button class="cortex-finds-reset" type="button" data-cortex-finds-reset>Start over</button>' : "");
  }

  // ---- Messages: one at a time ----

  var queue = [];
  var showing = false;

  function next() {
    var f = queue.shift();
    if (!f) {
      showing = false;
      return;
    }
    showing = true;
    toast.innerHTML = "<b>" + esc(f.name) + ".</b> " + esc(f.what);
    toast.classList.add("is-shown");
    btn.classList.add("is-new");
    window.setTimeout(function () {
      toast.classList.remove("is-shown");
      btn.classList.remove("is-new");
      window.setTimeout(next, 450);
    }, 3800);
  }

  window.addEventListener("cortex:find", function (e) {
    var f = null;
    FINDS.forEach(function (item) {
      if (item.id === e.detail) f = item;
    });
    if (!f || found[f.id]) return;
    found[f.id] = 1;
    save();
    render();
    if (window.siteAudio && window.siteAudio.tick) window.siteAudio.tick();
    queue.push(f);
    var t = tally();
    if (!f.rare && t.have === t.total) {
      queue.push({
        name: "All " + t.total + " found",
        what: t.rare ? "That is everything this network does." : "That is nearly everything this network does. One rare thing is left."
      });
    }
    if (!showing) next();
  });

  // ---- The list ----

  function open(value) {
    list.hidden = !value;
    btn.setAttribute("aria-expanded", value ? "true" : "false");
    if (btn.parentNode) btn.parentNode.classList.toggle("is-listing", !!value);
  }

  btn.addEventListener("click", function () {
    open(list.hidden);
  });

  list.addEventListener("click", function (e) {
    if (!e.target.hasAttribute || !e.target.hasAttribute("data-cortex-finds-reset")) return;
    found = {};
    save();
    render();
    // The pressed button is gone now: close the list and hand focus back to the count.
    open(false);
    btn.focus();
    try {
      window.dispatchEvent(new CustomEvent("cortex:finds-reset"));
    } catch (err) {}
  });

  document.addEventListener("click", function (e) {
    if (list.hidden || btn.contains(e.target) || list.contains(e.target)) return;
    open(false);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !list.hidden) {
      open(false);
      btn.focus();
    }
  });

  render();
  btn.hidden = false;
})();
