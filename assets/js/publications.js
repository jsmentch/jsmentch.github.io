/* Publications page: the "Copy BibTeX" buttons. The entries are rendered by
   Liquid in publications.md from _data/publications.yml, and each BibTeX entry
   sits in a <details> block, so the page reads the same without this file.
   The buttons start hidden and are shown here. */
(function () {
  "use strict";

  var root = document.querySelector("[data-pubs]");
  if (!root) return;

  var HOLD_MS = 2500; // how long "Copied" stays up
  var COPIED = "Copied";
  var FAILED = "Could not copy. The entry is open below and selected.";

  var entries = [];
  var byKey = {};
  var copies = 0;
  var last = { key: null, ok: null, method: null };

  // The text that goes on the clipboard: Unix line ends, no trailing spaces,
  // no blank lines around the entry, and one final newline.
  function clean(text) {
    var out = String(text == null ? "" : text)
      .replace(/\r\n?/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/^\s+|\s+$/g, "");
    return out ? out + "\n" : "";
  }

  // Reads one entry of the shape this page writes (one field per line, values
  // in braces) into plain data. Returns null if the text is not an entry.
  function parse(text) {
    var lines = clean(text).split("\n");
    var head = /^@([A-Za-z]+)\{([^,\s]+),$/.exec(lines[0] || "");
    if (!head) return null;
    var fields = {};
    var order = [];
    for (var i = 1; i < lines.length; i += 1) {
      var m = /^\s*([A-Za-z]+)\s*=\s*\{(.*)\},?$/.exec(lines[i]);
      if (!m) continue;
      fields[m[1]] = m[2];
      order.push(m[1]);
    }
    return { type: head[1], key: head[2], fields: fields, order: order };
  }

  function selectText(node) {
    if (!window.getSelection || !document.createRange) return false;
    try {
      var range = document.createRange();
      range.selectNodeContents(node);
      var selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      return true;
    } catch (e) {
      return false;
    }
  }

  // For browsers or contexts without the async clipboard: copy from a
  // temporary off-screen field.
  function legacyCopy(text, returnFocus) {
    if (!document.body || typeof document.execCommand !== "function") return false;
    var field = document.createElement("textarea");
    var ok = false;
    field.value = text;
    field.setAttribute("readonly", "");
    field.setAttribute("aria-hidden", "true");
    field.setAttribute("tabindex", "-1");
    field.style.position = "fixed";
    field.style.top = "0";
    field.style.left = "-9999px";
    field.style.opacity = "0";
    document.body.appendChild(field);
    try {
      field.focus();
      field.select();
      if (field.setSelectionRange) field.setSelectionRange(0, text.length);
      ok = !!document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(field);
    if (returnFocus && typeof returnFocus.focus === "function") {
      try {
        returnFocus.focus();
      } catch (e2) {}
    }
    return ok;
  }

  function clearStatus(entry) {
    if (entry.timer) {
      window.clearTimeout(entry.timer);
      entry.timer = null;
    }
    entry.status.textContent = "";
    entry.el.removeAttribute("data-pub-state");
  }

  // Shows the outcome for one entry. Everything visible changes here, so the
  // test hook can drive it without touching the clipboard.
  function finish(entry, ok, method) {
    clearStatus(entry);
    last = { key: entry.key, ok: ok, method: method };
    if (ok) {
      copies += 1;
      entry.el.setAttribute("data-pub-state", "copied");
      entry.status.textContent = COPIED;
      entry.timer = window.setTimeout(function () {
        entry.timer = null;
        clearStatus(entry);
      }, HOLD_MS);
    } else {
      entry.el.setAttribute("data-pub-state", "failed");
      if (entry.details) entry.details.open = true;
      selectText(entry.code);
      entry.status.textContent = FAILED;
    }
  }

  function copy(entry) {
    var text = clean(entry.code.textContent);
    var clipboard = window.navigator && window.navigator.clipboard;
    var pending = null;
    if (clipboard && typeof clipboard.writeText === "function") {
      try {
        pending = clipboard.writeText(text);
      } catch (e) {
        pending = null;
      }
    }
    if (pending && typeof pending.then === "function") {
      pending.then(
        function () {
          finish(entry, true, "clipboard");
        },
        function () {
          var ok = legacyCopy(text, entry.button);
          finish(entry, ok, ok ? "execCommand" : "none");
        }
      );
      return;
    }
    var ok = legacyCopy(text, entry.button);
    finish(entry, ok, ok ? "execCommand" : "none");
  }

  var nodes = root.querySelectorAll("[data-pub]");
  for (var i = 0; i < nodes.length; i += 1) {
    (function (el) {
      var entry = {
        key: el.getAttribute("data-pub"),
        el: el,
        button: el.querySelector("[data-pub-copy]"),
        code: el.querySelector("[data-pub-bibtex]"),
        status: el.querySelector("[data-pub-status]"),
        details: el.querySelector("[data-pub-details]"),
        timer: null
      };
      if (!entry.key || !entry.button || !entry.code || !entry.status) return;
      entries.push(entry);
      byKey[entry.key] = entry;
      entry.button.addEventListener("click", function () {
        copy(entry);
      });
      entry.button.hidden = false;
      entry.button.removeAttribute("hidden");
    })(nodes[i]);
  }

  function state() {
    var keys = [];
    var statuses = {};
    var open = {};
    var visible = 0;
    for (var j = 0; j < entries.length; j += 1) {
      var entry = entries[j];
      keys.push(entry.key);
      statuses[entry.key] = entry.status.textContent;
      open[entry.key] = !!(entry.details && entry.details.open);
      if (!entry.button.hidden) visible += 1;
    }
    return {
      count: entries.length,
      keys: keys,
      buttons: visible,
      copies: copies,
      last: { key: last.key, ok: last.ok, method: last.method },
      statuses: statuses,
      open: open
    };
  }

  window.publicationsTest = {
    state: state,
    // The exact text the button copies for one entry, or null.
    bibtex: function (key) {
      return byKey[key] ? clean(byKey[key].code.textContent) : null;
    },
    // That entry read into { type, key, fields, order }, or null.
    entry: function (key) {
      return byKey[key] ? parse(byKey[key].code.textContent) : null;
    },
    // The real path, the same as pressing the button. The outcome lands in
    // state() once the clipboard answers.
    copy: function (key) {
      if (!byKey[key]) return false;
      copy(byKey[key]);
      return true;
    },
    // Shows the copied (or, with ok === false, the failed) outcome at once,
    // without touching the clipboard.
    simulate: function (key, ok) {
      if (!byKey[key]) return null;
      finish(byKey[key], ok !== false, "simulated");
      return state();
    },
    // What the timer does when "Copied" expires, for every entry, now.
    clear: function () {
      for (var j = 0; j < entries.length; j += 1) clearStatus(entries[j]);
      return state();
    },
    clean: clean,
    parse: parse
  };
})();
