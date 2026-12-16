// Cadenas iniciales (tareas de una sola vez). Se cargan con un botón en Misiones.
// Los pasos son una propuesta: se pueden editar o agregar tareas sueltas.
export const INITIAL_CHAINS = [
  {
    key: 'licencia', label: 'Licencia de conducir', category: 'lifestyle',
    steps: [
      'Averiguar escuelas de conducir y precios',
      'Inscribirme al curso de manejo',
      'Juntar los documentos que piden',
      'Terminar las clases teóricas',
      'Aprobar el examen teórico',
      'Terminar las clases prácticas',
      'Aprobar el examen práctico y sacar la licencia',
    ],
  },
  {
    key: 'pelo', label: 'Pelo y look', category: 'style',
    steps: [
      'Ver 3 videos de corte de pelo',
      'Elegir el corte que quiero',
      'Comprar la máquina de cortar',
      'Hacer el primer corte',
      'Repetir el corte cada semana por un mes',
    ],
  },
  {
    key: 'trabajo', label: 'Primer trabajo', category: 'wealth',
    steps: [
      { title: 'Hablar con el restaurante de al lado', done: true },
      'Hablar con el vecino',
      'Preparar un CV simple',
      'Conseguir una prueba o entrevista',
      'Hacer el primer turno',
      'Recibir el primer pago',
    ],
  },
  {
    key: 'ballstate', label: 'Preparativos Ball State', category: 'lifestyle',
    steps: [
      'Confirmar la fecha de viaje',
      'Revisar con Ball State los pasos de visa de estudiante',
      'Cotizar pasajes',
      'Armar la lista de cosas que llevar',
    ],
  },
];

export const STEP_XP = 20;
export const FINAL_STEP_XP = 50;

// Convierte las cadenas en filas para la tabla tasks.
export function seedRows() {
  const rows = [];
  INITIAL_CHAINS.forEach((c) => {
    c.steps.forEach((s, i) => {
      const step = typeof s === 'string' ? { title: s } : s;
      const last = i === c.steps.length - 1;
      rows.push({
        chain_key: c.key,
        chain_label: c.label,
        category: c.category,
        position: i,
        title: step.title,
        xp: step.done ? 0 : last ? FINAL_STEP_XP : STEP_XP,
        // lo que el usuario ya hizo antes de empezar: queda hecho, sin XP
        done_at: step.done ? new Date().toISOString() : null,
      });
    });
  });
  return rows;
}
