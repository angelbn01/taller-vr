// Escena 9: el mostrador. Marta delante, el micrófono, su voz y lo que se le enseña con la tablet.
import * as THREE from 'three';
import { IA } from './config.js';
import { hayClave, transcribir, locutor, valorar } from './ia.js';
import { Charla, cargarGuion, activas, COMPRUEBA, MINUTOS } from './charla.js';
import { VOZ_MARTA, CONSEJO_CADA, ATASCO, ATASCOS, PIEZA_NUEVA, TRABAJOS, LIMITE_LEGAL, JEFE, DECISIONES, NOMBRE_CRITERIO } from './contenido.js';
import { audio, cargarVoz, callar, sonido } from './sonido.js';

const V = THREE.Vector3, mm = (x) => x.toString().replace('.', ',');
const ORIGEN = [3.7, 1.55], DISTANCIA = 1.25; // dónde está Marta en el taller y a qué distancia del centro de la zona se pone
const RUIDO = /subt[ií]tul|amara\.org|gracias por ver|suscr[ií]b/i; // lo que el transcriptor se inventa cuando hay silencio
const FIJAS = Object.keys(VOZ_MARTA);

// Antes de entrar: el permiso del micrófono se pide una vez en la página, para que no salte en plena partida.
export const pedirMicro = async () => { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop()); };
const LIMPIO = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, CRUDO = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
// Lo más alto que suena en una grabación, de 0 a 1. Un micrófono apagado da 0; uno abierto siempre recoge algo de ruido.
const nivelDe = async (blob) => { try { const d = (await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await blob.arrayBuffer())).getChannelData(0); let p = 0; for (const x of d) p = Math.max(p, Math.abs(x)); return p; } catch { return -1; } };
const APAGADO = 0.0006;
export const estadoMicro = async () => { try { return (await navigator.permissions.query({ name: 'microphone' })).state; } catch { return 'prompt'; } };
export const prepararCharla = () => Promise.allSettled([cargarGuion(), ...FIJAS.map((k) => cargarVoz('marta_' + k))]);

export class Mostrador {
  constructor({ escena, tablet, avisar, vibrar, opciones, alTerminar }) {
    Object.assign(this, { tablet, avisar, vibrar, opciones, alTerminar, estado: 'fuera', n: 0 });
    this.telon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10), new THREE.MeshBasicMaterial({ color: '#000', side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false })); this.telon.renderOrder = 997; this.telon.frustumCulled = false; this.telon.visible = false; escena.add(this.telon);
    // Piloto del micrófono sobre la tablet: crece con la voz
    this.piloto = new THREE.Mesh(new THREE.CircleGeometry(0.009, 24), new THREE.MeshBasicMaterial({ color: '#d8342b' })); this.piloto.position.set(0, 0.142, 0.002); this.piloto.visible = false; tablet.grupo.add(this.piloto);
    // Repetir un momento: el taller se queda a oscuras alrededor de los dos y, junto a Marta, un cartel con cuánto cambia su confianza
    this.sombra = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: '#05060a', side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false })); this.sombra.visible = false; this.sombra.renderOrder = 5; escena.add(this.sombra);
    const l = (this.lienzo = Object.assign(document.createElement('canvas'), { width: 384, height: 224 })); this.marca = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.21), new THREE.MeshBasicMaterial({ map: Object.assign(new THREE.CanvasTexture(l), { colorSpace: THREE.SRGBColorSpace }), transparent: true })); this.marca.visible = false; this.marca.renderOrder = 6; escena.add(this.marca);
  }

  // ---------- Escena ----------
  empezar({ T, zona, partida, caso, ficha }) {
    this.parar(); Object.assign(this, { T, zona, partida, caso, ficha, montado: false, charla: null, fallos: 0, firmando: false, mostrando: 0 });
    this.tablet.poner({ estado: 'antes', ver: null, clave: hayClave(), aviso: null }); this.fundir(() => this.colocar(), () => this.poner('antes'));
  }
  situar(x) { this.parar(); Object.assign(this, x, { fallos: 0, mostrando: 0 }); this.colocar(); } // al continuar una partida ya pasada la charla
  fundir(medio, fin) { Object.assign(this, { estado: 'telon', reloj: 0, alMedio: medio, alFin: fin }); } // fundido a negro, cambio de sitio y vuelta
  colocar() { // el taller gira alrededor de la zona: ahora estás delante del mostrador
    const { T, zona } = this, z = zona.fondo / 2 - DISTANCIA, m = T.marta.grupo; T.mundo.rotation.y = Math.PI / 2; T.mundo.position.set(-ORIGEN[1], 0, z + ORIGEN[0]);
    m.rotation.y = -Math.PI / 2; m.visible = true; T.marta.sentir('neutra'); this.montado = true;
  }
  parar() { // deja el taller como estaba y cierra el micrófono
    this.n++; this.repaso?.ok?.(this.repaso.res || null); this.repaso?.corta?.(); this.repaso = null; this.sombra.visible = this.marca.visible = false; this.voz?.callar(); this.voz = null; this.cortarFija(); this.cerrarMicro(); this.telon.visible = this.piloto.visible = false; this.estado = 'fuera'; this.saliendo = this.alMedio = null; this.firmando = false;
    if (this.T) { const m = this.T.marta; this.T.mundo.rotation.y = 0; this.T.mundo.position.set(0, 0, 0); m.grupo.visible = true; m.grupo.rotation.y = -Math.PI / 2 - 0.25; m.sentir('neutra'); m.nivel = 0; m.quiereInclinar = 0; } this.montado = false;
  }
  get activa() { return ['oye', 'graba', 'piensa', 'habla'].includes(this.estado); }

  // ---------- Sonido: la voz sale de su boca ----------
  montarAudio() {
    const ctx = (this.ctx = audio()); if (this.salida) return;
    this.panner = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1.2, rolloffFactor: 0.6 }); this.medidor = new AnalyserNode(ctx, { fftSize: 512 }); this.salida = new GainNode(ctx, { gain: 1.25 });
    this.salida.connect(this.medidor); this.salida.connect(this.panner).connect(ctx.destination); this.onda = new Float32Array(512); this.ondaMicro = new Float32Array(512);
  }
  cortarFija() { if (this.fija) { const f = this.fija; this.fija = null; f.onended = null; try { f.stop(); } catch { /* ya había acabado */ } } }
  async fijaDe(k) { // frase ya grabada
    const b = await cargarVoz('marta_' + k); if (!b) return; this.cortarFija(); const f = this.ctx.createBufferSource(); f.buffer = b; f.connect(this.salida); this.fija = f; f.start();
    await new Promise((ok) => { f.onended = ok; setTimeout(ok, b.duration * 1000 + 400); }); if (this.fija === f) this.fija = null;
  }
  async abrirMicro() {
    if (this.corriente?.active) return; this.cerrarMicro();
    this.corriente = await navigator.mediaDevices.getUserMedia({ audio: this.crudo ? CRUDO : LIMPIO });
    this.entrada = this.ctx.createMediaStreamSource(this.corriente); this.oido = new AnalyserNode(this.ctx, { fftSize: 512 }); this.entrada.connect(this.oido);
  }
  async reabrir(aviso) {
    const n = this.n; this.estado = 'cierra'; this.cerrarMicro();
    try { await this.abrirMicro(); } catch (e) { console.warn('micro', e.name); aviso = 'Las gafas no me dejan usar el micrófono. Sal, pulsa «Activar micrófono» en la página y vuelve a entrar.'; }
    if (n !== this.n || this.estado !== 'cierra') return this.cerrarMicro(); this.poner('oye'); this.avisar(aviso, 'mal');
  }
  cerrarMicro() { if (this.grabadora?.state === 'recording') { this.grabadora.onstop = null; this.grabadora.stop(); } this.grabadora = null; this.entrada?.disconnect(); this.corriente?.getTracks().forEach((t) => t.stop()); this.corriente = this.entrada = this.oido = null; }

  // ---------- Conversación ----------
  poner(estado) { this.estado = estado; this.ocio = 0; this.tablet.poner({ estado }); if (this.repaso) this.rotularTurno(estado); }
  async saludar() {
    if (this.estado !== 'antes') return; const n = this.n; this.poner('habla'); callar();
    try {
      const G = await cargarGuion(); this.montarAudio(); if (n !== this.n) return;
      if (!G.fichas[this.ficha]) this.ficha = this.partida.ficha = activas(G)[0].n; this.charla = new Charla(G, this.ficha, this.partida.trabajos); Object.assign(this, { tiempo: 0, avisado: false, ensenado: new Set(), ultimoConsejo: -99, consejos: [], esperas: [], pendiente: null, mostrando: 0, silencio: false, atascados: new Set() });
      await this.abrirMicro().catch((e) => { this.sinMicro = true; console.warn('micro', e.name); }); if (n !== this.n) return;
      if (this.sinMicro && !this.corriente) this.avisar('No tengo permiso para usar el micrófono. Sal, pulsa «Activar micrófono» en la página y vuelve a entrar.', 'mal');
      const f = this.charla.f, k = Object.keys(VOZ_MARTA).find((x) => x.startsWith('hola_') && VOZ_MARTA[x] === f.hola); this.T.marta.sentir(f.cara); if (f.preocupa.includes('reloj')) this.T.marta.hacer('mira_reloj');
      if (k) await this.fijaDe(k); else { const v = (this.voz = locutor(IA.voces[0], this.ctx, this.salida)); v.decir(f.hola); await v.fin(); } if (n === this.n && this.estado === 'habla') this.poner('oye');
    } catch (e) { if (n === this.n) { console.warn(e); this.poner('antes'); this.avisar('No he podido cargar a Marta. Inténtalo otra vez.', 'mal'); } }
  }
  pulsar() { // gatillo apretado: a hablar
    if (this.estado === 'habla' && this.charla && !this.charla.decision) { this.voz?.callar(); this.cortarFija(); this.poner('oye'); }
    if (this.estado !== 'oye' || !this.corriente || this.silencio) return false;
    if (!this.corriente.active) { this.reabrir('El micrófono se había cerrado y lo he abierto otra vez. Vuelve a apretar el gatillo y habla.'); return false; }
    this.alHablar?.();
    const tipo = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t)), g = (this.grabadora = new MediaRecorder(this.corriente, tipo ? { mimeType: tipo, audioBitsPerSecond: 32000 } : {})), trozos = [], t0 = performance.now(), n = this.n; this.pico = 0;
    g.ondataavailable = (e) => trozos.push(e.data);
    g.onstop = async () => {
      if (n !== this.n) return; const t = performance.now(), blob = new Blob(trozos, { type: g.mimeType });
      if (t - t0 < 620) { this.poner('oye'); return this.avisar('Mantén el gatillo apretado mientras hablas.'); }
      if (this.pico < 0.004) { // el medidor no ha notado nada: manda lo que haya de verdad en la grabación
        const p = await nivelDe(blob), pista = this.corriente?.getAudioTracks()[0]; if (n !== this.n) return;
        try { localStorage.setItem('rodi.micro', JSON.stringify([...JSON.parse(localStorage.getItem('rodi.micro') || '[]'), { hora: new Date().toLocaleString('es'), medidor: this.pico, grabacion: p, bytes: blob.size, crudo: !!this.crudo, pista: [pista?.label, pista?.muted, pista?.readyState], motor: this.ctx.state }].slice(-12))); } catch { /* solo es para averiguar fallos: niveles, nunca la voz */ }
        if (p < 0.012) { // -1: ni siquiera hay grabación
          if (p > APAGADO) { this.poner('oye'); return this.avisar('No te oigo. Habla más cerca del micrófono.'); }
          this.mudo = (this.mudo || 0) + 1; this.crudo = !this.crudo; // se abre de otra manera
          return this.reabrir(this.mudo < 2 ? 'El micrófono no daba sonido y lo he reiniciado. Dilo otra vez.' : 'Las gafas tienen el micrófono apagado. Pulsa el botón Meta y actívalo, o quítatelas y vuelve a ponértelas.');
        }
      }
      this.mudo = 0; this.procesar({ blob, t0: t });
    };
    g.start(); this.poner('graba'); this.vibrar(0.5, 40); this.tablet.poner({ aviso: null }); return true;
  }
  soltar() { if (this.estado === 'graba' && this.grabadora?.state === 'recording') { const g = this.grabadora, n = this.n; setTimeout(() => { if (n === this.n && g.state === 'recording') g.stop(); }, 220); /* un poco más, para no comerse la última palabra */ this.vibrar(0.25, 30); this.T.marta.hacer('asiente'); this.estado = 'cierra'; this.tablet.poner({ estado: 'piensa' }); } }

  pantalla() { // lo que hay ahora en la tablet, contado para la IA
    const v = this.tablet.e.ver, c = this.caso, min = Math.min(c.exterior, c.centro, c.interior);
    const que = {
      neumatico: `dos fotos juntas: uno de tus neumáticos por la parte de dentro, muy liso, ${mm(min)} milímetros, y uno nuevo, de ${PIEZA_NUEVA.neumatico}. El mínimo legal es ${mm(LIMITE_LEGAL)}. Por fuera el tuyo parece que está mejor`,
      pastilla: `dos fotos juntas: tu pastilla de freno, de ${mm(c.pastilla)} milímetros, y una nueva, de ${PIEZA_NUEVA.pastilla}. La tuya está casi acabada`,
      precio: `el presupuesto: ${TRABAJOS.filter((t) => this.partida.trabajos.includes(t.id)).map((t) => `${t.nombre} ${t.precio} euros`).join(', ')}. Total ${TRABAJOS.filter((t) => this.partida.trabajos.includes(t.id)).reduce((s, t) => s + t.precio, 0)} euros`,
    }[v];
    return que ? { id: v, que, prueba: v !== 'precio', ve: this.mostrando > 0.3 } : null;
  }
  // entra audio (blob), texto (pruebas) o nada (solo enseña la tablet, o se acaba el tiempo)
  async procesar({ blob, texto = '', t0 = performance.now(), cierre = false }) {
    if (this.repaso) return this.responder(blob, texto);
    const n = this.n, c = this.charla, tablet = this.pantalla(); this.poner('piensa'); let voz, sono = false;
    const mmm = setTimeout(() => { if (n === this.n && this.estado === 'piensa' && !sono) this.fijaDe(tablet?.ve ? 'a_ver' : 'mmm'); }, 1100);
    try {
      if (blob) { texto = (await transcribir(blob)).texto; if (n !== this.n) return; if (!texto || RUIDO.test(texto)) throw new Error('vacío'); }
      if (tablet?.ve) this.ensenado.add(tablet.id);
      voz = this.voz = locutor(IA.voces[0], this.ctx, this.salida, (t) => { sono = true; clearTimeout(mmm); this.cortarFija(); if (n === this.n) { this.esperas.push(Math.round(t - t0)); if (this.estado === 'piensa') this.poner('habla'); } });
      const d = await c.turno({ texto, tablet, segundos: this.tiempo, cierre }, (f) => { if (n === this.n) voz.decir(f); }); if (n !== this.n) return;
      this.fallos = 0; const m = this.T.marta; m.sentir(d.emocion === 'neutra' && c.confianza < 30 ? 'desconfiada' : d.emocion); if (d.gesto !== 'ninguno' && (d.gesto !== 'senala_tablet' || tablet?.ve)) m.hacer(d.gesto);
      if (d.consejo && !d.decision) this.pendiente = d.consejo;
      await voz.fin(); if (n !== this.n) return;
      if (c.decision) return this.acabar(); // aunque el jugador haya cortado la frase
      if (this.voz === voz && ['habla', 'piensa'].includes(this.estado)) this.poner('oye');
    } catch (e) {
      clearTimeout(mmm); if (n !== this.n) return; console.warn('charla:', e.message); voz?.callar();
      if (c.decision) return this.acabar(); // decidió, pero falló su voz: queda escrito en la tablet
      if (e.message !== 'vacío') this.fallos++;
      if (cierre) { c.decision = 'se_lo_piensa'; c.motivo = 'Se ha tenido que ir antes de decidir.'; return this.acabar(); }
      this.poner('habla'); await this.fijaDe('no_oido'); if (n !== this.n) return; if (this.estado === 'habla') this.poner('oye');
      if (this.fallos >= 2) { this.tablet.poner({ salir: true }); this.avisar('No llega la voz de Marta. Revisa el wifi, o termina sin hablar.', 'mal'); }
    }
  }
  async seAcabaElTiempo() { const n = this.n; this.avisado = true; this.poner('habla'); this.T.marta.hacer('mira_reloj'); await this.fijaDe('tiempo'); if (n === this.n && this.estado === 'habla') this.poner('oye'); this.margen = 15; }
  acabar() {
    const c = this.charla; this.estado = 'despide'; this.cerrarMicro(); this.saliendo = c.decision === 'se_va' ? 0.8 : 1.6;
    this.partida.charla = { ficha: c.f.n, nombre: c.f.nombre, preocupa: c.f.preocupa, bueno: c.f.bueno, maximo: c.f.maximo, decision: c.decision, motivo: c.motivo, criterios: c.criterios, confianza: c.curva, lineas: c.lineas, secretos: [...c.secretos], descubierto: [...c.secretos].map((k) => c.f.secretos[k]), oculto: Object.entries(c.f.secretos).filter(([k]) => !c.secretos.has(k)).map(([, v]) => v), totalSecretos: Object.keys(c.f.secretos).length, segundos: Math.round(this.tiempo), turnos: c.turnos, ensenado: [...this.ensenado], consejos: this.opciones.consejos && !this.opciones.examen, mostrados: this.consejos, esperas: this.esperas };
    // Los puntos que el juego sabe seguro no se le preguntan a la IA; el resto los juzga leyendo la charla
    const P = (this.partida.charla.puntos = c.puntos.map((p) => ({ texto: p.texto, peso: p.peso, quien: p.quien, resultado: p.quien === 'ia' ? null : c.comprobar(p.quien) ? 'si' : 'no', prueba: p.quien === 'ia' ? '' : COMPRUEBA[p.quien] }))), suyos = P.filter((p) => p.quien === 'ia');
    const total = `(Los textos de Marta están escritos hablándole a ella: «tú», «te» y «tu» son Marta, no el mecánico.)\nSituación de Marta: ${c.f.situacion}\nLo que solo contaba si le preguntaban: ${Object.values(c.f.secretos).join(' ')}\nMáximo que podía gastar: ${c.f.maximo} euros. Lo mejor que se podía conseguir: ${DECISIONES[c.f.bueno]}.\nResultado: ${DECISIONES[c.decision]}. Motivo de Marta: ${c.motivo}\nCriterios conseguidos: ${Object.entries(c.criterios).filter(([, v]) => v).map(([k]) => NOMBRE_CRITERIO[k]).join(', ') || 'ninguno'}.\nEl juego ha comprobado: ${c.foto ? 'le enseñó fotos' : 'no le enseñó ninguna foto'}${c.foto && c.precio ? (c.foto <= c.precio ? ', antes de hablar del precio' : ', pero después de hablar del precio') : ''}; ${c.precio ? 'le dijo o enseñó el precio' : 'no le dijo el precio'}.${c.f.preguntas.some((p) => p.r) ? `\nCómo se espera que responda a sus preguntas:\n${c.f.preguntas.filter((p) => p.r).map((p) => `- «${p.q}»: ${p.r}`).join('\n')}` : ''}\n\nCONVERSACIÓN\n${c.relato()}\n\nPUNTOS QUE EVALÚA CENTRAL\n${suyos.map((p, i) => `${i + 1}. ${p.texto}`).join('\n') || '(ninguno: devuelve la lista vacía)'}`;
    const plano = (t) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '').replace(/ +/g, ' ').trim(), dicho = plano(c.lineas.filter((l) => l.quien === 'Mecánico').map((l) => l.t).join(' ')), real = (t) => (t && dicho.includes(plano(t)) ? t : ''); // solo se citan frases que de verdad se dijeron
    const yo = this.partida; yo.valora = (c.turnos ? valorar(JEFE, total) : Promise.resolve(null)).then((v) => { if (!v) return null; for (const r of v.puntos) if (suyos[r.n - 1]) Object.assign(suyos[r.n - 1], { resultado: r.resultado, prueba: r.prueba }); v.funciono = real(v.funciono); v.dijiste = real(v.dijiste); delete v.puntos; return v; }).catch((e) => { console.warn('valoración:', e.message); return null; }).then((v) => (yo.valorado = v));
  }
  // ---------- Repetir un momento, con la partida ya terminada ----------
  get repasando() { return !!this.repaso && !this.repaso.cierra; }
  rotularTurno(estado) { // el cartel de su lado dice qué toca hacer: es donde se está mirando
    const c = { oye: ['Te toca hablar', '#1f9d55', 'Mantén el gatillo'], graba: ['Te escucho…', '#d8342b', 'Suelta al terminar'], piensa: ['Marta lo piensa…', '#e08a00', 'Un momento'] }[estado]; if (!c) return;
    const g = this.lienzo.getContext('2d'); g.clearRect(0, 0, 384, 224); g.fillStyle = c[1]; g.beginPath(); g.roundRect(0, 0, 384, 224, 26); g.fill(); g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.beginPath(); g.roundRect(176, 20, 32, 54, 16); g.fill(); g.lineWidth = 7; g.beginPath(); g.arc(192, 54, 30, 0, Math.PI); g.moveTo(192, 84); g.lineTo(192, 100); g.moveTo(172, 100); g.lineTo(212, 100); g.stroke();
    g.font = '800 42px Montserrat'; g.fillText(c[0], 192, 152, 360); g.font = '600 30px Inter'; g.fillText(c[2], 192, 196, 360); this.marca.material.map.needsUpdate = true; this.marca.visible = true; this.brinco = 0;
  }
  rotular(titulo, cambio) {
    const g = this.lienzo.getContext('2d'), color = cambio > 0 ? '#1f9d55' : cambio < 0 ? '#d8342b' : '#7a7f85'; g.clearRect(0, 0, 384, 224); g.fillStyle = '#14151aee'; g.beginPath(); g.roundRect(0, 0, 384, 224, 26); g.fill(); g.fillStyle = color; g.beginPath(); g.roundRect(0, 0, 384, 66, [26, 26, 0, 0]); g.fill();
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '700 36px Montserrat'; g.fillText(titulo, 192, 46); g.font = '800 88px Montserrat'; g.fillText(cambio > 0 ? `+${cambio}` : String(cambio).replace('-', '−'), 192, 154); g.font = '600 26px Inter'; g.fillStyle = '#c9cdd1'; g.fillText('confianza', 192, 198);
    this.marca.material.map.needsUpdate = true; this.marca.visible = true; this.brinco = 0;
  }
  abrirRepaso(m) { this.n++; this.saliendo = null; this.repaso = { m, c: this.charla.volver(m), luz: 0, fallos: 0 }; this.estado = 'espera'; this.T.marta.grupo.visible = true; /* en el cuestionario, o si se fue, estaba escondida */ this.T.marta.sentir(m.confianza < 45 ? 'desconfiada' : 'neutra'); this.rotular('Antes', m.cambio); }
  async repasar(turno) { // Marta repite lo que dijo y escucha tu nueva respuesta. Devuelve cómo ha ido, o null si no se hace
    const n = this.n, R = this.repaso; this.montarAudio(); this.poner('habla');
    try { await this.abrirMicro(); } catch (e) { console.warn('micro', e.name); return null; } if (n !== this.n || R.cierra) { this.cerrarMicro(); return null; }
    const v = (this.voz = locutor(IA.voces[0], this.ctx, this.salida)); v.decir(R.c.lineas.at(-1).t); try { await Promise.race([v.fin(), new Promise((ok) => { R.corta = ok; })]); } catch (e) { console.warn('repaso:', e.message); } if (n !== this.n || R.cierra) return null;
    return new Promise((ok) => { R.ok = ok; if (this.estado === 'habla') this.poner('oye'); turno?.(); }); // ya puede hablar: si aprieta el gatillo, el jefe se calla
  }
  async responder(blob, texto) {
    const n = this.n, R = this.repaso, m = R.m, sigue = () => n === this.n && !R.cierra; this.poner('piensa'); let voz;
    try {
      if (blob) texto = (await transcribir(blob)).texto; if (!sigue()) return; if (!texto || RUIDO.test(texto)) throw new Error('vacío'); this.tablet.poner({ repaso: { ...this.tablet.e.repaso, ahora: texto } });
      voz = this.voz = locutor(IA.voces[0], this.ctx, this.salida, () => { if (sigue()) this.poner('habla'); });
      const d = await R.c.turno({ texto, tablet: m.tablet, segundos: m.segundos }, (f) => { if (sigue()) voz.decir(f); }); if (!sigue()) return;
      const cambio = R.c.confianza - m.confianza; this.T.marta.sentir(d.emocion); if (!['ninguno', 'senala_tablet'].includes(d.gesto)) this.T.marta.hacer(d.gesto); this.rotular('Ahora', cambio); if (cambio > m.cambio) sonido.bien(); this.tablet.poner({ repaso: { ...this.tablet.e.repaso, cambio } }); R.res = { ella: R.c.lineas[m.l - 1].t, antes: m.texto, cambioAntes: m.cambio, ahora: texto, cambio, responde: d.respuesta, por: d.motivo };
      await voz.fin().catch((e) => console.warn('repaso:', e.message)); if (!sigue()) return; this.cerrarMicro(); this.poner('despide'); R.ok?.(R.res);
    } catch (e) {
      if (!sigue()) return; console.warn('repaso:', e.message); voz?.callar(); R.c = this.charla.volver(m); if (++R.fallos > 2) return R.ok?.(null);
      this.tablet.poner({ repaso: { ...this.tablet.e.repaso, ahora: null } }); this.avisar(e.message === 'vacío' ? 'No te he oído bien. Dilo otra vez.' : 'No ha llegado la respuesta de Marta. Dilo otra vez.'); this.poner('oye');
    }
  }
  cerrarRepaso() { const R = this.repaso; if (!R || R.cierra) return; R.cierra = true; this.voz?.callar(); this.cerrarMicro(); this.poner('despide'); R.ok?.(R.res || null); R.corta?.(); } // la luz vuelve poco a poco
  alumbrar(dt) {
    const R = this.repaso; if (!R) return; const s = this.sombra, m = this.T.marta.grupo.getWorldPosition(new V()), c = this.cabeza || m; R.luz = Math.max(0, Math.min(1, R.luz + (R.cierra ? -dt : dt) / 0.9));
    if (!R.luz && R.cierra) { this.repaso = null; s.visible = this.marca.visible = false; return; }
    const lado = c.clone().sub(m).setY(0), d = lado.length(); s.visible = true; s.material.opacity = 0.9 * R.luz; s.position.set((m.x + c.x) / 2, m.y + 1, (m.z + c.z) / 2); s.scale.set(d / 2 + 0.34, 1.75, d / 2 + 0.34);
    lado.normalize(); this.marca.position.copy(m).addScaledVector(lado, 0.12).add(new V(lado.z * 0.42, 1.5, -lado.x * 0.42)); this.marca.lookAt(c); this.brinco = Math.min(1, this.brinco + dt / 0.45); this.marca.scale.setScalar(R.luz * (1 + 0.25 * Math.sin(this.brinco * Math.PI)));
  }
  salir() { this.partida.charla ??= null; this.alTerminar(); }

  // Dar la vuelta a una tablet con un mando en la mano es incómodo: basta con estirar el brazo hacia Marta o girar la muñeca
  girar(dt, mano, cabeza) {
    const g = this.tablet.grupo, puede = (this.activa || this.firmando) && this.tablet.e.ver && this.montado && cabeza; let quiere = false;
    if (puede) {
      const boca = this.T.marta.grupo.localToWorld(new V(0, 1.42, 0.1)), alla = boca.clone().sub(cabeza).setY(0).normalize(), lejos = mano.posicion.clone().sub(cabeza).dot(alla), muneca = Math.abs(new V(1, 0, 0).applyQuaternion(mano.grupo.quaternion).y);
      quiere = this.vuelta ? lejos > 0.42 || muneca > 0.55 : lejos > 0.5 || muneca > 0.8; this.hacia = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(boca, g.position, new V(0, 1, 0)));
    }
    this.vuelta = quiere; this.giro = THREE.MathUtils.damp(this.giro || 0, quiere ? 1 : 0, 9, dt); if (this.giro > 0.01 && this.hacia) { g.quaternion.slerp(this.hacia, this.giro); g.updateMatrixWorld(true); }
  }

  // ---------- Cada fotograma ----------
  cada(dt, cabeza, giro) {
    this.reloj += dt; if (cabeza) this.cabeza = cabeza; const { T, tablet } = this; if (!T || this.estado === 'fuera') return;
    if (this.estado === 'telon') {
      const t = this.reloj, k = t < 0.5 ? t / 0.5 : t < 0.8 ? 1 : 1 - (t - 0.8) / 0.7; if (t > 0.55 && this.alMedio) { const f = this.alMedio; this.alMedio = null; f(); }
      this.telon.visible = k > 0; this.telon.material.opacity = Math.min(1, k); if (cabeza) this.telon.position.copy(cabeza); if (t > 1.5) { this.telon.visible = false; this.alFin(); } return;
    }
    const m = T.marta, boca = m.grupo.localToWorld(new V(0, 1.45, 0.12));
    if (cabeza) { // se gira hacia ti si te mueves mucho
      const p = m.grupo.parent.worldToLocal(cabeza.clone()).sub(m.grupo.position), a = Math.atan2(p.x, p.z), d = Math.atan2(Math.sin(a - m.grupo.rotation.y), Math.cos(a - m.grupo.rotation.y)); if (Math.abs(d) > 0.45) this.gira = true; else if (Math.abs(d) < 0.08) this.gira = false; if (this.gira) m.grupo.rotation.y += d * Math.min(1, dt * 2.5);
    }
    // ¿Le estás enseñando la pantalla?
    const pos = tablet.grupo.getWorldPosition(new V()), cara = new V(0, 0, 1).applyQuaternion(tablet.grupo.quaternion), hacia = boca.clone().sub(pos), d = hacia.length(), ve = !!tablet.e.ver && d < 1.9 && cara.angleTo(hacia) < 0.95;
    const antes = this.mostrando; this.mostrando = ve ? Math.min(9, this.mostrando + dt) : Math.max(0, Math.min(0.5, this.mostrando) - dt * 2); const viendo = this.mostrando > 0.3;
    if (this.activa && antes <= 0.3 && viendo) { this.vibrar(0.3, 50); tablet.poner({ mira: true }); if (this.estado === 'oye') m.hacer('senala_tablet', 1.8); } else if (antes > 0.3 && !viendo) tablet.poner({ mira: false });
    m.quiereInclinar = viendo ? 1 : 0; if (viendo) m.mirar(pos); else if (cabeza) m.mirar(cabeza);
    // Voz y boca
    if (this.salida && cabeza) {
      const r = boca.sub(cabeza).applyQuaternion(giro.clone().invert()), P = this.panner; P.positionX.value = r.x; P.positionY.value = r.y; P.positionZ.value = r.z;
      this.medidor.getFloatTimeDomainData(this.onda); let s = 0; for (const x of this.onda) s += x * x; m.nivel = Math.max(0, Math.sqrt(s / 512) - 0.008) * 4.5;
    }
    if (this.estado === 'graba' && this.oido) { this.oido.getFloatTimeDomainData(this.ondaMicro); let s = 0; for (const x of this.ondaMicro) s += x * x; const l = Math.sqrt(s / 512); this.pico = Math.max(this.pico, l); this.piloto.visible = true; this.piloto.scale.setScalar(0.8 + Math.min(1.4, l * 14)); if ((this.ocio += dt) > 40) this.soltar(); } else this.piloto.visible = false;
    if (this.saliendo !== null && (this.saliendo -= dt) < 0) { this.saliendo = null; this.alTerminar(); return; }
    if (this.repaso) { this.alumbrar(dt); if (this.estado === 'oye' && this.repasando && (this.ocio += dt) > 75) this.cerrarRepaso(); return; }
    if (!this.activa || !this.charla) return;
    this.tiempo += dt;
    if (this.estado === 'oye') {
      this.ocio += dt;
      if (!this.avisado && this.tiempo > MINUTOS * 60) return void this.seAcabaElTiempo();
      if (this.avisado && this.margen !== undefined && (this.margen -= dt) < 0) { this.margen = undefined; return void this.procesar({ cierre: true }); }
      const p = viendo && this.mostrando > 2.6 && this.pantalla(); if (p && !this.ensenado.has(p.id)) return void this.procesar({}); // se la enseñas sin decir nada: ella comenta
      this.aconsejar();
    }
  }
  aconsejar() {
    if (!this.opciones.consejos || this.opciones.examen || this.tiempo - this.ultimoConsejo < CONSEJO_CADA || this.ocio < 1.2) return;
    let t = this.pendiente; if (!t && this.ocio > ATASCO) { const c = this.charla, k = !c.secretos.size && c.turnos < 3 ? 'usa' : !c.visto.size ? 'foto' : !this.ensenado.has('precio') && !c.criterios.puede_pagar ? 'precio' : 'decidir'; if (!this.atascados.has(k)) { this.atascados.add(k); t = ATASCOS[k]; } }
    if (!t) return; this.pendiente = null; this.ultimoConsejo = this.tiempo; this.consejos.push(t); this.vibrar(0.3, 120); sonido.clic(); this.avisar(t, 'consejo');
  }
}
