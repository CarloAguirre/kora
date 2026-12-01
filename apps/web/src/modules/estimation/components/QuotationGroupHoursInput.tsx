import { QuotationNumericInput } from './QuotationNumericInput';

/**
 * Confirms the total HH of a team/phase once, preventing the WBS allocator
 * from redistributing centésimas for each intermediate keystroke.
 */
export function QuotationGroupHoursInput({
  value, onCommit, disabled = false, className, label,
}: {
  value: number;
  onCommit: (hours: number) => void;
  disabled?: boolean;
  className?: string;
  label: string;
}) {
  return <QuotationNumericInput bare className={className} label={label}
    value={value} min={0} max={1000000} decimals={2}
    disabled={disabled} onCommit={onCommit}
    title="Aplica la redistribución al salir del campo o pulsar Enter" />;
}
