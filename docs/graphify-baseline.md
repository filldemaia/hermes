# Graf base de Hermes

Generat amb Graphify 0.9.137 el 28-12-2026 sobre l'original c5fe898a. Extracció local: 18 fitxers, 323 nodes, 716 relacions, 17 comunitats, 98% relacions extretes i 2% inferides; 0 tokens d'API. No s'han detectat cicles d'importació en el graf.

## Nuclis
- init(): 31 relacions; renderLibrary(): 20; openPlayer(): 18; api(): 17; escapeHtml(): 15; renderDetail(): 14; renderHome(): 13.
- public/app.js concentra la navegació, catàleg, compte i reproductor. src/index.ts és l'API; src/db.ts és la capa de dades, src/auth.ts és autenticació; src/catalog/sync.ts coordina TMDb i sources.ts.
- runCatalogSync crida sync3CatSources; aquesta utilitza clearTitleSources, setSyncState i upsertTitleSource de db.ts.

Regenera el graf amb graphify update . després de canvis; consulta'l amb graphify query "renderDetail" --budget 1200. Verifica relacions inferides al codi. L'extracció no substitueix les proves ni representa tots els formats de fitxer.

Ponytail i Apple Design s'han revisat a les fonts i els seus criteris s'han adaptat a les dues skills dins .agents/skills. OmniRoute v3.8.57 s'ha revisat, però no s'ha activat: no és necessari per al Dot i requereix una ruta externa autoritzada. No hi ha canvis al codi de la web.

## Revisió del 28/12/2026 — desenvolupament integrat

S'ha regenerat el graf després de l'autenticació, la sincronització i les millores de la UI: **407 nodes, 894 relacions, 18 comunitats** (98% extretes, 2% inferides; sense consum d'API). Les relacions entre `auth.ts`, `index.ts` i la BD de sessions s'han comprovat amb proves d'integració; `renderLibrary`, `renderDetail` i la navegació es mantenen a `public/app.js` amb respostes de xarxa invalidades quan es canvia de vista. El graf local es regenera amb `graphify update .`; els fitxers derivats no es versionen per evitar desfasaments i soroll.
