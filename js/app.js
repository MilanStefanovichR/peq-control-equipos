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
  if (hour >= 4 && hour < 11) return 'APERTURA';
  if (hour >= 12 && hour < 15) return 'TARDE';
  if (hour >= 17 && hour < 23) return 'NOCHE';
}
document.getElementById('shift').value = currentShift();

// Escapa caracteres especiales para insertar texto en HTML de forma segura.
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

// Normaliza un identificador (mayúsculas y espacios) para compararlo.
function normalizeIdentifier(value) {
  return String(value || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

// Devuelve el nombre visible del tipo de dispositivo.
function deviceTypeLabel(type) {
  return type === 'CELULAR' ? 'Celular' : 'HHT';
}

// Devuelve la clase CSS según el estado del equipo.
function statusClass(status) {
  if (status === 'OPERATIVA') return 's-operativa';
  if (status === 'FUERA DE SERVICIO') return 's-fuera';
  if (status === 'EN MANTENIMIENTO') return 's-mant';
  return 's-no';
}

// Actualiza el indicador de conexión del encabezado.
function setStatus(kind, text) {
  const dot = document.getElementById('statusDot');
  dot.className = 'dot' + (kind === 'ok' ? '' : kind === 'bad' ? ' bad' : ' wait');
  document.getElementById('statusText').textContent = text;
}

// Muestra un mensaje en el aviso del formulario.
function setNotice(kind, text) {
  const notice = document.getElementById('notice');
  notice.className = 'notice' + (kind ? ' ' + kind : '');
  notice.textContent = text;
}

// Muestra un mensaje de éxito durante 3 segundos.
function flashSuccess(text) {
  setNotice('ok', '✓ ' + text);
  window.clearTimeout(flashSuccess.timer);
  flashSuccess.timer = window.setTimeout(() => setNotice('', connectionNotice), 3000);
}

// Habilita o deshabilita todo el formulario.
function setFormEnabled(enabled) {
  document.getElementById('saveBtn').disabled = !enabled;
  document.querySelectorAll('#equipForm input, #equipForm select, #equipForm textarea')
    .forEach(element => { element.disabled = !enabled; });
  updateTerminalMode();
}

// QANTAS, COPA y SAT operan exclusivamente en Terminal 2 (HHT y celulares).
function updateTerminalMode() {
  const terminal = document.getElementById('terminal');
  const company = document.getElementById('company').value;
  const fixedTerminal = ['QANTAS', 'COPA', 'SAT'].includes(company);

  if (fixedTerminal) terminal.value = 'TERMINAL 2';
  terminal.disabled = !canWrite || fixedTerminal;
}


// Llena la lista de celulares según compañía y terminal.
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

// LATAM depende de la terminal; SKY y SAT muestran siempre su lista completa.
function carruselesFor(company, terminal) {
  if (company === 'LATAM') {
    return terminal === 'TERMINAL 1' ? CARRUSEL_LIST_LATAM_TERMNAL1 : CARRUSEL_LIST_LATAM_TERMNAL2;
  }
  if (company === 'SKY') return CARRUSEL_LIST_SKY;
  if (company === 'SAT') return CARRUSEL_LIST_SAT;
  return [];
}

// Llena la lista de carruseles y oculta el campo si no corresponde.
function populateCarruselOptions() {
  const select = document.getElementById('carrusel');
  const previous = select.value;
  // El carrusel se asigna solo a los HHT, no a los celulares.
  const options = currentType === 'HHT' ? carruselesFor(
    document.getElementById('company').value,
    document.getElementById('terminal').value
  ) : [];

  select.innerHTML = '';
  // El campo solo se muestra cuando hay carruseles disponibles.
  document.getElementById('carruselField').hidden = !options.length;
  select.add(new Option('Selecciona un carrusel...', ''));
  options.forEach(name => select.add(new Option(name, name)));

  if (options.includes(previous)) select.value = previous;
}

document.getElementById('terminal').addEventListener('change', populateCarruselOptions);

// Llena la lista de HHT.
function populateHhtOptions() {
  const select = document.getElementById('hht');
  const company = document.getElementById('company').value;
  const options = company === 'SKY' ? HHT_LIST_SKY : HHT_LIST;
  const previous = select.value;
  select.innerHTML = '';

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Selecciona un HHT...';
  select.appendChild(placeholder);

  options.forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    select.appendChild(opt);
  });

  if (options.includes(previous)) select.value = previous;

  //const other = document.createElement('option');
  //other.value = '__OTRO__';
  //other.textContent = 'Otro (ingresar manualmente)';
  //select.appendChild(other);
}

// Alterna entre la lista de HHT (LATAM) y el ingreso manual (otras).
function updateHhtInputMode() {
  const isHht = currentType === 'HHT';
  const company = document.getElementById('company').value;
  const usesHhtList = company === 'LATAM' || company === 'SKY';
  const select = document.getElementById('hht');
  const manualInput = document.getElementById('hhtOther');

  select.hidden = !usesHhtList;
  manualInput.hidden = usesHhtList;

  // Solo puede ser obligatorio un campo visible: si un campo oculto queda
  // como "required", el navegador bloquea el envío sin mostrar ningún aviso.
  select.required = isHht && usesHhtList;
  select.disabled = !isHht || !usesHhtList;
  manualInput.required = isHht && !usesHhtList;
  manualInput.disabled = !isHht || usesHhtList;
  const celularSelect = document.getElementById('celularSelect');
  celularSelect.required = !isHht;
  celularSelect.disabled = isHht;

  if (usesHhtList) {
    manualInput.value = '';
  } else {
    select.value = '';
  }
}

// Actualiza el campo de HHT al cambiar la selección.
function toggleHhtOtherInput() {
  // Compatibilidad con el cambio de selección del dropdown LATAM.
  updateHhtInputMode();
}

document.getElementById('hht').addEventListener('change', toggleHhtOtherInput);
// Al cambiar de compañía, actualiza los campos que dependen de ella.
document.getElementById('company').addEventListener('change', () => {
  populateHhtOptions();
  updateHhtInputMode();
  updateTerminalMode();
  populateCelularOptions();
  populateCarruselOptions();
});
populateHhtOptions();
updateHhtInputMode();

// Llena el datalist de nombres de funcionarios desde Supabase.
async function populateFuncionariosDatalist() {
  const datalist = document.getElementById('funcionariosList');
  if (!datalist) return;
  try {
    const nombres = await Storage.fetchFuncionarios();
    datalist.innerHTML = '';
    nombres.forEach(n => datalist.appendChild(new Option(n)));
  } catch (err) {
    console.error('No se pudo cargar el listado de funcionarios:', err);
  }
}
populateFuncionariosDatalist();

// Ajusta el formulario según se registre un HHT o un celular.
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
  populateCarruselOptions();
}

// Limpia el formulario y sale del modo edición.
function resetForm() {
  document.getElementById('equipForm').reset();
  document.getElementById('date').value = localDate;
  document.getElementById('shift').value = currentShift();
  updateHhtInputMode();
  updateTerminalMode();
  document.getElementById('hhtOther').value = '';
  editing = null;
  updateTypeControls();
  document.getElementById('cancelBtn').hidden = true;
}

// Cambia entre registro de HHT y de celular.
function selectType(type) {
  if (editing || type === currentType) return;
  currentType = type;
  resetForm();
}

document.getElementById('btnTypeHht').addEventListener('click', () => selectType('HHT'));
document.getElementById('btnTypeCel').addEventListener('click', () => selectType('CELULAR'));

let inventoryTypeFilter = '';

// Marca el botón del filtro rápido activo.
function updateQuickFilterButtons() {
  const hhtButton = document.getElementById('btnFilterHht');
  const celButton = document.getElementById('btnFilterCel');
  hhtButton.classList.toggle('active', inventoryTypeFilter === 'HHT');
  celButton.classList.toggle('active', inventoryTypeFilter === 'CELULAR');
  hhtButton.setAttribute('aria-pressed', String(inventoryTypeFilter === 'HHT'));
  celButton.setAttribute('aria-pressed', String(inventoryTypeFilter === 'CELULAR'));
}

// Activa o quita el filtro por tipo de dispositivo.
function setInventoryTypeFilter(type) {
  inventoryTypeFilter = inventoryTypeFilter === type ? '' : type;
  updateQuickFilterButtons();
  render();
}

let toastTimer = null;
// Muestra un aviso emergente breve.
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2000);
}

document.getElementById('btnFilterHht').addEventListener('click', () => setInventoryTypeFilter('HHT'));
document.getElementById('btnFilterCel').addEventListener('click', () => setInventoryTypeFilter('CELULAR'));
// Quita el filtro por tipo y avisa al usuario.
document.getElementById('btnFilterClear').addEventListener('click', () => {
  setInventoryTypeFilter('');
  showToast('Filtro limpiado');
});

// Llena el filtro con todos los carruseles, sin repetidos y ordenados.
function populateCarruselFilter() {
  const all = [...new Set([
    ...CARRUSEL_LIST_LATAM_TERMNAL1,
    ...CARRUSEL_LIST_LATAM_TERMNAL2,
    ...CARRUSEL_LIST_SKY,
    ...CARRUSEL_LIST_SAT
  ])].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const select = document.getElementById('fCarrusel');
  all.forEach(name => select.add(new Option(name, name)));
}
populateCarruselFilter();

// Devuelve los registros que cumplen los filtros activos.
function filteredRecords() {
  const query = document.getElementById('search').value.trim().toLowerCase();
  const company = document.getElementById('fCompany').value;
  const terminal = document.getElementById('fTerminal').value;
  const status = document.getElementById('fStatus').value;
  const shift = document.getElementById('fShift').value;
  const carrusel = document.getElementById('fCarrusel').value;
  const type = inventoryTypeFilter;
  const date = document.getElementById('fDate').value;
  return records.filter(record =>
    (!company || record.company === company) &&
    (!terminal || record.terminal === terminal) &&
    (!status || record.status === status) &&
    (!shift || record.shift === shift) &&
    (!carrusel || record.carrusel === carrusel) &&
    (!type || record.type === type) &&
    (!date || record.date === date) &&
    [record.hht, record.person, record.company, record.carrusel, deviceTypeLabel(record.type)]
      .join(' ').toLowerCase().includes(query)
  );
}

// Redibuja contadores, tabla, barras por compañía y movimientos.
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
      <td data-label="Carrusel">${esc(record.carrusel || '—')}</td>
      <td data-label="Estado"><span class="status ${statusClass(record.status)}">${esc(record.status)}</span></td>
      <td class="row-actions" data-label="Acciones"><div class="actions">
        <button class="btn secondary rowbtn" type="button" data-action="edit" data-id="${esc(record.id)}" ${canWrite ? '' : 'disabled'}>Editar</button>
        <button class="btn outline rowbtn" type="button" data-action="history" data-id="${esc(record.id)}">Historial</button>
        <button class="btn danger rowbtn" type="button" data-action="delete" data-id="${esc(record.id)}" ${canWrite ? '' : 'disabled'}>×</button>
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

// Delegación de eventos: evita handlers inline y listeners por cada fila.
document.getElementById('rows').addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button || !event.currentTarget.contains(button)) return;
  const { action, id } = button.dataset;
  if (action === 'edit') window.editRecord(id);
  else if (action === 'history') window.showHistory(id);
  else if (action === 'delete') window.deleteRecord(id);
});

// Valida y guarda el equipo (nuevo o existente) al enviar el formulario.
document.getElementById('equipForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (!canWrite) {
    alert('No tienes permiso para guardar cambios (acceso de solo lectura).');
    return;
  }

  const hhtSelectValue = document.getElementById('hht').value;
  const usesHhtList = ['LATAM', 'SKY'].includes(document.getElementById('company').value);
  const deviceValue = (currentType === 'CELULAR'
    ? document.getElementById('celularSelect').value
    : (usesHhtList ? hhtSelectValue : document.getElementById('hhtOther').value)).trim();

  const data = {
    type: currentType,
    date: document.getElementById('date').value,
    shift: document.getElementById('shift').value,
    company: document.getElementById('company').value,
    terminal: document.getElementById('terminal').value,
    hht: deviceValue,
    carrusel: document.getElementById('carrusel').value,
    person: document.getElementById('person').value.trim(),
    status: document.getElementById('status').value,
    notes: document.getElementById('notes').value.trim()
  };
  if (!data.hht) {
    alert(currentType === 'CELULAR'
      ? 'Selecciona un celular de la lista (no hay opción elegida, o no hay celulares registrados para esa compañía/terminal).'
      : (usesHhtList ? 'Selecciona un HHT de la lista.' : 'Ingresa el número de HHT.'));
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
    target.shift !== data.shift || (target.carrusel || '') !== data.carrusel || target.date !== data.date || target.notes !== data.notes;
  const historyEntry = {
    at: new Date().toISOString(),
    action: isUpdate ? 'Dispositivo actualizado' : 'Dispositivo registrado',
    person: data.person,
    status: data.status,
    date: data.date,
    shift: data.shift,
    carrusel: data.carrusel,
    notes: data.notes
  };

  const saveButton = document.getElementById('saveBtn');
  saveButton.disabled = true;
  saveButton.textContent = 'Guardando…';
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
    console.error('No se pudo guardar el dispositivo:', error);
    const message = error && error.message ? error.message : 'error desconocido';
    alert('No se pudo completar la operación: ' + message + '\n\nSi el mensaje indica que el equipo fue creado, actualiza el inventario antes de volver a intentarlo.');
  } finally {
    saveButton.disabled = !canWrite;
    updateTypeControls();
  }
});

// Carga un registro en el formulario para editarlo.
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
    populateHhtOptions();
    updateHhtInputMode();
    if (['LATAM', 'SKY'].includes(document.getElementById('company').value)) {
      document.getElementById('hht').value = record.hht || '';
    } else {
      document.getElementById('hhtOther').value = record.hht || '';
    }
  }
  document.getElementById('carrusel').value = record.carrusel || '';
  document.getElementById('cancelBtn').hidden = false;
  document.getElementById('equipForm').scrollIntoView({ behavior: 'smooth' });
};

document.getElementById('cancelBtn').addEventListener('click', resetForm);

// Elimina un registro previa confirmación.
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

// Muestra el historial de un equipo en la ventana modal.
window.showHistory = id => {
  const record = records.find(item => String(item.id) === String(id));
  if (!record) return;
  document.getElementById('modalTitle').textContent = 'Historial · ' + record.hht;
  document.getElementById('modalBody').innerHTML = `<p class="muted">${esc(deviceTypeLabel(record.type))} · ${esc(record.company)} · ${esc(record.terminal)}</p>` +
    (record.history || []).slice().reverse().map(move => `<div class="historyitem"><b>${esc(move.action)}</b><br>${esc(move.date || '')} · ${esc(move.shift || '')} · ${esc(move.status || '')}${move.carrusel ? ' · Carrusel ' + esc(move.carrusel) : ''}<br>Responsable: ${esc(move.person || 'Sin asignar')}<br><span class="muted">${move.at ? new Date(move.at).toLocaleString('es-CL') : ''}</span>${move.notes ? '<br>' + esc(move.notes) : ''}</div>`).join('');
  document.getElementById('modal').classList.add('show');
};

document.getElementById('closeModal').addEventListener('click', () => document.getElementById('modal').classList.remove('show'));
// Cierra la ventana modal al hacer clic fuera de ella.
document.getElementById('modal').addEventListener('click', event => {
  if (event.target.id === 'modal') event.currentTarget.classList.remove('show');
});

// Actualiza la tabla cuando cambia un filtro.
['fCompany', 'fTerminal', 'fStatus', 'fShift', 'fCarrusel', 'fDate'].forEach(id => {
  document.getElementById(id).addEventListener('change', render);
});
document.getElementById('search').addEventListener('input', render);

// Quita el filtro por fecha.
document.getElementById('fDateClear').addEventListener('click', () => {
  document.getElementById('fDate').value = '';
  render();
});

// Genera y descarga el CSV con el historial de los equipos filtrados.
document.getElementById('exportBtn').addEventListener('click', () => {
  const columns = [
    'Tipo', 'Identificador', 'Compañía', 'Terminal',
    'Acción', 'Fecha', 'Turno', 'Carrusel', 'Responsable', 'Estado', 'Observaciones',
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
      carrusel: record.carrusel,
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
        move.carrusel,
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
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
document.getElementById('printBtn').addEventListener('click', () => window.print());

updateTypeControls();
setFormEnabled(canWrite);
setStatus('wait', 'Conectando con Supabase...');
setNotice('', connectionNotice);
render();

// Refleja en pantalla el estado de la conexión.
Storage.onStatus((kind, message) => {
  setStatus(kind, message);
  connectionNotice = kind === 'bad'
    ? message + '. Revisa la conexión con Supabase.'
    : 'Inventario compartido en la nube mediante Supabase.';
  if (document.getElementById('notice').classList.contains('ok')) return;
  setNotice(kind === 'bad' ? 'err' : '', connectionNotice);
});

// Actualiza la pantalla cuando cambian los datos.
Storage.onChange(all => {
  records = all;
  render();
});

// Auto-actualización de la página cada 5 minutos, con cuenta regresiva visible
const REFRESH_SECONDS = 5 * 60;
let refreshSecondsLeft = REFRESH_SECONDS;

// Muestra los segundos que faltan para recargar.
function updateRefreshCountdown() {
  document.getElementById('refreshCountdown').textContent =
    'Próxima actualización: ' + refreshSecondsLeft + 's';
}

updateRefreshCountdown();
// Descuenta cada segundo y recarga la página al llegar a cero.
setInterval(() => {
  refreshSecondsLeft -= 1;
  if (refreshSecondsLeft <= 0) {
    location.reload();
    return;
  }
  updateRefreshCountdown();
}, 1000);
