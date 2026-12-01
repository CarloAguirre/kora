import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QuotationTaskDescriptionInput } from './QuotationTaskDescriptionInput';

describe('Cotización IA · descripción detallada WBS×perfil', () => {
  it('muestra texto largo, enlaces y párrafos; solo confirma al salir del campo', () => {
    const onCommit = vi.fn();
    render(<QuotationTaskDescriptionInput label="Descripción de T01.01 · Desarrollo"
      value="Descripción original de Gemini." disabled={false} onCommit={onCommit} />);
    const textarea = screen.getByRole('textbox', {
      name: 'Descripción de T01.01 · Desarrollo',
    });
    expect(textarea).toHaveValue('Descripción original de Gemini.');
    expect(textarea).not.toHaveAttribute('disabled');
    textarea.focus();
    fireEvent.change(textarea, { target: {
      value: 'Implementar integración REST.\n\nReferencia: https://ejemplo.cl/ers',
    } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.blur(textarea);
    expect(onCommit).toHaveBeenCalledOnce();
    expect(onCommit).toHaveBeenCalledWith(
      'Implementar integración REST.\n\nReferencia: https://ejemplo.cl/ers');
  });

  it('Ctrl+Enter confirma y Escape cancela sin modificar Gemini', () => {
    const onCommit = vi.fn();
    render(<QuotationTaskDescriptionInput label="Descripción tarea"
      value="Origen IA" disabled={false} onCommit={onCommit} />);
    const textarea = screen.getByRole('textbox', { name: 'Descripción tarea' });
    textarea.focus();
    fireEvent.change(textarea, { target: { value: 'Texto editado' } });
    fireEvent.keyDown(textarea, { key: 'Escape' });
    expect(onCommit).not.toHaveBeenCalled();
    expect(textarea).toHaveValue('Origen IA');
    textarea.focus();
    fireEvent.change(textarea, { target: { value: 'Edición aceptada' } });
    fireEvent.keyDown(textarea, { key: 'Enter', ctrlKey: true });
    expect(onCommit).toHaveBeenCalledOnce();
    expect(onCommit).toHaveBeenCalledWith('Edición aceptada');
  });

  it('mantiene el aspecto normal y permite seleccionar texto en versión cerrada', () => {
    const onCommit = vi.fn();
    render(<QuotationTaskDescriptionInput label="Descripción cerrada"
      value="Detalle aprobado" disabled onCommit={onCommit} />);
    const textarea = screen.getByRole('textbox', { name: 'Descripción cerrada' });
    expect(textarea).toHaveValue('Detalle aprobado');
    expect(textarea).toHaveAttribute('readonly');
    expect(textarea).not.toBeDisabled();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('sincroniza la descripción si se guarda o se selecciona otra versión', () => {
    const onCommit = vi.fn();
    const { rerender } = render(<QuotationTaskDescriptionInput
      label="Descripción tarea" value="Gemini" disabled={false} onCommit={onCommit} />);
    const textarea = screen.getByRole('textbox', { name: 'Descripción tarea' });
    textarea.focus();
    fireEvent.change(textarea, { target: { value: 'Trabajo pendiente ' } });
    rerender(<QuotationTaskDescriptionInput label="Descripción tarea"
      value="Gemini" disabled={false} onCommit={onCommit} />);
    expect(textarea).toHaveValue('Trabajo pendiente ');
    fireEvent.blur(textarea);
    expect(onCommit).toHaveBeenCalledWith('Trabajo pendiente');
    rerender(<QuotationTaskDescriptionInput label="Descripción tarea"
      value="Trabajo pendiente" disabled={false} onCommit={onCommit} />);
    expect(textarea).toHaveValue('Trabajo pendiente');
  });
});
