/* Cartes en perspective pour les appareils sans WebGL. Les deux moteurs
   partagent les mêmes impressions, la même focale et les mêmes poses. */
(() => {
  "use strict";
  const largeur = 63 / 88, arrondi = 52 / 1408, focale = 3.65;

  self.secoursOrbite = async (canvas, articles, atlas) => {
    const c = canvas.getContext("2d");
    if (!c) throw Error("Rendu 2D indisponible");
    const faces = await self.impressionOrbite(atlas);
    const vignettes = [];
    function vignette(id) {
      if (vignettes[id]) return vignettes[id];
      // Une face de grande taille ou hors champ n'a pas besoin de copie.
      // Garder le dessin d'origine si la petite surface n'est pas disponible.
      const toile = typeof document === "undefined"
        ? new OffscreenCanvas(504, 704) : document.createElement("canvas");
      if (toile.width !== 504) toile.width = 504;
      if (toile.height !== 704) toile.height = 704;
      const contexte = toile.getContext("2d");
      if (!contexte) return faces[id];
      contexte.drawImage(faces[id], 0, 0, 504, 704);
      return vignettes[id] = toile;
    }
    function degrade(x, y, stops) {
      const g = c.createLinearGradient(-x, -y, x, y);
      for (const [position, couleur] of stops) g.addColorStop(position, couleur);
      return g;
    }
    const metal = degrade(.21, .46, [
      [0, "#55626d"], [.14, "#f7ffff"], [.26, "#616c88"], [.51, "#e4faff"],
      [.69, "#555064"], [.84, "#fdf4d5"], [1, "#aaaab9"]
    ]);
    const prisme = degrade(.4, 0, [
      [0, "#efe5ff00"], [.19, "#8c90ff30"], [.28, "#37c1ff41"], [.375, "#6effc455"],
      [.433, "#fffc9060"], [.49, "#ffb5a35b"], [.532, "#ffe6fd81"], [.55, "#ffffffd3"],
      [.573, "#ffe9fe7d"], [.63, "#e787ff40"], [.78, "#76d2fc38"], [1, "#9bedff00"]
    ]);

    // Une grille adaptative déforme le dessin selon la perspective. Chaque
    // triangle possède sa propre transformation affine du dessin d'origine.
    const X = new Float64Array(81), Y = new Float64Array(81);
    function impression(texture, n, px) {
      const w = texture.width / n, h = texture.height / n;
      const m = Math.min(.09, 2 * n / px); // Recouvrir les joints anti-crénelés.
      const taille = 1 + 2 * m;
      function triangle(i, j, a, b, d, inverse) {
        const signe = inverse ? -1 : 1;
        const ux = (X[b] - X[a]) * signe, uy = (Y[b] - Y[a]) * signe;
        const vx = (X[d] - X[a]) * signe, vy = (Y[d] - Y[a]) * signe;
        c.save();
        c.transform(ux, uy, vx, vy,
          X[a] - (inverse ? ux + vx : 0), Y[a] - (inverse ? uy + vy : 0));
        c.beginPath();
        if (inverse) {
          c.moveTo(1 + m, 1 + m);
          c.lineTo(-2 * m, 1 + m);
          c.lineTo(1 + m, -2 * m);
        } else {
          c.moveTo(-m, -m);
          c.lineTo(1 + 2 * m, -m);
          c.lineTo(-m, 1 + 2 * m);
        }
        c.closePath();
        c.clip();
        c.drawImage(texture, (i - m) * w, (j - m) * h, taille * w, taille * h,
          -m, -m, taille, taille);
        c.restore();
      }
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const a = i + j * (n + 1), b = a + 1, d = a + n + 1;
          triangle(i, j, a, b, d, false);
          triangle(i, j, d + 1, d, b, true);
        }
      }
    }

    function carte(p, px) {
      const sy = Math.sin(p.ry), cy = Math.cos(p.ry);
      const sx = Math.sin(p.rx), cx = Math.cos(p.rx);
      const normale = cy * cx, face = normale >= 0 ? 1 : -1;
      const dx = sy * cx * face / focale, dy = sx / focale;
      const xx = cy * face, yx = -sx * sy * face;
      const lumiere = Math.min(1, Math.max(0, p.lumiere));
      function projeter(x, y, i) {
        const echelle = 1 / (1 + dx * x + dy * y);
        X[i] = xx * x * echelle;
        Y[i] = (yx * x + cx * y) * echelle;
      }
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rz);
      c.scale(p.h, p.h);

      const contour = new Path2D();
      for (let j = 0; j < 4; j++) {
        const a = j === 0 || j === 3 ? -1 : 1, b = j < 2 ? -1 : 1;
        const r = arrondi * .552285;
        projeter(a * largeur / 2, b * (.5 - arrondi), 0);
        projeter(a * largeur / 2, b * (.5 - arrondi + r), 1);
        projeter(a * (largeur / 2 - arrondi + r), b * .5, 2);
        projeter(a * (largeur / 2 - arrondi), b * .5, 3);
        if (!j) contour.moveTo(X[0], Y[0]);
        else contour.lineTo(X[j % 2 ? 3 : 0], Y[j % 2 ? 3 : 0]);
        if (j % 2) contour.bezierCurveTo(X[2], Y[2], X[1], Y[1], X[0], Y[0]);
        else contour.bezierCurveTo(X[1], Y[1], X[2], Y[2], X[3], Y[3]);
      }
      contour.closePath();

      // La tranche reste visible même lorsque la carte est vue de profil.
      c.strokeStyle = metal;
      c.lineWidth = Math.max(1.3 / px, .003 + .004 * (1 - Math.abs(normale)));
      c.globalAlpha = .4 + .6 * lumiere;
      c.stroke(contour);
      if (Math.abs(normale) > .005) {
        c.clip(contour);
        c.globalAlpha = 1;
        c.fillStyle = "#0a101d";
        c.fillRect(-.72, -.72, 1.44, 1.44);
        const variation = largeur * Math.abs(dx) + Math.abs(dy);
        const n = Math.min(6, Math.max(1, Math.ceil(Math.sqrt(.105 * variation * px))));
        for (let j = 0; j <= n; j++) {
          for (let i = 0; i <= n; i++) {
            projeter((i / n - .5) * largeur, j / n - .5, i + j * (n + 1));
          }
        }
        const id = face > 0 ? p.modele : 3;
        impression(px > 665 ? faces[id] : vignette(id), n, px);
        if (lumiere < 1) {
          c.globalAlpha = 1 - lumiere;
          c.fillRect(-.72, -.72, 1.44, 1.44);
        }
        c.globalAlpha = .12 + .46 * lumiere;
        c.translate(.22 + face * (sy * .94 + sx * .4), 0);
        c.rotate(-.47 + .22 * sx);
        c.fillStyle = prisme;
        c.fillRect(-.41, -1.3, .82, 2.6);
      }
      c.restore();
    }

    return {
      remplacer(i, image) {
        for(const format of [faces[i], vignettes[i]]){
          if(!format)continue;
          const ctx=format.getContext("2d");
          ctx.clearRect(0,0,format.width,format.height);
          ctx.drawImage(image,0,0,format.width,format.height);
        }
      },
      dessiner(liste, w, h) {
        if (!(w > 0 && h > 0)) return;
        const dpr = canvas.width / w;
        c.setTransform(dpr, 0, 0, canvas.height / h, 0, 0);
        c.clearRect(0, 0, w, h);
        for (const p of liste) {
          const r = p.h * .75;
          if (p.h < 1 || p.x < -r || p.x > w + r || p.y < -r || p.y > h + r) continue;
          carte(p, p.h * dpr);
        }
      }
    };
  };
})();
