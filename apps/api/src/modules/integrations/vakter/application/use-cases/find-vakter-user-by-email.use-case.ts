import { Inject, Injectable } from '@nestjs/common';
import { err, ok, type ApplicationError, type Result } from '@kora/core';
import type { VakterUser } from '@kora/contracts';
import type { UseCase } from '../../../../../shared/application/use-case';
import { VakterUserNotFoundError } from '../../domain/errors/vakter-integration.errors';
import { VAKTER_USER_DIRECTORY, type VakterUserDirectory } from '../ports/vakter-user-directory.port';

export interface FindVakterUserByEmailQuery {
  readonly email: string;
}

/**
 * `GET /integrations/vakter/users/by-email?email=` — el usuario vigente de
 * Kora con ese correo. Un deshabilitado cuenta como inexistente: Kora no
 * actúa en su nombre.
 */
@Injectable()
export class FindVakterUserByEmailUseCase implements UseCase<FindVakterUserByEmailQuery, VakterUser, ApplicationError> {
  constructor(@Inject(VAKTER_USER_DIRECTORY) private readonly users: VakterUserDirectory) {}

  async execute(query: FindVakterUserByEmailQuery): Promise<Result<VakterUser, ApplicationError>> {
    const user = await this.users.findByEmail(query.email);
    if (!user || user.status === 'disabled') return err(new VakterUserNotFoundError(query.email));
    return ok({ id: user.id, fullName: user.fullName, email: user.email });
  }
}
