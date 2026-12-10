/**
 * PRUEBA LOCAL del sistema de asistencia (sin Google).
 * Simula Google Sheets en el archivo datos-prueba.json y sirve las páginas en http://localhost:3000
 * Uso:  node prueba-local/servidor.js   (desde la carpeta "Sistema de asistencia")
 * Clave del panel en modo prueba: prueba123
 */
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const RAIZ = path.join(__dirname, '..');
const DATOS = path.join(__dirname, 'datos-prueba.json');
const PUERTO = 3000;
const URL_BASE = 'http://localhost:' + PUERTO + '/';

// ---------- Simulación de Google Sheets ----------
const pad = n => String(n).padStart(2, '0');
let estado = { hojas: {}, props: {} };
if (fs.existsSync(DATOS)) {
  estado = JSON.parse(fs.readFileSync(DATOS, 'utf8'), (k, v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) ? new Date(v) : v);
}
const guardar = () => fs.writeFileSync(DATOS, JSON.stringify(estado, null, 1));

class Rango {
  constructor(h, r, c, nr, nc) { Object.assign(this, { h, r, c, nr, nc }); }
  getValues() { const o = []; for (let i = 0; i < this.nr; i++) { const f = []; for (let j = 0; j < this.nc; j++) { const v = (this.h.d[this.r - 1 + i] || [])[this.c - 1 + j]; f.push(v === undefined || v === null ? '' : v); } o.push(f); } return o; }
  setValues(v) { v.forEach((f, i) => f.forEach((x, j) => { (this.h.d[this.r - 1 + i] = this.h.d[this.r - 1 + i] || [])[this.c - 1 + j] = x; })); return this; }
  createTextFinder(t) { const s = this; return { matchEntireCell() { return this; }, findNext() { for (let i = 0; i < s.nr; i++) if (String((s.h.d[s.r - 1 + i] || [])[s.c - 1]) === t) return { getRow: () => s.r + i }; return null; } }; }
}
['setNumberFormats', 'setNumberFormat', 'setFontWeight', 'setBackground', 'setFontColor', 'setFontSize'].forEach(m => Rango.prototype[m] = function () { return this; });
class Hoja {
  constructor(n) { this.n = n; if (!estado.hojas[n]) estado.hojas[n] = []; }
  get d() { return estado.hojas[this.n]; }
  set d(v) { estado.hojas[this.n] = v; }
  getLastRow() { for (let i = this.d.length; i > 0; i--) if (this.d[i - 1] && this.d[i - 1].some(x => x !== '' && x != null)) return i; return 0; }
  getLastColumn() { return Math.max(0, ...this.d.map(r => r ? r.length : 0)); }
  getMaxRows() { return 1e6; } insertRowsAfter() {} deleteRow(r) { this.d.splice(r - 1, 1); }
  getRange(r, c, nr = 1, nc = 1) { return new Rango(this, r, c, nr, nc); }
  setFrozenRows() {} autoResizeColumns() {} clear() { this.d = []; } getSheetId() { return 0; }
  protect() { return { setDescription() { return this; }, setWarningOnly() { return this; } }; } getProtections() { return [1]; }
}
const ss = {
  getSheetByName: n => estado.hojas[n] ? new Hoja(n) : null, insertSheet: n => new Hoja(n),
  setSpreadsheetTimeZone() {}, getSheets: () => Object.keys(estado.hojas).map(n => new Hoja(n)),
  getId: () => 'PRUEBA-LOCAL', getUrl: () => URL_BASE + 'datos', deleteSheet() {}
};
function formatDate(d, tz, f) { // America/Santiago en verano = UTC-3
  const x = new Date(d.getTime() - 3 * 3600e3);
  return f.replace('yyyy', x.getUTCFullYear()).replace('MM', pad(x.getUTCMonth() + 1)).replace('dd', pad(x.getUTCDate()))
    .replace('HH', pad(x.getUTCHours())).replace('mm', pad(x.getUTCMinutes())).replace('ss', pad(x.getUTCSeconds()));
}
const cache = {};
const ctx = {
  console, Logger: { log() {} },
  SpreadsheetApp: { getActive: () => ss, flush() {}, ProtectionType: { SHEET: 1 },
    getUi: () => ({ alert(m) { console.log('[Aviso] ' + m); }, prompt: () => ({ getSelectedButton: () => 'OK', getResponseText: () => 'prueba123' }), ButtonSet: {}, Button: { OK: 'OK' } }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  Utilities: { formatDate },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => estado.props[k] || null, setProperty: (k, v) => { estado.props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
  ScriptApp: { getProjectTriggers: () => [{ getHandlerFunction: () => 'respaldoSemanal' }], getService: () => ({ getUrl: () => URL_BASE }) },
  Session: { getActiveUser: () => ({ getEmail: () => 'prueba@local' }) },
  DriveApp: {}
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'Codigo.gs'), 'utf8'), ctx);
if (!estado.hojas['Participantes']) { vm.runInContext('configurar()', ctx); guardar(); }

const PUBLICAS = ['datosIniciales', 'consultarRut', 'registrarParticipante', 'marcarAsistencia',
  'panelEntrar', 'panelHoy', 'panelReporte', 'panelAlertas', 'panelMarcar', 'panelCrearHoja',
  'panelEliminarAsistencia', 'panelBuscarParticipante', 'panelEditarParticipante', 'panelEliminarParticipante'];

// ---------- Páginas ----------
const SHIM = `<script>
(function(){
  function corredor(ok, fallo){
    return new Proxy({}, { get(_, fn){
      if (fn === 'withSuccessHandler') return h => corredor(h, fallo);
      if (fn === 'withFailureHandler') return h => corredor(ok, h);
      return (...args) => fetch('/api/' + fn, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(args) })
        .then(r => r.json()).then(r => { if (r.error) { if (fallo) fallo(new Error(r.error)); } else if (ok) ok(r.valor); })
        .catch(e => { if (fallo) fallo(e); });
    }});
  }
  window.google = { script: { run: corredor(null, null) } };
})();
</script>`;
function plantilla(archivo, vars) {
  let html = fs.readFileSync(path.join(RAIZ, archivo + '.html'), 'utf8');
  // Dentro de <script> => valor JS; fuera => texto escapado (igual que Apps Script)
  html = html.split(/(<script\b[\s\S]*?<\/script>)/).map(seg => {
    const esScript = seg.startsWith('<script');
    return seg.replace(/<\?=\s*(\w+)\s*\?>/g, (_, k) => esScript ? JSON.stringify(vars[k]) :
      String(vars[k]).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  }).join('');
  return html.replace('<head>', '<head>' + SHIM);
}

function tablaDatos() {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const val = v => v instanceof Date ? formatDate(v, '', 'dd-MM-yyyy HH:mm') : (v == null ? '' : v);
  const hojas = Object.keys(estado.hojas);
  const filasDe = n => Math.max(0, (estado.hojas[n] || []).filter(r => r && r.some(x => x !== '' && x != null)).length - 1);
  const ancla = n => 'h-' + n.normalize('NFD').replace(/[^\w]/g, '');
  let h = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Datos de prueba · Asistencia</title>
<script>(function(){var t='';try{t=localStorage.getItem('poli_tema')||''}catch(e){}if(t==='oscuro'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')})();</script>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--verde:#22C55E;--on-verde:#002109;--verde-osc:#15803D;--verde-cont:#E6F5E2;--on-verde-cont:#003915;--fondo:#F8FAFC;--sup:#fff;--sup-baja:#F1F5F9;--texto:#0F172A;--texto-2:#3F465C;--borde-2:#CBD5E1;--cancha:rgba(22,163,74,.12);--brillo:rgba(34,197,94,.35);--sombra:0 1px 2px rgba(15,23,42,.05),0 6px 20px rgba(15,23,42,.05)}
html.dark{--verde-osc:#4ADE80;--verde-cont:#003915;--on-verde-cont:#C5FFC9;--fondo:#0F172A;--sup:#1E293B;--sup-baja:#131B2E;--texto:#E2E8F0;--texto-2:#A3ABC4;--borde-2:#334155;--cancha:rgba(34,197,94,.10);--sombra:0 1px 2px rgba(0,0,0,.3),0 6px 20px rgba(0,0,0,.2)}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;font-family:Inter,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-size:14px;background:var(--fondo);color:var(--texto);-webkit-font-smoothing:antialiased}
svg.i{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.cancha{position:fixed;inset:0;pointer-events:none;color:var(--cancha)}.cancha svg{width:100%;height:100%}
header{position:sticky;top:0;z-index:3;background:var(--sup);border-bottom:1px solid var(--borde-2)}header::before{content:"";display:block;height:4px;background:linear-gradient(90deg,var(--verde),#4ADE80,var(--verde))}
.cab{max-width:1200px;margin:0 auto;padding:12px 24px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.logo{width:44px;height:44px;border-radius:50%;background:var(--verde);color:var(--on-verde);display:grid;place-items:center;font-size:22px;box-shadow:0 4px 14px var(--brillo)}
.cab-txt{flex:1;min-width:220px}.cab-txt h1{margin:0;font-size:19px;font-weight:700}.cab-txt p{margin:0;font-size:13px;color:var(--texto-2)}
.btn{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 16px;border:0;border-radius:12px;background:var(--verde);color:var(--on-verde);font:inherit;font-weight:700;cursor:pointer;box-shadow:0 4px 14px var(--brillo);text-decoration:none}
.btn-ico{width:40px;height:40px;border-radius:50%;border:1px solid var(--borde-2);background:var(--sup-baja);color:var(--texto);display:grid;place-items:center;font-size:18px;cursor:pointer}
nav{max-width:1200px;margin:0 auto;padding:0 24px 12px;display:flex;gap:8px;flex-wrap:wrap}
nav a{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 14px;border-radius:9999px;border:1px solid var(--borde-2);background:var(--sup-baja);color:var(--texto-2);font-weight:600;font-size:13px;text-decoration:none}
nav a:hover{color:var(--texto)}nav a span{background:var(--verde-cont);color:var(--on-verde-cont);border-radius:9999px;padding:1px 8px;font-size:12px;font-variant-numeric:tabular-nums}
main{position:relative;z-index:1;max-width:1200px;margin:0 auto;padding:24px}
.card{background:var(--sup);border:1px solid var(--borde-2);border-radius:16px;box-shadow:var(--sombra);padding:20px;margin-bottom:16px;scroll-margin-top:140px}
.card h2{margin:0 0 12px;font-size:17px;font-weight:600;display:flex;align-items:center;gap:10px}.card h2 small{font-size:13px;font-weight:500;color:var(--texto-2)}
.env{overflow-x:auto;border:1px solid var(--borde-2);border-radius:12px}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:9px 12px;border-bottom:1px solid var(--borde-2);white-space:nowrap}
tr:last-child td{border-bottom:0}th{background:var(--sup-baja);font-size:12px;font-weight:600;color:var(--texto-2);position:sticky;top:0}
tbody tr:hover td{background:var(--sup-baja)}td{font-variant-numeric:tabular-nums}.sin{color:var(--texto-2)}
.aviso{display:flex;gap:10px;align-items:center;padding:12px 14px;border-radius:12px;background:var(--verde-cont);color:var(--on-verde-cont);margin-bottom:16px}
</style></head><body>
<svg width="0" height="0" style="position:absolute"><symbol id="i-hoja" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/></symbol><symbol id="i-rec" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/></symbol><symbol id="i-luna" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></symbol><symbol id="i-sol" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></symbol><symbol id="i-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></symbol></svg>
<div class="cancha"><svg viewBox="0 0 1280 800" fill="none" preserveAspectRatio="xMidYMid slice" stroke="currentColor" stroke-width="2.5"><rect x="40" y="40" width="1200" height="720" rx="20"/><line x1="640" y1="40" x2="640" y2="760"/><circle cx="640" cy="400" r="90"/><rect x="40" y="290" width="180" height="220"/><rect x="1060" y="290" width="180" height="220"/><path d="M220 290a110 110 0 0 1 0 220M1060 290a110 110 0 0 0 0 220"/></svg></div>
<header><div class="cab"><div class="logo"><svg class="i"><use href="#i-hoja"/></svg></div>
<div class="cab-txt"><h1>Datos guardados (simulador)</h1><p>Hojas simuladas en prueba-local/datos-prueba.json</p></div>
<a class="btn" href="/datos"><svg class="i"><use href="#i-rec"/></svg>Actualizar</a>
<button class="btn-ico" aria-label="Cambiar modo claro u oscuro" onclick="var o=document.documentElement.classList.toggle('dark');try{localStorage.setItem('poli_tema',o?'oscuro':'claro')}catch(e){}document.getElementById('it').setAttribute('href',o?'#i-sol':'#i-luna')"><svg class="i"><use id="it" href="#i-luna"/></svg></button></div>
<nav>${hojas.map(n => `<a href="#${ancla(n)}">${esc(n)} <span>${filasDe(n)}</span></a>`).join('')}</nav></header>
<script>document.getElementById('it').setAttribute('href',document.documentElement.classList.contains('dark')?'#i-sol':'#i-luna')</script>
<main><div class="aviso"><svg class="i" style="font-size:20px"><use href="#i-info"/></svg><span>Esto reemplaza a la Google Sheet mientras pruebas. Toca Actualizar para ver los cambios. Borra datos-prueba.json para empezar de cero.</span></div>`;
  for (const n of hojas) {
    const d = (estado.hojas[n] || []).filter(r => r && r.some(x => x !== '' && x != null));
    const [cab, ...filas] = d;
    h += `<section class="card" id="${ancla(n)}"><h2><svg class="i" style="color:var(--verde-osc)"><use href="#i-hoja"/></svg>${esc(n)} <small>${filas.length} filas</small></h2>`;
    h += !cab ? '<p class="sin">Hoja vacía.</p>' : '<div class="env"><table><thead><tr>' + cab.map(c => '<th>' + esc(val(c)) + '</th>').join('') + '</tr></thead><tbody>' +
      (filas.length ? filas.map(r => '<tr>' + cab.map((_, j) => '<td>' + esc(val(r[j])) + '</td>').join('') + '</tr>').join('') : '<tr><td class="sin" colspan="' + cab.length + '">Sin filas todavía.</td></tr>') +
      '</tbody></table></div>';
    h += '</section>';
  }
  return h + '</main></body></html>';
}

http.createServer((req, res) => {
  const u = new URL(req.url, URL_BASE);
  if (req.method === 'POST' && u.pathname.startsWith('/api/')) {
    const fn = u.pathname.slice(5);
    let cuerpo = '';
    req.on('data', c => cuerpo += c);
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');
      if (PUBLICAS.indexOf(fn) < 0) return res.end(JSON.stringify({ error: 'Función no permitida' }));
      try {
        ctx.__args = JSON.parse(cuerpo || '[]');
        const valor = vm.runInContext(fn + '.apply(null, __args)', ctx);
        guardar();
        res.end(JSON.stringify({ valor }));
      } catch (e) { res.end(JSON.stringify({ error: e.message })); }
    });
    return;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (u.pathname === '/datos') return res.end(tablaDatos());
  const p = Object.fromEntries(u.searchParams);
  const archivo = p.vista === 'panel' ? 'Panel' : (p.vista === 'qr' ? 'QR' : 'Index');
  res.end(plantilla(archivo, { espacio: String(p.e || '').toLowerCase(), kiosco: p.kiosco === '1', urlBase: URL_BASE, recinto: 'Polideportivo Municipal de Curarrehue' }));
}).listen(PUERTO, () => {
  console.log('Prueba local lista:');
  console.log('  Usuarios (gimnasio):   ' + URL_BASE + '?e=gimnasio');
  console.log('  Usuarios (musculación): ' + URL_BASE + '?e=musculacion');
  console.log('  Panel (clave prueba123): ' + URL_BASE + '?vista=panel');
  console.log('  Afiches QR:            ' + URL_BASE + '?vista=qr');
  console.log('  Ver datos guardados:   ' + URL_BASE + 'datos');
  console.log('Ctrl + C para detener. Borra prueba-local/datos-prueba.json para empezar de cero.');
});
