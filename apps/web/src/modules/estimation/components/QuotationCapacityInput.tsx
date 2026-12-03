import { QuotationNumericInput } from './QuotationNumericInput';

/** Confirms capacity once, after the user completes the number.
 * This preserves the existing WBS redistribution preview and linked 40 HH rule.
 */
export function QuotationCapacityInput({
  label, value, max, disabled, className, onCommit,
}: {
  label: string; value: number; max: number;
  disabled: boolean; className?: string; onCommit: (value: number) => void;
}) {
  return <QuotationNumericInput label={label} value={value} min={0} max={max}
    className={className} disabled={disabled} decimals={2} onCommit={onCommit} />;
}
