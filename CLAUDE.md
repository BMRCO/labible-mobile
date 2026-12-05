# LaBible.app : application Android et iOS

Application Capacitor (identifiant `app.labible`) qui embarque le site
BMRCO/labible.app : la Bible Louis Segond 1910 (domaine public), gratuite.

## Regles

1. **Ne JAMAIS modifier le contenu biblique.** `www/` est reconstruit a chaque
   build depuis le depot du site (`scripts/build-www.sh`) ; on n'y corrige rien.
2. La marque est toujours « LaBible.app », jamais un nom personnel. Contact :
   labibleapp@gmail.com.
3. Le depot est **public** : aucune cle, aucun keystore, aucun mot de passe,
   aucun certificat. Les secrets de signature sont crees et colles par BC dans
   GitHub (ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS,
   ANDROID_KEY_PASSWORD ; pour iOS, plus tard).
4. Les ajouts propres a l'application vont dans `scripts/app-natif.js` (charge
   dans chaque page de www/), jamais dans le site.
5. Apple (regle 4.2) : l'application doit apporter plus que le site : lecture
   hors ligne complete, notification du verset du jour, audio des chapitres
   qui continue ecran eteint.
6. Rien n'est publie sur une boutique sans l'accord de BC (nom, description,
   captures).
7. Commits avec l'adresse noreply de BMRCO. Apres chaque push, verifier sur le
   depot distant.

## Construire

- GitHub Actions `Android` : APK de test (artefact) a chaque push ; AAB signe
  si les secrets existent.
- En local : Node 24, `npm ci`, `bash scripts/build-www.sh`, `npx cap sync`.
