// Registro por texto libre: "hice gym", "estudié chino" -> actividad. Reglas simples por palabras clave.
const KEYWORDS = {
  gym: ['gym', 'gimnasio', 'pesas', 'entrene', 'entrenamiento'],
  english: ['ingles', 'english'],
  third_lang: ['chino', 'mandarin', 'hsk', 'caracteres'],
  ranked: ['ranked', 'rankeada', 'soloq', 'solo q', 'jugue lol', 'partidas'],
  tilt: ['tilt', 'regla de corte', 'pausa de 15'],
  replay: ['replay', 'repeticion', 'vod', 'revise partida'],
  video: ['video', 'short', 'tiktok', 'publique', 'subi'],
  work: ['turno', 'trabaje'],
  application: ['postul', 'aplique', 'cv', 'curriculum'],
  social: ['amigos', 'salida', 'junte', 'carrete', 'panorama', 'familia'],
  explore: ['explor', 'conoci', 'paseo', 'lugar nuevo'],
  sleep: ['dormi', 'sueno', 'sleep'],
  rest: ['descanso', 'descanse', 'dia libre'],
};

export function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

// Devuelve la clave de la actividad más probable, o null si no reconoce nada.
export function matchActivity(text) {
  const t = normalize(text);
  if (!t) return null;
  let best = null;
  let bestScore = 0;
  Object.entries(KEYWORDS).forEach(([key, words]) => {
    const score = words.reduce((sum, w) => (t.includes(w) ? sum + w.length : sum), 0);
    if (score > bestScore) { best = key; bestScore = score; }
  });
  return best;
}
