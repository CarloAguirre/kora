# Kora 2.0 — I5: semanas en la cabecera del Roadmap preliminar

**Fecha:** 2026-12-01  
**Rama:** `feature/calculadora-comisiones`  
**Roadmap:** `docs/ROADMAP_COTIZACIONES_IA_MEJORAS_ITERATIVAS_2026-12-01.md`  
**Estado:** cambio de frontend implementado en la rama; pendiente ejecutar validaciones locales (esta rama no registra CI automático).

## Necesidad y hallazgo

La sección inferior «Roadmap preliminar», dentro del editor de cotización antes de traspasar al proyecto, ya dibujaba la barra de cada fase a partir de:
- desplazamiento = `(startWeek - 1) / maxWeek * 100` %;
- anchura = `durationWeeks / maxWeek * 100` %;
- horizonte = `max(startWeek + durationWeeks - 1)`.

Sin embargo el eje **solo mostraba «Semana 1» y «Semana N»**, lo que dificultaba identificar a qué semana correspondía el inicio, la duración y el fin de cada fase, particularmente tras replanificar equipos o mover fases.

## Solución

- Nueva fila de cabecera **Fase | S1 S2 S3…** antes de las barras, con etiquetas `Sx` y título accesible `Semana x`.
- Marcas y líneas guía debajo de cada semana etiquetada, calculadas con **el mismo origen y denominador que la barra**. No se inventan fechas de calendario ni se cambia el cronograma.
- Para hasta 12 semanas se muestra **cada semana**; para horizontes largos se aplica una escala adaptable:
  - 13–24 semanas: saltos de 2
  - 25–52: saltos de 4
  - 53–104: saltos de 8
  - 105–208: saltos de 16
  - 209–416: saltos de 32
  - 417–520: saltos de 52
  - La **primera y última semana** siempre se identifican, evitando la superposición de dos etiquetas contiguas al final.
- Si el último tramo contiene media semana (p. ej. 3,5), el eje muestra S4 como **semana parcialmente ocupada**; no redondea ni estira la barra.
- En anchos estrechos, el timeline tiene un lienzo mínimo desplazable horizontalmente con teclado y puntero; encabezado y barras se desplazan **juntos**, sin perder su alineación.
- Al editar inicio o duración de fases, las marcas cambian automáticamente junto con el resto del roadmap. Se conserva la representación de segmentos por equipo y sus colores anteriores.
- Se mantiene el texto descriptivo de cada barra y la fuente original Gemini.

## Archivos

- **Nuevo**: `apps/web/src/modules/estimation/components/quotation-roadmap-weeks.ts` para calcular marcas y posiciones en porcentaje.
- **Nuevo**: `apps/web/src/modules/estimation/components/quotation-roadmap-weeks.test.ts` con cobertura de semanas completas, media semana, 24 y 520 semanas.
- **Editado**: `apps/web/src/modules/estimation/components/QuotationPhaseWorkspace.tsx` agrega cabecera y líneas de referencia.
- **Editado**: `apps/web/src/modules/estimation/components/QuotationPhaseWorkspace.module.css` adapta rejilla, scroll y etiquetas responsivas.
- **Editado**: `apps/web/src/modules/estimation/components/QuotationPhaseWorkspace.test.tsx` comprueba la cabecera, barra S3–S6, media semana y replanificación.

## Matriz de aceptación manual

1. Una cotización con fases que abarcan semanas 1–6 muestra `S1` a `S6` en el encabezado.
2. Una fase iniciada en **S3** y que dura **4 semanas** empieza exactamente bajo S3 y termina al concluir S6. Las marcas y barras comparten la misma escala.
3. Cambiar duración de una fase (ej. de 6 a 3 semanas) actualiza el horizonte y el encabezado, sin tener que cerrar/reabrir.
4. Una fase iniciada en S3 con duración 1,5 semanas muestra S4 como ocupación parcial, sin alterar el ancho real de su barra.
5. En proyectos largos, por ejemplo 52 o 520 semanas, se muestran intervalos espaciados e identificaciones de primera y última semana, sin dibujar cientos de etiquetas.
6. Reducir la ventana del navegador permite desplazamiento horizontal dentro del Roadmap preliminar, con el encabezado y las barras moviéndose juntos.
7. No se modifican HH, capacidad, Fase 0, roles, importaciones/exportaciones, estados comerciales, ni fechas contractuales.

## Integración y validación — PowerShell

```powershell
cd C:\Users\carlo\Desktop\a\kora2.0
git status --short
git fetch kora
git switch feature/calculadora-comisiones
git merge --ff-only kora/feature/calculadora-comisiones
git rev-parse --short HEAD
git status --short

pnpm --filter @kora/contracts build
pnpm --filter @kora/web typecheck
pnpm --filter @kora/web exec vitest run src/modules/estimation/components/quotation-roadmap-weeks.test.ts src/modules/estimation/components/QuotationPhaseWorkspace.test.tsx
pnpm --filter "@kora/web..." build
```

**Impacto de despliegue:** únicamente frontend. **No** requiere migraciones ni cambios de API. No altera el valor comercial de la cotización.
