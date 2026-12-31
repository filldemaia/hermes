---
name: hermes-design-review
description: Audita la interfície de Hermes abans d'editar disseny, amb criteris Apple de jerarquia, moviment, llegibilitat i accessibilitat aplicats al web.
---
# Revisió visual de Hermes
Inspirada en Apple Design d'Emil Kowalski (https://github.com/emilkowalski/skills/tree/main/skills/apple-design) i les orientacions HIG; preserva la marca de caduceu, identitat platejada, fosca i cinematogràfica. El caduceu oficial és el traçat de la referència aportada pel propietari (`public/assets/caduceus.svg`): conserva la silueta, les ales, el cercle, les dues serps amb els ulls i la punta, sense redissenyar-los.
1. Revisa inici, catàleg, cerca, fitxa, compte i reproductor a mòbil i escriptori amb dades fictícies, també sense contingut.
2. Prioritza comprensió i jerarquia: acció primària clara, disponibilitat legal, origen català, llegibilitat, navegació predictible i coherència de botons.
3. Comprova contrast, etiquetes accessibles, focus de teclat i àrees tàctils de 44 px aproximadament; text amb rem i preferències de moviment/transparència reduïts.
4. Les interaccions responen immediatament i mantenen la posició del contingut. No afegeixis animacions decoratives o biblioteques innecessàries.
5. Ordena el retorn de l'impacte més visible al menor. Distingueix constatacions de propostes i indica quines proves no has pogut fer. Si és una auditoria, no modifiquis la interfície.

## Hermes 2
- La portada prioritza obres amb enllaç directe verificat, sense duplicar el destacat. La navegació manté quatre destinacions estables, la cerca a la capçalera i els filtres a la URL. Les obres sense cartell tenen un placeholder.
- Comproveu 320/390 px, tauletes, escriptori, horitzontal i text al 200%; el reproductor es prova amb vídeo sintètic. No amagueu errors ni anuncieu reproducció quan el fitxer no existeix.
