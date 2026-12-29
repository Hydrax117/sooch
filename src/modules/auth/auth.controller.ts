import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentUser,
  Public,
  TokenService,
} from '@nestjs/authentication';
import type { PublicUser } from '../users/users.repository.js';
import { User } from '../users/user.entity.js';
import { CredentialsService } from './credentials.service.js';
import { AuthResponseDto, TokenPairDto } from './auth.responses.js';
import {
  refreshTokenSchema,
  revokeTokenSchema,
  signInSchema,
  signUpSchema,
  type RefreshTokenDto,
  type RevokeTokenDto,
  type SignInDto,
  type SignUpDto,
} from './auth.schemas.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
  ) {}

  @Post('sign-up')
  @Public()
  @ApiOperation({ summary: 'Create a new account and receive tokens' })
  @ApiResponse({ status: HttpStatus.CREATED, type: AuthResponseDto })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Email already registered' })
  async signUp(@Body({ schema: signUpSchema }) body: SignUpDto): Promise<AuthResponseDto> {
    const user = await this.credentials.register(
      body.email,
      body.password,
      body.displayName,
    );
    const tokenPair = await this.tokens.issue(user.id, { method: 'password' });
    return { user: user as User, ...tokenPair };
  }

  @Post('sign-in')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with email and password' })
  @ApiResponse({ status: HttpStatus.OK, type: AuthResponseDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Invalid email or password' })
  async signIn(@Body({ schema: signInSchema }) body: SignInDto): Promise<AuthResponseDto> {
    const user = await this.credentials.verify(body.email, body.password);
    if (!user) throw new UnauthorizedException('Invalid email or password');
    const tokenPair = await this.tokens.issue(user.id, { method: 'password' });
    return { user: user as User, ...tokenPair };
  }

  @Post('token/refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange a refresh token for a new token pair' })
  @ApiResponse({ status: HttpStatus.OK, type: TokenPairDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Token invalid, expired or already spent' })
  refresh(@Body({ schema: refreshTokenSchema }) body: RefreshTokenDto): Promise<TokenPairDto> {
    return this.tokens.refresh(body.refreshToken) as Promise<TokenPairDto>;
  }

  @Post('token/revoke')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke a refresh token family (sign out)' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Revoked' })
  async revoke(@Body({ schema: revokeTokenSchema }) body: RevokeTokenDto): Promise<void> {
    await this.tokens.revoke(body.refreshToken);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Return the currently authenticated user' })
  @ApiResponse({ status: HttpStatus.OK, type: User })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Missing or invalid token' })
  me(@CurrentUser() user: PublicUser): PublicUser {
    return user;
  }
}
