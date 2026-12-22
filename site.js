// Partager une fiche, et rechercher (tout se passe dans le navigateur : rien n'est envoyé)
const partager = document.querySelector(".partager");
if (partager && (navigator.share || navigator.clipboard)) {
  partager.hidden = false;
  partager.addEventListener("click", async () => {
    try {
      if (navigator.share) return await navigator.share({ title: document.title, url: location.href });
      await navigator.clipboard.writeText(location.href);
      partager.textContent = "Lien copié";
    } catch { /* partage annulé */ }
  });
}

// Les mots cherchés passent après le « # » de l'adresse : le navigateur ne les envoie pas à l'hébergeur
for (const f of document.querySelectorAll("form.recherche")) {
  f.addEventListener("submit", (ev) => {
    ev.preventDefault();
    location.href = f.dataset.page + "#q=" + encodeURIComponent(f.elements.q.value.trim());
  });
}

const liste = document.getElementById("resultats");
function rechercher() {
  liste.replaceChildren();
  document.getElementById("bilan").textContent = "";
  const simplifier = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").toLowerCase();
  const VIDES = new Set("le la les un une des de du d l et ou a au aux en pour par sur avec sans mon ma mes je j suis ai est que qui quoi comment faire quel quelle ce cette se son sa ses il elle on nous vous dans ne pas".split(" "));
  const racine = (m) => (m.length > 4 ? m.replace(/(s|x)$/, "") : m);
  const demande = new URLSearchParams(location.hash.slice(1)).get("q") ?? "";
  document.getElementById("q").value = demande;
  const mots = simplifier(demande).split(/[^a-z0-9]+/).filter((m) => m && !VIDES.has(m)).map(racine);
  if (mots.length) {
    // Un mot court doit être entier : « mas » ne trouve pas « masque »
    const variantes = new Map(mots.map((m) => [m, [m, ...window.SYNONYMES.filter((g) => g.some((s) => s === m || (s.length >= 4 && m.startsWith(s)))).flat()].map((v) => (v.length <= 4 ? v + " " : v))]));
    const debut = (texte, mot) => (" " + simplifier(texte).replace(/[^a-z0-9]+/g, " ") + " ").includes(" " + mot);
    const notes = window.INDEX.map((f) => {
      let note = 0, trouves = 0;
      for (const m of mots) {
        const dans = (texte) => variantes.get(m).some((v) => debut(texte, v));
        const n = (dans(f.t) ? 6 : 0) + (dans(f.r) ? 3 : 0) + (dans(f.m) ? 1 : 0) + (dans(f.s) ? 1 : 0);
        if (n) trouves++;
        note += n;
      }
      return { f, note: note + trouves * 5, trouves };
    }).filter((x) => x.trouves >= Math.ceil(mots.length / 2)).sort((a, b) => b.note - a.note).slice(0, 20);
    document.getElementById("bilan").textContent = notes.length
      ? `${notes.length === 20 ? "Les 20 meilleurs résultats" : notes.length + (notes.length > 1 ? " résultats" : " résultat")} pour «\u00a0${demande}\u00a0»`
      : `Aucun résultat pour «\u00a0${demande}\u00a0». Essayez un seul mot, par exemple «\u00a0répit\u00a0» ou «\u00a0logement\u00a0».`;
    for (const { f } of notes) {
      const li = document.createElement("li"), theme = document.createElement("small"), a = document.createElement("a"), p = document.createElement("p");
      theme.textContent = f.m; a.href = f.u; a.textContent = f.t; p.textContent = f.r;
      li.append(theme, document.createElement("br"), a, p);
      liste.append(li);
    }
  }
}
if (liste) {
  rechercher();
  addEventListener("hashchange", rechercher);
}
