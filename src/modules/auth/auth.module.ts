import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { JwtAuthProvider } from './jwt-auth.provider.js';
import { RefreshTokenEntity, RefreshTokenRevocationEntity } from './refresh-token.entity.js';
import { TypeOrmRefreshTokenStore } from './refresh-token.store.js';

@Module({
  imports: [
    UsersModule,
    TypeOrmModule.forFeature([RefreshTokenEntity, RefreshTokenRevocationEntity]),
  ],
  controllers: [AuthController],
  providers: [CredentialsService, JwtAuthProvider, TypeOrmRefreshTokenStore],
})
export class AuthModule {}
