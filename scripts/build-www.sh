#!/usr/bin/env bash
# Construit www/ a partir du site public BMRCO/labible.app (meme contenu, meme
# texte LSG 1910, jamais modifie). Tout est embarque dans l'application : la
# lecture marche sans connexion des le premier lancement.
set -euo pipefail
SRC="${LABIBLE_SRC:-}"
if [ -z "$SRC" ]; then
  SRC="$(mktemp -d)/labible.app"
  git clone -q --depth 1 https://github.com/BMRCO/labible.app.git "$SRC"
fi
rm -rf www && mkdir www
# Fichiers du site, sans les scripts de generation ni les fichiers de verification
cp -a "$SRC"/. www/
rm -rf www/.git www/screenshots
find www -maxdepth 1 -regextype posix-extended \( -name '*.py' -o -name 'CLAUDE.md' -o -name '_headers' -o -name '_redirects' \
  -o -name 'sitemap.xml' -o -name 'robots.txt' -o -name 'google*.html' -o -name 'pinterest-*.html' \
  -o -name 'installer.html' -o -regex '.*/[0-9a-f]{32}\.txt' \) -delete
cp scripts/app-natif.js www/app-natif.js
# Dans l'application : pas de service worker (tout est deja sur l'appareil) et
# le petit script natif charge en premier dans chaque page HTML.
find www -name '*.html' -print0 | xargs -0 sed -i \
  -e 's#navigator.serviceWorker.register(#Promise.reject("app") \&\& navigator.serviceWorker.register(#' \
  -e 's#<head>#<head><script src="/app-natif.js"></script>#' \
  -e 's#,viewport-fit=cover##; s#, viewport-fit=cover##'
echo "www : $(find www -type f | wc -l) fichiers, $(du -sh www | cut -f1)"
