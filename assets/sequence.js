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

  const telephone=matchMedia("(max-width:540px), (max-width:980px) and (max-height:500px)");
  const reseau=navigator.connection,hd=film.dataset.film,compact="/Site-Pokemon/assets/duel-fluide.mp4";
  const modeste=navigator.deviceMemory<=2||navigator.hardwareConcurrency<=2;
  // La HD demande environ 7,6 Mbit/s sur le trajet tactile. Le lecteur
  // HTML ne peut pas changer de source en cours de route sans coupure.
  const natifSeul=!window.VideoDecoder||!window.EncodedVideoChunk;
  const lent=/2g|3g/.test(reseau?.effectiveType||"")||
    natifSeul&&telephone.matches&&reseau?.downlink>0&&reseau.downlink<7.6;
  let url=modeste||lent?compact:hd;
  let relai=null,preparation=false,adresse=null,fichier=null,dernierPlan=null,retour=false;
  let liberer=0;
  function retirerPlan(){
    if(!dernierPlan)return;
    dernierPlan.remove();dernierPlan=null;cadre.classList.remove("relai");
  }
  const tentatives=new Set();
  // Le lecteur HTML peut coûter une conversion HD par lecture des couleurs.
  // Prélever plutôt ces couleurs dans une petite grille de 9 × 8 poses.
  let palette=null;
  function preparerPalette(){
    if(palette||!etroit||calme.matches||economiser)return;
    palette=new Image();
    palette.decoding="async";palette.fetchPriority="low";
    palette.src="/Site-Pokemon/assets/teintes-duel.webp";
  }
  // Ne créer un deuxième lecteur qu'en cas de panne du décodeur. Le
  // navigateur peut alors réutiliser les octets déjà reçus, même hors ligne.
  function natif(){
    preparation=false;
    if(relai||echec)return;
    if(fichier&&!adresse){
      try{adresse=URL.createObjectURL(new Blob([fichier],{type:"video/mp4"}))}catch{}
      fichier=null;
    }
    film.preload="auto";
    const src=adresse||url;
    if(film.getAttribute("src")!==src){
      tentatives.add(src);
      demande=reflet=-1;
      film.src=src;
    }
    preparerPalette();
    chercher();
  }
  // Ce préfixe contient les 32 premières images originales du MP4
  // compact. Décoder seulement les voisines de la pose affichée.
  let debutCompact=null,rafale=false,verifierDepart=null;
  function demanderSuite(index){
    const controle=new AbortController();
    const suite=fetch(compact,{signal:controle.signal,priority:"high",
      headers:{Range:"bytes="+index.groupes[31].octets+"-"}}).catch(()=>null);
    return {controle,suite};
  }
  async function ouvrirReserve(premier=false){
    const controle=new AbortController();
    let suiteAnticipee=null;
    const limite=setTimeout(()=>controle.abort(),2200);
    try{
      const r=await fetch("/Site-Pokemon/assets/duel-amorce.bin",{priority:"high",signal:controle.signal});
      if(!r.ok)return;
      // Dès deux groupes reçus, même si les six autres sont encore
      // en transit, la première pose peut déjà être décodée.
      const flux=r.body?.getReader();
      let source=new Uint8Array(4096),index,recu=0,proprietaire=null;
      while(true){
        const bloc=flux?await flux.read():{value:new Uint8Array(await r.arrayBuffer())};
        if(bloc.done)break;
        // Une courte avance HD peut arriver avant la réserve puis se
        // tarir. Sur mobile, finir de recevoir les 32 poses tant qu'elles
        // apportent une avance, sans remplacer la HD en cours de lecture.
        const utile=!proprietaire&&telephone.matches&&relai?.derniere()<31;
        if(!preparation||echec||calme.matches||relai!==proprietaire&&!utile){controle.abort();return}
        const octets=bloc.value;
        if(!index&&recu+octets.length>=4096){
          source.set(octets.subarray(0,4096-recu),recu);
          const p=new TextDecoder("latin1").decode(source).indexOf("mdat")-4;
          if(p<0)return;
          const taille=p+new DataView(source.buffer).getUint32(p);
          if(taille<=4096||taille>1024*1024)return;
          const entete=source;
          source=new Uint8Array(taille);source.set(entete);
          index=indexer(source.buffer,4096);
          if(!index)return;
        }
        source.set(octets,recu);recu+=octets.length;
        // La réserve peut dépasser la HD après le départ de la requête
        // de secours. Seul l'ancien lecteur bloqué peut lui céder sa place.
        // Ne pas réinitialiser celui du MP4 complet s'il a gagné la course.
        if(index&&relai?.interrompu&&!retour&&relai.derniere()<31){
          const prochain=Math.min(31,Math.max(relai.derniere()+1,demande+5));
          if(recu>=index.groupes[prochain].octets)relai.abandon();
        }
        if(proprietaire)proprietaire.alimenter(recu);
        else if(!relai&&index&&recu>=index.groupes[7].octets){
          preparerRelai(source.buffer,recu,index,true);
          proprietaire=relai;
        }
        // En mode compact, l'index donne déjà la fin exacte du préfixe.
        // Masquer l'aller-retour réseau pendant la réception des poses 16–31.
        // Si un autre transfert a pris la main, ne pas le doubler.
        if(premier&&!suiteAnticipee&&proprietaire&&proprietaire===relai&&
           proprietaire.derniere()>=15&&recu<index.groupes[31].octets&&!compactEnCours)
          suiteAnticipee=demanderSuite(index);
        if(!flux)break;
      }
      if(preparation&&index?.groupes[31].octets===recu){
        debutCompact={source,recu,index};
        // Si la HD est encore en transit, demander les 40 images restantes
        // pendant que les premières défilent. Un seul lecteur consomme
        // cette réponse. La requête est annulée si la HD arrive à temps.
        if(suiteAnticipee||url===hd&&relai?.amorce&&!retour)
          Object.assign(debutCompact,suiteAnticipee||demanderSuite(index));
        suiteAnticipee=null;
      }
    }catch{ /* La vidéo complète reste utilisable sans l'amorce. */ }
    finally{clearTimeout(limite);suiteAnticipee?.controle.abort()}
  }
  async function recevoir(reponse,transfert,suite){
    transfert.paquet=performance.now();
    // Si le serveur ignore Range, il renvoie le fichier entier. Ne
    // jamais ajouter le préfixe une deuxième fois dans ce cas.
    const partiel=reponse.status===206;
    const debut=partiel?suite?.recu:0;
    const taille=partiel?suite?.source.length:Number(reponse.headers.get("Content-Length"));
    if(partiel&&(!suite||reponse.headers.get("Content-Range")!=="bytes "+debut+"-"+(taille-1)+"/"+taille))
      throw Error("Plage vidéo inattendue");
    // Chaque réponse a son propre index. Pendant une reprise, continuer
    // à lire les groupes déjà en mémoire. Les octets de la nouvelle
    // vidéo ne doivent jamais avancer l'index de l'ancienne.
    let index,demarre=partiel&&relai?.amorce;
    function alimenter(source,recu){
      if(natifSeul||recu<4096)return;
      if(demarre){
        if(relai?.alimenter(recu))transfert.groupe=transfert.paquet;
        return;
      }
      if(index===undefined){
        try{index=indexer(source,recu)||null}catch{index=null}
      }
      if(index&&transfert.hdInitiale&&!relai&&recu<index.groupes[7].octets)return;
      if(relai){
        // Une HD partielle peut se figer après les 32 premières images.
        // Garder le décodeur de l'amorce jusqu'à réception de toute la HD.
        if(transfert.hdInitiale&&relai.amorce&&recu<source.byteLength)return;
        // Lors d'un changement de qualité, ne jamais réduire l'avance
        // déjà fournie par l'amorce ou la vidéo en cours sur mobile.
        const avance=relai.amorce?31:telephone.matches?relai.derniere():0;
        const suivant=Math.min(71,Math.max(avance,demande+5));
        if(recu<(index?.groupes[suivant].octets??source.byteLength))return;
        relai.abandon();
      }
      demarre=true;
      if(index){
        try{
          preparerRelai(source,recu,index);
          transfert.groupe=transfert.paquet;
        }catch{relai?.abandon()} // Le lecteur HTML prendra le relais.
      }
    }
    if(!reponse.body?.getReader||!Number.isSafeInteger(taille)||
        taille<4096||taille>8*1024*1024||reponse.headers.has("Content-Encoding")){
      const bloc=await reponse.arrayBuffer();
      if(partiel){
        if(bloc.byteLength+debut!==taille)throw Error("Fichier incomplet");
        suite.source.set(new Uint8Array(bloc),debut);
      }
      const source=partiel?suite.source.buffer:bloc;
      alimenter(source,source.byteLength);
      return source;
    }
    const source=partiel?suite.source:new Uint8Array(taille),lecture=reponse.body.getReader(),origine=performance.now();
    let recu=debut;
    try{
      while(true){
        const {value,done}=await lecture.read();
        if(done)break;
        transfert.paquet=performance.now();
        source.set(value,recu);
        recu+=value.byteLength;
        // Certains navigateurs n'indiquent pas le débit. Mesurer seulement
        // le transfert, hors temps de réponse et après plusieurs paquets.
        const ms=transfert.paquet-origine;
        // À double vitesse, une seconde de film peut dépasser 1,5 Mo.
        // Profiter des images déjà reçues pour obtenir la suite légère
        // si la HD n'avance plus au rythme du geste.
        const tropLent=rafale&&!retour&&ms>200&&recu<taille*.75&&recu<ms*1350;
        // À vitesse simple, si la réserve est déjà en main, réclamer sa
        // suite avant que la HD trop lente ne la remplace à mi-parcours.
        const enDessous=telephone.matches&&debutCompact&&!retour&&ms>440&&
          recu<taille*.5&&recu<ms*810;
        const enRetard=cible>0&&!retour&&relai?.epuise()&&recu<ms*(telephone.matches?820:520);
        if(transfert.hdInitiale&&recu<taille&&(tropLent||enDessous||
           ms>400&&(recu<320000&&recu<ms*500||recu<taille*.5&&enRetard))){
          lecture.cancel().catch(()=>{});
          throw Error("Débit insuffisant pour la HD");
        }
        alimenter(source.buffer,recu);
      }
      if(recu!==taille)throw Error("Fichier incomplet");
      return source.buffer;
    }finally{lecture.releaseLock()}
  }
  let compactEnCours=false;
  async function charger(){
    if(charge||calme.matches||economiser||echec||document.hidden)return;
    charge=true;
    // Sans WebCodecs sur PC, les recherches aller-retour du lecteur
    // HTML utiliseront le même fichier local, sans requêtes de plage.
    if(natifSeul&&telephone.matches){
      natif();return;
    }
    preparation=true;
    const initiale=url;
    let secours=0,ouverture;
    if(!natifSeul&&cible===0&&scrollY<2){
      // Ne pas doubler les transferts sur une connexion rapide. Si
      // l'ouverture HD est déjà en mémoire, elle suffit au premier geste.
      if(initiale===compact)ouverture=ouvrirReserve(true);
      else secours=setTimeout(()=>{
        if(preparation&&url===hd&&(!relai||telephone.matches&&relai.derniere()<15))
          ouverture=ouvrirReserve();
      },65);
    }
    for(const src of [initiale,initiale===hd?compact:hd]){
      url=src;
      // Si la HD s'interrompt en cours d'amorce, laisser celle-ci
      // alimenter le lecteur avant de demander uniquement la suite.
      if(src===compact&&ouverture){
        if(telephone.matches&&relai&&!relai.amorce)relai.interrompu=true;
        // Si les deux ouvertures sont muettes au premier geste, le MP4
        // léger peut encore répondre. Ne pas attendre le délai de 2,2 s
        // du préfixe. Une réponse complète garde toujours son propre index.
        if(!telephone.matches||debutCompact)await ouverture;
        else if(initiale===compact||relai){
          // Sur un téléphone modeste, la réserve est le premier transfert.
          // Laisser le temps de l'intro, puis tenter le MP4 si elle se tait.
          let fin;
          const attente=initiale===compact?460:220;
          await Promise.race([ouverture,new Promise(ok=>{fin=setTimeout(ok,attente)})]);
          clearTimeout(fin);
          if(initiale===compact&&relai?.amorce&&!debutCompact&&relai.derniere()>=15)await ouverture;
        }
        // La HD s'est arrêtée. Réutiliser le début du fichier léger
        // immédiatement, sans attendre la réponse HTTP pour la suite.
        if(debutCompact&&relai&&!relai.amorce&&relai.derniere()<31){
          const {source,recu,index}=debutCompact;
          relai.abandon();
          try{preparerRelai(source.buffer,recu,index,true)}catch{relai?.abandon()}
        }
      }
      const suite=src===compact?debutCompact:null;
      if(src===compact)compactEnCours=true;
      const controle=suite?.controle||new AbortController();
      const transfert={paquet:performance.now(),hdInitiale:initiale===hd&&src===hd};
      // Sur téléphone, tester l'avance dès le geste, avant d'épuiser
      // les premières images HD. Laisser une connexion active les remplir.
      function verifier(depart=false){
        if(document.hidden||calme.matches||retour)return;
        const maintenant=performance.now(),silence=maintenant-transfert.paquet;
        // Si les premières images HD sont bloquées, préparer la suite
        // pendant l'accueil. Attendre le contact pour changer de décodeur
        // retarderait justement la première pose.
        if(!depart&&!cible){
          if(telephone.matches&&silence>320&&relai&&
             !relai.amorce&&relai.derniere()<15)controle.abort();
          return;
        }
        // Si le contact arrive en même temps que le secours, afficher
        // d'abord les deux poses HD déjà décodées.
        if(telephone.matches&&relai&&!relai.amorce&&demande<2&&relai.derniere()>=7)return;
        // La molette avance moins vite que le geste tactile. Lui laisser
        // huit images de plus pour finir la HD avant de choisir la suite.
        if(relai?.amorce&&debutCompact?.suite&&demande>=(telephone.matches?6:14)){
          controle.abort();
          return;
        }
        if(telephone.matches&&silence>360&&(!relai||relai.derniere()-demande<14||
            relai.amorce&&silence>520)){
          controle.abort();
          return;
        }
        // Quelques octets isolés ne suffisent pas à décoder une image.
        const stagnant=relai?.amorce?silence>800:
          !telephone.matches&&relai&&maintenant-transfert.groupe>800;
        if(stagnant||(relai?silence>320&&(rafale||relai.epuise()):silence>1200))controle.abort();
      }
      if(transfert.hdInitiale)verifierDepart=verifier;
      const veille=transfert.hdInitiale?setInterval(verifier,100):0;
      // Si le transfert progresse encore, ne pas perdre les derniers
      // groupes d'une vidéo presque complète à cause de sa durée totale.
      const attente=src===hd?6500:12000;
      const mobile=telephone.matches;
      const limite=mobile?setTimeout(()=>controle.abort(),attente):
        setInterval(()=>{if(performance.now()-transfert.paquet>=attente)controle.abort()},500);
      try{
        const headers=suite?{Range:"bytes="+suite.recu+"-"}:undefined;
        let reponse=await suite?.suite;
        if(!reponse?.ok)reponse=await fetch(src,{signal:controle.signal,priority:"high",headers});
        if(!reponse.ok)throw Error("Vidéo indisponible");
        fichier=await recevoir(reponse,transfert,suite);
        if(src===hd)debutCompact?.controle?.abort();
        // Le fichier entier est maintenant disponible pour le lecteur natif.
        if(relai?.incomplet)relai.abandon();
        break;
      }catch{
        // Le premier décodeur reste utilisable pendant le téléchargement
        // du second fichier, y compris sur téléphone.
        if(src!==initiale)relai?.abandon();
      }finally{
        verifierDepart=null;
        clearInterval(veille);
        if(mobile)clearTimeout(limite);
        else clearInterval(limite);
      }
    }
    clearTimeout(secours);
    preparation=false;
    debutCompact=null;
    if(!relai)natif();
    else chercher();
  }
  addEventListener("pagehide",e=>{
    if(!e.persisted&&adresse)URL.revokeObjectURL(adresse);
  });
  function indexer(source,recu){
    const donnees=new DataView(source);
    // Vérifier le format attendu avant d'utiliser l'index. Tout autre
    // montage reste pris en charge par le lecteur HTML standard.
    const u=i=>donnees.getUint32(i);
    const entete=new TextDecoder("latin1").decode(source.slice(0,4096));
    const bloc=k=>{const i=entete.indexOf(k);if(i<4)throw Error(k);return i};
    const config=bloc("avcC"), tailles=bloc("stsz"), absolus=bloc("stco"), sync=bloc("stss");
    const avc=bloc("stsd")+16;
    if(entete.slice(avc,avc+4)!=="avc1")return;
    const largeur=donnees.getUint16(avc+28),hauteur=donnees.getUint16(avc+30);
    if(entete.includes("ctts")||u(tailles+8)||u(tailles+12)!==72||![1,3].includes(u(absolus+8))||
        !(largeur===1280&&hauteur===720||largeur===768&&hauteur===432))return;
    const profil=(u(config+4)&0xffffff).toString(16).padStart(6,"0");
    const options={codec:"avc1."+profil,description:source.slice(config+4,config-4+u(config-4)),
      hardwareAcceleration:"no-preference",optimizeForLatency:true};
    const clefs=new Set(Array.from({length:u(sync+8)},(_,i)=>u(sync+12+4*i)-1));
    const groupes=[];
    let pos=u(absolus+12),groupe;
    if(!clefs.has(0)||pos>recu||pos<absolus+12+4*u(absolus+8))return;
    for(let i=0;i<72;i++){
      if(clefs.has(i))groupe={debut:i,fin:i,octets:pos,images:[]};
      const n=u(tailles+16+4*i);
      if(!n||pos+n>source.byteLength)return;
      groupe.images.push({i,pos,n});
      pos+=n;groupe.octets=pos;
      groupe.fin=i;
      groupes.push(groupe);
    }
    if(pos!==source.byteLength)return;
    // En cas de perte d'une seule sortie du décodeur, le lecteur HTML
    // peut relire le groupe complet déjà reçu sans attendre les 72 poses.
    // Seules les tables de la copie sont modifiées, jamais la vidéo.
    function extrait(lot){
      const {images}=lot,n=images.length,debut=images[0].pos,fin=lot.octets;
      const entete=groupes[0].images[0].pos;
      const copie=source.slice(0,entete),d=new DataView(copie);
      const ecrire=(pos,valeur)=>d.setUint32(pos,valeur);
      const temps=bloc("stts"),blocs=bloc("stsc"),media=bloc("mdhd");
      if(bloc("mdat")+4!==entete||u(temps+8)!==1||u(media+16)!==cadence*u(temps+16)||
         u(bloc("mvhd")+16)!==1000||u(bloc("elst")+8)!==1)throw Error("Format du groupe");
      // Garder les offsets intacts en remplaçant le reste de chaque table
      // par un bloc MP4 libre. Le groupe démarre sur une image clé.
      function table(position,taille){
        const reste=u(position-4)-taille;
        if(!reste)return;
        if(reste<8)throw Error("Taille de table");
        ecrire(position-4,taille);
        ecrire(position-4+taille,reste);
        ecrire(position+taille,0x66726565); // free
      }
      const ms=Math.round(n*1000/cadence);
      ecrire(bloc("mvhd")+20,ms);ecrire(bloc("tkhd")+24,ms);ecrire(bloc("elst")+12,ms);
      ecrire(media+20,n*u(temps+16));ecrire(temps+12,n);
      table(sync,20);ecrire(sync+8,1);ecrire(sync+12,1);
      table(blocs,28);ecrire(blocs+8,1);ecrire(blocs+16,n);
      table(tailles,20+4*n);ecrire(tailles+12,n);
      images.forEach((image,i)=>ecrire(tailles+16+i*4,image.n));
      table(absolus,20);ecrire(absolus+8,1);
      ecrire(entete-8,8+fin-debut);
      return new Blob([copie,new Uint8Array(source,debut,fin-debut)],{type:"video/mp4"});
    }
    return {options,largeur,hauteur,groupes,extrait};
  }
  function preparerRelai(source,recu,{options,largeur,hauteur,groupes,extrait},amorce=false){
    const memoire=new Map();
    const incomplets=new Set();
    // Garder les groupes H.264 entiers dans les deux sens, y compris sur PC.
    const voisinage=[0,1,-1,2,-2,3,4,-3];
    const horsCache=(i,n)=>groupes[i].fin<n-4||groupes[i].debut>n+4;
    const toile=document.createElement("canvas");
    toile.className="lecture-duel";toile.width=largeur;toile.height=hauteur;
    toile.dataset.duree=String(72/cadence);
    const ctx=toile.getContext("2d",{alpha:false});
    if(!ctx)return;
    let voulu=0,actuel=-1,lecture=false,ferme=false,sens=1,delai=0,sorties=0;
    // Sur un appareil dont les conversions couleur sont coûteuses, les
    // préparer hors du fil des gestes. Jamais plus de deux images d'avance,
    // aucune attente au rendu, même si le navigateur bloque le worker.
    const pret=new Map();
    let aide=null,enCours=-1,activer=false,conversionsLentes=0;
    let mesurerCout=!!(window.Worker&&window.OffscreenCanvas&&window.VideoFrame?.prototype.clone);
    function viderDessins(){
      for(const image of pret.values())image.close();
      pret.clear();
      aide?.terminate();aide=null;enCours=-1;
    }
    function sansAide(){
      activer=mesurerCout=false;
      viderDessins();
    }
    function preparerDessin(){
      if(!activer||ferme||document.hidden||calme.matches)return;
      const direction=voulu===71?-1:voulu===0?1:sens;
      // Sur téléphone, la pose à l'écran et celle qu'on vient de quitter
      // sont déjà converties. Les réutiliser si le pouce repart en arrière.
      // Deux poses d'avance au plus, quatre dessins en tout, aucun doublon.
      const minimum=telephone.matches?-1:1;
      for(const [i,dessin] of pret){
        const distance=(i-voulu)*direction;
        if(distance<minimum||distance>2){
          dessin.close();pret.delete(i);
        }
      }
      if(enCours!==-1)return;
      for(let pas=1;pas<=2;pas++){
        const i=voulu+pas*direction,original=memoire.get(i);
        if(!original||i===actuel||pret.has(i))continue;
        try{
          if(!aide){
            const agent=aide=new Worker("/Site-Pokemon/assets/pose-film.js");
            agent.onerror=e=>{e.preventDefault();if(aide===agent)sansAide()};
            agent.onmessageerror=()=>{if(aide===agent)sansAide()};
            agent.onmessage=({data})=>{
              if(agent!==aide){data?.close();return}
              if(!data){sansAide();return}
              pret.set(enCours,data);enCours=-1;
              preparerDessin();
            };
          }
          const copie=original.clone();
          enCours=i;
          try{aide.postMessage(copie,[copie])}catch{copie.close();sansAide()}
        }catch{sansAide()}
        break;
      }
    }
    let finSecours=null;
    function reparer(lot){
      if(finSecours||document.hidden||calme.matches||!window.VideoFrame)return;
      const manque=lot.images.filter(({i})=>!memoire.has(i));
      if(manque.length!==1||horsCache(manque[0].i,voulu))return;
      const i=manque[0].i;
      const video=document.createElement("video");
      video.muted=true;video.playsInline=true;video.preload="auto";
      let lien,limite;
      function fermer(){
        clearTimeout(limite);
        video.onerror=video.onloadedmetadata=video.onseeked=null;
        video.removeAttribute("src");video.load();
        if(lien)URL.revokeObjectURL(lien);
        finSecours=null;
      }
      finSecours=fermer;
      video.onerror=fermer;
      video.onloadedmetadata=()=>{
        try{video.currentTime=(i-lot.debut+.5)/cadence}catch{fermer()}
      };
      video.onseeked=()=>{
        try{
          if(ferme||horsCache(i,voulu)||Math.floor(video.currentTime*cadence)!==i-lot.debut)return;
          const image=new VideoFrame(video,{timestamp:Math.round(i*1e6/cadence)});
          memoire.set(i,image);incomplets.delete(lot);
          relai.incomplet=incomplets.size>0;
          montrerPose(indexPose(cible));
        }catch{ /* Le fichier complet prendra le relais. */ }
        finally{fermer()}
      };
      try{
        limite=setTimeout(fermer,700);
        lien=URL.createObjectURL(extrait(lot));
        video.src=lien;
      }catch{fermer()}
    }
    const nettoyer=()=>{
      finSecours?.();
      viderDessins();
      for(const frame of memoire.values())frame.close();
      memoire.clear();
    };
    const abandon=()=>{
      if(ferme)return;
      ferme=true;relai=null;clearTimeout(delai);nettoyer();
      removeEventListener("pagehide",quitter);
      if(dec.state!=="closed")dec.close();
      // Garder le dernier dessin jusqu'à ce que le lecteur de secours
      // dispose réellement de sa première image.
      if(projete&&toile.parentNode&&!ctx.isContextLost?.())dernierPlan=toile;
      else {toile.remove();cadre.classList.remove("relai");fait(0)}
      demande=reflet=-1;
      if(!preparation)natif();
    };
    // Les images restent celles du fichier source. Un groupe ne passe au
    // décodeur qu'une fois toutes ses données reçues, dans l'ordre H.264.
    let disponible=-1;
    // Si le premier groupe arrive seul sur ordinateur, la pose 2
    // épuiserait la réserve presque aussitôt. Préparer les dessins
    // derrière l'affiche jusqu'à réception du deuxième groupe.
    const amorceFragile=()=>!telephone.matches&&!projete&&!retour&&voulu===0&&disponible<7;
    const dec=new VideoDecoder({error:abandon,output:frame=>{
      sorties++;
      const i=Math.round(frame.timestamp*cadence/1e6);
      if(ferme||!groupes[i]||horsCache(i,voulu)){frame.close();return}
      memoire.get(i)?.close();memoire.set(i,frame);
      // Si un démarrage ou un demi-tour attend cette image, la présenter
      // sans attendre la sortie des trois autres images du groupe.
      if(i===voulu&&actuel!==i&&cible>0&&lecture)montrerPose(indexPose(cible));
    }});
    try{dec.configure(options)}catch{abandon();return}
    toile.addEventListener("contextlost",abandon,{once:true});
    function anticiper(){
      if(lecture||ferme||document.hidden||calme.matches||echec)return;
      // Aux extrémités, remplir d'abord le cache dans le sens du retour.
      const direction=voulu===71?-1:voulu===0?1:sens;
      for(const pas of voisinage){
        const i=voulu+pas*direction;
        if(i<0||i>disponible||memoire.has(i)||incomplets.has(groupes[i]))continue;
        const lot=groupes[i];
        const avant=sorties;
        lecture=true;
        try{
          delai=setTimeout(abandon,1200);
          for(const image of lot.images){
            image.chunk??=new EncodedVideoChunk({type:image.i===lot.debut?"key":"delta",
              timestamp:Math.round(1e6*image.i/cadence),data:new Uint8Array(source,image.pos,image.n)});
            dec.decode(image.chunk);
          }
          dec.flush().then(()=>{
            clearTimeout(delai);
            lecture=false;
            if(ferme)return;
            // Un groupe partiel réclamait en boucle l'image manquante.
            // Compter les sorties avant le filtrage du cache, car le sens
            // du geste peut changer pendant le décodage de ces quatre images.
            if(sorties-avant<lot.images.length){
              if(!preparation||sorties===avant){abandon();return}
              // Pendant le téléchargement, garder les poses déjà reçues
              // pour la remontée. Seul le groupe fautif cesse d'être demandé.
              incomplets.add(lot);
              relai.incomplet=true;
              reparer(lot);
            }
            montrerPose(indexPose(cible));
          }).catch(abandon);
        }catch{abandon()}
        break;
      }
    }
    function alimenter(octets){
      const avant=disponible;
      while(disponible<71&&groupes[disponible+1].octets<=octets)
        disponible=groupes[disponible+1].fin;
      if(disponible===avant)return false;
      montrerPose(indexPose(cible));
      return true;
    }
    function montrerPose(n){
      if(ferme||calme.matches||echec||disponible<0||document.hidden)return;
      // Si le débit impose le fichier léger en plein combat, conserver
      // l'image affichée jusqu'à ce que le nouveau flux la rejoigne.
      if(dernierPlan&&cible>0){
        const precedent=Math.floor(Number(dernierPlan.dataset.temps)*cadence);
        if(retour)n=Math.min(n,precedent);
        if(disponible<Math.min(n,precedent))return;
      }
      // En remontant, de nouveaux paquets ne doivent jamais faire
      // repartir le film vers l'avant pendant le téléchargement.
      n=Math.min(n,disponible);
      if(retour&&actuel>=0)n=Math.min(n,actuel);
      if(voulu!==n){
        // Le nouveau décodeur s'ouvre parfois au milieu d'un retour.
        // Décoder dans le sens du doigt dès le premier groupe.
        sens=actuel<0&&retour?-1:Math.sign(n-voulu);
        voulu=n;
        for(const [i,f] of memoire)if(horsCache(i,n)){f.close();memoire.delete(i)}
      }
      if(actuel!==n&&memoire.has(n)){
        const debut=mesurerCout?performance.now():0;
        const dessin=pret.get(n);
        try{ctx.drawImage(dessin||memoire.get(n),0,0)}catch{
          if(!dessin){abandon();return}
          sansAide();
          try{ctx.drawImage(memoire.get(n),0,0)}catch{abandon();return}
        }
        if(debut){
          const cout=performance.now()-debut;
          conversionsLentes=cout>2?conversionsLentes+1:0;
          if(cout>4||conversionsLentes>=3&&telephone.matches){activer=true;mesurerCout=false}
        }
        actuel=n;demande=n;
        if(!toile.parentNode){retirerPlan();plan.append(toile);cadre.classList.add("relai")}
        toile.dataset.temps=((n+.5)/cadence).toFixed(6);
      }
      if(actuel===n&&cible>0&&!amorceFragile())fait(cible);
      anticiper();
      preparerDessin();
    }
    function quitter(e){
      if(!e.persisted){ferme=true;clearTimeout(delai);nettoyer();if(dec.state!=="closed")dec.close()}
    }
    addEventListener("pagehide",quitter);
    const epuise=()=>amorceFragile()||disponible<71&&indexPose(cible)>=disponible-2;
    const enReserve=i=>memoire.has(i);
    // Garder de l'avance sur les octets reçus. Une douzaine d'images
    // représente environ 400 ms de défilement tactile à vitesse normale.
    function rythme(){
      if(disponible===71)return 1;
      const avance=disponible-voulu;
      if(voulu<2&&!amorceFragile())return 1;
      // Avec vingt poses disponibles, le téléphone a plus de 650 ms
      // d'avance à vitesse simple. Ne freiner que sur les groupes qui
      // restent, indépendamment de la longueur totale du film.
      if(telephone.matches)return .52+.44*borne((avance-2)/18);
      const reserve=Math.max(14,.72*(71-voulu));
      return .30+.70*borne((avance-4)/reserve);
    }
    // Au changement de sens tactile, préparer les voisines du retour
    // dès le contact, sans attendre le passage à l'image suivante.
    function orienter(direction){
      if(sens===direction)return;
      sens=direction;
      anticiper();
      preparerDessin();
    }
    relai={montrerPose,alimenter,abandon,toile,nettoyer,epuise,enReserve,rythme,amorce,orienter,
      derniere:()=>disponible};
    alimenter(recu);
  }

  // Étendre les couleurs du ciel et du sol hors du cadre en portrait.
  // Le film ne tourne pas et les deux adversaires restent dans le champ.
  let vignette=null;
  function prolonger(){
    if(!c||!etroit||(projete&&!relai&&film.seeking))return;
    const pose=projete?demande:-2;
    if(reflet===pose || (projete?!relai&&film.readyState<2:!tirage.naturalWidth))return;
    // La toile contient déjà la conversion couleur du film. Prendre les
    // deux bandes dans ce dessin évite de convertir encore deux fois
    // la même image H.264 sur les téléphones sans accélération graphique.
    let source=projete?(relai?.toile||film):tirage;
    let w=source.videoWidth||source.naturalWidth||source.width;
    let h=source.videoHeight||source.naturalHeight||source.height;
    if(!w||!h)return;
    try{
      // Sur le lecteur HTML, une seule copie vidéo suffit aussi. Garder
      // la même échelle que les deux bandes de 100 × 80 pixels.
      if(source===film){
        preparerPalette();
        if(palette?.naturalWidth===450&&palette.naturalHeight===640&&
           Math.round(film.duration*cadence)===72&&pose>=0&&pose<72){
          c.drawImage(palette,(pose%9)*50,Math.floor(pose/9)*80,50,80,0,0,100,160);
          reflet=pose;
          return;
        }
        if(!vignette){
          const apercu=document.createElement("canvas");
          apercu.width=100;apercu.height=Math.ceil(80/.225);
          vignette=apercu.getContext("2d",{alpha:false});
        }
        if(vignette){
          w=100;h=80/.225;
          vignette.drawImage(film,0,0,w,h);
          source=vignette.canvas;
        }
      }
      c.drawImage(source,0,0,w,h*.225,0,0,100,80);
      c.drawImage(source,0,h*.775,w,h*.225,0,80,100,80);
    }catch{return}
    reflet=pose;
  }
  // Certains décodeurs signalent la fin de recherche avant la composition.
  // Recaler les couleurs du portrait sur la dernière image réellement affichée.
  let attendu=0;
  function verifierFond(){
    if(!etroit||!film.requestVideoFrameCallback||attendu)return;
    if(palette?.naturalWidth===450&&palette.naturalHeight===640)return;
    attendu=film.requestVideoFrameCallback((_,image)=>{
      attendu=0;
      if(!projete||!etroit||film.seeking)return;
      if(Math.round(image.mediaTime*cadence)!==demande){verifierFond();return}
      reflet=-1;
      prolonger();
    });
  }
  const noms=cadre.querySelector(".duellistes");
  const gauche=noms.querySelector(".psy"),droite=noms.querySelector(".spectre");
  const traits=noms.querySelectorAll("i");
  let decalage=-1,longueur=-1;
  const plan=cadre.querySelector(".plan-duel");
  // La teinte reste sous le dégradé et les légendes. Seule son opacité
  // change, sans repeindre le dégradé à chaque image d'entrée ou de sortie.
  const voile=document.createElement("div");
  voile.className="teinte-duel";
  plan.after(voile);
  const borne=x=>Math.max(0,Math.min(x,1));
  const indexPose=t=>Math.min(71,Math.round(t/fin*71));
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
      // Éviter de recalculer les styles hérités des titres à chaque
      // mouvement des deux traits. Les courbes et positions sont inchangées.
      const ecart=+((1-largeur)*28).toFixed(2);
      if(ecart!==decalage){
        decalage=ecart;
        gauche.style.transform="translateX("+(-ecart)+"px)";
        droite.style.transform="translateX("+ecart+"px)";
      }
      const fraction=+avance.toFixed(4);
      if(longueur!==fraction){
        longueur=fraction;
        for(const trait of traits)trait.style.transform="scaleX("+(.32+fraction*.8)+")";
      }
    }
    const zoom=1+.053*passage(.03,.365,t)-.053*passage(.365,.595,t)+.025*passage(.62,.798,t);
    plan.style.transform=zoom===1?"":"translate3d(-50%,-50%,0) scale("+zoom.toFixed(4)+")";
  }
  function fait(t){
    const oui=t>0&&charge&&!calme.matches&&!echec&&(!!relai||film.readyState>=2);
    if(!oui||!relai)retirerPlan();
    if(oui!==projete){
      projete=oui;
      cadre.classList.toggle("projete",oui);
    }
    const rendu=projete?"video":"affiche";
    if(groupe.dataset.rendu!==rendu)groupe.dataset.rendu=rendu;
    prolonger();
  }
  function repli(){
    if(echec||relai)return;
    const disponible=[url,compact,hd].find(src=>!tentatives.has(src));
    if(disponible){
      if(adresse)URL.revokeObjectURL(adresse);
      adresse=null;url=disponible;natif();return;
    }
    echec=true;cinematographie(0);fait(0);
  }
  // Sur WebKit, même en pause, un seek terminé peut se trouver plusieurs
  // images après la cible si le fil principal a été occupé. Garder la même
  // pose demandée et retenter au rafraîchissement suivant, jamais en boucle
  // dans les événements seeked / canplay.
  let reprises=0,rechercheDepuis=-Infinity,relances=0,recherche=0,finPresentee=false;
  let rechercheFinie=-Infinity;
  function caler(n,offset){
    clearTimeout(recherche);
    finPresentee=false;
    function appliquer(){
      recherche=0;
      if(relai||echec||demande!==n||calme.matches||document.hidden)return;
      rechercheDepuis=performance.now();
      try{film.currentTime=(n+offset)/cadence;verifierFond()}catch{repli()}
    }
    // Laisser le navigateur terminer l'image en cours avant de déplacer
    // la tête de lecture. Un geste opposé peut encore remplacer la demande.
    if(telephone.matches&&projete&&offset===.5){
      // Le décodeur peut toujours libérer la surface de la recherche
      // précédente au moment où il émet seeked. Ne pas le rappeler aussitôt.
      recherche=setTimeout(appliquer,Math.max(0,8-(performance.now()-rechercheFinie)));
    }
    else appliquer();
  }
  function chercher(e){
    if(!charge||echec||calme.matches||document.hidden)return;
    if(relai){
      relai.montrerPose(indexPose(cible));
      return;
    }
    if(preparation||!Number.isFinite(film.duration))return;
    const max=Math.max(0,Math.round(film.duration*cadence)-1);
    const n=Math.min(max,Math.round(cible/fin*max));
    // Un dernier événement de l'ancienne pose peut arriver avant que
    // la recherche différée de la nouvelle ait réellement commencé.
    if(film.seeking||(recherche&&demande===n))return;
    if(e?.type==="seeked")rechercheFinie=performance.now();
    if(e?.type==="seeked"&&demande>=0&&demande!==n&&cible>0)fait(cible);
    const affiche=Math.floor(film.currentTime*cadence);
    if(demande!==n){
      reprises=relances=0;
      demande=n;
      // Si seules les métadonnées sont disponibles, demander explicitement
      // la première image même quand la position initiale est déjà à zéro.
      if(film.readyState<2||affiche!==n){
        caler(n,.5);
        return;
      }
    }else if(e?.type==="seeked"&&!reprises&&affiche!==n){
      reprises++;
      caler(n,affiche>n?.08:.72);
      return;
    }
    if(film.readyState>=2)fait(cible);
  }
  function montrer(instant){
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
    const y=window.positionOrbite?.(instant)??scrollY;
    // Le film est encore entier à l'arrivée des cartes. Son décor laisse
    // ensuite place au ciel pendant la première rotation, sans bord de cadre.
    const avance=(y-entree)/duree;
    const sortie=calme.matches?0:passage(.04,.96,avance);
    const ombre=calme.matches?0:passage(-1.07,-.12,avance)*.28;
    const a=String(+(1-sortie).toFixed(4));
    const densite=String(+ombre.toFixed(3));
    if(voile.style.opacity!==densite)voile.style.opacity=densite;
    if(cadre.style.opacity!==a)cadre.style.opacity=a;
    const vue=sortie===1?"hidden":"";
    const reprise=!vue&&cadre.style.visibility==="hidden";
    if(cadre.style.visibility!==vue){
      cadre.style.visibility=vue;
      clearTimeout(liberer);
      if(vue)liberer=setTimeout(()=>relai?.nettoyer(),2400);
    }
    const t=calme.matches?0:borne((y-depart)/course);
    // Au retour d'un lien direct vers la collection, le film redevient
    // visible avant que la position normalisée ne quitte la dernière pose.
    if(!charge&&t>0&&sortie<1)charger();
    if(t===dernier){
      // Dès que le film réapparaît derrière les cartes, précharger les
      // derniers groupes libérés hors écran, avant le premier geste retour.
      if(reprise&&relai&&!calme.matches)chercher();
      return;
    }
    // Le zoom et les légendes suivent tous les rafraîchissements. Quand la
    // même image reste affichée, inutile de reparcourir le cache à 60/120 Hz.
    // L'arrivée de nouveaux octets et les fins de décodage ont leur propre rappel.
    const memePose=relai&&projete&&t>0&&dernier>=0&&!reprise&&demande===indexPose(t);
    if(t!==cible)retour=t<cible;
    cible=dernier=t;
    cinematographie(calme.matches||economiser||echec?0:t);
    if(calme.matches||echec||economiser){fait(0);return}
    if(memePose)return;
    if(!t)fait(0);
    chercher();
  }
  function demander(){if(!raf)raf=requestAnimationFrame(montrer)}
  // Le trajet piloté et sa pose vidéo partagent le même rafraîchissement.
  // Les défilements libres gardent leur propre rappel (liens, barre, zoom).
  const lecteur={
    rythme(rapide){
      rafale=rapide;
      return relai?.rythme() ?? (dernierPlan ? .52 : 1);
    },
    afficher(t){
      if(raf)cancelAnimationFrame(raf);
      montrer(t);
    },
    pret(n,sens){
      if(echec||economiser||calme.matches)return true;
      // Si le geste est annulé avant même le premier dessin, l'affiche
      // d'accueil est déjà visible. Le retour ne dépend plus du réseau.
      if(sens===0&&n===0&&!projete)return true;
      // Depuis un lien vers le studio, le transfert peut s'arrêter avant
      // la fin du film. En remontant, ne pas attendre une pose plus récente
      // que le dessin conservé : le lecteur ne repartira pas en avant.
      if(sens<0&&projete&&demande>=0&&demande<n)return true;
      // Une recherche peut rester ouverte plusieurs secondes sur WebKit.
      // Ne pas relancer à chaque rafraîchissement, ni chercher hors tampon.
      // Décaler la requête dans la même image pour sortir du seek suspendu.
      if(!relai&&!preparation&&telephone.matches&&film.seeking&&film.readyState>=2&&
         n===indexPose(cible)&&relances<2&&performance.now()-rechercheDepuis>200*(relances+1)){
        demande=n;
        caler(n,++relances===1?.26:.58);
        return false;
      }
      if(demande!==n)return false;
      if(relai)return projete&&relai.enReserve(n+sens);
      // Une demande de recherche HTML précède la disponibilité de l'image.
      if(recherche||preparation||film.seeking||film.readyState<2)return false;
      const affiche=Math.floor(film.currentTime*cadence);
      // Laisser au lecteur natif une présentation entre deux recherches
      // rapprochées. Le chemin WebCodecs conserve sa cadence indépendante.
      if(sens&&telephone.matches&&performance.now()-rechercheDepuis<29)return false;
      if(affiche===n&&!projete){
        if(cible>0)fait(cible);
        return false;
      }
      if(affiche!==n){
        if(!telephone.matches||n!==indexPose(cible))return false;
        if(performance.now()-rechercheDepuis<16)return false;
        // Un décodeur qui arrondit systématiquement à la même image ne
        // doit pas immobiliser la caméra pendant tout le délai de secours.
        if(reprises>=5)return true;
        reprises++;
        caler(n,affiche>n?.08:.72);
        return false;
      }
      // L'affiche et les cartes peuvent masquer la dernière pose. Lui
      // réserver le rafraîchissement où elle vient d'être confirmée.
      if(!sens&&!finPresentee){finPresentee=true;return false}
      // Une recherche hors tampon peut interrompre le téléchargement et
      // relancer plusieurs requêtes de plage lors d'une remontée immédiate.
      if(film.networkState===film.NETWORK_LOADING&&!telephone.matches){
        // Certains lecteurs WebKit ne publient aucune plage de tampon
        // alors qu'ils annoncent des données disponibles et savent chercher.
        const suivant=(n+sens+.5)/cadence;
        let plages=film.buffered;
        if(!plages.length)plages=film.seekable;
        for(let i=0;i<plages.length;i++){
          if(plages.start(i)<=suivant&&suivant<=plages.end(i))return true;
        }
        return false;
      }
      return true;
    }
  };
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
  tirage.addEventListener("load",()=>prolonger());
  if(window.ResizeObserver){
    const ro=new ResizeObserver(dimensions);ro.observe(groupe);ro.observe(cadre);ro.observe(studio);
  }
  addEventListener("scroll",demander,{passive:true});
  addEventListener("resize",dimensions);
  addEventListener("pageshow",e=>{if(e.persisted||location.hash)dimensions()});
  // Le script est différé et l'affiche déjà demandée en priorité.
  // Préparer le combat en parallèle, sans attendre la fin de l'intro.
  function amorcer(){
    if(document.hidden||scrollY>0||location.hash&&location.hash!=="#contenu")return;
    charger();
  }
  amorcer();
  addEventListener("touchstart",()=>{
    if(telephone.matches&&scrollY<2)charger();
    if(!relai&&!preparation&&!echec&&film.hasAttribute("src")&&!film.readyState&&
       film.networkState===film.NETWORK_IDLE)film.load();
  },{passive:true});
  addEventListener("orbite:depart-duel",e=>{
    rafale=false;
    charger();
    if(e.detail)e.detail.lecteur=lecteur;
    if(e.detail?.tactile){
      retour=e.detail.sens<0;
      if(!retour)verifierDepart?.(true);
      relai?.orienter(e.detail.sens);
    }
    // Au retour après une longue visite hors champ, la dernière image
    // reste à l'écran mais les groupes voisins ont pu être libérés.
    if(relai&&(cible===0||cible===1)&&!relai.enReserve(cible===1?70:1))chercher();
  });
  if(tirage.complete)prolonger();
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)relai?.nettoyer();
    else {dimensions();amorcer()}
  });
  calme.addEventListener("change",()=>{
    if(calme.matches)relai?.nettoyer();
    dimensions();
  });
  groupe.dataset.rendu="affiche";
  if(location.hash||scrollY>0)demander();
})();
