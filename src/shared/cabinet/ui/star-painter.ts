/** Проекция объёмной звезды с закруглёнными лучами и бликом. */
export function starPainter(context: CanvasRenderingContext2D) {
  const c = context;
  const tau = 2 * Math.PI;
  function tip(i: number): [number, number] {
    const a = (i * tau) / 10,
      r = i % 2 ? 44 : 86;
    return [Math.sin(a) * r, -Math.cos(a) * r];
  }
  const shape = new Path2D();
  for (let i = 0; i < 10; i++) {
    const p = tip(i),
      prev = tip((i + 9) % 10),
      next = tip((i + 1) % 10),
      round = i % 2 ? 0.17 : 0.285;
    const point = (q: [number, number]): [number, number] => [
      p[0] + (q[0] - p[0]) * round,
      p[1] + (q[1] - p[1]) * round,
    ];
    if (!i) shape.moveTo(...point(prev));
    else shape.lineTo(...point(prev));
    shape.quadraticCurveTo(p[0], p[1], ...point(next));
  }
  shape.closePath();
  function paint(t: number) {
    c.clearRect(0, 0, 400, 400);
    const a = Math.min(1, t / 0.8),
      h = 4 * a * (1 - a),
      land = Math.sin((Math.PI * Math.max(0, t - 0.8)) / 0.2);
    const turn = -0.3 + tau * (a * a * (3 - 2 * a)),
      cos = Math.cos(turn),
      sin = Math.sin(turn);
    const x = 215 - 18 * h,
      y = 260 - 98 * h + 9 * land;
    c.save();
    c.translate(x, y);
    c.rotate(-0.16 + 0.29 * h - 0.06 * land);
    const halo = c.createRadialGradient(0, 0, 8, 0, 0, 106);
    halo.addColorStop(0, "rgba(255,209,59,.40)");
    halo.addColorStop(1, "rgba(255,214,78,0)");
    c.fillStyle = halo;
    c.fillRect(-107, -107, 214, 214);
    const layer = (z: number, scale: number, fill: CanvasGradient) => {
      c.save();
      c.translate(sin * z, 0);
      c.scale(cos * scale, scale);
      c.fillStyle = fill;
      c.fill(shape);
      c.restore();
    };
    const sign = cos < 0 ? -1 : 1;
    const side = c.createLinearGradient(0, -70, 0, 68);
    side.addColorStop(0, "#ffec82");
    side.addColorStop(0.4, "#ffab15");
    side.addColorStop(0.8, "#ed7717");
    side.addColorStop(1, "#e56b0a");
    const edge = c.createLinearGradient(-24, -72, 17, 64);
    edge.addColorStop(0, "#ffffc7");
    edge.addColorStop(0.41, "#ffe344");
    edge.addColorStop(0.82, "#ffbc0a");
    edge.addColorStop(1, "#ff8616");
    const gold = c.createRadialGradient(-26 + 15 * sin, -42, 6, 0, -13, 82);
    gold.addColorStop(0, "#fff88e");
    gold.addColorStop(0.36, "#ffdf30");
    gold.addColorStop(0.76, "#ffc01b");
    gold.addColorStop(1, "#ffa20e");
    const n = Math.ceil(26 * Math.abs(sin) + 6);
    for (let k = 0; k <= n; k++) {
      const k1 = (2 * k) / n - 1;
      layer(sign * 15 * k1, 1 - 0.041 * Math.pow(k1, 4), side);
    }
    for (let j = 0; j <= 7; j++) layer((15 + 0.65 * j) * sign, 0.96 - j * 0.012, edge);
    layer(20 * sign, 0.88, gold);
    c.save();
    c.translate(sin * sign * 20, 0);
    c.scale(cos, 1);
    c.clip(shape);
    const shimmer = c.createLinearGradient(-59 + sin * 57, -26, 5 + sin * 57, -4);
    shimmer.addColorStop(0, "rgba(255,255,255,0)");
    shimmer.addColorStop(0.52, "rgba(255,255,255,.36)");
    shimmer.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = shimmer;
    c.fillRect(-90, -82, 180, 167);
    c.restore();
    c.restore();
    function glint(x: number, y: number, r: number, angle: number, col: string) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, -r);
      for (let i = 0; i < 4; i++) {
        c.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
        c.rotate(Math.PI / 2);
      }
      c.fill();
      c.restore();
    }
    glint(125, 180 - 19 * h, 13 + 4 * h, 0.12, "#fff");
    glint(270, 156 - 28 * h, 8 + 4 * h, -0.1, "#ffbb25");
    if (t > 0 && t < 1) {
      for (let j = 0; j < 7; j++) {
        const u = Math.min(1, Math.max(0, (t - 0.15 - (j % 3) * 0.06) / 0.64)),
          dir = 2.3 + j * 0.67,
          dist = 72 + 80 * (1 - (1 - u) * (1 - u));
        glint(
          201 + Math.cos(dir) * dist,
          172 + Math.sin(dir) * dist * 0.8 + 44 * u * u,
          Math.sin(Math.PI * u) * (j % 2 ? 15 : 10),
          u * 0.9,
          j % 3 === 0 ? "#fff" : j % 3 === 1 ? "#ffb718" : "#7195ff",
        );
      }
    }
  }

  return paint;
}
