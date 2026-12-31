---
name: hermes-development
description: Desenvolupa o revisa el codi de Hermes amb canvis mínims, graf local, proves i cost controlat.
---
# Flux de desenvolupament
- Catàleg exclusiu de produccions catalanes, no d'obres estrangeres doblades. Enllaça fonts legals; reproductor només per a obres amb drets lliures.
- Graphify: consulta el graf vigent i verifica les relacions al codi. Versió provada: graphifyy==0.9.137. Instal·la'l en entorn Python aïllat; graphify update . genera el graf sense API i graphify query "renderDetail" --budget 1200 consulta el graf. Exclou secrets, bases de dades, dependències i contingut local. Revisa el SHA; regenera després de canvis estructurals. Font: https://github.com/Graphify-Labs/graphify
- Ponytail (https://github.com/DietrichGebert/ponytail): identifica els callers, reutilitza helpers i APIs natives, evita dependències i abstraccions que no calguin. No retallis seguretat, validació ni accessibilitat. Prova la regressió.
- Mantén TS/Express, SQLite i frontend vanilla. Executa npm test i comprova les rutes afectades amb dades de prova. Revisa git diff; no despleguis canvis fora de l'encàrrec. L'agent executa la feina en nom del propietari.
- OmniRoute (https://github.com/cheaper-inference/OmniRoute, v3.8.57 revisada) és opcional per a agents externs: separada de Hermes, restringida a localhost, només rutes gratuïtes autoritzades, sense credencials a Git, ni rutes pagades, ni enviament de codi privat sense autorització. No canvia el proveïdor del Dot; les quotes no són il·limitades. No s'activa sense una ruta elegible.

- Hermes 2: proveu paginació estable (incloent cartells absents), el retorn a filtres de la URL, els tres tipus de Range i la invalidació de respostes del reproductor. Consulteu les quatre suites Chromium del README.
