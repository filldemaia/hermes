# Seguretat de comptes i desplegament

- Les sessions duren com a màxim 30 dies; la cookie és HttpOnly, SameSite=Strict i Secure (excepte proves HTTP directes en loopback). La BD guarda només el hash del token. Tancar sessió revoca el token; canviar la contrasenya revoca totes les sessions anteriors. Els antics IDs de perfil al navegador no són credencials: els usuaris hauran d'iniciar sessió de nou.
- Les escriptures de la SPA requereixen la capçalera `X-Hermes-Request: 1` i, si el navegador envia Origin, aquest ha de coincidir exactament amb l'origen del servei. No s'ha habilitat CORS. El registre i l'accés tenen limitació d'intents per IP; les contrasenyes noves tenen entre 8 i 128 caràcters (s'accepten les antigues en iniciar sessió); els canvis de nom/contrasenya i l'eliminació exigeixen la contrasenya actual.
- No es modifica el contingut dels comptes existents. Les antigues entrades sense hash de contrasenya continuen intactes, però no poden iniciar sessió sense una contrasenya establerta per l'operador; mai s'accedeix a un compte només amb el seu ID o nom.
- El Node escolta a `127.0.0.1` per defecte (`HOST` és configurable), darrere de Nginx. Amb el Nginx del repositori configura `TRUST_PROXY=loopback` al servei/.env i torna a instal·lar-ne la configuració, que sobreescriu `X-Forwarded-For` i `X-Forwarded-Proto`. No habilitis confiança en proxies arbitraris. Els comptes públics necessiten HTTPS real fins al proxy Nginx; preferiblement Cloudflare Full (strict) amb certificat d'origen. No utilitzis Flexible per a l'autenticació.
- El catàleg és públic i la sincronització programada segueix funcionant. Forçar-la amb `POST /api/sync` està desactivat per defecte; si l'operador configura `SYNC_ADMIN_TOKEN` dins `.env`, pot enviar el token amb `Authorization: Bearer …` des d'HTTPS o loopback directe. No es desa ni s'envia al client.
- Les dades privades i l'API no s'han de cachejar al proxy/CDN; les respostes de l'API porten `Cache-Control: no-store`. No publiqueu rutes de fitxers locals ni secrets als logs públics.

## Accés opcional amb Google

Hermes permet iniciar sessió amb usuari/contrasenya i, opcionalment, amb Google (ni Apple ni Microsoft). Per activar Google, l'operador ha de configurar un client OAuth 2.0 de tipus **aplicació web** a [Google Auth Platform](https://console.cloud.google.com/auth/clients), amb domini i pantalla de consentiment adequats. Afegeix aquest URI de redirecció autoritzat, ajustat al domini HTTPS definitiu:

```
https://filldemaia.cat/api/auth/google/callback
```

Configura al servidor (mai a Git, al navegador o a `.env` públic) `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` i `PUBLIC_BASE_URL=https://filldemaia.cat`. L'origen canònic ha de ser HTTPS i sense camí, consulta ni fragment. Cal Node.js 22 o superior, la ruta Nginx de retorn OAuth de la configuració actualitzada, `TRUST_PROXY=loopback` i HTTPS real fins a Nginx. Deshabilita els logs del CDN/proxy que incloguin consultes de retorn OAuth; no desis codis, tokens o secrets. Si falta configuració o l'origen no coincideix, no apareix el botó. Si hi ha un àlies `www`, l'operador ha de redireccionar-lo al domini canònic abans de l'accés amb Google.

El flux és [OpenID Connect amb Authorization Code](https://developers.google.com/identity/openid-connect/openid-connect) i PKCE S256 amb el SDK oficial `google-auth-library`. Només sol·licita `openid profile`, amb `state`, `nonce` i una cookie temporal `__Host-` Secure, HttpOnly, SameSite=Lax. Els intents són d'un sol ús i caduquen als deu minuts; un reinici del procés invalida els pendents. En un desplegament amb diverses instàncies cal compartir els pendents efímers de manera atòmica o garantir afinitat de sessió. Les claus de signatura es validen amb el SDK; també es comproven l'emissor, destinatari, venciment, subjecte i nonce. No es guarden tokens de Google.

La primera entrada crea un compte separat amb identificador generat i s'associa al subjecte permanent verificat de Google, mai al nom ni al correu d'un compte existent. Els usuaris locals conserven les seves dades i forma d'accés; no hi ha vinculació automàtica de comptes. Els comptes de Google poden gestionar una foto, preferències, llista i progrés, però no poden crear contrasenya local, modificar el nom d'accés o eliminar el compte amb només la sessió actual. No hi ha encara un flux d'eliminació autoservei amb reautenticació de Google; abans d'obrir-lo al públic cal oferir una via de supressió de dades verificada i gestionada per l'operador.

Les proves automatitzades simulen Google amb tokens de prova signats per una clau efímera, validats pel SDK real. Per donar per acabat el desplegament cal fer una prova real amb el client OAuth registrat: inici de sessió, retorn al domini, compte nou i repetit, tancament, cancel·lació i rebuig de `state` invàlid. No s'ha creat ni provat cap credencial real amb aquestes proves.

## Criptografia postquàntica

Vegeu [la preparació postquàntica i verificació TLS](post-quantum.md). Les sessions locals no depenen de signatures RSA o ECC. La protecció del trànsit i dels certificats requereix verificar l'origen i els proveïdors abans de desplegar.
