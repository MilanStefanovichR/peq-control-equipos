/* app.js — estado, render y eventos de la app PEQ · Control de Equipos HHT */
let records = [], editing = null, canWrite = true;

const today = new Date();
const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
document.getElementById('date').value = localDate;
document.getElementById('todayLabel').textContent = today.toLocaleDateString('es-CL', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function cls(s) {
  return s === 'OPERATIVA' ? 's-operativa' : s === 'FUERA DE SERVICIO' ? 's-fuera' : s === 'EN MANTENIMIENTO' ? 's-mant' : 's-no';
}
function setStatus(kind, text) {
  const d = document.getElementById('statusDot');
  d.className = 'dot' + (kind === 'ok' ? '' : kind === 'bad' ? ' bad' : ' wait');
  document.getElementById('statusText').textContent = text;
}
function setNotice(kind, text) {
  const n = document.getElementById('notice');
  n.className = 'notice' + (kind ? ' ' + kind : '');
  n.textContent = text;
}
function setFormEnabled(on) {
  document.getElementById('saveBtn').disabled = !on;
  Array.from(document.querySelectorAll('#equipForm input,#equipForm select,#equipForm textarea')).forEach(el => el.disabled = !on);
}

function render() {
  const count = s => records.filter(r => r.status === s).length;
  document.getElementById('total').textContent = records.length;
  document.getElementById('oper').textContent = count('OPERATIVA');
  document.getElementById('out').textContent = count('FUERA DE SERVICIO');
  document.getElementById('maint').textContent = count('EN MANTENIMIENTO');

  const q = document.getElementById('search').value.toLowerCase();
  const co = document.getElementById('fCompany').value;
  const te = document.getElementById('fTerminal').value;
  const st = document.getElementById('fStatus').value;
  const filtered = records.filter(r => (!co || r.company === co) && (!te || r.terminal === te) && (!st || r.status === st) && [r.hht, r.person, r.company].join(' ').toLowerCase().includes(q));

  document.getElementById('countLabel').textContent = filtered.length + ' de ' + records.length + ' registros';
  document.getElementById('rows').innerHTML = filtered.map(r => `<tr><td><span class="hht">${esc(r.hht)}</span><br><span class="muted">${esc(r.person || 'Sin asignar')}</span></td><td>${esc(r.company)}</td><td>${esc(r.terminal)}</td><td>${esc(r.shift)}</td><td><span class="status ${cls(r.status)}">${esc(r.status)}</span></td><td class="row-actions"><div class="actions"><button class="btn secondary rowbtn" onclick="editRecord('${r.id}')" ${canWrite ? '' : 'disabled'}>Editar</button><button class="btn outline rowbtn" onclick="showHistory('${r.id}')">Historial</button><button class="btn danger rowbtn" onclick="deleteRecord('${r.id}')" ${canWrite ? '' : 'disabled'}>×</button></div></td></tr>`).join('');
  document.getElementById('empty').hidden = filtered.length > 0;

  const companies = ['QANTAS', 'COPA', 'SAT', 'SKY', 'LATAM', 'OTRA'];
  document.getElementById('companyBars').innerHTML = companies.map(c => {
    const n = records.filter(r => r.company === c).length;
    const p = records.length ? 100 * n / records.length : 0;
    return `<div class="companybar"><b>${c}</b><div class="track"><div class="fill" style="width:${p}%"></div></div><span>${n}</span></div>`;
  }).join('');

  const moves = records.flatMap(r => (r.history || []).map(h => ({ ...h, hht: r.hht, company: r.company }))).sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, 6);
  document.getElementById('recent').innerHTML = moves.length ? moves.map(m => `<div class="historyitem"><b>${esc(m.hht)}</b> · ${esc(m.action)}<br><span class="muted">${esc(m.company)} · ${esc(m.person || 'Sin responsable')} · ${m.at ? new Date(m.at).toLocaleString('es-CL') : ''}</span></div>`).join('') : '<div class="empty">Sin movimientos todavía.</div>';
}

document.getElementById('equipForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!canWrite) { alert('No tienes permiso para guardar cambios (acceso de solo lectura).'); return; }
  const data = {
    date: document.getElementById('date').value,
    shift: document.getElementById('shift').value,
    company: document.getElementById('company').value,
    terminal: document.getElementById('terminal').value,
    hht: document.getElementById('hht').value.trim().toUpperCase(),
    person: document.getElementById('person').value.trim(),
    status: document.getElementById('status').value,
    notes: document.getElementById('notes').value.trim()
  };
  if (!data.hht) return;
  const duplicate = records.find(r => r.hht.toLowerCase() === data.hht.toLowerCase() && r.company === data.company && r.terminal === data.terminal && r.id !== editing);
  if (duplicate && !confirm('Ya existe un registro con ese HHT, compañía y terminal. ¿Deseas registrar igualmente el movimiento?')) return;

  document.getElementById('saveBtn').disabled = true;
  try {
    if (editing) {
      const r = records.find(x => x.id === editing);
      const changed = r.person !== data.person || r.status !== data.status || r.terminal !== data.terminal || r.company !== data.company;
      const historyEntry = { at: new Date().toISOString(), action: changed ? 'Modificación / reasignación' : 'Actualización de registro', person: data.person, status: data.status, date: data.date, shift: data.shift, notes: data.notes };
      await Storage.update(editing, data, historyEntry);
    } else {
      const history = { at: new Date().toISOString(), action: 'Alta de equipo', person: data.person, status: data.status, date: data.date, shift: data.shift, notes: data.notes };
      await Storage.add(data, history);
    }
    e.target.reset();
    document.getElementById('date').value = localDate;
    editing = null;
    document.getElementById('formTitle').textContent = 'Registrar equipo HHT';
    document.getElementById('saveBtn').textContent = '+ Guardar equipo';
    document.getElementById('cancelBtn').hidden = true;
  } catch (err) {
    const message = err && err.message ? err.message : 'error desconocido';
    alert('No se pudo completar la operación: ' + message + '\\n\\nSi el mensaje indica que el equipo fue creado, actualiza el inventario y no vuelvas a registrarlo.');
  }
  document.getElementById('saveBtn').disabled = false;
});

window.editRecord = id => {
  const r = records.find(x => x.id === id);
  if (!r) return;
  editing = id;
  for (const k of ['date', 'shift', 'company', 'terminal', 'hht', 'person', 'status', 'notes']) document.getElementById(k).value = r[k] || '';
  document.getElementById('formTitle').textContent = 'Editar equipo HHT';
  document.getElementById('saveBtn').textContent = 'Guardar cambios';
  document.getElementById('cancelBtn').hidden = false;
  document.getElementById('equipForm').scrollIntoView({ behavior: 'smooth' });
};

document.getElementById('cancelBtn').onclick = () => {
  editing = null;
  document.getElementById('equipForm').reset();
  document.getElementById('date').value = localDate;
  document.getElementById('formTitle').textContent = 'Registrar equipo HHT';
  document.getElementById('saveBtn').textContent = '+ Guardar equipo';
  document.getElementById('cancelBtn').hidden = true;
};

window.deleteRecord = async id => {
  const r = records.find(x => x.id === id);
  if (!r) return;
  if (confirm('¿Eliminar ' + r.hht + '? Esta acción no se puede deshacer.')) {
    try { await Storage.remove(id); } catch (err) { alert('No se pudo eliminar: ' + (err && err.message || 'error desconocido')); }
  }
};

window.showHistory = id => {
  const r = records.find(x => x.id === id);
  document.getElementById('modalTitle').textContent = 'Historial · ' + r.hht;
  document.getElementById('modalBody').innerHTML = `<p class="muted">${esc(r.company)} · ${esc(r.terminal)}</p>` +
    (r.history || []).slice().reverse().map(h => `<div class="historyitem"><b>${esc(h.action)}</b><br>${esc(h.date || '')} · ${esc(h.shift || '')} · ${esc(h.status || '')}<br>Responsable: ${esc(h.person || 'Sin asignar')}<br><span class="muted">${h.at ? new Date(h.at).toLocaleString('es-CL') : ''}</span>${h.notes ? '<br>' + esc(h.notes) : ''}</div>`).join('');
  document.getElementById('modal').classList.add('show');
};
document.getElementById('closeModal').onclick = () => document.getElementById('modal').classList.remove('show');
document.getElementById('modal').onclick = e => { if (e.target.id === 'modal') e.currentTarget.classList.remove('show'); };

['search', 'fCompany', 'fTerminal', 'fStatus'].forEach(id => document.getElementById(id).addEventListener('input', render));

document.getElementById('exportBtn').onclick = () => {
  const q = document.getElementById('search').value.toLowerCase();
  const co = document.getElementById('fCompany').value;
  const te = document.getElementById('fTerminal').value;
  const st = document.getElementById('fStatus').value;
  const rs = records.filter(r => (!co || r.company === co) && (!te || r.terminal === te) && (!st || r.status === st) && [r.hht, r.person, r.company].join(' ').toLowerCase().includes(q));
  const cols = ['Fecha', 'Turno', 'Compañía', 'Terminal', 'HHT', 'Responsable', 'Estado', 'Observaciones'];
  const csv = [cols, ...rs.map(r => [r.date, r.shift, r.company, r.terminal, r.hht, r.person, r.status, r.notes])].map(row => row.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(';')).join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'PEQ_inventario_' + localDate + '.csv';
  a.click();
  URL.revokeObjectURL(a.href);
};
document.getElementById('printBtn').onclick = () => window.print();

render();

canWrite = Storage.canWrite();
setFormEnabled(canWrite);
setStatus('ok', 'Guardado local · este navegador');
setNotice(canWrite ? '' : 'err', canWrite
  ? 'Los equipos se guardan en este navegador (localStorage) y se sincronizan entre pestañas abiertas aquí. Para compartir el inventario en tiempo real entre distintos computadores hace falta conectar un backend compartido (por ejemplo Supabase).'
  : 'Tu acceso es de solo lectura: puedes ver el inventario pero no registrar cambios.');

Storage.onChange(all => {
  records = all;
  render();
});
