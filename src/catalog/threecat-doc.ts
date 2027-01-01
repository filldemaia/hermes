import type Database from 'better-sqlite3';
import type { SourceUpsert } from '../db';
import { upsertTitleSource } from '../db';

type Candidate = {
  titleId: string; year: number; type: 'movie'|'series'; name: string; slug: string; assetId: number; allowSx3Alias?: boolean; minDurationSeconds?: number; pinnedEpisode?: {id:number;slug:string};
};
// The supplemental documentary titles here were individually reviewed on the
// official 3Cat programme/film and, for series, a current full episode page.
// They are absent from 3Cat's normal film and series catalogue listing.
const CANDIDATES: readonly Candidate[] = [
  {"titleId":"tmdb-movie-1730890","year":2026,"type":"movie","name":"Un estiu per sempre","slug":"un-estiu-per-sempre","assetId":6416365,"minDurationSeconds":3300},
  {"titleId":"tmdb-movie-1658286","year":2026,"type":"movie","name":"Un sogre de lloguer","slug":"un-sogre-de-lloguer","assetId":6394712,"minDurationSeconds":4900},
  {"titleId":"tmdb-series-295772","year":2023,"type":"series","name":"Una altra hist├▓ria","slug":"una-altra-historia","assetId":65996,"minDurationSeconds":2400},
  {"titleId":"tmdb-series-254802","year":2001,"type":"series","name":"Una m├á de contes","slug":"una-ma-de-contes","assetId":157944958,"minDurationSeconds":300,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1514907","year":2013,"type":"movie","name":"Una hora i mai m├®s","slug":"una-hora-i-mai-mes","assetId":4701151,"minDurationSeconds":3500},
  {"titleId":"tmdb-series-295613","year":2023,"type":"series","name":"Unfold","slug":"unfold","assetId":68057,"minDurationSeconds":480},
  {"titleId":"tmdb-movie-1560705","year":2018,"type":"movie","name":"Utopia iogurt","slug":"utopia-iogurt","assetId":5774953,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1119369","year":2023,"type":"movie","name":"Unzu├®. L'├║ltim equip del Juancar","slug":"unzue-lultim-equip-del-juancar","assetId":6244942,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-1889642","year":2026,"type":"movie","name":"Verificant el 2026","slug":"verificant-el-2026","assetId":6444279,"minDurationSeconds":3800},
  {"titleId":"tmdb-series-336766","year":2026,"type":"series","name":"V├¿rtex","slug":"vertex","assetId":76856,"minDurationSeconds":4700},
  {"titleId":"tmdb-movie-1352196","year":2015,"type":"movie","name":"Vestida de negre","slug":"vestida-de-negre","assetId":5443091,"minDurationSeconds":3200},
  {"titleId":"tmdb-movie-1437457","year":2017,"type":"movie","name":"Veus contra l'estigma","slug":"veus-contra-lestigma","assetId":5691906,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-1354987","year":2011,"type":"movie","name":"Vides al Paral┬Àlel","slug":"vides-al-parallel","assetId":3625610,"minDurationSeconds":2400},
  {"titleId":"tmdb-movie-1573253","year":2024,"type":"movie","name":"Viure la mort","slug":"viure-la-mort","assetId":6365484,"minDurationSeconds":2400},
  {"titleId":"tmdb-series-238515","year":2023,"type":"series","name":"Vosaltres mateixos","slug":"vosaltres-mateixos","assetId":67256,"minDurationSeconds":1800},
  {"titleId":"tmdb-series-288901","year":2019,"type":"series","name":"Wowzzy Baboom!","slug":"wowzzy-baboom","assetId":59156,"minDurationSeconds":240,"allowSx3Alias":true},
  {"titleId":"tmdb-series-261067","year":2024,"type":"series","name":"Xafogor","slug":"xafogor","assetId":71036,"minDurationSeconds":900},
  {"titleId":"tmdb-series-261083","year":2024,"type":"series","name":"Xef Mar├¡n","slug":"xef-marin","assetId":69316,"minDurationSeconds":480},
  {"titleId":"tmdb-series-270836","year":2024,"type":"series","name":"Zenit","slug":"zenit","assetId":71296,"minDurationSeconds":3600},
  {"titleId":"tmdb-series-309333","year":2022,"type":"series","name":"Zona Franca","slug":"zona-franca","assetId":65296,"minDurationSeconds":1500},
  {"titleId":"tmdb-series-270850","year":2024,"type":"series","name":"Tot torna","slug":"tot-torna","assetId":71316,"minDurationSeconds":1600},
  {"titleId":"tmdb-series-272408","year":2024,"type":"series","name":"Trames","slug":"trames","assetId":71516,"minDurationSeconds":1650},
  {"titleId":"tmdb-movie-493243","year":2016,"type":"movie","name":"Trànsit, menors transsexuals","slug":"transit-menors-transsexuals","assetId":6278328,"minDurationSeconds":1900},
  {"titleId":"tmdb-series-271678","year":2024,"type":"series","name":"Tres vides","slug":"tres-vides","assetId":70177,"minDurationSeconds":2400},
  {"titleId":"tmdb-series-290208","year":2025,"type":"series","name":"Tria una carta","slug":"tria-carta","assetId":73316,"minDurationSeconds":1700},
  {"titleId":"tmdb-series-249392","year":2024,"type":"series","name":"Truca quan arribis","slug":"truca-quan-arribis","assetId":69416,"minDurationSeconds":1400},
  {"titleId":"tmdb-movie-1608301","year":2026,"type":"movie","name":"Turisme per la memòria","slug":"turisme-per-la-memoria","assetId":6377554,"minDurationSeconds":4200},
  {"titleId":"tmdb-series-33431","year":2010,"type":"series","name":"Ull per ull","slug":"ullperull","assetId":38205,"minDurationSeconds":4400,"pinnedEpisode":{"id":2847930,"slug":"ull-per-ull-capitol-2"}},
  {"titleId":"tmdb-movie-1287279","year":2024,"type":"movie","name":"Un estel fugaç","slug":"un-estel-fugac","assetId":6364034,"minDurationSeconds":3000},
  {"titleId":"tmdb-series-272698","year":2025,"type":"series","name":"Soc i seré","slug":"soc-i-sere","assetId":73336,"minDurationSeconds":3600},
  {"titleId":"tmdb-movie-1507150","year":2024,"type":"movie","name":"Sol a Groenlàndia","slug":"sol-a-groenlandia","assetId":6348824,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-936450","year":2022,"type":"movie","name":"Solitud, la pandèmia de l'era digital","slug":"solitud-la-pandemia-de-lera-digital","assetId":6142603,"minDurationSeconds":3500},
  {"titleId":"tmdb-series-272407","year":2024,"type":"series","name":"Som únics","slug":"unics","assetId":71576,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-396782","year":2014,"type":"movie","name":"Somiar un país, construir un somni. Mancomunitat de Catalunya. 100 anys","slug":"somiar-un-pais-construir-un-somni","assetId":5004211,"minDurationSeconds":3100},
  {"titleId":"tmdb-series-299961","year":2025,"type":"series","name":"Somriu","slug":"somriu","assetId":74336,"minDurationSeconds":300},
  {"titleId":"tmdb-movie-1609399","year":2026,"type":"movie","name":"Sona9. 25 anys. El documental","slug":"sona9-25-anys-el-documental","assetId":6378786,"minDurationSeconds":2700},
  {"titleId":"tmdb-movie-1692355","year":2026,"type":"movie","name":"Sopa de Cabra, tornar enrere","slug":"sopa-de-cabra-tornar-enrere","assetId":6403513,"minDurationSeconds":4500},
  {"titleId":"tmdb-series-261137","year":2023,"type":"series","name":"Spursito & Company","slug":"spursito-company","assetId":67936,"minDurationSeconds":600},
  {"titleId":"tmdb-series-291205","year":2025,"type":"series","name":"STEM","slug":"stem","assetId":72356,"minDurationSeconds":240,"allowSx3Alias":true},
  {"titleId":"tmdb-series-291240","year":2024,"type":"series","name":"SX3 Academy","slug":"sx3-academy","assetId":70076,"minDurationSeconds":240,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-973711","year":2022,"type":"movie","name":"T'estimo si he begut","slug":"testimo-si-he-begut","assetId":6153801,"minDurationSeconds":6500},
  {"titleId":"tmdb-series-271491","year":2024,"type":"series","name":"Talent creatiu","slug":"talent-creatiu","assetId":70256,"minDurationSeconds":600},
  {"titleId":"tmdb-series-291216","year":2025,"type":"series","name":"Tècniques d'estudi","slug":"tecniques-estudi","assetId":72296,"minDurationSeconds":180,"allowSx3Alias":true},
  {"titleId":"tmdb-series-289956","year":2025,"type":"series","name":"Tempo","slug":"tempo","assetId":73196,"minDurationSeconds":1350},
  {"titleId":"tmdb-series-256544","year":2024,"type":"series","name":"Tens un minut?","slug":"tens-un-minut","assetId":70596,"minDurationSeconds":2300},
  {"titleId":"tmdb-series-262384","year":2024,"type":"series","name":"Teo va a Austràlia","slug":"teo-va-a-australia","assetId":71116,"minDurationSeconds":480},
  {"titleId":"tmdb-series-291178","year":2024,"type":"series","name":"Teoria musical","slug":"teoria-musical","assetId":71916,"minDurationSeconds":120,"allowSx3Alias":true},
  {"titleId":"tmdb-series-321649","year":2026,"type":"series","name":"Teories de la relativitat","slug":"teories-de-la-relativitat","assetId":75876,"minDurationSeconds":2200},
  {"titleId":"tmdb-series-94851","year":2017,"type":"series","name":"This is art","slug":"this-is-art","assetId":56616,"minDurationSeconds":2600},
  {"titleId":"tmdb-series-270879","year":2023,"type":"series","name":"Tik Tak Factory","slug":"tik-tak-factory","assetId":68376,"minDurationSeconds":1000,"allowSx3Alias":true},
  {"titleId":"tmdb-series-212214","year":2022,"type":"series","name":"Titó","slug":"tito","assetId":65156,"minDurationSeconds":480,"allowSx3Alias":true},
  {"titleId":"tmdb-series-265152","year":2018,"type":"series","name":"Tot es mou","slug":"tot-es-mou","assetId":57256,"minDurationSeconds":5000},
  {"titleId":"tmdb-movie-1455581","year":2025,"type":"movie","name":"Tornem a fer una gran Turquia","slug":"tornem-a-fer-una-gran-turquia","assetId":6332196,"minDurationSeconds":2400},
  {"titleId":"tmdb-movie-655965","year":2016,"type":"movie","name":"Tortell Poltrona, sense fronteres","slug":"tortell-poltrona-sense-fronteres","assetId":5599484,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1292346","year":2024,"type":"movie","name":"Tot assajant Flotats","slug":"28052024","assetId":6283214,"minDurationSeconds":3200},
  {"titleId":"tmdb-movie-988578","year":2020,"type":"movie","name":"Tot el que sabem de tu","slug":"tot-el-que-sabem-de-tu","assetId":6067763,"minDurationSeconds":1500},
  {"titleId":"tmdb-movie-1574163","year":2025,"type":"movie","name":"Recuperar la llum","slug":"recuperar-la-llum","assetId":6399602,"minDurationSeconds":3100},
  {"titleId":"tmdb-series-271545","year":2024,"type":"series","name":"Replicants","slug":"replicants","assetId":70176,"minDurationSeconds":2300},
  {"titleId":"tmdb-series-315368","year":2026,"type":"series","name":"Resolució de problemes","slug":"resolucio-de-problemes","assetId":75436,"minDurationSeconds":180,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1287275","year":2024,"type":"movie","name":"Respira, mama","slug":"respira-mama","assetId":6314551,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1442200","year":2025,"type":"movie","name":"Revolució 304","slug":"revolucio-304","assetId":6330844,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-1199209","year":2023,"type":"movie","name":"Revolutionary Quartet: L'enigma Gerhard","slug":"revolutionary-quartet-lenigma-gerhard","assetId":6249808,"minDurationSeconds":5500},
  {"titleId":"tmdb-movie-1707019","year":2026,"type":"movie","name":"Roba Estesa: \"L'última estesa\"","slug":"roba-estesa-lultima-estesa","assetId":6407426,"minDurationSeconds":6300},
  {"titleId":"tmdb-movie-1425785","year":2025,"type":"movie","name":"Roba estesa: Un segle d'educació sexual","slug":"roba-estesa-un-segle-deducacio-sexual","assetId":6323520,"minDurationSeconds":3300},
  {"titleId":"tmdb-series-291193","year":2025,"type":"series","name":"Robòtica","slug":"robotica","assetId":72416,"minDurationSeconds":300,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1557224","year":2023,"type":"movie","name":"Roques","slug":"roques","assetId":6360433,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-266016","year":2010,"type":"movie","name":"Rovelló: La llegenda de Sant Jordi","slug":"la-llegenda-de-sant-jordi-rovello","assetId":6336550,"minDurationSeconds":3900,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1716322","year":2023,"type":"movie","name":"S'ha acabat! L'efecte Rubiales","slug":"sha-acabat-lefecte-rubiales","assetId":6251029,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-1309434","year":2023,"type":"movie","name":"Saber / Sumud / Palestina. Les arrels d'una terra","slug":"saber-sumud-palestina-les-arrels-d-una-terra","assetId":6288781,"minDurationSeconds":3600},
  {"titleId":"tmdb-series-319681","year":2026,"type":"series","name":"Sala 30","slug":"sala-30","assetId":75736,"minDurationSeconds":2100},
  {"titleId":"tmdb-series-324212","year":2008,"type":"series","name":"Savis i sàvies","slug":"savis","assetId":11605,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1356426","year":2025,"type":"movie","name":"Sempre (im)perfectes","slug":"28012025","assetId":6321746,"minDurationSeconds":3400},
  {"titleId":"tmdb-movie-1201548","year":2023,"type":"movie","name":"Sempre Dharma","slug":"sempre-dharma","assetId":6258429,"minDurationSeconds":4200},
  {"titleId":"tmdb-movie-1679005","year":2025,"type":"movie","name":"Sense papers. Sense drets?","slug":"other-30112025","assetId":6371018,"minDurationSeconds":1200},
  {"titleId":"tmdb-movie-1669058","year":2025,"type":"movie","name":"Seràs per sempre","slug":"seras-per-sempre","assetId":6397423,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-1569218","year":2018,"type":"movie","name":"Serrat, el noi del Poble-sec","slug":"serrat-el-noi-del-poble-sec","assetId":5717566,"minDurationSeconds":3200},
  {"titleId":"tmdb-series-250709","year":2023,"type":"series","name":"Short Docs","slug":"short-docs","assetId":67196,"minDurationSeconds":600},
  {"titleId":"tmdb-series-324149","year":2026,"type":"series","name":"Sí a tot","slug":"si-a-tot","assetId":75796,"minDurationSeconds":1200},
  {"titleId":"tmdb-series-270865","year":2024,"type":"series","name":"Sistema solar","slug":"sistema-solar","assetId":71556,"minDurationSeconds":540,"allowSx3Alias":true},
  // Casaldàliga 2013 confirmed by 3Cat retrospective, broadcast 25 March 2014; Peret 2019 cinema release after 2018 festival.
  {"titleId":"tmdb-movie-1705964","year":2026,"type":"movie","name":"Pere Casacuberta, esprint trencat","slug":"pere-casacuberta-esprint-trencat","assetId":6409716,"minDurationSeconds":3400},
  {"titleId":"tmdb-movie-1525167","year":2013,"type":"movie","name":"Pere Casaldàliga. Les causes i la vida","slug":"pere-casaldaliga-les-causes-i-la-vida","assetId":4975611,"minDurationSeconds":2750},
  {"titleId":"tmdb-movie-449210","year":2016,"type":"movie","name":"Peret i l'origen de la rumba catalana","slug":"peret-i-lorigen-de-la-rumba-catalana","assetId":5621541,"minDurationSeconds":3100},
  {"titleId":"tmdb-movie-593929","year":2019,"type":"movie","name":"Peret: jo soc la rumba","slug":"peret-jo-soc-la-rumba","assetId":5984926,"minDurationSeconds":5500},
  {"titleId":"tmdb-series-119109","year":2019,"type":"series","name":"Persona infiltrada","slug":"persona-infiltrada","assetId":58476,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1603803","year":2026,"type":"movie","name":"Picap: 40 anys creant espai musical català","slug":"picap-40-anys-creant-espai-musical-catala","assetId":6377813,"minDurationSeconds":3200},
  {"titleId":"tmdb-movie-1715765","year":2021,"type":"movie","name":"Pilar Aymerich. La mirada felina","slug":"pilar-aymerich-la-mirada-felina","assetId":6090940,"minDurationSeconds":3100},
  {"titleId":"tmdb-movie-1457004","year":2025,"type":"movie","name":"Pirineus, el mur invisible","slug":"pirineus-el-mur-invisible","assetId":6335416,"minDurationSeconds":3500},
  {"titleId":"tmdb-series-261071","year":2024,"type":"series","name":"Pisos d'estudiants","slug":"pisos-destudiants","assetId":69896,"minDurationSeconds":1000},
  {"titleId":"tmdb-movie-1465937","year":2025,"type":"movie","name":"Plat en blanc","slug":"plat-en-blanc","assetId":6341292,"minDurationSeconds":3500},
  // Pujol exact full 65-minute documentary (4583351), not the shorter interview clip.
  {"titleId":"tmdb-series-327598","year":2017,"type":"series","name":"Preguntes freqüents","slug":"preguntes-frequents","assetId":56557,"minDurationSeconds":9000},
  {"titleId":"tmdb-series-212496","year":2022,"type":"series","name":"Projecte Beta. La sèrie","slug":"projecte-beta","assetId":69116,"minDurationSeconds":600,"allowSx3Alias":true},
  {"titleId":"tmdb-series-317355","year":2026,"type":"series","name":"Pronoms febles i precisió lèxica","slug":"pronoms-febles-i-precisio-lexica","assetId":75616,"minDurationSeconds":180,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1587396","year":2013,"type":"movie","name":"Pujol / Catalunya. El consell de guerra","slug":"pujolcatalunya-el-consell-de-guerra","assetId":4583351,"minDurationSeconds":3600},
  {"titleId":"tmdb-movie-1321688","year":2024,"type":"movie","name":"Quant temps em queda?","slug":"quan-temps-em-queda","assetId":6258693,"minDurationSeconds":5100},
  {"titleId":"tmdb-movie-1399427","year":2023,"type":"movie","name":"Any 2023 - \"Que ens bombin a tots\"","slug":"que-ens-bombin-a-tots","assetId":6258351,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-1507670","year":2026,"type":"movie","name":"Què està passant a les presons?","slug":"que-esta-passant-a-les-presons","assetId":6348837,"minDurationSeconds":3100},
  {"titleId":"tmdb-series-314103","year":2026,"type":"series","name":"Que no surti d'aquí. Al descobert","slug":"que-no-surti-daqui-al-descobert","assetId":75396,"minDurationSeconds":1900},
  {"titleId":"tmdb-series-59054","year":2006,"type":"series","name":"Quèquicom","slug":"quequicom","assetId":201630493,"minDurationSeconds":1600},
  {"titleId":"tmdb-movie-1746762","year":2009,"type":"movie","name":"Querida Dª Elena","slug":"querida-dona-elena-capitol-1","assetId":1517049,"minDurationSeconds":3000},
  {"titleId":"tmdb-series-279007","year":2025,"type":"series","name":"Net i polit","slug":"net-i-polit","assetId":74836,"minDurationSeconds":2500},
  {"titleId":"tmdb-series-297124","year":2021,"type":"series","name":"Nexes","slug":"nexes","assetId":62096,"minDurationSeconds":6000},
  {"titleId":"tmdb-series-280027","year":2020,"type":"series","name":"Nit de nits","slug":"nit-de-nits","assetId":62076,"minDurationSeconds":2000,"pinnedEpisode":{"id":6076024,"slug":"un-conte-de-nadal"}},
  {"titleId":"tmdb-series-255435","year":2022,"type":"series","name":"Nit de Reis","slug":"cavalcada-reis","assetId":63796,"minDurationSeconds":6500,"allowSx3Alias":true,"pinnedEpisode":{"id":6137609,"slug":"nit-de-reis-2022"}},
  {"titleId":"tmdb-series-271490","year":2024,"type":"series","name":"Nivell extra","slug":"nivell-extra","assetId":71976,"minDurationSeconds":1400},
  {"titleId":"tmdb-movie-1751146","year":2026,"type":"movie","name":"No name Ceuta","slug":"no-name-ceuta","assetId":6419590,"minDurationSeconds":2000},
  {"titleId":"tmdb-series-281551","year":2019,"type":"series","name":"No pot ser!","slug":"no-pot-ser","assetId":59096,"minDurationSeconds":3000},
  {"titleId":"tmdb-series-255252","year":2024,"type":"series","name":"Nudes","slug":"nudes","assetId":70056,"minDurationSeconds":900},
  {"titleId":"tmdb-series-242575","year":2023,"type":"series","name":"Núñez","slug":"nunez","assetId":68596,"minDurationSeconds":3300},
  {"titleId":"tmdb-series-291196","year":2024,"type":"series","name":"Operacions matemàtiques","slug":"operacions-matematiques","assetId":70996,"minDurationSeconds":240,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1636267","year":2026,"type":"movie","name":"Oriol Cardona, camí als Jocs","slug":"oriol-cardona-cami-als-jocs","assetId":6386985,"minDurationSeconds":3100},
  {"titleId":"tmdb-series-335297","year":2026,"type":"series","name":"País d'altura","slug":"pais-altura","assetId":76698,"minDurationSeconds":2500},
  {"titleId":"tmdb-movie-1517057","year":2013,"type":"movie","name":"Patision blues, el mirall de la crisi grega","slug":"patision-blues-el-mirall-de-la-crisi-grega","assetId":4734092,"minDurationSeconds":3400},
  {"titleId":"tmdb-movie-1199683","year":2023,"type":"movie","name":"Màqkina. Història d'una subcultura","slug":"maqkina-historia-duna-subcultura","assetId":6345846,"minDurationSeconds":3950},
  {"titleId":"tmdb-movie-316706","year":2014,"type":"movie","name":"Marcats per Tito","slug":"marcats-per-tito","assetId":5417172,"minDurationSeconds":2600},
  {"titleId":"tmdb-series-261504","year":2017,"type":"series","name":"Marcians","slug":"marcians","assetId":56597,"minDurationSeconds":900},
  {"titleId":"tmdb-movie-1438660","year":2025,"type":"movie","name":"Mares","slug":"mares","assetId":6390503,"minDurationSeconds":4400},
  {"titleId":"tmdb-series-322532","year":2026,"type":"series","name":"Marranàsia. Svetlana al Japó","slug":"marranasia-svetlana-al-japo","assetId":76036,"minDurationSeconds":660},
  {"titleId":"tmdb-series-60218","year":2004,"type":"series","name":"Matins","slug":"matins","assetId":145947628,"minDurationSeconds":5400},
  {"titleId":"tmdb-movie-1307531","year":2023,"type":"movie","name":"Matusalem","slug":"matusalem","assetId":6402049,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-1575284","year":2025,"type":"movie","name":"Memòria de l'heroïna","slug":"memoria-de-lheroina","assetId":6367197,"minDurationSeconds":3800},
  {"titleId":"tmdb-series-320928","year":2026,"type":"series","name":"Memòria democràtica","slug":"memoria-democratica","assetId":75661,"minDurationSeconds":360,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1377536","year":2024,"type":"movie","name":"Moçambic. Dones contra la crisi climàtica","slug":"mocambicdones-contra-la-crisi-climatica","assetId":6306304,"minDurationSeconds":1800},
  {"titleId":"tmdb-series-290995","year":2024,"type":"series","name":"Moments clau de la història de Catalunya","slug":"moments-clau-de-la-historia-de-catalunya","assetId":70136,"minDurationSeconds":360,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-152994","year":2013,"type":"movie","name":"Món petit","slug":"mon-petit","assetId":4671771,"minDurationSeconds":4900},
  {"titleId":"tmdb-movie-1569063","year":2013,"type":"movie","name":"Montjuïc, la muntanya odiada de Barcelona","slug":"montjuic-la-muntanya-odiada-de-barcelona-19112013","assetId":4770811,"minDurationSeconds":3000},
  {"titleId":"tmdb-series-291191","year":2024,"type":"series","name":"Morfosintaxi","slug":"morfosintaxi","assetId":71396,"minDurationSeconds":120,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1337634","year":2023,"type":"movie","name":"Laietana, 43. El cau de la bèstia","slug":"laietana-43-el-cau-de-la-bestia","assetId":6258857,"minDurationSeconds":3700},
  {"titleId":"tmdb-series-212515","year":2022,"type":"series","name":"Lara i Kali","slug":"lara-i-kali","assetId":65198,"minDurationSeconds":1200,"allowSx3Alias":true},
  {"titleId":"tmdb-series-315361","year":2026,"type":"series","name":"Lectura en veu alta","slug":"lectura-en-veu-alta","assetId":75376,"minDurationSeconds":180,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-522591","year":2017,"type":"movie","name":"Les mans d'Alícia","slug":"les-mans-dalicia","assetId":5698964,"minDurationSeconds":3500},
  {"titleId":"tmdb-series-291183","year":2024,"type":"series","name":"Les mates del dia a dia","slug":"les-mates-del-dia-a-dia","assetId":70016,"minDurationSeconds":240},
  {"titleId":"tmdb-series-303653","year":2025,"type":"series","name":"Les taules de multiplicar","slug":"les-taules-de-multiplicar","assetId":74656,"minDurationSeconds":300,"allowSx3Alias":true},
  {"titleId":"tmdb-series-66695","year":1995,"type":"series","name":"Les Tres Bessones (1995-2003)","slug":"les-tres-bessones-1995-2003","assetId":120086660,"minDurationSeconds":1200,"allowSx3Alias":true},
  {"titleId":"tmdb-series-283502","year":2026,"type":"series","name":"Les Tres Bessones","slug":"les-tres-bessones","assetId":77476,"minDurationSeconds":600,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1369460","year":2005,"type":"movie","name":"Pel·lícula: Les Tres Bessones i l'enigma del Quixot","slug":"pellicula-les-tres-bessones-i-lenigma-del-quixot","assetId":5560903,"minDurationSeconds":4200,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1321695","year":2023,"type":"movie","name":"Líban: Retrat de l'empoderament","slug":"liban-retrat-de-lempoderament","assetId":6251727,"minDurationSeconds":1650},
  {"titleId":"tmdb-series-316159","year":2026,"type":"series","name":"Lèxic i semàntica","slug":"lexic-i-semantica","assetId":75556,"minDurationSeconds":240,"allowSx3Alias":true},
  {"titleId":"tmdb-series-249367","year":2024,"type":"series","name":"Literal","slug":"literal","assetId":69196,"minDurationSeconds":720},
  {"titleId":"tmdb-series-291177","year":2024,"type":"series","name":"Literatura catalana","slug":"literatura-catalana","assetId":71416,"minDurationSeconds":270,"allowSx3Alias":true},
  {"titleId":"tmdb-series-291187","year":2024,"type":"series","name":"Literatura universal","slug":"literatura-universal","assetId":71017,"minDurationSeconds":270,"allowSx3Alias":true},
  {"titleId":"tmdb-series-261483","year":2023,"type":"series","name":"Living Europa","slug":"living-europa","assetId":68236,"minDurationSeconds":1500},
  {"titleId":"tmdb-series-319913","year":2026,"type":"series","name":"Llengua i societat","slug":"llengua-i-societat","assetId":75657,"minDurationSeconds":240,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1473736","year":2025,"type":"movie","name":"Mãe vol dir mare","slug":"mae-vol-dir-mare","assetId":6339675,"minDurationSeconds":2600},
  {"titleId":"tmdb-series-295727","year":2019,"type":"series","name":"Manduka","slug":"manduka","assetId":59536,"minDurationSeconds":1500,"allowSx3Alias":true},
  {"titleId":"tmdb-series-309170","year":2025,"type":"series","name":"Manduka Duo","slug":"manduka-duo","assetId":75116,"minDurationSeconds":1500,"allowSx3Alias":true},
  {"titleId":"tmdb-series-277935","year":2023,"type":"series","name":"Manduka family","slug":"manduka-family","assetId":67156,"minDurationSeconds":1500,"allowSx3Alias":true},
  {"titleId":"tmdb-series-283448","year":2025,"type":"series","name":"Manicòmics","slug":"manicomics","assetId":72396,"minDurationSeconds":1800},
  {"titleId":"tmdb-series-285883","year":2025,"type":"series","name":"Manualitats en un tik tak","slug":"manualitats-en-un-tik-tak","assetId":72476,"minDurationSeconds":480,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-804767","year":2021,"type":"movie","name":"La Gemma té un pla","slug":"la-gemma-te-un-pla","assetId":6243222,"minDurationSeconds":4300},
  {"titleId":"tmdb-movie-553998","year":2018,"type":"movie","name":"La gent de l'escala","slug":"la-gent-de-lescala","assetId":5788564,"minDurationSeconds":3300},
  {"titleId":"tmdb-movie-1388344","year":2012,"type":"movie","name":"La gran aventura de La Canadenca","slug":"la-gran-aventura-de-la-canadenca","assetId":4368090,"minDurationSeconds":3100},
  {"titleId":"tmdb-series-300560","year":2026,"type":"series","name":"La gran cita","slug":"la-gran-cita","assetId":75716,"minDurationSeconds":2700},
  {"titleId":"tmdb-series-307345","year":2019,"type":"series","name":"La gran il·lusió","slug":"la-gran-illusio","assetId":58497,"minDurationSeconds":2400},
  {"titleId":"tmdb-series-297046","year":2022,"type":"series","name":"La gran vetllada","slug":"la-gran-vetllada","assetId":64256,"minDurationSeconds":3300},
  {"titleId":"tmdb-movie-368308","year":2015,"type":"movie","name":"La Granja del pas","slug":"la-granja-del-pas","assetId":5580881,"minDurationSeconds":4800},
  {"titleId":"tmdb-movie-1430477","year":2025,"type":"movie","name":"La història desconeguda","slug":"la-historia-desconeguda","assetId":6325159,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-1715762","year":2011,"type":"movie","name":"La mirada de l'Anna","slug":"la-mirada-de-lanna","assetId":6331119,"minDurationSeconds":3200},
  {"titleId":"tmdb-movie-724112","year":2020,"type":"movie","name":"La nova escola","slug":"la-nova-escola-llargmetratge","assetId":6140004,"minDurationSeconds":5000},
  {"titleId":"tmdb-movie-1354976","year":2011,"type":"movie","name":"La Rambla: secrets d'un escenari","slug":"la-rambla-secrets-dun-escenari","assetId":3815850,"minDurationSeconds":2900},
  {"titleId":"tmdb-series-237827","year":2023,"type":"series","name":"La Puntual","slug":"la-puntual","assetId":66476,"minDurationSeconds":4500,"pinnedEpisode":{"id":6238602,"slug":"t1xc1-ens-posem-de-vint-i-un-botons"}},
  {"titleId":"tmdb-series-238513","year":2023,"type":"series","name":"La travessa","slug":"la-travessa","assetId":66556,"minDurationSeconds":3000},
  {"titleId":"tmdb-series-250986","year":2023,"type":"series","name":"La turra","slug":"la-turra","assetId":68136,"minDurationSeconds":1800},
  {"titleId":"tmdb-movie-1879972","year":2026,"type":"movie","name":"La via Maragall","slug":"la-via-maragall","assetId":6442342,"minDurationSeconds":5000},
  // 2023 L'espill original production confirmed by Catalan Films; 2024 broadcast, same documentary.
  {"titleId":"tmdb-movie-1310133","year":2023,"type":"movie","name":"L'espill","slug":"lespill","assetId":6278807,"minDurationSeconds":5100},
  {"titleId":"tmdb-movie-435248","year":2014,"type":"movie","name":"L'estelada de Verdun","slug":"lestelada-de-verdun","assetId":5232331,"minDurationSeconds":5200},
  {"titleId":"tmdb-movie-1005855","year":2022,"type":"movie","name":"L'eternitat","slug":"leternitat","assetId":6157014,"minDurationSeconds":4100},
  // 2018 production/2019 TV premiere for La Bressola; documentary, not a concert.
  {"titleId":"tmdb-movie-1317593","year":2024,"type":"movie","name":"La banda del pati","slug":"la-banda-del-pati","assetId":6292999,"minDurationSeconds":3900},
  {"titleId":"tmdb-movie-1728052","year":2015,"type":"movie","name":"La Barceloneta, retrat d'un barri","slug":"barceloneta-retrat-dun-barri","assetId":5532346,"minDurationSeconds":3600},
  {"titleId":"tmdb-movie-1077588","year":2019,"type":"movie","name":"La Bressola. 40 anys d'immersió a la Catalunya Nord","slug":"la-bressola-40-anys-dimmersio-a-la-catalunya-nord","assetId":5857352,"minDurationSeconds":3700},
  {"titleId":"tmdb-series-339241","year":2026,"type":"series","name":"La bugaderia","slug":"la-bugaderia","assetId":77116,"minDurationSeconds":2400},
  {"titleId":"tmdb-series-305278","year":2025,"type":"series","name":"La cabra","slug":"la-cabra","assetId":74816,"minDurationSeconds":1200},
  {"titleId":"tmdb-movie-1800693","year":2026,"type":"movie","name":"La cadira buida","slug":"la-cadira-buida","assetId":6430672,"minDurationSeconds":2900},
  {"titleId":"tmdb-movie-835937","year":2021,"type":"movie","name":"La capsa vermella. La guerra infinita d'Antoni Campañà","slug":"la-capsa-vermella-la-guerra-infinita-dantoni-campana","assetId":6103558,"minDurationSeconds":3300},
  {"titleId":"tmdb-movie-1525173","year":2014,"type":"movie","name":"La Jonquera: 20 anys sense frontera","slug":"la-jonquera-vint-anys-sense-frontera","assetId":5126211,"minDurationSeconds":3200},
  {"titleId":"tmdb-series-290167","year":2025,"type":"series","name":"La jugada de Maquiavel","slug":"la-jugada-de-maquiavel","assetId":72996,"minDurationSeconds":3100},
  {"titleId":"tmdb-movie-1872630","year":2026,"type":"movie","name":"La Marató que parla neuro: com s'ha fet el disc","slug":"la-marato-que-parla-neuro-com-sha-fet-el-disc","assetId":6438690,"minDurationSeconds":1500},
  // Hospital de Bellvitge confirms 25 November 2023 documentary premiere; not the separate concert.
  {"titleId":"tmdb-movie-1715750","year":2019,"type":"movie","name":"La Sagi, una pionera del Barça","slug":"la-sagi-una-pionera-del-barca","assetId":5829196,"minDurationSeconds":3000},
  {"titleId":"tmdb-series-270473","year":2024,"type":"series","name":"La selva","slug":"la-selva","assetId":71276,"minDurationSeconds":4500},
  {"titleId":"tmdb-movie-1199075","year":2023,"type":"movie","name":"La Simfonia dels Herois","slug":"la-simfonia-dels-herois","assetId":6274776,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-1516016","year":2024,"type":"movie","name":"Les del criquet","slug":"19032024","assetId":6271600,"minDurationSeconds":3700},
  {"titleId":"tmdb-movie-1473633","year":2021,"type":"movie","name":"Les llistes de Trias i Peitx. El Schindler català","slug":"les-llistes-de-trias-i-peitx-el-schindler-catala","assetId":6127907,"minDurationSeconds":3000},
  // Lo repte olímpic primary is PUBNC; exact publicly listed complete chapter 8 is PUB.
  {"titleId":"tmdb-movie-1521186","year":2025,"type":"movie","name":"Lluc, una crònica de la pastisseria","slug":"lluc-una-cronica-de-la-pastisseria","assetId":6356481,"minDurationSeconds":2950},
  {"titleId":"tmdb-series-270863","year":2024,"type":"series","name":"Lo repte","slug":"lo-repte","assetId":71636,"minDurationSeconds":1350},
  {"titleId":"tmdb-series-334597","year":2026,"type":"series","name":"Lo repte olímpic","slug":"lo-repte-olimpic","assetId":76816,"minDurationSeconds":600,"pinnedEpisode":{"id":6421251,"slug":"t1xc8-va-passar-de-quedar-se-fora-a-anar-als-jjoo-en-24-hores-el-cas-de-daniela-terol"}},
  {"titleId":"tmdb-series-245912","year":2024,"type":"series","name":"Love cost","slug":"love-cost","assetId":69256,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1887189","year":2025,"type":"movie","name":"Hospital de campanya. Una ciutat al cor de Barcelona","slug":"hospital-de-campanya-una-ciutat-al-cor-de-barcelona","assetId":6441803,"minDurationSeconds":2700},
  {"titleId":"tmdb-movie-612859","year":2019,"type":"movie","name":"Idrissa, crònica d'una mort qualsevol","slug":"idrissa-cronica-duna-mort-qualsevol","assetId":6195616,"minDurationSeconds":5400},
  {"titleId":"tmdb-series-305770","year":2025,"type":"series","name":"Jo soc la Raisa","slug":"jo-soc-la-raisa","assetId":74856,"minDurationSeconds":900},
  {"titleId":"tmdb-series-246883","year":2017,"type":"series","name":"Joc de cartes","slug":"joc-de-cartes","assetId":55896,"minDurationSeconds":3600},
  {"titleId":"tmdb-movie-1677606","year":2026,"type":"movie","name":"Jordi i Nil, la conversa infinita","slug":"jordi-i-nil-la-conversa-infinita","assetId":6403546,"minDurationSeconds":3300},
  {"titleId":"tmdb-movie-1490119","year":2025,"type":"movie","name":"Jordi Mir. Pompeufabrant Catalunya","slug":"jordi-mir-pompeufabrant-catalunya","assetId":6375434,"minDurationSeconds":4200},
  {"titleId":"tmdb-series-279315","year":2021,"type":"series","name":"Jugada mestra","slug":"jugada-mestra","assetId":61596,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1391237","year":2011,"type":"movie","name":"Gitanos catalans!","slug":"gitanos-catalans","assetId":4299350,"minDurationSeconds":2900},
  {"titleId":"tmdb-series-290996","year":2024,"type":"series","name":"Gramàtica, lèxic i ortografia","slug":"gramatica-lexic-ortografia","assetId":71376,"minDurationSeconds":180},
  {"titleId":"tmdb-series-291201","year":2024,"type":"series","name":"Grans artistes universals","slug":"grans-artistes-universals","assetId":69976,"minDurationSeconds":180},
  {"titleId":"tmdb-series-291209","year":2024,"type":"series","name":"Grans compositors","slug":"grans-compositors","assetId":71796,"minDurationSeconds":180,"allowSx3Alias":true},
  {"titleId":"tmdb-series-301650","year":2025,"type":"series","name":"Física. El moviment","slug":"fisica-el-moviment","assetId":72419,"minDurationSeconds":120},
  {"titleId":"tmdb-movie-1285287","year":2013,"type":"movie","name":"Forenses","slug":"forenses","assetId":4756911,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1356429","year":2024,"type":"movie","name":"Et faran un home","slug":"et-faran-un-home","assetId":6313181,"minDurationSeconds":3600},
  {"titleId":"tmdb-movie-667187","year":2011,"type":"movie","name":"ETA a la ciutat dels sants. Un atemptat al cor de Catalunya","slug":"eta-a-la-ciutat-dels-sants","assetId":3441011,"minDurationSeconds":3300},
  {"titleId":"tmdb-series-261485","year":2023,"type":"series","name":"Ets un motivat","slug":"ets-un-motivat","assetId":68216,"minDurationSeconds":600},
  {"titleId":"tmdb-series-196632","year":2022,"type":"series","name":"Eufòria","slug":"euforia","assetId":63476,"minDurationSeconds":2400},
  {"titleId":"tmdb-series-294153","year":2025,"type":"series","name":"Eufòria Dance Kids","slug":"euforia-dance-kids","assetId":74136,"minDurationSeconds":3600,"allowSx3Alias":true},
  {"titleId":"tmdb-series-215101","year":2022,"type":"series","name":"Eufòria Street Dance","slug":"euforia-street-dance","assetId":65356,"minDurationSeconds":2400},
  {"titleId":"tmdb-movie-1521203","year":2020,"type":"movie","name":"Ferran Latorre. Més enllà dels 8.000","slug":"ferran-latorre-mes-enlla-dels-8000","assetId":6069403,"minDurationSeconds":3300},
  {"titleId":"tmdb-series-271379","year":2025,"type":"series","name":"Experiment Aüc","slug":"experiment-auc","assetId":72496,"minDurationSeconds":1200},
  {"titleId":"tmdb-movie-1366194","year":2019,"type":"movie","name":"Fabra, diccionari d'un home sense biografia","slug":"fabra-diccionari-dun-home-sense-biografia","assetId":5845287,"minDurationSeconds":3000},
  {"titleId":"tmdb-series-252290","year":2024,"type":"series","name":"Fang!","slug":"fang","assetId":69756,"minDurationSeconds":1500,"allowSx3Alias":true},
  {"titleId":"tmdb-series-297128","year":2026,"type":"series","name":"Fanzone","slug":"fanzone","assetId":75136,"minDurationSeconds":3600},
  {"titleId":"tmdb-series-275727","year":2024,"type":"series","name":"Faraday","slug":"faraday","assetId":71716,"minDurationSeconds":900,"allowSx3Alias":true},
  {"titleId":"tmdb-series-289467","year":2025,"type":"series","name":"Emocionari il·lustrat","slug":"emocionari-illustrat","assetId":72456,"minDurationSeconds":1200},
  {"titleId":"tmdb-series-291210","year":2024,"type":"series","name":"Entendre el canvi climàtic","slug":"entendre-el-canvi-climatic","assetId":70036,"minDurationSeconds":180},
  {"titleId":"tmdb-series-334199","year":2026,"type":"series","name":"Entendre les matemàtiques","slug":"entendre-les-matematiques","assetId":75659,"minDurationSeconds":180},
  {"titleId":"tmdb-movie-1711015","year":2026,"type":"movie","name":"Entre el seny i la rauxa","slug":"entre-el-seny-i-la-rauxa","assetId":6408526,"minDurationSeconds":3000},
  {"titleId":"tmdb-series-271405","year":2025,"type":"series","name":"Entre quatre parets","slug":"entre-quatre-parets","assetId":72716,"minDurationSeconds":1200},
  {"titleId":"tmdb-series-244637","year":2024,"type":"series","name":"Èpic nails","slug":"epic-nails","assetId":69076,"minDurationSeconds":1500},
  {"titleId":"tmdb-movie-1297012","year":2020,"type":"movie","name":"Ernest Lluch, lliure i atrevit","slug":"ernest-lluch-lliure-i-atrevit","assetId":6068213,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1781081","year":2023,"type":"movie","name":"Escape Room","slug":"escape-room","assetId":6227240,"minDurationSeconds":5100},
  {"titleId":"tmdb-series-270876","year":2024,"type":"series","name":"Escolta el teu cos","slug":"escolta-el-teu-cos","assetId":71076,"minDurationSeconds":420,"allowSx3Alias":true},
  {"titleId":"tmdb-series-270470","year":2017,"type":"series","name":"Està passant","slug":"esta-passant","assetId":56536,"minDurationSeconds":1200},
  {"titleId":"tmdb-series-261068","year":2024,"type":"series","name":"Estic AFK","slug":"estic-afk","assetId":68556,"minDurationSeconds":600},
  {"titleId":"tmdb-movie-1618855","year":2026,"type":"movie","name":"Els assassins del Capitán Trueno","slug":"els-assassins-del-capitan-trueno","assetId":6381286,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-667186","year":2017,"type":"movie","name":"Els dies clau","slug":"els-dies-clau","assetId":5693391,"minDurationSeconds":2700},
  {"titleId":"tmdb-movie-588718","year":2013,"type":"movie","name":"Els homes que volien pujar una muntanya de més de 8.000 metres","slug":"els-homes-que-volien-pujar-una-muntanya-de-mes-de-8000-metres","assetId":5346271,"minDurationSeconds":3600},
  {"titleId":"tmdb-movie-1246689","year":2024,"type":"movie","name":"Els intocables de Carles Cases","slug":"14112024","assetId":6308863,"minDurationSeconds":5400},
  {"titleId":"tmdb-series-297490","year":2020,"type":"series","name":"Els meus fills","slug":"els-meus-fills","assetId":61356,"minDurationSeconds":2400},
  {"titleId":"tmdb-series-297484","year":2018,"type":"series","name":"Els meus pares","slug":"els-meus-pares","assetId":58017,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1024523","year":2022,"type":"movie","name":"Els nens de la riuada","slug":"els-nens-de-la-riuada","assetId":6176147,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1473630","year":2015,"type":"movie","name":"Els oblidats de la línia Maginot","slug":"els-oblidats-de-la-linia-maginot","assetId":5553054,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1319579","year":2023,"type":"movie","name":"Els Pets: Bon dia, joves!","slug":"els-pets-bon-dia-joves","assetId":6206277,"minDurationSeconds":3300},
  {"titleId":"tmdb-movie-1889648","year":2026,"type":"movie","name":"Els Pets: \"Agost\" i \"Bon dia\"","slug":"els-pets-agost-i-bon-dia","assetId":6400064,"minDurationSeconds":6300},
  {"titleId":"tmdb-movie-1889649","year":2026,"type":"movie","name":"Els Pets: \"Som\" i \"Calla i balla!\"","slug":"els-pets-som-i-calla-i-balla","assetId":6398428,"minDurationSeconds":6000},
  {"titleId":"tmdb-series-338951","year":2026,"type":"series","name":"Els secrets de Gaudí","slug":"els-secrets-de-gaudi","assetId":77096,"minDurationSeconds":600,"allowSx3Alias":true},
  {"titleId":"tmdb-series-292894","year":2025,"type":"series","name":"Els secrets del cos","slug":"secrets-cos","assetId":73596,"minDurationSeconds":30,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1689495","year":2010,"type":"movie","name":"El preu de volar","slug":"el-preu-de-volar","assetId":2240259},
  {"titleId":"tmdb-movie-1340507","year":2024,"type":"movie","name":"El riu renascut","slug":"el-riu-renascut","assetId":6297319},
  {"titleId":"tmdb-movie-230845","year":2011,"type":"movie","name":"El senyor ha fet en mi meravelles","slug":"el-senyor-ha-fet-en-mi-meravelles","assetId":5614890,"minDurationSeconds":8760},
  {"titleId":"tmdb-movie-1319835","year":2024,"type":"movie","name":"El swing de la Feliu","slug":"el-swing-de-la-feliu","assetId":6293159},
  {"titleId":"tmdb-series-301627","year":2025,"type":"series","name":"El taller literari","slug":"taller-literari","assetId":72418,"allowSx3Alias":true},
  {"titleId":"tmdb-series-285929","year":2025,"type":"series","name":"El tàper de la iaia","slug":"taper-iaia","assetId":72536},
  {"titleId":"tmdb-movie-1239705","year":1993,"type":"movie","name":"El temps i els conways","slug":"el-temps-i-els-conways","assetId":6075874,"minDurationSeconds":8400},
  {"titleId":"tmdb-movie-319332","year":2014,"type":"movie","name":"El tram final","slug":"el-tram-final","assetId":5576757,"minDurationSeconds":3480},
  {"titleId":"tmdb-series-254649","year":2024,"type":"series","name":"El tros","slug":"el-tros","assetId":66756},
  {"titleId":"tmdb-movie-1648761","year":2025,"type":"movie","name":"El petit peó","slug":"el-petit-peo","assetId":6406509,"minDurationSeconds":4800},
  {"titleId":"tmdb-series-335947","year":2026,"type":"series","name":"El doble","slug":"el-doble","assetId":77056},
  {"titleId":"tmdb-series-94396","year":2013,"type":"series","name":"El foraster","slug":"el-foraster","assetId":51576},
  {"titleId":"tmdb-series-123863","year":2021,"type":"series","name":"El judici","slug":"el-judici","assetId":62756},
  {"titleId":"tmdb-series-261210","year":2020,"type":"series","name":"El llenguado","slug":"el-llenguado","assetId":60176},
  {"titleId":"tmdb-series-244638","year":2024,"type":"series","name":"Futbol modest","slug":"futbol-modest","assetId":69036,"minDurationSeconds":1800},
  {"titleId":"tmdb-movie-1356310","year":2024,"type":"movie","name":"Gàdor i els taurons","slug":"gador-i-els-taurons","assetId":6299890,"minDurationSeconds":3300},
  {"titleId":"tmdb-movie-1473644","year":1984,"type":"movie","name":"Garbo, l'espia que va enganyar Hitler","slug":"17022010","assetId":6263002,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1715742","year":2002,"type":"movie","name":"Gaudí, l'arquitecte de la natura","slug":"gaudi-larquitecte-de-la-natura","assetId":6409448,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1560401","year":2025,"type":"movie","name":"El llenguatge oblidat","slug":"el-llenguatge-oblidat","assetId":6342139},
  {"titleId":"tmdb-series-296975","year":2022,"type":"series","name":"El local","slug":"el-local","assetId":64037},
  {"titleId":"tmdb-movie-1522147","year":2025,"type":"movie","name":"El mètode Fuentes","slug":"29072025","assetId":6352255},
  {"titleId":"tmdb-series-302393","year":2025,"type":"series","name":"El meu club, la meva vida","slug":"el-meu-club-la-meva-vida","assetId":74456},
  {"titleId":"tmdb-series-259402","year":2024,"type":"series","name":"El millor salt","slug":"el-millor-salt","assetId":70836},
  {"titleId":"tmdb-series-254618","year":2024,"type":"series","name":"El món de Pepe Rubianes","slug":"el-mon-de-pepe-rubianes","assetId":70296},
  {"titleId":"tmdb-series-249994","year":2024,"type":"series","name":"El món del Pot Petit","slug":"mon-pot-petit","assetId":69497,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1356256","year":2015,"type":"movie","name":"El pati del darrere","slug":"el-pati-del-darrere","assetId":5567858},
  {"titleId":"tmdb-series-295487","year":2023,"type":"series","name":"Dopamina","slug":"dopamina","assetId":68056},
  {"titleId":"tmdb-series-74406","year":2015,"type":"series","name":"Economia en colors","slug":"economia-en-colors","assetId":54156},
  {"titleId":"tmdb-movie-1602844","year":2025,"type":"movie","name":"Any 2025: Edició de Lux","slug":"el-monoleg-de-lany-edicio-de-lux","assetId":6377724},
  {"titleId":"tmdb-movie-1403398","year":2024,"type":"movie","name":"Any 2024 - \"El 24\"","slug":"el-24","assetId":6316935},
  {"titleId":"tmdb-movie-335293","year":2015,"type":"movie","name":"El cafè de la Marina","slug":"el-cafe-de-la-marina","assetId":5491493},
  {"titleId":"tmdb-movie-1767951","year":2026,"type":"movie","name":"El cas de l'avi pistoler","slug":"el-cas-de-lavi-pistoler","assetId":6424022},
  {"titleId":"tmdb-movie-396780","year":2014,"type":"movie","name":"El cas dels catalans","slug":"el-cas-dels-catalans","assetId":5234291},
  {"titleId":"tmdb-movie-1510792","year":2025,"type":"movie","name":"El Cercle. Al costat bo de la història","slug":"el-cercle-al-costat-bo-de-la-historia","assetId":6350789},
  {"titleId":"tmdb-movie-1296580","year":2022,"type":"movie","name":"El concert de l'S3","slug":"el-concert-de-ls3","assetId":6194116,"allowSx3Alias":true},
  {"titleId":"tmdb-series-296615","year":2010,"type":"series","name":"El convidat","slug":"el-convidat","assetId":45896},
  {"titleId":"tmdb-movie-1468308","year":2025,"type":"movie","name":"Des del silenci: Els garrotxins als camps nazis","slug":"des-del-silenci-els-garrotxins-als-camps-nazis","assetId":6336697},
  {"titleId":"tmdb-movie-888737","year":2020,"type":"movie","name":"Dibuixant Max","slug":"dibuixant-max","assetId":6101412},
  {"titleId":"tmdb-movie-1353925","year":2023,"type":"movie","name":"Dilluns","slug":"dilluns","assetId":6299061},
  {"titleId":"tmdb-movie-1402203","year":2024,"type":"movie","name":"Dones de la ràdio","slug":"dones-de-la-radio","assetId":6329495},
  {"titleId":"tmdb-movie-1765334","year":2026,"type":"movie","name":"Dones de ràdio","slug":"dones-de-radio","assetId":6422908},
  {"titleId":"tmdb-movie-1323662","year":2021,"type":"movie","name":"Dones i economies transformadores al Marroc","slug":"dones-i-economies-transformadores-al-marroc","assetId":6131666},
  {"titleId":"tmdb-movie-1356332","year":2024,"type":"movie","name":"Grisú, la tragèdia de Fígols","slug":"grisu-la-tragedia-de-figols","assetId":6303077,"minDurationSeconds":3600},
  {"titleId":"tmdb-movie-530637","year":2018,"type":"movie","name":"Hackers 1-O","slug":"hackers-1-o","assetId":5770892,"minDurationSeconds":1800},
  {"titleId":"tmdb-series-278485","year":2023,"type":"series","name":"Dèficit d'atenció","slug":"deficit-datencio","assetId":68756},
  {"titleId":"tmdb-series-341703","year":2026,"type":"series","name":"Diari d'un actor","slug":"diari-d-un-actor","assetId":77276},
  {"titleId":"tmdb-series-302157","year":2025,"type":"series","name":"Diaris fotogràfics","slug":"diaris-fotografics","assetId":74536},
  {"titleId":"tmdb-series-84904","year":2000,"type":"series","name":"Crims, la sèrie","slug":"crims-la-serie","assetId":154627728},
  {"titleId":"tmdb-series-256543","year":2024,"type":"series","name":"Cuina com puguis","slug":"cuina-com-puguis","assetId":70536},
  {"titleId":"tmdb-series-295484","year":2023,"type":"series","name":"Cuina salvatge","slug":"cuina-salvatge","assetId":67176},
  {"titleId":"tmdb-movie-1399425","year":2022,"type":"movie","name":"Any 2022 - \"Curraràs\"","slug":"curraras","assetId":6194224},
  {"titleId":"tmdb-series-284595","year":2024,"type":"series","name":"Cute","slug":"cute","assetId":67136,"allowSx3Alias":true},
  {"titleId":"tmdb-series-297011","year":2022,"type":"series","name":"D_RAP","slug":"d-rap","assetId":64096},
  {"titleId":"tmdb-movie-1405591","year":2024,"type":"movie","name":"Dagoll Dagom: Llegat","slug":"dagoll-dagom-llegat","assetId":6316915},
  {"titleId":"tmdb-series-299714","year":2025,"type":"series","name":"De concert amb el SX3","slug":"de-concert-amb-sx3","assetId":74176,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1515994","year":2025,"type":"movie","name":"De concert amb els Beta","slug":"de-concert-amb-els-beta","assetId":6347593,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1558104","year":2025,"type":"movie","name":"De Gaza a Catalunya. Vides interrompudes, futurs en construcció","slug":"de-gaza-a-catalunya-vides-interrompudes-futurs-en-construccio","assetId":6361543},
  {"titleId":"tmdb-series-284584","year":2024,"type":"series","name":"De la cullera a la ciutat","slug":"de-la-cullera-a-la-ciutat","assetId":68916},

  {"titleId":"tmdb-series-243294","year":2024,"type":"series","name":"Cita bestial","slug":"cita-bestial","assetId":68876},
  {"titleId":"tmdb-series-270840","year":2022,"type":"series","name":"Col·lapse","slug":"collapse","assetId":65036},
  {"titleId":"tmdb-series-250938","year":2024,"type":"series","name":"Conde & Fonde","slug":"conde-fonde","assetId":68036,"allowSx3Alias":true},
  {"titleId":"tmdb-series-296959","year":2024,"type":"series","name":"Club Tàndem","slug":"club-tandem","assetId":72056},
  {"titleId":"tmdb-series-110218","year":2019,"type":"series","name":"Coolhunters","slug":"coolhunters","assetId":59696},
  {"titleId":"tmdb-series-258890","year":2020,"type":"series","name":"Cover","slug":"cover","assetId":61476,"minDurationSeconds":180},
  {"titleId":"tmdb-series-279052","year":2015,"type":"series","name":"Còmics","slug":"comics","assetId":53596},
  {"titleId":"tmdb-series-279207","year":2016,"type":"series","name":"Còmics Show","slug":"comics-show","assetId":54696},
  {"titleId":"tmdb-series-59142","year":2008,"type":"series","name":"Crackòvia","slug":"crackovia","assetId":21405},
  {"titleId":"tmdb-series-261097","year":2023,"type":"series","name":"Clímax","slug":"climax","assetId":68176},
  {"titleId":"tmdb-series-292410","year":2025,"type":"series","name":"Consells cibersaludables","slug":"consells-cibersaludables","assetId":73416,"minDurationSeconds":30,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1323674","year":2021,"type":"movie","name":"Colòmbia. L'hora de la veritat","slug":"colombia-lhora-de-la-veritat","assetId":6130771},
  {"titleId":"tmdb-movie-1645839","year":2012,"type":"movie","name":"Conxita Badia no existeix","slug":"conxita-badia-no-existeix","assetId":4406311},
  {"titleId":"tmdb-movie-202550","year":2012,"type":"movie","name":"Comediants, amb el sol a la maleta","slug":"comediants-amb-el-sol-a-la-maleta","assetId":4749071},
  {"titleId":"tmdb-movie-1512560","year":2017,"type":"movie","name":"Concert \"Volem acollir\"","slug":"concert-volem-acollir","assetId":5650350},
  {"titleId":"tmdb-movie-1663427","year":2026,"type":"movie","name":"Concert Companyia Elèctrica Dharma: recordant Josep Fortuny","slug":"concert-companyia-electrica-dharma-recordant-josep-fortuny","assetId":6394711},
  {"titleId":"tmdb-movie-1893314","year":2025,"type":"movie","name":"Concert de Sant Esteve 2025","slug":"concert-de-sant-esteve-2025","assetId":6377871},
  {"titleId":"tmdb-movie-1892852","year":2026,"type":"movie","name":"Concert de Sant Esteve 2026","slug":"concert-de-sant-esteve-2026","assetId":6444588},

  {"titleId":"tmdb-movie-1295948","year":2022,"type":"movie","name":"Canta i balla amb l'S3","slug":"canta-i-balla-amb-ls3","assetId":6190749,"allowSx3Alias":true},
  {"titleId":"tmdb-series-258727","year":2003,"type":"series","name":"Cantada d'havaneres","slug":"cantada-dhavaneres","assetId":52676},
  {"titleId":"tmdb-movie-1784678","year":2024,"type":"movie","name":"Canviant les regles del joc","slug":"canviant-les-regles-del-joc","assetId":6426128},
  {"titleId":"tmdb-series-247625","year":2024,"type":"series","name":"Canvis","slug":"canvis","assetId":69216,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1356430","year":2024,"type":"movie","name":"Carles Sabater. No espereu res de mi","slug":"carles-sabater-no-espereu-res-de-mi","assetId":6307129},
  {"titleId":"tmdb-movie-1426962","year":2024,"type":"movie","name":"Casa Bloc, rehabilitació d'una idea","slug":"casa-bloc-rehabilitacio-duna-idea","assetId":6271115},
  {"titleId":"tmdb-movie-1302451","year":2023,"type":"movie","name":"Castelleres, tossudament alçades","slug":"castelleres-tossudament-alcades","assetId":6342813},
  {"titleId":"tmdb-movie-1468874","year":2025,"type":"movie","name":"La casa negra","slug":"la-casa-negra","assetId":6336106,"minDurationSeconds":3300},
  {"titleId":"tmdb-movie-1619786","year":2023,"type":"movie","name":"La ciutat del mar","slug":"la-ciutat-del-mar","assetId":6379791,"minDurationSeconds":3300},
  {"titleId":"tmdb-movie-1426967","year":2017,"type":"movie","name":"La ciutat dels turistes","slug":"la-ciutat-dels-turistes","assetId":5663250,"minDurationSeconds":3600},
  {"titleId":"tmdb-movie-1052841","year":2022,"type":"movie","name":"La cuina dels homes","slug":"la-cuina-dels-homes","assetId":6283548,"minDurationSeconds":5500},
  {"titleId":"tmdb-movie-1328780","year":2023,"type":"movie","name":"La diva i la vida. Begoña Alberdi","slug":"la-diva-i-la-vida-begona-alberdi","assetId":6215041,"minDurationSeconds":4500},
  {"titleId":"tmdb-series-281472","year":2020,"type":"series","name":"Il·luminats","slug":"illuminats","assetId":56796,"minDurationSeconds":2100},
  {"titleId":"tmdb-series-295349","year":2025,"type":"series","name":"In college","slug":"in-college","assetId":73916,"minDurationSeconds":1500},
  {"titleId":"tmdb-movie-1269548","year":2024,"type":"movie","name":"In memoriam Biel","slug":"in-memoriam-biel","assetId":6307692,"minDurationSeconds":3900},
  {"titleId":"tmdb-series-285661","year":2022,"type":"series","name":"Incidents","slug":"incidents","assetId":65016,"minDurationSeconds":2400},
  {"titleId":"tmdb-series-321648","year":2026,"type":"series","name":"Increïble, però fals","slug":"increible-pero-fals","assetId":77256,"minDurationSeconds":900},
  {"titleId":"tmdb-movie-1492450","year":2011,"type":"movie","name":"Infància en risc","slug":"infancia-en-risc","assetId":3385990,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-1491432","year":2025,"type":"movie","name":"Infància sobreexposada","slug":"infancia-sobreexposada","assetId":6344498,"minDurationSeconds":3500},
  {"titleId":"tmdb-movie-1416739","year":2025,"type":"movie","name":"Infiltrats","slug":"infiltrats","assetId":6319194,"minDurationSeconds":3300},
  {"titleId":"tmdb-series-270877","year":2001,"type":"series","name":"InfoK","slug":"infok","assetId":135529974,"minDurationSeconds":900,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1444002","year":2025,"type":"movie","name":"Català, al resCat","slug":"catala-al-rescat","assetId":6328554},
  {"titleId":"tmdb-movie-1034730","year":2020,"type":"movie","name":"Catalunya Nord, la llengua enyorada","slug":"catalunya-nord-la-llengua-enyorada","assetId":6072385},
  {"titleId":"tmdb-movie-1451528","year":2023,"type":"movie","name":"Catalunya Nord: el català, a judici","slug":"catalunya-nord-el-catala-a-judici","assetId":6231365},
  {"titleId":"tmdb-series-301778","year":2011,"type":"series","name":"Catalunya salvatge","slug":"catalunya-salvatge","assetId":52576},
  {"titleId":"tmdb-series-297122","year":2021,"type":"series","name":"Celebrem!","slug":"celebrem","assetId":62616},
  {"titleId":"tmdb-movie-1569235","year":2010,"type":"movie","name":"Cerdà, un visionari maleït","slug":"cerda-un-visionari-maleit","assetId":2594859},

  {"titleId":"tmdb-series-291208","year":2024,"type":"series","name":"Biologia","slug":"biologia","assetId":72076,"allowSx3Alias":true,"minDurationSeconds":180},
  {"titleId":"tmdb-series-298901","year":2014,"type":"series","name":"Blanc sobre blanc","slug":"blanc-sobre-blanc","assetId":53016},
  {"titleId":"tmdb-series-270475","year":2024,"type":"series","name":"Bob in Translation","slug":"bob-in-translation","assetId":71456},
  {"titleId":"tmdb-movie-1405579","year":2024,"type":"movie","name":"Bola de Drac torna a casa","slug":"bola-de-drac-torna-a-casa","assetId":6315765},
  {"titleId":"tmdb-movie-1381391","year":2024,"type":"movie","name":"Boris Skossyreff, l'estafador que va ser rei","slug":"boris-skossyreff-lestafador-que-va-ser-rei","assetId":6382393},
  {"titleId":"tmdb-series-115522","year":2019,"type":"series","name":"BricoHeroes","slug":"bricoheroes","assetId":59896},
  {"titleId":"tmdb-movie-931205","year":2022,"type":"movie","name":"Bruixes, la gran mentida","slug":"bruixes-la-gran-mentida","assetId":6139961},
  {"titleId":"tmdb-movie-1305066","year":2024,"type":"movie","name":"Bye Bye Monstre","slug":"t1xc1-bye-bye-monstre","assetId":6258985,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1308917","year":2023,"type":"movie","name":"Júnior","slug":"t1xc1","assetId":6257763,"minDurationSeconds":6000},
  {"titleId":"tmdb-series-276212","year":2023,"type":"series","name":"Kanviem?","slug":"kanviem","assetId":68277,"minDurationSeconds":1400},
  {"titleId":"tmdb-series-295771","year":2023,"type":"series","name":"Kóreo","slug":"koreo","assetId":66016,"minDurationSeconds":2600,"allowSx3Alias":true},
  {"titleId":"tmdb-series-256717","year":2015,"type":"series","name":"Kukurota","slug":"kukurota","assetId":53256,"minDurationSeconds":1350,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1405603","year":2024,"type":"movie","name":"L'Adversari","slug":"t1xc1","assetId":6298053,"minDurationSeconds":6300},
  {"titleId":"tmdb-movie-1400338","year":2024,"type":"movie","name":"Camins de pau. El moviment pacifista a Catalunya","slug":"camins-de-pau-el-moviment-pacifista-a-catalunya","assetId":6313675},
  {"titleId":"tmdb-movie-1228796","year":2009,"type":"movie","name":"Camp d'Argelers","slug":"camp-dargelers-capitol-1","assetId":1681659},
  {"titleId":"tmdb-movie-1601261","year":2025,"type":"movie","name":"Canet Rock, abans que surti el sol","slug":"canet-rock-abans-que-surti-el-sol","assetId":6377422},
  {"titleId":"tmdb-movie-1239404","year":2024,"type":"movie","name":"Canigó 1883","slug":"canigo-1883","assetId":6317824},
  {"titleId":"tmdb-movie-1684413","year":2026,"type":"movie","name":"Alan, el musical","slug":"alan-el-musical","assetId":6401228,"allowSx3Alias":true},

  {"titleId":"tmdb-movie-1304592","year":2024,"type":"movie","name":"Atrapats per la pantalla","slug":"atrapats-per-la-pantalla","assetId":6287423},
  {"titleId":"tmdb-movie-1304589","year":2024,"type":"movie","name":"Atrapats per la pantalla: el repte","slug":"atrapats-per-la-pantalla-el-repte","assetId":6287421},
  {"titleId":"tmdb-series-338272","year":2026,"type":"series","name":"Aura","slug":"aura","assetId":76916},
  {"titleId":"tmdb-movie-1677222","year":2026,"type":"movie","name":"Avui: 50 anys en portada","slug":"avui-50-anys-en-portada","assetId":6400240},
  {"titleId":"tmdb-movie-1560803","year":2011,"type":"movie","name":"Balls robats","slug":"balls-robats","assetId":3729330},
  {"titleId":"tmdb-movie-1362675","year":2010,"type":"movie","name":"Barraques. La ciutat oblidada","slug":"barraques-la-ciutat-oblidada","assetId":2333059},
  {"titleId":"tmdb-series-297267","year":2021,"type":"series","name":"Batalla monumental","slug":"batalla-monumental","assetId":61716},
  {"titleId":"tmdb-series-321724","year":2026,"type":"series","name":"Ben parit","slug":"ben-parit","assetId":75936},
  {"titleId":"tmdb-series-301819","year":2025,"type":"series","name":"Bestial","slug":"bestial","assetId":74356},
  {"titleId":"tmdb-series-345154","year":2010,"type":"series","name":"Bestiari il·lustrat","slug":"bestiari","assetId":45616},
  {"titleId":"tmdb-series-336660","year":2004,"type":"series","name":"Bèsties","slug":"besties","assetId":159418288},
  {"titleId":"tmdb-series-271381","year":2025,"type":"series","name":"Bèsties i flames","slug":"besties-flames","assetId":72516},
  {"titleId":"tmdb-movie-1375815","year":2010,"type":"movie","name":"Anatomia d'un Rei","slug":"anatomia-dun-rei","assetId":3089930},
  {"titleId":"tmdb-movie-1561006","year":2025,"type":"movie","name":"Anhedonia, dins la depressió","slug":"anhedonia-dins-la-depressio","assetId":6361559},
  {"titleId":"tmdb-series-238523","year":2023,"type":"series","name":"Animals arquitectes","slug":"animals-arquitectes","assetId":68276},
  {"titleId":"tmdb-movie-1078240","year":2023,"type":"movie","name":"Atrapades entre dos mons","slug":"atrapades-entre-dos-mons","assetId":6198325},
  {"titleId":"tmdb-series-270471","year":2018,"type":"series","name":"Atrapa'm si pots","slug":"atrapam-si-pots","assetId":58216},
  {"titleId":"tmdb-series-255498","year":2024,"type":"series","name":"Atrapats","slug":"atrapats","assetId":70717},
  {"titleId":"tmdb-movie-381479","year":2010,"type":"movie","name":"Adéu, Espanya?","slug":"adeu-espanya","assetId":2935290},
  {"titleId":"tmdb-movie-1523232","year":2014,"type":"movie","name":"Adopcions, 18 anys després","slug":"adopcions-18-anys-despres","assetId":5073958},
  {"titleId":"tmdb-series-256859","year":2022,"type":"series","name":"L'hora de berenar","slug":"hora-berenar","assetId":65176,"minDurationSeconds":60,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1517061","year":2020,"type":"movie","name":"L'illa dels Bous","slug":"lilla-dels-bous","assetId":6051019,"minDurationSeconds":3600},
  {"titleId":"tmdb-movie-1405599","year":2024,"type":"movie","name":"L'il·lusionista","slug":"lillusionista","assetId":6316547,"minDurationSeconds":6000},
  {"titleId":"tmdb-movie-1292334","year":2024,"type":"movie","name":"Adoptats, amb l'amor no n'hi havia prou","slug":"adoptats-amb-lamor-no-nhi-havia-prou","assetId":6281755},
  {"titleId":"tmdb-series-292778","year":2025,"type":"series","name":"Afers interiors","slug":"afers-interiors","assetId":73436},
  {"titleId":"tmdb-movie-1277881","year":2024,"type":"movie","name":"Aitana Bonmatí Conca","slug":"aitana-bonmati-conca","assetId":6278399},
  {"titleId":"tmdb-series-281210","year":2023,"type":"series","name":"Això no és una cançó","slug":"aixo-no-es-una-canco","assetId":67756},
  {"titleId":"tmdb-movie-1315379","year":2024,"type":"movie","name":"Això no va de futbol","slug":"aixo-no-va-de-futbol","assetId":6292157},
  {"titleId":"tmdb-series-295952","year":2017,"type":"series","name":"Al cotxe!","slug":"al-cotxe","assetId":56576},
  {"titleId":"tmdb-movie-117176","year":2012,"type":"movie","name":"Al fossat","slug":"al-fossat","assetId":4468531},
  {"titleId":"tmdb-series-242572","year":2023,"type":"series","name":"Ale-hop","slug":"alehop","assetId":68796},
  {"titleId":"tmdb-movie-1579640","year":2025,"type":"movie","name":"Alerta inundable","slug":"alerta-inundable","assetId":6368697},
  {"titleId":"tmdb-movie-1316056","year":2024,"type":"movie","name":"\"Alta flipamenta\", amb Marc Sarrats","slug":"alta-flipamenta-amb-marc-sarrats","assetId":6291888},
  {"titleId":"tmdb-movie-1552761","year":2019,"type":"movie","name":"Altsasu: ferides obertes","slug":"altsasu-ferides-obertes","assetId":5815016},
  {"titleId":"tmdb-movie-1333095","year":2023,"type":"movie","name":"Amb tots vostès, Joan Pera","slug":"amb-tots-vostes-joan-pera","assetId":6238943},
  {"titleId":"tmdb-movie-1383739","year":2023,"type":"movie","name":"508 dies","slug":"508-dies","assetId":6309423},
  {"titleId":"tmdb-movie-660143","year":2012,"type":"movie","name":"1711. El Setge","slug":"1711-el-setge-de-cardona","assetId":4238530},
  {"titleId":"tmdb-movie-1447088","year":2025,"type":"movie","name":"A un lloc de la ment","slug":"a-un-lloc-de-la-ment","assetId":6407666},
  {"titleId":"tmdb-movie-1142887","year":2022,"type":"movie","name":"265 dies sense onades","slug":"265-dies-sense-onades","assetId":6167683},
  {"titleId":"tmdb-series-297127","year":2025,"type":"series","name":"8 coses a fer abans de morir","slug":"8-coses-a-fer-abans-de-morir","assetId":74116},
  {"titleId":"tmdb-series-286332","year":2025,"type":"series","name":"A mi també em passa","slug":"a-mi-tambe-em-passa","assetId":72676},
  {"titleId":"tmdb-series-258848","year":2021,"type":"series","name":"A2Veus","slug":"a-2-veus","assetId":62236},
  {"titleId": "tmdb-series-301777", "year": 2014, "type": "series", "name": "300", "slug": "300", "assetId": 52956},
  {"titleId": "tmdb-series-250937", "year": 1984, "type": "series", "name": "30 minuts", "slug": "30-minuts", "assetId": 120086514},
  {"titleId": "tmdb-series-301471", "year": 2025, "type": "series", "name": "A contracorrent: 10 anys d'Open Arms", "slug": "a-contracorrent-10-anys-open-arms", "assetId": 74476},
  {"titleId": "tmdb-series-278623", "year": 2010, "type": "series", "name": "Aràbia", "slug": "arabia", "assetId": 45716},
  {"titleId": "tmdb-series-262904", "year": 2024, "type": "series", "name": "A tocar de l'aigua", "slug": "a-tocar-de-laigua", "assetId": 71156},
  {"titleId": "tmdb-series-328961", "year": 1999, "type": "series", "name": "Catalunya des de l'aire", "slug": "catalunya-des-de-laire", "assetId": 119987170},
  {"titleId": "tmdb-series-254638", "year": 2024, "type": "series", "name": "Cibercrims", "slug": "cibercrims", "assetId": 70336},
  {"titleId": "tmdb-series-262925", "year": 2015, "type": "series", "name": "Cites 2.0", "slug": "cites20", "assetId": 53576},
  {"titleId": "tmdb-series-242576", "year": 2023, "type": "series", "name": "El cor de l'avi", "slug": "el-cor-de-lavi", "assetId": 68616},
  {"titleId": "tmdb-series-254652", "year": 2024, "type": "series", "name": "El fitxatge", "slug": "el-fitxatge", "assetId": 70216},
  {"titleId": "tmdb-series-238520", "year": 2023, "type": "series", "name": "El forense", "slug": "el-forense", "assetId": 68116},
  {"titleId": "tmdb-series-294115", "year": 2025, "type": "series", "name": "El negre té nom", "slug": "el-negre-te-nom", "assetId": 73656},
  {"titleId": "tmdb-series-270842", "year": 2024, "type": "series", "name": "El nou clam", "slug": "el-nou-clam", "assetId": 71696},
  {"titleId": "tmdb-series-318327", "year": 2026, "type": "series", "name": "Els 11 del Raval", "slug": "els-11-del-raval", "assetId": 75696},
  {"titleId": "tmdb-series-271384", "year": 2025, "type": "series", "name": "Els herois de Vandellòs I", "slug": "els-herois-de-vandellos-i", "assetId": 73536},
  {"titleId": "tmdb-series-214182", "year": 2006, "type": "series", "name": "Els Pirineus des de l'aire", "slug": "els-pirineus-des-de-l-aire", "assetId": 216501279},
  {"titleId": "tmdb-series-298777", "year": 2016, "type": "series", "name": "Generació selfie", "slug": "generacio-selfie", "assetId": 54896},
  {"titleId": "tmdb-series-337762", "year": 2026, "type": "series", "name": "Gent amb DO", "slug": "gent-amb-do", "assetId": 76936},
  {"titleId": "tmdb-series-271383", "year": 2024, "type": "series", "name": "Guimerà, el Nobel sense premi", "slug": "guimera-el-nobel-sense-premi", "assetId": 72136},
  {"titleId": "tmdb-series-285595", "year": 2025, "type": "series", "name": "Històries de l'escola", "slug": "histories-de-lescola", "assetId": 72836},
  {"titleId": "tmdb-series-314099", "year": 2026, "type": "series", "name": "Hristo, l'indomable", "slug": "hristo-lindomable", "assetId": 75477},
  {"titleId": "tmdb-series-337344", "year": 2026, "type": "series", "name": "Justo Molinero: el poder d'una veu", "slug": "justo-molinero-el-poder-duna-veu", "assetId": 76876},
  {"titleId": "tmdb-series-304779", "year": 2026, "type": "series", "name": "La fugida, veritats ocultes", "slug": "la-fugida-veritats-ocultes", "assetId": 75676},
  {"titleId": "tmdb-series-289716", "year": 2022, "type": "series", "name": "La pell dels murs", "slug": "la-pell-dels-murs", "assetId": 63956},
  {"titleId": "tmdb-series-307507", "year": 2025, "type": "series", "name": "Les cares de l'assetjament", "slug": "les-cares-de-lassetjament", "assetId": 75016},
  {"titleId": "tmdb-series-271382", "year": 2024, "type": "series", "name": "L’estafador de l’amor", "slug": "lestafador-de-lamor", "assetId": 71676},
  {"titleId": "tmdb-series-276523", "year": 2025, "type": "series", "name": "Llum, foc, destrucció!", "slug": "llum-foc-destruccio", "assetId": 73456},
  {"titleId": "tmdb-series-308605", "year": 2025, "type": "series", "name": "Montserrat mil·lenari", "slug": "montserrat-millenari", "assetId": 74996},
  {"titleId": "tmdb-series-276347", "year": 2024, "type": "series", "name": "Murs de silenci. Gran Escala 2000", "slug": "murs-de-silenci-gran-escala-2000", "assetId": 71836},
  {"titleId": "tmdb-series-345859", "year": 2026, "type": "series", "name": "Pau Casals", "slug": "pau-casals", "assetId": 77396},
  {"titleId": "tmdb-series-271380", "year": 2024, "type": "series", "name": "Polis", "slug": "polis", "assetId": 71496},
  {"titleId": "tmdb-series-269164", "year": 2024, "type": "series", "name": "Puig Antich. El llibre vermell", "slug": "puigantichelllibrevermell", "assetId": 69336},
  {"titleId": "tmdb-series-270472", "year": 2022, "type": "series", "name": "Quanta guerra!", "slug": "quanta-guerra", "assetId": 64376},
  {"titleId": "tmdb-series-250989", "year": 2009, "type": "series", "name": "Sense ficció", "slug": "sense-ficcio", "assetId": 27205},
  {"titleId": "tmdb-series-252626", "year": 2024, "type": "series", "name": "Tor", "slug": "tor", "assetId": 69956},
  {"titleId": "tmdb-series-273171", "year": 1996, "type": "series", "name": "Vides privades", "slug": "vides-privades", "assetId": 120086739},
  {"titleId": "tmdb-series-334448", "year": 2026, "type": "series", "name": "Xefs. Noves generacions", "slug": "xefs-noves-generacions", "assetId": 76796},
  {"titleId": "tmdb-movie-1891645", "year": 2026, "type": "movie", "name": "Els concerts de la Transició", "slug": "els-concerts-de-la-transicio", "assetId": 6444066},
  {"titleId": "tmdb-movie-1826909", "year": 2026, "type": "movie", "name": "Duel a 8.000 metres", "slug": "duel-a-8000-metres", "assetId": 6442534},
  {"titleId": "tmdb-movie-1862534", "year": 2026, "type": "movie", "name": "Infàncies líquides", "slug": "infancies-liquides", "assetId": 6440952},
  {"titleId": "tmdb-movie-1856902", "year": 2026, "type": "movie", "name": "Esperit Lliure. 50 anys", "slug": "esperit-lliure-50-anys", "assetId": 6439531},
  {"titleId": "tmdb-movie-1839176", "year": 2026, "type": "movie", "name": "Cuidadores, l'exèrcit invisible", "slug": "cuidadores-lexercit-invisible", "assetId": 6437064},
  {"titleId": "tmdb-movie-1829316", "year": 2026, "type": "movie", "name": "Un dia inesperat", "slug": "un-dia-inesperat", "assetId": 6436367},
  {"titleId": "tmdb-movie-1826805", "year": 2026, "type": "movie", "name": "Més enllà de les muntanyes", "slug": "mes-enlla-de-les-muntanyes", "assetId": 6436369},
  {"titleId": "tmdb-movie-1823170", "year": 2026, "type": "movie", "name": "Els 40 de Toni Bou", "slug": "els-40-de-toni-bou", "assetId": 6435442},
  {"titleId": "tmdb-movie-830624", "year": 2020, "type": "movie", "name": "Llum i llibertat", "slug": "llum-i-llibertat", "assetId": 6427622},
  {"titleId": "tmdb-movie-1777362", "year": 2026, "type": "movie", "name": "Catalunya-Madrid: La veritat de dos models econòmics", "slug": "catalunya-madrid-la-veritat-de-dos-models-economics", "assetId": 6425216},
  {"titleId": "tmdb-movie-1458304", "year": 2025, "type": "movie", "name": "On eres quan hi eres?", "slug": "on-eres-quan-hi-eres", "assetId": 6437561},
  {"titleId": "tmdb-movie-1383506", "year": 2024, "type": "movie", "name": "Imade", "slug": "imade", "assetId": 6434856},
  {"titleId": "tmdb-movie-1826809", "year": 2026, "type": "movie", "name": "El somni de Secret Myers", "slug": "el-somni-de-secret-myers", "assetId": 6434866},
  {"titleId": "tmdb-series-238526", "year": 2023, "type": "series", "name": "Punt de no retorn", "slug": "punt-de-no-retorn", "assetId": 67216},
  // Reviewed 941–960: exact programme + current original Catalan episode, or full published film.
  {"titleId":"tmdb-series-270864","year":2025,"type":"series","name":"Gemites","slug":"gemites","assetId":73216,"minDurationSeconds":600},
  {"titleId":"tmdb-series-335863","year":2026,"type":"series","name":"Gent de primera","slug":"gent-de-primera","assetId":76756,"minDurationSeconds":1500},
  {"titleId":"tmdb-series-292081","year":2025,"type":"series","name":"Gent EVA","slug":"gent-eva","assetId":73496,"minDurationSeconds":180},
  {"titleId":"tmdb-movie-1727994","year":2026,"type":"movie","name":"Genuïns, això és una altra lliga","slug":"genuins-aixo-es-una-altra-lliga","assetId":6413649,"minDurationSeconds":3300},
  {"titleId":"tmdb-series-291186","year":2024,"type":"series","name":"Geografia","slug":"geografia","assetId":71816,"minDurationSeconds":180,"allowSx3Alias":true},
  {"titleId":"tmdb-series-314898","year":2026,"type":"series","name":"Geometria","slug":"geometria","assetId":75176,"minDurationSeconds":180,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-248541","year":2012,"type":"movie","name":"Germanes","slug":"germanes-de-carol-lopez","assetId":3892070,"minDurationSeconds":4500},
  // Reviewed rows 1001–1020.
  {"titleId":"tmdb-movie-1892442","year":2026,"type":"movie","name":"Història d'una casa","slug":"historia-duna-casa","assetId":6444130,"minDurationSeconds":2100},
  {"titleId":"tmdb-series-243372","year":2024,"type":"series","name":"Històries de la primària","slug":"histories-de-la-primaria","assetId":68816,"minDurationSeconds":2400},
  {"titleId":"tmdb-series-295697","year":2022,"type":"series","name":"Històries gegants","slug":"histories-gegants","assetId":64136,"minDurationSeconds":1200},
  {"titleId":"tmdb-movie-1418250","year":2023,"type":"movie","name":"Insostenible, rere la brossa","slug":"insostenible","assetId":6226593,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1405911","year":2024,"type":"movie","name":"L'alegria que passa","slug":"t1xc1-lalegria-que-passa","assetId":6272631,"minDurationSeconds":5700},
  {"titleId":"tmdb-series-297543","year":2021,"type":"series","name":"L'au pair","slug":"au-pair","assetId":63116,"minDurationSeconds":2400},
  {"titleId":"tmdb-series-256540","year":2024,"type":"series","name":"L'eclipsi","slug":"eclipsi","assetId":70416,"minDurationSeconds":1200},
  {"titleId":"tmdb-movie-1403965","year":2022,"type":"movie","name":"L'empremta de Joan Fuster","slug":"lempremta-de-joan-fuster","assetId":6187754,"minDurationSeconds":4200},
  {"titleId":"tmdb-movie-282999","year":2014,"type":"movie","name":"L'endemà","slug":"lendema","assetId":5404231,"minDurationSeconds":5400},
  {"titleId":"tmdb-series-259629","year":2021,"type":"series","name":"Fons Rafael Tous","slug":"fons-rafael-tous","assetId":70716,"minDurationSeconds":90},
  {"titleId":"tmdb-series-232603","year":2006,"type":"series","name":"La família","slug":"familia","assetId":51056,"minDurationSeconds":1200,"allowSx3Alias":true,"pinnedEpisode":{"id":5868046,"slug":"la-familia-capitol-645"}},
  {"titleId":"tmdb-movie-1465910","year":2025,"type":"movie","name":"La fibra sensible","slug":"la-fibra-sensible","assetId":6368784,"minDurationSeconds":4200},
  {"titleId":"tmdb-movie-1442216","year":2023,"type":"movie","name":"La Fifla","slug":"la-fifla","assetId":6327843,"minDurationSeconds":1680},
  // Reviewed 1541–1560: Mésnit is the renamed 2015 Més324, same programme.
  {"titleId":"tmdb-movie-1462311","year":2022,"type":"movie","name":"Més enllà de La Cubana","slug":"mes-enlla-de-la-cubana","assetId":6151615,"minDurationSeconds":5250},
  {"titleId":"tmdb-series-270838","year":2015,"type":"series","name":"Mésnit","slug":"mesnit","assetId":54096,"minDurationSeconds":5400},
  {"titleId":"tmdb-series-293904","year":2007,"type":"series","name":"Mic","slug":"mic","assetId":231495433,"minDurationSeconds":540,"allowSx3Alias":true},
  // Individually audited 1601–1620. Select the original-version asset.
  {"titleId":"tmdb-movie-1636193","year":2026,"type":"movie","name":"Moure muntanyes (VO)","slug":"moure-muntanyes","assetId":6386649,"minDurationSeconds":3800},
  {"titleId":"tmdb-series-262341","year":2018,"type":"series","name":"Natura sàvia","slug":"natura-savia","assetId":58137,"minDurationSeconds":2400},
  // The broadcaster groups the two distinct 1985 and 1986 Oliana Molls
  // productions as T1/T2; each is independently pinned to its own full episode.
  {"titleId":"tmdb-series-285989","year":1985,"type":"series","name":"Oliana Molls","slug":"oliana-molls","assetId":56376,"minDurationSeconds":1100,"pinnedEpisode":{"id":5677523,"slug":"el-testament-de-lord-sebastian-apricot"}},
  {"titleId":"tmdb-series-285991","year":1986,"type":"series","name":"Oliana Molls","slug":"oliana-molls","assetId":56376,"minDurationSeconds":1100,"allowSx3Alias":true,"pinnedEpisode":{"id":5664866,"slug":"oliana-molls-1-el-cas-dels-cucurutxus"}},
  {"titleId":"tmdb-series-304135","year":2013,"type":"series","name":"Olor de colònia","slug":"olor-de-colonia","assetId":51696,"minDurationSeconds":4800},
  {"titleId":"tmdb-series-256179","year":2024,"type":"series","name":"On és la pasta?","slug":"on-es-la-pasta","assetId":70396,"minDurationSeconds":2700,"pinnedEpisode":{"id":6286525,"slug":"can-putades"}},
  {"titleId":"tmdb-series-72652","year":2011,"type":"series","name":"Òpera en texans","slug":"opera-en-texans","assetId":47276,"minDurationSeconds":1500},
  // Liceu project launched in 2022; current exact programme still offers original Catalan works.
  {"titleId":"tmdb-series-259563","year":2022,"type":"series","name":"Òh!pera","slug":"oh-pera","assetId":70876,"minDurationSeconds":1700},
  {"titleId":"tmdb-movie-1383737","year":2025,"type":"movie","name":"Pep Salsetes, el guardià de la cuina","slug":"pep-salsetes","assetId":6331446,"minDurationSeconds":4000},
  {"titleId":"tmdb-movie-1155697","year":2007,"type":"movie","name":"Pepe Sales: pobres, pobres","slug":"pepe-sales-pobres-pobres","assetId":5645865,"minDurationSeconds":4400},
  {"titleId":"tmdb-series-119196","year":1994,"type":"series","name":"Poble Nou","slug":"poblenou","assetId":120086685,"minDurationSeconds":2400},
  {"titleId":"tmdb-series-74497","year":2006,"type":"series","name":"Polònia","slug":"polonia","assetId":200164279,"minDurationSeconds":1800},
  {"titleId":"tmdb-series-321723","year":2026,"type":"series","name":"Pop en trànsit","slug":"pop-en-transit","assetId":75836,"minDurationSeconds":600},
  {"titleId":"tmdb-series-279459","year":2020,"type":"series","name":"Pop up xef","slug":"pop-up-xef","assetId":61856,"minDurationSeconds":3000},
  {"titleId":"tmdb-movie-1526291","year":2025,"type":"movie","name":"Portaventura, més enllà de l'atracció","slug":"portaventura-mes-enlla-de-latraccio","assetId":6345455,"minDurationSeconds":1500},
  {"titleId":"tmdb-movie-1271626","year":2024,"type":"movie","name":"Qui va matar Cachou?","slug":"qui-va-matar-cachou","assetId":6273466,"minDurationSeconds":4100},
  {"titleId":"tmdb-series-291185","year":2025,"type":"series","name":"Química: la matèria","slug":"quimica-materia","assetId":72756,"minDurationSeconds":270,"allowSx3Alias":true},
  {"titleId":"tmdb-series-291238","year":2024,"type":"series","name":"Química: la taula periòdica","slug":"quimica-la-taula-periodica","assetId":71356,"minDurationSeconds":240,"allowSx3Alias":true},
  {"titleId":"tmdb-movie-1296995","year":2020,"type":"movie","name":"Raimon Panikkar, entre Orient i Occident","slug":"raimon-panikkar-entre-orient-i-occident","assetId":6076633,"minDurationSeconds":3200},
  {"titleId":"tmdb-series-271517","year":2025,"type":"series","name":"Rauxa","slug":"rauxa","assetId":73376,"minDurationSeconds":1800,"pinnedEpisode":{"id":6337152,"slug":"t1xc1-balleu-ben-fort-diables"}},
];
export const documentaryCandidateIds = new Set(CANDIDATES.map(c=>c.titleId));
const BASE='https://www.3cat.cat/3cat/';
type Obj=Record<string,unknown>;
function norm(s:unknown) {
  return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}
function* records(value:unknown):Generator<Obj>{
  if(Array.isArray(value)){for(const x of value)yield* records(x);}
  else if(value&&typeof value==='object'){
    const o=value as Obj;yield o;
    for(const [k,v] of Object.entries(o))if(!['imatges','imatgesPrograma','cos'].includes(k))yield* records(v);
  }
}
function pageProps(html:string,url:string,allowSx3Alias=false):Obj|null{
  const aliases=[url];
  // Some original SX3 works use a second first-party canonical path for the
  // same slug and asset. Only explicitly audited candidates may accept it.
  if(allowSx3Alias&&/^https:\/\/www\.3cat\.cat\/3cat\/[a-z0-9_-]+\/video\/\d+\/$/.test(url))
    aliases.push(url.replace('/3cat/','/tv3/sx3/'));
  const canonical=[...html.matchAll(/<link\b[^>]*>/gi)].some(m=>/\brel=["']canonical["']/.test(m[0])&&aliases.some(a=>m[0].includes('href="'+a+'"')));
  if(!canonical)return null;
  try{
    const j=JSON.parse(html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i)?.[1]||'null');
    return j?.props?.pageProps??null;
  }catch{return null;}
}
function activeExpiry(value:unknown,now:Date):boolean{
  if(!value)return true;
  if(typeof value!=='string')return false;
  const m=value.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s|$)/);
  if(!m)return false;
  const end=Date.UTC(Number(m[3]),Number(m[2])-1,Number(m[1]));
  return end>Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
}
export function documentaryVideoVerified(html:string,url:string,id:number,name?:string,now=new Date(),programmeId?:number,options:{allowSx3Alias?:boolean;minDurationSeconds?:number}={}):boolean{
  const p=pageProps(html,url,options.allowSx3Alias);if(!p)return false;
  for(const o of records(p.layout)){
    if(String(o.id)!==String(id)||o.tipologia!=='DTY_VIDEO_MM'||o.state!=='PUB'||o.directe===true||typeof o.video!=='string'||!o.video||typeof o.durada!=='string')continue;
    if(name&&norm(name)!==norm(o.titol))continue;
    if(programmeId!==undefined&&String(o.programa)!==String(programmeId))continue;
    if(!Array.isArray(o.idiomes)||!o.idiomes.some(x=>x?.id==='PU_CATALA'))continue;
    if(!activeExpiry(o.dataCaducitat,now)||!activeExpiry(o.endPubDate,now))continue;
    const d=o.durada.match(/^(\d{2}):(\d{2}):(\d{2}):\d{2}$/);
    if(!d||+d[1]*3600+ +d[2]*60+ +d[3]<(options.minDurationSeconds??300))continue;
    return true;
  }
  return false;
}
export function documentaryEpisode(html:string,url:string,id:number,name:string,pinned?:{id:number;slug:string}):{url:string,id:number}|null{
  const p=pageProps(html,url);
  if(!p||String((p.mappingProgramaSlug as Obj|undefined)?.id)!==String(id))return null;
  const nodes=[...records(p.layout)];
  if(!nodes.some(x=>norm(x.nomPrograma)===norm(name)||norm(x.titol)===norm(name)))return null;
  // The Super3 programme landing page prioritizes short gags. For this individually
  // audited candidate require a known full episode with exact programme ID and canonical
  // SX3 path in documentaryVideoVerified; the programme itself must remain current.
  if(pinned){
    if(!Number.isSafeInteger(pinned.id)||pinned.id<=0||!/^[a-z0-9][a-z0-9_-]*$/.test(pinned.slug))return null;
    if(!nodes.some(o=>String(o.programaId)===String(id)&&o.tipologia==='DTY_VIDEO_MM'))return null;
    return {id:pinned.id,url:BASE+pinned.slug+'/video/'+pinned.id+'/'};
  }
  for(const o of nodes){
    if(String(o.programaId)!==String(id)||o.tipologia!=='DTY_VIDEO_MM')continue;
    const eid=Number(o.linkId);const slug=o.nombonic;
    if(!Number.isSafeInteger(eid)||eid<=0||typeof slug!=='string'||!/^[a-z0-9][a-z0-9_-]*$/.test(slug))continue;
    return {id:eid,url:BASE+slug+'/video/'+eid+'/'};
  }
  return null;
}
export async function collectDocumentarySources(db:Database.Database,baseIds:Set<string>,selectedIds?:ReadonlySet<string>):Promise<{sources:SourceUpsert[],error:string}>{
  const sources:SourceUpsert[]=[];
  const exists=db.prepare("SELECT id FROM titles WHERE id=? AND original_language='ca' AND type=? AND year=?");
  const fetchPage=async(url:string)=>{
    const res=await fetch(url,{headers:{Accept:'text/html','Accept-Language':'ca-ES,ca;q=0.9'},signal:AbortSignal.timeout(20000)});
    if([404,410].includes(res.status))return null;
    if(!res.ok)throw Error('3Cat documentals HTTP '+res.status);
    await new Promise<void>(r=>setTimeout(r,2000));
    return res.url===url?await res.text():null;
  };
  try{
    for(const c of CANDIDATES){
      if((selectedIds && !selectedIds.has(c.titleId))||baseIds.has(c.titleId)||!exists.get(c.titleId,c.type,c.year))continue;
      const url=BASE+c.slug+(c.type==='movie'?'/video/'+c.assetId+'/':'/'),html=await fetchPage(url);
      if(!html)continue;
      let verified=false;
      if(c.type==='movie')verified=documentaryVideoVerified(html,url,c.assetId,c.name,new Date(),undefined,c);
      else{
        const ep=documentaryEpisode(html,url,c.assetId,c.name,c.pinnedEpisode);
        if(ep){
          const page=await fetchPage(ep.url);
          verified=!!page&&documentaryVideoVerified(page,ep.url,ep.id,undefined,new Date(),c.assetId,c);
        }
      }
      if(verified)sources.push({titleId:c.titleId,provider:'3cat',kind:'free',url});
    }
    return {sources,error:''};
  }catch(e){return {sources,error:String((e as Error).message||e)};}
}

/** Revalidate only a pre-reviewed publication batch, on an isolated DB copy.
 * The daily full sync still owns withdrawal and freshness of existing sources.
 * No prior entry is renewed or removed by this targeted operation. */
export async function syncDocumentaryCandidates(db:Database.Database,ids:readonly string[]):Promise<{verified:string[],unverified:string[]}>{
  const selected=new Set(ids);
  if(!selected.size||selected.size>60||selected.size!==ids.length||
      [...selected].some(id=>!documentaryCandidateIds.has(id)))throw Error('Invalid 3Cat candidate batch');
  const result=await collectDocumentarySources(db,new Set(),selected);
  if(result.error)throw Error(result.error);
  db.transaction(()=>{for(const source of result.sources)upsertTitleSource(db,source);})();
  const verified=result.sources.map(x=>x.titleId);
  return {verified,unverified:ids.filter(x=>!verified.includes(x))};
}
