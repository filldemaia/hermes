# Preparació de Hermes davant RSA i corbes el·líptiques

**Estat:** mesures d'arquitectura i verificació preparades. No afirmem que el servei públic estigui protegit fins a verificar els dos trams reals de la connexió.

## Què queda protegit i què falta

- RSA, ECDSA, EdDSA i els intercanvis ECDH (inclòs X25519) no són resistents a un ordinador quàntic criptogràficament rellevant. NIST IR 8547 estableix una transició cap a estàndards postquàntics. No substituïm RSA per ECC ni inventem algorismes.
- Hermes utilitza sessions aleatòries de servidor de 256 bits, guarda un hash SHA-256 del token i protegeix les contrasenyes amb scrypt i sal aleatòria. No signa les seves sessions amb RSA/ECC, ni guarda tokens OAuth per a ús continuat. No confongueu això amb la seguretat del transport.
- HTTPS protegeix credencials i cookies amb TLS; l'intercanvi híbrid **X25519MLKEM768** combina l'intercanvi clàssic amb ML-KEM-768 (FIPS 203). Redueix el risc de recollir trànsit avui per desxifrar-lo en el futur. Les signatures del certificat són una qüestió diferent; ML-DSA (FIPS 204) és l'estàndard de migració corresponent. No declareu protecció total mentre continuïn actives signatures clàssiques.
- L'inici de sessió amb Google depèn dels algorismes, certificats i claus de Google. Hermes valida la identitat segons OIDC i emet una sessió local, sense imposar un algorisme inventat a un proveïdor extern. Seguirem el suport postquàntic del proveïdor; el compte propi es conserva.

## Camí de desplegament

1. Identificar l'origen real i la terminació TLS, comprovar les versions `nginx -V` i `openssl version`. Mantenir HTTPS i Cloudflare Full (strict) amb certificat d'origen adequat; no fer servir Flexible per als comptes.
2. A Cloudflare, TLS 1.3 i negociació híbrida a la vora amb clients compatibles. Verificar el grup negociat (no només que TLS 1.3 està habilitat). Comprovar `Origin connection & post-quantum encryption` i deixar negociació automàtica/híbrida amb fallback mentre es confirma la compatibilitat de l'origen. No forçar exclusivament PQC en un origen desconegut: podria causar errors 525.
3. Al servidor, actualitzar a OpenSSL 3.5 o superior compatible amb el Nginx en ús, afavorint grups híbrids segons els valors suportats. `nginx -t` abans de recarregar. Evitem opcions PQC incondicionals al fitxer Nginx base perquè podrien trencar una instal·lació anterior. Si hi ha Cloudflare Tunnel compatible, es pot verificar l'acord híbrid del túnel en lloc d'exposar l'origen.
4. Executar `sh scripts/check-pqc.sh HOST` amb OpenSSL compatible contra el domini públic i, des d'una xarxa autoritzada, contra l'origen real: `PQC_CA_FILE=/ruta/ca-verificada.pem sh scripts/check-pqc.sh IP 443 NOM`. La comprovació valida el certificat i exigeix el grup híbrid; no llegeix dades de l'aplicació ni modifica res. Si només es verifica la vora, no s'afirma que el tram a l'origen estigui protegit.
5. Quan la compatibilitat i el pla ho permetin, migrar també l'autenticació TLS amb certificats ML-DSA i validació estricta sense fallback clàssic no autoritzat. Provar abans en un entorn separat; possibilitar recuperació i fer còpia de seguretat. No publicar dades de certificats privats ni claus.

## Fonts

- [NIST: transició postquàntica i estàndards](https://csrc.nist.gov/projects/post-quantum-cryptography)
- [Cloudflare: protegir el trànsit amb criptografia postquàntica](https://developers.cloudflare.com/use-cases/solutions/protect-traffic-post-quantum-encryption/)
- [Cloudflare: connexió amb l'origen](https://developers.cloudflare.com/ssl/post-quantum-cryptography/pqc-to-origin/)
- [Cloudflare: negociació automàtica amb l'origen](https://developers.cloudflare.com/ssl/origin-configuration/automatic-key-exchange/)
- [OpenSSL 3.5: grups híbrids TLS](https://docs.openssl.org/3.5/man3/SSL_CTX_set1_curves/)

## Comprovacions del 28/12/2026

- El quadre del domini `filldemaia.cat` a Cloudflare mostra TLS 1.3 activat, versió mínima TLS 1.0 i mode d'origen **Full**, no Full (strict). No es modifiquen paràmetres que afecten altres subdominis sense comprovar-ne l'impacte; elevar el mínim a TLS 1.2 per als hosts de Hermes i validar el certificat d'origen són els següents passos recomanats abans d'obrir comptes públics.
- `check-pqc.sh` s'ha executat amb OpenSSL 3.5.10 contra un servidor local de prova, amb un certificat de confiança de prova i X25519MLKEM768: verificació correcta. Un servidor que només accepta X25519 és rebutjat, tal com toca.
- La versió del Nginx/OpenSSL i la negociació del servidor real **no s'han pogut verificar**. L'entorn de proves no és evidència del trànsit real. No s'ha forçat una política que pugui desconnectar els usuaris.
