// ===== DASH 2D – version 7 : personnages, 2 joueurs, en ligne, et joueurs IA =====
const canvas = document.getElementById("jeu");
const ctx = canvas.getContext("2d");
const W = canvas.width;   // 800
const H = canvas.height;  // 400

const SOL = 350;
const PLAFOND = 60;
const GRAVITE = 0.8;
const GRAVITE_BOULE = 1.1;
const FORCE_SAUT = 14;
const FORCE_SAUT_HAUT = 15.5;   // pouvoir du Sauteur
const FORCE_DOUBLE_SAUT = 12;   // pouvoir de l'Étoile
const FORCE_ANNEAU = 13;
const TAILLE = 40;
const X_J1 = 100;               // position du joueur 1
const X_J2 = 150;               // position du joueur 2 (mode 2 joueurs)

// ===== SAUVEGARDE =====
function lire(cle, defaut) {
  try {
    const v = localStorage.getItem(cle);
    return v === null ? defaut : Number(v);
  } catch (e) { return defaut; }
}
function ecrire(cle, valeur) {
  try { localStorage.setItem(cle, valeur); } catch (e) {}
}
function lireListe(cle, defaut) {
  try {
    const v = localStorage.getItem(cle);
    return v === null ? defaut : v.split(",").filter(x => x !== "").map(Number);
  } catch (e) { return defaut; }
}

let record = lire("dash2d-record", 0);
let etoiles = lire("dash2d-etoiles", 0);                              // ta tirelire ★
let niveauMax = lire("dash2d-niveauMax", lire("dash2d-niveau", 1));   // plus haut niveau débloqué
let niveau = niveauMax;                                               // niveau choisi

// ===== PERSONNAGES (chacun a un pouvoir) =====
const PERSOS = [
  { nom: "Carré",   id: "carre",   prix: 0,   role: "aucun",    court: "Normal",
    pouvoir: "Aucun pouvoir spécial" },
  { nom: "Sauteur", id: "rond",    prix: 0,   role: "saut",     court: "Saute haut",
    pouvoir: "Saute plus haut que les autres" },
  { nom: "Diamant", id: "diamant", prix: 20,  role: "bouclier", court: "Bouclier",
    pouvoir: "Commence toujours avec un bouclier" },
  { nom: "Étoile",  id: "etoile",  prix: 30,  role: "double",   court: "Double saut",
    pouvoir: "Peut sauter une 2e fois en l'air" },
  { nom: "Robot",   id: "robot",   prix: 50,  role: "aimant",   court: "Aimant",
    pouvoir: "Attire les étoiles proches" },
  { nom: "Voleur",  id: "ninja",   prix: 70,  role: "voleur",   court: "Vole des ★",
    pouvoir: "1 étoile = 2 ★ • à 2 : vole 3 ★ en sautant au-dessus de l'autre" },
  { nom: "Roi",     id: "roi",     prix: 120, role: "roi",      court: "★ x5",
    pouvoir: "Chaque étoile vaut 5 ★" }
];
const COULEURS = [
  { nom: "Jaune",       hex: "#ffcc00", prix: 0 },
  { nom: "Bleu",        hex: "#00e5ff", prix: 0 },
  { nom: "Rose",        hex: "#ff4fd8", prix: 10 },
  { nom: "Vert",        hex: "#7cff4f", prix: 10 },
  { nom: "Orange",      hex: "#ff7a1a", prix: 15 },
  { nom: "Blanc",       hex: "#ffffff", prix: 15 },
  { nom: "Violet",      hex: "#a259ff", prix: 25 },
  { nom: "Rouge",       hex: "#ff3355", prix: 25 },
  { nom: "Gris",        hex: "#8a8f98", prix: 40 },
  { nom: "Or",          hex: "#ffd700", prix: 60 },
  { nom: "Arc-en-ciel", hex: "arc",     prix: 100 }
];
// (on garde les mêmes noms de sauvegarde qu'avant, pour ne rien perdre)
let formesAchetees = lireListe("dash2d-formes", [0, 1]);
let couleursAchetees = lireListe("dash2d-couleurs", [0, 1]);
let formeChoisie = lire("dash2d-forme", 0);
let couleurChoisie = lire("dash2d-couleur", 0);
if (!formesAchetees.includes(formeChoisie)) formeChoisie = 0;
if (!couleursAchetees.includes(couleurChoisie)) couleurChoisie = 0;

function couleurDe(i) {
  const c = COULEURS[i].hex;
  return c === "arc" ? `hsl(${(temps * 4) % 360}, 90%, 60%)` : c;
}
const couleurActuelle = () => couleurDe(couleurChoisie);
const formeActuelle = () => PERSOS[formeChoisie].id;

// Combien de ★ vaut une étoile pour ce personnage
const valeurEtoile = perso => PERSOS[perso].role === "roi" ? 5 : PERSOS[perso].role === "voleur" ? 2 : 1;

function sauverBoutique() {
  ecrire("dash2d-etoiles", etoiles);
  ecrire("dash2d-formes", formesAchetees.join(","));
  ecrire("dash2d-couleurs", couleursAchetees.join(","));
  ecrire("dash2d-forme", formeChoisie);
  ecrire("dash2d-couleur", couleurChoisie);
}

let messageBoutique = "", messageTemps = 0;
function direBoutique(texte) { messageBoutique = texte; messageTemps = temps; }

// Acheter ou équiper (rangee 0 = personnages, 1 = couleurs)
function choisirArticle(rangee, i) {
  const liste = rangee === 0 ? PERSOS : COULEURS;
  const achetes = rangee === 0 ? formesAchetees : couleursAchetees;
  const article = liste[i];
  if (!achetes.includes(i)) {
    if (etoiles < article.prix) {
      direBoutique("Il te manque " + (article.prix - etoiles) + " ★ pour " + article.nom);
      son(150, 0.25, "sawtooth", 0.08);
      return;
    }
    etoiles -= article.prix;
    achetes.push(i);
    direBoutique("Bravo ! " + article.nom + " débloqué !" + (rangee === 0 ? " " + article.pouvoir : ""));
    sonVictoire();
  } else {
    direBoutique(article.nom + " équipé" + (rangee === 0 ? " : " + article.pouvoir : ""));
    son(700, 0.1, "triangle", 0.1);
  }
  if (rangee === 0) formeChoisie = i; else couleurChoisie = i;
  sauverBoutique();
}

function changerNiveau(sens) {
  const n = Math.max(1, Math.min(niveauMax, niveau + sens));
  if (n !== niveau) { niveau = n; son(500 + niveau * 40, 0.08, "square", 0.06); }
}

// ===== SONS =====
let audio = null;
let musiqueActive = true;
function initAudio() {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
  } catch (e) {}
}
function son(frequence, duree, type = "square", volume = 0.1, frequenceFin = null) {
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequence, audio.currentTime);
  if (frequenceFin) osc.frequency.exponentialRampToValueAtTime(frequenceFin, audio.currentTime + duree);
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duree);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duree);
}
const sonSaut = () => son(400, 0.15, "square", 0.08, 800);
const sonDoubleSaut = () => son(600, 0.12, "square", 0.07, 1100);
const sonPerdu = () => son(400, 0.6, "sawtooth", 0.15, 60);
const sonPiece = () => { son(988, 0.08, "square", 0.07); setTimeout(() => son(1319, 0.12, "square", 0.07), 70); };
const sonBouclier = () => son(300, 0.3, "sine", 0.15, 900);
const sonBouclierCasse = () => son(900, 0.25, "sine", 0.15, 200);
const sonPortail = () => son(200, 0.4, "sine", 0.12, 1200);
const sonTeleport = () => son(1200, 0.35, "sine", 0.12, 250);
const sonAnneau = () => son(700, 0.12, "triangle", 0.12, 1400);
const sonBoule = () => son(300, 0.1, "square", 0.06, 500);
const sonVictoire = () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => son(f, 0.2, "triangle", 0.15), i * 120));

const MELODIE = [220, 0, 330, 0, 262, 0, 330, 392, 220, 0, 330, 0, 294, 0, 262, 247];
let pasMusique = 0;
function jouerMusique() {
  if (!musiqueActive || temps % 12 !== 0) return;
  const note = MELODIE[pasMusique % MELODIE.length];
  if (note) son(note, 0.18, "triangle", 0.05);
  pasMusique++;
}

// ===== ÉTAT DU JEU =====
// "accueil", "boutique", "duo" (choix des 2 joueurs), "jeu", "perdu" ou "victoire"
let etat = "accueil";
let deuxJoueurs = false;
let joueurs = [];          // 1 ou 2 joueurs
let objets, particules, textes, vitesse, distance, compteur;
let longueurNiveau, arriveePlacee, gen;
let temps = 0, finPartie = 0, nouveauRecord = false, niveauDebloque = false;
let selRangee = 0, selIndex = 0;           // sélection au clavier dans la boutique
let duoPerso = [0, 1], duoCouleur = [0, 1]; // choix du mode 2 joueurs

const joueur = () => joueurs[0];
const points = () => Math.floor(distance / 10) + joueurs[0].bonus;

function creerJoueur(numero, x, perso, couleurIdx) {
  const j = {
    numero, x, perso, couleurIdx,
    y: SOL - TAILLE, vitesseY: 0, auSol: true, angle: 0, sautsRestants: 1,
    inverse: false, bouclier: false, mode: "cube", appuye: false,
    mort: false, reapparition: 0, invincible: 0,
    etoiles: 0,     // ★ gagnées pendant cette partie
    bonus: 0,       // points de score (solo)
    volPause: 0     // pause entre deux vols (Voleur)
  };
  if (PERSOS[perso].role === "bouclier") j.bouclier = true;
  return j;
}

function reinitialiser() {
  if (contreIA) {
    // Toi (J1) + les clones IA, côte à côte
    joueurs = [creerJoueur(1, X_J1, formeChoisie, couleurChoisie)];
    iaEquipe.slice(0, iaNombre).forEach((b, i) => {
      const bot = creerJoueur(i + 2, X_J1 + 50 * (i + 1), b.perso, b.couleur);
      bot.ia = { nom: b.nom, attente: 0 };
      joueurs.push(bot);
    });
  } else if (deuxJoueurs && estHote()) {
    // En ligne : les joueurs de la salle (2 à 4), côte à côte
    joueurs = salle.map((p, i) => creerJoueur(p.numero, X_J1 + 50 * i, p.perso, p.couleur));
  } else if (deuxJoueurs) {
    joueurs = [creerJoueur(1, X_J1, duoPerso[0], duoCouleur[0]),
               creerJoueur(2, X_J2, duoPerso[1], duoCouleur[1])];
  } else {
    joueurs = [creerJoueur(1, X_J1, formeChoisie, couleurChoisie)];
  }
  objets = [];
  particules = [];
  textes = [];
  vitesse = Math.min(7 + niveau, 15);           // niveau 1 = 8, niveau 2 = 9...
  distance = 0;
  compteur = 60;
  longueurNiveau = 1500 + niveau * 500;         // durée du niveau (60 = 1 seconde)
  arriveePlacee = false;
  pasMusique = 0;
  gen = { mode: "cube", inverse: false, restant: 0, cote: false };
}

function nouvellePartie() {
  reinitialiser();
  etat = "jeu";
}

function verifierRecord() {
  nouveauRecord = !deuxJoueurs && points() > record;
  if (nouveauRecord) {
    record = points();
    ecrire("dash2d-record", record);
  }
}

function texteVolant(x, y, texte, couleur) {
  textes.push({ x, y, texte, couleur, vie: 60 });
}

// Un joueur meurt : en solo c'est perdu, à 2 il revient après 1,5 seconde
function mourir(j) {
  if (j.mort || etat !== "jeu") return;
  creerParticules(j.x + TAILLE / 2, j.y + TAILLE / 2, couleurDe(j.couleurIdx), 40, 9);
  sonPerdu();
  if (!deuxJoueurs) {
    j.mort = true;
    etat = "perdu";
    finPartie = temps;
    verifierRecord();
    return;
  }
  j.mort = true;
  j.reapparition = 90;
  const perte = Math.min(3, j.etoiles);
  j.etoiles -= perte;
  if (perte > 0) texteVolant(j.x, j.y, "-" + perte + " ★", "#ff5555");
}

function reapparaitre(j) {
  const autre = joueurs.find(k => k !== j && !k.mort);
  j.mort = false;
  j.mode = autre ? autre.mode : "cube";
  j.inverse = false;
  j.vitesseY = 0;
  j.angle = 0;
  j.y = j.mode === "avion" ? (SOL + PLAFOND) / 2 - TAILLE / 2 : SOL - TAILLE;
  j.auSol = j.mode !== "avion";
  j.invincible = 120;
  if (PERSOS[j.perso].role === "bouclier") j.bouclier = true;
  creerParticules(j.x + TAILLE / 2, j.y + TAILLE / 2, "#ffffff", 15, 4);
}

function gagner() {
  if (etat !== "jeu") return;
  etat = "victoire";
  finPartie = temps;
  sonVictoire();
  for (const j of joueurs) {
    if (!j.mort) creerParticules(j.x + TAILLE / 2, j.y + TAILLE / 2, null, 60, 11);
  }
  verifierRecord();
  // À 2 joueurs, les ★ de la partie vont dans la tirelire à la fin
  if (deuxJoueurs) {
    // (en ligne, chacun garde ses ★ dans sa propre tirelire)
    etoiles += enLigne || contreIA ? joueurs[0].etoiles : joueurs[0].etoiles + joueurs[1].etoiles;
    ecrire("dash2d-etoiles", etoiles);
  }
  // Gagner le niveau N ouvre le niveau N+1 (seulement N+1, pas plus loin)
  niveau++;
  niveauDebloque = niveau > niveauMax;
  if (niveauDebloque) {
    niveauMax = niveau;
    ecrire("dash2d-niveauMax", niveauMax);
  }
}

// Touché par un obstacle : le bouclier protège une fois
function toucher(j, o) {
  if (j.invincible > 0 || j.mort) return;
  if (j.bouclier) {
    j.bouclier = false;
    j.invincible = 60;
    o.detruit = true;
    sonBouclierCasse();
    creerParticules(o.x + o.largeur / 2, j.y + TAILLE / 2, "#4fc3ff", 20, 6);
    return;
  }
  mourir(j);
}

// ===== COMMANDES =====
// numero = 0 (joueur 1) ou 1 (joueur 2)
function action(numero = 0) {
  initAudio();
  if (etat === "accueil") { contreIA = false; deuxJoueurs = false; nouvellePartie(); return; }
  if (etat === "perdu" || etat === "victoire") {
    if (temps - finPartie > 40) nouvellePartie(); // petite pause avant de rejouer
    return;
  }
  if (etat === "jeu") {
    const j = joueurs[numero] || joueurs[0];
    sauter(j);
  }
}

function anneauProche(j) {
  const cx = j.x + TAILLE / 2, cy = j.y + TAILLE / 2;
  return objets.find(o => o.type === "anneau" && !o["utilisePar" + j.numero] &&
    Math.hypot(o.x - cx, o.y - cy) < 48);
}

function sauter(j) {
  if (j.mort) return;
  const sens = j.inverse ? -1 : 1;
  const role = PERSOS[j.perso].role;
  const muet = !!j.ia; // les clones IA sautent sans bruit

  // Mode avion : on monte en restant appuyé (géré dans majJoueur)
  if (j.mode === "avion") return;

  // Anneau jaune : saut en l'air
  const anneau = anneauProche(j);
  if (anneau) {
    anneau["utilisePar" + j.numero] = true;
    anneau.utilise = true;
    j.vitesseY = -FORCE_ANNEAU * sens;
    j.auSol = false;
    j.sautsRestants = role === "double" ? 1 : 0;
    if (!muet) sonAnneau();
    creerParticules(anneau.x, anneau.y, "#ffe14d", 15, 5);
    return;
  }

  // Mode boule : on change de côté (sol <-> plafond)
  if (j.mode === "boule") {
    if (!j.auSol) return;
    j.inverse = !j.inverse;
    j.vitesseY = j.inverse ? -3 : 3;
    j.auSol = false;
    if (!muet) sonBoule();
    return;
  }

  // Mode cube
  if (j.auSol) {
    j.vitesseY = -(role === "saut" ? FORCE_SAUT_HAUT : FORCE_SAUT) * sens;
    j.auSol = false;
    j.sautsRestants = role === "double" ? 1 : 0;
    if (!muet) sonSaut();
  } else if (role === "double" && j.sautsRestants > 0) {
    // Pouvoir de l'Étoile : double saut
    j.vitesseY = -FORCE_DOUBLE_SAUT * sens;
    j.sautsRestants = 0;
    if (!muet) sonDoubleSaut();
    creerParticules(j.x + TAILLE / 2, j.y + TAILLE / 2, "#ffffff", 8, 3);
  }
}

function allerAccueil() {
  etat = "accueil";
  for (const j of joueurs) j.appuye = false;
  if (niveau > niveauMax) niveau = niveauMax;
}
function allerBoutique() {
  etat = "boutique";
  selRangee = 0;
  selIndex = formeChoisie;
  messageBoutique = "";
}
function allerDuo() {
  etat = "duo";
  duoPerso[0] = formeChoisie;
  duoCouleur[0] = couleurChoisie;
  if (duoPerso[1] === duoPerso[0] || !formesAchetees.includes(duoPerso[1])) {
    duoPerso[1] = formesAchetees.find(i => i !== duoPerso[0]) ?? duoPerso[0];
  }
  if (duoCouleur[1] === duoCouleur[0] || !couleursAchetees.includes(duoCouleur[1])) {
    duoCouleur[1] = couleursAchetees.find(i => i !== duoCouleur[0]) ?? duoCouleur[0];
  }
}
// Passe au personnage (ou à la couleur) suivant parmi ceux débloqués
function suivantDuo(numero, sens, couleur = false) {
  const liste = (couleur ? couleursAchetees : formesAchetees).slice().sort((a, b) => a - b);
  const tab = couleur ? duoCouleur : duoPerso;
  const pos = liste.indexOf(tab[numero]);
  tab[numero] = liste[(pos + sens + liste.length) % liste.length];
  son(500 + tab[numero] * 50, 0.08, "square", 0.06);
}
function commencerDuo() {
  contreIA = false;
  deuxJoueurs = true;
  nouvellePartie();
}
function commencerSolo() {
  contreIA = false;
  deuxJoueurs = false;
  nouvellePartie();
}

// Quelle touche pour quel joueur pendant la partie ?
function joueurDeLaTouche(code) {
  if (!deuxJoueurs || enLigne || contreIA) {
    return ["Space", "ArrowUp", "Enter", "KeyW"].includes(code) ? 0 : -1;
  }
  if (code === "Space" || code === "KeyW") return 0;      // joueur 1
  if (code === "ArrowUp" || code === "Enter") return 1;   // joueur 2
  return -1;
}

document.addEventListener("keydown", e => {
  const espace = e.code === "Space" || e.code === "Enter";
  if (e.code === "KeyM") musiqueActive = !musiqueActive;

  if (etat === "enligne") { e.preventDefault(); initAudio(); toucheEnLigne(e); return; }
  if (etat === "ia") { e.preventDefault(); initAudio(); toucheIA(e); return; }

  // Invité en ligne : ses appuis partent chez l'hôte
  if (estInvite()) {
    if (e.code === "Escape" && (etat === "perdu" || etat === "victoire")) { fermerEnLigne(); return; }
    if (["Space", "ArrowUp", "Enter", "KeyW"].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) appuiInvite(true);
    }
    return;
  }

  if (etat === "boutique") {
    e.preventDefault();
    const taille = selRangee === 0 ? PERSOS.length : COULEURS.length;
    if (e.code === "ArrowLeft") selIndex = (selIndex - 1 + taille) % taille;
    if (e.code === "ArrowRight") selIndex = (selIndex + 1) % taille;
    if (e.code === "ArrowUp" || e.code === "ArrowDown") {
      selRangee = 1 - selRangee;
      selIndex = Math.min(selIndex, (selRangee === 0 ? PERSOS.length : COULEURS.length) - 1);
    }
    if (espace && !e.repeat) { initAudio(); choisirArticle(selRangee, selIndex); }
    if (e.code === "Escape" || e.code === "KeyB") allerAccueil();
    return;
  }

  if (etat === "duo") {
    e.preventDefault();
    initAudio();
    if (e.code === "Digit1" || e.code === "Numpad1") suivantDuo(0, 1);
    if (e.code === "Digit2" || e.code === "Numpad2") suivantDuo(1, 1);
    if (espace && !e.repeat) commencerDuo();
    if (e.code === "Escape") allerAccueil();
    return;
  }

  if (etat === "accueil") {
    if (e.code === "ArrowLeft") { initAudio(); changerNiveau(-1); return; }
    if (e.code === "ArrowRight") { initAudio(); changerNiveau(1); return; }
    if (e.code === "KeyB") { initAudio(); allerBoutique(); return; }
    if (e.code === "KeyD") { initAudio(); allerDuo(); return; }
    if (e.code === "KeyL") { initAudio(); allerEnLigne(); return; }
    if (e.code === "KeyI") { initAudio(); allerIA(); return; }
    if ((espace || e.code === "ArrowUp") && !e.repeat) { e.preventDefault(); initAudio(); commencerSolo(); }
    return;
  }

  if ((etat === "perdu" || etat === "victoire") && e.code === "Escape") {
    if (temps - finPartie > 20) { if (enLigne) retourSalon(); else allerAccueil(); }
    return;
  }

  const n = joueurDeLaTouche(e.code);
  if (n >= 0) {
    e.preventDefault();
    if (joueurs[n]) joueurs[n].appuye = true;
    if (!e.repeat) action(n);
  }
});
document.addEventListener("keyup", e => {
  if (estInvite()) {
    if (["Space", "ArrowUp", "Enter", "KeyW"].includes(e.code)) appuiInvite(false);
    return;
  }
  const n = joueurDeLaTouche(e.code);
  if (n >= 0 && joueurs[n]) joueurs[n].appuye = false;
});

// ----- Zones cliquables (souris et écran tactile) -----
const dans = (x, y, z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
const BTN_JOUER = { x: W / 2 - 90, y: 300, w: 180, h: 44 };
const BTN_DUO = { x: 20, y: 300, w: 170, h: 44 };
const BTN_BOUTIQUE = { x: W - 190, y: 300, w: 170, h: 44 };
const BTN_NIV_MOINS = { x: W / 2 - 175, y: 240, w: 80, h: 50 };
const BTN_NIV_PLUS = { x: W / 2 + 95, y: 240, w: 80, h: 50 };
const ZONE_PERSO = { x: W / 2 - 55, y: 140, w: 110, h: 95 };
const BTN_MUSIQUE = { x: W - 170, y: 0, w: 170, h: PLAFOND };
const BTN_MENU = { x: W / 2 - 75, y: 302, w: 150, h: 38 };
const BTN_RETOUR = { x: 20, y: 358, w: 150, h: 34 };
const BTN_COMMENCER = { x: W / 2 - 100, y: 300, w: 200, h: 44 };
const zoneForme = i => ({ x: 49 + i * 102, y: 90, w: 90, h: 90 });
const centreCouleur = i => ({ x: 80 + i * 64, y: 242 });
// Écran 2 joueurs : un panneau par joueur
const panneauDuo = n => ({ x: n === 0 ? 30 : W / 2 + 10, y: 72, w: W / 2 - 40, h: 220 });
const flecheDuo = (n, sens) => {
  const p = panneauDuo(n);
  return { x: sens < 0 ? p.x + 5 : p.x + p.w - 65, y: p.y + 45, w: 60, h: 70 };
};
const zonePersoDuo = n => {
  const p = panneauDuo(n);
  return { x: p.x + p.w / 2 - 45, y: p.y + 35, w: 90, h: 90 };
};

function clicAccueil(x, y) {
  if (dans(x, y, BTN_MUSIQUE)) { musiqueActive = !musiqueActive; return; }
  if (dans(x, y, BTN_NIV_MOINS)) { changerNiveau(-1); return; }
  if (dans(x, y, BTN_NIV_PLUS)) { changerNiveau(1); return; }
  if (dans(x, y, BTN_BOUTIQUE) || dans(x, y, ZONE_PERSO)) { allerBoutique(); return; }
  if (dans(x, y, BTN_DUO)) { allerDuo(); return; }
  if (dans(x, y, BTN_ENLIGNE)) { allerEnLigne(); return; }
  if (dans(x, y, BTN_IA)) { allerIA(); return; }
  commencerSolo(); // n'importe où ailleurs = jouer seul
}

function clicBoutique(x, y) {
  if (dans(x, y, BTN_RETOUR)) { allerAccueil(); return; }
  for (let i = 0; i < PERSOS.length; i++) {
    if (dans(x, y, zoneForme(i))) { selRangee = 0; selIndex = i; choisirArticle(0, i); return; }
  }
  for (let i = 0; i < COULEURS.length; i++) {
    const c = centreCouleur(i);
    if (Math.hypot(x - c.x, y - c.y) < 28) { selRangee = 1; selIndex = i; choisirArticle(1, i); return; }
  }
}

function clicDuo(x, y) {
  if (dans(x, y, BTN_RETOUR)) { allerAccueil(); return; }
  if (dans(x, y, BTN_COMMENCER)) { commencerDuo(); return; }
  for (const n of [0, 1]) {
    if (dans(x, y, flecheDuo(n, -1))) { suivantDuo(n, -1); return; }
    if (dans(x, y, flecheDuo(n, 1))) { suivantDuo(n, 1); return; }
    if (dans(x, y, zonePersoDuo(n))) { suivantDuo(n, 1, true); return; } // touche le perso = couleur
  }
}

const doigts = new Map(); // quel doigt appuie pour quel joueur
canvas.addEventListener("pointerdown", e => {
  e.preventDefault();
  initAudio();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (W / r.width);
  const y = (e.clientY - r.top) * (H / r.height);
  if (etat === "accueil") { clicAccueil(x, y); return; }
  if (etat === "boutique") { clicBoutique(x, y); return; }
  if (etat === "duo") { clicDuo(x, y); return; }
  if (etat === "enligne") { clicEnLigne(x, y); return; }
  if (etat === "ia") { clicIA(x, y); return; }
  if ((etat === "perdu" || etat === "victoire") && dans(x, y, BTN_MENU)) {
    if (estInvite()) fermerEnLigne();
    else if (temps - finPartie > 20) { if (enLigne) retourSalon(); else allerAccueil(); }
    return;
  }
  if (estInvite()) { doigts.set(e.pointerId, -1); appuiInvite(true); return; }
  // À 2 joueurs sur le même écran : moitié gauche = joueur 1, moitié droite = joueur 2
  const n = deuxJoueurs && !enLigne && !contreIA && x > W / 2 ? 1 : 0;
  doigts.set(e.pointerId, n);
  if (joueurs[n]) joueurs[n].appuye = true;
  action(n);
});
function relacherDoigt(e) {
  const n = doigts.get(e.pointerId);
  if (n === -1) appuiInvite(false);
  else if (n !== undefined && joueurs[n]) joueurs[n].appuye = false;
  doigts.delete(e.pointerId);
}
window.addEventListener("pointerup", relacherDoigt);
window.addEventListener("pointercancel", relacherDoigt);
window.addEventListener("blur", () => { for (const j of joueurs) j.appuye = false; doigts.clear(); });

// ===== MODE EN LIGNE (jusqu'à 4 joueurs, chacun sur son appareil) =====
// Le joueur qui crée la partie (l'« hôte ») fait tourner le jeu.
// Les autres (les « invités ») envoient leurs appuis et reçoivent l'image du jeu 30 fois par seconde.
// La connexion passe par PeerJS (WebRTC), directement entre les appareils.
let enLigne = null;
// Hôte  : { role: "hote", peer, code, pret, places: 2 ou 4, amis: [{ conn, numero, perso, couleur, pret }] }
// Invité: { role: "invite", peer, conn, code, connecte, numero, places }
let saisieCode = "";     // code tapé par l'invité
let messageEnLigne = "", messageEnLigneTemps = -999;
let salle = [];          // joueurs de la salle : [{ numero, perso, couleur }]

function direEnLigne(texte) { messageEnLigne = texte; messageEnLigneTemps = temps; }
const monNumero = () => enLigne && enLigne.role === "invite" ? (enLigne.numero || 2) : 1;
const estInvite = () => !!(enLigne && enLigne.role === "invite");
const estHote = () => !!(enLigne && enLigne.role === "hote");
const nomJoueur = j => j.ia ? j.ia.nom : contreIA ? "Toi"
  : enLigne ? (j.numero === monNumero() ? "Toi" : "J" + j.numero) : "J" + j.numero;
// Connecté avec au moins un autre joueur ?
const enLigneConnecte = () => !!(enLigne && (estHote() ? enLigne.amis.some(a => a.pret) : enLigne.connecte));

function enLignePossible() {
  if (typeof Peer === "undefined" || typeof RTCPeerConnection === "undefined") {
    direEnLigne("Le mode en ligne ne marche pas ici. Ouvre le jeu depuis GitHub Pages, ton site ou le zip.");
    return false;
  }
  return true;
}

function allerEnLigne() {
  etat = "enligne";
  saisieCode = "";
}

// Hôte : envoie à tous les invités • Invité : envoie à l'hôte
function envoyer(message) {
  if (!enLigne) return;
  if (estHote()) {
    for (const a of enLigne.amis) if (a.pret) { try { a.conn.send(message); } catch (e) {} }
  } else if (enLigne.conn && enLigne.connecte) {
    try { enLigne.conn.send(message); } catch (e) {}
  }
}

function fermerEnLigne(raison) {
  if (enLigne) {
    try { enLigne.conn && enLigne.conn.close(); } catch (e) {}
    for (const a of enLigne.amis || []) { try { a.conn.close(); } catch (e) {} }
    try { enLigne.peer && enLigne.peer.destroy(); } catch (e) {}
  }
  enLigne = null;
  salle = [];
  deuxJoueurs = false;
  etat = "accueil";
  if (niveau > niveauMax) niveau = niveauMax;
  reinitialiser();
  if (raison) direEnLigne(raison);
}

// Hôte : la liste des joueurs de la salle, envoyée à tout le monde
function majSalle() {
  salle = [{ numero: 1, perso: formeChoisie, couleur: couleurChoisie }]
    .concat(enLigne.amis.filter(a => a.pret).map(a => ({ numero: a.numero, perso: a.perso, couleur: a.couleur })))
    .sort((a, b) => a.numero - b.numero);
  envoyer({ t: "salle", salle, niveau, places: enLigne.places });
}

// ----- Créer une partie (hôte) -----
function creerPartie(places) {
  if (!enLignePossible()) return;
  const code = String(1000 + Math.floor(Math.random() * 9000));
  const peer = new Peer("dash2d-" + code, { debug: 0 });
  enLigne = { role: "hote", peer, code, pret: false, places, amis: [] };
  salle = [{ numero: 1, perso: formeChoisie, couleur: couleurChoisie }];
  peer.on("open", () => { if (enLigne) enLigne.pret = true; });
  peer.on("connection", conn => {
    if (!enLigne) return;
    // Partie complète, ou déjà commencée ?
    if (enLigne.amis.length >= enLigne.places - 1 || etat !== "enligne") {
      conn.on("open", () => {
        try { conn.send({ t: "refus", raison: etat !== "enligne" ? "La partie a déjà commencé." : "La partie est complète." }); } catch (e) {}
        setTimeout(() => { try { conn.close(); } catch (e) {} }, 500);
      });
      return;
    }
    // Premier numéro libre : 2, 3 ou 4
    let numero = 2;
    while (enLigne.amis.some(a => a.numero === numero)) numero++;
    const ami = { conn, numero, perso: 0, couleur: 1, pret: false };
    enLigne.amis.push(ami);
    conn.on("open", () => {
      ami.pret = true;
      try { conn.send({ t: "bienvenue", numero, places: enLigne.places }); } catch (e) {}
      son(660, 0.1, "triangle", 0.12);
      setTimeout(() => son(990, 0.15, "triangle", 0.12), 100);
      majSalle();
    });
    conn.on("data", m => recevoirHote(ami, m));
    const depart = () => amiParti(ami);
    conn.on("close", depart);
    conn.on("error", depart);
  });
  peer.on("error", err => {
    if (!enLigne) return;
    if (err.type === "unavailable-id") { fermerEnLigne(); allerEnLigne(); creerPartie(places); return; }
    if (["network", "server-error", "socket-error", "socket-closed", "browser-incompatible", "ssl-unavailable"].includes(err.type)) {
      fermerEnLigne("Erreur de connexion (" + err.type + "). Vérifie internet et réessaie.");
      etat = "enligne";
    }
  });
}

function amiParti(ami) {
  if (!enLigne || !estHote() || !enLigne.amis.includes(ami)) return;
  enLigne.amis = enLigne.amis.filter(a => a !== ami);
  direEnLigne("Le joueur J" + ami.numero + " est parti.");
  const j = joueurs.find(k => k.numero === ami.numero);
  if (j && etat !== "enligne") { j.mort = true; j.parti = true; } // il disparaît de la partie
  majSalle();
  if (!enLigne.amis.length && etat !== "enligne") retourSalon(); // plus personne : retour au salon
}

// ----- Rejoindre une partie (invité) -----
function rejoindrePartie(code) {
  if (!enLignePossible()) return;
  if (code.length !== 4) { direEnLigne("Le code doit avoir 4 chiffres."); return; }
  const peer = new Peer(undefined, { debug: 0 });
  enLigne = { role: "invite", peer, conn: null, code, connecte: false, numero: 0, places: 2 };
  peer.on("open", () => {
    if (!enLigne) return;
    const conn = peer.connect("dash2d-" + code, { serialization: "json", reliable: true });
    enLigne.conn = conn;
    conn.on("open", () => {
      if (!enLigne) return;
      enLigne.connecte = true;
      envoyer({ t: "salut", perso: formeChoisie, couleur: couleurChoisie });
    });
    conn.on("data", recevoirInvite);
    conn.on("close", () => { if (enLigne) fermerEnLigne("La partie est terminée : l'hôte est parti."); });
    conn.on("error", () => { if (enLigne) fermerEnLigne("La connexion a été coupée."); });
  });
  peer.on("error", err => {
    if (!enLigne) return;
    const texte = err.type === "peer-unavailable"
      ? "Code " + code + " introuvable. Vérifie le code avec ton ami."
      : "Erreur de connexion (" + err.type + "). Vérifie internet et réessaie.";
    fermerEnLigne(texte);
    etat = "enligne";
  });
}

function commencerEnLigne() {
  if (!estHote() || !enLigneConnecte()) return;
  contreIA = false;
  deuxJoueurs = true;
  majSalle();
  nouvellePartie(); // reinitialiser() place tout le monde grâce à la salle
}

// L'hôte revient au salon (tout le monde reste connecté)
function retourSalon() {
  etat = "enligne";
  for (const j of joueurs) j.appuye = false;
  if (niveau > niveauMax) niveau = niveauMax;
  envoyer({ t: "salon", niveau });
  majSalle();
}

// ----- Messages reçus par l'hôte -----
function recevoirHote(ami, m) {
  if (!m || !enLigne) return;
  if (m.t === "salut") {
    ami.perso = m.perso;
    ami.couleur = m.couleur;
    majSalle();
    return;
  }
  if (m.t === "appui") {
    const i = joueurs.findIndex(j => j.numero === ami.numero);
    if (i < 0) return;
    joueurs[i].appuye = !!m.v;
    if (m.v && (etat === "jeu" || etat === "perdu" || etat === "victoire")) action(i);
  }
}

// ----- Messages reçus par un invité -----
function recevoirInvite(m) {
  if (!m || !enLigne) return;
  if (m.t === "bienvenue") { enLigne.numero = m.numero; enLigne.places = m.places; return; }
  if (m.t === "refus") { fermerEnLigne(m.raison); etat = "enligne"; return; }
  if (m.t === "salle") { salle = m.salle; niveau = m.niveau; enLigne.places = m.places; return; }
  if (m.t === "salon") { etat = "enligne"; niveau = m.niveau; return; }
  if (m.t === "image") appliquerImage(m);
}

// L'hôte envoie l'image du jeu
function envoyerImage() {
  envoyer({
    t: "image", etat, niveau, distance, longueurNiveau, niveauDebloque,
    joueurs: joueurs.map(j => ({
      numero: j.numero, x: j.x, y: j.y, angle: j.angle, mode: j.mode, inverse: j.inverse,
      mort: j.mort, parti: j.parti, invincible: j.invincible, bouclier: j.bouclier, etoiles: j.etoiles,
      perso: j.perso, couleurIdx: j.couleurIdx, appuye: j.appuye
    })),
    objets,
    textes
  });
}

// L'invité affiche l'image reçue
function appliquerImage(m) {
  const ancienEtat = etat;
  const anciens = joueurs;
  deuxJoueurs = true;
  etat = m.etat;
  niveau = m.niveau;
  distance = m.distance;
  longueurNiveau = m.longueurNiveau;
  niveauDebloque = m.niveauDebloque;
  objets = m.objets || [];
  textes = m.textes || [];
  joueurs = m.joueurs;
  nouveauRecord = false;

  // Effets locaux : explosion quand un joueur tombe, flammes de l'avion
  joueurs.forEach((j, i) => {
    const avant = anciens[i];
    if (!avant || avant.numero !== j.numero) return;
    if (j.mort && !avant.mort && !j.parti) {
      creerParticules(j.x + TAILLE / 2, j.y + TAILLE / 2, couleurDe(j.couleurIdx), 40, 9);
      sonPerdu();
    }
    if (j.mode === "avion" && j.appuye && temps % 3 === 0) {
      particules.push({ x: j.x - 2, y: j.y + TAILLE / 2 + 4, vx: -4, vy: 0, vie: 18, taille: 5, couleur: "#ff7a1a" });
    }
  });

  // Fin du parcours : chacun met ses ★ dans sa propre tirelire
  if (etat === "victoire" && ancienEtat !== "victoire") {
    finPartie = temps;
    sonVictoire();
    for (const j of joueurs) if (!j.parti) creerParticules(j.x + TAILLE / 2, j.y + TAILLE / 2, null, 60, 11);
    const moi = joueurs.find(j => j.numero === monNumero());
    if (moi) { etoiles += moi.etoiles; ecrire("dash2d-etoiles", etoiles); }
  }
  if (etat !== "victoire" && etat !== "perdu") finPartie = temps;
}

// L'invité appuie ou relâche
function appuiInvite(v) {
  envoyer({ t: "appui", v });
  if (v && etat === "jeu") {
    const moi = joueurs.find(j => j.numero === monNumero());
    if (moi && !moi.mort && moi.mode === "cube") sonSaut();
  }
}

// ----- Écran « En ligne » -----
const BTN_ENLIGNE = { x: 20, y: 248, w: 170, h: 44 };
const BTN_CREER2 = { x: W / 2 - 320, y: 150, w: 200, h: 60 };
const BTN_CREER4 = { x: W / 2 - 100, y: 150, w: 200, h: 60 };
const BTN_REJOINDRE = { x: W / 2 + 120, y: 150, w: 200, h: 60 };
const BTN_LANCER = { x: W / 2 - 100, y: 300, w: 200, h: 44 };
const TOUCHES_PAVE = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"];
const zonePave = i => ({ x: W / 2 - 93 + (i % 3) * 64, y: 138 + Math.floor(i / 3) * 50, w: 58, h: 44 });

function toucheCode(t) {
  if (enLigne && enLigne.peer) return; // connexion en cours
  if (t === "⌫") saisieCode = saisieCode.slice(0, -1);
  else if (t === "OK") rejoindrePartie(saisieCode);
  else if (saisieCode.length < 4) saisieCode += t;
  son(500, 0.05, "square", 0.05);
}

function debutSaisie() {
  enLigne = { role: "invite", saisie: true, connecte: false };
  saisieCode = "";
}

function clicEnLigne(x, y) {
  if (dans(x, y, BTN_RETOUR)) { fermerEnLigne(); return; }
  if (!enLigne) {
    if (dans(x, y, BTN_CREER2)) { creerPartie(2); return; }
    if (dans(x, y, BTN_CREER4)) { creerPartie(4); return; }
    if (dans(x, y, BTN_REJOINDRE)) { debutSaisie(); return; }
    return;
  }
  if (estInvite() && !enLigne.peer) {
    for (let i = 0; i < TOUCHES_PAVE.length; i++) {
      if (dans(x, y, zonePave(i))) { toucheCode(TOUCHES_PAVE[i]); return; }
    }
    return;
  }
  if (estHote() && enLigneConnecte()) {
    if (dans(x, y, BTN_NIV_MOINS)) { changerNiveau(-1); majSalle(); return; }
    if (dans(x, y, BTN_NIV_PLUS)) { changerNiveau(1); majSalle(); return; }
    if (dans(x, y, BTN_LANCER)) { commencerEnLigne(); return; }
  }
}

function toucheEnLigne(e) {
  const code = e.code;
  if (code === "Escape") { fermerEnLigne(); return; }
  if (!enLigne) {
    if (code === "Digit2" || code === "Numpad2" || code === "KeyC") creerPartie(2);
    if (code === "Digit4" || code === "Numpad4") creerPartie(4);
    if (code === "KeyR") debutSaisie();
    return;
  }
  if (estInvite() && !enLigne.peer) {
    const chiffre = code.startsWith("Digit") ? code.slice(5) : code.startsWith("Numpad") ? code.slice(6) : "";
    if (/^[0-9]$/.test(chiffre)) toucheCode(chiffre);
    if (code === "Backspace") toucheCode("⌫");
    if (code === "Enter" || code === "NumpadEnter") toucheCode("OK");
    return;
  }
  if (estHote() && enLigneConnecte()) {
    if (code === "ArrowLeft") { changerNiveau(-1); majSalle(); }
    if (code === "ArrowRight") { changerNiveau(1); majSalle(); }
    if ((code === "Space" || code === "Enter") && !e.repeat) commencerEnLigne();
  }
}

function dessinerEnLigne() {
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 28px Arial";
  ctx.fillText("EN LIGNE", W / 2, 38);
  ctx.font = "12px Arial";
  ctx.fillText("Chacun joue sur son appareil, sur le même parcours, en même temps (2 à 4 joueurs).", W / 2, 54);

  if (!enLigne) {
    ctx.font = "16px Arial";
    ctx.fillText("Crée une salle (2 ou 4 joueurs) et donne le code aux autres.", W / 2, 110);
    dessinerBouton(BTN_CREER2, "CRÉER À 2 (2)", "#2e9e44");
    dessinerBouton(BTN_CREER4, "CRÉER À 4 (4)", "#1e7a34");
    dessinerBouton(BTN_REJOINDRE, "REJOINDRE (R)", "#1f6fb2");
    ctx.fillStyle = "#fff";
    ctx.font = "13px Arial";
    ctx.fillText("Il faut internet sur tous les appareils.", W / 2, 250);
  }
  else if (estInvite() && !enLigne.connecte) {
    ctx.font = "18px Arial";
    ctx.fillText(enLigne.peer ? "Connexion à la partie " + enLigne.code + "…" : "Tape le code de ton ami :", W / 2, 90);
    ctx.fillStyle = "#ffd700";
    ctx.font = "bold 40px Arial";
    ctx.fillText((saisieCode + "____").slice(0, 4).split("").join(" "), W / 2, 128);
    if (!enLigne.peer) {
      TOUCHES_PAVE.forEach((t, i) => dessinerBouton(zonePave(i), t, t === "OK" ? "#2e9e44" : "#333"));
    }
  }
  else {
    // Salle : le code + les places (remplies ou en attente)
    const places = enLigne.places || 2;
    if (estHote()) {
      ctx.fillStyle = "#fff";
      ctx.font = "16px Arial";
      ctx.fillText(enLigne.pret ? "Code de la salle :" : "Préparation du code…", W / 2 - 60, 88);
      if (enLigne.pret) {
        ctx.fillStyle = "#ffd700";
        ctx.font = "bold 34px Arial";
        ctx.textAlign = "left";
        ctx.fillText(enLigne.code, W / 2 + 20, 92);
        ctx.textAlign = "center";
      }
    } else {
      ctx.fillStyle = "#7cff4f";
      ctx.font = "bold 18px Arial";
      ctx.fillText("✓ Connecté à la salle " + enLigne.code, W / 2, 88);
    }
    const largeur = W / places;
    for (let i = 0; i < places; i++) {
      const cx = largeur * (i + 0.5);
      const p = salle.find(s => s.numero === i + 1);
      if (p) {
        const moi = p.numero === monNumero();
        ctx.fillStyle = couleurDe(p.couleur);
        ctx.font = "bold 15px Arial";
        ctx.fillText((moi ? "TOI" : "J" + p.numero) + (p.numero === 1 ? " (hôte)" : ""), cx, 118);
        const rebond = Math.abs(Math.sin(temps * 0.08 + i)) * 8;
        dessinerPerso(cx, 163 - rebond, 44, 0, PERSOS[p.perso].id, couleurDe(p.couleur));
        ctx.fillStyle = "#fff";
        ctx.font = "bold 14px Arial";
        ctx.fillText(PERSOS[p.perso].nom, cx, 210);
        ctx.fillStyle = "#ffd700";
        ctx.font = "11px Arial";
        ctx.fillText(PERSOS[p.perso].court, cx, 226, largeur - 10);
      } else {
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 28, 135, 56, 56);
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.font = "13px Arial";
        ctx.fillText("J" + (i + 1) + " : en attente" + ".".repeat(1 + Math.floor(temps / 20) % 3), cx, 215);
      }
    }
    ctx.fillStyle = "#fff";
    ctx.font = "bold 22px Arial";
    ctx.fillText("Niveau " + niveau, W / 2, 275);
    if (estHote()) {
      ctx.font = "bold 30px Arial";
      ctx.fillText("◀", W / 2 - 135, 280);
      ctx.fillText("▶", W / 2 + 135, 280);
      if (enLigneConnecte()) dessinerBouton(BTN_LANCER, "▶ LANCER (" + salle.length + "/" + places + ")", "#2e9e44");
      else {
        ctx.font = "15px Arial";
        ctx.fillText("Attends qu'au moins un ami rejoigne avec le code…", W / 2, 322);
      }
    } else {
      ctx.font = "15px Arial";
      ctx.fillText("En attente que l'hôte lance la partie" + ".".repeat(1 + Math.floor(temps / 20) % 3), W / 2, 322);
    }
  }

  dessinerBouton(BTN_RETOUR, "◀ QUITTER", "#444");
  ctx.textAlign = "center";
  if (messageEnLigne && temps - messageEnLigneTemps < 300) {
    ctx.fillStyle = "#ff9f9f";
    ctx.font = "bold 13px Arial";
    ctx.fillText(messageEnLigne, W / 2 + 90, 380, W - 220);
  } else {
    ctx.fillStyle = "#fff";
    ctx.font = "13px Arial";
    ctx.fillText("Tu joues avec ton personnage équipé dans la boutique", W / 2 + 80, 380);
  }
  ctx.textAlign = "left";
}

// ===== JOUEURS IA (des clones qui jouent comme toi) =====
// Chaque clone « regarde » devant lui : il imagine ce qui arrive s'il saute
// maintenant ou s'il ne saute pas, et choisit ce qui le garde en vie.
let contreIA = false;
let iaNombre = 2;          // 1 à 3 clones
let iaNiveau = 1;          // 0 = Facile, 1 = Moyen, 2 = Fort
let iaEquipe = [];         // [{ nom, perso, couleur }]
const NOMS_IA = ["Karim", "Lina", "Omar", "Sara", "Yassine", "Nora"];
const NIVEAUX_IA = [
  { nom: "Facile", delai: 10, erreur: 0.15, bruitAvion: 40, couleur: "#2e9e44" },
  { nom: "Moyen",  delai: 3,  erreur: 0.03, bruitAvion: 15, couleur: "#b8860b" },
  { nom: "Fort",   delai: 0,  erreur: 0,    bruitAvion: 6,  couleur: "#c0392b" }
];

// Tire au hasard les clones (au moins un Voleur, pour qu'il y ait des attaques)
function tirerEquipeIA() {
  const noms = NOMS_IA.slice().sort(() => Math.random() - 0.5);
  const couleursLibres = COULEURS.map((c, i) => i).filter(i => i !== couleurChoisie)
    .sort(() => Math.random() - 0.5);
  iaEquipe = [];
  for (let i = 0; i < 3; i++) {
    iaEquipe.push({ nom: noms[i], perso: Math.floor(Math.random() * PERSOS.length), couleur: couleursLibres[i] });
  }
  const voleur = PERSOS.findIndex(p => p.role === "voleur");
  if (!iaEquipe.slice(0, iaNombre).some(b => b.perso === voleur)) {
    iaEquipe[Math.floor(Math.random() * iaNombre)].perso = voleur;
  }
}

function allerIA() {
  etat = "ia";
  tirerEquipeIA();
}

function commencerIA() {
  contreIA = true;
  deuxJoueurs = true; // mode à plusieurs (réapparition, tableau des ★...)
  nouvellePartie();
}

// Imagine le futur du clone : à quelle image il meurt (ou horizon + 1 s'il survit)
// sauterA = image où il appuie (0 = maintenant, -1 = jamais)
function simuler(j, sauterA, horizon) {
  let y = j.y, vy = j.vitesseY, auSol = j.auSol, inv = j.inverse;
  const mode = j.mode;
  const force = PERSOS[j.perso].role === "saut" ? FORCE_SAUT_HAUT : FORCE_SAUT;
  for (let t = 1; t <= horizon; t++) {
    if (t - 1 === sauterA && auSol) {
      if (mode === "cube") { vy = -force * (inv ? -1 : 1); auSol = false; }
      if (mode === "boule") { inv = !inv; vy = inv ? -3 : 3; auSol = false; }
    }
    const ancienY = y;
    const g = mode === "boule" ? GRAVITE_BOULE : GRAVITE;
    vy += g * (inv ? -1 : 1);
    y += vy;
    auSol = false;
    if (!inv && y + TAILLE >= SOL) { y = SOL - TAILLE; vy = 0; auSol = true; }
    if (inv && y <= PLAFOND) { y = PLAFOND; vy = 0; auSol = true; }
    if (y < PLAFOND) { y = PLAFOND; if (vy < 0) vy = 0; }
    if (y + TAILLE > SOL) { y = SOL - TAILLE; if (vy > 0) vy = 0; }

    const decalage = vitesse * (t - 1); // les obstacles avancent pendant ce temps
    for (const o of objets) {
      if (o.detruit || o.ramasse) continue;
      const ox = o.x - decalage;
      if (o.type === "bloc") {
        if (!(j.x + TAILLE > ox + 2 && j.x < ox + o.largeur - 2)) continue;
        const ab = ancienY + TAILLE, b = y + TAILLE;
        if (!inv && vy >= 0 && ab <= o.y + 12 && b >= o.y) { y = o.y - TAILLE; vy = 0; auSol = true; }
        else if (b > o.y + 12 && y < o.y + o.hauteur) return t;
      } else if (o.type === "pic") {
        if (!(j.x + TAILLE - 8 > ox + 8 && j.x + 8 < ox + o.largeur - 8)) continue;
        if (!o.enHaut && y + TAILLE > SOL - o.hauteur + 8) return t;
        if (o.enHaut && y < PLAFOND + o.hauteur - 8) return t;
      } else if ((o.type === "portail" || o.type === "portailMode" || o.type === "teleport") &&
                 !o["utilisePar" + j.numero] && ox < j.x + TAILLE / 2) {
        return horizon + 1; // après un portail, le clone ne prévoit plus
      }
    }
  }
  return horizon + 1;
}

// Quelqu'un à voler juste à côté ? (pouvoir du Voleur)
function victimeProche(v) {
  return joueurs.some(k => k !== v && !k.mort && k.etoiles > 0 &&
    Math.abs((v.x + TAILLE / 2) - (k.x + TAILLE / 2)) < 70);
}

// Le « cerveau » d'un clone, appelé à chaque image
function cerveauIA(j) {
  const ia = j.ia;
  const reglage = NIVEAUX_IA[iaNiveau];

  // Avion : viser le milieu du prochain passage
  if (j.mode === "avion") {
    const colonnes = objets.filter(o => o.type === "bloc" && o.x + o.largeur > j.x - 5)
      .sort((a, b) => a.x - b.x);
    let cible = (SOL + PLAFOND) / 2;
    if (colonnes.length >= 2) {
      const a = colonnes[0];
      const b = colonnes.find(o => o !== a && Math.abs(o.x - a.x) < 5);
      if (b) {
        const haut = a.y < b.y ? a : b, bas = a.y < b.y ? b : a;
        cible = (haut.y + haut.hauteur + bas.y) / 2;
      }
    }
    const bruit = reglage.bruitAvion * Math.sin(temps * 0.05 + j.numero * 2);
    j.appuye = j.y + TAILLE / 2 > cible + bruit;
    return;
  }
  j.appuye = false;

  // Un saut prévu un peu en retard (temps de réaction)
  if (ia.attente > 0) {
    ia.attente--;
    if (ia.attente === 0) sauter(j);
    return;
  }

  const H = 50;
  let raison = null;
  if (!j.auSol && anneauProche(j)) {
    if (simuler(j, -1, H) <= H) raison = "anneau";
  } else if (j.auSol) {
    const sans = simuler(j, -1, H);
    if (sans <= H) {
      const avec = simuler(j, 0, H);
      if (avec > H || sans <= 3) raison = "danger";
    } else if (PERSOS[j.perso].role === "voleur" && j.mode === "cube" && j.volPause === 0 &&
               victimeProche(j) && simuler(j, 0, H) > H) {
      raison = "attaque"; // le Voleur saute pour voler des ★
    }
  }
  if (!raison) return;

  if (raison !== "attaque" && Math.random() < reglage.erreur) {
    ia.attente = reglage.delai + 8; // il hésite trop longtemps…
    return;
  }
  const d = Math.floor(Math.random() * (reglage.delai + 1));
  if (d === 0) sauter(j); else ia.attente = d;
}

// ----- Écran « Contre l'IA » -----
const BTN_IA = { x: W - 190, y: 248, w: 170, h: 44 };
const BTN_IA_MOINS = { x: W / 2 - 150, y: 246, w: 50, h: 40 };
const BTN_IA_PLUS = { x: W / 2 + 100, y: 246, w: 50, h: 40 };
const BTN_TIRAGE = { x: W - 190, y: 358, w: 170, h: 34 };
const boutonNiveauIA = i => ({ x: W / 2 - 240 + i * 165, y: 300, w: 150, h: 40 });
const BTN_IA_GO = { x: W / 2 - 100, y: 352, w: 200, h: 42 };

function clicIA(x, y) {
  if (dans(x, y, BTN_RETOUR)) { allerAccueil(); return; }
  if (dans(x, y, BTN_TIRAGE)) { tirerEquipeIA(); son(600, 0.08, "square", 0.06); return; }
  if (dans(x, y, BTN_IA_MOINS)) { changerNombreIA(-1); return; }
  if (dans(x, y, BTN_IA_PLUS)) { changerNombreIA(1); return; }
  for (let i = 0; i < 3; i++) {
    if (dans(x, y, boutonNiveauIA(i))) { iaNiveau = i; son(500 + i * 100, 0.08, "square", 0.06); return; }
  }
  if (dans(x, y, BTN_IA_GO)) commencerIA();
}

function changerNombreIA(sens) {
  iaNombre = Math.max(1, Math.min(3, iaNombre + sens));
  tirerEquipeIA();
  son(500 + iaNombre * 80, 0.08, "square", 0.06);
}

function toucheIA(e) {
  if (e.code === "Escape") allerAccueil();
  if (e.code === "ArrowLeft") changerNombreIA(-1);
  if (e.code === "ArrowRight") changerNombreIA(1);
  if (e.code === "Digit1" || e.code === "Numpad1") iaNiveau = 0;
  if (e.code === "Digit2" || e.code === "Numpad2") iaNiveau = 1;
  if (e.code === "Digit3" || e.code === "Numpad3") iaNiveau = 2;
  if (e.code === "KeyR") tirerEquipeIA();
  if ((e.code === "Space" || e.code === "Enter") && !e.repeat) commencerIA();
}

function dessinerIA() {
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 28px Arial";
  ctx.fillText("CONTRE L'IA", W / 2, 38);
  ctx.font = "12px Arial";
  ctx.fillText("Des clones jouent le même parcours, chacun dans son monde. Le Voleur peut t'attaquer !", W / 2, 54);

  // Toi + les clones, en ligne
  const equipe = [{ nom: "Toi", perso: formeChoisie, couleur: couleurChoisie }]
    .concat(iaEquipe.slice(0, iaNombre).map(b => ({ nom: "🤖 " + b.nom, perso: b.perso, couleur: b.couleur })));
  const largeur = W / equipe.length;
  equipe.forEach((p, i) => {
    const cx = largeur * (i + 0.5);
    const rebond = Math.abs(Math.sin(temps * 0.08 + i)) * 8;
    ctx.fillStyle = couleurDe(p.couleur);
    ctx.font = "bold 16px Arial";
    ctx.fillText(p.nom, cx, 92);
    dessinerPerso(cx, 140 - rebond, 44, 0, PERSOS[p.perso].id, couleurDe(p.couleur));
    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px Arial";
    ctx.fillText(PERSOS[p.perso].nom, cx, 190);
    ctx.fillStyle = "#ffd700";
    ctx.font = "11px Arial";
    ctx.fillText(PERSOS[p.perso].court, cx, 206, largeur - 10);
  });

  // Nombre de clones
  ctx.fillStyle = "#fff";
  ctx.font = "bold 20px Arial";
  ctx.fillText("Joueurs IA : " + iaNombre, W / 2, 273);
  ctx.font = "bold 30px Arial";
  ctx.fillText("◀", BTN_IA_MOINS.x + 25, 277);
  ctx.fillText("▶", BTN_IA_PLUS.x + 25, 277);

  // Difficulté
  NIVEAUX_IA.forEach((n, i) => {
    dessinerBouton(boutonNiveauIA(i), (i + 1) + ". " + n.nom, i === iaNiveau ? n.couleur : "#333");
    if (i === iaNiveau) {
      const z = boutonNiveauIA(i);
      ctx.strokeStyle = "#ffe14d";
      ctx.lineWidth = 3;
      ctx.strokeRect(z.x - 3, z.y - 3, z.w + 6, z.h + 6);
    }
  });

  dessinerBouton(BTN_IA_GO, "▶ COMMENCER", "#2e9e44");
  dessinerBouton(BTN_RETOUR, "◀ RETOUR", "#444");
  dessinerBouton(BTN_TIRAGE, "🎲 AUTRES (R)", "#7a3fb2");
  ctx.textAlign = "left";
}

// ===== PARTICULES (explosion, confettis, flammes) =====
function creerParticules(x, y, couleur, nombre, force) {
  for (let i = 0; i < nombre; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = Math.random() * force;
    particules.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 2,
      vie: 40 + Math.random() * 30,
      taille: 3 + Math.random() * 6,
      couleur: couleur || `hsl(${Math.random() * 360}, 90%, 60%)`
    });
  }
}
function majParticules() {
  for (const p of particules) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.3;
    p.vie--;
  }
  particules = particules.filter(p => p.vie > 0);
}

// ===== CRÉATION DES OBSTACLES =====
function ajouterPics(x, nombre, enHaut) {
  for (let i = 0; i < nombre; i++) {
    objets.push({ type: "pic", x: x + i * 40, largeur: 40, hauteur: 40, enHaut });
  }
}

function ajouterObjets() {
  const x = W + 20;

  // Fin du niveau : ligne d'arrivée
  if (distance >= longueurNiveau) {
    objets.push({ type: "arrivee", x, largeur: 30 });
    arriveePlacee = true;
    return 0;
  }

  // ----- Section AVION : des colonnes avec un passage -----
  if (gen.mode === "avion") {
    if (gen.restant <= 0) {
      objets.push({ type: "portailMode", mode: "cube", x, largeur: 30 });
      gen.mode = "cube";
      return 150;
    }
    gen.restant--;
    const passage = Math.max(120, 160 - niveau * 5);
    const haut = PLAFOND + 20 + Math.random() * (SOL - PLAFOND - 40 - passage);
    objets.push({ type: "bloc", x, y: PLAFOND, largeur: 50, hauteur: haut - PLAFOND });
    objets.push({ type: "bloc", x, y: haut + passage, largeur: 50, hauteur: SOL - haut - passage });
    if (Math.random() < 0.5) objets.push({ type: "piece", x: x + 13, y: haut + passage / 2 - 12, largeur: 24 });
    return 50;
  }

  // ----- Section BOULE : pics en bas puis en haut, il faut changer de côté -----
  if (gen.mode === "boule") {
    if (gen.restant <= 0) {
      objets.push({ type: "portailMode", mode: "cube", x, largeur: 30 });
      gen.mode = "cube";
      return 200;
    }
    gen.restant--;
    const nombre = 2 + Math.floor(Math.random() * 2);
    ajouterPics(x, nombre, gen.cote);
    gen.cote = !gen.cote;
    return nombre * 40 + 60;
  }

  // ----- Section CUBE -----
  const inv = gen.inverse;
  const r = Math.random();

  // Portail AVION
  if (r < 0.07 && distance > 300) {
    objets.push({ type: "portailMode", mode: "avion", x, largeur: 30 });
    gen = { mode: "avion", inverse: false, restant: 5 + Math.floor(Math.random() * 4), cote: false };
    return 150;
  }
  // Portail BOULE
  if (r < 0.14 && distance > 300) {
    objets.push({ type: "portailMode", mode: "boule", x, largeur: 30 });
    gen = { mode: "boule", inverse: false, restant: 4 + Math.floor(Math.random() * 3), cote: false };
    return 150;
  }
  // Portail qui inverse la gravité
  if (r < 0.20 && distance > 300) {
    objets.push({ type: "portail", x, largeur: 30 });
    gen.inverse = !gen.inverse;
    return 120;
  }
  // Bonus bouclier
  if (r < 0.25) {
    objets.push({ type: "bouclier", x, y: inv ? PLAFOND + 90 : SOL - 130, largeur: 30 });
    return 30;
  }

  if (!inv) {
    // TÉLÉPORTATION vers une plateforme en hauteur, au-dessus d'un champ de pics
    if (r < 0.33) {
      const longueur = 400 + Math.floor(Math.random() * 4) * 50;
      const hautPlateforme = SOL - 170;
      objets.push({ type: "teleport", x, largeur: 30, cibleY: hautPlateforme - TAILLE });
      objets.push({ type: "bloc", x: x + 10, y: hautPlateforme, largeur: longueur, hauteur: 20 });
      ajouterPics(x + 60, Math.floor((longueur - 100) / 40), false);
      objets.push({ type: "piece", x: x + longueur / 2, y: hautPlateforme - 70, largeur: 24 });
      return longueur + 250;
    }
    // ESCALIER de blocs
    if (r < 0.42) {
      const marche = 120;
      for (let i = 0; i < 3; i++) {
        const hauteur = 40 * (i + 1);
        objets.push({ type: "bloc", x: x + i * marche, y: SOL - hauteur, largeur: marche, hauteur });
      }
      objets.push({ type: "piece", x: x + 2 * marche + 33, y: SOL - 120 - 75, largeur: 24 });
      return 3 * marche + 60;
    }
    // FOSSE de pics avec des ANNEAUX jaunes en escalier
    if (r < 0.52) {
      const nombre = 5 + Math.floor(Math.random() * 3);
      ajouterPics(x, nombre, false);
      const largeur = nombre * 40;
      objets.push({ type: "anneau", x: x + largeur * 0.3, y: SOL - 110, largeur: 20 });
      objets.push({ type: "anneau", x: x + largeur * 0.7, y: SOL - 160, largeur: 20 });
      return largeur + 40;
    }
    // Plateforme simple + pièce au-dessus
    if (r < 0.65) {
      const hauteur = Math.random() < 0.5 ? 40 : 70;
      const largeur = 80 + Math.floor(Math.random() * 3) * 60;
      objets.push({ type: "bloc", x, y: SOL - hauteur, largeur, hauteur });
      objets.push({ type: "piece", x: x + largeur / 2 - 12, y: SOL - hauteur - 75, largeur: 24 });
      return largeur;
    }
  }

  // 1, 2 ou 3 pics (au sol ou au plafond)
  const nombre = 1 + Math.floor(Math.random() * 3);
  ajouterPics(x, nombre, inv);
  if (Math.random() < 0.5) {
    objets.push({ type: "piece", x: x + nombre * 20 - 12, y: inv ? PLAFOND + 110 : SOL - 125, largeur: 24 });
  }
  return nombre * 40;
}

// ===== MISE À JOUR =====
function poser(j, y) {
  j.y = y;
  j.vitesseY = 0;
  j.auSol = true;
  j.sautsRestants = PERSOS[j.perso].role === "double" ? 1 : 0;
}

function ramasserEtoile(j, o) {
  // Contre l'IA, chacun joue dans son monde : l'étoile reste pour les autres
  if (contreIA) o["pris" + j.numero] = true; else o.ramasse = true;
  const gain = valeurEtoile(j.perso);
  j.etoiles += gain;
  j.bonus += 50;
  if (!deuxJoueurs) {               // en solo, direct dans la tirelire
    etoiles += gain;
    ecrire("dash2d-etoiles", etoiles);
  }
  if (j.ia) return; // pas de son ni d'effet pour les étoiles des clones
  sonPiece();
  creerParticules(o.x + 12, o.y + 12, "#ffd700", 10, 4);
  if (gain > 1) texteVolant(o.x, o.y, "+" + gain + " ★", "#ffd700");
}

function majJoueur(j) {
  if (j.mort) {
    if (deuxJoueurs && !j.parti && --j.reapparition <= 0) reapparaitre(j);
    return;
  }
  if (j.invincible > 0) j.invincible--;
  if (j.volPause > 0) j.volPause--;
  if (j.ia) cerveauIA(j); // un clone IA décide s'il saute

  // ----- Mouvement -----
  const ancienY = j.y;
  if (j.mode === "avion") {
    // Appuyé = on monte, relâché = on descend
    j.vitesseY += j.appuye ? -0.55 : 0.45;
    j.vitesseY = Math.max(-7, Math.min(7, j.vitesseY));
    j.y += j.vitesseY;
    j.auSol = false;
    if (j.y < PLAFOND) { j.y = PLAFOND; j.vitesseY = 0; }
    if (j.y + TAILLE > SOL) { j.y = SOL - TAILLE; j.vitesseY = 0; }
    j.angle = j.vitesseY * 0.07;
    if (j.appuye && temps % 3 === 0) {
      particules.push({ x: j.x - 2, y: j.y + TAILLE / 2 + 4, vx: -3 - Math.random() * 2,
        vy: Math.random() - 0.5, vie: 18, taille: 5, couleur: Math.random() < 0.5 ? "#ff7a1a" : "#ffe14d" });
    }
  } else {
    const sens = j.inverse ? -1 : 1;
    const g = j.mode === "boule" ? GRAVITE_BOULE : GRAVITE;
    j.vitesseY += g * sens;
    j.y += j.vitesseY;
    j.auSol = false;

    if (!j.inverse && j.y + TAILLE >= SOL) poser(j, SOL - TAILLE);
    if (j.inverse && j.y <= PLAFOND) poser(j, PLAFOND);
    // Sécurité : ne jamais sortir de l'écran
    if (j.y < PLAFOND) { j.y = PLAFOND; if (j.vitesseY < 0) j.vitesseY = 0; }
    if (j.y + TAILLE > SOL) { j.y = SOL - TAILLE; if (j.vitesseY > 0) j.vitesseY = 0; }
  }

  // ----- Pouvoir du Robot : attire les étoiles -----
  if (PERSOS[j.perso].role === "aimant" && !contreIA) {
    const cx = j.x + TAILLE / 2, cy = j.y + TAILLE / 2;
    for (const o of objets) {
      if (o.type !== "piece" || o.ramasse) continue;
      const dx = cx - (o.x + 12), dy = cy - (o.y + 12);
      if (Math.hypot(dx, dy) < 170) { o.x += vitesse + dx * 0.2; o.y += dy * 0.2; }
    }
  }

  // ----- Collisions -----
  const jx = j.x;
  const marge = 8;
  const id = "utilisePar" + j.numero;
  for (const o of objets) {
    if (o.detruit || o.ramasse) continue;

    if (o.type === "bloc") {
      const auDessus = jx + TAILLE > o.x + 2 && jx < o.x + o.largeur - 2;
      if (!auDessus) continue;
      const ancienBas = ancienY + TAILLE;
      const bas = j.y + TAILLE;
      if (j.mode === "avion") {
        if (bas > o.y + 4 && j.y < o.y + o.hauteur - 4) toucher(j, o); // en avion, toucher un bloc = perdu
      } else if (!j.inverse && j.vitesseY >= 0 && ancienBas <= o.y + 12 && bas >= o.y) {
        poser(j, o.y - TAILLE);   // on atterrit sur le bloc
      } else if (bas > o.y + 12 && j.y < o.y + o.hauteur) {
        toucher(j, o);            // on fonce dans le côté (ou on se cogne la tête)
      }
    }

    else if (o.type === "pic") {
      const dansX = jx + TAILLE - marge > o.x + marge && jx + marge < o.x + o.largeur - marge;
      if (!dansX) continue;
      if (!o.enHaut && j.y + TAILLE > SOL - o.hauteur + marge) toucher(j, o);
      if (o.enHaut && j.y < PLAFOND + o.hauteur - marge) toucher(j, o);
    }

    else if (o.type === "piece" || o.type === "bouclier") {
      if (contreIA && o["pris" + j.numero]) continue; // déjà pris dans son monde
      // Contre l'IA, le Robot attrape les étoiles de plus loin (aimant)
      const portee = contreIA && o.type === "piece" && PERSOS[j.perso].role === "aimant" ? 70 : 0;
      if (jx - portee < o.x + o.largeur && jx + TAILLE + portee > o.x &&
          j.y - portee < o.y + o.largeur && j.y + TAILLE + portee > o.y) {
        if (o.type === "piece") {
          ramasserEtoile(j, o);
        } else {
          if (contreIA) o["pris" + j.numero] = true; else o.ramasse = true;
          j.bouclier = true;
          if (!j.ia) sonBouclier();
        }
      }
    }

    else if (o.type === "portail") {
      if (!o[id] && o.x < jx + TAILLE / 2) {
        o[id] = true;
        j.inverse = !j.inverse;
        j.auSol = false;
        if (!j.ia) sonPortail();
        creerParticules(jx + TAILLE / 2, j.y + TAILLE / 2, "#c77dff", 20, 6);
      }
    }

    else if (o.type === "portailMode") {
      if (!o[id] && o.x < jx + TAILLE / 2) {
        o[id] = true;
        j.mode = o.mode;
        j.inverse = false;
        j.auSol = false;
        j.angle = 0;
        if (!j.ia) sonPortail();
        creerParticules(jx + TAILLE / 2, j.y + TAILLE / 2, COULEURS_MODE[o.mode], 25, 6);
      }
    }

    else if (o.type === "teleport") {
      if (!o[id] && o.x < jx + TAILLE / 2) {
        o[id] = true;
        creerParticules(jx + TAILLE / 2, j.y + TAILLE / 2, "#ff9f1c", 20, 5);
        j.y = o.cibleY;
        j.vitesseY = 0;
        j.auSol = false;
        j.inverse = false;
        if (j.mode === "avion") j.mode = "cube";
        if (!j.ia) sonTeleport();
        creerParticules(jx + TAILLE / 2, j.y + TAILLE / 2, "#4fc3ff", 20, 5);
      }
    }

    if (j.mort || etat !== "jeu") return;
  }

  // ----- Rotation -----
  if (j.mode === "cube") {
    if (j.auSol) {
      j.angle = Math.round(j.angle / (Math.PI / 2)) * (Math.PI / 2);
    } else {
      j.angle += 0.12 * (j.inverse ? -1 : 1);
    }
  } else if (j.mode === "boule") {
    j.angle += 0.18 * (j.inverse ? -1 : 1); // la boule roule
  }
}

// Pouvoir du Voleur (à 2) : sauter au-dessus de l'autre lui vole 3 ★
function verifierVols() {
  if (!deuxJoueurs) return;
  for (const v of joueurs) {
    if (PERSOS[v.perso].role !== "voleur" || v.mort || v.volPause > 0) continue;
    // Le plus proche joueur qui est juste en dessous du Voleur
    const autre = joueurs.find(k => k !== v && !k.mort &&
      Math.abs((v.x + TAILLE / 2) - (k.x + TAILLE / 2)) < 70 &&
      (v.inverse ? v.y > k.y + TAILLE : v.y + TAILLE < k.y));
    if (!autre) continue;
    v.volPause = 120; // 2 secondes avant de pouvoir revoler
    const vol = Math.min(3, autre.etoiles);
    if (vol > 0) {
      autre.etoiles -= vol;
      v.etoiles += vol;
      texteVolant(autre.x, autre.y - 10, "-" + vol + " ★ volées !", "#ff5555");
      son(900, 0.15, "square", 0.1, 300);
      creerParticules(autre.x + TAILLE / 2, autre.y, "#ffd700", 12, 5);
    }
  }
}

function mettreAJour() {
  temps++;
  majParticules();
  for (const t of textes || []) { t.y -= 0.8; t.vie--; }
  if (textes) textes = textes.filter(t => t.vie > 0);
  if (estInvite()) return; // l'invité ne calcule rien : il reçoit l'image de l'hôte
  if (etat !== "jeu") return;

  jouerMusique();

  // Les objets avancent
  for (const o of objets) o.x -= vitesse;
  objets = objets.filter(o => o.x + o.largeur > -60 && !o.detruit && !o.ramasse);

  // Nouveaux objets
  if (!arriveePlacee) {
    compteur--;
    if (compteur <= 0) {
      const largeur = ajouterObjets();
      compteur = largeur / vitesse + 35 + Math.random() * 45;
    }
  }

  for (const j of joueurs) {
    majJoueur(j);
    if (etat !== "jeu") return;
  }
  verifierVols();

  // Ligne d'arrivée : quand elle dépasse tous les joueurs, le parcours est fini
  const arrivee = objets.find(o => o.type === "arrivee");
  if (arrivee && arrivee.x < Math.min(...joueurs.map(j => j.x))) {
    for (const j of joueurs) if (j.mort && !j.parti) reapparaitre(j); // à plusieurs, tout le monde finit
    gagner();
    return;
  }

  distance++;
}

// ===== DESSIN =====
const COULEURS_MODE = { cube: "#00e5ff", avion: "#4cff7a", boule: "#ff9f1c" };
const SYMBOLES_MODE = { cube: "■", avion: "✈", boule: "●" };

function dessinerYeux(t) {
  ctx.fillStyle = "#000";
  ctx.fillRect(-t * 0.5, -t * 0.35, t * 0.3, t * 0.4);
  ctx.fillRect(t * 0.2, -t * 0.35, t * 0.3, t * 0.4);
}

function dessinerPerso(cx, cy, taille, angle, forme = formeActuelle(), couleur = couleurActuelle()) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const t = taille / 2;
  ctx.fillStyle = couleur;
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";

  if (forme === "rond") {
    ctx.beginPath();
    ctx.arc(0, 0, t, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    dessinerYeux(t);
  }
  else if (forme === "diamant") {
    const d = t * 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -d); ctx.lineTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    dessinerYeux(t * 0.8);
  }
  else if (forme === "etoile") {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 === 0 ? t * 1.25 : t * 0.6;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    dessinerYeux(t * 0.7);
  }
  else {
    // carre, robot, ninja, roi : base carrée
    ctx.fillRect(-t, -t, taille, taille);
    ctx.strokeRect(-t, -t, taille, taille);

    if (forme === "robot") {
      ctx.beginPath();                       // antenne
      ctx.moveTo(0, -t); ctx.lineTo(0, -t - 10);
      ctx.stroke();
      ctx.fillStyle = "#ff3355";
      ctx.beginPath(); ctx.arc(0, -t - 12, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#111";                // visière
      ctx.fillRect(-t * 0.75, -t * 0.45, t * 1.5, t * 0.5);
      ctx.fillStyle = "#00e5ff";
      ctx.fillRect(-t * 0.55, -t * 0.35, t * 0.35, t * 0.3);
      ctx.fillRect(t * 0.2, -t * 0.35, t * 0.35, t * 0.3);
      ctx.fillStyle = "#555";                // bouche
      ctx.fillRect(-t * 0.4, t * 0.35, t * 0.8, t * 0.2);
    }
    else if (forme === "ninja") {
      ctx.fillStyle = "#111";                // bandeau
      ctx.fillRect(-t, -t * 0.6, taille, t * 0.55);
      ctx.strokeStyle = "#111";
      ctx.lineWidth = 4;
      ctx.beginPath();                       // rubans qui volent
      ctx.moveTo(-t, -t * 0.4); ctx.lineTo(-t - 14, -t * 0.75);
      ctx.moveTo(-t, -t * 0.3); ctx.lineTo(-t - 12, -t * 0.05);
      ctx.stroke();
      ctx.fillStyle = "#fff";                // yeux en fente
      ctx.fillRect(-t * 0.55, -t * 0.42, t * 0.4, t * 0.14);
      ctx.fillRect(t * 0.15, -t * 0.42, t * 0.4, t * 0.14);
    }
    else if (forme === "roi") {
      dessinerYeux(t);
      ctx.fillStyle = "#ffd700";             // couronne
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-t * 0.75, -t);
      ctx.lineTo(-t * 0.75, -t - 14);
      ctx.lineTo(-t * 0.35, -t - 6);
      ctx.lineTo(0, -t - 17);
      ctx.lineTo(t * 0.35, -t - 6);
      ctx.lineTo(t * 0.75, -t - 14);
      ctx.lineTo(t * 0.75, -t);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    else {
      dessinerYeux(t);
    }
  }
  ctx.restore();
}

function dessinerBoule(cx, cy, angle, couleur) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = couleur;
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, TAILLE / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Croix qui tourne, pour voir la boule rouler
  ctx.beginPath();
  ctx.moveTo(-TAILLE / 2, 0); ctx.lineTo(TAILLE / 2, 0);
  ctx.moveTo(0, -TAILLE / 2); ctx.lineTo(0, TAILLE / 2);
  ctx.stroke();
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function dessinerAvion(cx, cy, angle, forme, couleur) {
  // Le petit personnage dans le cockpit (avec son costume)
  dessinerPerso(cx - Math.cos(angle) + Math.sin(angle) * 11, cy - Math.cos(angle) * 11, 18, angle, forme, couleur);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 3;
  // Corps de l'avion
  ctx.fillStyle = "#e8e8e8";
  ctx.beginPath();
  ctx.moveTo(26, 4);
  ctx.lineTo(-22, -4);
  ctx.lineTo(-24, 14);
  ctx.lineTo(14, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Aile
  ctx.fillStyle = couleur;
  ctx.beginPath();
  ctx.moveTo(4, 8);
  ctx.lineTo(-14, 8);
  ctx.lineTo(-20, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function dessinerJoueur(j) {
  if (j.mort) {
    // À plusieurs : petit message avant de revenir
    if (deuxJoueurs && etat === "jeu" && !j.parti) {
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.font = "bold 16px Arial";
      ctx.textAlign = "center";
      ctx.fillText(nomJoueur(j) + " revient…", j.x + TAILLE / 2, SOL - 60);
      ctx.textAlign = "left";
    }
    return;
  }
  if (j.invincible > 0 && Math.floor(temps / 4) % 2 === 0) return; // clignote
  const cx = j.x + TAILLE / 2;
  const cy = j.y + TAILLE / 2;
  const forme = PERSOS[j.perso].id;
  const couleur = couleurDe(j.couleurIdx);
  if (j.mode === "avion") dessinerAvion(cx, cy, j.angle, forme, couleur);
  else if (j.mode === "boule") dessinerBoule(cx, cy, j.angle, couleur);
  else dessinerPerso(cx, cy, TAILLE, j.angle, forme, couleur);
  if (j.bouclier) {
    ctx.strokeStyle = `rgba(79,195,255,${0.6 + Math.sin(temps * 0.2) * 0.3})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, TAILLE * 0.8, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (deuxJoueurs) {
    // Étiquette J1 / J2 au-dessus (ou en dessous si on est au plafond)
    ctx.fillStyle = couleur;
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    const ty = j.inverse ? j.y + TAILLE + 30 : j.y - 16;
    ctx.fillText(nomJoueur(j), cx, ty);
    ctx.textAlign = "left";
  }
}

function dessinerTextes() {
  ctx.textAlign = "center";
  ctx.font = "bold 18px Arial";
  for (const t of textes || []) {
    ctx.globalAlpha = Math.min(1, t.vie / 30);
    ctx.fillStyle = t.couleur;
    ctx.fillText(t.texte, t.x + TAILLE / 2, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

function dessinerBarreNiveau() {
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 16px Arial";
  ctx.fillText("Niveau " + (etat === "victoire" ? niveau - 1 : niveau), W / 2, 22);
  const progression = Math.min(1, distance / longueurNiveau);
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.fillRect(W / 2 - 150, 32, 300, 10);
  ctx.fillStyle = "#7cff4f";
  ctx.fillRect(W / 2 - 150, 32, 300 * progression, 10);
  ctx.textAlign = "left";
}

function dessinerInfos() {
  dessinerBarreNiveau();

  if (contreIA || joueurs.length > 2) {
    // Toi à gauche, les autres (clones IA ou amis en ligne) à droite
    const moi = joueurs.find(j => j.numero === monNumero()) || joueurs[0];
    ctx.textAlign = "left";
    ctx.fillStyle = couleurDe(moi.couleurIdx);
    ctx.font = "bold 18px Arial";
    ctx.fillText("Toi ★ " + moi.etoiles, 15, 25);
    ctx.fillStyle = "#fff";
    ctx.font = "12px Arial";
    ctx.fillText(PERSOS[moi.perso].nom + " • " + PERSOS[moi.perso].court + (moi.bouclier ? " • bouclier" : ""), 15, 46);
    ctx.textAlign = "right";
    ctx.font = "bold 13px Arial";
    joueurs.filter(b => b !== moi).forEach((b, i) => {
      ctx.fillStyle = couleurDe(b.couleurIdx);
      const nom = b.ia ? "🤖 " + b.ia.nom : nomJoueur(b);
      ctx.fillText(nom + " (" + PERSOS[b.perso].nom + ") ★ " + (b.parti ? "parti" : b.etoiles), W - 15, 18 + i * 17);
    });
    ctx.textAlign = "left";
    return;
  }

  if (deuxJoueurs) {
    // Un tableau de ★ pour chaque joueur
    joueurs.forEach((j, i) => {
      const droite = i === 1;
      ctx.textAlign = droite ? "right" : "left";
      const x = droite ? W - 15 : 15;
      ctx.fillStyle = couleurDe(j.couleurIdx);
      ctx.font = "bold 18px Arial";
      ctx.fillText(nomJoueur(j) + " ★ " + j.etoiles, x, 25);
      ctx.fillStyle = "#fff";
      ctx.font = "12px Arial";
      let info = PERSOS[j.perso].nom + " • " + PERSOS[j.perso].court;
      if (j.bouclier) info += " • bouclier";
      ctx.fillText(info, x, 46);
    });
    ctx.textAlign = "left";
    return;
  }

  const j = joueurs[0];
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.font = "bold 18px Arial";
  ctx.fillText("Score : " + points(), 15, 25);
  ctx.font = "14px Arial";
  ctx.fillText("Record : " + record, 15, 48);
  ctx.fillStyle = "#ffd700";
  ctx.fillText("★ " + etoiles, 125, 48);

  ctx.textAlign = "right";
  if (j.bouclier) {
    ctx.fillStyle = "#4fc3ff";
    ctx.font = "bold 14px Arial";
    ctx.fillText("BOUCLIER ACTIF", W - 15, 25);
  } else if (j.mode !== "cube") {
    ctx.fillStyle = COULEURS_MODE[j.mode];
    ctx.font = "bold 14px Arial";
    ctx.fillText(j.mode === "avion" ? "AVION : reste appuyé" : "BOULE : appuie pour changer", W - 15, 25);
  } else {
    ctx.fillStyle = "#fff";
    ctx.font = "bold 13px Arial";
    ctx.fillText(PERSOS[j.perso].nom + " : " + PERSOS[j.perso].court, W - 15, 25);
  }
  ctx.fillStyle = "#fff";
  ctx.font = "12px Arial";
  ctx.fillText("Musique : " + (musiqueActive ? "ON" : "OFF") + " (M)", W - 15, 48);
  ctx.textAlign = "left";
}

function dessinerEtoile(cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function dessinerOvale(cx, cy, rx, ry, couleur) {
  ctx.save();
  ctx.strokeStyle = couleur;
  ctx.lineWidth = 5;
  ctx.fillStyle = couleur + "55";
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function dessinerFond() {
  const teinte = (etat === "accueil" || etat === "boutique" || etat === "duo" || etat === "enligne" || etat === "ia" ? 220 + temps * 0.3 : 220 + niveau * 50 + distance * 0.1) % 360;
  ctx.fillStyle = `hsl(${teinte}, 45%, 18%)`;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = `hsl(${teinte}, 45%, 9%)`;
  ctx.fillRect(0, SOL, W, H - SOL);
  ctx.fillRect(0, 0, W, PLAFOND);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, SOL, W, 2);
  ctx.fillRect(0, PLAFOND - 2, W, 2);
}

function dessinerObjets() {
  for (const o of objets) {
    if (o.type === "bloc") {
      ctx.fillStyle = "#000";
      ctx.fillRect(o.x, o.y, o.largeur, o.hauteur);
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 3;
      ctx.strokeRect(o.x, o.y, o.largeur, o.hauteur);
    }
    else if (o.type === "pic") {
      ctx.fillStyle = "#ff3b3b";
      ctx.beginPath();
      if (o.enHaut) {
        ctx.moveTo(o.x, PLAFOND);
        ctx.lineTo(o.x + o.largeur / 2, PLAFOND + o.hauteur);
        ctx.lineTo(o.x + o.largeur, PLAFOND);
      } else {
        ctx.moveTo(o.x, SOL);
        ctx.lineTo(o.x + o.largeur / 2, SOL - o.hauteur);
        ctx.lineTo(o.x + o.largeur, SOL);
      }
      ctx.closePath();
      ctx.fill();
    }
    else if (o.type === "piece") {
      const flotte = Math.sin(temps * 0.1 + o.x * 0.01) * 4;
      ctx.fillStyle = "#ffd700";
      if (contreIA && o.pris1) ctx.globalAlpha = 0.2; // déjà prise par toi
      dessinerEtoile(o.x + 12, o.y + 12 + flotte, 13);
      ctx.globalAlpha = 1;
    }
    else if (o.type === "bouclier") {
      if (contreIA && o.pris1) continue; // déjà pris par toi
      const flotte = Math.sin(temps * 0.1) * 4;
      ctx.fillStyle = "rgba(79,195,255,0.35)";
      ctx.strokeStyle = "#4fc3ff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(o.x + 15, o.y + 15 + flotte, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 16px Arial";
      ctx.textAlign = "center";
      ctx.fillText("S", o.x + 15, o.y + 21 + flotte);
      ctx.textAlign = "left";
    }
    else if (o.type === "anneau") {
      const pulse = 16 + Math.sin(temps * 0.25) * 3;
      ctx.strokeStyle = o.utilise ? "rgba(255,225,77,0.25)" : "#ffe14d";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(o.x, o.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
      if (!o.utilise) {
        ctx.fillStyle = "rgba(255,225,77,0.3)";
        ctx.fill();
      }
    }
    else if (o.type === "portail") {
      const pulse = 0.5 + Math.sin(temps * 0.2) * 0.2;
      ctx.fillStyle = `rgba(199,125,255,${pulse})`;
      ctx.fillRect(o.x, PLAFOND, o.largeur, SOL - PLAFOND);
      ctx.strokeStyle = "#e0b0ff";
      ctx.lineWidth = 3;
      ctx.strokeRect(o.x, PLAFOND, o.largeur, SOL - PLAFOND);
    }
    else if (o.type === "portailMode") {
      const c = COULEURS_MODE[o.mode];
      ctx.globalAlpha = 0.45 + Math.sin(temps * 0.2) * 0.15;
      ctx.fillStyle = c;
      ctx.fillRect(o.x, PLAFOND, o.largeur, SOL - PLAFOND);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = c;
      ctx.lineWidth = 3;
      ctx.strokeRect(o.x, PLAFOND, o.largeur, SOL - PLAFOND);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 22px Arial";
      ctx.textAlign = "center";
      ctx.fillText(SYMBOLES_MODE[o.mode], o.x + o.largeur / 2, (PLAFOND + SOL) / 2 + 8);
      ctx.textAlign = "left";
    }
    else if (o.type === "teleport") {
      // Entrée (orange) en bas, sortie (bleue) en haut
      dessinerOvale(o.x + 15, SOL - 45, 14, 45, "#ff9f1c");
      dessinerOvale(o.x + 15, o.cibleY + 20, 14, 35, "#4fc3ff");
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(o.x + 15, SOL - 92);
      ctx.lineTo(o.x + 15, o.cibleY + 57);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    else if (o.type === "arrivee") {
      const c = 15;
      for (let y = PLAFOND; y < SOL; y += c) {
        for (let i = 0; i < 2; i++) {
          ctx.fillStyle = ((y - PLAFOND) / c + i) % 2 === 0 ? "#fff" : "#000";
          ctx.fillRect(o.x + i * c, y, c, Math.min(c, SOL - y));
        }
      }
    }
  }
}

function dessinerParticules() {
  for (const p of particules) {
    ctx.globalAlpha = Math.max(0, p.vie / 70);
    ctx.fillStyle = p.couleur;
    ctx.fillRect(p.x, p.y, p.taille, p.taille);
  }
  ctx.globalAlpha = 1;
}

function dessinerBouton(z, texte, couleur) {
  ctx.fillStyle = couleur;
  ctx.fillRect(z.x, z.y, z.w, z.h);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.strokeRect(z.x, z.y, z.w, z.h);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "center";
  ctx.fillText(texte, z.x + z.w / 2, z.y + z.h / 2 + 7);
}

function dessinerBoutique() {
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 28px Arial";
  ctx.fillText("BOUTIQUE", W / 2, 40);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffd700";
  ctx.font = "bold 24px Arial";
  ctx.fillText("★ " + etoiles, W - 20, 40);
  ctx.textAlign = "left";
  ctx.fillStyle = "#fff";
  ctx.font = "12px Arial";
  ctx.fillText("← → ↑ ↓ choisir  •  Espace = acheter/équiper", 15, 40);

  // ----- Formes -----
  ctx.font = "bold 14px Arial";
  ctx.fillText("PERSONNAGES (chacun a un pouvoir)", 49, 84);
  PERSOS.forEach((f, i) => {
    const z = zoneForme(i);
    const achete = formesAchetees.includes(i);
    const equipe = formeChoisie === i;
    ctx.fillStyle = equipe ? "rgba(124,255,79,0.25)" : "rgba(0,0,0,0.35)";
    ctx.fillRect(z.x, z.y, z.w, z.h);
    dessinerPerso(z.x + z.w / 2, z.y + 32, 30, 0, f.id, couleurActuelle());
    if (!achete) {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(z.x, z.y, z.w, z.h - 34);
      ctx.fillStyle = "#fff";
      ctx.font = "18px Arial";
      ctx.textAlign = "center";
      ctx.fillText("🔒", z.x + z.w / 2, z.y + 38);
    }
    ctx.textAlign = "center";
    ctx.font = "bold 12px Arial";
    ctx.fillStyle = equipe ? "#7cff4f" : achete ? "#fff" : etoiles >= f.prix ? "#ffd700" : "#aaa";
    ctx.fillText(equipe ? "ÉQUIPÉ" : achete ? f.nom : "★ " + f.prix, z.x + z.w / 2, z.y + 68);
    ctx.font = "10px Arial";
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(f.court, z.x + z.w / 2, z.y + 83);
    ctx.strokeStyle = equipe ? "#7cff4f" : "rgba(255,255,255,0.6)";
    ctx.lineWidth = equipe ? 3 : 1;
    ctx.strokeRect(z.x, z.y, z.w, z.h);
    if (selRangee === 0 && selIndex === i) {
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = "#ffe14d";
      ctx.lineWidth = 3;
      ctx.strokeRect(z.x - 4, z.y - 4, z.w + 8, z.h + 8);
      ctx.setLineDash([]);
    }
  });

  // ----- Couleurs -----
  ctx.textAlign = "left";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 14px Arial";
  ctx.fillText("COULEURS", 49, 207);
  COULEURS.forEach((c, i) => {
    const p = centreCouleur(i);
    const achete = couleursAchetees.includes(i);
    const equipe = couleurChoisie === i;
    ctx.fillStyle = couleurDe(i);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = equipe ? "#7cff4f" : "#000";
    ctx.lineWidth = equipe ? 4 : 2;
    ctx.stroke();
    ctx.textAlign = "center";
    if (!achete) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "14px Arial";
      ctx.fillStyle = "#fff";
      ctx.fillText("🔒", p.x, p.y + 5);
    }
    ctx.font = "bold 11px Arial";
    ctx.fillStyle = equipe ? "#7cff4f" : achete ? "#fff" : etoiles >= c.prix ? "#ffd700" : "#aaa";
    ctx.fillText(equipe ? "ÉQUIPÉ" : achete ? c.nom : "★ " + c.prix, p.x, p.y + 38);
    if (selRangee === 1 && selIndex === i) {
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = "#ffe14d";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 27, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  });

  // Message (achat, il manque des étoiles...)
  ctx.textAlign = "center";
  if (messageBoutique && temps - messageTemps < 150) {
    ctx.fillStyle = "#fff";
    ctx.font = "bold 17px Arial";
    ctx.fillText(messageBoutique, W / 2, 322, W - 40);
  } else if (selRangee === 0) {
    // Pouvoir du personnage sélectionné
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "bold 16px Arial";
    ctx.fillText(PERSOS[selIndex].nom + " : " + PERSOS[selIndex].pouvoir, W / 2, 322, W - 40);
  }

  dessinerBouton(BTN_RETOUR, "◀ RETOUR", "#444");
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "13px Arial";
  ctx.fillText("Ramasse des étoiles ★ en jouant pour débloquer des costumes", W / 2 + 80, 380);
  ctx.textAlign = "left";
}

function dessinerAccueil() {
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "12px Arial";
  ctx.fillText("Cube : appuie pour sauter   •   Avion : reste appuyé   •   Boule : appuie pour changer de côté", W / 2 - 60, 22);
  ctx.fillText("Anneau jaune : appuie dessus pour rebondir   •   Portail orange : téléportation", W / 2 - 60, 42);
  ctx.textAlign = "right";
  ctx.fillText("Musique : " + (musiqueActive ? "ON" : "OFF") + " (M)", W - 15, 48);

  // Tirelire
  ctx.fillStyle = "#ffd700";
  ctx.font = "bold 26px Arial";
  ctx.fillText("★ " + etoiles, W - 20, 105);

  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 52px Arial";
  ctx.fillText("DASH 2D", W / 2, 115);

  // Personnage actuel (cliquer dessus = boutique) + son pouvoir
  const rebond = Math.abs(Math.sin(temps * 0.08)) * 15;
  dessinerPerso(W / 2, 185 - rebond, 50, Math.sin(temps * 0.05) * 0.2);
  ctx.fillStyle = "#fff";
  ctx.font = "13px Arial";
  ctx.fillText(PERSOS[formeChoisie].nom + " : " + PERSOS[formeChoisie].pouvoir, W / 2, 232);

  // Choix du niveau
  ctx.font = "bold 36px Arial";
  ctx.fillStyle = niveau > 1 ? "#fff" : "rgba(255,255,255,0.25)";
  ctx.fillText("◀", W / 2 - 135, 280);
  ctx.fillStyle = niveau < niveauMax ? "#fff" : "rgba(255,255,255,0.25)";
  ctx.fillText("▶", W / 2 + 135, 280);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 24px Arial";
  ctx.fillText("Niveau " + niveau, W / 2, 270);
  ctx.font = "12px Arial";
  ctx.fillText("débloqués : 1 à " + niveauMax, W / 2, 288);

  // Boutons
  const clignote = Math.floor(temps / 30) % 2 === 0;
  dessinerBouton(BTN_DUO, "2 JOUEURS (D)", "#1f6fb2");
  dessinerBouton(BTN_ENLIGNE, "🌐 EN LIGNE (L)", "#7a3fb2");
  dessinerBouton(BTN_IA, "🤖 CONTRE L'IA", "#c0392b");
  if (messageEnLigne && temps - messageEnLigneTemps < 300) {
    ctx.fillStyle = "#ff9f9f";
    ctx.font = "bold 14px Arial";
    ctx.textAlign = "center";
    ctx.fillText(messageEnLigne, W / 2, 75, W - 40);
  }
  dessinerBouton(BTN_JOUER, "▶ 1 JOUEUR", clignote ? "#2e9e44" : "#258a39");
  dessinerBouton(BTN_BOUTIQUE, "★ BOUTIQUE (B)", "#b8860b");

  ctx.fillStyle = "#fff";
  ctx.font = "14px Arial";
  ctx.textAlign = "center";
  ctx.fillText("Record : " + record + "     |     ← → choisir le niveau     |     Espace = jouer seul", W / 2, 382);
  ctx.textAlign = "left";
}

function dessinerDuo() {
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 28px Arial";
  ctx.fillText("2 JOUEURS", W / 2, 38);
  ctx.font = "12px Arial";
  ctx.fillText("Même parcours pour les deux : il faut arriver au bout ! Celui qui a le plus de ★ gagne.", W / 2, 54);

  for (const n of [0, 1]) {
    const p = panneauDuo(n);
    const couleur = couleurDe(duoCouleur[n]);
    const perso = PERSOS[duoPerso[n]];
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = couleur;
    ctx.lineWidth = 3;
    ctx.strokeRect(p.x, p.y, p.w, p.h);

    ctx.fillStyle = couleur;
    ctx.font = "bold 20px Arial";
    ctx.fillText("JOUEUR " + (n + 1), p.x + p.w / 2, p.y + 26);

    const rebond = Math.abs(Math.sin(temps * 0.08 + n)) * 10;
    dessinerPerso(p.x + p.w / 2, p.y + 82 - rebond, 54, 0, perso.id, couleur);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 34px Arial";
    ctx.fillText("◀", p.x + 35, p.y + 95);
    ctx.fillText("▶", p.x + p.w - 35, p.y + 95);

    ctx.font = "bold 18px Arial";
    ctx.fillText(perso.nom, p.x + p.w / 2, p.y + 140);
    ctx.fillStyle = "#ffd700";
    ctx.font = "13px Arial";
    ctx.fillText(perso.pouvoir, p.x + p.w / 2, p.y + 160, p.w - 20);
    ctx.fillStyle = "#fff";
    ctx.font = "13px Arial";
    ctx.fillText(n === 0 ? "Clavier : Espace  •  Téléphone : moitié gauche"
                         : "Clavier : Flèche ↑  •  Téléphone : moitié droite", p.x + p.w / 2, p.y + 186, p.w - 20);
    ctx.font = "11px Arial";
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText("Touche " + (n + 1) + " = changer de perso  •  clic sur le perso = couleur", p.x + p.w / 2, p.y + 208, p.w - 20);
  }

  dessinerBouton(BTN_COMMENCER, "▶ COMMENCER", "#2e9e44");
  dessinerBouton(BTN_RETOUR, "◀ RETOUR", "#444");
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "13px Arial";
  ctx.fillText("Niveau " + niveau + "  •  Si tu tombes, tu reviens mais tu perds 3 ★", W / 2 + 80, 380);
  ctx.textAlign = "left";
}

function dessinerFin() {
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";

  if (contreIA || joueurs.length > 2) {
    const moi = joueurs.find(j => j.numero === monNumero()) || joueurs[0];
    ctx.fillStyle = "#7cff4f";
    ctx.font = "bold 34px Arial";
    ctx.fillText("PARCOURS TERMINÉ !", W / 2, 100);
    // Classement par ★
    const classement = joueurs.slice().sort((a, b) => b.etoiles - a.etoiles);
    classement.forEach((j, i) => {
      ctx.fillStyle = couleurDe(j.couleurIdx);
      ctx.font = (j === moi ? "bold " : "") + "20px Arial";
      ctx.fillText((i + 1) + ". " + (j.ia ? "🤖 " + j.ia.nom : nomJoueur(j)) + " (" + PERSOS[j.perso].nom + ")  ★ " + j.etoiles, W / 2, 135 + i * 26);
    });
    const premier = classement[0];
    const egalite = classement.length > 1 && classement[1].etoiles === premier.etoiles;
    ctx.fillStyle = "#ffcc00";
    ctx.font = "bold 24px Arial";
    ctx.fillText(egalite ? "ÉGALITÉ !" : premier === moi ? "🏆 TU GAGNES !" : "🏆 " + nomJoueur(premier) + " gagne !", W / 2, 250);
    ctx.fillStyle = "#fff";
    ctx.font = "15px Arial";
    ctx.fillText("+" + moi.etoiles + " ★ dans ta tirelire" +
      (niveauDebloque ? "   •   🔓 Niveau " + niveau + " débloqué !" : ""), W / 2, 274);
    ctx.font = "16px Arial";
    ctx.fillText("Espace ou touche pour rejouer (niveau " + niveau + ")", W / 2, 296);
    dessinerBouton(BTN_MENU, estInvite() ? "QUITTER" : enLigne ? "SALON (Échap)" : "MENU (Échap)", "#444");
    ctx.textAlign = "left";
    return;
  }

  if (deuxJoueurs) {
    ctx.fillStyle = "#7cff4f";
    ctx.font = "bold 36px Arial";
    ctx.fillText("PARCOURS TERMINÉ !", W / 2, 110);
    const [a, b] = joueurs;
    ctx.font = "bold 24px Arial";
    ctx.fillStyle = couleurDe(a.couleurIdx);
    ctx.fillText(nomJoueur(a) + " (" + PERSOS[a.perso].nom + ") : ★ " + a.etoiles, W / 2 - 170, 155);
    ctx.fillStyle = couleurDe(b.couleurIdx);
    ctx.fillText(nomJoueur(b) + " (" + PERSOS[b.perso].nom + ") : ★ " + b.etoiles, W / 2 + 170, 155);
    ctx.fillStyle = "#ffcc00";
    ctx.font = "bold 28px Arial";
    const meilleur = a.etoiles > b.etoiles ? a : b;
    const gagnant = a.etoiles === b.etoiles ? "ÉGALITÉ !" :
      enLigne ? (meilleur.numero === monNumero() ? "🏆 TU GAGNES !" : "🏆 TON AMI GAGNE !")
              : "🏆 JOUEUR " + meilleur.numero + " GAGNE !";
    ctx.fillText(gagnant, W / 2, 200);
    ctx.fillStyle = "#fff";
    ctx.font = "16px Arial";
    const gain = enLigne ? joueurs.find(j => j.numero === monNumero()).etoiles : a.etoiles + b.etoiles;
    ctx.fillText("+" + gain + " ★ ajoutées à " + (enLigne ? "ta" : "la") + " tirelire", W / 2, 230);
    if (niveauDebloque) {
      ctx.fillStyle = "#7cff4f";
      ctx.font = "bold 18px Arial";
      ctx.fillText("🔓 Niveau " + niveau + " débloqué !", W / 2, 258);
    }
    ctx.fillStyle = "#fff";
    ctx.font = "18px Arial";
    ctx.fillText("Espace ou touche pour jouer le niveau " + niveau + " à 2", W / 2, 288);
    dessinerBouton(BTN_MENU, estInvite() ? "QUITTER" : enLigne ? "SALON (Échap)" : "MENU (Échap)", "#444");
    ctx.textAlign = "left";
    return;
  }

  if (etat === "perdu") {
    ctx.fillStyle = "#fff";
    ctx.font = "bold 46px Arial";
    ctx.fillText("GAME OVER", W / 2, 125);
  } else {
    ctx.fillStyle = "#7cff4f";
    ctx.font = "bold 38px Arial";
    ctx.fillText("NIVEAU " + (niveau - 1) + " TERMINÉ !", W / 2, 125);
  }

  ctx.fillStyle = "#fff";
  ctx.font = "24px Arial";
  ctx.fillText("Score : " + points() + "      ★ +" + joueurs[0].etoiles, W / 2, 165);
  let y = 198;
  if (nouveauRecord) {
    ctx.fillStyle = "#ffcc00";
    ctx.font = "22px Arial";
    ctx.fillText("🏆 NOUVEAU RECORD !", W / 2, y);
    y += 30;
  }
  if (etat === "victoire" && niveauDebloque) {
    ctx.fillStyle = "#7cff4f";
    ctx.font = "bold 22px Arial";
    ctx.fillText("🔓 Niveau " + niveau + " débloqué !", W / 2, y);
  }
  ctx.fillStyle = "#fff";
  ctx.font = "18px Arial";
  const texte = etat === "perdu"
    ? "Espace ou touche pour réessayer le niveau " + niveau
    : "Espace ou touche pour jouer le niveau " + niveau;
  ctx.fillText(texte, W / 2, 285);
  dessinerBouton(BTN_MENU, "MENU (Échap)", "#444");
  ctx.textAlign = "left";
}

function dessiner() {
  dessinerFond();
  if (etat === "accueil") { dessinerAccueil(); return; }
  if (etat === "boutique") { dessinerBoutique(); return; }
  if (etat === "duo") { dessinerDuo(); return; }
  if (etat === "enligne") { dessinerEnLigne(); return; }
  if (etat === "ia") { dessinerIA(); return; }
  dessinerObjets();
  for (const j of joueurs) dessinerJoueur(j);
  dessinerInfos();
  dessinerTextes();
  if (etat === "perdu" || etat === "victoire") dessinerFin();
  dessinerParticules();
}

// ===== BOUCLE =====
function boucle() {
  mettreAJour();
  if (estHote() && enLigneConnecte() && temps % 2 === 0 &&
      (etat === "jeu" || etat === "perdu" || etat === "victoire")) envoyerImage();
  dessiner();
  requestAnimationFrame(boucle);
}

reinitialiser();
boucle();