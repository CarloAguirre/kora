import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QuotationHourlyRateInput } from './QuotationHourlyRateInput';

describe('Cotizaciones · valor HH sin spinner', () => {
  it('permite seleccionar, borrar y escribir una tarifa UF con coma decimal', () => {
    const onCommit = vi.fn();
    render(<QuotationHourlyRateInput value={0.62} onCommit={onCommit} />);
    const input = screen.getByRole('textbox', { name: 'Valor HH' });
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveAttribute('inputmode', 'decimal');
    input.focus();
    fireEvent.change(input, { target: { value: '' } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '0,6255' } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledOnce();
    expect(onCommit).toHaveBeenCalledWith(0.6255);
    expect(input).toHaveValue('0.62');
  });

  it('permite eliminar voluntariamente una tarifa y persiste null solo al confirmar', () => {
    const onCommit = vi.fn();
    render(<QuotationHourlyRateInput value={1.25} onCommit={onCommit} />);
    const input = screen.getByRole('textbox', { name: 'Valor HH' });
    fireEvent.change(input, { target: { value: '' } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(null);
    expect(input).toHaveValue('1.25');
  });

  it('rechaza un precio inválido y Escape recupera el valor confirmado', () => {
    const onCommit = vi.fn();
    render(<QuotationHourlyRateInput value={1.25} onCommit={onCommit} />);
    const input = screen.getByRole('textbox', { name: 'Valor HH' });
    fireEvent.change(input, { target: { value: '1,12345' } });
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(input).toHaveValue('1.25');
    expect(input).toHaveAttribute('aria-invalid', 'true');

    input.focus();
    fireEvent.change(input, { target: { value: '2' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveValue('1.25');
    expect(onCommit).not.toHaveBeenCalled();
  });
});
