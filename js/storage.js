/*
 * storage.js — capa de persistencia respaldada por Supabase
 * (Postgres en la nube + Realtime), compartida por todos los dispositivos.
 */
const SUPABASE_URL = 'https://dijsnoityjixifaracff.supabase.co';
const SUPABASE_KEY = 'sb_publishable_2zCwgHV2JI7HW7GcDkpQQg_2ttYRBuG';

const Storage = (() => {
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const dataListeners = [];
  const statusListeners = [];
  let records = [];

  function emitStatus(kind, text) { statusListeners.forEach(fn => fn(kind, text)); }
  function emitData() { dataListeners.forEach(fn => fn(records)); }

  async function fetchAll() {
    const { data: equipos, error: e1 } = await sb.from('equipos').select('*').order('created_at', { ascending: true });
    if (e1) throw e1;
    const { data: history, error: e2 } = await sb.from('equipos_history').select('*').order('at', { ascending: true });
    if (e2) throw e2;
    const byEquipo = {};
    (history || []).forEach(h => {
      (byEquipo[h.equipo_id] ||= []).push({ at: h.at, action: h.action, person: h.person, status: h.status, date: h.date, shift: h.shift, notes: h.notes });
    });
    return (equipos || []).map(e => ({
      id: String(e.id),
      date: e.date, shift: e.shift, company: e.company, terminal: e.terminal,
      hht: e.hht, person: e.person, status: e.status, notes: e.notes,
      history: byEquipo[e.id] || []
    }));
  }

  async function refresh() {
    try {
      records = await fetchAll();
      emitData();
    } catch (err) {
      emitStatus('bad', 'Error al leer los datos');
      throw err;
    }
  }

  sb.channel('equipos-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'equipos' }, () => refresh())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'equipos_history' }, () => refresh())
    .subscribe(status => {
      if (status === 'SUBSCRIBED') emitStatus('ok', 'Conectado · tiempo real');
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') emitStatus('bad', 'Error de conexión');
      else if (status === 'CLOSED') emitStatus('wait', 'Reconectando…');
    });

  return {
    canWrite() { return true; },
    onChange(fn) { dataListeners.push(fn); fn(records); refresh().catch(() => {}); },
    onStatus(fn) { statusListeners.push(fn); },
    async add(data, historyEntry) {
  const { data: insertedRows, error } = await sb
    .from('equipos')
    .insert(data)
    .select('id');

  if (error) {
    console.error('Error Supabase al guardar:', error);
    throw error;
  }

  // Comprobar que Supabase devolvió el registro creado
  if (!insertedRows || insertedRows.length !== 1) {
    throw new Error(
      'El equipo no fue devuelto por Supabase. Revisa los permisos SELECT y las políticas RLS de la tabla equipos. Verifica el inventario antes de volver a guardar.'
    );
  }

  const inserted = insertedRows[0];

  // Guardar movimiento en el historial
  if (historyEntry) {
    const { error: hErr } = await sb
      .from('equipos_history')
      .insert({
        ...historyEntry,
        equipo_id: inserted.id
      });

    if (hErr) {
      console.error('Error guardando historial:', hErr);
      throw new Error(
        'El equipo fue registrado, pero falló el historial: ' + hErr.message
      );
    }
  }

  // Actualizar inventario
  await refresh();

  return String(inserted.id);
},
    async update(id, data, historyEntry) {
      const { error } = await sb.from('equipos').update(data).eq('id', id);
      if (error) throw error;
      if (historyEntry) {
        const { error: hErr } = await sb.from('equipos_history').insert({ ...historyEntry, equipo_id: id });
        if (hErr) throw hErr;
      }
      await refresh();
    },
    async remove(id) {
      const { error } = await sb.from('equipos').delete().eq('id', id);
      if (error) throw error;
      await refresh();
    }
  };
})();