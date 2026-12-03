# Kora 2.0 — I8: ayudas contextuales de la calculadora

**Fecha:** 2026-12-01  
**Rama:** `feature/calculadora-comisiones`  
**Roadmap:** `docs/ROADMAP_COTIZACIONES_IA_MEJORAS_ITERATIVAS_2026-12-01.md`  
**Estado:** código y pruebas publicados en GitHub; pendiente ejecución de TypeScript/Vitest/build en el entorno local. No existe CI automático para esta rama.

## Objetivo

Incorporar un patrón de ayudas breves y consistentes (ícono `?`) junto a los títulos y encabezados de las secciones de cotización, que describa las **reglas implementadas de Kora**, no expectativas genéricas ni suposiciones sobre dotación o liderazgo.

Las ayudas no ejecutan funciones de negocio ni alteran los valores del formulario.

## Comportamiento y accesibilidad

- Componente reutilizable `QuotationHelpTooltip.tsx` y `QuotationHelpLabel`, con contenidos tipados por tema.
- El ícono `?` funciona con **hover**, **foco mediante Tab**, **clic o toque**; **Escape** y perder el foco cierran la ayuda. Fuera del foco, una pulsación fuera también la cierra.
- Botón accesible con `aria-label="Ayuda: ..."`, `aria-expanded`, `aria-describedby` y contenido con `role="tooltip"`.
- La información aparece en un **portal sobre el documento**, evitando el recorte provocado por el `overflow-x` de las grillas de equipos y tareas.
- Posicionamiento basado en dimensiones y viewport: mostrar debajo cuando cabe, encima cuando conviene; limitar tamaño y permitir desplazamiento vertical en pantalla estrecha.
- Ayudas disponibles incluso en cotizaciones de **solo lectura**, sin crear permisos adicionales ni botones de edición.
- Los mensajes explicativos están centralizados en `quotation-help-content.ts` para que puedan auditarse y actualizarse si cambia alguna fórmula.

## Tabla de ayudas y fuentes verificadas

| Área | Ayuda | Regla real |
|---|---|---|
| Equipos | Nº colaboradores | Dotación declarada en equipo; no se deduce automáticamente si incluye al líder. Las HH del perfil técnico se registran en la EDT y no se deben duplicar |
| Equipos | HH/sem, dedicación y capacidad | 40 HH semanales es referencia interna, no jornada legal; 20 HH equivalen a 50%; la dedicación manual no es un multiplicador extra |
| Equipos | Horas de equipo | En EDT se suman HH vigentes por WBS × perfil, aunque se aumenten o reduzcan colaboradores; las personas afectan calendario y carga |
| Equipos | Sobrecarga | Se analiza carga por semana/media semana y capacidad de equipo, incluidos picos por tramos que se solapan |
| Equipos | Perfiles sin mapear | Los perfiles de Gemini no son equipos Kora; pueden compartir equipos reales, sin duplicar HH |
| Fases | Fase 0 | HH históricas aprobadas de levantamiento: se cobran una sola vez, no se vuelven a planificar ni reescriben HH futuras |
| Fases | Semanas relativas | S1, S2... desde inicio previsto; no fechas calendarizadas, admite media semana |
| EDT | Actividad WBS × perfil | Cada fila representa el esfuerzo de un perfil; una misma WBS puede tener múltiples perfiles |
| EDT | Equipo, HH, descripción, Fija | Reasignación comercial, edición por perfil y protección de HH fijas |
| Resumen | Horas totales | HH cobrables = HH futuras + Fase 0 aprobada; la EDT operativa mantiene solo HH futuras |
| Resumen | Valor HH, Neto, Impuesto | Neto = HH cobrables × tarifa + costos de cobro único; IVA 19%, IGV 18% o exento; importes a cuatro decimales |
| Comercial | Licencias/costos | Los costos recurrentes mensual/anual no se incorporan automáticamente al neto; solo costo único |
| Comercial | Plan de pago | Los porcentajes deben sumar 100%; los tramos muestran su proporción del neto |
| IA | Aceptar propuesta IA | No equivale a aprobar el cliente ni traspasar proyectos |
| IA | Reserva | La reserva del artefacto Gemini se presenta aparte y no se agrega a HH cobrables de manera automática |
| Ciclo comercial | Traspasar | Requiere versión aprobada y reglas vigentes; el backend valida antes del traspaso |
| Exportación | Importar/Exportar | Exportar refleja versión guardada; importar XLSX corporativo de misma versión/revisión, con validación y preview. Aplicar sigue requiriendo guardar |

### Evidencia de código revisada para redactar los contenidos

- `apps/web/src/modules/estimation/components/quotation-team-capacity.ts`: referencia 40 HH/sem, fórmulas de carga/ocupación y comprobación de picos.
- `apps/api/src/modules/estimation/domain/quotation-math.ts`: suma de HH, Fase 0, importes, costos únicos e impuestos.
- `packages/contracts/src/estimation/quotation-edt-task-planning.ts`: identidades WBS×perfil, HH fijas, asignación y evidencia IA.
- `apps/web/src/modules/estimation/components/QuotationCommercialLifecycleCard.tsx`: diferenciación aceptación IA/envío/aprobación/traspaso.
- `apps/web/src/modules/estimation/lib/quotation-edt-roundtrip-import.ts`: identidad de revisión, validación estructural, vista previa y cambios atómicos.
- `apps/web/src/modules/estimation/components/quotation-team-weekly-plan.ts`: semanas referenciales y carga orientativa.

## Corrección de coherencia detectada al verificar las fórmulas

Durante esta iteración se detectó una discrepancia **preexistente**, no una regla nueva:

- La API (`quotation-math.ts`) y el editor de capacidad (`quotation-team-capacity-edit.ts`) calculan las HH de modo manual como `colaboradores × semanas × hoursPerWeek`. El porcentaje de dedicación es la representación de esa misma jornada: `20 HH/semana = 50 %`.
- Las vistas previas del resumen y del plan de pagos, además de algunos resúmenes y planillas exportadas, multiplicaban de nuevo por `dedicationPercent / 100`, haciendo que 20 HH/semana al 50 % se vieran como 10 HH en lugar de 20.
- **Ajuste aplicado:** se elimina ese multiplicador duplicado en `QuotationCommercialSummary.tsx`, `QuotationCommercialSections.tsx`, `quotation-export.ts` y `quotation-export-template.ts`. Esto no cambia el backend, la EDT IA ni las HH persistidas; **alinea lo que muestra y exporta la UI con las HH que el servidor ya calcula al guardar**.
- Se añadieron pruebas de regresión en `QuotationCommercialSummary.test.tsx`, `QuotationCommercialSections.test.tsx` y `quotation-export.test.ts`: 1 colaborador × 1 semana × 20 HH/sem al 50 % produce **20 HH**, no 10 HH, en resumen, pagos y Excel.

Esta corrección **sí puede cambiar cifras visibles/exportadas en cotizaciones manuales de dedicación inferior al 100 %**, porque antes estaban subestimadas en frontend. En ese caso se debe comparar con el valor persistido por la API; no interpretar la variación como una modificación de las reglas de cálculo.

## Archivos implementados

**Nuevos:**
- `apps/web/src/modules/estimation/components/quotation-help-content.ts`
- `apps/web/src/modules/estimation/components/QuotationHelpTooltip.tsx`
- `apps/web/src/modules/estimation/components/QuotationHelpTooltip.module.css`
- `apps/web/src/modules/estimation/components/QuotationHelpTooltip.test.tsx`

**Integraciones de vista:**
- `QuotationTeamsWorkspace.tsx`
- `QuotationPhaseWorkspace.tsx`
- `QuotationCommercialSummary.tsx`
- `QuotationCommercialSections.tsx`
- `QuotationCommercialLifecycleCard.tsx` y su CSS
- `QuotationPlanningAcceptanceCard.tsx`
- `QuotationAiReviewBanner.tsx`
- `QuotationWorkspacePage.tsx`
- `QuotationCommercialSummary.tsx`, `QuotationCommercialSections.tsx`, `quotation-export.ts` y `quotation-export-template.ts` incluyen además la corrección de la doble aplicación de dedicación en modo manual.

**Tests ampliados:** `QuotationTeamsWorkspace.test.tsx`, `QuotationPhaseWorkspace.test.tsx`, `QuotationCommercialSummary.test.tsx`, `QuotationCommercialSections.test.tsx`, `QuotationCommercialLifecycleCard.test.tsx`, `QuotationAiReviewBanner.test.tsx`.

## Matriz de validación manual

1. En **Por equipo**, usar Tab hasta la ayuda de «Nº colab.»; muestra el texto, sin tocar el valor ni incluir líderes automáticamente. Escape la cierra.
2. En **HH/sem reales**, confirmar que no se describan como horas contratadas o calendario legal: son carga media por persona de EDT; la referencia es 40 HH/sem.
3. Comprobar en la grilla que hover y foco abren ayudas; desplazarse horizontalmente y verificar que el panel no quede cortado.
4. Con pantalla móvil o ancho reducido, tocar `?`, leer el contenido, cerrarlo tocando fuera; no debe tapar permanentemente inputs ni desbordar el viewport.
5. En Fase 0, leer ayuda sin que aparezca un campo editable; confirmar que no se suman esas HH a las tareas EDT.
6. Abrir una actividad con dos perfiles; comprobar ayudas de «Tarea», «HH», «Descripción detallada», «Equipo» y «Fija».
7. En el Roadmap, leer «Semanas relativas»: las marcas no se interpretan como fechas contractuales.
8. En el resumen, leer «Horas totales del proyecto», «Neto» y «Total con IVA/IGV» y comprobar que el importe no cambia al abrir/cerrar la ayuda.
9. En costos, validar que un costo mensual no se prometa como incluido en neto y que solo el cobro único se suma.
10. En pagos, validar que la ayuda exija la suma 100% y no modifique el porcentaje registrado.
11. En la propuesta IA, la ayuda de «Usar tal cual» distingue revisión IA de aprobación del cliente.
12. En versión aprobada, la ayuda de «Traspasar al proyecto» describe condiciones sin disparar traspaso. Verificar versión traspasada: no habilita acciones.
13. En Exportar/Importar, la ayuda distingue descarga desde versión guardada y validación de XLSX de la misma revisión.
14. Verificar con lector de pantalla: la ayuda tiene un nombre propio, texto asociado mediante `aria-describedby` cuando está abierta y no bloquea el uso de controles contiguos.
15. Recorrer casos en `Por equipo` y `Por fases y módulos`, con y sin EDT, y en una versión solo lectura: no cambia la funcionalidad previa.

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
pnpm --filter @kora/web exec vitest run src/modules/estimation/components/QuotationHelpTooltip.test.tsx src/modules/estimation/components/QuotationTeamsWorkspace.test.tsx src/modules/estimation/components/QuotationPhaseWorkspace.test.tsx src/modules/estimation/components/QuotationCommercialSummary.test.tsx src/modules/estimation/components/QuotationCommercialSections.test.tsx src/modules/estimation/components/QuotationCommercialLifecycleCard.test.tsx src/modules/estimation/components/QuotationAiReviewBanner.test.tsx
pnpm --filter "@kora/web..." build
```

**Despliegue:** frontend únicamente; **sin migración SQL ni cambios de API**. No requiere actualización de contratos. El contenido se fundamenta en las reglas vigentes y debe revisarse si cambia una fórmula de backend.

**Advertencia de validación:** no se ejecutaron comandos `pnpm` desde el conector GitHub en esta sesión ni hubo workflow CI automático registrado; el estado de los tests es pendiente hasta validación local.
