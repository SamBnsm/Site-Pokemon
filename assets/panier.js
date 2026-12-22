/* [NOM] — panier local.
   Le navigateur ne conserve que les références et les quantités (localStorage).
   Les noms, prix et images sont relus dans /Site-Pokemon/data/catalogue.json à chaque affichage.
   Au départ en paiement, l'identifiant de la tentative, les références et les quantités partent vers POST /api/checkout :
   le serveur recalcule lui-même les montants. Le panier n'est vidé que si le serveur confirme le paiement. */
(() => {
  "use strict";

  // Sur la vitrine publique, la démonstration se déroule entièrement dans le navigateur.
  const statique = document.documentElement.hasAttribute("data-demo-statique");
  const CLE = "nom.panier.v1";
  const MAX = 99;
  const CATALOGUE = "/Site-Pokemon/data/catalogue.json";
  const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)");
  const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  const prix = centimes => euros.format(centimes / 100);
  const articles = n => (n > 1 ? `${n} articles` : `${n} article`);
  const actualiserHauteurs = () => window.dispatchEvent(new Event("orbite:layout"));
  const requete = (url, options) => fetch(url, {
    cache: "no-store", mode: "same-origin", redirect: "error", signal: AbortSignal.timeout(20000), ...options,
  });

  /* ---------- Stockage : { "ARC-01": 2, … } ---------- */

  const erreurStockage = "Impossible d’enregistrer le panier. Vérifiez le stockage de votre navigateur et réessayez.";

  function lire() {
    let brut;
    try { brut = JSON.parse(window.localStorage.getItem(CLE) || "{}"); } catch { return {}; }
    const panier = {};
    if (brut && typeof brut === "object" && !Array.isArray(brut)) {
      for (const [reference, quantite] of Object.entries(brut)) {
        if (/^[A-Z0-9-]{1,24}$/.test(reference) && Number.isSafeInteger(quantite) && quantite >= 1) {
          panier[reference] = Math.min(quantite, MAX);
        }
      }
    }
    return panier;
  }

  function ecrire(panier) {
    try {
      window.localStorage.setItem(CLE, JSON.stringify(panier));
      return true;
    } catch {
      return false;
    }
  }

  const total = panier => Object.values(panier).reduce((a, b) => a + b, 0);

  /* ---------- Tentatives de paiement ----------
     Une tentative = un identifiant tiré au hasard + le contenu du panier au moment du départ.
     Elles sont partagées entre les onglets (localStorage) : le même panier donne la même tentative,
     donc la même session côté serveur. À la confirmation, seuls les articles de la tentative réglée
     sont retirés du panier, une seule fois ; ce qui a été ajouté depuis reste en place. */

  const CLE_TENTATIVES = "nom.paiement.v1";
  const DUREE_TENTATIVE = 12 * 3600 * 1000;
  const MAX_TENTATIVES = 5;
  let tentativesEnMemoire = [];

  function lireTentatives() {
    let brut;
    try { brut = JSON.parse(window.localStorage.getItem(CLE_TENTATIVES) || "null"); } catch { brut = null; }
    if (!Array.isArray(brut)) brut = tentativesEnMemoire;
    const limite = Date.now() - DUREE_TENTATIVE;
    return brut.filter(t => t && typeof t.id === "string" && /^[A-Za-z0-9_-]{22,64}$/.test(t.id) &&
      t.articles && typeof t.articles === "object" && Number.isFinite(t.cree) && t.cree > limite &&
      (t.session === null || typeof t.session === "string"));
  }

  function ecrireTentatives(liste) {
    tentativesEnMemoire = liste;
    try { window.localStorage.setItem(CLE_TENTATIVES, JSON.stringify(liste)); } catch { /* la copie en mémoire suffit à cet onglet */ }
  }

  // Lecture puis écriture d'un seul tenant, même quand deux onglets agissent en même temps.
  const sousVerrou = action => (navigator.locks ? navigator.locks.request("nom.paiement", action) : Promise.resolve().then(action));

  function nouvelIdentifiant() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    const octets = window.crypto.getRandomValues(new Uint8Array(16));
    return Array.from(octets, o => o.toString(16).padStart(2, "0")).join("");
  }

  const memePanier = (a, b) => {
    const cles = Object.keys(a);
    return cles.length === Object.keys(b).length && cles.every(r => a[r] === b[r]);
  };

  const tentativePour = panier => sousVerrou(() => {
    const liste = lireTentatives();
    let tentative = liste.find(t => memePanier(t.articles, panier));
    if (!tentative) {
      tentative = { id: nouvelIdentifiant(), articles: { ...panier }, session: null, cree: Date.now() };
      ecrireTentatives([...liste, tentative].slice(-MAX_TENTATIVES));
    }
    return tentative.id;
  });

  const noterSession = (id, session) => sousVerrou(() => {
    const liste = lireTentatives();
    const tentative = liste.find(t => t.id === id);
    if (tentative && tentative.session !== session) { tentative.session = session; ecrireTentatives(liste); }
  });

  const oublierTentative = id => sousVerrou(() => ecrireTentatives(lireTentatives().filter(t => t.id !== id)));

  // Confirmation d'une session par le serveur : retire du panier les articles de SA tentative, puis oublie
  // la tentative. Rouvrir la même confirmation ne trouve plus rien à retirer et ne touche pas au panier.
  const solderConfirmation = session => sousVerrou(() => {
    const liste = lireTentatives();
    const tentative = liste.find(t => t.session === session);
    if (!tentative) return false;
    const panier = lire();
    for (const [reference, quantite] of Object.entries(tentative.articles)) {
      const reste = (panier[reference] || 0) - quantite;
      if (reste > 0) panier[reference] = reste; else delete panier[reference];
    }
    if (!ecrire(panier)) return false;
    ecrireTentatives(liste.filter(t => t !== tentative));
    return true;
  });

  /* ---------- Compteur de la barre ---------- */

  function majCompteur(animer = false, panier = lire()) {
    const n = total(panier);
    document.querySelectorAll("[data-panier-lien]").forEach(lien => {
      lien.setAttribute("aria-label", n ? `Panier, ${articles(n)}` : "Panier, vide");
      const pastille = lien.querySelector("[data-panier-compte]");
      if (!pastille) return;
      pastille.textContent = String(n);
      pastille.hidden = n === 0;
      if (animer && n) rejouer(pastille, "bondit");
    });
  }

  // Une seule animation par cible, sans forcer une nouvelle mise en page au clic.
  const animations = new WeakMap();
  function rejouer(element, classe) {
    animations.get(element)?.cancel();
    if (mouvementReduit.matches || !element.animate) return;
    const bond = classe === "bondit";
    animations.set(element, element.animate(bond
      ? [{ transform: "scale(1)" }, { transform: "scale(1.35)", offset: .4 }, { transform: "scale(1)" }]
      : [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], {
        duration: bond ? 280 : 220,
        easing: bond ? "cubic-bezier(.2,.8,.2,1)" : "cubic-bezier(.22,1,.36,1)"
      }));
  }

  function el(balise, attributs = {}, ...enfants) {
    const e = document.createElement(balise);
    for (const [cle, valeur] of Object.entries(attributs)) {
      if (cle === "class") e.className = valeur;
      else if (cle === "text") e.textContent = valeur;
      else e.setAttribute(cle, valeur);
    }
    e.append(...enfants);
    return e;
  }

  /* ---------- Fiche produit : « Ajouter au panier » ---------- */

  function brancherAjout(actualiser) {
    document.querySelectorAll("[data-panier-ajout]").forEach(bouton => {
      const zone = bouton.closest("[data-produit]")?.querySelector("[data-panier-confirmation]");
      bouton.addEventListener("click", () => {
        const reference = bouton.dataset.reference, nom = bouton.dataset.nom;
        const panier = lire();
        const quantite = panier[reference] || 0;
        if (zone) zone.dataset.quantite = String(Math.min(MAX, quantite + 1));
        if (quantite >= MAX) {
          if (zone) zone.replaceChildren(`Quantité maximale atteinte : ${MAX} × ${nom}.`);
          actualiserHauteurs();
          return;
        }
        panier[reference] = quantite + 1;
        if (!ecrire(panier)) {
          if (zone) zone.textContent = erreurStockage;
          actualiserHauteurs();
          return;
        }
        if (zone) {
          zone.replaceChildren(
            el("span", { text: `Dans le panier : ${quantite + 1} × ${nom}.` }),
            el("a", { class: "lien fiche-confirmation-lien", href: "#panier", text: "Voir le panier" }));
          rejouer(zone, "apparait");
        }
        actualiser(true);
      });
    });
  }

  /* ---------- Simulation locale dans un dialogue natif ----------
     Les lignes correspondent à la tentative ouverte, même si le panier évolue dans un autre onglet.
     Les trois montants ont déjà été rapprochés de la réponse du serveur. */

  function simuler(produits, panier, livraison, montants) {
    const action = (nom, texte, classe = "simulation-choix") => el("button", {
      type: "submit", value: nom, "data-action": nom, class: classe, text: texte,
    });
    const ligne = (texte, montant, attribut) => el("p", { class: "simulation-ligne" },
      el("span", { text: texte }), el("span", { [attribut]: "", text: prix(montant) }));
    const dialogue = el("dialog", {
      class: "simulation-fenetre", "data-simulation": "", "data-lenis-prevent": "",
      "aria-labelledby": "titre-simulation", "aria-describedby": "note-simulation",
    }, el("form", { method: "dialog" },
      el("h2", { id: "titre-simulation", tabindex: "-1", autofocus: "", text: "Paiement de test" }),
      el("p", { class: "panier-note", id: "note-simulation", text: "Simulation locale. Aucun débit, aucun envoi." }),
      el("ul", { class: "simulation-lignes" }, ...produits.filter(p => panier[p.reference]).map(p =>
        el("li", { class: "simulation-ligne" },
          el("span", { text: `${panier[p.reference]} × ${p.nom}` }),
          el("span", { text: prix(panier[p.reference] * p.prixCentimes) })))),
      ligne("Sous-total", montants.sousTotalCentimes, "data-simulation-sous-total"),
      ligne(livraison, montants.livraisonCentimes, "data-simulation-livraison"),
      el("p", { class: "panier-sous-total simulation-total" }, "Total",
        el("strong", { class: "prix panier-montant", "data-simulation-total": "", text: prix(montants.totalCentimes) })),
      action("payer", "Simuler le paiement", "bouton"),
      action("annuler", "Annuler et revenir au panier"),
      el("details", {}, el("summary", { text: "Autres scénarios de test" }),
        action("refuser", "Simuler un refus"), action("expirer", "Simuler l’expiration"))));
    document.body.append(dialogue);
    return new Promise(resoudre => {
      dialogue.addEventListener("close", () => {
        dialogue.remove();
        resoudre(dialogue.returnValue);
      }, { once: true });
      dialogue.showModal();
    });
  }

  /* ---------- Section panier ---------- */

  async function brancherPanier(racine, retour) {
    const q = s => racine.querySelector(s);
    const plein = q("[data-panier-plein]"), vide = q("[data-panier-vide]"), liste = q("[data-panier-lignes]");
    const annonce = q("[data-panier-annonce]"), erreur = q("[data-panier-erreur]");
    const avis = q("[data-paiement-annule]");
    const dominantes = JSON.parse(racine.dataset.dominantes || "{}");
    const attente = el("p", { class: "panier-message", role: "status", text: "Chargement du panier…" });
    erreur.before(attente);
    let produits, paiement, parReference, frais, tarifConnu;

    async function chargerCatalogue() {
      erreur.hidden = true;
      attente.hidden = false;
      racine.setAttribute("aria-busy", "true");
      try {
        const reponse = await requete(CATALOGUE);
        if (!reponse.ok) throw new Error();
        const catalogue = await reponse.json();
        parReference = new Map(catalogue.produits.map(p => [p.reference, p]));
        produits = catalogue.produits;
        paiement = catalogue.paiement;
        frais = paiement?.livraisonCentimes;
        tarifConnu = Number.isSafeInteger(frais) && frais >= 0 && (!statique || paiement.simulation === true);
        q("[data-livraison-libelle]").textContent = tarifConnu ? paiement.libelleLivraison : "Livraison à confirmer";
        q("[data-livraison-montant]").textContent = tarifConnu ? prix(frais) : "";
        q("[data-total-ligne-panier]").hidden = !tarifConnu;
        q("#note-paiement").textContent = tarifConnu ? catalogue.notePaiement : "Paiement indisponible pour le moment.";
        bouton.disabled = !tarifConnu;
        erreur.hidden = true;
        etatPaiement("disponible");
        construire(false, true);
      } catch {
        etatPaiement("actualiser");
        erreur.hidden = false;
        erreur.replaceChildren("Catalogue indisponible. ",
          el("button", { class: "simulation-choix", type: "button", text: "Réessayer" }));
        erreur.querySelector("button").addEventListener("click", chargerCatalogue, { once: true });
      } finally {
        attente.hidden = true;
        racine.removeAttribute("aria-busy");
        actualiserHauteurs();
      }
    }
    const sousTotal = panier => produits.reduce((s, p) => s + (panier[p.reference] || 0) * p.prixCentimes, 0);
    const bilan = panier => tarifConnu ? `Total avec livraison ${prix(sousTotal(panier) + frais)}.` : `Sous-total ${prix(sousTotal(panier))}.`;

    function ligne(p, quantite) {
      const url = `#produit-${p.slug}`;
      const moins = el("button", { type: "button", class: "panier-moins", "aria-label": `Diminuer la quantité de ${p.nom}`, text: "−" });
      const plus = el("button", { type: "button", class: "panier-plus", "aria-label": `Augmenter la quantité de ${p.nom}`, text: "+" });
      const nombre = el("span", { class: "panier-nombre" }, el("span", { class: "sr", text: "Quantité : " }), el("span", { "data-nombre": "", text: String(quantite) }));
      const supprimer = el("button", { type: "button", class: "panier-supprimer" }, "Supprimer", el("span", { class: "sr", text: ` ${p.nom} du panier` }));
      const li = el("li", { class: `panier-ligne produit--${dominantes[p.reference] || "electrik"}`, "data-reference": p.reference },
        el("a", { class: "panier-miniature", href: url, tabindex: "-1", "aria-hidden": "true" },
          el("img", { src: p.image, width: "688", height: "730", alt: "" })),
        el("div", { class: "panier-infos" },
          el("a", { class: "panier-nom", href: url, text: p.nom }),
          el("p", { class: "panier-unitaire" }, "Prix unitaire ", el("span", { class: "panier-unitaire-montant", text: prix(p.prixCentimes) }))),
        el("div", { class: "panier-quantite", role: "group", "aria-label": `Quantité de ${p.nom}` }, moins, nombre, plus),
        el("p", { class: "panier-total-ligne" }, el("span", { class: "sr", text: "Total de la ligne : " }), el("span", { "data-total-ligne": "" })),
        supprimer);
      moins.addEventListener("click", () => changer(p, -1));
      plus.addEventListener("click", () => changer(p, +1));
      supprimer.addEventListener("click", () => retirer(p, li));
      return li;
    }

    function rafraichir(panier, animer = false) {
      const n = total(panier);
      for (const li of liste.children) {
        if (li.inert) continue;
        const p = parReference.get(li.dataset.reference), quantite = panier[p.reference] || 0;
        li.querySelector("[data-nombre]").textContent = String(quantite);
        li.querySelector("[data-total-ligne]").textContent = prix(quantite * p.prixCentimes);
        li.querySelector(".panier-moins").disabled = quantite <= 1;
        li.querySelector(".panier-plus").disabled = quantite >= MAX;
      }
      const montant = sousTotal(panier);
      q("[data-panier-sous-total]").textContent = prix(montant);
      if (tarifConnu) q("[data-panier-total]").textContent = prix(n ? montant + frais : 0);
      q("[data-panier-articles]").textContent = `(${articles(n)})`;
      const estVide = n === 0;
      const devientVide = estVide && vide.hidden;
      plein.hidden = estVide;
      vide.hidden = !estVide;
      if (estVide) avis.hidden = true;
      if (devientVide) rejouer(vide, "apparait");
      majCompteur(animer, panier);
      // Une indication sous un produit ne doit jamais montrer une quantité périmée.
      document.querySelectorAll("[data-panier-confirmation][data-quantite]").forEach(zone => {
        const bouton = zone.closest("[data-produit]").querySelector("[data-panier-ajout]");
        if (Number(zone.dataset.quantite) !== panier[bouton.dataset.reference]) {
          zone.replaceChildren();
          delete zone.dataset.quantite;
        }
      });
      actualiserHauteurs();
    }

    function enregistrerModification(panier) {
      const succes = ecrire(panier);
      erreur.hidden = succes;
      if (!succes) erreur.textContent = erreurStockage;
      return succes;
    }

    function construire(animer = false, catalogueRenouvele = false) {
      const panier = lire();
      if (!parReference) {
        majCompteur(animer, panier);
        actualiserHauteurs();
        return;
      }
      // Une référence absente du catalogue n'a ni nom ni prix : elle est retirée du panier.
      const connu = Object.fromEntries(Object.entries(panier).filter(([r]) => parReference.has(r)));
      if (Object.keys(connu).length !== Object.keys(panier).length) enregistrerModification(connu);
      // Garder les boutons et les vignettes en place lors d'un ajout ou
      // d'une modification dans un autre onglet, notamment au clavier.
      const actif = document.activeElement;
      const dansPanier = plein.contains(actif) || vide.contains(actif);
      const lignes = Array.from(liste.children);
      const position = lignes.findIndex(li => li.contains(actif));
      const conservees = new Map();
      for (const li of lignes) {
        const ref = li.dataset.reference;
        if (catalogueRenouvele || li.inert || !connu[ref]) li.remove();
        else conservees.set(ref, li);
      }
      let suivante = null;
      for (let i = produits.length - 1; i >= 0; i--) {
        const p = produits[i];
        if (!connu[p.reference]) continue;
        suivante = conservees.get(p.reference) ||
          liste.insertBefore(ligne(p, connu[p.reference]), suivante);
      }
      rafraichir(connu, animer);
      if (dansPanier && (!actif.isConnected || actif.disabled || actif.closest("[hidden]"))) {
        const voisine = liste.children[Math.min(Math.max(position, 0), liste.children.length - 1)];
        const cible = voisine?.querySelector(actif.disabled ? ".panier-quantite button:enabled" : ".panier-nom");
        (cible || q("[data-panier-vide-titre]")).focus({ preventScroll: true });
      }
    }

    function changer(p, pas) {
      const panier = lire();
      if (!panier[p.reference]) { construire(); return; }
      const quantite = Math.max(1, Math.min(MAX, panier[p.reference] + pas));
      panier[p.reference] = quantite;
      if (!enregistrerModification(panier)) return;
      rafraichir(panier);
      // Un bouton qui vient d'atteindre sa limite se désactive : le focus passe au bouton voisin au lieu de se perdre.
      const li = liste.querySelector(`[data-reference="${p.reference}"]`);
      const actif = li.querySelector(pas < 0 ? ".panier-moins" : ".panier-plus");
      if (actif.disabled) li.querySelector(pas < 0 ? ".panier-plus" : ".panier-moins").focus();
      annonce.textContent = `${p.nom}, quantité ${quantite}. ${bilan(panier)}`;
    }

    function retirer(p, li) {
      const panier = lire();
      delete panier[p.reference];
      if (!enregistrerModification(panier)) return;

      // Dès la suppression, la ligne en fondu ne doit plus accepter de clics.
      const lignes = Array.from(liste.querySelectorAll("li:not([inert])"));
      const position = lignes.indexOf(li);
      const voisin = lignes[position + 1] || lignes[position - 1];
      li.inert = true;
      rafraichir(panier);
      if (voisin) voisin.querySelector(".panier-supprimer").focus();
      else q("[data-panier-vide-titre]").focus();
      annonce.textContent = total(panier)
        ? `${p.nom} supprimé du panier. ${bilan(panier)}`
        : `${p.nom} supprimé du panier. Votre panier est vide.`;
      const terminer = () => { li.remove(); actualiserHauteurs(); };
      if (mouvementReduit.matches || !voisin) { terminer(); return; }
      li.classList.add("sort");
      window.setTimeout(terminer, 200);
    }

    /* ----- Départ en paiement puis vérification sur cette même page ----- */

    const bouton = q("[data-paiement]"), libelle = q("[data-paiement-libelle]"), erreurPaiement = q("[data-paiement-erreur]");
    let envoi = false;

    function etatPaiement(etat, message = "") {
      envoi = etat === "chargement" || etat === "verification";
      bouton.dataset.etat = etat;
      // aria-disabled plutôt que disabled : le bouton garde le focus pendant et après l'envoi.
      if (envoi) { bouton.setAttribute("aria-busy", "true"); bouton.setAttribute("aria-disabled", "true"); }
      else { bouton.removeAttribute("aria-busy"); bouton.removeAttribute("aria-disabled"); }
      libelle.textContent = { disponible: statique ? "Simuler le paiement" : "Passer au paiement", chargement: "Ouverture du paiement…", verification: "Vérification en cours…", erreur: "Réessayer le paiement", actualiser: "Actualiser le panier" }[etat];
      erreurPaiement.textContent = message;
      erreurPaiement.hidden = !message;
      actualiserHauteurs();
    }

    function annuler() {
      etatPaiement("disponible");
      annonce.textContent = "";
      avis.hidden = false;
      avis.textContent = "Paiement interrompu. Votre panier est conservé.";
      actualiserHauteurs();
      window.location.hash = "panier";
    }

    async function verifier(session, exemple = null) {
      etatPaiement("verification");
      annonce.textContent = "Vérification de la commande.";
      await brancherRetour(retour, session, construire, () => verifier(session), exemple);
      etatPaiement("disponible");
      annonce.textContent = "";
      window.location.hash = "confirmation";
      if (statique && exemple) {
        // L'historique de cet onglet retient uniquement le résultat fictif.
        // Aucun identifiant de session ni liste d'articles n'y est copié.
        const simulation = { etat: exemple.etat, totalCentimes: exemple.totalCentimes };
        history.replaceState({ ...history.state, simulation }, "");
      }
    }

    async function payer() {
      if (envoi || !tarifConnu) return;
      if (bouton.dataset.etat === "actualiser") {
        etatPaiement("chargement");
        await chargerCatalogue();
        return;
      }
      const panier = lire();
      if (!total(panier)) { construire(); return; }
      avis.hidden = true;
      retour.hidden = true;
      etatPaiement("chargement");
      annonce.textContent = "Ouverture du paiement en cours.";
      try {
        // Même panier, même tentative : une relance, un second onglet ou un retour arrière retrouvent la même session.
        const tentative = await tentativePour(panier);
        if (statique) {
          const montant = sousTotal(panier);
          const choix = await simuler(produits, panier, paiement.libelleLivraison, {
            sousTotalCentimes: montant, livraisonCentimes: frais, totalCentimes: montant + frais,
          });
          if (!["payer", "refuser", "expirer"].includes(choix)) return annuler();
          const exemple = "demo_" + tentative;
          await noterSession(tentative, exemple);
          return await verifier(exemple, {
            simulation: true, etat: { payer: "payee", refuser: "refusee", expirer: "expiree" }[choix],
            totalCentimes: montant + frais,
          });
        }
        const reponse = await requete("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tentative, articles: Object.entries(panier).map(([reference, quantite]) => ({ reference, quantite })) }),
        });
        const donnees = await reponse.json().catch(() => null);
        // Tentative refusée par le serveur (panier différent, expiration) : la suivante repartira d'un nouvel identifiant.
        if (reponse.status === 409) await oublierTentative(tentative);
        if (!reponse.ok || !donnees || typeof donnees.url !== "string" || !/^https?:\/\//.test(donnees.url) || typeof donnees.session !== "string") {
          throw new Error([400, 409].includes(reponse.status) ? donnees?.erreur?.message || "" : "");
        }
        // Une page restée ouverte peut présenter un ancien tarif.
        const m = donnees.montants;
        if (m?.devise !== "EUR" || m.articles !== total(panier) || m.sousTotalCentimes !== sousTotal(panier) ||
            m.livraisonCentimes !== frais || m.totalCentimes !== sousTotal(panier) + frais ||
            donnees.simulation !== paiement.simulation) {
          etatPaiement("actualiser", "Les conditions de paiement ont changé. Actualisez le panier pour vérifier le total.");
          annonce.textContent = "";
          return;
        }
        const { session, simulation, etat, url } = donnees;
        if (!/^cs_test_[a-zA-Z0-9_]{1,200}$/.test(session)) throw new Error();
        await noterSession(tentative, session);
        if (etat === "payee" || etat === "attente") return await verifier(session);
        if (etat !== "ouverte") throw new Error();
        if (simulation === false && url.startsWith("https://checkout.stripe.com/")) {
          // Réservé au mode Stripe de test explicitement configuré sur le serveur.
          window.location.assign(url);
          return;
        }
        if (simulation !== true || !/^cs_test_simulation_[0-9a-f]{24}$/.test(session)) throw new Error();
        const choix = await simuler(produits, panier, paiement.libelleLivraison, m);
        if (!["payer", "refuser", "expirer"].includes(choix)) return annuler();
        etatPaiement("verification");
        try {
          // La redirection HTTP du simulateur reste interceptée. Aucun chargement de document.
          await requete(`/simulation-stripe/${session}/${choix}`, { method: "POST", redirect: "manual" });
        } catch { /* Même si la réponse s'est perdue, l'action a pu aboutir. */ }
        await verifier(session);
      } catch (echec) {
        const detail = echec instanceof Error && echec.name === "Error" ? echec.message : "";
        etatPaiement("erreur", `${detail || "Le paiement n’a pas pu être ouvert."} Votre panier est conservé. Vous pouvez réessayer.`);
        annonce.textContent = "";
      }
    }

    bouton.addEventListener("click", payer);
    brancherAjout(construire);
    window.addEventListener("storage", evenement => { if (evenement.key === CLE || evenement.key === null) construire(); });
    // Retour arrière depuis la page de paiement : le bouton redevient disponible, le panier est relu.
    window.addEventListener("pageshow", evenement => { if (evenement.persisted) { etatPaiement("disponible"); construire(); } });

    // Les anciennes URL de retour sont également desservies par le document unique.
    const url = new URL(window.location.href);
    const session = url.searchParams.get("session_id");
    const annulation = url.searchParams.get("paiement") === "annule";
    if (session !== null || annulation) {
      url.searchParams.delete("session_id");
      url.searchParams.delete("paiement");
      window.history.replaceState(window.history.state, "", url);
    }
    let retourInitial = null;
    if (statique) {
      function restaurerRetour() {
        if (location.hash !== "#confirmation") return;
        const bilan = history.state?.simulation;
        const valide = ["payee", "refusee", "expiree"].includes(bilan?.etat) &&
          Number.isSafeInteger(bilan.totalCentimes) && bilan.totalCentimes >= 0;
        if (!valide) {
          // Un lien partagé ne contient aucun résultat de paiement.
          history.replaceState(history.state, "", "#panier");
          racine.scrollIntoView({ behavior: "instant" });
          return;
        }
        if (!retour.hidden && retour.dataset.etat === bilan.etat &&
            retour.dataset.totalDemo === String(bilan.totalCentimes)) return;
        brancherRetour(retour, null, null, null, { ...bilan, simulation: true }, true);
        retour.scrollIntoView({ behavior: "instant" });
      }
      addEventListener("hashchange", restaurerRetour);
      if (location.hash === "#confirmation") {
        // Chrome restaure parfois l'ancienne position avant que le panier,
        // placé juste au-dessus du résultat, retrouve sa hauteur définitive.
        const controle = new AbortController();
        const signal = controle.signal;
        const interrompre = () => controle.abort();
        for (const nom of ["wheel", "pointerdown", "touchstart", "keydown", "hashchange"]) {
          addEventListener(nom, interrompre, { once: true, passive: true, signal });
        }
        retourInitial = () => {
          if (signal.aborted) return;
          interrompre();
          const section = retour.hidden ? racine : retour;
          if (location.hash === "#" + section.id) section.scrollIntoView({ behavior: "instant" });
        };
      }
      restaurerRetour();
    }
    await chargerCatalogue();
    if (retourInitial) {
      const recentrer = () => requestAnimationFrame(() => requestAnimationFrame(retourInitial));
      if (document.readyState === "complete") recentrer();
      else addEventListener("pageshow", recentrer, { once: true });
    }
    if (!statique && session !== null) await verifier(session);
    else if (annulation) annuler();
  }

  /* ---------- Retour de paiement : seul le serveur peut déclarer une commande payée ---------- */

  async function brancherRetour(racine, session, construire, reverifier, exemple, historique = false) {
    const q = s => racine.querySelector(s);
    const titre = q("[data-retour-titre]"), texte = q("[data-retour-texte]"), note = q("[data-retour-note]"), lien = q("[data-retour-lien]");
    const afficher = (t, d, n = "") => { titre.textContent = t; texte.textContent = d; note.textContent = n; note.hidden = !n; };
    delete racine.dataset.solde;
    lien.setAttribute("href", "#panier");
    lien.textContent = "Revenir au panier";
    q("[data-reverifier]")?.remove();
    let reponse = statique ? exemple : null;
    if (!statique) try {
      const brut = await requete(`/api/commande?session_id=${encodeURIComponent(session)}`);
      if (brut.ok) reponse = await brut.json();
    } catch { /* traité ci-dessous */ }
    racine.dataset.etat = reponse ? reponse.etat : "erreur";
    if (statique && exemple) racine.dataset.totalDemo = String(exemple.totalCentimes);
    if (!reponse) {
      afficher("Confirmation en cours", "Le serveur n’a pas répondu. Votre panier est conservé.");
    } else if (reponse.etat === "payee") {
      // Le panier n'est touché que si cette session est celle d'une tentative encore ouverte dans ce navigateur.
      const solde = !historique && await solderConfirmation(session);
      racine.dataset.solde = solde ? "solde" : "inchange";
      if (!historique) construire();
      const reste = total(lire());
      const suite = historique ? "" : solde
        ? (reste ? ` Il reste ${articles(reste)} dans votre panier.` : " Les articles réglés ont été retirés de votre panier.")
        : " Votre panier actuel n’a pas été modifié.";
      afficher(reponse.simulation ? "Paiement simulé confirmé" : "Paiement confirmé",
        `Montant ${reponse.simulation ? "simulé" : "confirmé"} de ${prix(reponse.totalCentimes)}.${suite}`,
        reponse.simulation ? "Simulation locale. Aucun encaissement ni envoi de colis." : "");
      if (!reste) {
        lien.replaceChildren("Revenir à la collection");
        lien.setAttribute("href", "#collection");
      }
    } else if (reponse.etat === "refusee" || reponse.etat === "expiree") {
      if (!historique) await sousVerrou(() => ecrireTentatives(lireTentatives().filter(t => t.session !== session)));
      afficher(reponse.etat === "refusee" ? "Paiement refusé" : "Session expirée",
        "Vos articles sont conservés. Revenez au panier pour réessayer.");
    } else if (reponse.etat === "en_attente") {
      afficher("Confirmation en cours", "Le serveur n’a pas encore confirmé le paiement. Votre panier est conservé.");
    } else {
      afficher("Aucun paiement confirmé", "Cette adresse ne correspond à aucun paiement connu du serveur. Votre panier est conservé.");
    }
    if (!reponse || reponse.etat === "en_attente") {
      const bouton = el("button", { class: "bouton", type: "button", "data-reverifier": "", text: "Vérifier à nouveau" });
      bouton.addEventListener("click", reverifier, { once: true });
      note.after(bouton);
    }
    racine.hidden = false;
    actualiserHauteurs();
  }

  /* ---------- Démarrage ---------- */

  function demarrer() {
    majCompteur();
    const page = document.querySelector("[data-panier]");
    const retour = document.querySelector("[data-retour]");
    if (page && retour) brancherPanier(page, retour);
    else {
      brancherAjout(majCompteur);
      window.addEventListener("storage", evenement => { if (evenement.key === CLE || evenement.key === null) majCompteur(); });
      window.addEventListener("pageshow", evenement => { if (evenement.persisted) majCompteur(); });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();
