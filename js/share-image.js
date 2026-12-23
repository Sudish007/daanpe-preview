// Share images (parity P-005): PNG pictures drawn in the visitor's browser on a canvas, from the
// colours of the site (CSS variables) and the details in the share dialog. Nothing is uploaded
// and nothing is requested from another server. The QR code is the one already on the page.
// Sizes: square 1080x1080, story 1080x1920, link preview 1200x630.
(function () {
  'use strict';
  var SIZES = {
    square: { w: 1080, h: 1080, m: 64, band: 128, title: 80, lines: 5, body: 40, qr: 320, side: false },
    story: { w: 1080, h: 1920, m: 72, band: 160, title: 92, lines: 8, body: 44, qr: 480, side: false },
    wide: { w: 1200, h: 630, m: 48, band: 96, title: 56, lines: 3, body: 32, qr: 240, side: true }
  };
  var sections = document.querySelectorAll('[data-share-images]');
  if (!sections.length) return;

  function canvasWorks() {
    try {
      var c = document.createElement('canvas');
      return !!(c.getContext && c.getContext('2d') && typeof c.toBlob === 'function' && typeof Path2D === 'function');
    } catch (e) {
      return false;
    }
  }
  function tok(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name);
    return v && v.trim() ? v.trim() : fallback;
  }
  // Breaks text into lines that fit; a word wider than the line is split by character.
  function wrap(ctx, text, maxW, maxLines) {
    var words = String(text).split(/\s+/).filter(Boolean);
    var lines = [];
    var line = '';
    function push(s) { lines.push(s); }
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var tryLine = line ? line + ' ' + w : w;
      if (ctx.measureText(tryLine).width <= maxW) { line = tryLine; continue; }
      if (line) push(line);
      line = '';
      while (ctx.measureText(w).width > maxW && w.length > 1) {
        var cut = w.length - 1;
        while (cut > 1 && ctx.measureText(w.slice(0, cut)).width > maxW) cut--;
        push(w.slice(0, cut));
        w = w.slice(cut);
      }
      line = w;
    }
    if (line) push(line);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(last + '\u2026').width > maxW) last = last.slice(0, -1);
      lines[maxLines - 1] = last + '\u2026';
    }
    return lines;
  }
  function pill(ctx, text, x, y, size, fill, ink, line, family) {
    ctx.font = '700 ' + size + 'px ' + family;
    var pad = Math.round(size * 0.5);
    var w = Math.ceil(ctx.measureText(text).width) + pad * 2;
    var h = Math.round(size * 1.7);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (line) { ctx.strokeStyle = line; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); }
    ctx.fillStyle = ink;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + pad, y + h / 2);
    ctx.textBaseline = 'alphabetic';
    return { w: w, h: h };
  }
  function drawQr(ctx, x, y, target) {
    var svg = document.querySelector('svg.qr-svg');
    var path = svg && svg.querySelector('.qr-fg');
    var vb = svg && svg.getAttribute('viewBox');
    if (!path || !vb) return 0;
    var dim = parseFloat(vb.split(/\s+/)[2]);
    var d = path.getAttribute('d');
    if (!dim || !d) return 0;
    var scale = Math.floor(target / dim);
    if (scale < 1) return 0;
    var size = dim * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = tok('--surface', 'Canvas');
    ctx.fillRect(0, 0, size, size);
    ctx.scale(scale, scale);
    ctx.fillStyle = tok('--ink', 'CanvasText');
    ctx.fill(new Path2D(d));
    ctx.restore();
    return size;
  }
  function draw(kind, data, omit) {
    var S = SIZES[kind];
    var canvas = document.createElement('canvas');
    canvas.width = S.w;
    canvas.height = S.h;
    var ctx = canvas.getContext('2d');
    var family = getComputedStyle(document.body).fontFamily || 'sans-serif';
    var bg = tok('--bg', 'Canvas');
    var ink = tok('--ink', 'CanvasText');
    var ink2 = tok('--ink-2', 'CanvasText');
    var accent = tok('--accent', 'CanvasText');
    var m = S.m;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S.w, S.h);
    // top band: brand on the accent colour, TEST and SAMPLE marks on the right
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, S.w, S.band);
    ctx.fillStyle = bg;
    ctx.font = '700 ' + Math.round(S.band * 0.42) + 'px ' + family;
    ctx.textBaseline = 'middle';
    ctx.fillText(data.brand, m, S.band / 2);
    ctx.textBaseline = 'alphabetic';
    var marks = [data.sample, data.test].filter(Boolean);
    var mx = S.w - m;
    var markSize = Math.round(S.band * 0.3);
    marks.forEach(function (label) {
      ctx.font = '700 ' + markSize + 'px ' + family;
      var w = Math.ceil(ctx.measureText(label).width) + Math.round(markSize);
      mx -= w;
      pill(ctx, label, mx, Math.round((S.band - markSize * 1.7) / 2), markSize, tok('--warn-bg', 'Canvas'), ink, tok('--warn-line', 'CanvasText'), family);
      mx -= 16;
    });
    var colW = S.w - m * 2 - (S.side ? S.qr + m : 0);
    var y = S.band + m;
    // category
    var catSize = Math.round(S.body * 0.9);
    var cp = pill(ctx, data.cat, m, y, catSize, tok('--accent-soft', 'Canvas'), accent, '', family);
    y += cp.h + Math.round(m * 0.6);
    // title
    ctx.fillStyle = ink;
    ctx.font = '700 ' + S.title + 'px ' + family;
    var lines = wrap(ctx, data.title, colW, S.lines);
    var lh = Math.round(S.title * 1.2);
    y += S.title;
    lines.forEach(function (ln) { ctx.fillText(ln, m, y); y += lh; });
    y += Math.round(m * 0.2);
    // goal bar: real numbers only, left out when the organiser or the sharer chooses
    if (data.nums && !omit) {
      ctx.fillStyle = ink;
      ctx.font = '700 ' + S.body + 'px ' + family;
      var nl = wrap(ctx, data.nums, colW, 2);
      nl.forEach(function (ln) { ctx.fillText(ln, m, y); y += Math.round(S.body * 1.3); });
      y += Math.round(S.body * 0.3);
      var barH = Math.round(S.body * 0.7);
      ctx.fillStyle = tok('--progress-bg', 'Canvas');
      ctx.fillRect(m, y, colW, barH);
      var pct = Math.max(0, Math.min(100, parseFloat(data.pct) || 0));
      ctx.fillStyle = tok('--progress', 'CanvasText');
      ctx.fillRect(m, y, Math.round(colW * pct / 100), barH);
      y += barH + Math.round(S.body * 1.1);
      ctx.fillStyle = ink2;
      ctx.font = '400 ' + Math.round(S.body * 0.9) + 'px ' + family;
      ctx.fillText(Math.round(pct) + '%', m, y);
    }
    // QR code with a one-line invitation
    var qx = S.side ? S.w - m - S.qr : S.w - m - S.qr;
    var qy = S.side ? S.band + Math.round((S.h - S.band - S.qr) / 2) : S.h - m - S.qr;
    var drawn = drawQr(ctx, qx, qy, S.qr);
    if (drawn) {
      ctx.fillStyle = ink2;
      ctx.font = '400 ' + Math.round(S.body * 0.9) + 'px ' + family;
      var sw = S.side ? drawn : S.w - m * 2 - drawn - m;
      var sl = wrap(ctx, data.scan, sw, 3);
      var sy = S.side ? qy + drawn + Math.round(S.body * 1.2) : S.h - m - drawn + Math.round(S.body);
      var sx = S.side ? qx : m;
      if (S.side) sy = Math.min(sy, S.h - m);
      sl.forEach(function (ln) { ctx.fillText(ln, sx, sy); sy += Math.round(S.body * 1.2); });
    }
    return canvas;
  }
  function toBlob(canvas) {
    return new Promise(function (resolve) { canvas.toBlob(function (b) { resolve(b); }, 'image/png'); });
  }
  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var fam = getComputedStyle(document.body).fontFamily || 'sans-serif';
    return Promise.all([document.fonts.load('700 40px ' + fam), document.fonts.load('400 40px ' + fam)]).catch(function () {}).then(function () { return document.fonts.ready; }).catch(function () {});
  }
  function slugOf() {
    var m = /\/c\/([a-z0-9-]+)/.exec(location.pathname);
    return m ? m[1] : 'fundraiser';
  }

  Array.prototype.forEach.call(sections, function (sec) {
    var live = sec.querySelector('[data-img-live]');
    var unsupported = sec.querySelector('[data-img-unsupported]');
    var omitBox = sec.querySelector('[data-img-omit]');
    var dlg = sec.closest('dialog');
    var buttons = sec.querySelectorAll('[data-img]');
    function attr(k) { return sec.getAttribute('data-img-' + k) || ''; }
    function say(text) { if (live) live.textContent = text; }
    if (!canvasWorks()) {
      if (unsupported) unsupported.hidden = false;
      return;
    }
    var data = { title: attr('title'), cat: attr('cat'), nums: attr('nums'), pct: attr('pct'), test: attr('test'), sample: attr('sample'), brand: attr('brand'), scan: attr('scan') };
    function make(kind) {
      return fontsReady().then(function () { return toBlob(draw(kind, data, !!(omitBox && omitBox.checked))); });
    }
    function fileName(kind) { return 'daanpe-' + slugOf() + '-' + kind + '.png'; }
    function download(blob, name) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    }
    function caption() {
      var msg = dlg ? dlg.querySelector('[data-msg]') : null;
      var tags = dlg ? dlg.querySelector('[data-tags]') : null;
      var text = (msg && msg.value ? msg.value : data.title).trim();
      var h = tags && tags.value ? tags.value.trim() : '';
      return text + (h ? '\n' + h : '') + '\n' + attr('ig');
    }
    function canShareFiles() {
      try {
        return typeof navigator.canShare === 'function' && typeof navigator.share === 'function' && typeof File === 'function' &&
          navigator.canShare({ files: [new File(['x'], 'a.png', { type: 'image/png' })] });
      } catch (e) {
        return false;
      }
    }
    var shareFiles = canShareFiles();
    function shareImage(kind, text) {
      return make(kind).then(function (blob) {
        if (!blob) { say(attr('m-fail')); return; }
        var file = new File([blob], fileName(kind), { type: 'image/png' });
        return navigator.share({ files: [file], title: data.title, text: text || '' }).then(function () { say(attr('m-shared')); }, function (err) {
          if (err && err.name === 'AbortError') return;
          say(attr('m-fail'));
        });
      });
    }
    Array.prototype.forEach.call(buttons, function (btn) {
      var kind = btn.getAttribute('data-img');
      var li = btn.parentNode;
      if (kind === 'share' && !shareFiles) return;
      li.hidden = false;
      btn.addEventListener('click', function () {
        say('');
        if (kind === 'share') { shareImage('square'); return; }
        if (kind === 'instagram') {
          var cap = caption();
          var copied = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(cap).then(function () { return true; }, function () { return false; }) : Promise.resolve(false);
          if (shareFiles) {
            copied.then(function () { return shareImage('story', cap); });
            return;
          }
          Promise.all([make('story'), copied]).then(function (r) {
            if (!r[0]) { say(attr('m-fail')); return; }
            download(r[0], fileName('story'));
            say(r[1] ? attr('m-ig-done') : attr('m-ig-nocopy'));
          });
          return;
        }
        make(kind).then(function (blob) {
          if (!blob) { say(attr('m-fail')); return; }
          download(blob, fileName(kind));
          say(attr('m-made'));
        });
      });
    });
  });
})();
