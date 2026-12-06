import { isMetaSite } from '../speechRecognition';
// ChallengesTab.jsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import PhotoCaptureScan from "../PhotoCaptureScan";
import { useTranslation } from "react-i18next";
import { supabase } from "../lib/supabaseClient";
import { normalizeRuntimeLanguage, translateRuntimeText } from "./runtimeTranslate";
import {
  getStoredSelectedTourismCountryName,
  normalizeTourismCountryName,
} from "../tourismCountries";
import {
  TourismListSkeleton,
  TourismTableSkeleton,
  TourismTaskListSkeleton,
} from "./TourismSkeleton";
import WanderlustNotifier from "./WanderlustNotifier";

import "../challengesClay.css";

const CHALLENGES_COPY = {
  en: {
    all: "All",
    reward: "Reward",
    justForFun: "Just for fun",
    touristsOnly: "Tourists only",
    localsOnly: "Locals only",
    forAll: "For all",
    government: "Government",
    cvg: "CVG",
    businesses: "Businesses",
    tourists: "Tourists",
    locals: "Locals",
    touristsCompete: "Tourists compete",
    localsCompete: "Locals compete",
    openCompetition: "Open competition",
    closed: "Closed",
    draft: "Draft",
    live: "Live",
    challenges: "Challenges",
    details: "Details",
    traveler: "Traveler",
    source: "Source",
    touristSource: "tourist",
    publicSource: "public",
    filterPlaceholder: "Filter...",
    loading: "Loading",
    noChallengesMatch: "No challenges match this filter.",
    noChallengesAvailable: "No challenges available right now.",
    failedToLoadChallenges: "Unable to load challenges right now.",
    close: "Close",
    noDetailsProvided: "No details provided.",
    tasksCount: "{{count}} tasks",
    rank: "Rank",
    user: "User",
    points: "Points",
    you: "You",
    player: "Player",
    thisIsYou: "This is you",
    noScoresYet: "No scores yet.",
    notOnBoardYet: "You're not on the board yet ({{action}} to appear).",
    sortedByPoints: "Sorted by points, then latest award time (tie-breaker).",
    ptsSuffix: "pts",
    starts: "Starts",
    ends: "Ends",
    challengeTasks: "Challenge tasks",
    moreTasksInsideEarnPoints: "+{{count}} more tasks inside Earn Points",
    challengeWon: "Challenge Won!",
    challengeWonSummary: "You finished #1 at the end date and unlocked the Grand Prize: {{prize}}",
    prizeCollection: "Prize collection",
    thisChallengeIsClosed: "This challenge is closed.",
    joinChallenge: "Join Challenge",
    earnPoints: "Earn Points",
    leave: "Leave",
    leaderboard: "Leaderboard",
    leaderboardTitle: "Leaderboard: {{title}}",
    earnPointsTitle: "Earn Points: {{title}}",
    loadingChallengeTasks: "Loading challenge tasks...",
    noTasksYet: "No tasks have been set up for this challenge yet.",
    challengeCompleted: "Challenge Completed!",
    greatJobCompleted: "Great job — you completed all tasks.",
    rankingsFinalize: "Rankings finalize when the challenge closes.",
    completedVerifiedBy: "Completed! Verified by {{name}}",
    firstPassComplete: "1st Pass Complete!",
    askApprover: "Ask the approver for the 2nd pass verification code to complete this stop.",
    sixDigitCode: "6-Digit Code",
    verifySecondPass: "Verify 2nd Pass",
    cancel: "Cancel",
    scanQrFirstPass: "Scan QR for 1st Pass",
    scanCheckpointQr: "Scan checkpoint QR",
    checkpointCompleted: "Checkpoint complete! QR scan and GPS verified.",
    challengeWonCongrats: "Congratulations — you finished #1. You unlocked the Grand Prize: {{prize}}",
    prizeInstructionsAppear:
      "Prize collection instructions will appear in Details once the challenge is closed (if you are ranked #1 at the end date).",
    challengeNotForTraveler: "This challenge is for {{traveler}} and {{competition}}.",
    challengeClosedLeaderboard: "This challenge is closed. You can still view the leaderboard.",
    failedToFetchTasks: "Failed to fetch tasks",
    failedToLoadLeaderboard: "Failed to load leaderboard",
    failedToAction: "Failed to {{action}}: {{error}}",
    gpsRequired: "GPS required for 1st Pass verification.",
    cameraError: "Camera error: {{message}}",
    enterSixDigitCode: "Enter the 6-digit code.",
    firstPassSuccessful: "1st Pass Successful! QR scanned and GPS verified.",
    verificationFailed: "Verification Failed: {{error}}",
    taskCompletedVerified: "Task Completed! 2nd Pass verified.",
    failedGeneric: "Failed: {{error}}",
    scanVerificationDelayed: "Verification took too long. Check task progress before scanning again; your first pass may already be saved.",
    scanTooFar: "You are too far from this challenge stop ({{distance}} m). Move closer and scan again.",
  },
  es: {
    all: "Todos",
    reward: "Recompensa",
    justForFun: "Solo por diversion",
    touristsOnly: "Solo turistas",
    localsOnly: "Solo locales",
    forAll: "Para todos",
    government: "Gobierno",
    cvg: "CVG",
    businesses: "Empresas",
    tourists: "Turistas",
    locals: "Locales",
    touristsCompete: "Compiten turistas",
    localsCompete: "Compiten locales",
    openCompetition: "Competencia abierta",
    closed: "Cerrado",
    draft: "Borrador",
    live: "Activo",
    challenges: "Desafios",
    details: "Detalles",
    traveler: "Viajero",
    source: "Fuente",
    touristSource: "turista",
    publicSource: "publica",
    filterPlaceholder: "Filtrar...",
    loading: "Cargando",
    noChallengesMatch: "Ningun desafio coincide con este filtro.",
    noChallengesAvailable: "No hay desafios disponibles en este momento.",
    failedToLoadChallenges: "No se pueden cargar los desafios en este momento.",
    close: "Cerrar",
    noDetailsProvided: "No se proporcionaron detalles.",
    tasksCount: "{{count}} tareas",
    rank: "Posicion",
    user: "Usuario",
    points: "Puntos",
    you: "Tu",
    player: "Jugador",
    thisIsYou: "Eres tu",
    noScoresYet: "Aun no hay puntajes.",
    notOnBoardYet: "Todavia no estas en la clasificacion ({{action}} para aparecer).",
    sortedByPoints: "Ordenado por puntos y luego por la hora mas reciente del premio (desempate).",
    ptsSuffix: "pts",
    starts: "Empieza",
    ends: "Termina",
    challengeTasks: "Tareas del desafio",
    moreTasksInsideEarnPoints: "+{{count}} tareas mas dentro de Ganar puntos",
    challengeWon: "Desafio ganado",
    challengeWonSummary: "Terminaste en el puesto #1 en la fecha final y desbloqueaste el gran premio: {{prize}}",
    prizeCollection: "Recogida del premio",
    thisChallengeIsClosed: "Este desafio esta cerrado.",
    joinChallenge: "Unirse al desafio",
    earnPoints: "Ganar puntos",
    leave: "Salir",
    leaderboard: "Clasificacion",
    leaderboardTitle: "Clasificacion: {{title}}",
    earnPointsTitle: "Ganar puntos: {{title}}",
    loadingChallengeTasks: "Cargando tareas del desafio...",
    noTasksYet: "Todavia no se han configurado tareas para este desafio.",
    challengeCompleted: "Desafio completado",
    greatJobCompleted: "Buen trabajo: completaste todas las tareas.",
    rankingsFinalize: "La clasificacion se define cuando el desafio se cierre.",
    completedVerifiedBy: "Completado. Verificado por {{name}}",
    firstPassComplete: "Primer paso completado",
    askApprover: "Pide al aprobador el codigo de verificacion del segundo paso para completar esta parada.",
    sixDigitCode: "Codigo de 6 digitos",
    verifySecondPass: "Verificar segundo paso",
    cancel: "Cancelar",
    scanQrFirstPass: "Escanear QR para el primer paso",
    challengeWonCongrats: "Felicidades: terminaste en el puesto #1. Desbloqueaste el gran premio: {{prize}}",
    prizeInstructionsAppear:
      "Las instrucciones para recoger el premio apareceran en Detalles una vez que el desafio se cierre (si quedas en el puesto #1 en la fecha final).",
    challengeNotForTraveler: "Este desafio es para {{traveler}} y {{competition}}.",
    challengeClosedLeaderboard: "Este desafio esta cerrado. Aun puedes ver la clasificacion.",
    failedToFetchTasks: "No se pudieron cargar las tareas",
    failedToLoadLeaderboard: "No se pudo cargar la clasificacion",
    failedToAction: "No se pudo {{action}}: {{error}}",
    gpsRequired: "Se requiere GPS para la verificacion del primer paso.",
    cameraError: "Error de camara: {{message}}",
    enterSixDigitCode: "Ingresa el codigo de 6 digitos.",
    firstPassSuccessful: "Primer paso exitoso. QR escaneado y GPS verificado.",
    verificationFailed: "Verificacion fallida: {{error}}",
    taskCompletedVerified: "Tarea completada. Segundo paso verificado.",
    failedGeneric: "Fallo: {{error}}",
    scanVerificationDelayed: "La verificacion tarda demasiado. Revisa el progreso antes de escanear de nuevo; el primer paso puede estar guardado.",
    scanTooFar: "Estas demasiado lejos de esta parada del desafio ({{distance}} m). Acercate y vuelve a escanear.",
  },
  fr: {
    all: "Tous",
    reward: "Recompense",
    justForFun: "Juste pour le plaisir",
    touristsOnly: "Touristes uniquement",
    localsOnly: "Locaux uniquement",
    forAll: "Pour tous",
    government: "Gouvernement",
    cvg: "CVG",
    businesses: "Entreprises",
    tourists: "Touristes",
    locals: "Locaux",
    touristsCompete: "Les touristes concourent",
    localsCompete: "Les locaux concourent",
    openCompetition: "Competition ouverte",
    closed: "Ferme",
    draft: "Brouillon",
    live: "En direct",
    challenges: "Defis",
    details: "Details",
    traveler: "Voyageur",
    source: "Source",
    touristSource: "touriste",
    publicSource: "publique",
    filterPlaceholder: "Filtrer...",
    loading: "Chargement",
    noChallengesMatch: "Aucun defi ne correspond a ce filtre.",
    noChallengesAvailable: "Aucun defi n'est disponible pour le moment.",
    failedToLoadChallenges: "Impossible de charger les defis pour le moment.",
    close: "Fermer",
    noDetailsProvided: "Aucun detail fourni.",
    tasksCount: "{{count}} taches",
    rank: "Rang",
    user: "Utilisateur",
    points: "Points",
    you: "Vous",
    player: "Joueur",
    thisIsYou: "C'est vous",
    noScoresYet: "Aucun score pour le moment.",
    notOnBoardYet: "Vous n'etes pas encore dans le classement ({{action}} pour apparaitre).",
    sortedByPoints: "Trie par points, puis par heure de recompense la plus recente (departage).",
    ptsSuffix: "pts",
    starts: "Debute",
    ends: "Se termine",
    challengeTasks: "Taches du defi",
    moreTasksInsideEarnPoints: "+{{count}} taches supplementaires dans Gagner des points",
    challengeWon: "Defi gagne",
    challengeWonSummary: "Vous avez termine numero 1 a la date de fin et debloque le grand prix : {{prize}}",
    prizeCollection: "Recuperation du prix",
    thisChallengeIsClosed: "Ce defi est ferme.",
    joinChallenge: "Rejoindre le defi",
    earnPoints: "Gagner des points",
    leave: "Quitter",
    leaderboard: "Classement",
    leaderboardTitle: "Classement : {{title}}",
    earnPointsTitle: "Gagner des points : {{title}}",
    loadingChallengeTasks: "Chargement des taches du defi...",
    noTasksYet: "Aucune tache n'a encore ete configuree pour ce defi.",
    challengeCompleted: "Defi termine",
    greatJobCompleted: "Bravo : vous avez termine toutes les taches.",
    rankingsFinalize: "Le classement est finalise a la fermeture du defi.",
    completedVerifiedBy: "Termine. Verifie par {{name}}",
    firstPassComplete: "Premier passage termine",
    askApprover: "Demandez a l'approbateur le code de verification du deuxieme passage pour terminer cette etape.",
    sixDigitCode: "Code a 6 chiffres",
    verifySecondPass: "Verifier le deuxieme passage",
    cancel: "Annuler",
    scanQrFirstPass: "Scanner le QR pour le premier passage",
    challengeWonCongrats: "Felicitations : vous avez termine numero 1. Vous avez debloque le grand prix : {{prize}}",
    prizeInstructionsAppear:
      "Les instructions de recuperation du prix apparaitront dans Details une fois le defi ferme (si vous etes classe numero 1 a la date de fin).",
    challengeNotForTraveler: "Ce defi est pour {{traveler}} et {{competition}}.",
    challengeClosedLeaderboard: "Ce defi est ferme. Vous pouvez quand meme consulter le classement.",
    failedToFetchTasks: "Impossible de charger les taches",
    failedToLoadLeaderboard: "Impossible de charger le classement",
    failedToAction: "Impossible de {{action}} : {{error}}",
    gpsRequired: "Le GPS est requis pour la verification du premier passage.",
    cameraError: "Erreur de camera : {{message}}",
    enterSixDigitCode: "Saisissez le code a 6 chiffres.",
    firstPassSuccessful: "Premier passage reussi. QR scanne et GPS verifie.",
    verificationFailed: "Echec de verification : {{error}}",
    taskCompletedVerified: "Tache terminee. Deuxieme passage verifie.",
    failedGeneric: "Echec : {{error}}",
    scanVerificationDelayed: "La verification prend trop de temps. Consultez la progression avant de scanner a nouveau; le premier passage peut etre enregistre.",
  },
  ht: {
    all: "Tout",
    reward: "Rekonpans",
    justForFun: "Jis pou plezi",
    touristsOnly: "Touris selman",
    localsOnly: "Moun lokal selman",
    forAll: "Pou tout moun",
    government: "Gouvenman",
    cvg: "CVG",
    businesses: "Biznis",
    tourists: "Touris",
    locals: "Moun lokal",
    touristsCompete: "Touris yo ap konpetisyon",
    localsCompete: "Moun lokal yo ap konpetisyon",
    openCompetition: "Konpetisyon ouvri",
    closed: "Femen",
    draft: "Bouyon",
    live: "An direk",
    challenges: "Defi yo",
    details: "Detay",
    traveler: "Vwayaje",
    source: "Sous",
    touristSource: "touris",
    publicSource: "piblik",
    filterPlaceholder: "Filtre...",
    loading: "Ap chaje",
    noChallengesMatch: "Pa gen defi ki matche ak filt sa a.",
    noChallengesAvailable: "Pa gen defi ki disponib kounye a.",
    failedToLoadChallenges: "Nou pa ka chaje defi yo kounye a.",
    close: "Femen",
    noDetailsProvided: "Pa gen detay ki disponib.",
    tasksCount: "{{count}} travay",
    rank: "Plasman",
    user: "Itilizate",
    points: "Pwen",
    you: "Ou",
    player: "Jwe",
    thisIsYou: "Se ou menm",
    noScoresYet: "Poko gen okenn pwen.",
    notOnBoardYet: "Ou poko sou tablo a ({{action}} pou parèt).",
    sortedByPoints: "Triye pa pwen, apre sa pa dènye lè rekonpans lan (pou kase egalite).",
    ptsSuffix: "pts",
    starts: "Komanse",
    ends: "Fini",
    challengeTasks: "Travay defi a",
    moreTasksInsideEarnPoints: "+{{count}} plis travay andedan Touche pwen",
    challengeWon: "Defi genyen",
    challengeWonSummary: "Ou te fini nimewo 1 nan dat fen an epi ou louvri gran pri a: {{prize}}",
    prizeCollection: "Ranmase pri",
    thisChallengeIsClosed: "Defi sa a femen.",
    joinChallenge: "Antre nan defi a",
    earnPoints: "Touche pwen",
    leave: "Kite",
    leaderboard: "Tablo klasman",
    leaderboardTitle: "Tablo klasman: {{title}}",
    earnPointsTitle: "Touche pwen: {{title}}",
    loadingChallengeTasks: "Ap chaje travay defi yo...",
    noTasksYet: "Poko gen travay ki pare pou defi sa a.",
    challengeCompleted: "Defi fini",
    greatJobCompleted: "Bon travay, ou fini tout travay yo.",
    rankingsFinalize: "Klasman an ap finalize le defi a femen.",
    completedVerifiedBy: "Fini. Verifye pa {{name}}",
    firstPassComplete: "Premye pas fini",
    askApprover: "Mande moun kap apwouve a pou kod dezyem pas la pou fini etap sa a.",
    sixDigitCode: "Kod 6 chif",
    verifySecondPass: "Verifye dezyem pas",
    cancel: "Anile",
    scanQrFirstPass: "Eskane QR pou premye pas",
    challengeWonCongrats: "Felisitasyon, ou fini nimewo 1. Ou louvri gran pri a: {{prize}}",
    prizeInstructionsAppear:
      "Enstriksyon pou ranmase pri a ap paret nan Detay yo le defi a femen (si ou klase nimewo 1 nan dat fen an).",
    challengeNotForTraveler: "Defi sa a se pou {{traveler}} ak {{competition}}.",
    challengeClosedLeaderboard: "Defi sa a femen. Ou ka toujou gade tablo klasman an.",
    failedToFetchTasks: "Pa t ka chaje travay yo",
    failedToLoadLeaderboard: "Pa t ka chaje tablo klasman an",
    failedToAction: "Pa t ka {{action}}: {{error}}",
    gpsRequired: "GPS obligatwa pou verifikasyon premye pas la.",
    cameraError: "Ere kamera: {{message}}",
    enterSixDigitCode: "Antre kod 6 chif la.",
    firstPassSuccessful: "Premye pas reyisi. QR la eskane epi GPS verifye.",
    verificationFailed: "Verifikasyon echwe: {{error}}",
    taskCompletedVerified: "Travay la fini. Dezyem pas la verifye.",
    failedGeneric: "Echek: {{error}}",
    scanVerificationDelayed: "Verifikasyon an pran twop tan. Tcheke pwogre travay la avan ou eskane anko; premye pas la ka deja anrejistre.",
  },
  nl: {
    all: "Alle",
    reward: "Beloning",
    justForFun: "Alleen voor de lol",
    touristsOnly: "Alleen toeristen",
    localsOnly: "Alleen locals",
    forAll: "Voor iedereen",
    government: "Overheid",
    cvg: "CVG",
    businesses: "Bedrijven",
    tourists: "Toeristen",
    locals: "Locals",
    touristsCompete: "Toeristen strijden",
    localsCompete: "Locals strijden",
    openCompetition: "Open competitie",
    closed: "Gesloten",
    draft: "Concept",
    live: "Live",
    challenges: "Uitdagingen",
    details: "Details",
    traveler: "Reiziger",
    source: "Bron",
    touristSource: "toerist",
    publicSource: "publiek",
    filterPlaceholder: "Filter...",
    loading: "Laden",
    noChallengesMatch: "Geen uitdagingen komen overeen met dit filter.",
    noChallengesAvailable: "Er zijn nu geen uitdagingen beschikbaar.",
    failedToLoadChallenges: "Kan uitdagingen nu niet laden.",
    close: "Sluiten",
    noDetailsProvided: "Geen details beschikbaar.",
    tasksCount: "{{count}} taken",
    rank: "Rang",
    user: "Gebruiker",
    points: "Punten",
    you: "Jij",
    player: "Speler",
    thisIsYou: "Dit ben jij",
    noScoresYet: "Nog geen scores.",
    notOnBoardYet: "Je staat nog niet op het klassement ({{action}} om te verschijnen).",
    sortedByPoints: "Gesorteerd op punten en daarna op meest recente toekenningstijd (tiebreaker).",
    ptsSuffix: "ptn",
    starts: "Begint",
    ends: "Eindigt",
    challengeTasks: "Uitdagingstaken",
    moreTasksInsideEarnPoints: "+{{count}} extra taken in Punten verdienen",
    challengeWon: "Uitdaging gewonnen!",
    challengeWonSummary: "Je eindigde als nummer 1 op de einddatum en ontgrendelde de hoofdprijs: {{prize}}",
    prizeCollection: "Prijs ophalen",
    thisChallengeIsClosed: "Deze uitdaging is gesloten.",
    joinChallenge: "Meedoen aan uitdaging",
    earnPoints: "Punten verdienen",
    leave: "Verlaten",
    leaderboard: "Klassement",
    leaderboardTitle: "Klassement: {{title}}",
    earnPointsTitle: "Punten verdienen: {{title}}",
    loadingChallengeTasks: "Uitdagingstaken laden...",
    noTasksYet: "Er zijn nog geen taken voor deze uitdaging ingesteld.",
    challengeCompleted: "Uitdaging voltooid!",
    greatJobCompleted: "Goed gedaan - je hebt alle taken voltooid.",
    rankingsFinalize: "De ranglijst wordt definitief wanneer de uitdaging sluit.",
    completedVerifiedBy: "Voltooid! Geverifieerd door {{name}}",
    firstPassComplete: "1e ronde voltooid!",
    askApprover: "Vraag de goedkeurder om de verificatiecode voor de 2e ronde om deze stop te voltooien.",
    sixDigitCode: "6-cijferige code",
    verifySecondPass: "2e ronde verifieren",
    cancel: "Annuleren",
    scanQrFirstPass: "Scan QR voor de 1e ronde",
    challengeWonCongrats: "Gefeliciteerd - je bent als nummer 1 geeindigd. Je hebt de hoofdprijs ontgrendeld: {{prize}}",
    prizeInstructionsAppear:
      "Instructies om de prijs op te halen verschijnen in Details zodra de uitdaging gesloten is (als je op de einddatum nummer 1 staat).",
    challengeNotForTraveler: "Deze uitdaging is voor {{traveler}} en {{competition}}.",
    challengeClosedLeaderboard: "Deze uitdaging is gesloten. Je kunt het klassement nog steeds bekijken.",
    failedToFetchTasks: "Taken ophalen mislukt",
    failedToLoadLeaderboard: "Klassement laden mislukt",
    failedToAction: "{{action}} mislukt: {{error}}",
    gpsRequired: "GPS is vereist voor verificatie van de 1e ronde.",
    cameraError: "Camerafout: {{message}}",
    enterSixDigitCode: "Voer de 6-cijferige code in.",
    firstPassSuccessful: "1e ronde succesvol! QR gescand en GPS geverifieerd.",
    verificationFailed: "Verificatie mislukt: {{error}}",
    taskCompletedVerified: "Taak voltooid! 2e ronde geverifieerd.",
    failedGeneric: "Mislukt: {{error}}",
    scanVerificationDelayed: "Verificatie duurt te lang. Controleer de taakvoortgang voordat je opnieuw scant; de eerste ronde kan al opgeslagen zijn.",
  },
  pap: {
    all: "Tur",
    reward: "Rekompensa",
    justForFun: "Solamente pa diversion",
    touristsOnly: "Turistanan so",
    localsOnly: "Lokalnan so",
    forAll: "Pa tur hende",
    government: "Gobierno",
    cvg: "CVG",
    businesses: "Negoshinan",
    tourists: "Turistanan",
    locals: "Lokalnan",
    touristsCompete: "Turistanan ta kompeti",
    localsCompete: "Lokalnan ta kompeti",
    openCompetition: "Kompetensia habri",
    closed: "Sera",
    draft: "Borrador",
    live: "Aktivo",
    challenges: "Retonan",
    details: "Detaye",
    traveler: "Biahero",
    source: "Fuente",
    touristSource: "turista",
    publicSource: "publiko",
    filterPlaceholder: "Filtra...",
    loading: "Ta karga",
    noChallengesMatch: "No tin desafio ku ta korespondé ku e filtro aki.",
    noChallengesAvailable: "No tin desafio disponibel aworaki.",
    failedToLoadChallenges: "No por karga e desafionan aworaki.",
    close: "Sera",
    noDetailsProvided: "No tin detaye disponibel.",
    tasksCount: "{{count}} tareanan",
    rank: "Rango",
    user: "Usuario",
    points: "Puntonan",
    you: "Bo",
    player: "Hubegado",
    thisIsYou: "Esaki ta bo",
    noScoresYet: "Aun no tin puntonan.",
    notOnBoardYet: "Aun bo no ta riba e klasifikashon ({{action}} pa parse).",
    sortedByPoints: "Ordena segun puntonan y despues segun e ultimo tempu di premio (desempate).",
    ptsSuffix: "pts",
    starts: "Kuminsa",
    ends: "Termina",
    challengeTasks: "Tareanan di reto",
    moreTasksInsideEarnPoints: "+{{count}} mas tarea den Gana puntonan",
    challengeWon: "Reto gana!",
    challengeWonSummary: "Bo a termina #1 riba e fecha final y a habri e Gran Premio: {{prize}}",
    prizeCollection: "Kolekshon di premio",
    thisChallengeIsClosed: "E reto aki ta sera.",
    joinChallenge: "Drenta e reto",
    earnPoints: "Gana puntonan",
    leave: "Sali",
    leaderboard: "Klasifikashon",
    leaderboardTitle: "Klasifikashon: {{title}}",
    earnPointsTitle: "Gana puntonan: {{title}}",
    loadingChallengeTasks: "Cargando tareanan di reto...",
    noTasksYet: "Aun no a pone tarea pa e reto aki.",
    challengeCompleted: "Reto komplet!",
    greatJobCompleted: "Bon trabou - bo a kompleta tur tarea.",
    rankingsFinalize: "E klasifikashon ta finalisa ora e reto sera.",
    completedVerifiedBy: "Komplet! Verifika pa {{name}}",
    firstPassComplete: "Prome paso komplet!",
    askApprover: "Pidi e aprobador pa e codigo di verifikashon di di dos paso pa kompleta e parada aki.",
    sixDigitCode: "Codigo di 6 sifra",
    verifySecondPass: "Verifika di dos paso",
    cancel: "Kansela",
    scanQrFirstPass: "Skanea QR pa e prome paso",
    challengeWonCongrats: "Felisitashon - bo a termina #1. Bo a habri e Gran Premio: {{prize}}",
    prizeInstructionsAppear:
      "Instrukshonnan pa kolekta e premio lo parse den Detaye ora e reto sera (si bo ta #1 riba e fecha final).",
    challengeNotForTraveler: "E reto aki ta pa {{traveler}} y {{competition}}.",
    challengeClosedLeaderboard: "E reto aki ta sera. Bo por ainda mira e klasifikashon.",
    failedToFetchTasks: "No por a hala tareanan",
    failedToLoadLeaderboard: "No por a karga e klasifikashon",
    failedToAction: "No por a {{action}}: {{error}}",
    gpsRequired: "GPS ta obligatorio pa verifikashon di e prome paso.",
    cameraError: "Eror di camera: {{message}}",
    enterSixDigitCode: "Drenta e codigo di 6 sifra.",
    firstPassSuccessful: "Prome paso exitoso! QR skanea y GPS verifika.",
    verificationFailed: "Verifikashon a faya: {{error}}",
    taskCompletedVerified: "Tarea komplet! Di dos paso verifika.",
    failedGeneric: "Fayo: {{error}}",
    scanVerificationDelayed: "Verifikashon ta dura hopi. Kontrola progreso di e tarea promé ku bo skanea atrobe; e prome paso por ta warda kaba.",
  },
};

const CHALLENGE_DB_TRANSLATIONS = {
  "Friendship Terrace Challenge": {
    es: "Desafio de Friendship Terrace",
    fr: "Defi de Friendship Terrace",
    ht: "Defi Friendship Terrace",
    nl: "Friendship Terrace-uitdaging",
    pap: "Reto di Friendship Terrace",
  },
  "Complete all Friendship Terrace challenge tasks and verify each stop to qualify for the prize.": {
    es: "Completa todas las tareas del desafio de Friendship Terrace y verifica cada parada para calificar para el premio.",
    fr: "Terminez toutes les taches du defi Friendship Terrace et verifiez chaque etape pour etre admissible au prix.",
    ht: "Konplete tout travay defi Friendship Terrace yo epi verifye chak estasyon pou kalifye pou pri a.",
    nl: "Voltooi alle taken van de Friendship Terrace-uitdaging en verifieer elke stop om in aanmerking te komen voor de prijs.",
    pap: "Kompleta tur tarea di e reto Friendship Terrace y verifika kada parada pa kwalifika pa e premio.",
  },
  "Reward Prize": {
    es: "Premio recompensa",
    fr: "Prix recompense",
    ht: "Pri rekonpans",
    nl: "Beloningsprijs",
    pap: "Premio di rekompensa",
  },
  "Arrive at Friendship Terrace": {
    es: "Llega a Friendship Terrace",
    fr: "Arrivez a Friendship Terrace",
    ht: "Rive nan Friendship Terrace",
    nl: "Kom aan bij Friendship Terrace",
    pap: "Yega na Friendship Terrace",
  },
  "Go to Friendship Terrace in St. Michael and scan the QR to begin.": {
    es: "Ve a Friendship Terrace en St. Michael y escanea el QR para comenzar.",
    fr: "Allez a Friendship Terrace a St. Michael et scannez le QR pour commencer.",
    ht: "Ale nan Friendship Terrace nan St. Michael epi eskane QR la pou komanse.",
    nl: "Ga naar Friendship Terrace in St. Michael en scan de QR om te beginnen.",
    pap: "Bai na Friendship Terrace na St. Michael y skanea e QR pa kuminsa.",
  },
  "Scan the second checkpoint": {
    es: "Escanea el segundo punto de control",
    fr: "Scannez le deuxieme point de controle",
    ht: "Eskane dezyem pwen kontwol la",
    nl: "Scan het tweede controlepunt",
    pap: "Skanea e di dos checkpoint",
  },
  "Move to the next point and scan the task QR.": {
    es: "Ve al siguiente punto y escanea el QR de la tarea.",
    fr: "Allez au point suivant et scannez le QR de la tache.",
    ht: "Ale nan pwochen pwen an epi eskane QR travay la.",
    nl: "Ga naar het volgende punt en scan de taak-QR.",
    pap: "Move bai e siguiente punto y skanea e QR di tarea.",
  },
  "Complete final verification": {
    es: "Completa la verificacion final",
    fr: "Terminez la verification finale",
    ht: "Konplete verifikasyon final la",
    nl: "Voltooi de laatste verificatie",
    pap: "Kompleta e verifikashon final",
  },
  "Finish the final task and get verified.": {
    es: "Termina la tarea final y verifica tu paso.",
    fr: "Terminez la derniere tache et faites-vous verifier.",
    nl: "Voltooi de laatste taak en laat die verifieren.",
    pap: "Kompleta e ultimo tarea y laga esaki wordu verifika.",
    ht: "Fini dènye travay la epi fè verifye li.",
  },
};

const normalizeChallengeLanguage = (language) =>
  String(language || "en")
    .trim()
    .toLowerCase()
    .split(",")[0]
    .split("-")[0] || "en";

const interpolateChallengesText = (text, values = {}) =>
  String(text || "").replace(/\{\{(\w+)\}\}/g, (_, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : ""
  );

const translateChallengeValue = (language, value, i18nInstance) => {
  const text = String(value || "");
  const trimmed = text.trim();
  if (!trimmed) return text;

  const normalizedLanguage = normalizeChallengeLanguage(language);
  const directTranslation = CHALLENGE_DB_TRANSLATIONS[trimmed]?.[normalizedLanguage];
  if (directTranslation) return directTranslation;

  try {
    const appTranslations = i18nInstance?.getResourceBundle?.(normalizedLanguage, "translation") || {};
    if (Object.prototype.hasOwnProperty.call(appTranslations, trimmed)) {
      return String(appTranslations[trimmed] || trimmed);
    }
  } catch {
    // ignore i18n fallback issues
  }

  return text;
};

export default function ChallengesTab({
  S,
  accessToken,
  apiBase = "/api/tourist",
  challenges: fallbackChallengesProp = null,
  selectedCountryName: selectedCountryNameProp = null,
  showAllCountries = false,
}) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage || i18n.language || "en";
  const cl = normalizeChallengeLanguage(language);
  const selectedCountryName = useMemo(
    () =>
      normalizeTourismCountryName(
        selectedCountryNameProp || getStoredSelectedTourismCountryName("Barbados"),
        "Barbados"
      ),
    [selectedCountryNameProp]
  );
  const normalizeCountryScope = useCallback(
    (value) =>
      String(value || "")
        .trim()
        .toLowerCase()
        .replace(/&/g, "and")
        .replace(/[^a-z0-9]+/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    []
  );
  const selectedCountryScope = useMemo(
    () => normalizeCountryScope(selectedCountryName),
    [normalizeCountryScope, selectedCountryName]
  );
  const ROOT_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/g, "");
  const normalizeApiBase = useCallback(
    (value, fallbackPath) => {
      const raw = String(value || fallbackPath || "").trim();
      if (!raw) return fallbackPath;
      if (/^https?:\/\//i.test(raw)) {
        return raw.replace(/\/+$/g, "");
      }
      if (ROOT_BASE.endsWith("/api")) {
        if (raw.startsWith("/api/")) {
          return `${ROOT_BASE}/${raw.slice(5)}`.replace(/\/+$/g, "");
        }
        return `${ROOT_BASE}/${raw.replace(/^\/+/, "")}`.replace(/\/+$/g, "");
      }
      if (raw.startsWith("/")) {
        return `${ROOT_BASE}${raw}`.replace(/\/+$/g, "");
      }
      return `${ROOT_BASE}/${raw}`.replace(/\/+$/g, "");
    },
    [ROOT_BASE]
  );
  const ct = useCallback((key, values = {}) => {
    const template = CHALLENGES_COPY[cl]?.[key] ?? CHALLENGES_COPY.en[key] ?? key;
    let localizedTemplate = template;

    try {
      const appTranslations = i18n?.getResourceBundle?.(cl, "translation") || {};
      if (Object.prototype.hasOwnProperty.call(appTranslations, template)) {
        localizedTemplate = String(appTranslations[template] || template);
      }
    } catch {
      // ignore i18n fallback issues and keep local tab copy
    }

    return interpolateChallengesText(localizedTemplate, values);
  }, [cl, i18n]);
  const tc = (value) => translateChallengeValue(language, value, i18n);
  const translateChallengeText = useCallback(
    async (value) => {
      const rawValue = String(value || "");
      const trimmedValue = rawValue.trim();
      if (!trimmedValue) return rawValue;

      const fallbackValue = translateChallengeValue(language, rawValue, i18n);
      if (
        normalizeRuntimeLanguage(language) === "en" ||
        String(fallbackValue || "").trim() !== trimmedValue
      ) {
        return fallbackValue;
      }

      return translateRuntimeText(rawValue, language);
    },
    [i18n, language]
  );
  const TOURIST_API = useMemo(
    () => normalizeApiBase(apiBase, "/api/tourist"),
    [apiBase, normalizeApiBase]
  );
  const ONBOARDING_API = useMemo(
    () => normalizeApiBase("/api/tourism-onboarding", "/api/tourism-onboarding"),
    [normalizeApiBase]
  );
  const ENTITIES_API = useMemo(
    () => normalizeApiBase("/api/tourism-entities", "/api/tourism-entities"),
    [normalizeApiBase]
  );

  const [activeIncentive, setActiveIncentive] = useState("all");
  const [activeAudience, setActiveAudience] = useState("");
  const [activeCreator, setActiveCreator] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [items, setItems] = useState([]);
  const [dataSource, setDataSource] = useState("tourist");
  const [travelerType, setTravelerType] = useState("tourist");

  // UI States
  const [modal, setModal] = useState({ open: false, mode: "details", challenge: null });
  const [joined, setJoined] = useState(() => new Set());

  // Earn Points State
  const [tasks, setTasks] = useState([]);
  const [passLoading, setPassLoading] = useState(false);
  const [showCamera, setShowCamera] = useState(null);
  const [scanFeedback, setScanFeedback] = useState(null);
  const [verifyCodes, setVerifyCodes] = useState({});

  // Leaderboard State
  const [leaderboardRows, setLeaderboardRows] = useState([]);
  const [leaderboardMe, setLeaderboardMe] = useState(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState("");
  const [winnerInfo, setWinnerInfo] = useState(() => ({})); // { [challengeId]: { meRank, topUserId } }
  const [statusNow, setStatusNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setStatusNow(Date.now()), 60000);
    return () => window.clearInterval(interval);
  }, []);


  const axiosConfig = useMemo(
    () => ({ headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} }),
    [accessToken]
  );

  // --- Challenge time/status helpers ---
  const parseTs = (v) => {
    if (!v) return null;
    // Entity forms save dates as day/month/year (for example, 08/10/2026).
    // JavaScript interprets that as month/day/year in many browsers, which made
    // October challenges appear closed in September.
    const localDateMatch = String(v)
      .trim()
      .match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?)?$/i);
    if (localDateMatch) {
      const [, day, month, year, hour = "0", minute = "0", second = "0", meridiem = ""] = localDateMatch;
      let hours = Number(hour);
      if (meridiem.toLowerCase() === "pm" && hours < 12) hours += 12;
      if (meridiem.toLowerCase() === "am" && hours === 12) hours = 0;
      const local = new Date(Number(year), Number(month) - 1, Number(day), hours, Number(minute), Number(second));
      return Number.isNaN(local.getTime()) ? null : local;
    }
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  const getEffectiveStatus = (c) => {
    const raw = String(c?.status || "").trim();
    const end = parseTs(c?.end_date ?? c?.ends_at ?? c?.endTime ?? c?.end);
    if (end && statusNow >= end.getTime()) return "Closed";
    if (raw) return raw;
    return "Live";
  };

  const isClosed = (c) => getEffectiveStatus(c) === "Closed";

  const getEndAt = (c) => parseTs(c?.end_date ?? c?.ends_at ?? c?.endTime ?? c?.end);

  const formatDateTime = (d) => {
    if (!d) return "";
    try {
      return d.toLocaleString(language, {
        year: "numeric", month: "short", day: "2-digit",
        hour: "2-digit", minute: "2-digit"
      });
    } catch {
      return String(d);
    }
  };

  const formatDeadlineCountdown = (endAt) => {
    if (!endAt) return "";
    const remaining = endAt.getTime() - statusNow;
    if (remaining <= 0) return ct("closed");
    const totalMinutes = Math.floor(remaining / 60000);
    const days = Math.floor(totalMinutes / 1440);
    const hours = Math.floor((totalMinutes % 1440) / 60);
    const minutes = totalMinutes % 60;
    return days > 0 ? `${days}d ${hours}h left` : `${hours}h ${minutes}m left`;
  };


  const INCENTIVE_FILTERS = useMemo(
    () => [
      { key: "all", label: ct("all"), mode: "all" },
      { key: "incentive", label: ct("reward"), mode: "incentive" },
      { key: "non", label: ct("justForFun"), mode: "non" },
    ],
    [cl]
  );

  const AUDIENCE_FILTERS = useMemo(
    () => [
      { key: "tourist", label: ct("touristsOnly"), mode: "tourist" },
      { key: "local", label: ct("localsOnly"), mode: "local" },
      { key: "open", label: ct("forAll"), mode: "open" },
    ],
    [cl]
  );

  const CREATOR_FILTERS = useMemo(
    () => [
      { key: "all", label: ct("all"), mode: "all" },
      { key: "government", label: ct("government"), mode: "government" },
      { key: "cvg", label: ct("cvg"), mode: "cvg" },
      { key: "entity", label: ct("businesses"), mode: "entity" },
    ],
    [cl]
  );

  
  const ensureWinnerInfo = async (challengeId) => {
    if (!challengeId) return null;
    if (winnerInfo[challengeId]) return winnerInfo[challengeId];

    try {
      // small call: top 1 row is enough + 'me' comes back from API
      const { data } = await axios.get(
        `${TOURIST_API}/challenges/${challengeId}/leaderboard?limit=1&offset=0`,
        axiosConfig
      );
      const top = (data?.data || [])[0] || null;
      const me = data?.me || null;
      const info = { meRank: me?.rank ?? null, topUserId: top?.user_id ?? null };
      setWinnerInfo((prev) => ({ ...prev, [challengeId]: info }));
      return info;
    } catch (err) {
      // If we can't load, we fail closed (don't show instructions)
      setWinnerInfo((prev) => ({ ...prev, [challengeId]: { meRank: null, topUserId: null } }));
      return null;
    }
  };

const openModal = async (mode, challenge) => {
    setModal({ open: true, mode, challenge });

    // If prize instructions exist, confirm winner before showing them
    if (mode === "details" && challenge?.prize_collection_instructions) {
      await ensureWinnerInfo(challenge.id);
    }


    // reset per-open states
    setShowCamera(null);
    setScanFeedback(null);
    setVerifyCodes({});

    if (mode === "earn" && isClosed(challenge)) {
      alert(ct("challengeClosedLeaderboard"));
      setModal({ open: true, mode: "details", challenge });
      return;
    }

    if (mode === "leaderboard") {
      setLeaderboardLoading(true);
      setLeaderboardError("");
      setLeaderboardRows([]);
      setLeaderboardMe(null);

      try {
        const { data } = await axios.get(
          `${TOURIST_API}/challenges/${challenge.id}/leaderboard?limit=25&offset=0`,
          axiosConfig
        );

        setLeaderboardRows(data?.data || []);
        setLeaderboardMe(data?.me || null);
        // cache winner info for this challenge
        const top = (data?.data || [])[0] || null;
        const me = data?.me || null;
        setWinnerInfo((prev) => ({ ...prev, [challenge.id]: { meRank: me?.rank ?? null, topUserId: top?.user_id ?? null } }));
      } catch (err) {
        console.error("Failed to fetch leaderboard", err);
        setLeaderboardError(err?.response?.data?.error || err.message || ct("failedToLoadLeaderboard"));
      } finally {
        setLeaderboardLoading(false);
      }
    }
  };

  const closeModal = () => {
    setModal({ open: false, mode: "details", challenge: null });
    setTasks([]);
    setShowCamera(null);
    setScanFeedback(null);
    setVerifyCodes({});

    // leaderboard reset
    setLeaderboardRows([]);
    setLeaderboardMe(null);
    setLeaderboardLoading(false);
    setLeaderboardError("");
  };

  const normalizeMode = (v) => String(v || "").trim().toLowerCase();
  const normalizeTravelerType = (v) => {
    const normalized = normalizeMode(v);
    if (["for all", "all", "everyone", "open"].includes(normalized)) return "for all";
    return ["local", "locals"].includes(normalized) ? "local" : "tourist";
  };
  const normalizeCompetitorType = (v) => {
    const mode = normalizeMode(v);
    if (["tourist_only", "tourists", "tourist"].includes(mode)) return "tourist";
    if (["local_only", "locals", "local"].includes(mode)) return "local";
    return "for all";
  };
  const normalizeCreatorKind = (v) => {
    const mode = normalizeMode(v);
    if (["government", "gov"].includes(mode)) return "government";
    if (mode === "cvg") return "cvg";
    return "entity";
  };
  const getStatusLabel = (c) => {
    const status = getEffectiveStatus(c);
    if (status === "Closed") return ct("closed");
    if (status === "Draft") return ct("draft");
    if (status === "Live") return ct("live");
    return status;
  };
  const getStatusTone = (c) => {
    const status = getStatusLabel(c);
    if (status === "Closed") return { background: "#fee2e2", color: "#991b1b" };
    if (status === "Draft") return { background: "#fef3c7", color: "#92400e" };
    return { background: "#dcfce7", color: "#166534" };
  };
  const getTravelerLabel = (c) => {
    const audience = normalizeTravelerType(c?.traveler_type);
    if (audience === "for all") return ct("all");
    return audience === "local" ? ct("locals") : ct("tourists");
  };
  const getCompetitorLabel = (c) => {
    const mode = normalizeCompetitorType(c?.competitor_type);
    if (mode === "tourist") return ct("touristsCompete");
    if (mode === "local") return ct("localsCompete");
    return ct("openCompetition");
  };
  const normalizeTask = (task, index) => {
    const next = task && typeof task === "object" ? { ...task } : {};
    return {
      ...next,
      id: String(next.id || next.task_id || next.slug || next.key || `task-${index + 1}`),
      title: String(next.title || next.name || next.task || `Task ${index + 1}`).trim(),
      description: String(next.description || next.details || "").trim(),
      qr_payload: String(next.qr_payload || next.qrPayload || "").trim() || null,
      gps_latitude: next.gps_latitude ?? next.gpsLatitude ?? next.latitude ?? null,
      gps_longitude: next.gps_longitude ?? next.gpsLongitude ?? next.longitude ?? null,
      points_assigned: Number(next.points_assigned || 0) || 0,
    };
  };
  const localizeChallengeTask = useCallback(
    async (task, index) => {
      const normalizedTask = normalizeTask(task, index);
      const [title, description] = await Promise.all([
        translateChallengeText(normalizedTask.title),
        translateChallengeText(normalizedTask.description),
      ]);

      return {
        ...normalizedTask,
        title,
        description,
      };
    },
    [translateChallengeText]
  );
  const normalizeChallenge = (challenge, source = "tourist") => ({
    ...(challenge || {}),
    status: (() => {
      const rawStatus = String(challenge?.status || "").trim();
      const creatorEntityId = String(
        challenge?.creator_entity_id ??
        challenge?.creatorEntityId ??
        challenge?.creator_id ??
        ""
      ).trim();

      // Seeded island-wide challenges are imported without a creator id and may arrive as Draft.
      // Promote those records so they can actually display per country.
      if (rawStatus === "Draft" && !creatorEntityId) return "Live";
      return rawStatus;
    })(),
    source,
    details: String(challenge?.details ?? challenge?.description ?? "").trim(),
    country: String(challenge?.country ?? challenge?.region ?? "").trim(),
    prize: String(challenge?.prize ?? challenge?.reward ?? "").trim(),
    start_date: challenge?.start_date ?? challenge?.starts_at ?? null,
    end_date: challenge?.end_date ?? challenge?.ends_at ?? null,
    competitor_type: normalizeCompetitorType(challenge?.competitor_type ?? challenge?.challenge_type),
    traveler_type: normalizeTravelerType(challenge?.traveler_type ?? challenge?.audience),
    tasks: Array.isArray(challenge?.tasks) ? challenge.tasks.map(normalizeTask) : [],
    creator_kind: normalizeCreatorKind(challenge?.created_by_type || challenge?.creator_type || challenge?.owner_type),
    qr_payload: String(challenge?.qr_payload || "").trim() || null,
    gps_latitude: challenge?.gps_latitude ?? null,
    gps_longitude: challenge?.gps_longitude ?? null,
    prize_collection_instructions: String(challenge?.prize_collection_instructions || "").trim() || null,
  });
  const localizeChallengeTaskSync = useCallback(
    (task, index) => {
      const normalizedTask = normalizeTask(task, index);
      return {
        ...normalizedTask,
        title: translateChallengeValue(language, normalizedTask.title, i18n),
        description: translateChallengeValue(language, normalizedTask.description, i18n),
      };
    },
    [i18n, language]
  );
  const localizeChallengeRecordSync = useCallback(
    (challenge) => {
      const normalizedChallenge = normalizeChallenge(challenge, challenge?.source || "tourist");
      return {
        ...normalizedChallenge,
        title: translateChallengeValue(language, normalizedChallenge.title, i18n),
        details: translateChallengeValue(language, normalizedChallenge.details, i18n),
        country: translateChallengeValue(language, normalizedChallenge.country, i18n),
        prize: translateChallengeValue(language, normalizedChallenge.prize, i18n),
        prize_collection_instructions: translateChallengeValue(
          language,
          normalizedChallenge.prize_collection_instructions,
          i18n
        ),
        tasks: (Array.isArray(normalizedChallenge.tasks) ? normalizedChallenge.tasks : []).map((task, index) =>
          localizeChallengeTaskSync(task, index)
        ),
      };
    },
    [i18n, language, localizeChallengeTaskSync]
  );
  const localizeChallengeRecord = useCallback(
    async (challenge) => {
      const normalizedChallenge = normalizeChallenge(challenge, challenge?.source || "tourist");
      const [title, details, country, prize, prizeCollectionInstructions, tasks] = await Promise.all([
        translateChallengeText(normalizedChallenge.title),
        translateChallengeText(normalizedChallenge.details),
        translateChallengeText(normalizedChallenge.country),
        translateChallengeText(normalizedChallenge.prize),
        translateChallengeText(normalizedChallenge.prize_collection_instructions),
        Promise.all(
          (Array.isArray(normalizedChallenge.tasks) ? normalizedChallenge.tasks : []).map((task, index) =>
            localizeChallengeTask(task, index)
          )
        ),
      ]);

      return {
        ...normalizedChallenge,
        title,
        details,
        country,
        prize,
        prize_collection_instructions: prizeCollectionInstructions,
        tasks,
      };
    },
    [localizeChallengeTask, translateChallengeText]
  );
  const loadChallengeTasks = useCallback(
    async (challengeId) => {
      setPassLoading(true);
      try {
        const { data } = await axios.get(`${TOURIST_API}/challenges/${challengeId}/tasks-progress`, axiosConfig);
        const rawTasks = Array.isArray(data?.data) ? data.data : [];
        const immediateTasks = rawTasks.map((task, index) => localizeChallengeTaskSync(task, index));
        setTasks(immediateTasks);

        Promise.all(rawTasks.map((task, index) => localizeChallengeTask(task, index)))
          .then((localizedTasks) => setTasks(localizedTasks))
          .catch(() => {
            // keep immediate localized fallback tasks visible
          });
      } catch (err) {
        console.error(ct("failedToFetchTasks"), err);
      } finally {
        setPassLoading(false);
      }
    },
    [TOURIST_API, axiosConfig, ct, localizeChallengeTask, localizeChallengeTaskSync]
  );
  const normalizeChallenges = (rows, source = "tourist") =>
    (rows || [])
      .map((challenge) => normalizeChallenge(challenge, source))
      // Keep completed challenges visible for their details and leaderboard.
      // Only unpublished drafts should be absent from the public list.
      .filter((challenge) => getEffectiveStatus(challenge) !== "Draft");
  const filterChallengesForCountry = useCallback(
    (rows) => {
      const sourceRows = Array.isArray(rows) ? rows : [];
      if (showAllCountries || !selectedCountryScope) return sourceRows;
      const matchedRows = sourceRows.filter((challenge) => {
        const challengeCountry = normalizeCountryScope(challenge?.country ?? challenge?.region);
        return challengeCountry && challengeCountry === selectedCountryScope;
      });
      // The public endpoint is already requested with the active country.
      // Keep its response if a country alias/format differs locally instead
      // of replacing valid challenges with a misleading empty state.
      return matchedRows.length ? matchedRows : sourceRows;
    },
    [normalizeCountryScope, selectedCountryScope, showAllCountries]
  );
  const fallbackChallenges = useMemo(() => {
    if (!fallbackChallengesProp) return [];

    const sourceRows = Array.isArray(fallbackChallengesProp)
      ? fallbackChallengesProp
      : Object.entries(fallbackChallengesProp).flatMap(([creatorKey, list]) =>
          (Array.isArray(list) ? list : []).map((challenge, index) => ({
            ...challenge,
            creator_kind:
              creatorKey === "government"
                ? "government"
                : creatorKey === "cvg"
                  ? "cvg"
                  : "entity",
            id: challenge?.id || `${creatorKey}-${index + 1}`,
          }))
        );

    return filterChallengesForCountry(
      normalizeChallenges(
        sourceRows.map((challenge, index) => ({
          ...challenge,
          id: challenge?.id || `fallback-${index + 1}`,
          details: challenge?.details ?? challenge?.description ?? "",
          country: challenge?.country ?? challenge?.region ?? "",
          prize: challenge?.prize ?? challenge?.reward ?? "",
          status: challenge?.status || "Live",
          creator_kind:
            challenge?.creator_kind ||
            challenge?.creator_type ||
            challenge?.owner_type ||
            "entity",
          traveler_type:
            challenge?.traveler_type ||
            (String(challenge?.audience || "").toLowerCase().includes("local") ? "local" : "tourist"),
          competitor_type:
            challenge?.competitor_type ||
            challenge?.challenge_type ||
            challenge?.audience ||
            "for all",
          tasks: Array.isArray(challenge?.tasks) ? challenge.tasks : [],
        })),
        "fallback"
      )
    );
  }, [fallbackChallengesProp, filterChallengesForCountry]);

  const getIncentiveMode = (c) => {
    const t = normalizeMode(c.challenge_type || c.type || c.incentive_type);
    if (["incentive", "reward", "rewards"].includes(t)) return "incentive";
    if (["non_incentive", "non-incentive", "fun", "non"].includes(t)) return "non";
    return !!(c.prize && String(c.prize).trim()) || Number(c.reward_value ?? 0) > 0 ? "incentive" : "non";
  };

  const getAudienceMode = (c) => {
    const a = normalizeCompetitorType(c.competitor_type || c.audience_type || c.audience || c.traveler_scope || c.eligibility);
    if (a === "tourist") return "tourist";
    if (a === "local") return "local";
    return "open";
  };

  const canJoinForTraveler = (c) => {
    const travelerAudience = normalizeTravelerType(c?.traveler_type);
    const competitorMode = normalizeCompetitorType(c?.competitor_type);
    if (travelerAudience !== "for all" && travelerAudience !== travelerType) return false;
    if (competitorMode === "for all") return true;
    return competitorMode === travelerType;
  };

  useEffect(() => {
    let mounted = true;

    const loadAll = async () => {
      if (mounted) {
        setLoading(true);
        setLoadError(false);
      }

      if (accessToken) {
        try {
          const { data } = await axios.get(`${ONBOARDING_API}/status`, {
            ...axiosConfig,
            params: showAllCountries ? {} : { country: selectedCountryName },
          });
          if (mounted) setTravelerType(normalizeTravelerType(data?.data?.traveler_type));
        } catch {
          if (mounted) setTravelerType("tourist");
        }
      } else if (mounted) {
        if (mounted) setTravelerType("tourist");
      }

      let loaded = [];
      let source = accessToken ? "tourist" : "public";
      let touristFetchFailed = false;
      let publicFetchFailed = false;
      if (accessToken) {
        try {
          const chRes = await axios.get(`${TOURIST_API}/challenges`, {
            ...axiosConfig,
            params: showAllCountries ? {} : { region: selectedCountryName },
          });
          loaded = filterChallengesForCountry(
            normalizeChallenges(chRes?.data?.data || [], "tourist")
          );
        } catch (err) {
          touristFetchFailed = true;
          console.warn("Primary fetch failed, attempting fallback...");
        }
      }

      if (!loaded.length) {
        try {
          const entRes = await axios.get(`${ENTITIES_API}/challenges/public`, {
            params: showAllCountries ? {} : { country: selectedCountryName },
          });
          loaded = filterChallengesForCountry(
            normalizeChallenges(entRes?.data?.data || [], "public")
          );
          source = "public";
        } catch (err) {
          publicFetchFailed = true;
          console.error("Fallback failed:", err);
        }
      }

      if (!loaded.length && window.location.hostname === "localhost") {
        try {
          const entRes = await axios.get(
            "https://isleai.net/api/tourism-entities/challenges/public",
            { params: showAllCountries ? {} : { country: selectedCountryName } }
          );
          loaded = filterChallengesForCountry(
            normalizeChallenges(entRes?.data?.data || [], "public")
          );
          if (loaded.length) source = "public";
        } catch (err) {
          console.warn("Deployed challenge fallback failed:", err);
        }
      }

      // Local development can still render the signed-in user's challenge cards
      // when the Express API is unavailable. Supabase RLS remains the authority
      // for which rows this browser session is allowed to read.
      if (!loaded.length && accessToken) {
        try {
          const { data: directRows, error: directError } = await supabase
            .schema("tourism_entities")
            .from("entity_challenges")
            .select("*")
            .in("status", ["Live", "Closed", "Draft"])
            .order("created_at", { ascending: false });

          if (directError) throw directError;
          loaded = filterChallengesForCountry(
            normalizeChallenges(directRows || [], "tourist")
          );
          if (loaded.length) source = "tourist";
        } catch (err) {
          console.warn("Direct challenge fetch failed:", err);
        }
      }

      if (!loaded.length && fallbackChallenges.length) {
        loaded = fallbackChallenges;
        source = "fallback";
      }

      if (mounted) {
        setItems(loaded.map((challenge) => localizeChallengeRecordSync(challenge)));
        setDataSource(source);
        setLoadError(!loaded.length && publicFetchFailed && (!accessToken || touristFetchFailed));
      }

      if (loaded.length) {
        Promise.all(loaded.map((challenge) => localizeChallengeRecord(challenge)))
          .then((localized) => {
            if (mounted) setItems(localized);
          })
          .catch(() => {
            // keep immediate localized fallback list visible
          });
      }

      if (accessToken) {
        try {
          const mRes = await axios.get(`${TOURIST_API}/challenge-memberships/mine`, axiosConfig);
          if (mounted) setJoined(new Set((mRes?.data?.data || []).map((r) => r.challenge_id).filter(Boolean)));
        } catch {
          if (mounted) setJoined(new Set());
        }
      } else if (mounted) {
        if (mounted) setJoined(new Set());
      }

      if (mounted) setLoading(false);
    };

    loadAll();
    return () => {
      mounted = false;
    };
  }, [accessToken, axiosConfig, ENTITIES_API, ONBOARDING_API, TOURIST_API, fallbackChallenges, localizeChallengeRecord, localizeChallengeRecordSync, language, selectedCountryName, showAllCountries, filterChallengesForCountry]);

  useEffect(() => {
    if (!modal.open || !modal.challenge?.id) return;
    const nextChallenge = items.find((item) => String(item.id) === String(modal.challenge.id));
    if (nextChallenge) {
      setModal((prev) =>
        prev.open && String(prev.challenge?.id) === String(nextChallenge.id)
          ? { ...prev, challenge: nextChallenge }
          : prev
      );
    }
  }, [items, modal.open, modal.challenge?.id, statusNow]);

  useEffect(() => {
    if (!modal.open) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [modal.open]);

  useEffect(() => {
    if (!modal.open || modal.mode !== "earn" || !modal.challenge?.id || !accessToken) return;
    loadChallengeTasks(modal.challenge.id);
  }, [accessToken, language, loadChallengeTasks, modal.mode, modal.open, modal.challenge?.id]);

  const filteredItems = useMemo(() => {
    const q = String(query || "").trim().toLowerCase();
    return items.filter((c) => {
      const challengeTitle = String(c?.title || "").trim().toLowerCase();
      // Placeholder seed data is intentionally excluded from the public experience.
      if (challengeTitle === "find hidden mural" || challengeTitle === "find hidden murral") return false;
      // Closed challenges remain visible so users can review details and leaderboards.
      const searchableText = `${c.title || ""} ${tc(c.title || "")} ${c.details || ""} ${tc(c.details || "")} ${c.country || ""} ${tc(c.country || "")} ${c.prize || ""} ${tc(c.prize || "")}`.toLowerCase();
      if (q && !searchableText.includes(q)) {
        return false;
      }
      if (activeIncentive !== "all" && getIncentiveMode(c) !== activeIncentive) return false;
      if (activeAudience && getAudienceMode(c) !== activeAudience) return false;
      if (activeCreator !== "all" && c.creator_kind !== activeCreator)
        return false;
      return true;
    });
  }, [items, query, activeIncentive, activeAudience, activeCreator, language, statusNow]);

  const handleAction = async (action, challenge) => {
    if (!accessToken) {
      alert('Sign in to join or leave a challenge.');
      return;
    }
    if (!canJoinForTraveler(challenge)) {
      return alert(
        ct("challengeNotForTraveler", {
          traveler: getTravelerLabel(challenge).toLowerCase(),
          competition: getCompetitorLabel(challenge).toLowerCase(),
        })
      );
    }
    if (isClosed(challenge)) return alert(ct("thisChallengeIsClosed"));

    try {
      const sourceParam = challenge.source || "tourist";
      await axios.post(`${TOURIST_API}/challenges/${challenge.id}/${action}?source=${sourceParam}`, { source: sourceParam }, axiosConfig);
      setJoined((prev) => {
        const next = new Set(prev);
        action === "join" ? next.add(challenge.id) : next.delete(challenge.id);
        return next;
      });
    } catch (err) {
      alert(ct("failedToAction", { action, error: err.response?.data?.error || err.message }));
    }
  };

  const handleFirstPass = async (taskId, qrResult) => {
    const taskDefinition = tasks.find((task) => String(task.id || task.title) === String(taskId));
    const singleQr = taskDefinition?.completion_mode === 'single_qr' || taskDefinition?.requires_second_pass === false;
    const successMessage = ct(singleQr ? 'checkpointCompleted' : 'firstPassSuccessful');
    setScanFeedback(null);
    setPassLoading(true);
    try {
      const pos = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) { reject(new Error(ct('gpsRequired'))); return; }
        navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error(ct('gpsRequired'))),
          { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
      });
      const { data } = await axios.post(
        `${TOURIST_API}/challenges/${modal.challenge.id}/tasks/${taskId}/pass/1`,
        { lat: pos.coords.latitude, lng: pos.coords.longitude, scanned_qr: qrResult },
        { ...axiosConfig, timeout: 45000 }
      );
      setTasks((prev) => prev.map((t) => (String(t.id || t.title) === String(taskId) ? { ...t, pass: data.data } : t)));
      setScanFeedback({ taskId: String(taskId), type: 'success', message: successMessage });
      setShowCamera(null);
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.message || '';
      const distance = String(errorMessage).match(/too far away[\s\S]*?Distance:\s*(\d+)m/i)?.[1];
      if (err.code === 'ECONNABORTED') {
        try {
          const progress = await axios.get(`${TOURIST_API}/challenges/${modal.challenge.id}/tasks-progress`, { ...axiosConfig, timeout: 12000 });
          const rawTasks = Array.isArray(progress.data?.data) ? progress.data.data : [];
          const saved = rawTasks.find((task) => String(task.id || task.title) === String(taskId));
          if (saved?.pass?.first_pass_at || saved?.pass?.status === 'completed') {
            setTasks(rawTasks.map((task, index) => localizeChallengeTaskSync(task, index)));
            setScanFeedback({ taskId: String(taskId), type: 'success', message: successMessage });
            setShowCamera(null);
            return;
          }
        } catch { /* Preserve the original timeout as the visible error. */ }
      }
      const message = distance ? ct('scanTooFar', { distance }) : err.code === 'ECONNABORTED' ? ct('scanVerificationDelayed') : ct('failedGeneric', { error: errorMessage });
      setScanFeedback({ taskId: String(taskId), type: 'error', message });
      throw new Error(message);
    } finally { setPassLoading(false); }
  };

  const handleSecondPass = async (taskId) => {
    const code = verifyCodes[taskId];
    if (!code) return alert(ct("enterSixDigitCode"));

    setPassLoading(true);
    try {
      const { data } = await axios.post(
        `${TOURIST_API}/challenges/${modal.challenge.id}/tasks/${taskId}/pass/2`,
        { code: code.trim() },
        axiosConfig
      );

      setTasks((prev) => prev.map((t) => (String(t.id || t.title) === String(taskId) ? { ...t, pass: data.data } : t)));
      alert(ct("taskCompletedVerified"));
    } catch (err) {
      alert(ct("verificationFailed", { error: err.response?.data?.error || err.message }));
    } finally {
      setPassLoading(false);
    }
  };

  const renderLeaderboardBody = () => {
    const rows = leaderboardRows || [];
    const me = leaderboardMe;

    // ✅ Safely extract your username
    const meName = me?.profile?.username ? `@${me.profile.username}` : (me?.profile?.display_name || ct("you"));

    return (
      <div style={{ ...S.card, maxHeight: "70vh", overflowY: "auto" }}>
        {leaderboardLoading ? (
          <TourismTableSkeleton S={S} rows={5} columns={3} inline />
        ) : leaderboardError ? (
          <div style={{ background: "#fef2f2", border: "1px solid #fecaca", padding: 12, borderRadius: 12 }}>
            <div style={{ fontWeight: 800, color: "#991b1b", marginBottom: 6 }}>{ct("failedToLoadLeaderboard")}</div>
            <div style={{ color: "#991b1b", fontSize: 13 }}>{leaderboardError}</div>
          </div>
        ) : (
          <>
            <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 12, borderRadius: 12, marginBottom: 12 }}>
              <div style={{ ...S.muted, fontSize: 12 }}>{ct("leaderboard")}</div>
              {me ? (
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
                  <div style={{ fontWeight: 800 }}>
                    #{me.rank} • {meName}
                  </div>
                  <div style={{ fontWeight: 800 }}>{me.total_points} {ct("ptsSuffix")}</div>
                </div>
              ) : (
                <div style={{ marginTop: 6, fontSize: 13 }}>{ct("notOnBoardYet", { action: ct("earnPoints").toLowerCase() })}</div>
              )}
            </div>

            <div style={{ border: "1px solid #e2e8f0", borderRadius: 12, overflow: "hidden" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "80px 1fr 120px",
                  background: "#f1f5f9",
                  padding: "10px 12px",
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                <div>{ct("rank")}</div>
                <div>{ct("user")}</div>
                <div style={{ textAlign: "right" }}>{ct("points")}</div>
              </div>

              {rows.length === 0 ? (
                <div style={{ padding: 12, fontSize: 13, color: "#334155" }}>{ct("noScoresYet")}</div>
              ) : (
                rows.map((r) => {
                  // ✅ Safely extract row username
                  const name = r.profile?.username ? `@${r.profile.username}` : (r.profile?.display_name || (r.is_me ? ct("you") : ct("player")));
                  const isMe = !!r.is_me;

                  return (
                    <div
                      key={`${r.user_id}-${r.rank}`}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "80px 1fr 120px",
                        padding: "10px 12px",
                        borderTop: "1px solid #e2e8f0",
                        background: isMe ? "#fef9c3" : "#ffffff",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <div style={{ fontWeight: 800 }}>#{r.rank}</div>

                      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        {r.profile?.avatar_url ? (
                          <img
                            src={r.profile.avatar_url}
                            alt={name}
                            style={{ width: 28, height: 28, borderRadius: 9999, objectFit: "cover" }}
                          />
                        ) : (
                          <div style={{ width: 28, height: 28, borderRadius: 9999, background: "#e2e8f0" }} />
                        )}

                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {name}
                          </div>
                          {isMe && <div style={{ fontSize: 11, color: "#64748b" }}>{ct("thisIsYou")}</div>}
                        </div>
                      </div>

                      <div style={{ textAlign: "right", fontWeight: 800 }}>{r.total_points} {ct("ptsSuffix")}</div>
                    </div>
                  );
                })
              )}
            </div>

            <div style={{ marginTop: 10, ...S.muted, fontSize: 12 }}>
              {ct("sortedByPoints")}
            </div>
          </>
        )}
      </div>
    );
  };

  const renderModalBody = () => {
    const c = modal.challenge;
    if (!c) return null;
    const isJoined = joined.has(c.id);
    const closed = isClosed(c);
    const endAt = parseTs(c.end_date ?? c.ends_at ?? c.endTime ?? c.end);

    if (modal.mode === "details") {
      return (
        <div style={S.modal} className="challenge-details-modal" onClick={(e) => e.stopPropagation()}>
          <div className="challenge-details-modal__header" style={{ display: "flex", justifyContent: "space-between", marginBottom: 15 }}>
            <h3 style={{ margin: 0 }}>{tc(c.title)}</h3>
            <button type="button" style={S.btn} onClick={closeModal}>{ct("close")}</button>
          </div>
          <div style={S.card}>
            {c.image && (
              <img
                src={c.image}
                alt={tc(c.title)}
                style={{ width: "100%", height: 200, objectFit: "cover", borderRadius: 12, marginBottom: 15 }}
              />
            )}
            <p style={{ ...S.muted, fontSize: 14 }}>{tc(c.details || ct("noDetailsProvided"))}</p>
            {c.prize && (
              <div style={{ marginTop: 14, padding: "12px 14px", borderRadius: 14, background: "#fff7ed", border: "1px solid #fed7aa" }}>
                <div style={{ fontWeight: 900, color: "#9a3412" }}>🏆 Prize</div>
                <div style={{ marginTop: 4, color: "#431407", fontWeight: 600 }}>{tc(c.prize)}</div>
              </div>
            )}
            <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
              {c.country && <span style={S.pill}>{tc(c.country)}</span>}
              <span style={S.pill}>{getTravelerLabel(c)}</span>
              <span style={S.pill}>{getCompetitorLabel(c)}</span>
              <span style={S.pill}>{ct("tasksCount", { count: Array.isArray(c.tasks) ? c.tasks.length : 0 })}</span>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{
                padding: "6px 10px",
                borderRadius: 999,
                fontSize: 12,
                ...getStatusTone(c),
                fontWeight: 700
              }}>
                {getStatusLabel(c)}
              </span>
              {c.start_date && (
                <span style={{ ...S.muted, fontSize: 12 }}>{ct("starts")}: {formatDateTime(parseTs(c.start_date))}</span>
              )}
              {endAt && (
                <span style={{ ...S.muted, fontSize: 12 }}>{ct("ends")}: {formatDateTime(endAt)}</span>
              )}
            </div>
            {Array.isArray(c.tasks) && c.tasks.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <div style={{ fontWeight: 800, marginBottom: 8 }}>{ct("challengeTasks")}</div>
                <div style={{ display: "grid", gap: 8 }}>
                  {c.tasks.map((task) => (
                    <div
                      key={task.id}
                      style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 12px", background: "#f8fafc" }}
                    >
                      <div style={{ fontWeight: 700 }}>{tc(task.title)}</div>
                      {task.description && <div style={{ ...S.muted, marginTop: 4 }}>{tc(task.description)}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {closed && winnerInfo?.[c.id]?.meRank === 1 && (
              <div style={{ background: "#dcfce7", border: "1px solid #22c55e", padding: 16, borderRadius: 12, marginTop: 12 }}>
                <div style={{ fontWeight: 900, color: "#166534", marginBottom: 4 }}>🏆 {ct("challengeWon")}</div>
                <div style={{ color: "#15803d", fontSize: 13 }}>
                  {ct("challengeWonSummary", { prize: tc(c.prize) })}
                </div>
              </div>
            )}
            {/* Prize collection instructions are only returned by the API to the winner */}
            {c.prize_collection_instructions && winnerInfo?.[c.id]?.meRank === 1 && (
              <div style={{ ...S.card, marginTop: 12, border: "1px solid rgba(34,197,94,0.25)" }}>
                <div style={{ fontWeight: 800, marginBottom: 6 }}>🏆 {ct("prizeCollection")}</div>
                <div style={{ ...S.muted, whiteSpace: "pre-wrap" }}>{tc(c.prize_collection_instructions)}</div>
              </div>
            )}
            <div className="challenge-details-modal__actions" style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
              {closed ? (
                <div style={{ ...S.muted, fontSize: 13, padding: "8px 10px", borderRadius: 10, background: "rgba(0,0,0,0.04)" }}>
                  {ct("thisChallengeIsClosed")}
                </div>
              ) : !isJoined ? (
                <button style={S.btnPrimary} onClick={() => handleAction("join", c)}>{ct("joinChallenge")}</button>
              ) : (
                <>
                  <button style={{ ...S.btnPrimary, background: "#22c55e", color: "#fff" }} onClick={() => openModal("earn", c)}>
                    {ct("earnPoints")}
                  </button>
                  <button style={S.btn} onClick={() => handleAction("leave", c)}>{ct("leave")}</button>
                </>
              )}

              {/* ✅ optional inside modal too */}
              <button style={S.btn} onClick={() => openModal("leaderboard", c)}>
                {ct("leaderboard")}
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (modal.mode === "leaderboard") {
      return (
        <div style={S.modal} onClick={(e) => e.stopPropagation()}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 15 }}>
            <div>
              <h3 style={{ margin: 0 }}>{ct("leaderboardTitle", { title: tc(c.title) })}</h3>
              {endAt && (
                <div style={{ marginTop: 6, color: "#b91c1c", fontSize: 13, fontWeight: 900 }}>
                  Deadline: {formatDateTime(endAt)} · {formatDeadlineCountdown(endAt)}
                </div>
              )}
            </div>
            <button style={S.btn} onClick={closeModal}>{ct("close")}</button>
          </div>
          {renderLeaderboardBody()}
        </div>
      );
    }

    if (modal.mode === "earn") {
      const allCompleted = tasks.length > 0 && tasks.every((t) => t.pass?.status === "completed");
      const closed = isClosed(c);
      const meRank = winnerInfo?.[c.id]?.meRank ?? null;
      const isWinner = closed && meRank === 1;

      return (
        <div style={S.modal} onClick={(e) => e.stopPropagation()}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 15 }}>
            <h3 style={{ margin: 0 }}>{ct("earnPointsTitle", { title: tc(c.title) })}</h3>
            <button style={S.btn} onClick={closeModal}>{ct("close")}</button>
          </div>

          <div style={{ ...S.card, maxHeight: "70vh", overflowY: "auto" }}>
            {passLoading && tasks.length === 0 ? (
              <TourismTaskListSkeleton S={S} rows={4} inline />
            ) : tasks.length === 0 ? (
              <p style={S.muted}>{ct("noTasksYet")}</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
                {allCompleted && (
                  isWinner ? (
                    <div style={{ background: "#dcfce7", border: "1px solid #22c55e", padding: 20, borderRadius: 12, textAlign: "center" }}>
                      <div style={{ fontSize: 40, marginBottom: 10 }}>🏆</div>
                      <h3 style={{ color: "#166534", margin: "0 0 5px 0" }}>{ct("challengeWon")}</h3>
                      <p style={{ color: "#15803d", margin: 0 }}>{ct("challengeWonCongrats", { prize: tc(c.prize) })}<span style={{ display: "none" }}>
                        Congratulations — you finished <strong>#1</strong>. You unlocked the Grand Prize: <strong>{tc(c.prize)}</strong>
                      </span></p>
                      <p style={{ color: "#166534", margin: "10px 0 0 0", fontSize: 13 }}>{ct("prizeInstructionsAppear")}<span style={{ display: "none" }}>
                        Prize collection instructions will appear in <strong>Details</strong> once the challenge is closed (if you are ranked #1 at the end date).
                      </span></p>
                    </div>
                  ) : (
                    <div style={{ background: "#eff6ff", border: "1px solid #60a5fa", padding: 20, borderRadius: 12, textAlign: "center" }}>
                      <div style={{ fontSize: 40, marginBottom: 10 }}>✅</div>
                      <h3 style={{ color: "#1d4ed8", margin: "0 0 5px 0" }}>{ct("challengeCompleted")}</h3>
                      <p style={{ color: "#1e40af", margin: 0 }}>{ct("greatJobCompleted")}<span style={{ display: "none" }}>
                        Great job — you completed all tasks.
                      </span></p>
                      {!closed && (
                        <p style={{ color: "#1e40af", margin: "10px 0 0 0", fontSize: 13 }}>
                          {ct("rankingsFinalize")}
                        </p>
                      )}
                    </div>
                  )
                )}

                {tasks.map((task, index) => {
                  const currentTaskId = task.id || task.title;
                  const status = task.pass?.status || "pending";
                  const isCameraActive = showCamera === String(currentTaskId);
                  const isSingleQr = task.completion_mode === 'single_qr' || task.requires_second_pass === false;

                  return (
                    <div key={currentTaskId || index} style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: 15 }}>
                      <h4 style={{ margin: "0 0 5px 0" }}>{index + 1}. {tc(task.title)}</h4>
                      <p style={{ ...S.muted, fontSize: 13, margin: "0 0 15px 0" }}>{tc(task.description)}</p>

                      {scanFeedback?.taskId === String(currentTaskId) && (
                        <div role="status" aria-live="polite" style={{ background: scanFeedback.type === "success" ? "#f0fdf4" : "#fef2f2", color: scanFeedback.type === "success" ? "#166534" : "#991b1b", border: `1px solid ${scanFeedback.type === "success" ? "#86efac" : "#fca5a5"}`, padding: 12, borderRadius: 8, marginBottom: 12 }}>
                          {scanFeedback.message}
                        </div>
                      )}

                      {status === "completed" ? (
                        <div style={{ background: "#f0fdf4", color: "#166534", padding: 10, borderRadius: 6, fontSize: 14 }}>
                          {isSingleQr ? ct('checkpointCompleted') : ct("completedVerifiedBy", { name: task.pass.second_pass_approver_name })}
                        </div>
                      ) : status === "1st_pass_complete" ? (
                        <div style={{ background: "#eff6ff", padding: 15, borderRadius: 8 }}>
                          <h5 style={{ margin: "0 0 5px 0", color: "#1d4ed8" }}>{ct("firstPassComplete")}</h5>
                          <p style={{ fontSize: 13, color: "#3b82f6", marginBottom: 10 }}>
                            {ct("askApprover")}
                          </p>
                          <input
                            type="text"
                            placeholder={ct("sixDigitCode")}
                            value={verifyCodes[currentTaskId] || ""}
                            onChange={(e) =>
                              setVerifyCodes((p) => ({ ...p, [currentTaskId]: e.target.value.toUpperCase() }))
                            }
                            style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #bfdbfe", marginBottom: 10, textTransform: "uppercase" }}
                          />
                          <button style={{ ...S.btnPrimary, width: "100%" }} onClick={() => handleSecondPass(currentTaskId)}>
                            {ct("verifySecondPass")}
                          </button>
                        </div>
                      ) : (
                        <div>
                          {isCameraActive ? (
                            <div style={{ borderRadius: 8, overflow: "hidden", border: "2px solid #3b82f6" }}>
                              <PhotoCaptureScan onResult={(value) => handleFirstPass(currentTaskId, value)} />
                              <button style={{ ...S.btn, width: "100%", marginTop: 10 }} onClick={() => setShowCamera(null)}>
                                {ct("cancel")}
                              </button>
                            </div>
                          ) : (
                            <button style={{ ...S.btnPrimary, width: "100%", padding: 10 }} onClick={() => { setScanFeedback(null); setShowCamera(String(currentTaskId)); }}>
                              {ct(isSingleQr ? 'scanCheckpointQr' : 'scanQrFirstPass')}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <section className="challenges-clay">
      <div style={S.card} className="challenge-clay-header">
        <h2 style={S.h2}>{ct("challenges")}</h2>
        <div style={S.muted}>{ct("traveler")}: {travelerType} | {ct("source")}: {dataSource}</div>
      </div>

      {!isMetaSite() && <WanderlustNotifier challenges={items} />}

      <div className="challenge-clay-filter" style={{ margin: "15px 0", display: "flex", gap: 10 }}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={ct("filterPlaceholder")}
          style={{ flex: 1, padding: 10, borderRadius: 12, border: "1px solid #e5e7eb" }}
        />
      </div>

      <div className="challenge-clay-list" style={{ display: "grid", gap: 15 }}>
        {loading ? (
          <TourismListSkeleton S={S} cards={3} inline />
        ) : null}
        {!loading && loadError && items.length === 0 ? (
          <div style={S.card}>
            <div style={S.muted}>{ct("failedToLoadChallenges")}</div>
          </div>
        ) : null}
        {!loading && !loadError && filteredItems.length === 0 ? (
          <div style={S.card}>
            <div style={S.muted}>
              {items.length === 0 && !query && activeIncentive === "all" && !activeAudience && activeCreator === "all"
                ? ct("noChallengesAvailable")
                : ct("noChallengesMatch")}
            </div>
          </div>
        ) : null}
        {filteredItems.map((c) => (
          <div key={c.id} className="challenge-clay-card" style={S.card}>
            <div className="challenge-clay-body" style={{ display: "flex", gap: 15 }}>
              <div className="challenge-clay-image" style={{ width: 100, height: 100, background: "#f1f5f9", borderRadius: 10, overflow: "hidden" }}>
                {c.image ? (
                  <img src={c.image} alt={tc(c.title)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <div style={{ fontSize: 24, textAlign: "center", paddingTop: 30 }}>🏆</div>
                )}
              </div>

              <div className="challenge-clay-content" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div className="challenge-clay-title" style={{ fontWeight: 800 }}>{tc(c.title)}</div>
                  <div className="challenge-clay-details" style={{ ...S.muted, fontSize: 13, marginTop: 4 }}>{tc(c.details || ct("noDetailsProvided"))}</div>
                  <div className="challenge-clay-pills" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                    {c.country && <span style={S.pill}>{tc(c.country)}</span>}
                    <span style={S.pill}>{getTravelerLabel(c)}</span>
                    <span style={S.pill}>{getCompetitorLabel(c)}</span>
                    {Array.isArray(c.tasks) && <span style={S.pill}>{ct("tasksCount", { count: c.tasks.length })}</span>}
                  </div>
                </div>

                <div className="challenge-clay-footer" style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                  <div className="challenge-clay-rewards" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{isClosed(c) && <span style={{ ...S.pill, background: "#fee2e2", color: "#991b1b" }}>{ct("closed")}</span>}</div>

                  <div className="challenge-clay-actions" style={{ display: "flex", gap: 8 }}>
                    <button type="button" className="challenge-action--details" style={S.btn} onClick={() => openModal("details", c)}>{ct("details")}</button>

                    {/* ✅ Leaderboard next to Details */}
                    <button type="button" className="challenge-action--leaderboard" style={S.btn} onClick={() => openModal("leaderboard", c)}>{ct("leaderboard")}</button>

                    {joined.has(c.id) && !isClosed(c) && (
                      <button
                        type="button"
                        className="challenge-action--earn"
                        style={{ ...S.btnPrimary, background: "#22c55e", border: "none", color: "#fff" }}
                        onClick={() => openModal("earn", c)}
                      >
                        {ct("earnPoints")}
                      </button>
                    )}
                  </div>
                </div>
              </div>

            </div>
          </div>
        ))}
      </div>

      {modal.open && createPortal(
        <div style={S.modalBackdrop} className="challenge-details-backdrop" role="dialog" aria-modal="true" aria-label={`${tc(modal.challenge?.title || 'Challenge')} ${modal.mode}`} onClick={closeModal}>
          {renderModalBody()}
        </div>, document.body
      )}
    </section>
  );
}
