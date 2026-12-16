'use client';

import { useMemo, useState } from 'react';
import { CATEGORIES, activeLogs, addDays, daysBetween, weekStart } from '../lib/xp';
import { SKILLS, seedSkillRows, skillState } from '../lib/skills';
import { formatClp } from '../lib/money';
import { useTaskToggle } from './task-actions';

const DAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const digits = (v) => Math.round(Number(String(v).replace(/[^\d.,]/g, '').replace(',', '.')));

function Sec({ title, hint, children }) {
  return (
    <>
      <h2>{title}</h2>
      {hint && <p className="muted small" style={{ margin: '-4px 0 8px' }}>{hint}</p>}
      {children}
    </>
  );
}

function Stat({ value, label }) {
  return (
    <div className="card" style={{ padding: 12 }}>
      <div style={{ fontFamily: 'var(--head)', fontSize: 26, color: 'var(--gold)' }}>{value}</div>
      <div className="muted small">{label}</div>
    </div>
  );
}

function Linkish({ onClick, children }) {
  return <button className="lnk" style={{ background: 'none', border: 0, color: 'var(--muted)', textDecoration: 'underline', fontSize: 12.5, padding: 6 }} onClick={onClick}>{children}</button>;
}

const ofType = (entries, type) => entries.filter((e) => e.type === type);
const thisMonth = (d, today) => d.slice(0, 7) === today.slice(0, 7);

export default function CategoryPanels({ cat, ctx }) {
  const panels = {
    lifestyle: LifestylePanel, physique: PhysiquePanel, languages: LanguagesPanel, esports: EsportsPanel,
    creator: CreatorPanel, style: StylePanel, wealth: WealthPanel,
  };
  const Panel = panels[cat];
  return (
    <>
      {ctx.entriesMissing && <div className="card small" style={{ marginTop: 10 }}>Falta correr <b>schema_006.sql</b> en Supabase para guardar los datos de esta página.</div>}
      {Panel && <Panel ctx={ctx} />}
      <SkillTree cat={cat} ctx={ctx} />
    </>
  );
}

// ---------- árbol de habilidades ----------

function SkillTree({ cat, ctx }) {
  const { supabase, tasks, setTasks, insertLog, undo, setToast, today, reviews, rankIndex } = ctx;
  const { toggle, busy } = useTaskToggle({ supabase, setTasks, insertLog, undo, setToast, today });
  const [seeding, setSeeding] = useState(false);
  const skills = SKILLS[cat] || [];
  const mine = tasks.filter((t) => t.chain_key.startsWith(`skill:${cat}:`));
  const color = CATEGORIES[cat].color;

  async function seed() {
    setSeeding(true);
    const { data, error } = await supabase.from('tasks').insert(seedSkillRows(cat)).select();
    setSeeding(false);
    if (error) { setToast({ msg: `No pude activar el árbol: ${error.message}`, err: true }); return; }
    setTasks((prev) => [...prev, ...data]);
  }

  if (skills.length === 0) return null;
  return (
    <Sec title="Árbol de habilidades" hint="Cada nivel pide 3 hitos concretos. Cada hito da 30 XP y se puede desmarcar.">
      {mine.length === 0 && <button className="btn" disabled={seeding} onClick={seed}>Activar árbol de habilidades</button>}
      {(mine.length > 0 || skills.some((s) => s.auto)) && (
        <div className="stack">
          {skills.map((sk) => {
            const st = skillState(cat, sk, tasks, rankIndex, reviews.length);
            return (
              <div key={sk.key} className="card cat" style={{ '--c': color, opacity: st.locked ? 0.5 : 1 }}>
                <div className="row between">
                  <span className="name">{sk.name}</span>
                  <span className="small" style={{ color }}>{st.locked ? 'Bloqueado' : `Nivel ${st.level} de 3`}</span>
                </div>
                {st.note && <div className="muted small" style={{ marginTop: 4 }}>{st.note}</div>}
                {!st.locked && st.items.map((t) => (
                  <label key={t.id} className="row" style={{ padding: '6px 0', opacity: t.done_at ? 0.55 : 1 }}>
                    <input type="checkbox" checked={!!t.done_at} disabled={busy} onChange={() => toggle(t)} style={{ width: 20, height: 20 }} />
                    <span style={{ flex: 1, textDecoration: t.done_at ? 'line-through' : 'none' }}>{t.title}</span>
                  </label>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </Sec>
  );
}

// ---------- Lifestyle ----------

function LifestylePanel({ ctx }) {
  const { logs, today, settings, saveSetting, logActivity, entriesMissing } = ctx;
  const sleep = settings.sleep || { bed: '01:00', wake: '09:00' };
  const ws = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const slept = new Set(activeLogs(logs).filter((l) => l.activity_key === 'sleep').map((l) => l.occurred_on));
  const nights = days.filter((d) => slept.has(d)).length;
  const [kind, setKind] = useState('Lugar nuevo');
  const [text, setText] = useState('');
  const [how, setHow] = useState('');
  const KINDS = ['Lugar nuevo', 'Evento', 'Con alguien', 'Algo que retomé'];

  const mem = useMemo(() => activeLogs(logs).filter((l) => (l.activity_key === 'explore' || l.activity_key === 'social')).slice(0, 8), [logs]);
  const newThisMonth = mem.filter((l) => l.activity_key === 'explore' && thisMonth(l.occurred_on, today)).length;
  const withOthers = activeLogs(logs).filter((l) => l.activity_key === 'social' && thisMonth(l.occurred_on, today)).length;

  function submit() {
    if (!text.trim()) return;
    logActivity(kind === 'Con alguien' ? 'social' : 'explore', { label: text.trim(), note: `${kind}${how.trim() ? ` · ${how.trim()}` : ''}` });
    setText(''); setHow('');
  }

  return (
    <>
      <Sec title="Sueño" hint="Margen de 1 hora. Una noche fuera de horario no rompe nada: el XP no baja.">
        <div className="grid2">
          <div><div className="muted small">Hora de acostarte</div><input id="bed" type="time" className="field" defaultValue={sleep.bed} onBlur={(e) => saveSetting({ sleep: { ...sleep, bed: e.target.value } })} /></div>
          <div><div className="muted small">Hora de despertar</div><input id="wake" type="time" className="field" defaultValue={sleep.wake} onBlur={(e) => saveSetting({ sleep: { ...sleep, wake: e.target.value } })} /></div>
        </div>
        <div className="row" style={{ marginTop: 10, gap: 8 }}>
          {days.map((d, i) => (
            <div key={d} style={{ textAlign: 'center', flex: 1 }}>
              <div style={{ height: 26, borderRadius: 13, background: slept.has(d) ? CATEGORIES.lifestyle.color : 'var(--line)' }} />
              <div className="muted" style={{ fontSize: 11, marginTop: 3 }}>{DAY_LETTERS[i]}</div>
            </div>
          ))}
        </div>
        <p className="muted small">{nights} noches de 7 con la meta de sueño cumplida esta semana. Se marca con el botón Sleep Goal en Log.</p>
      </Sec>

      <Sec title="Exploration Log" hint="Un lugar para guardar lo que hiciste y cómo te fue. No premia gastar plata: premia la curiosidad y la iniciativa.">
        <div className="grid2" style={{ marginBottom: 10 }}>
          <Stat value={newThisMonth} label="lugares nuevos este mes" />
          <Stat value={withOthers} label="actividades con otras personas este mes" />
        </div>
        <div className="card stack">
          <input id="xtext" className="field" placeholder="¿Qué hiciste o a dónde fuiste?" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="chips">{KINDS.map((k) => <button key={k} className={`chip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{k}</button>)}</div>
          <input id="xhow" className="field" placeholder="¿Cómo estuvo? (opcional)" value={how} onChange={(e) => setHow(e.target.value)} />
          <button className="btn" disabled={!text.trim() || entriesMissing === undefined} onClick={submit}>Guardar</button>
        </div>
        <div style={{ marginTop: 10 }}>
          {mem.length === 0 && <p className="muted small">Tus recuerdos aparecen aquí.</p>}
          {mem.map((l) => (
            <div key={l.id} className="hist" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 2 }}>
              <b>{l.activity_label}</b>
              <span className="muted small">{l.occurred_on}{l.note ? ` · ${l.note}` : ''}</span>
            </div>
          ))}
        </div>
        <p className="muted small" style={{ marginTop: 8 }}>Ideas para esta semana: ir a un evento o actividad grupal, retomar algo que dejaste al terminar el colegio, o una salida sin plan.</p>
      </Sec>
    </>
  );
}

// ---------- Physique ----------

function PhysiquePanel({ ctx }) {
  const { entries, addEntry, removeEntry, logs, today, settings, saveSetting, setToast } = ctx;
  const weights = ofType(entries, 'weight').sort((a, b) => (a.occurred_on < b.occurred_on ? 1 : -1));
  const lifts = ofType(entries, 'lift');
  const checks = ofType(entries, 'daycheck');
  const [kg, setKg] = useState('');
  const [ex, setEx] = useState('');
  const [lkg, setLkg] = useState('');
  const [reps, setReps] = useState('');
  const goal = settings.weightGoal || 72;
  const ws = weekStart(today);
  const gymWeek = activeLogs(logs).filter((l) => l.activity_key === 'gym' && l.occurred_on >= ws && l.occurred_on <= addDays(ws, 6)).length;

  const best = useMemo(() => {
    const map = {};
    lifts.forEach((l) => {
      const k = l.data.exercise.trim().toLowerCase();
      if (!map[k] || l.data.kg > map[k].kg) map[k] = { name: l.data.exercise.trim(), kg: l.data.kg, reps: l.data.reps };
    });
    return Object.values(map);
  }, [lifts]);

  async function addWeight() {
    const n = digits(kg);
    if (!n) return;
    await addEntry('weight', { kg: Number(String(kg).replace(',', '.')) });
    setKg('');
  }
  async function addLift() {
    const n = Number(String(lkg).replace(',', '.'));
    if (!ex.trim() || !n) return;
    const prev = best.find((b) => b.name.toLowerCase() === ex.trim().toLowerCase());
    await addEntry('lift', { exercise: ex.trim(), kg: n, reps: digits(reps) || 1 });
    if (prev && n > prev.kg) setToast({ msg: `¡Récord personal en ${ex.trim()}: ${n} kg!` });
    setLkg(''); setReps('');
  }
  async function toggleCheck(kind) {
    const hit = checks.find((c) => c.occurred_on === today && c.data.kind === kind);
    if (hit) await removeEntry(hit.id); else await addEntry('daycheck', { kind });
  }
  const last7 = (kind) => checks.filter((c) => c.data.kind === kind && c.occurred_on >= addDays(today, -6)).length;
  const on = (kind) => checks.some((c) => c.occurred_on === today && c.data.kind === kind);

  return (
    <>
      <Sec title="Peso" hint="Pésate una vez por semana, a la misma hora. El peso es un dato, no una nota.">
        <div className="grid2">
          <Stat value={weights[0] ? `${weights[0].data.kg} kg` : 's/d'} label="peso actual" />
          <div className="card" style={{ padding: 12 }}>
            <div className="muted small">objetivo aproximado (kg)</div>
            <input id="wgoal" className="field" inputMode="decimal" defaultValue={goal} style={{ padding: 8, marginTop: 4 }} onBlur={(e) => { const n = Number(e.target.value.replace(',', '.')); if (n) saveSetting({ weightGoal: n }); }} />
          </div>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <input id="kg" className="field" inputMode="decimal" placeholder="Peso de hoy en kg" value={kg} onChange={(e) => setKg(e.target.value)} />
          <button className="btn" disabled={!kg} onClick={addWeight}>Anotar</button>
        </div>
        {weights.slice(0, 5).map((w) => (
          <div key={w.id} className="hist"><span>{w.occurred_on}</span><span><b>{w.data.kg} kg</b> <Linkish onClick={() => removeEntry(w.id)}>borrar</Linkish></span></div>
        ))}
      </Sec>

      <Sec title="Esta semana" hint="Tres sesiones por semana alcanzan. Push el lunes, pull el miércoles, push el viernes.">
        <div className="card"><b>{gymWeek} de 3 sesiones</b><div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${Math.min(1, gymWeek / 3) * 100}%`, background: CATEGORIES.physique.color }} /></div></div>
      </Sec>

      <Sec title="Marcas de fuerza" hint="Registra el mejor peso por ejercicio. Si superas tu marca, te aviso.">
        {best.map((b) => <div key={b.name} className="hist"><span>{b.name}</span><b>{b.kg} kg × {b.reps}</b></div>)}
        <div className="card stack" style={{ marginTop: 10 }}>
          <input id="ex" className="field" placeholder="Ejercicio (press de banca, remo…)" value={ex} onChange={(e) => setEx(e.target.value)} />
          <div className="grid2">
            <input id="lkg" className="field" inputMode="decimal" placeholder="Kg" value={lkg} onChange={(e) => setLkg(e.target.value)} />
            <input id="reps" className="field" inputMode="numeric" placeholder="Repeticiones" value={reps} onChange={(e) => setReps(e.target.value)} />
          </div>
          <button className="btn" disabled={!ex.trim() || !lkg} onClick={addLift}>Guardar marca</button>
        </div>
      </Sec>

      <Sec title="Comida, agua y descanso" hint="Se marcan con un toque, sin contar calorías.">
        <div className="chips">
          {[['protein', 'Comí con proteína'], ['water', 'Buena hidratación'], ['rest', 'Día de descanso']].map(([k, t]) => (
            <button key={k} className={`chip${on(k) ? ' on' : ''}`} onClick={() => toggleCheck(k)}>{t}</button>
          ))}
        </div>
        <p className="muted small">Últimos 7 días: {last7('protein')} con proteína, {last7('water')} con buena hidratación, {last7('rest')} de descanso.</p>
      </Sec>
    </>
  );
}

// ---------- Languages ----------

function LanguagesPanel({ ctx }) {
  const { entries, addEntry, logs, today, settings, saveSetting } = ctx;
  const [words, setWords] = useState('');
  const langLogs = activeLogs(logs).filter((l) => l.category === 'languages');
  const days = new Set(langLogs.map((l) => l.occurred_on));
  let d = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(d)) { streak += 1; d = addDays(d, -1); }
  const totalWords = ofType(entries, 'words').reduce((s, e) => s + (e.data.n || 0), 0);
  const convos = ofType(entries, 'convo').length;
  const third = settings.thirdLang || 'Chino mandarín';
  const thirdDays = new Set(activeLogs(logs).filter((l) => l.activity_key === 'third_lang' && thisMonth(l.occurred_on, today)).map((l) => l.occurred_on)).size;

  return (
    <>
      <div className="grid2" style={{ marginTop: 12 }}>
        <Stat value={streak} label="días seguidos de idiomas" />
        <Stat value={totalWords} label="palabras nuevas" />
        <Stat value={convos} label="conversaciones reales" />
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <input id="words" className="field" inputMode="numeric" placeholder="Palabras nuevas de hoy" value={words} onChange={(e) => setWords(e.target.value)} />
        <button className="btn" disabled={!digits(words)} onClick={async () => { await addEntry('words', { n: digits(words) }); setWords(''); }}>Sumar</button>
      </div>
      <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => addEntry('convo', {})}>+1 conversación real</button>

      <Sec title="Tercer idioma" hint="Empieza con 10 minutos al día cuando el inglés ya tenga hábito. Si cambias de idioma, solo cambia el nombre.">
        <input id="third" className="field" defaultValue={third} onBlur={(e) => e.target.value.trim() && saveSetting({ thirdLang: e.target.value.trim() })} />
        <div className="card" style={{ marginTop: 10 }}>
          <div className="row between"><span>Práctica este mes</span><b>{thirdDays} / 20 días</b></div>
          <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${Math.min(1, thirdDays / 20) * 100}%`, background: CATEGORIES.languages.color }} /></div>
        </div>
      </Sec>
    </>
  );
}

// ---------- Esports ----------

function EsportsPanel({ ctx }) {
  const { entries, addEntry, logs, today, settings, saveSetting, logActivity } = ctx;
  const lol = { tier: 'Diamond', lp: '', wr: '', games: '', champs: '', goal: 'Challenger', ...(settings.lol || {}) };
  const [mistake, setMistake] = useState('');
  const ws = weekStart(today);
  const replays = activeLogs(logs).filter((l) => l.activity_key === 'replay' && l.occurred_on >= ws && l.occurred_on <= addDays(ws, 6)).length;
  const tilt = activeLogs(logs).filter((l) => l.activity_key === 'tilt').length;
  const groups = useMemo(() => {
    const map = {};
    ofType(entries, 'mistake').forEach((e) => {
      const k = e.data.text.trim().toLowerCase();
      map[k] = map[k] || { text: e.data.text.trim(), n: 0 };
      map[k].n += 1;
    });
    return Object.values(map).sort((a, b) => b.n - a.n);
  }, [entries]);
  const set = (k) => (e) => saveSetting({ lol: { ...lol, [k]: e.target.value } });

  return (
    <>
      <Sec title="Rango real en LoL" hint="Se anota a mano y no sube ni baja el XP. El rango de esta categoría mide tu trabajo de mejora.">
        <div className="card stack">
          <div className="grid2">
            <div><div className="muted small">Rango actual</div><input id="lol-tier" className="field" defaultValue={lol.tier} onBlur={set('tier')} /></div>
            <div><div className="muted small">LP</div><input id="lol-lp" className="field" inputMode="numeric" defaultValue={lol.lp} onBlur={set('lp')} /></div>
            <div><div className="muted small">Winrate %</div><input id="lol-wr" className="field" inputMode="numeric" defaultValue={lol.wr} onBlur={set('wr')} /></div>
            <div><div className="muted small">Partidas</div><input id="lol-games" className="field" inputMode="numeric" defaultValue={lol.games} onBlur={set('games')} /></div>
          </div>
          <div><div className="muted small">Campeones principales</div><input id="lol-champs" className="field" defaultValue={lol.champs} placeholder="Aphelios, Zeri…" onBlur={set('champs')} /></div>
          <div><div className="muted small">Meta de la temporada</div><input id="lol-goal" className="field" defaultValue={lol.goal} onBlur={set('goal')} /></div>
        </div>
      </Sec>

      <Sec title="Revisión de partidas" hint="Cada replay revisado da +30 XP, hasta 2 por semana. Mirar partidas ganadas también cuenta.">
        <div className="card row between"><b>{replays} de 2 esta semana</b><button className="btn" style={{ padding: '8px 14px' }} onClick={() => logActivity('replay', {})}>Registrar replay</button></div>
      </Sec>

      <Sec title="Errores que se repiten" hint="Anota un error por replay. Si se repite, súmale uno.">
        {groups.map((g) => (
          <div key={g.text} className="hist"><span>{g.text}</span><span><b>{g.n}×</b> <Linkish onClick={() => addEntry('mistake', { text: g.text })}>+1</Linkish></span></div>
        ))}
        <div className="row" style={{ marginTop: 8 }}>
          <input id="mistake" className="field" placeholder="Nuevo error" value={mistake} onChange={(e) => setMistake(e.target.value)} />
          <button className="btn" disabled={!mistake.trim()} onClick={async () => { await addEntry('mistake', { text: mistake.trim() }); setMistake(''); }}>Agregar</button>
        </div>
      </Sec>

      <Sec title="Control del tilt" hint="La regla es tuya y se puede cambiar. Si no la respetas, no pasa nada.">
        <input id="tilt-rule" className="field" defaultValue={settings.tiltRule || '2 derrotas seguidas: 15 minutos de pausa'} onBlur={(e) => saveSetting({ tiltRule: e.target.value })} />
        <div className="card row between" style={{ marginTop: 10 }}>
          <span>Tilt Control: <b>{tilt} / 5</b> sesiones</span>
          <button className="btn" style={{ padding: '8px 14px' }} onClick={() => logActivity('tilt', {})}>Respeté la regla</button>
        </div>
      </Sec>
    </>
  );
}

// ---------- Creator ----------

const STAGES = ['Idea', 'Guion', 'Grabado', 'Editado', 'Publicado'];

function CreatorPanel({ ctx }) {
  const { entries, addEntry, updateEntry, removeEntry, logs, settings, saveSetting, logActivity } = ctx;
  const ideas = ofType(entries, 'idea');
  const [title, setTitle] = useState('');
  const published = activeLogs(logs).filter((l) => l.activity_key === 'video').length;
  const fol = { yt: '', tt: '', ig: '', ...(settings.followers || {}) };
  const setF = (k) => (e) => saveSetting({ followers: { ...fol, [k]: e.target.value } });

  async function advance(e) {
    const next = e.data.stage + 1;
    await updateEntry(e.id, { ...e.data, stage: next });
    if (next === STAGES.length - 1) logActivity('video', { label: `Video: ${e.data.title}` });
  }

  return (
    <>
      <div className="grid2" style={{ marginTop: 12 }}>
        <Stat value={published} label="videos publicados" />
        <Stat value={ideas.filter((i) => i.data.stage < 4).length} label="en preparación" />
      </div>
      <Sec title="De la idea a publicado" hint="Un video por semana es suficiente al principio. Al pasar un video a Publicado se registra y da +40 XP (hasta 3 por semana).">
        <div className="chips" style={{ marginBottom: 8 }}>
          {STAGES.map((s, i) => <span key={s} className="chip">{s}: {ideas.filter((x) => x.data.stage === i).length}</span>)}
        </div>
        {ideas.filter((i) => i.data.stage < 4).map((i) => (
          <div key={i.id} className="hist">
            <span style={{ flex: 1 }}>{i.data.title}<div className="muted small">{STAGES[i.data.stage]}</div></span>
            <button className="btn" style={{ padding: '6px 12px' }} onClick={() => advance(i)}>Pasar a {STAGES[i.data.stage + 1]}</button>
            <Linkish onClick={() => removeEntry(i.id)}>borrar</Linkish>
          </div>
        ))}
        <div className="row" style={{ marginTop: 8 }}>
          <input id="idea" className="field" placeholder="Nueva idea de video" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button className="btn" disabled={!title.trim()} onClick={async () => { await addEntry('idea', { title: title.trim(), stage: 0 }); setTitle(''); }}>Agregar</button>
        </div>
      </Sec>
      <Sec title="Cuentas" hint="Los seguidores son una consecuencia, no el objetivo. Se anotan a mano una vez por semana.">
        <div className="grid2">
          <div><div className="muted small">YouTube Shorts</div><input id="f-yt" className="field" inputMode="numeric" defaultValue={fol.yt} onBlur={setF('yt')} /></div>
          <div><div className="muted small">TikTok</div><input id="f-tt" className="field" inputMode="numeric" defaultValue={fol.tt} onBlur={setF('tt')} /></div>
          <div><div className="muted small">Instagram</div><input id="f-ig" className="field" inputMode="numeric" defaultValue={fol.ig} onBlur={setF('ig')} /></div>
        </div>
      </Sec>
    </>
  );
}

// ---------- Style ----------

const DEFAULT_REFS = ['Streetwear', 'Rick Owens', 'Opium', 'Balenciaga', 'Oakley', 'Margiela', 'Chrome Hearts', 'Bape'];

function StylePanel({ ctx }) {
  const { entries, addEntry, removeEntry, settings, saveSetting, today } = ctx;
  const refs = settings.refs || DEFAULT_REFS;
  const wishes = ofType(entries, 'wish');
  const clothes = ofType(entries, 'clothes').filter((c) => thisMonth(c.occurred_on, today));
  const spent = clothes.reduce((s, c) => s + c.data.amount, 0);
  const limit = settings.clothesLimit || 0;
  const [ref, setRef] = useState('');
  const [wish, setWish] = useState('');
  const [amt, setAmt] = useState('');
  const [what, setWhat] = useState('');

  return (
    <>
      <Sec title="Tus referencias">
        <div className="chips">
          {refs.map((r) => <button key={r} className="chip" onClick={() => saveSetting({ refs: refs.filter((x) => x !== r) })}>{r} ×</button>)}
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <input id="ref" className="field" placeholder="Agregar referencia" value={ref} onChange={(e) => setRef(e.target.value)} />
          <button className="btn" disabled={!ref.trim()} onClick={() => { saveSetting({ refs: [...refs, ref.trim()] }); setRef(''); }}>Agregar</button>
        </div>
      </Sec>
      <Sec title="Tu estética" hint="Escríbela en 3 frases. Es el hito de esta categoría.">
        <textarea id="aesthetic" className="field" rows={4} defaultValue={settings.aesthetic || ''} onBlur={(e) => saveSetting({ aesthetic: e.target.value })} />
        {settings.aesthetic ? <p className="muted small">Definida ✓</p> : null}
      </Sec>
      <Sec title="Lista de deseos con espera" hint="Cada cosa que quieres entra a la lista y espera 7 días. Pasado ese tiempo, si la sigues queriendo y cabe en tu presupuesto, se planifica.">
        {wishes.map((w) => {
          const d = daysBetween(w.occurred_on, today);
          return (
            <div key={w.id} className="hist">
              <span>{w.data.name}<div className="muted small">{d >= 7 ? 'Listo para decidir' : `Día ${d} de 7`}</div></span>
              <Linkish onClick={() => removeEntry(w.id)}>{d >= 7 ? 'decidido' : 'descartar'}</Linkish>
            </div>
          );
        })}
        <div className="row" style={{ marginTop: 8 }}>
          <input id="wish" className="field" placeholder="Algo que quiero" value={wish} onChange={(e) => setWish(e.target.value)} />
          <button className="btn" disabled={!wish.trim()} onClick={async () => { await addEntry('wish', { name: wish.trim() }); setWish(''); }}>Agregar</button>
        </div>
      </Sec>
      <Sec title="Presupuesto de ropa" hint="Tú pones el límite mensual. El inventario de una tienda va separado, en Wealth.">
        <div className="card">
          <div className="row between"><span>Este mes</span><b>{formatClp(spent)}{limit ? ` de ${formatClp(limit)}` : ''}</b></div>
          {limit > 0 && <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${Math.min(1, spent / limit) * 100}%`, background: spent > limit ? 'var(--bad)' : CATEGORIES.style.color }} /></div>}
        </div>
        <div className="muted small" style={{ marginTop: 8 }}>Límite mensual (CLP)</div>
        <input id="climit" className="field" inputMode="numeric" defaultValue={limit || ''} onBlur={(e) => saveSetting({ clothesLimit: digits(e.target.value) || 0 })} />
        <div className="grid2" style={{ marginTop: 8 }}>
          <input id="cwhat" className="field" placeholder="Qué compraste" value={what} onChange={(e) => setWhat(e.target.value)} />
          <input id="camt" className="field" inputMode="numeric" placeholder="Monto" value={amt} onChange={(e) => setAmt(e.target.value)} />
        </div>
        <button className="btn" style={{ marginTop: 8 }} disabled={!digits(amt)} onClick={async () => { await addEntry('clothes', { amount: digits(amt), note: what.trim() }); setAmt(''); setWhat(''); }}>Anotar compra</button>
        {clothes.map((c) => <div key={c.id} className="hist"><span>{c.data.note || 'Compra'}</span><span><b>{formatClp(c.data.amount)}</b> <Linkish onClick={() => removeEntry(c.id)}>borrar</Linkish></span></div>)}
      </Sec>
    </>
  );
}

// ---------- Wealth ----------

function WealthPanel({ ctx }) {
  const { entries, addEntry, removeEntry, money, accounts } = ctx;
  const store = ofType(entries, 'store');
  const inv = store.reduce((s, e) => s + (e.data.invoiced || 0), 0);
  const cost = store.reduce((s, e) => s + (e.data.cost || 0), 0);
  const [a, setA] = useState('');
  const [c, setC] = useState('');
  const [n, setN] = useState('');
  const goal = accounts.find((x) => x.kind === 'goal' && x.target);
  const savings = money.filter((m) => m.kind === 'saving');
  const months = new Set(savings.map((m) => m.occurred_on.slice(0, 7))).size || 1;
  const avg = savings.reduce((s, m) => s + m.amount, 0) / months;
  const left = goal ? Math.max(0, goal.target - goal.amount) : 0;

  return (
    <>
      {goal && (
        <Sec title="Meta de ahorro">
          <div className="card">
            <div className="row between"><b>{goal.name}</b><span className="muted small">{formatClp(goal.amount)} de {formatClp(goal.target)}</span></div>
            <div className="bar" style={{ margin: '8px 0' }}><i style={{ width: `${Math.min(1, goal.amount / goal.target) * 100}%`, background: CATEGORIES.wealth.color }} /></div>
            <div className="muted small">{left === 0 ? 'Meta cumplida.' : `Te faltan ${formatClp(left)}.`}{left > 0 && avg > 0 ? ` A tu ritmo de ahorro (${formatClp(avg)} al mes) llegas en unos ${Math.ceil(left / avg)} meses.` : ''}</div>
          </div>
        </Sec>
      )}
      <Sec title="Proyecto: tienda" hint="Lo que cobras y lo que ganas se registran por separado. Las compras personales de ropa no entran aquí.">
        <div className="grid2">
          <Stat value={formatClp(inv)} label="facturación (lo que cobraste)" />
          <Stat value={formatClp(cost)} label="costo de inventario" />
          <Stat value={formatClp(inv - cost)} label="ganancia real" />
        </div>
        <div className="card stack" style={{ marginTop: 10 }}>
          <input id="snote" className="field" placeholder="Nota (venta, compra de stock…)" value={n} onChange={(e) => setN(e.target.value)} />
          <div className="grid2">
            <input id="sinv" className="field" inputMode="numeric" placeholder="Cobrado" value={a} onChange={(e) => setA(e.target.value)} />
            <input id="scost" className="field" inputMode="numeric" placeholder="Costo" value={c} onChange={(e) => setC(e.target.value)} />
          </div>
          <button className="btn" disabled={!digits(a) && !digits(c)} onClick={async () => { await addEntry('store', { invoiced: digits(a) || 0, cost: digits(c) || 0, note: n.trim() }); setA(''); setC(''); setN(''); }}>Anotar</button>
        </div>
        {store.slice(0, 6).map((e) => <div key={e.id} className="hist"><span>{e.data.note || 'Movimiento'}<div className="muted small">{e.occurred_on}</div></span><span>{e.data.invoiced ? `+${formatClp(e.data.invoiced)} ` : ''}{e.data.cost ? `-${formatClp(e.data.cost)} ` : ''}<Linkish onClick={() => removeEntry(e.id)}>borrar</Linkish></span></div>)}
      </Sec>
    </>
  );
}
