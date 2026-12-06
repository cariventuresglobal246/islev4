const SUPPORTED_TOURISM_LANGUAGES = new Set(['en', 'es', 'fr', 'ht', 'nl', 'pap']);

const TOURISM_DATE_LOCALES = {
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  ht: 'ht-HT',
  nl: 'nl-NL',
  pap: 'pap-AW',
};

const TOURISM_WEEKDAY_LABELS = {
  en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  es: ['D', 'L', 'M', 'M', 'J', 'V', 'S'],
  fr: ['D', 'L', 'M', 'M', 'J', 'V', 'S'],
  ht: ['D', 'L', 'M', 'M', 'J', 'V', 'S'],
  nl: ['Z', 'M', 'D', 'W', 'D', 'V', 'Z'],
  pap: ['D', 'L', 'M', 'R', 'H', 'B', 'S'],
};

const TOURISM_WEEKDAY_NAMES = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  es: ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'],
  fr: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
  ht: ['dimanch', 'lendi', 'madi', 'mekredi', 'jedi', 'vandredi', 'samdi'],
  nl: ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'],
  pap: ['diadomingo', 'dialuna', 'diamars', 'diarazon', 'diahuebs', 'diabierna', 'diasabra'],
};

const TOURISM_MONTH_NAMES = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  fr: ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'],
  ht: ['janvye', 'fevriye', 'mas', 'avril', 'me', 'jen', 'jiye', 'out', 'septanm', 'oktob', 'novanm', 'desanm'],
  nl: ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'],
  pap: ['yanuari', 'februari', 'mart', 'aprel', 'mei', 'yuni', 'yuli', 'ougustus', 'september', 'oktober', 'november', 'desember'],
};

const TOURISM_COPY = {
  en: {
    notSet: 'Not set',
    notSignedInYet: 'You are not signed in yet. Please sign in and try again.',
    noTipAvailableRightNow: 'No tip available right now.',
    tryAnotherCategory: 'Try another category.',
    noTipTryAnotherCategory: 'No tip available right now. Try another category.',
    failedToLoadTip: 'Failed to load tip',
    tip: 'Tip',
    noTipToAddYet: 'No tip to add yet.',
    addedToYourActivities: 'Added to your Activities.',
    failedToAddActivity: 'Failed to add activity',
    noGroupFoundForThisTripYet: 'No group found for this trip yet. Join or create a group first.',
    addedAsGroupDecision: 'Added as a Group Decision.',
    failedToAddGroupDecision: 'Failed to add group decision',
    requestFailedStatus: 'Request failed ({{status}})',
    missingBearerToken: 'Missing Bearer token',
    invalidToken: 'Invalid token',
    invalidOrExpiredToken: 'Invalid or expired token',
    authMiddlewareError: 'Authentication error',
    invalidColumn: 'Invalid column',
    missingItems: 'Missing items',
    groupIdRequired: 'group_id is required',
    questionMetaRequired: 'question or meta is required',
    tourismTip: 'Tourist tip',
    tipPlural: 'Tips',
    tripOverview: 'Trip Overview',
    openFullDashboard: 'Open full dashboard',
    more: 'More',
    budget: 'Budget',
    daysLeft: 'Days left',
    stay: 'Stay',
    bucketList: 'Bucket List',
    active: 'Active',
    off: 'Off',
    generateTips: 'Generate Tips',
    getATip: 'Get a tip',
    generateAnotherTip: 'Generate another tip',
    generate: 'Generate',
    facts: 'Facts',
    calendar: 'Calendar',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    tripDates: 'Trip dates',
    activityScheduled: 'Activity scheduled',
    noTripActivityDatesYet: 'No trip/activity dates yet',
    loading: 'Loading',
    close: 'Close',
    noLocationProvided: 'No location provided',
    festivals: 'Festivals',
    highlights: 'Highlights',
    date: 'Date',
    time: 'Time',
    openInGoogleMaps: 'Open in Google Maps',
    openMap: 'Open Map',
    addThisTipToYourActivities: 'Add this tip to your activities',
    addActivity: 'Add Activity',
    createAGroupDecisionForThisTip: 'Create a group decision for this tip',
    addGroupDecision: 'Add Group Decision',
    getAnotherRandomTip: 'Get another random tip',
    nextTip: 'Next Tip',
    food: 'Food',
    entertainment: 'Entertainment',
    beaches: 'Beaches',
    adventure: 'Adventure',
    tours: 'Tours',
    activities: 'Activities',
  },
  es: {
    notSet: 'No configurado',
    notSignedInYet: 'Aun no has iniciado sesion. Inicia sesion y vuelve a intentarlo.',
    noTipAvailableRightNow: 'No hay ningun consejo disponible ahora mismo.',
    tryAnotherCategory: 'Prueba otra categoria.',
    noTipTryAnotherCategory: 'No hay ningun consejo disponible ahora mismo. Prueba otra categoria.',
    failedToLoadTip: 'No se pudo cargar el consejo',
    tip: 'Consejo',
    noTipToAddYet: 'Todavia no hay ningun consejo para agregar.',
    addedToYourActivities: 'Se agrego a tus actividades.',
    failedToAddActivity: 'No se pudo agregar la actividad',
    noGroupFoundForThisTripYet: 'Todavia no se encontro un grupo para este viaje. Unete o crea un grupo primero.',
    addedAsGroupDecision: 'Se agrego como decision de grupo.',
    failedToAddGroupDecision: 'No se pudo agregar la decision de grupo',
    requestFailedStatus: 'La solicitud fallo ({{status}})',
    missingBearerToken: 'Falta el token Bearer',
    invalidToken: 'Token invalido',
    invalidOrExpiredToken: 'Token invalido o vencido',
    authMiddlewareError: 'Error de autenticacion',
    invalidColumn: 'Columna invalida',
    missingItems: 'Faltan elementos',
    groupIdRequired: 'group_id es obligatorio',
    questionMetaRequired: 'question o meta es obligatorio',
    tourismTip: 'Consejo turistico',
    tipPlural: 'Consejos',
    tripOverview: 'Resumen del viaje',
    openFullDashboard: 'Abrir panel completo',
    more: 'Mas',
    budget: 'Presupuesto',
    daysLeft: 'Dias restantes',
    stay: 'Estadia',
    bucketList: 'Lista de deseos',
    active: 'Activo',
    off: 'Desactivado',
    generateTips: 'Generar consejos',
    getATip: 'Obtener un consejo',
    generateAnotherTip: 'Generar otro consejo',
    generate: 'Generar',
    facts: 'Datos',
    calendar: 'Calendario',
    previousMonth: 'Mes anterior',
    nextMonth: 'Mes siguiente',
    tripDates: 'Fechas del viaje',
    activityScheduled: 'Actividad programada',
    noTripActivityDatesYet: 'Aun no hay fechas de viaje o actividades',
    loading: 'Cargando',
    close: 'Cerrar',
    noLocationProvided: 'No se proporciono ubicacion',
    festivals: 'Festivales',
    highlights: 'Aspectos destacados',
    date: 'Fecha',
    time: 'Hora',
    openInGoogleMaps: 'Abrir en Google Maps',
    openMap: 'Abrir mapa',
    addThisTipToYourActivities: 'Agregar este consejo a tus actividades',
    addActivity: 'Agregar actividad',
    createAGroupDecisionForThisTip: 'Crear una decision de grupo para este consejo',
    addGroupDecision: 'Agregar decision de grupo',
    getAnotherRandomTip: 'Obtener otro consejo aleatorio',
    nextTip: 'Siguiente consejo',
    food: 'Comida',
    entertainment: 'Entretenimiento',
    beaches: 'Playas',
    adventure: 'Aventura',
    tours: 'Tours',
    activities: 'Actividades',
  },
  fr: {
    notSet: 'Non defini',
    notSignedInYet: "Vous n'etes pas connecte. Connectez-vous puis reessayez.",
    noTipAvailableRightNow: "Aucun conseil n'est disponible pour le moment.",
    tryAnotherCategory: 'Essayez une autre categorie.',
    noTipTryAnotherCategory: "Aucun conseil n'est disponible pour le moment. Essayez une autre categorie.",
    failedToLoadTip: 'Impossible de charger le conseil',
    tip: 'Conseil',
    noTipToAddYet: "Aucun conseil a ajouter pour l'instant.",
    addedToYourActivities: 'Ajoute a vos activites.',
    failedToAddActivity: "Impossible d'ajouter l'activite",
    noGroupFoundForThisTripYet: "Aucun groupe trouve pour ce voyage pour l'instant. Rejoignez ou creez d'abord un groupe.",
    addedAsGroupDecision: 'Ajoute comme decision de groupe.',
    failedToAddGroupDecision: "Impossible d'ajouter la decision de groupe",
    requestFailedStatus: 'La requete a echoue ({{status}})',
    missingBearerToken: 'Jeton Bearer manquant',
    invalidToken: 'Jeton invalide',
    invalidOrExpiredToken: 'Jeton invalide ou expire',
    authMiddlewareError: "Erreur d'authentification",
    invalidColumn: 'Colonne invalide',
    missingItems: 'Elements manquants',
    groupIdRequired: 'group_id est requis',
    questionMetaRequired: 'question ou meta est requis',
    tourismTip: 'Conseil touristique',
    tipPlural: 'Conseils',
    tripOverview: 'Apercu du voyage',
    openFullDashboard: 'Ouvrir le tableau de bord complet',
    more: 'Plus',
    budget: 'Budget',
    daysLeft: 'Jours restants',
    stay: 'Sejour',
    bucketList: 'Bucket List',
    active: 'Actif',
    off: 'Desactive',
    generateTips: 'Generer des conseils',
    getATip: 'Obtenir un conseil',
    generateAnotherTip: 'Generer un autre conseil',
    generate: 'Generer',
    facts: 'Infos',
    calendar: 'Calendrier',
    previousMonth: 'Mois precedent',
    nextMonth: 'Mois suivant',
    tripDates: 'Dates du voyage',
    activityScheduled: 'Activite planifiee',
    noTripActivityDatesYet: 'Aucune date de voyage ou activite pour le moment',
    loading: 'Chargement',
    close: 'Fermer',
    noLocationProvided: 'Aucun lieu fourni',
    festivals: 'Festivals',
    highlights: 'Points forts',
    date: 'Date',
    time: 'Heure',
    openInGoogleMaps: 'Ouvrir dans Google Maps',
    openMap: 'Ouvrir la carte',
    addThisTipToYourActivities: 'Ajouter ce conseil a vos activites',
    addActivity: 'Ajouter une activite',
    createAGroupDecisionForThisTip: 'Creer une decision de groupe pour ce conseil',
    addGroupDecision: 'Ajouter une decision de groupe',
    getAnotherRandomTip: 'Obtenir un autre conseil aleatoire',
    nextTip: 'Conseil suivant',
    food: 'Cuisine',
    entertainment: 'Divertissement',
    beaches: 'Plages',
    adventure: 'Aventure',
    tours: 'Tours',
    activities: 'Activites',
  },
  ht: {
    notSet: 'Pa defini',
    notSignedInYet: 'Ou poko konekte. Tanpri konekte epi eseye anko.',
    noTipAvailableRightNow: 'Pa gen tip disponib kounye a.',
    tryAnotherCategory: 'Eseye yon lot kategori.',
    noTipTryAnotherCategory: 'Pa gen tip disponib kounye a. Eseye yon lot kategori.',
    failedToLoadTip: 'Pa t ka chaje tip la',
    tip: 'Tip',
    noTipToAddYet: 'Poko gen tip pou ajoute.',
    addedToYourActivities: 'Ajoute nan aktivite ou yo.',
    failedToAddActivity: 'Pa t ka ajoute aktivite a',
    noGroupFoundForThisTripYet: 'Poko gen gwoup pou vwayaj sa a. Antre nan yon gwoup oswa kreye youn anvan.',
    addedAsGroupDecision: 'Ajoute tankou desizyon gwoup.',
    failedToAddGroupDecision: 'Pa t ka ajoute desizyon gwoup la',
    requestFailedStatus: 'Demann nan echwe ({{status}})',
    missingBearerToken: 'Bearer token manke',
    invalidToken: 'Token pa valab',
    invalidOrExpiredToken: 'Token pa valab oswa ekspire',
    authMiddlewareError: 'Ere otantifikasyon',
    invalidColumn: 'Kolon pa valab',
    missingItems: 'Gen item ki manke',
    groupIdRequired: 'group_id obligatwa',
    questionMetaRequired: 'question oswa meta obligatwa',
    tourismTip: 'Tip touris',
    tipPlural: 'Tips',
    tripOverview: 'Rezime vwayaj',
    openFullDashboard: 'Louvri dashboard konple a',
    more: 'Plis',
    budget: 'Bidje',
    daysLeft: 'Jou ki rete',
    stay: 'Kote ou rete',
    bucketList: 'Lis vle',
    active: 'Aktif',
    off: 'Etenn',
    generateTips: 'Jenere tips',
    getATip: 'Jwenn yon tip',
    generateAnotherTip: 'Jenere yon lot tip',
    generate: 'Jenere',
    facts: 'Enfo',
    calendar: 'Kalandriye',
    previousMonth: 'Mwa anvan',
    nextMonth: 'Mwa kap vini',
    tripDates: 'Dat vwayaj',
    activityScheduled: 'Aktivite pwograme',
    noTripActivityDatesYet: 'Poko gen dat vwayaj oswa aktivite',
    loading: 'Ap chaje',
    close: 'Femen',
    noLocationProvided: 'Pa gen kote yo bay',
    festivals: 'Festival',
    highlights: 'Pwen enpotan',
    date: 'Dat',
    time: 'Le',
    openInGoogleMaps: 'Louvri nan Google Maps',
    openMap: 'Louvri kat la',
    addThisTipToYourActivities: 'Ajoute tip sa a nan aktivite ou yo',
    addActivity: 'Ajoute aktivite',
    createAGroupDecisionForThisTip: 'Kreye yon desizyon gwoup pou tip sa a',
    addGroupDecision: 'Ajoute desizyon gwoup',
    getAnotherRandomTip: 'Jwenn yon lot tip o aza',
    nextTip: 'Pwochen tip',
    food: 'Manje',
    entertainment: 'Divetisman',
    beaches: 'Plaj',
    adventure: 'Aventura',
    tours: 'Tour',
    activities: 'Aktivite',
  },
  nl: {
    notSet: 'Niet ingesteld',
    notSignedInYet: 'Je bent nog niet aangemeld. Meld je aan en probeer opnieuw.',
    noTipAvailableRightNow: 'Er is nu geen tip beschikbaar.',
    tryAnotherCategory: 'Probeer een andere categorie.',
    noTipTryAnotherCategory: 'Er is nu geen tip beschikbaar. Probeer een andere categorie.',
    failedToLoadTip: 'Tip laden mislukt',
    tip: 'Tip',
    noTipToAddYet: 'Er is nog geen tip om toe te voegen.',
    addedToYourActivities: 'Toegevoegd aan je activiteiten.',
    failedToAddActivity: 'Activiteit toevoegen mislukt',
    noGroupFoundForThisTripYet: 'Nog geen groep gevonden voor deze reis. Word eerst lid van een groep of maak er een.',
    addedAsGroupDecision: 'Toegevoegd als groepsbeslissing.',
    failedToAddGroupDecision: 'Groepsbeslissing toevoegen mislukt',
    requestFailedStatus: 'Verzoek mislukt ({{status}})',
    missingBearerToken: 'Bearer-token ontbreekt',
    invalidToken: 'Ongeldig token',
    invalidOrExpiredToken: 'Ongeldig of verlopen token',
    authMiddlewareError: 'Authenticatiefout',
    invalidColumn: 'Ongeldige kolom',
    missingItems: 'Ontbrekende items',
    groupIdRequired: 'group_id is verplicht',
    questionMetaRequired: 'question of meta is verplicht',
    tourismTip: 'Toeristentip',
    tipPlural: 'Tips',
    tripOverview: 'Reisoverzicht',
    openFullDashboard: 'Open volledig dashboard',
    more: 'Meer',
    budget: 'Budget',
    daysLeft: 'Dagen over',
    stay: 'Verblijf',
    bucketList: 'Bucketlist',
    active: 'Actief',
    off: 'Uit',
    generateTips: 'Genereer tips',
    getATip: 'Haal een tip op',
    generateAnotherTip: 'Genereer nog een tip',
    generate: 'Genereer',
    facts: 'Feiten',
    calendar: 'Kalender',
    previousMonth: 'Vorige maand',
    nextMonth: 'Volgende maand',
    tripDates: 'Reisdata',
    activityScheduled: 'Activiteit gepland',
    noTripActivityDatesYet: 'Nog geen reis- of activiteitsdata',
    loading: 'Laden',
    close: 'Sluiten',
    noLocationProvided: 'Geen locatie opgegeven',
    festivals: 'Festivals',
    highlights: 'Hoogtepunten',
    date: 'Datum',
    time: 'Tijd',
    openInGoogleMaps: 'Open in Google Maps',
    openMap: 'Open kaart',
    addThisTipToYourActivities: 'Voeg deze tip toe aan je activiteiten',
    addActivity: 'Activiteit toevoegen',
    createAGroupDecisionForThisTip: 'Maak een groepsbeslissing voor deze tip',
    addGroupDecision: 'Groepsbeslissing toevoegen',
    getAnotherRandomTip: 'Haal nog een willekeurige tip op',
    nextTip: 'Volgende tip',
    food: 'Eten',
    entertainment: 'Entertainment',
    beaches: 'Stranden',
    adventure: 'Avontuur',
    tours: 'Tours',
    activities: 'Activiteiten',
  },
  pap: {
    notSet: 'No a pone',
    notSignedInYet: 'Bo no a drenta ainda. Drenta i purba di nobo.',
    noTipAvailableRightNow: 'No tin tip disponibel awor.',
    tryAnotherCategory: 'Purba otro categoria.',
    noTipTryAnotherCategory: 'No tin tip disponibel awor. Purba otro categoria.',
    failedToLoadTip: 'No por a carga tip',
    tip: 'Tip',
    noTipToAddYet: 'No tin tip pa agrega ainda.',
    addedToYourActivities: 'Agrega na bo actividades.',
    failedToAddActivity: 'No por agrega actividad',
    noGroupFoundForThisTripYet: 'No tin grupo pa e biahe aki ainda. Huni of crea un grupo prome.',
    addedAsGroupDecision: 'Agrega komo decision di grupo.',
    failedToAddGroupDecision: 'No por agrega decision di grupo',
    requestFailedStatus: 'Peticion a faya ({{status}})',
    missingBearerToken: 'Falta Bearer token',
    invalidToken: 'Token invalido',
    invalidOrExpiredToken: 'Token invalido of vencio',
    authMiddlewareError: 'Error di autenticacion',
    invalidColumn: 'Kolom invalido',
    missingItems: 'Tin itemnan falta',
    groupIdRequired: 'group_id ta obligatorio',
    questionMetaRequired: 'question of meta ta obligatorio',
    tourismTip: 'Tip turistiko',
    tipPlural: 'Tips',
    tripOverview: 'Resumu di biahe',
    openFullDashboard: 'Habri dashboard kompleto',
    more: 'Mas',
    budget: 'Presupuesto',
    daysLeft: 'Dia resta',
    stay: 'Estadia',
    bucketList: 'Lista di deseo',
    active: 'Aktivo',
    off: 'Pagabo',
    generateTips: 'Genera tips',
    getATip: 'Haya un tip',
    generateAnotherTip: 'Genera otro tip',
    generate: 'Genera',
    facts: 'Hechonan',
    calendar: 'Kalender',
    previousMonth: 'Luna anterior',
    nextMonth: 'Luna siguiente',
    tripDates: 'Fecha di biahe',
    activityScheduled: 'Actividad plania',
    noTripActivityDatesYet: 'No tin fecha di biahe of actividad ainda',
    loading: 'Cargando',
    close: 'Sera',
    noLocationProvided: 'No a duna lokacion',
    festivals: 'Festivalnan',
    highlights: 'Punto fuerte',
    date: 'Fecha',
    time: 'Ora',
    openInGoogleMaps: 'Habri den Google Maps',
    openMap: 'Habri mapa',
    addThisTipToYourActivities: 'Agrega e tip aki na bo actividades',
    addActivity: 'Agrega actividad',
    createAGroupDecisionForThisTip: 'Crea un decision di grupo pa e tip aki',
    addGroupDecision: 'Agrega decision di grupo',
    getAnotherRandomTip: 'Haya otro tip aleatorio',
    nextTip: 'Sigiente tip',
    food: 'Kuminda',
    entertainment: 'Entretenemento',
    beaches: 'Playanan',
    adventure: 'Aventura',
    tours: 'Tournan',
    activities: 'Actividades',
  },
};

const TOURISM_FACT_FALLBACKS = {
  en: [
    { questions: 'What is the capital of Barbados?', answers: 'Bridgetown' },
    { questions: 'What sport is most popular in Barbados?', answers: 'Cricket' },
    { questions: 'Who is a famous singer from Barbados?', answers: 'Rihanna' },
  ],
  es: [
    { questions: 'Cual es la capital de Barbados?', answers: 'Bridgetown' },
    { questions: 'Que deporte es mas popular en Barbados?', answers: 'Cricket' },
    { questions: 'Quien es una cantante famosa de Barbados?', answers: 'Rihanna' },
  ],
  fr: [
    { questions: 'Quelle est la capitale de la Barbade ?', answers: 'Bridgetown' },
    { questions: 'Quel sport est le plus populaire a la Barbade ?', answers: 'Cricket' },
    { questions: 'Quelle chanteuse celebre vient de la Barbade ?', answers: 'Rihanna' },
  ],
  ht: [
    { questions: 'Ki kapital Barbad la?', answers: 'Bridgetown' },
    { questions: 'Ki espò ki pi popile nan Barbad?', answers: 'Cricket' },
    { questions: 'Ki chantèz ki popile ki soti Barbad?', answers: 'Rihanna' },
  ],
  nl: [
    { questions: 'Wat is de hoofdstad van Barbados?', answers: 'Bridgetown' },
    { questions: 'Welke sport is het populairst in Barbados?', answers: 'Cricket' },
    { questions: 'Welke beroemde zangeres komt uit Barbados?', answers: 'Rihanna' },
  ],
  pap: [
    { questions: 'Kiko ta e kapital di Barbados?', answers: 'Bridgetown' },
    { questions: 'Ki deporte ta e mas popular na Barbados?', answers: 'Cricket' },
    { questions: 'Ken ta un kantante famosa for di Barbados?', answers: 'Rihanna' },
  ],
};

const CATEGORY_LABEL_KEYS = {
  food: 'food',
  entertainment: 'entertainment',
  beaches: 'beaches',
  adventure: 'adventure',
  tours: 'tours',
  activities: 'activities',
};

const SERVER_MESSAGE_KEY_MAP = {
  'Missing Bearer token': 'missingBearerToken',
  'Invalid token': 'invalidToken',
  'Invalid/expired token': 'invalidOrExpiredToken',
  'Auth middleware error': 'authMiddlewareError',
  'Invalid column': 'invalidColumn',
  'Missing items': 'missingItems',
  'group_id is required': 'groupIdRequired',
  'question (or meta) is required': 'questionMetaRequired',
};

const interpolateTourismText = (text, values = {}) =>
  String(text || '').replace(/\{\{(\w+)\}\}/g, (_, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : ''
  );

export const normalizeTourismLanguage = (language = 'en') => {
  const normalized = String(language || 'en')
    .split(',')[0]
    .split('-')[0]
    .trim()
    .toLowerCase();
  return SUPPORTED_TOURISM_LANGUAGES.has(normalized) ? normalized : 'en';
};

export const getTourismDateLocale = (language = 'en') =>
  TOURISM_DATE_LOCALES[normalizeTourismLanguage(language)] || TOURISM_DATE_LOCALES.en;

const formatTourismDateFallback = (date, language, options = {}) => {
  const normalizedLanguage = normalizeTourismLanguage(language);
  const months = TOURISM_MONTH_NAMES[normalizedLanguage] || TOURISM_MONTH_NAMES.en;
  const weekdays = TOURISM_WEEKDAY_NAMES[normalizedLanguage] || TOURISM_WEEKDAY_NAMES.en;

  const weekday = options.weekday === 'long' ? weekdays[date.getDay()] : '';
  const day = options.day === 'numeric' ? String(date.getDate()) : '';
  const month = options.month === 'long' ? months[date.getMonth()] : '';
  const year = options.year === 'numeric' ? String(date.getFullYear()) : '';

  if (weekday && month && day && !year) return `${weekday}, ${month} ${day}`;
  if (weekday && month && day && year) return `${weekday}, ${month} ${day}, ${year}`;
  if (month && year && !day) return `${month} ${year}`;
  if (month && day && year) return `${day} ${month} ${year}`;
  if (month && day) return `${month} ${day}`;
  if (year) return year;
  return date.toDateString();
};

export const formatTourismDate = (value, language = 'en', options = {}) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value || '');

  const locale = getTourismDateLocale(language);
  try {
    if (Intl.DateTimeFormat.supportedLocalesOf([locale]).length > 0) {
      return new Intl.DateTimeFormat(locale, options).format(date);
    }
  } catch {
    // ignore Intl failures and use manual fallback below
  }

  return formatTourismDateFallback(date, language, options);
};

export const getTourismText = (language, key, values = {}) => {
  const normalizedLanguage = normalizeTourismLanguage(language);
  const template =
    TOURISM_COPY[normalizedLanguage]?.[key] ??
    TOURISM_COPY.en[key] ??
    key;
  return interpolateTourismText(template, values);
};

export const getTourismFactFallback = (language) => {
  const normalizedLanguage = normalizeTourismLanguage(language);
  const facts = TOURISM_FACT_FALLBACKS[normalizedLanguage] || TOURISM_FACT_FALLBACKS.en;
  const fallback = facts[Math.floor(Math.random() * facts.length)] || TOURISM_FACT_FALLBACKS.en[0];
  return { ...fallback };
};

export const getTourismCategoryLabel = (language, category) => {
  const categoryKey = CATEGORY_LABEL_KEYS[String(category || '').trim().toLowerCase()];
  return categoryKey ? getTourismText(language, categoryKey) : String(category || '');
};

export const getTourismWeekdayLabels = (localeLanguage = 'en') => {
  const normalizedLanguage = normalizeTourismLanguage(localeLanguage);
  const fallbackLabels = TOURISM_WEEKDAY_LABELS[normalizedLanguage];
  if (fallbackLabels) return fallbackLabels;

  try {
    const formatter = new Intl.DateTimeFormat(localeLanguage, { weekday: 'narrow' });
    const sunday = new Date(Date.UTC(2024, 0, 7));
    return Array.from({ length: 7 }, (_, index) =>
      formatter.format(new Date(sunday.getTime() + index * 24 * 60 * 60 * 1000))
    );
  } catch {
    return ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  }
};

export const localizeTourismServerMessage = (language, message) => {
  const text = String(message || '').trim();
  if (!text) return '';

  const requestFailedMatch = text.match(/^Request failed \((\d+)\)$/i);
  if (requestFailedMatch) {
    return getTourismText(language, 'requestFailedStatus', { status: requestFailedMatch[1] });
  }

  const mappedKey = SERVER_MESSAGE_KEY_MAP[text];
  return mappedKey ? getTourismText(language, mappedKey) : text;
};
