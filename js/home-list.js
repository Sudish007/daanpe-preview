// Home block 3: loads up to 6 live fundraisers from /api/search?limit=6.
// Empty result -> empty-state text. Failure -> a quiet line plus a link to the browse page.
// All text comes from data-* attributes rendered (and escaped) by the server; DOM is built with
// textContent only, so campaign text can never inject markup.
(function () {
  'use strict';
  var box = document.getElementById('home-list');
  if (!box) return;
  var d = box.dataset;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function link(href, text, cls) {
    var a = el('a', cls, text);
    a.setAttribute('href', href);
    return a;
  }
  function clear() { while (box.firstChild) box.removeChild(box.firstChild); }

  function showEmpty() {
    clear();
    var wrap = el('div', 'empty');
    wrap.appendChild(el('strong', '', d.emptyTitle));
    wrap.appendChild(document.createTextNode(d.emptyBody + ' '));
    wrap.appendChild(link(d.startHref, d.emptyCta));
    box.appendChild(wrap);
  }
  function showError() {
    clear();
    var p = el('p', 'quiet');
    p.appendChild(document.createTextNode(d.error + ' '));
    p.appendChild(link(d.browseHref, d.errorLink));
    box.appendChild(p);
  }
  function showList(items) {
    clear();
    var grid = el('div', 'list-grid c3');
    items.forEach(function (it) {
      var card = el('article', 'card result');
      var tags = el('p', 'tags');
      function tag(text, cls) {
        tags.appendChild(el('span', 'tag' + (cls ? ' ' + cls : ''), text));
        tags.appendChild(document.createTextNode(' '));
      }
      if (it.sample) tag(d.tSample, 'neutral');
      tag(String(it.categoryLabel || ''));
      if (it.verifiedNgo) tag(d.tVerified, 'ok');
      if (it.test) tag(d.tTest, 'neutral');
      card.appendChild(tags);
      var h = el('h3');
      h.appendChild(link(String(it.url || '#'), String(it.title || '')));
      card.appendChild(h);
      if (it.byline) card.appendChild(el('p', 'muted mb-0', String(it.byline)));
      var bar = el('div', 'progress');
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', '100');
      bar.setAttribute('aria-valuenow', String(Number(it.percent) || 0));
      bar.setAttribute('aria-label', d.tProgress);
      var fill = el('i');
      // The width comes from a fixed class (w-0 ... w-100), never from an inline style.
      fill.className = /^w-(?:[0-9]|[1-9][0-9]|100)$/.test(String(it.barClass)) ? String(it.barClass) : 'w-0';
      bar.appendChild(fill);
      var wrap = el('div');
      wrap.appendChild(bar);
      wrap.appendChild(el('p', 'small mt-2 mb-0', String(it.summary || '')));
      card.appendChild(wrap);
      grid.appendChild(card);
    });
    box.appendChild(grid);
    var more = el('p', 'mt-4');
    more.appendChild(link(d.browseHref, d.seeAll));
    box.appendChild(more);
  }

  box.appendChild(el('p', 'quiet', d.loading));
  fetch(d.searchUrl, { headers: { Accept: 'application/json' } })
    .then(function (r) {
      if (!r.ok) throw new Error('bad status');
      return r.json();
    })
    .then(function (data) {
      var items = data && Array.isArray(data.items) ? data.items : null;
      if (!items) throw new Error('bad shape');
      if (items.length === 0) showEmpty();
      else showList(items);
    })
    .catch(showError);
})();
