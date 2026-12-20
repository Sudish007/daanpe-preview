// Share row: copy link (with an aria-live confirmation), native share where available.
// WhatsApp is a plain link and needs no script. Without a clipboard the link field is shown.
(function () {
  'use strict';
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
    if (nativeBtn && navigator.share) {
      nativeBtn.hidden = false;
      nativeBtn.addEventListener('click', function () {
        navigator.share({ title: title, url: url }).catch(function () {});
      });
    }
  });
})();
