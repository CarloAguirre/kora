import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { ForbiddenError, UnauthorizedError } from '@kora/core';
import type { FastifyRequest } from 'fastify';
import { AppConfigService } from '../../../../config/app-config.service';

export const VAKTER_API_KEY_HEADER = 'x-api-key';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/**
 * Protege la integración con Vakter con una API key fija (`VAKTER_API_KEY`)
 * en vez de sesión: es una llamada servidor a servidor que no puede renovar
 * un JWT. Misma técnica que `ExportApiKeyGuard`, con una clave PROPIA — así
 * revocar una integración no corta la otra.
 *
 * Se compara el hash SHA-256 de ambas claves con `timingSafeEqual` — mismo
 * largo siempre y sin filtrar por tiempo cuántos caracteres coinciden.
 */
@Injectable()
export class VakterApiKeyGuard implements CanActivate {
  constructor(private readonly config: AppConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.vakterApi.apiKey;
    if (!expected) {
      throw new ForbiddenError('La integración con Vakter no está habilitada en este servidor.', 'INTEGRATION_DISABLED');
    }

    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const header = request.headers[VAKTER_API_KEY_HEADER];
    const provided = Array.isArray(header) ? header[0] : header;

    if (!provided) {
      throw new UnauthorizedError('Falta la API key (header X-Api-Key).', 'INTEGRATION_MISSING_API_KEY');
    }
    if (!timingSafeEqual(digest(provided), digest(expected))) {
      throw new UnauthorizedError('La API key es inválida.', 'INTEGRATION_INVALID_API_KEY');
    }
    return true;
  }
}
