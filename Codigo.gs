/**
 * SISTEMA DE ASISTENCIA CON QR
 * Polideportivo Municipal de Curarrehue
 *
 * Archivo: Codigo.gs  (pegar en Apps Script, reemplazando el contenido de Código.gs)
 * Archivos HTML que acompañan este código: Index, Panel, QR
 *
 * Primera vez: menú "Asistencia" > "1. Configurar sistema" (o ejecutar la función configurar).
 */

// ===================== AJUSTES GENERALES =====================
const TZ = 'America/Santiago';
const NOMBRE_RECINTO = 'Polideportivo Municipal de Curarrehue';
const DIAS_INACTIVO = 30;          // días sin venir para aparecer en "Alertas"
const FILAS_REVISAR_DUPLICADO = 3000; // últimas filas revisadas para evitar marcas dobles del mismo día
const RESPALDOS_A_GUARDAR = 8;     // copias semanales que se conservan en Drive

const HOJA = {
  PART: 'Participantes',
  ASIS: 'Asistencia',
  TALL: 'Talleres',
  SECT: 'Sectores',
  ESP: 'Espacios',
  LOG: 'Cambios'
};

const COL_PART = ['RUT', 'Nombre completo', 'Fecha de nacimiento', 'Género', 'Teléfono', 'Sector', 'Fecha de registro', 'Estado'];
const COL_ASIS = ['Fecha y hora', 'Fecha', 'Hora', 'RUT', 'Nombre', 'Taller', 'Espacio', 'Sector', 'Género', 'Edad', 'Grupo etario', 'Registrado desde'];
const FMT_PART = ['@', '@', '@', '@', '@', '@', 'dd-mm-yyyy hh:mm', '@'];
const FMT_ASIS = ['dd-mm-yyyy hh:mm:ss', '@', '@', '@', '@', '@', '@', '@', '@', '0', '@', '@'];

const TALLERES_INICIALES = [
  // Taller, Código de espacio, Días, Horario, Activo
  ['Básquetbol', 'gimnasio', 'Martes y Jueves', '19:30 / 10:00 hrs', 'Sí'],
  ['Funcional', 'gimnasio', 'Miércoles y Viernes', '21:00 hrs', 'Sí'],
  ['Voleibol', 'gimnasio', 'Jueves y Sábado', '19:00 hrs', 'Sí'],
  ['Fútbol Varones', 'gimnasio', 'Martes', '22:00 hrs', 'Sí'],
  ['Mujeres en movimiento', 'gimnasio', 'Martes y Viernes', '16:00 / 17:00 hrs', 'Sí'],
  ['Aerobox', 'gimnasio', 'Jueves y Sábado', '21:00 hrs', 'Sí'],
  ['Fútbol Damas', 'gimnasio', 'Lunes', '21:00 hrs', 'Sí'],
  ['Bochas', 'gimnasio', 'Lunes', '11:00 hrs', 'Sí'],
  ['Acondicionamiento Físico (Quiñenahuin)', 'gimnasio', 'Jueves', '18:00 hrs', 'Sí'],
  ['Funcional (Catripulli)', 'gimnasio', 'Martes', '18:15 hrs', 'Sí'],
  ['Más salud en comunidad', 'gimnasio', 'Martes', '17:30 hrs', 'Sí'],
  ['Adulto mayor (Ruka Weney)', 'musculacion', 'Lunes y Miércoles', '09:00 hrs', 'Sí'],
  ['MASAMA', 'musculacion', 'Martes, Jueves y Viernes', '09:00 hrs', 'Sí'],
  ['Sala de musculación (uso libre)', 'musculacion', 'Lunes a Sábado', '', 'Sí']
];
const SECTORES_INICIALES = ['Curarrehue Centro', 'Catripulli', 'Reigolil', 'Puesco', 'Quiñenahuin', 'Pitril', 'Otras comunas', 'Otro'];
const ESPACIOS_INICIALES = [['gimnasio', 'Gimnasio'], ['musculacion', 'Sala de musculación']];

// ===================== PÁGINAS =====================
function doGet(e) {
  const p = (e && e.parameter) || {};
  const archivo = p.vista === 'panel' ? 'Panel' : (p.vista === 'qr' ? 'QR' : 'Index');
  const t = HtmlService.createTemplateFromFile(archivo);
  t.espacio = String(p.e || '').toLowerCase();
  t.kiosco = p.kiosco === '1';
  t.urlBase = ScriptApp.getService().getUrl();
  t.recinto = NOMBRE_RECINTO;
  return t.evaluate()
    .setTitle('Asistencia · ' + NOMBRE_RECINTO)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Asistencia')
    .addItem('1. Configurar sistema', 'configurar')
    .addItem('Cambiar clave del panel', 'cambiarClave')
    .addItem('Crear hoja de reporte del mes anterior', 'reporteMesAnteriorMenu')
    .addItem('Hacer respaldo ahora', 'respaldoSemanal')
    .addToUi();
}

// ===================== CONFIGURACIÓN INICIAL =====================
/** Evita que estas funciones se ejecuten desde la página pública. */
function soloDesdePlanilla_() {
  if (!Session.getActiveUser().getEmail()) throw new Error('Esta acción solo se puede hacer desde la planilla.');
}

function configurar() {
  soloDesdePlanilla_();
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(TZ);

  crearHoja_(ss, HOJA.PART, COL_PART, FMT_PART);
  crearHoja_(ss, HOJA.ASIS, COL_ASIS, FMT_ASIS);
  const tall = crearHoja_(ss, HOJA.TALL, ['Taller', 'Código de espacio', 'Días', 'Horario', 'Activo (Sí/No)'], null);
  const sect = crearHoja_(ss, HOJA.SECT, ['Sector'], null);
  const esp = crearHoja_(ss, HOJA.ESP, ['Código (sin espacios ni tildes)', 'Nombre que se muestra'], null);

  if (tall.getLastRow() < 2) tall.getRange(2, 1, TALLERES_INICIALES.length, 5).setValues(TALLERES_INICIALES);
  if (sect.getLastRow() < 2) sect.getRange(2, 1, SECTORES_INICIALES.length, 1).setValues(SECTORES_INICIALES.map(s => [s]));
  if (esp.getLastRow() < 2) esp.getRange(2, 1, ESPACIOS_INICIALES.length, 2).setValues(ESPACIOS_INICIALES);

  // Aviso al editar a mano las hojas de datos (no bloquea, solo advierte)
  [HOJA.PART, HOJA.ASIS].forEach(n => {
    const sh = ss.getSheetByName(n);
    if (sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length === 0) {
      sh.protect().setDescription('Datos del sistema de asistencia').setWarningOnly(true);
    }
  });

  // Borra la hoja vacía que trae una planilla nueva
  const h1 = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1') || ss.getSheetByName('Hoja1');
  if (h1 && h1.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(h1);

  // Respaldo semanal automático (lunes 3 AM)
  const yaExiste = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'respaldoSemanal');
  if (!yaExiste) {
    ScriptApp.newTrigger('respaldoSemanal').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(3).create();
  }

  const props = PropertiesService.getScriptProperties();
  let msg = 'Listo. Se crearon las hojas Participantes, Asistencia, Talleres, Sectores y Espacios, y un respaldo semanal automático.';
  if (!props.getProperty('CLAVE_PANEL')) {
    cambiarClave();
  } else {
    msg += '\n\nLa clave del panel ya estaba definida.';
  }
  try { SpreadsheetApp.getUi().alert(msg); } catch (err) { Logger.log(msg); }
}

function crearHoja_(ss, nombre, encabezados, formatos) {
  let sh = ss.getSheetByName(nombre);
  if (!sh) sh = ss.insertSheet(nombre);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, encabezados.length).setValues([encabezados])
      .setFontWeight('bold').setBackground('#1f4e79').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    if (formatos) {
      formatos.forEach((f, i) => sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat(f));
    }
    sh.autoResizeColumns(1, encabezados.length);
  }
  return sh;
}

function cambiarClave() {
  soloDesdePlanilla_();
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Clave del panel de encargados', 'Escribe una clave (mínimo 6 caracteres). Compártela solo con los encargados.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const clave = r.getResponseText().trim();
  if (clave.length < 6) { ui.alert('La clave debe tener al menos 6 caracteres. Inténtalo de nuevo desde el menú Asistencia.'); return; }
  PropertiesService.getScriptProperties().setProperty('CLAVE_PANEL', clave);
  ui.alert('Clave guardada.');
}

// ===================== UTILIDADES =====================
function limpiarRut(r) { return String(r || '').toUpperCase().replace(/[^0-9K]/g, ''); }

function rutValido(r) {
  r = limpiarRut(r);
  if (r.length < 2 || r.length > 9) return false;
  const cuerpo = r.slice(0, -1), dv = r.slice(-1);
  if (!/^\d+$/.test(cuerpo) || Number(cuerpo) < 100000) return false;
  let suma = 0, m = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) { suma += Number(cuerpo[i]) * m; m = m === 7 ? 2 : m + 1; }
  const res = 11 - (suma % 11);
  const dvc = res === 11 ? '0' : res === 10 ? 'K' : String(res);
  return dvc === dv;
}

function formatoRut(r) {
  r = limpiarRut(r);
  const cuerpo = r.slice(0, -1).replace(/^0+/, ''), dv = r.slice(-1);
  return cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + dv;
}

function calcularEdad(fechaNac, hoy) {
  const m = String(fechaNac || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const h = hoy || Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const [hy, hm, hd] = h.split('-').map(Number);
  let edad = hy - Number(m[1]);
  if (hm < Number(m[2]) || (hm === Number(m[2]) && hd < Number(m[3]))) edad--;
  return edad >= 0 && edad < 120 ? edad : '';
}

function grupoEtario(edad) {
  if (edad === '' || edad === null || edad === undefined) return 'Sin edad';
  if (edad < 18) return 'Menores de 18';
  if (edad < 30) return '18 a 29';
  if (edad < 60) return '30 a 59';
  return '60 o más';
}

function hoyStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function texto_(v, max) { return String(v == null ? '' : v).replace(/[<>]/g, '').replace(/^[=+\-@]+/, '').trim().slice(0, max || 100); }

function hoja_(n) {
  const sh = SpreadsheetApp.getActive().getSheetByName(n);
  if (!sh) throw new Error('Falta la hoja "' + n + '". Ejecuta Asistencia > Configurar sistema.');
  return sh;
}

function leerLista_(nombre) {
  const sh = hoja_(nombre);
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues()
    .filter(r => String(r[0]).trim() !== '');
}

/** Escribe una fila al final con su formato. Debe llamarse con el candado tomado. */
function agregarFila_(sh, valores, formatos) {
  const fila = sh.getLastRow() + 1;
  if (fila > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 500);
  const rango = sh.getRange(fila, 1, 1, valores.length);
  rango.setNumberFormats([formatos]);
  rango.setValues([valores]);
  return fila;
}

function buscarParticipante_(rutFmt) {
  const sh = hoja_(HOJA.PART);
  if (sh.getLastRow() < 2) return null;
  const celda = sh.getRange(2, 1, sh.getLastRow() - 1, 1)
    .createTextFinder(rutFmt).matchEntireCell(true).findNext();
  if (!celda) return null;
  const v = sh.getRange(celda.getRow(), 1, 1, COL_PART.length).getValues()[0];
  return { fila: celda.getRow(), rut: v[0], nombre: v[1], fechaNac: v[2], genero: v[3], telefono: v[4], sector: v[5], estado: v[7] };
}

function primerNombre_(n) { return String(n || '').trim().split(/\s+/)[0] || ''; }

// ===================== API PÚBLICA (página del QR) =====================
function datosIniciales(espacio) {
  const espacios = leerLista_(HOJA.ESP).map(r => ({ codigo: String(r[0]).trim().toLowerCase(), nombre: String(r[1]).trim() }));
  const talleres = leerLista_(HOJA.TALL)
    .filter(r => String(r[4]).trim().toLowerCase().indexOf('n') !== 0) // "No" = inactivo
    .map(r => ({ nombre: String(r[0]).trim(), espacio: String(r[1]).trim().toLowerCase(), dias: String(r[2]), horario: String(r[3]) }));
  const sectores = leerLista_(HOJA.SECT).map(r => String(r[0]).trim());
  const esp = espacios.find(x => x.codigo === String(espacio || '').toLowerCase());
  return { espacio: esp || null, espacios, talleres, sectores };
}

function consultarRut(rut) {
  if (!rutValido(rut)) return { ok: false, mensaje: 'El RUT no es válido. Revisa los números y el dígito verificador.' };
  const p = buscarParticipante_(formatoRut(rut));
  if (!p) return { ok: true, registrado: false, rut: formatoRut(rut) };
  return { ok: true, registrado: true, rut: p.rut, nombre: primerNombre_(p.nombre) };
}

function registrarParticipante(d) {
  d = d || {};
  if (!rutValido(d.rut)) return { ok: false, mensaje: 'El RUT no es válido.' };
  const rut = formatoRut(d.rut);
  const nombre = texto_(d.nombre, 80).replace(/\s+/g, ' ');
  if (nombre.split(' ').length < 2) return { ok: false, mensaje: 'Escribe tu nombre y apellido.' };
  const fechaNac = String(d.fechaNac || '');
  const edad = calcularEdad(fechaNac);
  if (edad === '' || edad < 3) return { ok: false, mensaje: 'Revisa la fecha de nacimiento.' };
  const genero = ['Masculino', 'Femenino', 'Otro'].indexOf(d.genero) >= 0 ? d.genero : '';
  if (!genero) return { ok: false, mensaje: 'Elige una opción de género.' };
  const sectores = leerLista_(HOJA.SECT).map(r => String(r[0]).trim());
  if (sectores.indexOf(d.sector) < 0) return { ok: false, mensaje: 'Elige tu sector.' };
  const telefono = texto_(d.telefono, 20);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return { ok: false, mensaje: 'Hay muchas personas registrándose. Espera unos segundos e inténtalo de nuevo.' };
  try {
    const existe = buscarParticipante_(rut);
    if (existe) return { ok: true, yaExistia: true, rut: existe.rut, nombre: primerNombre_(existe.nombre) };
    agregarFila_(hoja_(HOJA.PART), [rut, nombre, fechaNac, genero, telefono, d.sector, new Date(), 'Activo'], FMT_PART);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  // Verificación: solo confirmamos si el dato quedó escrito
  const ver = buscarParticipante_(rut);
  if (!ver) return { ok: false, mensaje: 'No se pudo guardar el registro. Inténtalo de nuevo.' };
  return { ok: true, rut, nombre: primerNombre_(nombre) };
}

function marcarAsistencia(rut, taller, espacio, origen) {
  if (!rutValido(rut)) return { ok: false, mensaje: 'El RUT no es válido.' };
  const rutF = formatoRut(rut);
  const p = buscarParticipante_(rutF);
  if (!p) return { ok: false, noRegistrado: true, mensaje: 'Este RUT no está registrado. Completa tu registro primero.' };
  if (String(p.estado).toLowerCase() === 'inactivo') return { ok: false, mensaje: 'Tu registro está inactivo. Habla con el encargado del recinto.' };

  const ini = datosIniciales(espacio);
  const t = ini.talleres.find(x => x.nombre === taller);
  if (!t) return { ok: false, mensaje: 'Elige un taller de la lista.' };
  const esp = ini.espacios.find(x => x.codigo === t.espacio);
  const nombreEspacio = esp ? esp.nombre : t.espacio;

  const ahora = new Date();
  const fecha = Utilities.formatDate(ahora, TZ, 'yyyy-MM-dd');
  const hora = Utilities.formatDate(ahora, TZ, 'HH:mm');
  const edad = calcularEdad(p.fechaNac, fecha);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return { ok: false, mensaje: 'Hay muchas personas marcando. Espera unos segundos e inténtalo de nuevo.' };
  let fila;
  try {
    const sh = hoja_(HOJA.ASIS);
    const ult = sh.getLastRow();
    if (ult >= 2) {
      const desde = Math.max(2, ult - FILAS_REVISAR_DUPLICADO + 1);
      const datos = sh.getRange(desde, 2, ult - desde + 1, 5).getValues(); // Fecha, Hora, RUT, Nombre, Taller
      for (let i = datos.length - 1; i >= 0; i--) {
        const f = datos[i][0] instanceof Date ? Utilities.formatDate(datos[i][0], TZ, 'yyyy-MM-dd') : String(datos[i][0]);
        if (f < fecha) break; // filas anteriores son de otros días
        if (f === fecha && datos[i][2] === rutF && datos[i][4] === taller) {
          return { ok: true, duplicado: true, nombre: primerNombre_(p.nombre), taller, hora: String(datos[i][1]),
            mensaje: 'Ya tenías tu asistencia marcada hoy en este taller.' };
        }
      }
    }
    fila = agregarFila_(sh, [ahora, fecha, hora, rutF, p.nombre, taller, nombreEspacio, p.sector, p.genero, edad, grupoEtario(edad), origen === 'panel' ? 'Panel' : 'QR'], FMT_ASIS);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  // Verificación de escritura
  const chk = hoja_(HOJA.ASIS).getRange(fila, 4, 1, 3).getValues()[0];
  if (chk[0] !== rutF || chk[2] !== taller) return { ok: false, mensaje: 'No se pudo confirmar el guardado. Inténtalo de nuevo.' };
  return { ok: true, nombre: primerNombre_(p.nombre), taller, espacio: nombreEspacio, hora, fecha };
}

// ===================== PANEL DE ENCARGADOS =====================
function verificarClave_(clave) {
  const cache = CacheService.getScriptCache();
  const intentos = Number(cache.get('intentos_fallidos') || 0);
  if (intentos >= 10) throw new Error('Demasiados intentos. Espera 10 minutos.');
  const real = PropertiesService.getScriptProperties().getProperty('CLAVE_PANEL');
  if (!real || String(clave) !== real) {
    cache.put('intentos_fallidos', String(intentos + 1), 600);
    throw new Error('Clave incorrecta.');
  }
}

function panelEntrar(clave) {
  verificarClave_(clave);
  return { ok: true, excel: 'https://docs.google.com/spreadsheets/d/' + SpreadsheetApp.getActive().getId() + '/export?format=xlsx',
    planilla: SpreadsheetApp.getActive().getUrl(), hoy: hoyStr_(), ...datosIniciales('') };
}

function leerAsistencia_() {
  const sh = hoja_(HOJA.ASIS);
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, COL_ASIS.length).getValues().map((r, i) => ({
    fila: i + 2,
    fecha: r[1] instanceof Date ? Utilities.formatDate(r[1], TZ, 'yyyy-MM-dd') : String(r[1]),
    hora: r[2] instanceof Date ? Utilities.formatDate(r[2], TZ, 'HH:mm') : String(r[2]),
    rut: String(r[3]), nombre: String(r[4]), taller: String(r[5]), espacio: String(r[6]),
    sector: String(r[7]), genero: String(r[8]), edad: r[9], grupo: String(r[10]) || grupoEtario(r[9]), origen: String(r[11])
  })).filter(x => x.rut);
}

function panelHoy(clave, fecha) {
  verificarClave_(clave);
  const f = /^\d{4}-\d{2}-\d{2}$/.test(fecha || '') ? fecha : hoyStr_();
  const filas = leerAsistencia_().filter(x => x.fecha === f)
    .map(x => ({ fila: x.fila, hora: x.hora, nombre: x.nombre, rut: x.rut, taller: x.taller, espacio: x.espacio }));
  return { fecha: f, filas };
}

// ----- Correcciones desde el panel -----
function anotarCambio_(accion, detalle) {
  const sh = SpreadsheetApp.getActive().getSheetByName(HOJA.LOG) ||
    crearHoja_(SpreadsheetApp.getActive(), HOJA.LOG, ['Fecha y hora', 'Acción', 'Detalle'], null);
  agregarFila_(sh, [new Date(), accion, detalle], ['dd-mm-yyyy hh:mm:ss', '@', '@']);
}

function tomarCandado_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw new Error('El sistema está ocupado. Inténtalo de nuevo en unos segundos.');
  return lock;
}

/** Elimina una fila de asistencia (por ejemplo, si alguien eligió el taller equivocado). */
function panelEliminarAsistencia(clave, fila, rut, taller, fecha) {
  verificarClave_(clave);
  const lock = tomarCandado_();
  try {
    const sh = hoja_(HOJA.ASIS);
    fila = Number(fila);
    if (!(fila >= 2 && fila <= sh.getLastRow())) throw new Error('La asistencia ya no existe. Actualiza la lista.');
    const v = sh.getRange(fila, 1, 1, COL_ASIS.length).getValues()[0];
    const f = v[1] instanceof Date ? Utilities.formatDate(v[1], TZ, 'yyyy-MM-dd') : String(v[1]);
    // Comprobación: la fila debe seguir siendo la misma que se ve en pantalla
    if (v[3] !== rut || v[5] !== taller || f !== fecha) throw new Error('La lista cambió mientras la mirabas. Actualiza e inténtalo de nuevo.');
    sh.deleteRow(fila);
    anotarCambio_('Asistencia eliminada', [f, v[2], v[3], v[4], v[5]].join(' · '));
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { ok: true };
}

/** Busca a una persona por RUT para corregir sus datos. */
function panelBuscarParticipante(clave, rut) {
  verificarClave_(clave);
  if (!rutValido(rut)) return { ok: false, mensaje: 'El RUT no es válido.' };
  const p = buscarParticipante_(formatoRut(rut));
  if (!p) return { ok: false, mensaje: 'No hay nadie registrado con ese RUT.' };
  p.asistencias = leerAsistencia_().filter(x => x.rut === p.rut).length;
  p.fechaNac = String(p.fechaNac);
  return { ok: true, persona: p };
}

/** Corrige nombre, fecha de nacimiento, género, sector, teléfono o estado.
 *  También actualiza esos datos en sus asistencias anteriores, para que los reportes cuadren. */
function panelEditarParticipante(clave, d) {
  verificarClave_(clave);
  d = d || {};
  const rut = formatoRut(d.rut);
  const nombre = texto_(d.nombre, 80).replace(/\s+/g, ' ');
  if (nombre.split(' ').length < 2) return { ok: false, mensaje: 'Escribe nombre y apellido.' };
  if (calcularEdad(d.fechaNac) === '') return { ok: false, mensaje: 'Revisa la fecha de nacimiento.' };
  if (['Masculino', 'Femenino', 'Otro'].indexOf(d.genero) < 0) return { ok: false, mensaje: 'Elige el género.' };
  if (leerLista_(HOJA.SECT).map(r => String(r[0]).trim()).indexOf(d.sector) < 0) return { ok: false, mensaje: 'Elige el sector.' };
  const estado = d.estado === 'Inactivo' ? 'Inactivo' : 'Activo';
  const lock = tomarCandado_();
  let cambiadas = 0;
  try {
    const p = buscarParticipante_(rut);
    if (!p) return { ok: false, mensaje: 'No hay nadie registrado con ese RUT.' };
    const shP = hoja_(HOJA.PART);
    shP.getRange(p.fila, 2, 1, 5).setValues([[nombre, d.fechaNac, d.genero, texto_(d.telefono, 20), d.sector]]);
    shP.getRange(p.fila, 8).setValues([[estado]]);
    const sh = hoja_(HOJA.ASIS);
    if (sh.getLastRow() >= 2) {
      const n = sh.getLastRow() - 1;
      const datos = sh.getRange(2, 1, n, COL_ASIS.length).getValues();
      const nuevos = datos.map(r => r.slice(4, 11)); // Nombre..Grupo etario (columnas E a K)
      datos.forEach((r, i) => {
        if (r[3] !== rut) return;
        const f = r[1] instanceof Date ? Utilities.formatDate(r[1], TZ, 'yyyy-MM-dd') : String(r[1]);
        const edad = calcularEdad(d.fechaNac, f);
        nuevos[i] = [nombre, r[5], r[6], d.sector, d.genero, edad, grupoEtario(edad)];
        cambiadas++;
      });
      if (cambiadas) sh.getRange(2, 5, n, 7).setValues(nuevos);
    }
    anotarCambio_('Datos corregidos', rut + ' · ' + nombre + ' (antes: ' + [p.nombre, p.fechaNac, p.genero, p.sector, p.estado].join(', ') + ')');
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { ok: true, asistenciasActualizadas: cambiadas };
}

/** Borra a una persona y todas sus asistencias (por ejemplo, si se registró con un RUT equivocado). */
function panelEliminarParticipante(clave, rut) {
  verificarClave_(clave);
  const rutF = formatoRut(rut);
  const lock = tomarCandado_();
  let borradas = 0;
  try {
    const p = buscarParticipante_(rutF);
    if (!p) return { ok: false, mensaje: 'No hay nadie registrado con ese RUT.' };
    const sh = hoja_(HOJA.ASIS);
    if (sh.getLastRow() >= 2) {
      const ruts = sh.getRange(2, 4, sh.getLastRow() - 1, 1).getValues();
      for (let i = ruts.length - 1; i >= 0; i--) {   // de abajo hacia arriba para no desordenar las filas
        if (ruts[i][0] === rutF) { sh.deleteRow(i + 2); borradas++; }
      }
    }
    hoja_(HOJA.PART).deleteRow(p.fila);
    anotarCambio_('Registro eliminado', rutF + ' · ' + p.nombre + ' · ' + borradas + ' asistencias borradas');
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { ok: true, asistenciasBorradas: borradas };
}

/** Resumen puro (sin acceso a hojas) para poder probarlo. */
function resumir(asis, desde, hasta) {
  const sel = asis.filter(x => x.fecha >= desde && x.fecha <= hasta);
  const personas = new Set(sel.map(x => x.rut));
  function agrupar(campo) {
    const m = {};
    sel.forEach(x => {
      const k = x[campo] || 'Sin dato';
      if (!m[k]) m[k] = { nombre: k, asistencias: 0, personas: new Set(), dias: new Set() };
      m[k].asistencias++; m[k].personas.add(x.rut); m[k].dias.add(x.fecha);
    });
    return Object.keys(m).map(k => ({ nombre: k, asistencias: m[k].asistencias, personas: m[k].personas.size, dias: m[k].dias.size }))
      .sort((a, b) => b.asistencias - a.asistencias);
  }
  // Grupo etario y género se cuentan por persona (no por visita)
  function porPersona(campo) {
    const m = {}, visto = {};
    sel.forEach(x => {
      const k = x[campo] || 'Sin dato';
      if (!m[k]) m[k] = { nombre: k, asistencias: 0, personas: 0 };
      m[k].asistencias++;
      if (!visto[k + '|' + x.rut]) { visto[k + '|' + x.rut] = 1; m[k].personas++; }
    });
    return Object.keys(m).map(k => m[k]).sort((a, b) => b.personas - a.personas);
  }
  const porDia = {};
  sel.forEach(x => { porDia[x.fecha] = (porDia[x.fecha] || 0) + 1; });
  const conteoPersona = {};
  sel.forEach(x => {
    if (!conteoPersona[x.rut]) conteoPersona[x.rut] = { nombre: x.nombre, rut: x.rut, asistencias: 0 };
    conteoPersona[x.rut].asistencias++;
  });
  return {
    desde, hasta,
    totalAsistencias: sel.length,
    personasUnicas: personas.size,
    diasConActividad: Object.keys(porDia).length,
    talleres: agrupar('taller'),
    espacios: agrupar('espacio'),
    sectores: porPersona('sector'),
    grupos: porPersona('grupo'),
    generos: porPersona('genero'),
    porDia: Object.keys(porDia).sort().map(k => ({ fecha: k, asistencias: porDia[k] })),
    top: Object.keys(conteoPersona).map(k => conteoPersona[k]).sort((a, b) => b.asistencias - a.asistencias).slice(0, 15)
  };
}

function panelReporte(clave, desde, hasta) {
  verificarClave_(clave);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde) || !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) throw new Error('Fechas no válidas.');
  return panelReporteSinClave_(desde, hasta);
}

function panelAlertas(clave) {
  verificarClave_(clave);
  const ultima = {};
  leerAsistencia_().forEach(x => { if (!ultima[x.rut] || x.fecha > ultima[x.rut]) ultima[x.rut] = x.fecha; });
  const limite = Utilities.formatDate(new Date(Date.now() - DIAS_INACTIVO * 86400000), TZ, 'yyyy-MM-dd');
  return leerLista_(HOJA.PART)
    .filter(p => String(p[7]).toLowerCase() !== 'inactivo')
    .map(p => ({ rut: String(p[0]), nombre: String(p[1]), telefono: String(p[4]), sector: String(p[5]), ultima: ultima[String(p[0])] || '' }))
    .filter(p => p.ultima < limite)
    .sort((a, b) => (a.ultima || '').localeCompare(b.ultima || ''));
}

function panelMarcar(clave, rut, taller) {
  verificarClave_(clave);
  return marcarAsistencia(rut, taller, '', 'panel');
}

function panelCrearHoja(clave, desde, hasta) {
  verificarClave_(clave);
  return crearHojaReporte_(desde, hasta);
}

function crearHojaReporte_(desde, hasta) {
  const r = panelReporteSinClave_(desde, hasta);
  const ss = SpreadsheetApp.getActive();
  const nombre = 'Reporte ' + desde + (desde === hasta ? '' : ' a ' + hasta);
  let sh = ss.getSheetByName(nombre);
  if (sh) sh.clear(); else sh = ss.insertSheet(nombre);
  const filas = [], filasTitulo = [];
  const titulo = (t) => { filas.push(['']); filasTitulo.push(filas.length); filas.push([t]); };
  r.talleres.forEach(x => { x.prom = x.dias ? Math.round(x.asistencias / x.dias * 10) / 10 : 0; });
  filas.push(['REPORTE DE ASISTENCIA — ' + NOMBRE_RECINTO.toUpperCase()]);
  filas.push(['Período: ' + desde + ' al ' + hasta]);
  filas.push(['Generado: ' + Utilities.formatDate(new Date(), TZ, 'dd-MM-yyyy HH:mm')]);
  titulo('RESUMEN');
  filas.push(['Total de asistencias', r.totalAsistencias]);
  filas.push(['Personas distintas', r.personasUnicas]);
  filas.push(['Días con actividad', r.diasConActividad]);
  filas.push(['Personas registradas en el período', r.nuevosRegistrados]);
  filas.push(['Total de personas registradas', r.totalRegistrados]);
  const tabla = (t, lista, cols, keys) => {
    titulo(t); filas.push(cols);
    if (!lista.length) filas.push(['Sin datos']);
    lista.forEach(x => filas.push(keys.map(k => x[k])));
  };
  tabla('POR TALLER', r.talleres, ['Taller', 'Asistencias', 'Personas', 'Días con clases', 'Promedio por día'], ['nombre', 'asistencias', 'personas', 'dias', 'prom']);
  tabla('POR ESPACIO', r.espacios, ['Espacio', 'Asistencias', 'Personas'], ['nombre', 'asistencias', 'personas']);
  tabla('POR SECTOR (personas distintas)', r.sectores, ['Sector', 'Personas', 'Asistencias'], ['nombre', 'personas', 'asistencias']);
  tabla('POR GRUPO ETARIO (personas distintas)', r.grupos, ['Grupo', 'Personas', 'Asistencias'], ['nombre', 'personas', 'asistencias']);
  tabla('POR GÉNERO (personas distintas)', r.generos, ['Género', 'Personas', 'Asistencias'], ['nombre', 'personas', 'asistencias']);
  tabla('ASISTENCIAS POR DÍA', r.porDia, ['Fecha', 'Asistencias'], ['fecha', 'asistencias']);
  tabla('PERSONAS CON MÁS ASISTENCIAS', r.top, ['Nombre', 'RUT', 'Asistencias'], ['nombre', 'rut', 'asistencias']);

  const ancho = 5;
  const datos = filas.map(f => { const c = f.slice(0, ancho); while (c.length < ancho) c.push(''); return c; });
  sh.getRange(1, 1, datos.length, ancho).setValues(datos);
  sh.getRange(1, 1).setFontSize(14).setFontWeight('bold');
  filasTitulo.forEach(i => sh.getRange(i + 1, 1, 1, ancho).setFontWeight('bold').setBackground('#dbe5f1'));
  sh.autoResizeColumns(1, ancho);
  return { ok: true, nombre, url: ss.getUrl() + '#gid=' + sh.getSheetId() };
}

function panelReporteSinClave_(desde, hasta) {
  const r = resumir(leerAsistencia_(), desde, hasta);
  const part = leerLista_(HOJA.PART);
  r.nuevosRegistrados = part.filter(p => {
    const f = p[6] instanceof Date ? Utilities.formatDate(p[6], TZ, 'yyyy-MM-dd') : '';
    return f >= desde && f <= hasta;
  }).length;
  r.totalRegistrados = part.length;
  return r;
}

function reporteMesAnteriorMenu() {
  soloDesdePlanilla_();
  const hoy = new Date();
  const ini = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const fin = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
  const r = crearHojaReporte_(Utilities.formatDate(ini, TZ, 'yyyy-MM-dd'), Utilities.formatDate(fin, TZ, 'yyyy-MM-dd'));
  SpreadsheetApp.getUi().alert('Se creó la hoja "' + r.nombre + '".');
}

// ===================== RESPALDO =====================
function respaldoSemanal() {
  const props = PropertiesService.getScriptProperties();
  const ultimo = Number(props.getProperty('ULTIMO_RESPALDO') || 0);
  if (Date.now() - ultimo < 3600000) return; // máximo un respaldo por hora
  props.setProperty('ULTIMO_RESPALDO', String(Date.now()));
  const ss = SpreadsheetApp.getActive();
  const nombreCarpeta = 'Respaldos Asistencia Polideportivo';
  const it = DriveApp.getFoldersByName(nombreCarpeta);
  const carpeta = it.hasNext() ? it.next() : DriveApp.createFolder(nombreCarpeta);
  DriveApp.getFileById(ss.getId()).makeCopy('Respaldo asistencia ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), carpeta);
  const archivos = [];
  const fi = carpeta.getFiles();
  while (fi.hasNext()) archivos.push(fi.next());
  archivos.sort((a, b) => b.getDateCreated() - a.getDateCreated());
  archivos.slice(RESPALDOS_A_GUARDAR).forEach(f => f.setTrashed(true));
}
