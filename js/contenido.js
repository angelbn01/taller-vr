// Textos, valores, precios y umbrales. Se puede editar sin tocar el código del juego.
// Los umbrales (salvo el legal de 1,6 mm) y los precios son EJEMPLOS: debe validarlos un jefe de taller.

export const PASOS = [
  'Orden de trabajo', 'Medir el neumático', 'Foto del neumático', 'Quitar la rueda', 'Medir la pastilla',
  'Foto de la pastilla', 'Valorar la urgencia', 'Presupuesto', 'Hablar con Marta', 'Decisión y firma', 'Cuestionario',
];

export const ORDEN = { clienta: 'Marta', vehiculo: 'Turismo gris (ficticio)', km: '78.400 km', motivo: 'Cambiar los dos neumáticos delanteros',
  nota: 'Rueda derecha ya revisada por un compañero: mismo desgaste.' };

// La primera partida usa siempre el primer caso; después salen al azar sin repetir el último. Medidas en mm.
export const CASOS = [
  { exterior: 2.1, centro: 2.4, interior: 1.4, pastilla: 2 },
  { exterior: 1.9, centro: 2.2, interior: 1.3, pastilla: 2.5 },
  { exterior: 2.6, centro: 2.8, interior: 1.9, pastilla: 2.2 },
];

export const LIMITE_LEGAL = 1.6;
export const urgenciaNeumatico = (mm) => (mm < LIMITE_LEGAL ? 'rojo' : mm <= 3 ? 'ambar' : 'verde');
export const urgenciaPastilla = (mm) => (mm < 3 ? 'rojo' : mm <= 5 ? 'ambar' : 'verde');
export const TABLA_URGENCIA = [
  ['', 'Verde', 'Ámbar', 'Rojo'],
  ['Neumático', '+3 mm', '1,6 a 3', '−1,6 mm'],
  ['Pastilla', '+5 mm', '3 a 5', '−3 mm'],
];

export const TRABAJOS = [
  { id: 'neumaticos', nombre: 'Dos neumáticos', precio: 180, necesario: true },
  { id: 'pastillas', nombre: 'Pastillas delanteras', precio: 110, necesario: true },
  { id: 'escobillas', nombre: 'Escobillas', precio: 25, necesario: false },
];

export const FOTO = { cerca: 0.15, lejos: 0.7, centrado: 0.35, angulo: 40 };
export const AYUDA_SEGUNDOS = 15;

// Voz del jefe de taller. Cada clave es un audio en voz/. Si cambias un texto, vuelve a ejecutar generar_voces.mjs.
export const VOZ = {
  orden: 'Este es el coche de Marta. Viene a cambiar los dos neumáticos delanteros. Antes de montar nada, revísalo bien.',
  medir: 'Coge el medidor. Mide en tres puntos: exterior, centro e interior.',
  medir_fin_legal: '¿Lo ves? Por fuera parecía aguantar. Por dentro está por debajo del límite legal de uno coma seis.',
  medir_fin_ambar: '¿Lo ves? Por dentro está mucho más gastado que por fuera. Aún es legal, pero le queda poco.',
  no_profundidad: 'Eso no mide profundidad.',
  repetido: 'Ese ya lo tienes.',
  foto_neumatico: 'Marta no va a ver el coche por debajo: tu foto será sus ojos. Enfoca la parte interior, la gastada.',
  foto_bien: 'Perfecta. Ahí se ve claro.',
  foto_acerca: 'Desde tan lejos no se aprecia. Acércate y repite.',
  foto_aleja: 'Demasiado cerca, no se entiende qué es. Aléjate un poco.',
  foto_centra: 'La zona gastada no sale centrada. Vuelve a encuadrar.',
  foto_frente: 'Sale de lado y no se ve el desgaste. Ponte más de frente.',
  foto_tapado: 'Hay algo delante de la pieza. Apártalo y repite.',
  quitar: 'Ahora coge la pistola y afloja los cinco tornillos.',
  no_afloja: 'Con eso no vas a aflojar los tornillos.',
  coge_rueda: 'Bien. Coge la rueda y déjala en el soporte.',
  rueda_mal: 'Ahí no. Llévala hasta el soporte.',
  pastilla: 'Coge la galga. Mide solo el material, no la chapa.',
  no_galga: 'Para la pastilla necesitas la galga.',
  chapa: 'Eso es el soporte. El material es la parte oscura de al lado.',
  pastilla_fin: 'Marta no venía por esto. Tendrás que explicárselo bien.',
  foto_pastilla: 'Haz una foto de la pastilla. Que se vea lo fina que está.',
  urgencia: 'Pega una etiqueta en la rueda y otra en la pastilla: verde, ámbar o roja, según lo que has medido.',
  urgencia_mal: 'Mira otra vez la medida y la tabla. Esa etiqueta no corresponde.',
  urgencia_bien: 'Esa es.',
  presupuesto: 'Prepara el presupuesto. Arrastra solo lo que de verdad necesita.',
  presupuesto_vacio: 'El presupuesto está vacío.',
  fin: 'Buen trabajo. Marta te espera en el mostrador.',
};

export const INSTRUCCIONES = {
  orden: 'Lee la orden. Apunta al botón y aprieta el gatillo.',
  medir: 'Coge el medidor del carro con el botón lateral y apoya la punta en cada punto durante medio segundo.',
  foto_neumatico: 'Levanta la tablet, enfoca la zona interior gastada y dispara con el gatillo de la mano de la tablet.',
  tornillos: 'Coge la pistola, acércala a cada tornillo y aprieta el gatillo.',
  rueda: 'Suelta la pistola. Coge la rueda con el botón lateral, llévala al soporte y suéltala.',
  pastilla: 'Coge la galga y apoya la punta en el material oscuro, junto al disco.',
  foto_pastilla: 'Enfoca el borde de la pastilla con la tablet y dispara con el gatillo de esa mano.',
  urgencia: 'Coge una etiqueta del carro y suéltala sobre la rueda. Después, otra sobre la pastilla.',
  presupuesto: 'Apunta a un trabajo, mantén el gatillo y arrástralo al presupuesto.',
};
