import type { User } from '../../modules/users/user.entity.js';

// Tell @nestjs/authentication what our user type is.
// Every @CurrentUser(), AuthenticationContext.requireUser() and provider
// validate() will be typed as User from this point on.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}
