---
name: "Polideportivo Curarrehue — Sistema de Diseño"
description: "Sistema de diseño minimalista y deportivo para el control de asistencia del Polideportivo Municipal de Curarrehue, con soporte nativo para modo claro y modo oscuro."
---

## Overview

Sistema de diseño limpio, moderno y de alta legibilidad pensado para uso rápido en terreno desde celular (mobile-first) por participantes que registran su asistencia en segundos, y en escritorio para encargados que gestionan talleres, reportes y registros diarios. Combina mucho espacio en blanco, tarjetas redondeadas suaves y una identidad deportiva sutil mediante líneas de cancha tenues en el fondo, íconos lineales por taller y el verde cancha como color principal de acción y confirmación.

## Colors

La paleta es intencionalmente sobria y sin estridencias, con alto contraste tanto en modo claro como en modo oscuro:

- **Verde cancha (`verde-cancha` / `primary`):** Color principal de marca, botones de acción primaria y estado de confirmación ("Asistencia guardada").
- **Acento gráfico (`accent-chart`):** Azul `#38BDF8` reservado exclusivamente para gráficos y visualizaciones de datos en el panel de encargados.
- **Error / alerta (`error`):** Rojo suave `#F87171` para validaciones, alertas de asistencia y estados de error.
- **Superficies y texto:** Modo claro sobre `#F8FAFC` con tarjetas blancas `#FFFFFF` y texto `#0F172A`; modo oscuro sobre azul noche `#0F172A` con tarjetas `#1E293B` y texto `#E2E8F0`.

```yaml
colors:
  verde-cancha: "#22C55E"
  on-verde-cancha: "#002109"
  verde-cancha-container: "#C5FFC9"
  on-verde-cancha-container: "#002109"
  accent-chart: "#38BDF8"
  on-accent-chart: "#001E2C"
  error: "#F87171"
  on-error: "#410006"
  error-container: "#FFDAD8"
  on-error-container: "#410006"
  light:
    primary: "#22C55E"
    on-primary: "#002109"
    primary-container: "#E6F5E2"
    on-primary-container: "#003915"
    surface: "#F8FAFC"
    surface-container-low: "#F1F5F9"
    surface-container: "#FFFFFF"
    surface-container-high: "#E2E8F0"
    on-surface: "#0F172A"
    on-surface-variant: "#3F465C"
    outline: "#8990A8"
    outline-variant: "#CBD5E1"
  dark:
    primary: "#22C55E"
    on-primary: "#002109"
    primary-container: "#003915"
    on-primary-container: "#C5FFC9"
    surface: "#0F172A"
    surface-container-low: "#131B2E"
    surface-container: "#1E293B"
    surface-container-high: "#283044"
    on-surface: "#E2E8F0"
    on-surface-variant: "#A3ABC4"
    outline: "#6F778E"
    outline-variant: "#334155"
```

## Typography

Toda la interfaz utiliza **Inter** para garantizar máxima legibilidad en pantallas móviles pequeñas, formularios de entrada rápida y tablas del panel de encargados. Los números, horarios, fechas y contadores usan `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

En celular (mobile-first, 390px) el contenido vive centrado en una columna fluida con márgenes generosos (`16px` a `20px`) y botones táctiles amplios (mínimo `48px`–`56px` de alto). En escritorio (`1280px`) el panel de encargados usa un contenedor centrado de ancho máximo `1200px` con grilla de 12 columnas y amplio espacio en blanco alrededor de tarjetas y tablas.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 20px
```

## Elevation & Depth

Jerarquía limpia mediante capas tonales y bordes sutiles de 1px (`outline-variant`) en lugar de sombras pesadas. En modo claro las tarjetas blancas `#FFFFFF` flotan suavemente sobre `#F8FAFC` con una sombra ambiental mínima; en modo oscuro las tarjetas `#1E293B` se distinguen del fondo `#0F172A` por contraste tonal y borde sutil `#334155`. El fondo incorpora un patrón SVG/CSS extremadamente tenue de líneas de cancha deportiva (opacidad 3–4%) que aporta identidad sin competir con el contenido.

## Shapes

Esquinas redondeadas generosas y consistentes para transmitir cercanía y claridad táctil: tarjetas principales en `16px` (`lg`), tarjetas de taller y botones grandes en `12px` (`md`), campos de texto en `12px` (`md`) y píldoras/pestañas en `9999px` (`full`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transiciones rápidas y precisas (`150ms` para cambios de estado en botones y selección de talleres; `220ms` para entrada de banners de confirmación o cambio de pestañas). Sin animaciones continuas ni efectos llamativos.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tono:** Cercano, directo y claro en español de Chile ("Hola, Camila", "¿A qué taller viniste hoy?", "Marcar asistencia", "Asistencia guardada", "No soy yo / usar otro RUT").
- **Mayúsculas:** Tipo oración (*sentence case*) en títulos, botones, pestañas y etiquetas.
- **Formato de datos:** Fechas en formato chileno `DD-MM-AAAA` o `DD / MM / AAAA`, horarios en `HH:MM hrs`, RUT con puntos y guión (`12.345.678-5`).
- **Estados vacíos y errores:** Mensajes breves y accionables, sin tecnicismos.

## Implementación

El diseño se generó con Google Stitch y se implementó a mano con CSS propio (variables CSS para claro/oscuro), íconos SVG en línea y la fuente Inter, sin Tailwind ni otras dependencias, para que cargue rápido en Apps Script y con mala señal.
