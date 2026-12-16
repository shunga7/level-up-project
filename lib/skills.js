// Árboles de habilidades. Cada habilidad tiene 3 hitos concretos; marcar un hito da 30 XP.
// Los hitos son una propuesta inicial: se pueden marcar o desmarcar a mano.
export const MILESTONE_XP = 30;

export const SKILLS = {
  languages: [
    { key: 'speaking', name: 'Speaking', miles: ['Presentarte y hablar 2 minutos en inglés', 'Conversación de 10 minutos en inglés', 'Conversación real de 20 minutos sin traducir'] },
    { key: 'vocabulary', name: 'Vocabulary', miles: ['100 palabras nuevas', '300 palabras nuevas', '600 palabras nuevas'] },
    { key: 'listening', name: 'Listening', miles: ['Entender un video de 5 minutos sin subtítulos', 'Entender una conversación a velocidad normal', 'Ver un episodio sin subtítulos'] },
    { key: 'reading', name: 'Reading', miles: ['Leer un artículo corto y resumirlo en 3 frases', 'Leer un capítulo de un libro', 'Leer una noticia compleja y dar tu opinión'] },
    { key: 'writing', name: 'Writing', lock: { rank: 2 }, miles: ['Escribir un párrafo de 5 frases', 'Escribir un email formal', 'Escribir un texto de 300 palabras'] },
    { key: 'pronunciation', name: 'Pronunciation', lock: { skill: 'speaking', level: 2 }, miles: ['Grabarte leyendo y corregir 5 sonidos', 'Imitar 10 frases de un nativo', 'Una semana de shadowing diario'] },
  ],
  esports: [
    { key: 'mechanics', name: 'Mechanics', miles: ['Practicar last hit 15 min por 5 días', 'Jugar 10 partidas enfocado en un solo campeón', 'Mantener tu meta de CS por minuto en 5 partidas'] },
    { key: 'wave', name: 'Wave Management', miles: ['Aprender slow push, freeze y fast push', 'Aplicar freeze en 3 partidas', 'Hacer slow push antes de recall en 5 partidas'] },
    { key: 'laning', name: 'Laning', miles: ['Revisar 5 matchups de tu campeón', 'Ganar la línea en 5 partidas seguidas', 'Jugar un matchup difícil sin morir temprano 3 veces'] },
    { key: 'macro', name: 'Macro', miles: ['Ver un video de macro y anotar 3 reglas', 'Llegar a tiempo a objetivos en 5 partidas', 'Anotar cuándo rotar en 3 replays'] },
    { key: 'teamfight', name: 'Teamfighting', miles: ['Revisar 3 peleas perdidas', 'Posicionarte bien en 5 peleas', 'Revisar y corregir tu posicionamiento en 5 replays'] },
    { key: 'mental', name: 'Mental Game', miles: ['Respetar la regla de corte 3 veces', 'Una semana sin jugar tilteado', 'Revisar una derrota sin culpar a nadie'] },
  ],
  creator: [
    { key: 'editing', name: 'Editing', miles: ['Editar un video completo de punta a punta', 'Agregar subtítulos y música', 'Editar un video en menos tiempo que el anterior'] },
    { key: 'story', name: 'Storytelling', miles: ['Escribir un guion con inicio, nudo y cierre', 'Probar un gancho en los primeros 3 segundos', 'Hacer un video con desafío que sube de dificultad'] },
    { key: 'branding', name: 'Branding', miles: ['Definir nombre, colores y estilo del canal', 'Tener avatar y banner en las 3 cuentas', 'Usar la misma intro en 3 videos'] },
    { key: 'copy', name: 'Copywriting', miles: ['Escribir 5 títulos y elegir uno', 'Escribir descripciones con llamado a la acción', 'Probar 3 estilos de título'] },
    { key: 'analytics', name: 'Analytics', miles: ['Anotar vistas y retención de 3 videos', 'Comparar 2 videos y sacar una conclusión', 'Cambiar algo según los números'] },
    { key: 'growth', name: 'Audience Growth', miles: ['Publicar 4 semanas seguidas', 'Responder comentarios por una semana', 'Probar un formato nuevo'] },
  ],
  style: [
    { key: 'outfit', name: 'Outfit Building', miles: ['Armar 3 outfits con lo que ya tienes', 'Armar un outfit completo para una ocasión', 'Tener 5 outfits fotografiados'] },
    { key: 'color', name: 'Color Coordination', miles: ['Elegir una paleta base de 3 colores', 'Combinar 3 prendas respetando la paleta', 'Descartar una prenda que no encaja'] },
    { key: 'wardrobe', name: 'Wardrobe Planning', miles: ['Hacer el inventario de tu ropa', 'Definir 5 prendas que faltan y su prioridad', 'Planificar una compra con presupuesto'] },
    { key: 'personal', name: 'Personal Branding', miles: ['Escribir en 3 frases qué es tu estética', 'Elegir 5 referencias', 'Usar tu estética en una salida'] },
  ],
  lifestyle: [
    { key: 'sleep', name: 'Sleep Management', miles: ['Acostarte en tu horario 5 noches en una semana', 'Dos semanas seguidas con 5 de 7 noches', 'Un mes con el hábito'] },
    { key: 'independence', name: 'Independence', miles: ['Hacer un trámite solo', 'Cocinar 3 comidas distintas', 'Organizar tu presupuesto de la semana'] },
    { key: 'exploration', name: 'Exploration', miles: ['3 lugares nuevos', '5 lugares nuevos', '10 lugares nuevos'] },
    { key: 'social', name: 'Social Confidence', miles: ['Iniciar un plan con alguien', 'Ir a un evento grupal', 'Conocer a alguien nuevo'] },
    { key: 'time', name: 'Time Management', miles: ['Planificar la semana el domingo 2 veces', 'Cumplir 3 tareas planificadas en un día', 'Un mes planificando la semana'] },
    { key: 'emotional', name: 'Emotional Wellbeing', auto: 'reviews', miles: [] },
  ],
  physique: [
    { key: 'strength', name: 'Strength', miles: ['Registrar tus marcas en 4 ejercicios', 'Subir peso en 2 ejercicios', 'Récord personal en 2 ejercicios'] },
    { key: 'consistency', name: 'Consistency', miles: ['3 sesiones por semana durante 2 semanas', '3 sesiones por semana durante 4 semanas', '30 días fuertes'] },
    { key: 'nutrition', name: 'Nutrition', miles: ['Comer proteína 4 días en una semana', 'Comer proteína 6 días en una semana', 'Un mes con buena hidratación'] },
    { key: 'recovery', name: 'Recovery', miles: ['Un día de descanso por semana durante 3 semanas', 'Dormir bien 5 noches en una semana', 'Movilidad o estiramiento 5 días'] },
  ],
  wealth: [
    { key: 'income', name: 'Income', miles: ['Mandar la primera postulación', 'Conseguir una prueba o entrevista', 'Cobrar tu primer sueldo'] },
    { key: 'saving', name: 'Saving', miles: ['Hacer tu primer ahorro', 'Llegar al 25% de tu meta de ahorro', 'Llegar al 50% de tu meta de ahorro'] },
    { key: 'budgeting', name: 'Budgeting', miles: ['Anotar movimientos por una semana', 'Anotar movimientos por un mes', 'Definir un presupuesto mensual y cumplirlo'] },
    { key: 'jobhunt', name: 'Job Hunting', miles: ['Hacer un CV simple', 'Postular a 10 trabajos', 'Postular a 25 trabajos'] },
    { key: 'literacy', name: 'Financial Literacy', miles: ['Entender qué es el interés compuesto', 'Entender la diferencia entre ahorro y deuda', 'Terminar un libro o curso corto de finanzas'] },
  ],
};

export const skillChainKey = (cat, skill) => `skill:${cat}:${skill}`;
export const isSkillTask = (t) => t.chain_key.startsWith('skill:');

export function seedSkillRows(cat) {
  const rows = [];
  (SKILLS[cat] || []).forEach((s) => {
    s.miles.forEach((m, i) => {
      rows.push({ chain_key: skillChainKey(cat, s.key), chain_label: s.name, category: cat, position: i, title: m, xp: MILESTONE_XP });
    });
  });
  return rows;
}

// Nivel de una habilidad = hitos hechos. Devuelve también si está bloqueada.
// rankIndex: índice de rango de la categoría (0 = Iron). reviewsCount: revisiones semanales hechas.
export function skillState(cat, skill, tasks, rankIndex, reviewsCount) {
  if (skill.auto === 'reviews') return { level: Math.min(3, Math.floor(reviewsCount / 4)), locked: false, items: [], note: 'Sube con tus revisiones semanales: un nivel cada 4.' };
  const items = tasks.filter((t) => t.chain_key === skillChainKey(cat, skill.key)).sort((a, b) => a.position - b.position);
  const level = items.filter((t) => t.done_at).length;
  let locked = false;
  let note = '';
  if (skill.lock?.rank !== undefined && rankIndex < skill.lock.rank) { locked = true; note = 'Se desbloquea al llegar a Silver en la categoría.'; }
  if (skill.lock?.skill) {
    const dep = (SKILLS[cat] || []).find((s) => s.key === skill.lock.skill);
    const depLevel = tasks.filter((t) => t.chain_key === skillChainKey(cat, dep.key) && t.done_at).length;
    if (depLevel < skill.lock.level) { locked = true; note = `Se desbloquea con ${dep.name} nivel ${skill.lock.level}.`; }
  }
  return { level, locked, items, note };
}
