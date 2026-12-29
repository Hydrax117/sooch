import { UnauthorizedException } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import type { PublicUser } from '../users/users.repository.js';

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

const tokenPair = { accessToken: 'access', expiresIn: 900, refreshToken: 'refresh' };

function makeCredentials(): CredentialsService {
  return {
    register: vi.fn(),
    verify: vi.fn(),
  } as unknown as CredentialsService;
}

function makeTokenService(): TokenService {
  return {
    issue: vi.fn().mockResolvedValue(tokenPair),
    refresh: vi.fn().mockResolvedValue(tokenPair),
    revoke: vi.fn().mockResolvedValue(undefined),
  } as unknown as TokenService;
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('AuthController', () => {
  let credentials: ReturnType<typeof makeCredentials>;
  let tokens: TokenService;
  let controller: AuthController;

  beforeEach(() => {
    credentials = makeCredentials();
    tokens = makeTokenService();
    controller = new AuthController(credentials, tokens);
  });

  describe('signUp()', () => {
    it('creates the user and returns user + token pair', async () => {
      const user = makeUser();
      vi.mocked(credentials.register).mockResolvedValue(user);

      const result = await controller.signUp({
        email: 'ada@sooch.app',
        password: 'correct-horse-battery',
        displayName: 'Ada',
      });

      expect(credentials.register).toHaveBeenCalledWith('ada@sooch.app', 'correct-horse-battery', 'Ada');
      expect(tokens.issue).toHaveBeenCalledWith(user.id, { method: 'password' });
      expect(result).toEqual({ user, ...tokenPair });
    });
  });

  describe('signIn()', () => {
    it('returns user + token pair on valid credentials', async () => {
      const user = makeUser();
      vi.mocked(credentials.verify).mockResolvedValue(user);

      const result = await controller.signIn({ email: 'ada@sooch.app', password: 'pass' });

      expect(result).toEqual({ user, ...tokenPair });
    });

    it('throws UnauthorizedException on invalid credentials', async () => {
      vi.mocked(credentials.verify).mockResolvedValue(null);

      await expect(
        controller.signIn({ email: 'ada@sooch.app', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refresh()', () => {
    it('delegates to TokenService.refresh()', async () => {
      const result = await controller.refresh({ refreshToken: 'refresh' });
      expect(tokens.refresh).toHaveBeenCalledWith('refresh');
      expect(result).toEqual(tokenPair);
    });
  });

  describe('revoke()', () => {
    it('delegates to TokenService.revoke()', async () => {
      await controller.revoke({ refreshToken: 'refresh' });
      expect(tokens.revoke).toHaveBeenCalledWith('refresh');
    });
  });

  describe('me()', () => {
    it('returns the current user', () => {
      const user = makeUser();
      expect(controller.me(user)).toBe(user);
    });
  });
});
