/* Opens the host's menu on a narrow screen; the host's own script is not loaded on these pages. */
(function () {
  var nav = document.getElementById("nav"), burger = document.getElementById("burger");
  if (nav && burger) burger.addEventListener("click", function () { nav.classList.toggle("open"); });
})();
