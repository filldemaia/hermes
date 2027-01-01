import type Database from 'better-sqlite3';

export type FilminCandidate = {
  titleId: string; tmdbId: number; slug: string; year: number; title: string;
  directUrl: string; directTitles: readonly string[]; goitaOfferUrl?: string; kind?: 'rent'; type?: 'series';
};

export const FILMIN_CANDIDATES: readonly FilminCandidate[] = [
  {"titleId":"tmdb-movie-1140836","tmdbId":1140836,"year":2023,"slug":"un-pessic-de-mel","title":"Un pessic de mel","directUrl":"https://www.filmin.cat/curt/un-pessic-de-mel","goitaOfferUrl":"https://www.filmin.cat/curt/un-pessic-de-mel","directTitles":["Un pessic de mel, veure ara a Filmincat","Un pessic de mel | Filmin"]},
  {"titleId":"tmdb-movie-1099198","tmdbId":1099198,"year":2024,"slug":"un-sol-radiant","title":"Un sol radiant","directUrl":"https://www.filmin.cat/pelicula/un-sol-radiant","goitaOfferUrl":"https://www.filmin.cat/pelicula/un-sol-radiant","directTitles":["Un sol radiant, veure ara a Filmincat","Un sol radiant | Filmin"]},
  {"titleId":"tmdb-movie-1037345","tmdbId":1037345,"year":2021,"slug":"una-ciutat-de-mussols","title":"Una ciutat de mussols","directUrl":"https://www.filmin.cat/pelicula/una-ciutat-de-mussols","goitaOfferUrl":"https://www.filmin.cat/pelicula/una-ciutat-de-mussols","directTitles":["Una ciutat de mussols, veure ara a Filmincat","Una ciutat de mussols | Filmin"]},
  {"titleId":"tmdb-movie-1002479","tmdbId":1002479,"slug":"vacua","year":2022,"title":"Vacua","directUrl":"https://www.filmin.cat/curt/vacua","goitaOfferUrl":"https://www.filmin.cat/curt/vacua","directTitles":["Vacua, veure ara a Filmincat","Vacua | Filmin"]},
  {"titleId":"tmdb-movie-1372550","tmdbId":1372550,"year":2024,"slug":"vida-o-teatre","title":"Vida o teatre","directUrl":"https://www.filmin.cat/curt/vida-o-teatre","goitaOfferUrl":"https://www.filmin.cat/curt/vida-o-teatre","directTitles":["Vida o teatre, veure ara a Filmincat","Vida o teatre | Filmin"]},
  {"titleId":"tmdb-movie-385752","tmdbId":385752,"year":2016,"slug":"tots-els-camins-de-deu","title":"Tots els camins de Déu","directUrl":"https://www.filmin.cat/pelicula/tots-els-camins-de-deu","goitaOfferUrl":"https://www.filmin.cat/pelicula/tots-els-camins-de-deu","directTitles":["Tots els Camins de Déu, veure ara a Filmincat","Tots els Camins de Déu | Filmin","Tots els camins de Déu, veure ara a Filmincat"]},
  {"titleId":"tmdb-movie-225037","tmdbId":225037,"year":2013,"slug":"tots-volem-el-millor-per-a-ella","title":"Tots volem el millor per a ella","directUrl":"https://www.filmin.cat/pelicula/tots-volem-el-millor-per-a-ella","goitaOfferUrl":"https://www.filmin.cat/pelicula/tots-volem-el-millor-per-a-ella","directTitles":["Tots volem el millor per a ella, veure ara a Filmincat","Tots volem el millor per a ella | Filmin"]},
  {"titleId":"tmdb-movie-126185","tmdbId":126185,"year":2009,"slug":"tres-dies-amb-la-familia","title":"Tres dies amb la família","directUrl":"https://www.filmin.cat/pelicula/tres-dies-amb-la-familia","directTitles":["Tres dies amb la família, veure ara a Filmincat","Tres dies amb la família | Filmin"],"goitaOfferUrl":"https://www.filmin.cat/pelicula/tres-dies-amb-la-familia"},
  {"titleId":"tmdb-movie-901845","tmdbId":901845,"year":2022,"slug":"tros","title":"Tros","directUrl":"https://www.filmin.cat/pelicula/tros","directTitles":["Tros, veure ara a Filmincat","Tros | Filmin"],"goitaOfferUrl":"https://www.filmin.cat/pelicula/tros"},
  {"titleId":"tmdb-series-112592","tmdbId":112592,"year":2017,"slug":"treufoc","title":"Treufoc","type":"series","directUrl":"https://www.filmin.cat/serie/treufoc","directTitles":["Treufoc, veure ara a Filmincat","Treufoc | Filmin"],"goitaOfferUrl":"https://www.filmin.cat/serie/treufoc"},
  {"titleId":"tmdb-movie-906089","tmdbId":906089,"slug":"ulisses","year":2020,"title":"Ulisses","directUrl":"https://www.filmin.cat/curt/ulisses","goitaOfferUrl":"https://www.filmin.cat/curt/ulisses","directTitles":["Ulisses, veure ara a Filmincat","Ulisses | Filmin"]},
  {"titleId":"tmdb-movie-1376831","tmdbId":1376831,"slug":"un-altre-home","year":2026,"title":"Un altre home","directUrl":"https://www.filmin.cat/pelicula/un-altre-home","goitaOfferUrl":"https://www.filmin.cat/pelicula/un-altre-home","directTitles":["Un altre home, veure ara a Filmincat","Un altre home | Filmin"]},
  {"titleId":"tmdb-movie-741609","tmdbId":741609,"year":2020,"slug":"solucio-per-a-la-tristesa","title":"Solució per a la tristesa","directUrl":"https://www.filmin.cat/curt/solucio-per-a-la-tristesa","goitaOfferUrl":"https://www.filmin.cat/curt/solucio-per-a-la-tristesa","directTitles":["Solució per a la tristesa, veure ara a Filmincat","Solució per a la tristesa | Filmin"]},
  {"titleId":"tmdb-movie-1245908","tmdbId":1245908,"year":2021,"slug":"soms-elles-i-beget","title":"Soms. Elles i Beget","directUrl":"https://www.filmin.cat/pelicula/soms-elles-i-beget","directTitles":["Soms. Elles i Beget, veure ara a Filmincat","Soms. Elles i Beget | Filmin"],"goitaOfferUrl":"https://www.filmin.cat/pelicula/soms-elles-i-beget"},
  {"titleId":"tmdb-movie-365397","tmdbId":365397,"year":2015,"slug":"sonata-per-a-violoncel","title":"Sonata per a violoncel","directUrl":"https://www.filmin.cat/pelicula/sonata-per-a-violoncel","directTitles":["Sonata per a violoncel, veure ara a Filmincat","Sonata per a violoncel | Filmin"],"goitaOfferUrl":"https://www.filmin.cat/pelicula/sonata-per-a-violoncel"},
  {"titleId":"tmdb-movie-1256237","tmdbId":1256237,"year":2024,"slug":"stay-homas-la-banda-que-no-hauria-d-existir","title":"Stay Homas. La banda que no hauria d'existir","directUrl":"https://www.filmin.cat/pelicula/stay-homas-la-banda-que-no-hauria-dexistir","directTitles":["Stay Homas, la banda que no hauria d'existir, veure ara a Filmincat","Stay Homas, la banda que no hauria d'existir | Filmin"],"goitaOfferUrl":"https://www.filmin.cat/pelicula/stay-homas-la-banda-que-no-hauria-dexistir"},
  {"titleId":"tmdb-movie-581618","tmdbId":581618,"slug":"suc-de-sindria","year":2019,"title":"Suc de síndria","directUrl":"https://www.filmin.cat/curt/suc-de-sindria","goitaOfferUrl":"https://www.filmin.cat/curt/suc-de-sindria","directTitles":["Suc de síndria, veure ara a Filmincat","Suc de síndria | Filmin"]},
  {"titleId":"tmdb-movie-1658070","tmdbId":1658070,"slug":"sucia-per-que-no-vas-fer-res","year":2026,"title":"Sucia. Per què no vas fer res?","directUrl":"https://www.filmin.cat/pelicula/sucia","goitaOfferUrl":"https://www.filmin.cat/pelicula/sucia","directTitles":["Sucia, veure ara a Filmincat","Sucia | Filmin"]},
  {"titleId":"tmdb-movie-408503","tmdbId":408503,"slug":"tiger","year":2016,"title":"Tiger","directUrl":"https://www.filmin.cat/curt/tiger","goitaOfferUrl":"https://www.filmin.cat/curt/tiger","directTitles":["Tiger, veure ara a Filmincat","Tiger | Filmin"]},
  {"titleId":"tmdb-movie-383406","tmdbId":383406,"slug":"to-kyma-rescat-al-mar-egeu","year":2016,"title":"To Kyma. Rescat al mar Egeu","directUrl":"https://www.filmin.cat/pelicula/to-kyma-rescat-al-mar-egeu","goitaOfferUrl":"https://www.filmin.cat/pelicula/to-kyma-rescat-al-mar-egeu","directTitles":["To Kyma. Rescat al mar Egeu, veure ara a Filmincat","To Kyma. Rescat al mar Egeu | Filmin"]},
  {"titleId":"tmdb-movie-1389817","tmdbId":1389817,"year":2024,"slug":"rumba-catalana","title":"Rumba Catalana","directUrl":"https://www.filmin.cat/curt/rumba-catalana","goitaOfferUrl":"https://www.filmin.cat/curt/rumba-catalana","directTitles":["Rumba Catalana, veure ara a Filmincat","Rumba Catalana | Filmin"]},
  {"titleId":"tmdb-movie-1259188","tmdbId":1259188,"slug":"sa-cuina-des-records","year":2023,"title":"Sa cuina des records","directUrl":"https://www.filmin.cat/curt/sa-cuina-dels-records","goitaOfferUrl":"https://www.filmin.cat/curt/sa-cuina-dels-records","directTitles":["Sa cuina dels records, veure ara a Filmincat","Sa cuina dels records | Filmin"]},
  {"titleId":"tmdb-movie-1304478","tmdbId":1304478,"year":2021,"slug":"sau30-quina-nit-quina-lluna","title":"Sau30 - Quina nit quina lluna","directUrl":"https://www.filmin.cat/pelicula/sau30-quina-nit-quina-lluna","goitaOfferUrl":"https://www.filmin.cat/pelicula/sau30-quina-nit-quina-lluna","directTitles":["Sau30 - Quina nit quina lluna, veure ara a Filmincat","Sau30 - Quina nit quina lluna | Filmin"]},
  {"titleId":"tmdb-movie-1156133","tmdbId":1156133,"year":2022,"slug":"set-de-dau-arnau","title":"Set de Dau, Arnau","directUrl":"https://www.filmin.cat/pelicula/set-de-dau-arnau","goitaOfferUrl":"https://www.filmin.cat/pelicula/set-de-dau-arnau","directTitles":["Set de dau. Arnau, veure ara a Filmincat","Set de dau. Arnau | Filmin"]},
  {"titleId":"tmdb-series-218669","tmdbId":218669,"slug":"sicilia-sense-morts","year":2022,"title":"Sicília sense morts","type":"series","directUrl":"https://www.filmin.cat/serie/sicilia-sense-morts","goitaOfferUrl":"https://www.filmin.cat/serie/sicilia-sense-morts","directTitles":["Sicília sense morts, veure ara a Filmincat","Sicília sense morts | Filmin"]},
  {"titleId":"tmdb-movie-1156209","tmdbId":1156209,"slug":"sincopat","year":2023,"title":"Sincopat","directUrl":"https://www.filmin.cat/curt/sincopat","goitaOfferUrl":"https://www.filmin.cat/curt/sincopat","directTitles":["Sincopat, veure ara a Filmincat","Sincopat | Filmin"]},
  {"titleId":"tmdb-movie-250294","tmdbId":250294,"slug":"sobre-la-marxa","year":2014,"title":"Sobre la Marxa","directUrl":"https://www.filmin.cat/pelicula/sobre-la-marxa","goitaOfferUrl":"https://www.filmin.cat/pelicula/sobre-la-marxa","directTitles":["Sobre la Marxa, veure ara a Filmincat","Sobre la Marxa | Filmin"]},
  {"titleId":"tmdb-movie-82798","tmdbId":82798,"year":2009,"slug":"petit-indi","title":"Petit indi","directUrl":"https://www.filmin.cat/pelicula/petit-indi","goitaOfferUrl":"https://www.filmin.cat/pelicula/petit-indi","directTitles":["Petit indi, veure ara a Filmincat","Petit indi | Filmin"]},
  {"titleId":"tmdb-movie-977170","tmdbId":977170,"year":2022,"slug":"petites-morts","title":"Petites morts","directUrl":"https://www.filmin.cat/curt/petites-morts","goitaOfferUrl":"https://www.filmin.cat/curt/petites-morts","directTitles":["Petites morts, veure ara a Filmincat","Petites morts | Filmin"]},
  {"titleId":"tmdb-movie-524503","tmdbId":524503,"year":2018,"slug":"petitet","title":"Petitet","directUrl":"https://www.filmin.cat/pelicula/petitet","goitaOfferUrl":"https://www.filmin.cat/pelicula/petitet","directTitles":["Petitet, veure ara a Filmincat","Petitet | Filmin"]},
  {"titleId":"tmdb-movie-770118","tmdbId":770118,"year":2019,"slug":"preludi","title":"Preludi","directUrl":"https://www.filmin.cat/curt/preludi","goitaOfferUrl":"https://www.filmin.cat/curt/preludi","directTitles":["Preludi, veure ara a Filmincat","Preludi | Filmin"]},
  {"titleId":"tmdb-movie-854314","tmdbId":854314,"year":2021,"slug":"primavera-esvaida","title":"Primavera esvaïda","directUrl":"https://www.filmin.cat/curt/primavera-esvaida","goitaOfferUrl":"https://www.filmin.cat/curt/primavera-esvaida","directTitles":["Primavera esvaïda, veure ara a Filmincat","Primavera esvaïda | Filmin"]},
  {"titleId":"tmdb-movie-518269","tmdbId":518269,"year":2018,"slug":"primer-estrat","title":"Primer estrat","directUrl":"https://www.filmin.cat/curt/primer-estrat","goitaOfferUrl":"https://www.filmin.cat/curt/primer-estrat","directTitles":["Primer estrat, veure ara a Filmincat","Primer estrat | Filmin"]},
  {"titleId":"tmdb-movie-698797","tmdbId":698797,"year":2020,"slug":"ni-oblit-ni-perdo","title":"Ni oblit ni perdó","directUrl":"https://www.filmin.cat/curt/ni-oblit-ni-perdo","goitaOfferUrl":"https://www.filmin.cat/curt/ni-oblit-ni-perdo","directTitles":["Ni oblit ni perdó, veure ara a Filmincat","Ni oblit ni perdó | Filmin"]},
  {"titleId":"tmdb-movie-1275855","tmdbId":1275855,"year":2023,"slug":"niuada","title":"Niuada","directUrl":"https://www.filmin.cat/curt/niuada","goitaOfferUrl":"https://www.filmin.cat/curt/niuada","directTitles":["Niuada, veure ara a Filmincat","Niuada | Filmin"]},
  {"titleId":"tmdb-movie-178594","tmdbId":178594,"year":2013,"slug":"otello","title":"Otel·lo","directUrl":"https://www.filmin.cat/pelicula/otello","goitaOfferUrl":"https://www.filmin.cat/pelicula/otello","directTitles":["Otel·lo, veure ara a Filmincat","Otel·lo | Filmin"]},
  {"titleId":"tmdb-movie-57521","tmdbId":57521,"year":2010,"slug":"pa-negre","title":"Pa negre","directUrl":"https://www.filmin.cat/pelicula/pa-negre","goitaOfferUrl":"https://www.filmin.cat/pelicula/pa-negre","directTitles":["Pa negre, veure ara a Filmincat","Pa negre | Filmin"]},
  {"titleId":"tmdb-movie-1439439","tmdbId":1439439,"year":2025,"slug":"pagliacci","title":"Pagliacci","directUrl":"https://www.filmin.cat/curt/pagliacci","goitaOfferUrl":"https://www.filmin.cat/curt/pagliacci","directTitles":["Pagliacci, veure ara a Filmincat","Pagliacci | Filmin"]},
  {"titleId":"tmdb-movie-1001682","tmdbId":1001682,"slug":"margalida","year":2022,"title":"Margalida","directUrl":"https://www.filmin.cat/pelicula/margalida","goitaOfferUrl":"https://www.filmin.cat/pelicula/margalida","directTitles":["Margalida, veure ara a Filmincat","Margalida | Filmin"]},
  {"titleId":"tmdb-movie-577501","tmdbId":577501,"year":2019,"slug":"milicianes","title":"Milicianes","directUrl":"https://www.filmin.cat/pelicula/milicianes","goitaOfferUrl":"https://www.filmin.cat/pelicula/milicianes","directTitles":["Milicianes, veure ara a Filmincat","Milicianes | Filmin"]},
  {"titleId":"tmdb-movie-1193096","tmdbId":1193096,"year":2023,"slug":"millor-la-llengua","title":"Millor la llengua","directUrl":"https://www.filmin.cat/curt/millor-la-llengua","goitaOfferUrl":"https://www.filmin.cat/curt/millor-la-llengua","directTitles":["Millor la llengua, veure ara a Filmincat","Millor la llengua | Filmin"]},
  {"titleId":"tmdb-movie-207452","tmdbId":207452,"year":2008,"slug":"mirant-al-cel","title":"Mirant al cel","directUrl":"https://www.filmin.cat/pelicula/mirant-al-cel","goitaOfferUrl":"https://www.filmin.cat/pelicula/mirant-al-cel","directTitles":["Mirant al cel, veure ara a Filmincat","Mirant al cel | Filmin"]},
  {"titleId":"tmdb-movie-137645","tmdbId":137645,"year":1973,"slug":"miro-forja","title":"Miró Forja","directUrl":"https://www.filmin.cat/curt/miro-forja","goitaOfferUrl":"https://www.filmin.cat/curt/miro-forja","directTitles":["Miró Forja, veure ara a Filmincat","Miró Forja | Filmin"]},
  {"titleId":"tmdb-movie-134230","tmdbId":134230,"year":1973,"slug":"miro-tapis","title":"Miró Tapís","directUrl":"https://www.filmin.cat/curt/miro-tapis","goitaOfferUrl":"https://www.filmin.cat/curt/miro-tapis","directTitles":["Miró Tapís, veure ara a Filmincat","Miró Tapís | Filmin"]},
  {"titleId":"tmdb-movie-1435941","tmdbId":1435941,"slug":"lea","year":2020,"title":"Lea","directUrl":"https://www.filmin.cat/curt/lea","goitaOfferUrl":"https://www.filmin.cat/curt/lea","directTitles":["Lea, veure ara a Filmincat","Lea | Filmin"]},
  {"titleId":"tmdb-movie-465846","tmdbId":465846,"slug":"les-bones-nenes","year":2016,"title":"Les bones nenes","directUrl":"https://www.filmin.cat/curt/les-bones-nenes","goitaOfferUrl":"https://www.filmin.cat/curt/les-bones-nenes","directTitles":["Les bones nenes, veure ara a Filmincat","Les bones nenes | Filmin"]},
  {"titleId":"tmdb-movie-1000220","tmdbId":1000220,"slug":"les-coses-son-aixi","year":2022,"title":"Les coses són així","directUrl":"https://www.filmin.cat/curt/les-coses-son-aixi","goitaOfferUrl":"https://www.filmin.cat/curt/les-coses-son-aixi","directTitles":["Les coses són així, veure ara a Filmincat","Les coses són així | Filmin"]},
  {"titleId":"tmdb-movie-679902","tmdbId":679902,"slug":"les-dues-nits-d-ahir","year":2021,"title":"Les dues nits d'ahir","directUrl":"https://www.filmin.cat/pelicula/les-dues-nits-dahir","goitaOfferUrl":"https://www.filmin.cat/pelicula/les-dues-nits-dahir","directTitles":["Les dues nits d'ahir, veure ara a Filmincat","Les dues nits d'ahir | Filmin"]},
  {"titleId":"tmdb-movie-591778","tmdbId":591778,"year":2019,"title":"Les Perseides","slug":"les-perseides","directUrl":"https://www.filmin.cat/pelicula/les-perseides","goitaOfferUrl":"https://www.filmin.cat/pelicula/les-perseides","directTitles":["Les Perseides, veure ara a Filmincat","Les Perseides | Filmin"]},
  {"titleId":"tmdb-movie-941010","tmdbId":941010,"slug":"les-xiques-van-al-parc-de-nit","year":2021,"title":"Les xiques van al parc de nit","directUrl":"https://www.filmin.cat/curt/les-xiques-van-al-parc-de-nit","goitaOfferUrl":"https://www.filmin.cat/curt/les-xiques-van-al-parc-de-nit","directTitles":["Les xiques van al parc de nit, veure ara a Filmincat","Les xiques van al parc de nit | Filmin"]},
  {"titleId":"tmdb-movie-1363267","tmdbId":1363267,"slug":"llavors-van-voler-soterrar-nos-pero-no-sabien-que-erem-llavors","year":2024,"title":"Llavors. Van voler soterrar-nos però no sabien que érem llavors","directUrl":"https://www.filmin.cat/pelicula/llavors-van-voler-soterrar-nos-pero-no-sabien-que-erem-llavors","goitaOfferUrl":"https://www.filmin.cat/pelicula/llavors-van-voler-soterrar-nos-pero-no-sabien-que-erem-llavors","directTitles":["Llavors. Van voler soterrar-nos però no sabien que érem llavors, veure ara a Filmincat","Llavors. Van voler soterrar-nos però no sabien que érem llavors | Filmin"]},
  {"titleId":"tmdb-movie-1181826","tmdbId":1181826,"slug":"llobas","year":2024,"title":"Llobàs","directUrl":"https://www.filmin.cat/pelicula/llobas","goitaOfferUrl":"https://www.filmin.cat/pelicula/llobas","directTitles":["Llobàs, veure ara a Filmincat","Llobàs | Filmin"]},
  {"titleId":"tmdb-movie-636356","tmdbId":636356,"year":2017,"title":"M'esperaràs?","slug":"m-esperaras","directUrl":"https://www.filmin.cat/pelicula/mesperaras","goitaOfferUrl":"https://www.filmin.cat/pelicula/mesperaras","directTitles":["M'esperaràs?, veure ara a Filmincat","M'esperaràs? | Filmin"]},
  {"titleId":"tmdb-movie-1634140","tmdbId":1634140,"year":2026,"title":"Mala bèstia","slug":"mala-bestia","directUrl":"https://www.filmin.cat/pelicula/mala-bestia","goitaOfferUrl":"https://www.filmin.cat/pelicula/mala-bestia","directTitles":["Mala bèstia, veure ara a Filmincat","Mala bèstia | Filmin"]},
  {"titleId":"tmdb-movie-1552034","tmdbId":1552034,"slug":"la-identitat-del-vent","year":2025,"title":"La identitat del vent","directUrl":"https://www.filmin.cat/curt/la-identitat-del-vent","goitaOfferUrl":"https://www.filmin.cat/curt/la-identitat-del-vent","directTitles":["La identitat del vent, veure ara a Filmincat","La identitat del vent | Filmin"]},
  {"titleId":"tmdb-movie-1524906","tmdbId":1524906,"slug":"la-memoria-de-les-papallones","year":2025,"title":"La memòria de les papallones","directUrl":"https://www.filmin.cat/pelicula/la-memoria-de-les-papallones","goitaOfferUrl":"https://www.filmin.cat/pelicula/la-memoria-de-les-papallones","directTitles":["La memòria de les papallones, veure ara a Filmincat","La memòria de les papallones | Filmin"]},
  {"titleId":"tmdb-movie-597318","tmdbId":597318,"year":2016,"title":"La millor opció","slug":"la-millor-opcio","directUrl":"https://www.filmin.cat/pelicula/la-millor-opcio","goitaOfferUrl":"https://www.filmin.cat/pelicula/la-millor-opcio","directTitles":["La millor opció, veure ara a Filmincat","La millor opció | Filmin"]},
  {"titleId":"tmdb-movie-765979","tmdbId":765979,"year":2019,"title":"La mugre","slug":"la-mugre","directUrl":"https://www.filmin.cat/curt/la-mugre","goitaOfferUrl":"https://www.filmin.cat/curt/la-mugre","directTitles":["La mugre, veure ara a Filmincat","La mugre | Filmin"]},
  {"titleId":"tmdb-movie-1418407","tmdbId":1418407,"year":2025,"title":"La nostra habitació","slug":"la-nostra-habitacio","directUrl":"https://www.filmin.cat/curt/la-nostra-habitacio","goitaOfferUrl":"https://www.filmin.cat/curt/la-nostra-habitacio","directTitles":["La nostra habitació, veure ara a Filmincat","La nostra habitació | Filmin"]},
  {"titleId":"tmdb-movie-724112","tmdbId":724112,"year":2020,"title":"La nova escola","slug":"la-nova-escola","directUrl":"https://www.filmin.cat/pelicula/la-nova-escola","goitaOfferUrl":"https://www.filmin.cat/pelicula/la-nova-escola","directTitles":["La Nova Escola, veure ara a Filmincat","La Nova Escola | Filmin"]},
  {"titleId":"tmdb-movie-1310361","tmdbId":1310361,"slug":"la-panadella","year":2023,"title":"La Panadella","directUrl":"https://www.filmin.cat/curt/la-panadella","goitaOfferUrl":"https://www.filmin.cat/curt/la-panadella","directTitles":["La Panadella, veure ara a Filmincat","La Panadella | Filmin"]},
  {"titleId":"tmdb-movie-848489","tmdbId":848489,"year":2017,"title":"La vella lluita","slug":"la-vella-lluita","directUrl":"https://www.filmin.cat/curt/la-vella-lluita","goitaOfferUrl":"https://www.filmin.cat/curt/la-vella-lluita","directTitles":["La vella lluita, veure ara a Filmincat","La vella lluita | Filmin"]},
  {"titleId":"tmdb-movie-1189683","tmdbId":1189683,"year":2018,"title":"La vida exagerada","slug":"la-vida-exagerada","directUrl":"https://www.filmin.cat/pelicula/la-vida-exagerada","goitaOfferUrl":"https://www.filmin.cat/pelicula/la-vida-exagerada","directTitles":["La vida exagerada, veure ara a Filmincat","La vida exagerada | Filmin"]},
  {"titleId":"tmdb-movie-598553","tmdbId":598553,"year":2019,"title":"La vida sense la Sara Amat","slug":"la-vida-sense-la-sara-amat","directUrl":"https://www.filmin.cat/pelicula/la-vida-sense-la-sara-amat","goitaOfferUrl":"https://www.filmin.cat/pelicula/la-vida-sense-la-sara-amat","directTitles":["La vida sense la Sara Amat, veure ara a Filmincat","La vida sense la Sara Amat | Filmin"]},
  {"titleId":"tmdb-movie-1634018","tmdbId":1634018,"year":2026,"title":"La vida és Verdi","slug":"la-vida-es-verdi","directUrl":"https://www.filmin.cat/pelicula/la-vida-es-verdi","goitaOfferUrl":"https://www.filmin.cat/pelicula/la-vida-es-verdi","directTitles":["La vida és Verdi, veure ara a Filmincat","La vida és Verdi | Filmin"],"kind":"rent"},
  {"titleId":"tmdb-movie-85461","tmdbId":85461,"slug":"honor-de-cavalleria","year":2006,"title":"Honor de cavalleria","directUrl":"https://www.filmin.cat/pelicula/honor-de-cavalleria","directTitles":["Honor de cavalleria, veure ara a Filmincat","Honor de cavalleria | Filmin"]},
  {"titleId":"tmdb-movie-518492","tmdbId":518492,"slug":"jean-francois-i-el-sentit-de-la-vida","year":2018,"title":"Jean-François i el sentit de la vida","directUrl":"https://www.filmin.cat/pelicula/jean-francois-i-el-sentit-de-la-vida","goitaOfferUrl":"https://www.filmin.cat/pelicula/jean-francois-i-el-sentit-de-la-vida","directTitles":["Jean-François i el sentit de la vida , veure ara a Filmincat","Jean-François i el sentit de la vida | Filmin"]},
  {"titleId":"tmdb-movie-882379","tmdbId":882379,"slug":"joc-de-nens","year":2021,"title":"Joc de nens","directUrl":"https://www.filmin.cat/curt/joc-de-nens","goitaOfferUrl":"https://www.filmin.cat/curt/joc-de-nens","directTitles":["Joc de nens, veure ara a Filmincat","Joc de nens | Filmin"]},
  {"titleId":"tmdb-movie-119905","tmdbId":119905,"slug":"el-cant-dels-ocells","year":2008,"title":"El cant dels ocells","directUrl":"https://www.filmin.cat/pelicula/el-cant-dels-ocells","directTitles":["El cant dels ocells, veure ara a Filmincat","El cant dels ocells | Filmin"]},
  {"titleId":"tmdb-movie-1390681","tmdbId":1390681,"slug":"el-cas-angelus-la-fascinacio-de-dali","year":2024,"title":"El Cas Àngelus. La fascinació de Dalí","directUrl":"https://www.filmin.cat/pelicula/el-cas-angelus-la-fascinacio-de-dali","directTitles":["El cas Àngelus, la fascinació de Dalí, veure ara a Filmincat"]},
  {"titleId":"tmdb-movie-1029800","tmdbId":1029800,"slug":"desgana","year":2020,"title":"Desgana","directUrl":"https://www.filmin.cat/curt/desgana","goitaOfferUrl":"https://www.filmin.cat/curt/desgana","directTitles":["Desgana, veure ara a Filmincat","Desgana | Filmin"]},
  { titleId:'tmdb-movie-1442211', tmdbId:1442211, slug:'balandrau-vent-salvatge', year:2026,
    title:'Balandrau, vent salvatge',
    directUrl:'https://www.filmin.cat/pelicula/balandrau-vent-salvatge',
    directTitles:['Balandrau, vent salvatge, veure ara a Filmincat','Balandrau, vent salvatge | Filmin'] },
  { titleId:'tmdb-movie-1323762', tmdbId:1323762, slug:'benin-infancia-robada', year:2024,
    title:'Benín, infància robada',
    directUrl:'https://www.filmin.es/pelicula/benin-infancia-robada',
    directTitles:['Benin, infancia robada, ver ahora en Filmin','Benín, infancia robada, ver ahora en Filmin','Benín, infancia robada | Filmin','Benín, infància robada, ver ahora en Filmin','Benín, infància robada | Filmin'] },
  { titleId:'tmdb-movie-1085299', tmdbId:1085299, slug:'ca-nostra', year:2019,
    title:'Ca Nostra', directUrl:'https://www.filmin.cat/curt/ca-nostra', goitaOfferUrl:'https://www.filmin.cat/curt/ca-nostra',
    directTitles:['Ca Nostra, veure ara a Filmincat','Ca Nostra | Filmin'] },
  { titleId:'tmdb-movie-724099', tmdbId:724099, slug:'bocca-chiusa', year:2020,
    title:'Bocca Chiusa', directUrl:'https://www.filmin.cat/pelicula/bocca-chiusa',
    directTitles:['Bocca Chiusa, veure ara a Filmincat','Bocca Chiusa | Filmin'] },
  // Goita/TMDb release year 2016; Filmin production year 2015, same 46 min Agustí Villaronga film.
  { titleId:'tmdb-movie-393413', tmdbId:393413, slug:'el-testament-de-la-rosa', year:2016,
    title:'El Testament de la Rosa', directUrl:'https://www.filmin.cat/pelicula/el-testament-de-la-rosa',
    directTitles:['El Testament de la Rosa, veure ara a Filmincat','El Testament de la Rosa | Filmin'] },
  { titleId:'tmdb-movie-522794', tmdbId:522794, slug:'el-vent-es-aixo', year:2018,
    title:'El vent és això', directUrl:'https://www.filmin.cat/pelicula/el-vent-es-aixo',
    directTitles:['El vent és això, veure ara a Filmincat','El vent és això | Filmin'] },
  // ICAA / Catalan Films production year 2019; Spanish premiere and Filmin release 2020, same Isaac Ulam film.
  { titleId:'tmdb-movie-671506', tmdbId:671506, slug:'bronko', year:2019,
    title:'Bronko', directUrl:'https://www.filmin.cat/pelicula/bronko',
    directTitles:['Bronko, veure ara a Filmincat','Bronko | Filmin'] },

  // Catalogue release year vs Filmin production year: Els esvaïts (2020/2019, RTVE 2020 festival); Els ulls... (2019/2018, same documentary and Goita TMDb identity).
  {"titleId":"tmdb-movie-1258557","tmdbId":1258557,"slug":"els-dies-que-no-oblidarem","year":2020,"title":"Els dies que no oblidarem","directUrl":"https://www.filmin.cat/curt/els-dies-que-no-oblidarem","goitaOfferUrl":"https://www.filmin.cat/curt/els-dies-que-no-oblidarem","directTitles":["Els dies que no oblidarem, veure ara a Filmincat","Els dies que no oblidarem | Filmin"]},
  {"titleId":"tmdb-movie-612857","tmdbId":612857,"slug":"els-ulls-s-aturen-de-creixer","year":2019,"title":"Els ulls s'aturen de créixer","directUrl":"https://www.filmin.cat/pelicula/els-ulls-saturen-de-creixer","goitaOfferUrl":"https://www.filmin.cat/pelicula/els-ulls-saturen-de-creixer","directTitles":["Els ulls s'aturen de créixer, veure ara a Filmincat","Els ulls s'aturen de créixer | Filmin"]},
  {"titleId":"tmdb-movie-1216566","tmdbId":1216566,"slug":"els-esvaits","year":2020,"title":"Els esvaïts","directUrl":"https://www.filmin.cat/curt/els-esvaits","goitaOfferUrl":"https://www.filmin.cat/curt/els-esvaits","directTitles":["Els esvaïts, veure ara a Filmincat","Els esvaïts | Filmin"]},
  {"titleId":"tmdb-movie-1482458","tmdbId":1482458,"slug":"els-simiots-els-homes-salvatges-dels-pirineus","year":2025,"title":"Els simiots, els homes salvatges dels pirineus","directUrl":"https://www.filmin.cat/curt/els-simiots-els-homes-salvatges-dels-pirineus","goitaOfferUrl":"https://www.filmin.cat/curt/els-simiots-els-homes-salvatges-dels-pirineus","directTitles":["Els simiots, els homes salvatges dels pirineus, veure ara a Filmincat","Els simiots, els homes salvatges dels pirineus | Filmin"]},
  {"titleId":"tmdb-movie-814608","tmdbId":814608,"slug":"el-ventre-del-mar","year":2021,"title":"El ventre del mar","directUrl":"https://www.filmin.cat/pelicula/el-ventre-del-mar","goitaOfferUrl":"https://www.filmin.cat/pelicula/el-ventre-del-mar","directTitles":["El ventre del mar, veure ara a Filmincat","El ventre del mar | Filmin"]},
  {"titleId":"tmdb-movie-110207","tmdbId":110207,"slug":"elisa-k","year":2010,"title":"Elisa K","directUrl":"https://www.filmin.cat/pelicula/elisa-k","goitaOfferUrl":"https://www.filmin.cat/pelicula/elisa-k","directTitles":["Elisa K., veure ara a Filmincat","Elisa K. | Filmin"]},
  {"titleId":"tmdb-movie-294433","tmdbId":294433,"slug":"els-noms-de-crist","year":2010,"title":"Els noms de Crist","directUrl":"https://www.filmin.cat/pelicula/els-noms-de-crist","goitaOfferUrl":"https://www.filmin.cat/pelicula/els-noms-de-crist","directTitles":["Els noms de Crist, veure ara a Filmincat","Els noms de Crist | Filmin"]},
  {"titleId":"tmdb-movie-770120","tmdbId":770120,"slug":"els-que-callen","year":2020,"title":"Els que callen","directUrl":"https://www.filmin.cat/curt/els-que-callen","goitaOfferUrl":"https://www.filmin.cat/curt/els-que-callen","directTitles":["Els que callen, veure ara a Filmincat","Els que callen | Filmin"]},

  // Elsa: exact Goita/TMDb 2020, original Catalan 12m Albert Carbó short, ICAA certified/Filmin release 2021.
  {"titleId":"tmdb-movie-1174487","tmdbId":1174487,"slug":"escanyapobres","year":2024,"title":"Escanyapobres","directUrl":"https://www.filmin.cat/pelicula/escanyapobres","goitaOfferUrl":"https://www.filmin.cat/pelicula/escanyapobres","directTitles":["Escanyapobres, veure ara a Filmincat","Escanyapobres | Filmin"]},
  {"titleId":"tmdb-movie-920392","tmdbId":920392,"slug":"escudella","year":2015,"title":"Escudella","directUrl":"https://www.filmin.cat/curt/escudella","goitaOfferUrl":"https://www.filmin.cat/curt/escudella","directTitles":["Escudella, veure ara a Filmincat","Escudella | Filmin"]},
  {"titleId":"tmdb-movie-1437662","tmdbId":1437662,"slug":"esmorza-amb-mi","year":2025,"title":"Esmorza amb mi","directUrl":"https://www.filmin.cat/pelicula/esmorza-amb-mi","goitaOfferUrl":"https://www.filmin.cat/pelicula/esmorza-amb-mi","directTitles":["Esmorza amb mi, veure ara a Filmincat","Esmorza amb mi | Filmin"]},
  {"titleId":"tmdb-movie-880524","tmdbId":880524,"slug":"elsa","year":2020,"title":"Elsa","directUrl":"https://www.filmin.cat/curt/elsa-2021","goitaOfferUrl":"https://www.filmin.cat/curt/elsa-2021","directTitles":["Elsa (2021), veure ara a Filmincat","Elsa (2021) | Filmin"]},
  // Finca Règia: Goita links exact /curt on FilminCAT; exact Spanish-market /corto page explicitly has Catalan original audio.
  {"titleId":"tmdb-movie-1025389","tmdbId":1025389,"slug":"estrany-riu","year":2025,"title":"Estrany riu","directUrl":"https://www.filmin.cat/pelicula/estrany-riu","goitaOfferUrl":"https://www.filmin.cat/pelicula/estrany-riu","directTitles":["Estrany riu, veure ara a Filmincat","Estrany riu | Filmin"]},
  {"titleId":"tmdb-movie-724102","tmdbId":724102,"slug":"estudi-harris","year":2020,"title":"Estudi Harris","directUrl":"https://www.filmin.cat/pelicula/estudi-harris","goitaOfferUrl":"https://www.filmin.cat/pelicula/estudi-harris","directTitles":["Estudi Harris, veure ara a Filmincat","Estudi Harris | Filmin"]},
  {"titleId":"tmdb-movie-848512","tmdbId":848512,"slug":"finca-regia","year":2020,"title":"Finca Règia","directUrl":"https://www.filmin.es/corto/finca-regia","goitaOfferUrl":"https://www.filmin.cat/curt/finca-regia","directTitles":["Finca Regia, ver ahora en Filmin","Finca Regia | Filmin"]},
  // TV3 confirms Germanes was produced 2011 and premiered 8 January 2012; 248541 is exact Goita/TMDb.
  {"titleId":"tmdb-movie-248541","tmdbId":248541,"slug":"germanes","year":2012,"title":"Germanes","directUrl":"https://www.filmin.cat/pelicula/germanes","goitaOfferUrl":"https://www.filmin.cat/pelicula/germanes","directTitles":["Germanes, veure ara a Filmincat","Germanes | Filmin"]},
  {"titleId":"tmdb-movie-214251","tmdbId":214251,"slug":"historia-de-la-meva-mort","year":2013,"title":"Història de la meva mort","directUrl":"https://www.filmin.cat/pelicula/historia-de-la-meva-mort","goitaOfferUrl":"https://www.filmin.cat/pelicula/historia-de-la-meva-mort","directTitles":["Història de la meva mort, veure ara a Filmincat","Història de la meva mort | Filmin"]},
  {"titleId":"tmdb-movie-1297385","tmdbId":1297385,"year":2024,"title":"L'aliat","slug":"l-aliat","directUrl":"https://www.filmin.cat/curt/laliat","goitaOfferUrl":"https://www.filmin.cat/curt/laliat","directTitles":["L'aliat, veure ara a Filmincat","L'aliat | Filmin","L'aliat - Filmin"]},
  {"titleId":"tmdb-movie-1033478","tmdbId":1033478,"year":2022,"title":"L'avenir","slug":"l-avenir","directUrl":"https://www.filmin.cat/curt/lavenir","goitaOfferUrl":"https://www.filmin.cat/curt/lavenir","directTitles":["L'avenir, veure ara a Filmincat","L'avenir , veure ara a Filmincat","L'avenir | Filmin","L'avenir - Filmin"]},
  {"titleId":"tmdb-movie-1320471","tmdbId":1320471,"year":2024,"title":"L'edat Imminent","slug":"l-edat-imminent","directUrl":"https://www.filmin.cat/pelicula/ledat-imminent","goitaOfferUrl":"https://www.filmin.cat/pelicula/ledat-imminent","directTitles":["L'edat imminent, veure ara a Filmincat","L'edat imminent | Filmin","L'edat imminent - Filmin"]},
  {"titleId":"tmdb-movie-447263","tmdbId":447263,"year":2015,"title":"L'artèria invisible","slug":"l-arteria-invisible","directUrl":"https://www.filmin.cat/pelicula/larteria-invisible","goitaOfferUrl":"https://www.filmin.cat/pelicula/larteria-invisible","directTitles":["L'artèria invisible, veure ara a Filmincat","L'artèria invisible | Filmin","L'artèria invisible - Filmin"]},
  {"titleId":"tmdb-movie-282999","tmdbId":282999,"year":2014,"title":"L'endemà","slug":"l-endema","directUrl":"https://www.filmin.cat/pelicula/lendema","goitaOfferUrl":"https://www.filmin.cat/pelicula/lendema","directTitles":["L'endemà, veure ara a Filmincat","L'endemà | Filmin","L'endemà - Filmin"]},
  {"titleId":"tmdb-movie-1014480","tmdbId":1014480,"year":2022,"title":"L'últim salt","slug":"l-ultim-salt","directUrl":"https://www.filmin.cat/pelicula/lultim-salt","goitaOfferUrl":"https://www.filmin.cat/pelicula/lultim-salt","directTitles":["L'últim salt, veure ara a Filmincat","L'últim salt | Filmin","L'últim salt - Filmin"]},
  {"titleId":"tmdb-movie-589963","tmdbId":589963,"year":2019,"title":"La filla d'algú","slug":"la-filla-d-algu","directUrl":"https://www.filmin.cat/pelicula/la-filla-dalgu","goitaOfferUrl":"https://www.filmin.cat/pelicula/la-filla-dalgu","directTitles":["La filla d'algú, veure ara a Filmincat","La filla d'algú | Filmin","La filla d'algú - Filmin"]},
  {"titleId":"tmdb-movie-1776569","tmdbId":1776569,"year":2025,"title":"Mètode Victor Nubla d'interpretació de Victor Nubla (música, soroll i fantasmes)","slug":"metode-victor-nubla-d-interpretacio-de-victor-nubla-musica-soroll-i-fantasmes","directUrl":"https://www.filmin.cat/pelicula/metode-victor-nubla-dinterpretacio-de-victor-nubla-musica-soroll-i-fantasmes","goitaOfferUrl":"https://www.filmin.cat/pelicula/metode-victor-nubla-dinterpretacio-de-victor-nubla-musica-soroll-i-fantasmes","directTitles":["Mètode Victor Nubla d'interpretació de Victor Nubla (música, soroll i fantasmes), veure ara a Filmincat","Mètode Victor Nubla d'interpretació de Victor Nubla (música, soroll i fantasmes) | Filmin"]},
  {"titleId":"tmdb-movie-1001631","tmdbId":1001631,"year":2022,"slug":"pedra-i-oli","title":"Pedra i Oli","directUrl":"https://www.filmin.cat/pelicula/pedra-i-oli","goitaOfferUrl":"https://www.filmin.cat/pelicula/pedra-i-oli","directTitles":["Pedra i Oli, veure ara a Filmincat","Pedra i Oli | Filmin"]},
  {"titleId":"tmdb-movie-801378","tmdbId":801378,"year":2021,"slug":"pedra-patria","title":"Pedra Pàtria","directUrl":"https://www.filmin.cat/pelicula/pedra-patria","goitaOfferUrl":"https://www.filmin.cat/pelicula/pedra-patria","directTitles":["Pedra Pàtria, veure ara a Filmincat","Pedra Pàtria | Filmin"]},
];
const GOITA = 'https://goitaquefanara.cat/item/';
const filminCat = (slug: string) => 'https://www.filmin.cat/pelicula/'+slug;
const normalize = (s: string) => s.normalize('NFC').replace(/\s+/g,' ').trim();
const entities: Record<string,string> = {amp:'&',quot:'"',apos:"'",nbsp:' ',lt:'<',gt:'>',aacute:'á',eacute:'é',iacute:'í',oacute:'ó',uacute:'ú',agrave:'à',egrave:'è',igrave:'ì',ograve:'ò',ugrave:'ù',Agrave:'À',Egrave:'È',ï:'ï',iuml:'ï',uuml:'ü',ccedil:'ç'};
function decode(s: string): string {
  return s.replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n:string)=>{
    const code = n[0].toLowerCase()==='x' ? Number.parseInt(n.slice(1),16) : Number(n);
    return code>0 && code<=0x10ffff ? String.fromCodePoint(code) : '';
  }).replace(/&([a-zA-Z]+);/g,(m,n:string)=>entities[n]??m);
}
const clean = (s: string) => normalize(decode(s.replace(/<[^>]*>/g,'')));
function visibleHtml(s:string):string {
  return s.replace(/<!--[\s\S]*?-->/g,'').replace(/<(?:script|style|template)\b[^>]*>[\s\S]*?<\/(?:script|style|template)\s*>/gi,'');
}
function attrs(tag:string):Record<string,string> {
  const values:Record<string,string> = Object.create(null);
  for (const m of tag.matchAll(/\b([a-zA-Z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)) {
    values[m[1].toLowerCase()] = decode(m[2]??m[3]??m[4]??'');
  }
  return values;
}
function tags(html:string,name:string):Record<string,string>[] {
  return [...html.matchAll(new RegExp('<'+name+'\\b[^>]*>','gi'))].map(m=>attrs(m[0]));
}
function canon(html:string):string|null {
  const links=tags(html,'link').filter(a=>a.rel?.toLowerCase()==='canonical');
  return links.length===1 ? links[0].href??null : null;
}
// Extract balanced div containers so unrelated offers cannot lend their metadata to a row.
function offerRows(html:string):string[] {
  const nodes=[...html.matchAll(/<\/?div\b[^>]*>/gi)];
  const rows:string[]=[];
  for(let i=0;i<nodes.length;i++){
    const start=nodes[i];
    if(start[0].startsWith('</')) continue;
    const a=attrs(start[0]);
    if(!a.class?.split(/\s+/).includes('movie-details-prime') || a.itemprop!=='offers') continue;
    let depth=1;
    for(let j=i+1;j<nodes.length;j++){
      depth+=nodes[j][0].startsWith('</')?-1:1;
      if(depth===0){rows.push(html.slice(start.index!,nodes[j].index!+nodes[j][0].length)); i=j; break;}
    }
  }
  return rows;
}
const MONTHS:Record<string,number>={gener:0,febrer:1,març:2,abril:3,maig:4,juny:5,juliol:6,agost:7,setembre:8,octubre:9,novembre:10,desembre:11};
const localParts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
// Madrid local civil times, round trip to rule out impossible dates and DST gaps.
// On an ambiguous fall-back time choose the earlier instant (conservative freshness).
function madridDate(day:number,month:number,year:number,hour=0,minute=0):number|null {
  if(!(day>=1&&day<=31&&month>=0&&month<=11&&year>=2000&&year<=2200&&hour>=0&&hour<24&&minute>=0&&minute<60))return null;
  for(const offset of [2,1]){
    const ms=Date.UTC(year,month,day,hour-offset,minute);
    const p=Object.fromEntries(localParts.formatToParts(ms).map(x=>[x.type,Number(x.value)]));
    if(p.year===year&&p.month===month+1&&p.day===day&&p.hour===hour&&p.minute===minute)return ms;
  }
  return null;
}
function parseDate(value:string,withTime:boolean):number|null{
  const match=normalize(value).match(withTime
    ? /^(\d{1,2}) d(?:e |['’])([a-zàç]+) de (\d{4}) a les (\d{2}):(\d{2})$/i
    : /^(\d{1,2}) d(?:e |['’])([a-zàç]+) de (\d{4})$/i);
  if(!match)return null;
  return madridDate(Number(match[1]),MONTHS[match[2].toLowerCase()],Number(match[3]),Number(match[4]??0),Number(match[5]??0));
}
const SICILIA_URL='https://www.filmin.cat/serie/sicilia-sense-morts';
function isSicilia(c:FilminCandidate):boolean{
  return c.type==='series' && c.titleId==='tmdb-series-218669' && c.tmdbId===218669 &&
    c.year===2022 && c.slug==='sicilia-sense-morts' && c.title==='Sicília sense morts' &&
    c.directUrl===SICILIA_URL && c.goitaOfferUrl===SICILIA_URL && c.kind===undefined;
}
function isTreufoc(c:FilminCandidate):boolean{
  return c.type==='series' && c.titleId==='tmdb-series-112592' && c.tmdbId===112592 &&
    c.year===2017 && c.slug==='treufoc' && c.title==='Treufoc' &&
    c.directUrl==='https://www.filmin.cat/serie/treufoc' &&
    c.goitaOfferUrl===c.directUrl && c.kind===undefined;
}
function isScopedFilminSeries(c:FilminCandidate):boolean{return isSicilia(c)||isTreufoc(c);}
export type Verification='verified'|'negative'|'unrecognized';

export function goitaVerification(raw:string,c:FilminCandidate,now=Date.now()):Verification{
  const html=visibleHtml(raw);
  if(canon(html)!==GOITA+c.slug)return 'unrecognized';
  const heading=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const years=[...html.matchAll(/<([a-z][\w-]*)\b([^>]*\bitemprop\s*=\s*['"]datePublished['"][^>]*)>([\s\S]*?)<\/\1>/gi)].map(m=>clean(m[3]));
  if(c.type==='series'&&!isScopedFilminSeries(c))return 'unrecognized';
  const identity='https://www.themoviedb.org/'+(isScopedFilminSeries(c)?'tv/':'movie/')+c.tmdbId;
  const tmdb=tags(html,'a').map(a=>a.href).filter(h=>/^https:\/\/www\.themoviedb\.org\/(?:movie|tv)\/\d+$/.test(h??''));
  if(!heading||clean(heading[1])!==c.title||!years.includes(String(c.year))||!tmdb.includes(identity))return 'unrecognized';
  if(tmdb.some(h=>h!==identity))return 'unrecognized';
  const filminRows=offerRows(html).filter(row=>tags(row,'meta').some(m=>m.itemprop==='offeredBy'&&m.content==='Filmin'));
  for(const row of filminRows){
    const metas=tags(row,'meta');
    const exactMeta=(name:string,value:string)=>metas.filter(m=>m.itemprop===name).length===1&&metas.some(m=>m.itemprop===name&&m.content===value);
    if(!exactMeta('offeredBy','Filmin')||!exactMeta('availability','https://schema.org/InStock')||!exactMeta('url',(c.goitaOfferUrl??filminCat(c.slug))))continue;
    const links=[...row.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].filter(m=>attrs(m[0].slice(0,m[0].indexOf('>')+1)).class?.split(/\s+/).includes('watch'));
    if(!links.some(m=>tags(m[1],'a').some(a=>a.href===(c.goitaOfferUrl??filminCat(c.slug)))))continue;
    const logos=tags(row,'img').filter(a=>a.alt==='Filmin');
    const updates=logos.flatMap(a=>[...(a.title??'').matchAll(/Actualització:\s*([^\r\n]+)/g)].map(m=>parseDate(m[1],true)));
    if(updates.length!==1||updates[0]===null||updates[0]>now+5*60_000||now-updates[0]>48*3600_000)continue;
    const stream=[...row.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].filter(m=>attrs(m[0].slice(0,m[0].indexOf('>')+1)).class?.split(/\s+/).includes('streaming'));
    if(stream.length!==1)continue;
    const texts=[...stream[0][1].matchAll(/<span\b[^>]*>([\s\S]*?)<\/span>/gi)].map(m=>clean(m[1]));
    if(!texts.some(t=>t==='Àudio en català'||t==='Àudio i subtítols en català'))continue;
    if(c.kind==='rent'){
      if(c.tmdbId!==1634018||c.directUrl!=='https://www.filmin.cat/pelicula/la-vida-es-verdi'||texts.includes('Subscripció')||
          !texts.some(t=>/^Lloguer: [1-9]\d*(?:[.,]\d{2})? € \/ \d+ H\.$/.test(t)))continue;
    }else if(!texts.includes('Subscripció'))continue;
    const expires=texts.filter(t=>t.startsWith('Fins el ')).map(t=>parseDate(t.slice(8),false));
    if(expires.length!==1||expires[0]===null||expires[0]<=now)continue;
    return 'verified';
  }
  return 'negative';
}

export function filminVerification(raw:string,c:FilminCandidate):Verification{
  if(c.type==='series'&&!isScopedFilminSeries(c))return 'unrecognized';
  const html=visibleHtml(raw).replace(/<label\b[^>]*>[\s\S]*?<\/label>/gi, tag => { const a=attrs(tag.slice(0,tag.indexOf('>')+1)); return a.class?.split(/\s+/).includes('js-result-label') && a.class?.split(/\s+/).includes('about-search-label') ? '' : tag; });
  if(canon(html)!==c.directUrl)return 'unrecognized';
  const title=html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  if(!title||!c.directTitles.includes(clean(title[1])))return 'unrecognized';
  if(/no se han encontrado resultados|no disponible|no es troba disponible|no està disponible|no disponible actualmente|pròximament disponible/i.test(clean(html)))return 'negative';
  return 'verified';
}

async function fetchHtml(url:string):Promise<{status:number;html:string}>{
  const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{Accept:'text/html','Accept-Language':'ca-ES,ca;q=0.9,es;q=0.8'}});
  if(response.status===404||response.status===410)return {status:response.status,html:''};
  if(!response.ok)throw new Error('HTTP '+response.status);
  if(response.url!==url||!response.headers.get('content-type')?.toLowerCase().includes('text/html'))throw new Error('Unexpected public document');
  const limit=2*1024*1024;
  if(Number(response.headers.get('content-length'))>limit)throw new Error('HTML too large');
  const reader=response.body?.getReader();
  if(!reader)throw new Error('Empty response');
  const decoder=new TextDecoder();
  let bytes=0,html='';
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    bytes+=value.byteLength;
    if(bytes>limit){await reader.cancel();throw new Error('HTML too large');}
    html+=decoder.decode(value,{stream:true});
  }
  return {status:response.status,html:html+decoder.decode()};
}

export async function syncFilminSources(db:Database.Database):Promise<void>{
  const find=db.prepare("SELECT id FROM titles WHERE id=? AND original_language='ca' AND type=? AND year=?");
  const remove=db.prepare("DELETE FROM title_sources WHERE title_id=? AND provider='filmin'");
  const upsert=db.prepare("INSERT INTO title_sources(title_id,provider,kind,url,created_at,updated_at) VALUES(?,'filmin',?,?,datetime('now'),datetime('now')) ON CONFLICT(title_id,provider) DO UPDATE SET kind=excluded.kind,url=excluded.url,updated_at=datetime('now')");
  const errors:string[]=[];
  for(const c of FILMIN_CANDIDATES){
    if(!find.get(c.titleId,c.type??'movie',c.year)){remove.run(c.titleId);continue;}
    try{
      const goita=await fetchHtml(GOITA+c.slug);
      if(goita.status===404||goita.status===410){remove.run(c.titleId);continue;}
      const g=goitaVerification(goita.html,c);
      if(g==='unrecognized')throw new Error('Goita identity/markup unrecognized');
      if(g==='negative'){remove.run(c.titleId);continue;}
      await new Promise<void>(r=>setTimeout(r,1500));
      const direct=await fetchHtml(c.directUrl);
      if(direct.status===404||direct.status===410){remove.run(c.titleId);continue;}
      const d=filminVerification(direct.html,c);
      if(d==='unrecognized')throw new Error('Filmin identity/markup unrecognized');
      if(d==='negative')remove.run(c.titleId);
      else upsert.run(c.titleId,c.kind??'flatrate',c.directUrl);
    }catch(error){
      // Don't renew a previous verification or erase it when a provider denies/rate-limits
      // or changes its markup. Existing global freshness policy controls display.
      errors.push(c.titleId+': '+(error instanceof Error?error.message:String(error)));
      if(/HTTP (403|429)/.test(errors[errors.length-1]))break; // obey access/rate response
    }
    await new Promise<void>(r=>setTimeout(r,1500));
  }
  if(errors.length)throw new Error('Filmin: '+errors.join('; '));
}

