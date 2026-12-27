// Textos, valores, precios y umbrales. Se puede editar sin tocar el código del juego.
// Los umbrales (salvo el legal de 1,6 mm) y los precios son EJEMPLOS: debe validarlos un jefe de taller.

export const PASOS = [
  'Orden de trabajo', 'Medir el neumático', 'Foto del neumático', 'Quitar la rueda', 'Medir la pastilla',
  'Foto de la pastilla', 'Valorar la urgencia', 'Presupuesto', 'Hablar con Marta', 'Decisión y firma', 'Cuestionario',
];

export const ORDEN = { clienta: 'Marta', vehiculo: 'Todocamino blanco (ficticio)', km: '78.400 km', motivo: 'Cambiar los dos neumáticos delanteros',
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

export const FOTO = { cerca: 0.15, lejos: 0.7, centrado: 0.6, angulo: 60 };
export const AYUDA_SEGUNDOS = 8;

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
  quitar: 'Ahora coge la pistola y acércala a los cinco tornillos. Gira sola.',
  no_afloja: 'Con eso no vas a aflojar los tornillos.',
  coge_rueda: 'Bien. Coge la rueda y llévala al soporte.',
  rueda_mal: 'Llévala hasta el soporte.',
  pastilla: 'Coge la galga. Mide solo el material, no la chapa.',
  no_galga: 'Para la pastilla necesitas la galga.',
  chapa: 'Eso es el soporte. El material es la parte oscura de al lado.',
  pastilla_fin: 'Marta no venía por esto. Tendrás que explicárselo bien.',
  foto_pastilla: 'Haz una foto de la pastilla. Que se vea lo fina que está.',
  urgencia: 'Pega una etiqueta en la rueda y otra en la pastilla: verde, ámbar o roja, según lo que has medido.',
  urgencia_mal: 'Mira otra vez la medida y la tabla. Esa etiqueta no corresponde.',
  urgencia_bien: 'Esa es.',
  presupuesto: 'Prepara el presupuesto. Elige solo lo que de verdad necesita.',
  presupuesto_vacio: 'El presupuesto está vacío.',
  fin: 'Buen trabajo. Marta te espera en el mostrador.',
};

export const INSTRUCCIONES = {
  orden: 'Lee la orden. Apunta al botón y aprieta el gatillo.',
  medir: 'Apunta al medidor del carro y aprieta el gatillo. Después, apoya la punta en cada círculo.',
  foto_neumatico: 'Lleva la tablet a la silueta amarilla. Cuando el marco se ponga verde, pulsa un gatillo.',
  tornillos: 'Apunta a la pistola y aprieta el gatillo. Después, toca cada tornillo: gira sola.',
  rueda: 'Apunta a la rueda y aprieta el gatillo. Llévala al aro amarillo: se coloca sola.',
  pastilla: 'Apunta a la galga y aprieta el gatillo. Después, apoya la punta en el círculo.',
  foto_pastilla: 'Lleva la tablet a la silueta amarilla. Cuando el marco se ponga verde, pulsa un gatillo.',
  urgencia: 'Coge una etiqueta con el gatillo. Apunta a la rueda y aprieta otra vez. Repite con la pastilla.',
  presupuesto: 'Apunta a un trabajo y aprieta el gatillo para añadirlo o quitarlo.',
};
