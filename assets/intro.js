/* Pas de temporisation d'attente. La fin suit la disponibilité du premier dessin. */
(() => {
  const root = document.documentElement;
  if (location.hash || !matchMedia("(prefers-reduced-motion:no-preference)").matches) return;
  try { if (sessionStorage.getItem("orbite.ouverture")) return; } catch {}
  root.classList.add("intro");
  const fin = () => {
    root.classList.remove("intro");
    document.querySelector(".coquille")?.remove();
  };
  const limite = setTimeout(fin, 1200);
  function ouvrir() {
    if (!root.classList.contains("intro")) return;
    try { sessionStorage.setItem("orbite.ouverture", "1"); } catch {}
    const capsule = document.createElement("div");
    capsule.className = "coquille";
    capsule.innerHTML = '<div class="capsule" aria-hidden="true"><i></i><i></i><b></b></div><button type="button">Passer</button>';
    document.body.prepend(capsule);
    // Éviter de retarder les visites mobiles dont le visuel est déjà prêt.
    const attente=setTimeout(()=>capsule.classList.add("attente"),240);
    const passer = () => { clearTimeout(attente); clearTimeout(limite); fin(); };
    capsule.querySelector("button").onclick = passer;
    const quitter = e => {
      if(e.key==="Escape" || e.key==="Tab") passer();
    };
    document.addEventListener("keydown", quitter, {once:true});
    const img = document.querySelector(".dracaufeu img") || document.querySelector(".affiche");
    const pret = img?.decode ? img.decode() : Promise.resolve();
    Promise.allSettled([pret,document.fonts.ready]).then(() => {
      clearTimeout(attente);
      if(!root.classList.contains("intro"))return;
      requestAnimationFrame(() => {
        capsule.classList.add("ouverte");
        setTimeout(passer,480);
      });
    });
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",ouvrir,{once:true});
  else ouvrir();
})();
