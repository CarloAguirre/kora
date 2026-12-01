import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QuotationPhaseNameInput } from './QuotationPhaseNameInput';

describe('Cotizaciones · escritura natural del título de fase', () => {
  it('conserva espacios intermedios y solo persiste al salir del campo', () => {
    const onCommit = vi.fn();
    const { rerender } = render(
      <QuotationPhaseNameInput value="Diseño" onCommit={onCommit} />,
    );
    const input = screen.getByRole('textbox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Diseño ' } });
    expect(input).toHaveValue('Diseño ');
    expect(onCommit).not.toHaveBeenCalled();

    // Un recálculo de la EDT/padre no debe eliminar el espacio temporal.
    rerender(<QuotationPhaseNameInput value="Diseño" onCommit={onCommit} />);
    expect(input).toHaveValue('Diseño ');
    fireEvent.change(input, { target: { value: 'Diseño de experiencia UX' } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.blur(input);

    expect(onCommit).toHaveBeenCalledOnce();
    expect(onCommit).toHaveBeenCalledWith('Diseño de experiencia UX');
    expect(input).toHaveValue('Diseño de experiencia UX');
  });

  it('acepta pegar, acentos y espacios; Intro confirma sin forzar cada pulsación', () => {
    const onCommit = vi.fn();
    render(<QuotationPhaseNameInput value="Implementación" onCommit={onCommit} />);
    const input = screen.getByRole('textbox');
    input.focus();
    fireEvent.change(input, {
      target: { value: '  Análisis técnico e integración SAP  ' },
    });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledWith('Análisis técnico e integración SAP');
    expect(input).toHaveValue('Análisis técnico e integración SAP');
  });

  it('permite cancelar con Escape y restaura exactamente el nombre confirmado', () => {
    const onCommit = vi.fn();
    render(<QuotationPhaseNameInput value="Fase inicial" onCommit={onCommit} />);
    const input = screen.getByRole('textbox');
    input.focus();
    fireEvent.change(input, { target: { value: 'Fase inicial para otra área' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveValue('Fase inicial');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('rechaza nombre vacío sin mutar el borrador ni dejar el input vacío', () => {
    const onCommit = vi.fn();
    render(<QuotationPhaseNameInput value="Investigación" onCommit={onCommit} />);
    const input = screen.getByRole('textbox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '    ' } });
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(input).toHaveValue('Investigación');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('no puede estar vacío');
  });

  it('revierte la edición si la validación del contrato rechaza el nuevo nombre', () => {
    const onCommit = vi.fn().mockReturnValue(false);
    const { rerender } = render(
      <QuotationPhaseNameInput value="Construcción" onCommit={onCommit} />,
    );
    const input = screen.getByRole('textbox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Despliegue y soporte' } });
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith('Despliegue y soporte');
    expect(input).toHaveValue('Construcción');
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo actualizar');

    // Cuando cambie la fase desde fuera, el input ya no debe quedarse obsoleto.
    rerender(<QuotationPhaseNameInput value="Entrega final" onCommit={onCommit} />);
    expect(input).toHaveValue('Entrega final');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('los títulos de una cotización cerrada permanecen deshabilitados', () => {
    render(<QuotationPhaseNameInput value="Fase cerrada" disabled onCommit={vi.fn()} />);
    expect(screen.getByRole('textbox')).toBeDisabled();
  });
});
