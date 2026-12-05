// app-natif.js : ajouts propres a l'application (Android / iOS), charges avant
// tout le reste dans chaque page. Le site public n'est pas touche.
// Dans l'application : pas de bouton « Installer » (elle est deja installee).
// Les pages sont servies sans viewport-fit=cover (build-www.sh) : Android garde
// le contenu sous la barre d'etat et au-dessus de la barre de navigation.
(function () {
  var st = document.createElement("style");
  st.textContent = "#btnInstall{display:none!important}";
  (document.head || document.documentElement).appendChild(st);
})();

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

// Verset du jour en notification (regle Apple 4.2 : apporter plus que le site).
// A chaque ouverture, on programme les 30 prochains jours a 7 h 15 (heure du
// telephone), avec le meme verset que l'ecran d'accueil ce jour-la : meme
// liste VDD_CURATED, meme rotation, texte LSG 1910 tel qu'il est dans l'app.
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var LN = C.Plugins && C.Plugins.LocalNotifications;
  if (!LN) return;
  var HEURE = 7, MINUTE = 15, JOURS = 30, BASE_ID = 1000;

  function versetDuJour(d) {
    var jour = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    var L = VDD_CURATED.length;
    var e = VDD_CURATED[((jour % L) + L) % L];
    var bi = findBookIndex(e[0]);
    if (bi < 0) return null;
    var m = getBookData(bi);
    if (!m) return null;
    var t = String((m.get(e[1]) || [])[e[2] - 1] || "").replace(/^¶\s*/g, "").trim();
    if (!t) return null;
    return { ref: state.bible.books[bi].name + " " + e[1] + ":" + e[2], texte: t };
  }

  function programmer() {
    LN.checkPermissions().then(function (p) {
      if (p.display === "granted") return p;
      return LN.requestPermissions();
    }).then(function (p) {
      if (!p || p.display !== "granted") return;
      var annuler = [];
      for (var i = 0; i < JOURS + 5; i++) annuler.push({ id: BASE_ID + i });
      return LN.cancel({ notifications: annuler }).catch(function () {}).then(function () {
        var liste = [], maintenant = new Date();
        for (var k = 0; k < JOURS; k++) {
          var d = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + k, HEURE, MINUTE, 0);
          if (d <= maintenant) continue;
          var v = versetDuJour(d);
          if (!v) continue;
          liste.push({
            id: BASE_ID + k,
            title: "Verset du jour · " + v.ref,
            body: v.texte,
            largeBody: v.texte,
            schedule: { at: d, allowWhileIdle: true },
          });
        }
        if (liste.length) return LN.schedule({ notifications: liste });
      });
    }).catch(function () {});
  }

  // La Bible est chargee par app.v2.js : on attend qu'elle soit prete.
  var essais = 0;
  (function attendre() {
    try {
      if (typeof state !== "undefined" && state.bible && typeof VDD_CURATED !== "undefined") {
        programmer();
        return;
      }
    } catch (e) {}
    if (++essais < 120) setTimeout(attendre, 1000);
  })();
})();
