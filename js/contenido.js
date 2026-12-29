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
  z_hola: 'Hola. Te damos la bienvenida. En la mano tienes un mando. Aprieta el gatillo, el botón que queda bajo tu dedo índice.',
  z_suelo: 'Muy bien. Ese es el único botón que necesitas. Ahora agáchate, apoya el mando en el suelo y aprieta otra vez.',
  z_p1: 'Ya puedes levantarte. Apunta al suelo, a una esquina del lado donde quieres el coche, y aprieta.',
  z_p2: 'Ahora marca la otra esquina de ese mismo lado.',
  z_p3: 'Y por último, marca detrás de ti, hasta donde puedas moverte sin chocar.',
  z_entra: 'Perfecto. Sigue la pantalla con la mirada: se abre el taller.',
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
  firma_quita: 'Quita del presupuesto lo que Marta no ha aceptado.',
  firma_pasa: 'Ahora estira el brazo y pásale la tablet, para que firme.',
  firma_tu: 'Te toca firmar a ti. Apoya el bolígrafo en el recuadro y dibuja tu firma.',
  firma_envia: 'Quiere pensárselo. Envíale el presupuesto con las fotos.',
  firma_adios: 'Marta se ha ido. Vamos a ver qué ha pasado.',
  q1: 'Aquí tienes cuatro pastillas. Coge las que ya no pueden seguir en un coche y tíralas al contenedor.',
  q1_bien: 'Eso es. Por debajo de tres milímetros, se cambian.',
  q1_mal: 'Esa todavía tiene material. Fíjate en las más finas.',
  q2: 'Coge la chincheta y clávala donde estaba el desgaste peligroso.',
  q2_bien: 'Ahí era. Por dentro no se ve, y por eso hay que medirlo.',
  q2_mal: 'Por ahí aún quedaba dibujo. Acuérdate de lo que mediste.',
  q3: 'Ordena la conversación: qué haces primero y qué dejas para el final.',
  q3_bien: 'Perfecto. Primero pregunta, luego enseña la foto, después explica, y el precio al final.',
  q3_mal: 'Casi. Las que están en rojo no van ahí.',
  q4: '¿Qué le preocupaba hoy a Marta? Coge lo que encaja con ella y ponlo en la bandeja.',
  q4_mal: 'Eso no le preocupaba hoy. Piensa en lo que te ha contado.',
  q_solucion: 'Te lo enseño yo. Era así.',
  o_maleta: 'La maleta. Tenía un viaje por delante.',
  o_factura: 'La factura antigua. Ya le cobraron una vez algo que no hacía falta.',
  o_hucha: 'La hucha. Este mes iba justa de dinero.',
  o_reloj: 'El reloj. No tenía tiempo que perder.',
  o_presupuesto: 'El otro presupuesto. Estaba comparando precios.',
  o_sonajero: 'El sonajero. En ese coche va un bebé.',
  final: 'Has terminado. Espera un momento, que estoy guardando tus resultados.',
  c_guardado: 'Listo, ya está guardado.',
  f_intro: 'Antes de seguir, mira esto. Dos coches iguales, a ochenta por hora y con la calle mojada. El de delante lleva los neumáticos en el límite legal. El del fondo, nuevos. Mira a tu derecha.',
  f_diez: 'Diez metros más. Y donde el nuevo ya está parado, el otro todavía iba a cuarenta por hora.',
  f_lenta: 'Míralo otra vez, a cámara lenta.',
  f_fin: 'Esto es lo que evitas cuando mides bien y lo explicas bien.',
  c_alta: 'Muy buen trabajo. Así da gusto.',
  c_media: 'Vas por buen camino. Con un par de cambios, lo bordas.',
  c_baja: 'No te preocupes, para eso está la práctica. Vamos a ver qué puedes mejorar.',
  c_charla: 'Un consejo para la charla: pregunta primero, enseña la foto, explícalo con palabras sencillas y deja el precio para el final.',
  c_revision: 'En la revisión, ve con calma: mide bien los tres puntos y mira la tabla antes de elegir la etiqueta.',
  c_cuestionario: 'Y repasa lo que Marta te ha contado. Lo que le preocupa es lo que más ayuda a decidir.',
  r_intro: 'Y una última cosa. Volvemos al momento que más te costó con Marta. Primero escúchala. Después te tocará contestarle a ti.',
  r_turno: 'Ahora te toca hablar a ti. Antes le dijiste esto.',
  r_prueba: 'Esta vez, dilo de otra manera, para que confíe más en ti. En la tablet tienes una idea. Mantén el gatillo apretado y habla.',
  r_mejor: '¿Ves la diferencia? El mismo momento, y otra manera de decirlo.',
  r_igual: 'Esta vez no ha cambiado mucho. No pasa nada: escúchala, contesta a lo que le preocupa y ve poco a poco.',
  c_fin: 'Eso es todo. Si quieres, repite la charla. Si no, toca Terminar y ya puedes quitarte las gafas.',
};

export const INSTRUCCIONES = {
  orden: 'Lee la orden y toca «Empezar revisión».',
  medir: 'Apunta al medidor del carro y aprieta el gatillo. Después, apoya la punta en cada círculo.',
  foto_neumatico: 'Apunta con la tablet al círculo amarillo. Cuando se ponga verde, toca «Hacer foto» o aprieta el gatillo.',
  tornillos: 'Apunta a la pistola y aprieta el gatillo. Después, toca cada tornillo: gira sola.',
  rueda: 'Apunta a la rueda y aprieta el gatillo. Llévala al aro amarillo: se coloca sola.',
  pastilla: 'Apunta a la galga y aprieta el gatillo. Después, apoya la punta en el círculo.',
  foto_pastilla: 'Apunta con la tablet al círculo amarillo. Cuando se ponga verde, toca «Hacer foto» o aprieta el gatillo.',
  urgencia: 'Coge una etiqueta con el gatillo. Apunta a la rueda y aprieta otra vez. Repite con la pastilla.',
  presupuesto: 'Marca los trabajos que hacen falta: tócalos con el dedo, o apunta y aprieta el gatillo.',
};

// ---------- Cuestionario con objetos ----------
export const PRUEBAS = [
  { id: 'q1', titulo: '¿Cuál ya no vale?', instr: 'Coge con el gatillo las pastillas que ya no pueden seguir en un coche y tíralas al contenedor.' },
  { id: 'q2', titulo: 'Marca el punto', instr: 'Coge la chincheta y clávala en la parte del neumático donde estaba el desgaste peligroso.' },
  { id: 'q3', titulo: 'Ordena la conversación', instr: 'Coge cada bloque y ponlo en su hueco: qué se hace primero y qué se deja para el final.' },
  { id: 'q4', titulo: '¿Qué le preocupaba a Marta?', instr: 'Coge lo que encaja con la Marta de hoy y ponlo en la bandeja.' },
];
export const PASTILLAS_MESA = [9, 2.5, 6, 1.5]; // mm; por debajo de 3, a la basura
export const BLOQUES = ['Preguntar', 'Enseñar la foto', 'Explicar', 'Dar el precio']; // en el orden que mejor funciona
export const OBJETOS = { maleta: 'Maleta', factura: 'Factura antigua', hucha: 'Hucha', reloj: 'Reloj', presupuesto: 'Otro presupuesto', sonajero: 'Sonajero' };

// ---------- Buzón de central: opcional ----------
// Dirección que reparte los personajes a todas las gafas y recibe los resultados. Vacía: todo se queda en cada aparato.
export const BUZON = { url: 'https://script.google.com/macros/s/AKfycbxrntALdEvV9AApVXTK-eWWVYENPlpl5RjVhOrogmGwmzTagUf6GEyZywpYPLllNoYBiA/exec' };

// ---------- Conversación con Marta. Su personalidad y las cinco fichas están en marta.md ----------
// La frenada del final. Metros publicados del ensayo de MIRA a 80 km/h en mojado; 1,6 mm es el límite legal. Si se cambian, revisa también las frases f_ de VOZ.
export const FRENADA = { velocidad: 80, gastado: 39.5, nuevo: 29.5, mmGastado: 1.6, mmNuevo: 8, fuente: 'Ensayo de MIRA: 80 km/h, en mojado. Cifras aproximadas.' };
export const PIEZA_NUEVA = { neumatico: 8, pastilla: 11 }; // mm de una pieza nueva, para comparar
export const IDEAS = ['Pregunta primero. ¿Para qué usa el coche?', 'Enseña antes de hablar de precio.', 'Separa lo urgente de lo que puede esperar.'];
// Frases fijas de Marta, ya grabadas en voz/marta_*.mp3
export const VOZ_MARTA = {
  hola_1: 'Hola. ¿Ya están los neumáticos? Es que tengo un poco de prisa.',
  hola_2: 'Hola, perdona, ¿está ya el coche? Es que voy fatal de tiempo.',
  hola_3: 'Hola. Antes de nada: en otro taller me lo dejan todo por doscientos cincuenta. A ver qué me dices tú.',
  hola_4: '¡Hola! ¿Qué tal ha ido? ¿Está todo bien?',
  hola_5: 'Hola… Eran solo los dos neumáticos, ¿no?',
  firma: 'A ver… sí, está bien. Te lo firmo.',
  enviado: 'Vale, ya me ha llegado. Lo miro con calma y te digo algo.',
  no_oido: 'Perdona, no te he oído, ¿me lo repites?',
  tiempo: 'Perdona, me tengo que ir. ¿En qué quedamos?',
  mmm: 'Mmm…',
  a_ver: 'A ver…',
};
export const CONSEJO_CADA = 30, ATASCO = 15; // segundos
export const ATASCOS = { usa: 'Aún no sabes para qué usa el coche.', foto: 'Tienes fotos: ábrelas y estira el brazo hacia ella.', precio: 'Marta aún no sabe cuánto cuesta.', decidir: 'Pregúntale qué quiere hacer.' };
export const DECISIONES = {
  acepta_todo: 'Marta acepta los neumáticos y las pastillas', solo_neumaticos: 'Marta acepta solo los neumáticos',
  se_lo_piensa: 'Marta se lleva el presupuesto y se lo piensa', se_va: 'Marta se ha ido',
};
export const NOMBRE_CRITERIO = { entiende: 'Lo entiende', cree: 'Se lo cree', le_importa: 'Le importa', puede_pagar: 'Puede pagarlo' };
export const JEFE = `Eres el jefe de taller de Rodi. Has escuchado a un mecánico hablar con una clienta, Marta, y le das una valoración breve, cercana y honesta. Tratas de tú. Español de España, frases cortas, sin tecnicismos de ventas ni nombres internos de campos.
Vender no es el objetivo: un buen no, bien informado, vale más que un sí con presión. Si Marta no tenía dinero para todo, lo correcto era priorizar los neumáticos, avisar del riesgo de los frenos con calma y darle una cita cercana. No inventes nada que no esté en la conversación. Antes de escribir "mejorar", repasa la charla en orden: no le pidas algo que sí hizo ni le digas que lo hizo tarde si lo hizo al principio. Si todo fue bien, propón un detalle para la próxima. Háblale directamente: enseñaste, prueba a preguntar.
Campos: "bien": lo mejor que ha hecho, una frase. "funciono": la frase textual del mecánico que mejor funcionó con Marta, copiada tal cual y corta (o el trozo que importa); si no hay ninguna, cadena vacía. "mejorar": lo más importante que puede mejorar, una frase. "dijiste": una frase textual del mecánico que se podía decir mejor, copiada tal cual y corta; si no hay ninguna, cadena vacía. "mejor": cómo decirla mejor, una frase; si no hay, cadena vacía. "consejos": tres consejos distintos y concretos para la próxima vez, de menos de 14 palabras cada uno. Máximo 25 palabras por campo.
"puntos": un resultado por cada punto de la lista PUNTOS QUE EVALÚA CENTRAL, con su mismo número n. resultado: "si" si lo hizo, "no" si no lo hizo, "no_aplica" solo si la situación no se dio. Juzga por lo que pasó y en qué orden; las líneas van numeradas y con su minuto. prueba: en menos de 15 palabras, qué dijo o hizo que lo demuestra, o qué faltó.`;
