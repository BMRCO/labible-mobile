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

// Bouton « Écouter » d'un verset : la WebView d'Android n'a pas la synthese
// vocale du navigateur (window.speechSynthesis), alors le bouton disparaissait.
// Dans l'application, on la remplace par la voix du telephone (plugin
// TextToSpeech), avec la meme interface : app.v2.js n'est pas modifie.
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var TTS = C.Plugins && C.Plugins.TextToSpeech;
  if (!TTS || ("speechSynthesis" in window && window.speechSynthesis && window.speechSynthesis.getVoices)) return;
  function Utterance(t) { this.text = t; this.lang = "fr-FR"; this.rate = 1; this.onend = null; this.onerror = null; }
  var ss = {
    speaking: false,
    getVoices: function () { return []; },
    cancel: function () { ss.speaking = false; TTS.stop().catch(function () {}); },
    speak: function (u) {
      ss.speaking = true;
      TTS.speak({ text: u.text, lang: u.lang || "fr-FR", rate: u.rate || 1, pitch: 1, volume: 1, category: "playback" })
        .then(function () { ss.speaking = false; if (u.onend) u.onend(); })
        .catch(function (e) { ss.speaking = false; if (u.onerror) u.onerror(e); });
    },
  };
  window.SpeechSynthesisUtterance = Utterance;
  window.speechSynthesis = ss;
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

// Bible audio : dans l'application, un chapitre qui existe en fichier audio
// (release « audio-lsg » du bot, liste audio_chapitres.json) est lu par un
// lecteur audio, et non par la video YouTube : il continue ecran eteint et se
// commande depuis l'ecran de verrouillage. Sinon, la video YouTube reste.
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var BOT = "https://raw.githubusercontent.com/BMRCO/bible-telegram-bot/main/";
  var REL = "https://github.com/BMRCO/bible-telegram-bot/releases/download/audio-lsg/";
  var MS = C.Plugins && C.Plugins.MediaSession;

  function demarrer() {
    var ecran = document.getElementById("ecran");
    if (!ecran) return;
    var fichiers = {}, enCours = false;
    fetch(BOT + "audio_chapitres.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) { fichiers = j || {}; remplacer(); })
      .catch(function () {});

    function etat(s) { if (MS) MS.setPlaybackState({ playbackState: s }).catch(function () {}); }

    function remplacer() {
      if (enCours) return;
      var iframe = ecran.querySelector("iframe");
      var cle = decodeURIComponent((location.hash || "").slice(1));
      if (!iframe || !cle || !fichiers[cle]) return;
      enCours = true;
      var titre = (document.getElementById("lecteurTitre") || {}).textContent || cle;
      var a = document.createElement("audio");
      a.controls = true; a.autoplay = true; a.preload = "auto";
      a.style.cssText = "position:absolute;left:0;right:0;bottom:12px;width:94%;margin:auto";
      a.src = REL + fichiers[cle];
      ecran.innerHTML = '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:600 20px Georgia,serif;color:#e9d9a6;text-align:center;padding:0 16px">'
        + titre.replace(/[<>&]/g, "") + "</div>";
      ecran.appendChild(a);
      enCours = false;
      if (MS) {
        MS.setMetadata({ title: titre, artist: "LaBible.app", album: "Bible Louis Segond 1910",
          artwork: [{ src: location.origin + "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" }] }).catch(function () {});
        MS.setActionHandler({ action: "play" }, function () { a.play(); }).catch(function () {});
        MS.setActionHandler({ action: "pause" }, function () { a.pause(); }).catch(function () {});
        MS.setActionHandler({ action: "nexttrack" }, function () { var b = document.getElementById("btnSuiv"); if (b && !b.disabled) b.click(); }).catch(function () {});
        MS.setActionHandler({ action: "previoustrack" }, function () { var b = document.getElementById("btnPrec"); if (b && !b.disabled) b.click(); }).catch(function () {});
      }
      a.addEventListener("play", function () { etat("playing"); });
      a.addEventListener("pause", function () { etat("paused"); });
      a.addEventListener("ended", function () {
        etat("paused");
        // chapitre suivant, comme une lecture continue
        var b = document.getElementById("btnSuiv"); if (b && !b.disabled) b.click();
      });
    }
    new MutationObserver(remplacer).observe(ecran, { childList: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();
