/* The radar inside the host's WordPress shell (#88). Their script is linked live; this is ours.
   It sets the classes their inline script sets on their own pages, and works the menu and the
   header on scroll when their script did not run (it runs only on their own domain). */
(function () {
  var root = document.documentElement;
  root.classList.remove("no-js", "loading");
  root.classList.add("loaded");
  window.addEventListener("load", function () { root.classList.add("finished"); });
  document.addEventListener("DOMContentLoaded", function () {
    if (window.jQuery) return; // their script ran and does all of this itself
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
