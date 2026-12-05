// app-natif.js : ajouts propres a l'application (Android / iOS), charges avant
// tout le reste dans chaque page. Le site public n'est pas touche.
(function () {
  // Sur le site, /lsg/genese/1 est servi par 1.html (adresses sans extension).
  // Dans l'application, les fichiers sont sur l'appareil : on ajoute .html.
  function local(href) {
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin) return null;
      var p = u.pathname;
      if (p === "/" || /\.[a-z0-9]+$/i.test(p)) return null;
      return p.replace(/\/$/, "") + ".html" + u.search + u.hash;
    } catch (e) { return null; }
  }
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || a.target === "_blank") return;
    var u;
    try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (u.origin !== location.origin) {
      // liens externes (YouTube, Telegram...) : dans le navigateur du telephone
      e.preventDefault();
      window.open(u.href, "_system");
      return;
    }
    var n = local(a.href);
    if (n) { e.preventDefault(); location.href = n; }
  }, true);
})();
