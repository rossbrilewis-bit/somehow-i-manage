// Name pools used to generate players, staff and youth intakes. [first names, last names]
type Pool = [string, string];

export const NAME_POOLS: Record<string, Pool> = {
  ENG: [
    'Harry Jack Oliver George Charlie James Thomas William Alfie Joe Jacob Ethan Callum Lewis Kieran Ryan Jordan Mason Reece Connor Tyler Josh Ben Sam Luke Dan Jake Adam Owen Rhys Marcus Jamal Tom Archie Freddie Kai Leon Morgan Elliot Nathan',
    'Smith Jones Taylor Brown Williams Wilson Johnson Davies Robinson Wright Thompson Evans Walker White Roberts Green Hall Wood Jackson Clarke Hughes Edwards Turner Harris Martin Cooper Hill Ward Morris Moore Clark Lee King Baker Harrison Morgan Allen James Scott Phillips Watson Mitchell Carter Bennett Gray Shaw Palmer Mills Barnes Saka Rice Foden Kane Walsh Doyle Murphy',
  ],
  SCO: [
    'Callum Lewis Ryan Scott Jamie Ross Kyle Craig Fraser Euan Lachlan Andrew Stuart Grant Calum Liam Connor Jack Aaron Kieran Ben Blair Finlay Greg Kenny',
    'Campbell Stewart Robertson MacDonald Murray Reid Paterson Fraser McLean Ferguson Wallace Christie Gilmour McGinn McTominay Ramsay Kerr Hamilton Muir Burns Henderson Doig Hanley Dykes Crawford Boyd Docherty Hendry Souttar Tierney',
  ],
  IRL: [
    'Sean Conor Cian Darragh Evan Jamie Aidan Shane Callum Kevin Liam Ryan Adam Dara Niall Ronan Colm Eoin Seamus Ciaran',
    "Murphy Kelly O'Brien Walsh Byrne Ryan O'Connor Doyle McCarthy Gallagher Kenny Collins Duffy Brady Keane Coleman Egan Hendrick Knight Idah Ferguson Scales O'Shea Molumby Ogbene",
  ],
  ESP: [
    'Pablo Alejandro Daniel Javier David Sergio Carlos Adrián Álvaro Diego Iker Raúl Marcos Jorge Alberto Hugo Mario Rodrigo Unai Mikel Gonzalo Pedro Fermín Dani Óscar Nico Rubén Iñaki Aitor Fran Borja Jesús Martín Ander Joan',
    'García Fernández González Rodríguez López Martínez Sánchez Pérez Gómez Martín Jiménez Ruiz Hernández Díaz Moreno Muñoz Álvarez Romero Alonso Gutiérrez Navarro Torres Domínguez Vázquez Ramos Gil Ramírez Serrano Blanco Molina Morales Suárez Ortega Delgado Castro Ortiz Rubio Marín Sanz Iglesias Medina Garrido Cortés Castillo Santos Lozano Guerrero Cano Prieto Méndez Cruz Herrera Peña Vidal León Márquez Cabrera Calvo Campos Vega Fuentes Carrasco',
  ],
  LAT: [
    'Juan Santiago Matías Sebastián Nicolás Lucas Mateo Benjamín Tomás Joaquín Agustín Facundo Gonzalo Franco Lautaro Thiago Emiliano Rodrigo Julián Ezequiel Maximiliano Cristian Bruno Diego Leandro Gabriel Alexis Kevin Brian Luis Jhon Yerson Andrés Camilo Jefferson Wilmer Kendry Moisés Piero Hernán',
    'González Rodríguez Gómez Fernández López Díaz Martínez Pérez García Sánchez Romero Sosa Álvarez Torres Ruiz Ramírez Flores Benítez Acosta Medina Herrera Suárez Aguirre Giménez Gutiérrez Pereyra Rojas Molina Castro Ortiz Silva Núñez Luna Juárez Cabrera Ríos Morales Godoy Ferreyra Domínguez Vargas Quintero Arias Mosquera Cuesta Caicedo Valencia Mina Hincapié Estupiñán Almada Paredes Enciso Valverde Araújo Ugarte Olivera Cáceres',
  ],
  MEX: [
    'José Luis Juan Carlos Jesús Miguel Alejandro Diego Raúl Edson Hirving Santiago Erick Jorge César Andrés Uriel Orbelín Johan Rodrigo Héctor Ángel Fernando Alexis Roberto',
    'Hernández García Martínez López González Pérez Rodríguez Sánchez Ramírez Cruz Flores Gómez Morales Vázquez Jiménez Reyes Torres Gutiérrez Ruiz Mendoza Álvarez Castillo Romero Ortiz Moreno Chávez Lozano Montes Vega Alvarado Ochoa Pineda Antuna Lainez Gallardo Huescas',
  ],
  POR: [
    'João Diogo Tiago Rafael Rúben Bernardo Gonçalo Pedro Francisco André Bruno Nuno Ricardo Vitinha Miguel Rodrigo Tomás Martim Duarte Afonso Henrique Fábio Renato Nélson Hugo',
    'Silva Santos Ferreira Pereira Oliveira Costa Rodrigues Martins Jesus Sousa Fernandes Gonçalves Gomes Lopes Marques Alves Almeida Ribeiro Pinto Carvalho Teixeira Moreira Correia Mendes Nunes Soares Vieira Monteiro Cardoso Rocha Neves Dias Leão Inácio Palhinha Neto Cancelo Semedo Conceição',
  ],
  BRA: [
    'Gabriel Lucas Matheus Pedro Guilherme Rafael Gustavo Felipe Bruno Vinícius João Thiago Rodrigo Leonardo Eduardo Caio Igor Vitor Henrique Danilo Douglas Wesley Endrick Raphinha Everton Richarlison Marquinhos Casemiro Fabinho Willian Luiz Paulo André Murilo Kaio Yan Savinho Estêvão Gerson Arthur',
    'Silva Santos Oliveira Souza Lima Pereira Costa Ferreira Rodrigues Almeida Nascimento Carvalho Gomes Martins Araújo Ribeiro Alves Barbosa Rocha Dias Moreira Cardoso Teixeira Mendes Nunes Moura Freitas Castro Vieira Batista Pinto Monteiro Cavalcanti Ramos Andrade Campos Correia Fonseca Paquetá Militão Magalhães Bremer Guimarães Martinelli Jesus Firmino Coutinho Neres Antony',
  ],
  ITA: [
    'Lorenzo Francesco Alessandro Andrea Matteo Leonardo Gabriele Riccardo Tommaso Davide Federico Marco Luca Giacomo Nicolò Simone Gianluigi Giovanni Mattia Samuele Daniele Manuel Sandro Destiny Mattia Pietro Filippo Raoul Moise Michele',
    'Rossi Russo Ferrari Esposito Bianchi Romano Colombo Ricci Marino Greco Bruno Gallo Conti De Luca Mancini Costa Giordano Rizzo Lombardi Moretti Barbieri Fontana Santoro Mariani Rinaldi Caruso Ferrara Galli Martini Leone Longo Gentile Martinelli Vitale Lombardo Serra Coppola De Santis Bastoni Barella Chiesa Tonali Frattesi Dimarco Scamacca Retegui Calafiori Buongiorno Donnarumma Raspadori Pellegrini',
  ],
  FRA: [
    'Lucas Hugo Théo Nathan Louis Enzo Mathis Tom Léo Raphaël Gabriel Arthur Jules Maxime Antoine Kylian Ousmane Aurélien Eduardo Warren Bradley Rayan Désiré Randal Malo Benjamin Adrien Mattéo Florian Jonathan Ibrahima Moussa Youssouf Kingsley Marcus William',
    'Martin Bernard Dubois Thomas Robert Richard Petit Durand Leroy Moreau Simon Laurent Lefebvre Michel Garcia David Bertrand Roux Vincent Fournier Morel Girard André Lefèvre Mercier Dupont Lambert Bonnet François Martinez Legrand Garnier Faure Rousseau Blanc Guérin Muller Henry Roussel Nicolas Perrin Morin Mathieu Clément Gauthier Dumont Lopez Fontaine Chevalier Robin Camavinga Tchouaméni Saliba Koundé Konaté Upamecano Olise Doué Cherki Kolo Muani Zaïre-Emery',
  ],
  GER: [
    'Lukas Leon Finn Jonas Paul Felix Elias Noah Luis Ben Maximilian Julian Niklas Tim Jan David Florian Tobias Kai Joshua Leroy Florian Jamal Aleksandar Robin Nico Serge Marc-André Joshua Pascal Karim Chris Mats Antonio Waldemar Maximilian Kevin Marvin Lennart',
    'Müller Schmidt Schneider Fischer Weber Meyer Wagner Becker Schulz Hoffmann Schäfer Koch Bauer Richter Klein Wolf Schröder Neumann Schwarz Zimmermann Braun Krüger Hofmann Hartmann Lange Schmitt Werner Schmitz Krause Meier Lehmann Schmid Schulze Maier Köhler Herrmann König Walter Mayer Huber Kaiser Fuchs Peters Lang Scholz Möller Weiß Jung Hahn Vogel Havertz Musiala Wirtz Kimmich Goretzka Gnabry Sané Rüdiger Tah Schlotterbeck Undav Beier Raum Mittelstädt Pavlović Stiller',
  ],
  NED: [
    'Daan Sem Lucas Levi Finn Milan Jesse Thijs Luuk Bram Lars Ruben Tijn Stijn Jurriën Ryan Virgil Frenkie Matthijs Cody Xavi Denzel Teun Joey Micky Quinten Brian Justin Mats Jeremie Tijjani Sven Wout',
    'de Jong Jansen de Vries van den Berg van Dijk Bakker Janssen Visser Smit Meijer de Boer Mulder de Groot Bos Vos Peters Hendriks van Leeuwen Dekker Brouwer de Wit Dijkstra Smits de Graaf van der Meer van der Linden Kok Jacobs de Haan Vermeulen van den Heuvel van der Veen van den Broek de Bruijn de Bruin van der Heijden Schouten van Beek Willems van Vliet Hoekstra Koopmeiners Gakpo Simons Reijnders Timber Gravenberch Malen Veerman Wieffer Frimpong Hato',
  ],
  BEL: [
    'Lucas Arthur Louis Noah Jules Adam Victor Liam Kevin Romelu Thibaut Youri Leandro Jérémy Charles Amadou Dodi Arthur Timothy Zeno Axel Wout Hans Jan Maxim Mika',
    'Peeters Janssens Maes Jacobs Mertens Willems Claes Goossens Wouters De Smet Dubois Lambert Dupont Martin Simon Leclercq Vermeulen Desmet Van Damme Hermans De Cuyper Onana Trossard Doku Lukebakio Openda Tielemans Faes Debast De Ketelaere Vanaken Castagne Theate Casteels Lammens Mangala',
  ],
  SCA: [
    'Erik Lars Anders Mikkel Rasmus Kasper Mathias Jonas Oliver Emil Magnus Victor Gustav William Alexander Kristoffer Martin Sander Jesper Christian Joakim Viktor Isak Dejan Albin Hugo Elias Oscar Sebastian Andreas Morten Pierre-Emile Rasmus Jens Martin Erling Martin Kristian',
    'Hansen Johansen Olsen Larsen Andersen Pedersen Nilsen Kristiansen Jensen Karlsen Johnsen Pettersen Eriksen Berg Haugen Hagen Johannessen Andreassen Jacobsen Dahl Jørgensen Halvorsen Henriksen Lund Sørensen Nielsen Christensen Rasmussen Poulsen Mortensen Madsen Holm Lindqvist Karlsson Nilsson Persson Svensson Gustafsson Lindberg Forsberg Ekdal Isak Gyökeres Kulusevski Højlund Højbjerg Ødegaard Sørloth Nusa Bobb Schjelderup Wind Damsgaard Hjulmand Bergvall Elanga',
  ],
  POL: [
    'Jakub Kacper Szymon Filip Mateusz Bartosz Michał Wojciech Piotr Kamil Łukasz Krzysztof Paweł Adam Tomasz Przemysław Sebastian Robert Arkadiusz Karol Nicola Jan Bartłomiej Marcin Dawid',
    'Nowak Kowalski Wiśniewski Wójcik Kowalczyk Kamiński Lewandowski Zieliński Szymański Woźniak Dąbrowski Kozłowski Jankowski Mazur Kwiatkowski Krawczyk Piotrowski Grabowski Nowakowski Pawłowski Michalski Nowicki Adamczyk Dudek Zając Wieczorek Jabłoński Król Majewski Olszewski Kiwior Bednarek Świderski Szczęsny Bułka Moder Piątek Kamiński Frankowski',
  ],
  CZE: [
    'Jakub Jan Tomáš Lukáš Matěj David Ondřej Adam Vojtěch Filip Martin Patrik Michal Petr Pavel Václav Antonín Ladislav Vladimír Tomas Mojmír',
    'Novák Svoboda Novotný Dvořák Černý Procházka Kučera Veselý Horák Němec Pokorný Marek Pospíšil Hájek Jelínek Král Růžička Beneš Fiala Sedláček Doležal Zeman Kolář Navrátil Čermák Souček Schick Coufal Holeš Hložek Kovář Provod Chytil Šulc Krejčí Zima Hranáč',
  ],
  BAL: [
    'Luka Ivan Marko Nikola Stefan Filip Josip Mateo Ante Dušan Aleksandar Milan Dejan Nemanja Lovro Mario Andrej Darko Bruno Duje Petar Strahinja Lazar Vanja Jan Benjamin Edin Ermedin Amar Armin Kenan Miralem',
    'Horvat Kovačević Babić Marić Jurić Novak Kovačić Knežević Vuković Marković Petrović Jovanović Nikolić Ilić Đorđević Stojanović Pavlović Milošević Popović Stanković Mitrović Tadić Savić Perišić Modrić Brozović Gvardiol Šutalo Pašalić Kramarić Budimir Livaković Vlahović Milinković Mitrović Lukić Gudelj Dumfries Džeko Pjanić Demirović Hajradinović Šeško Oblak Stanković Ilićić Zahović Mlakar',
  ],
  EEU: [
    'Oleksandr Andriy Mykola Artem Dmytro Viktor Yevhen Vitaliy Roman Ruslan Illia Heorhiy Mykhailo Serhiy Taras Volodymyr Ivan Aleksandr Maksim Dmitri Igor Sergei Anton Kirill Nikita Matvei Fyodor Daniil Arseny Valeri',
    'Shevchenko Kovalenko Bondarenko Tkachenko Kravchenko Oliynyk Shevchuk Polishchuk Lysenko Moroz Marchenko Melnyk Zinchenko Mudryk Dovbyk Tsyhankov Yarmolenko Sudakov Zabarnyi Trubin Mykolenko Malinovskyi Ivanov Smirnov Kuznetsov Popov Vasiliev Petrov Sokolov Mikhailov Fedorov Morozov Volkov Alekseev Lebedev Semenov Egorov Pavlov Kozlov Golovin Miranchuk Safonov Chalov Dzyuba Batrakov Glebov',
  ],
  HUN: [
    'Dominik Bence Ádám Milos Roland Dániel Péter Attila Zsolt Gergő Márton Kristóf Barnabás Máté Martin Callum Willi Loïc',
    'Nagy Kovács Tóth Szabó Horváth Varga Kiss Molnár Németh Farkas Balogh Papp Takács Juhász Lakatos Mészáros Oláh Simon Rácz Fekete Szoboszlai Sallai Kerkez Gulácsi Orbán Schäfer Varga Styles Szalai Nego Dárdai',
  ],
  ROU: [
    'Andrei Alexandru Ionuț Mihai Răzvan Cristian Florin Vlad Radu Denis Nicolae Dennis Marius Adrian Valentin Darius Bogdan Ianis Horațiu Daniel Răzvan Ștefan',
    'Popescu Ionescu Popa Stan Dumitru Stoica Gheorghe Matei Ciobanu Rusu Munteanu Constantin Moldovan Marin Mihai Tănase Ilie Drăguș Hagi Mihăilă Man Marin Radu Burcă Nedelcearu Rațiu Drăgușin Stanciu Coman Bîrligea Mitriță Olaru Racovițeanu',
  ],
  GRE: [
    'Giorgos Dimitris Kostas Nikos Giannis Christos Vasilis Panagiotis Thanasis Konstantinos Anastasios Alexandros Fotis Christos Lazaros Manolis Tasos Kostas Pantelis Vangelis',
    'Papadopoulos Papadakis Georgiou Nikolaidis Konstantinou Dimitriou Karagiannis Pappas Vlachos Oikonomou Makris Antoniou Ioannidis Christodoulou Mavropanos Tsimikas Masouras Bakasetas Pavlidis Giakoumakis Tzolis Mantalos Siopis Vagiannidis Hatzidiakos Kourbelis Pelkas Karetsas Konstantelias',
  ],
  TUR: [
    'Mehmet Mustafa Ahmet Ali Hüseyin Hasan İbrahim Emre Burak Murat Cengiz Kerem Arda Hakan Çağlar Ozan Kenan Barış Salih Yunus Ferdi Okay Abdülkerim Zeki Semih Orkun Merih İsmail Kaan Uğurcan Altay Can Berke Oğuz',
    'Yılmaz Kaya Demir Şahin Çelik Yıldız Yıldırım Öztürk Aydın Özdemir Arslan Doğan Kılıç Aslan Çetin Kara Koç Kurt Özkan Şimşek Polat Korkmaz Güler Akgün Çalhanoğlu Güler Aktürkoğlu Kahveci Yazıcı Söyüncü Demiral Kökçü Ünder Akaydin Bardakcı Çakır Yüksek Kadıoğlu Ayhan Bayındır Bardakcı Müldür Elmalı',
  ],
  ARA: [
    'Mohammed Ahmed Abdullah Salem Faisal Saud Fahad Khalid Sultan Nasser Yasser Ali Hassan Omar Saleh Hamad Abdulrahman Musab Firas Nawaf Akram Almoez Bassam Ayman Ismail Mahmoud Mostafa Karim Amr Emam Ramadan Trezeguet Marwan Tarek Hussein Ibrahim Rami Ammar Aymen',
    'Al-Dawsari Al-Shehri Al-Faraj Al-Bulaihi Al-Owais Al-Ghannam Al-Malki Kanno Al-Amri Al-Najei Al-Burayk Al-Hassan Afif Ali Hassan Khoukhi Al-Haydos Boudiaf Abdelaziz Salah Marmoush Hegazi Fathy Zizo Ashour Attia Elneny Abdelmonem Hamdi Soliman Hany Rabia Sobhy Abdelkader Mahmoud Saber Kamal Al-Ahmed Mabkhout Al-Hammadi Al-Mazrouei Khamis Al-Muhairi Yahya Taamari Olwan Naimat Abu Leila',
  ],
  MAG: [
    'Youssef Achraf Hakim Sofiane Azzedine Bilal Nayef Amine Abdessamad Brahim Ilias Eliesse Ismael Yassine Riyad Ismaël Houssem Ramy Aïssa Saïd Nabil Mohamed Hannibal Ellyes Montassar Wahbi Ali Anis Zinedine Rayan Adam Abde',
    'En-Nesyri Hakimi Ziyech Boufal Ounahi Amrabat Aguerd Saïss Mazraoui Bounou Ezzalzouli Ben Seghir Diaz Akhomach Saibari El Khannouss Mahrez Bennacer Aouar Bensebaini Mandi Ghezzal Slimani Belaïli Gouiri Amoura Zerrouki Aït-Nouri Chaïbi Mebarakou Laïdouni Msakni Talbi Mejbri Skhiri Khazri Abdi Dräger Ben Romdhane Achouri Saâd Belhadj Benali Bouazza Chaouchi',
  ],
  WAF: [
    'Moussa Ibrahima Mamadou Abdoulaye Cheikh Ismaïla Sadio Idrissa Kalidou Pape Lamine Boulaye Nicolas Franck Sébastien Serge Simon Wilfried Amad Evan Seko Yves Amadou Boubacar Bamba Habib Kader Karim Eric Bryan André Vincent Christian Carlos Frank Didier Odilon Dango Issa Lassina',
    'Diallo Diop Ndiaye Sarr Mané Gueye Koulibaly Mendy Sow Ba Cissé Fall Faye Camara Touré Traoré Keita Konaté Kanté Coulibaly Diarra Doumbia Sangaré Haïdara Bissouma Kessié Haller Pépé Zaha Adingra Diakité Doucouré Fofana Kouamé Aubameyang Mbeumo Anguissa Choupo-Moting Onana Aboubakar Toko Ekambi Tchouaméni Bassogog Ouattara Kaboré Tapsoba Bertrand Dabo Sambou Wissa Kakuta Bakambu Mbemba Mayele Sangaré',
  ],
  NGA: [
    'Victor Samuel Ademola Alex Wilfred Kelechi Calvin Ahmed Moses Frank Emmanuel Taiwo Joe Chidera Kenneth Ola Fisayo Terem Raphael Jordan Mohammed Thomas Iñaki Antoine Kamaldeen Abdul Jeffrey Daniel Kudus Tariq Gideon Ernest',
    'Osimhen Lookman Iwobi Ndidi Iheanacho Aribo Onyekuru Simon Awoniyi Musa Chukwueze Ejuke Bassey Troost-Ekong Omeruo Aina Sadiq Onyeka Boniface Moffi Okoye Dele-Bashiru Ajayi Ogunleye Partey Ayew Williams Kudus Semenyo Fatawu Salisu Djiku Lamptey Sulemana Bukari Kyereh Ati-Zigi Mensah Asante Owusu Boateng Agyemang Osei Annan Amartey',
  ],
  RSA: [
    'Ronwen Percy Teboho Themba Lyle Thapelo Siyabonga Bongokuhle Thalente Aubrey Khuliso Mihlali Relebohile Oswin Evidence Sipho Mothobi Lebo Thabiso Kamogelo Grant Fawaaz Yusuf Iqraam',
    'Williams Tau Mokoena Zwane Foster Morena Ngezana Hlongwane Mbatha Modiba Mudau Mayambela Mofokeng Appollis Makgopa Mvala Kekana Mothiba Xulu Sibisi Maseko Basadien Mabaso Ndlovu Nkosi Dlamini Khumalo Zulu Mthembu Shabalala Sithole Cele',
  ],
  JPN: [
    'Takumi Kaoru Takefusa Wataru Daichi Ritsu Junya Ayase Kyogo Daizen Hidemasa Ko Takehiro Hiroki Yuki Shogo Kota Ao Keito Koki Reo Yukinari Yuito Kaishu Zion Sota Hayao Ryoya Takuma Daiki Yuta Kento Shuto',
    'Mitoma Kubo Endo Kamada Doan Minamino Ito Ueda Furuhashi Maeda Morita Itakura Tomiyasu Machida Taniguchi Suzuki Sugawara Nakamura Tanaka Takai Hatate Hashioka Sano Nakamura Osako Nagatomo Yoshida Kawabe Sekine Watanabe Takahashi Kobayashi Yamamoto Yamada Sasaki Matsumoto Inoue Kimura Hayashi Shimizu Yamaguchi Mori Ikeda Hashimoto',
  ],
  KOR: [
    'Heung-min Kang-in Min-jae Hee-chan Ui-jo Jae-sung In-beom Seung-ho Gue-sung Young-woo Jin-su Seung-gyu Hyeon-woo Tae-hwan Sang-ho Jun-ho Dong-gyeong Yang-hyun Ji-sung Seol-young Woo-yeong Hyun-jun Jun-hong Si-hoon',
    'Kim Lee Park Choi Jung Kang Cho Yoon Jang Lim Han Oh Seo Shin Kwon Hwang Ahn Song Jeon Hong Yoo Ko Moon Yang Son Bae Baek Heo Nam Seol',
  ],
  CHN: [
    'Wei Lei Hao Jun Yang Tao Peng Bin Jie Long Yu Xin Chao Ming Hui Bo Kai Zhen Yi Rui Zhiyuan Wu Xi Shihao Linpeng Jiahao Haoyang Yuning Boxuan',
    'Wang Li Zhang Liu Chen Yang Huang Zhao Wu Zhou Xu Sun Ma Zhu Hu Guo He Gao Lin Luo Zheng Liang Xie Song Tang Han Feng Deng Cao Peng Zeng Xiao Tian Dong Pan Yuan Cai Jiang Wei Yu Du',
  ],
  IRN: [
    'Mehdi Sardar Alireza Saeid Ali Ehsan Saman Milad Hossein Majid Ramin Morteza Shoja Mohammad Omid Allahyar Payam Karim Rouzbeh Aria',
    'Taremi Azmoun Jahanbakhsh Ezatolahi Karimi Hajsafi Ghoddos Mohammadi Kanaanizadegan Hosseini Rezaeian Pouraliganji Khalilzadeh Beiranvand Nourollahi Gholizadeh Sayyadmanesh Cheshmi Moharrami Rezaei Ahmadi Hosseini Mousavi Jafari Rahimi',
  ],
  USA: [
    'Christian Weston Tyler Gio Sergiño Tim Antonee Brenden Josh Folarin Ricardo Matt Chris Haji Malik Gianluca Yunus Johnny Cameron Miles Zack Jordan Mark Caden Diego Paxten Brandon Jalen Alex Joe Aidan Cade Cole Ben',
    'Pulisic McKennie Adams Reyna Dest Weah Robinson Aaronson Sargent Balogun Pepi Turner Richards Ream Tillman Wright Musah Scally Robinson Carter-Vickers Freeman Morris Cardoso Zimmerman Busio Steffen Aguilar McGuire Ferreira Johnson Miller Davis Wilson Anderson Thomas Jackson Martin Lee Thompson White Harris Clark Lewis Walker Hall Allen Young King Wright Scott Green Baker Adams Nelson Hill Campbell Mitchell Roberts Carter Phillips Evans Turner Torres Parker',
  ],
  AUS: [
    'Mathew Jackson Riley Harry Craig Aiden Nestory Mitchell Ajdin Jordan Kye Alessandro Cameron Connor Martin Kusini Nishan Garang Mohamed Lewis Jacob Ryan Max Jake Liam Callum Jai Lachlan Tyrese Kai Nathan',
    "Leckie Irvine Souttar Duke Goodwin McGree Hrustic Rowles Behich Boyle Atkinson Burgess Metcalfe Devlin Yengi Kuol Toure Miller Italiano Ryan O'Neill Bos Circati Geria Velupillay Taggart Wilkinson Cummings Mabil Arzani Smith Jones Brown Wilson Taylor Johnson White Martin Anderson Thompson Walker Harris Lee Ryan Robinson Kelly King",
  ],
  NZL: [
    'Chris Liberato Matthew Joe Kosta Marko Ben Elijah Tim Sarpreet Callum Logan Finn Michael Nando Alex Tyler Max Lachlan Jesse',
    'Wood Cacace Garbett Bell Barbarouses Stamenić Waine Just Payne Singh McCowatt Rogerson Surman Boxall Pijnaker Greive Bindon Crocombe Paulsen Randall Smith Brown Wilson Taylor Thompson Walker Clarke Edwards Harris Ngata Tuilagi',
  ],
  IND: [
    'Sunil Sandesh Gurpreet Anirudh Lallianzuala Sahal Liston Brandon Manvir Udanta Rahul Akash Jeakson Naorem Subhasish Anwar',
    'Chhetri Jhingan Sandhu Thapa Chhangte Samad Colaco Fernandes Singh Bheke Kuruniyan Mishra Bose Ali Mohanty Kumar Sharma Das Nair',
  ],
};

/** Map nation -> name pool. Mixed pools let some nations draw from two cultures. */
export const NATION_POOL: Record<string, string | [string, string, number]> = {
  ENG: 'ENG', WAL: 'ENG', NIR: 'IRL', SCO: 'SCO', IRL: 'IRL',
  ESP: 'ESP', POR: 'POR', BRA: 'BRA', ITA: 'ITA', FRA: ['FRA', 'WAF', 0.35], GER: 'GER', AUT: 'GER', SUI: ['GER', 'FRA', 0.35],
  NED: 'NED', BEL: ['BEL', 'WAF', 0.2], DEN: 'SCA', NOR: 'SCA', SWE: 'SCA', ISL: 'SCA', FIN: 'SCA',
  POL: 'POL', CZE: 'CZE', SVK: 'CZE', CRO: 'BAL', SRB: 'BAL', SVN: 'BAL', BIH: 'BAL', MNE: 'BAL', MKD: 'BAL', ALB: 'BAL', KOS: 'BAL', BUL: 'BAL',
  UKR: 'EEU', RUS: 'EEU', GEO: 'EEU', HUN: 'HUN', ROU: 'ROU', GRE: 'GRE', TUR: 'TUR', ISR: 'ARA',
  ARG: 'LAT', URU: 'LAT', COL: 'LAT', CHI: 'LAT', ECU: 'LAT', PAR: 'LAT', PER: 'LAT', VEN: 'LAT', BOL: 'LAT',
  MEX: 'MEX', USA: ['USA', 'MEX', 0.2], CAN: 'USA', CRC: 'LAT', PAN: 'LAT', HON: 'LAT', JAM: 'USA', HAI: 'WAF',
  JPN: 'JPN', KOR: 'KOR', CHN: 'CHN', AUS: 'AUS', NZL: 'NZL', IND: 'IND', IRN: 'IRN',
  KSA: 'ARA', UAE: 'ARA', QAT: 'ARA', IRQ: 'ARA', JOR: 'ARA', OMA: 'ARA', UZB: 'EEU', EGY: 'ARA',
  MAR: 'MAG', TUN: 'MAG', ALG: 'MAG', SEN: 'WAF', CIV: 'WAF', MLI: 'WAF', CMR: 'WAF', BFA: 'WAF', COD: 'WAF', GUI: 'WAF', CPV: 'POR',
  NGA: 'NGA', GHA: 'NGA', RSA: 'RSA', GAM: 'WAF', TOG: 'WAF', BEN: 'WAF', GAB: 'WAF', MOZ: 'POR', ANG: 'POR', ZIM: 'RSA', ZAM: 'RSA', ARM: 'EEU', LUX: ['FRA', 'GER', 0.5], EST: 'EEU',
};

const split = new Map<string, [string[], string[]]>();
export function poolNames(pool: string): [string[], string[]] {
  let s = split.get(pool);
  if (!s) {
    const p = NAME_POOLS[pool] ?? NAME_POOLS.ENG;
    s = [p[0].split(' '), splitLast(p[1])];
    split.set(pool, s);
  }
  return s;
}
// Dutch/compound surnames contain spaces ("van Dijk"); keep particles joined.
function splitLast(s: string): string[] {
  const out: string[] = [];
  const parts = s.split(' ');
  const particles = new Set(['de', 'van', 'der', 'den', 'Al', 'El', 'Ben', 'Kolo', 'da', 'dos']);
  let buf = '';
  for (const w of parts) {
    if (particles.has(w)) { buf += (buf ? ' ' : '') + w; continue; }
    out.push(buf ? buf + ' ' + w : w);
    buf = '';
  }
  return out;
}
