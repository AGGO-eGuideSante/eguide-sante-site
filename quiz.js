// Les quiz, version site (quiz.html = le général ; quiz.html?quiz=qualite = un domaine). Tout se passe dans le navigateur : rien n'est envoyé.
// Le niveau choisi, les scores et les statistiques sont gardés dans ce navigateur (localStorage), et s'effacent avec
// « Effacer mon parcours ». Le nom de l'attestation n'est jamais gardé. Mêmes règles que l'application (src/lib/quiz.ts).
// Les questions viennent de src/data/quiz.ts (window.QUIZ, écrit par generer.mjs).
{
  const zone = document.getElementById("quiz");
  const { editions, domaines, seuil, niveaux } = window.QUIZ;
  const ordre = Object.keys(niveaux); // du plus facile au plus difficile
  const maintenant = new Date();
  const mois = `${maintenant.getFullYear()}-${String(maintenant.getMonth() + 1).padStart(2, "0")}`;
  const general = editions.filter((x) => x.cle <= mois).at(-1) ?? editions[0];
  const demande = new URLSearchParams(location.search).get("quiz");
  const quiz = domaines.find((x) => x.id === demande) ?? general;
  document.getElementById("quiz-titre").textContent = quiz.titre;
  document.getElementById("quiz-edition").textContent = quiz.sousTitre;
  document.getElementById("choix-quiz").value = quiz.id;
  const tous = [general, ...domaines];
  let minuteur;
  const DELAI_VALIDATION = 500; // en ms : le temps de voir la réponse choisie (même durée que l'application)

  // Fabrique un élément : el("p", { class: "x" }, "texte", autreElement)
  const el = (nom, attributs = {}, ...enfants) => {
    const x = document.createElement(nom);
    for (const [k, v] of Object.entries(attributs)) {
      if (k.startsWith("on")) x.addEventListener(k.slice(2), v);
      else if (v === true) x.setAttribute(k, "");
      else if (v !== false && v != null) x.setAttribute(k, v);
    }
    x.append(...enfants.filter((n) => n != null && n !== false));
    return x;
  };
  const melanger = (liste) => {
    const l = [...liste];
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    return l;
  };
  // La présentation : les numéros d'urgence (quiz Santé mentale et Urgence) se touchent pour appeler
  document.getElementById("quiz-presentation").replaceChildren(...quiz.presentation.split(/\b(15|17|119|3133|3114)\b/).map((t) => (/^(15|17|119|3133|3114)$/.test(t) ? el("a", { href: "tel:" + t }, t) : t)));
  // Remplace le contenu et place le lecteur d'écran (et la page) sur le nouveau titre
  const afficher = (...elements) => {
    zone.replaceChildren(...elements);
    const titre = zone.querySelector("h2");
    titre.tabIndex = -1;
    titre.focus({ preventScroll: true });
    zone.scrollIntoView({ block: "start", behavior: "instant" });
  };

  // --- Le parcours, gardé dans ce navigateur ---------------------------------------------------
  const CLE = "eguide-quiz-v1";
  const vide = () => ({ scores: {}, parties: 0, bonnes: 0, posees: 0, dernieres: [] });
  let enregistre = true; // faux si le navigateur refuse (navigation privée, réglage) : le quiz marche quand même
  let parcours = vide();
  try { parcours = { ...vide(), ...JSON.parse(localStorage.getItem(CLE) ?? "{}") }; } catch { enregistre = false; }
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(parcours)); } catch { enregistre = false; } };
  const meilleur = (q, n) => parcours.scores[q.cle]?.[n];
  const estValide = (q, n) => (meilleur(q, n) ?? 0) >= seuil;
  const noter = (niveau, bonnes, posees) => {
    const score = Math.round((bonnes / posees) * 100);
    parcours.scores[quiz.cle] = { ...parcours.scores[quiz.cle], [niveau]: Math.max(meilleur(quiz, niveau) ?? 0, score) };
    parcours.parties++;
    parcours.bonnes += bonnes;
    parcours.posees += posees;
    parcours.dernieres = [{ titre: quiz.titre, niveau, score, le: new Date().toISOString() }, ...parcours.dernieres].slice(0, 5);
    garder();
  };
  // L'étape conseillée : valider ce quiz, monter de niveau, puis changer de quiz
  const etapeSuivante = (niveau) => {
    const monte = ordre.slice(ordre.indexOf(niveau)).find((n) => !estValide(quiz, n));
    if (monte) return { quiz, niveau: monte };
    const gravi = ordre.every((n) => estValide(quiz, n)); // sinon on reste au niveau choisi
    for (const n of gravi ? ordre : [niveau, ...ordre]) {
      const autre = tous.find((q) => !estValide(q, n));
      if (autre) return { quiz: autre, niveau: n };
    }
    return null;
  };
  const nomEtape = (x) => `${x.quiz.titre}, niveau ${niveaux[x.niveau].titre}`;
  const allerA = (x) => {
    parcours.niveau = x.niveau;
    garder();
    if (x.quiz === quiz) return accueil();
    location.href = `quiz.html?quiz=${x.quiz.id}`;
  };

  // --- L'accueil du quiz : le niveau, le chrono, le parcours -------------------------------------
  const accueil = () => {
    clearInterval(minuteur);
    afficher(...ecranNiveau());
  };
  function ecranNiveau() {
    const chrono = el("fieldset", {}, el("legend", {}, "Le chrono"), ...[[15, "15 secondes par question"], [30, "30 secondes par question"], [0, "Sans chrono"]].map(([v, t]) =>
      el("label", {}, el("input", { type: "radio", name: "chrono", value: String(v) }), t)));
    const erreur = el("p", { class: "faux", role: "alert" });
    const bouton = el("button", { class: "bouton", type: "submit" });
    let chronoTouche = false;
    chrono.addEventListener("change", () => { chronoTouche = true; });
    const actualiser = () => {
      const n = parcours.niveau;
      chrono.hidden = !n || n === "decouverte";
      if (!chronoTouche) chrono.querySelector(`[value="${n === "expert" ? 30 : 15}"]`).checked = true;
      bouton.textContent = n ? `Commencer, niveau ${niveaux[n].titre}` : "Commencer";
    };
    const choix = el("fieldset", { class: "quiz-niveaux" }, el("legend", { class: "invisible" }, "Votre niveau"), ...ordre.map((n) => {
      const score = meilleur(quiz, n);
      return el("label", {},
        el("input", { type: "radio", name: "niveau", value: n, checked: parcours.niveau === n, onchange: () => { parcours.niveau = n; erreur.textContent = ""; garder(); actualiser(); } }),
        el("span", {}, el("strong", {}, niveaux[n].titre), el("em", {}, niveaux[n].public), el("span", {}, niveaux[n].description),
          score !== undefined && el("span", { class: score >= seuil ? "juste" : "score" }, score >= seuil ? `✓ Niveau validé, meilleur score\u00a0: ${score}\u00a0%` : `Votre meilleur score\u00a0: ${score}\u00a0%`)));
    }));
    actualiser();
    return [
      el("form", { class: "quiz-depart", onsubmit: (ev) => {
        ev.preventDefault();
        const n = parcours.niveau;
        if (!n) { erreur.textContent = "Choisissez d’abord votre niveau."; return zone.querySelector("[name=niveau]").focus(); }
        jouer(n, n === "decouverte" ? 0 : Number(chrono.querySelector(":checked").value));
      } }, el("h2", {}, "Quel est votre niveau\u00a0?"), choix, chrono, erreur, bouton),
      ...(parcours.parties ? [monParcours()] : []),
      ...(enregistre ? [] : [el("p", {}, el("small", {}, "Votre navigateur ne permet pas de garder votre parcours\u00a0: il sera oublié en quittant la page."))]),
    ];
  }
  function monParcours() {
    const { parties, bonnes, posees, dernieres } = parcours;
    const s = parties > 1 ? "s" : "";
    const etape = etapeSuivante(parcours.niveau ?? ordre[0]);
    return el("section", { class: "quiz-niveau" },
      el("h2", {}, "Mon parcours"),
      el("p", {}, `${parties} partie${s} jouée${s}, ${Math.round((bonnes / posees) * 100)}\u00a0% de bonnes réponses.`),
      ...ordre.map((n) => {
        const valides = tous.filter((q) => estValide(q, n)).length;
        return el("p", { class: "quiz-progres" }, el("strong", {}, niveaux[n].titre), el("span", {}, `${valides} quiz validé${valides > 1 ? "s" : ""} sur ${tous.length}`),
          el("progress", { max: tous.length, value: valides, "aria-hidden": "true" }));
      }),
      el("p", {}, el("small", {}, `Un quiz est validé dès ${seuil}\u00a0%. Le Quiz général change chaque mois\u00a0: il se valide à nouveau.`)),
      el("h3", {}, "Mes dernières parties"),
      el("ul", {}, ...dernieres.map((p) => el("li", {}, `${new Date(p.le).toLocaleDateString("fr-FR")}\u00a0: ${p.titre}, ${niveaux[p.niveau].titre}, ${p.score}\u00a0%`))),
      el("p", {}, el("strong", {}, etape ? `Étape conseillée\u00a0: ${nomEtape(etape)}` : "Vous avez validé tous les quiz, à tous les niveaux. Bravo\u00a0!")),
      el("p", { class: "quiz-boutons" },
        etape && el("button", { class: "bouton discret", type: "button", onclick: () => allerA(etape) }, "Aller à cette étape"),
        el("button", { class: "bouton discret", type: "button", onclick: () => {
          if (!confirm("Effacer vos scores et vos statistiques de ce navigateur\u00a0? C’est définitif.")) return;
          parcours = vide();
          try { localStorage.removeItem(CLE); } catch { /* rien n'était gardé */ }
          accueil();
        } }, "Effacer mon parcours")));
  }

  function jouer(niveau, chrono) {
    const posees = melanger(quiz[niveau]).map((q) => ({ q, choix: melanger(q.reponses) }));
    const reponses = posees.map(() => null);
    const poser = (i) => {
      clearInterval(minuteur);
      const { q, choix } = posees[i];
      const derniere = i === posees.length - 1;
      let validee = false; // une réponse vient d'être touchée : la suite arrive
      const suivante = () => {
        clearInterval(minuteur);
        if (derniere) resultat(niveau, chrono, posees, reponses);
        else poser(i + 1);
      };
      // Toucher une réponse la valide : elle s'affiche choisie un court instant, puis la question suivante arrive.
      // Des boutons, et non des cases rondes : au clavier, les flèches valideraient une réponse sans le vouloir.
      const boutons = choix.map((r) => el("button", { type: "button", "aria-pressed": String(reponses[i] === r), onclick: () => {
        if (validee) return; // un double clic ne répond pas à la question suivante
        validee = true;
        clearInterval(minuteur);
        reponses[i] = r;
        boutons.forEach((b, j) => b.setAttribute("aria-pressed", String(choix[j] === r)));
        setTimeout(suivante, DELAI_VALIDATION);
      } }, r));
      // Facultatif : passer sans répondre, ou garder sa réponse quand on est revenu en arrière
      const passer = el("button", { class: "bouton discret", type: "button", onclick: () => { if (!validee) suivante(); } },
        reponses[i] ? (derniere ? "Voir mon résultat" : "Garder ma réponse") : derniere ? "Terminer sans répondre" : "Passer cette question");
      const indice = el("details", { class: "indice" }, el("summary", {}, "Indice"), el("p", {}, q.indice));
      let reste = chrono;
      const temps = chrono > 0 && el("p", { class: "chrono", role: "timer" });
      const ecrireTemps = () => {
        temps.textContent = `${reste} s`;
        temps.classList.toggle("presse", reste <= 5);
      };
      if (temps) {
        ecrireTemps();
        minuteur = setInterval(() => {
          if (document.hidden) return; // l'indice, lui, n'arrête pas le chrono
          reste--;
          if (reste <= 0) suivante();
          else ecrireTemps();
        }, 1000);
      }
      afficher(
        el("p", { class: "quiz-avancement" }, el("progress", { max: posees.length, value: i + 1, "aria-hidden": "true" }), `Question ${i + 1} sur ${posees.length}`),
        ...(temps ? [temps] : []),
        el("h2", { id: "quiz-question" }, q.question),
        el("div", { class: "quiz-reponses", role: "group", "aria-labelledby": "quiz-question" }, ...boutons),
        indice,
        el("p", { class: "quiz-boutons" }, passer,
          chrono === 0 && i > 0 && el("button", { class: "bouton discret", type: "button", onclick: () => { if (!validee) poser(i - 1); } }, "Question précédente")),
      );
    };
    poser(0);
  }

  function resultat(niveau, chrono, posees, reponses) {
    const bonnes = posees.filter((p, i) => reponses[i] === p.q.reponses[0]).length;
    const score = Math.round((bonnes / posees.length) * 100);
    noter(niveau, bonnes, posees.length);
    const pluriel = bonnes > 1 ? "s" : "";
    const message = score === 100 ? "Sans faute, bravo\u00a0!" : score >= seuil ? "Bravo, vous connaissez bien le sujet\u00a0!" : score >= 50 ? "Bien joué\u00a0! Le corrigé vous aidera à compléter." : "Chaque réponse du corrigé vous apprendra quelque chose.";
    const partager = el("button", { class: "bouton discret", type: "button", onclick: async () => {
      const text = `J'ai obtenu ${score}\u00a0% au ${quiz.titre} d'eGuide Santé (niveau ${niveaux[niveau].titre}). Et vous, combien\u00a0?`;
      const url = "https://eguide.aggo-sante.fr/quiz.html" + (quiz === general ? "" : `?quiz=${quiz.id}`);
      try {
        if (navigator.share) return await navigator.share({ text, url });
        await navigator.clipboard.writeText(`${text}\n${url}`);
        partager.textContent = "Texte copié";
      } catch { /* partage annulé */ }
    } }, "Partager mon score");

    // L'étape conseillée après une réussite ; sous 50 %, on propose de revenir au niveau d'avant
    const valide = score >= seuil;
    const plusFacile = ordre[ordre.indexOf(niveau) - 1];
    const suite = valide ? etapeSuivante(niveau) : score < 50 && plusFacile ? { quiz, niveau: plusFacile } : null;
    afficher(
      el("div", { class: "quiz-score" }, el("h2", {}, `${score}\u00a0%`), el("p", {}, el("strong", {}, `${bonnes} bonne${pluriel} réponse${pluriel} sur ${posees.length}`)), el("p", {}, message),
        el("p", { class: valide ? "juste" : "" }, valide ? `✓ Niveau ${niveaux[niveau].titre} validé` : `Il faut ${seuil}\u00a0% pour valider le niveau ${niveaux[niveau].titre}.`)),
      ...(suite ? [el("section", { class: "quiz-niveau" }, el("h2", {}, valide ? "Votre prochaine étape" : "Pour progresser"), el("p", {}, nomEtape(suite)),
        el("button", { class: "bouton", type: "button", onclick: () => allerA(suite) }, valide ? "Continuer mon parcours" : `Essayer le niveau ${niveaux[suite.niveau].titre}`))] : []),
      ...(niveau !== "decouverte" && valide ? [attestation(score, niveau)] : []),
      el("p", { class: "quiz-boutons" }, partager,
        el("button", { class: "bouton discret", type: "button", onclick: () => jouer(niveau, chrono) }, "Rejouer"),
        el("button", { class: "bouton discret", type: "button", onclick: accueil }, "Niveaux et parcours")),
      el("h2", {}, "Les bonnes réponses"),
      el("ol", { class: "corrige" }, ...posees.map(({ q }, i) => {
        const juste = reponses[i] === q.reponses[0];
        return el("li", {},
          el("p", { class: juste ? "juste" : "faux" }, juste ? "✓ Bonne réponse" : reponses[i] ? "✗ Mauvaise réponse" : "✗ Sans réponse"),
          el("h3", {}, q.question),
          !juste && reponses[i] && el("p", {}, `Vous avez répondu\u00a0: ${reponses[i]}`),
          el("p", {}, el("strong", {}, `La réponse\u00a0: ${q.reponses[0]}`), el("br"), q.explication),
          el("p", {}, el("a", { href: q.lien, target: "_blank" }, q.appli ? `Retrouver ce mot dans l’application\u00a0: «\u00a0${q.fiche}\u00a0»` : `Lire dans la fiche «\u00a0${q.fiche}\u00a0»`), " ", el("small", {}, "(nouvel onglet)")));
      })),
    );
    if (score >= seuil) feter();
  }

  // La fête d'un bon score : feux d'artifice, paillettes et ballons, une seule fois, sans clignotement.
  // Rien si le visiteur demande moins d'animations. Équivalent dans l'application : FeteReussite.tsx.
  function feter() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.querySelector(".fete")?.remove();
    const couleurs = ["#F59E0B", "#FCD34D", "#2563EB", "#0F766E", "#F472B6", "#B91C1C"];
    const auHasard = (min, max) => min + Math.random() * (max - min);
    const L = innerWidth, H = innerHeight;
    const scene = el("div", { class: "fete", "aria-hidden": "true" });
    document.body.append(scene);
    const lancer = (classe, couleur, x, y, etapes, duration, delay) => {
      const forme = el("span", { class: classe });
      forme.style.cssText = `left:${x}px;top:${y}px;--c:${couleur}`;
      scene.append(forme);
      return forme.animate(etapes, { duration, delay, fill: "both", easing: classe === "etincelle" ? "ease-out" : "linear" }).finished;
    };
    const fins = [];
    [[.25, .24, 100], [.76, .18, 900], [.5, .38, 1800]].forEach(([x, y, delai], f) => {
      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * 2 * Math.PI, rayon = Math.min(L, 700) * (i % 2 ? .18 : .28);
        const arrivee = `translate(${Math.cos(angle) * rayon}px, ${Math.sin(angle) * rayon + 24}px)`;
        fins.push(lancer("etincelle", couleurs[(f * 2 + (i % 2)) % 6], x * L, y * H, [{ transform: "none", opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .55 }, { transform: arrivee, opacity: 0 }], 1500, delai));
      }
    });
    for (let i = 0; i < 40; i++) {
      fins.push(lancer("paillette", couleurs[i % 6], Math.random() * L, 0, [{ transform: "translateY(-30px)" }, { transform: `translate(${auHasard(-40, 40)}px, ${H + 30}px) rotate(${auHasard(360, 1080)}deg)` }], auHasard(2300, 3100), auHasard(0, 1800)));
    }
    for (let i = 0; i < 7; i++) {
      fins.push(lancer("ballon", couleurs[i % 6], ((i + auHasard(.2, .6)) / 7) * L, 0, [{ transform: `translateY(${H + 20}px)` }, { transform: `translate(${auHasard(-30, 30)}px, -140px)` }], auHasard(3000, 3700), auHasard(0, 1200)));
    }
    Promise.allSettled(fins).then(() => scene.remove());
  }

  function attestation(score, niveau) {
    const nom = el("input", { id: "quiz-nom", name: "nom", autocomplete: "name", maxlength: "60", required: true });
    return el("form", { class: "encadre", onsubmit: (ev) => {
      ev.preventDefault();
      if (!nom.value.trim()) return nom.focus();
      document.getElementById("attestation-nom").textContent = nom.value.trim();
      document.getElementById("attestation-quiz").textContent = quiz.titre;
      document.getElementById("attestation-edition").textContent = quiz.attestation;
      document.getElementById("attestation-niveau").textContent = `niveau ${niveaux[niveau].titre} (${quiz[niveau].length} questions)`;
      document.getElementById("attestation-score").textContent = `${score}\u00a0%${score === 100 ? ", sans faute" : ""}`;
      document.getElementById("attestation-date").textContent = `Le ${new Date().toLocaleDateString("fr-FR")}`;
      document.body.classList.add("imprime-attestation");
      addEventListener("afterprint", () => document.body.classList.remove("imprime-attestation"), { once: true });
      print();
    } },
      el("h2", {}, "Votre attestation de réussite"),
      el("label", { for: "quiz-nom" }, "Prénom et nom"),
      el("p", {}, el("small", {}, "Ils restent sur cette page\u00a0: ils ne sont ni enregistrés ni envoyés.")),
      nom,
      el("button", { class: "bouton", type: "submit" }, "Imprimer ou enregistrer en PDF"));
  }

  zone.replaceChildren(...ecranNiveau());
}
