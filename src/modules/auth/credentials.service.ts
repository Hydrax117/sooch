import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';
import type { PublicUser } from '../users/users.repository.js';

@Injectable()
export class CredentialsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(
    email: string,
    password: string,
    displayName: string,
  ): Promise<PublicUser> {
    const passwordHash = await this.passwordHasher.hash(password);
    return this.users.create({ email, displayName, passwordHash });
  }

  /**
   * Returns the user when credentials are valid, null otherwise.
   *
   * Always checks a hash — even when the email doesn't exist — so the
   * response time doesn't reveal which emails are registered.
   */
  async verify(email: string, password: string): Promise<PublicUser | null> {
    const found = await this.users.findCredentials(email);

    // found?.passwordHash is null for OAuth-only accounts; verify() handles
    // that by checking a dummy hash — timing is identical to a wrong password.
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );

    if (!valid || !found) return null;

    // Upgrade cheap hashes transparently while we have the plaintext.
    if (this.passwordHasher.needsRehash(found.passwordHash!)) {
      await this.users.updatePasswordHash(
        found.user.id,
        await this.passwordHasher.hash(password),
      );
    }

    return found.user;
  }
}
