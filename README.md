# Hermes

**Catàleg audiovisual de produccions catalanes.** Un catàleg de pel·lícules i sèries
**amb idioma original català**, excloent-ne les produccions estrangeres doblades al català, pensat per dir-te **on pots veure cada contingut
legalment** — 3Cat, FilminCAT, plataformes de subscripció, lloguer o compra —
amb la possibilitat de reproduir directament el contingut de **drets lliures**
que tinguis al disc.

## Què fa

- **Catàleg TMDb sincronitzat**: baixa automàticament totes les pel·lícules i
  sèries amb idioma original català, amb títols, sinopsi, pòsters i fons. Es redescobreixen noves obres diàriament i es revisen regularment les fitxes i els proveïdors.
- **On veure-ho**: cada fitxa mostra on és disponible (proveïdors de TMDb per a
  la regió ES, que no confirma l’idioma de la pista) i fonts directes 3Cat quan hi ha una coincidència fiable. Es distingeixen les fonts directes, les dades de proveïdor i les cerques sense disponibilitat confirmada.
- **Reproducció de contingut lliure**: els títols marcats com a `is_free` amb un
  fitxer local es reprodueixen al reproductor integrat (àudio alternatiu via
  remux ffmpeg, subtítols incrustats, velocitats, dreceres de teclat...).
- **Animació:** la preferència d’anime existent es conserva, però mai incorpora obres estrangeres doblades.
- **Comptes locals**: perfils amb contrasenya (scrypt), llista personal,
  continuació de reproducció i preferències; sessions de servidor amb cookies HttpOnly i reautenticació en canvis sensibles. Vegeu [seguretat i desplegament](docs/security.md).
- **PWA**: instal·lable al mòbil amb icona pròpia i càrrega offline bàsica.

## Stack

| Capa | Tecnologia |
|------|------------|
| Backend | Node.js + TypeScript + Express |
| Base de dades | SQLite (better-sqlite3, WAL) |
| Metadades | [The Movie Database (TMDb)](https://www.themoviedb.org/) API v3 |
| Transcodificació | ffmpeg/ffprobe (remux per a àudio alternatiu) |
| Frontend | SPA vanilla JS (sense frameworks) + Service Worker |
| Proxy | Nginx (vegeu `deploy/hermes.conf`) |
| Servei | systemd (vegeu `deploy/hermes.service`) |

## Posada en marxa

```bash
# 1. Dependències
npm ci
apt install ffmpeg sqlite3

# 2. Variables d'entorn (cp .env.example .env si n'hi ha)
cat > .env <<'EOF'
PORT=3000
DB_PATH=/opt/hermes/data/hermes.db
REMUX_DIR=/opt/hermes/data/remux
TMDB_API_KEY=LA_TEVA_CLAU
EOF

# 3. Base de dades + catàleg
npm run db:init
npm run build && npm start
# El sincronitzador TMDb corre en segon pla: originals en català primer,
# després enriquiment (providers, detalls) i fonts externes (3Cat).

# 4. Proves
npm test
```

Les proves automàtiques s’executen amb GitHub Actions. També es proven la navegació i els comptes reals en Chromium a mides de mòbil i escriptori (`node scripts/ui-smoke.cjs` i `node scripts/ui-auth-smoke.cjs`, amb una instal·lació local de Playwright).

### Desplegament en producció

Abans d’actualitzar, feu una còpia de seguretat de la base de dades; llegiu [seguretat i desplegament](docs/security.md). Els comptes existents amb contrasenya es conserven, però caldrà tornar a iniciar sessió. Configureu HTTPS i el proxy de confiança seguint la guia. L’accés amb Google és opcional i només es mostra amb un client OAuth web configurat; vegeu [la configuració de Google](docs/security.md#accés-opcional-amb-google).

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

## Notes legals

- Hermes **no distribueix ni allotja** cap obra protegida per drets d'autor.
  És un catàleg que **enllaça** on veure cada contingut legalment.
- La reproducció integrada queda reservada a contingut de **drets lliures**
  (domini públic o llicències lliures) que l'explotador del servei allotgi.
- Les marques i catàlegs citats (3Cat, FilminCAT, Prime Video, Netflix...)
  pertanyen als seus titulars; els enllaços redirigeixen a les seves plataformes.

## Llicència

El **codi font** es publica sota llicència **MIT** (vegeu [LICENSE](LICENSE)).
Els continguts del catàleg (metadades, pòsters, obres) queden fora d'aquesta
llicència i pertanyen als seus respectius titulars.

## Atribució

Aquest producte fa servir l'API de TMDb però no està avalat ni certificat per TMDb.

<a href="https://www.themoviedb.org/">
  <img src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short_8x1.svg" alt="TMDb" height="20">
</a>

## Marca i desenvolupament

El caduceu de Hermes (`public/assets/caduceus.svg`) deriva de la referència oficial escollida pel propietari; la silueta es conserva a les icones, favicon i càrrega. La interfície és fosca i platejada amb disseny accessible i adaptat al mòbil. Les regles d'Apple Design, Ponytail i el graf de Graphify s'integren al flux descrit a `AGENTS.md` i a les skills de projecte, sense dependències de producció d'IA.
