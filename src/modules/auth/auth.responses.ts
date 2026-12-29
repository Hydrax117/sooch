import { ApiProperty } from '@nestjs/swagger';
import { User } from '../users/user.entity.js';

/** Token pair returned on sign-up / sign-in / refresh. */
export class TokenPairDto {
  @ApiProperty({ description: 'Short-lived JWT (15 min)', example: 'eyJhbGci...' })
  accessToken: string;

  @ApiProperty({ description: 'Seconds until the access token expires', example: 900 })
  expiresIn: number;

  @ApiProperty({ description: 'Opaque rotating refresh token', example: 'rt_...' })
  refreshToken: string;
}

/** Response body for sign-up and sign-in. */
export class AuthResponseDto {
  @ApiProperty({ type: () => User })
  user: User;

  @ApiProperty({ description: 'Short-lived JWT (15 min)', example: 'eyJhbGci...' })
  accessToken: string;

  @ApiProperty({ description: 'Seconds until the access token expires', example: 900 })
  expiresIn: number;

  @ApiProperty({ description: 'Opaque rotating refresh token', example: 'rt_...' })
  refreshToken: string;
}
