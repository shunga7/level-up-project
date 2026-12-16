'use client';

import { useState } from 'react';

// Marcar o desmarcar una tarea (cadena, boss o hito de habilidad). Al marcar suma su XP;
// al desmarcar se deshace ese XP.
export function useTaskToggle({ supabase, setTasks, insertLog, undo, setToast, today }) {
  const [busy, setBusy] = useState(false);

  async function toggle(t) {
    setBusy(true);
    if (!t.done_at) {
      let logId = null;
      if (t.xp > 0) {
        const log = await insertLog({
          activity_key: `task:${t.id}`, activity_label: t.title, category: t.category,
          xp_base: t.xp, xp_awarded: t.xp, formula: `Tarea de cadena: ${t.xp} XP`, note: null, occurred_on: today,
        }, `+${t.xp} XP · ${t.title}`);
        if (!log) { setBusy(false); return; }
        logId = log.id;
      }
      const stamp = new Date().toISOString();
      const { error } = await supabase.from('tasks').update({ done_at: stamp, log_id: logId }).eq('id', t.id);
      if (error) setToast({ msg: `No se guardó: ${error.message}`, err: true });
      else setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done_at: stamp, log_id: logId } : x)));
    } else {
      if (t.log_id) await undo(t.log_id);
      const { error } = await supabase.from('tasks').update({ done_at: null, log_id: null }).eq('id', t.id);
      if (error) setToast({ msg: `No se guardó: ${error.message}`, err: true });
      else setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done_at: null, log_id: null } : x)));
    }
    setBusy(false);
  }

  return { toggle, busy };
}
