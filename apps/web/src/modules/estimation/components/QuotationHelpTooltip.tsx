import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { quotationHelp, type QuotationHelpTopic } from './quotation-help-content';
import styles from './QuotationHelpTooltip.module.css';

type Placement = { top: number; left: number; width: number };
const PLACEHOLDER: Placement = { top: 0, left: 0, width: 300 };

/** Accesible por hover, foco/teclado y pulsación táctil.
 * El panel se monta en document.body para no quedar recortado por las
 * tablas EDT con scroll horizontal. No abre modales ni modifica inputs.
 */
export function QuotationHelpTooltip({ topic }: { topic: QuotationHelpTopic }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<Placement>(PLACEHOLDER);
  const item = quotationHelp[topic];
  const updatePlacement = useCallback(() => {
    const el = button.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.max(180, Math.min(310, window.innerWidth - 24));
    const left = Math.max(12, Math.min(
      rect.left + rect.width / 2 - width / 2,
      window.innerWidth - width - 12,
    ));
    const height = panel.current?.offsetHeight ?? 155;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const above = height > spaceBelow && spaceAbove > spaceBelow;
    const preferredTop = above ? rect.top - 9 - height : rect.bottom + 9;
    // Si no existe espacio suficiente ni arriba ni abajo, mantener
    // el contenido desplazable dentro del viewport en vez de cubrir inputs.
    const top = Math.max(8, Math.min(preferredTop,
      Math.max(8, window.innerHeight - height - 8)));
    setPlacement({ left, top, width });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePlacement();
    const dismissOnOutside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !button.current?.contains(target) &&
          !panel.current?.contains(target)) setOpen(false);
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('resize', updatePlacement);
    window.addEventListener('scroll', updatePlacement, true);
    document.addEventListener('pointerdown', dismissOnOutside);
    document.addEventListener('keydown', dismissOnEscape);
    return () => {
      window.removeEventListener('resize', updatePlacement);
      window.removeEventListener('scroll', updatePlacement, true);
      document.removeEventListener('pointerdown', dismissOnOutside);
      document.removeEventListener('keydown', dismissOnEscape);
    };
  }, [open, updatePlacement]);

  return (
    <span className={styles.anchor}>
      <button ref={button} type="button" className={styles.trigger}
        aria-label={'Ayuda: ' + item.title}
        aria-expanded={open} aria-describedby={open ? id : undefined}
        onMouseEnter={() => { updatePlacement(); setOpen(true); }}
        onMouseLeave={() => {
          if (document.activeElement !== button.current) setOpen(false);
        }}
        onFocus={() => { updatePlacement(); setOpen(true); }}
        onBlur={() => setOpen(false)}
        onClick={() => { updatePlacement(); setOpen(true); }}>
        <span aria-hidden="true">?</span>
      </button>
      {open && createPortal(
        <div ref={panel} id={id} role="tooltip"
          className={styles.panel}
          style={{
            left: placement.left, width: placement.width,
            top: placement.top,
          }}>
          <strong>{item.title}</strong>
          <p>{item.body}</p>
        </div>, document.body)}
    </span>
  );
}

/** Etiqueta de columna o métrica que preserva exactamente su texto visible.
 * El botón de ayuda es un control independiente y no captura su edición.
 */
export function QuotationHelpLabel({ topic, children }: {
  topic: QuotationHelpTopic;
  children: ReactNode;
}) {
  return <span className={styles.inline}>{children}<QuotationHelpTooltip topic={topic}/></span>;
}
