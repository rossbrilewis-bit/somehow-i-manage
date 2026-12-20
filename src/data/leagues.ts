// League + club database. Club line: Name|rep|capacity|primary|secondary|SHORT|Stadium
// A "XXX:" prefix overrides the club's nation (e.g. Canadian clubs in MLS, NZ clubs in the A-League).
export interface LeagueDef {
  id: string;
  nation: string;
  name: string;
  tier: number;
  rep: number;          // league reputation 0-100
  tv: number;           // TV money per club per season (GBP millions)
  foreign: number;      // share of foreign players
  legs?: number;        // how many times each pair meets (default 2)
  down?: number;        // automatic relegations
  up?: number;          // automatic promotions (on the lower league)
  playoff?: [number, number]; // promotion play-off positions on lower league
  relPlayoff?: [number, number]; // [upper league position, lower league position] two-legged
  split?: boolean;
  clubs: string;
}

export const LEAGUES: LeagueDef[] = [
{ id: 'ENG1', nation: 'ENG', name: 'Premier League', tier: 1, rep: 95, tv: 110, foreign: 0.65, down: 3, clubs: `
Man City|95|53400|6CABDD|FFFFFF|MCI|Etihad Stadium
Liverpool|94|61276|C8102E|FFFFFF|LIV|Anfield
Arsenal|94|60704|EF0107|FFFFFF|ARS|Emirates Stadium
Chelsea|90|40343|034694|FFFFFF|CHE|Stamford Bridge
Man Utd|89|74310|DA291C|000000|MUN|Old Trafford
Tottenham|87|62850|132257|FFFFFF|TOT|Tottenham Hotspur Stadium
Newcastle|86|52305|241F20|FFFFFF|NEW|St James' Park
Aston Villa|84|42640|670E36|95BFE5|AVL|Villa Park
Brighton|80|31876|0057B8|FFFFFF|BHA|Amex Stadium
Nottingham Forest|79|30404|DD0000|FFFFFF|NFO|City Ground
West Ham|79|62500|7A263A|1BB1E7|WHU|London Stadium
Crystal Palace|78|25486|1B458F|C4122E|CRY|Selhurst Park
Everton|78|52888|003399|FFFFFF|EVE|Hill Dickinson Stadium
Bournemouth|77|11307|DA291C|000000|BOU|Vitality Stadium
Brentford|76|17250|E30613|FFFFFF|BRE|Gtech Community Stadium
Fulham|76|29589|FFFFFF|000000|FUL|Craven Cottage
Wolves|75|31750|FDB913|231F20|WOL|Molineux
Leeds United|73|37792|FFFFFF|1D428A|LEE|Elland Road
Sunderland|71|49000|EB172B|FFFFFF|SUN|Stadium of Light
Burnley|71|21944|6C1D45|99D6EA|BUR|Turf Moor` },
{ id: 'ENG2', nation: 'ENG', name: 'Championship', tier: 2, rep: 68, tv: 9, foreign: 0.4, down: 3, up: 2, playoff: [3, 6], clubs: `
Leicester City|69|32259|003090|FDBE11|LEI|King Power Stadium
Southampton|68|32384|D71920|FFFFFF|SOU|St Mary's Stadium
Ipswich Town|67|29673|0033A0|FFFFFF|IPS|Portman Road
Sheffield United|64|32050|EE2737|FFFFFF|SHU|Bramall Lane
Middlesbrough|62|34742|E11B22|FFFFFF|MID|Riverside Stadium
Coventry City|62|32609|59CBE8|FFFFFF|COV|Coventry Building Society Arena
Norwich City|61|27359|FFF200|00A650|NOR|Carrow Road
West Brom|61|26850|122F67|FFFFFF|WBA|The Hawthorns
Birmingham City|61|29409|0000FF|FFFFFF|BIR|St Andrew's
Wrexham|60|12600|DA291C|FFFFFF|WRE|Racecourse Ground
Watford|60|22200|FBEE23|ED2127|WAT|Vicarage Road
Stoke City|59|30089|E03A3E|FFFFFF|STK|bet365 Stadium
Swansea City|59|21088|FFFFFF|000000|SWA|Swansea.com Stadium
Derby County|58|32956|FFFFFF|000000|DER|Pride Park
Hull City|58|25586|F18A01|000000|HUL|MKM Stadium
Bristol City|58|27000|E21A23|FFFFFF|BRC|Ashton Gate
Millwall|57|20146|001D5E|FFFFFF|MIL|The Den
Preston North End|57|23404|FFFFFF|001A4D|PNE|Deepdale
QPR|57|18439|1D5BA4|FFFFFF|QPR|Loftus Road
Portsmouth|57|20867|001489|FFFFFF|POR|Fratton Park
Sheffield Wednesday|56|39732|0E00F7|FFFFFF|SHW|Hillsborough
Blackburn Rovers|57|31367|009EE0|FFFFFF|BLB|Ewood Park
Charlton Athletic|55|27111|D4021D|FFFFFF|CHA|The Valley
Oxford United|54|12500|FFDE00|1D1C8D|OXF|Kassam Stadium` },
{ id: 'ENG3', nation: 'ENG', name: 'League One', tier: 3, rep: 52, tv: 1.6, foreign: 0.25, down: 4, up: 2, playoff: [3, 6], clubs: `
Luton Town|55|12000|F78F1E|002D62|LUT|Kenilworth Road
Cardiff City|55|33280|0070B5|FFFFFF|CAR|Cardiff City Stadium
Plymouth Argyle|52|17900|00553F|FFFFFF|PLY|Home Park
Huddersfield Town|52|24500|0E63AD|FFFFFF|HUD|John Smith's Stadium
Bolton Wanderers|52|28723|FFFFFF|263C7E|BOL|Toughsheet Community Stadium
Wigan Athletic|49|25133|1D59AF|FFFFFF|WIG|Brick Community Stadium
Reading|49|24161|004494|FFFFFF|REA|Select Car Leasing Stadium
Stockport County|49|10841|005DAA|FFFFFF|STO|Edgeley Park
Barnsley|48|23287|D71920|FFFFFF|BAR|Oakwell
Bradford City|47|25136|7A003C|FFB81C|BRA|Valley Parade
Rotherham United|47|12021|ED1C24|FFFFFF|ROT|AESSEAL New York Stadium
Peterborough United|47|15314|0058A6|FFFFFF|PET|Weston Homes Stadium
Wycombe Wanderers|47|10137|86C5EC|0A2240|WYC|Adams Park
Blackpool|47|16616|F68712|FFFFFF|BLP|Bloomfield Road
Lincoln City|46|10669|E21E26|FFFFFF|LIN|LNER Stadium
Leyton Orient|45|9271|C8102E|FFFFFF|LEY|Brisbane Road
Mansfield Town|44|9186|F5A12D|1E3B8B|MAN|One Call Stadium
Doncaster Rovers|44|15231|D3171E|FFFFFF|DON|Eco-Power Stadium
Exeter City|43|8696|D1001C|FFFFFF|EXE|St James Park
Northampton Town|43|7798|7A1E3B|FFFFFF|NOR|Sixfields
Stevenage|43|7800|D2001D|FFFFFF|STE|Lamex Stadium
Port Vale|43|15036|FFFFFF|000000|PVA|Vale Park
AFC Wimbledon|43|9215|0B2C78|FFD400|WIM|Plough Lane
Burton Albion|42|6912|FDE021|000000|BRT|Pirelli Stadium` },
{ id: 'ENG4', nation: 'ENG', name: 'League Two', tier: 4, rep: 42, tv: 0.9, foreign: 0.15, up: 3, playoff: [4, 7], clubs: `
Bristol Rovers|43|9832|004C97|FFFFFF|BRR|Memorial Stadium
MK Dons|42|30500|FFFFFF|000000|MKD|Stadium MK
Notts County|42|19841|000000|FFFFFF|NCO|Meadow Lane
Cambridge United|40|8127|FDB913|000000|CAM|Abbey Stadium
Chesterfield|40|10504|0A4595|FFFFFF|CHF|SMH Group Stadium
Swindon Town|40|15728|D71920|FFFFFF|SWI|County Ground
Salford City|40|5108|E21B22|FFFFFF|SAL|Peninsula Stadium
Grimsby Town|39|9031|000000|FFFFFF|GRI|Blundell Park
Crewe Alexandra|38|10153|E2231A|FFFFFF|CRE|Gresty Road
Walsall|38|11300|D71920|FFFFFF|WAL|Bescot Stadium
Gillingham|38|11582|0047AB|FFFFFF|GIL|Priestfield Stadium
Oldham Athletic|38|13513|0055A5|FFFFFF|OLD|Boundary Park
Tranmere Rovers|37|16587|FFFFFF|0A2240|TRA|Prenton Park
Fleetwood Town|37|5327|E21B22|FFFFFF|FLE|Highbury Stadium
Crawley Town|37|6134|D71920|FFFFFF|CRA|Broadfield Stadium
Shrewsbury Town|37|9875|004C97|F5B800|SHR|New Meadow
Colchester United|36|10105|005DAA|FFFFFF|COL|JobServe Community Stadium
Cheltenham Town|35|7066|D71920|FFFFFF|CHT|Whaddon Road
Bromley|35|5000|000000|FFFFFF|BRO|Hayes Lane
Barnet|35|6500|F68712|000000|BNT|The Hive
Accrington Stanley|34|5450|D71920|FFFFFF|ACC|Wham Stadium
Harrogate Town|33|5000|FFD200|000000|HAR|Wetherby Road
Barrow|33|5045|FFFFFF|1E3B8B|BRW|Holker Street
Newport County|33|7850|FFAA00|000000|NEW|Rodney Parade` },
{ id: 'ESP1', nation: 'ESP', name: 'La Liga', tier: 1, rep: 91, tv: 55, foreign: 0.4, down: 3, clubs: `
Real Madrid|97|83186|FFFFFF|FEBE10|RMA|Santiago Bernabéu
Barcelona|95|99354|004D98|A50044|BAR|Spotify Camp Nou
Atlético Madrid|89|70460|CB3524|FFFFFF|ATM|Metropolitano
Athletic Club|82|53289|EE2523|FFFFFF|ATH|San Mamés
Real Sociedad|80|39500|0067B1|FFFFFF|RSO|Reale Arena
Villarreal|80|23500|FFE667|005187|VIL|Estadio de la Cerámica
Real Betis|80|60721|00954C|FFFFFF|BET|Benito Villamarín
Sevilla|78|43883|FFFFFF|D81E05|SEV|Ramón Sánchez-Pizjuán
Valencia|76|49430|FFFFFF|000000|VAL|Mestalla
Girona|74|14624|CD2534|FFFFFF|GIR|Montilivi
Celta Vigo|74|24870|8AC3EE|FFFFFF|CEL|Balaídos
Osasuna|73|23576|D91A21|0A346F|OSA|El Sadar
Mallorca|72|23142|E20613|000000|MLL|Son Moix
Rayo Vallecano|72|14708|FFFFFF|E53027|RAY|Vallecas
Getafe|71|16500|005999|FFFFFF|GET|Coliseum
Espanyol|71|40000|007FC8|FFFFFF|ESP|RCDE Stadium
Alavés|70|19840|0761AF|FFFFFF|ALA|Mendizorroza
Levante|68|26354|B4053F|004C9C|LEV|Ciutat de València
Elche|67|31388|FFFFFF|05642C|ELC|Martínez Valero
Real Oviedo|67|30500|0055A4|FFFFFF|OVI|Carlos Tartiere` },
{ id: 'ESP2', nation: 'ESP', name: 'Segunda División', tier: 2, rep: 62, tv: 6, foreign: 0.2, up: 2, playoff: [3, 6], clubs: `
Las Palmas|65|32400|FFE400|0049A6|LPA|Gran Canaria
Real Valladolid|63|27618|921B88|FFFFFF|VLL|José Zorrilla
Deportivo La Coruña|63|32490|0B4CA3|FFFFFF|DEP|Riazor
Leganés|62|12450|0055A4|FFFFFF|LEG|Butarque
Málaga|62|30044|0077BE|FFFFFF|MAL|La Rosaleda
Granada|62|19336|C8102E|FFFFFF|GRA|Nuevo Los Cármenes
Almería|62|15274|EE1119|FFFFFF|ALM|Power Horse Stadium
Sporting Gijón|61|29371|E2001A|FFFFFF|SPG|El Molinón
Real Zaragoza|61|33608|FFFFFF|0055A4|ZAR|La Romareda
Cádiz|61|20724|FFE500|0045A5|CAD|Nuevo Mirandilla
Racing Santander|60|22222|FFFFFF|00A650|RAC|El Sardinero
Eibar|59|8164|0D3D8A|9B1B30|EIB|Ipurua
Huesca|57|9128|0047A5|C8102E|HUE|El Alcoraz
Albacete|57|17524|FFFFFF|000000|ALB|Carlos Belmonte
Córdoba|57|21822|FFFFFF|00703C|COR|Nuevo Arcángel
Burgos|56|12194|FFFFFF|000000|BUR|El Plantío
Mirandés|56|5759|D71920|000000|MIR|Anduva
Castellón|56|15500|000000|FFFFFF|CAS|Castalia
Andorra|55|3306|002D72|FFD100|AND|Estadi Nacional
Cultural Leonesa|54|13346|FFFFFF|000000|CUL|Reino de León
Ceuta|53|6500|FFFFFF|000000|CEU|Alfonso Murube
Real Sociedad B|52|2500|0067B1|FFFFFF|RSB|Zubieta` },
{ id: 'GER1', nation: 'GER', name: 'Bundesliga', tier: 1, rep: 88, tv: 48, foreign: 0.5, down: 2, relPlayoff: [16, 3], clubs: `
Bayern Munich|96|75024|DC052D|FFFFFF|FCB|Allianz Arena
Borussia Dortmund|88|81365|FDE100|000000|BVB|Signal Iduna Park
Bayer Leverkusen|87|30210|E32221|000000|B04|BayArena
RB Leipzig|84|47069|DD0741|FFFFFF|RBL|Red Bull Arena
Eintracht Frankfurt|82|58000|E1000F|000000|SGE|Deutsche Bank Park
VfB Stuttgart|81|60449|FFFFFF|E32219|VFB|MHPArena
SC Freiburg|78|34700|000000|E2001A|SCF|Europa-Park Stadion
Wolfsburg|77|28917|65B32E|FFFFFF|WOB|Volkswagen Arena
Borussia M'gladbach|77|54042|FFFFFF|000000|BMG|Borussia-Park
TSG Hoffenheim|76|30150|1961B5|FFFFFF|TSG|PreZero Arena
Werder Bremen|75|42100|1D9053|FFFFFF|SVW|Weserstadion
Mainz 05|75|33305|C3141E|FFFFFF|M05|Mewa Arena
Union Berlin|74|22012|EB1923|FFFFFF|FCU|An der Alten Försterei
FC Augsburg|73|30660|BA3733|FFFFFF|FCA|WWK Arena
Hamburger SV|73|57000|FFFFFF|0A3F86|HSV|Volksparkstadion
1. FC Köln|73|50000|FFFFFF|ED1C24|KOE|RheinEnergieStadion
St. Pauli|71|29546|624839|FFFFFF|STP|Millerntor-Stadion
Heidenheim|70|15000|E2001A|003B79|HDH|Voith-Arena` },
{ id: 'GER2', nation: 'GER', name: '2. Bundesliga', tier: 2, rep: 66, tv: 13, foreign: 0.3, up: 2, clubs: `
Schalke 04|67|62271|004D9D|FFFFFF|S04|Veltins-Arena
Hertha BSC|65|74475|005CA9|FFFFFF|BSC|Olympiastadion
VfL Bochum|65|26000|005CA9|FFFFFF|BOC|Vonovia Ruhrstadion
Holstein Kiel|64|15034|00519E|FFFFFF|KSV|Holstein-Stadion
Fortuna Düsseldorf|63|54600|DA251D|FFFFFF|F95|Merkur Spiel-Arena
Hannover 96|63|49000|0D9E4B|000000|H96|Heinz von Heiden Arena
1. FC Kaiserslautern|63|49327|C8102E|FFFFFF|FCK|Fritz-Walter-Stadion
1. FC Nürnberg|62|50000|AA1124|000000|FCN|Max-Morlock-Stadion
Darmstadt 98|62|17810|004E9E|FFFFFF|D98|Merck-Stadion
Karlsruher SC|61|34302|0033A0|FFFFFF|KSC|BBBank Wildpark
SC Paderborn|61|15000|000000|0054A6|SCP|Home Deluxe Arena
Arminia Bielefeld|60|26515|000000|FFFFFF|DSC|SchücoArena
Dynamo Dresden|60|32066|FFD400|000000|SGD|Rudolf-Harbig-Stadion
Greuther Fürth|59|16626|009540|FFFFFF|SGF|Sportpark Ronhof
Magdeburg|59|30098|0055A4|FFFFFF|FCM|MDCC-Arena
Eintracht Braunschweig|59|23325|FFD400|0055A4|EBS|Eintracht-Stadion
Elversberg|58|10000|000000|FFFFFF|SVE|Ursapharm-Arena
Preußen Münster|57|14300|008D3F|000000|PRM|Preußenstadion` },
{ id: 'ITA1', nation: 'ITA', name: 'Serie A', tier: 1, rep: 87, tv: 40, foreign: 0.6, down: 3, clubs: `
Inter|91|75817|010E80|000000|INT|San Siro
Juventus|89|41507|000000|FFFFFF|JUV|Allianz Stadium
Napoli|88|54726|12A0D7|FFFFFF|NAP|Diego Armando Maradona
AC Milan|88|75817|FB090B|000000|MIL|San Siro
Atalanta|85|24950|1E71B8|000000|ATA|Gewiss Stadium
Roma|84|70634|8E1F2F|F0BC42|ROM|Stadio Olimpico
Lazio|81|70634|87D8F7|FFFFFF|LAZ|Stadio Olimpico
Bologna|80|36462|1A2F48|A21C26|BOL|Renato Dall'Ara
Fiorentina|79|43147|482E92|FFFFFF|FIO|Artemio Franchi
Como|76|13602|0055A4|FFFFFF|COM|Giuseppe Sinigaglia
Torino|75|27958|8A1E03|FFFFFF|TOR|Olimpico Grande Torino
Udinese|73|25144|000000|FFFFFF|UDI|Bluenergy Stadium
Genoa|72|36599|A51E36|0A2240|GEN|Luigi Ferraris
Cagliari|70|16416|AA1A2F|0A2240|CAG|Unipol Domus
Sassuolo|70|21584|00A752|000000|SAS|Mapei Stadium
Parma|70|22352|FFFFFF|FFD700|PAR|Ennio Tardini
Lecce|69|31533|FFD700|E2001A|LEC|Via del Mare
Hellas Verona|69|39211|002F6C|FFD700|VER|Bentegodi
Cremonese|67|16003|E2001A|808080|CRE|Giovanni Zini
Pisa|66|9919|000000|0055A4|PIS|Arena Garibaldi` },
{ id: 'ITA2', nation: 'ITA', name: 'Serie B', tier: 2, rep: 62, tv: 4, foreign: 0.3, up: 2, playoff: [3, 6], clubs: `
Monza|65|16917|E2001A|FFFFFF|MON|U-Power Stadium
Venezia|65|11150|000000|F47920|VEN|Pier Luigi Penzo
Empoli|64|16284|0055A4|FFFFFF|EMP|Carlo Castellani
Palermo|64|36365|F4A6C0|000000|PAL|Renzo Barbera
Sampdoria|63|33205|0055A4|FFFFFF|SAM|Luigi Ferraris
Frosinone|60|16227|FFD700|0055A4|FRO|Benito Stirpe
Spezia|60|10336|FFFFFF|000000|SPE|Alberto Picco
Bari|60|58270|E2001A|FFFFFF|BAR|San Nicola
Modena|59|21151|FFD700|0055A4|MOD|Alberto Braglia
Catanzaro|58|14650|FFD700|E2001A|CTZ|Nicola Ceravolo
Cesena|57|23860|FFFFFF|000000|CES|Dino Manuzzi
Südtirol|56|5539|E2001A|FFFFFF|SUD|Druso
Reggiana|56|21584|8A1538|FFFFFF|REG|Mapei Stadium
Pescara|56|20515|FFFFFF|0091D0|PES|Adriatico
Padova|55|32336|FFFFFF|E2001A|PAD|Euganeo
Juve Stabia|55|12800|FFD700|0055A4|JUS|Romeo Menti
Mantova|55|14844|FFFFFF|E2001A|MAN|Danilo Martelli
Avellino|55|26308|00843D|FFFFFF|AVE|Partenio
Carrarese|54|4500|FFD700|0055A4|CAR|Dei Marmi
Virtus Entella|53|5535|8ABBE2|FFFFFF|ENT|Comunale di Chiavari` },
{ id: 'FRA1', nation: 'FRA', name: 'Ligue 1', tier: 1, rep: 83, tv: 18, foreign: 0.5, down: 2, relPlayoff: [16, 3], clubs: `
Paris Saint-Germain|94|47929|004170|DA291C|PSG|Parc des Princes
Marseille|83|67394|2FAEE0|FFFFFF|OM|Vélodrome
Monaco|82|18523|E51B22|FFFFFF|ASM|Louis II
Lyon|81|59186|FFFFFF|DA0812|OL|Groupama Stadium
Lille|80|50186|E01E13|20325F|LIL|Pierre-Mauroy
Nice|78|36178|C8102E|000000|NIC|Allianz Riviera
Lens|78|38223|FFD700|E2001A|RCL|Bollaert-Delelis
Rennes|77|29778|E13327|000000|REN|Roazhon Park
Strasbourg|75|26109|009FE3|FFFFFF|RCS|La Meinau
Brest|73|15931|E30613|FFFFFF|SB29|Francis-Le Blé
Toulouse|72|33150|6A2C91|FFFFFF|TFC|Stadium de Toulouse
Nantes|71|35322|FCD405|00905A|FCN|La Beaujoire
Paris FC|68|20000|002F6C|FFFFFF|PFC|Jean-Bouin
Auxerre|68|18541|FFFFFF|0055A4|AJA|Abbé-Deschamps
Le Havre|67|25178|0F3E80|93C5E8|HAC|Océane
Angers|67|17048|000000|FFFFFF|SCO|Raymond-Kopa
Lorient|67|18890|F58220|000000|FCL|Moustoir
Metz|66|28786|7A1E3B|FFFFFF|FCM|Saint-Symphorien` },
{ id: 'FRA2', nation: 'FRA', name: 'Ligue 2', tier: 2, rep: 60, tv: 4, foreign: 0.25, up: 2, clubs: `
Saint-Étienne|64|41965|00A650|FFFFFF|ASSE|Geoffroy-Guichard
Reims|64|21029|E2001A|FFFFFF|SDR|Auguste-Delaune
Montpellier|63|32900|F47920|002F6C|MHSC|La Mosson
Guingamp|58|18378|E2001A|000000|EAG|Roudourou
Troyes|58|20400|0055A4|FFFFFF|EST|Stade de l'Aube
Bastia|57|16078|0055A4|FFFFFF|SCB|Armand-Cesari
Amiens|57|12097|FFFFFF|000000|ASC|La Licorne
Clermont|57|11980|D71920|0055A4|CF63|Gabriel-Montpied
Red Star|56|10000|00843D|FFFFFF|RSFC|Bauer
Grenoble|56|20068|0055A4|FFFFFF|GF38|Stade des Alpes
Nancy|56|20087|E2001A|FFFFFF|ASNL|Marcel-Picot
Pau|55|4031|FFD700|0055A4|PAU|Nouste Camp
Annecy|55|15660|E2001A|FFFFFF|FCA|Parc des Sports
Laval|55|18467|F47920|000000|SL|Francis-Le Basser
Rodez|55|5955|E2001A|FFD700|RAF|Paul-Lignon
Dunkerque|55|5000|0055A4|FFFFFF|USLD|Marcel-Tribut
Le Mans|54|25064|E2001A|FFD700|LMFC|MMArena
Boulogne|52|15004|E2001A|000000|USBCO|Libération` },
{ id: 'NED1', nation: 'NED', name: 'Eredivisie', tier: 1, rep: 76, tv: 8, foreign: 0.4, clubs: `
PSV|80|35000|ED1C24|FFFFFF|PSV|Philips Stadion
Ajax|80|55865|D2122E|FFFFFF|AJA|Johan Cruijff ArenA
Feyenoord|80|47500|E3051B|FFFFFF|FEY|De Kuip
AZ|74|19500|E2001A|FFFFFF|AZ|AFAS Stadion
FC Twente|72|30205|E2001A|FFFFFF|TWE|De Grolsch Veste
FC Utrecht|70|23750|E2001A|FFFFFF|UTR|Galgenwaard
Go Ahead Eagles|64|10400|E2001A|FFD700|GAE|De Adelaarshorst
NEC|64|12500|E2001A|00843D|NEC|Goffertstadion
Heerenveen|63|27224|0055A4|FFFFFF|HEE|Abe Lenstra Stadion
Groningen|63|22579|00843D|FFFFFF|GRO|Euroborg
Sparta Rotterdam|62|11026|E2001A|FFFFFF|SPA|Het Kasteel
PEC Zwolle|61|14000|0055A4|FFFFFF|PEC|MAC3PARK Stadion
Fortuna Sittard|61|12500|FFD700|00843D|FOR|Fortuna Sittard Stadion
Heracles|60|12080|000000|FFFFFF|HER|Erve Asito
NAC Breda|60|19000|FFD700|000000|NAC|Rat Verlegh Stadion
Excelsior|58|4500|E2001A|000000|EXC|Van Donge & De Roo
Telstar|57|5000|FFFFFF|E2001A|TEL|BUKO Stadion
Volendam|57|7384|F47920|FFFFFF|VOL|Kras Stadion` },
{ id: 'POR1', nation: 'POR', name: 'Primeira Liga', tier: 1, rep: 78, tv: 9, foreign: 0.55, clubs: `
Benfica|83|64642|E2001A|FFFFFF|SLB|Estádio da Luz
Sporting CP|83|50095|00843D|FFFFFF|SCP|José Alvalade
Porto|82|50033|0055A4|FFFFFF|FCP|Estádio do Dragão
Braga|75|30286|E2001A|FFFFFF|SCB|Municipal de Braga
Vitória Guimarães|69|30000|FFFFFF|000000|VSC|D. Afonso Henriques
Famalicão|64|5307|0055A4|FFFFFF|FAM|Municipal 22 de Junho
Gil Vicente|62|12046|E2001A|0055A4|GIL|Cidade de Barcelos
Estoril|61|8015|FFD700|0055A4|EST|António Coimbra da Mota
Rio Ave|61|9065|00843D|FFFFFF|RIO|Arcos
Santa Clara|61|13277|E2001A|FFFFFF|SCL|São Miguel
Moreirense|60|6153|00843D|FFFFFF|MOR|Comendador Joaquim de Almeida Freitas
Arouca|59|5600|FFD700|0055A4|ARO|Municipal de Arouca
Casa Pia|59|5000|000000|FFFFFF|CPI|Pina Manique
Nacional|58|5586|000000|FFFFFF|NAC|da Madeira
Estrela Amadora|57|9288|E2001A|00843D|ESA|José Gomes
AVS|56|5000|E2001A|FFFFFF|AVS|CD Aves
Tondela|56|5000|00843D|FFD700|TON|João Cardoso
Alverca|56|7705|E2001A|FFFFFF|ALV|Complexo Desportivo FC Alverca` },
{ id: 'SCO1', nation: 'SCO', name: 'Scottish Premiership', tier: 1, rep: 66, tv: 3, foreign: 0.45, legs: 3, down: 1, relPlayoff: [11, 2], clubs: `
Celtic|78|60411|018749|FFFFFF|CEL|Celtic Park
Rangers|77|50817|1B458F|FFFFFF|RAN|Ibrox
Hearts|63|19852|8E1F2F|FFFFFF|HEA|Tynecastle
Aberdeen|63|20866|E2001A|FFFFFF|ABE|Pittodrie
Hibernian|61|20421|00843D|FFFFFF|HIB|Easter Road
Motherwell|56|13677|F5A12D|8E1F2F|MOT|Fir Park
Dundee United|56|14229|F47920|000000|DDU|Tannadice
St Mirren|55|8023|000000|FFFFFF|STM|St Mirren Park
Kilmarnock|55|17889|0055A4|FFFFFF|KIL|Rugby Park
Dundee|54|11506|0B2C78|FFFFFF|DUN|Dens Park
Falkirk|53|7937|0B2C78|FFFFFF|FAL|Falkirk Stadium
Livingston|52|9512|FFD700|000000|LIV|Almondvale` },
{ id: 'SCO2', nation: 'SCO', name: 'Scottish Championship', tier: 2, rep: 45, tv: 0.4, foreign: 0.15, legs: 4, up: 1, clubs: `
Ross County|50|6541|0B2C78|FFFFFF|ROS|Victoria Park
St Johnstone|50|10696|0055A4|FFFFFF|STJ|McDiarmid Park
Partick Thistle|46|10102|E2001A|FFD700|PAR|Firhill
Raith Rovers|44|8473|0055A4|FFFFFF|RAI|Stark's Park
Ayr United|44|10185|FFFFFF|000000|AYR|Somerset Park
Dunfermline|44|11480|000000|FFFFFF|DNF|East End Park
Morton|42|11589|0055A4|FFFFFF|MOR|Cappielow
Queen's Park|41|1774|000000|FFFFFF|QPK|Lesser Hampden
Airdrieonians|40|10101|FFFFFF|E2001A|AIR|Excelsior Stadium
Arbroath|39|6600|8E1F2F|FFFFFF|ARB|Gayfield Park` },
{ id: 'BEL1', nation: 'BEL', name: 'Belgian Pro League', tier: 1, rep: 72, tv: 5, foreign: 0.55, clubs: `
Club Brugge|79|29062|0055A4|000000|CLU|Jan Breydel
Anderlecht|76|21500|4C2582|FFFFFF|AND|Lotto Park
Union SG|74|9400|FFD700|0055A4|USG|Joseph Marien
Genk|72|23718|0055A4|FFFFFF|GNK|Cegeka Arena
Gent|72|20000|0055A4|FFFFFF|GNT|Planet Group Arena
Antwerp|71|16144|E2001A|FFFFFF|ANT|Bosuil
Standard Liège|68|27670|E2001A|FFFFFF|STA|Sclessin
Charleroi|65|14000|000000|FFFFFF|CHA|Pays de Charleroi
Mechelen|64|16700|FFD700|E2001A|MEC|AFAS Stadion
Westerlo|62|8035|FFD700|0055A4|WES|Het Kuipje
OH Leuven|62|10020|E2001A|FFFFFF|OHL|Den Dreef
Cercle Brugge|62|29062|00843D|000000|CER|Jan Breydel
Sint-Truiden|61|14600|FFD700|0055A4|STV|Stayen
Zulte Waregem|59|12400|E2001A|FFFFFF|ZWA|Elindus Arena
Dender|58|6429|E2001A|FFFFFF|DEN|Van Roy
La Louvière|56|8000|00843D|FFFFFF|RAL|Tivoli` },
{ id: 'TUR1', nation: 'TUR', name: 'Süper Lig', tier: 1, rep: 75, tv: 12, foreign: 0.45, clubs: `
Galatasaray|82|52280|A90432|FDB912|GS|RAMS Park
Fenerbahçe|82|47834|FFED00|002D72|FB|Şükrü Saracoğlu
Beşiktaş|78|42445|000000|FFFFFF|BJK|Tüpraş Stadyumu
Trabzonspor|73|40782|A41034|5EB6E4|TS|Papara Park
Başakşehir|69|17156|F47920|0B2C78|IBFK|Başakşehir Fatih Terim
Samsunspor|66|33919|E2001A|FFFFFF|SAM|Samsun 19 Mayıs
Göztepe|65|20035|FFD700|E2001A|GOZ|Gürsel Aksel
Eyüpspor|63|14500|6A2C91|FFD700|EYP|Eyüp Stadyumu
Kasımpaşa|63|14234|0B2C78|FFFFFF|KAS|Recep Tayyip Erdoğan
Antalyaspor|63|32537|E2001A|FFFFFF|ANT|Corendon Airlines Park
Alanyaspor|63|10842|F47920|00843D|ALA|Bahçeşehir Okulları
Konyaspor|62|42000|00843D|FFFFFF|KON|Konya Büyükşehir
Kayserispor|61|32864|FFD700|E2001A|KAY|RHG Enertürk Enerji
Gaziantep FK|61|33502|E2001A|000000|GFK|Gaziantep Stadyumu
Rizespor|61|15558|00843D|0055A4|RIZ|Çaykur Didi
Gençlerbirliği|60|19209|E2001A|000000|GEN|Eryaman
Kocaelispor|60|34712|00843D|000000|KOC|Kocaeli Stadyumu
Fatih Karagümrük|60|52652|E2001A|000000|FKG|Atatürk Olimpiyat` },
{ id: 'GRE1', nation: 'GRE', name: 'Super League Greece', tier: 1, rep: 68, tv: 4, foreign: 0.5, clubs: `
Olympiacos|76|32115|E2001A|FFFFFF|OLY|Georgios Karaiskakis
PAOK|74|28703|000000|FFFFFF|PAOK|Toumba
AEK Athens|74|32500|FFD700|000000|AEK|OPAP Arena
Panathinaikos|73|16003|00843D|FFFFFF|PAO|Apostolos Nikolaidis
Aris|63|22800|FFD700|000000|ARI|Kleanthis Vikelidis
Asteras Tripolis|58|7423|FFD700|000000|AST|Theodoros Kolokotronis
OFI|58|9088|000000|FFFFFF|OFI|Theodoros Vardinogiannis
Atromitos|57|8939|0055A4|FFFFFF|ATR|Peristeri
Volos|56|22700|E2001A|0055A4|VOL|Panthessaliko
Panetolikos|56|7321|FFD700|0055A4|PNE|Panetolikou
Larissa|55|16118|E2001A|FFFFFF|AEL|AEL FC Arena
Levadiakos|55|6200|00843D|FFFFFF|LEV|Levadia
Kifisia|54|5000|0055A4|FFFFFF|KIF|Zirineio
Panserraikos|54|9500|E2001A|FFFFFF|PNS|Serres Municipal` },
{ id: 'AUT1', nation: 'AUT', name: 'Austrian Bundesliga', tier: 1, rep: 67, tv: 3, foreign: 0.4, legs: 3, clubs: `
Red Bull Salzburg|75|30188|E2001A|FFFFFF|RBS|Red Bull Arena
Sturm Graz|71|16364|000000|FFFFFF|STU|Merkur Arena
Rapid Wien|68|28000|00843D|FFFFFF|RAP|Allianz Stadion
Austria Wien|66|17500|6A2C91|FFFFFF|FAK|Generali Arena
LASK|66|19080|000000|FFFFFF|LASK|Raiffeisen Arena
Wolfsberger AC|61|7300|000000|FFFFFF|WAC|Lavanttal-Arena
Hartberg|58|5024|0055A4|FFFFFF|HAR|Profertil Arena
Blau-Weiß Linz|56|5595|0055A4|FFFFFF|BWL|Hofmann Personal Stadion
Ried|56|7680|00843D|000000|RIE|Josko Arena
WSG Tirol|56|5500|00843D|FFFFFF|WSG|Tivoli Stadion
Altach|56|8500|000000|FFFFFF|ALT|Cashpoint Arena
Grazer AK|55|16364|E2001A|FFFFFF|GAK|Merkur Arena` },
{ id: 'SUI1', nation: 'SUI', name: 'Swiss Super League', tier: 1, rep: 66, tv: 2.5, foreign: 0.45, legs: 3, clubs: `
Young Boys|72|31783|FFD700|000000|YB|Wankdorf
Basel|71|38512|E2001A|0055A4|FCB|St. Jakob-Park
Lugano|66|6330|000000|FFFFFF|LUG|Cornaredo
Servette|65|30084|8A1538|FFFFFF|SFC|Stade de Genève
Zürich|63|26104|FFFFFF|0055A4|FCZ|Letzigrund
Lausanne|62|12544|0055A4|FFFFFF|LS|Stade de la Tuilière
Luzern|62|16800|0055A4|FFFFFF|FCL|Swissporarena
St. Gallen|62|19455|00843D|FFFFFF|FCSG|Kybunpark
Grasshoppers|60|26104|0055A4|FFFFFF|GC|Letzigrund
Sion|59|14283|E2001A|FFFFFF|SIO|Tourbillon
Winterthur|56|8550|E2001A|FFFFFF|WIN|Schützenwiese
Thun|56|10014|E2001A|FFFFFF|THU|Stockhorn Arena` },
{ id: 'DEN1', nation: 'DEN', name: 'Danish Superliga', tier: 1, rep: 66, tv: 2.5, foreign: 0.35, legs: 3, clubs: `
Copenhagen|72|38065|FFFFFF|0055A4|FCK|Parken
Midtjylland|70|11800|000000|E2001A|FCM|MCH Arena
Brøndby|67|28000|FFD700|0055A4|BIF|Brøndby Stadion
Nordsjælland|64|10300|E2001A|FFD700|FCN|Right to Dream Park
AGF|63|19433|FFFFFF|0055A4|AGF|Ceres Park
Randers|59|10300|0055A4|FFFFFF|RFC|Cepheus Park
Silkeborg|59|10000|E2001A|FFFFFF|SIF|JYSK Park
Viborg|58|9566|00843D|FFFFFF|VFF|Energi Viborg Arena
OB|58|15790|0055A4|FFFFFF|OB|Nature Energy Park
Sønderjyske|56|10000|0055A4|FFFFFF|SJE|Sydbank Park
Vejle|56|10418|E2001A|FFFFFF|VB|Vejle Stadion
Fredericia|53|4000|E2001A|FFFFFF|FCF|Monjasa Park` },
{ id: 'NOR1', nation: 'NOR', name: 'Eliteserien', tier: 1, rep: 64, tv: 2, foreign: 0.3, clubs: `
Bodø/Glimt|71|8270|FFD700|000000|BOD|Aspmyra
Brann|65|17049|E2001A|FFFFFF|BRA|Brann Stadion
Molde|65|11800|0055A4|FFFFFF|MOL|Aker Stadion
Rosenborg|65|21405|FFFFFF|000000|RBK|Lerkendal
Viking|62|15900|0055A4|FFFFFF|VIK|SR-Bank Arena
Vålerenga|60|16555|0055A4|E2001A|VIF|Intility Arena
Tromsø|59|6859|E2001A|FFFFFF|TIL|Romssa Arena
Sarpsborg 08|58|8022|0055A4|FFFFFF|S08|Sarpsborg Stadion
Fredrikstad|58|12560|E2001A|FFFFFF|FFK|Fredrikstad Stadion
Strømsgodset|56|7500|0055A4|FFFFFF|SIF|Marienlyst
Sandefjord|56|6582|0055A4|FFFFFF|SAN|Release Arena
KFUM Oslo|55|3300|E2001A|FFFFFF|KFUM|KFUM Arena
HamKam|55|7800|00843D|FFFFFF|HAM|Briskeby
Kristiansund|55|4444|0055A4|FFFFFF|KBK|Kristiansund Stadion
Haugesund|55|8754|E2001A|FFFFFF|FKH|Haugesund Stadion
Bryne|53|4000|E2001A|FFFFFF|BRY|Bryne Stadion` },
{ id: 'SWE1', nation: 'SWE', name: 'Allsvenskan', tier: 1, rep: 63, tv: 2, foreign: 0.3, clubs: `
Malmö FF|68|22500|67B8E5|FFFFFF|MFF|Eleda Stadion
Hammarby|64|30000|00843D|FFFFFF|HAM|3Arena
AIK|63|50000|000000|FFD700|AIK|Strawberry Arena
Djurgården|63|30000|0055A4|E2001A|DIF|3Arena
IFK Göteborg|61|18416|0055A4|FFFFFF|IFK|Gamla Ullevi
Häcken|61|6500|FFD700|000000|HAC|Bravida Arena
Elfsborg|61|16899|FFD700|000000|IFE|Borås Arena
IFK Norrköping|58|16000|FFFFFF|0055A4|IFKN|PlatinumCars Arena
Mjällby|57|7000|FFD700|000000|MAI|Strandvallen
GAIS|56|18416|00843D|000000|GAIS|Gamla Ullevi
Sirius|56|10000|0055A4|000000|SIR|Studenternas
Brommapojkarna|55|5000|E2001A|000000|BP|Grimsta
Halmstad|55|10873|0055A4|FFFFFF|HBK|Örjans Vall
Värnamo|54|5000|0055A4|FFFFFF|IFKV|Finnvedsvallen
Degerfors|53|12500|E2001A|FFFFFF|DEG|Stora Valla
Öster|53|12000|E2001A|FFFFFF|OIS|Visma Arena` },
{ id: 'POL1', nation: 'POL', name: 'Ekstraklasa', tier: 1, rep: 64, tv: 4, foreign: 0.35, clubs: `
Legia Warsaw|68|31103|FFFFFF|00843D|LEG|Stadion Wojska Polskiego
Lech Poznań|67|42837|0055A4|FFFFFF|LPO|Enea Stadion
Raków Częstochowa|65|5500|E2001A|0055A4|RAK|Miejski Stadion Piłkarski
Jagiellonia|63|22432|FFD700|E2001A|JAG|Chorten Arena
Pogoń Szczecin|62|21163|0055A4|8A1538|POG|Florian Krygier
Górnik Zabrze|60|24563|0055A4|FFFFFF|GOR|Ernest Pohl
Widzew Łódź|59|18018|E2001A|FFFFFF|WID|Widzew Stadium
Cracovia|58|15016|E2001A|FFFFFF|CRA|Józef Piłsudski
GKS Katowice|57|15000|FFD700|00843D|GKS|Arena Katowice
Zagłębie Lubin|57|16068|F47920|FFFFFF|ZAG|KGHM Zagłębie Arena
Piast Gliwice|57|10037|0055A4|E2001A|PIA|Piotr Wieczorek
Lechia Gdańsk|57|41620|00843D|FFFFFF|LGD|Polsat Plus Arena
Korona Kielce|56|15550|FFD700|E2001A|KOR|Exbud Arena
Radomiak|55|8840|00843D|FFFFFF|RAD|Radom Stadium
Motor Lublin|55|15500|FFD700|0055A4|MOT|Arena Lublin
Arka Gdynia|55|15139|FFD700|0055A4|ARK|Stadion Miejski Gdynia
Wisła Płock|55|15000|0055A4|FFFFFF|WPL|Kazimierz Górski
Termalica|53|4666|F47920|000000|TBB|Stadion Bruk-Bet` },
{ id: 'CZE1', nation: 'CZE', name: 'Czech First League', tier: 1, rep: 64, tv: 2, foreign: 0.3, clubs: `
Slavia Prague|70|19370|E2001A|FFFFFF|SLA|Fortuna Arena
Sparta Prague|69|18887|8A1538|FFFFFF|SPA|Letná
Viktoria Plzeň|66|11700|E2001A|0055A4|PLZ|Doosan Arena
Baník Ostrava|60|15123|0055A4|FFFFFF|BAN|Městský stadion
Slovan Liberec|58|9900|0055A4|FFFFFF|LIB|U Nisy
Mladá Boleslav|57|5000|0055A4|FFFFFF|MBO|Lokotrans Aréna
Sigma Olomouc|57|12566|0055A4|FFFFFF|SIG|Andrův stadion
Jablonec|57|6280|00843D|000000|JAB|Střelnice
Hradec Králové|56|9300|000000|FFFFFF|HRA|Malšovická aréna
Bohemians 1905|55|6300|00843D|FFFFFF|BOH|Ďolíček
Slovácko|55|8121|E2001A|FFFFFF|SLO|Městský fotbalový stadion
Teplice|54|18221|FFD700|0055A4|TEP|Na Stínadlech
Karviná|54|4833|00843D|000000|KAR|Městský stadion Karviná
Zlín|53|5783|FFD700|000000|ZLI|Letná Zlín
Pardubice|53|4620|E2001A|FFFFFF|PAR|CFIG Arena
Dukla Prague|53|8150|FFD700|8A1538|DUK|Juliska` },
{ id: 'CRO1', nation: 'CRO', name: 'HNL', tier: 1, rep: 62, tv: 1, foreign: 0.3, legs: 4, clubs: `
Dinamo Zagreb|70|24851|0055A4|FFFFFF|DIN|Maksimir
Hajduk Split|66|34198|FFFFFF|0055A4|HAJ|Poljud
Rijeka|62|8279|FFFFFF|0055A4|RIJ|Rujevica
Osijek|59|13005|0055A4|FFFFFF|OSI|Opus Arena
Varaždin|54|8818|0055A4|FFFFFF|VAR|Varaždin Stadium
Lokomotiva|54|5000|0055A4|FFFFFF|LOK|Kranjčevićeva
Slaven Belupo|53|3205|FFD700|0055A4|SLB|Gradski stadion Koprivnica
Gorica|53|5200|F47920|0055A4|GOR|Gradski stadion Velika Gorica
Istra 1961|53|8923|FFD700|00843D|IST|Aldo Drosina
Vukovar|51|6000|0055A4|FFFFFF|VUK|Borovo` },
{ id: 'SRB1', nation: 'SRB', name: 'Serbian SuperLiga', tier: 1, rep: 60, tv: 1, foreign: 0.3, clubs: `
Red Star Belgrade|69|51755|E2001A|FFFFFF|CZV|Rajko Mitić
Partizan|64|29775|000000|FFFFFF|PAR|Partizan Stadium
Vojvodina|58|14458|E2001A|FFFFFF|VOJ|Karađorđe
TSC|57|4500|0055A4|FFFFFF|TSC|TSC Arena
Čukarički|55|4070|FFD700|000000|CUK|Čukarički Stadium
Radnički Niš|53|18151|E2001A|FFFFFF|RNI|Čair
Novi Pazar|53|12000|E2001A|FFFFFF|NPZ|Novi Pazar City
OFK Beograd|52|19100|0055A4|FFFFFF|OFK|Omladinski
Železničar Pančevo|52|5000|0055A4|FFFFFF|ZEL|SC Mladost
Spartak Subotica|51|13000|0055A4|FFFFFF|SPS|Subotica City
IMT|51|2000|0055A4|FFFFFF|IMT|IMT Stadium
Radnički 1923|51|15100|E2001A|FFFFFF|R23|Čika Dača
Radnik Surdulica|50|3312|0055A4|FFFFFF|RAD|Surdulica
Napredak|50|10331|E2001A|FFFFFF|NAP|Mladost Kruševac
Mladost Lučani|50|8000|E2001A|FFFFFF|MLA|SRC Mladost
Javor|49|5000|0055A4|FFFFFF|JAV|Kraj Moravice` },
{ id: 'UKR1', nation: 'UKR', name: 'Ukrainian Premier League', tier: 1, rep: 61, tv: 1, foreign: 0.25, clubs: `
Shakhtar Donetsk|70|34915|F47920|000000|SHA|Arena Lviv
Dynamo Kyiv|69|70050|FFFFFF|0055A4|DYN|Lobanovskyi Dynamo
Polissya Zhytomyr|60|5928|FFD700|00843D|POL|Central Stadium Zhytomyr
Kryvbas|58|29734|E2001A|FFFFFF|KRY|Hirnyk
Oleksandriya|57|7000|FFD700|000000|OLE|Nika
LNZ Cherkasy|56|10321|E2001A|FFFFFF|LNZ|Central Stadium Cherkasy
Karpaty Lviv|56|28051|00843D|FFFFFF|KAR|Ukraina
Zorya Luhansk|56|5000|000000|FFFFFF|ZOR|Slavutych Arena
Kolos Kovalivka|55|5050|FFD700|00843D|KOL|Kolos Stadium
Rukh Lviv|55|5000|FFD700|000000|RUK|Arena Lviv
Veres Rivne|54|4800|00843D|FFFFFF|VER|Avangard
Metalist 1925|54|40003|FFD700|0055A4|MET|Metalist Stadium
Obolon Kyiv|53|5100|0055A4|FFFFFF|OBO|Obolon Arena
Epitsentr|52|5000|0055A4|FFFFFF|EPI|Epitsentr Arena
Kudrivka|51|3000|00843D|FFFFFF|KUD|Kudrivka Stadium
Poltava|51|24795|0055A4|FFFFFF|PLT|Butovsky Vorskla` },
{ id: 'RUS1', nation: 'RUS', name: 'Russian Premier League', tier: 1, rep: 66, tv: 6, foreign: 0.3, clubs: `
Zenit|73|67800|0055A4|FFFFFF|ZEN|Gazprom Arena
Krasnodar|68|34291|00843D|000000|KRA|Ozon Arena
Spartak Moscow|67|45360|E2001A|FFFFFF|SPA|Lukoil Arena
CSKA Moscow|66|30000|E2001A|0055A4|CSKA|VEB Arena
Lokomotiv Moscow|65|27084|00843D|E2001A|LOK|RZD Arena
Dynamo Moscow|65|25716|0055A4|FFFFFF|DYN|VTB Arena
Rostov|61|45000|FFD700|0055A4|ROS|Rostov Arena
Rubin Kazan|60|45379|8A1538|00843D|RUB|Ak Bars Arena
Akhmat Grozny|58|30597|00843D|FFFFFF|AKH|Akhmat-Arena
Krylia Sovetov|58|44918|0055A4|FFFFFF|KSS|Solidarnost Samara Arena
Baltika|56|35212|0055A4|FFFFFF|BAL|Rostec Arena
Orenburg|55|10046|0055A4|FFFFFF|ORE|Gazovik
Pari NN|55|44899|0055A4|FFFFFF|PNN|Nizhny Novgorod Stadium
Dynamo Makhachkala|55|26500|0055A4|FFFFFF|DMA|Anzhi Arena
Sochi|55|44287|0055A4|FFFFFF|SOC|Fisht
Akron Tolyatti|54|15000|E2001A|000000|AKR|Akron Stadium` },
{ id: 'ROU1', nation: 'ROU', name: 'SuperLiga', tier: 1, rep: 60, tv: 2, foreign: 0.35, clubs: `
FCSB|66|55634|E2001A|0055A4|FCSB|Arena Națională
CFR Cluj|63|23500|8A1538|FFFFFF|CFR|Dr. Constantin Rădulescu
Universitatea Craiova|62|30983|0055A4|FFFFFF|UCV|Ion Oblemenco
Rapid București|61|14047|8A1538|FFFFFF|RAP|Giulești
Dinamo București|58|15032|E2001A|FFFFFF|DIN|Arcul de Triumf
Universitatea Cluj|58|22198|000000|FFFFFF|UCJ|Cluj Arena
Farul Constanța|57|4554|0055A4|FFFFFF|FAR|Viitorul
Petrolul Ploiești|55|15073|FFD700|0055A4|PET|Ilie Oană
Oțelul Galați|55|13500|E2001A|FFFFFF|OTE|Oțelul
UTA Arad|55|12700|E2001A|FFFFFF|UTA|Francisc von Neuman
Botoșani|54|7782|E2001A|FFFFFF|BOT|Municipal Botoșani
Hermannstadt|54|12363|E2001A|000000|HER|Municipal Sibiu
Argeș Pitești|53|15000|8A1538|FFFFFF|ARG|Nicolae Dobrin
Csíkszereda|52|2000|E2001A|FFFFFF|CSI|Municipal Miercurea Ciuc
Unirea Slobozia|51|5000|0055A4|FFFFFF|UNI|1 Mai
Metaloglobus|51|1500|0055A4|FFFFFF|MGB|Metaloglobus` },
{ id: 'HUN1', nation: 'HUN', name: 'NB I', tier: 1, rep: 58, tv: 1.5, foreign: 0.35, legs: 3, clubs: `
Ferencváros|69|22000|00843D|FFFFFF|FTC|Groupama Aréna
Puskás Akadémia|60|3816|FFD700|0055A4|PUS|Pancho Aréna
Paks|57|6000|00843D|FFFFFF|PAK|Fehérvári úti Stadion
Debrecen|57|20340|E2001A|FFFFFF|DVSC|Nagyerdei
Győr|56|15600|00843D|FFFFFF|ETO|ETO Park
MTK|56|5322|0055A4|FFFFFF|MTK|Hidegkuti Nándor
Újpest|56|12670|6A2C91|FFFFFF|UTE|Szusza Ferenc
Zalaegerszeg|55|9500|0055A4|FFFFFF|ZTE|ZTE Aréna
Diósgyőr|55|15325|E2001A|FFFFFF|DVTK|DVTK Stadion
Nyíregyháza|53|8000|0055A4|FFFFFF|NYI|Városi Stadion
Kisvárda|52|2950|E2001A|FFFFFF|KIS|Várkerti Stadion
Kazincbarcika|51|5000|E2001A|FFFFFF|KBC|Kolorcity Aréna` },
{ id: 'IRL1', nation: 'IRL', name: 'League of Ireland', tier: 1, rep: 48, tv: 0.3, foreign: 0.2, legs: 4, clubs: `
Shamrock Rovers|56|8000|00843D|FFFFFF|SHR|Tallaght Stadium
Shelbourne|52|4000|E2001A|FFFFFF|SHE|Tolka Park
Derry City|52|3700|E2001A|FFFFFF|DER|Brandywell
St Patrick's Athletic|52|5340|E2001A|FFFFFF|STP|Richmond Park
Bohemians|51|4500|E2001A|000000|BOH|Dalymount Park
Drogheda United|47|3500|8A1538|0055A4|DRO|Weavers Park
Sligo Rovers|47|3873|E2001A|FFFFFF|SLI|The Showgrounds
Galway United|47|5000|8A1538|FFFFFF|GAL|Eamonn Deacy Park
Cork City|47|7485|00843D|E2001A|COR|Turners Cross
Waterford|46|5160|0055A4|FFFFFF|WAT|RSC` },
{ id: 'USA1', nation: 'USA', name: 'Major League Soccer', tier: 1, rep: 66, tv: 12, foreign: 0.5, legs: 1, clubs: `
Inter Miami|72|21550|F7B5CD|231F20|MIA|Chase Stadium
LAFC|70|22000|000000|C39E6D|LAFC|BMO Stadium
LA Galaxy|68|27000|00245D|FFD200|LAG|Dignity Health Sports Park
Columbus Crew|67|20371|FEDD00|000000|CLB|Lower.com Field
FC Cincinnati|67|26000|F05323|263B80|CIN|TQL Stadium
Seattle Sounders|67|37722|5D9741|005595|SEA|Lumen Field
Philadelphia Union|66|18500|071B2C|B19B69|PHI|Subaru Park
New York City FC|65|28743|6CACE4|041E42|NYC|Yankee Stadium
Atlanta United|65|42500|80000A|221F1F|ATL|Mercedes-Benz Stadium
Orlando City|65|25500|633492|FDE192|ORL|Inter&Co Stadium
New York Red Bulls|64|25000|ED1E36|23326A|RBNY|Sports Illustrated Stadium
Nashville SC|64|30000|ECE83A|1F1646|NSH|Geodis Park
CAN:Vancouver Whitecaps|64|22120|00245E|9DC2EA|VAN|BC Place
Charlotte FC|63|38000|1A85C8|000000|CLT|Bank of America Stadium
CAN:Toronto FC|63|30000|B81137|455560|TOR|BMO Field
Portland Timbers|63|25218|004812|D69A00|POR|Providence Park
San Diego FC|63|35000|000000|697A7C|SD|Snapdragon Stadium
Real Salt Lake|62|20213|B30838|013A81|RSL|America First Field
Minnesota United|62|19400|8CD2F4|231F20|MIN|Allianz Field
Colorado Rapids|61|18061|960A2C|9CC2EA|COL|Dick's Sporting Goods Park
Sporting Kansas City|61|18467|91B0D5|002F65|SKC|Children's Mercy Park
Houston Dynamo|61|22039|FF6B00|101820|HOU|Shell Energy Stadium
FC Dallas|61|19096|E81F3E|2A4076|DAL|Toyota Stadium
Austin FC|61|20738|00B140|000000|ATX|Q2 Stadium
CAN:CF Montréal|60|19619|000000|0033A1|MTL|Stade Saputo
St. Louis City|60|22500|DD004A|0A1E2C|STL|Energizer Park
Chicago Fire|60|24995|FF0000|141946|CHI|Soldier Field
New England Revolution|60|65878|0A2240|CE0E2D|NE|Gillette Stadium
San Jose Earthquakes|59|18000|0067B1|000000|SJ|PayPal Park
D.C. United|59|20000|000000|EF3E42|DC|Audi Field` },
{ id: 'MEX1', nation: 'MEX', name: 'Liga MX', tier: 1, rep: 68, tv: 10, foreign: 0.35, clubs: `
América|72|83264|FFD700|002D72|AME|Estadio Azteca
Monterrey|70|53500|0B2C78|FFFFFF|MTY|Estadio BBVA
Tigres UANL|70|41615|FDB913|0055A4|TIG|Universitario
Cruz Azul|69|33000|0055A4|FFFFFF|CAZ|Ciudad de los Deportes
Guadalajara|68|46232|E2001A|FFFFFF|GDL|Estadio Akron
Toluca|67|30000|E2001A|FFFFFF|TOL|Nemesio Díez
UNAM Pumas|65|58445|0B2C78|FFD700|PUM|Olímpico Universitario
Pachuca|65|27512|0B2C78|FFFFFF|PAC|Estadio Hidalgo
León|64|31297|00843D|FFFFFF|LEO|Estadio León
Santos Laguna|62|30000|00843D|FFFFFF|SAN|Estadio Corona
Atlas|61|50000|E2001A|000000|ATS|Estadio Jalisco
Tijuana|60|33333|E2001A|000000|TIJ|Estadio Caliente
Necaxa|59|20000|E2001A|FFFFFF|NEC|Estadio Victoria
Puebla|58|51726|0055A4|FFFFFF|PUE|Cuauhtémoc
Querétaro|57|34130|0055A4|000000|QRO|Corregidora
Atlético San Luis|57|25000|E2001A|0055A4|ASL|Alfonso Lastras
Mazatlán|56|25000|6A2C91|FFFFFF|MAZ|El Encanto
Juárez|56|19703|E2001A|00843D|JUA|Olímpico Benito Juárez` },
{ id: 'BRA1', nation: 'BRA', name: 'Brasileirão', tier: 1, rep: 74, tv: 22, foreign: 0.15, clubs: `
Flamengo|78|78838|E2001A|000000|FLA|Maracanã
Palmeiras|78|43713|006437|FFFFFF|PAL|Allianz Parque
Botafogo|74|46831|000000|FFFFFF|BOT|Nilton Santos
São Paulo|72|66795|FFFFFF|E2001A|SAO|MorumBIS
Corinthians|72|49205|FFFFFF|000000|COR|Neo Química Arena
Atlético Mineiro|72|46000|000000|FFFFFF|CAM|Arena MRV
Fluminense|71|78838|8A1538|00843D|FLU|Maracanã
Internacional|71|50128|E2001A|FFFFFF|INT|Beira-Rio
Cruzeiro|71|61846|0055A4|FFFFFF|CRU|Mineirão
Grêmio|70|55662|0D80BF|000000|GRE|Arena do Grêmio
Vasco da Gama|68|21880|000000|FFFFFF|VAS|São Januário
Bahia|68|47907|0055A4|E2001A|BAH|Arena Fonte Nova
Santos|67|16068|FFFFFF|000000|SAN|Vila Belmiro
Fortaleza|66|63903|E2001A|0055A4|FOR|Castelão
Red Bull Bragantino|66|17022|FFFFFF|E2001A|RBB|Nabi Abi Chedid
Vitória|62|35632|E2001A|000000|VIT|Barradão
Ceará|62|63903|000000|FFFFFF|CEA|Castelão
Sport Recife|61|26418|E2001A|000000|SPO|Ilha do Retiro
Mirassol|61|15000|FFD700|00843D|MIR|Maião
Juventude|60|19924|00843D|FFFFFF|JUV|Alfredo Jaconi` },
{ id: 'ARG1', nation: 'ARG', name: 'Liga Profesional', tier: 1, rep: 72, tv: 6, foreign: 0.15, legs: 1, clubs: `
River Plate|76|85018|FFFFFF|E2001A|RIV|Monumental
Boca Juniors|76|57200|0055A4|FFD700|BOC|La Bombonera
Racing Club|70|51389|87CEEB|FFFFFF|RAC|Presidente Perón
Independiente|67|52853|E2001A|FFFFFF|IND|Libertadores de América
Estudiantes|67|30018|E2001A|FFFFFF|EST|Jorge Luis Hirschi
Vélez Sarsfield|66|49540|FFFFFF|0055A4|VEL|José Amalfitani
Talleres|66|57000|0055A4|FFFFFF|TAL|Mario Alberto Kempes
San Lorenzo|65|47964|0055A4|E2001A|SLO|Pedro Bidegain
Rosario Central|65|41654|0055A4|FFD700|ROS|Gigante de Arroyito
Argentinos Juniors|64|24800|E2001A|FFFFFF|ARG|Diego Armando Maradona
Lanús|64|47027|8A1538|FFFFFF|LAN|Néstor Díaz Pérez
Newell's Old Boys|63|42000|E2001A|000000|NOB|Marcelo Bielsa
Huracán|62|48314|FFFFFF|E2001A|HUR|Tomás Adolfo Ducó
Belgrano|62|57000|87CEEB|FFFFFF|BEL|Gigante de Alberdi
Defensa y Justicia|61|20000|FFD700|00843D|DYJ|Norberto Tomaghello
Godoy Cruz|60|30000|0055A4|FFFFFF|GOD|Feliciano Gambarte
Platense|59|22530|8B4513|FFFFFF|PLA|Ciudad de Vicente López
Unión|59|27000|E2001A|FFFFFF|UNI|15 de Abril
Tigre|59|26282|0055A4|E2001A|TIG|José Dellagiovanna
Banfield|59|34901|00843D|FFFFFF|BAN|Florencio Sola
Gimnasia La Plata|59|33000|FFFFFF|0055A4|GIM|Juan Carmelo Zerillo
Instituto|58|26535|E2001A|FFFFFF|INS|Juan Domingo Perón
Atlético Tucumán|58|35200|87CEEB|FFFFFF|ATU|Monumental José Fierro
Independiente Rivadavia|57|24000|0055A4|FFFFFF|IRV|Bautista Gargantini
Central Córdoba|57|30000|000000|FFFFFF|CCO|Madre de Ciudades
Barracas Central|56|4400|E2001A|FFFFFF|BAR|Claudio Tapia
Sarmiento|56|22000|00843D|FFFFFF|SAR|Eva Perón
San Martín de San Juan|56|25000|00843D|000000|SMS|Hilario Sánchez
Aldosivi|56|35000|FFD700|00843D|ALD|José María Minella
Deportivo Riestra|55|3000|000000|FFFFFF|RIE|Guillermo Laza` },
{ id: 'COL1', nation: 'COL', name: 'Liga BetPlay', tier: 1, rep: 62, tv: 2, foreign: 0.1, clubs: `
Atlético Nacional|67|40043|00843D|FFFFFF|NAC|Atanasio Girardot
Millonarios|65|36343|0055A4|FFFFFF|MIL|El Campín
Junior|63|46692|E2001A|FFFFFF|JUN|Metropolitano Roberto Meléndez
América de Cali|63|38000|E2001A|FFFFFF|AME|Pascual Guerrero
Independiente Santa Fe|62|36343|E2001A|FFFFFF|SFE|El Campín
Deportivo Cali|61|44000|00843D|FFFFFF|CAL|Deportivo Cali
Independiente Medellín|61|40043|E2001A|0055A4|DIM|Atanasio Girardot
Deportes Tolima|60|28100|8A1538|FFD700|TOL|Manuel Murillo Toro
Once Caldas|59|28678|FFFFFF|000000|ONC|Palogrande
Atlético Bucaramanga|59|25000|FFD700|00843D|BUC|Alfonso López
Deportivo Pereira|57|30297|E2001A|FFD700|PER|Hernán Ramírez Villegas
Internacional de Bogotá|55|10000|0055A4|E2001A|IBO|Metropolitano de Techo
Envigado|55|14000|F47920|00843D|ENV|Polideportivo Sur
Águilas Doradas|55|12000|FFD700|000000|AGU|Alberto Grisales
Deportivo Pasto|55|20000|E2001A|FFD700|PAS|Departamental Libertad
Alianza|54|10000|FFD700|0055A4|ALI|Armando Maestre Pavajeau
Fortaleza CEIF|54|8000|F47920|0055A4|FOR|Metropolitano de Techo
Unión Magdalena|54|16000|E2001A|0055A4|UMA|Sierra Nevada
Llaneros|53|15000|E2001A|FFFFFF|LLA|Bello Horizonte
Boyacá Chicó|53|20000|FFD700|0055A4|BOY|La Independencia` },
{ id: 'CHI1', nation: 'CHI', name: 'Primera División de Chile', tier: 1, rep: 60, tv: 2, foreign: 0.15, clubs: `
Colo-Colo|65|47000|FFFFFF|000000|CCO|Monumental David Arellano
Universidad de Chile|64|48665|0055A4|E2001A|UCH|Estadio Nacional
Universidad Católica|63|20000|FFFFFF|0055A4|UCA|Claro Arena
Palestino|58|12000|00843D|E2001A|PAL|Municipal de La Cisterna
Coquimbo Unido|58|18750|FFD700|000000|COQ|Francisco Sánchez Rumoroso
Huachipato|57|10500|0055A4|000000|HUA|CAP
O'Higgins|57|14000|87CEEB|FFFFFF|OHI|El Teniente
Cobresal|56|12000|F47920|FFFFFF|COB|El Cobre
Audax Italiano|56|12000|00843D|FFFFFF|AUD|Bicentenario de La Florida
Everton de Viña|56|20000|0055A4|FFD700|EVE|Sausalito
Unión La Calera|55|9200|E2001A|FFFFFF|ULC|Nicolás Chahuán
Ñublense|55|12000|E2001A|FFFFFF|NUB|Nelson Oyarzún
Unión Española|55|8000|E2001A|FFD700|UES|Santa Laura
Deportes Iquique|54|13171|87CEEB|FFFFFF|IQU|Tierra de Campeones
La Serena|54|18000|E2001A|FFFFFF|LSE|La Portada
Deportes Limache|53|7000|E2001A|FFFFFF|LIM|Lucio Fariña` },
{ id: 'URU1', nation: 'URU', name: 'Primera División de Uruguay', tier: 1, rep: 58, tv: 1, foreign: 0.1, clubs: `
Peñarol|65|40005|FFD700|000000|PEN|Campeón del Siglo
Nacional|65|34000|FFFFFF|0055A4|NAC|Gran Parque Central
Defensor Sporting|58|20000|6A2C91|FFFFFF|DEF|Luis Franzini
Liverpool Montevideo|58|10000|0055A4|000000|LIV|Belvedere
Danubio|56|18000|FFFFFF|000000|DAN|Jardines del Hipódromo
Racing Montevideo|55|8500|00843D|FFFFFF|RAC|Osvaldo Roberto
Boston River|55|5000|00843D|E2001A|BOS|Parque Viera
Montevideo Wanderers|55|7420|000000|FFFFFF|WAN|Parque Viera
Cerro Largo|54|8000|0055A4|E2001A|CLA|Antonio Ubilla
River Plate Montevideo|54|5600|E2001A|FFFFFF|RPM|Saroldi
Montevideo City Torque|54|5000|87CEEB|FFFFFF|MCT|Centenario
Plaza Colonia|53|6000|00843D|FFFFFF|PLA|Alberto Suppici
Progreso|53|4000|FFD700|E2001A|PRO|Abraham Paladino
Juventud|53|6000|FFFFFF|0055A4|JUV|Parque Artigas
Cerro|53|12000|87CEEB|E2001A|CER|Luis Tróccoli
Miramar Misiones|52|4000|000000|FFFFFF|MIR|Luis Méndez Piana` },
{ id: 'ECU1', nation: 'ECU', name: 'LigaPro', tier: 1, rep: 59, tv: 1.5, foreign: 0.15, clubs: `
Independiente del Valle|64|12000|000000|0055A4|IDV|Banco Guayaquil
LDU Quito|63|41575|FFFFFF|E2001A|LDU|Rodrigo Paz Delgado
Barcelona SC|62|57267|FFD700|E2001A|BSC|Monumental Banco Pichincha
Emelec|60|40020|0055A4|FFFFFF|EME|George Capwell
Aucas|57|18799|FFD700|E2001A|AUC|Gonzalo Pozo Ripalda
Universidad Católica (ECU)|56|35258|0055A4|FFFFFF|UCE|Olímpico Atahualpa
Orense|56|16000|00843D|FFFFFF|ORE|9 de Mayo
Deportivo Cuenca|55|16540|E2001A|FFFFFF|CUE|Alejandro Serrano Aguilar
Macará|54|16467|87CEEB|FFFFFF|MAC|Bellavista
Delfín|54|21000|FFD700|0055A4|DEL|Jocay
Técnico Universitario|53|16467|E2001A|FFFFFF|TEC|Bellavista
Mushuc Runa|53|8000|E2001A|FFFFFF|MUS|Echaleche
El Nacional|53|35258|E2001A|0055A4|ELN|Olímpico Atahualpa
Libertad (ECU)|52|14000|FFD700|0055A4|LIB|Reina del Cisne
Manta|51|20000|0055A4|FFFFFF|MAN|Jocay
Vinotinto|51|7000|8A1538|FFFFFF|VIN|Chillogallo` },
{ id: 'PAR1', nation: 'PAR', name: 'División de Honor', tier: 1, rep: 57, tv: 1, foreign: 0.15, clubs: `
Olimpia|62|22000|FFFFFF|000000|OLI|Manuel Ferreira
Cerro Porteño|62|45000|0055A4|E2001A|CCP|La Nueva Olla
Libertad|61|10000|000000|FFFFFF|LIB|Dr. Nicolás Leoz
Guaraní|57|8000|FFD700|000000|GUA|Rogelio Livieres
Nacional (PAR)|55|4500|0055A4|FFFFFF|NAC|Arsenio Erico
Sportivo Luqueño|54|25000|FFD700|0055A4|LUQ|Feliciano Cáceres
Sportivo Trinidense|53|3000|E2001A|FFFFFF|TRI|Martín Torres
2 de Mayo|52|25000|E2001A|FFFFFF|2DM|Río Parapití
Sportivo Ameliano|52|5000|0055A4|FFFFFF|AME|José Tomás Silva
Tacuary|51|3000|000000|FFFFFF|TAC|Roberto Bettega
Recoleta|51|3000|00843D|FFFFFF|REC|Ricardo Gregor
General Caballero JLM|51|4000|E2001A|00843D|GCA|Ka'arendy` },
{ id: 'JPN1', nation: 'JPN', name: 'J1 League', tier: 1, rep: 65, tv: 5, foreign: 0.15, clubs: `
Vissel Kobe|66|30132|8A1538|FFFFFF|KOB|Noevir Stadium Kobe
Urawa Reds|66|63700|E2001A|000000|URA|Saitama Stadium 2002
Sanfrecce Hiroshima|65|28520|6A2C91|FFFFFF|HIR|Edion Peace Wing
Kashima Antlers|65|37638|B5121B|000000|KAS|Mercari Stadium
Kawasaki Frontale|64|26827|87CEEB|000000|KAW|Uvance Todoroki
Yokohama F. Marinos|64|72327|0055A4|FFFFFF|YFM|Nissan Stadium
Machida Zelvia|63|15489|0055A4|FFFFFF|MAC|Machida GION
Gamba Osaka|63|39694|0055A4|000000|GAM|Panasonic Stadium Suita
FC Tokyo|62|49970|0055A4|E2001A|TOK|Ajinomoto Stadium
Cerezo Osaka|62|24481|F4A6C0|0055A4|CER|Yodoko Sakura
Kashiwa Reysol|61|15349|FFD700|000000|KSW|Sankyo Frontier Kashiwa
Nagoya Grampus|61|42000|E2001A|FFD700|NAG|Toyota Stadium
Avispa Fukuoka|59|21562|0055A4|FFFFFF|FUK|Best Denki Stadium
Tokyo Verdy|58|49970|00843D|FFFFFF|VER|Ajinomoto Stadium
Shonan Bellmare|58|15200|00843D|0055A4|SHO|Lemon Gas Stadium
Albirex Niigata|58|42300|F47920|0055A4|NII|Denka Big Swan
Kyoto Sanga|58|21600|6A2C91|FFFFFF|KYO|Sanga Stadium by Kyocera
Shimizu S-Pulse|58|19594|F47920|FFFFFF|SHI|IAI Stadium Nihondaira
Fagiano Okayama|56|15479|8A1538|FFFFFF|OKA|JFE Harenokuni
Yokohama FC|56|15440|87CEEB|FFFFFF|YFC|NHK Spring Mitsuzawa` },
{ id: 'KOR1', nation: 'KOR', name: 'K League 1', tier: 1, rep: 61, tv: 2, foreign: 0.15, legs: 3, clubs: `
Ulsan HD|63|37897|0055A4|FFD700|ULS|Munsu
Jeonbuk Hyundai|63|42477|00843D|FFFFFF|JEO|Jeonju World Cup
FC Seoul|61|66704|E2001A|000000|SEO|Seoul World Cup
Pohang Steelers|60|17443|E2001A|000000|POH|Steelyard
Gangwon FC|57|15253|F47920|FFFFFF|GAN|Gangneung
Gimcheon Sangmu|57|10000|E2001A|FFFFFF|GIM|Gimcheon
Daejeon Hana Citizen|57|40535|8A1538|00843D|DAE|Daejeon World Cup
Suwon FC|56|11808|0055A4|E2001A|SUW|Suwon Sports Complex
Gwangju FC|56|10007|FFD700|E2001A|GWA|Gwangju Football
Jeju SK|56|29791|F47920|FFFFFF|JEJ|Jeju World Cup
Daegu FC|56|12419|87CEEB|FFFFFF|DAG|DGB Daegu Bank Park
FC Anyang|54|17143|6A2C91|FFFFFF|ANY|Anyang Sports Complex` },
{ id: 'CHN1', nation: 'CHN', name: 'Chinese Super League', tier: 1, rep: 58, tv: 3, foreign: 0.15, clubs: `
Shanghai Port|60|33060|E2001A|FFFFFF|SHP|Pudong Football Stadium
Shanghai Shenhua|59|33765|0055A4|FFFFFF|SHS|Shanghai Stadium
Chengdu Rongcheng|58|40000|E2001A|FFFFFF|CDR|Phoenix Hill
Beijing Guoan|58|68000|00843D|FFFFFF|BJG|Workers' Stadium
Shandong Taishan|58|56000|F47920|FFFFFF|SDT|Jinan Olympic
Tianjin Jinmen Tiger|55|30000|0055A4|FFFFFF|TJT|TEDA
Zhejiang FC|55|50000|00843D|FFFFFF|ZJG|Huanglong
Wuhan Three Towns|54|30000|87CEEB|FFFFFF|WTT|Wuhan Five Rings
Henan FC|54|29000|E2001A|FFFFFF|HEN|Hanghai
Qingdao West Coast|52|20000|0055A4|FFFFFF|QWC|Youth Football Stadium
Changchun Yatai|52|25000|F47920|FFFFFF|CYT|Changchun Stadium
Shenzhen Peng City|52|40000|0055A4|FFFFFF|SZP|Shenzhen Youth
Meizhou Hakka|51|20000|E2001A|FFFFFF|MZH|Meixian Tsang Hin-chi
Qingdao Hainiu|51|50000|E2001A|FFFFFF|QHN|Qingdao Youth
Dalian Yingbo|51|60000|0055A4|FFFFFF|DLY|Suoyuwan
Yunnan Yukun|51|30000|00843D|FFFFFF|YNY|Yuxi Plateau` },
{ id: 'KSA1', nation: 'KSA', name: 'Saudi Pro League', tier: 1, rep: 70, tv: 15, foreign: 0.45, clubs: `
Al Hilal|76|68752|0055A4|FFFFFF|HIL|Kingdom Arena
Al Nassr|74|25000|FFD700|0055A4|NAS|Al-Awwal Park
Al Ittihad|73|62345|FFD700|000000|ITT|King Abdullah Sports City
Al Ahli|72|62345|00843D|FFFFFF|AHL|King Abdullah Sports City
Al Qadsiah|67|26000|E2001A|FFD700|QAD|Prince Saud bin Jalawi
Al Shabab|62|22500|FFFFFF|000000|SHB|Al Shabab Club Stadium
Al Ettifaq|62|35000|00843D|E2001A|ETT|EGO Stadium
Al Taawoun|60|25000|FFD700|0055A4|TAA|King Abdullah Sport City Buraidah
Al Fateh|57|20000|0055A4|FFFFFF|FAT|Prince Abdullah bin Jalawi
NEOM|56|10000|000000|FFFFFF|NEO|NEOM Stadium
Al Khaleej|56|15000|FFD700|00843D|KHA|Prince Mohamed bin Fahd
Al Fayha|56|7000|F47920|0055A4|FAY|Al Majma'ah Sports City
Al Riyadh|55|15000|E2001A|000000|RIY|Prince Faisal bin Fahd
Damac|55|20000|E2001A|FFD700|DAM|Prince Sultan bin Abdulaziz
Al Kholood|54|10000|E2001A|FFFFFF|KHO|Al Hazem Club Stadium
Al Okhdood|54|10000|0055A4|FFFFFF|OKH|Prince Hathloul
Al Hazem|53|8000|FFD700|E2001A|HAZ|Al Hazem Club Stadium
Al Najma|53|8000|FFD700|0055A4|NAJ|Al Najma Club Stadium` },
{ id: 'UAE1', nation: 'UAE', name: 'UAE Pro League', tier: 1, rep: 58, tv: 4, foreign: 0.4, clubs: `
Al Ain|63|25053|6A2C91|FFFFFF|AIN|Hazza bin Zayed
Shabab Al Ahli|62|18000|E2001A|000000|SAA|Rashid Stadium
Sharjah|59|18000|E2001A|FFFFFF|SHJ|Sharjah Stadium
Al Wahda|58|12000|8A1538|FFFFFF|WAH|Al Nahyan
Al Jazira|58|42056|E2001A|000000|JAZ|Mohammed bin Zayed
Al Wasl|58|18000|FFD700|000000|WAS|Zabeel
Al Nasr Dubai|56|12000|0055A4|FFFFFF|NSR|Al-Maktoum
Bani Yas|53|10000|E2001A|FFFFFF|BNY|Bani Yas Stadium
Ajman|52|10000|0055A4|FFFFFF|AJM|Ajman Stadium
Kalba|52|8000|F47920|FFFFFF|KAL|Ittihad Kalba Stadium
Khor Fakkan|52|10000|F47920|0055A4|KHF|Saqr bin Mohammad
Al Dhafra|51|5000|E2001A|FFFFFF|DHA|Al Dhafra Stadium
Dibba|50|5000|0055A4|FFFFFF|DIB|Dibba Stadium
Al Bataeh|50|5000|0055A4|FFFFFF|BAT|Al Bataeh Stadium` },
{ id: 'QAT1', nation: 'QAT', name: 'Qatar Stars League', tier: 1, rep: 57, tv: 4, foreign: 0.4, clubs: `
Al Sadd|62|12946|FFFFFF|000000|SAD|Jassim bin Hamad
Al Duhail|61|15000|E2001A|FFFFFF|DUH|Abdullah bin Khalifa
Al Rayyan|58|21282|E2001A|000000|RAY|Ahmad bin Ali
Al Gharafa|58|21175|FFD700|0055A4|GHA|Thani bin Jassim
Al Arabi|56|13000|E2001A|FFFFFF|ARA|Grand Hamad
Al Wakrah|55|20000|0055A4|FFFFFF|WAK|Al Janoub
Qatar SC|54|12000|8A1538|FFFFFF|QSC|Suheim bin Hamad
Al Shamal|53|5000|0055A4|FFFFFF|SHA|Al Shamal Stadium
Al Ahli Doha|53|10000|E2001A|FFFFFF|AHD|Hamad bin Khalifa
Umm Salal|52|10000|8A1538|FFFFFF|UMS|Thani bin Jassim
Al Shahania|51|5000|F47920|FFFFFF|SHN|Grand Hamad
Al Sailiya|51|5000|0055A4|FFFFFF|SAI|Hamad bin Khalifa` },
{ id: 'AUS1', nation: 'AUS', name: 'A-League Men', tier: 1, rep: 55, tv: 1.5, foreign: 0.25, legs: 2, clubs: `
Melbourne City|60|30050|6CABDD|FFFFFF|MCY|AAMI Park
Melbourne Victory|59|30050|0B2C78|FFFFFF|MVC|AAMI Park
Sydney FC|59|42500|87CEEB|0B2C78|SYD|Allianz Stadium
NZL:Auckland FC|58|25000|0055A4|000000|AUK|Go Media Stadium
Western Sydney Wanderers|58|30000|E2001A|000000|WSW|CommBank Stadium
Central Coast Mariners|56|20059|FFD700|0055A4|CCM|polytec Stadium
Adelaide United|56|16500|E2001A|FFD700|ADL|Coopers Stadium
Brisbane Roar|55|52500|F47920|FFFFFF|BRI|Suncorp Stadium
Macarthur FC|55|17500|000000|FFD700|MAC|Campbelltown Stadium
Western United|55|15000|00843D|000000|WUN|Ironbark Fields
NZL:Wellington Phoenix|55|34500|FFD700|000000|WEL|Sky Stadium
Perth Glory|54|20500|6A2C91|F47920|PER|HBF Park
Newcastle Jets|54|33000|0055A4|E2001A|NEW|McDonald Jones Stadium` },
{ id: 'EGY1', nation: 'EGY', name: 'Egyptian Premier League', tier: 1, rep: 60, tv: 2, foreign: 0.15, clubs: `
Al Ahly|68|75000|E2001A|FFFFFF|AHL|Cairo International
Pyramids|65|30000|0055A4|FFFFFF|PYR|30 June Stadium
Zamalek|64|75000|FFFFFF|E2001A|ZAM|Cairo International
Al Masry|57|20000|00843D|FFFFFF|MAS|Al Masry Club Stadium
Ismaily|56|18525|FFD700|0055A4|ISM|Ismailia Stadium
Ceramica Cleopatra|56|10000|F47920|000000|CER|Air Defense Stadium
ENPPI|55|10000|E2001A|FFFFFF|ENP|Petro Sport
Smouha|55|20000|0055A4|FFFFFF|SMO|Alexandria Stadium
Modern Sport|54|10000|0055A4|FFFFFF|MOD|Petro Sport
Zed FC|54|10000|000000|FFFFFF|ZED|Air Defense Stadium
Ghazl El Mahalla|53|29000|FFFFFF|0055A4|GHA|Ghazl El Mahalla Stadium
El Gouna|53|12000|E2001A|FFFFFF|GOU|Khaled Bichara
National Bank|53|10000|0055A4|FFFFFF|NBE|Al Salam
Talaea El Gaish|53|20000|E2001A|FFFFFF|TAL|Gehaz El Reyada
Haras El Hodoud|52|10000|00843D|FFFFFF|HAR|Haras El Hodoud
Pharco|52|10000|0055A4|FFFFFF|PHA|Alexandria Stadium
Petrojet|52|16000|FFD700|E2001A|PET|Suez Stadium
Wadi Degla|52|10000|E2001A|FFFFFF|WAD|Petro Sport` },
{ id: 'MAR1', nation: 'MAR', name: 'Botola Pro', tier: 1, rep: 59, tv: 1.5, foreign: 0.15, clubs: `
Wydad Casablanca|64|45000|E2001A|FFFFFF|WAC|Mohammed V
Raja Casablanca|63|45000|00843D|FFFFFF|RCA|Mohammed V
AS FAR|62|52000|E2001A|00843D|FAR|Prince Moulay Abdellah
RS Berkane|62|15000|F47920|000000|RSB|Berkane Municipal
FUS Rabat|58|10000|E2001A|FFFFFF|FUS|Moulay El Hassan
Maghreb Fès|56|45000|FFD700|0055A4|MAS|Fès Stadium
Hassania Agadir|55|45480|E2001A|FFD700|HUSA|Adrar
Olympic Safi|55|15000|0055A4|FFFFFF|OCS|El Massira
Ittihad Tanger|55|65000|0055A4|FFFFFF|IRT|Ibn Batouta
Difaâ El Jadidi|54|15000|00843D|FFFFFF|DHJ|El Abdi
Union Touarga|54|5000|0055A4|FFFFFF|UTS|Touarga
Kawkab Marrakech|54|45240|E2001A|FFFFFF|KAC|Marrakech Stadium
CODM Meknès|53|20000|E2001A|00843D|COD|Honneur Meknès
Moghreb Tétouan|53|15000|E2001A|000000|MAT|Saniat Rmel
Renaissance Zemamra|52|5000|0055A4|FFFFFF|RCZ|Ahmed Choukri
Olympique Dcheira|51|5000|E2001A|FFFFFF|OD|Dcheira` },
{ id: 'RSA1', nation: 'RSA', name: 'Premiership (SA)', tier: 1, rep: 57, tv: 2, foreign: 0.2, clubs: `
Mamelodi Sundowns|66|28900|FFD700|0055A4|SUN|Loftus Versfeld
Orlando Pirates|62|37313|000000|FFFFFF|PIR|Orlando Stadium
Kaizer Chiefs|60|94736|FFD700|000000|KC|FNB Stadium
Stellenbosch|56|10000|8A1538|FFFFFF|STE|Danie Craven
Sekhukhune United|55|15000|0055A4|FFD700|SEK|Peter Mokaba
Siwelele|54|15000|0055A4|FFFFFF|SIW|Lucas Moripe
TS Galaxy|54|15000|FFFFFF|E2001A|TSG|Mbombela
AmaZulu|54|54000|00843D|FFFFFF|AMZ|Moses Mabhida
Golden Arrows|53|12000|00843D|FFD700|ARR|King Zwelithini
Polokwane City|53|45000|FFD700|00843D|POL|Peter Mokaba
Chippa United|52|10000|0055A4|FFFFFF|CHI|Buffalo City
Richards Bay|52|12000|FFD700|0055A4|RBY|King Zwelithini
Marumo Gallants|52|10000|E2001A|FFD700|MAR|Dr Molemela
Durban City|52|10000|0055A4|FFFFFF|DUR|Chatsworth
Magesi|51|10000|00843D|FFD700|MAG|Old Peter Mokaba
Orbit College|50|5000|0055A4|FFFFFF|ORB|Olympia Park` },
{ id: 'TUN1', nation: 'TUN', name: 'Ligue Professionnelle 1', tier: 1, rep: 56, tv: 0.8, foreign: 0.1, clubs: `
Espérance de Tunis|64|60000|E2001A|FFD700|EST|Hammadi Agrebi
Étoile du Sahel|59|28000|E2001A|FFFFFF|ESS|Olympique de Sousse
Club Africain|58|60000|E2001A|FFFFFF|CA|Hammadi Agrebi
CS Sfaxien|57|22000|000000|FFFFFF|CSS|Taïeb Mhiri
US Monastir|56|20000|0055A4|FFFFFF|USM|Mustapha Ben Jannet
Stade Tunisien|54|18000|E2001A|00843D|ST|Hédi Enneifer
US Ben Guerdane|53|10000|00843D|FFFFFF|USBG|7 Mars
CA Bizertin|53|20000|000000|FFD700|CAB|15 Octobre
AS Marsa|52|6500|FFD700|E2001A|ASM|Abdelaziz Chtioui
JS Kairouan|52|15000|0055A4|FFFFFF|JSK|Ali Zouaoui
Olympique Béja|52|15000|E2001A|FFFFFF|OB|Boujemaa Kmiti
EGS Gafsa|51|7000|E2001A|FFFFFF|EGSG|Gafsa Stadium
ES Zarzis|51|7000|FFD700|E2001A|ESZ|Abdelkarim Kooli
AS Soliman|51|5000|E2001A|FFFFFF|ASS|Soliman Stadium
JS Omrane|50|5000|0055A4|FFFFFF|JSO|Chedly Zouiten
ES Métlaoui|50|5000|E2001A|FFFFFF|ESM|Métlaoui Stadium` },
{ id: 'ALG1', nation: 'ALG', name: 'Ligue 1 Mobilis', tier: 1, rep: 56, tv: 1, foreign: 0.1, clubs: `
MC Alger|60|40000|E2001A|00843D|MCA|Ali La Pointe
CR Belouizdad|59|20000|E2001A|FFFFFF|CRB|20 Août 1955
JS Kabylie|58|25000|FFD700|00843D|JSK|Hocine Aït Ahmed
USM Alger|58|40000|E2001A|000000|USMA|Omar Hamadi
ES Sétif|57|25000|000000|FFFFFF|ESS|8 Mai 1945
CS Constantine|56|40000|00843D|000000|CSC|Chahid Hamlaoui
MC Oran|55|40000|E2001A|FFFFFF|MCO|Miloud Hadefi
Paradou AC|55|10000|FFD700|0055A4|PAC|Omar Benrabah
ASO Chlef|54|20000|E2001A|FFFFFF|ASO|Mohamed Boumezrag
JS Saoura|54|20000|FFD700|00843D|JSS|20 Août 1955 Béchar
USM Khenchela|52|10000|00843D|FFFFFF|USMK|Amar Hamam
Olympique Akbou|52|10000|0055A4|FFFFFF|OA|Akbou Stadium
ES Mostaganem|52|20000|00843D|E2001A|ESMO|Mohamed Bensaïd
MB Rouissat|51|10000|0055A4|FFFFFF|MBR|Rouissat
ES Ben Aknoun|51|10000|0055A4|FFFFFF|ESBA|Ben Aknoun
MC El Bayadh|51|10000|E2001A|FFFFFF|MCEB|Zakaria Medjdoub` },
];

/** Clubs with very wealthy owners: bigger budgets and squads above their reputation. */
export const WEALTHY = new Set([
  'Man City', 'Newcastle', 'Chelsea', 'Paris Saint-Germain', 'Al Hilal', 'Al Nassr', 'Al Ittihad', 'Al Ahli', 'Al Qadsiah', 'NEOM',
  'Inter Miami', 'Como', 'Wrexham', 'Pyramids', 'Al Sadd', 'Al Duhail', 'Shabab Al Ahli', 'Al Ain', 'Mamelodi Sundowns', 'Botafogo',
]);
