import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { UsersRepository, type PublicUser } from '../users/users.repository.js';

@Injectable()
export class JwtAuthProvider extends JwtBearerProvider<PublicUser> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 1 });
  }

  protected validate({ sub }: JwtClaims): Promise<PublicUser | null> {
    // sub is the user's UUID string set in TokenService.issue()
    return sub ? this.users.findById(sub) : Promise.resolve(null);
  }
}
