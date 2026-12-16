'use client';

import { useMemo, useState } from 'react';
import { CATEGORIES, weekStart } from '../lib/xp';
import { achievementList, currentStreak, missionList, SAD_THRESHOLD } from '../lib/missions';
import { seedRows } from '../lib/chains';

export default function MissionsTab({
  supabase, logs, tasks, setTasks, reviews, setReviews, insertLog, undo, setToast, today, lowEnergy,
}) {
  const ws = weekStart(today);
  const review = reviews.find((r) => r.week_start === ws);
  const heavyWeek = review && review.satisfaction <= SAD_THRESHOLD;

  const missions = useMemo(() => missionList(logs, today), [logs, today]);
  const achievements = useMemo(() => achievementList(logs, today), [logs, today]);
  const streak = useMemo(() => currentStreak(logs, today), [logs, today]);

  const daily = missions.filter((m) => m.period === 'day');
  const weekly = lowEnergy || heavyWeek ? [] : missions.filter((m) => m.period === 'week');

  function claim(m) {
    insertLog({
      activity_key: m.claimKey, activity_label: m.label, category: m.category,
      xp_base: m.xp, xp_awarded: m.xp, formula: `Bono de misión: ${m.xp} XP`, note: null, occurred_on: today,
    }, `+${m.xp} XP · misión cumplida`);
  }

  return (
    <>
      <h1>Misiones</h1>
      <p className="muted small">Racha actual: {streak} {streak === 1 ? 'día' : 'días'} seguidos con actividad.</p>
      {lowEnergy && <div className="card small" style={{ marginBottom: 10 }}>Modo energía baja: con una cosa chica hoy ya cumples. Las misiones semanales están en pausa.</div>}
      {heavyWeek && <div className="card small" style={{ marginBottom: 10 }}>Tu semana fue pesada, y eso cuenta más que cualquier misión. No se activan misiones semanales. Descansar también suma. Si llevas varias semanas así, vale la pena contárselo a alguien de confianza o a un profesional.</div>}

      <h2>Hoy</h2>
      <MissionRows list={daily} claim={claim} />
      {weekly.length > 0 && (<><h2>Esta semana</h2><MissionRows list={weekly} claim={claim} /></>)}

      <Chains supabase={supabase} tasks={tasks} setTasks={setTasks} insertLog={insertLog} undo={undo} setToast={setToast} today={today} />
      <Review supabase={supabase} review={review} ws={ws} setReviews={setReviews} insertLog={insertLog} setToast={setToast} today={today} />

      <h2>Logros</h2>
      <div className="grid2">
        {achievements.map((a) => (
          <div key={a.key} className="card" style={{ opacity: a.unlocked ? 1 : 0.45, padding: 12 }}>
            <div style={{ fontWeight: 600, color: a.unlocked ? 'var(--gold)' : 'inherit' }}>{a.name}</div>
            <div className="muted small">{a.desc}</div>
          </div>
        ))}
      </div>
    </>
  );
}

function MissionRows({ list, claim }) {
  return (
    <div className="stack">
      {list.map((m) => (
        <div key={m.key} className="card cat" style={{ '--c': CATEGORIES[m.category].color }}>
          <div className="row between">
            <span style={{ fontWeight: 600 }}>{m.label}</span>
            <span className="small" style={{ color: 'var(--c)' }}>+{m.xp}</span>
          </div>
          <div className="row between" style={{ marginTop: 8 }}>
            <span className="muted small">{m.progress}/{m.target}</span>
            {m.claimed ? <span className="muted small">Cobrada</span>
              : m.done ? <button className="btn" style={{ padding: '6px 12px' }} onClick={() => claim(m)}>Cobrar</button>
              : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function Chains({ supabase, tasks, setTasks, insertLog, undo, setToast, today }) {
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState('lifestyle');
  const [busy, setBusy] = useState(false);
  const [boss, setBoss] = useState(false);

  const chains = useMemo(() => {
    const map = new Map();
    tasks.forEach((t) => {
      if (!map.has(t.chain_key)) map.set(t.chain_key, { key: t.chain_key, label: t.chain_label, category: t.category, items: [] });
      map.get(t.chain_key).items.push(t);
    });
    map.forEach((c) => c.items.sort((a, b) => a.position - b.position));
    return [...map.values()];
  }, [tasks]);

  async function seed() {
    setBusy(true);
    const { data, error } = await supabase.from('tasks').insert(seedRows()).select();
    setBusy(false);
    if (error) { setToast({ msg: `No pude cargar las cadenas: ${error.message}`, err: true }); return; }
    setTasks((prev) => [...prev, ...data]);
  }

  async function addLoose() {
    const t = title.trim();
    if (!t) return;
    setBusy(true);
    const key = boss ? 'boss' : 'sueltas';
    const pos = tasks.filter((x) => x.chain_key === key).length;
    const { data, error } = await supabase.from('tasks').insert({
      chain_key: key, chain_label: boss ? 'Bosses' : 'Tareas sueltas', category: cat, position: pos, title: t, xp: boss ? 250 : 20,
    }).select().single();
    setBusy(false);
    if (error) { setToast({ msg: `No se guardó: ${error.message}`, err: true }); return; }
    setTasks((prev) => [...prev, data]);
    setTitle('');
  }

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

  return (
    <>
      <h2>Cadenas</h2>
      {tasks.length === 0 && (
        <div className="card stack">
          <span className="muted small">Cadenas de una sola vez: licencia de conducir, pelo y look, primer trabajo y preparativos de Ball State. Los pasos son una propuesta y puedes agregar tareas propias.</span>
          <button className="btn" disabled={busy} onClick={seed}>Cargar cadenas iniciales</button>
        </div>
      )}
      <div className="stack">
        {chains.map((c) => {
          const done = c.items.filter((i) => i.done_at).length;
          return (
            <div key={c.key} className="card cat" style={{ '--c': CATEGORIES[c.category]?.color }}>
              <div className="row between">
                <span className="name">{c.label}</span>
                <span className="muted small">{done}/{c.items.length}</span>
              </div>
              <div className="bar" style={{ margin: '8px 0' }}><i style={{ width: `${(done / c.items.length) * 100}%`, background: 'var(--c)' }} /></div>
              {c.items.map((t) => (
                <label key={t.id} className="row" style={{ padding: '7px 0', opacity: t.done_at ? 0.55 : 1 }}>
                  <input type="checkbox" checked={!!t.done_at} disabled={busy} onChange={() => toggle(t)} style={{ width: 20, height: 20 }} />
                  <span style={{ flex: 1, textDecoration: t.done_at ? 'line-through' : 'none' }}>{t.title}</span>
                  {t.xp > 0 && <span className="muted small">+{t.xp}</span>}
                </label>
              ))}
            </div>
          );
        })}
      </div>
      {tasks.length > 0 && (
        <div className="card stack" style={{ marginTop: 10 }}>
          <input id="loose" className="field" placeholder="Nueva tarea suelta" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="chips">
            {Object.entries(CATEGORIES).map(([k, c]) => (
              <button key={k} className={`chip${cat === k ? ' on' : ''}`} onClick={() => setCat(k)}>{c.label}</button>
            ))}
          </div>
          <button className={`chip${boss ? ' on' : ''}`} onClick={() => setBoss(!boss)}>Boss: desafío grande (250 XP)</button>
          <button className="btn" disabled={busy || !title.trim()} onClick={addLoose}>{boss ? 'Agregar boss' : 'Agregar (20 XP al terminarla)'}</button>
        </div>
      )}
    </>
  );
}

function Review({ supabase, review, ws, setReviews, insertLog, setToast, today }) {
  const [sat, setSat] = useState(review?.satisfaction || 0);
  const [wins, setWins] = useState(review?.wins || '');
  const [blocker, setBlocker] = useState(review?.blocker || '');
  const [next, setNext] = useState(review?.next_step || '');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!sat) return;
    setBusy(true);
    const { data, error } = await supabase.from('reviews').upsert(
      { week_start: ws, satisfaction: sat, wins: wins.trim() || null, blocker: blocker.trim() || null, next_step: next.trim() || null },
      { onConflict: 'user_id,week_start' },
    ).select().single();
    if (error) { setBusy(false); setToast({ msg: `No se guardó: ${error.message}`, err: true }); return; }
    setReviews((prev) => [data, ...prev.filter((r) => r.week_start !== ws)]);
    if (!review) {
      await insertLog({
        activity_key: `review:${ws}`, activity_label: 'Revisión semanal', category: 'lifestyle',
        xp_base: 30, xp_awarded: 30, formula: 'Revisión semanal: 30 XP', note: null, occurred_on: today,
      }, '+30 XP · revisión semanal');
    } else {
      setToast({ msg: 'Revisión actualizada.' });
    }
    setBusy(false);
  }

  return (
    <>
      <h2>Revisión semanal</h2>
      <div className="card stack">
        <span className="muted small">Semana del {ws}. ¿Qué tan conforme quedaste? (1 = mal, 10 = excelente)</span>
        <div className="chips">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <button key={n} className={`chip${sat === n ? ' on' : ''}`} onClick={() => setSat(n)}>{n}</button>
          ))}
        </div>
        <input id="wins" className="field" placeholder="Lo que salió bien" value={wins} onChange={(e) => setWins(e.target.value)} />
        <input id="blocker" className="field" placeholder="Lo que trabó" value={blocker} onChange={(e) => setBlocker(e.target.value)} />
        <input id="next" className="field" placeholder="Un cambio para la próxima semana" value={next} onChange={(e) => setNext(e.target.value)} />
        <button className="btn" disabled={busy || !sat} onClick={submit}>{review ? 'Actualizar' : 'Guardar (+30 XP)'}</button>
      </div>
    </>
  );
}
