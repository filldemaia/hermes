# Hermes

**Catàleg audiovisual de produccions catalanes.** Descobreix pel·lícules i sèries
amb **idioma original català**, excloent-ne les produccions estrangeres doblades, i
consulta on pots veure-les legalment. Hermes també permet reproduir contingut de
drets lliures que tinguis al disc.

## Estat del projecte

Hermes 2 replanteja l'experiència al voltant del descobriment d'obres originals catalanes i l'accés directe a les fonts legals. Manté la base SQLite, l'autenticació, els comptes, el progrés i les llistes de la versió anterior.

- **Disseny renovat**: portada cinematogràfica, quatre destinacions de navegació adaptables, icones de contorn/plenes al mòbil, cerca, filtres i graella completa, fitxes amb accés directe a 3Cat, controls coherents i mode de moviment reduït.
- **Catàleg complet**: les fitxes sense pòster no desapareixen del catàleg; els filtres i l'ordre es mantenen a la URL. Les pàgines tenen ordre determinista i reintent.
- **Reproductor**: només per a arxius de drets lliures disponibles al servidor; accés per URL directa, controls de reproducció, pistes, progrés i peticions Range validades.
- **Proves**: suite Node/SQLite i comprovacions Chromium en mòbil, tauleta, mode horitzontal i escriptori; test de vídeo sintètic silenciós, sense reproduir contingut protegit.

- **Accés amb Google:** implementat i provat amb identitats simulades; pendent de configurar un client OAuth real. L'accés local continua disponible.
- **Criptografia postquàntica:** preparació del TLS híbrid i comprovador inclosos; pendent de verificar la negociació real entre el navegador, Cloudflare i l'origen. [Guia postquàntica](docs/post-quantum.md).

## Què fa

- **Catàleg TMDb sincronitzat**: sincronitza les pel·lícules i sèries amb idioma original català, amb títols, sinopsi, pòsters i fons. Es redescobreixen noves obres diàriament i es revisen regularment les fitxes i els proveïdors.
- **Fitxes retirades de TMDb:** es conserven les dades i llistes personals, s'amaga la disponibilitat antiga i es reintenta la verificació al cap de set dies.
- **Disponibles a 3Cat:** selecció i pàgina completa de les fonts directes recents, amb cerca de títols sense accents i cap doblatge estranger.
- **On veure-ho**: només enllaços directes verificats a les plataformes amb àudio original en català. La resta de dades són indicis interns, no opcions de visionament.
- **Reproducció de contingut lliure**: els títols marcats com a `is_free` amb un fitxer local es reprodueixen al reproductor integrat (àudio alternatiu via remux ffmpeg, subtítols incrustats, velocitats, dreceres de teclat...).
- **Animació:** la preferència d'anime existent es conserva, però mai incorpora obres estrangeres doblades.
- **Comptes locals**: perfils amb contrasenya (scrypt), llista personal, continuació de reproducció i preferències; sessions de servidor amb cookies HttpOnly i reautenticació en canvis sensibles. Vegeu [seguretat i desplegament](docs/security.md).
- **Accés amb Google opcional**: OpenID Connect amb el SDK oficial, sense vinculació automàtica de comptes ni emmagatzematge de tokens de Google.
- **PWA**: instal·lable al mòbil amb icona pròpia i càrrega offline bàsica.

## Stack

| Capa | Tecnologia |
|------|------------|
| Backend | Node.js (22 o superior) + TypeScript + Express |
| Base de dades | SQLite (better-sqlite3, WAL) |
| Metadades | [The Movie Database (TMDb)](https://www.themoviedb.org/) API v3 |
| Transcodificació | ffmpeg/ffprobe (remux per a àudio alternatiu) |
| Frontend | SPA vanilla JS (sense frameworks) + Service Worker |
| Proxy | Nginx (vegeu `deploy/hermes.conf`) |
| Servei | systemd (vegeu `deploy/hermes.service`) |

## Posada en marxa

Requisits: Node.js 22 o superior, npm i ffmpeg. Exemple per a una instal·lació nova en un entorn local; no sobreescriviu un `.env` existent ni hi publiqueu secrets.

```bash
# 1. Dependències (Debian/Ubuntu)
npm ci
sudo apt install ffmpeg sqlite3

# 2. Variables d'entorn: només si encara no existeix .env
(umask 077; set -C; cat > .env <<'EOF'
HOST=127.0.0.1
PORT=3000
DB_PATH=./data/hermes.db
REMUX_DIR=./data/remux
TMDB_API_KEY=LA_TEVA_CLAU
EOF
)

# 3. Base de dades + catàleg
npm run db:init
npm run build && npm start
# El sincronitzador TMDb corre en segon pla: originals en català primer,
# després enriquiment (providers, detalls) i fonts externes (3Cat).

# 4. Proves (en un altre terminal)
npm test
```

Obriu `http://127.0.0.1:3000` al navegador. Per omplir el catàleg cal una clau de TMDb vàlida.

Les proves automàtiques s'executen amb GitHub Actions. També es proven navegació, paginació, comptes de prova i reproducció en Chromium: `node scripts/ui-smoke.cjs`, `node scripts/ui-direct-smoke.cjs`, `node scripts/ui-auth-smoke.cjs` i `node scripts/ui-player-smoke.cjs` (Playwright local). `scripts/ui-live-preview.cjs` és una comprovació opcional de maquetació amb metadades públiques de producció, sense comptes ni reproducció externa.

### Desplegament en producció

La configuració pressuposa que el projecte està instal·lat a `/opt/hermes`, existeix l'usuari de servei `hermes` i aquest té accés d'escriptura al directori de dades. Els directoris de la base de dades i remux han de correspondre a aquesta instal·lació.

Abans d'actualitzar, feu una còpia de seguretat de la base de dades; llegiu [seguretat i desplegament](docs/security.md). Els comptes existents amb contrasenya es conserven, però caldrà tornar a iniciar sessió. Configureu HTTPS i el proxy de confiança seguint la guia. L'accés amb Google és opcional i només es mostra amb un client OAuth web configurat; vegeu [la configuració de Google](docs/security.md#accés-opcional-amb-google).

```bash
cp deploy/hermes.service /etc/systemd/system/
cp deploy/hermes-backup.service deploy/hermes-backup.timer /etc/systemd/system/
cp deploy/hermes.conf /etc/nginx/sites-available/hermes
ln -sf /etc/nginx/sites-available/hermes /etc/nginx/sites-enabled/hermes
systemctl daemon-reload
systemctl enable --now hermes hermes-backup.timer
nginx -t && systemctl reload nginx
```

El backup diari (03:30) fa un snapshot consistent de la BD a
`/opt/hermes/data/backups/` i en conserva 14 dies.

## Estructura

```
src/
  index.ts           # API REST + estàtics + streaming
  db.ts              # Esquema + consultes (catàleg, progrés, llista, preferències)
  auth.ts            # Perfils, sessions i contrasenyes (scrypt)
  google-auth.ts     # OpenID Connect amb Google, opcional
  catalog/
    sync.ts          # Sincronitzador TMDb (descobriment + enriquiment)
    sources.ts       # Fonts de "on veure-ho" (adaptador 3Cat)
  lib/
    ffmpeg.ts        # Pistes, subtítols i remux d'àudio alternatiu
    srt.ts           # Conversió SRT → WebVTT
public/
  index.html, app.js, style.css, sw.js, manifest.webmanifest, icones
deploy/
  hermes.service, hermes.conf, backup-db.sh, hermes-backup.{service,timer}
```

## Enllaços verificats

Hermes mostra només enllaços directes a fitxes amb àudio català confirmat per la font oficial. Les dades regionals de TMDb no demostren l'idioma o la disponibilitat de l'obra i no es publiquen com a opcions de visionament. El catàleg oficial de 3Cat i una selecció de documentals absents del catàleg principal es comproven diàriament (fitxa i episodi actual per a les sèries documentals); les fitxes espanyoles concretes de Netflix es revaliden amb títol, any, àudio original i senyals de disponibilitat. Les edicions de compra o lloguer d’Apple TV Store es verifiquen amb l’oferta d’Espanya i el camp d’àudio de l’edició exacta; RTVE Play amb la fitxa oficial, l’idioma tècnic i el reproductor corresponent; MUBI amb el catàleg espanyol, l’oferta activa i la pista original de l’edició; CaixaForum+ amb la fitxa exacta, el botó de visionament i la pista d’àudio, i tots els episodis si és una sèrie (registre gratuït). Les comprovacions caducades al cap de set dies deixen de mostrar-se. Altres plataformes requereixen fonts equivalents: no es generen enllaços de cerca com si fossin reproduccions.

## Notes legals

- Hermes **no distribueix ni allotja** cap obra protegida per drets d'autor. És un catàleg que **enllaça** on veure cada contingut legalment.
- La reproducció integrada queda reservada a contingut de **drets lliures** (domini públic o llicències lliures) que l'explotador del servei allotgi.
- Les marques i catàlegs citats (3Cat, FilminCAT, Prime Video, Netflix...) pertanyen als seus titulars; els enllaços redirigeixen a les seves plataformes.

## Llicència

El **codi font** es publica sota llicència **MIT** (vegeu [LICENSE](LICENSE)). Els continguts del catàleg (metadades, pòsters, obres) queden fora d'aquesta llicència i pertanyen als seus respectius titulars.

## Atribució

Aquest producte fa servir l'API de TMDb però no està avalat ni certificat per TMDb.

<a href="https://www.themoviedb.org/">
  <img src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short_8x1.svg" alt="TMDb" height="20">
</a>

## Marca i desenvolupament

El caduceu de Hermes (`public/assets/caduceus.svg`) deriva de la referència oficial escollida pel propietari; la silueta es conserva a les icones, favicon i càrrega. La interfície és fosca i platejada amb disseny accessible i adaptat al mòbil. Les regles d'Apple Design, Ponytail i el graf de Graphify s'integren al flux descrit a `AGENTS.md` i a les skills de projecte, sense dependències de producció d'IA. OmniRoute queda documentat com a opció de l'entorn de desenvolupament, no com a integració activa del servei.


### Cartellera de cinema

Les sessions es consulten cada sis hores a les [dades obertes Cinema en català](https://analisi.transparenciacatalunya.cat/Cultura-oci/Cinema-en-catal-/y2v3-axzp), Generalitat de Catalunya, Departament de Cultura. Només s'hi mostren les coincidències de pel·lícules originals del catàleg amb projecció VO, data vigent i sala confirmada. La llista es reemplaça atòmicament amb cada instantània vàlida; els dies passats i les dades amb més de 48 hores s'amaguen. La fitxa enllaça la projecció concreta a la cartellera oficial; els horaris i entrades els confirma l'exhibidor. No s'incorporen pel·lícules doblades, ni es redistribueixen vídeos, cartells o marques de la Generalitat. [Llicència i atribució](https://web.gencat.cat/ca/generalitat/dades-indicadors/dades-obertes/llicencies).
