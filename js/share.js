// Share row: copy link (with an aria-live confirmation), native share where available.
// WhatsApp is a plain link and needs no script. Without a clipboard the link field is shown.
(function () {
  'use strict';
  // Same encoding as src/domain/share-text.ts fillPattern: every value is URL-encoded.
  function fill(pattern, text, url, subject) {
    var enc = encodeURIComponent;
    return pattern
      .replace('{textUrl}', function () { return enc(text + '\n' + url); })
      .replace('{text}', function () { return enc(text); })
      .replace('{url}', function () { return enc(url); })
      .replace('{subject}', function () { return enc(subject); });
  }
  // The share dialog: a native <dialog> (focus trap, Esc and focus return come from the browser).
  // Editing the message or hashtags rewrites every channel link.
  function initDialog(row, say) {
    var openBtn = row.querySelector('[data-share-open]');
    var dlg = row.querySelector('[data-share-dialog]');
    if (!openBtn || !dlg || typeof dlg.showModal !== 'function') return;
    var msg = dlg.querySelector('[data-msg]');
    var tags = dlg.querySelector('[data-tags]');
    var ctx = dlg.querySelector('[data-ctx]');
    var live = dlg.querySelector('[data-dlive]');
    var links = dlg.querySelectorAll('a[data-ch]');
    var subject = dlg.getAttribute('data-subject') || '';
    function refresh() {
      var text = (msg.value || '').trim();
      var h = (tags.value || '').trim();
      if (h) text = text + '\n' + h;
      Array.prototype.forEach.call(links, function (a) {
        a.setAttribute('href', fill(a.getAttribute('data-pat'), text, a.getAttribute('data-link'), subject));
      });
    }
    function copy(link, done) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(function () { live.textContent = done; }, function () { live.textContent = row.getAttribute('data-copy-fail') || ''; });
      } else {
        live.textContent = row.getAttribute('data-copy-fail') || '';
      }
    }
    openBtn.hidden = false;
    openBtn.addEventListener('click', function () {
      live.textContent = '';
      dlg.showModal();
    });
    ctx.addEventListener('change', function () {
      var v = dlg.getAttribute('data-msg-' + ctx.value);
      if (v) msg.value = v;
      refresh();
    });
    msg.addEventListener('input', refresh);
    tags.addEventListener('input', refresh);
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      Array.prototype.forEach.call(dlg.querySelectorAll('[data-touch-only]'), function (li) { li.hidden = false; });
    }
    Array.prototype.forEach.call(links, function (a) {
      if (a.hasAttribute('data-copy-first')) {
        a.addEventListener('click', function () { copy(a.getAttribute('data-link'), row.getAttribute('data-messenger-copied') || ''); });
      }
    });
    var copyBtn = dlg.querySelector('[data-dcopy]');
    if (copyBtn) copyBtn.addEventListener('click', function () { copy(copyBtn.getAttribute('data-link'), row.getAttribute('data-copied') || ''); });
    refresh();
  }
  // Print buttons: the QR block prints alone (body class), the poster prints as it is. Browsers offer "Save as PDF" in the print dialog.
  Array.prototype.forEach.call(document.querySelectorAll('[data-print]'), function (btn) {
    if (typeof window.print !== 'function') return;
    btn.hidden = false;
    btn.addEventListener('click', function () {
      var only = btn.getAttribute('data-print') === 'qr';
      if (only) document.body.classList.add('print-qr');
      window.onafterprint = function () { document.body.classList.remove('print-qr'); };
      window.print();
    });
  });
  var rows = document.querySelectorAll('[data-share]');
  Array.prototype.forEach.call(rows, function (row) {
    var url = row.getAttribute('data-url') || '';
    var title = row.getAttribute('data-title') || '';
    var copyBtn = row.querySelector('[data-copy]');
    var nativeBtn = row.querySelector('[data-native]');
    var live = row.querySelector('[data-live]');
    var field = row.querySelector('[data-url-field]');
    var label = copyBtn ? copyBtn.textContent : '';
    var timer = null;
    function say(text) {
      if (live) live.textContent = text;
    }
    function showField() {
      if (!field) return;
      field.hidden = false;
      field.focus();
      field.select();
    }
    if (copyBtn) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        copyBtn.hidden = false;
        copyBtn.addEventListener('click', function () {
          navigator.clipboard.writeText(url).then(
            function () {
              copyBtn.textContent = row.getAttribute('data-copied') || label;
              say(row.getAttribute('data-copied') || '');
              if (timer) clearTimeout(timer);
              timer = setTimeout(function () {
                copyBtn.textContent = label;
              }, 3000);
            },
            function () {
              say(row.getAttribute('data-copy-fail') || '');
              showField();
            }
          );
        });
      } else {
        showField();
        if (field) field.hidden = false;
      }
    }
    var shortBtn = row.querySelector('[data-copy-short]');
    var shortField = row.querySelector('[data-short-field]');
    if (shortBtn && shortField && navigator.clipboard && navigator.clipboard.writeText) {
      shortBtn.hidden = false;
      shortBtn.addEventListener('click', function () {
        navigator.clipboard.writeText(shortField.value).then(
          function () {
            say(row.getAttribute('data-copied') || '');
          },
          function () {
            say(row.getAttribute('data-copy-fail') || '');
            shortField.focus();
            shortField.select();
          }
        );
      });
    }
    initDialog(row, say);
    if (nativeBtn && navigator.share) {
      nativeBtn.hidden = false;
      nativeBtn.addEventListener('click', function () {
        navigator.share({ title: title, url: url }).catch(function () {});
      });
    }
  });
  // Milestone chips: open the share dialog with the milestone message. Without script or dialog support the chip is a plain link to the share buttons.
  Array.prototype.forEach.call(document.querySelectorAll('[data-milestone-share]'), function (chip) {
    chip.addEventListener('click', function (e) {
      var target = document.getElementById('share');
      var open = target && target.querySelector('[data-share-open]');
      var dlg = target && target.querySelector('[data-share-dialog]');
      var ctx = dlg && dlg.querySelector('[data-ctx]');
      if (!open || open.hidden || !ctx) return;
      e.preventDefault();
      ctx.value = 'milestone';
      ctx.dispatchEvent(new Event('change'));
      open.click();
    });
  });
  // Copy buttons next to read-only text (dashboard Promote tab). Without a clipboard the button stays hidden and the text can be selected by hand.
  Array.prototype.forEach.call(document.querySelectorAll('[data-copy-text]'), function (btn) {
    var source = document.getElementById(btn.getAttribute('data-copy-text'));
    var live = btn.closest('[data-copy-block]') && btn.closest('[data-copy-block]').querySelector('[data-copy-live]');
    if (!source || !navigator.clipboard || !navigator.clipboard.writeText) return;
    btn.hidden = false;
    btn.addEventListener('click', function () {
      navigator.clipboard.writeText(source.value).then(
        function () { if (live) live.textContent = btn.getAttribute('data-copied') || ''; },
        function () { if (live) live.textContent = btn.getAttribute('data-copy-fail') || ''; source.focus(); source.select(); }
      );
    });
  });
})();
