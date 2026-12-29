import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ApiProperty, ApiHideProperty } from '@nestjs/swagger';

export type UserRole = 'user' | 'creator' | 'admin';

@Entity('users')
export class User {
  @ApiProperty({ example: '018e1b4c-9f3e-7000-8a3b-1c2d3e4f5a6b' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'ada@sooch.app' })
  @Column({ unique: true, length: 255 })
  email: string;

  /** Null for OAuth-only accounts. Never returned outside UsersRepository. */
  @ApiHideProperty()
  @Column({ name: 'password_hash', type: 'varchar', nullable: true, select: false })
  passwordHash: string | null;

  @ApiProperty({ example: 'Ada Lovelace' })
  @Column({ name: 'display_name', length: 100 })
  displayName: string;

  @ApiProperty({ example: 'https://cdn.sooch.app/avatars/ada.jpg', nullable: true })
  @Column({ name: 'avatar_url', type: 'varchar', nullable: true, length: 500 })
  avatarUrl: string | null;

  @ApiProperty({ enum: ['user', 'creator', 'admin'] satisfies UserRole[], example: 'user' })
  @Column({ type: 'varchar', default: 'user' satisfies UserRole })
  role: UserRole;

  @ApiProperty({ example: false })
  @Column({ name: 'email_verified', default: false })
  emailVerified: boolean;

  @ApiProperty({ example: true })
  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @ApiProperty({ description: 'Coin balance (integer units)', example: 500 })
  @Column({
    name: 'coin_balance',
    type: 'bigint',
    default: 0,
    transformer: { from: (v: string) => parseInt(v, 10), to: (v: number) => v },
  })
  coinBalance: number;

  @ApiProperty({ description: 'Diamond balance — streamer earnings (integer units)', example: 350 })
  @Column({
    name: 'diamond_balance',
    type: 'bigint',
    default: 0,
    transformer: { from: (v: string) => parseInt(v, 10), to: (v: number) => v },
  })
  diamondBalance: number;

  @ApiProperty({ example: '2026-12-29T00:00:00.000Z' })
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-29T00:00:00.000Z' })
  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
