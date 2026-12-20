// Known players (from public knowledge, roughly the 2025/26 season). Line format:
// Name|Pos[/Alt...]|BirthYear|Overall|Potential|Nation[|hints e.g. pac93 fin90]
// "#Club" starts a club block (must match club names in leagues.ts).
export const REAL_PLAYERS = `
#Arsenal
David Raya|GK|1995|87|87|ESP
Kepa Arrizabalaga|GK|1994|78|78|ESP
William Saliba|DC|2001|88|90|FRA|pac84
Gabriel Magalhães|DC|1997|87|87|BRA|hea88 str88
Jurriën Timber|DR/DC|2001|83|86|NED
Ben White|DR/DC|1997|82|82|ENG
Riccardo Calafiori|DL/DC|2002|81|85|ITA
Myles Lewis-Skelly|DL/DM|2006|76|86|ENG
Cristhian Mosquera|DC|2004|76|84|ESP
Piero Hincapié|DC/DL|2002|81|85|ECU
Declan Rice|MC/DM|1999|87|88|ENG|sta90
Martín Zubimendi|DM|1999|85|87|ESP
Martin Ødegaard|AMC/MC|1998|87|87|NOR|vis91 pas90
Mikel Merino|MC/ST|1996|82|82|ESP
Christian Nørgaard|DM|1994|78|78|DEN
Eberechi Eze|AMC/AML|1998|84|85|ENG|dri87
Bukayo Saka|AMR|2001|88|91|ENG|dri88 cro85
Noni Madueke|AMR|2002|80|84|ENG
Gabriel Martinelli|AML|2001|82|83|BRA|pac89
Leandro Trossard|AML/ST|1994|81|81|BEL
Viktor Gyökeres|ST|1998|86|87|SWE|fin88 str88 pac85
Kai Havertz|ST/AMC|1999|83|84|GER
Gabriel Jesus|ST|1997|79|79|BRA
Ethan Nwaneri|AMC/AMR|2007|75|89|ENG
#Man City
Gianluigi Donnarumma|GK|1999|88|89|ITA
James Trafford|GK|2002|77|83|ENG
Rúben Dias|DC|1997|87|87|POR
Joško Gvardiol|DC/DL|2002|86|88|CRO
John Stones|DC|1994|82|82|ENG
Nathan Aké|DC/DL|1995|81|81|NED
Abdukodir Khusanov|DC|2004|76|85|UZB
Rico Lewis|DR/MC|2004|79|85|ENG
Matheus Nunes|DR/MC|1998|80|80|POR
Rayan Aït-Nouri|DL|2001|82|84|ALG
Rodri|DM|1996|89|89|ESP|pas90 dec92
Tijjani Reijnders|MC/AMC|1998|85|86|NED
Bernardo Silva|AMR/MC|1994|85|85|POR|wor92
Mateo Kovačić|MC|1994|81|81|CRO
Nico González|DM|2002|79|83|ESP
Phil Foden|AMC/AMR|2000|86|88|ENG|dri88
Rayan Cherki|AMC/AMR|2003|82|88|FRA|dri89 fla90
Jérémy Doku|AML|2002|82|86|BEL|pac93 dri90
Omar Marmoush|ST/AML|1999|83|84|EGY
Savinho|AMR|2004|80|87|BRA
Erling Haaland|ST|2000|91|92|NOR|fin95 str92 pac89
Oscar Bobb|AMR|2003|76|84|NOR
#Liverpool
Alisson|GK|1992|88|88|BRA
Giorgi Mamardashvili|GK|2000|82|87|GEO
Virgil van Dijk|DC|1991|88|88|NED|hea90 ldr95
Ibrahima Konaté|DC|1999|84|85|FRA|pac85
Joe Gomez|DC/DR|1997|78|78|ENG
Milos Kerkez|DL|2003|80|85|HUN
Andrew Robertson|DL|1994|81|81|SCO
Jeremie Frimpong|DR/WBR|2000|82|84|NED|pac93
Conor Bradley|DR|2003|77|83|NIR
Ryan Gravenberch|DM/MC|2002|85|88|NED
Alexis Mac Allister|MC|1998|86|86|ARG
Dominik Szoboszlai|MC/AMC|2000|84|85|HUN
Curtis Jones|MC|2001|80|82|ENG
Wataru Endo|DM|1993|76|76|JPN
Florian Wirtz|AMC|2003|87|91|GER|vis90 dri88
Mohamed Salah|AMR|1992|89|89|EGY|fin90
Cody Gakpo|AML|1999|83|84|NED
Federico Chiesa|AMR|1997|77|77|ITA
Alexander Isak|ST|1999|87|88|SWE|fin89
Hugo Ekitiké|ST|2002|83|88|FRA
Rio Ngumoha|AML|2008|65|86|ENG
#Chelsea
Robert Sánchez|GK|1997|80|81|ESP
Filip Jörgensen|GK|2002|74|80|DEN
Wesley Fofana|DC|2000|81|83|FRA
Levi Colwill|DC|2003|82|86|ENG
Tosin Adarabioyo|DC|1997|78|78|ENG
Trevoh Chalobah|DC|1999|79|80|ENG
Jorrel Hato|DL/DC|2006|76|87|NED
Marc Cucurella|DL|1998|82|82|ESP
Reece James|DR|1999|83|84|ENG
Malo Gusto|DR|2003|79|83|FRA
Moisés Caicedo|DM|2001|86|87|ECU|tck88 sta90
Enzo Fernández|MC|2001|85|86|ARG
Roméo Lavia|DM|2004|77|84|BEL
Andrey Santos|MC|2004|76|84|BRA
Cole Palmer|AMC/AMR|2002|87|90|ENG|fin87 vis88 cmp90
Pedro Neto|AMR/AML|2000|81|82|POR
Jamie Gittens|AML|2004|78|86|ENG
Alejandro Garnacho|AML|2004|79|85|ARG
Estêvão|AMR|2007|76|90|BRA|dri85
João Pedro|ST/AMC|2001|82|85|BRA
Liam Delap|ST|2003|77|84|ENG
#Man Utd
Senne Lammens|GK|2002|76|83|BEL
Altay Bayındır|GK|1998|74|76|TUR
Lisandro Martínez|DC|1998|83|83|ARG
Matthijs de Ligt|DC|1999|82|83|NED
Harry Maguire|DC|1993|78|78|ENG
Leny Yoro|DC|2005|77|87|FRA
Luke Shaw|DL/DC|1995|78|78|ENG
Diogo Dalot|DR/DL|1999|79|79|POR
Noussair Mazraoui|DR|1997|78|78|MAR
Patrick Dorgu|WBL|2004|76|83|DEN
Bruno Fernandes|AMC/MC|1994|86|86|POR|pas88 vis88 sta88
Casemiro|DM|1992|79|79|BRA
Manuel Ugarte|DM|2001|78|81|URU
Kobbie Mainoo|MC|2005|78|86|ENG
Mason Mount|AMC|1999|77|77|ENG
Bryan Mbeumo|AMR|1999|83|84|CMR
Matheus Cunha|AMC/ST|1999|83|84|BRA
Amad Diallo|AMR|2002|79|84|CIV
Benjamin Šeško|ST|2003|81|88|SVN|str86 hea85
Joshua Zirkzee|ST|2001|75|79|NED
#Tottenham
Guglielmo Vicario|GK|1996|82|82|ITA
Antonín Kinský|GK|2003|72|81|CZE
Cristian Romero|DC|1998|84|84|ARG|agg88
Micky van de Ven|DC|2001|83|86|NED|pac93
Kevin Danso|DC|1998|77|77|AUT
Radu Drăgușin|DC|2002|75|80|ROU
Pedro Porro|DR|1999|82|82|ESP
Destiny Udogie|DL|2002|80|84|ITA
Djed Spence|DR/DL|2000|77|78|ENG
João Palhinha|DM|1995|81|81|POR|tck89
Yves Bissouma|DM|1996|78|78|MLI
Rodrigo Bentancur|MC|1997|79|79|URU
Pape Matar Sarr|MC|2002|79|83|SEN
Lucas Bergvall|MC|2006|75|86|SWE
Archie Gray|MC/DR|2006|74|85|ENG
James Maddison|AMC|1996|82|82|ENG
Xavi Simons|AMC/AML|2003|83|88|NED
Mohammed Kudus|AMR|2000|82|84|GHA|dri87
Dejan Kulusevski|AMR|2000|81|82|SWE
Brennan Johnson|AMR|2001|79|81|WAL
Wilson Odobert|AML|2004|74|82|FRA
Mathys Tel|ST/AML|2005|75|85|FRA
Dominic Solanke|ST|1997|80|80|ENG
Richarlison|ST|1997|77|77|BRA
Randal Kolo Muani|ST|1998|79|80|FRA
#Newcastle
Nick Pope|GK|1992|81|81|ENG
Aaron Ramsdale|GK|1998|78|79|ENG
Sven Botman|DC|2000|80|82|NED
Fabian Schär|DC|1991|79|79|SUI
Dan Burn|DC/DL|1992|78|78|ENG
Malick Thiaw|DC|2001|79|82|GER
Kieran Trippier|DR|1990|77|77|ENG
Tino Livramento|DR/DL|2002|80|84|ENG
Lewis Hall|DL|2004|79|84|ENG
Bruno Guimarães|MC|1997|87|87|BRA|pas87
Sandro Tonali|DM/MC|2000|84|85|ITA
Joelinton|MC|1996|81|81|BRA|str88
Jacob Ramsey|MC|2001|77|80|ENG
Joe Willock|MC|1999|76|76|ENG
Anthony Elanga|AMR|2002|79|82|SWE|pac92
Harvey Barnes|AML|1997|78|78|ENG
Anthony Gordon|AML|2001|83|85|ENG|pac90
Jacob Murphy|AMR|1995|77|77|ENG
Nick Woltemade|ST|2002|80|85|GER
Yoane Wissa|ST|1996|80|80|COD
William Osula|ST|2003|71|78|DEN
#Aston Villa
Emiliano Martínez|GK|1992|85|85|ARG
Marco Bizot|GK|1991|74|74|NED
Ezri Konsa|DC|1997|81|81|ENG
Pau Torres|DC|1997|81|81|ESP
Tyrone Mings|DC|1993|77|77|ENG
Matty Cash|DR|1997|79|79|POL
Lucas Digne|DL|1993|78|78|FRA
Ian Maatsen|DL|2002|77|82|NED
Boubacar Kamara|DM|1999|82|83|FRA
Amadou Onana|DM|2001|81|84|BEL
Youri Tielemans|MC|1997|82|82|BEL
John McGinn|MC/AML|1994|80|80|SCO
Morgan Rogers|AMC/AML|2002|82|86|ENG
Emiliano Buendía|AMR|1996|76|76|ARG
Jadon Sancho|AML|2000|77|78|ENG
Harvey Elliott|AMC/AMR|2003|77|83|ENG
Evann Guessand|AMR/ST|2001|76|80|CIV
Ollie Watkins|ST|1995|83|83|ENG|otb88
Donyell Malen|ST/AMR|1999|78|79|NED
#Brighton
Bart Verbruggen|GK|2002|79|84|NED
Jan Paul van Hecke|DC|2000|80|82|NED
Lewis Dunk|DC|1991|78|78|ENG
Igor Julio|DC|1998|76|77|BRA
Olivier Boscagli|DC|1997|75|75|FRA
Joël Veltman|DR|1992|75|75|NED
Ferdi Kadıoğlu|DL|1999|78|79|TUR
Maxim De Cuyper|DL|2000|78|81|BEL
Carlos Baleba|DM|2004|80|87|CMR
Mats Wieffer|DM/DR|1999|78|79|NED
Yasin Ayari|MC|2003|76|80|SWE
Jack Hinshelwood|MC/DR|2005|74|81|ENG
Diego Gómez|MC|2003|75|81|PAR
Kaoru Mitoma|AML|1997|81|81|JPN|dri87
Yankuba Minteh|AMR|2004|77|84|GAM
Georginio Rutter|AMC/ST|2002|78|82|FRA
Brajan Gruda|AMR|2004|75|83|GER
Danny Welbeck|ST|1990|76|76|ENG
Stefanos Tzimas|ST|2006|70|82|GRE
#Nottingham Forest
Matz Sels|GK|1992|81|81|BEL
Murillo|DC|2002|81|85|BRA
Nikola Milenković|DC|1997|81|81|SRB
Morato|DC|2001|75|78|BRA
Neco Williams|DR/DL|2001|77|78|WAL
Ola Aina|DR|1996|77|77|NGA
Elliot Anderson|MC|2002|81|85|ENG
Ibrahim Sangaré|DM|1997|77|77|CIV
Nicolás Domínguez|MC|1998|76|76|ARG
Douglas Luiz|MC|1998|77|77|BRA
Morgan Gibbs-White|AMC|2000|82|83|ENG
Callum Hudson-Odoi|AML|2000|77|78|ENG
Dan Ndoye|AMR|2000|78|81|SUI
Omari Hutchinson|AMR|2003|76|82|JAM
James McAtee|AMC|2002|74|80|ENG
Arnaud Kalimuendo|ST|2002|77|80|FRA
Chris Wood|ST|1991|79|79|NZL
Igor Jesus|ST|2001|75|79|BRA
#West Ham
Alphonse Areola|GK|1993|77|77|FRA
Mads Hermansen|GK|2000|76|80|DEN
Max Kilman|DC|1997|78|78|ENG
Jean-Clair Todibo|DC|1999|77|78|FRA
Konstantinos Mavropanos|DC|1997|76|76|GRE
Aaron Wan-Bissaka|DR|1997|78|78|ENG
El Hadji Malick Diouf|DL|2004|75|82|SEN
Tomáš Souček|MC|1995|78|78|CZE
Guido Rodríguez|DM|1994|76|76|ARG
Mateus Fernandes|MC|2004|74|81|POR
Lucas Paquetá|AMC|1997|81|81|BRA
Jarrod Bowen|AMR/ST|1996|82|82|ENG
Crysencio Summerville|AML|2001|77|80|NED
Niclas Füllkrug|ST|1993|76|76|GER
Callum Wilson|ST|1992|74|74|ENG
#Crystal Palace
Dean Henderson|GK|1997|81|81|ENG
Marc Guéhi|DC|2000|84|85|ENG
Maxence Lacroix|DC|2000|80|81|FRA
Chris Richards|DC|2000|76|78|USA
Daniel Muñoz|WBR|1996|80|80|COL
Tyrick Mitchell|WBL|1999|77|77|ENG
Adam Wharton|MC|2004|80|87|ENG
Daichi Kamada|MC|1996|77|77|JPN
Will Hughes|MC|1995|74|74|ENG
Ismaïla Sarr|AMR|1998|79|79|SEN
Yéremy Pino|AMR/AML|2002|78|82|ESP
Jean-Philippe Mateta|ST|1997|80|80|FRA
Eddie Nketiah|ST|1999|74|74|ENG
#Everton
Jordan Pickford|GK|1994|83|83|ENG
James Tarkowski|DC|1992|78|78|ENG
Jarrad Branthwaite|DC|2002|80|85|ENG
Michael Keane|DC|1993|75|75|ENG
Jake O'Brien|DC/DR|2001|74|78|IRL
Vitalii Mykolenko|DL|1999|76|77|UKR
Séamus Coleman|DR|1988|70|70|IRL
Idrissa Gueye|DM|1989|76|76|SEN
James Garner|MC|2001|77|79|ENG
Tim Iroegbunam|MC|2003|72|78|ENG
Kiernan Dewsbury-Hall|MC/AMC|1998|77|77|ENG
Jack Grealish|AML/AMC|1995|80|80|ENG|dri86
Iliman Ndiaye|AML|2000|79|82|SEN
Dwight McNeil|AML/AMR|1999|76|76|ENG
Tyler Dibling|AMR|2006|73|85|ENG
Carlos Alcaraz|MC|2002|73|78|ARG
Thierno Barry|ST|2002|76|82|FRA
Beto|ST|1998|74|74|POR
#Bournemouth
Đorđe Petrović|GK|1999|78|82|SRB
Marcos Senesi|DC|1997|78|78|ARG
Bafodé Diakité|DC|2001|76|80|FRA
Adam Smith|DR|1991|73|73|ENG
Adrien Truffert|DL|2001|76|80|FRA
Álex Jiménez|DR|2005|72|82|ESP
Lewis Cook|DM|1997|77|77|ENG
Tyler Adams|DM|1999|78|79|USA
Alex Scott|MC|2003|76|82|ENG
Marcus Tavernier|AMR/AML|1999|77|78|ENG
Justin Kluivert|AMC/AML|1999|78|78|NED
Antoine Semenyo|AMR/AML|2000|81|83|GHA|pac88 str84
David Brooks|AMR|1997|74|74|WAL
Amine Adli|AML|2000|76|78|MAR
Evanilson|ST|1999|78|79|BRA
Eli Junior Kroupi|ST|2006|69|82|FRA
#Brentford
Caoimhín Kelleher|GK|1998|79|80|IRL
Nathan Collins|DC|2001|78|80|IRL
Kristoffer Ajer|DC|1998|76|76|NOR
Sepp van den Berg|DC|2001|76|79|NED
Aaron Hickey|DR|2002|75|78|SCO
Rico Henry|DL|1997|74|74|ENG
Michael Kayode|DR|2004|73|80|ITA
Jordan Henderson|MC|1990|76|76|ENG
Vitaly Janelt|DM|1998|75|75|GER
Mathias Jensen|MC|1996|76|76|DEN
Mikkel Damsgaard|AMC|2000|77|78|DEN
Yehor Yarmoliuk|MC|2004|73|80|UKR
Kevin Schade|AML|2001|77|79|GER|pac91
Keane Lewis-Potter|AML/DL|2001|74|76|ENG
Dango Ouattara|AMR|2002|77|80|BFA
Igor Thiago|ST|2001|78|81|BRA
Fábio Carvalho|AMC|2002|73|78|POR
#Fulham
Bernd Leno|GK|1992|81|81|GER
Joachim Andersen|DC|1996|79|79|DEN
Calvin Bassey|DC|1999|77|78|NGA
Issa Diop|DC|1997|74|74|FRA
Kenny Tete|DR|1995|76|76|NED
Timothy Castagne|DR|1995|75|75|BEL
Antonee Robinson|DL|1997|79|79|USA|pac88
Sander Berge|DM|1998|77|77|NOR
Saša Lukić|MC|1996|76|76|SRB
Harrison Reed|MC|1995|73|73|ENG
Emile Smith Rowe|AMC|2000|77|78|ENG
Alex Iwobi|AML/AMR|1996|79|79|NGA
Adama Traoré|AMR|1996|75|75|ESP|pac94 str90
Harry Wilson|AMR|1997|77|77|WAL
Samuel Chukwueze|AMR|1999|75|77|NGA
Raúl Jiménez|ST|1991|77|77|MEX
Rodrigo Muniz|ST|2001|75|78|BRA
#Wolves
José Sá|GK|1993|78|78|POR
Sam Johnstone|GK|1993|74|74|ENG
Toti Gomes|DC|1999|76|77|POR
Santiago Bueno|DC|1998|75|75|URU
Emmanuel Agbadou|DC|1997|76|76|CIV
Yerson Mosquera|DC|2001|74|78|COL
Matt Doherty|DR|1992|72|72|IRL
Ki-Jana Hoever|DR|2002|72|76|NED
Jackson Tchatchoua|WBR|2001|74|77|CMR
David Møller Wolfe|DL|2002|72|77|NOR
André|DM|2001|77|80|BRA
João Gomes|MC|2001|78|81|BRA
Jean-Ricner Bellegarde|AMC|1998|75|75|HAI
Marshall Munetsi|MC|1996|75|75|ZIM
Fer López|AMC|2004|72|80|ESP
Hwang Hee-chan|ST/AML|1996|75|75|KOR
Jørgen Strand Larsen|ST|2000|77|79|NOR
Tolu Arokodare|ST|2000|74|77|NGA
Rodrigo Gomes|AMR|2003|73|80|POR
#Leeds United
Lucas Perri|GK|1997|76|78|BRA
Illan Meslier|GK|2000|74|77|FRA
Pascal Struijk|DC|1999|76|77|NED
Joe Rodon|DC|1997|76|76|WAL
Jaka Bijol|DC|1999|77|78|SVN
Sebastiaan Bornauw|DC|1999|74|74|BEL
Jayden Bogle|DR|2000|75|76|ENG
Gabriel Gudmundsson|DL|1999|74|75|SWE
Ethan Ampadu|DM|2000|76|78|WAL
Ao Tanaka|MC|1998|76|76|JPN
Anton Stach|MC|1998|76|77|GER
Sean Longstaff|MC|1997|74|74|ENG
Brenden Aaronson|AMC/AMR|2000|74|75|USA
Daniel James|AMR|1997|74|74|WAL|pac92
Wilfried Gnonto|AML|2003|74|79|ITA
Noah Okafor|AML|2000|76|77|SUI
Dominic Calvert-Lewin|ST|1997|75|75|ENG
Lukas Nmecha|ST|1998|73|73|GER
Joël Piroe|ST|1999|74|75|NED
#Sunderland
Robin Roefs|GK|2003|75|82|NED
Dan Ballard|DC|1999|74|75|NIR
Omar Alderete|DC|1996|76|76|PAR
Nordi Mukiele|DC/DR|1997|77|77|FRA
Luke O'Nien|DC|1994|71|71|ENG
Trai Hume|DR|2002|73|77|NIR
Reinildo Mandava|DL|1994|76|76|MOZ
Granit Xhaka|MC|1992|82|82|SUI|pas87
Noah Sadiki|DM|2004|75|82|COD
Habib Diarra|MC|2004|76|83|SEN
Enzo Le Fée|AMC|2000|76|78|FRA
Dan Neil|MC|2001|72|75|ENG
Chris Rigg|AMC|2007|70|84|ENG
Simon Adingra|AML|2002|76|79|CIV
Chemsdine Talbi|AMR|2005|72|80|MAR
Bertrand Traoré|AMR|1995|73|73|BFA
Wilson Isidor|ST|2000|75|78|FRA
Eliezer Mayenda|ST|2005|70|79|ESP
#Burnley
Martin Dúbravka|GK|1989|77|77|SVK
Max Weiß|GK|2004|72|78|GER
Maxime Estève|DC|2002|76|80|FRA
Axel Tuanzebe|DC|1997|72|72|COD
Hjalmar Ekdal|DC|1998|73|74|SWE
Kyle Walker|DR|1990|78|78|ENG|pac85
Quilindschy Hartman|DL|2001|74|78|NED
Lucas Pires|DL|2001|72|76|BRA
Josh Cullen|MC|1996|74|74|IRL
Lesley Ugochukwu|DM|2004|74|80|FRA
Hannibal Mejbri|MC|2003|73|78|TUN
Florentino Luís|DM|1999|76|77|POR
Josh Brownhill|MC|1995|74|74|ENG
Jaidon Anthony|AML|1999|74|75|ENG
Loum Tchaouna|AMR|2003|73|78|FRA
Marcus Edwards|AMR|1998|73|74|ENG
Lyle Foster|ST|2000|73|76|RSA
Zian Flemming|ST|1998|74|74|NED
Armando Broja|ST|2001|73|76|ALB
#Real Madrid
Thibaut Courtois|GK|1992|89|89|BEL
Andriy Lunin|GK|1999|78|81|UKR
Antonio Rüdiger|DC|1993|84|84|GER
Éder Militão|DC|1998|84|84|BRA
Dean Huijsen|DC|2005|81|89|ESP
Raúl Asencio|DC|2003|76|82|ESP
David Alaba|DC|1992|78|78|AUT
Trent Alexander-Arnold|DR|1998|85|86|ENG|pas90 cro92 vis90
Dani Carvajal|DR|1992|82|82|ESP
Álvaro Carreras|DL|2003|80|86|ESP
Ferland Mendy|DL|1995|78|78|FRA
Fran García|DL|1999|77|78|ESP
Aurélien Tchouaméni|DM/DC|2000|85|86|FRA
Federico Valverde|MC/AMR|1998|88|88|URU|sta95 wor93
Eduardo Camavinga|MC|2002|83|87|FRA
Jude Bellingham|AMC/MC|2003|89|92|ENG
Arda Güler|AMC/MC|2005|82|90|TUR|pas87 vis87
Dani Ceballos|MC|1996|78|78|ESP
Franco Mastantuono|AMR|2007|74|89|ARG
Brahim Díaz|AMR/AMC|1999|80|80|MAR
Rodrygo|AMR/AML|2001|84|86|BRA
Vinícius Júnior|AML|2000|90|91|BRA|pac95 dri94 acc96
Kylian Mbappé|ST/AML|1998|91|92|FRA|pac96 fin93 acc96 dri91
Gonzalo García|ST|2004|73|83|ESP
Endrick|ST|2006|76|89|BRA
#Barcelona
Joan García|GK|2001|83|87|ESP
Marc-André ter Stegen|GK|1992|85|85|GER
Wojciech Szczęsny|GK|1990|79|79|POL
Pau Cubarsí|DC|2007|83|91|ESP|pas84
Ronald Araújo|DC|1999|82|83|URU
Eric García|DC/DM|2001|78|79|ESP
Andreas Christensen|DC|1996|79|79|DEN
Jules Koundé|DR/DC|1998|85|85|FRA
Alejandro Balde|DL|2003|82|86|ESP|pac91
Gerard Martín|DL|2002|73|78|ESP
Pedri|MC|2002|89|91|ESP|pas91 vis91 tec92
Frenkie de Jong|MC|1997|86|86|NED
Gavi|MC|2004|82|88|ESP
Marc Casadó|DM|2003|77|82|ESP
Fermín López|AMC|2003|80|85|ESP
Dani Olmo|AMC|1998|84|84|ESP
Marc Bernal|DM|2007|72|85|ESP
Lamine Yamal|AMR|2007|89|97|ESP|dri94 vis90 fla95 cro86
Raphinha|AML/AMR|1996|88|88|BRA|fin86 lon86
Marcus Rashford|AML|1997|80|80|ENG|pac90
Ferran Torres|ST/AML|2000|79|79|ESP
Robert Lewandowski|ST|1988|85|85|POL|fin92 otb90
Roony Bardghji|AMR|2005|72|83|SWE
#Atlético Madrid
Jan Oblak|GK|1993|86|86|SVN
Juan Musso|GK|1994|76|76|ARG
José María Giménez|DC|1995|81|81|URU
Robin Le Normand|DC|1996|80|80|ESP
Clément Lenglet|DC|1995|76|76|FRA
Dávid Hancko|DC/DL|1997|80|81|SVK
Marc Pubill|DR/DC|2003|75|81|ESP
Nahuel Molina|DR|1998|77|77|ARG
Matteo Ruggeri|DL|2002|76|80|ITA
Koke|MC|1992|80|80|ESP
Pablo Barrios|MC|2003|80|86|ESP
Johnny Cardoso|DM|2001|78|82|USA
Conor Gallagher|MC|2000|80|81|ENG
Álex Baena|AML/AMC|2001|83|85|ESP|cro86 set86
Thiago Almada|AMC|2001|79|82|ARG
Giuliano Simeone|AMR|2002|77|81|ARG
Nico González|AML/AMR|1998|79|79|ARG
Julián Álvarez|ST|2000|87|89|ARG|fin87 wor90
Antoine Griezmann|ST/AMC|1991|84|84|FRA
Alexander Sørloth|ST|1995|80|80|NOR|str88 hea86
Giacomo Raspadori|ST|2000|78|79|ITA
#Athletic Club
Unai Simón|GK|1997|84|84|ESP
Dani Vivian|DC|1999|80|81|ESP
Aitor Paredes|DC|2000|76|79|ESP
Yeray Álvarez|DC|1995|76|76|ESP
Óscar de Marcos|DR|1989|74|74|ESP
Jesús Areso|DR|1999|75|76|ESP
Yuri Berchiche|DL|1990|75|75|ESP
Mikel Jauregizar|DM|2003|76|83|ESP
Beñat Prados|MC|2001|75|79|ESP
Oihan Sancet|AMC|2000|80|81|ESP
Iñaki Williams|AMR/ST|1994|79|79|GHA|pac91
Nico Williams|AML|2002|84|87|ESP|pac91 dri88
Álex Berenguer|AML|1995|76|76|ESP
Gorka Guruzeta|ST|1996|77|77|ESP
Maroan Sannadi|ST|2001|73|77|ESP
#Real Sociedad
Álex Remiro|GK|1995|82|82|ESP
Igor Zubeldia|DC|1997|78|78|ESP
Jon Martín|DC|2006|72|84|ESP
Aritz Elustondo|DC|1994|74|74|ESP
Aihen Muñoz|DL|1997|74|74|ESP
Jon Aramburu|DR|2002|74|79|VEN
Sergio Gómez|DL/AML|2000|76|78|ESP
Brais Méndez|MC|1997|79|79|ESP
Luka Sučić|MC|2002|76|81|CRO
Jon Gorrotxategi|DM|2002|73|79|ESP
Takefusa Kubo|AMR|2001|82|84|JPN|dri87
Ander Barrenetxea|AML|2001|77|79|ESP
Mikel Oyarzabal|ST/AML|1997|82|82|ESP
Orri Óskarsson|ST|2004|74|81|ISL
Gonçalo Guedes|AMR/ST|1996|77|77|POR
#Villarreal
Luiz Júnior|GK|2001|76|81|BRA
Arnau Tenas|GK|2001|73|78|ESP
Renato Veiga|DC|2003|77|82|POR
Rafa Marín|DC|2002|76|81|ESP
Juan Foyth|DC/DR|1998|78|78|ARG
Logan Costa|DC|2001|75|79|CPV
Santiago Mouriño|DR/DC|2002|74|78|URU
Sergi Cardona|DL|1999|75|76|ESP
Pape Gueye|DM|1999|78|79|SEN
Santi Comesaña|MC|1996|76|76|ESP
Dani Parejo|MC|1989|78|78|ESP|pas88
Thomas Partey|DM|1993|79|79|GHA
Alberto Moleiro|AMC/AML|2003|77|83|ESP
Tajon Buchanan|AMR|1999|76|77|CAN
Nicolas Pépé|AMR|1995|78|78|CIV
Ilias Akhomach|AMR|2004|74|80|MAR
Gerard Moreno|ST|1992|79|79|ESP
Ayoze Pérez|ST/AML|1993|79|79|ESP
Georges Mikautadze|ST|2000|78|81|GEO
Tani Oluwaseyi|ST|2000|72|75|CAN
#Real Betis
Álvaro Vallés|GK|1997|76|77|ESP
Pau López|GK|1994|76|76|ESP
Diego Llorente|DC|1993|77|77|ESP
Marc Bartra|DC|1991|74|74|ESP
Natan|DC|2001|76|79|BRA
Ricardo Rodríguez|DL|1992|74|74|SUI
Héctor Bellerín|DR|1995|74|74|ESP
Aitor Ruibal|DR/AMR|1996|74|74|ESP
Marc Roca|DM|1996|77|77|ESP
Sofyan Amrabat|DM|1996|77|77|MAR
Pablo Fornals|MC|1996|78|78|ESP
Giovani Lo Celso|AMC|1996|79|79|ARG
Isco|AMC|1992|80|80|ESP|tec88
Abde Ezzalzouli|AML|2001|78|81|MAR|pac90
Antony|AMR|2000|78|79|BRA
Rodrigo Riquelme|AML|2000|74|77|ESP
Cucho Hernández|ST|1999|78|79|COL
Chimy Ávila|ST|1994|73|73|ARG
Cédric Bakambu|ST|1991|74|74|COD
#Sevilla
Ørjan Nyland|GK|1990|75|75|NOR
Odysseas Vlachodimos|GK|1994|75|75|GRE
Kike Salas|DC|2002|73|78|ESP
Tanguy Nianzou|DC|2002|73|77|FRA
César Azpilicueta|DC/DR|1989|74|74|ESP
José Ángel Carmona|DR|2002|73|77|ESP
Gabriel Suazo|DL|1997|74|74|CHI
Nemanja Gudelj|DM|1991|76|76|SRB
Djibril Sow|MC|1997|75|75|SUI
Lucien Agoumé|DM|2002|74|78|FRA
Batista Mendy|DM|2000|74|76|FRA
Rubén Vargas|AML|1998|76|76|SUI
Chidera Ejuke|AML|1998|75|75|NGA
Alexis Sánchez|AMC/ST|1988|73|73|CHI
Isaac Romero|ST|2000|74|78|ESP
Akor Adams|ST|2000|75|78|NGA
#Valencia
Julen Agirrezabala|GK|2000|76|80|ESP
Stole Dimitrievski|GK|1993|74|74|MKD
José Gayà|DL|1995|78|78|ESP
César Tárrega|DC|2002|75|81|ESP
Mouctar Diakhaby|DC|1996|75|75|FRA
Eray Cömert|DC|1998|74|74|SUI
Thierry Correia|DR|1999|74|75|POR
Pepelu|DM|1998|77|77|ESP
Javi Guerra|MC|2003|78|84|ESP
André Almeida|AMC|2000|75|77|POR
Luis Rioja|AML|1994|75|75|ESP
Diego López|AMR|2002|76|80|ESP
Arnaut Danjuma|AML|1997|75|75|NED
Hugo Duro|ST|1999|76|77|ESP
Dani Raba|AMC|1995|73|73|ESP
#Girona
Paulo Gazzaniga|GK|1992|78|78|ARG
Daley Blind|DC/DL|1990|76|76|NED
David López|DC|1989|74|74|ESP
Alejandro Francés|DC|2002|73|78|ESP
Arnau Martínez|DR|2003|75|80|ESP
Yangel Herrera|MC|1998|77|77|VEN
Iván Martín|MC|1999|76|77|ESP
Donny van de Beek|MC|1997|73|73|NED
Viktor Tsygankov|AMR|1997|78|78|UKR
Bryan Gil|AML|2001|74|76|ESP
Cristhian Stuani|ST|1986|73|73|URU
Abel Ruiz|ST|2000|74|76|ESP
Vladyslav Vanat|ST|2002|75|80|UKR
Joel Roca|AML|2005|70|80|ESP
#Celta Vigo
Iván Villar|GK|1997|74|75|ESP
Carl Starfelt|DC|1995|75|75|SWE
Javi Rodríguez|DC|2003|73|78|ESP
Marcos Alonso|DC/DL|1990|74|74|ESP
Óscar Mingueza|DR|1999|77|78|ESP
Sergio Carreira|DR|2000|73|75|ESP
Ilaix Moriba|MC|2003|75|80|GUI
Fran Beltrán|MC|1999|75|75|ESP
Hugo Sotelo|MC|2003|72|78|ESP
Iago Aspas|ST/AMC|1987|78|78|ESP|fin85
Borja Iglesias|ST|1993|77|77|ESP
Williot Swedberg|AML|2004|73|80|SWE
Bryan Zaragoza|AML|2001|75|79|ESP
Pablo Durán|ST|2001|73|77|ESP
#Osasuna
Sergio Herrera|GK|1993|78|78|ESP
Alejandro Catena|DC|1994|77|77|ESP
Jorge Herrando|DC|2001|73|78|ESP
Juan Cruz|DL|1992|73|73|ESP
Abel Bretones|DL|2000|73|76|ESP
Valentin Rosier|DR|1996|73|73|FRA
Lucas Torró|DM|1994|76|76|ESP
Jon Moncayola|MC|1998|75|75|ESP
Aimar Oroz|AMC|2001|75|78|ESP
Rubén García|AML|1993|75|75|ESP
Víctor Muñoz|AML|2003|74|80|ESP
Moi Gómez|AMR|1994|74|74|ESP
Ante Budimir|ST|1991|78|78|CRO|hea86
Raúl García de Haro|ST|2000|72|76|ESP
#Mallorca
Leo Román|GK|2000|76|80|ESP
Martin Valjent|DC|1995|77|77|SVK
Antonio Raíllo|DC|1991|76|76|ESP
Johan Mojica|DL|1992|75|75|COL
Pablo Maffeo|DR|1997|76|76|ARG
Samú Costa|DM|2000|77|78|POR
Omar Mascarell|DM|1993|74|74|ESP
Sergi Darder|MC|1993|76|76|ESP
Manu Morlanes|MC|1999|74|75|ESP
Takuma Asano|AMR|1994|73|73|JPN
Jan Virgili|AML|2006|70|82|ESP
Vedat Muriqi|ST|1994|78|78|KOS|hea88 str89
Cyle Larin|ST|1995|73|73|CAN
Mateo Joseph|ST|2003|73|79|ESP
#Rayo Vallecano
Augusto Batalla|GK|1996|77|77|ARG
Florian Lejeune|DC|1991|76|76|FRA
Luiz Felipe|DC|1997|75|75|ITA
Andrei Rațiu|DR|1998|76|77|ROU
Pep Chavarría|DL|1998|74|75|ESP
Óscar Valentín|DM|1994|76|76|ESP
Pathé Ciss|DM|1994|75|75|SEN
Unai López|MC|1995|76|76|ESP
Isi Palazón|AMR|1994|78|78|ESP
Jorge de Frutos|AML|1997|77|77|ESP
Álvaro García|AML|1992|75|75|ESP
Sergio Camello|ST|2001|74|77|ESP
Alemão|ST|1998|74|75|BRA
#Getafe
David Soria|GK|1993|78|78|ESP
Djené Dakonam|DC|1991|76|76|TOG
Domingos Duarte|DC|1995|75|75|POR
Juan Iglesias|DR|1998|73|73|ESP
Diego Rico|DL|1993|74|74|ESP
Mauro Arambarri|MC|1995|78|78|URU
Luis Milla|MC|1994|77|77|ESP
Mario Martín|MC|2004|72|80|ESP
Borja Mayoral|ST|1997|76|76|ESP
Adrián Liso|AMR|2005|71|80|ESP
Juanmi|ST|1993|73|73|ESP
#Espanyol
Marko Dmitrović|GK|1992|76|76|SRB
Leandro Cabrera|DC|1991|75|75|URU
Fernando Calero|DC|1995|73|73|ESP
Omar El Hilali|DR|2003|73|78|MAR
Carlos Romero|DL|2001|75|78|ESP
Pol Lozano|DM|1999|74|75|ESP
Edu Expósito|MC|1996|76|76|ESP
Urko González|DM|2001|73|76|ESP
Javi Puado|ST/AML|1998|77|77|ESP
Roberto Fernández|ST|2002|72|77|ESP
Pere Milla|AML|1992|73|73|ESP
Tyrhys Dolan|AMR|2001|73|76|ENG
Kike García|ST|1989|73|73|ESP
#Alavés
Antonio Sivera|GK|1996|77|77|ESP
Facundo Garcés|DC|1999|74|76|ARG
Nahuel Tenaglia|DC|1996|74|74|ARG
Jonny Otto|DR|1994|73|73|ESP
Manu Sánchez|DL|2000|73|74|ESP
Antonio Blanco|DM|2000|76|77|ESP
Carlos Vicente|AMR|1999|75|76|ESP
Abde Rebbach|AML|1998|73|73|ALG
Toni Martínez|ST|1997|75|75|ESP
Lucas Boyé|ST|1996|75|75|ARG
Pablo Ibáñez|MC|1998|73|74|ESP
#Levante
Mathew Ryan|GK|1992|75|75|AUS
Unai Elgezabal|DC|1993|72|72|ESP
Adrián de la Fuente|DC|1999|71|73|ESP
Jeremy Toljan|DR|1994|72|72|GER
Oriol Rey|DM|1998|72|73|ESP
Pablo Martínez|MC|1998|73|73|ESP
Carlos Álvarez|AMR|2003|74|80|ESP
Roger Brugué|AML|1996|73|73|ESP
Iván Romero|ST|2001|73|77|ESP
Karl Etta Eyong|ST|2003|74|82|CMR
#Elche
Iñaki Peña|GK|1999|74|77|ESP
Matías Dituro|GK|1987|72|72|CHI
Pedro Bigas|DC|1990|72|72|ESP
David Affengruber|DC|2001|73|77|AUT
Álvaro Núñez|DR|2000|72|74|ESP
Marc Aguado|MC|2000|73|75|ESP
Aleix Febas|MC|1996|74|74|ESP
Germán Valera|AMR|2002|72|76|ESP
Rafa Mir|ST|1997|73|73|ESP
André da Silva|ST|1995|72|72|POR
Yago Santiago|AML|2003|70|77|ESP
#Real Oviedo
Aarón Escandell|GK|1995|73|73|ESP
David Costas|DC|1995|72|72|ESP
Dani Calvo|DC|1994|72|72|ESP
Santi Cazorla|AMC|1984|74|74|ESP|pas86
Ilyas Chaira|AML|2001|72|76|MAR
Federico Viñas|ST|1998|72|73|URU
Salomón Rondón|ST|1989|73|73|VEN
Luka Ilić|AMC|1999|72|73|SRB
Leander Dendoncker|DM|1995|74|74|BEL
Alberto Reina|MC|1997|71|72|ESP
#Bayern Munich
Manuel Neuer|GK|1986|84|84|GER
Jonas Urbig|GK|2003|74|83|GER
Dayot Upamecano|DC|1998|84|84|FRA
Jonathan Tah|DC|1996|84|84|GER
Min-jae Kim|DC|1996|82|82|KOR
Hiroki Ito|DC/DL|1999|78|79|JPN
Josip Stanišić|DR/DL|2000|79|81|CRO
Konrad Laimer|DR/MC|1997|80|80|AUT
Alphonso Davies|DL|2000|83|84|CAN|pac95
Raphaël Guerreiro|DL/MC|1993|79|79|POR
Joshua Kimmich|DM/DR|1995|87|87|GER|pas90 vis88
Leon Goretzka|MC|1995|81|81|GER
Aleksandar Pavlović|DM|2004|81|88|GER
Tom Bischof|MC|2005|74|85|GER
Jamal Musiala|AMC|2003|88|92|GER|dri92 agi92
Michael Olise|AMR|2001|87|90|FRA|dri89 vis88 cro86
Serge Gnabry|AML/AMR|1995|80|80|GER
Luis Díaz|AML|1997|86|86|COL|pac90 dri88
Lennart Karl|AMR|2008|68|87|GER
Harry Kane|ST|1993|90|90|ENG|fin94 pas86 hea86
Nicolas Jackson|ST|2001|79|82|SEN
#Borussia Dortmund
Gregor Kobel|GK|1997|86|86|SUI
Alexander Meyer|GK|1991|71|71|GER
Nico Schlotterbeck|DC|1999|84|85|GER
Waldemar Anton|DC|1996|80|80|GER
Niklas Süle|DC|1995|78|78|GER
Ramy Bensebaini|DL|1995|77|77|ALG
Yan Couto|DR|2002|77|81|BRA
Julian Ryerson|DR/DL|1997|77|77|NOR
Daniel Svensson|DL|2002|76|80|SWE
Emre Can|DM|1994|77|77|GER
Felix Nmecha|MC|2000|80|83|GER
Marcel Sabitzer|MC|1994|79|79|AUT
Jobe Bellingham|MC|2005|76|86|ENG
Julian Brandt|AMC|1996|81|81|GER
Pascal Groß|MC|1991|79|79|GER
Karim Adeyemi|AML|2002|79|82|GER|pac94
Maximilian Beier|ST/AMR|2002|78|82|GER
Julien Duranville|AMR|2006|70|84|BEL
Serhou Guirassy|ST|1996|85|85|GUI|fin88
Fábio Silva|ST|2002|75|79|POR
Carney Chukwuemeka|AMC|2003|74|80|ENG
#Bayer Leverkusen
Mark Flekken|GK|1993|79|79|NED
Janis Blaswich|GK|1991|74|74|GER
Edmond Tapsoba|DC|1999|82|83|BFA
Jarell Quansah|DC|2003|78|84|ENG
Loïc Badé|DC|2000|79|81|FRA
Alejandro Grimaldo|WBL|1995|84|84|ESP|cro88 set87
Arthur|WBR|2003|74|80|BRA
Lucas Vázquez|DR|1991|75|75|ESP
Exequiel Palacios|MC|1998|81|81|ARG
Robert Andrich|DM|1994|79|79|GER
Aleix García|MC|1997|79|79|ESP
Ibrahim Maza|AMC|2005|73|84|ALG
Malik Tillman|AMC|2002|78|82|USA
Nathan Tella|AMR|1999|75|76|NGA
Ernest Poku|AML|2004|73|81|NED
Eliesse Ben Seghir|AML|2005|76|85|MAR
Christian Kofane|ST|2006|70|83|CMR
Patrik Schick|ST|1996|80|80|CZE
Martin Terrier|AML/ST|1997|77|77|FRA
#RB Leipzig
Péter Gulácsi|GK|1990|80|80|HUN
Maarten Vandevoordt|GK|2002|75|82|BEL
Willi Orbán|DC|1992|79|79|HUN
Castello Lukeba|DC|2002|80|85|FRA
El Chadaille Bitshiabu|DC|2005|72|81|FRA
David Raum|DL|1998|80|80|GER|cro86
Ridle Baku|DR|1998|76|76|GER
Benjamin Henrichs|DR|1997|76|76|GER
Xaver Schlager|DM|1997|80|80|AUT
Nicolas Seiwald|DM|2001|77|80|AUT
Christoph Baumgartner|AMC|1999|79|79|AUT
Assan Ouédraogo|MC|2006|73|86|GER
Antonio Nusa|AML|2005|78|87|NOR|dri87 pac90
Yan Diomande|AMR|2006|73|84|CIV
Johan Bakayoko|AMR|2003|77|82|BEL
Romulo|ST|2001|74|78|BRA
Conrad Harder|ST|2005|74|83|DEN
#Eintracht Frankfurt
Michael Zetterer|GK|1995|74|74|GER
Robin Koch|DC|1996|80|80|GER
Arthur Theate|DC/DL|2000|79|80|BEL
Nnamdi Collins|DC|2004|73|80|GER
Rasmus Kristensen|DR|1997|77|77|DEN
Nathaniel Brown|DL|2003|76|83|GER
Ellyes Skhiri|DM|1995|78|78|TUN
Hugo Larsson|MC|2004|78|85|SWE
Mario Götze|AMC|1992|77|77|GER
Can Uzun|AMC|2005|76|86|TUR
Fares Chaibi|AML|2002|76|80|ALG
Ansgar Knauff|AMR|2002|76|78|GER
Jean-Mattéo Bahoya|AML|2005|72|82|FRA
Jonathan Burkardt|ST|2000|80|82|GER
Ritsu Doan|AMR|1998|78|78|JPN
Michy Batshuayi|ST|1993|73|73|BEL
Elye Wahi|ST|2003|74|80|FRA
#VfB Stuttgart
Alexander Nübel|GK|1996|81|81|GER
Jeff Chabot|DC|1998|77|77|GER
Ameen Al-Dakhil|DC|2002|73|78|BEL
Finn Jeltsch|DC|2006|73|84|GER
Maximilian Mittelstädt|DL|1997|78|78|GER
Josha Vagnoman|DR|2000|74|76|GER
Atakan Karazor|DM|1996|77|77|GER
Angelo Stiller|MC|2001|82|85|GER
Chema Andrés|MC|2005|71|80|ESP
Chris Führich|AML|1998|77|77|GER
Jamie Leweling|AMR|2001|77|80|GER
Bilal El Khannouss|AMC|2004|77|84|MAR
Deniz Undav|ST|1996|79|79|GER
Ermedin Demirović|ST|1998|78|78|BIH
Tiago Tomás|ST|2002|74|77|POR
#SC Freiburg
Noah Atubolu|GK|2002|77|83|GER
Matthias Ginter|DC|1994|79|79|GER
Philipp Lienhart|DC|1996|77|77|AUT
Lukas Kübler|DR|1992|74|74|GER
Christian Günter|DL|1993|75|75|GER
Jordy Makengo|DL|2001|72|76|FRA
Maximilian Eggestein|MC|1996|77|77|GER
Patrick Osterhage|MC|2000|74|77|GER
Johan Manzambi|MC|2005|72|83|SUI
Vincenzo Grifo|AML|1993|79|79|ITA|set88
Derry Scherhant|AMR|2002|72|77|GER
Yuito Suzuki|AMC|2001|74|78|JPN
Lucas Höler|ST|1994|74|74|GER
Igor Matanović|ST|2003|73|78|CRO
Junior Adamu|ST|2001|73|76|AUT
#Wolfsburg
Kamil Grabara|GK|1999|78|81|POL
Konstantinos Koulierakis|DC|2003|75|81|GRE
Denis Vavro|DC|1996|75|75|SVK
Moritz Jenz|DC|1999|74|75|GER
Joakim Mæhle|DL/DR|1997|76|76|DEN
Rogério|DL|1998|74|74|BRA
Maximilian Arnold|MC|1994|78|78|GER
Vinicius Souza|DM|1999|76|77|BRA
Patrick Wimmer|AMR|2001|76|77|AUT
Christian Eriksen|AMC|1992|77|77|DEN|pas88 vis87
Mohamed Amoura|ST/AML|2000|79|81|ALG|pac94
Jonas Wind|ST|1999|77|77|DEN
Lovro Majer|AMC|1998|77|77|CRO
Dzenan Pejčinović|ST|2005|70|80|GER
#Borussia M'gladbach
Moritz Nicolas|GK|1997|76|77|GER
Jonas Omlin|GK|1994|76|76|SUI
Nico Elvedi|DC|1996|77|77|SUI
Joe Scally|DR|2002|75|78|USA
Luca Netz|DL|2003|74|78|GER
Rocco Reitz|MC|2002|76|80|GER
Julian Weigl|DM|1995|77|77|GER
Florian Neuhaus|MC|1997|75|75|GER
Kevin Stöger|AMC|1993|76|76|AUT
Franck Honorat|AMR|1996|77|77|FRA
Robin Hack|AML|1998|75|75|GER
Tim Kleindienst|ST|1995|78|78|GER
Haris Tabaković|ST|1994|74|74|BIH
#TSG Hoffenheim
Oliver Baumann|GK|1990|79|79|GER
Ozan Kabak|DC|2000|76|77|TUR
Kevin Akpoguma|DC|1995|73|73|NGA
Albian Hajdari|DC|2003|74|79|SUI
Bernardo|DL|1995|73|73|BRA
Vladimír Coufal|DR|1992|74|74|CZE
Grischa Prömel|MC|1995|75|75|GER
Dennis Geiger|MC|1998|74|74|GER
Leon Avdullahu|DM|2004|73|80|SUI
Andrej Kramarić|AMC/ST|1991|79|79|CRO
Bazoumana Touré|AML|2006|72|82|CIV
Fisnik Asllani|ST|2002|74|79|KOS
Tim Lemperle|ST|2002|73|78|GER
Adam Hložek|ST|2002|74|78|CZE
#Werder Bremen
Mio Backhaus|GK|2004|73|81|GER
Marco Friedl|DC|1998|76|76|AUT
Niklas Stark|DC|1995|75|75|GER
Amos Pieper|DC|1998|74|75|GER
Mitchell Weiser|DR|1994|77|77|GER
Felix Agu|DL|1999|73|73|GER
Senne Lynen|DM|1999|76|77|BEL
Jens Stage|MC|1997|78|78|DEN
Romano Schmid|AMC|2000|77|78|AUT
Justin Njinmah|AML|2000|73|75|GER
Marco Grüll|AML|1998|74|74|AUT
Samuel Mbangula|AMR|2004|72|79|BEL
Victor Boniface|ST|2000|78|79|NGA
Keke Topp|ST|2004|70|78|GER
#Mainz 05
Robin Zentner|GK|1994|77|77|GER
Danny da Costa|DR|1993|74|74|GER
Stefan Bell|DC|1991|74|74|GER
Dominik Kohr|DC|1994|74|74|GER
Andreas Hanche-Olsen|DC|1997|75|75|NOR
Phillipp Mwene|DL|1994|73|73|AUT
Kaishu Sano|DM|2000|77|80|JPN
Nadiem Amiri|AMC|1996|78|78|GER
Paul Nebel|AMR|2002|75|79|GER
Lee Jae-sung|AML|1992|75|75|KOR
Benedict Hollerbach|ST|2001|73|77|GER
Armindo Sieb|ST|2003|72|78|GER
#Union Berlin
Frederik Rønnow|GK|1992|78|78|DEN
Diogo Leite|DC|1999|77|78|POR
Danilho Doekhi|DC|1998|77|77|NED
Leopold Querfeld|DC|2003|75|81|AUT
Christopher Trimmel|DR|1987|72|72|AUT
Tom Rothe|DL|2004|74|80|GER
Rani Khedira|DM|1994|76|76|GER
Aljoscha Kemlein|MC|2004|72|78|GER
András Schäfer|MC|1999|74|75|HUN
Ilyas Ansah|ST|2004|71|78|GER
Andrej Ilić|ST|2000|74|76|SRB
Tim Skarke|AML|1996|72|72|GER
#FC Augsburg
Finn Dahmen|GK|1998|76|78|GER
Jeffrey Gouweleeuw|DC|1991|75|75|NED
Keven Schlotterbeck|DC|1997|74|74|GER
Cédric Zesiger|DC|1998|74|74|SUI
Dimitrios Giannoulis|DL|1995|74|74|GRE
Marius Wolf|DR|1995|74|74|GER
Kristijan Jakić|DM|1997|75|75|CRO
Elvis Rexhbeçaj|MC|1997|74|74|GER
Alexis Claude-Maurice|AMC|1998|76|76|FRA
Fabian Rieder|AMC|2002|74|78|SUI
Phillip Tietz|ST|1997|74|74|GER
Samuel Essende|ST|1998|73|74|COD
#Hamburger SV
Daniel Heuer Fernandes|GK|1992|75|75|POR
Luka Vušković|DC|2007|74|87|CRO
Daniel Elfadli|DC|1997|73|73|GER
Jordan Torunarigha|DC|1997|74|74|NGA
William Mikelbrencis|DR|2004|71|77|FRA
Miro Muheim|DL|1998|74|74|SUI
Albert Sambi Lokonga|MC|1999|75|76|BEL
Fábio Vieira|AMC|2000|76|77|POR
Jean-Luc Dompé|AML|1995|74|74|FRA
Rayan Philippe|ST|2000|72|74|FRA
Ransford Königsdörffer|ST|2001|73|75|GHA
Yussuf Poulsen|ST|1994|73|73|DEN
#1. FC Köln
Marvin Schwäbe|GK|1995|75|75|GER
Timo Hübers|DC|1996|74|74|GER
Joël Schmied|DC|1998|73|73|SUI
Rav van den Berg|DC|2004|72|78|NED
Kristoffer Lund|DL|2002|72|75|USA
Sebastian Sebulonsen|DR|2000|72|74|NOR
Eric Martel|DM|2002|75|78|GER
Isak Bergmann Jóhannesson|MC|2003|74|79|ISL
Said El Mala|AML|2006|71|84|GER
Linton Maina|AMR|1999|74|74|GER
Jakub Kamiński|AML|2002|75|77|POL
Ragnar Ache|ST|1998|73|73|GER
Marius Bülter|ST|1993|73|73|GER
#St. Pauli
Nikola Vasilj|GK|1995|76|76|BIH
Eric Smith|DC/DM|1997|76|76|SWE
Hauke Wahl|DC|1994|74|74|GER
Karol Mets|DC|1993|72|72|EST
Manolis Saliakas|DR|1996|73|73|GRE
Louis Oppie|DL|2002|70|75|GER
Jackson Irvine|MC|1993|75|75|AUS
Joel Chima Fujita|DM|2002|73|78|JPN
Danel Sinani|AMC|1997|73|73|LUX
Andréas Hountondji|ST|2002|72|76|BEN
Martijn Kaars|ST|1999|72|74|NED
Mathias Pereira Lage|AML|1996|72|72|POR
#Heidenheim
Diant Ramaj|GK|2001|74|79|GER
Patrick Mainka|DC|1994|74|74|GER
Benedikt Gimber|DC|1997|73|73|GER
Omar Traoré|DR|1998|72|72|GER
Jonas Föhrenbach|DL|1996|71|71|GER
Jan Schöppner|DM|1999|73|73|GER
Niklas Dorsch|MC|1998|74|74|GER
Eren Dinkçi|AMR|2001|73|75|GER
Mathias Honsak|AML|1996|72|72|AUT
Budu Zivzivadze|ST|1994|73|73|GEO
Marvin Pieringer|ST|1999|72|73|GER
Leonardo Scienza|AML|1998|72|73|BRA
#Inter
Yann Sommer|GK|1988|84|84|SUI
Josep Martínez|GK|1998|76|79|ESP
Alessandro Bastoni|DC|1999|86|86|ITA
Francesco Acerbi|DC|1988|80|80|ITA
Stefan de Vrij|DC|1992|80|80|NED
Yann Bisseck|DC|2000|80|83|GER
Manuel Akanji|DC|1995|83|83|SUI
Denzel Dumfries|WBR|1996|83|83|NED|pac88
Federico Dimarco|WBL|1997|85|85|ITA|cro89
Carlos Augusto|WBL/DC|1999|78|78|BRA
Hakan Çalhanoğlu|DM|1994|85|85|TUR|pas89 set90 lon88
Nicolò Barella|MC|1997|86|86|ITA|wor92
Henrikh Mkhitaryan|MC|1989|80|80|ARM
Davide Frattesi|MC|1999|80|81|ITA
Piotr Zieliński|MC|1994|80|80|POL
Petar Sučić|MC|2003|76|84|CRO
Lautaro Martínez|ST|1997|88|88|ARG|fin89
Marcus Thuram|ST|1997|84|85|FRA|str86 pac86
Ange-Yoan Bonny|ST|2003|75|82|FRA
Francesco Pio Esposito|ST|2005|72|84|ITA
#Juventus
Michele Di Gregorio|GK|1997|82|83|ITA
Mattia Perin|GK|1992|76|76|ITA
Gleison Bremer|DC|1997|85|85|BRA
Pierre Kalulu|DC/DR|2000|80|81|FRA
Federico Gatti|DC|1998|78|78|ITA
Lloyd Kelly|DC|1998|75|75|ENG
Juan Cabal|DL|2001|74|79|COL
Andrea Cambiaso|DL/DR|2000|81|83|ITA
Manuel Locatelli|DM|1998|81|81|ITA
Khéphren Thuram|MC|2001|81|84|FRA
Teun Koopmeiners|MC/AMC|1998|81|81|NED
Weston McKennie|MC|1998|78|78|USA
Kenan Yıldız|AML|2005|83|89|TUR|dri87
Francisco Conceição|AMR|2002|81|85|POR|dri87
Edon Zhegrova|AMR|1999|79|80|KOS
Dušan Vlahović|ST|2000|81|82|SRB
Jonathan David|ST|2000|83|84|CAN
Loïs Openda|ST|2000|80|81|BEL
Fabio Miretti|MC|2003|73|78|ITA
#Napoli
Alex Meret|GK|1997|80|80|ITA
Vanja Milinković-Savić|GK|1997|79|79|SRB
Amir Rrahmani|DC|1994|81|81|KOS
Alessandro Buongiorno|DC|1999|82|84|ITA
Sam Beukema|DC|1998|80|81|NED
Juan Jesus|DC|1991|74|74|BRA
Giovanni Di Lorenzo|DR|1993|82|82|ITA
Mathías Olivera|DL|1997|78|78|URU
Leonardo Spinazzola|DL|1993|76|76|ITA
Stanislav Lobotka|DM|1994|83|83|SVK
Kevin De Bruyne|AMC|1991|85|85|BEL|pas91 vis93
Scott McTominay|MC|1996|85|85|SCO|otb86
Frank Anguissa|MC|1995|82|82|CMR
Billy Gilmour|MC|2001|77|80|SCO
Matteo Politano|AMR|1993|79|79|ITA
David Neres|AMR/AML|1997|79|79|BRA
Noa Lang|AML|1999|78|79|NED
Romelu Lukaku|ST|1993|81|81|BEL|str92
Rasmus Højlund|ST|2003|78|84|DEN
Lorenzo Lucca|ST|2000|76|79|ITA
#AC Milan
Mike Maignan|GK|1995|86|86|FRA
Pietro Terracciano|GK|1990|72|72|ITA
Fikayo Tomori|DC|1997|80|80|ENG
Matteo Gabbia|DC|1999|78|79|ITA
Strahinja Pavlović|DC|2001|79|81|SRB
Koni De Winter|DC|2002|76|80|BEL
Pervis Estupiñán|DL|1998|78|78|ECU
Davide Bartesaghi|DL|2005|71|80|ITA
Alexis Saelemaekers|DR/AMR|1999|78|79|BEL
Zachary Athekame|DR|2004|72|79|SUI
Luka Modrić|MC|1985|81|81|CRO|pas89 vis89
Youssouf Fofana|DM|1999|80|81|FRA
Adrien Rabiot|MC|1995|82|82|FRA
Ruben Loftus-Cheek|MC|1996|77|77|ENG
Ardon Jashari|DM|2002|78|84|SUI
Samuele Ricci|DM|2001|78|81|ITA
Christian Pulisic|AMR/AML|1998|84|84|USA|dri86
Rafael Leão|AML|1999|85|86|POR|pac93 dri89
Christopher Nkunku|AMC/ST|1997|80|80|FRA
Santiago Giménez|ST|2001|78|81|MEX
#Atalanta
Marco Carnesecchi|GK|2000|81|85|ITA
Isak Hien|DC|1999|79|81|SWE
Berat Djimsiti|DC|1993|77|77|ALB
Sead Kolašinac|DC|1993|76|76|BIH
Odilon Kossounou|DC|2001|77|79|CIV
Giorgio Scalvini|DC|2003|77|85|ITA
Davide Zappacosta|WBR|1992|76|76|ITA
Raoul Bellanova|WBR|2000|77|79|ITA
Nicola Zalewski|WBL|2002|75|78|POL
Marten de Roon|DM|1991|79|79|NED
Éderson|MC|1999|82|83|BRA
Mario Pašalić|MC/AMC|1995|78|78|CRO
Charles De Ketelaere|AMC|2001|82|84|BEL
Lazar Samardžić|AMC|2002|76|79|SRB
Ademola Lookman|AML/ST|1997|84|84|NGA
Nikola Krstović|ST|2000|77|80|MNE
Gianluca Scamacca|ST|1999|78|79|ITA
Kamaldeen Sulemana|AML|2002|74|77|GHA
#Roma
Mile Svilar|GK|1999|83|85|SRB
Gianluca Mancini|DC|1996|80|80|ITA
Evan Ndicka|DC|1999|80|81|CIV
Mario Hermoso|DC|1995|77|77|ESP
Zeki Çelik|DR|1997|76|76|TUR
Wesley|DR|2003|76|82|BRA
Angeliño|DL|1997|78|78|ESP
Konstantinos Tsimikas|DL|1996|76|76|GRE
Bryan Cristante|DM|1995|78|78|ITA
Manu Koné|MC|2001|81|84|FRA
Niccolò Pisilli|MC|2004|72|80|ITA
Neil El Aynaoui|MC|2001|76|80|MAR
Lorenzo Pellegrini|AMC|1996|78|78|ITA
Paulo Dybala|AMC/AMR|1993|82|82|ARG|tec89
Matías Soulé|AMR|2003|78|84|ARG
Stephan El Shaarawy|AML|1992|74|74|ITA
Evan Ferguson|ST|2004|75|81|IRL
Artem Dovbyk|ST|1997|79|79|UKR
Leon Bailey|AMR|1997|76|76|JAM
#Lazio
Ivan Provedel|GK|1994|80|80|ITA
Alessio Romagnoli|DC|1995|79|79|ITA
Mario Gila|DC|2000|79|82|ESP
Adam Marušić|DR|1992|76|76|MNE
Nuno Tavares|DL|2000|77|79|POR
Manuel Lazzari|DR|1993|74|74|ITA
Nicolò Rovella|DM|2001|79|82|ITA
Matteo Guendouzi|MC|1999|79|79|FRA
Matías Vecino|MC|1991|74|74|URU
Mattia Zaccagni|AML|1995|80|80|ITA
Gustav Isaksen|AMR|2001|76|78|DEN
Pedro|AMR|1987|74|74|ESP
Boulaye Dia|ST|1996|77|77|SEN
Valentín Castellanos|ST|1998|78|78|ARG
Tijjani Noslin|ST|1999|74|75|NED
#Bologna
Łukasz Skorupski|GK|1991|79|79|POL
Jhon Lucumí|DC|1998|79|80|COL
Martin Vitík|DC|2003|74|80|CZE
Nicolò Casale|DC|1998|75|75|ITA
Juan Miranda|DL|2000|76|77|ESP
Emil Holm|DR|2000|76|77|SWE
Remo Freuler|DM|1992|78|78|SUI
Lewis Ferguson|MC|1999|79|80|SCO
Tommaso Pobega|MC|1999|75|76|ITA
Nikola Moro|MC|1998|75|75|CRO
Jens Odgaard|AMC|1999|76|77|DEN
Riccardo Orsolini|AMR|1997|80|80|ITA
Jonathan Rowe|AML|2003|74|80|ENG
Federico Bernardeschi|AMR|1994|75|75|ITA
Santiago Castro|ST|2004|76|84|ARG
Thijs Dallinga|ST|2000|74|76|NED
Ciro Immobile|ST|1990|74|74|ITA
#Fiorentina
David de Gea|GK|1990|83|83|ESP
Pablo Marí|DC|1993|76|76|ESP
Luca Ranieri|DC|1999|76|77|ITA
Marin Pongračić|DC|1997|76|76|CRO
Dodô|DR|1998|78|78|BRA
Robin Gosens|WBL|1994|78|78|GER
Fabiano Parisi|WBL|2000|74|76|ITA
Rolando Mandragora|MC|1997|77|77|ITA
Nicolò Fagioli|MC|2001|77|80|ITA
Simon Sohm|MC|2001|75|77|SUI
Albert Guðmundsson|AMC/ST|1997|79|79|ISL
Moise Kean|ST|2000|82|83|ITA|pac87
Edin Džeko|ST|1986|76|76|BIH
Roberto Piccoli|ST|2001|75|78|ITA
#Como
Jean Butez|GK|1995|77|77|FRA
Marc-Oliver Kempf|DC|1995|76|76|GER
Diego Carlos|DC|1993|76|76|BRA
Jacobo Ramón|DC|2005|72|80|ESP
Álex Valle|DL|2004|74|79|ESP
Ivan Smolčić|DR|2000|73|75|CRO
Máximo Perrone|DM|2003|76|81|ARG
Sergi Roberto|MC|1992|74|74|ESP
Lucas da Cunha|MC|2001|76|79|FRA
Nico Paz|AMC|2004|81|88|ARG|vis86 tec87
Martin Baturina|AMC|2003|77|84|CRO
Jesús Rodríguez|AML|2005|74|84|ESP
Jayden Addai|AMR|2005|71|80|NED
Assane Diao|AML|2005|75|83|SEN
Álvaro Morata|ST|1992|76|76|ESP
Tasos Douvikas|ST|1999|74|76|GRE
#Torino
Franco Israel|GK|2000|74|78|URU
Alberto Paleari|GK|1992|72|72|ITA
Guillermo Maripán|DC|1994|76|76|CHI
Saúl Coco|DC|1998|75|76|ESP
Ardian Ismajli|DC|1996|74|74|ALB
Marcus Pedersen|DR|2000|73|75|NOR
Valentino Lazaro|DR|1996|73|73|AUT
Cristiano Biraghi|DL|1992|73|73|ITA
Kristjan Asllani|MC|2002|75|78|ALB
Ivan Ilić|MC|2001|76|78|SRB
Nikola Vlašić|AMC|1997|77|77|CRO
Che Adams|ST|1996|76|76|SCO
Giovanni Simeone|ST|1995|75|75|ARG
Duván Zapata|ST|1991|75|75|COL
Cyril Ngonge|AMR|2000|74|76|BEL
#Udinese
Maduka Okoye|GK|1999|76|78|NGA
Thomas Kristensen|DC|2002|74|79|DEN
Christian Kabasele|DC|1991|73|73|BEL
Oumar Solet|DC|2000|77|80|FRA
Kingsley Ehizibue|DR|1995|73|73|NED
Hassane Kamara|DL|1994|74|74|CIV
Jesper Karlström|DM|1995|75|75|SWE
Jurgen Ekkelenkamp|MC|2000|75|77|NED
Sandi Lovrić|MC|1998|75|75|SVN
Arthur Atta|MC|2003|73|80|FRA
Nicolò Zaniolo|AMC/AMR|1999|75|76|ITA
Keinan Davis|ST|1998|74|74|ENG
Iker Bravo|ST|2005|70|80|ESP
#Genoa
Justin Bijlow|GK|1998|76|77|NED
Nicola Leali|GK|1993|74|74|ITA
Johan Vásquez|DC|1998|78|79|MEX
Leo Østigård|DC|1999|75|76|NOR
Aarón Martín|DL|1997|76|76|ESP
Brooke Norton-Cuffy|DR|2004|73|79|ENG
Morten Frendrup|DM|2001|78|80|DEN
Morten Thorsby|MC|1996|74|74|NOR
Ruslan Malinovskyi|AMC|1993|76|76|UKR
Junior Messias|AMR|1991|73|73|BRA
Lorenzo Colombo|ST|2002|74|77|ITA
Vitinha|ST|2000|74|75|POR
Jeff Ekhator|ST|2006|68|80|ITA
#Cagliari
Elia Caprile|GK|2001|76|81|ITA
Yerry Mina|DC|1994|75|75|COL
Sebastiano Luperto|DC|1996|74|74|ITA
Gabriele Zappa|DR|1999|73|74|ITA
Adam Obert|DL|2002|71|75|SVK
Michel Adopo|MC|2000|74|76|FRA
Alessandro Deiola|MC|1995|72|72|ITA
Matteo Prati|DM|2003|72|78|ITA
Gianluca Gaetano|AMC|2000|75|77|ITA
Zito Luvumbo|AML|2002|74|78|ANG
Sebastiano Esposito|ST|2002|74|77|ITA
Andrea Belotti|ST|1993|72|72|ITA
#Sassuolo
Arijanet Muric|GK|1998|76|77|KOS
Jay Idzes|DC|2000|75|77|NED
Tarik Muharemović|DC|2003|72|78|BIH
Josh Doig|DL|2002|73|77|SCO
Sebastian Walukiewicz|DR|2000|73|74|POL
Kristian Thorstvedt|MC|1999|75|76|NOR
Daniel Boloca|MC|1998|73|74|ROU
Nemanja Matić|DM|1988|74|74|SRB
Armand Laurienté|AML|1998|78|78|FRA
Domenico Berardi|AMR|1994|79|79|ITA
Andrea Pinamonti|ST|1999|76|76|ITA
Walid Cheddira|ST|1998|73|73|MAR
#Parma
Zion Suzuki|GK|2002|77|83|JPN
Alessandro Circati|DC|2003|73|80|AUS
Mariano Troilo|DC|2003|71|78|ARG
Enrico Delprato|DR|1999|74|75|ITA
Emanuele Valeri|DL|1998|74|74|ITA
Adrián Bernabé|MC|2001|76|79|ESP
Nahuel Estévez|DM|1995|73|73|ARG
Mandela Keita|DM|2002|72|77|BEL
Mateo Pellegrino|ST|2001|74|77|ARG
Gabriel Strefezza|AML|1997|73|73|BRA
Pontus Almqvist|AMR|1999|72|73|SWE
Patrick Cutrone|ST|1998|73|73|ITA
#Lecce
Wladimiro Falcone|GK|1995|78|78|ITA
Kialonda Gaspar|DC|1997|74|74|ANG
Tiago Gabriel|DC|2004|70|78|POR
Danilo Veiga|DR|2002|71|76|POR
Antonino Gallo|DL|2000|74|75|ITA
Ylber Ramadani|DM|1996|74|74|ALB
Lassana Coulibaly|MC|1996|74|74|MLI
Medon Berisha|MC|2003|70|76|ALB
Lameck Banda|AML|2001|74|76|ZAM
Santiago Pierotti|AMR|2001|73|76|ARG
Nikola Štulić|ST|2001|72|76|SRB
Riccardo Sottil|AML|1999|73|73|ITA
#Hellas Verona
Lorenzo Montipò|GK|1996|76|76|ITA
Victor Nelsson|DC|1998|74|74|DEN
Nicolás Valentini|DC|2001|72|77|ARG
Martin Frese|DL|1998|72|72|DEN
Rafik Belghali|DR|2002|72|77|ALG
Suat Serdar|MC|1997|74|74|GER
Abdou Harroui|MC|1998|72|72|MAR
Roberto Gagliardini|MC|1994|73|73|ITA
Giovane|AMR|2003|72|78|BRA
Gift Orban|ST|2002|74|78|NGA
Amin Sarr|ST|2001|73|76|SWE
#Cremonese
Emil Audero|GK|1997|75|75|ITA
Federico Baschirotto|DC|1996|74|74|ITA
Matteo Bianchetti|DC|1993|72|72|ITA
Filippo Terracciano|DR|2003|72|76|ITA
Giuseppe Pezzella|DL|1997|72|72|ITA
Alberto Grassi|MC|1995|72|72|ITA
Michele Collocolo|MC|1999|72|73|ITA
Warren Bondo|MC|2003|72|78|FRA
Franco Vázquez|AMC|1989|73|73|ARG
Jamie Vardy|ST|1987|76|76|ENG|fin85
Federico Bonazzoli|ST|1997|73|73|ITA
#Pisa
Adrián Semper|GK|1998|72|73|ESP
Antonio Caracciolo|DC|1990|70|70|ITA
Arturo Calabresi|DC|1996|71|71|ITA
Samuele Angori|WBL|2003|70|77|ITA
Idrissa Touré|WBR|1998|72|72|GER
Marius Marin|DM|1998|73|73|ROU
Michel Aebischer|MC|1997|74|74|SUI
Matteo Tramoni|AMC|2000|72|74|FRA
M'Bala Nzola|ST|1996|73|73|ANG
Stefano Moreo|ST|1993|70|70|ITA
Henrik Meister|ST|2003|69|77|DEN
#Paris Saint-Germain
Lucas Chevalier|GK|2001|82|87|FRA
Matvey Safonov|GK|1999|78|80|RUS
Marquinhos|DC|1994|85|85|BRA
Willian Pacho|DC|2001|84|87|ECU
Illia Zabarnyi|DC|2002|81|85|UKR
Lucas Beraldo|DC|2003|77|82|BRA
Achraf Hakimi|DR|1998|87|87|MAR|pac93 cro86
Nuno Mendes|DL|2002|86|89|POR|pac91
Lucas Hernández|DL/DC|1996|80|80|FRA
Vitinha|MC|2000|88|89|POR|pas91 vis89
João Neves|MC|2004|86|91|POR|wor92 sta92
Fabián Ruiz|MC|1996|84|84|ESP
Warren Zaïre-Emery|MC|2006|79|88|FRA
Lee Kang-in|AMC/AMR|2001|79|81|KOR
Senny Mayulu|MC|2006|72|84|FRA
Khvicha Kvaratskhelia|AML|2001|87|89|GEO|dri91
Désiré Doué|AMR/AML|2005|85|92|FRA|dri89
Ousmane Dembélé|ST/AMR|1997|89|89|FRA|dri90 pac91 fin86
Bradley Barcola|AML|2002|83|87|FRA|pac93
Gonçalo Ramos|ST|2001|80|82|POR
Ibrahim Mbaye|AML|2008|68|86|FRA
#Marseille
Gerónimo Rulli|GK|1992|81|81|ARG
Leonardo Balerdi|DC|1999|80|81|ARG
Benjamin Pavard|DC/DR|1996|80|80|FRA
Nayef Aguerd|DC|1996|79|79|MAR
CJ Egan-Riley|DC|2003|72|79|ENG
Facundo Medina|DC/DL|1999|78|79|ARG
Emerson Palmieri|DL|1994|75|75|ITA
Amir Murillo|DR|1996|74|74|PAN
Pierre-Emile Højbjerg|DM|1995|81|81|DEN
Geoffrey Kondogbia|DM|1993|75|75|FRA
Angel Gomes|MC|2000|77|78|ENG
Matt O'Riley|MC|2000|78|79|DEN
Mason Greenwood|AMR|2001|83|85|ENG|fin86
Amine Gouiri|ST/AML|2000|80|81|ALG
Igor Paixão|AML|2000|78|80|BRA
Timothy Weah|AMR/DR|2000|76|77|USA
Pierre-Emerick Aubameyang|ST|1989|79|79|GAB
#Monaco
Philipp Köhn|GK|1998|76|78|SUI
Lukáš Hrádecký|GK|1989|78|78|FIN
Thilo Kehrer|DC|1996|77|77|GER
Mohammed Salisu|DC|1999|77|78|GHA
Eric Dier|DC|1994|77|77|ENG
Christian Mawissa|DC|2005|72|82|FRA
Vanderson|DR|2001|79|82|BRA
Caio Henrique|DL|1997|77|77|BRA
Denis Zakaria|DM|1996|80|80|SUI
Lamine Camara|MC|2004|78|85|SEN
Aleksandr Golovin|AMC|1996|78|78|RUS
Paul Pogba|MC|1993|76|76|FRA
Maghnes Akliouche|AMR|2002|80|85|FRA
Takumi Minamino|AMC|1995|78|78|JPN
Ansu Fati|AML|2002|76|78|ESP
Folarin Balogun|ST|2001|79|82|USA
Mika Biereth|ST|2003|77|82|DEN
#Lyon
Dominik Greif|GK|1997|77|77|SVK
Moussa Niakhaté|DC|1996|78|78|SEN
Clinton Mata|DC|1992|75|75|ANG
Nicolás Tagliafico|DL|1992|77|77|ARG
Ainsley Maitland-Niles|DR|1997|74|74|ENG
Tanner Tessmann|DM|2001|75|78|USA
Corentin Tolisso|MC|1994|78|78|FRA
Orel Mangala|DM|1998|76|76|BEL
Pavel Šulc|AMC|2000|77|79|CZE
Malick Fofana|AML|2005|78|86|BEL|pac90
Ernest Nuamah|AMR|2003|74|80|GHA
Afonso Moreira|AML|2005|71|80|POR
Martín Satriano|ST|2001|74|76|URU
#Lille
Berke Özer|GK|2000|76|80|TUR
Chancel Mbemba|DC|1994|78|78|COD
Alexsandro|DC|1999|78|80|BRA
Nathan Ngoy|DC|2003|74|80|BEL
Thomas Meunier|DR|1991|75|75|BEL
Aïssa Mandi|DC|1991|74|74|ALG
Romain Perraud|DL|1997|75|75|FRA
Benjamin André|DM|1990|77|77|FRA
Ayyoub Bouaddi|MC|2007|74|88|FRA
Nabil Bentaleb|MC|1994|75|75|ALG
Hákon Arnar Haraldsson|AMC|2003|78|83|ISL
Osame Sahraoui|AML|2001|75|78|NOR
Hamza Igamane|ST|2002|75|81|MAR
Olivier Giroud|ST|1986|74|74|FRA
Matías Fernández-Pardo|AMR|2005|74|83|BEL
Félix Correia|AMR|2001|74|76|POR
#Nice
Yehvann Diouf|GK|1999|75|78|FRA
Dante|DC|1983|73|73|BRA
Jonathan Clauss|DR|1992|77|77|FRA
Melvin Bard|DL|2000|76|78|FRA
Antoine Mendy|DC|2004|72|79|FRA
Hicham Boudaoui|MC|1999|76|77|ALG
Morgan Sanson|MC|1994|74|74|FRA
Tanguy Ndombélé|MC|1996|74|74|FRA
Charles Vanhoutte|DM|1998|74|74|BEL
Sofiane Diop|AML|2000|78|79|MAR
Jérémie Boga|AML|1997|76|76|CIV
Mohamed-Ali Cho|AMR|2004|74|80|FRA
Terem Moffi|ST|1999|76|76|NGA
#Lens
Robin Risser|GK|2004|74|82|FRA
Jonathan Gradit|DC|1992|74|74|FRA
Malang Sarr|DC|1999|75|75|FRA
Samson Baidoo|DC|2004|73|81|AUT
Ruben Aguilar|DR|1993|73|73|FRA
Matthieu Udol|DL|1996|73|73|FRA
Adrien Thomasson|MC|1993|76|76|FRA
Andy Diouf|MC|2003|76|82|FRA
Mamadou Sangaré|MC|2002|73|78|MLI
Florian Thauvin|AMR|1993|77|77|FRA
Wesley Saïd|ST|1995|75|75|FRA
Odsonne Édouard|ST|1998|75|75|FRA
Allan Saint-Maximin|AML|1997|76|76|FRA
#Rennes
Brice Samba|GK|1994|80|80|FRA
Lilian Brassier|DC|1999|75|76|FRA
Jérémy Jacquet|DC|2005|72|82|FRA
Anthony Rouault|DC|2001|74|77|FRA
Przemysław Frankowski|DR|1995|75|75|POL
Quentin Merlin|DL|2002|74|78|FRA
Valentin Rongier|MC|1994|76|76|FRA
Seko Fofana|MC|1995|77|77|CIV
Mahdi Camara|DM|1998|74|74|FRA
Ludovic Blas|AMC|1997|77|77|FRA
Esteban Lepaul|ST|2000|75|78|FRA
Breel Embolo|ST|1997|77|77|SUI
Mousa Al-Taamari|AMR|1997|76|76|JOR
#Strasbourg
Mike Penders|GK|2005|72|84|BEL
Guéla Doué|DR|2002|75|80|CIV
Mamadou Sarr|DC|2005|73|83|FRA
Abakar Sylla|DC|2002|74|80|CIV
Ben Chilwell|DL|1996|75|75|ENG
Valentín Barco|DL/MC|2004|75|82|ARG
Félix Lemaréchal|MC|2003|73|78|FRA
Kendry Páez|AMC|2007|71|85|ECU
Diego Moreira|AML|2004|76|82|BEL
Sebastian Nanasi|AMR|2002|74|79|SWE
Emanuel Emegha|ST|2003|76|82|NED
Joaquín Panichelli|ST|2002|73|79|ARG
Julio Enciso|AMC|2004|76|83|PAR
#Brest
Grégoire Coudert|GK|1999|73|76|FRA
Brendan Chardonnet|DC|1994|75|75|FRA
Soumaïla Coulibaly|DC|2003|73|78|FRA
Kenny Lala|DR|1991|73|73|FRA
Massadio Haïdara|DL|1992|72|72|FRA
Hugo Magnetti|MC|1998|75|75|FRA
Edimilson Fernandes|MC|1996|74|74|SUI
Romain Del Castillo|AMR|1996|76|76|FRA
Kamory Doumbia|AMC|2003|74|79|MLI
Ludovic Ajorque|ST|1994|75|75|FRA
#Toulouse
Guillaume Restes|GK|2005|76|84|FRA
Charlie Cresswell|DC|2002|74|78|ENG
Mark McKenzie|DC|1999|74|75|USA
Rasmus Nicolaisen|DC|1997|74|74|DEN
Warren Kamanzi|DR|2000|72|74|NOR
Aron Dønnum|AML|1998|75|75|NOR
Cristian Cásseres Jr.|MC|2000|75|76|VEN
Vincent Sierro|MC|1995|74|74|SUI
Yann Gboho|AMR|2001|74|77|FRA
Frank Magri|ST|1999|74|76|CMR
Santiago Hidalgo|ST|2005|70|80|ARG
#Nantes
Anthony Lopes|GK|1990|78|78|POR
Nicolas Pallois|DC|1987|72|72|FRA
Chidozie Awaziem|DC|1997|73|73|NGA
Kelvin Amian|DR|1998|72|72|FRA
Nicolas Cozza|DL|1999|72|73|FRA
Pedro Chirivella|DM|1997|74|74|ESP
Johann Lepenant|MC|2002|74|78|FRA
Francis Coquelin|DM|1991|72|72|FRA
Matthis Abline|ST|2003|76|82|FRA
Mostafa Mohamed|ST|1997|74|74|EGY
#Paris FC
Kevin Trapp|GK|1990|79|79|GER
Otávio|DC|2002|74|78|BRA
Moustapha Mbow|DC|2000|72|74|SEN
Tuomas Ollila|DL|2000|71|73|FIN
Maxime López|MC|1997|76|76|FRA
Ilan Kebbal|AMC|1998|77|77|ALG
Pierre Lees-Melou|MC|1993|74|74|FRA
Willem Geubbels|ST|2001|73|76|FRA
Jean-Philippe Krasso|ST|1997|73|73|CIV
Luca Koleosho|AML|2004|72|80|ITA
#Auxerre
Donovan Léon|GK|1992|75|75|FRA
Gabriel Osho|DC|1998|73|73|NGA
Sinaly Diomandé|DC|2001|72|75|CIV
Elisha Owusu|DM|1997|73|73|GHA
Kevin Danois|MC|2004|70|78|FRA
Lassine Sinayoko|ST|1999|75|76|MLI
#Le Havre
Arthur Desmas|GK|1994|73|73|FRA
Gautier Lloris|DC|1995|72|72|FRA
Abdoulaye Touré|MC|1994|73|73|GUI
Rassoul Ndiaye|MC|2001|72|75|SEN
Issa Soumaré|AML|2000|73|75|SEN
Josué Casimir|AMR|2001|72|75|FRA
#Angers
Hervé Koffi|GK|1996|73|73|BFA
Jordan Lefort|DC|1993|71|71|FRA
Himad Abdelli|MC|1999|75|76|ALG
Haris Belkebla|DM|1994|72|72|ALG
Sidiki Chérif|ST|2006|69|82|FRA
Prosper Peter|ST|2006|66|78|NGA
#Lorient
Yvon Mvogo|GK|1994|74|74|SUI
Montassar Talbi|DC|1998|74|74|TUN
Laurent Abergel|DM|1993|73|73|FRA
Pablo Pagis|AMR|2002|72|76|FRA
Mohamed Bamba|ST|2001|73|76|CIV
Tosin Aiyegun|AML|1998|72|73|BEN
#Metz
Jonathan Fischer|GK|1999|70|74|DEN
Koffi Kouao|DR|1998|71|72|CIV
Gauthier Hein|AMC|1996|73|73|FRA
Habib Diallo|ST|1995|74|74|SEN
Cheikh Sabaly|AML|1999|71|72|SEN
Boubacar Traoré|DM|2001|70|75|MLI
#PSV
Walter Benítez|GK|1993|78|78|ARG
Matej Kovář|GK|2000|76|80|CZE
Jerdy Schouten|DM/DC|1997|79|79|NED
Ryan Flamingo|DC|2002|76|81|NED
Armando Obispo|DC|1999|74|75|NED
Sergiño Dest|DR|2000|77|78|USA
Mauro Júnior|DL|1999|74|74|BRA
Anass Salah-Eddine|DL|2002|72|77|MAR
Joey Veerman|MC|1998|80|80|NED|pas87
Guus Til|AMC|1997|77|77|NED
Ismael Saibari|AMC|2001|80|83|MAR
Ivan Perišić|AML|1989|77|77|CRO
Couhaib Driouech|AMR|2002|76|80|MAR
Ricardo Pepi|ST|2003|76|81|USA
Dennis Man|AMR|1998|75|75|ROU
#Ajax
Vítězslav Jaroš|GK|2001|75|80|CZE
Remko Pasveer|GK|1983|71|71|NED
Josip Šutalo|DC|2000|78|80|CRO
Youri Baas|DC/DL|2003|76|82|NED
Ko Itakura|DC/DM|1997|78|78|JPN
Anton Gaaei|DR|2002|75|79|DEN
Lucas Rosa|DR|2000|73|76|BRA
Davy Klaassen|MC|1993|74|74|NED
Kenneth Taylor|MC|2002|78|82|NED
Youri Regeer|MC|2003|73|78|NED
Oscar Gloukh|AMC|2004|76|83|ISR
Mika Godts|AML|2005|76|84|BEL
Steven Berghuis|AMR|1991|76|76|NED
Wout Weghorst|ST|1992|75|75|NED
Kasper Dolberg|ST|1997|76|76|DEN
#Feyenoord
Timon Wellenreuther|GK|1996|76|76|GER
Gernot Trauner|DC|1992|77|77|AUT
Tsuyoshi Watanabe|DC|1997|75|75|JPN
Jordan Bos|DL|2002|74|79|AUS
Givairo Read|DR|2006|71|81|NED
Quinten Timber|MC|2001|78|81|NED
Hwang In-beom|MC|1996|78|78|KOR
Sem Steijn|AMC|2001|76|80|NED
Luciano Valente|AMC|2003|75|80|NED
Anis Hadj Moussa|AMR|2002|77|81|ALG
Gonçalo Borges|AML|2001|74|76|POR
Ayase Ueda|ST|1998|77|77|JPN
#AZ
Rome-Jayden Owusu-Oduro|GK|2004|73|81|NED
Wouter Goes|DC|2004|74|80|NED
Alexandre Penetra|DC|2001|73|77|POR
Seiya Maikuma|DR|1997|73|73|JPN
Sven Mijnans|AMC|2000|77|79|NED
Jordy Clasie|DM|1991|74|74|NED
Kees Smit|MC|2006|72|86|NED
Ruben van Bommel|AML|2004|72|80|NED
Troy Parrott|ST|2002|75|78|IRL
Mexx Meerdink|ST|2003|71|77|NED
#FC Twente
Lars Unnerstall|GK|1990|76|76|GER
Mees Hilgers|DC|2001|76|80|NED
Michel Vlap|AMC|1997|74|74|NED
Sam Lammers|ST|1997|73|73|NED
Ricky van Wolfswinkel|ST|1989|72|72|NED
#Benfica
Anatoliy Trubin|GK|2001|82|86|UKR
Nicolás Otamendi|DC|1988|79|79|ARG
António Silva|DC|2003|80|86|POR
Tomás Araújo|DC|2002|76|81|POR
Amar Dedić|DR|2002|77|81|BIH
Samuel Dahl|DL|2003|74|79|SWE
Fredrik Aursnes|MC/DL|1995|79|79|NOR
Enzo Barrenechea|DM|2001|77|81|ARG
Richard Ríos|MC|2000|79|82|COL
Leandro Barreiro|MC|2000|76|78|LUX
Georgiy Sudakov|AMC|2002|79|84|UKR
Dodi Lukebakio|AMR|1997|79|79|BEL
Andreas Schjelderup|AML|2004|76|83|NOR
Vangelis Pavlidis|ST|1998|81|81|GRE
Franjo Ivanović|ST|2003|74|80|CRO
Gianluca Prestianni|AMR|2006|71|83|ARG
#Sporting CP
Rui Silva|GK|1994|79|79|POR
Ousmane Diomande|DC|2003|81|86|CIV
Gonçalo Inácio|DC|2001|81|83|POR
Zeno Debast|DC|2003|77|83|BEL
Eduardo Quaresma|DC|2002|75|79|POR
Iván Fresneda|DR|2004|73|81|ESP
Maximiliano Araújo|DL|2000|78|79|URU
Morten Hjulmand|DM|1999|82|83|DEN
Hidemasa Morita|MC|1995|78|78|JPN
Daniel Bragança|MC|1999|76|77|POR
Pedro Gonçalves|AMC|1998|81|81|POR
Francisco Trincão|AMR|1999|82|82|POR
Geovany Quenda|AMR|2007|76|88|POR
Geny Catamo|AMR|2001|75|78|MOZ
Luis Suárez|ST|1997|79|79|COL
Fotis Ioannidis|ST|2000|76|78|GRE
#Porto
Diogo Costa|GK|1999|84|86|POR
Jan Bednarek|DC|1996|77|77|POL
Jakub Kiwior|DC|2000|78|80|POL
Nehuén Pérez|DC|2000|76|78|ARG
Martim Fernandes|DR|2006|74|84|POR
Alberto Costa|DR|2003|74|80|POR
Francisco Moura|DL|1999|76|77|POR
Alan Varela|DM|2001|79|82|ARG
Victor Froholdt|MC|2006|73|85|DEN
Rodrigo Mora|AMC|2007|76|89|POR
Gabri Veiga|MC|2002|79|83|ESP
Pepê|AMR|1997|78|78|BRA
William Gomes|AML|2006|73|84|BRA
Borja Sainz|AML|2001|76|78|ESP
Samu Aghehowa|ST|2004|80|88|ESP|str88
Luuk de Jong|ST|1990|75|75|NED
Deniz Gül|ST|2004|72|79|SWE
#Braga
Lukáš Horníček|GK|2002|74|80|CZE
Sikou Niakaté|DC|1999|75|76|MLI
Bright Arrey-Mbi|DC|2003|73|78|GER
Víctor Gómez|DR|2000|74|75|ESP
Vitor Carvalho|DM|1997|75|75|BRA
João Moutinho|MC|1986|73|73|POR
Ricardo Horta|AML|1994|79|79|POR
Rodrigo Zalazar|AMC|1999|77|78|URU
Roger Fernandes|AMR|2005|74|82|POR
Fran Navarro|ST|1998|74|74|ESP
Amine El Ouazzani|ST|2001|73|76|MAR
#Celtic
Kasper Schmeichel|GK|1986|78|78|DEN
Cameron Carter-Vickers|DC|1997|79|79|USA
Liam Scales|DC|1998|74|75|IRL
Auston Trusty|DC|1998|74|75|USA
Alistair Johnston|DR|1998|76|77|CAN
Kieran Tierney|DL|1997|76|76|SCO
Callum McGregor|MC|1993|78|78|SCO
Arne Engels|MC|2003|76|82|BEL
Reo Hatate|MC|1997|78|78|JPN
Paulo Bernardo|MC|2002|74|78|POR
Daizen Maeda|AML|1997|80|80|JPN|pac90 wor93
Benjamin Nygren|AMR|2001|75|77|SWE
Kelechi Iheanacho|ST|1996|74|74|NGA
Adam Idah|ST|2001|74|76|IRL
James Forrest|AMR|1991|72|72|SCO
#Rangers
Jack Butland|GK|1993|77|77|ENG
Liam Kelly|GK|1996|71|71|SCO
John Souttar|DC|1996|74|74|SCO
Robin Pröpper|DC|1993|73|73|NED
Emmanuel Fernandez|DC|2001|71|76|ENG
James Tavernier|DR|1991|75|75|ENG|set85
Max Aarons|DR|2000|73|75|ENG
Jefté|DL|2003|72|76|BRA
Nicolas Raskin|MC|2001|76|79|BEL
Mohamed Diomande|MC|2001|76|79|CIV
Connor Barron|MC|2002|72|76|SCO
Thelo Aasgaard|AMC|2002|74|78|NOR
Djeidi Gassama|AML|2003|74|79|FRA
Oliver Antman|AMR|2001|73|76|FIN
Cyriel Dessers|ST|1994|75|75|NGA
Bojan Miovski|ST|1999|74|75|MKD
#Galatasaray
Uğurcan Çakır|GK|1996|80|80|TUR
Davinson Sánchez|DC|1996|79|79|COL
Abdülkerim Bardakcı|DC|1994|77|77|TUR
Wilfried Singo|DC/DR|2000|78|80|CIV
Roland Sallai|DR/AMR|1997|77|77|HUN
Kaan Ayhan|DC|1994|74|74|TUR
Lucas Torreira|DM|1996|80|80|URU
Gabriel Sara|MC|1999|79|80|BRA
İlkay Gündoğan|MC|1990|80|80|GER
Mario Lemina|DM|1993|76|76|GAB
Yunus Akgün|AMR|2000|76|78|TUR
Barış Alper Yılmaz|AML|2000|78|80|TUR
Leroy Sané|AMR|1996|81|81|GER
Victor Osimhen|ST|1998|86|86|NGA|fin87 pac88 hea86
Mauro Icardi|ST|1993|76|76|ARG
#Fenerbahçe
Ederson|GK|1993|84|84|BRA
Dominik Livaković|GK|1995|79|79|CRO
Milan Škriniar|DC|1995|80|80|SVK
Jayden Oosterwolde|DC|2001|76|79|NED
Çağlar Söyüncü|DC|1996|75|75|TUR
Nélson Semedo|DR|1993|77|77|POR
Archie Brown|DL|2002|73|77|ENG
Edson Álvarez|DM|1997|79|79|MEX
Fred|MC|1993|78|78|BRA
İsmail Yüksek|DM|1999|76|77|TUR
Marco Asensio|AMC/AMR|1996|80|80|ESP
Kerem Aktürkoğlu|AML|1998|79|80|TUR
Talisca|AMC|1994|77|77|BRA
Dorgeles Nene|AMR|2002|75|79|MLI
Jhon Durán|ST|2003|79|84|COL
Youssef En-Nesyri|ST|1997|79|79|MAR
#Beşiktaş
Mert Günok|GK|1989|76|76|TUR
Ersin Destanoğlu|GK|2001|73|77|TUR
Felix Uduokhai|DC|1997|74|74|GER
Tiago Djaló|DC|2000|75|76|POR
Gabriel Paulista|DC|1990|73|73|BRA
Jonas Svensson|DR|1993|72|72|NOR
Rıdvan Yılmaz|DL|2001|72|75|TUR
Wilfred Ndidi|DM|1996|78|78|NGA
Orkun Kökçü|MC|2000|80|82|TUR
Rafa Silva|AMC|1993|79|79|POR
Cengiz Ünder|AMR|1997|75|75|TUR
Milot Rashica|AML|1996|74|74|KOS
Tammy Abraham|ST|1997|77|77|ENG
#Trabzonspor
André Onana|GK|1996|80|80|CMR
Stefan Savić|DC|1991|75|75|MNE
Tim Jabol-Folcarelli|MC|1999|72|72|FRA
Ernest Muçi|AMC|2001|74|77|ALB
Edin Višća|AMR|1990|72|72|BIH
Anthony Nwakaeme|AML|1989|72|72|NGA
Paul Onuachu|ST|1994|76|76|NGA|hea88 str90
#Olympiacos
Konstantinos Tzolakis|GK|2002|76|80|GRE
Panagiotis Retsos|DC|1998|74|74|GRE
Lorenzo Pirola|DC|2002|74|78|ITA
Rodinei|DR|1992|74|74|BRA
Francisco Ortega|DL|1999|73|74|ARG
Santiago Hezze|DM|2001|75|78|ARG
Chiquinho|AMC|2000|76|77|POR
Daniel Podence|AML|1995|77|77|POR
Gelson Martins|AMR|1995|77|77|POR
Ayoub El Kaabi|ST|1993|79|79|MAR|fin86
Christos Mouzakitis|MC|2006|70|82|GRE
#PAOK
Jiří Pavlenka|GK|1992|76|76|CZE
Tomasz Kędziora|DC|1994|73|73|POL
Soualiho Meïté|MC|1994|74|74|FRA
Magomed Ozdoev|MC|1992|72|72|RUS
Giannis Konstantelias|AMC|2003|76|84|GRE
Andrija Živković|AMR|1996|77|77|SRB
Taison|AML|1988|71|71|BRA
Fedor Chalov|ST|1998|74|74|RUS
#AEK Athens
Thomas Strakosha|GK|1995|76|76|ALB
Domagoj Vida|DC|1989|72|72|CRO
Orbelín Pineda|AMC|1996|76|76|MEX
Mijat Gaćinović|AMC|1995|74|74|SRB
Luka Jović|ST|1997|74|74|SRB
Zini|ST|2001|72|76|ANG
#Panathinaikos
Alban Lafont|GK|1999|78|79|FRA
Erik Palmer-Brown|DC|1997|73|73|USA
Tonny Vilhena|MC|1995|73|73|NED
Facundo Pellistri|AMR|2001|75|78|URU
Anastasios Bakasetas|AMC|1993|75|75|GRE
Karol Świderski|ST|1997|74|74|POL
#Club Brugge
Simon Mignolet|GK|1988|77|77|BEL
Nordin Jackers|GK|1997|74|75|BEL
Joel Ordóñez|DC|2004|76|83|ECU
Brandon Mechele|DC|1993|75|75|BEL
Joaquin Seys|DR|2005|72|80|BEL
Bjorn Meijer|DL|2003|74|78|NED
Hans Vanaken|AMC|1992|78|78|BEL
Raphael Onyedika|DM|2001|77|80|NGA
Aleksandar Stanković|DM|2005|72|82|SRB
Christos Tzolis|AML|2002|79|82|GRE
Hugo Vetlesen|MC|2000|74|76|NOR
Carlos Forbs|AMR|2004|75|81|POR
Nicolò Tresoldi|ST|2004|73|80|GER
Romeo Vermant|ST|2004|72|79|BEL
#Anderlecht
Colin Coosemans|GK|1992|74|74|BEL
Jan-Carlo Simić|DC|2005|72|80|SRB
Ludwig Augustinsson|DL|1994|72|72|SWE
Thomas Foket|DR|1994|72|72|BEL
Mats Rits|DM|1993|73|73|BEL
Yari Verschaeren|AMC|2001|75|77|BEL
Nathan De Cat|MC|2008|67|84|BEL
Mario Stroeykens|AMC|2004|73|80|BEL
Thorgan Hazard|AML|1993|73|73|BEL
Adriano Bertaccini|ST|2004|70|78|BEL
#Union SG
Kjell Scherpen|GK|2000|74|77|NED
Christian Burgess|DC|1991|74|74|ENG
Kevin Mac Allister|DC|1997|74|74|ARG
Ross Sykes|DC|1999|73|75|ENG
Anan Khalaili|DR|2004|74|81|ISR
Kamiel Van de Perre|MC|2004|71|79|BEL
Anouar Ait El Hadj|AMC|2002|72|76|BEL
Promise David|ST|2001|75|79|CAN
#Red Bull Salzburg
Alexander Schlager|GK|1996|75|75|AUT
Jacob Rasmussen|DC|1997|73|73|DEN
Joane Gadou|DC|2006|72|84|FRA
Stefan Lainer|DR|1992|72|72|AUT
Frans Krätzig|DL|2003|72|78|GER
Mads Bidstrup|MC|2001|74|77|DEN
Maurits Kjærgaard|MC|2003|73|78|DEN
Kerim Alajbegović|AMR|2007|70|83|BIH
Petar Ratkov|ST|2003|72|79|SRB
Karim Onisiwo|ST|1992|71|71|AUT
#Sturm Graz
Jusuf Gazibegović|DR|2000|73|75|BIH
Tomi Horvat|MC|1999|72|74|SVN
Otar Kiteishvili|AMC|1996|75|75|GEO
William Bøving|AML|2003|72|78|DEN
#Young Boys
Marvin Keller|GK|2002|73|79|SUI
Loris Benito|DC|1992|72|72|SUI
Joël Monteiro|AML|1999|72|73|SUI
Chris Bedia|ST|1996|73|73|CIV
#Basel
Marwin Hitz|GK|1987|72|72|SUI
Dominik Schmid|DL|1998|72|73|SUI
Xherdan Shaqiri|AMC|1991|77|77|SUI|set87
Philip Otele|AML|1999|73|75|NGA
Albian Ajeti|ST|1997|72|72|SUI
#Copenhagen
Gabriel Pereira|DC|2001|72|76|BRA
Rodrigo Huescas|DR|2003|73|79|MEX
Lukas Lerager|MC|1993|73|73|DEN
Viktor Claesson|AMC|1992|73|73|SWE
Mohamed Elyounoussi|AML|1994|74|74|NOR
Youssoufa Moukoko|ST|2004|73|80|GER
Jordan Larsson|ST|1997|74|74|SWE
#Midtjylland
Oliver Sørensen|MC|2002|72|77|DEN
Aral Şimşir|AML|2002|74|79|TUR
Darío Osorio|AMR|2004|74|81|CHI
Franculino Djú|ST|2004|74|82|POR
#Bodø/Glimt
Nikita Haikin|GK|1995|74|74|NOR
Odin Bjørtuft|DC|1998|72|73|NOR
Fredrik Bjørkan|DL|1998|72|72|NOR
Patrick Berg|DM|1997|75|75|NOR
Håkon Evjen|MC|2000|74|75|NOR
Jens Petter Hauge|AML|1999|76|76|NOR
Ole Didrik Blomberg|AMR|2000|72|74|NOR
Kasper Høgh|ST|2000|74|76|DEN
#Malmö FF
Otto Rosengren|DM|2003|71|77|SWE
Anders Christiansen|AMC|1990|72|72|DEN
Isaac Kiese Thelin|ST|1992|72|72|SWE
#Legia Warsaw
Kacper Tobiasz|GK|2002|72|77|POL
Paweł Wszołek|DR|1992|71|71|POL
Juergen Elitim|MC|1999|73|74|COL
Mileta Rajović|ST|1999|72|74|DEN
#Lech Poznań
Bartosz Mrozek|GK|2000|72|76|POL
Afonso Sousa|AMC|2000|72|74|POR
Mikael Ishak|ST|1993|74|74|SWE
#Slavia Prague
Jindřich Staněk|GK|1996|76|76|CZE
David Zima|DC|2000|74|76|CZE
Igoh Ogbu|DC|2000|73|75|NGA
Tomáš Holeš|DC|1993|73|73|CZE
Lukáš Provod|MC|1996|75|75|CZE
Christos Zafeiris|MC|2003|74|79|GRE
Tomáš Chorý|ST|1995|74|74|CZE
Václav Jurečka|ST|1994|73|73|CZE
#Sparta Prague
Peter Vindahl|GK|1998|73|74|DEN
Asger Sørensen|DC|1996|73|73|DEN
Kaan Kairinen|MC|1999|73|74|FIN
Lukáš Haraslín|AML|1996|75|75|SVK
Veljko Birmančević|AMR|1998|74|74|SRB
Albion Rrahmani|ST|2000|73|74|KOS
Jan Kuchta|ST|1997|73|73|CZE
#Dinamo Zagreb
Ivan Nevistić|GK|1998|72|74|CRO
Kevin Theophile-Catherine|DC|1989|71|71|FRA
Josip Mišić|DM|1994|72|72|CRO
Arbër Hoxha|AML|1998|72|73|ALB
Sandro Kulenović|ST|1999|72|74|CRO
Dion Drena Beljo|ST|2002|71|76|CRO
#Hajduk Split
Dario Melnjak|DL|1992|70|70|CRO
Marko Livaja|ST|1993|74|74|CRO
Michele Šego|ST|2000|71|74|CRO
#Red Star Belgrade
Omri Glazer|GK|1996|73|73|ISR
Rade Krunić|MC|1993|73|73|BIH
Mirko Ivanić|AMC|1993|74|74|MNE
Felício Milson|AMR|1999|73|75|ANG
Nemanja Radonjić|AMR|1996|73|73|SRB
Cherif Ndiaye|ST|1996|73|73|SEN
Bruno Duarte|ST|1996|72|72|BRA
#Shakhtar Donetsk
Dmytro Riznyk|GK|1999|73|76|UKR
Mykola Matviyenko|DC|1996|74|74|UKR
Artem Bondarenko|MC|2000|74|77|UKR
Pedrinho|AMC|1998|74|75|BRA
Kevin|AML|2003|76|83|BRA
Eguinaldo|AMR|2004|72|79|BRA
#Dynamo Kyiv
Mykola Shaparenko|MC|1998|74|74|UKR
Vitaliy Buyalskyi|AMC|1993|72|72|UKR
Andriy Yarmolenko|AMR|1989|70|70|UKR
Matviy Ponomarenko|ST|2006|67|79|UKR
#Zenit
Mikhail Kerzhakov|GK|1987|71|71|RUS
Nino|DC|1997|74|74|BRA
Strahinja Eraković|DC|2001|74|78|SRB
Wendel|MC|1997|76|76|BRA
Claudinho|AMC|1997|77|77|BRA
Andrei Mostovoy|AMR|1997|74|74|RUS
Pedro|AML|2003|73|79|BRA
Luciano Gondou|ST|2001|73|78|ARG
#Krasnodar
Kevin Pina|MC|1997|74|74|CPV
Eduard Spertsyan|AMC|2000|78|80|ARM
Jhon Córdoba|ST|1993|75|75|COL
#Spartak Moscow
Esequiel Barco|AMC|1999|75|76|ARG
Manfred Ugalde|ST|2002|75|79|CRC
#FCSB
Darius Olaru|MC|1998|72|74|ROU
Florin Tănase|AMC|1994|72|72|ROU
Daniel Bîrligea|ST|2000|72|75|ROU
#Ferencváros
Dénes Dibusz|GK|1990|72|72|HUN
Barnabás Varga|ST|1994|72|72|HUN
#Inter Miami
Lionel Messi|AMR/ST|1987|86|86|ARG|vis94 pas91 dri91 set92 fla96
Rodrigo De Paul|MC|1994|81|81|ARG
Luis Suárez|ST|1987|76|76|URU
Tadeo Allende|AMR|1999|73|74|ARG
Telasco Segovia|MC|2003|72|78|VEN
Maximiliano Falcón|DC|1997|70|70|URU
Oscar Ustari|GK|1986|70|70|ARG
#LAFC
Hugo Lloris|GK|1986|75|75|FRA
Timothy Tillman|AMC|1999|72|74|USA
Denis Bouanga|AML|1994|78|78|GAB
Son Heung-min|AML/ST|1992|80|80|KOR
#LA Galaxy
Riqui Puig|MC|1999|75|76|ESP
Marco Reus|AMC|1989|73|73|GER
Gabriel Pec|AMR|2001|74|77|BRA
Joseph Paintsil|AML|1998|73|74|GHA
#Vancouver Whitecaps
Ryan Gauld|AMC|1995|73|73|SCO
Thomas Müller|AMC/ST|1989|77|77|GER
Brian White|ST|1996|71|71|USA
#San Diego FC
Anders Dreyer|AMR|1998|74|74|DEN
Hirving Lozano|AMR|1995|75|75|MEX
#FC Cincinnati
Evander|AMC|1998|75|75|BRA
#Nashville SC
Hany Mukhtar|AMC|1995|74|74|GER
Sam Surridge|ST|1998|73|73|ENG
#Atlanta United
Miguel Almirón|AMR|1994|74|74|PAR
Emmanuel Latte Lath|ST|1998|73|75|CIV
#Columbus Crew
Diego Rossi|ST|1998|73|73|URU
#Charlotte FC
Pep Biel|AMC|1996|73|73|ESP
Wilfried Zaha|AML|1992|74|74|CIV
#New York Red Bulls
Emil Forsberg|AMC|1991|73|73|SWE
#Seattle Sounders
Albert Rusnák|AMC|1994|73|73|SVK
Jordan Morris|ST|1994|71|71|USA
#Philadelphia Union
Andre Blake|GK|1990|72|72|JAM
Kai Wagner|DL|1997|73|73|GER
#Orlando City
Martín Ojeda|AMC|1998|73|74|ARG
Marco Pašalić|AMR|2000|72|74|CRO
Luis Muriel|ST|1991|71|71|COL
#D.C. United
Christian Benteke|ST|1990|71|71|BEL
#Chicago Fire
Hugo Cuypers|ST|1997|73|73|BEL
#CAN:Toronto FC
Djordje Mihailovic|AMC|1998|73|73|USA
#América
Luis Ángel Malagón|GK|1997|74|74|MEX
Álvaro Fidalgo|MC|1997|74|74|ESP
Alejandro Zendejas|AMR|1998|72|73|USA
Brian Rodríguez|AML|2000|73|74|URU
Henry Martín|ST|1992|72|72|MEX
Rodrigo Aguirre|ST|1994|72|72|URU
#Monterrey
Esteban Andrada|GK|1991|73|73|ARG
Sergio Ramos|DC|1986|76|76|ESP
Óliver Torres|MC|1994|74|74|ESP
Sergio Canales|AMC|1991|76|76|ESP
Lucas Ocampos|AML|1994|75|75|ARG
Anthony Martial|ST|1995|74|74|FRA
Germán Berterame|ST|1998|74|74|MEX
#Tigres UANL
Nahuel Guzmán|GK|1986|73|73|ARG
Juan Brunetta|AMC|1997|75|75|ARG
Diego Lainez|AMR|2000|72|73|MEX
Ángel Correa|ST|1995|77|77|ARG
André-Pierre Gignac|ST|1985|72|72|FRA
#Cruz Azul
Kevin Mier|GK|2000|74|78|COL
Willer Ditta|DC|1997|72|72|COL
Charly Rodríguez|MC|1997|73|73|MEX
Lorenzo Faravelli|MC|1993|72|72|ARG
Gabriel Fernández|ST|1994|72|72|URU
#Guadalajara
Raúl Rangel|GK|2000|72|76|MEX
Roberto Alvarado|AMR|1998|73|73|MEX
Alan Pulido|ST|1991|70|70|MEX
#Toluca
Jesús Gallardo|DL|1994|72|72|MEX
Helinho|AMR|2000|73|74|BRA
Alexis Vega|AML|1997|76|76|MEX
Paulinho|ST|2000|75|76|POR
#UNAM Pumas
Keylor Navas|GK|1986|76|76|CRC
#León
James Rodríguez|AMC|1991|74|74|COL|pas86
#Flamengo
Agustín Rossi|GK|1995|77|77|ARG
Léo Ortiz|DC|1996|76|76|BRA
Léo Pereira|DC|1996|75|75|BRA
Alex Sandro|DL|1991|73|73|BRA
Guillermo Varela|DR|1993|73|73|URU
Emerson Royal|DR|1999|74|74|BRA
Jorginho|DM|1991|78|78|ITA
Erick Pulgar|DM|1994|74|74|CHI
Saúl Ñíguez|MC|1994|75|75|ESP
Nicolás de la Cruz|AMC|1997|77|77|URU
Giorgian De Arrascaeta|AMC|1994|80|80|URU
Samuel Lino|AML|1999|76|77|BRA
Luiz Araújo|AMR|1996|75|75|BRA
Gonzalo Plata|AMR|2000|75|77|ECU
Bruno Henrique|AML|1990|74|74|BRA
Pedro|ST|1997|78|78|BRA
#Palmeiras
Weverton|GK|1987|75|75|BRA
Carlos Miguel|GK|1998|74|76|BRA
Gustavo Gómez|DC|1993|77|77|PAR
Murilo|DC|1997|74|74|BRA
Joaquín Piquerez|DL|1998|76|76|URU
Aníbal Moreno|DM|1999|75|76|ARG
Andreas Pereira|MC|1996|77|77|BRA
Raphael Veiga|AMC|1995|76|76|BRA
Allan|AMC|2004|72|80|BRA
Felipe Anderson|AMR|1993|74|74|BRA
Facundo Torres|AML|2000|75|77|URU
Vitor Roque|ST|2005|76|85|BRA
José Manuel López|ST|2000|75|77|ARG
#Botafogo
John|GK|1996|75|76|BRA
Alexander Barboza|DC|1995|74|74|ARG
Alex Telles|DL|1992|74|74|BRA
Marlon Freitas|DM|1995|75|75|BRA
Jefferson Savarino|AMR|1996|75|75|VEN
Artur|AMR|1998|74|74|BRA
Arthur Cabral|ST|1998|73|73|BRA
#São Paulo
Rafael|GK|1989|73|73|BRA
Robert Arboleda|DC|1991|73|73|ECU
Oscar|AMC|1991|74|74|BRA
Lucas Moura|AMR|1992|75|75|BRA
Luciano|ST|1993|73|73|BRA
Jonathan Calleri|ST|1993|74|74|ARG
#Corinthians
Hugo Souza|GK|1999|75|78|BRA
Gustavo Henrique|DC|1993|72|72|BRA
Rodrigo Garro|AMC|1998|77|78|ARG
André Carrillo|AMR|1991|73|73|PER
Memphis Depay|ST/AML|1994|79|79|NED
Yuri Alberto|ST|2001|75|77|BRA
#Atlético Mineiro
Everson|GK|1990|74|74|BRA
Junior Alonso|DC|1993|73|73|PAR
Gustavo Scarpa|AMC|1994|75|75|BRA
Bernard|AML|1992|73|73|BRA
Rony|AML|1995|73|73|BRA
Hulk|ST|1986|75|75|BRA|str90 lon88
#Fluminense
Fábio|GK|1980|72|72|BRA
Thiago Silva|DC|1984|74|74|BRA
Ganso|AMC|1989|72|72|BRA
Kevin Serna|AMR|1997|73|74|COL
Agustín Canobbio|AMR|1998|73|74|URU
Germán Cano|ST|1988|72|72|ARG
#Internacional
Sergio Rochet|GK|1993|75|75|URU
Alan Patrick|AMC|1991|75|75|BRA
Enner Valencia|ST|1989|73|73|ECU
#Cruzeiro
Cássio|GK|1987|73|73|BRA
Fabrício Bruno|DC|1996|74|74|BRA
Lucas Romero|DM|1994|73|73|ARG
Matheus Pereira|AMC|1996|77|77|BRA
Kaio Jorge|ST|2002|76|81|BRA
Gabigol|ST|1996|74|74|BRA
#Grêmio
Arthur|MC|1996|73|73|BRA
Francis Amuzu|AML|1999|72|73|BEL
Martin Braithwaite|ST|1991|73|73|DEN
#Vasco da Gama
Léo Jardim|GK|1995|74|74|BRA
Philippe Coutinho|AMC|1992|74|74|BRA
Rayan|ST|2006|72|83|BRA
Pablo Vegetti|ST|1988|73|73|ARG
#Bahia
Everton Ribeiro|AMC|1989|73|73|BRA
Willian José|ST|1991|72|72|BRA
#Santos
Gabriel Brazão|GK|2000|73|76|BRA
Neymar|AML/AMC|1992|78|78|BRA|dri88 fla92
Guilherme|AML|1995|73|73|BRA
Álvaro Barreal|AML|2000|72|73|ARG
#River Plate
Franco Armani|GK|1986|76|76|ARG
Germán Pezzella|DC|1991|75|75|ARG
Lucas Martínez Quarta|DC|1996|76|76|ARG
Gonzalo Montiel|DR|1997|76|76|ARG
Marcos Acuña|DL|1991|74|74|ARG
Enzo Pérez|DM|1986|71|71|ARG
Kevin Castaño|MC|2000|73|75|COL
Maximiliano Meza|MC|1992|73|73|ARG
Juan Fernando Quintero|AMC|1993|74|74|COL
Ian Subiabre|AMR|2007|70|83|ARG
Facundo Colidio|ST|2000|74|76|ARG
Sebastián Driussi|ST|1996|75|75|ARG
Miguel Borja|ST|1993|74|74|COL
#Boca Juniors
Agustín Marchesín|GK|1988|74|74|ARG
Marcos Rojo|DC|1990|72|72|ARG
Ayrton Costa|DC|1999|73|75|ARG
Leandro Paredes|DM|1994|77|77|ARG
Ander Herrera|MC|1989|73|73|ESP
Carlos Palacios|AMC|2000|74|76|CHI
Exequiel Zeballos|AML|2002|73|78|ARG
Miguel Merentiel|ST|1996|75|75|URU
Milton Giménez|ST|1996|73|73|ARG
Edinson Cavani|ST|1987|72|72|URU
#Racing Club
Gabriel Arias|GK|1987|74|74|CHI
Marco Di Césare|DC|2002|72|76|ARG
Gastón Martirena|DR|2000|73|75|URU
Santiago Sosa|DM|1999|73|74|ARG
Maximiliano Salas|ST|1997|74|74|ARG
Adrián Martínez|ST|1992|75|75|ARG
#Independiente
Rodrigo Rey|GK|1990|74|74|ARG
Felipe Loyola|MC|2000|73|75|CHI
Santiago Montiel|AML|2000|73|75|ARG
Gabriel Ávalos|ST|1990|72|72|PAR
#Estudiantes
Fernando Muslera|GK|1986|73|73|URU
Santiago Ascacíbar|DM|1997|74|74|ARG
José Sosa|AMC|1985|71|71|ARG
Tiago Palacios|AMC|2001|73|77|ARG
Guido Carrillo|ST|1991|72|72|ARG
#Vélez Sarsfield
Agustín Bouzat|AMC|1994|72|72|ARG
Braian Romero|ST|1991|73|73|ARG
#Talleres
Guido Herrera|GK|1992|73|73|ARG
Rubén Botta|AMC|1990|72|72|ARG
#Rosario Central
Jorge Broun|GK|1986|72|72|ARG
Ángel Di María|AMR|1988|77|77|ARG|cro86 vis86
Alejo Véliz|ST|2003|72|78|ARG
#Atlético Nacional
David Ospina|GK|1988|72|72|COL
Edwin Cardona|AMC|1992|72|72|COL
#Colo-Colo
Arturo Vidal|MC|1987|71|71|CHI
#Universidad de Chile
Charles Aránguiz|MC|1989|71|71|CHI
#Al Hilal
Yassine Bounou|GK|1991|83|83|MAR
Kalidou Koulibaly|DC|1991|79|79|SEN
Hassan Al-Tambakti|DC|1999|72|74|KSA
Ali Al-Bulaihi|DC|1989|70|70|KSA
João Cancelo|DR/DL|1994|82|82|POR
Theo Hernández|DL|1997|84|84|FRA|pac90
Rúben Neves|DM|1997|81|81|POR
Sergej Milinković-Savić|MC|1995|82|82|SRB
Mohamed Kanno|MC|1994|71|71|KSA
Salem Al-Dawsari|AML|1991|76|76|KSA
Malcom|AMR|1997|80|80|BRA
Marcos Leonardo|ST|2003|76|82|BRA
Darwin Núñez|ST|1999|81|82|URU
#Al Nassr
Bento|GK|1999|78|81|BRA
Iñigo Martínez|DC|1991|78|78|ESP
Mohamed Simakan|DC|2000|79|81|FRA
Sultan Al-Ghannam|DR|1994|70|70|KSA
Nawaf Boushal|DL|1999|69|71|KSA
Marcelo Brozović|DM|1992|80|80|CRO
João Félix|AMC/ST|1999|79|80|POR
Kingsley Coman|AMR|1996|80|80|FRA
Ângelo Gabriel|AMR|2004|72|80|BRA
Sadio Mané|AML|1992|79|79|SEN
Cristiano Ronaldo|ST|1985|83|83|POR|fin90 hea88 set86
#Al Ittihad
Predrag Rajković|GK|1995|76|76|SRB
Danilo Pereira|DC|1991|75|75|POR
N'Golo Kanté|DM|1991|80|80|FRA|sta90
Fabinho|DM|1993|77|77|BRA
Houssem Aouar|AMC|1998|78|78|ALG
Moussa Diaby|AMR|1999|80|81|FRA
Steven Bergwijn|AML|1997|77|77|NED
Karim Benzema|ST|1987|80|80|FRA
#Al Ahli
Édouard Mendy|GK|1992|79|79|SEN
Merih Demiral|DC|1998|79|79|TUR
Roger Ibañez|DC|1998|78|78|BRA
Franck Kessié|MC|1996|79|79|CIV
Enzo Millot|AMC|2002|77|82|FRA
Riyad Mahrez|AMR|1991|80|80|ALG
Galeno|AML|1997|78|78|BRA
Ivan Toney|ST|1996|80|80|ENG
#Al Qadsiah
Koen Casteels|GK|1992|78|78|BEL
Nacho|DC|1990|76|76|ESP
Nahitan Nández|MC|1995|76|76|URU
Julián Quiñones|ST|1997|77|77|MEX
Mateo Retegui|ST|1999|80|80|ITA
#Al Ettifaq
Georginio Wijnaldum|MC|1990|74|74|NED
Moussa Dembélé|ST|1996|74|74|FRA
#Al Shabab
Yannick Carrasco|AML|1993|77|77|BEL
Abderrazak Hamdallah|ST|1990|74|74|MAR
#NEOM
Saïd Benrahma|AML|1995|74|74|ALG
Alexandre Lacazette|ST|1991|76|76|FRA
#Al Sadd
Akram Afif|AML|1996|76|76|QAT
Rafa Mújica|ST|1998|74|74|ESP
#Al Duhail
Luis Alberto|AMC|1992|75|75|ESP
Krzysztof Piątek|ST|1995|73|73|POL
#Al Arabi
Marco Verratti|MC|1992|77|77|ITA
#Al Gharafa
Joselu|ST|1990|74|74|ESP
#Al Ain
Soufiane Rahimi|AML|1996|76|76|MAR
Kodjo Laba|ST|1992|74|74|TOG
#Vissel Kobe
Yoshinori Muto|ST|1992|74|74|JPN
Yuya Osako|ST|1990|72|72|JPN
#Kashima Antlers
Léo Ceará|ST|1995|73|73|BRA
#Ulsan HD
Jo Hyeon-woo|GK|1991|72|72|KOR
#NZL:Auckland FC
Michael Woud|GK|1999|67|70|NZL
Tommy Smith|DC|1990|66|66|NZL
Nando Pijnaker|DC|1999|66|69|NZL
Hiroki Sakai|DR|1990|69|69|JPN
Callan Elliot|DR|1999|64|66|NZL
Francis de Vries|DL|1994|66|66|NZL
Louis Verstraete|MC|1999|67|69|BEL
Cameron Howieson|MC|1994|64|64|NZL
Jake Brimmer|AMC|1998|67|68|AUS
Logan Rogerson|AML|1998|67|68|NZL
Neyder Moreno|AMR|1997|65|66|COL
Jesse Randall|AML|2002|65|71|NZL
Liam Gillion|AMR|2002|63|69|NZL
Guillermo May|ST|1998|67|68|URU
Max Mata|ST|2000|65|68|NZL
#NZL:Wellington Phoenix
Josh Oluwayemi|GK|2001|64|68|ENG
Isaac Hughes|DC|2003|62|68|NZL
Alex Rufer|MC|1996|64|64|NZL
Kosta Barbarouses|AMR|1990|63|63|NZL
#Melbourne City
Patrick Beach|GK|2003|65|71|AUS
Aziz Behich|DL|1990|65|65|AUS
Mathew Leckie|AMR|1991|66|66|AUS
#Melbourne Victory
Ryan Teague|MC|2002|65|70|AUS
Nishan Velupillay|AML|2001|65|71|AUS
#Sydney FC
Rhyan Grant|DR|1991|63|63|AUS
Anthony Caceres|MC|1992|65|65|AUS
Joe Lolley|AMR|1992|67|67|ENG
#Western Sydney Wanderers
Juan Mata|AMC|1988|68|68|ESP
Brandon Borrello|ST|1995|63|63|AUS
#Adelaide United
Zach Clough|AMC|1995|65|65|ENG
Craig Goodwin|AML|1991|67|67|AUS
#Al Ahly
Mohamed El Shenawy|GK|1988|72|72|EGY
Mohamed Hany|DR|1996|70|70|EGY
Emam Ashour|MC|1998|74|76|EGY
Trezeguet|AML|1994|74|74|EGY
Zizo|AMR|1996|74|74|EGY
#Pyramids
Mostafa Fathi|AMR|1994|71|71|EGY
Fiston Mayele|ST|1994|73|73|COD
#Mamelodi Sundowns
Ronwen Williams|GK|1992|70|70|RSA
Teboho Mokoena|MC|1997|71|72|RSA
#Orlando Pirates
Relebohile Mofokeng|AML|2004|68|79|RSA
`;
