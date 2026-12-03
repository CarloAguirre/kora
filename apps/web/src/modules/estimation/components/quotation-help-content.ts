/**
 * Descripciones basadas en los cálculos reales de Kora:
 * quotation-team-capacity.ts, quotation-math.ts, quotation-edt-task-planning.ts,
 * quotation-commercial-blockers.ts y el lifecycle de cotizaciones.
 *
 * No son ayudas normativas ni prometen asignación real de personas.
 */
export const quotationHelp = {
  teams: {
    title: 'Equipos de Kora',
    body: 'Selecciona equipos reales del catálogo. Los perfiles de Gemini pueden compartir un mismo equipo; sus HH se agrupan sin duplicar tareas ni crear equipos nuevos.',
  },
  collaborators: {
    title: 'Número de colaboradores',
    body: 'Es la dotación indicada para este equipo. No añade automáticamente un líder ni permite deducir si está incluido: verifica cómo se contabiliza su participación. En EDT IA, cambiar personas replanifica semanas y carga por persona, pero conserva las HH de cada tarea.',
  },
  unit: {
    title: 'Unidad de duración',
    body: 'Permite visualizar días o semanas en cotizaciones manuales. Kora usa 5 días por semana para convertir la duración; cambiar unidad no debe alterar el tiempo efectivo.',
  },
  duration: {
    title: 'Duración del equipo',
    body: 'En cotizaciones manuales determina las semanas o días de cálculo. Con EDT IA, el calendario se deriva de fases y tareas; cambiar duración propone un plazo que Kora debe verificar antes de aplicarlo.',
  },
  weeklyHours: {
    title: 'HH semanales',
    body: 'En estimaciones manuales es la jornada de cálculo por colaborador. La referencia de Kora es 40 HH por semana por persona, no una afirmación sobre jornada legal. En EDT IA se muestra la carga promedio real: HH del equipo ÷ colaboradores ÷ semanas.',
  },
  dedication: {
    title: 'Dedicación porcentual',
    body: 'En modo manual refleja la proporción de HH semanales frente a la referencia de 40 HH: 20 HH/sem = 50 %. No se multiplica otra vez al calcular el esfuerzo. En EDT IA indica ocupación media, no disponibilidad ni distribución nominal.',
  },
  capacity: {
    title: 'Capacidad y sobrecarga',
    body: 'Kora contrasta las HH de tareas por semana y media semana con la capacidad configurada por colaborador. Una media baja no descarta picos por fases simultáneas. La alerta orienta la revisión; no reduce automáticamente el esfuerzo.',
  },
  teamHours: {
    title: 'Horas del equipo',
    body: 'En EDT IA suman las HH vigentes de sus asignaciones WBS × perfil, incluidas las modificaciones comerciales. En modo fases manual se suman desde sus fases; no se generan HH adicionales por cambiar el número de personas.',
  },
  roleMapping: {
    title: 'Perfiles IA y equipos',
    body: 'Un perfil propuesto por Gemini no equivale a un equipo de Kora. Debes asociarlo a un equipo activo antes de distribuir comercialmente sus tareas; varios perfiles pueden compartir equipo y mantienen sus HH propias.',
  },
  phases: {
    title: 'Fases y módulos',
    body: 'La EDT agrupa tareas por tramo, actividad WBS y perfil. Las semanas y horas mostradas son la planificación comercial vigente; editar su distribución no modifica el artefacto original de Gemini.',
  },
  phaseZero: {
    title: 'Fase 0: levantamiento aprobado',
    body: 'Son HH reales aprobadas de prospecto y levantamiento. Se cobran una sola vez junto al esfuerzo futuro, pero no se agregan a las HH que deben ejecutarse ni se vuelven a planificar. Si cambian, guarda una nueva revisión comercial.',
  },
  relativeWeeks: {
    title: 'Semanas relativas',
    body: 'S1, S2 y siguientes se cuentan desde el inicio previsto del proyecto. No son fechas de calendario; las barras respetan comienzos y duraciones, incluso medias semanas. El traspaso al proyecto fija el plan operativo.',
  },
  tasks: {
    title: 'Actividad WBS × perfil',
    body: 'Una actividad WBS puede involucrar varios perfiles. Cada fila representa las HH de un perfil en esa actividad; sumarlas una sola vez por WBS × perfil evita duplicar esfuerzo.',
  },
  taskDescription: {
    title: 'Descripción de tarea',
    body: 'La descripción específica por perfil se puede editar en el borrador. Kora conserva aparte el texto original de Gemini para trazabilidad y exporta el texto comercial vigente.',
  },
  taskTeam: {
    title: 'Equipo asignado a tarea',
    body: 'Selecciona el equipo de Kora que ejecutará las HH de ese perfil. Cambiar equipo mueve su carga comercial sin convertir al perfil IA en un equipo nuevo.',
  },
  taskHours: {
    title: 'HH de la tarea',
    body: 'Es el esfuerzo comercial vigente de esta asignación WBS × perfil. El cambio se contabiliza en el total de la EDT y del equipo; una redistribución respeta las tareas marcadas Fija.',
  },
  fixed: {
    title: 'Tarea fija',
    body: 'Al marcar Fija, las HH de esa asignación no pueden editarse ni ajustarse mediante redistribución. Debes desmarcarla antes de modificar su esfuerzo.',
  },
  pricing: {
    title: 'Valor por HH',
    body: 'Tarifa comercial por cada HH cobrable en la moneda seleccionada. Neto = (HH futuras + HH aprobadas de Fase 0) × valor HH + costos de cobro único. El servidor calcula el importe definitivo al guardar.',
  },
  summaryHours: {
    title: 'Horas totales del proyecto',
    body: 'El total cobrable incluye HH futuras planificadas más HH aprobadas de Fase 0. Las HH futuras siguen separadas para no trasladar consumo histórico como trabajo pendiente.',
  },
  net: {
    title: 'Importe neto',
    body: 'Kora suma las HH cobrables × valor HH y los costos externos de cobro único. Los costos mensuales y anuales se informan por separado; no se capitalizan automáticamente en este neto.',
  },
  taxes: {
    title: 'Impuesto y total',
    body: 'Al importe neto se aplica la opción elegida: IVA 19 %, IGV 18 % o exento. El total se redondea a cuatro decimales y se confirma al guardar la cotización.',
  },
  externalCosts: {
    title: 'Licencias y costos externos',
    body: 'No aportan HH. Solo los costos de cobro único se agregan al neto de esta cotización; los mensuales y anuales se presentan como recurrentes separados.',
  },
  paymentPlan: {
    title: 'Plan de pago',
    body: 'Los porcentajes de los tramos deben sumar 100 % para enviar o aprobar. El monto neto referencial de cada tramo se calcula como neto × porcentaje / 100; el hito señala cuándo se espera cobrar.',
  },
  lifecycle: {
    title: 'Ciclo comercial',
    body: 'La revisión IA, el envío comercial, la aprobación del cliente y el traspaso son etapas distintas. Un borrador editado debe guardarse antes de avanzar; el proyecto solo cambia al realizar el traspaso autorizado.',
  },
  aiAcceptance: {
    title: 'Aceptar propuesta IA',
    body: 'Confirma que la propuesta y su asignación de perfiles fueron revisadas. No aprueba al cliente, no traspasa tareas al proyecto y no ejecuta el Roadmap operativo.',
  },
  transfer: {
    title: 'Traspasar al proyecto',
    body: 'Es una acción posterior a la aprobación del cliente. Solo una versión aprobada y compatible puede convertirse en planificación del proyecto; Kora vuelve a validar HH, equipos y estado antes de transferir.',
  },
  importExport: {
    title: 'Importar y exportar EDT',
    body: 'Puedes descargar el Excel de esta cotización, editar las tareas, horas, equipos o descripciones, y volver a subirlo con «Importar EDT». Kora te mostrará qué cambió antes de aplicarlo. Después, pulsa «Guardar ajustes» para conservar los cambios en una nueva revisión de la cotización.',
  },
  aiReserve: {
    title: 'Reserva IA referencial',
    body: 'La reserva técnica del artefacto Gemini se muestra separada de las HH base. No se incorpora automáticamente a las HH cobrables ni crea tareas adicionales de ejecución.',
  },
} as const;

export type QuotationHelpTopic = keyof typeof quotationHelp;
