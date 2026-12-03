import { Inject, Injectable } from '@nestjs/common';
import { and, asc, clients, eq, isNull, projects, users, type Database } from '@kora/db';
import type { VakterClient, VakterContract, VakterProject } from '@kora/contracts';
import type { VakterCatalogReader, VakterProjectReference } from '../application/ports/vakter-catalog-reader.port';
import { DATABASE } from '../../../../shared/infrastructure/database/database.module';

@Injectable()
export class DrizzleVakterCatalogReader implements VakterCatalogReader {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async listClients(): Promise<VakterClient[]> {
    return this.database
      .select({ id: clients.id, name: clients.companyName })
      .from(clients)
      .where(isNull(clients.deletedAt))
      .orderBy(asc(clients.companyName));
  }

  async listFinishedDevelopmentProjects(clientId: string): Promise<VakterProject[]> {
    return this.database
      .select({ id: projects.id, name: projects.name })
      .from(projects)
      .where(
        and(
          eq(projects.clientId, clientId),
          eq(projects.type, 'development'),
          eq(projects.status, 'finished'),
          isNull(projects.deletedAt),
        ),
      )
      .orderBy(asc(projects.name));
  }

  async listContracts(clientId: string): Promise<VakterContract[]> {
    const rows = await this.database
      .select({
        id: projects.id,
        name: projects.name,
        leaderFirstName: users.firstName,
        leaderLastName: users.lastName,
        leaderDeletedAt: users.deletedAt,
      })
      .from(projects)
      .leftJoin(users, eq(users.id, projects.leaderUserId))
      .where(and(eq(projects.clientId, clientId), eq(projects.type, 'support'), isNull(projects.deletedAt)))
      .orderBy(asc(projects.name));

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      supportLeaderName:
        row.leaderFirstName !== null && row.leaderDeletedAt === null
          ? `${row.leaderFirstName} ${row.leaderLastName ?? ''}`.trim()
          : null,
    }));
  }

  async findProject(projectId: string): Promise<VakterProjectReference | null> {
    const [row] = await this.database
      .select({
        id: projects.id,
        clientId: projects.clientId,
        type: projects.type,
        status: projects.status,
        leaderUserId: projects.leaderUserId,
      })
      .from(projects)
      .where(and(eq(projects.id, projectId), isNull(projects.deletedAt)))
      .limit(1);
    return row ?? null;
  }
}
