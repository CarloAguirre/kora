import { describe, expect, it } from 'vitest';
import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenError, UnauthorizedError } from '@kora/core';
import type { AppConfigService } from '../../../../config/app-config.service';
import { VakterApiKeyGuard } from './vakter-api-key.guard';

const KEY = 'v'.repeat(40);

const guardWith = (apiKey: string | null) =>
  new VakterApiKeyGuard({ vakterApi: { apiKey }, exportApi: { apiKey: 'e'.repeat(40) } } as unknown as AppConfigService);

const contextWith = (headers: Record<string, string | string[] | undefined>) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ headers }) }) }) as unknown as ExecutionContext;

describe('VakterApiKeyGuard', () => {
  it('deja pasar con la clave correcta', () => {
    expect(guardWith(KEY).canActivate(contextWith({ 'x-api-key': KEY }))).toBe(true);
  });

  it('toma el primer valor si el header llega repetido', () => {
    expect(guardWith(KEY).canActivate(contextWith({ 'x-api-key': [KEY, 'otra'] }))).toBe(true);
  });

  it('rechaza sin header', () => {
    expect(() => guardWith(KEY).canActivate(contextWith({}))).toThrow(UnauthorizedError);
  });

  it('rechaza una clave distinta, incluso de otro largo', () => {
    expect(() => guardWith(KEY).canActivate(contextWith({ 'x-api-key': 'otra' }))).toThrow(UnauthorizedError);
    expect(() => guardWith(KEY).canActivate(contextWith({ 'x-api-key': `${KEY}x` }))).toThrow(UnauthorizedError);
  });

  it('no acepta la clave del export: cada integración tiene la suya', () => {
    expect(() => guardWith(KEY).canActivate(contextWith({ 'x-api-key': 'e'.repeat(40) }))).toThrow(UnauthorizedError);
  });

  it('queda cerrado (INTEGRATION_DISABLED) si el servidor no tiene clave configurada', () => {
    let thrown: unknown;
    try {
      guardWith(null).canActivate(contextWith({ 'x-api-key': KEY }));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ForbiddenError);
    expect((thrown as ForbiddenError).code).toBe('INTEGRATION_DISABLED');
  });
});
