#!/bin/sh
# Read-only TLS probe. A successful handshake is not a PQ signature check.
set -eu
if [ "$#" -lt 1 ] || [ "$#" -gt 3 ]; then
  echo 'Ús: sh scripts/check-pqc.sh host [port] [nom-certificat]' >&2; exit 2
fi
host=$1
port=${2:-443}
sni=${3:-$host}
case "$host" in ''|*[!A-Za-z0-9.:-]*) echo 'Host invàlid' >&2; exit 2;; esac
case "$sni" in ''|*[!A-Za-z0-9.-]*) echo 'Nom de certificat invàlid' >&2; exit 2;; esac
case "$port" in ''|*[!0-9]*) echo 'Port invàlid' >&2; exit 2;; esac
[ "$port" -gt 0 ] && [ "$port" -le 65535 ] || { echo 'Port invàlid' >&2; exit 2; }
case "$host" in *:*) endpoint="[$host]:$port";; *) endpoint="$host:$port";; esac
if ! openssl list -tls-groups 2>/dev/null | grep -qw X25519MLKEM768; then
  echo 'El client OpenSSL no ofereix X25519MLKEM768; PQC no verificable.' >&2; exit 2
fi
# Opcional per a una CA d’origen verificada; mai es desactiva la validació TLS.
if [ -n "${PQC_CA_FILE:-}" ]; then
  set -- -CAfile "$PQC_CA_FILE"
else
  set --
fi
result=$(timeout 15 openssl s_client -connect "$endpoint" -servername "$sni" -verify_hostname "$sni" -verify_return_error -tls1_3 -groups X25519MLKEM768 -brief "$@" </dev/null 2>&1) || {
  printf '%s\n' "$result" >&2
  echo 'No s’ha pogut verificar TLS híbrid en aquesta connexió.' >&2; exit 1
}
printf '%s\n' "$result"
if printf '%s\n' "$result" | grep -Ei '([Nn]egotiated TLS1\.3 group|Server Temp Key|Peer Temp Key):.*X25519MLKEM768' >/dev/null; then
  echo 'Intercanvi de claus híbrid X25519MLKEM768 verificat amb certificat vàlid.'
  echo 'Això no demostra que la signatura del certificat sigui postquàntica.'
else
  echo 'Connexió establerta, però el grup híbrid no ha quedat verificat.' >&2; exit 1
fi
