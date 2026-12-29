import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CredentialsService } from './credentials.service.js';
import type { UsersRepository, PublicUser } from '../users/users.repository.js';

// ── helpers ───────────────────────────────────────────────────────────────────

function makeUser(override: Partial<PublicUser> = {}): PublicUser {
  return {
    id: 'uuid-1',
    email: 'ada@sooch.app',
    displayName: 'Ada',
    avatarUrl: null,
    role: 'user',
    emailVerified: false,
    isActive: true,
    coinBalance: 0,
    diamondBalance: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...override,
  };
}

function makeRepo(overrides: Partial<UsersRepository> = {}): UsersRepository {
  return {
    create: vi.fn(),
    findById: vi.fn(),
    findByEmail: vi.fn(),
    findCredentials: vi.fn(),
    updatePasswordHash: vi.fn(),
    findOrFail: vi.fn(),
    ...overrides,
  } as unknown as UsersRepository;
}

function makeHasher(): PasswordHasher {
  return {
    hash: vi.fn().mockResolvedValue('hashed'),
    verify: vi.fn().mockResolvedValue(true),
    needsRehash: vi.fn().mockReturnValue(false),
  } as unknown as PasswordHasher;
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('CredentialsService', () => {
  let repo: ReturnType<typeof makeRepo>;
  let hasher: PasswordHasher;
  let svc: CredentialsService;

  beforeEach(() => {
    repo = makeRepo();
    hasher = makeHasher();
    svc = new CredentialsService(repo, hasher);
  });

  describe('register()', () => {
    it('hashes the password and creates the user', async () => {
      const user = makeUser();
      vi.mocked(repo.create).mockResolvedValue(user);

      const result = await svc.register('ada@sooch.app', 'correct-horse-battery', 'Ada');

      expect(hasher.hash).toHaveBeenCalledWith('correct-horse-battery');
      expect(repo.create).toHaveBeenCalledWith({
        email: 'ada@sooch.app',
        displayName: 'Ada',
        passwordHash: 'hashed',
      });
      expect(result).toBe(user);
    });

    it('propagates ConflictException when email is taken', async () => {
      vi.mocked(repo.create).mockRejectedValue(new ConflictException('Email already registered'));

      await expect(svc.register('ada@sooch.app', 'correct-horse-battery', 'Ada')).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('verify()', () => {
    it('returns the user when credentials are valid', async () => {
      const user = makeUser();
      vi.mocked(repo.findCredentials).mockResolvedValue({ user, passwordHash: 'hashed' });
      vi.mocked(hasher.verify).mockResolvedValue(true);

      const result = await svc.verify('ada@sooch.app', 'correct-horse-battery');

      expect(result).toBe(user);
    });

    it('returns null for a wrong password', async () => {
      const user = makeUser();
      vi.mocked(repo.findCredentials).mockResolvedValue({ user, passwordHash: 'hashed' });
      vi.mocked(hasher.verify).mockResolvedValue(false);

      expect(await svc.verify('ada@sooch.app', 'wrong')).toBeNull();
    });

    it('returns null for an unknown email — and still checks a dummy hash (timing safety)', async () => {
      vi.mocked(repo.findCredentials).mockResolvedValue(null);
      // hasher.verify is called even with no found user (found?.passwordHash is undefined)
      vi.mocked(hasher.verify).mockResolvedValue(false);

      expect(await svc.verify('nobody@sooch.app', 'whatever')).toBeNull();
      expect(hasher.verify).toHaveBeenCalledWith('whatever', undefined);
    });

    it('upgrades a stale hash while the plaintext is available', async () => {
      const user = makeUser();
      vi.mocked(repo.findCredentials).mockResolvedValue({ user, passwordHash: 'old-hash' });
      vi.mocked(hasher.verify).mockResolvedValue(true);
      vi.mocked(hasher.needsRehash).mockReturnValue(true);
      vi.mocked(hasher.hash).mockResolvedValue('new-hash');

      await svc.verify('ada@sooch.app', 'correct-horse-battery');

      expect(repo.updatePasswordHash).toHaveBeenCalledWith(user.id, 'new-hash');
    });
  });
});
