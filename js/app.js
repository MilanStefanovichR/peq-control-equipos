/* app.js — registro, inventario y eventos de HHT y celulares. */
let records = [];
let editing = null;
let canWrite = true;
let currentType = 'HHT';
let connectionNotice = 'Los equipos se almacenan en la nube y se sincronizan entre dispositivos.';

const today = new Date();
const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
document.getElementById('date').value = localDate;
document.getElementById('todayLabel').textContent = today.toLocaleDateString('es-CL', {
  weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
});

// Turno según la hora del dispositivo:
// APERTURA 06:00-13:59, TARDE 14:00-21:59, NOCHE 22:00-05:59.
function currentShift(now = new Date()) {
  const hour = now.getHours();
  if (hour >= 6 && hour < 14) return 'APERTURA';
  if (hour >= 14 && hour <= 18) return 'TARDE';
  return 'NOCHE';
}
document.getElementById('shift').value = currentShift();

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function normalizeIdentifier(value) {
  return String(value || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

function deviceTypeLabel(type) {
  return type === 'CELULAR' ? 'Celular' : 'HHT';
}

function statusClass(status) {
  if (status === 'OPERATIVA') return 's-operativa';
  if (status === 'FUERA DE SERVICIO') return 's-fuera';
  if (status === 'EN MANTENIMIENTO') return 's-mant';
  return 's-no';
}

function setStatus(kind, text) {
  const dot = document.getElementById('statusDot');
  dot.className = 'dot' + (kind === 'ok' ? '' : kind === 'bad' ? ' bad' : ' wait');
  document.getElementById('statusText').textContent = text;
}

function setNotice(kind, text) {
  const notice = document.getElementById('notice');
  notice.className = 'notice' + (kind ? ' ' + kind : '');
  notice.textContent = text;
}

function flashSuccess(text) {
  setNotice('ok', '✓ ' + text);
  window.clearTimeout(flashSuccess.timer);
  flashSuccess.timer = window.setTimeout(() => setNotice('', connectionNotice), 3000);
}

function setFormEnabled(enabled) {
  document.getElementById('saveBtn').disabled = !enabled;
  document.querySelectorAll('#equipForm input, #equipForm select, #equipForm textarea')
    .forEach(element => { element.disabled = !enabled; });
  updateTerminalMode();
}

// QANTAS, COPA y SAT utilizan celulares exclusivamente en Terminal 2.
function updateTerminalMode() {
  const terminal = document.getElementById('terminal');
  const company = document.getElementById('company').value;
  const fixedTerminal = currentType === 'CELULAR' && ['QANTAS', 'COPA', 'SAT'].includes(company);

  if (fixedTerminal) terminal.value = 'TERMINAL 2';
  terminal.disabled = !canWrite || fixedTerminal;
}


function populateCelularOptions() {
  const company = document.getElementById('company').value;
  const terminal = document.getElementById('terminal').value;
  const select = document.getElementById('celularSelect');
  const previous = select.value;
  const options = (CELULARES_DATA[company] && CELULARES_DATA[company][terminal]) || [];

  select.innerHTML = '';

  if (!options.length){
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Sin celulares registrados para esta compañía/terminal';
    select.appendChild(opt);
    return;
  }
  

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Selecciona un celular...';
  select.appendChild(placeholder);

  options.forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    select.appendChild(opt);
  });

  // Mantiene la selección previa si sigue siendo válida (útil al editar)
  if (options.includes(previous)) select.value = previous;
}

document.getElementById('terminal').addEventListener('change', populateCelularOptions);

function populateHhtOptions() {
  const select = document.getElementById('hht');
  select.innerHTML = '';

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Selecciona un HHT...';
  select.appendChild(placeholder);

  HHT_LIST.forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    select.appendChild(opt);
  });

  //const other = document.createElement('option');
  //other.value = '__OTRO__';
  //other.textContent = 'Otro (ingresar manualmente)';
  //select.appendChild(other);
}

function updateHhtInputMode() {
  const isHht = currentType === 'HHT';
  const isLatam = document.getElementById('company').value === 'LATAM';
  const select = document.getElementById('hht');
  const manualInput = document.getElementById('hhtOther');

  // El catálogo HHT corresponde exclusivamente a LATAM.
  select.hidden = !isLatam;
  manualInput.hidden = isLatam;

  // Solo puede ser obligatorio un campo visible: si un campo oculto queda
  // como "required", el navegador bloquea el envío sin mostrar ningún aviso.
  select.required = isHht && isLatam;
  manualInput.required = isHht && !isLatam;
  document.getElementById('celularSelect').required = !isHht;

  if (isLatam) {
    manualInput.value = '';
  } else {
    select.value = '';
  }
}

function toggleHhtOtherInput() {
  // Compatibilidad con el cambio de selección del dropdown LATAM.
  updateHhtInputMode();
}

document.getElementById('hht').addEventListener('change', toggleHhtOtherInput);
document.getElementById('company').addEventListener('change', () => {
  updateHhtInputMode();
  updateTerminalMode();
  populateCelularOptions();
});
populateHhtOptions();
updateHhtInputMode();

function updateTypeControls() {
  const isCell = currentType === 'CELULAR';
  const hhtButton = document.getElementById('btnTypeHht');
  const cellButton = document.getElementById('btnTypeCel');
  hhtButton.classList.toggle('active', !isCell);
  cellButton.classList.toggle('active', isCell);
  hhtButton.setAttribute('aria-pressed', String(!isCell));
  cellButton.setAttribute('aria-pressed', String(isCell));
  hhtButton.disabled = Boolean(editing);
  cellButton.disabled = Boolean(editing);
  document.getElementById('formTitle').textContent = editing
    ? 'Editar dispositivo ' + (isCell ? 'celular' : 'HHT')
    : 'Registrar ' + (isCell ? 'celular' : 'equipo HHT');
  document.getElementById('saveBtn').textContent = editing ? 'Guardar cambios' : 'Guardar ' + (isCell ? 'celular' : 'equipo');

  document.getElementById('hhtField').hidden = isCell;
  document.getElementById('celularField').hidden = !isCell;
  updateHhtInputMode();
  updateTerminalMode();
  if (isCell) populateCelularOptions();
}

function resetForm() {
  document.getElementById('equipForm').reset();
  document.getElementById('date').value = localDate;
  document.getElementById('shift').value = currentShift();
  updateHhtInputMode();
  updateTerminalMode();
  document.getElementById('hhtOther').hidden = true;
  document.getElementById('hhtOther').value = '';
  editing = null;
  updateTypeControls();
  document.getElementById('cancelBtn').hidden = true;
}

function selectType(type) {
  if (editing || type === currentType) return;
  currentType = type;
  resetForm();
}

document.getElementById('btnTypeHht').addEventListener('click', () => selectType('HHT'));
document.getElementById('btnTypeCel').addEventListener('click', () => selectType('CELULAR'));

let inventoryTypeFilter = '';

function updateQuickFilterButtons() {
  const hhtButton = document.getElementById('btnFilterHht');
  const celButton = document.getElementById('btnFilterCel');
  hhtButton.classList.toggle('active', inventoryTypeFilter === 'HHT');
  celButton.classList.toggle('active', inventoryTypeFilter === 'CELULAR');
  hhtButton.setAttribute('aria-pressed', String(inventoryTypeFilter === 'HHT'));
  celButton.setAttribute('aria-pressed', String(inventoryTypeFilter === 'CELULAR'));
}

function setInventoryTypeFilter(type) {
  inventoryTypeFilter = inventoryTypeFilter === type ? '' : type;
  updateQuickFilterButtons();
  render();
}

let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2000);
}

document.getElementById('btnFilterHht').addEventListener('click', () => setInventoryTypeFilter('HHT'));
document.getElementById('btnFilterCel').addEventListener('click', () => setInventoryTypeFilter('CELULAR'));
document.getElementById('btnFilterClear').addEventListener('click', () => {
  setInventoryTypeFilter('');
  showToast('Filtro limpiado');
});

function filteredRecords() {
  const query = document.getElementById('search').value.trim().toLowerCase();
  const company = document.getElementById('fCompany').value;
  const terminal = document.getElementById('fTerminal').value;
  const status = document.getElementById('fStatus').value;
  const shift = document.getElementById('fShift').value;
  const type = inventoryTypeFilter;
  const date = document.getElementById('fDate').value;
  return records.filter(record =>
    (!company || record.company === company) &&
    (!terminal || record.terminal === terminal) &&
    (!status || record.status === status) &&
    (!shift || record.shift === shift) &&
    (!type || record.type === type) &&
    (!date || record.date === date) &&
    [record.hht, record.person, record.company, deviceTypeLabel(record.type)]
      .join(' ').toLowerCase().includes(query)
  );
}

function render() {
  const count = status => records.filter(record => record.status === status).length;
  document.getElementById('total').textContent = records.length;
  document.getElementById('oper').textContent = count('OPERATIVA');
  document.getElementById('out').textContent = count('FUERA DE SERVICIO');
  document.getElementById('maint').textContent = count('EN MANTENIMIENTO');

  const visible = filteredRecords();
  document.getElementById('countLabel').textContent = `${visible.length} de ${records.length} dispositivos`;
  document.getElementById('rows').innerHTML = visible.map(record => `
    <tr>
      <td data-label="Dispositivo / Responsable"><span class="hht">${esc(record.hht)}</span><br><span class="muted">${esc(record.person || 'Sin asignar')}</span></td>
      <td data-label="Tipo">${deviceTypeLabel(record.type)}</td>
      <td data-label="Compañía">${esc(record.company)}</td>
      <td data-label="Terminal">${esc(record.terminal)}</td>
      <td data-label="Turno">${esc(record.shift)}</td>
      <td data-label="Estado"><span class="status ${statusClass(record.status)}">${esc(record.status)}</span></td>
      <td class="row-actions" data-label="Acciones"><div class="actions">
        <button class="btn secondary rowbtn" onclick="editRecord('${esc(record.id)}')" ${canWrite ? '' : 'disabled'}>Editar</button>
        <button class="btn outline rowbtn" onclick="showHistory('${esc(record.id)}')">Historial</button>
        <button class="btn danger rowbtn" onclick="deleteRecord('${esc(record.id)}')" ${canWrite ? '' : 'disabled'}>×</button>
      </div></td>
    </tr>`).join('');
  document.getElementById('empty').hidden = visible.length > 0;

  const companies = ['QANTAS', 'COPA', 'SAT', 'SKY', 'LATAM', 'OTRA'];
  document.getElementById('companyBars').innerHTML = companies.map(company => {
    const total = records.filter(record => record.company === company).length;
    const percent = records.length ? 100 * total / records.length : 0;
    return `<div class="companybar"><b>${company}</b><div class="track"><div class="fill" style="width:${percent}%"></div></div><span>${total}</span></div>`;
  }).join('');

  const moves = records.flatMap(record => (record.history || []).map(move => ({
    ...move, hht: record.hht, company: record.company, type: record.type
  }))).sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, 6);
  document.getElementById('recent').innerHTML = moves.length
    ? moves.map(move => `<div class="historyitem"><b>${esc(deviceTypeLabel(move.type))} · ${esc(move.hht)}</b> · ${esc(move.action)}<br><span class="muted">${esc(move.company)} · ${esc(move.person || 'Sin responsable')} · ${move.at ? new Date(move.at).toLocaleString('es-CL') : ''}</span></div>`).join('')
    : '<div class="empty">Sin movimientos todavía.</div>';
}

document.getElementById('equipForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (!canWrite) {
    alert('No tienes permiso para guardar cambios (acceso de solo lectura).');
    return;
  }

  const hhtSelectValue = document.getElementById('hht').value;
  const isLatam = document.getElementById('company').value === 'LATAM';
  const deviceValue = currentType === 'CELULAR'
    ? document.getElementById('celularSelect').value.trim()
    : (isLatam ? hhtSelectValue : document.getElementById('hhtOther').value.trim());

  const data = {
    type: currentType,
    date: document.getElementById('date').value,
    shift: document.getElementById('shift').value,
    company: document.getElementById('company').value,
    terminal: document.getElementById('terminal').value,
    hht: deviceValue,
    person: document.getElementById('person').value.trim(),
    status: document.getElementById('status').value,
    notes: document.getElementById('notes').value.trim()
  };
  if (!data.hht) {
    alert(currentType === 'CELULAR'
      ? 'Selecciona un celular de la lista (no hay opción elegida, o no hay celulares registrados para esa compañía/terminal).'
      : (isLatam ? 'Selecciona un HHT de la lista.' : 'Ingresa el número de HHT.'));
    return;
  }

  const normalizedId = normalizeIdentifier(data.hht);
  const existing = !editing && records.find(record =>
    record.type === currentType && normalizeIdentifier(record.hht) === normalizedId
  );
  const targetId = editing || (existing && existing.id);
  const target = targetId && records.find(record => String(record.id) === String(targetId));
  const isUpdate = Boolean(target);
  const changed = !target || target.person !== data.person || target.status !== data.status ||
    target.terminal !== data.terminal || target.company !== data.company || target.hht !== data.hht ||
    target.shift !== data.shift || target.date !== data.date || target.notes !== data.notes;
  const historyEntry = {
    at: new Date().toISOString(),
    action: isUpdate ? 'Dispositivo actualizado' : 'Dispositivo registrado',
    person: data.person,
    status: data.status,
    date: data.date,
    shift: data.shift,
    notes: data.notes
  };

  document.getElementById('saveBtn').disabled = true;
  try {
    if (targetId) {
      await Storage.update(targetId, data, changed ? historyEntry : null);
      flashSuccess('Dispositivo actualizado');
    } else {
      await Storage.add(data, historyEntry);
      flashSuccess('Dispositivo registrado');
    }
    resetForm();
  } catch (error) {
    const message = error && error.message ? error.message : 'error desconocido';
    alert('No se pudo completar la operación: ' + message + '\n\nSi el mensaje indica que el equipo fue creado, actualiza el inventario antes de volver a intentarlo.');
  }
  document.getElementById('saveBtn').disabled = !canWrite;
});

window.editRecord = id => {
  const record = records.find(item => String(item.id) === String(id));
  if (!record) return;
  editing = record.id;
  currentType = record.type || 'HHT';
  for (const key of ['date', 'shift', 'company', 'terminal', 'person', 'status', 'notes']) {
    document.getElementById(key).value = record[key] || '';
  }
  updateTypeControls();
  updateTerminalMode();
  if (currentType === 'CELULAR') {
    document.getElementById('celularSelect').value = record.hht || '';
  } else {
    updateHhtInputMode();
    if (document.getElementById('company').value === 'LATAM') {
      document.getElementById('hht').value = record.hht || '';
    } else {
      document.getElementById('hhtOther').value = record.hht || '';
    }
  }
  document.getElementById('cancelBtn').hidden = false;
  document.getElementById('equipForm').scrollIntoView({ behavior: 'smooth' });
};

document.getElementById('cancelBtn').addEventListener('click', resetForm);

window.deleteRecord = async id => {
  const record = records.find(item => String(item.id) === String(id));
  if (!record) return;
  if (confirm('¿Eliminar ' + record.hht + '? Esta acción no se puede deshacer.')) {
    try {
      await Storage.remove(id);
    } catch (error) {
      alert('No se pudo eliminar: ' + (error && error.message || 'error desconocido'));
    }
  }
};

window.showHistory = id => {
  const record = records.find(item => String(item.id) === String(id));
  if (!record) return;
  document.getElementById('modalTitle').textContent = 'Historial · ' + record.hht;
  document.getElementById('modalBody').innerHTML = `<p class="muted">${esc(deviceTypeLabel(record.type))} · ${esc(record.company)} · ${esc(record.terminal)}</p>` +
    (record.history || []).slice().reverse().map(move => `<div class="historyitem"><b>${esc(move.action)}</b><br>${esc(move.date || '')} · ${esc(move.shift || '')} · ${esc(move.status || '')}<br>Responsable: ${esc(move.person || 'Sin asignar')}<br><span class="muted">${move.at ? new Date(move.at).toLocaleString('es-CL') : ''}</span>${move.notes ? '<br>' + esc(move.notes) : ''}</div>`).join('');
  document.getElementById('modal').classList.add('show');
};

document.getElementById('closeModal').addEventListener('click', () => document.getElementById('modal').classList.remove('show'));
document.getElementById('modal').addEventListener('click', event => {
  if (event.target.id === 'modal') event.currentTarget.classList.remove('show');
});

['fCompany', 'fTerminal', 'fStatus', 'fShift', 'fDate'].forEach(id => {
  document.getElementById(id).addEventListener('change', render);
});
document.getElementById('search').addEventListener('input', render);

document.getElementById('fDateClear').addEventListener('click', () => {
  document.getElementById('fDate').value = '';
  render();
});

document.getElementById('exportBtn').addEventListener('click', () => {
  const columns = [
    'Tipo', 'Identificador', 'Compañía', 'Terminal',
    'Acción', 'Fecha', 'Turno', 'Responsable', 'Estado', 'Observaciones',
    'Registrado el'
  ];
  const rows = [];
  filteredRecords().forEach(record => {
    // Cada dispositivo (HHT o celular) aporta una fila por cada movimiento
    // de su historial, para dejar el seguimiento completo bajo su
    // identificador, no solo el último estado.
    const history = (record.history && record.history.length) ? record.history : [{
      at: null,
      action: 'Dispositivo registrado',
      person: record.person,
      status: record.status,
      date: record.date,
      shift: record.shift,
      notes: record.notes
    }];
    history.forEach(move => {
      rows.push([
        deviceTypeLabel(record.type),
        record.hht,
        record.company,
        record.terminal,
        move.action,
        move.date,
        move.shift,
        move.person,
        move.status,
        move.notes,
        move.at ? new Date(move.at).toLocaleString('es-CL') : ''
      ]);
    });
  });
  const csv = [columns, ...rows].map(row => row.map(value => '"' + String(value ?? '').replace(/"/g, '""') + '"').join(';')).join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'PEQ_inventario_' + localDate + '.csv';
  link.click();
  URL.revokeObjectURL(link.href);
});
document.getElementById('printBtn').addEventListener('click', () => window.print());

updateTypeControls();
setFormEnabled(canWrite);
setStatus('wait', 'Conectando con Supabase...');
setNotice('', connectionNotice);
render();

Storage.onStatus((kind, message) => {
  setStatus(kind, message);
  connectionNotice = kind === 'bad'
    ? message + '. Revisa la conexión con Supabase.'
    : 'Inventario compartido en la nube mediante Supabase.';
  if (document.getElementById('notice').classList.contains('ok')) return;
  setNotice(kind === 'bad' ? 'err' : '', connectionNotice);
});

Storage.onChange(all => {
  records = all;
  render();
});

// Auto-actualización de la página cada 5 minutos, con cuenta regresiva visible
const REFRESH_SECONDS = 5 * 60;
let refreshSecondsLeft = REFRESH_SECONDS;

function updateRefreshCountdown() {
  document.getElementById('refreshCountdown').textContent =
    'Próxima actualización: ' + refreshSecondsLeft + 's';
}

updateRefreshCountdown();
setInterval(() => {
  refreshSecondsLeft -= 1;
  if (refreshSecondsLeft <= 0) {
    location.reload();
    return;
  }
  updateRefreshCountdown();
}, 1000);
