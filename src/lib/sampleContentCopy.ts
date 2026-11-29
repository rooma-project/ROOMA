import type { Language } from "./i18n";
import { getLanguageInfo } from "./i18n";
import { formatPrice } from "./formatPrice";

// Display-only translations for the existing sample records. Unknown text is preserved.
const copy = {
  "en": [
    "Modern student room",
    "Cozy shared apartment",
    "Bright private room",
    "Computer Engineering",
    "Architecture",
    "Industrial Engineering",
    "Economics",
    "I enjoy a tidy home, quiet study evenings and cooking with friends.",
    "I like exploring the city, working on creative projects and hosting friends.",
    "I prefer a calm home, flexible schedules and a friendly shared space with my cat.",
    "I value personal space, shared responsibilities and relaxed weekends.",
    "Wi-Fi",
    "Heating",
    "Study desk",
    "Washing machine",
    "Kitchen",
    "Balcony",
    "Private bathroom",
    "Shared bathroom",
    "Air conditioning",
    "Furniture"
  ],
  "tr": [
    "Modern öğrenci odası",
    "Sıcak bir paylaşımlı daire",
    "Aydınlık özel oda",
    "Bilgisayar Mühendisliği",
    "Mimarlık",
    "Endüstri Mühendisliği",
    "İktisat",
    "Düzenli bir evde yaşamayı, akşamları sessizce ders çalışmayı ve arkadaşlarımla yemek yapmayı seviyorum.",
    "Şehri keşfetmeyi, yaratıcı projelerle uğraşmayı ve arkadaşlarımı evde ağırlamayı seviyorum.",
    "Kedimle birlikte sakin bir evde, esnek bir düzende ve samimi bir ortamda yaşamayı tercih ediyorum.",
    "Kişisel alana, sorumlulukları paylaşmaya ve rahat hafta sonlarına önem veriyorum.",
    "Wi-Fi",
    "Isıtma",
    "Çalışma masası",
    "Çamaşır makinesi",
    "Mutfak",
    "Balkon",
    "Özel banyo",
    "Ortak banyo",
    "Klima",
    "Mobilya"
  ],
  "de": [
    "Modernes Studentenzimmer",
    "Gemütliche WG-Wohnung",
    "Helles Einzelzimmer",
    "Computertechnik",
    "Architektur",
    "Wirtschaftsingenieurwesen",
    "Volkswirtschaftslehre",
    "Ich mag ein ordentliches Zuhause, ruhige Lernabende und gemeinsames Kochen mit Freunden.",
    "Ich erkunde gerne die Stadt, arbeite an kreativen Projekten und lade Freunde ein.",
    "Ich wünsche mir mit meiner Katze ein ruhiges Zuhause mit flexiblen Tagesabläufen und einem freundlichen Miteinander.",
    "Mir sind Freiraum, geteilte Verantwortung und entspannte Wochenenden wichtig.",
    "WLAN",
    "Heizung",
    "Schreibtisch",
    "Waschmaschine",
    "Küche",
    "Balkon",
    "Eigenes Bad",
    "Gemeinschaftsbad",
    "Klimaanlage",
    "Möbel"
  ],
  "es": [
    "Habitación moderna para estudiantes",
    "Piso compartido acogedor",
    "Habitación individual luminosa",
    "Ingeniería informática",
    "Arquitectura",
    "Ingeniería industrial",
    "Economía",
    "Me gusta tener la casa ordenada, estudiar por las tardes en tranquilidad y cocinar con amigos.",
    "Me encanta descubrir la ciudad, dedicarme a proyectos creativos e invitar a mis amigos a casa.",
    "Prefiero un hogar tranquilo, horarios flexibles y un ambiente de convivencia agradable con mi gato.",
    "Valoro el espacio personal, el reparto de responsabilidades y los fines de semana tranquilos.",
    "Wi-Fi",
    "Calefacción",
    "Escritorio",
    "Lavadora",
    "Cocina",
    "Balcón",
    "Baño privado",
    "Baño compartido",
    "Aire acondicionado",
    "Mobiliario"
  ],
  "fr": [
    "Chambre étudiante moderne",
    "Appartement en colocation chaleureux",
    "Chambre individuelle lumineuse",
    "Génie informatique",
    "Architecture",
    "Génie industriel",
    "Économie",
    "J’aime avoir un logement bien rangé, étudier au calme le soir et cuisiner avec mes amis.",
    "J’aime découvrir la ville, travailler sur des projets créatifs et recevoir mes amis.",
    "Avec mon chat, je préfère un logement calme, des horaires souples et une colocation conviviale.",
    "Je tiens à mon espace personnel, au partage des responsabilités et aux week-ends tranquilles.",
    "Wi-Fi",
    "Chauffage",
    "Bureau",
    "Lave-linge",
    "Cuisine",
    "Balcon",
    "Salle de bains privée",
    "Salle de bains partagée",
    "Climatisation",
    "Mobilier"
  ],
  "it": [
    "Camera moderna per studenti",
    "Appartamento condiviso accogliente",
    "Camera singola luminosa",
    "Ingegneria informatica",
    "Architettura",
    "Ingegneria industriale",
    "Economia",
    "Mi piace vivere in una casa ordinata, studiare in tranquillità la sera e cucinare con gli amici.",
    "Mi piace esplorare la città, dedicarmi a progetti creativi e invitare gli amici a casa.",
    "Con il mio gatto preferisco una casa tranquilla, orari flessibili e una convivenza piacevole.",
    "Tengo ai miei spazi, alla condivisione delle responsabilità e ai fine settimana rilassanti.",
    "Wi-Fi",
    "Riscaldamento",
    "Scrivania",
    "Lavatrice",
    "Cucina",
    "Balcone",
    "Bagno privato",
    "Bagno condiviso",
    "Aria condizionata",
    "Arredi"
  ],
  "ru": [
    "Современная комната для студента",
    "Уютная квартира с соседями",
    "Светлая отдельная комната",
    "Компьютерная инженерия",
    "Архитектура",
    "Промышленная инженерия",
    "Экономика",
    "Мне нравится порядок дома, спокойная учёба по вечерам и совместная готовка с друзьями.",
    "Люблю исследовать город, заниматься творческими проектами и приглашать друзей домой.",
    "Предпочитаю спокойную домашнюю обстановку, гибкий распорядок и дружелюбное соседство, в том числе с моим котом.",
    "Ценю личное пространство, распределение домашних обязанностей и спокойные выходные.",
    "Wi-Fi",
    "Отопление",
    "Письменный стол",
    "Стиральная машина",
    "Кухня",
    "Балкон",
    "Отдельная ванная",
    "Общая ванная",
    "Кондиционер",
    "Мебель"
  ],
  "nb": [
    "Moderne studentrom",
    "Koselig kollektivleilighet",
    "Lyst enkeltrom",
    "Dataingeniørfag",
    "Arkitektur",
    "Industriell ingeniørvitenskap",
    "Samfunnsøkonomi",
    "Jeg liker å ha det ryddig hjemme, studere i ro om kvelden og lage mat med venner.",
    "Jeg liker å utforske byen, jobbe med kreative prosjekter og invitere venner hjem.",
    "Jeg foretrekker et rolig hjem, fleksible rutiner og et hyggelig bofellesskap sammen med katten min.",
    "Jeg setter pris på privatliv, delte plikter og avslappende helger.",
    "Wi-Fi",
    "Oppvarming",
    "Skrivebord",
    "Vaskemaskin",
    "Kjøkken",
    "Balkong",
    "Eget bad",
    "Felles bad",
    "Klimaanlegg",
    "Møbler"
  ],
  "ar": [
    "غرفة طلابية عصرية",
    "شقة مشتركة مريحة",
    "غرفة خاصة مشرقة",
    "هندسة الحاسوب",
    "الهندسة المعمارية",
    "الهندسة الصناعية",
    "الاقتصاد",
    "أحب أن يكون المنزل مرتباً، وأن أدرس بهدوء في المساء وأطبخ مع الأصدقاء.",
    "أحب استكشاف المدينة والعمل على مشاريع إبداعية واستضافة الأصدقاء.",
    "أفضل منزلاً هادئاً ومواعيد مرنة وأجواء ودية في السكن المشترك مع قطتي.",
    "أقدّر المساحة الشخصية وتقاسم المسؤوليات وقضاء عطلة نهاية أسبوع هادئة.",
    "واي فاي",
    "تدفئة",
    "مكتب للدراسة",
    "غسالة ملابس",
    "مطبخ",
    "شرفة",
    "حمام خاص",
    "حمام مشترك",
    "تكييف هواء",
    "أثاث"
  ],
  "pt": [
    "Quarto moderno para estudantes",
    "Apartamento partilhado acolhedor",
    "Quarto individual luminoso",
    "Engenharia informática",
    "Arquitetura",
    "Engenharia industrial",
    "Economia",
    "Gosto de ter a casa arrumada, estudar à noite com tranquilidade e cozinhar com amigos.",
    "Gosto de explorar a cidade, trabalhar em projetos criativos e receber amigos em casa.",
    "Prefiro uma casa tranquila, horários flexíveis e uma convivência agradável com o meu gato.",
    "Valorizo o espaço pessoal, a partilha de responsabilidades e os fins de semana tranquilos.",
    "Wi-Fi",
    "Aquecimento",
    "Secretária",
    "Máquina de lavar roupa",
    "Cozinha",
    "Varanda",
    "Casa de banho privativa",
    "Casa de banho partilhada",
    "Ar condicionado",
    "Mobília"
  ],
  "pl": [
    "Nowoczesny pokój studencki",
    "Przytulne mieszkanie współdzielone",
    "Jasny pokój jednoosobowy",
    "Inżynieria komputerowa",
    "Architektura",
    "Inżynieria przemysłowa",
    "Ekonomia",
    "Lubię porządek w domu, spokojną naukę wieczorami i gotowanie z przyjaciółmi.",
    "Lubię odkrywać miasto, pracować nad kreatywnymi projektami i zapraszać znajomych do domu.",
    "Wolę spokojny dom, elastyczny plan dnia i przyjazną atmosferę we wspólnym mieszkaniu z moim kotem.",
    "Cenię przestrzeń osobistą, podział obowiązków i spokojne weekendy.",
    "Wi-Fi",
    "Ogrzewanie",
    "Biurko",
    "Pralka",
    "Kuchnia",
    "Balkon",
    "Prywatna łazienka",
    "Wspólna łazienka",
    "Klimatyzacja",
    "Meble"
  ],
  "nl": [
    "Moderne studentenkamer",
    "Gezellig gedeeld appartement",
    "Lichte eigen kamer",
    "Computertechniek",
    "Architectuur",
    "Industriële techniek",
    "Economie",
    "Ik hou van een opgeruimd huis, rustige studieavonden en koken met vrienden.",
    "Ik ontdek graag de stad, werk aan creatieve projecten en nodig vrienden uit.",
    "Samen met mijn kat woon ik het liefst rustig, met flexibele routines en een fijne sfeer in huis.",
    "Ik hecht waarde aan persoonlijke ruimte, gedeelde verantwoordelijkheden en ontspannen weekenden.",
    "Wifi",
    "Verwarming",
    "Bureau",
    "Wasmachine",
    "Keuken",
    "Balkon",
    "Eigen badkamer",
    "Gedeelde badkamer",
    "Airconditioning",
    "Meubels"
  ],
  "uk": [
    "Сучасна студентська кімната",
    "Затишна квартира зі співмешканцями",
    "Світла окрема кімната",
    "Комп’ютерна інженерія",
    "Архітектура",
    "Промислова інженерія",
    "Економіка",
    "Люблю порядок удома, спокійне навчання ввечері та приготування їжі з друзями.",
    "Мені подобається досліджувати місто, працювати над творчими проєктами та запрошувати друзів додому.",
    "Віддаю перевагу спокійному дому, гнучкому розпорядку та дружній атмосфері спільного проживання з моїм котом.",
    "Ціную особистий простір, розподіл обов’язків і спокійні вихідні.",
    "Wi-Fi",
    "Опалення",
    "Письмовий стіл",
    "Пральна машина",
    "Кухня",
    "Балкон",
    "Окрема ванна кімната",
    "Спільна ванна кімната",
    "Кондиціонер",
    "Меблі"
  ],
  "ko": [
    "현대적인 학생용 방",
    "아늑한 셰어 아파트",
    "채광 좋은 개인실",
    "컴퓨터공학",
    "건축학",
    "산업공학",
    "경제학",
    "깔끔한 집과 저녁에 조용히 공부하는 시간, 친구들과 함께 요리하는 것을 좋아해요.",
    "도시를 둘러보고 창의적인 프로젝트를 하거나 친구들을 집에 초대하는 것을 좋아해요.",
    "반려묘와 함께 조용하고 유연한 일상을 보내며 친근한 분위기에서 살고 싶어요.",
    "개인 공간을 존중하고 집안일을 나누며 여유로운 주말을 보내는 것을 중요하게 생각해요.",
    "Wi-Fi",
    "난방",
    "책상",
    "세탁기",
    "주방",
    "발코니",
    "전용 욕실",
    "공용 욕실",
    "에어컨",
    "가구"
  ],
  "hr": [
    "Moderna studentska soba",
    "Ugodan zajednički stan",
    "Svijetla jednokrevetna soba",
    "Računalno inženjerstvo",
    "Arhitektura",
    "Industrijsko inženjerstvo",
    "Ekonomija",
    "Volim uredan dom, mirne večeri uz učenje i kuhanje s prijateljima.",
    "Volim istraživati grad, raditi na kreativnim projektima i ugostiti prijatelje.",
    "Sa svojom mačkom želim živjeti u mirnom domu, uz fleksibilan raspored i ugodno zajedničko stanovanje.",
    "Cijenim osobni prostor, podjelu obveza i opuštene vikende.",
    "Wi-Fi",
    "Grijanje",
    "Radni stol",
    "Perilica rublja",
    "Kuhinja",
    "Balkon",
    "Vlastita kupaonica",
    "Zajednička kupaonica",
    "Klimatizacija",
    "Namještaj"
  ],
  "ja": [
    "モダンな学生向けの部屋",
    "居心地のよいシェアアパート",
    "明るい個室",
    "コンピュータ工学",
    "建築学",
    "産業工学",
    "経済学",
    "きれいに整った家で、夜は静かに勉強したり、友人と料理を楽しんだりするのが好きです。",
    "街を散策したり、創作活動に取り組んだり、友人を家に招いたりするのが好きです。",
    "猫と一緒に、落ち着いた家で柔軟な生活リズムを保ち、気持ちよく共同生活を送りたいです。",
    "お互いのプライベートな空間や家事の分担、のんびり過ごす週末を大切にしています。",
    "Wi-Fi",
    "暖房",
    "勉強机",
    "洗濯機",
    "キッチン",
    "バルコニー",
    "専用バスルーム",
    "共用バスルーム",
    "エアコン",
    "家具"
  ],
  "zh": [
    "现代学生房",
    "温馨合租公寓",
    "明亮独立房间",
    "计算机工程",
    "建筑学",
    "工业工程",
    "经济学",
    "我喜欢整洁的家、安静的晚间学习时光，也喜欢和朋友一起做饭。",
    "我喜欢探索城市、做创意项目，也喜欢邀请朋友来家里做客。",
    "我希望和我的猫一起住在安静的家里，作息灵活，与室友友好相处。",
    "我重视个人空间、共同分担家务和轻松的周末。",
    "无线网络",
    "供暖",
    "书桌",
    "洗衣机",
    "厨房",
    "阳台",
    "独立卫浴",
    "共用卫浴",
    "空调",
    "家具"
  ],
  "el": [
    "Σύγχρονο φοιτητικό δωμάτιο",
    "Άνετο διαμέρισμα για συγκατοίκηση",
    "Φωτεινό ιδιωτικό δωμάτιο",
    "Μηχανική υπολογιστών",
    "Αρχιτεκτονική",
    "Βιομηχανική μηχανική",
    "Οικονομικά",
    "Μου αρέσει ένα τακτοποιημένο σπίτι, ήσυχα βράδια με διάβασμα και μαγείρεμα με φίλους.",
    "Μου αρέσει να εξερευνώ την πόλη, να ασχολούμαι με δημιουργικά έργα και να φιλοξενώ φίλους.",
    "Προτιμώ ένα ήσυχο σπίτι, ευέλικτο πρόγραμμα και φιλική συγκατοίκηση μαζί με τη γάτα μου.",
    "Εκτιμώ τον προσωπικό χώρο, το μοίρασμα των υποχρεώσεων και τα χαλαρά Σαββατοκύριακα.",
    "Wi-Fi",
    "Θέρμανση",
    "Γραφείο",
    "Πλυντήριο ρούχων",
    "Κουζίνα",
    "Μπαλκόνι",
    "Ιδιωτικό μπάνιο",
    "Κοινόχρηστο μπάνιο",
    "Κλιματισμός",
    "Έπιπλα"
  ],
  "bg": [
    "Модерна студентска стая",
    "Уютен споделен апартамент",
    "Светла самостоятелна стая",
    "Компютърно инженерство",
    "Архитектура",
    "Индустриално инженерство",
    "Икономика",
    "Обичам подреден дом, спокойни вечери за учене и готвене с приятели.",
    "Обичам да опознавам града, да работя по творчески проекти и да каня приятели у дома.",
    "Предпочитам спокоен дом, гъвкав график и приятелска атмосфера в споделено жилище с котката ми.",
    "Ценя личното пространство, споделените отговорности и спокойните уикенди.",
    "Wi-Fi",
    "Отопление",
    "Бюро",
    "Пералня",
    "Кухня",
    "Балкон",
    "Самостоятелна баня",
    "Обща баня",
    "Климатик",
    "Мебели"
  ]
} as const satisfies Record<Language, readonly string[]>;

function translated(locale: Language, index: number, original: string): string {
  return copy[locale]?.[index] ?? original;
}
export function localizeRoomTitle(locale: Language, room: { id: number; title: string }): string {
  const index = room.id - 1;
  return index >= 0 && index < 3 && copy.en[index] === room.title ? translated(locale,index,room.title) : room.title;
}
export function localizeDepartment(locale: Language, profile: { id: number; department: string }): string {
  const index = profile.id + 2;
  return profile.id >= 1 && profile.id <= 4 && copy.en[index] === profile.department ? translated(locale,index,profile.department) : profile.department;
}
export function localizeBio(locale: Language, profile: { id: number; bio: string }): string {
  const index = profile.id + 6;
  return profile.id >= 1 && profile.id <= 4 && copy.en[index] === profile.bio ? translated(locale,index,profile.bio) : profile.bio;
}

// Only translate exact known demo descriptions, never arbitrary user text.
const roomContent = {
  "en": {
    "room1": "A modern furnished room designed for comfortable student living, with a dedicated study area.",
    "room2": "A cozy student room in a shared apartment with comfortable common areas.",
    "room3": "A spacious private room with natural light and plenty of space for studying.",
    "sharedKitchen": "Shared kitchen",
    "wardrobe": "Wardrobe"
  },
  "tr": {
    "room1": "Öğrenci yaşamına uygun, rahat ve modern bir eşyalı oda. Kendine ait bir çalışma alanı da bulunuyor.",
    "room2": "Rahat ortak kullanım alanları bulunan paylaşımlı bir dairede, öğrenciler için sıcak ve konforlu bir oda.",
    "room3": "Gün ışığı alan, ders çalışmak için geniş bir alan sunan ferah bir özel oda.",
    "sharedKitchen": "Ortak mutfak",
    "wardrobe": "Gardırop"
  },
  "de": {
    "room1": "Ein modernes, möbliertes Zimmer für einen angenehmen Studienalltag mit eigenem Lernbereich.",
    "room2": "Ein gemütliches Studentenzimmer in einer Wohngemeinschaft mit einladenden Gemeinschaftsräumen.",
    "room3": "Ein geräumiges Einzelzimmer mit Tageslicht und viel Platz zum Lernen.",
    "sharedKitchen": "Gemeinschaftsküche",
    "wardrobe": "Kleiderschrank"
  },
  "es": {
    "room1": "Una habitación moderna y amueblada, pensada para la vida estudiantil, con una zona de estudio propia.",
    "room2": "Una acogedora habitación para estudiantes en un piso compartido con zonas comunes cómodas.",
    "room3": "Una habitación individual espaciosa, con luz natural y mucho sitio para estudiar.",
    "sharedKitchen": "Cocina compartida",
    "wardrobe": "Armario"
  },
  "fr": {
    "room1": "Une chambre moderne et meublée, pensée pour le confort des étudiants, avec un espace dédié au travail.",
    "room2": "Une chambre étudiante chaleureuse dans un appartement en colocation doté d’espaces communs confortables.",
    "room3": "Une chambre individuelle spacieuse, baignée de lumière naturelle, avec beaucoup de place pour étudier.",
    "sharedKitchen": "Cuisine commune",
    "wardrobe": "Armoire"
  },
  "it": {
    "room1": "Una camera moderna e arredata, pensata per la vita degli studenti, con uno spazio dedicato allo studio.",
    "room2": "Una camera accogliente per studenti in un appartamento condiviso con comodi spazi comuni.",
    "room3": "Una camera privata spaziosa, con luce naturale e tanto spazio per studiare.",
    "sharedKitchen": "Cucina condivisa",
    "wardrobe": "Armadio"
  },
  "ru": {
    "room1": "Современная меблированная комната для комфортной студенческой жизни с отдельной зоной для учёбы.",
    "room2": "Уютная комната для студента в общей квартире с комфортными зонами совместного пользования.",
    "room3": "Просторная отдельная комната с естественным освещением и большим пространством для учёбы.",
    "sharedKitchen": "Общая кухня",
    "wardrobe": "Шкаф для одежды"
  },
  "nb": {
    "room1": "Et moderne, møblert rom tilpasset studentlivet, med egen plass til å studere.",
    "room2": "Et koselig studentrom i en delt leilighet med trivelige fellesområder.",
    "room3": "Et romslig privat rom med dagslys og god plass til å studere.",
    "sharedKitchen": "Felles kjøkken",
    "wardrobe": "Garderobeskap"
  },
  "ar": {
    "room1": "غرفة عصرية مفروشة توفر للطلاب إقامة مريحة، مع مساحة مخصصة للدراسة.",
    "room2": "غرفة طلابية مريحة في شقة مشتركة تضم مساحات مشتركة مريحة.",
    "room3": "غرفة خاصة واسعة تتمتع بإضاءة طبيعية ومساحة كافية للدراسة.",
    "sharedKitchen": "مطبخ مشترك",
    "wardrobe": "خزانة ملابس"
  },
  "pt": {
    "room1": "Um quarto moderno e mobilado, pensado para uma vida de estudante confortável, com um espaço dedicado ao estudo.",
    "room2": "Um quarto acolhedor para estudantes num apartamento partilhado com zonas comuns confortáveis.",
    "room3": "Um quarto privado espaçoso, com luz natural e bastante espaço para estudar.",
    "sharedKitchen": "Cozinha partilhada",
    "wardrobe": "Roupeiro"
  },
  "pl": {
    "room1": "Nowoczesny, umeblowany pokój zapewniający studentom komfortowe warunki do życia, z wydzielonym miejscem do nauki.",
    "room2": "Przytulny pokój studencki w mieszkaniu współdzielonym z wygodnymi przestrzeniami wspólnymi.",
    "room3": "Przestronny pokój na wyłączność, z naturalnym światłem i dużą ilością miejsca do nauki.",
    "sharedKitchen": "Wspólna kuchnia",
    "wardrobe": "Szafa"
  },
  "nl": {
    "room1": "Een moderne, gemeubileerde kamer voor een comfortabel studentenleven, met een eigen studieplek.",
    "room2": "Een gezellige studentenkamer in een gedeeld appartement met comfortabele gemeenschappelijke ruimtes.",
    "room3": "Een ruime privékamer met daglicht en volop ruimte om te studeren.",
    "sharedKitchen": "Gedeelde keuken",
    "wardrobe": "Kledingkast"
  },
  "uk": {
    "room1": "Сучасна мебльована кімната для комфортного студентського життя з окремою зоною для навчання.",
    "room2": "Затишна студентська кімната у спільній квартирі зі зручними зонами загального користування.",
    "room3": "Простора окрема кімната з природним освітленням і достатньою кількістю місця для навчання.",
    "sharedKitchen": "Спільна кухня",
    "wardrobe": "Шафа для одягу"
  },
  "ko": {
    "room1": "편안한 학생 생활을 위해 마련된 현대적인 가구가 갖춰진 방으로, 공부할 수 있는 전용 공간이 있습니다.",
    "room2": "편안한 공용 공간을 갖춘 셰어 아파트의 아늑한 학생용 방입니다.",
    "room3": "자연광이 잘 들어오고 공부할 공간도 넉넉한 개인실입니다.",
    "sharedKitchen": "공용 주방",
    "wardrobe": "옷장"
  },
  "hr": {
    "room1": "Moderna namještena soba prilagođena ugodnom studentskom životu, s posebnim prostorom za učenje.",
    "room2": "Ugodna studentska soba u zajedničkom stanu s udobnim zajedničkim prostorima.",
    "room3": "Prostrana privatna soba s prirodnim svjetlom i mnogo mjesta za učenje.",
    "sharedKitchen": "Zajednička kuhinja",
    "wardrobe": "Ormar za odjeću"
  },
  "ja": {
    "room1": "快適な学生生活を考えて整えられた、モダンな家具付きの部屋です。専用の勉強スペースもあります。",
    "room2": "居心地のよい共用スペースがあるシェアアパートの、学生向けの落ち着いた部屋です。",
    "room3": "自然光が入り、勉強するスペースも十分にある広々とした個室です。",
    "sharedKitchen": "共用キッチン",
    "wardrobe": "クローゼット"
  },
  "zh": {
    "room1": "这是一间现代化的带家具房间，专为舒适的学生生活打造，并设有独立的学习区域。",
    "room2": "合租公寓内温馨的学生房间，配有舒适的公共活动空间。",
    "room3": "宽敞明亮的独立房间，自然采光充足，并有足够的学习空间。",
    "sharedKitchen": "共用厨房",
    "wardrobe": "衣柜"
  },
  "el": {
    "room1": "Ένα μοντέρνο, επιπλωμένο δωμάτιο για άνετη φοιτητική ζωή, με ξεχωριστό χώρο μελέτης.",
    "room2": "Ένα ζεστό και φιλόξενο φοιτητικό δωμάτιο σε κοινόχρηστο διαμέρισμα με άνετους κοινόχρηστους χώρους.",
    "room3": "Ένα ευρύχωρο ιδιωτικό δωμάτιο με φυσικό φως και άφθονο χώρο για διάβασμα.",
    "sharedKitchen": "Κοινόχρηστη κουζίνα",
    "wardrobe": "Ντουλάπα"
  },
  "bg": {
    "room1": "Модерна обзаведена стая за комфортен студентски живот с обособено място за учене.",
    "room2": "Уютна студентска стая в споделен апартамент с удобни общи пространства.",
    "room3": "Просторна самостоятелна стая с естествена светлина и достатъчно място за учене.",
    "sharedKitchen": "Обща кухня",
    "wardrobe": "Гардероб"
  }
} as const satisfies Record<Language, Record<"room1" | "room2" | "room3" | "sharedKitchen" | "wardrobe", string>>;

export function localizeRoomDescription(locale: Language, room: { id: number; description: string }): string {
  const key = room.id === 1 ? "room1" : room.id === 2 ? "room2" : room.id === 3 ? "room3" : undefined;
  if (!key || roomContent.en[key] !== room.description) return room.description;
  return roomContent[locale]?.[key] ?? room.description;
}

const amenityAliases: Record<string, number> = { "wi-fi":11, wifi:11, heating:12, "study desk":13, desk:13, "washing machine":14, kitchen:15, balcony:16, "private bathroom":17, "shared bathroom":18, "air conditioning":19, furniture:20 };
export function localizeAmenity(locale: Language, value: string): string {
  const key = value.trim().toLowerCase();
  if (key === "shared kitchen") return roomContent[locale]?.sharedKitchen ?? value;
  if (key === "wardrobe") return roomContent[locale]?.wardrobe ?? value;
  const index = Object.prototype.hasOwnProperty.call(amenityAliases,key) ? amenityAliases[key] : undefined;
  return index === undefined ? value : translated(locale,index,value);
}
export function localizedPrice(locale: Language, amount: number): string {
  return formatPrice(amount,{locale:getLanguageInfo(locale).locale});
}
export function localizedNumber(locale: Language, amount: number): string {
  return new Intl.NumberFormat(getLanguageInfo(locale).locale,{maximumFractionDigits:2}).format(amount);
}
