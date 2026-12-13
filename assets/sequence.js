/* La position de la galerie pilote le plan dans les deux sens.
   Une seule recherche en vol, puis priorité à la position la plus récente. */
(() => {
  "use strict";
  const groupe=document.querySelector(".galerie-duel.cinema");
  if(!groupe)return;
  const studio=document.querySelector("#energies");
  const cadre=groupe.querySelector(".fond-duel"), film=cadre.querySelector("video");
  const tirage=cadre.querySelector(".tirage"), ambiance=cadre.querySelector(".prolongement");
  const c=ambiance?.getContext("2d",{alpha:false});
  const calme=matchMedia("(prefers-reduced-motion: reduce)");
  const economiser=navigator.connection?.saveData;
  const cadence=Number(film.dataset.fps),fin=Number(film.dataset.fin);
  let depart=0,course=1,mesurer=true,raf=0,dernier=-1;
  let charge=false,echec=false,cible=0,demande=-1,projete=false,reflet=-1;
  let etroit=matchMedia("(max-aspect-ratio:1.55)").matches, entree=0, duree=1;

  // Le décodeur travaille hors de la boucle de rendu. Le cache conserve les
  // groupes courts voisins pour qu'un demi-tour ne nécessite pas de recherche.
  let relai=null,preparation=false,adresse=null;
  function natif(){
    preparation=false;
    film.preload="auto";
    if(!film.hasAttribute("src"))film.src=film.dataset.film;
    chercher();
  }
  async function charger(){
    if(charge||calme.matches||economiser||echec)return;
    charge=true;
    if(!window.VideoDecoder||!window.EncodedVideoChunk||navigator.deviceMemory<4||navigator.hardwareConcurrency<4){
      natif();return;
    }
    preparation=true;
    // Un seul transfert pour les deux lecteurs. Le lecteur HTML peut prendre
    // le relais même si le décodage direct n'accepte pas le profil du fichier.
    try{
      const reponse=await fetch(film.dataset.film);
      if(!reponse.ok)throw Error("Vidéo indisponible");
      const source=await reponse.arrayBuffer();
      adresse=URL.createObjectURL(new Blob([source],{type:"video/mp4"}));
      film.preload="metadata";film.src=adresse;
      await preparerRelai(source);
    }catch{}
    preparation=false;
    if(!relai)natif();
    else chercher();
  }
  addEventListener("pagehide",e=>{
    if(!e.persisted&&adresse)URL.revokeObjectURL(adresse);
  });
  async function preparerRelai(source){
    const donnees=new DataView(source);
    // Vérifier le format attendu avant d'utiliser l'index. Tout autre
    // montage reste pris en charge par le lecteur HTML standard.
    const u=i=>donnees.getUint32(i);
    const entete=new TextDecoder("latin1").decode(source.slice(0,4096));
    const bloc=k=>{const i=entete.indexOf(k);if(i<4)throw Error(k);return i};
    const config=bloc("avcC"), tailles=bloc("stsz"), absolus=bloc("stco"), sync=bloc("stss");
    if(entete.includes("ctts")||u(tailles+8)||u(tailles+12)!==72||u(absolus+8)!==3)return;
    const options={codec:"avc1.64001f",description:source.slice(config+4,config-4+u(config-4)),
      hardwareAcceleration:"prefer-software",optimizeForLatency:true};
    if(!(await VideoDecoder.isConfigSupported(options)).supported)return;
    const clefs=new Set(Array.from({length:u(sync+8)},(_,i)=>u(sync+12+4*i)-1));
    const images=[],memoire=new Map();
    let pos=u(absolus+12);
    for(let i=0;i<72;i++){
      const n=u(tailles+16+4*i);
      images.push(new EncodedVideoChunk({type:clefs.has(i)?"key":"delta",
        timestamp:Math.round(1e6*i/cadence),data:new Uint8Array(source,pos,n)}));
      pos+=n;
    }
    if(!clefs.has(0)||pos!==source.byteLength)return;
    const toile=document.createElement("canvas");
    toile.className="lecture-duel";toile.width=1280;toile.height=720;
    const ctx=toile.getContext("2d",{alpha:false});
    if(!ctx)return;
    let voulu=0,actuel=-1,lecture=false,ferme=false,sens=1;
    const nettoyer=()=>{for(const frame of memoire.values())frame.close();memoire.clear()};
    const abandon=()=>{
      if(ferme)return;
      ferme=true;relai=null;nettoyer();toile.remove();
      if(dec.state!=="closed")dec.close();
      cadre.classList.remove("relai");demande=-1;natif();
    };
    const dec=new VideoDecoder({error:abandon,output:frame=>{
      const i=Math.round(frame.timestamp*cadence/1e6);
      if(ferme){frame.close();return}
      memoire.get(i)?.close();memoire.set(i,frame);
    }});
    dec.configure(options);
    function anticiper(){
      if(lecture||ferme||document.hidden||calme.matches||echec)return;
      // Deux sens disponibles. Le prochain groupe dans le sens du geste
      // passe en premier, y compris si le sens change pendant un décodage.
      let suivant=-1;
      for(const pas of [0,1,2,-1,3,4,-2,5,6,-3,7,-4]){
        const i=voulu+pas*sens;
        if(i>=0&&i<images.length&&!memoire.has(i)){suivant=i;break}
      }
      if(suivant<0)return;
      let debut=suivant;
      while(debut>0&&!clefs.has(debut))debut--;
      lecture=true;
      try{
        for(let i=debut;i<images.length;i++){
          if(i!==debut&&clefs.has(i))break;
          dec.decode(images[i]);
        }
        dec.flush().then(()=>{
          lecture=false;
          if(!ferme)montrerPose(voulu);
        }).catch(abandon);
      }catch{abandon()}
    }
    function montrerPose(n){
      if(ferme||calme.matches||echec)return;
      if(voulu!==n)sens=Math.sign(n-voulu);
      voulu=n;
      // Le maximum conservé reste borné, indépendamment du nombre d'allers-retours.
      for(const [i,f] of memoire)if(Math.abs(n-i)>9){f.close();memoire.delete(i)}
      if(cible>0&&actuel!==n&&memoire.has(n)){
        ctx.drawImage(memoire.get(n),0,0);
        actuel=n;demande=n;
        if(!toile.parentNode){plan.append(toile);cadre.classList.add("relai")}
        toile.dataset.temps=((n+.5)/cadence).toFixed(6);
      }
      if(actuel===n)fait(cible);
      anticiper();
    }
    addEventListener("pagehide",e=>{
      if(!e.persisted){ferme=true;nettoyer();if(dec.state!=="closed")dec.close()}
    });
    relai=montrerPose;
    montrerPose(0);
  }

  // Étendre les couleurs du ciel et du sol hors du cadre en portrait.
  // Le film ne tourne pas et les deux adversaires restent dans le champ.
  function prolonger(){
    if(!c||!etroit||(projete&&!relai&&film.seeking))return;
    const source=projete?(cadre.querySelector(".lecture-duel")||film):tirage;
    const pose=projete?demande:-2;
    if(reflet===pose || (projete?!relai&&film.readyState<2:!tirage.naturalWidth))return;
    c.drawImage(source,0,0,1280,162,0,0,100,80);
    c.drawImage(source,0,558,1280,162,0,80,100,80);
    reflet=pose;
  }
  // Certains décodeurs signalent la fin de recherche avant la composition.
  // Recaler les couleurs du portrait sur la dernière image réellement affichée.
  let attendu=0;
  function verifierFond(){
    if(!etroit||!film.requestVideoFrameCallback||attendu)return;
    attendu=film.requestVideoFrameCallback((_,image)=>{
      attendu=0;
      if(!projete||!etroit||film.seeking)return;
      if(Math.round(image.mediaTime*cadence)!==demande){verifierFond();return}
      reflet=-1;
      prolonger();
    });
  }
  const noms=cadre.querySelector(".duellistes");
  const plan=cadre.querySelector(".plan-duel");
  const borne=x=>Math.max(0,Math.min(x,1));
  function passage(a,b,t){
    const p=borne((t-a)/(b-a));
    return p*p*(3-2*p);
  }
  function cinematographie(t){
    // Mouvement continu entre les poses du fichier, sans boucle automatique.
    const avance=borne(t/fin);
    const largeur=passage(.15,.295,t)*(1-passage(.677,.79,t));
    noms.style.opacity=largeur.toFixed(3);
    noms.style.visibility=largeur?"visible":"hidden";
    if(largeur){
      const ecart=(1-largeur)*28;
      noms.style.setProperty("--ecart-duel",ecart.toFixed(2)+"px");
      noms.style.setProperty("--traversee",avance.toFixed(4));
    }
    const zoom=1+.053*passage(.03,.365,t)-.053*passage(.365,.595,t)+.025*passage(.62,.798,t);
    plan.style.transform=zoom===1?"":"translate3d(-50%,-50%,0) scale("+zoom.toFixed(4)+")";
  }
  function fait(t){
    const oui=t>0&&charge&&!calme.matches&&!echec&&(!!relai||film.readyState>=2);
    if(oui!==projete){
      projete=oui;
      cadre.classList.toggle("projete",oui);
    }
    groupe.dataset.rendu=projete?"video":"affiche";
    prolonger();
  }
  function repli(){echec=true;cinematographie(0);fait(0)}
  function chercher(e){
    if(!charge||preparation||echec||calme.matches||document.hidden)return;
    if(relai){
      if(cible)relai(Math.min(71,Math.round(cible/fin*71)));else fait(0);
      return;
    }
    if(!Number.isFinite(film.duration))return;
    const max=Math.max(0,Math.round(film.duration*cadence)-1);
    const n=Math.min(max,Math.round(cible/fin*max));
    if(film.seeking)return;
    if(e?.type==="seeked"&&demande>=0&&demande!==n&&cible>0)fait(cible);
    const s=(n+.5)/cadence;
    if(demande!==n){
      demande=n;
      if(Math.abs(film.currentTime-s)>.51/cadence){
        try{film.currentTime=s;verifierFond()}catch{repli()}
        return;
      }
    }
    if(film.readyState>=2)fait(cible);
  }
  function montrer(){
    raf=0;
    if(document.hidden)return;
    if(mesurer){
      const h=cadre.clientHeight,w=cadre.clientWidth;
      if(!w||!h)return;
      depart=groupe.getBoundingClientRect().top+scrollY;
      entree=studio.getBoundingClientRect().top+scrollY;
      // L’image 71 correspond exactement à la pose du studio. Le retour
      // reprend dès le premier geste, sans plage de défilement vide.
      course=Math.max(1,entree-depart);
      duree=Math.max(1,studio.querySelector(".plateau").offsetHeight);
      etroit=h>w*.645;
      mesurer=false;dernier=reflet=-1;
    }
    const y=scrollY;
    // Le film est encore entier à l'arrivée des cartes. Son décor laisse
    // ensuite place au ciel pendant la première rotation, sans bord de cadre.
    const avance=(y-entree)/duree;
    const sortie=calme.matches?0:passage(.04,.96,avance);
    const ombre=calme.matches?0:passage(-1.07,-.12,avance)*.28;
    const a=String(+(1-sortie).toFixed(4));
    const densite=String(+ombre.toFixed(3));
    if(cadre.style.getPropertyValue("--ombre-duel")!==densite)cadre.style.setProperty("--ombre-duel",densite);
    if(cadre.style.opacity!==a)cadre.style.opacity=a;
    const vue=sortie===1?"hidden":"";
    if(cadre.style.visibility!==vue)cadre.style.visibility=vue;
    const t=calme.matches?0:borne((y-depart)/course);
    if(t===dernier)return;
    cible=dernier=t;
    cinematographie(calme.matches||economiser||echec?0:t);
    if(calme.matches||echec||economiser){fait(0);return}
    if(!t)fait(0);
    if(!charge&&t>0&&sortie<1)charger();
    chercher();
  }
  function demander(){if(!raf)raf=requestAnimationFrame(montrer)}
  function dimensions(){
    mesurer=true;
    if(dernier>=0||location.hash)demander();
    else{
      etroit=matchMedia("(max-aspect-ratio:1.55)").matches;
      prolonger();
    }
  }
  for(const evenement of ["loadedmetadata","loadeddata","seeked","canplay"])film.addEventListener(evenement,chercher);
  film.addEventListener("error",repli);
  tirage.addEventListener("load",prolonger);
  if(window.ResizeObserver){
    const ro=new ResizeObserver(dimensions);ro.observe(groupe);ro.observe(cadre);ro.observe(studio);
  }
  addEventListener("scroll",demander,{passive:true});
  addEventListener("resize",dimensions);
  addEventListener("pageshow",e=>{if(e.persisted||location.hash)dimensions()});
  // Lancer au geste, sans transfert au chargement du site.
  addEventListener("orbite:depart-duel",charger);
  if(tirage.complete)prolonger();
  document.addEventListener("visibilitychange",dimensions);
  calme.addEventListener("change",dimensions);
  if(location.hash)demander();
})();
