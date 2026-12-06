import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "../lib/supabaseClient";
import { getCurrentAuthUser, getLiveAccessToken } from "../authToken";
import {
  subscribeDecisionRealtime,
  applyVotePayload,
  voteDecision,
} from "../realtime/decisionRealtime";
import {
  subscribeGroupExpensesRealtime,
  addGroupExpense,
} from "../realtime/expenseRealtime";
import { translateRuntimeText } from "./runtimeTranslate";
import {
  TourismCollaborationSkeleton,
  TourismTableSkeleton,
  TourismTaskListSkeleton,
} from "./TourismSkeleton";

// API base for backend routes
const ROOT_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/g, "");
const TOURIST_BASE = ROOT_BASE.endsWith("/api") ? `${ROOT_BASE}/tourist` : `${ROOT_BASE}/api/tourist`;
const TRANSLATE_API = ROOT_BASE.endsWith("/api") ? `${ROOT_BASE}/translate` : `${ROOT_BASE}/api/translate`;

const COLLABORATION_COPY = {
  en: {
    close: "Close",
    collaborationSharing: "Collaboration & Sharing",
    collaborationSubtitle: "Shared activities, decisions, group spending, and group challenges.",
    noGroupSelected: "No group selected",
    myGroups: "My Groups",
    members: "Members",
    addDecision: "Add Decision",
    createGroupChallenge: "Create Group Challenge",
    groupChallenges: "Group Challenges",
    membersOnlyChallenges: "Members-only challenges.",
    activeCount: "{{count}} active",
    filterGroupChallenges: "Filter group challenges...",
    noChallengesFound: "No challenges found.",
    sharedActivities: "Shared Activities",
    approvedDecisionsAppear: "Approved decisions appear here.",
    when: "When",
    where: "Where",
    who: "Who",
    noApprovedActivitiesYet: "No approved activities yet.",
    decisions: "Decisions",
    membersVoteYesNo: "Members vote Yes/No.",
    approved: "Approved",
    declined: "Declined",
    open: "Open",
    vote: "Vote",
    earnPoints: "Earn Points",
    yes: "Yes",
    no: "No",
    votesCount: "Votes: {{count}}",
    noDecisionsYet: "No decisions yet.",
    groupSpending: "Group Spending",
    budgetSharedExpenses: "Budget + shared expenses.",
    noActiveGroupSelected: "No active group selected.",
    expenseLoadError: "Expense load error: {{error}}",
    budget: "Budget",
    spent: "Spent",
    remaining: "Remaining",
    setBudget: "Set Budget",
    addExpense: "Add Expense",
    loading: "Loading...",
    paidByYou: "Paid by: You",
    paidByName: "Paid by: {{name}}",
    item: "Item",
    amount: "Amount",
    whoColumn: "Who",
    itemColumn: "Item",
    amountColumn: "Amount",
    date: "Date",
    you: "You",
    unknown: "Unknown",
    noExpensesYet: "No expenses yet.",
    challengeLeaderboard: "Challenge Leaderboard",
    rankingFor: "Ranking for: {{title}}",
    rank: "Rank",
    player: "Player",
    points: "Points",
    leaderboard: "Leaderboard",
    joinChallenge: "Join Challenge",
    decline: "Decline",
    rewardLabel: "Reward",
    noPointsEarnedYet: "No points earned yet.",
    createdByMeta: "Created by {{name}} • {{hours}}h duration",
    createdByLabel: "CREATED BY",
    statusLabel: "STATUS",
    durationLabel: "DURATION",
    hours: "Hours",
    earnPointsTitle: "Earn Points: {{title}}",
    loadingChallengeTasks: "Loading challenge tasks...",
    noChallengeTasksYet: "No tasks have been set up for this challenge yet.",
    challengeCompleted: "Challenge Completed!",
    unlockedGrandPrize: "You unlocked the Grand Prize: {{reward}}",
    completedLocationVerified: "Completed! Location Verified.",
    verifyLocationGps: "Verify Location (GPS)",
    createGroupChallengeTitle: "Create Group Challenge",
    createGroupChallengeSubtitle: "Members-only. Once created, everyone in the group will see it.",
    titleRequired: "Title *",
    status: "Status",
    draft: "Draft",
    live: "Live",
    closed: "Closed",
    country: "Country",
    challengeLatitudeOptional: "Challenge Latitude (Optional)",
    challengeLongitudeOptional: "Challenge Longitude (Optional)",
    prize: "Prize",
    howToCollectPrize: "How to collect prize",
    details: "Details",
    imageUrl: "Image URL",
    startDateTime: "Start Date/Time",
    endDateTime: "End Date/Time",
    tasks: "Tasks",
    addTask: "+ Add Task",
    noTasksYetBuilder: "No tasks yet. Add tasks to define where members must go.",
    taskIdUnique: "Task ID (unique)",
    stopTaskTitle: "Stop / Task Title",
    pointsAssigned: "Points Assigned",
    targetLatitude: "Target Latitude",
    targetLongitude: "Target Longitude",
    taskDescriptionInstructions: "Task Description / Instructions",
    remove: "Remove",
    cancel: "Cancel",
    createChallenge: "Create Challenge",
    createNewGroup: "Create New Group",
    planNewAdventure: "Plan a new adventure",
    selectGroupToManage: "Select a group to manage",
    noDestination: "No destination",
    active: "Active",
    delete: "Delete",
    createNewGroupButton: "+ Create New Group",
    groupName: "Group Name",
    createGroup: "Create Group",
    groupMembers: "Group Members",
    leave: "Leave",
    addMemberTitle: "Add Member",
    search: "Search...",
    searching: "Searching...",
    add: "Add",
    noResults: "No results.",
    addDecisionTitle: "Add Decision",
    loadingActivities: "Loading activities...",
    custom: "Custom",
    title: "Title",
    selectedActivity: "Selected activity: {{title}}",
    location: "Location",
    notes: "Notes",
    create: "Create",
    voteTitle: "Vote",
    groupMembersOnly: "Group Members Only",
    member: "Member",
    joined: "Joined",
    activity: "Activity",
    decision: "Decision",
    expired: "Expired",
    timeLeft: "{{hours}}h {{minutes}}m left",
    gpsRequiredForVerification: "GPS required for verification.",
    locationVerifiedPoints: "Location verified! Points earned.",
    gpsError: "GPS error: {{error}}",
    pleaseLogIn: "Please log in.",
    titleIsRequired: "Title is required.",
    endAfterStart: "End date/time must be after Start date/time.",
    challengeCreated: "Challenge created!",
    failedToCreate: "Failed to create: {{error}}",
    joinedSuccessfully: "Joined successfully!",
    failedToJoin: "Failed to join: {{error}}",
    leftChallenge: "Left challenge.",
    genericFailed: "Failed: {{error}}",
    failedToLoadLeaderboard: "Failed to load leaderboard",
    groupNameRequired: "Group name is required.",
    createGroupFailed: "Create group failed: {{error}}",
    joinGroupFailed: "Join group failed: {{error}}",
    groupCreatedSelected: "Group created and selected.",
    confirmDeleteGroup: "Are you sure you want to delete this group? This action cannot be undone.",
    failedDeleteGroup: "Failed to delete group: {{error}}",
    groupDeleted: "Group deleted.",
    confirmLeaveGroup: "Are you sure you want to leave this group?",
    confirmRemoveMember: "Are you sure you want to remove this member?",
    failedRemoveMember: "Failed to remove member: {{error}}",
    youLeftGroup: "You left the group.",
    memberRemoved: "Member removed.",
    sharedActivityCreateFailed: "Decision approved, but creating Shared Activity failed: {{error}}",
    failedLoadGroupExpensesShort: "Failed to load group expenses.",
    budgetSaveFailed: "Budget save failed: {{error}}",
    budgetSaved: "Budget saved.",
    noGroup: "No group.",
    addMemberFailed: "Add member failed: {{error}}",
    memberAdded: "Member added.",
    activityTitleRequired: "Activity title is required.",
    createDecisionFailed: "Create decision failed: {{error}}",
    decisionCreated: "Decision created.",
    selectValidMember: "Please select a valid member.",
    expenseAdded: "Expense added.",
    failedAddExpense: "Failed to add expense: {{error}}",
    challengeTitleExample: "e.g. Find the Hidden Mural",
    countryPlaceholder: "Country",
    latitudeExample: "e.g. 13.1939",
    longitudeExample: "e.g. -59.5432",
    prizeExample: "e.g. $500 voucher",
    prizeInstructionsPlaceholder: "Instructions for winners (where to go, what to show, hours, contact, etc.)",
    challengeDetailsPlaceholder: "Describe the challenge...",
    imageUrlPlaceholder: "https://...",
    taskIdExample: "e.g. food_1",
    taskTitleExample: "e.g. Stop 1: Harrison's Cave",
    pointsExample: "e.g. 10",
    taskDescriptionExample: "Example: Go to the main entrance and verify your location.",
  },
  fr: {
    close: "Fermer",
    collaborationSharing: "Collaboration et partage",
    collaborationSubtitle: "Activites partagees, decisions, depenses de groupe et defis de groupe.",
    noGroupSelected: "Aucun groupe selectionne",
    myGroups: "Mes groupes",
    members: "Membres",
    addDecision: "Ajouter une decision",
    createGroupChallenge: "Creer un defi de groupe",
    groupChallenges: "Defis de groupe",
    membersOnlyChallenges: "Defis reserves aux membres.",
    activeCount: "{{count}} actifs",
    filterGroupChallenges: "Filtrer les defis de groupe...",
    noChallengesFound: "Aucun defi trouve.",
    sharedActivities: "Activites partagees",
    approvedDecisionsAppear: "Les decisions approuvees apparaissent ici.",
    when: "Quand",
    where: "Ou",
    who: "Qui",
    noApprovedActivitiesYet: "Aucune activite approuvee pour le moment.",
    decisions: "Decisions",
    membersVoteYesNo: "Les membres votent Oui/Non.",
    approved: "Approuve",
    declined: "Refuse",
    open: "Ouvert",
    vote: "Voter",
    earnPoints: "Gagner des points",
    yes: "Oui",
    no: "Non",
    votesCount: "Votes : {{count}}",
    noDecisionsYet: "Aucune decision pour le moment.",
    groupSpending: "Depenses du groupe",
    budgetSharedExpenses: "Budget + depenses partagees.",
    noActiveGroupSelected: "Aucun groupe actif selectionne.",
    expenseLoadError: "Erreur de chargement des depenses : {{error}}",
    budget: "Budget",
    spent: "Depense",
    remaining: "Restant",
    setBudget: "Definir le budget",
    addExpense: "Ajouter une depense",
    loading: "Chargement...",
    paidByYou: "Paye par : vous",
    paidByName: "Paye par : {{name}}",
    item: "Article",
    amount: "Montant",
    whoColumn: "Qui",
    itemColumn: "Article",
    amountColumn: "Montant",
    date: "Date",
    you: "Vous",
    unknown: "Inconnu",
    noExpensesYet: "Aucune depense pour le moment.",
    challengeLeaderboard: "Classement du defi",
    rankingFor: "Classement pour : {{title}}",
    rank: "Rang",
    player: "Joueur",
    points: "Points",
    leaderboard: "Classement",
    joinChallenge: "Rejoindre le defi",
    decline: "Refuser",
    rewardLabel: "Recompense",
    noPointsEarnedYet: "Aucun point gagne pour le moment.",
    createdByMeta: "Cree par {{name}} • duree de {{hours}}h",
    createdByLabel: "CREE PAR",
    statusLabel: "STATUT",
    durationLabel: "DUREE",
    hours: "Heures",
    earnPointsTitle: "Gagner des points : {{title}}",
    loadingChallengeTasks: "Chargement des taches du defi...",
    noChallengeTasksYet: "Aucune tache n'a encore ete configuree pour ce defi.",
    challengeCompleted: "Defi termine !",
    unlockedGrandPrize: "Vous avez debloque le grand prix : {{reward}}",
    completedLocationVerified: "Termine ! Emplacement verifie.",
    verifyLocationGps: "Verifier l'emplacement (GPS)",
    createGroupChallengeTitle: "Creer un defi de groupe",
    createGroupChallengeSubtitle: "Reserve aux membres. Une fois cree, tout le groupe pourra le voir.",
    titleRequired: "Titre *",
    status: "Statut",
    draft: "Brouillon",
    live: "En direct",
    closed: "Ferme",
    country: "Pays",
    challengeLatitudeOptional: "Latitude du defi (optionnel)",
    challengeLongitudeOptional: "Longitude du defi (optionnel)",
    prize: "Prix",
    howToCollectPrize: "Comment recuperer le prix",
    details: "Details",
    imageUrl: "URL de l'image",
    startDateTime: "Date/heure de debut",
    endDateTime: "Date/heure de fin",
    tasks: "Taches",
    addTask: "+ Ajouter une tache",
    noTasksYetBuilder: "Aucune tache pour le moment. Ajoutez des taches pour definir ou les membres doivent aller.",
    taskIdUnique: "ID de tache (unique)",
    stopTaskTitle: "Arret / titre de la tache",
    pointsAssigned: "Points attribues",
    targetLatitude: "Latitude cible",
    targetLongitude: "Longitude cible",
    taskDescriptionInstructions: "Description / instructions de la tache",
    remove: "Retirer",
    cancel: "Annuler",
    createChallenge: "Creer le defi",
    createNewGroup: "Creer un nouveau groupe",
    planNewAdventure: "Planifier une nouvelle aventure",
    selectGroupToManage: "Selectionnez un groupe a gerer",
    noDestination: "Aucune destination",
    active: "Actif",
    delete: "Supprimer",
    createNewGroupButton: "+ Creer un nouveau groupe",
    groupName: "Nom du groupe",
    createGroup: "Creer le groupe",
    groupMembers: "Membres du groupe",
    leave: "Quitter",
    addMemberTitle: "Ajouter un membre",
    search: "Rechercher...",
    searching: "Recherche...",
    add: "Ajouter",
    noResults: "Aucun resultat.",
    addDecisionTitle: "Ajouter une decision",
    loadingActivities: "Chargement des activites...",
    custom: "Personnalise",
    title: "Titre",
    selectedActivity: "Activite selectionnee : {{title}}",
    location: "Lieu",
    notes: "Notes",
    create: "Creer",
    voteTitle: "Voter",
    groupMembersOnly: "Membres du groupe uniquement",
    member: "Membre",
    joined: "Rejoint",
    activity: "Activite",
    decision: "Decision",
    expired: "Expire",
    timeLeft: "{{hours}}h {{minutes}}m restantes",
    gpsRequiredForVerification: "Le GPS est requis pour la verification.",
    locationVerifiedPoints: "Emplacement verifie ! Points gagnes.",
    gpsError: "Erreur GPS : {{error}}",
    pleaseLogIn: "Veuillez vous connecter.",
    titleIsRequired: "Le titre est obligatoire.",
    endAfterStart: "La date/heure de fin doit etre posterieure a la date/heure de debut.",
    challengeCreated: "Defi cree !",
    failedToCreate: "Echec de creation : {{error}}",
    joinedSuccessfully: "Participation reussie !",
    failedToJoin: "Echec lors de la participation : {{error}}",
    leftChallenge: "Defi quitte.",
    genericFailed: "Echec : {{error}}",
    failedToLoadLeaderboard: "Impossible de charger le classement",
    groupNameRequired: "Le nom du groupe est obligatoire.",
    createGroupFailed: "Echec de creation du groupe : {{error}}",
    joinGroupFailed: "Echec d'ajout au groupe : {{error}}",
    groupCreatedSelected: "Groupe cree et selectionne.",
    confirmDeleteGroup: "Voulez-vous vraiment supprimer ce groupe ? Cette action est irreversible.",
    failedDeleteGroup: "Impossible de supprimer le groupe : {{error}}",
    groupDeleted: "Groupe supprime.",
    confirmLeaveGroup: "Voulez-vous vraiment quitter ce groupe ?",
    confirmRemoveMember: "Voulez-vous vraiment retirer ce membre ?",
    failedRemoveMember: "Impossible de retirer le membre : {{error}}",
    youLeftGroup: "Vous avez quitte le groupe.",
    memberRemoved: "Membre retire.",
    sharedActivityCreateFailed: "Decision approuvee, mais la creation de l'activite partagee a echoue : {{error}}",
    failedLoadGroupExpensesShort: "Impossible de charger les depenses du groupe.",
    budgetSaveFailed: "Echec de l'enregistrement du budget : {{error}}",
    budgetSaved: "Budget enregistre.",
    noGroup: "Aucun groupe.",
    addMemberFailed: "Echec de l'ajout du membre : {{error}}",
    memberAdded: "Membre ajoute.",
    activityTitleRequired: "Le titre de l'activite est obligatoire.",
    createDecisionFailed: "Echec de creation de la decision : {{error}}",
    decisionCreated: "Decision creee.",
    selectValidMember: "Veuillez selectionner un membre valide.",
    expenseAdded: "Depense ajoutee.",
    failedAddExpense: "Echec de l'ajout de la depense : {{error}}",
    challengeTitleExample: "ex. Trouver la fresque cachee",
    countryPlaceholder: "Pays",
    latitudeExample: "ex. 13.1939",
    longitudeExample: "ex. -59.5432",
    prizeExample: "ex. bon de 500 $",
    prizeInstructionsPlaceholder: "Instructions pour les gagnants (ou aller, quoi montrer, horaires, contact, etc.)",
    challengeDetailsPlaceholder: "Decrivez le defi...",
    imageUrlPlaceholder: "https://...",
    taskIdExample: "ex. food_1",
    taskTitleExample: "ex. Arret 1 : Grotte de Harrison",
    pointsExample: "ex. 10",
    taskDescriptionExample: "Exemple : Allez a l'entree principale et verifiez votre emplacement.",
  },
  es: {
    close: "Cerrar",
    collaborationSharing: "Colaboracion y comparticion",
    collaborationSubtitle: "Actividades compartidas, decisiones, gastos de grupo y retos de grupo.",
    noGroupSelected: "Ningun grupo seleccionado",
    myGroups: "Mis grupos",
    members: "Miembros",
    addDecision: "Agregar decision",
    createGroupChallenge: "Crear reto de grupo",
    groupChallenges: "Retos de grupo",
    membersOnlyChallenges: "Retos solo para miembros.",
    activeCount: "{{count}} activos",
    filterGroupChallenges: "Filtrar retos de grupo...",
    noChallengesFound: "No se encontraron retos.",
    sharedActivities: "Actividades compartidas",
    approvedDecisionsAppear: "Las decisiones aprobadas aparecen aqui.",
    when: "Cuando",
    where: "Donde",
    who: "Quien",
    noApprovedActivitiesYet: "Todavia no hay actividades aprobadas.",
    decisions: "Decisiones",
    membersVoteYesNo: "Los miembros votan Si/No.",
    approved: "Aprobado",
    declined: "Rechazado",
    open: "Abierto",
    vote: "Votar",
    earnPoints: "Ganar puntos",
    yes: "Si",
    no: "No",
    votesCount: "Votos: {{count}}",
    noDecisionsYet: "Todavia no hay decisiones.",
    groupSpending: "Gastos del grupo",
    budgetSharedExpenses: "Presupuesto + gastos compartidos.",
    noActiveGroupSelected: "No hay un grupo activo seleccionado.",
    expenseLoadError: "Error al cargar gastos: {{error}}",
    budget: "Presupuesto",
    spent: "Gastado",
    remaining: "Restante",
    setBudget: "Definir presupuesto",
    addExpense: "Agregar gasto",
    loading: "Cargando...",
    paidByYou: "Pagado por: Tu",
    paidByName: "Pagado por: {{name}}",
    item: "Articulo",
    amount: "Monto",
    whoColumn: "Quien",
    itemColumn: "Articulo",
    amountColumn: "Monto",
    date: "Fecha",
    you: "Tu",
    unknown: "Desconocido",
    noExpensesYet: "Todavia no hay gastos.",
    challengeLeaderboard: "Tabla de posiciones del reto",
    rankingFor: "Clasificacion para: {{title}}",
    rank: "Puesto",
    player: "Jugador",
    points: "Puntos",
    leaderboard: "Clasificacion",
    joinChallenge: "Unirse al reto",
    decline: "Rechazar",
    rewardLabel: "Premio",
    noPointsEarnedYet: "Todavia no se han ganado puntos.",
    createdByMeta: "Creado por {{name}} - {{hours}}h de duracion",
    createdByLabel: "CREADO POR",
    statusLabel: "ESTADO",
    durationLabel: "DURACION",
    hours: "Horas",
    earnPointsTitle: "Ganar puntos: {{title}}",
    loadingChallengeTasks: "Cargando tareas del reto...",
    noChallengeTasksYet: "Todavia no se han configurado tareas para este reto.",
    challengeCompleted: "Reto completado!",
    unlockedGrandPrize: "Desbloqueaste el gran premio: {{reward}}",
    completedLocationVerified: "Completado! Ubicacion verificada.",
    verifyLocationGps: "Verificar ubicacion (GPS)",
    createGroupChallengeTitle: "Crear reto de grupo",
    createGroupChallengeSubtitle: "Solo para miembros. Una vez creado, todo el grupo lo vera.",
    titleRequired: "Titulo *",
    status: "Estado",
    draft: "Borrador",
    live: "Activo",
    closed: "Cerrado",
    country: "Pais",
    challengeLatitudeOptional: "Latitud del reto (opcional)",
    challengeLongitudeOptional: "Longitud del reto (opcional)",
    prize: "Premio",
    howToCollectPrize: "Como reclamar el premio",
    details: "Detalles",
    imageUrl: "URL de imagen",
    startDateTime: "Fecha/hora de inicio",
    endDateTime: "Fecha/hora de fin",
    tasks: "Tareas",
    addTask: "+ Agregar tarea",
    noTasksYetBuilder: "Todavia no hay tareas. Agrega tareas para definir a donde deben ir los miembros.",
    taskIdUnique: "ID de tarea (unico)",
    stopTaskTitle: "Parada / titulo de la tarea",
    pointsAssigned: "Puntos asignados",
    targetLatitude: "Latitud objetivo",
    targetLongitude: "Longitud objetivo",
    taskDescriptionInstructions: "Descripcion / instrucciones de la tarea",
    remove: "Eliminar",
    cancel: "Cancelar",
    createChallenge: "Crear reto",
    createNewGroup: "Crear nuevo grupo",
    planNewAdventure: "Planifica una nueva aventura",
    selectGroupToManage: "Selecciona un grupo para administrar",
    noDestination: "Sin destino",
    active: "Activo",
    delete: "Eliminar",
    createNewGroupButton: "+ Crear nuevo grupo",
    groupName: "Nombre del grupo",
    createGroup: "Crear grupo",
    groupMembers: "Miembros del grupo",
    leave: "Salir",
    addMemberTitle: "Agregar miembro",
    search: "Buscar...",
    searching: "Buscando...",
    add: "Agregar",
    noResults: "Sin resultados.",
    addDecisionTitle: "Agregar decision",
    loadingActivities: "Cargando actividades...",
    custom: "Personalizado",
    title: "Titulo",
    selectedActivity: "Actividad seleccionada: {{title}}",
    location: "Ubicacion",
    notes: "Notas",
    create: "Crear",
    voteTitle: "Votar",
    groupMembersOnly: "Solo miembros del grupo",
    member: "Miembro",
    joined: "Unido",
    activity: "Actividad",
    decision: "Decision",
    expired: "Vencido",
    timeLeft: "Quedan {{hours}}h {{minutes}}m",
    gpsRequiredForVerification: "Se requiere GPS para verificar.",
    locationVerifiedPoints: "Ubicacion verificada! Puntos ganados.",
    gpsError: "Error de GPS: {{error}}",
    pleaseLogIn: "Inicia sesion.",
    titleIsRequired: "El titulo es obligatorio.",
    endAfterStart: "La fecha/hora de fin debe ser posterior a la fecha/hora de inicio.",
    challengeCreated: "Reto creado!",
    failedToCreate: "Error al crear: {{error}}",
    joinedSuccessfully: "Te uniste correctamente!",
    failedToJoin: "Error al unirse: {{error}}",
    leftChallenge: "Saliste del reto.",
    genericFailed: "Error: {{error}}",
    failedToLoadLeaderboard: "No se pudo cargar la clasificacion",
    groupNameRequired: "El nombre del grupo es obligatorio.",
    createGroupFailed: "Error al crear grupo: {{error}}",
    joinGroupFailed: "Error al unirse al grupo: {{error}}",
    groupCreatedSelected: "Grupo creado y seleccionado.",
    confirmDeleteGroup: "Seguro que quieres eliminar este grupo? Esta accion no se puede deshacer.",
    failedDeleteGroup: "Error al eliminar el grupo: {{error}}",
    groupDeleted: "Grupo eliminado.",
    confirmLeaveGroup: "Seguro que quieres salir de este grupo?",
    confirmRemoveMember: "Seguro que quieres eliminar a este miembro?",
    failedRemoveMember: "Error al eliminar miembro: {{error}}",
    youLeftGroup: "Saliste del grupo.",
    memberRemoved: "Miembro eliminado.",
    sharedActivityCreateFailed: "La decision fue aprobada, pero no se pudo crear la actividad compartida: {{error}}",
    failedLoadGroupExpensesShort: "No se pudieron cargar los gastos del grupo.",
    budgetSaveFailed: "Error al guardar el presupuesto: {{error}}",
    budgetSaved: "Presupuesto guardado.",
    noGroup: "Sin grupo.",
    addMemberFailed: "Error al agregar miembro: {{error}}",
    memberAdded: "Miembro agregado.",
    activityTitleRequired: "El titulo de la actividad es obligatorio.",
    createDecisionFailed: "Error al crear la decision: {{error}}",
    decisionCreated: "Decision creada.",
    selectValidMember: "Selecciona un miembro valido.",
    expenseAdded: "Gasto agregado.",
    failedAddExpense: "Error al agregar gasto: {{error}}",
    challengeTitleExample: "ej. Encuentra el mural escondido",
    countryPlaceholder: "Pais",
    latitudeExample: "ej. 13.1939",
    longitudeExample: "ej. -59.5432",
    prizeExample: "ej. vale de $500",
    prizeInstructionsPlaceholder: "Instrucciones para los ganadores (a donde ir, que mostrar, horario, contacto, etc.)",
    challengeDetailsPlaceholder: "Describe el reto...",
    imageUrlPlaceholder: "https://...",
    taskIdExample: "ej. comida_1",
    taskTitleExample: "ej. Parada 1: Cueva de Harrison",
    pointsExample: "ej. 10",
    taskDescriptionExample: "Ejemplo: Ve a la entrada principal y verifica tu ubicacion.",
  },
  ht: {
    close: "Femen",
    collaborationSharing: "Kolaborasyon ak pataj",
    collaborationSubtitle: "Aktivite pataje, desizyon, depans gwoup, ak defi gwoup.",
    noGroupSelected: "Pa gen gwoup chwazi",
    myGroups: "Gwoup mwen yo",
    members: "Manm",
    addDecision: "Ajoute desizyon",
    createGroupChallenge: "Kreye defi gwoup",
    groupChallenges: "Defi gwoup",
    membersOnlyChallenges: "Defi pou manm yo selman.",
    activeCount: "{{count}} aktif",
    filterGroupChallenges: "Filtre defi gwoup yo...",
    noChallengesFound: "Pa gen defi jwenn.",
    sharedActivities: "Aktivite pataje",
    approvedDecisionsAppear: "Desizyon ki apwouve yo ap parèt isit la.",
    when: "Kile",
    where: "Kote",
    who: "Ki moun",
    noApprovedActivitiesYet: "Poko gen aktivite ki apwouve.",
    decisions: "Desizyon",
    membersVoteYesNo: "Manm yo vote Wi/Non.",
    approved: "Apwouve",
    declined: "Refize",
    open: "Louvri",
    vote: "Vote",
    earnPoints: "Touche pwen",
    yes: "Wi",
    no: "Non",
    votesCount: "Vot: {{count}}",
    noDecisionsYet: "Poko gen desizyon.",
    groupSpending: "Depans gwoup",
    budgetSharedExpenses: "Bidje + depans pataje.",
    noActiveGroupSelected: "Pa gen gwoup aktif chwazi.",
    expenseLoadError: "Ere pandan chajman depans yo: {{error}}",
    budget: "Bidje",
    spent: "Depanse",
    remaining: "Rete",
    setBudget: "Mete bidje",
    addExpense: "Ajoute depans",
    loading: "Ap chaje...",
    paidByYou: "Peye pa: Ou",
    paidByName: "Peye pa: {{name}}",
    item: "Atik",
    amount: "Kantite",
    whoColumn: "Ki moun",
    itemColumn: "Atik",
    amountColumn: "Kantite",
    date: "Dat",
    you: "Ou",
    unknown: "Enkoni",
    noExpensesYet: "Poko gen depans.",
    challengeLeaderboard: "Klasman defi a",
    rankingFor: "Klasman pou: {{title}}",
    rank: "Rang",
    player: "Jwe",
    points: "Pwen",
    leaderboard: "Klasman",
    joinChallenge: "Antre nan defi a",
    decline: "Refize",
    rewardLabel: "Rekonpans",
    noPointsEarnedYet: "Poko gen pwen touche.",
    createdByMeta: "Kreye pa {{name}} - dire {{hours}}h",
    createdByLabel: "KREYE PA",
    statusLabel: "ETA",
    durationLabel: "DIRE",
    hours: "Le",
    earnPointsTitle: "Touche pwen: {{title}}",
    loadingChallengeTasks: "Ap chaje travay defi yo...",
    noChallengeTasksYet: "Poko gen travay ki tabli pou defi sa a.",
    challengeCompleted: "Defi a fini!",
    unlockedGrandPrize: "Ou louvri gran rekonpans lan: {{reward}}",
    completedLocationVerified: "Fini! Kote a verifye.",
    verifyLocationGps: "Verifye kote a (GPS)",
    createGroupChallengeTitle: "Kreye defi gwoup",
    createGroupChallengeSubtitle: "Pou manm yo selman. Yon fwa li kreye, tout gwoup la ap we li.",
    titleRequired: "Tit *",
    status: "Eta",
    draft: "Bouyon",
    live: "Anliy",
    closed: "Femen",
    country: "Peyi",
    challengeLatitudeOptional: "Latitid defi a (opsyonel)",
    challengeLongitudeOptional: "Longitid defi a (opsyonel)",
    prize: "Pri",
    howToCollectPrize: "Kijan pou pran pri a",
    details: "Detay",
    imageUrl: "URL imaj la",
    startDateTime: "Dat/le komansman",
    endDateTime: "Dat/le fen",
    tasks: "Travay",
    addTask: "+ Ajoute travay",
    noTasksYetBuilder: "Poko gen travay. Ajoute travay pou defini kote manm yo dwe ale.",
    taskIdUnique: "ID travay (inik)",
    stopTaskTitle: "Are / tit travay la",
    pointsAssigned: "Pwen yo bay",
    targetLatitude: "Latitid sib",
    targetLongitude: "Longitid sib",
    taskDescriptionInstructions: "Deskripsyon / enstriksyon travay la",
    remove: "Retire",
    cancel: "Anile",
    createChallenge: "Kreye defi",
    createNewGroup: "Kreye nouvo gwoup",
    planNewAdventure: "Planifye yon nouvo avanti",
    selectGroupToManage: "Chwazi yon gwoup pou jere",
    noDestination: "Pa gen destinasyon",
    active: "Aktif",
    delete: "Efase",
    createNewGroupButton: "+ Kreye nouvo gwoup",
    groupName: "Non gwoup la",
    createGroup: "Kreye gwoup",
    groupMembers: "Manm gwoup la",
    leave: "Kite",
    addMemberTitle: "Ajoute manm",
    search: "Chache...",
    searching: "Ap chache...",
    add: "Ajoute",
    noResults: "Pa gen rezilta.",
    addDecisionTitle: "Ajoute desizyon",
    loadingActivities: "Ap chaje aktivite yo...",
    custom: "Pesonel",
    title: "Tit",
    selectedActivity: "Aktivite chwazi: {{title}}",
    location: "Kote",
    notes: "Not",
    create: "Kreye",
    voteTitle: "Vote",
    groupMembersOnly: "Manm gwoup la selman",
    member: "Manm",
    joined: "Antre",
    activity: "Aktivite",
    decision: "Desizyon",
    expired: "Ekspire",
    timeLeft: "{{hours}}h {{minutes}}m rete",
    gpsRequiredForVerification: "GPS nesese pou verifikasyon.",
    locationVerifiedPoints: "Kote a verifye! Pwen yo touche.",
    gpsError: "Ere GPS: {{error}}",
    pleaseLogIn: "Tanpri konekte.",
    titleIsRequired: "Tit la obligatwa.",
    endAfterStart: "Dat/le fen an dwe apre dat/le komansman an.",
    challengeCreated: "Defi a kreye!",
    failedToCreate: "Echek pandan kreyasyon an: {{error}}",
    joinedSuccessfully: "Ou antre ak sikse!",
    failedToJoin: "Echek pandan rantre a: {{error}}",
    leftChallenge: "Ou kite defi a.",
    genericFailed: "Echek: {{error}}",
    failedToLoadLeaderboard: "Pa t ka chaje klasman an",
    groupNameRequired: "Non gwoup la obligatwa.",
    createGroupFailed: "Echek pandan kreyasyon gwoup la: {{error}}",
    joinGroupFailed: "Echek pandan rantre nan gwoup la: {{error}}",
    groupCreatedSelected: "Gwoup la kreye epi chwazi.",
    confirmDeleteGroup: "Eske ou seten ou vle efase gwoup sa a? Aksyon sa a pa ka tounen.",
    failedDeleteGroup: "Pa t ka efase gwoup la: {{error}}",
    groupDeleted: "Gwoup la efase.",
    confirmLeaveGroup: "Eske ou seten ou vle kite gwoup sa a?",
    confirmRemoveMember: "Eske ou seten ou vle retire manm sa a?",
    failedRemoveMember: "Pa t ka retire manm nan: {{error}}",
    youLeftGroup: "Ou kite gwoup la.",
    memberRemoved: "Manm nan retire.",
    sharedActivityCreateFailed: "Desizyon an apwouve, men aktivite pataje a pa t ka kreye: {{error}}",
    failedLoadGroupExpensesShort: "Pa t ka chaje depans gwoup la.",
    budgetSaveFailed: "Echek pandan anrejistreman bidje a: {{error}}",
    budgetSaved: "Bidje a anrejistre.",
    noGroup: "Pa gen gwoup.",
    addMemberFailed: "Echek pandan ajoute manm nan: {{error}}",
    memberAdded: "Manm nan ajoute.",
    activityTitleRequired: "Tit aktivite a obligatwa.",
    createDecisionFailed: "Echek pandan kreye desizyon an: {{error}}",
    decisionCreated: "Desizyon an kreye.",
    selectValidMember: "Tanpri chwazi yon manm ki valab.",
    expenseAdded: "Depans lan ajoute.",
    failedAddExpense: "Echek pandan ajoute depans lan: {{error}}",
    challengeTitleExample: "eg. Jwenn miray penti kache a",
    countryPlaceholder: "Peyi",
    latitudeExample: "eg. 13.1939",
    longitudeExample: "eg. -59.5432",
    prizeExample: "eg. bon 500 dola",
    prizeInstructionsPlaceholder: "Enstriksyon pou gayan yo (ki kote pou ale, sa pou montre, le, kontak, elatriye)",
    challengeDetailsPlaceholder: "Dekri defi a...",
    imageUrlPlaceholder: "https://...",
    taskIdExample: "eg. manje_1",
    taskTitleExample: "eg. Are 1: Harrison's Cave",
    pointsExample: "eg. 10",
    taskDescriptionExample: "Egzanp: Ale nan antre prensipal la epi verifye kote ou ye a.",
  },
};

COLLABORATION_COPY.pap = {
  ...COLLABORATION_COPY.en,
  close: "Sera",
  collaborationSharing: "Kolaborashon i komparti",
  collaborationSubtitle: "Aktividatnan komparti, decisionnan, gastonan di grupo i retunan di grupo.",
  noGroupSelected: "No tin grupo skohe",
  myGroups: "Mi gruponan",
  members: "Miembronan",
  addDecision: "Agrega decision",
  createGroupChallenge: "Krea reto di grupo",
  groupChallenges: "Retonan di grupo",
  membersOnlyChallenges: "Retonan solamente pa miembronan.",
  activeCount: "{{count}} aktivo",
  filterGroupChallenges: "Filtra retonan di grupo...",
  noChallengesFound: "No a haña ningun reto.",
  sharedActivities: "Aktividatnan komparti",
  approvedDecisionsAppear: "Decisionnan aprobA ta aparese aki.",
  when: "Ki dia",
  where: "Unda",
  who: "Ken",
  noApprovedActivitiesYet: "Ainda no tin aktividat aprobA.",
  decisions: "Decisionnan",
  membersVoteYesNo: "Miembronan ta vota Si/No.",
  approved: "AprobA",
  declined: "RechasA",
  open: "Habri",
  vote: "Vota",
  earnPoints: "Gana puntonan",
  yes: "Si",
  no: "No",
  votesCount: "Votonan: {{count}}",
  noDecisionsYet: "Ainda no tin decision.",
  groupSpending: "Gastonan di grupo",
  budgetSharedExpenses: "Presupuesto + gastonan komparti.",
  noActiveGroupSelected: "No tin grupo aktivo skohe.",
  expenseLoadError: "Eror cargando gastonan: {{error}}",
  budget: "Presupuesto",
  spent: "GastA",
  remaining: "Restante",
  setBudget: "Stablese presupuesto",
  addExpense: "Agrega gasto",
  loading: "Cargando...",
  paidByYou: "PagA pa: Bo",
  paidByName: "PagA pa: {{name}}",
  item: "Item",
  amount: "Monto",
  whoColumn: "Ken",
  itemColumn: "Item",
  amountColumn: "Monto",
  date: "Fecha",
  you: "Bo",
  unknown: "DeskonosI",
  noExpensesYet: "Ainda no tin gasto.",
  challengeLeaderboard: "Klasifikashon di reto",
  rankingFor: "Klasifikashon pa: {{title}}",
  rank: "Posishon",
  player: "Hugador",
  points: "Puntonan",
  leaderboard: "Klasifikashon",
  joinChallenge: "Uni na reto",
  decline: "Rechasa",
  rewardLabel: "Premio",
  noPointsEarnedYet: "Ainda no a gana puntonan.",
  createdByMeta: "KreA pa {{name}} • durashon di {{hours}}h",
  createdByLabel: "KREA PA",
  statusLabel: "ESTATUS",
  durationLabel: "DURASHON",
  hours: "Ora",
  earnPointsTitle: "Gana puntonan: {{title}}",
  loadingChallengeTasks: "Cargando tareanan di reto...",
  noChallengeTasksYet: "Ainda no tin tarea configurA pa e reto aki.",
  challengeCompleted: "Reto kompletA!",
  unlockedGrandPrize: "Bo a desbloquea e premio grandi: {{reward}}",
  completedLocationVerified: "KompletA! Lokashon verificA.",
  verifyLocationGps: "Verifika lokashon (GPS)",
  createGroupChallengeTitle: "Krea reto di grupo",
  createGroupChallengeSubtitle: "Solamente pa miembronan. Ora kreA, tur hende den e grupo lo por mira esaki.",
  titleRequired: "Titulo *",
  status: "Estatus",
  draft: "Borrador",
  live: "Aktivo",
  closed: "Sera",
  country: "Pais",
  challengeLatitudeOptional: "Latitud di reto (opshonal)",
  challengeLongitudeOptional: "Longitud di reto (opshonal)",
  prize: "Premio",
  howToCollectPrize: "Kon pa rekohE premio",
  details: "Detayenan",
  imageUrl: "URL di imagen",
  startDateTime: "Fecha/ora di kuminsamentu",
  endDateTime: "Fecha/ora di final",
  tasks: "Tareanan",
  addTask: "+ Agrega tarea",
  noTasksYetBuilder: "Ainda no tin tarea. Agrega tareanan pa defini unda miembronan mester bai.",
  taskIdUnique: "ID di tarea (uniko)",
  stopTaskTitle: "Parada / titulo di tarea",
  pointsAssigned: "Puntonan asignA",
  targetLatitude: "Latitud meta",
  targetLongitude: "Longitud meta",
  taskDescriptionInstructions: "Deskripshon / instrukshonnan di tarea",
  remove: "Kita",
  cancel: "Kansela",
  createChallenge: "Krea reto",
  createNewGroup: "Krea grupo nobo",
  planNewAdventure: "Plania un aventura nobo",
  selectGroupToManage: "Skohe un grupo pa manehA",
  noDestination: "No tin destinashon",
  active: "Aktivo",
  delete: "EliminA",
  createNewGroupButton: "+ Krea grupo nobo",
  groupName: "Nomber di grupo",
  createGroup: "Krea grupo",
  groupMembers: "Miembronan di grupo",
  leave: "Bai for di",
  addMemberTitle: "Agrega miembro",
  search: "Busca...",
  searching: "Buskando...",
  add: "Agrega",
  noResults: "No tin resultado.",
  addDecisionTitle: "Agrega decision",
  loadingActivities: "Cargando aktividatnan...",
  custom: "PersonalisA",
  title: "Titulo",
  selectedActivity: "Aktividat selektA: {{title}}",
  location: "Lokashon",
  notes: "Nota",
  create: "Krea",
  voteTitle: "Vota",
  groupMembersOnly: "Solamente miembronan di grupo",
  member: "Miembro",
  joined: "UnI",
  activity: "Aktividat",
  decision: "Decision",
  expired: "EkspirA",
  timeLeft: "Resta {{hours}}h {{minutes}}m",
  gpsRequiredForVerification: "GPS ta nesesario pa verifikashon.",
  locationVerifiedPoints: "Lokashon verificA! Puntonan ganA.",
  gpsError: "Eror di GPS: {{error}}",
  pleaseLogIn: "Por fabor, drenta seshon.",
  titleIsRequired: "Titulo ta obligatorio.",
  endAfterStart: "Fecha/ora di final mester ta despues di fecha/ora di kuminsamentu.",
  challengeCreated: "Reto a wordu kreA!",
  failedToCreate: "No por a krea: {{error}}",
  joinedSuccessfully: "Bo a uni ku exito!",
  failedToJoin: "No por a uni: {{error}}",
  leftChallenge: "Bo a laga e reto.",
  genericFailed: "A faya: {{error}}",
  failedToLoadLeaderboard: "No por a karga e klasifikashon",
  groupNameRequired: "Nomber di grupo ta obligatorio.",
  createGroupFailed: "No por a krea grupo: {{error}}",
  joinGroupFailed: "No por a uni na grupo: {{error}}",
  groupCreatedSelected: "Grupo a wordu kreA i selektA.",
  confirmDeleteGroup: "Seguro ku bo ke eliminA e grupo aki? E akshon aki no por wordu deshasI.",
  failedDeleteGroup: "No por a eliminA e grupo: {{error}}",
  groupDeleted: "Grupo eliminA.",
  confirmLeaveGroup: "Seguro ku bo ke bai for di e grupo aki?",
  confirmRemoveMember: "Seguro ku bo ke kita e miembro aki?",
  failedRemoveMember: "No por a kita e miembro: {{error}}",
  youLeftGroup: "Bo a bai for di e grupo.",
  memberRemoved: "Miembro a wordu kitA.",
  sharedActivityCreateFailed: "Decision aprobA, pero e aktividat komparti no por a wordu kreA: {{error}}",
  failedLoadGroupExpensesShort: "No por a karga gastonan di grupo.",
  budgetSaveFailed: "No por a warda presupuesto: {{error}}",
  budgetSaved: "Presupuesto wardA.",
  noGroup: "No tin grupo.",
  addMemberFailed: "No por a agrega miembro: {{error}}",
  memberAdded: "Miembro agregA.",
  activityTitleRequired: "Titulo di aktividat ta obligatorio.",
  createDecisionFailed: "No por a krea decision: {{error}}",
  decisionCreated: "Decision a wordu kreA.",
  selectValidMember: "Por fabor skohe un miembro valido.",
  expenseAdded: "Gasto agregA.",
  failedAddExpense: "No por a agrega gasto: {{error}}",
  challengeTitleExample: "p.e. Haya e mural skondI",
  countryPlaceholder: "Pais",
  latitudeExample: "p.e. 13.1939",
  longitudeExample: "p.e. -59.5432",
  prizeExample: "p.e. voucher di $500",
  prizeInstructionsPlaceholder: "Instrukshonnan pa ganadOnan (unda pa bai, kiko pa mustra, orario, kontakto, etc.)",
  challengeDetailsPlaceholder: "DeskribI e reto...",
  imageUrlPlaceholder: "https://...",
  taskIdExample: "p.e. kuminda_1",
  taskTitleExample: "p.e. Parada 1: Harrison's Cave",
  pointsExample: "p.e. 10",
  taskDescriptionExample: "Ehemplo: Bai na entrada prinsipal i verifika bo lokashon.",
};

const normalizeCollaborationLanguage = (language) => {
  const base = String(language || "en").trim().toLowerCase().split(",")[0].split("-")[0];
  if (base === "papiamento" || base === "papiamentu") return "pap";
  return COLLABORATION_COPY[base] ? base : "en";
};

const interpolateCollaborationText = (text, values = {}) =>
  String(text || "").replace(/\{\{(\w+)\}\}/g, (_, key) => String(values?.[key] ?? ""));

const getLocalizedCollaborationRecordValue = (record, language, keys = []) => {
  const normalizedLanguage = String(language || "en")
    .trim()
    .toLowerCase()
    .split(",")[0]
    .split("-")[0];

  if (!record || typeof record !== "object") return "";

  for (const key of keys) {
    const candidates = [
      record?.[`${key}_translations`],
      record?.translations?.[key],
      record?.translations?.[`${key}_translations`],
    ];

    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) return candidate;
      if (!candidate || typeof candidate !== "object") continue;

      if (typeof candidate[normalizedLanguage] === "string" && candidate[normalizedLanguage].trim()) {
        return candidate[normalizedLanguage];
      }

      if (typeof candidate.en === "string" && candidate.en.trim()) {
        return candidate.en;
      }
    }
  }

  return "";
};

const normalizeCollaborationLookup = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, " ");

async function apiFetch(path, { method = "GET", body } = {}) {
  const token = await getLiveAccessToken();

  const res = await fetch(`${TOURIST_BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error || json?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return json;
}

// --- HELPER COMPONENTS ---
const InputGroup = ({ label, children }) => (
  <div style={{ marginBottom: 10, flex: 1, minWidth: "200px" }}>
    <label
      style={{
        color: "var(--theme-text-muted)",
        fontSize: 12,
        fontWeight: 700,
        display: "block",
        marginBottom: 4,
      }}
    >
      {label}
    </label>
    {children}
  </div>
);

const ModalCard = ({ title, subtitle, children, onClose, S, btnBase, closeLabel = "Close" }) => (
  <div
    style={S.modal}
    onMouseDown={(e) => e.stopPropagation()}
    onClick={(e) => e.stopPropagation()}
  >
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 10,
        marginBottom: 12,
      }}
    >
      <div>
        <div style={{ fontWeight: 1000, fontSize: 16 }}>{title}</div>
        {subtitle && <div style={S.muted}>{subtitle}</div>}
      </div>
      <button
        type="button"
        style={{
          ...btnBase,
          border: "1px solid color-mix(in srgb, var(--theme-nav-text) 18%, transparent)",
          background: "color-mix(in srgb, var(--theme-nav-text) 12%, var(--theme-nav-bg) 88%)",
          color: "var(--theme-nav-text)",
          boxShadow: "0 10px 24px rgba(15, 23, 42, 0.12)",
        }}
        onClick={onClose}
      >
        {closeLabel}
      </button>
    </div>

    <div>{children}</div>
  </div>
);

export default function CollaborationTab({ S = {}, groupId: groupIdProp, voiceView = "all" }) {
  const { i18n } = useTranslation();
  const appLanguage = String(i18n?.resolvedLanguage || i18n?.language || "en")
    .trim()
    .toLowerCase()
    .split(",")[0]
    .split("-")[0];
  const collaborationLanguage = normalizeCollaborationLanguage(appLanguage);
  const ct = (key, values = {}) => {
    const template =
      COLLABORATION_COPY[collaborationLanguage]?.[key] ??
      COLLABORATION_COPY.en[key] ??
      key;
    let localizedTemplate = template;

    try {
      const appTranslations = i18n?.getResourceBundle?.(appLanguage, "translation") || {};
      if (Object.prototype.hasOwnProperty.call(appTranslations, template)) {
        localizedTemplate = String(appTranslations[template] || template);
      }
    } catch {
      // ignore i18n bundle issues and keep local tab copy
    }

    return interpolateCollaborationText(localizedTemplate, values);
  };
  const cv = (value) => {
    const normalized = String(value || "").trim();
    const map = {
      "Group Members Only": "groupMembersOnly",
      Member: "member",
      Joined: "joined",
      Open: "open",
      Approved: "approved",
      Declined: "declined",
      Yes: "yes",
      No: "no",
      Draft: "draft",
      Live: "live",
      Closed: "closed",
    };
    return map[normalized] ? ct(map[normalized]) : normalized;
  };

  const isStandaloneModal = [
    "collaboration-groups",
    "collaboration-members",
    "collaboration-add-decision",
    "collaboration-create-challenge",
  ].includes(voiceView);

  const safeS = {
    card: {
      padding: 16,
      border: "1px solid var(--theme-border)",
      marginBottom: 16,
      background: "var(--theme-surface)",
      borderRadius: 12,
      ...S?.card,
    },
    modal: {
      padding: 24,
      background: "var(--theme-surface)",
      color: "var(--theme-text)",
      borderRadius: 16,
      maxWidth: 600,
      margin: "auto",
      boxShadow: "var(--theme-shadow)",
      maxHeight: "90vh",
      overflowY: "auto",
      ...S?.modal,
      ...(isStandaloneModal ? { width: "100%", maxWidth: "none", maxHeight: "none" } : {}),
    },
    grid2: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 16,
      ...S?.grid2,
    },
    modalBackdrop: {
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: "rgba(0,0,0,0.45)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 9999,
      ...S?.modalBackdrop,
      ...(isStandaloneModal
        ? { position: "relative", inset: "auto", background: "transparent", zIndex: "auto", padding: 0 }
        : {}),
    },
    h2: { fontSize: 18, fontWeight: 800, margin: 0, color: "var(--theme-text)", ...S?.h2 },
    h3: { fontSize: 15, fontWeight: 800, margin: "16px 0 8px 0", color: "var(--theme-text)", ...S?.h3 },
    muted: { color: "var(--theme-text-muted)", fontSize: 13, ...S?.muted },
    mini: { fontSize: 12, color: "var(--theme-text-muted)", ...S?.mini },
    pill: {
      padding: "4px 10px",
      borderRadius: 20,
      fontSize: 12,
      background: "var(--theme-surface-strong)",
      fontWeight: 700,
      color: "var(--theme-text-soft)",
      ...S?.pill,
    },
    input: {
      width: "100%",
      padding: "10px 12px",
      borderRadius: 12,
      border: "1px solid var(--theme-border)",
      fontWeight: 600,
      boxSizing: "border-box",
      fontFamily: "inherit",
      background: "var(--theme-surface-strong)",
      color: "var(--theme-text)",
    },
    select: {
      padding: "10px 12px",
      borderRadius: 12,
      border: "1px solid var(--theme-border)",
      fontWeight: 600,
      width: "100%",
      boxSizing: "border-box",
      background: "var(--theme-surface-strong)",
      color: "var(--theme-text)",
      fontFamily: "inherit",
      ...S?.select,
    },
    table: { width: "100%", borderCollapse: "collapse", ...S?.table },
    th: {
      textAlign: "left",
      padding: "10px 8px",
      borderBottom: "1px solid var(--theme-border)",
      fontSize: 13,
      color: "var(--theme-text-muted)",
      fontWeight: 700,
      ...S?.th,
    },
    td: {
      padding: "10px 8px",
      borderBottom: "1px solid var(--theme-border)",
      fontSize: 14,
      fontWeight: 600,
      color: "var(--theme-text)",
      ...S?.td,
    },
    toast: S?.toast || ((msg) => alert(msg)),
  };

  const toast = safeS.toast;

  const btnBase =
    S?.btn || ({
      padding: "10px 14px",
      borderRadius: 12,
      border: "1px solid var(--theme-border)",
      background: "var(--theme-surface-strong)",
      color: "var(--theme-text)",
      cursor: "pointer",
      fontWeight: 700,
      fontSize: 13,
    });

  const btnPrimary =
    S?.btnPrimary || ({
      ...btnBase,
      border: "1px solid var(--theme-accent)",
      background: "var(--theme-accent-soft)",
      color: "var(--theme-accent)",
      fontWeight: 800,
    });

  const avatar = {
    width: 44,
    height: 44,
    borderRadius: "50%",
    border: "1px solid var(--theme-border)",
    background: "var(--theme-surface-strong)",
    display: "grid",
    placeItems: "center",
    fontWeight: 800,
    color: "var(--theme-text)",
    userSelect: "none",
  };

  const isUuid = (v) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      String(v || "").trim()
    );

  const normalizeGroupId = (v) => {
    const s = String(v || "").trim();
    if (!s || s === "null" || s === "undefined") return null;
    return isUuid(s) ? s : null;
  };

  const [userId, setUserId] = useState(null);
  const [groupId, setGroupId] = useState(
    normalizeGroupId(groupIdProp) ||
      normalizeGroupId(localStorage.getItem("activeGroupId")) ||
      null
  );
  const [bootstrapping, setBootstrapping] = useState(true);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewLoaded, setOverviewLoaded] = useState(false);
  const [groupAccessReady, setGroupAccessReady] = useState(false);

  const setActiveGroup = (gid) => {
    const next = normalizeGroupId(gid);
    setGroupAccessReady(false);
    if (!next) {
      setGroupId(null);
      localStorage.removeItem("activeGroupId");
      window.dispatchEvent(new Event("active_group_changed"));
      return;
    }
    setGroupId(next);
    localStorage.setItem("activeGroupId", next);
    window.dispatchEvent(new Event("active_group_changed"));
  };

  useEffect(() => {
    if (groupIdProp) setActiveGroup(groupIdProp);
  }, [groupIdProp]);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const authUser = await getCurrentAuthUser();
        const uid = authUser?.id || null;
        if (!mounted) return;
        setUserId(uid);

        if (!groupId && uid) {
          const r = await supabase
            .schema("tourism_features")
            .from("group_members")
            .select("group_id, joined_at")
            .eq("user_id", uid)
            .order("joined_at", { ascending: false })
            .limit(1);

          const gid = r.data?.[0]?.group_id || null;
          if (gid) setActiveGroup(gid);
        }
      } finally {
        if (mounted) setBootstrapping(false);
      }
    };

    load();

    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => {
      setUserId(session?.user?.id || null);
    });

    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe?.();
    };
  }, []);

  const [membersOpen, setMembersOpen] = useState(voiceView === "collaboration-members");
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [createChallengeOpen, setCreateChallengeOpen] = useState(voiceView === "collaboration-create-challenge");
  const [addDecisionOpen, setAddDecisionOpen] = useState(voiceView === "collaboration-add-decision");
  const [voteModalOpen, setVoteModalOpen] = useState(false);

  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [activeLeaderboardChallenge, setActiveLeaderboardChallenge] = useState(null);
  const [groupLeaderboardRows, setGroupLeaderboardRows] = useState([]);
  const [groupLeaderboardLoading, setGroupLeaderboardLoading] = useState(false);
  const [groupLeaderboardError, setGroupLeaderboardError] = useState("");

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [activeDetailsChallenge, setActiveDetailsChallenge] = useState(null);

  const [groupsModalOpen, setGroupsModalOpen] = useState(voiceView === "collaboration-groups");
  const [createGroupMode, setCreateGroupMode] = useState(false);
  const [myGroups, setMyGroups] = useState([]);

  const [newGroupForm, setNewGroupForm] = useState({
    name: "",
    destination: "",
    trip_start: "",
    trip_end: "",
  });

  const [members, setMembers] = useState([]);
  const [sharedActivities, setSharedActivities] = useState([]);
  const [decisions, setDecisions] = useState([]);
  const [decisionQuestionTranslations, setDecisionQuestionTranslations] = useState({});
  const [sharedActivityTranslations, setSharedActivityTranslations] = useState({});
  const [decisionActivityOptions, setDecisionActivityOptions] = useState([]);
  const [decisionActivitiesLoading, setDecisionActivitiesLoading] = useState(false);

  const [budget, setBudget] = useState(0);
  const [expenseState, setExpenseState] = useState({ expenses: [], totalSpent: 0 });
  const [expenseLoadError, setExpenseLoadError] = useState("");

  const totalSpent = useMemo(
    () => Number(expenseState.totalSpent || 0),
    [expenseState.totalSpent]
  );
  const remaining = useMemo(
    () => Number(budget || 0) - totalSpent,
    [budget, totalSpent]
  );

  const [expenseForm, setExpenseForm] = useState({
    who: "",
    item: "",
    amount: "",
    date: "Today",
  });

  useEffect(() => {
    if (userId) setExpenseForm((prev) => ({ ...prev, who: userId }));
  }, [userId]);

  const [decisionForm, setDecisionForm] = useState({
    selectedActivityId: "custom",
    title: "",
    starts_at: "",
    location: "",
    notes: "",
  });

  const [activeDecision, setActiveDecision] = useState(null);
  const [decisionState, setDecisionState] = useState({
    me: null,
    counts: {},
    myVoteOptionId: null,
  });
  const selectedDecisionActivity = useMemo(
    () =>
      decisionActivityOptions.find(
        (activity) => String(activity?.id || "") === String(decisionForm.selectedActivityId || "")
      ) || null,
    [decisionActivityOptions, decisionForm.selectedActivityId]
  );
  const decisionActivityById = useMemo(() => {
    const map = new Map();
    (Array.isArray(decisionActivityOptions) ? decisionActivityOptions : []).forEach((activity) => {
      const id = String(activity?.id || "").trim();
      if (id) map.set(id, activity);
    });
    return map;
  }, [decisionActivityOptions]);
  const decisionActivityLookup = useMemo(() => {
    const map = new Map();

    (Array.isArray(decisionActivityOptions) ? decisionActivityOptions : []).forEach((activity) => {
      [
        activity?.translated_title,
        activity?.title,
        activity?.name,
        activity?.location_name,
        activity?.meeting_point_text,
        activity?.meeting_point_address,
        activity?.location,
      ].forEach((candidate) => {
        const normalized = normalizeCollaborationLookup(candidate);
        if (normalized && !map.has(normalized)) map.set(normalized, activity);
      });
    });

    return map;
  }, [decisionActivityOptions]);
  const localizeCollaborationCardValue = (
    value,
    record = null,
    keys = [],
    options = {}
  ) => {
    const {
      allowActivityLookup = true,
      allowValueTranslation = true,
    } = options || {};

    const trimmedValue = String(value || "").trim();
    if (!trimmedValue) return String(value || "");

    if (Array.isArray(keys) && keys.some((key) => key === "title" || key === "name")) {
      const translatedTitle = String(record?.translated_title || "").trim();
      if (translatedTitle) return translatedTitle;
    }

    if (Array.isArray(keys) && keys.some((key) => key === "description" || key === "details")) {
      const translatedDescription = String(record?.translated_description || "").trim();
      if (translatedDescription) return translatedDescription;
    }

    const activityId = allowActivityLookup ? String(record?.activity_id || "").trim() : "";
    const sourceRecord =
      (activityId ? decisionActivityById.get(activityId) : null) ||
      record ||
      (allowActivityLookup
        ? decisionActivityLookup.get(normalizeCollaborationLookup(trimmedValue))
        : null) ||
      null;

    const localizedRecordValue = getLocalizedCollaborationRecordValue(sourceRecord, appLanguage, keys);
    if (localizedRecordValue) return localizedRecordValue;

    if (allowValueTranslation) {
      try {
        const translatedValue = i18n?.t?.(trimmedValue, { defaultValue: trimmedValue });
        if (typeof translatedValue === "string" && translatedValue.trim()) {
          return translatedValue;
        }
      } catch {
        // ignore i18n issues and keep raw card content
      }

      try {
        const appTranslations = i18n?.getResourceBundle?.(appLanguage, "translation") || {};
        if (Object.prototype.hasOwnProperty.call(appTranslations, trimmedValue)) {
          return String(appTranslations[trimmedValue] || trimmedValue);
        }
      } catch {
        // ignore i18n bundle issues and keep raw card content
      }
    }

    return trimmedValue;
  };
  const translateCollaborationRuntimeText = async (value, record = null, keys = []) => {
    const rawValue = String(value || "");
    const trimmedValue = rawValue.trim();
    if (!trimmedValue) return rawValue;

    const directRecordTranslation = localizeCollaborationCardValue(
      trimmedValue,
      record,
      keys,
      { allowValueTranslation: false }
    );

    if (directRecordTranslation && directRecordTranslation !== trimmedValue) {
      return directRecordTranslation;
    }

    return translateRuntimeText(trimmedValue, appLanguage);
  };
  const localizeGroupChallengeTask = async (task = {}) => {
    const [title, description] = await Promise.all([
      translateCollaborationRuntimeText(task?.title || task?.name || "", task, ["title", "name"]),
      translateCollaborationRuntimeText(
        task?.description || task?.instructions || "",
        task,
        ["description", "instructions", "details"]
      ),
    ]);

    return {
      ...task,
      title: title || task?.title || task?.name || "",
      description: description || task?.description || task?.instructions || "",
    };
  };
  const localizeGroupChallengeRecord = async (challenge = {}) => {
    const [title, description, reward, prizeCollectionInstructions, tasks] = await Promise.all([
      translateCollaborationRuntimeText(challenge?.title || "", challenge, ["title", "name"]),
      translateCollaborationRuntimeText(challenge?.description || "", challenge, ["description", "details"]),
      translateCollaborationRuntimeText(challenge?.reward || "", challenge, ["reward", "prize"]),
      translateCollaborationRuntimeText(
        challenge?.prize_collection_instructions || "",
        challenge,
        ["prize_collection_instructions"]
      ),
      Promise.all((Array.isArray(challenge?.tasks) ? challenge.tasks : []).map((task) => localizeGroupChallengeTask(task))),
    ]);

    return {
      ...challenge,
      title: title || challenge?.title || ct("activity"),
      description: description || challenge?.description || "",
      reward: reward || challenge?.reward || "—",
      prize_collection_instructions:
        prizeCollectionInstructions || challenge?.prize_collection_instructions || "",
      tasks,
    };
  };
  const localizeExpenseRow = async (row = {}) => ({
    ...row,
    item:
      (await translateCollaborationRuntimeText(row?.item || "", row, ["item", "title", "description"])) ||
      row?.item ||
      "",
  });
  const getDecisionQuestionLabel = (decision) => {
    const rawQuestion = String(decision?.question || "").trim();
    if (!rawQuestion) return "";

    if (typeof decision?.translated_question === "string" && decision.translated_question.trim()) {
      return decision.translated_question.trim();
    }

    const directRecordTranslation = localizeCollaborationCardValue(
      rawQuestion,
      decision?.meta,
      ["title"],
      { allowValueTranslation: false }
    );

    if (directRecordTranslation && directRecordTranslation !== rawQuestion) {
      return directRecordTranslation;
    }

    return (
      decisionQuestionTranslations[`${appLanguage}::${rawQuestion}`] ||
      rawQuestion
    );
  };
  const translateDecisionQuestionText = async (question, meta = null) => {
    const rawQuestion = String(question || "").trim();
    if (!rawQuestion || appLanguage === "en") return rawQuestion;

    const directRecordTranslation = localizeCollaborationCardValue(
      rawQuestion,
      meta,
      ["title"],
      { allowValueTranslation: false }
    );

    if (directRecordTranslation && directRecordTranslation !== rawQuestion) {
      return directRecordTranslation;
    }

    const cacheKey = `${appLanguage}::${rawQuestion}`;
    if (decisionQuestionTranslations[cacheKey]) {
      return decisionQuestionTranslations[cacheKey];
    }

    try {
      const response = await fetch(TRANSLATE_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: rawQuestion,
          targetLang: appLanguage,
        }),
      });

      const data = await response.json().catch(() => ({}));
      const translatedText =
        response.ok && typeof data?.translatedText === "string" && data.translatedText.trim()
          ? data.translatedText.trim()
          : rawQuestion;

      setDecisionQuestionTranslations((prev) => ({
        ...prev,
        [cacheKey]: translatedText,
      }));

      return translatedText;
    } catch {
      return rawQuestion;
    }
  };
  const translateSharedActivityText = async (value, record = null, keys = []) => {
    const rawValue = String(value || "").trim();
    if (!rawValue || rawValue === "-" || appLanguage === "en") return rawValue;

    const directRecordTranslation = localizeCollaborationCardValue(
      rawValue,
      record,
      keys,
      { allowValueTranslation: false }
    );

    if (directRecordTranslation && directRecordTranslation !== rawValue) {
      return directRecordTranslation;
    }

    const cacheKey = `${appLanguage}::${keys.join("|")}::${rawValue}`;
    if (sharedActivityTranslations[cacheKey]) {
      return sharedActivityTranslations[cacheKey];
    }

    try {
      const response = await fetch(TRANSLATE_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: rawValue,
          targetLang: appLanguage,
        }),
      });

      const data = await response.json().catch(() => ({}));
      const translatedText =
        response.ok && typeof data?.translatedText === "string" && data.translatedText.trim()
          ? data.translatedText.trim()
          : rawValue;

      setSharedActivityTranslations((prev) => ({
        ...prev,
        [cacheKey]: translatedText,
      }));

      return translatedText;
    } catch {
      return rawValue;
    }
  };

  useEffect(() => {
    setDecisionState((s) => ({ ...s, me: userId || null }));
  }, [userId]);

  const decisionUnsubRef = useRef(null);

  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState([]);
  const [memberSearching, setMemberSearching] = useState(false);

  const [groupChallenges, setGroupChallenges] = useState([]);
  const [groupChallengeQuery, setGroupChallengeQuery] = useState("");
  const [groupChallengesNow, setGroupChallengesNow] = useState(() => Date.now());

  const getGroupChallengeExpiryMs = (challenge) => {
    const explicitExpiryMs = challenge?.expiresAt ? new Date(challenge.expiresAt).getTime() : Number.NaN;
    if (Number.isFinite(explicitExpiryMs)) return explicitExpiryMs;

    const createdAtMs = challenge?.createdAt ? new Date(challenge.createdAt).getTime() : Number.NaN;
    const durationHours = Number(challenge?.duration || challenge?.duration_hours || 24) || 24;
    if (!Number.isFinite(createdAtMs)) return null;
    return createdAtMs + durationHours * 60 * 60 * 1000;
  };

  const isGroupChallengeEnded = (challenge, nowMs = groupChallengesNow) => {
    const expiryMs = getGroupChallengeExpiryMs(challenge);
    return Number.isFinite(expiryMs) && expiryMs <= nowMs;
  };

  const filteredGroupChallenges = useMemo(() => {
    const q = groupChallengeQuery.trim().toLowerCase();
    return groupChallenges.filter((c) => {
      if (isGroupChallengeEnded(c)) return false;
      if (!q) return true;
      return `${c.title || ""} ${c.description || ""}`.toLowerCase().includes(q);
    });
  }, [groupChallenges, groupChallengeQuery, groupChallengesNow]);

  // --- NEW CHALLENGE FORM STATE ---
  const initialChallengeState = {
    title: "",
    status: "Draft",
    country: "Barbados",
    details: "",
    image: "",
    prize: "",
    prize_collection_instructions: "",
    start_date: "", 
    end_date: "", 
    gps_latitude: "",
    gps_longitude: "",
    tasks: [], 
  };

  const [newChal, setNewChal] = useState(initialChallengeState);

  // --- Challenge Tasks Helpers ---
  const addTask = () => {
    const next = [
      ...newChal.tasks,
      {
        id: "",
        title: "",
        points_assigned: 0,
        description: "",
        target_lat: "",
        target_lng: "",
      },
    ];
    setNewChal({ ...newChal, tasks: next });
  };

  const updateTask = (idx, patch) => {
    const next = newChal.tasks.map((t, i) => (i === idx ? { ...t, ...patch } : t));
    setNewChal({ ...newChal, tasks: next });
  };

  const removeTask = (idx) => {
    const next = newChal.tasks.filter((_, i) => i !== idx);
    setNewChal({ ...newChal, tasks: next });
  };

  // --- Group Earn Points State ---
  const [groupEarnOpen, setGroupEarnOpen] = useState(false);
  const [groupTasks, setGroupTasks] = useState([]);
  const [groupPassLoading, setGroupPassLoading] = useState(false);
  const [activeGroupChallenge, setActiveGroupChallenge] = useState(null);

  const clearGroupScopedState = useCallback(() => {
    setMembers([]);
    setSharedActivities([]);
    setDecisions([]);
    setBudget(0);
    setExpenseState({ expenses: [], totalSpent: 0 });
    setExpenseLoadError("");
    setGroupChallenges([]);
    setGroupTasks([]);
    setActiveDecision(null);
    setDecisionState({ me: userId || null, counts: {}, myVoteOptionId: null });
    setVoteModalOpen(false);
    setOverviewLoaded(false);
    setGroupEarnOpen(false);
    setActiveGroupChallenge(null);
    setLeaderboardOpen(false);
    setActiveLeaderboardChallenge(null);
    setGroupLeaderboardRows([]);
    setGroupLeaderboardError("");
    if (decisionUnsubRef.current) {
      decisionUnsubRef.current();
      decisionUnsubRef.current = null;
    }
  }, [userId]);

  const openGroupEarn = async (c) => {
    setActiveGroupChallenge(c);
    setGroupEarnOpen(true);
    setGroupPassLoading(true);

    try {
      const res = await apiFetch(`/group-challenges/${c.id}/tasks-progress`).catch(() => null);
      if (res && res.data) {
        setGroupTasks(
          await Promise.all((res.data || []).map((task) => localizeGroupChallengeTask(task)))
        );
      } else {
        const localTasks = Array.isArray(c.tasks) ? c.tasks : [];
        const localizedTasks = await Promise.all(
          localTasks.map((task) => localizeGroupChallengeTask(task))
        );
        setGroupTasks(localizedTasks.map((t) => ({ ...t, pass: { status: "pending" } })));
      }
    } catch (e) {
      console.error("Failed to load group tasks progress", e);
      const localTasks = Array.isArray(c.tasks) ? c.tasks : [];
      const localizedTasks = await Promise.all(
        localTasks.map((task) => localizeGroupChallengeTask(task))
      );
      setGroupTasks(localizedTasks.map((t) => ({ ...t, pass: { status: "pending" } })));
    } finally {
      setGroupPassLoading(false);
    }
  };

  const closeGroupEarn = () => {
    setGroupEarnOpen(false);
    setActiveGroupChallenge(null);
    setGroupTasks([]);
  };

  const handleGroupFirstPass = async (taskId) => {
    setGroupPassLoading(true);

    if (!navigator.geolocation) {
      toast(ct("gpsRequiredForVerification"));
      setGroupPassLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await apiFetch(`/group-challenges/${activeGroupChallenge.id}/tasks/${taskId}/pass/1`, {
            method: "POST",
            body: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          });

          // Refresh the tasks dynamically
          const updatedProgressRes = await apiFetch(`/group-challenges/${activeGroupChallenge.id}/tasks-progress`);
          setGroupTasks(
            await Promise.all(
              ((updatedProgressRes.data || [])).map((task) => localizeGroupChallengeTask(task))
            )
          );
          
          toast(ct("locationVerifiedPoints"));
        } catch (err) {
          toast(ct("genericFailed", { error: err.message }));
        } finally {
          setGroupPassLoading(false);
        }
      },
      (error) => {
        toast(ct("gpsError", { error: error.message }));
        setGroupPassLoading(false);
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const [timers, setTimers] = useState({});

  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      setGroupChallengesNow(now);
      const newTimers = {};

      groupChallenges.forEach((c) => {
        if (c.joined && c.expiresAt) {
          const diff = new Date(c.expiresAt).getTime() - now;
          if (diff <= 0) {
            newTimers[c.id] = ct("expired");
          } else {
            const h = Math.floor(diff / (1000 * 60 * 60));
            const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            newTimers[c.id] = ct("timeLeft", { hours: h, minutes: m });
          }
        }
      });

      setTimers(newTimers);
    };

    tick();
    const interval = setInterval(tick, 60000);
    return () => clearInterval(interval);
  }, [groupChallenges]);

  const loadChallenges = async (gid = groupId, uid = userId) => {
    if (!gid) return;

    let cData = [];
    try {
      const res = await apiFetch(`/group-challenges?group_id=${encodeURIComponent(gid)}`);
      cData = res.data || [];
    } catch (cErr) {
      console.error(cErr);
      return;
    }

    const nowMs = Date.now();
    const normalized = (cData || []).filter((c) => {
      const st = String(c?.status || "active").toLowerCase();
      return !["deleted", "inactive", "closed", "expired"].includes(st);
    });

    const expiredIds = normalized
      .filter((c) => {
        const durHrs = Number(c?.duration_hours || 24) || 24;
        const createdAtMs = c?.created_at ? new Date(c.created_at).getTime() : nowMs;
        const expiresAtMs = createdAtMs + durHrs * 60 * 60 * 1000;
        return expiresAtMs <= nowMs;
      })
      .map((c) => c.id);

    if (expiredIds.length) {
      await supabase
        .schema("tourism_features")
        .from("group_challenge_memberships")
        .delete()
        .in("group_challenge_id", expiredIds);

      await supabase
        .schema("tourism_features")
        .from("group_challenges")
        .delete()
        .in("id", expiredIds);
    }

    const cDataActive = normalized.filter((c) => !expiredIds.includes(c.id));
    if (!cDataActive || cDataActive.length === 0) {
      setGroupChallenges([]);
      return;
    }

    if (!uid) {
      const localizedChallenges = await Promise.all(
        cDataActive.map((c) =>
          localizeGroupChallengeRecord({
            id: c.id,
            title: c.title,
            description: c.description,
            reward: c.reward || "—",
            duration: c.duration_hours || 24,
            audience: c.audience || "Group Members Only",
            tasks: c.tasks || [],
            createdBy: ct("member"),
            status: "Open",
            joined: false,
            expiresAt: null,
            createdAt: c.created_at || null,
          })
        )
      );
      setGroupChallenges(localizedChallenges);
      return;
    }

    if (!uid) {
      setGroupChallenges(
        cDataActive.map((c) => ({
          id: c.id,
          title: c.title,
          description: c.description,
          reward: c.reward || "—",
          duration: c.duration_hours || 24,
          audience: c.audience || "Group Members Only",
          tasks: c.tasks || [],
          createdBy: ct("member"),
          status: "Open",
          joined: false,
          expiresAt: null,
          createdAt: c.created_at || null,
        }))
      );
      return;
    }

    const cIds = cDataActive.map((c) => c.id);
    const { data: pData, error: pErr } = await supabase
      .schema("tourism_features")
      .from("group_challenge_memberships")
      .select("*")
      .in("group_challenge_id", cIds)
      .eq("user_id", uid);

    if (pErr) console.error(pErr);

    const participationMap = new Map();
    (pData || []).forEach((p) => participationMap.set(p.group_challenge_id, p));

    const merged = cDataActive
      .map((c) => {
        const myPart = participationMap.get(c.id);
        if (myPart?.status === "declined") return null;

        const isJoined = myPart?.status === "joined";
        return {
          id: c.id,
          title: c.title,
          description: c.description,
          reward: c.reward || "—",
          duration: c.duration_hours || 24,
          audience: c.audience || "Group Members Only",
          tasks: c.tasks || [],
          createdBy: ct("member"),
          status: isJoined ? "Joined" : "Open",
          joined: isJoined,
          expiresAt: myPart?.expires_at || null,
          createdAt: c.created_at || null,
        };
      })
      .filter(Boolean);

    const localizedMerged = await Promise.all(
      merged.map((challenge) => localizeGroupChallengeRecord(challenge))
    );
    setGroupChallenges(localizedMerged);
    return;

    setGroupChallenges(merged);
  };

  const createGroupChallenge = async () => {
    if (!groupId || !userId) return toast(ct("pleaseLogIn"));
    if (!newChal.title.trim()) return toast(ct("titleIsRequired"));

    const startISO = newChal.start_date ? new Date(newChal.start_date).toISOString() : null;
    const endISO = newChal.end_date ? new Date(newChal.end_date).toISOString() : null;

    let calculatedDuration = 24;
    if (startISO && endISO) {
      const s = new Date(startISO).getTime();
      const e = new Date(endISO).getTime();
      if (e < s) return toast(ct("endAfterStart"));
      calculatedDuration = Math.max(1, Math.round((e - s) / (1000 * 60 * 60)));
    }

    try {
      await apiFetch("/group-challenges", {
        method: "POST",
        body: {
          group_id: groupId,
          title: newChal.title.trim(),
          description: newChal.details.trim() || newChal.title.trim(),
          reward: newChal.prize.trim() || null,
          duration_hours: calculatedDuration,
          audience: "Group Members Only",
          status: newChal.status === "Draft" ? "inactive" : "active",
          tasks: newChal.tasks,
          country: newChal.country,
          image: newChal.image,
          gps_latitude: newChal.gps_latitude ? parseFloat(newChal.gps_latitude) : null,
          gps_longitude: newChal.gps_longitude ? parseFloat(newChal.gps_longitude) : null,
          prize_collection_instructions: newChal.prize_collection_instructions,
          start_date: startISO,
          end_date: endISO,
        },
      });

      toast(ct("challengeCreated"));
      setCreateChallengeOpen(false);
      setNewChal(initialChallengeState);
      loadChallenges(groupId, userId);
    } catch (error) {
      console.error(error);
      return toast(ct("failedToCreate", { error: error.message }));
    }
  };

  const handleJoinChallenge = async (challengeId) => {
    if (!userId) return toast(ct("pleaseLogIn"));

    const challenge = groupChallenges.find((c) => c.id === challengeId);
    if (!challenge) return;

    const expires = new Date();
    expires.setHours(expires.getHours() + (challenge.duration || 24));

    setGroupChallenges((prev) =>
      prev.map((c) =>
        c.id === challengeId
          ? { ...c, joined: true, expiresAt: expires.toISOString(), status: "Joined" }
          : c
      )
    );

    try {
      await apiFetch(`/group-challenges/${challengeId}/join`, { method: "POST" });
      toast(ct("joinedSuccessfully"));
      loadChallenges(groupId, userId);
    } catch (error) {
      console.error("Join challenge failed:", error);
      toast(ct("failedToJoin", { error: error.message }));
      loadChallenges(groupId, userId);
    }
  };

  const handleDeclineChallenge = async (challengeId) => {
    if (!userId) return toast(ct("pleaseLogIn"));

    const prev = groupChallenges;
    setGroupChallenges((list) => list.filter((c) => c.id !== challengeId));
    toast(ct("leftChallenge"));

    try {
      await apiFetch(`/group-challenges/${challengeId}/leave`, { method: "POST" });
      loadChallenges(groupId, userId);
    } catch (error) {
      console.error("Decline/Leave challenge failed:", error);
      toast(ct("genericFailed", { error: error.message }));
      setGroupChallenges(prev);
      loadChallenges(groupId, userId);
    }
  };

  const openLeaderboard = async (challenge) => {
    setActiveLeaderboardChallenge(challenge);
    setLeaderboardOpen(true);
    setGroupLeaderboardLoading(true);
    setGroupLeaderboardError("");

    try {
      const res = await apiFetch(`/group-challenges/${challenge.id}/leaderboard`);
      setGroupLeaderboardRows(res?.data || []);
    } catch(e) {
       setGroupLeaderboardError(ct("failedToLoadLeaderboard"));
    } finally {
       setGroupLeaderboardLoading(false);
    }
  };

  const openDetails = (challenge) => {
    setActiveDetailsChallenge(challenge);
    setDetailsOpen(true);
  };

  const requiredMajority = useMemo(() => {
    const n = Number(members?.length || 0);
    return n ? Math.ceil(n / 2) : 0;
  }, [members]);

  const activeDecisionRef = useRef(null);
  useEffect(() => {
    activeDecisionRef.current = activeDecision;
  }, [activeDecision]);

  useEffect(() => {
    if (!activeDecision?.id) return;
    const refreshedDecision = decisions.find((decision) => decision.id === activeDecision.id);
    if (refreshedDecision) {
      setActiveDecision(refreshedDecision);
    }
  }, [decisions, activeDecision?.id]);

  useEffect(() => {
    if (activeDetailsChallenge?.id) {
      const nextDetailsChallenge = groupChallenges.find(
        (challenge) => challenge.id === activeDetailsChallenge.id
      );
      if (nextDetailsChallenge) setActiveDetailsChallenge(nextDetailsChallenge);
    }

    if (activeLeaderboardChallenge?.id) {
      const nextLeaderboardChallenge = groupChallenges.find(
        (challenge) => challenge.id === activeLeaderboardChallenge.id
      );
      if (nextLeaderboardChallenge) setActiveLeaderboardChallenge(nextLeaderboardChallenge);
    }

    if (activeGroupChallenge?.id) {
      const nextGroupChallenge = groupChallenges.find(
        (challenge) => challenge.id === activeGroupChallenge.id
      );
      if (nextGroupChallenge) setActiveGroupChallenge(nextGroupChallenge);
    }
  }, [
    groupChallenges,
    activeDetailsChallenge?.id,
    activeLeaderboardChallenge?.id,
    activeGroupChallenge?.id,
  ]);

  const requiredMajorityRef = useRef(0);
  useEffect(() => {
    requiredMajorityRef.current = requiredMajority;
  }, [requiredMajority]);

  const resolvingRef = useRef(new Set());

  const encodeDecisionQuestion = (meta) => {
    const title = String(meta?.title || "").trim();
    const starts_at = String(meta?.starts_at || "");
    const location = String(meta?.location || "").trim();
    const notes = String(meta?.notes || "").trim();
    const activity_id =
      meta?.activity_id ||
      meta?.activityId ||
      (meta?.selectedActivityId && meta.selectedActivityId !== "custom" ? meta.selectedActivityId : "");

    return JSON.stringify({
      title,
      starts_at,
      location,
      notes,
      activity_id: activity_id ? String(activity_id) : "",
    });
  };

  const decodeDecisionQuestion = (question) => {
    const rawQuestion = String(question || "").trim();

    if (rawQuestion.startsWith("{")) {
      try {
        const parsed = JSON.parse(rawQuestion);
        return {
          title: String(parsed?.title || "").trim() || ct("decision"),
          starts_at: parsed?.starts_at || "",
          location: String(parsed?.location || "").trim(),
          notes: String(parsed?.notes || "").trim(),
          activity_id: String(parsed?.activity_id || parsed?.activityId || "").trim(),
          raw: rawQuestion,
        };
      } catch {
        // fall through to legacy parser
      }
    }

    const parts = rawQuestion.split("||");
    return {
      title: (parts[0] || "").trim() || rawQuestion || ct("decision"),
      starts_at: parts[1] || "",
      location: (parts[2] || "").trim(),
      notes: (parts[3] || "").trim(),
      activity_id: "",
      raw: rawQuestion,
    };
  };

  const formatDecisionActivityPrice = (value) => {
    const amount = Number(value);
    if (!Number.isFinite(amount)) return null;
    return `$${amount.toFixed(2)}`;
  };

  useEffect(() => {
    let mounted = true;

    const loadDecisionActivities = async () => {
      setDecisionActivitiesLoading(true);
      const res = await supabase
        .schema("tourism_entities")
        .from("activitiesprovider_activities")
        .select("*")
        .order("title", { ascending: true });

      if (!mounted) return;

      if (res.error) {
        console.warn("Failed to load decision activity options", res.error);
        setDecisionActivityOptions([]);
      } else {
        const rows = Array.isArray(res.data) ? res.data : [];
        const activeRows = rows.filter((row) => row?.active !== false);
        const localizedRows = await Promise.all(
          activeRows.map(async (row) => ({
            ...row,
            translated_title: await translateCollaborationRuntimeText(
              row?.title || row?.name || "",
              row,
              ["title", "name"]
            ),
          }))
        );
        if (!mounted) return;
        setDecisionActivityOptions(localizedRows);
      }

      setDecisionActivitiesLoading(false);
    };

    loadDecisionActivities();
    return () => {
      mounted = false;
    };
  }, [appLanguage]);

  const loadMyGroups = async () => {
    if (!userId) return;
    const mR = await supabase
      .schema("tourism_features")
      .from("group_members")
      .select("group_id")
      .eq("user_id", userId);

    if (mR.error) return console.error(mR.error);

    const gids = (mR.data || []).map((x) => x.group_id);
    if (!gids.length) {
      setMyGroups([]);
      return;
    }

    const gR = await supabase
      .schema("tourism_features")
      .from("groups")
      .select("*")
      .in("id", gids)
      .order("created_at", { ascending: false });

    if (gR.error) return console.error(gR.error);
    setMyGroups(gR.data || []);
  };

  useEffect(() => {
    if (!userId) {
      setMyGroups([]);
      return;
    }
    loadMyGroups();
  }, [userId, groupId]);

  useEffect(() => {
    let cancelled = false;

    const validateActiveGroup = async () => {
      if (!userId) {
        if (!cancelled) {
          setGroupAccessReady(false);
          clearGroupScopedState();
          setBootstrapping(false);
        }
        return;
      }

      try {
        const membershipRes = await supabase
          .schema("tourism_features")
          .from("group_members")
          .select("group_id, joined_at")
          .eq("user_id", userId)
          .order("joined_at", { ascending: false });

        if (cancelled) return;
        if (membershipRes.error) {
          console.error("Failed to validate group membership", membershipRes.error);
          setGroupAccessReady(false);
          clearGroupScopedState();
          setBootstrapping(false);
          return;
        }

        const memberGroupIds = Array.from(
          new Set(
            (membershipRes.data || [])
              .map((row) => normalizeGroupId(row?.group_id))
              .filter(Boolean)
          )
        );

        const currentGroupId = normalizeGroupId(groupId);
        const nextGroupId =
          currentGroupId && memberGroupIds.includes(currentGroupId)
            ? currentGroupId
            : memberGroupIds[0] || null;

        if (currentGroupId !== nextGroupId) {
          clearGroupScopedState();
          setActiveGroup(nextGroupId);
          setBootstrapping(false);
          return;
        }

        if (!nextGroupId) {
          setGroupAccessReady(false);
          clearGroupScopedState();
          setBootstrapping(false);
          return;
        }

        setGroupAccessReady(true);
        setBootstrapping(false);
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to verify active group access", error);
          setGroupAccessReady(false);
          clearGroupScopedState();
          setBootstrapping(false);
        }
      }
    };

    setGroupAccessReady(false);
    validateActiveGroup();

    return () => {
      cancelled = true;
    };
  }, [userId, groupId, clearGroupScopedState]);

  const createGroup = async () => {
    const uid = userId || (await getCurrentAuthUser())?.id || null;
    if (!uid) return toast(ct("pleaseLogIn"));

    const { name, destination, trip_start, trip_end } = newGroupForm;
    if (!name || !name.trim()) return toast(ct("groupNameRequired"));

    const gR = await supabase
      .schema("tourism_features")
      .from("groups")
      .insert({
        name: name.trim(),
        destination: destination.trim() || null,
        trip_start: trip_start || null,
        trip_end: trip_end || null,
        created_by: uid,
      })
      .select("id")
      .single();

    if (gR.error) return toast(ct("createGroupFailed", { error: gR.error.message }));

    const gid = gR.data.id;

    const mR = await supabase
      .schema("tourism_features")
      .from("group_members")
      .insert({ group_id: gid, user_id: uid, role: "owner" });

    if (mR.error) return toast(ct("joinGroupFailed", { error: mR.error.message }));

    setActiveGroup(gid);
    setCreateGroupMode(false);
    setNewGroupForm({ name: "", destination: "", trip_start: "", trip_end: "" });
    setGroupsModalOpen(false);
    toast(ct("groupCreatedSelected"));
    loadAll(gid, uid);
  };

  const deleteGroup = async (gid) => {
    if (!window.confirm(ct("confirmDeleteGroup"))) return;

    const { error } = await supabase
      .schema("tourism_features")
      .from("groups")
      .delete()
      .eq("id", gid);

    if (error) {
      console.error("Delete group error:", error);
      return toast(ct("failedDeleteGroup", { error: error.message }));
    }

    toast(ct("groupDeleted"));
    if (groupId === gid) {
      setActiveGroup(null);
    }
    loadMyGroups();
  };

  const loadMembers = async (gid = groupId) => {
    if (!gid) return;

    const mR = await supabase
      .schema("tourism_features")
      .from("group_members")
      .select("user_id, role, joined_at")
      .eq("group_id", gid);

    if (mR.error) {
      setMembers([]);
      return;
    }

    const ids = (mR.data || []).map((m) => m.user_id);

    let pData = [];
    if (ids.length) {
      const pR = await supabase
        .from("profiles")
        .select("id, username, display_name, email, avatar_url")
        .in("id", ids);

      pData = pR.data || [];
    }

    const profileBy = new Map(pData.map((p) => [p.id, p]));

    setMembers(
      (mR.data || []).map((m) => {
        const p = profileBy.get(m.user_id) || {};
        const name = p.display_name || p.username || p.email || m.user_id;
        const initials =
          String(name || "?")
            .split(" ")
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase())
            .join("") || "?";

        return {
          id: m.user_id,
          name,
          username: p.username || "user",
          initials,
          role: m.role,
          email: p.email || null,
          avatar_url: p.avatar_url || null,
        };
      })
    );
  };

  const removeMember = async (targetUserId) => {
    if (!groupId) return;
    
    const isSelf = targetUserId === userId;
    const confirmMessage = isSelf 
      ? ct("confirmLeaveGroup")
      : ct("confirmRemoveMember");

    if (!window.confirm(confirmMessage)) return;

    const { error } = await supabase
      .schema("tourism_features")
      .from("group_members")
      .delete()
      .eq("group_id", groupId)
      .eq("user_id", targetUserId);

    if (error) {
      console.error("Remove member error:", error);
      return toast(ct("failedRemoveMember", { error: error.message }));
    }

    toast(isSelf ? ct("youLeftGroup") : ct("memberRemoved"));
    
    if (isSelf) {
      setActiveGroup(null);
      setMembersOpen(false);
    } else {
      loadMembers(groupId);
    }
  };

  const loadActivities = async (gid = groupId) => {
    try {
      const g = normalizeGroupId(gid);
      if (!g) {
        setSharedActivities([]);
        return;
      }

      const { activities: raw } = await apiFetch(`/shared-activities?group_id=${encodeURIComponent(g)}`);
      const allActivities = Array.isArray(raw) ? raw : [];

      const localizedActivities = await Promise.all(
        allActivities.map(async (row, idx) => {
          const title = row?.title || row?.name || ct("activity");
          const where = row?.location || row?.where || "-";
          const notes = row?.notes || row?.description || "";

          const [translatedTitle, translatedWhere, translatedNotes] = await Promise.all([
            translateSharedActivityText(row?.title || row?.name || "", row, [
              "title",
              "name",
            ]),
            translateSharedActivityText(where, row, [
              "location",
              "where",
              "location_name",
              "meeting_point_text",
              "meeting_point_address",
            ]),
            translateSharedActivityText(notes, row, [
              "notes",
              "description",
              "details",
            ]),
          ]);

          return {
            id: row?.id || row?.activity_id || row?.task_id || row?.place_id || `shared_${idx}`,
            title,
            translated_title: translatedTitle && translatedTitle !== title ? translatedTitle : "",
            when: row?.starts_at ? new Date(row.starts_at).toLocaleString() : row?.when || "-",
            where,
            translated_where: translatedWhere && translatedWhere !== where ? translatedWhere : "",
            who: row?.who || [],
            status: row?.status || "proposed",
            notes,
            translated_notes: translatedNotes && translatedNotes !== notes ? translatedNotes : "",
            _raw: row,
          };
        })
      );

      setSharedActivities(localizedActivities);
    } catch (e) {
      console.warn("[CollaborationTab] load shared activities failed:", e);
      setSharedActivities([]);
    }
  };

  const fetchVoteSnapshot = async (decisionId) => {
    const vR = await supabase
      .schema("tourism_features")
      .from("group_decision_votes")
      .select("option_id, user_id")
      .eq("decision_id", decisionId);

    if (vR.error) return null;

    const counts = (vR.data || []).reduce((acc, r) => {
      acc[r.option_id] = (acc[r.option_id] || 0) + 1;
      return acc;
    }, {});

    const myVote =
      (vR.data || []).find((r) => r.user_id === userId)?.option_id || null;

    return { counts, myVote };
  };

  const resolveDecisionIfMajority = async (decision, countsOverride) => {
    try {
      if (!decision?.id || !groupId || !userId) return;

      const maj = Number(requiredMajorityRef.current || 0);
      if (!maj) return;
      if (resolvingRef.current.has(decision.id)) return;

      const opts = decision.options || [];
      const yesOpt = opts.find(
        (o) => String(o.label || "").toLowerCase() === "yes"
      );
      const noOpt = opts.find(
        (o) => String(o.label || "").toLowerCase() === "no"
      );
      if (!yesOpt || !noOpt) return;

      const yesVotes = Number(countsOverride?.[yesOpt.id] ?? yesOpt.votes ?? 0);
      const noVotes = Number(countsOverride?.[noOpt.id] ?? noOpt.votes ?? 0);

      if (yesVotes < maj && noVotes < maj) return;

      resolvingRef.current.add(decision.id);

      const { data: row, error: readErr } = await supabase
        .schema("tourism_features")
        .from("group_decisions")
        .select("id,status,question,group_id") 
        .eq("id", decision.id)
        .single();

      if (readErr || row?.status !== "open") {
        resolvingRef.current.delete(decision.id);
        return;
      }

      if (yesVotes >= maj) {
        await supabase
          .schema("tourism_features")
          .from("group_decisions")
          .update({
            status: "approved",
            approved_option_id: yesOpt.id,
            approved_by: userId,
            approved_at: new Date().toISOString(),
          })
          .eq("id", decision.id);

        try {
          const meta = decision.meta || decodeDecisionQuestion(row.question);
          const targetGroupId = row.group_id || decision.group_id || groupId;

          const item = {
            id: (globalThis.crypto?.randomUUID?.() ||
              `act_${Date.now()}_${Math.random().toString(16).slice(2)}`),
            title: meta.title || ct("activity"),
            starts_at: meta.starts_at ? new Date(meta.starts_at).toISOString() : null,
            location: meta.location || null,
            notes: meta.notes || null,
            created_by: userId,
            group_id: targetGroupId, 
            source: "group_decision",
            decision_id: decision.id,
          };

          await apiFetch("/shared-activities/append", {
            method: "POST",
            body: {
              group_id: targetGroupId,
              items: [item],
            },
          });

          loadActivities(targetGroupId);
        } catch (e) {
          console.warn("[decision->shared_activities] append failed:", e);
          toast(ct("sharedActivityCreateFailed", { error: e?.message || ct("unknown") }));
        }

        resolvingRef.current.delete(decision.id);
        await Promise.all([loadActivities(), loadDecisions()]);
        return;
      }

      if (noVotes >= maj) {
        await supabase
          .schema("tourism_features")
          .from("group_decisions")
          .update({ status: "declined" })
          .eq("id", decision.id);

        resolvingRef.current.delete(decision.id);
        await loadDecisions();
      }
    } catch (e) {
      console.error(e);
      resolvingRef.current.delete(decision?.id);
    }
  };

  const loadDecisions = async (gid = groupId) => {
    if (!gid) return;

    const dR = await supabase
      .schema("tourism_features")
      .from("group_decisions")
      .select("id, question, status, created_at, group_id") 
      .eq("group_id", gid)
      .order("created_at", { ascending: false })
      .limit(50);

    if (dR.error) {
      setDecisions([]);
      return;
    }

    const decisionIds = (dR.data || []).map((x) => x.id);
    let options = [];
    let votes = [];

    if (decisionIds.length) {
      const oR = await supabase
        .schema("tourism_features")
        .from("group_decision_options")
        .select("id, decision_id, label")
        .in("decision_id", decisionIds)
        .order("created_at", { ascending: true });

      options = oR.data || [];

      const vR = await supabase
        .schema("tourism_features")
        .from("group_decision_votes")
        .select("decision_id, option_id, user_id")
        .in("decision_id", decisionIds);

      votes = vR.data || [];
    }

    const optionVotes = votes.reduce((acc, v) => {
      acc[v.option_id] = (acc[v.option_id] || 0) + 1;
      return acc;
    }, {});

    const optionsByDecision = options.reduce((acc, o) => {
      acc[o.decision_id] = acc[o.decision_id] || [];
      acc[o.decision_id].push(o);
      return acc;
    }, {});

    const next = (dR.data || []).map((d) => {
      const meta = decodeDecisionQuestion(d.question);
      return {
        id: d.id,
        group_id: d.group_id, 
        question: meta.title,
        _rawQuestion: meta.raw,
        meta,
        status: d.status,
        options: (optionsByDecision[d.id] || []).map((o) => ({
          id: o.id,
          label: o.label,
          votes: optionVotes[o.id] || 0,
        })),
      };
    });

    const localizedNext = await Promise.all(
      next.map(async (decision) => ({
        ...decision,
        translated_question: await translateDecisionQuestionText(decision.question, decision.meta),
      }))
    );

    setDecisions(localizedNext);

    localizedNext.forEach((d) => {
      const counts = {};
      (d.options || []).forEach((o) => {
        counts[o.id] = Number(o.votes || 0);
      });
      resolveDecisionIfMajority(d, counts);
    });
  };

  const normalizeExpenseRow = (x = {}) => ({
    id: x.id,
    paid_by: x.paid_by || "",
    item: x.item || "-",
    amount: Number(x.amount || 0),
    occurred_on: x.occurred_on || null,
    dateLabel: x.occurred_on ? new Date(x.occurred_on).toLocaleDateString() : "-",
  });

  const loadBudgetAndExpenses = async (gid = groupId) => {
    if (!gid) return;
    setExpenseLoadError("");

    const bR = await supabase
      .schema("tourism_features")
      .from("group_budgets")
      .select("*")
      .eq("group_id", gid)
      .maybeSingle();

    if (!bR.error) {
      setBudget(Number(bR.data?.amount || 0));
    }

    let eR = await supabase
      .schema("tourism_features")
      .from("group_expenses")
      .select("*")
      .eq("group_id", gid)
      .order("occurred_on", { ascending: false, nullsFirst: false })
      .limit(200);

    if (eR.error) {
      eR = await supabase
        .schema("tourism_features")
        .from("group_expenses")
        .select("*")
        .eq("group_id", gid)
        .order("created_at", { ascending: false })
        .limit(200);
    }

    if (eR.error) {
      console.error(eR.error);
      setExpenseLoadError(eR.error.message || ct("failedLoadGroupExpensesShort"));
      setExpenseState({ expenses: [], totalSpent: 0 });
      return;
    }

    const rows = await Promise.all(
      (eR.data || []).map(async (entry) => localizeExpenseRow(normalizeExpenseRow(entry)))
    );

    setExpenseState({
      expenses: rows,
      totalSpent: rows.reduce((sum, r) => sum + Number(r.amount || 0), 0),
    });
  };

  const saveBudget = async (val) => {
    if (!groupId) return;
    const n = Number(val || 0);

    const { error } = await supabase
      .schema("tourism_features")
      .from("group_budgets")
      .upsert(
        { group_id: groupId, amount: n, updated_at: new Date().toISOString() },
        { onConflict: "group_id" }
      );

    if (error) {
      console.error(error);
      toast(ct("budgetSaveFailed", { error: error.message }));
    } else {
      toast(ct("budgetSaved"));
    }
  };

  const loadAll = async (gid = groupId, uid = userId) => {
    if (!gid || !groupAccessReady) {
      setOverviewLoading(false);
      return;
    }
    setOverviewLoading(true);
    try {
      await Promise.all([
        loadMembers(gid),
        loadActivities(gid),
        loadDecisions(gid),
        loadBudgetAndExpenses(gid),
        loadChallenges(gid, uid),
      ]);
      setOverviewLoaded(true);
    } finally {
      setOverviewLoading(false);
    }
  };

  useEffect(() => {
    if (!groupId || !groupAccessReady) return;
    loadAll(groupId, userId);
  }, [groupId, userId, groupAccessReady]);

  const showCollaborationSkeleton =
    bootstrapping || (Boolean(groupId) && overviewLoading && !overviewLoaded);

  const previousLanguageRef = useRef(appLanguage);
  useEffect(() => {
    if (previousLanguageRef.current === appLanguage) return;
    previousLanguageRef.current = appLanguage;
    setDecisionQuestionTranslations({});
    setSharedActivityTranslations({});
    if (!groupId || !groupAccessReady) return;
    loadDecisions(groupId);
    loadActivities(groupId);
    loadChallenges(groupId, userId);
    loadBudgetAndExpenses(groupId);
  }, [appLanguage, groupId, userId, groupAccessReady]);

  useEffect(() => {
    let cancelled = false;

    const refreshOpenChallengeTasks = async () => {
      if (!groupEarnOpen || !activeGroupChallenge?.id) return;

      try {
        const res = await apiFetch(`/group-challenges/${activeGroupChallenge.id}/tasks-progress`).catch(
          () => null
        );
        const sourceTasks =
          res && Array.isArray(res.data) && res.data.length
            ? res.data
            : Array.isArray(activeGroupChallenge.tasks)
              ? activeGroupChallenge.tasks.map((task) => ({
                  ...task,
                  pass: task?.pass || { status: "pending" },
                }))
              : [];

        const localizedTasks = await Promise.all(
          sourceTasks.map((task) => localizeGroupChallengeTask(task))
        );

        if (!cancelled) {
          setGroupTasks(localizedTasks);
        }
      } catch {
        if (!cancelled) {
          setGroupTasks(
            await Promise.all(
              (Array.isArray(activeGroupChallenge.tasks) ? activeGroupChallenge.tasks : []).map((task) =>
                localizeGroupChallengeTask({
                  ...task,
                  pass: task?.pass || { status: "pending" },
                })
              )
            )
          );
        }
      }
    };

    refreshOpenChallengeTasks();
    return () => {
      cancelled = true;
    };
  }, [appLanguage, groupEarnOpen, activeGroupChallenge?.id]);
  
  useEffect(() => {
    if (!groupId || !groupAccessReady) return;
    const interval = setInterval(() => {
      loadChallenges(groupId, userId);
      loadActivities(groupId);
    }, 60000);
    return () => clearInterval(interval);
  }, [groupId, userId, groupAccessReady]);

  useEffect(() => {
    if (!groupId || !groupAccessReady) return;

    const unsubExpenses = subscribeGroupExpensesRealtime({
      groupId,
      onEvent: () => {
        loadBudgetAndExpenses(groupId);
      },
    });

    const ch = supabase
      .channel(`collab-overview:${groupId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "tourism_features",
          table: "group_members",
          filter: `group_id=eq.${groupId}`,
        },
        () => loadMembers()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "tourism_features",
          table: "shared_activities",
          filter: `group_id=eq.${groupId}`, 
        },
        () => loadActivities()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "tourism_features",
          table: "group_decisions",
          filter: `group_id=eq.${groupId}`,
        },
        () => {
          loadDecisions();
          loadActivities();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "tourism_features", table: "group_decision_options" },
        () => loadDecisions()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "tourism_features", table: "group_decision_votes" },
        () => loadDecisions()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "tourism_features",
          table: "group_challenges",
          filter: `group_id=eq.${groupId}`,
        },
        () => loadChallenges(groupId, userId)
      );

    if (userId) {
      ch.on(
        "postgres_changes",
        {
          event: "*",
          schema: "tourism_features",
          table: "group_challenge_memberships",
          filter: `user_id=eq.${userId}`,
        },
        () => loadChallenges(groupId, userId)
      );
    }

    ch.subscribe();

    return () => {
      unsubExpenses?.();
      supabase.removeChannel(ch);
    };
  }, [groupId, userId, groupAccessReady]);

  useEffect(() => {
    const t = setTimeout(async () => {
      const q = (memberQuery || "").trim();
      if (!addMemberOpen || !q) {
        setMemberResults([]);
        return;
      }

      setMemberSearching(true);
      try {
        const existing = new Set((members || []).map((m) => m.id));

        if (q.includes("@")) {
          const { data, error } = await supabase
            .from("profiles")
            .select("id, username, display_name, email, avatar_url")
            .ilike("email", `%${q}%`)
            .limit(20);

          if (error) throw error;

          setMemberResults((data || []).filter((x) => !existing.has(x.id)));
        } else {
          const [uRes, dRes] = await Promise.all([
            supabase
              .from("profiles")
              .select("id, username, display_name, email, avatar_url")
              .ilike("username", `%${q}%`)
              .limit(20),
            supabase
              .from("profiles")
              .select("id, username, display_name, email, avatar_url")
              .ilike("display_name", `%${q}%`)
              .limit(20),
          ]);

          const map = new Map();
          (uRes.data || []).forEach((r) => map.set(r.id, r));
          (dRes.data || []).forEach((r) => map.set(r.id, r));

          setMemberResults(
            Array.from(map.values())
              .filter((x) => !existing.has(x.id))
              .slice(0, 20)
          );
        }
      } catch (e) {
        console.error(e);
      } finally {
        setMemberSearching(false);
      }
    }, 250);

    return () => clearTimeout(t);
  }, [memberQuery, addMemberOpen, members]);

  const addMember = async (targetUserId) => {
    if (!groupId) return toast(ct("noGroupSelected"));

    const { error } = await supabase
      .schema("tourism_features")
      .from("group_members")
      .insert({ group_id: groupId, user_id: targetUserId, role: "member" });

    if (error) return toast(ct("addMemberFailed", { error: error.message }));

    toast(ct("memberAdded"));
    setAddMemberOpen(false);
    setMemberQuery("");
    setMemberResults([]);
    loadMembers();
  };

  const createDecision = async () => {
    if (!groupId || !userId) return toast(ct("pleaseLogIn"));

    const title = (decisionForm.title || "").trim();
    if (!title) return toast(ct("activityTitleRequired"));

    const encoded = encodeDecisionQuestion(decisionForm);

    const dR = await supabase
      .schema("tourism_features")
      .from("group_decisions")
      .insert({
        group_id: groupId,
        question: encoded,
        status: "open",
        created_by: userId,
      })
      .select("*")
      .single();

    if (dR.error) return toast(ct("createDecisionFailed", { error: dR.error.message }));

    await supabase
      .schema("tourism_features")
      .from("group_decision_options")
      .insert([
        { decision_id: dR.data.id, label: "Yes" },
        { decision_id: dR.data.id, label: "No" },
      ]);

    toast(ct("decisionCreated"));
    setAddDecisionOpen(false);
    setDecisionForm({
      selectedActivityId: "custom",
      title: "",
      starts_at: "",
      location: "",
      notes: "",
    });
    loadDecisions();
  };

  const handleDecisionActivityChange = (value) => {
    if (value === "custom") {
      setDecisionForm((f) => ({
        ...f,
        selectedActivityId: "custom",
        title: "",
        location: "",
      }));
      return;
    }

    const selected = decisionActivityOptions.find(
      (activity) => String(activity?.id || "") === String(value || "")
    );

    setDecisionForm((f) => ({
      ...f,
      selectedActivityId: value,
      title: selected?.title || "",
      location:
        selected?.location_name ||
        selected?.meeting_point_text ||
        selected?.meeting_point_address ||
        "",
    }));
  };

  const openVote = async (decisionId) => {
    if (!userId) return toast(ct("pleaseLogIn"));

    const d = decisions.find((x) => x.id === decisionId);
    if (!d) return;

    setActiveDecision(d);
    setDecisionState({ me: userId, counts: {}, myVoteOptionId: null });
    setVoteModalOpen(true);

    const snap = await fetchVoteSnapshot(decisionId);
    if (snap) {
      setDecisionState({
        me: userId,
        counts: snap.counts,
        myVoteOptionId: snap.myVote,
      });
      resolveDecisionIfMajority(d, snap.counts);
    }

    if (decisionUnsubRef.current) decisionUnsubRef.current();

    decisionUnsubRef.current = subscribeDecisionRealtime({
      decisionId,
      onEvent: async ({ type, payload }) => {
        if (type !== "VOTE_CHANGE") return;

        setDecisionState((prev) => applyVotePayload(payload, prev));

        const s = await fetchVoteSnapshot(decisionId);
        if (s) {
          setDecisionState((st) => ({
            ...st,
            counts: s.counts,
            myVoteOptionId: s.myVote,
          }));
          resolveDecisionIfMajority(activeDecisionRef.current, s.counts);
        }
      },
    });
  };

  const closeVote = () => {
    setVoteModalOpen(false);
    setActiveDecision(null);
    if (decisionUnsubRef.current) decisionUnsubRef.current();
    decisionUnsubRef.current = null;
  };

  const castVote = async (optionId) => {
    if (!activeDecision?.id || !userId) return;

    setDecisionState((prev) => {
      const next = { ...prev, counts: { ...(prev.counts || {}) } };
      const oldOpt = prev.myVoteOptionId;

      if (oldOpt && oldOpt !== optionId) {
        next.counts[oldOpt] = Math.max(0, (next.counts[oldOpt] || 0) - 1);
      }

      next.counts[optionId] = (next.counts[optionId] || 0) + 1;
      next.myVoteOptionId = optionId;
      return next;
    });

    try {
      await voteDecision({ decisionId: activeDecision.id, optionId, userId });
    } catch (e) {
      console.error(e);
    }
  };

  const mapDateLabelToISO = (label) => {
    const d = new Date();
    if (label === "Yesterday") d.setDate(d.getDate() - 1);
    if (label === "2 days ago") d.setDate(d.getDate() - 2);
    return d.toISOString().slice(0, 10);
  };

  const addExpense = async () => {
    if (!groupId) return toast(ct("noGroupSelected"));
    if (!expenseForm.item.trim()) return;
    if (!expenseForm.who) return toast(ct("selectValidMember"));

    const amt = Number(expenseForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) return;

    try {
      await addGroupExpense({
        groupId,
        item: expenseForm.item.trim(),
        amount: amt,
        occurred_on: mapDateLabelToISO(expenseForm.date),
        paid_by: expenseForm.who,
      });

      setExpenseForm((f) => ({ ...f, item: "", amount: "" }));
      toast(ct("expenseAdded"));
    } catch (e) {
      console.error(e);
      toast(ct("failedAddExpense", { error: e.message }));
    }
  };

  const showAllCollaboration = voiceView === "all" || voiceView === "collaboration-all";
  const showSharedActivities = showAllCollaboration || voiceView === "collaboration-activities";
  const showDecisions = showAllCollaboration || voiceView === "collaboration-decisions";

  return (
    <>
      {showCollaborationSkeleton ? (
        <TourismCollaborationSkeleton S={safeS} />
      ) : (
        <>
      {/* Header */}
      {showAllCollaboration && <div style={safeS.card}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div>
            <h2 style={safeS.h2}>{ct("collaborationSharing")}</h2>
            <div style={safeS.muted}>
              {ct("collaborationSubtitle")}
              {!groupId ? ` (${ct("noGroupSelected")})` : ""}
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              style={btnPrimary}
              onClick={() => {
                setGroupsModalOpen(true);
                setCreateGroupMode(false);
                loadMyGroups();
              }}
            >
              {ct("myGroups")}
            </button>
            <button type="button" style={btnBase} onClick={() => setMembersOpen(true)}>
              {ct("members")}
            </button>
            <button
              type="button"
              style={btnBase}
              onClick={() => setAddDecisionOpen(true)}
            >
              {ct("addDecision")}
            </button>
            <button
              type="button"
              style={btnPrimary}
              onClick={() => setCreateChallengeOpen(true)}
            >
              {ct("createGroupChallenge")}
            </button>
          </div>
        </div>
      </div>}

      {/* Group Challenges List */}
      {showAllCollaboration && <div style={safeS.card}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div>
            <h2 style={safeS.h2}>{ct("groupChallenges")}</h2>
            <div style={safeS.muted}>{ct("membersOnlyChallenges")}</div>
          </div>
          <span style={safeS.pill}>{ct("activeCount", { count: filteredGroupChallenges.length })}</span>
        </div>

        <div style={{ marginTop: 12, display: "flex", gap: 10 }}>
          <input
            value={groupChallengeQuery}
            onChange={(e) => setGroupChallengeQuery(e.target.value)}
            placeholder={ct("filterGroupChallenges")}
            style={{ flex: 1, padding: 10, borderRadius: 12, border: "1px solid #e5e7eb" }}
          />
        </div>

        <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
          {filteredGroupChallenges.map((c) => (
            <div
              key={c.id}
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: 14,
                padding: 12,
                background: "#ffffff",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 10,
                  alignItems: "flex-start",
                }}
              >
                <div>
                  <div style={{ fontWeight: 1000 }}>{c.title}</div>
                  <div style={safeS.mini}>
                    {ct("createdByMeta", { name: c.createdBy, hours: c.duration })}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  {timers[c.id] && (
                    <span
                      style={{
                        ...safeS.pill,
                        background: "#fef3c7",
                        color: "#b45309",
                      }}
                    >
                      {timers[c.id]}
                    </span>
                  )}
                  <span style={safeS.pill}>{c.joined ? cv(c.status) : ct("open")}</span>
                </div>
              </div>

              <div style={{ marginTop: 10, fontSize: 13 }}>{c.description}</div>

              <div
                style={{
                  marginTop: 10,
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <span style={safeS.pill}>{ct("rewardLabel")}: {c.reward}</span>

                <button type="button" style={btnBase} onClick={() => openLeaderboard(c)}>
                  {ct("leaderboard")}
                </button>

                <button type="button" style={btnBase} onClick={() => openDetails(c)}>
                  {ct("details")}
                </button>

                {!c.joined ? (
                  <>
                    <button
                      type="button"
                      style={btnPrimary}
                      onClick={() => handleJoinChallenge(c.id)}
                    >
                      {ct("joinChallenge")}
                    </button>
                    <button
                      type="button"
                      style={{
                        ...btnBase,
                        color: "#ef4444",
                        borderColor: "#fee2e2",
                        background: "#fef2f2",
                      }}
                      onClick={() => handleDeclineChallenge(c.id)}
                    >
                      {ct("decline")}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      style={{ ...btnPrimary, background: "#22c55e", border: "none", color: "#fff" }}
                      onClick={() => openGroupEarn(c)}
                    >
                      {ct("earnPoints")}
                    </button>
                    <button
                      type="button"
                      style={btnBase}
                      onClick={() => handleDeclineChallenge(c.id)}
                    >
                      {ct("leave")}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
          {filteredGroupChallenges.length === 0 && (
            <div style={safeS.muted}>{ct("noChallengesFound")}</div>
          )}
        </div>
      </div>}

      {/* Shared Activities + Decisions */}
      {(showSharedActivities || showDecisions) && <div style={showAllCollaboration ? safeS.grid2 : { display: "block" }}>
        {showSharedActivities && <div style={safeS.card}>
          <h2 style={safeS.h2}>{ct("sharedActivities")}</h2>
          <div style={safeS.muted}>{ct("approvedDecisionsAppear")}</div>

          <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
            {sharedActivities.map((a) => (
              <div
                key={a.id}
                style={{
                  border: "1px solid #e5e7eb",
                  borderRadius: 14,
                  padding: 12,
                  background: "#ffffff",
                  color: "#0f172a",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    alignItems: "flex-start",
                  }}
                  >
                  <div style={{ fontWeight: 900 }}>
                    {a.translated_title || localizeCollaborationCardValue(a.title, a._raw, ["title", "name"])}
                  </div>
                    <span style={{ ...safeS.pill, color: "#334155", background: "#f8fafc" }}>
                      {cv(a.status)}
                    </span>
                </div>

                <div style={{ marginTop: 8, display: "grid", gap: 6, fontSize: 13 }}>
                  <div>
                    <span style={safeS.pill}>{ct("when")}</span>{" "}
                    <span style={{ fontWeight: 800 }}>{a.when}</span>
                  </div>
                  <div>
                    <span style={safeS.pill}>{ct("where")}</span>{" "}
                    <span style={{ fontWeight: 800 }}>
                      {a.translated_where || localizeCollaborationCardValue(a.where, a._raw, [
                        "location",
                        "where",
                        "location_name",
                        "meeting_point_text",
                        "meeting_point_address",
                      ])}
                    </span>
                  </div>
                  <div>
                    <span style={safeS.pill}>{ct("who")}</span>{" "}
                    <span style={{ fontWeight: 800 }}>{(a.who || []).join(", ")}</span>
                  </div>

                  <div style={safeS.mini}>
                    {a.translated_notes || localizeCollaborationCardValue(a.notes, a._raw, [
                      "notes",
                      "description",
                      "details",
                    ])}
                  </div>

                </div>
              </div>
            ))}

            {!sharedActivities.length && (
              <div style={safeS.muted}>{ct("noApprovedActivitiesYet")}</div>
            )}
          </div>
        </div>}

        {showDecisions && <div style={safeS.card}>
          <h2 style={safeS.h2}>{ct("decisions")}</h2>
          <div style={safeS.muted}>{ct("membersVoteYesNo")}</div>

          <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
            {decisions.map((d) => {
              const isApproved = d.status === "approved";
              const isDeclined = d.status === "declined";
              const options = Array.isArray(d.options) ? d.options : [];
              return (
                <div
                  key={d.id}
                  style={{
                    border: "1px solid #e5e7eb",
                    borderRadius: 14,
                    padding: 12,
                    background: "#ffffff",
                    color: "#0f172a",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 10,
                      alignItems: "flex-start",
                    }}
                  >
                    <div style={{ fontWeight: 900 }}>
                      {getDecisionQuestionLabel(d)}
                    </div>
                    <span style={{ ...safeS.pill, color: "#334155", background: "#f8fafc" }}>
                      {isApproved ? ct("approved") : isDeclined ? ct("declined") : ct("open")}
                    </span>
                  </div>

                  <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
                    {options.map((o) => (
                      <div
                        key={o.id}
                        style={{
                          border: "1px solid #e5e7eb",
                          borderRadius: 12,
                          padding: 10,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                          background: "#f8fafc",
                          color: "#0f172a",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 900 }}>{cv(o.label)}</div>
                          <div style={{ ...safeS.mini, color: "#64748b" }}>
                            {ct("votesCount", { count: o.votes })}
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            style={{ ...btnBase, color: "#0f172a", background: "#ffffff" }}
                            onClick={() => openVote(d.id)}
                            disabled={isApproved || isDeclined}
                          >
                            {isApproved ? ct("approved") : isDeclined ? ct("declined") : ct("vote")}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {!decisions.length && <div style={safeS.muted}>{ct("noDecisionsYet")}</div>}
          </div>
        </div>}
      </div>}

      {/* Group Spending */}
      {showAllCollaboration && <div style={safeS.card}>
        <h2 style={safeS.h2}>{ct("groupSpending")}</h2>
        <div style={safeS.muted}>{ct("budgetSharedExpenses")}</div>
        {!groupId && (
          <div style={{ ...safeS.mini, marginTop: 6, color: "#b45309" }}>
            {ct("noActiveGroupSelected")}
          </div>
        )}
        {!!expenseLoadError && (
          <div style={{ ...safeS.mini, marginTop: 6, color: "#b91c1c" }}>
            {ct("expenseLoadError", { error: expenseLoadError })}
          </div>
        )}

        <div
          style={{
            marginTop: 12,
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <span style={safeS.pill}>{ct("budget")}: ${budget}</span>
          <span style={safeS.pill}>{ct("spent")}: ${Number(totalSpent || 0)}</span>
          <span style={safeS.pill}>{ct("remaining")}: ${Number(remaining || 0)}</span>
        </div>

        <div style={{ marginTop: 12, display: "grid", gap: 12, gridTemplateColumns: "1fr 1fr" }}>
          <div style={{ border: "1px solid #e5e7eb", borderRadius: 14, padding: 12 }}>
            <div style={{ fontWeight: 900 }}>{ct("setBudget")}</div>
            <input
              type="number"
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value || 0))}
              onBlur={(e) => saveBudget(e.target.value)}
              style={{
                width: "100%",
                marginTop: 10,
                padding: "10px 12px",
                borderRadius: 12,
                border: "1px solid #e5e7eb",
                fontWeight: 800,
                boxSizing: "border-box",
              }}
            />
          </div>

          <div style={{ border: "1px solid #e5e7eb", borderRadius: 14, padding: 12 }}>
            <div style={{ fontWeight: 900 }}>{ct("addExpense")}</div>
            <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
              <select
                value={expenseForm.who}
                onChange={(e) => setExpenseForm((f) => ({ ...f, who: e.target.value }))}
                style={safeS.select}
              >
                {!userId && <option value="">{ct("loading")}</option>}
                {userId && <option value={userId}>{ct("paidByYou")}</option>}
                {members
                  .filter((m) => m.id !== userId)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {ct("paidByName", { name: m.name })}
                    </option>
                  ))}
              </select>

              <input
                value={expenseForm.item}
                onChange={(e) => setExpenseForm((f) => ({ ...f, item: e.target.value }))}
                placeholder={ct("item")}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  fontWeight: 700,
                  boxSizing: "border-box"
                }}
              />

              <input
                value={expenseForm.amount}
                onChange={(e) => setExpenseForm((f) => ({ ...f, amount: e.target.value }))}
                placeholder={ct("amount")}
                inputMode="decimal"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  fontWeight: 700,
                  boxSizing: "border-box"
                }}
              />

              <button type="button" style={btnPrimary} onClick={addExpense}>
                {ct("addExpense")}
              </button>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <table style={safeS.table}>
            <thead>
              <tr>
                <th style={safeS.th}>{ct("whoColumn")}</th>
                <th style={safeS.th}>{ct("itemColumn")}</th>
                <th style={safeS.th}>{ct("amountColumn")}</th>
                <th style={safeS.th}>{ct("date")}</th>
              </tr>
            </thead>
            <tbody>
              {(expenseState.expenses || []).map((e) => (
                <tr key={e.id}>
                  <td style={safeS.td}>
                    {e.paid_by === userId
                      ? ct("you")
                      : members.find((m) => m.id === e.paid_by)?.name || ct("unknown")}
                  </td>
                  <td style={safeS.td}>{e.item}</td>
                  <td style={safeS.td}>${Number(e.amount || 0)}</td>
                  <td style={safeS.td}>{e.dateLabel || "-"}</td>
                </tr>
              ))}
              {!expenseState.expenses?.length && (
                <tr>
                  <td style={safeS.td} colSpan={4}>
                    {ct("noExpensesYet")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>}

      {/* Leaderboard Modal */}
      {leaderboardOpen && activeLeaderboardChallenge && (
        <div style={safeS.modalBackdrop} onMouseDown={() => setLeaderboardOpen(false)}>
          <ModalCard
            title={ct("challengeLeaderboard")}
            subtitle={ct("rankingFor", { title: activeLeaderboardChallenge.title })}
            onClose={() => setLeaderboardOpen(false)}
            S={safeS}
            btnBase={btnBase}
            closeLabel={ct("close")}
          >
            {groupLeaderboardLoading ? (
              <TourismTableSkeleton S={safeS} rows={5} columns={3} inline />
            ) : groupLeaderboardError ? (
              <div style={{ marginTop: 10, color: "red" }}>{groupLeaderboardError}</div>
            ) : (
              <table style={{ ...safeS.table, marginTop: 10 }}>
                <thead>
                  <tr>
                    <th style={safeS.th}>{ct("rank")}</th>
                    <th style={safeS.th}>{ct("player")}</th>
                    <th style={safeS.th}>{ct("points")}</th>
                  </tr>
                </thead>
                <tbody>
                  {groupLeaderboardRows.map((r) => (
                    <tr key={r.user_id} style={{ background: r.is_me ? "#eff6ff" : "transparent" }}>
                      <td style={safeS.td}>
                        #{r.rank}
                      </td>
                      <td style={safeS.td}>
                        {r.winner_position === 1 ? '👑 ' : ''}
                        {r.profile?.display_name || r.profile?.username || `${ct("unknown")} ${ct("player")}`} {r.is_me ? `(${ct("you")})` : ""}
                      </td>
                      <td style={safeS.td}>{r.total_points}</td>
                    </tr>
                  ))}
                  {groupLeaderboardRows.length === 0 && (
                    <tr>
                      <td colSpan={3} style={safeS.td}>{ct("noPointsEarnedYet")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </ModalCard>
        </div>
      )}

      {/* Details Modal */}
      {detailsOpen && activeDetailsChallenge && (
        <div style={safeS.modalBackdrop} onMouseDown={() => setDetailsOpen(false)}>
          <ModalCard
            title={activeDetailsChallenge.title}
            subtitle={ct("details")}
            onClose={() => setDetailsOpen(false)}
            S={safeS}
            btnBase={btnBase}
            closeLabel={ct("close")}
          >
            <div style={{ display: "grid", gap: 12 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#6b7280" }}>
                  {ct("details").toUpperCase()}
                </div>
                <div>{activeDetailsChallenge.description}</div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#6b7280" }}>
                    {ct("prize").toUpperCase()}
                  </div>
                  <div>{activeDetailsChallenge.reward}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#6b7280" }}>
                    {ct("durationLabel")}
                  </div>
                  <div>{activeDetailsChallenge.duration} {ct("hours")}</div>
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#6b7280" }}>
                    {ct("createdByLabel")}
                </div>
                <div>{activeDetailsChallenge.createdBy}</div>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#6b7280" }}>
                    {ct("statusLabel")}
                </div>
                <span style={safeS.pill}>{cv(activeDetailsChallenge.status)}</span>
              </div>
            </div>
          </ModalCard>
        </div>
      )}

      {/* Group Challenge Earn Points Modal */}
      {groupEarnOpen && activeGroupChallenge && (
        <div style={safeS.modalBackdrop} onMouseDown={closeGroupEarn}>
          <div style={safeS.modal} onMouseDown={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 15 }}>
              <h3 style={{ margin: 0 }}>{ct("earnPointsTitle", { title: activeGroupChallenge.title })}</h3>
              <button style={btnBase} onClick={closeGroupEarn}>{ct("close")}</button>
            </div>

            <div style={{ ...safeS.card, maxHeight: "70vh", overflowY: "auto", paddingRight: 10 }}>
              {groupPassLoading && groupTasks.length === 0 ? (
                <TourismTaskListSkeleton S={safeS} rows={4} inline />
              ) : groupTasks.length === 0 ? (
                <p style={safeS.muted}>{ct("noChallengeTasksYet")}</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
                  {groupTasks.every((t) => t.pass?.status === "completed") && (
                    <div style={{ background: "#dcfce7", border: "1px solid #22c55e", padding: 20, borderRadius: 12, textAlign: "center" }}>
                      <div style={{ fontSize: 40, marginBottom: 10 }}>🏆</div>
                      <h3 style={{ color: "#166534", margin: "0 0 5px 0" }}>{ct("challengeCompleted")}</h3>
                      <p style={{ color: "#15803d", margin: 0 }}>
                        {ct("unlockedGrandPrize", { reward: activeGroupChallenge.reward })}
                      </p>
                    </div>
                  )}

                  {groupTasks.map((task, index) => {
                    const currentTaskId = task.id || task.title;
                    const status = task.pass?.status || "pending";

                    return (
                      <div key={currentTaskId || index} style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: 15 }}>
                        <h4 style={{ margin: "0 0 5px 0" }}>{index + 1}. {task.title}</h4>
                        <p style={{ ...safeS.muted, fontSize: 13, margin: "0 0 15px 0" }}>{task.description}</p>

                        {status === "completed" ? (
                          <div style={{ background: "#f0fdf4", color: "#166534", padding: 10, borderRadius: 6, fontSize: 14 }}>
                            {ct("completedLocationVerified")}
                          </div>
                        ) : (
                          <div>
                            <button style={{ ...btnPrimary, width: "100%", padding: 10 }} onClick={() => handleGroupFirstPass(currentTaskId)}>
                              {ct("verifyLocationGps")}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Challenge Modal */}
      {createChallengeOpen && (
        <div style={safeS.modalBackdrop} onMouseDown={() => setCreateChallengeOpen(false)}>
          <ModalCard
            title={ct("createGroupChallengeTitle")}
            subtitle={ct("createGroupChallengeSubtitle")}
            onClose={() => setCreateChallengeOpen(false)}
            S={safeS}
            btnBase={btnBase}
            closeLabel={ct("close")}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 10, background: "#f8fafc", borderRadius: 12 }}>
              <InputGroup label={ct("titleRequired")}>
                <input
                  style={safeS.input}
                  placeholder={ct("challengeTitleExample")}
                  value={newChal.title}
                  onChange={(e) => setNewChal({ ...newChal, title: e.target.value })}
                />
              </InputGroup>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <InputGroup label={ct("status")}>
                  <select
                    style={safeS.select}
                    value={newChal.status}
                    onChange={(e) => setNewChal({ ...newChal, status: e.target.value })}
                  >
                      {["Draft", "Live", "Closed"].map((s) => (
                        <option key={s} value={s}>{cv(s)}</option>
                      ))}
                  </select>
                </InputGroup>

                <InputGroup label={ct("country")}>
                  <input
                    style={safeS.input}
                    placeholder={ct("countryPlaceholder")}
                    value={newChal.country}
                    onChange={(e) => setNewChal({ ...newChal, country: e.target.value })}
                  />
                </InputGroup>
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <InputGroup label={ct("challengeLatitudeOptional")}>
                  <input
                    type="number"
                    step="any"
                    style={safeS.input}
                    placeholder={ct("latitudeExample")}
                    value={newChal.gps_latitude}
                    onChange={(e) => setNewChal({ ...newChal, gps_latitude: e.target.value })}
                  />
                </InputGroup>

                <InputGroup label={ct("challengeLongitudeOptional")}>
                  <input
                    type="number"
                    step="any"
                    style={safeS.input}
                    placeholder={ct("longitudeExample")}
                    value={newChal.gps_longitude}
                    onChange={(e) => setNewChal({ ...newChal, gps_longitude: e.target.value })}
                  />
                </InputGroup>
              </div>

              <InputGroup label={ct("prize")}>
                <input
                  style={safeS.input}
                  placeholder={ct("prizeExample")}
                  value={newChal.prize}
                  onChange={(e) => setNewChal({ ...newChal, prize: e.target.value })}
                />
              </InputGroup>

              <InputGroup label={ct("howToCollectPrize")}>
                <textarea
                  style={{ ...safeS.input, height: 70 }}
                  placeholder={ct("prizeInstructionsPlaceholder")}
                  value={newChal.prize_collection_instructions}
                  onChange={(e) => setNewChal({ ...newChal, prize_collection_instructions: e.target.value })}
                />
              </InputGroup>

              <InputGroup label={ct("details")}>
                <textarea
                  style={{ ...safeS.input, height: 70 }}
                  placeholder={ct("challengeDetailsPlaceholder")}
                  value={newChal.details}
                  onChange={(e) => setNewChal({ ...newChal, details: e.target.value })}
                />
              </InputGroup>

              <InputGroup label={ct("imageUrl")}>
                <input
                  style={safeS.input}
                  placeholder={ct("imageUrlPlaceholder")}
                  value={newChal.image}
                  onChange={(e) => setNewChal({ ...newChal, image: e.target.value })}
                />
              </InputGroup>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <InputGroup label={ct("startDateTime")}>
                  <input
                    style={safeS.input}
                    type="datetime-local"
                    value={newChal.start_date}
                    onChange={(e) => setNewChal({ ...newChal, start_date: e.target.value })}
                  />
                </InputGroup>

                <InputGroup label={ct("endDateTime")}>
                  <input
                    style={safeS.input}
                    type="datetime-local"
                    value={newChal.end_date}
                    onChange={(e) => setNewChal({ ...newChal, end_date: e.target.value })}
                  />
                </InputGroup>
              </div>

              {/* Tasks Builder */}
              <div style={{ gridColumn: "1 / -1", marginTop: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <div style={{ ...safeS.h3, margin: 0 }}>{ct("tasks")}</div>
                  <button style={btnBase} onClick={addTask} type="button">
                    {ct("addTask")}
                  </button>
                </div>

                {newChal.tasks.length === 0 ? (
                  <div style={{ ...safeS.muted, padding: 8, background: "#fff", borderRadius: 10, border: "1px dashed #cbd5e1" }}>
                    {ct("noTasksYetBuilder")}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {newChal.tasks.map((t, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: 10,
                          borderRadius: 12,
                          background: "#fff",
                          border: "1px solid #e2e8f0",
                        }}
                      >
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                          <InputGroup label={ct("taskIdUnique")}>
                            <input
                              style={safeS.input}
                              value={t.id || ""}
                              onChange={(e) => updateTask(idx, { id: e.target.value })}
                              placeholder={ct("taskIdExample")}
                            />
                          </InputGroup>

                          <InputGroup label={ct("stopTaskTitle")}>
                            <input
                              style={safeS.input}
                              value={t.title || ""}
                              onChange={(e) => updateTask(idx, { title: e.target.value })}
                              placeholder={ct("taskTitleExample")}
                            />
                          </InputGroup>

                          <InputGroup label={ct("pointsAssigned")}>
                            <input
                              type="number"
                              min="0"
                              style={safeS.input}
                              value={t.points_assigned ?? 0}
                              onChange={(e) => updateTask(idx, { points_assigned: e.target.value })}
                              placeholder={ct("pointsExample")}
                            />
                          </InputGroup>

                          <InputGroup label={ct("targetLatitude")}>
                            <input
                              type="number"
                              step="any"
                              style={safeS.input}
                              value={t.target_lat || ""}
                              onChange={(e) => updateTask(idx, { target_lat: e.target.value })}
                              placeholder={ct("latitudeExample")}
                            />
                          </InputGroup>

                          <InputGroup label={ct("targetLongitude")}>
                            <input
                              type="number"
                              step="any"
                              style={safeS.input}
                              value={t.target_lng || ""}
                              onChange={(e) => updateTask(idx, { target_lng: e.target.value })}
                              placeholder={ct("longitudeExample")}
                            />
                          </InputGroup>
                        </div>

                        <InputGroup label={ct("taskDescriptionInstructions")}>
                          <textarea
                            style={{ ...safeS.input, height: 80 }}
                            value={t.description || ""}
                            onChange={(e) => updateTask(idx, { description: e.target.value })}
                            placeholder={ct("taskDescriptionExample")}
                          />
                        </InputGroup>

                        <div style={{ textAlign: "right" }}>
                          <button style={btnBase} onClick={() => removeTask(idx)} type="button">
                            {ct("remove")}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 10 }}>
                <button
                  type="button"
                  style={btnBase}
                  onClick={() => setCreateChallengeOpen(false)}
                >
                  {ct("cancel")}
                </button>
                <button type="button" style={btnPrimary} onClick={createGroupChallenge}>
                  {ct("createChallenge")}
                </button>
              </div>
            </div>
          </ModalCard>
        </div>
      )}

      {/* Groups Modal */}
      {groupsModalOpen && (
        <div style={safeS.modalBackdrop} onMouseDown={() => setGroupsModalOpen(false)}>
          <ModalCard
            title={createGroupMode ? ct("createNewGroup") : ct("myGroups")}
            subtitle={createGroupMode ? ct("planNewAdventure") : ct("selectGroupToManage")}
            onClose={() => setGroupsModalOpen(false)}
            S={safeS}
            btnBase={btnBase}
            closeLabel={ct("close")}
          >
            {!createGroupMode ? (
              <div style={{ display: "grid", gap: 10 }}>
                {myGroups.map((g) => (
                  <div
                    key={g.id}
                    onClick={() => {
                      setActiveGroup(g.id);
                      setGroupsModalOpen(false);
                    }}
                    style={{
                      padding: 12,
                      border: g.id === groupId ? "2px solid #3b82f6" : "1px solid #e5e7eb",
                      borderRadius: 12,
                      cursor: "pointer",
                      background: g.id === groupId ? "#eff6ff" : "#fff",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800 }}>{g.name}</div>
                      <div style={safeS.mini}>{g.destination || ct("noDestination")}</div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      {g.id === groupId && (
                        <span style={{ fontSize: 12, color: "#3b82f6", fontWeight: 900 }}>
                          {ct("active")}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteGroup(g.id);
                        }}
                        style={{
                          ...btnBase,
                          padding: "6px 10px",
                          color: "#ef4444",
                          borderColor: "#fee2e2",
                          background: "#fef2f2",
                        }}
                      >
                        {ct("delete")}
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  style={{ ...btnPrimary, marginTop: 10, width: "100%" }}
                  onClick={() => setCreateGroupMode(true)}
                >
                  {ct("createNewGroupButton")}
                </button>
              </div>
            ) : (
              <div style={{ display: "grid", gap: 12 }}>
                <input
                  value={newGroupForm.name}
                  onChange={(e) => setNewGroupForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder={ct("groupName")}
                  style={{ width: "100%", padding: 10, borderRadius: 12, border: "1px solid #ddd", boxSizing: "border-box" }}
                />
                <button style={{ ...btnPrimary, flex: 1 }} onClick={createGroup}>
                  {ct("createGroup")}
                </button>
              </div>
            )}
          </ModalCard>
        </div>
      )}

      {/* Members Modal */}
      {membersOpen && (
        <div style={safeS.modalBackdrop} onMouseDown={() => setMembersOpen(false)}>
          <ModalCard
            title={ct("groupMembers")}
            onClose={() => setMembersOpen(false)}
            S={safeS}
            btnBase={btnBase}
            closeLabel={ct("close")}
          >
            <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
              {(members || []).map((m) => (
                <div
                  key={m.id}
                  style={{
                    width: 100,
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    position: "relative",
                  }}
                >
                  <div style={avatar}>{m.initials}</div>
                  <div style={{ marginTop: 8, fontWeight: 900, fontSize: 13 }}>{m.name}</div>
                  <button
                    type="button"
                    onClick={() => removeMember(m.id)}
                    style={{
                      marginTop: 6,
                      padding: "4px 8px",
                      fontSize: 11,
                      borderRadius: 8,
                      border: "1px solid #fee2e2",
                      background: "#fef2f2",
                      color: "#ef4444",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    {m.id === userId ? ct("leave") : ct("remove")}
                  </button>
                </div>
              ))}
              <button
                type="button"
                style={{ ...btnPrimary, width: 44, height: 44, borderRadius: "50%" }}
                onClick={() => {
                  if (!groupId) return toast(ct("noGroup"));
                  setAddMemberOpen(true);
                  setMemberQuery("");
                }}
              >
                +
              </button>
            </div>
          </ModalCard>
        </div>
      )}

      {/* Add Member Modal */}
      {addMemberOpen && (
        <div style={safeS.modalBackdrop} onMouseDown={() => setAddMemberOpen(false)}>
          <ModalCard
            title={ct("addMemberTitle")}
            onClose={() => setAddMemberOpen(false)}
            S={safeS}
            btnBase={btnBase}
            closeLabel={ct("close")}
          >
            <input
              value={memberQuery}
              onChange={(e) => setMemberQuery(e.target.value)}
              placeholder={ct("search")}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 12,
                border: "1px solid #e5e7eb",
                boxSizing: "border-box"
              }}
            />

            <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
              {memberSearching && <div style={safeS.muted}>{ct("searching")}</div>}

              {memberResults.map((u) => (
                <div
                  key={u.id}
                  style={{
                    border: "1px solid #e5e7eb",
                    borderRadius: 12,
                    padding: 10,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 900 }}>{u.display_name}</div>
                    <div style={safeS.mini}>@{u.username}</div>
                  </div>
                  <button type="button" style={btnPrimary} onClick={() => addMember(u.id)}>
                    {ct("add")}
                  </button>
                </div>
              ))}

              {!memberSearching && memberResults.length === 0 && memberQuery.trim() && (
                <div style={safeS.muted}>{ct("noResults")}</div>
              )}
            </div>
          </ModalCard>
        </div>
      )}

      {/* Add Decision Modal */}
      {addDecisionOpen && (
        <div style={safeS.modalBackdrop} onMouseDown={() => setAddDecisionOpen(false)}>
          <ModalCard
            title={ct("addDecisionTitle")}
            onClose={() => setAddDecisionOpen(false)}
            S={safeS}
            btnBase={btnBase}
            closeLabel={ct("close")}
          >
            <div style={{ display: "grid", gap: 10 }}>
              <select
                value={decisionForm.selectedActivityId}
                onChange={(e) => handleDecisionActivityChange(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  boxSizing: "border-box",
                  background: "#ffffff",
                }}
              >
                <option value="custom">
                  {decisionActivitiesLoading ? ct("loadingActivities") : ct("custom")}
                </option>
                {decisionActivityOptions.map((activity) => {
                  const price = formatDecisionActivityPrice(activity?.base_price);
                  return (
                    <option key={activity.id} value={activity.id}>
                      {localizeCollaborationCardValue(activity.title, activity, ["title", "name"])}
                      {price ? ` - ${price}` : ""}
                    </option>
                  );
                })}
              </select>
              <input
                value={decisionForm.title}
                onChange={(e) => setDecisionForm((f) => ({ ...f, title: e.target.value }))}
                placeholder={ct("title")}
                disabled={decisionForm.selectedActivityId !== "custom"}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  boxSizing: "border-box",
                  background: decisionForm.selectedActivityId !== "custom" ? "#f8fafc" : "#ffffff",
                  color: decisionForm.selectedActivityId !== "custom" ? "#475569" : "#111827",
                }}
              />
              {selectedDecisionActivity ? (
                <div style={safeS.muted}>
                  {ct("selectedActivity", {
                    title: localizeCollaborationCardValue(selectedDecisionActivity.title, selectedDecisionActivity, [
                      "title",
                      "name",
                    ]),
                  })}
                  {formatDecisionActivityPrice(selectedDecisionActivity.base_price)
                    ? ` (${formatDecisionActivityPrice(selectedDecisionActivity.base_price)})`
                    : ""}
                </div>
              ) : null}
              <input
                type="datetime-local"
                value={decisionForm.starts_at}
                onChange={(e) =>
                  setDecisionForm((f) => ({ ...f, starts_at: e.target.value }))
                }
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  boxSizing: "border-box"
                }}
              />
              <input
                value={decisionForm.location}
                onChange={(e) =>
                  setDecisionForm((f) => ({ ...f, location: e.target.value }))
                }
                placeholder={ct("location")}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  boxSizing: "border-box"
                }}
              />
              <textarea
                value={decisionForm.notes}
                onChange={(e) => setDecisionForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder={ct("notes")}
                style={{
                  width: "100%",
                  minHeight: 90,
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  padding: 10,
                  boxSizing: "border-box"
                }}
              />
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" style={btnBase} onClick={() => setAddDecisionOpen(false)}>
                  {ct("cancel")}
                </button>
                <button type="button" style={btnPrimary} onClick={createDecision}>
                  {ct("create")}
                </button>
              </div>
            </div>
          </ModalCard>
        </div>
      )}

      {/* Vote Modal */}
      {voteModalOpen && activeDecision && (
        <div style={safeS.modalBackdrop} onMouseDown={closeVote}>
          <ModalCard
            title={ct("voteTitle")}
            subtitle={getDecisionQuestionLabel(activeDecision)}
            onClose={closeVote}
            S={safeS}
            btnBase={btnBase}
            closeLabel={ct("close")}
          >
            <div style={{ display: "grid", gap: 10 }}>
              {(Array.isArray(activeDecision.options) ? activeDecision.options : []).map((o) => (
                <div
                  key={o.id}
                  style={{
                    border: "1px solid #e5e7eb",
                    borderRadius: 14,
                    padding: 12,
                    background: decisionState?.myVoteOptionId === o.id ? "#eff6ff" : "#ffffff",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 1000 }}>{cv(o.label)}</div>
                    <div style={safeS.mini}>
                      {ct("votesCount", { count: Number(decisionState?.counts?.[o.id] ?? o.votes ?? 0) })}
                    </div>
                  </div>
                  <button
                    type="button"
                    style={decisionState?.myVoteOptionId === o.id ? btnPrimary : btnBase}
                    onClick={() => castVote(o.id)}
                  >
                    {ct("vote")}
                  </button>
                </div>
              ))}
            </div>
          </ModalCard>
        </div>
      )}
        </>
      )}
    </>
  );
}
