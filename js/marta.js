// Marta: esqueleto, gestos, mirada, parpadeo y boca. El modelo sale de generar_marta.py.
// Todo se crea una vez en el constructor; después solo se mueven huesos y vértices ya creados.
import * as THREE from 'three';
import { modelo, comunes, sombra } from './taller.js';

const V = THREE.Vector3, Q = THREE.Quaternion, { clamp, smoothstep, damp } = THREE.MathUtils, v = (a) => new V(...a);
const giro = (a, b, c) => new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, c));
const base = (dir, polo) => { const a = dir.clone().normalize(), b = polo.clone().addScaledVector(a, -polo.dot(a)).normalize(); return giro(a, b, new V().crossVectors(a, b)); };

// ---------- Aspecto: luz suave de taller, piel y tela mates, pelo y zapatos con algo de brillo ----------
export function material(ruido, piel = true) {
  return new THREE.ShaderMaterial({
    uniforms: { ...comunes, ruido: { value: ruido } }, vertexColors: true, defines: piel ? {} : { LISO: 1 },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      uniform mat4 aSala; attribute float gloss; varying vec3 vC, vP, vN, vO, vR; varying float vG;
      void main(){ vC=color.rgb; vG=gloss; vR=position;
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        mat4 m=aSala*modelMatrix; vP=(m*vec4(transformed,1.)).xyz; vN=mat3(m)*objectNormal; vO=(aSala*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }`,
    fragmentShader: `uniform sampler2D ruido; uniform samplerCube env; uniform float conEnv; varying vec3 vC, vP, vN, vO, vR; varying float vG;
      void main(){
        vec3 n=normalize(vN), v=normalize(vO-vP), l=normalize(vec3(-.42,.78,.46)); float pielEs=smoothstep(.40,.46,vG)*(1.-smoothstep(.54,.58,vG)), peloEs=smoothstep(.68,.72,vG)*(1.-smoothstep(.78,.82,vG)), tela=1.-smoothstep(.26,.30,vG);
        vec3 a=vC;
        #ifndef LISO
          float g=texture2D(ruido,vec2(vR.x+vR.z*.7,vR.y)*6.).r/.8-1., vaq=smoothstep(.18,.24,vG)*tela; a*=1.+g*(.25*tela+.45*vaq);
        #endif
        float d=dot(n,l), w=clamp((d+.35)/1.35,0.,1.), rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
        vec3 e=mix(vec3(.40,.385,.38),vec3(.86,.87,.89),n.y*.5+.5)+vec3(.80,.76,.70)*w*w; e+=pielEs*vec3(.16,.045,.02)*(1.-w)*w*4.; // la piel deja pasar algo de luz
        vec3 c=1.-exp(-1.32*a*e); vec3 h=normalize(l+v); float s=max(dot(n,h),0.);
        c+=(peloEs*.16*pow(s,22.)+pielEs*.055*pow(s,14.)+smoothstep(.58,.62,vG)*(1.-peloEs)*.35*pow(s,60.))+rim*(.05+.05*pielEs+.05*peloEs)*(n.y*.5+.5);
        c=mix(c,textureCube(env,reflect(-v,n),2.).rgb,conEnv*smoothstep(.9,1.,vG)*(.12+.5*rim));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}

// ---------- Posturas: muñeca, dedos y dorso de cada mano, vistos desde ella (x hacia fuera de cada lado) ----------
const mano = (p, dedos, dorso, codo = [0.5, -0.5, -0.7]) => ({ p: v(p), a: v(dedos), n: v(dorso), codo: v(codo) });
const CAIDA = mano([0.212, 0.862, 0.018], [0.10, -1, 0.14], [1, 0.1, 0.12], [0.35, 0, -1]);
const POSTURA = {
  reposo: [CAIDA, CAIDA],
  cruza_brazos: [mano([-0.055, 1.052, 0.168], [-1, 0.16, -0.12], [0.05, 0.25, 1], [0.8, -0.6, -0.1]), mano([-0.050, 1.098, 0.190], [-1, 0.12, -0.25], [0.05, 0.2, 1], [0.8, -0.6, -0.1])],
  mira_reloj: [mano([0.028, 1.105, 0.235], [-1, 0.10, 0.12], [0.12, 0.62, -0.75], [0.8, -0.5, -0.1]), CAIDA],
  mano_barbilla: [mano([-0.035, 1.060, 0.165], [-1, 0.10, -0.05], [0, 0.35, 1], [0.8, -0.6, -0.1]), mano([0.020, 1.262, 0.172], [-0.18, 0.95, -0.22], [0.35, 0.15, 1], [0.35, -1, 0.2])],
  abre_manos: [mano([0.272, 1.045, 0.165], [0.42, 0.18, 0.9], [0.25, -1, 0.1], [0.35, -0.5, -0.9]), mano([0.272, 1.045, 0.165], [0.42, 0.18, 0.9], [0.25, -1, 0.1], [0.35, -0.5, -0.9])],
  senala_tablet: [CAIDA, mano([0.115, 1.120, 0.285], [-0.05, 0.12, 1], [0.35, 1, 0], [0.5, -0.8, -0.5])],
  mano_pecho: [CAIDA, mano([0.030, 1.135, 0.180], [-0.95, 0.35, -0.1], [0.05, 0.2, 1], [0.7, -0.8, 0])],
  mano_cadera: [mano([0.206, 0.985, 0.022], [-0.35, -0.75, 0.55], [0.85, 0.2, 0.45], [1, 0.2, -0.6]), CAIDA],
  escribe: [mano([0.020, 1.090, 0.215], [-0.5, 0.35, 0.8], [0.2, -1, 0.3], [0.6, -0.8, -0.3]), mano([0.050, 1.120, 0.235], [-0.6, 0.0, 0.8], [0.2, 1, 0.2], [0.6, -0.8, -0.3])],
};
export const GESTOS = ['ninguno', 'asiente', 'niega', 'cruza_brazos', 'mira_reloj', 'mano_barbilla', 'abre_manos', 'senala_tablet', 'mano_pecho', 'mano_cadera', 'escribe'];
// Caras: ceja (alto, giro hacia dentro), sonrisa, ancho de boca, ladeo de cabeza y postura de base
const CARA = {
  neutra: { alto: 0, frunce: 0, sonrisa: 0.55, ancho: 1, ladeo: 0, postura: 'reposo', ojos: 1 },
  desconfiada: { alto: -0.0035, frunce: 0.30, sonrisa: -0.35, ancho: 0.86, ladeo: 0.07, postura: 'cruza_brazos', ojos: 0.82 },
  duda: { alto: 0.002, frunce: -0.22, sonrisa: -0.12, ancho: 0.78, ladeo: -0.10, postura: 'mano_cadera', ojos: 0.96 },
  sorpresa: { alto: 0.0095, frunce: -0.12, sonrisa: 0.05, ancho: 0.8, ladeo: 0, postura: 'reposo', ojos: 1.16 },
  convencida: { alto: 0.003, frunce: -0.06, sonrisa: 1, ancho: 1.12, ladeo: 0.03, postura: 'reposo', ojos: 0.97 },
};

export class Marta {
  constructor(ruido) {
    const D = modelo._datos, g = (this.grupo = new THREE.Group()); this.datos = D;
    const mat = (this.mat = material(ruido)), liso = (this.liso = material(ruido, false));
    const hueso = (padre, p, en) => { const b = new THREE.Bone(); b.position.copy(p).sub(en); padre?.add(b); return b; };
    const O = new V(), CAD = new V(0, 0.9, 0), TRO = new V(0, 0.985, -0.01), CAB = new V(0, 1.345, -0.012), lado = (a, s) => new V(a[0] * s, a[1], a[2]);
    const cad = hueso(null, CAD, O), tro = hueso(cad, TRO, CAD), cab = hueso(tro, CAB, TRO), brazos = [1, -1].map((s) => { const h = lado(D.hombro, s), c = lado(D.codo, s), m = lado(D.muneca, s), b = hueso(tro, h, TRO), a = hueso(b, c, h); return { s, h, b, a, m: hueso(a, m, c), l1: h.distanceTo(c), l2: c.distanceTo(m), d1: c.clone().sub(h).normalize(), d2: m.clone().sub(c).normalize(), dedos: lado(D.dedos, s), dorso: lado(D.dorso, s) }; });
    const malla = (this.malla = new THREE.SkinnedMesh(modelo.marta, mat)); malla.add(cad); malla.frustumCulled = false; g.add(malla);
    g.updateMatrixWorld(true); malla.bind(new THREE.Skeleton([cad, tro, cab, brazos[0].b, brazos[0].a, brazos[0].m, brazos[1].b, brazos[1].a, brazos[1].m]));
    Object.assign(this, { cad, tro, cab, brazos, TRO });
    // Cara: ojos, cejas y boca van con la cabeza
    const cara = new THREE.Group(); cara.position.copy(CAB).negate(); cab.add(cara);
    this.ojos = [1, -1].map((s) => { const o = new THREE.Mesh(modelo.ojo, liso); o.position.set(D.ojo[0] * s, D.ojo[1], D.ojo[2]); o.rotation.y = 0.30 * s; cara.add(o); return o; });
    this.cejas = [1, -1].map((s) => { const c = new THREE.Mesh(s > 0 ? modelo.ceja : (modelo.ceja2 ??= reflejo(modelo.ceja)), liso); c.position.set(D.ceja[0] * s, D.ceja[1], D.ceja[2]); cara.add(c); return c; });
    this.boca = crearBoca(D.boca); cara.add(this.boca.malla);
    g.add(sombra(0.62, 0.5)); this.reloj = 0; this.c = { ...CARA.neutra }; this.emocion = 'neutra'; this.gesto = null; this.fin = 0; this.nivel = 0; this.abre = 0; this.habla = 0; this.guino = 2; this.mira = new V(0, 1.6, 2); this.cabeceo = 0; this.niega = 0; this.inclina = 0; this.quiereInclinar = 0;
    this.m = brazos.map(() => ({ p: CAIDA.p.clone(), a: CAIDA.a.clone().normalize(), n: CAIDA.n.clone().normalize(), codo: CAIDA.codo.clone().normalize() })); this.vel = brazos.map(() => new V());
    this.cada(0.016);
  }
  sentir(e) { if (CARA[e]) this.emocion = e; }
  hacer(gesto, segundos = 3.2) { // un gesto corto encima de la postura de base
    if (gesto === 'asiente') this.cabeceo = 1.5; else if (gesto === 'niega') this.niega = 1.5; else if (POSTURA[gesto]) { this.gesto = gesto; this.fin = this.reloj + segundos; }
  }
  mirar(p) { this.mira.copy(p); } // punto del mundo

  cada(dt) {
    dt = Math.min(dt, 0.05); const t = (this.reloj += dt), D = this.datos, q = CARA[this.emocion], c = this.c; for (const k of ['alto', 'frunce', 'sonrisa', 'ancho', 'ladeo', 'ojos']) c[k] = damp(c[k], q[k], 6, dt);
    if (this.gesto && t > this.fin) this.gesto = null; this.habla = damp(this.habla, this.nivel > 0.02 ? 1 : 0, 4, dt); this.inclina = damp(this.inclina, this.quiereInclinar, 3.5, dt); this.cabeceo = Math.max(0, this.cabeceo - dt); this.niega = Math.max(0, this.niega - dt);
    // Tronco: respira, cambia el peso y se inclina hacia lo que le enseñan
    const res = Math.sin(t * 1.5), peso = Math.sin(t * 0.33) * 0.6 + Math.sin(t * 0.21 + 1) * 0.4, m = this.gesto === 'mira_reloj' ? new V(0.05, 1.1, 0.26) : this.grupo.worldToLocal(this.mira.clone()), yaw = Math.atan2(m.x, Math.max(0.15, m.z)), alto = Math.atan2(m.y - 1.5, Math.hypot(m.x, m.z));
    this.yaw = damp(this.yaw ?? 0, clamp(yaw, -1.1, 1.1), 4, dt); this.alza = damp(this.alza ?? 0, clamp(alto, -0.75, 0.45), 4.5, dt);
    this.cad.position.set(0.006 * peso, 0.9 - 0.0015 * (1 - res), 0); this.cad.rotation.set(0, 0, 0);
    this.tro.rotation.set(0.012 * res + 0.20 * this.inclina, this.yaw * 0.28, -0.012 * peso, 'YXZ'); this.tro.scale.set(1, 1, 1 + 0.006 * res);
    const si = Math.sin(this.cabeceo * 11) * smoothstep(this.cabeceo, 0, 0.4) * 0.14, no = Math.sin(this.niega * 10) * smoothstep(this.niega, 0, 0.4) * 0.22;
    this.cab.rotation.set(-this.alza - 0.012 * res - 0.10 * this.inclina + si + 0.025 * this.habla * Math.sin(t * 5.1), this.yaw * 0.62 + no + 0.03 * Math.sin(t * 0.7) + 0.02 * this.habla * Math.sin(t * 2.7), c.ladeo + 0.02 * Math.sin(t * 0.5) + 0.02 * this.habla * Math.sin(t * 1.9), 'YXZ');
    this.moverBrazos(dt, t, POSTURA[this.gesto] || POSTURA[q.postura]);
    // Ojos, cejas y boca
    this.guino -= dt; if (this.guino < -0.16) this.guino = 1.8 + Math.random() * 3.2; const cierra = this.guino < 0 ? Math.abs(this.guino + 0.08) / 0.08 : 1;
    this.ojos.forEach((o) => { o.scale.y = Math.max(0.07, c.ojos * cierra); o.position.y = D.ojo[1] + clamp(alto * 0.004, -0.003, 0.003); });
    this.cejas.forEach((o, i) => { const s = i ? -1 : 1; o.position.y = D.ceja[1] + c.alto + 0.0018 * this.habla * Math.sin(t * 3.3) + (this.emocion === 'duda' && s > 0 ? 0.004 : 0); o.rotation.z = c.frunce * s; });
    this.abre = damp(this.abre, clamp(this.nivel, 0, 1), this.nivel > this.abre ? 30 : 18, dt); this.boca.poner(this.abre, c.sonrisa * (1 - 0.4 * this.abre), c.ancho * (1 - 0.16 * this.abre * (0.5 + 0.5 * Math.sin(t * 13))));
  }
  moverBrazos(dt, t, postura) {
    this.brazos.forEach((B, i) => {
      const obj = postura[i], M = this.m[i], s = B.s, k = 1 - Math.exp(-5.2 * dt), quiere = obj.p.clone();
      const ac = quiere.sub(M.p).multiplyScalar(46).addScaledVector(this.vel[i], -12.5); this.vel[i].addScaledVector(ac, dt); M.p.addScaledVector(this.vel[i], dt); // muelle suave: arranca y frena como una persona
      M.a.lerp(obj.a.clone().normalize(), k).normalize(); M.n.lerp(obj.n.clone().normalize(), k).normalize(); M.codo.lerp(obj.codo.clone().normalize(), k).normalize();
      const p = M.p.clone(); if (obj === CAIDA) p.x += 0.004 * Math.sin(t * 0.9 + i); else { p.y += 0.004 * Math.sin(t * 1.4 + i * 2); }
      if (this.habla > 0.05 && obj !== CAIDA) { p.y += 0.014 * this.habla * Math.sin(t * 4.3 + i); p.z += 0.010 * this.habla * Math.sin(t * 3.1 + i * 1.7); }
      if (p.y > 0.93 && p.y < 1.26) { const r = Math.hypot(p.x / 0.165, (p.z + 0.01) / 0.150); if (r < 1) p.z = -0.01 + 0.150 * Math.sqrt(Math.max(0.05, 1 - (p.x / 0.165) ** 2)); } // la mano no atraviesa el cuerpo
      const lado = (u) => new V(u.x * s, u.y, u.z), w = lado(p).sub(B.h), max = (B.l1 + B.l2) * 0.997, L = clamp(w.length(), 0.09, max); w.setLength(L);
      const dir = w.clone().normalize(), polo = lado(M.codo); polo.addScaledVector(dir, -polo.dot(dir)).normalize();
      const x = (L * L + B.l1 * B.l1 - B.l2 * B.l2) / (2 * L), y = Math.sqrt(Math.max(0, B.l1 * B.l1 - x * x)), codo = dir.clone().multiplyScalar(x).addScaledVector(polo, y), d1 = codo.clone().normalize(), d2 = w.clone().sub(codo).normalize();
      const atras = new V(0.15 * s, 0, -1), q1 = base(d1, polo).multiply(base(B.d1, atras).invert()), q2 = base(d2, polo).multiply(base(B.d2, atras).invert());
      // Mano: los dedos y el dorso mandan; parte del giro se reparte por el antebrazo para que la muñeca no se retuerza
      const qm = base(lado(M.a), lado(M.n)).multiply(base(B.dedos, B.dorso).invert()), rel = q2.clone().invert().multiply(qm), e = B.d2, tw = 2 * Math.atan2(rel.x * e.x + rel.y * e.y + rel.z * e.z, rel.w), gi = Math.atan2(Math.sin(tw), Math.cos(tw)) * 0.62; q2.multiply(new Q().setFromAxisAngle(e, gi));
      B.b.quaternion.copy(q1); B.a.quaternion.copy(q1.clone().invert().multiply(q2)); B.m.quaternion.copy(q2.clone().invert().multiply(qm));
    });
  }
}
function reflejo(g) { // la otra ceja
  const r = g.clone(), p = r.attributes.position.array, n = r.attributes.normal.array, i = r.index.array; for (let k = 0; k < p.length; k += 3) p[k] = -p[k]; for (let k = 0; k < n.length; k += 4) n[k] = -n[k]; for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; r.userData.comun = true; return r;
}

// ---------- Boca: se dibuja pegada a la cara. Cerrada es una línea; al hablar se abre y se ven dientes y lengua ----------
function crearBoca({ x: [x0, x1, nx], y: [y0, y1, ny], z }) {
  const fondo = (x, y) => { const a = clamp(((x - x0) / (x1 - x0)) * (nx - 1), 0, nx - 1.001), b = clamp(((y - y0) / (y1 - y0)) * (ny - 1), 0, ny - 1.001), i = a | 0, j = b | 0, u = a - i, w = b - j; return (z[j][i] * (1 - u) + z[j][i + 1] * u) * (1 - w) + (z[j + 1][i] * (1 - u) + z[j + 1][i + 1] * u) * w; };
  const N = 25, CAPAS = 4, pos = new Float32Array(N * 2 * CAPAS * 3), col = new Float32Array(N * 2 * CAPAS * 3), idx = [], tono = ['#5a1712', '#ffffff', '#d9665c', '#9c4634'].map((h) => new THREE.Color(h));
  for (let c = 0; c < CAPAS; c++) for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { const o = (c * N + i) * 2 + k; tono[c].toArray(col, o * 3); if (i < N - 1 && !k) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const lin = (N * 2 * CAPAS) / 1, extra = new Float32Array(pos.length + N * 2 * 3), colx = new Float32Array(extra.length); colx.set(col); for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { const o = lin + i * 2 + k; tono[3].toArray(colx, o * 3); if (i < N - 1 && !k) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(extra, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(colx, 3)); g.setIndex(idx); g.userData.comun = true;
  const malla = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); malla.frustumCulled = false;
  const poner = (abre, sonrisa, ancho) => {
    const W = 0.0265 * ancho, Y = 1.4345, H = 0.021 * abre; let o = 0; const pt = (x, y, f) => { extra[o++] = x; extra[o++] = y; extra[o++] = fondo(x, y) + f; };
    const curva = (u) => 0.0075 * sonrisa * (u * u - 0.35), arriba = (u) => Y + curva(u) + H * 0.30 * Math.sqrt(1 - u * u) * (1 - 0.12 * Math.exp(-u * u * 30)), abajo = (u) => Y + curva(u) - H * 0.80 * Math.sqrt(1 - u * u);
    const g1 = 0.00115, cada = (f) => { for (let i = 0; i < N; i++) f(-1 + (2 * i) / (N - 1)); };
    cada((u) => { pt(u * W, arriba(u), 0.0006); pt(u * W, abajo(u), 0.0006); }); // interior
    cada((u) => { const a = arriba(u * 0.86), b = Math.max(abajo(u * 0.86), a - 0.0048 * Math.min(1, abre * 2.2) * Math.sqrt(1 - u * u * 0.8)); pt(u * W * 0.86, a, 0.0009); pt(u * W * 0.86, b, 0.0009); }); // dientes
    cada((u) => { const x = u * 0.62, b = abajo(x), a = Math.min(arriba(x), b + H * 0.42 * Math.sqrt(1 - u * u)); pt(x * W, a, 0.0010); pt(x * W, b, 0.0010); }); // lengua
    const fino = (u) => g1 * (0.45 + 0.55 * Math.sqrt(1 - u * u)); cada((u) => { const y = arriba(u); pt(u * W * 1.02, y + fino(u), 0.0014); pt(u * W * 1.02, y - fino(u), 0.0014); }); cada((u) => { const y = abajo(u); pt(u * W * 1.02, y + fino(u), 0.0014); pt(u * W * 1.02, y - fino(u), 0.0014); }); // labios
    g.attributes.position.needsUpdate = true;
  };
  poner(0, 0.3, 1); return { malla, poner };
}
