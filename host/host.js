/* The radar inside the host's WordPress shell (#88, #198). Their script is not loaded; this is ours.
   It sets the classes their scripts set on their own pages, and works the menu and the header on scroll. */
(function () {
  var root = document.documentElement;
  root.classList.remove("no-js", "loading");
  root.classList.add("loaded");
  window.addEventListener("load", function () { root.classList.add("finished"); });
  document.addEventListener("DOMContentLoaded", function () {
    var toggle = document.querySelector(".jsNavToggle"), last = window.scrollY;
    if (toggle) toggle.addEventListener("click", function () {
      var open = root.classList.toggle("state-c-nav--nav-open");
      var label = toggle.querySelector(".jsToggleTextLabel");
      if (label) label.textContent = open ? "Close menu" : "Menu";
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    function scrolled() {
      var y = window.scrollY, top = y <= 0;
      root.classList.toggle("state-c-header--scroll-at-top", top);
      root.classList.toggle("state-c-header--scroll-not-at-top", !top);
      root.classList.toggle("state-c-header--scroll-up", !top && y < last);
      last = y;
    }
    window.addEventListener("scroll", scrolled, { passive: true });
    scrolled();
  });
})();
