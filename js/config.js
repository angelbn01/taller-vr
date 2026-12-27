// Colores, modelos y ajustes. Aquí NUNCA va la clave de OpenRouter.
export const COLORES = {
  amarillo: '#fdd303', interfaz: '#f6c400', negro: '#1e1f22', grisOscuro: '#2f3236',
  grisClaro: '#eef0f2', blanco: '#ffffff', verde: '#1f9d55', rojo: '#d8342b',
};

export const IA = {
  base: 'https://openrouter.ai/api/v1',
  limiteCredito: 5, // dólares, se propone al conectar
  esperaMaximaMs: 20000,
  marta: { modelo: 'anthropic/claude-haiku-5.5', maxTokens: 500, proveedores: ['google-vertex', 'anthropic'] },
  // Groq es el proveedor que admite la pista de vocabulario con este modelo.
  vozATexto: {
    modelo: 'openai/whisper-large-v3-turbo', proveedores: ['groq'], idioma: 'es',
    pista: 'Taller Rodi. Neumático, dibujo, milímetros, pastillas de freno, disco, pinza, galga, presupuesto, escobillas, Marta.',
  },
  voces: [
    { nombre: 'Marta (Microsoft, español de España)', modelo: 'microsoft/mai-voice-2.1-flash', voz: 'es-ES-Marta:MAI-Voice-2.1-Flash' },
    { nombre: 'Carina (Deepgram)', modelo: 'deepgram/aura-2', voz: 'aura-2-carina-es' },
    { nombre: 'Diana (Deepgram)', modelo: 'deepgram/aura-2', voz: 'aura-2-diana-es' },
    { nombre: 'Sarah (ElevenLabs Flash)', modelo: 'elevenlabs/eleven-flash-v2.5', voz: 'sarah' },
    { nombre: 'Kore (Gemini Flash Lite)', modelo: 'google/gemini-3.8-flash-lite-tts', voz: 'Kore' },
  ],
  // Voz que hace de mecánico en la prueba automática
  vozMecanico: { modelo: 'deepgram/aura-2', voz: 'aura-2-alvaro-es' },
};
