# Herczeg Games

A magyar nyelvű családi játékportál a [games.herczeg.cc](https://games.herczeg.cc/) címen fut. A [Brainrot Defense](https://games.herczeg.cc/brainrot-defense/) forrása a [saját repositoryjában](https://github.com/vherczeg/brainrot-defense) található.

## Kiadás

A `brainrot-defense.sha` a játék kiadásra kiválasztott, teljes commitazonosítója a játék `main` ágáról. Új játékverzióhoz ezt a fájlt kell módosítani egy PR-ban. A portál `main` ágára kerülő módosítás ellenőrzést és automatikus publikálást indít, ha a `GAMES_PUBLISH_ENABLED` repository-változó értéke `true`. Ez a változó a DNS és HTTPS beállításának befejezésekor kapcsolható be.

A workflow a játék tesztjei után `VITE_BASE_PATH=/brainrot-defense/` beállítással készíti el az éles buildet. A portál a `site/` mappából, a játék a buildből kerül a közös Pages artifactba. A gyökérben lévő `release.json` megadja az éles játék commitját.

Kézi kiadáshoz indítsd a **Build and publish Herczeg Games** workflow-t a portál `main` ágáról. Egyszeri visszaállításhoz add meg egy előző kiadás teljes játék-SHA-ját a `brainrot_sha` mezőben. Tartós visszaállításhoz állítsd vissza a `brainrot-defense.sha` fájlt is egy PR-ban. A portál változtatása külön Git reverttel állítható vissza. A visszaállítás után ellenőrizd az olyan mentések betöltését, amelyek újabb játékverzióval készültek.

## Játékok hozzáadása

Adj egy új kártyát a `site/index.html` katalógusához, és egészítsd ki a workflow build- és összeszerelési lépéseit. Minden játék külön URL-előtagot, service worker-hatókört, cache-nevet és böngészős adatbázisnevet kapjon. Az új játék forrása a saját repositoryjában marad.

## Mentések

A Brainrot Defense a böngésző IndexedDB-tárában tartja a profilokat. Másik domainről vagy böngészőből a játék beépített JSON-exportjával és importjával hozhatók át. A forgalmazott artifact csak a portál fájljait és a játék buildjét tartalmazza.

## BigNumCalc

A [BigNumCalc](https://games.herczeg.cc/bignumcalc/) statikus, magyar–angol demó; a kipróbált v0.3 privát fejlesztői forrásból készült v0.3.1 build található a `site/bignumcalc/` mappában. Ez a projekt első, kisméretű kiadási artifactja; a szerkeszthető fejlesztői forrás külön, privát csomagban marad. A fájlok csak a BigNumCalc buildet tartalmazzák, a portál összeállítása azokat változtatás nélkül másolja. A relatív asset URL-ek és manifest a `/bignumcalc/` útvonalon működnek; a worker saját hatókörrel és cache-előtaggal rendelkezik. A Brainrot SHA változatlan. Az új kártya és build eltávolításához kizárólag a BigNumCalc integrációs commitot kell visszavonni. DNS-változtatás nem szükséges.

## Az utolsó komp

A [magyar kiadás](https://games.herczeg.cc/lastferry/) statikus csomagja a `site/lastferry/` mappában van. A forrás privát repóban marad. A pontos alapcommitot és a build beállításait a csomag `release.json` fájlja rögzíti. A játék forrásából Node.js 24 alatt az `npm ci`, majd a `VITE_TEST_GOOSE=1 npm run build -- --base /lastferry/` állítja elő a csomagot. Az éles kiadásban bekapcsolt libajutalom 500 aranyat ad.

Az offline service worker a `/lastferry/` hatókörhöz tartozik, a mentések a böngészőben maradnak. Másik címről a Mentések panel exportálás és importálás műveleteivel vihetők át.

A magyar kártyagomb a `?lang=hu` paramétert adja át, az [angol játéklink](https://games.herczeg.cc/lastferry/?lang=en) a `?lang=en` paramétert használja. A játékban a Beállítások menüben lehet nyelvet váltani. A két nyelv egy URL-előtagot, service workert és mentéstárat használ.
