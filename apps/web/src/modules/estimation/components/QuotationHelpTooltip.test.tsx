import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QuotationHelpLabel, QuotationHelpTooltip } from './QuotationHelpTooltip';
import { quotationHelp } from './quotation-help-content';

describe('I8 · ayuda contextual accesible en cotizaciones', () => {
  it('muestra el contenido al pasar el mouse y al enfocar por teclado', () => {
    render(<QuotationHelpLabel topic="collaborators">Nº colab.</QuotationHelpLabel>);
    const trigger = screen.getByRole('button', { name: 'Ayuda: Número de colaboradores' });
    expect(screen.getByText('Nº colab.')).toBeInTheDocument();
    expect(trigger).toHaveAttribute('type', 'button');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.mouseEnter(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('No añade automáticamente un líder');
    expect(tooltip).toHaveTextContent('conserva las HH de cada tarea');
    expect(trigger).toHaveAttribute('aria-describedby', tooltip.id);

    fireEvent.mouseLeave(trigger);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    fireEvent.focus(trigger);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('abre mediante clic/tap y se cierra al pulsar fuera', () => {
    render(<div>
      <QuotationHelpTooltip topic="importExport"/>
      <button type="button">Otro control</button>
    </div>);
    const help = screen.getByRole('button', {
      name: 'Ayuda: Importar y exportar EDT',
    });
    fireEvent.click(help);
    expect(screen.getByRole('tooltip')).toHaveTextContent('descargar el Excel');
    expect(screen.getByRole('tooltip')).toHaveTextContent('volver a subirlo');
    expect(screen.getByRole('tooltip')).toHaveTextContent('nueva revisión');
    // El panel es un portal en body: no lo recorta un contenedor con overflow.
    expect(screen.getByRole('tooltip').parentElement).toBe(document.body);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Otro control' }));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('oculta el contenido después de perder el foco sin capturar el input vecino', () => {
    render(<div>
      <QuotationHelpTooltip topic="fixed"/>
      <input aria-label="HH editable" defaultValue="15"/>
    </div>);
    const help = screen.getByRole('button', { name: 'Ayuda: Tarea fija' });
    fireEvent.focus(help);
    expect(screen.getByRole('tooltip')).toHaveTextContent('no pueden editarse');
    fireEvent.blur(help);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'HH editable' })).toHaveValue('15');
  });

  it('mantiene mensajes respaldados por fórmulas reales y por el ciclo comercial', () => {
    expect(quotationHelp.weeklyHours.body).toContain('40 HH');
    expect(quotationHelp.weeklyHours.body).toContain('no una afirmación sobre jornada legal');
    expect(quotationHelp.dedication.body).toContain('20 HH/sem = 50 %');
    expect(quotationHelp.phaseZero.body).toContain('Se cobran una sola vez');
    expect(quotationHelp.net.body).toContain('cobro único');
    expect(quotationHelp.net.body).toContain('no se capitalizan automáticamente');
    expect(quotationHelp.aiReserve.body).toContain('No se incorpora automáticamente');
    expect(quotationHelp.aiAcceptance.body).toContain('No aprueba al cliente');
    expect(quotationHelp.transfer.body).toContain('posterior a la aprobación');
    expect(quotationHelp.tasks.body).toContain('WBS × perfil');
    expect(quotationHelp.fixed.body).toContain('desmarcarla');
  });
});
