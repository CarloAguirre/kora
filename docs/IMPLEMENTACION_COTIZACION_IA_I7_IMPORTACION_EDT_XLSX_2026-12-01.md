# Kora 2.0 — I7: importación de Excel EDT consolidado (round-trip)

**Fecha:** 2026-12-01  
**Rama:** `feature/calculadora-comisiones`  
**Roadmap:** `docs/ROADMAP_COTIZACIONES_IA_MEJORAS_ITERATIVAS_2026-12-01.md`  
**Estado:** implementación y pruebas publicadas, pendientes de ejecución local. La rama no registra CI automático.

## Objetivo

Una persona exporta el **Excel EDT consolidado con formato corporativo** de una versión de cotización IA, ajusta la EDT en el archivo y lo importa **a la misma versión y revisión**. Antes de aplicar, Kora calcula y muestra las diferencias. El resultado pasa a ser **una única edición del borrador**, reversible con Deshacer, y se persiste solamente mediante **Guardar ajustes**.

Este importador no es el importador simple «Tareas por fase» de cuatro columnas. Ese flujo sigue funcionando por separado.

## Flujo

1. Abrir una **cotización IA en borrador editable** y guardar los cambios actuales. No puede existir edición sin guardar ni Fase 0 aprobada pendiente de sincronizar.
2. Hacer clic en **Exportar → Excel (.xlsx)**. Esta exportación desde I7 incluye identidad de formato, versión, revisión y estructura **en nombres definidos ocultos del libro OOXML**; no añade nuevas hojas ni altera el formato corporativo.
3. Abrir el archivo exportado en Excel y modificar solo los campos permitidos en **EDT_Detalle**. Conservar todas las hojas, la fila de encabezados y los campos estructurales.
4. Pulsar **Importar EDT (.xlsx)** junto a Exportar y elegir ese mismo XLSX editado.
5. El cliente comprueba identidad, formato, versión/revisión, esquema de columnas, tareas WBS × perfil, filas, horas y viabilidad comercial. **Si alguna comprobación falla, no se modifica ninguna tarea ni el formulario.**
6. Kora muestra la vista previa con **antes/después por actividad y perfil**, y totales agrupados por tipo de cambio. Cancelar no modifica nada.
7. **Aplicar cambios al borrador** incorpora la EDT completa en una sola acción del historial I6. Puedes revisar, Deshacer/Rehacer o **Guardar ajustes**. Guardar ejecuta nuevamente validaciones locales y API. No hay autoaprobación ni traspaso.

## Columnas de EDT_Detalle

**Encabezados:** fila 4. **Primera actividad:** fila 5. La hoja tiene 16 columnas.

| Columna | Contenido | Importación |
|---|---|---|
| A | WBS | Identificador inmutable, no renombrar |
| B | Tramo/código fase | Inmutable |
| C | Fase | Inmutable |
| D | Módulo | Inmutable |
| E | Submódulo | Inmutable |
| F | Actividad / entregable | **Editable**, 1–300 caracteres |
| G | Fuente/referencia | Inmutable |
| H | Perfil | Inmutable, identifica WBS × perfil |
| I | Equipo Kora | **Editable** solo entre equipos ya incluidos y con nombres unívocos en la cotización |
| J:N | HH por perfil | **Editable** en la columna del perfil de esa fila; las demás deben permanecer en cero |
| O | HH base | **Editable**, debe conciliar con J:N |
| P | Descripción específica | **Editable**, hasta 4.000 caracteres, vacía permitida |

**HH:** acepta valores positivos hasta 1.000.000 y dos decimales. Puede modificarse O o la columna de perfil J:N. Si se modifican ambas, deben tener el **mismo valor**. Una tarea marcada Fija no puede tener HH modificadas desde Excel: hay que desmarcarla primero en la UI.

**Eliminar una actividad:** borrar todas las filas que compartan una misma WBS. Si la actividad participa con dos perfiles, hay que eliminar sus dos filas. Para una actividad Gemini se aplica una **exclusión comercial** sin borrar su evidencia original; para una tarea manual `KT-` se elimina solo el registro comercial.

**Sin tareas nuevas desde este importador:** una fila con WBS nuevo, un perfil nuevo, columna extra, hoja extra, cambio de código de tramo, cambio de módulo o reordenación de columnas invalida el archivo. Para añadir tareas utiliza **+ Agregar tarea** de la calculadora y luego exporta otra vez. Reordenar filas existentes sin modificar su WBS/perfil está permitido.

**Información fuera de EDT_Detalle:** el importador no incorpora cambios de moneda, precio, pagos, dotación, fechas o supuestos efectuados en otras hojas. Esas cifras de Excel son informativas y deben cambiarse en Kora. Las hojas no pueden eliminarse ni añadirse.

## Seguridad y coherencia

- El XLSX debe provenir de la exportación **posterior a I7**. Los archivos históricos previos no contienen metadatos de revisión; se rechazan con una instrucción de reexportar.
- Se exige que el ID de versión y la revisión coincidan con el borrador activo y que la estructura actual de asignaciones WBS×perfil coincida con la que se exportó. Un checksum corto de estructura detecta desajustes **accidentales**; **no es una firma de seguridad** y nunca reemplaza permisos ni validación del backend.
- Todas las hojas esperadas deben existir; se rechazan hojas extra o faltantes. Se rechazan encabezados modificados, celdas con fórmulas, tareas o perfiles desconocidos, duplicados, perfiles parcialmente eliminados, valores incoherentes o EDT vacía.
- Se rechazan formatos distintos de `.xlsx` y archivos vacíos o mayores de **10 MB**; se limitan las filas y se comprueban las celdas reales para evitar que el rango heredado del formato corporativo oculte actividad.
- El motor proyecta y valida las ediciones en **memoria**; si una actividad deja sin capacidad a una fase/equipo, se rechaza toda la importación.
- El snapshot de Gemini `aiPoc.edt` permanece inmutable y las HH de Fase 0 no se mezclan con la EDT futura.
- El botón requiere permisos vigentes y borrador editable. Enviadas, aprobadas, traspasadas y cotizaciones manuales no habilitan esta importación.
- La vista previa se invalida al cambiar revisión, versión o borrador. La API valida revisión, datos y permisos cuando se pulsa Guardar ajustes.
- El exportador corporativo actualiza además el elemento OOXML `dimension` de cada hoja, de modo que nuevas tareas más allá de las filas de la plantilla original puedan leerse sin truncamiento.

## Archivos intervenidos

- `apps/web/src/modules/estimation/lib/quotation-excel-roundtrip-layout.ts`: esquema único, encabezados, rol/columna e identidad de estructura.
- `apps/web/src/modules/estimation/lib/quotation-export-template.ts`: metadatos de revisión con nombres definidos ocultos, lista canónica de hojas, tamaño real del rango OOXML de las hojas.
- `apps/web/src/modules/estimation/lib/quotation-edt-roundtrip-import.ts`: lectura XLSX, validaciones estrictas, diff y cálculo de borrador completo.
- `apps/web/src/modules/estimation/components/QuotationEdtImportPreviewDialog.tsx` y CSS: comparación antes/después.
- `apps/web/src/modules/estimation/pages/QuotationWorkspacePage.tsx` y CSS: Importar junto a Exportar, input de archivo, lectura, preview y aplicación como una única edición.
- Tests: `quotation-edt-roundtrip-import.test.ts`, `QuotationEdtImportPreviewDialog.test.tsx`, `QuotationWorkspacePage.edt-import.test.ts`, ampliación de `quotation-export.test.ts`.

## Matriz de aceptación

1. Exportar una cotización IA **guardada** y reimportar el mismo Excel sin cambios: «No se detectaron diferencias», no se habilita Aplicar.
2. Cambiar descripción P de una fila QA, nombre F de Desarrollo y HH O en una actividad: vista previa con tres cambios, aplicar y guardar. Recargar y verificar que persisten.
3. Cambiar HH exclusivamente en la columna de perfil J:N: se detecta; cambiar J:N y O a valores contradictorios: se rechaza.
4. Eliminar **todas** las filas de una WBS Gemini con dos perfiles: se excluye la actividad comercial, pero `aiPoc.edt` conserva su evidencia. Eliminar solo un perfil: se rechaza.
5. Eliminar una tarea comercial `KT-`: desaparece de la cotización, no altera Gemini.
6. Cambiar Equipo Kora I a uno de la cotización: se reasigna la tarea y se valida su capacidad. Nombre desconocido: se rechaza.
7. Quitar `Resumen`, `Tramos` u otra hoja; alterar encabezado de `EDT_Detalle` o añadir columnas: se rechaza todo, sin cambios locales.
8. Usar un Excel de la revisión 3 cuando la versión ya está en revisión 4: se rechaza, informando que debe reexportarse.
9. Usar Excel anterior a I7: se rechaza al faltar identidad oculta. Volver a exportar desde la versión actual permite importar.
10. Añadir una WBS falsa, duplicar WBS×perfil, borrar solo A pero dejar datos, insertar fórmulas o exceder decimales: se rechaza sin modificaciones parciales.
11. Revisar las diferencias, pulsar Cancelar: no se modifica el borrador. Pulsar Aplicar y luego Deshacer: vuelve exactamente a la EDT anterior, incluyendo HH, equipos y descripciones.
12. Cambiar HH hasta exceder capacidad: se rechaza el archivo por capacidad antes de mostrar un preview aplicable.
13. Aplicar y pulsar Guardar ajustes; recargar, exportar nuevamente y confirmar que el nuevo XLSX refleja las ediciones comerciales.
14. Verificar que versiones cerradas no permiten importación y que el botón de exportación PPTX sigue funcionando.

## Integración local (PowerShell)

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
pnpm --filter @kora/web exec vitest run src/modules/estimation/lib/quotation-edt-roundtrip-import.test.ts src/modules/estimation/components/QuotationEdtImportPreviewDialog.test.tsx src/modules/estimation/pages/QuotationWorkspacePage.edt-import.test.ts src/modules/estimation/lib/quotation-export.test.ts
pnpm --filter @kora/web exec vitest run src/modules/estimation/lib/quotation-edit-history.test.ts
pnpm --filter "@kora/web..." build
```

**Despliegue:** frontend únicamente; sin migración SQL ni nuevo endpoint/API. Al importar y guardar se usan los contratos y la API existentes. El Excel **debe reexportarse** desde la nueva versión del frontend para incluir metadatos de revisión.

**Nota de ejecución:** esta sesión permitió auditar, modificar y publicar el repositorio, pero no ejecutar pnpm dentro del monorepo ni verificar una ejecución automática de CI. No considerar las pruebas aprobadas hasta ejecutar los comandos anteriores.
