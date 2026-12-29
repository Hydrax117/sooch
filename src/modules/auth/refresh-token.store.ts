import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, Repository } from 'typeorm';
import {
  AuthenticationStorage,
  type RefreshTokenStore,
  type RefreshTokenRecord,
} from '@nestjs/authentication';
import { RefreshTokenEntity, RefreshTokenRevocationEntity } from './refresh-token.entity.js';

@Injectable()
export class TypeOrmRefreshTokenStore implements RefreshTokenStore {
  constructor(
    @InjectRepository(RefreshTokenEntity)
    private readonly tokens: Repository<RefreshTokenEntity>,
    @InjectRepository(RefreshTokenRevocationEntity)
    private readonly revocations: Repository<RefreshTokenRevocationEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const row = await this.tokens.findOneBy({ id });
    if (!row) return undefined;
    return toRecord(row);
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    // Prune expired families while saving — keeps the table bounded.
    await this.tokens.delete({ familyExpiresAt: LessThan(new Date()) });
    await this.revocations.delete({ revokedAt: LessThan(new Date()) });

    const entity = this.tokens.create({
      id: record.id,
      familyId: record.familyId,
      userId: record.userId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      familyExpiresAt: record.familyExpiresAt,
      usedAt: record.usedAt ?? null,
      claims: record.claims ?? null,
    });
    await this.tokens.save(entity);
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    // One conditional UPDATE — the only safe way to detect a stolen token.
    // Exactly one concurrent call gets affected = 1; the rest are reuses.
    const result = await this.tokens.update(
      { id, usedAt: IsNull() },
      { usedAt: at },
    );
    return (result.affected ?? 0) > 0;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.revocations
      .createQueryBuilder()
      .insert()
      .values({ familyId, revokedAt: new Date() })
      .orIgnore() // idempotent — ignore if already revoked
      .execute();
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    return this.revocations.existsBy({ familyId });
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    // Find all active family IDs for this user and revoke them.
    const families = await this.tokens
      .createQueryBuilder('t')
      .select('DISTINCT t.family_id', 'familyId')
      .where('t.user_id = :userId', { userId })
      .getRawMany<{ familyId: string }>();

    if (families.length === 0) return;

    const rows = families.map((f) => ({ familyId: f.familyId, revokedAt: new Date() }));
    await this.revocations
      .createQueryBuilder()
      .insert()
      .values(rows)
      .orIgnore()
      .execute();
  }
}

function toRecord(row: RefreshTokenEntity): RefreshTokenRecord {
  return {
    id: row.id,
    familyId: row.familyId,
    userId: row.userId,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    familyExpiresAt: row.familyExpiresAt,
    usedAt: row.usedAt ?? undefined,
    claims: row.claims ?? undefined,
  };
}
