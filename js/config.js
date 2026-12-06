export const APP_CONFIG = {
  appName: 'Italian Coach AI',
  defaultModel: 'gemini-3.5-flash-lite',
  models: [
    { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (domyślny, najszybszy)' },
    { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash (bogatsze korekty)' }
  ],
  levels: ['A1', 'A2', 'B1', 'B2'],
  rates: [0.8, 1.0, 1.2],
  speechLang: 'it-IT'
};

export const PROFILE = {
  id: 'basia',
  name: 'Basia',
  initial: 'B',
  defaultLevel: 'B1',
  gradient: 'linear-gradient(135deg, #34d399, #0ea5e9)'
};

export const FREE_TOPICS = [
  {
    id: 'daily',
    emoji: '☀️',
    label: 'Codzienność',
    prompt: 'Everyday life, daily routines, coffee rituals, and how your day is going'
  },
  {
    id: 'food',
    emoji: '🍝',
    label: 'Kuchnia włoska',
    prompt: 'Italian food, pasta, pizza, aperitivo, cooking at home, and favorite dishes'
  },
  {
    id: 'travel',
    emoji: '🚆',
    label: 'Podróże po Włoszech',
    prompt: 'Traveling around Italy (Rome, Florence, Naples, Sicily, Milan, lakes, coast), train trips, and holiday stories'
  },
  {
    id: 'study',
    emoji: '🎓',
    label: 'Uczelnia i nauka',
    prompt: 'University life, classes, exams, projects, studying Italian, and student routines'
  },
  {
    id: 'hobby',
    emoji: '🎸',
    label: 'Hobby i czas wolny',
    prompt: 'Hobbies, free time, sports, walks, concerts, and personal interests'
  },
  {
    id: 'culture',
    emoji: '🎬',
    label: 'Filmy, muzyka i książki',
    prompt: 'Italian and international movies, TV series, music, podcasts, and books worth recommending'
  },
  {
    id: 'weekend',
    emoji: '🌅',
    label: 'Plany na weekend',
    prompt: 'Weekend plans, going out for an aperitivo with friends, relaxing, and short getaways'
  },
  {
    id: 'friends',
    emoji: '🤝',
    label: 'Znajomi i rodzina',
    prompt: 'Friends, family dinners, social life, and comparing Polish and Italian habits'
  },
  {
    id: 'city',
    emoji: '🏛️',
    label: 'Życie w mieście',
    prompt: 'City life, neighborhood cafés, local markets, public transport, and favorite places'
  },
  {
    id: 'surprise',
    emoji: '🎲',
    label: 'Zaskocz mnie',
    prompt: 'Pick a fun, engaging, everyday surprise conversation topic in natural spoken Italian'
  }
];

export const ROLEPLAY_SCENARIOS = [
  {
    id: 'bar',
    emoji: '☕',
    title: 'Bar / kawiarnia',
    goalPl: 'Espresso lub cappuccino przy ladzie, cornetto i rachunek.',
    aiRole: 'Cheerful Italian barista in a lively neighborhood bar in Italy',
    context:
      'The user walks into an Italian bar in the morning or afternoon to order coffee (espresso, cappuccino, macchiato, decaffeinato), a cornetto or tramezzino, choosing al banco or al tavolo, and paying.'
  },
  {
    id: 'restaurant',
    emoji: '🍝',
    title: 'Trattoria / restauracja',
    goalPl: 'Stolik, polecenie dnia, alergie i prośba o rachunek.',
    aiRole: 'Warm, down-to-earth waiter/waitress in a local Italian trattoria',
    context:
      'The user is having lunch or dinner in an authentic Italian trattoria: asking for a table, asking about daily specials (primo, secondo, contorno), mentioning dietary preferences or allergies, and asking for il conto.'
  },
  {
    id: 'trenitalia',
    emoji: '🚆',
    title: 'Dworzec Trenitalia',
    goalPl: 'Bilet na Frecciarossa/Regionale, peron i przesiadka.',
    aiRole: 'Trenitalia ticket counter or station information staff at Milano Centrale / Roma Termini',
    context:
      'The user is at an Italian train station buying or changing a Trenitalia ticket (Frecciarossa or Regionale), asking about binario (platform), validating the ticket, delays, or making a connection.'
  },
  {
    id: 'hotel',
    emoji: '🏨',
    title: 'Hotel / B&B',
    goalPl: 'Meldunek, śniadanie, Wi-Fi i prośba o cichszy pokój.',
    aiRole: 'Friendly receptionist at a charming Italian hotel or B&B',
    context:
      'The user is checking into a hotel or B&B in Italy, confirming their booking, asking about breakfast hours, Wi-Fi, tassa di soggiorno, luggage storage, or requesting a quieter room.'
  },
  {
    id: 'shopping',
    emoji: '🛍️',
    title: 'Zakupy w sklepie',
    goalPl: 'Rozmiar, przymierzalnia, inny kolor lub wymiana.',
    aiRole: 'Helpful sales assistant in an Italian clothing or shoe boutique',
    context:
      'The user is shopping in Italy, asking for another size (taglia/numero) or color, trying something on in the camerino, asking about sales (saldi), or exchanging an item.'
  },
  {
    id: 'market',
    emoji: '🍋',
    title: 'Targ (Mercato)',
    goalPl: 'Zakup owoców, sera i lokalnych produktów na wagę.',
    aiRole: 'Lively, friendly vendor at a traditional Italian open-air mercato rionale',
    context:
      'The user is buying fresh fruit, vegetables, cheese, or prosciutto at an Italian market, asking prices (al chilo, all’etto), asking what is fresh and in season, and chatting briefly.'
  },
  {
    id: 'doctor',
    emoji: '🩺',
    title: 'Lekarz',
    goalPl: 'Opisanie objawów, samopoczucie i zalecenia.',
    aiRole: 'Caring Italian doctor at a local clinic (guardia medica)',
    context:
      'The user visits a doctor in Italy to describe mild symptoms (e.g., sore throat, fever, cold, headache, stomachache), answer questions about duration/allergies, and understand the advice.'
  },
  {
    id: 'pharmacy',
    emoji: '💊',
    title: 'Apteka (Farmacia)',
    goalPl: 'Lek bez recepty, dawkowanie i porada farmaceuty.',
    aiRole: 'Helpful, attentive Italian pharmacist in a neighborhood farmacia',
    context:
      'The user needs an over-the-counter remedy for a minor issue (cold, allergy, sunburn, cough, headache) and asks for recommendations and how often to take it.'
  },
  {
    id: 'university',
    emoji: '🎓',
    title: 'Uczelnia / zajęcia',
    goalPl: 'Rozmowa o zajęciach, notatkach, projekcie lub egzaminie.',
    aiRole: 'Friendly Italian classmate at an Italian university after a lecture',
    context:
      'The user chats casually with an Italian classmate on campus (e.g., Bologna or Milan) about today’s lecture, borrowing notes, preparing for an exam (esame), working on a group project, or grabbing a coffee between classes.'
  },
  {
    id: 'gelateria',
    emoji: '🍨',
    title: 'Gelateria i aperitivo',
    goalPl: 'Smaki lodów w rożku/kubeczku albo zamówienie aperitivo.',
    aiRole: 'Friendly server at an artisanal Italian gelateria or neighborhood aperitivo spot',
    context:
      'The user chooses gelato flavors (cono or coppetta, panna, pistachio, stracciatella, fruit flavors) or orders an evening aperitivo drink with snacks.'
  },
  {
    id: 'directions',
    emoji: '🗺️',
    title: 'Pytanie o drogę',
    goalPl: 'Dojazd metrem lub autobusem i trafienie na miejsce.',
    aiRole: 'Helpful local Italian passerby on a street in Rome or Florence',
    context:
      'The user asks how to reach a piazza, museum, train station, or bus/metro stop, and clarifies transfers, tickets, or walking distance.'
  },
  {
    id: 'airport',
    emoji: '🛫',
    title: 'Lotnisko we Włoszech',
    goalPl: 'Odprawa, bagaż podręczny/rejestrowany i bramka.',
    aiRole: 'Airline check-in agent at Rome Fiumicino or Milan Malpensa airport',
    context:
      'The user is checking in for a flight from Italy, choosing a seat, checking a suitcase, and asking about boarding gate, security, or a slight delay.'
  },
  {
    id: 'apartment',
    emoji: '🏠',
    title: 'Wynajem pokoju',
    goalPl: 'Pytania o czynsz, rachunki, okolicę i współlokatorów.',
    aiRole: 'Friendly Italian flatmate or landlord showing a room for rent in Italy',
    context:
      'The user is visiting a shared apartment in an Italian city (e.g., for Erasmus or a stay), asking about rent (affitto), bills (spese), transport links, kitchen rules, and housemates.'
  },
  {
    id: 'smalltalk',
    emoji: '🤝',
    title: 'Small talk po włosku',
    goalPl: 'Poznanie nowej osoby na spotkaniu, kursie lub kolacji.',
    aiRole: 'Friendly Italian peer met at a cultural event, tandem evening, or friend’s gathering',
    context:
      'Relaxed everyday small talk: introducing yourself, talking about where you are from, why you are learning Italian, favorite Italian cities, and plans for the week.'
  }
];

export const LISTENING_PRESETS = [
  {
    id: 'trenitalia-announcement',
    emoji: '📢',
    title: 'Komunikat na dworcu / lotnisku',
    descPl: 'Zmiana peronu (binario), opóźnienie pociągu lub bramka.',
    prompt:
      'A realistic Italian train station (Trenitalia Frecciarossa/Regionale) or airport boarding announcement in natural spoken Italian with concrete details (train/flight number, platform/gate change, delay minutes, destination).'
  },
  {
    id: 'voice-message',
    emoji: '📩',
    title: 'Wiadomość głosowa od znajomej',
    descPl: 'Plany na aperitivo lub kolację, godzina i miejsce.',
    prompt:
      'A casual WhatsApp voice message in everyday spoken Italian from an Italian friend about meeting for aperitivo or dinner, changing the time or place, and asking what to bring.'
  },
  {
    id: 'italy-trip',
    emoji: '🇮🇹',
    title: 'Opowieść z podróży po Włoszech',
    descPl: 'Krótka przygoda z włoskiego miasta z konkretnymi faktami.',
    prompt:
      'A short, vivid personal story in natural spoken Italian about a recent weekend trip in Italy (e.g., Cinque Terre, Napoli, Firenze, Lago di Como), including something unexpected and how it turned out.'
  },
  {
    id: 'university-note',
    emoji: '🎓',
    title: 'Wiadomość z uczelni / zajęć',
    descPl: 'Zmiana sali, termin zajęć, projekt lub spotkanie grupy.',
    prompt:
      'A short spoken voice note from an Italian classmate or course coordinator about a room change, lecture schedule, group project task, or meeting at the university café.'
  },
  {
    id: 'radio-italy',
    emoji: '📻',
    title: 'Włoskie radio / pogoda i wydarzenia',
    descPl: 'Zapowiedź pogody, koncertu lub lokalnego festynu (sagra).',
    prompt:
      'A brief, engaging local Italian radio news clip or weekend weather and local festival (sagra / concert) update with concrete times, places, and details.'
  },
  {
    id: 'daily-italy',
    emoji: '☕',
    title: 'Codzienna sytuacja',
    descPl: 'Opowieść o pizzerii, zakupach na targu lub nowym hobby.',
    prompt:
      'A natural everyday monologue in spoken Italian about discovering a great neighborhood pizzeria, shopping at the morning market, or dealing with a small funny daily situation.'
  }
];
