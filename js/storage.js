/*
 * storage.js — capa de persistencia.
 *
 * El artefacto original usaba window.claude.use('db'), una base de datos
 * compartida propia del entorno de artefactos de Claude.ai (sincroniza en
 * tiempo real entre navegadores, pero solo funciona dentro de ese entorno).
 *
 * Fuera de ese entorno este módulo guarda los registros en localStorage
 * (persisten en este navegador) y sincroniza entre pestañas abiertas del
 * mismo navegador mediante el evento "storage". Toda la lógica de la app
 * habla solo con esta API (init/add/update/remove/canWrite), así que para
 * conectar un backend real y compartido (por ejemplo Supabase) basta con
 * reemplazar la implementación de este archivo sin tocar app.js.
 */
const Storage = (() => {
  const KEY = 'peq_equipos_v1';
  const listeners = [];

  function readAll() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function writeAll(records) {
    localStorage.setItem(KEY, JSON.stringify(records));
    notify(records);
  }

  function notify(records) {
    listeners.forEach(fn => fn(records));
  }

  window.addEventListener('storage', e => {
    if (e.key === KEY) notify(readAll());
  });

  return {
    // true si este cliente puede escribir (la versión original distinguía
    // usuarios de solo lectura; aquí siempre se puede escribir)
    canWrite() {
      return true;
    },
    // se llama una vez al iniciar; entrega el estado actual y cada cambio
    onChange(fn) {
      listeners.push(fn);
      fn(readAll());
    },
    async add(id, data) {
      const all = readAll();
      all.push({ id, ...data });
      writeAll(all);
    },
    async update(id, data) {
      const all = readAll();
      const idx = all.findIndex(r => r.id === id);
      if (idx > -1) all[idx] = { ...all[idx], ...data };
      writeAll(all);
    },
    async remove(id) {
      writeAll(readAll().filter(r => r.id !== id));
    }
  };
})();
