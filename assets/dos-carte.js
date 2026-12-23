/* Dos de la série Orbite. Projection à plat, une seule fois par atlas. */
self.dosOrbite = async (c, pause) => {
  const tau = Math.PI * 2;
  let seed = 13471;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const tons = (g, tableau) => {
    for (const [t, couleur] of tableau) g.addColorStop(t, couleur);
    return g;
  };
  const radial = (x, y, r, tab) => tons(c.createRadialGradient(x, y, 0, x, y, r), tab);
  const disque = (x, y, r, fond) => {
    c.beginPath(); c.arc(x, y, r, 0, tau);
    c.fillStyle = fond; c.fill();
  };
  const reflet = (x, y, rx, ry, angle, nuance) => {
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(rx, ry);
    disque(0, 0, 1, radial(0, 0, 1, [[0, nuance], [1, "#c8edff00"]]));
    c.restore();
  };
  const metal = (r) => tons(c.createLinearGradient(-r * .76, -r, r * .76, r), [
    [0, "#102043"], [.1, "#b2caff"], [.21, "#fff"], [.32, "#567fad"],
    [.45, "#16294e"], [.535, "#e1fbff"], [.54, "#5570a3"], [.63, "#142542"],
    [.81, "#f5faff"], [.9, "#91bcff"], [1, "#030e35"]
  ]);
  c.save();
  c.translate(504, 704);
  c.fillStyle = radial(0, 0, 827, [
    [0, "#f5ffff"], [.26, "#b1edff"], [.31, "#278bff"], [.405, "#0b3bd3"],
    [.54, "#082694"], [.68, "#07104e"], [.89, "#020624"], [1, "#010617"]
  ]);
  c.fillRect(-504, -704, 1008, 1408);
  c.save();
  c.globalCompositeOperation = "lighter";
  reflet(-293, -124, 129, 421, .52, "#008be89a");
  reflet(324, 121, 112, 384, .53, "#3d57dcb0");
  // Six bras de matière lumineuse, chacun doublé de filets en réserve.
  const ruban = radial(0, 0, 594, [
    [0, "#50caff"], [.38, "#73c7ff"], [.52, "#5dcaffaa"], [.68, "#358af679"], [1, "#0016ff00"]
  ]);
  c.fillStyle = ruban;
  for (let k = 0; k < 160; k++) {
    if (pause && k % 40 === 0) await pause();
    const phase = k % 6 * tau / 6 + (rand() - .5) * .46;
    const largeur = k < 18 ? .16 * rand() + .056 : .034 * rand() + .003;
    const torsion = rand() * .75 + 2.44;
    const depart = rand() * .26, fin = .55 + rand() * .45;
    c.globalAlpha = k < 18 ? .21 : .08 + .51 * rand();
    c.beginPath();
    for (let j = 0; j <= 80; j++) {
      const t = Math.min(j, 80 - j) / 40;
      const p = depart + (fin - depart) * t;
      const a = phase + torsion * p * (1.5 - p * .5) + (j > 40 ? largeur * Math.sin(Math.PI * t) : 0);
      const r = 196 + p * 425;
      c.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    c.fill();
  }
  c.globalAlpha = 1;
  // Les éclats suivent la vitesse tangentielle du tourbillon.
  for (let k = 0; k < 480; k++) {
    if (pause && k % 160 === 0) await pause();
    const a = rand() * tau, r = 218 + rand() ** 1.65 * 340;
    const l = 1.4 + rand() ** 6 * 51, w = .65 + rand() ** 4 * 3.8;
    const x = r * Math.cos(a), y = r * Math.sin(a);
    c.fillStyle = k % 4 ? "#a5eaff" : "#b2b6ff";
    c.globalAlpha = .18 + rand() * .68;
    c.beginPath(); c.ellipse(x, y, l, w, a + 1.24, 0, tau); c.fill();
    if (k % 17 === 0) {
      reflet(x, y, 28, 4, -.33, "#d5ffff");
      reflet(x, y, 3, 21, -.33, "#c6ecff");
    }
  }
  c.globalAlpha = 1;
  for (const a of [-.32, 2.82]) {
    const x = 241 * Math.cos(a), y = 241 * Math.sin(a);
    reflet(x, y, 148, 105, a, "#99ffff");
    reflet(x, y, 307, 7, a, "#ebffff");
  }
  c.restore();
  // Corps laqué. La courbure de la ceinture donne la perspective du dessous.
  if (pause) await pause();
  c.save();
  c.rotate(-.295);
  disque(0, 18, 245, radial(0, 18, 245, [[0, "#000416"], [.82, "#000827f2"], [1, "#00116800"]]));
  disque(0, 0, 224, metal(224));
  c.beginPath(); c.arc(0, 0, 221, 0, tau); c.clip();
  c.fillStyle = radial(-123, 51, 364, [
    [0, "#fff"], [.35, "#e4f0ff"], [.54, "#a2b3d2"], [.75, "#435481"], [.95, "#1a2543"], [1, "#699bde"]
  ]);
  c.fillRect(-224, -224, 448, 448);
  c.beginPath(); c.arc(0, 0, 225, Math.PI, tau);
  c.ellipse(0, 0, 225, 49, 0, 0, Math.PI);
  c.fillStyle = radial(-80, -107, 309, [
    [0, "#ff8e64"], [.22, "#fc3627"], [.44, "#eb0d16"], [.71, "#a90013"], [.88, "#46021f"], [1, "#190b24"]
  ]);
  c.fill();
  disque(0, 0, 222, radial(0, 0, 222, [
    [0, "#00001600"], [.74, "#18031900"], [.916, "#04133352"],
    [.965, "#8ebfff58"], [.99, "#cde8ffba"], [1, "#f7ffff"]
  ]));
  const sangle = () => {
    c.beginPath(); c.ellipse(0, 0, 224, 49, 0, 0, Math.PI);
    c.stroke();
  };
  c.strokeStyle = metal(213); c.lineWidth = 45; sangle();
  c.strokeStyle = "#030618"; c.lineWidth = 39; sangle();
  c.strokeStyle = "#242e49"; c.lineWidth = 27; sangle();
  c.strokeStyle = "#060917"; c.lineWidth = 17; sangle();
  // Réflexion du grand diffuseur puis reflets étroits sur les bords polis.
  reflet(-78, -157, 111, 51, -.42, "#fffaffda");
  c.lineCap = "round";
  c.beginPath(); c.arc(0, 0, 186, 3.86, 4.64); c.lineWidth = 13;
  c.strokeStyle = "#fff9eede"; c.stroke();
  c.beginPath(); c.arc(0, 0, 202, 5.29, 6.05); c.lineWidth = 4;
  c.strokeStyle = "#ffe1d7de"; c.stroke();
  c.beginPath(); c.arc(0, 0, 205, .44, 1.1); c.lineWidth = 6;
  c.strokeStyle = "#7de6ff"; c.stroke();
  reflet(-146, 97, 60, 16, .95, "#ffffffd6");
  c.translate(0, 47);
  disque(0, 10, 110, radial(0, 10, 110, [[0, "#010822"], [.68, "#08133699"], [1, "#08133600"]]));
  disque(0, 0, 85, metal(85));
  disque(0, 0, 81, "#060817");
  disque(0, 0, 73, "#1e2945");
  disque(0, 0, 69, metal(69));
  disque(0, 0, 60, "#040a1a");
  disque(0, 0, 54, "#90f4ff");
  disque(0, 0, 48, metal(48));
  disque(0, 0, 39, radial(-12, -16, 61, [[0, "#fff"], [.69, "#ebfbff"], [.97, "#82c9f5"], [1, "#5082af"]]));
  reflet(-18, -52, 72, 9, 0, "#d1ffff");
  c.restore();
  // La découpe extérieure est fournie par le moteur de rendu.
  c.lineJoin = "round";
  const cadre = (inset, rayon, epaisseur, couleur) => {
    c.strokeStyle = couleur; c.lineWidth = epaisseur;
    c.beginPath(); c.roundRect(inset - 504, inset - 704, 1008 - 2 * inset, 1408 - 2 * inset, rayon); c.stroke();
  };
  cadre(9, 43, 19, metal(601));
  cadre(21, 31, 7, "#030823");
  cadre(27, 25, 4, "#90baff");
  cadre(36, 16, 1.7, "#b8ddff8a");
  c.restore();
};
