import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CloseSupportPlanInput,
  CreateProjectInput,
  CreateSupportPlanInput,
  MarkSupportInvoiceIssuedInput,
  MarkSupportInvoicePaidInput,
  UpdateSupportPlanInput,
} from '@kora/contracts';
import { supportPlanApi, supportPlanKeys } from './support-plan.api';
import { projectKeys } from './projects.api';
import { ticketKeys } from '@/modules/tickets/api/tickets.api';

export function useSupportPlanSummary(projectId: string | null) {
  return useQuery({
    queryKey: supportPlanKeys.summary(projectId ?? ''),
    queryFn: () => supportPlanApi.getSummaryForProject(projectId as string),
    enabled: Boolean(projectId),
  });
}

/** Consumo del contrato de cada proyecto de la página visible de la tabla de Soporte. */
export function useSupportProjectUsage(projectIds: readonly string[], options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: supportPlanKeys.usage(projectIds),
    queryFn: () => supportPlanApi.listUsage(projectIds),
    enabled: (options.enabled ?? true) && projectIds.length > 0,
  });
}

export function useSupportPlansForClient(clientId: string | null) {
  return useQuery({
    queryKey: supportPlanKeys.forClient(clientId ?? ''),
    queryFn: () => supportPlanApi.listForClient(clientId as string),
    enabled: Boolean(clientId),
  });
}

export function useSupportPlanDetail(planId: string | null) {
  return useQuery({
    queryKey: supportPlanKeys.detail(planId ?? ''),
    queryFn: () => supportPlanApi.detail(planId as string),
    enabled: Boolean(planId),
  });
}

/**
 * `planId` es el UUID (lo que exigen las rutas de escritura), pero el detalle
 * se cachea bajo el slug de la URL — por eso se invalidan todos los detalles
 * en vez de `detail(planId)`, que no calzaría con la clave cacheada.
 */
function useInvalidateSupportPlans(clientId?: string) {
  const queryClient = useQueryClient();
  return () => {
    if (clientId) void queryClient.invalidateQueries({ queryKey: supportPlanKeys.forClient(clientId) });
    void queryClient.invalidateQueries({ queryKey: supportPlanKeys.details() });
    // El resumen de la ficha de proyecto se cachea por proyecto, no por contrato — cambiar horas o
    // proyectos cubiertos lo deja desactualizado.
    void queryClient.invalidateQueries({ queryKey: ['support-plan', 'summary'] });
    // Registrar o anular una factura enlaza/desenlaza tickets ("Facturado"/"Por facturar").
    void queryClient.invalidateQueries({ queryKey: ticketKeys.lists() });
  };
}

export function useCreateSupportPlan() {
  return useMutation({
    mutationFn: (input: CreateSupportPlanInput) => supportPlanApi.create(input),
  });
}

/** Crea el proyecto de soporte y su contrato juntos — usada por `NewProjectPage` cuando `type === 'support'`. */
export function useCreateSupportProject() {
  return useMutation({
    mutationFn: (input: CreateProjectInput) => supportPlanApi.createWithProject(input),
  });
}

export function useUpdateSupportPlan(planId: string, clientId?: string) {
  const invalidate = useInvalidateSupportPlans(clientId);
  return useMutation({
    mutationFn: (input: UpdateSupportPlanInput) => supportPlanApi.update(planId, input),
    onSuccess: () => invalidate(),
  });
}

export function useCloseSupportPlan(planId: string, clientId?: string) {
  const invalidate = useInvalidateSupportPlans(clientId);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CloseSupportPlanInput) => supportPlanApi.close(planId, input),
    onSuccess: () => {
      invalidate();
      // El cierre también termina el proyecto contenedor si no queda otro contrato activo.
      void queryClient.invalidateQueries({ queryKey: projectKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useIssueSupportInvoice(planId: string, clientId?: string) {
  const invalidate = useInvalidateSupportPlans(clientId);
  return useMutation({
    mutationFn: (input: MarkSupportInvoiceIssuedInput) => supportPlanApi.issueInvoice(planId, input),
    onSuccess: () => invalidate(),
  });
}

export function useMarkSupportInvoicePaid(planId: string, clientId?: string) {
  const invalidate = useInvalidateSupportPlans(clientId);
  return useMutation({
    mutationFn: ({ invoiceId, input }: { invoiceId: string; input: MarkSupportInvoicePaidInput }) =>
      supportPlanApi.markInvoicePaid(invoiceId, input),
    onSuccess: () => invalidate(),
  });
}

export function useUploadSupportInvoiceAttachment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ invoiceId, file }: { invoiceId: string; file: File }) =>
      supportPlanApi.uploadInvoiceAttachment(invoiceId, file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: supportPlanKeys.details() });
      // Las filas de Facturación muestran "Ver factura" / "Subir documento" según el PDF.
      void queryClient.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

/** "Cerrar mes por lo facturado" — el saldo de un período "facturado parcial" deja de cobrarse. */
export function useCloseSupportInvoicePeriod(planId: string, clientId?: string) {
  const invalidate = useInvalidateSupportPlans(clientId);
  return useMutation({
    mutationFn: (periodKey: string) => supportPlanApi.closeInvoicePeriod(planId, { periodKey }),
    onSuccess: () => invalidate(),
  });
}

export function useVoidSupportInvoice(clientId?: string) {
  const invalidate = useInvalidateSupportPlans(clientId);
  return useMutation({
    mutationFn: (invoiceId: string) => supportPlanApi.voidInvoice(invoiceId),
    onSuccess: () => invalidate(),
  });
}
