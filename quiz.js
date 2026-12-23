// Le Quiz du mois, version site. Tout se passe dans le navigateur : ni score ni nom ne sont enregistrés ou envoyés.
// Les questions viennent de src/data/quiz.ts (window.QUIZ, écrit par generer.mjs).
{
  const zone = document.getElementById("quiz");
  const { editions, seuil } = window.QUIZ;
  const maintenant = new Date();
  const mois = `${maintenant.getFullYear()}-${String(maintenant.getMonth() + 1).padStart(2, "0")}`;
  const edition = editions.filter((x) => x.mois <= mois).at(-1) ?? editions[0];
  document.getElementById("quiz-edition").textContent = `Édition de ${edition.nom}`;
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
    const posees = melanger(edition[niveau]).map((q) => ({ q, choix: melanger(q.reponses) }));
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
      const text = `J'ai obtenu ${score}\u00a0% au Quiz du mois d'eGuide Santé. Et vous, combien\u00a0?`;
      const url = "https://eguide.aggo-sante.fr/quiz.html";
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
          el("p", {}, el("a", { href: q.lien, target: "_blank" }, `Lire dans la fiche «\u00a0${q.fiche}\u00a0»`), " ", el("small", {}, "(nouvel onglet)")));
      })),
    );
  }

  function attestation(score) {
    const nom = el("input", { id: "quiz-nom", name: "nom", autocomplete: "name", maxlength: "60", required: true });
    return el("form", { class: "encadre", onsubmit: (ev) => {
      ev.preventDefault();
      if (!nom.value.trim()) return nom.focus();
      document.getElementById("attestation-nom").textContent = nom.value.trim();
      document.getElementById("attestation-edition").textContent = edition.nom;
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
