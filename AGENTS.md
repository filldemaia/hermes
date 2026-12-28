# Hermes — instruccions per a agents de desenvolupament

- Hermes és un catàleg de **produccions catalanes**, no de produccions estrangeres doblades al català. No confongueu una traducció de TMDb amb l'origen d'una obra. Enllaços a distribució legal; reproductor local només per a obres amb drets lliures.
- L'agent implementa, comprova i documenta els canvis en nom del propietari; no li delega feina de programació.
- Per implementar o revisar codi, llegiu `.agents/skills/hermes-development/SKILL.md`. Per auditories UI/UX, llegiu `.agents/skills/hermes-design-review/SKILL.md`.
- Comproveu el graf de Graphify i el SHA de la base; consulteu funcions i dependències abans d'editar. Reconstruïu-lo després de canvis estructurals. El codi és la font de veritat.
- Proves: `npm ci`, `npm test`; per al frontend, afegiu comprovacions de navegació a mòbil i escriptori amb dades fictícies, sense tocar producció. Preserveu la identitat visual, accessibilitat, seguretat i dades d'usuaris.
- No introduïu dependències de producció per eines d'IA. No desplegueu una auditoria de disseny ni editeu la UI fins que el propietari hagi triat les propostes.
