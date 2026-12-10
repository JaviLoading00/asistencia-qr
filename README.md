# Asistencia con QR · Polideportivo

Sistema de control de asistencia para talleres deportivos municipales. Los participantes escanean un código QR en el recinto, se identifican con su RUT y marcan su asistencia desde el celular en segundos. Los encargados ven la asistencia del día, reportes y alertas en un panel protegido con clave.

Funciona sobre **Google Apps Script + Google Sheets**: no necesita servidor propio, no tiene costo y los datos quedan en una planilla que el recinto ya sabe usar.

> Proyecto desarrollado para el Polideportivo Municipal de Curarrehue (Chile). Este repositorio es una versión de portafolio: no contiene datos reales; los nombres y RUT de las capturas son ficticios.

## Capturas

| Elegir taller (claro) | Elegir taller (oscuro) | Asistencia guardada |
| --- | --- | --- |
| ![Elegir taller, modo claro](docs/capturas/celular-talleres-claro.png) | ![Elegir taller, modo oscuro](docs/capturas/celular-talleres-oscuro.png) | ![Asistencia guardada](docs/capturas/celular-guardada-claro.png) |

| Ingresar RUT | Registro (una sola vez) | Ya estaba marcado |
| --- | --- | --- |
| ![Ingresar RUT](docs/capturas/celular-rut.png) | ![Registro](docs/capturas/celular-registro.png) | ![Ya estabas marcado hoy](docs/capturas/celular-ya-marcado.png) |

| Aviso de privacidad | Cargando | Conexión lenta |
| --- | --- | --- |
| ![Aviso de privacidad en el registro](docs/capturas/celular-aviso-privacidad.png) | ![Animación de carga](docs/capturas/celular-cargando.png) | ![Aviso de conexión lenta](docs/capturas/celular-conexion-lenta.png) |

**Panel de encargados**

![Panel, asistencia del día](docs/capturas/panel-dia-claro.png)
![Ventana para confirmar antes de eliminar](docs/capturas/panel-confirmar-eliminar.png)
![Ventana de error en modo oscuro](docs/capturas/panel-error-oscuro.png)
![Panel, reportes en modo oscuro](docs/capturas/panel-reportes-oscuro.png)

## Funcionalidades

**Participantes (celular)**
- Un QR por espacio (gimnasio, sala de musculación) que muestra primero los talleres de ese espacio.
- Identificación por RUT con validación del dígito verificador (en el navegador y en el servidor).
- Registro único: nombre, fecha de nacimiento, género, sector y teléfono opcional. El teléfono recuerda el RUT para las siguientes visitas.
- Aviso de privacidad en el registro: para qué se usan los datos y quién los ve.
- Animación de carga mientras espera al servidor, con un aviso si la conexión está lenta.
- "Asistencia guardada" solo aparece cuando el servidor confirma que se guardó; si no hay conexión, se avisa claramente que no quedó registrada.
- Evita marcas dobles del mismo taller en el mismo día.
- Modo recepción (`?kiosco=1`) para un equipo compartido: no recuerda el RUT y vuelve al inicio solo.
- Modo claro y oscuro (sigue al teléfono o se cambia con un botón).

**Encargados (panel con clave, `?vista=panel`)**
- Asistencia del día, con opción de eliminar un registro equivocado.
- Reportes por rango de fechas: totales, personas distintas, por taller (con gráfico), sector, grupo etario, género y espacio. Se pueden guardar como hoja en la planilla.
- Alertas de personas que no vienen hace más de 30 días.
- Marcar asistencia a mano para quien no tiene teléfono.
- Corregir o eliminar el registro de una persona; cada cambio queda anotado en la hoja "Cambios".
- Ventanas propias para confirmar, avisar errores (con "Intentar otra vez") y éxitos, en lugar de las alertas del navegador. Accesibles con teclado: Esc cierra y el foco parte en "Cancelar".
- Descargar la planilla en Excel e imprimir los afiches QR (`?vista=qr`).
- Respaldo semanal automático en Google Drive.

## Tecnología y decisiones de diseño

- **Google Apps Script** (`Codigo.gs`) como backend y `HtmlService` para las páginas.
- **Google Sheets** como base de datos, con `LockService` para que dos personas marcando al mismo tiempo no se pisen.
- La clave del panel se guarda en *Script Properties*, nunca en el código.
- Afiches QR generados en el propio navegador, sin depender de servicios externos.
- Interfaz en HTML, CSS y JavaScript sin frameworks: el diseño se creó con Google Stitch y se implementó con CSS propio, íconos SVG en línea y la fuente Inter, para que cargue rápido incluso con mala señal. Ver [docs/sistema-de-diseno.md](docs/sistema-de-diseno.md).
- Simulador local en Node.js (`prueba-local/servidor.js`) que ejecuta el mismo `Codigo.gs` reemplazando Google Sheets por un archivo JSON.

## Estructura

```
Codigo.gs                 Lógica del servidor (Apps Script)
Index.html                Página de asistencia para el celular
Panel.html                Panel de encargados
QR.html                   Afiches QR para imprimir
prueba-local/servidor.js  Simulador local, sin Google
docs/                     Capturas y sistema de diseño
```

## Probar en tu computador (sin Google)

Necesitas [Node.js](https://nodejs.org) 18 o superior.

```bash
node prueba-local/servidor.js
```

Luego abre:

| Página | Dirección |
| --- | --- |
| Asistencia, gimnasio | http://localhost:3000/?e=gimnasio |
| Asistencia, sala de musculación | http://localhost:3000/?e=musculacion |
| Modo recepción | http://localhost:3000/?kiosco=1 |
| Panel (clave de prueba `prueba123`) | http://localhost:3000/?vista=panel |
| Afiches QR | http://localhost:3000/?vista=qr |
| Datos guardados (hojas simuladas) | http://localhost:3000/datos |

RUT de prueba válidos: `11.111.111-1`, `12.345.678-5`, `22.222.222-2`.
Los datos se guardan en `prueba-local/datos-prueba.json` (ignorado por git); bórralo para empezar de cero.

## Instalar en Google

1. Crea una Google Sheet nueva en la cuenta del recinto.
2. Abre **Extensiones → Apps Script**.
3. Pega `Codigo.gs` en `Código.gs` y crea tres archivos HTML llamados `Index`, `Panel` y `QR` con el contenido de cada `.html`.
4. Ejecuta la función `configurar` (o, desde la planilla, menú **Asistencia → 1. Configurar sistema**). Crea las hojas, pide la clave del panel y programa el respaldo semanal.
5. **Implementar → Nueva implementación → Aplicación web**: ejecutar como *yo*, acceso *cualquier persona*.
6. Abre la URL con `?vista=qr`, imprime los afiches y pégalos en cada espacio.

Los talleres, sectores y espacios se editan directamente en sus hojas de la planilla.

## Créditos

- Diseño visual generado con Google Stitch e implementado a mano.
- Animación de carga basada en [Loader de jeremyssocial (nr.bln)](https://uiverse.io/jeremyssocial/ugly-bullfrog-62) en Uiverse.io, licencia MIT, adaptada a los colores del proyecto.
- Generación de códigos QR con [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) de Kazuhiko Arase, licencia MIT (incluido en `QR.html`).
- Fuente [Inter](https://rsms.me/inter/), licencia SIL Open Font License.

## Licencia

[MIT](LICENSE). Los componentes de terceros mantienen sus propias licencias MIT, indicadas en el código.
