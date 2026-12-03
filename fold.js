/* Folds on a phone (#177, #178). Hand-written, no library, sending nothing anywhere. The build writes every fold
   open, so that without this script, and above about 600 px, nothing is hidden. On a phone the script closes them,
   opens the one an address points into, and gives each business problem in the index a control for its statement. */
(function () {
  'use strict';
  var root = document.querySelector('.radar');
  if (!root || !window.matchMedia) return;
  var phone = window.matchMedia('(max-width: 600px)');
  var folds = [].slice.call(root.querySelectorAll('details.radar-fold'));

  function reveal() {
    // An address that points into a closed fold opens it, so that a jump from "On this page" lands on something.
    var id = decodeURIComponent(window.location.hash.replace(/^#/, ''));
    var target = id && document.getElementById(id);
    var fold = target && target.closest('details.radar-fold');
    if (fold && !fold.open) { fold.open = true; target.scrollIntoView(); }
  }

  var made = false;
  function statements() {
    // In the business problems index a card's first sentence shows on a press of its own control.
    if (made) return;
    made = true;
    [].forEach.call(root.querySelectorAll('.radar-fold .radar-cards > li'), function (li, n) {
      var card = li.querySelector('.radar-card'), line = card && card.querySelector('.radar-sub');
      var title = card && card.querySelector('.radar-t');
      if (!line || !title) return;
      line.id = line.id || 'radar-line-' + n;
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'radar-toggle';
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-controls', line.id);
      button.setAttribute('aria-label', 'Statement of ' + title.textContent);
      button.addEventListener('click', function () {
        var open = li.classList.toggle('radar-said');
        button.setAttribute('aria-expanded', String(open));
      });
      li.classList.add('radar-folding');
      li.appendChild(button);
    });
  }

  function apply() {
    if (!phone.matches) { folds.forEach(function (d) { d.open = true; }); return; }
    folds.forEach(function (d) { d.open = false; });
    statements();
    reveal();
  }
  // Above 600 px a fold is a heading: a key that closes one opens it again, since no mouse could (#177).
  folds.forEach(function (d) { d.addEventListener('toggle', function () { if (!phone.matches && !d.open) d.open = true; }); });
  window.addEventListener('hashchange', reveal);
  apply();
})();
