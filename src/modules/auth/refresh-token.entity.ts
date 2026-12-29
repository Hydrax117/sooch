import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('refresh_tokens')
export class RefreshTokenEntity {
  /** SHA-256 of the token. */
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Index()
  @Column({ name: 'family_id', type: 'varchar', length: 64 })
  familyId: string;

  @Index()
  @Column({ name: 'user_id', type: 'varchar', length: 36 })
  userId: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'family_expires_at', type: 'timestamptz' })
  familyExpiresAt: Date;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  claims: Record<string, unknown> | null;
}

/** Tracks which refresh token families have been revoked. */
@Entity('refresh_token_revocations')
export class RefreshTokenRevocationEntity {
  @PrimaryColumn({ name: 'family_id', type: 'varchar', length: 64 })
  familyId: string;

  @Column({ name: 'revoked_at', type: 'timestamptz' })
  revokedAt: Date;
}
