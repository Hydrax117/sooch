import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { User } from './user.entity.js';

/** Shape returned by findCredentials — password hash stays inside this class. */
export interface UserCredentials {
  user: User;
  passwordHash: string | null;
}

/** Public profile — never includes passwordHash. */
export type PublicUser = Omit<User, 'passwordHash'>;

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
  ) {}

  async create(data: {
    email: string;
    displayName: string;
    passwordHash?: string | null;
  }): Promise<PublicUser> {
    try {
      const user = this.repo.create({
        email: normalizeEmail(data.email),
        displayName: data.displayName,
        passwordHash: data.passwordHash ?? null,
      });
      const saved = await this.repo.save(user);
      return omitHash(saved);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException('Email already registered');
      }
      throw err;
    }
  }

  async findById(id: string): Promise<PublicUser | null> {
    const user = await this.repo.findOneBy({ id, isActive: true });
    return user ? omitHash(user) : null;
  }

  async findByEmail(email: string): Promise<PublicUser | null> {
    const user = await this.repo.findOneBy({
      email: normalizeEmail(email),
      isActive: true,
    });
    return user ? omitHash(user) : null;
  }

  /**
   * Loads the password hash alongside the user — for sign-in only.
   * The hash never leaves this method.
   */
  async findCredentials(email: string): Promise<UserCredentials | null> {
    const user = await this.repo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash') // property name, not column name
      .where('u.email = :email AND u.isActive = true', {
        email: normalizeEmail(email),
      })
      .getOne();

    if (!user) return null;
    return { user: omitHash(user) as User, passwordHash: user.passwordHash };
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.repo.update({ id }, { passwordHash });
  }

  async findOrFail(id: string): Promise<PublicUser> {
    const user = await this.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}

// ── helpers ──────────────────────────────────────────────────────────────────

function normalizeEmail(email: string): string {
  return email.trim().normalize('NFC').toLowerCase();
}

function omitHash(user: User): PublicUser {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash: _hash, ...rest } = user;
  return rest;
}

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof QueryFailedError &&
    (err as QueryFailedError & { code?: string }).code === '23505'
  );
}
