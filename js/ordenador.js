// Modo ordenador: unas Quest 2 simuladas que se manejan con ratón y teclado. Mismo juego, mismas manos.
export const AYUDA_ORDENADOR = 'WASD: andar · Botón derecho y arrastrar: mirar · Ratón: mano derecha · Rueda: acercar o alejar la mano · Clic: gatillo · Espacio: coger (mantener) · F: foto · Q: subir la tablet · B: botón B';

export async function simularGafas() {
  if (window.gafas) return window.gafas;
  await new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'vendor/iwer.min.js'; s.onload = ok; s.onerror = mal; document.head.append(s); });
  const g = (window.gafas = new IWER.XRDevice(IWER.metaQuest2));
  g.installRuntime({ forceInstall: true });
  g.position.set(0, 1.65, 0);
  return g;
}

export function manejarConRaton(g, THREE, zurdo) {
  const V = THREE.Vector3, teclas = new Set(), cab = { x: 0, z: 0.75, giro: 0, alza: -0.15 }, raton = { x: 0, y: 0 };
  let largo = 0.45, tablet = 0, antes = performance.now();
  const buena = () => g.controllers[zurdo() ? 'left' : 'right'], otra = () => g.controllers[zurdo() ? 'right' : 'left'];
  const boton = (c, id, v) => c.updateButtonValue(id, v);
  addEventListener('keydown', (e) => { if (e.repeat) return; teclas.add(e.code); if (e.code === 'Space') { boton(buena(), 'squeeze', 1); e.preventDefault(); } if (e.code === 'KeyF') boton(otra(), 'trigger', 1); if (e.code === 'KeyB') boton(buena(), zurdo() ? 'y-button' : 'b-button', 1); });
  addEventListener('keyup', (e) => { teclas.delete(e.code); if (e.code === 'Space') boton(buena(), 'squeeze', 0); if (e.code === 'KeyF') boton(otra(), 'trigger', 0); if (e.code === 'KeyB') boton(buena(), zurdo() ? 'y-button' : 'b-button', 0); });
  addEventListener('mousemove', (e) => { if (e.buttons & 2) { cab.giro -= e.movementX * 0.004; cab.alza = Math.max(-1.3, Math.min(1, cab.alza - e.movementY * 0.004)); } raton.x = (e.clientX / innerWidth) * 2 - 1; raton.y = 1 - (e.clientY / innerHeight) * 2; });
  addEventListener('mousedown', (e) => { if (e.button === 0) boton(buena(), 'trigger', 1); });
  addEventListener('mouseup', (e) => { if (e.button === 0) boton(buena(), 'trigger', 0); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { largo = Math.max(0.2, Math.min(1.1, largo - e.deltaY * 0.0006)); });
  const pon = (o, p, q) => { o.position.set(p.x, p.y, p.z); o.quaternion.set(q.x, q.y, q.z, q.w); };
  setInterval(() => {
    const t = performance.now(), d = (t - antes) / 1000; antes = t;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(cab.alza, cab.giro, 0, 'YXZ')), qy = new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), cab.giro);
    const m = new V((teclas.has('KeyD') ? 1 : 0) - (teclas.has('KeyA') ? 1 : 0), 0, (teclas.has('KeyS') ? 1 : 0) - (teclas.has('KeyW') ? 1 : 0)).applyQuaternion(qy).multiplyScalar(d * 1.2);
    cab.x += m.x; cab.z += m.z;
    const ojo = new V(cab.x, 1.65, cab.z); pon(g, ojo, q);
    const tan = Math.tan(((g.fovy || Math.PI / 2) / 2)), dir = new V(raton.x * tan * (innerWidth / innerHeight), raton.y * tan, -1).normalize().applyQuaternion(q);
    pon(buena(), ojo.clone().addScaledVector(dir, largo), new THREE.Quaternion().setFromUnitVectors(new V(0, 0, -1), dir));
    tablet += ((teclas.has('KeyQ') ? 1 : 0) - tablet) * Math.min(1, d * 8);
    const s = zurdo() ? 1 : -1;
    pon(otra(), ojo.clone().add(new V(s * (0.36 - 0.18 * tablet), -0.25 + 0.17 * tablet, -0.42).applyQuaternion(q)), q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), window.juego?.fase?.startsWith('foto') ? 0 : 0.35 + 0.5 * tablet)));
  }, 14);
}
