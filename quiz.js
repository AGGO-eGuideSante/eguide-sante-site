// Les quiz, version site (quiz.html = le général ; quiz.html?quiz=qualite = un domaine). Tout se passe dans le navigateur : ni score ni nom ne sont enregistrés ou envoyés.
// Les questions viennent de src/data/quiz.ts (window.QUIZ, écrit par generer.mjs).
{
  const zone = document.getElementById("quiz");
  const { editions, domaines, seuil } = window.QUIZ;
  const maintenant = new Date();
  const mois = `${maintenant.getFullYear()}-${String(maintenant.getMonth() + 1).padStart(2, "0")}`;
  const general = editions.filter((x) => x.cle <= mois).at(-1) ?? editions[0];
  const demande = new URLSearchParams(location.search).get("quiz");
  const quiz = domaines.find((x) => x.id === demande) ?? general;
  document.getElementById("quiz-titre").textContent = quiz.titre;
  document.getElementById("quiz-edition").textContent = quiz.sousTitre;
  document.getElementById("choix-quiz").value = quiz.id;
  const choixNiveau = zone.innerHTML;
  let minuteur;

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

  const accueil = () => {
    clearInterval(minuteur);
    zone.innerHTML = choixNiveau;
    brancher();
  };
  const brancher = () => {
    for (const b of zone.querySelectorAll("[data-niveau]")) {
      b.addEventListener("click", () => jouer(b.dataset.niveau, b.dataset.niveau === "defi" ? Number(zone.querySelector("[name=chrono]:checked").value) : 0));
    }
  };

  function jouer(niveau, chrono) {
    const posees = melanger(quiz[niveau]).map((q) => ({ q, choix: melanger(q.reponses) }));
    const reponses = posees.map(() => null);
    const poser = (i) => {
      clearInterval(minuteur);
      const { q, choix } = posees[i];
      const derniere = i === posees.length - 1;
      const suivante = () => {
        clearInterval(minuteur);
        if (derniere) resultat(niveau, chrono, posees, reponses);
        else poser(i + 1);
      };
      const bouton = el("button", { class: "bouton", type: "button", onclick: suivante });
      const nommer = () => { bouton.textContent = derniere ? "Voir mon résultat" : reponses[i] ? "Suivant" : "Passer"; };
      nommer();
      const indice = el("details", { class: "indice" }, el("summary", {}, "Indice"), el("p", {}, q.indice));
      let reste = chrono;
      const temps = chrono > 0 && el("p", { class: "chrono", role: "timer" });
      const ecrireTemps = () => {
        temps.textContent = indice.open ? `En pause, ${reste} s restantes` : `${reste} s`;
        temps.classList.toggle("presse", reste <= 5);
      };
      if (temps) {
        ecrireTemps();
        indice.addEventListener("toggle", ecrireTemps);
        minuteur = setInterval(() => {
          if (indice.open || document.hidden) return;
          reste--;
          if (reste <= 0) suivante();
          else ecrireTemps();
        }, 1000);
      }
      afficher(
        el("p", { class: "quiz-avancement" }, el("progress", { max: posees.length, value: i + 1, "aria-hidden": "true" }), `Question ${i + 1} sur ${posees.length}`),
        ...(temps ? [temps] : []),
        el("h2", { id: "quiz-question" }, q.question),
        el("div", { class: "quiz-reponses", role: "radiogroup", "aria-labelledby": "quiz-question" }, ...choix.map((r) =>
          el("label", {}, el("input", { type: "radio", name: "reponse", checked: reponses[i] === r, onchange: () => { reponses[i] = r; nommer(); } }), el("span", {}, r)))),
        indice,
        el("p", { class: "quiz-boutons" }, bouton,
          chrono === 0 && i > 0 && el("button", { class: "bouton discret", type: "button", onclick: () => poser(i - 1) }, "Question précédente")),
      );
    };
    poser(0);
  }

  function resultat(niveau, chrono, posees, reponses) {
    const bonnes = posees.filter((p, i) => reponses[i] === p.q.reponses[0]).length;
    const score = Math.round((bonnes / posees.length) * 100);
    const pluriel = bonnes > 1 ? "s" : "";
    const message = score === 100 ? "Sans faute, bravo\u00a0!" : score >= seuil ? "Bravo, vous connaissez bien le sujet\u00a0!" : score >= 50 ? "Bien joué\u00a0! Le corrigé vous aidera à compléter." : "Chaque réponse du corrigé vous apprendra quelque chose.";
    const partager = el("button", { class: "bouton discret", type: "button", onclick: async () => {
      const text = `J'ai obtenu ${score}\u00a0% au ${quiz.titre} d'eGuide Santé. Et vous, combien\u00a0?`;
      const url = "https://eguide.aggo-sante.fr/quiz.html" + (quiz === general ? "" : `?quiz=${quiz.id}`);
      try {
        if (navigator.share) return await navigator.share({ text, url });
        await navigator.clipboard.writeText(`${text}\n${url}`);
        partager.textContent = "Texte copié";
      } catch { /* partage annulé */ }
    } }, "Partager mon score");

    afficher(
      el("div", { class: "quiz-score" }, el("h2", {}, `${score}\u00a0%`), el("p", {}, el("strong", {}, `${bonnes} bonne${pluriel} réponse${pluriel} sur ${posees.length}`)), el("p", {}, message)),
      ...(niveau === "defi" && score >= seuil ? [attestation(score)] : []),
      el("p", { class: "quiz-boutons" }, partager,
        el("button", { class: "bouton discret", type: "button", onclick: () => jouer(niveau, chrono) }, "Rejouer"),
        el("button", { class: "bouton discret", type: "button", onclick: accueil }, niveau === "defi" ? "Changer de niveau" : "Passer au Défi")),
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

  function attestation(score) {
    const nom = el("input", { id: "quiz-nom", name: "nom", autocomplete: "name", maxlength: "60", required: true });
    return el("form", { class: "encadre", onsubmit: (ev) => {
      ev.preventDefault();
      if (!nom.value.trim()) return nom.focus();
      document.getElementById("attestation-nom").textContent = nom.value.trim();
      document.getElementById("attestation-quiz").textContent = quiz.titre;
      document.getElementById("attestation-edition").textContent = quiz.attestation;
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

  brancher();
}
