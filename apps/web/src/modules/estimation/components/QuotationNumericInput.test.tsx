import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { parseQuotationNumeric, QuotationNumericInput } from './QuotationNumericInput';

describe('Cotizaciones · entrada numérica natural sin botones de incremento', () => {
  it('permite borrar el valor completo y escribir colaboradores antes de replanificar', () => {
    const onCommit = vi.fn();
    render(<QuotationNumericInput label="Colaboradores de Desarrollo"
      value={2} min={1} max={100} integer onCommit={onCommit} />);
    const input = screen.getByRole('textbox', { name: 'Colaboradores de Desarrollo' });
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    input.focus();
    fireEvent.change(input, { target: { value: '' } });
    expect(input).toHaveValue('');
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '12' } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledOnce();
    expect(onCommit).toHaveBeenCalledWith(12);
  });

  it('acepta HH con coma, ceros y dos decimales sin recalcular en cada tecla', () => {
    const onCommit = vi.fn();
    render(<QuotationNumericInput label="HH de fase" bare
      value={40} min={0} max={1000000} onCommit={onCommit} />);
    const input = screen.getByRole('textbox', { name: 'HH de fase' });
    input.focus();
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.change(input, { target: { value: '0' } });
    fireEvent.change(input, { target: { value: '0,' } });
    fireEvent.change(input, { target: { value: '0,75' } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(0.75);
    // Mientras el padre no confirme una redistribución, se ve el valor real.
    expect(input).toHaveValue('40');
  });

  it('Intro confirma una sola vez y Escape descarta sin llamar a la API', () => {
    const onCommit = vi.fn();
    render(<QuotationNumericInput label="Duración" value={5} min={1}
      max={520} integer onCommit={onCommit} />);
    const input = screen.getByRole('textbox', { name: 'Duración' });
    input.focus();
    fireEvent.change(input, { target: { value: '15' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledOnce();
    expect(onCommit).toHaveBeenCalledWith(15);

    input.focus();
    fireEvent.change(input, { target: { value: '25' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveValue('5');
    expect(onCommit).toHaveBeenCalledOnce();
  });

  it('un campo vacío, fraccionario entero o fuera de rango se revierte sin guardar', () => {
    const onCommit = vi.fn();
    render(<QuotationNumericInput label="Cantidad" value={3}
      min={1} max={100} integer onCommit={onCommit} />);
    const input = screen.getByRole('textbox', { name: 'Cantidad' });
    for (const value of ['', '2,5', '101', '-1', 'abc']) {
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
      expect(input).toHaveValue('3');
      expect(input).toHaveAttribute('aria-invalid', 'true');
    }
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('solo permite hasta 2 decimales y evita notación exponencial o valores corruptos', () => {
    expect(parseQuotationNumeric('25,50', 0, 40)).toBe(25.5);
    expect(parseQuotationNumeric('.5', 0, 40)).toBe(0.5);
    expect(parseQuotationNumeric('40,01', 0, 40)).toBeNull();
    expect(parseQuotationNumeric('2,555', 0, 100)).toBeNull();
    expect(parseQuotationNumeric('2e5', 0, 1000000)).toBeNull();
    expect(parseQuotationNumeric('0', 0, 40)).toBe(0);
    expect(parseQuotationNumeric('1,5', 1, 520, true)).toBeNull();
  });

  it('no invalida una capacidad legacy de precisión alta si solo recibe foco', () => {
    const onCommit = vi.fn();
    render(<QuotationNumericInput label="Capacidad histórica" value={13.333333}
      min={0} max={40} onCommit={onCommit} />);
    const input = screen.getByRole('textbox', { name: 'Capacidad histórica' });
    input.focus();
    fireEvent.blur(input);
    expect(input).toHaveValue('13.333333');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('el valor recibido del servidor se refleja cuando ya no se está editando', () => {
    const onCommit = vi.fn();
    const { rerender } = render(<QuotationNumericInput label="HH" value={40}
      min={0} max={100} onCommit={onCommit} />);
    const input = screen.getByRole('textbox', { name: 'HH' });
    input.focus();
    fireEvent.change(input, { target: { value: '25,' } });
    rerender(<QuotationNumericInput label="HH" value={45} min={0} max={100}
      onCommit={onCommit} />);
    expect(input).toHaveValue('25,');
    fireEvent.change(input, { target: { value: '25' } });
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(25);
    expect(input).toHaveValue('45');
    rerender(<QuotationNumericInput label="HH" value={60} min={0} max={100}
      onCommit={onCommit} />);
    expect(input).toHaveValue('60');
  });
});
