import { Inject, Injectable } from '@nestjs/common';
import { USER_REPOSITORY, type UserRepository } from '../../../users/domain/repositories/user.repository';
import { PERMISSION_READER, type PermissionReader } from '../../../users/application/ports/permission-reader.port';
import { Email } from '../../../users/domain/value-objects/email.vo';
import type { User } from '../../../users/domain/entities/user.entity';
import type { VakterUserDirectory, VakterUserRecord } from '../application/ports/vakter-user-directory.port';

/** Adaptador sobre los puertos que exporta `UsersModule`: no lee tablas de usuarios por su cuenta. */
@Injectable()
export class UsersModuleVakterUserDirectory implements VakterUserDirectory {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PERMISSION_READER) private readonly permissions: PermissionReader,
  ) {}

  async findByEmail(email: string): Promise<VakterUserRecord | null> {
    const parsed = Email.create(email);
    if (parsed.isErr()) return null;
    return this.toRecord(await this.users.findByEmail(parsed.value));
  }

  async findById(userId: string): Promise<VakterUserRecord | null> {
    return this.toRecord(await this.users.findById(userId));
  }

  private async toRecord(user: User | null): Promise<VakterUserRecord | null> {
    if (!user || user.isDeleted) return null;
    const effective = await this.permissions.forUser(user.id);
    return {
      id: user.id,
      fullName: user.name.fullName,
      email: user.email.value,
      role: user.role,
      status: user.status,
      permissions: effective?.permissions ?? [],
    };
  }
}
