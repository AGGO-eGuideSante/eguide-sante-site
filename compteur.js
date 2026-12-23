// Compte les visites, sans cookie et sans identifiant : la page, et le type de provenance.
// Utilisé sur eguide.aggo-sante.fr et aggo-sante.fr. Voir supabase/24_rapport_quotidien.sql.
(function () {
  var site = { "eguide.aggo-sante.fr": "eguide", "aggo-sante.fr": "aggo", "www.aggo-sante.fr": "aggo" }[location.hostname];
  if (!site || navigator.webdriver || top !== self) return; // copie locale, robot, ou aperçu de l'éditeur du site
  var hote = "";
  try { hote = new URL(document.referrer).hostname.replace(/^www\./, ""); } catch (_) { /* pas de provenance */ }
  var source = !document.referrer ? "direct"
    : hote === location.hostname.replace(/^www\./, "") ? null // simple changement de page
    : hote === "aggo-sante.fr" ? "aggo"
    : hote === "eguide.aggo-sante.fr" ? "eguide"
    : hote === "mail.google.com" ? "direct"
    : /(^|\.)google\.[a-z.]+$/.test(hote) ? "google"
    : /(^|\.)(bing|duckduckgo|qwant|ecosia|yahoo|lilo)\./.test(hote) ? "moteur"
    : /(^|\.)linkedin\.|^lnkd\.in$/.test(hote) ? "linkedin"
    : /(^|\.)(facebook|instagram|x|twitter|youtube|tiktok)\.com$|^t\.co$/.test(hote) ? "reseau"
    : "autre";
  fetch("https://qhzwiavwknkeeznsnyno.supabase.co/rest/v1/rpc/compter_visite", {
    method: "POST",
    keepalive: true,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: { "content-type": "application/json", apikey: "sb_publishable_d9xaguUH2AdNr6d_QK9VOg_Ap7CvYYC" },
    body: JSON.stringify({ p_site: site, p_page: location.pathname.replace(/index\.html$/, ""), p_source: source })
  }).catch(function () { /* le compteur ne doit jamais gêner la page */ });
})();
