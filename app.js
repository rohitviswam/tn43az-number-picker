/* TN 43 AZ number picker — all state lives in this file, nothing goes online. */
(function () {
  'use strict';

  var DATA = (window.PLATE_DATA || { meta: {}, plates: [] });
  var PLATES = DATA.plates;
  var TOTAL = PLATES.length;
  // Rohit's favourites, best first. Counts in the copy come from here and from
  // TOTAL, so changing the published range never leaves a stale number on screen.
  var PICKS = PLATES.filter(function (p) { return p.t > 0; })
    .sort(function (x, y) { return x.t - y.t; });
  var STORE_KEY = 'tn43az.saved.v1';
  var PAGE = 48;               // cards added at a time — keeps phones responsive

  /* ------------------------------------------------------------ elements */
  var el = {
    tabs: document.querySelectorAll('.tab'),
    filters: document.getElementById('filters'),
    savedActions: document.getElementById('savedActions'),
    grid: document.getElementById('grid'),
    more: document.getElementById('more'),
    moreBtn: document.getElementById('moreBtn'),
    moreNote: document.getElementById('moreNote'),
    count: document.getElementById('count'),
    empty: document.getElementById('empty'),
    savedCount: document.getElementById('savedCount'),
    q: document.getElementById('q'),
    qClear: document.getElementById('qClear'),
    fNoEight: document.getElementById('fNoEight'),
    fFancy: document.getElementById('fFancy'),
    reset: document.getElementById('reset'),
    copySaved: document.getElementById('copySaved'),
    clearSaved: document.getElementById('clearSaved'),
    toast: document.getElementById('toast'),
    toTop: document.getElementById('toTop')
  };

  var view = 'top';
  var shown = PAGE;

  /* --------------------------------------------------------- saved list */
  var KNOWN = {};
  PLATES.forEach(function (p) { KNOWN[p.n] = true; });

  function loadSaved() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      // Drop anything no longer in the list -- a number saved before the
      // published range changed would otherwise be counted on the Saved tab
      // without a card ever appearing for it.
      return arr.filter(function (n) { return typeof n === 'string' && KNOWN[n]; });
    } catch (e) { return []; }
  }
  function persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch (e) { /* private mode */ }
  }
  var saved = loadSaved();
  persist();                   // write the pruned list straight back
  var isSaved = function (n) { return saved.indexOf(n) !== -1; };

  /* ------------------------------------------------- reading it out loud */
  var ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
    'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
    'eighteen', 'nineteen'];
  var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

  function words(n) {
    if (n < 20) return ONES[n];
    var t = Math.floor(n / 10), o = n % 10;
    return TENS[t] + (o ? '-' + ONES[o] : '');
  }

  function sayIt(num) {
    var a = +num.slice(0, 2), b = +num.slice(2);
    if (b === 0) return words(a) + ' hundred';
    if (b < 10) return words(a) + ' oh ' + words(b);
    return words(a) + ' ' + words(b);
  }

  /* ------------------------------------------------------------ filtering */
  function pick(name) {
    var hit = document.querySelector('input[name="' + name + '"]:checked');
    return hit ? hit.value : '';
  }

  function visible() {
    if (view === 'top') return PICKS.slice();
    if (view === 'saved') {
      return saved.map(function (n) {
        for (var i = 0; i < TOTAL; i++) if (PLATES[i].n === n) return PLATES[i];
        return null;
      }).filter(Boolean);
    }

    var q = el.q.value.replace(/\D/g, '');
    var grp = pick('grp');
    var list = PLATES.filter(function (p) {
      if (q && p.n.indexOf(q) === -1) return false;
      if (el.fNoEight.checked && p.e > 0) return false;
      if (el.fFancy.checked && p.s < 20) return false;
      if (grp && p.g.indexOf(grp) === -1) return false;
      return true;
    });

    if (pick('sort') === 'num') list.sort(function (x, y) { return +x.n - +y.n; });
    else list.sort(function (x, y) { return y.s - x.s || +x.n - +y.n; });
    return list;
  }

  /* ------------------------------------------------------------ rendering */
  var IND = '<span class="plate-ind">' +
    '<svg width="13" height="9" viewBox="0 0 13 9" aria-hidden="true">' +
    '<rect width="13" height="3" fill="#ff9933"/>' +
    '<rect y="3" width="13" height="3" fill="#fff"/>' +
    '<rect y="6" width="13" height="3" fill="#138808"/></svg>' +
    '<span>IND</span></span>';

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function sumTag(d) {
    if (d === 22) return '<span class="tag good">Adds to 22 — best</span>';
    if (d === 31) return '<span class="tag">Adds to 31</span>';
    return '<span class="tag warn">Adds to 13</span>';
  }

  function cardHTML(p) {
    var on = isSaved(p.n);
    var cls = 'card' + (on ? ' is-saved' : '') + (p.t > 0 && view === 'top' ? ' is-pick' : '');
    return '<article class="' + cls + '">' +
      (p.t > 0 && view === 'top' ? '<span class="rank">Pick no. ' + p.t + '</span>' : '') +
      '<div class="plate">' + IND +
        '<span class="plate-txt">' +
          '<span class="plate-pre">TN 43 AZ</span>' +
          '<span class="plate-num">' + p.n + '</span>' +
        '</span>' +
      '</div>' +
      '<p class="say">Say it: <strong>' + sayIt(p.n) + '</strong></p>' +
      (p.w && view === 'top' ? '<p class="why-line">' + esc(p.w) + '</p>' : '') +
      '<div class="tags">' +
        '<span class="tag">' + esc(p.f) + '</span>' +
        sumTag(p.d) +
        (p.e === 0 ? '<span class="tag good">No 8</span>'
                   : '<span class="tag warn">Has ' + (p.e > 1 ? p.e + ' eights' : 'an 8') + '</span>') +
      '</div>' +
      '<button type="button" class="star" data-num="' + p.n + '" aria-pressed="' + on + '" ' +
        'aria-label="' + (on ? 'Remove TN 43 AZ ' + p.n + ' from your list'
                             : 'Save TN 43 AZ ' + p.n + ' to your list') + '">' +
        (on ? '★' : '☆') +
      '</button>' +
    '</article>';
  }

  function emptyHTML() {
    if (view === 'saved') {
      return '<p class="empty-big">Your list is empty</p>' +
        '<p>Tap the ☆ on any number and it will be kept here for you.</p>' +
        '<button type="button" class="btn" data-goto="top">See Rohit\'s best ' + PICKS.length + '</button>';
    }
    return '<p class="empty-big">Nothing matches</p>' +
      '<p>That is a few too many things at once. Try switching one off.</p>' +
      '<button type="button" class="btn" data-reset="1">Show all ' + TOTAL + ' again</button>';
  }

  function countText(n) {
    if (view === 'top') return 'Rohit\'s <b>' + PICKS.length + '</b> favourites, his best one first.';
    if (view === 'saved') {
      return n === 1 ? 'You have kept <b>1</b> number.' : 'You have kept <b>' + n + '</b> numbers.';
    }
    if (n === TOTAL) return 'All <b>' + TOTAL + '</b> numbers.';
    return '<b>' + n + '</b> of ' + TOTAL + ' numbers match.';
  }

  function render() {
    var list = visible();

    el.filters.hidden = view !== 'all';
    el.savedActions.hidden = !(view === 'saved' && list.length > 0);
    el.qClear.hidden = !el.q.value;
    el.savedCount.textContent = saved.length;
    el.count.innerHTML = list.length ? countText(list.length) : '';

    if (!list.length) {
      el.grid.innerHTML = '';
      el.more.hidden = true;
      el.empty.innerHTML = emptyHTML();
      el.empty.hidden = false;
      return;
    }

    el.empty.hidden = true;
    var slice = list.slice(0, shown);
    el.grid.innerHTML = slice.map(cardHTML).join('');

    var left = list.length - slice.length;
    el.more.hidden = left <= 0;
    if (left > 0) {
      el.moreBtn.textContent = 'Show ' + Math.min(PAGE, left) + ' more';
      el.moreNote.textContent = slice.length + ' of ' + list.length + ' shown';
    }
  }

  /* --------------------------------------------------------------- toast */
  var toastTimer;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    requestAnimationFrame(function () { el.toast.classList.add('is-on'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove('is-on');
      setTimeout(function () { el.toast.hidden = true; }, 220);
    }, 2200);
  }

  /* --------------------------------------------------------------- events */
  function refresh() { shown = PAGE; render(); }

  function setView(next) {
    view = next;
    shown = PAGE;
    Array.prototype.forEach.call(el.tabs, function (t) {
      var on = t.dataset.view === next;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', String(on));
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    render();
  }

  Array.prototype.forEach.call(el.tabs, function (t) {
    t.addEventListener('click', function () { setView(t.dataset.view); });
  });

  el.moreBtn.addEventListener('click', function () {
    var first = el.grid.children.length;
    shown += PAGE;
    render();
    var card = el.grid.children[first];
    if (card) card.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });

  function toggleSave(btn) {
    var num = btn.dataset.num;
    var i = saved.indexOf(num);
    var on = i === -1;

    if (on) { saved.push(num); toast('Saved TN 43 AZ ' + num); }
    else { saved.splice(i, 1); toast('Removed TN 43 AZ ' + num); }
    persist();
    el.savedCount.textContent = saved.length;

    // In the shortlist a removed number has to disappear, so rebuild there.
    // Everywhere else, touch only this card: a full rebuild would throw away
    // the reader's scroll position part-way down a long list.
    if (view === 'saved') { render(); return; }

    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', (on ? 'Remove TN 43 AZ ' + num + ' from your list'
                                       : 'Save TN 43 AZ ' + num + ' to your list'));
    btn.textContent = on ? '\u2605' : '\u2606';
    var card = btn.closest('.card');
    if (card) card.classList.toggle('is-saved', on);
  }

  el.grid.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('.star') : null;
    if (btn) toggleSave(btn);
  });

  el.empty.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('button') : null;
    if (!b) return;
    if (b.dataset.goto) setView(b.dataset.goto);
    if (b.dataset.reset) resetFilters();
  });

  function resetFilters() {
    el.q.value = '';
    el.fNoEight.checked = false;
    el.fFancy.checked = false;
    var any = document.querySelector('input[name="grp"][value=""]');
    if (any) any.checked = true;
    var byScore = document.querySelector('input[name="sort"][value="score"]');
    if (byScore) byScore.checked = true;
    refresh();
  }

  el.reset.addEventListener('click', resetFilters);
  el.q.addEventListener('input', refresh);
  el.qClear.addEventListener('click', function () { el.q.value = ''; el.q.focus(); refresh(); });
  [el.fNoEight, el.fFancy].forEach(function (c) { c.addEventListener('change', refresh); });
  document.querySelectorAll('input[name="grp"],input[name="sort"]').forEach(function (r) {
    r.addEventListener('change', refresh);
  });

  el.clearSaved.addEventListener('click', function () {
    if (!saved.length) return;
    saved = [];
    persist();
    toast('Your list is empty again');
    render();
  });

  el.copySaved.addEventListener('click', function () {
    if (!saved.length) return;
    var text = 'TN 43 AZ — numbers I like\n\n' + saved.map(function (n, i) {
      return (i + 1) + '. TN 43 AZ ' + n + '  (' + sayIt(n) + ')';
    }).join('\n');

    function done() { toast('Copied — paste it into WhatsApp'); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);     // iOS needs an explicit range
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (ok) done(); else toast('Could not copy on this phone');
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  });

  /* ------------------------------------------------------- back to top */
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      el.toTop.classList.toggle('is-on', window.scrollY > 900);
      ticking = false;
    });
  }, { passive: true });

  el.toTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ----------------------------------------------------------------- go */
  function stampCounts() {
    var top = document.getElementById('topCount');
    var all = document.getElementById('allCount');
    if (top) top.textContent = PICKS.length;
    if (all) all.textContent = TOTAL;
    Array.prototype.forEach.call(document.querySelectorAll('.js-total'), function (n) {
      n.textContent = TOTAL;
    });
  }

  if (!TOTAL) {
    el.count.textContent = 'The number list could not be loaded.';
  } else {
    stampCounts();
    render();
  }
})();
